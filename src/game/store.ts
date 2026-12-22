import { useSyncExternalStore } from 'react';
import type { IconName } from '../components/Icon';
import { checkBattleEnd, createBattle, manualCastSkill, manualCastUlt, stepBattle, type BattleState } from './battle';
import { COMPANION_MAP } from './companions';
import {
  GACHA_COST_10,
  GACHA_COST_1,
  GEAR_SLOTS,
  MAX_ENHANCE,
  MAX_PARTY,
  MERCHANT_AWAY_MS,
  OFFHAND_UNLOCK,
  PASSIVE_SLOT_UNLOCK,
  SPAWN_RESPAWN_MS,
  SLOT_UNLOCK,
  calculateRewards,
  clearSave,
  createNewPlayer,
  createRegionProgress,
  currentJob,
  enhanceCost,
  grantSlotXp,
  grantXp,
  idlePending,
  jobStatus,
  jobsUnlockedByLevel,
  loadSave,
  normalizeCastOrder,
  normalizePassives,
  pullGacha,
  revealAround,
  rollDropRarity,
  unlockJobFor,
  rollMerchant,
  createGear,
  salvageValue,
  unlockedPassiveSlotCount,
  unlockedSlotCount,
  writeSave,
} from './engine';
import { CLASS_TITLE, SKILL_MAP, getJob, getPassive } from './skills';
import { REGION_MAP, REGION_ORDER } from './world';
import { fmt } from '../ui';
import { normalizeAvatar, shoutPackFor } from '../two/looks';
import { applyHeroPortraitTheme, clearHeroPortraitTheme } from '../two/sprite2d';
import type {
  AvatarConfig,
  DialogueLine,
  DialogueState,
  GachaResult,
  GearSlot,
  HeroClass,
  HeroTab,
  PlayerState,
  Screen,
  Toast,
  WelcomeInfo,
} from './types';

export interface RegionClearInfo {
  regionId: string;
  nextRegionId: string | null;
}

export interface GachaReveal {
  results: GachaResult[];
  count: number;
}

export interface PendingSpawn {
  regionId: string;
  spawnIdx: number;
}

export interface GameState {
  player: PlayerState | null;
  savedAt: number;
  hasSave: boolean;
  screen: Screen;
  heroTab: HeroTab;
  battle: BattleState | null;
  pendingSpawn: PendingSpawn | null;
  /** True while a battle that started on the world map is running; Return then goes back to the world. */
  battleFromWorld: boolean;
  autoRepeat: boolean;
  toasts: Toast[];
  dialogue: DialogueState | null;
  welcome: WelcomeInfo | null;
  recruit: string | null;
  regionClear: RegionClearInfo | null;
  gachaReveal: GachaReveal | null;
  helpOpen: boolean;
  resetConfirm: boolean;
  clock: number;
}

const INTRO_LINES: DialogueLine[] = [
  {
    speaker: 'Aria',
    portrait: '/art/aria.webp',
    text: "You're awake! The fog took you from your world and dropped you in Kanstein.",
  },
  {
    speaker: 'Lyra',
    portrait: '/art/lyra.webp',
    text: 'Chaos is spreading from the Hieromons. Only the Chosen Adventurer can push it back.',
  },
  { speaker: 'Aria', portrait: '/art/aria.webp', text: "Stay close. I'm Aria, the Sword Twin." },
  {
    speaker: 'Lyra',
    portrait: '/art/lyra.webp',
    text: "And I'm Lyra, the Staff Twin. Explore, grow stronger, and we'll free Kanstein together.",
  },
];

/** Prologue lines: the twins speak first, then the player's own hero answers in the chosen shout pack. */
function introLines(p: PlayerState): DialogueLine[] {
  const pack = shoutPackFor(p.avatar?.shoutPack);
  return [...INTRO_LINES, { speaker: p.name, heroPortrait: true, text: pack.greeting }];
}

const MAX_TOASTS = 4;

let listeners = new Set<() => void>();
let toastSeq = 0;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let savedAtRef = 0;

function freshState(loadedPlayer: PlayerState | null, savedAt: number): GameState {
  return {
    player: loadedPlayer,
    savedAt,
    hasSave: !!loadedPlayer,
    screen: 'title',
    heroTab: 'overview',
    battle: null,
    pendingSpawn: null,
    battleFromWorld: false,
    autoRepeat: true,
    toasts: [],
    dialogue: null,
    welcome: null,
    recruit: null,
    regionClear: null,
    gachaReveal: null,
    helpOpen: false,
    resetConfirm: false,
    clock: Date.now(),
  };
}

function initState(): GameState {
  const loaded = loadSave();
  savedAtRef = loaded?.savedAt ?? Date.now();
  // Old saves have no avatar field: give them the default look.
  const player = loaded ? { ...loaded.player, avatar: normalizeAvatar(loaded.player.avatar) } : null;
  return freshState(player, loaded?.savedAt ?? 0);
}

let state: GameState = initState();

/** Keep the Hero screen portrait and look summary in sync with the player's avatar. */
function syncAvatarTheme(player: PlayerState | null): void {
  if (player) applyHeroPortraitTheme(player.cls, player.avatar);
  else clearHeroPortraitTheme();
}

syncAvatarTheme(state.player);

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function notify() {
  syncAvatarTheme(state.player);
  listeners.forEach((l) => l());
}

function setUi(patch: Partial<GameState>) {
  state = { ...state, ...patch };
  notify();
}

function scheduleSave() {
  if (typeof window === 'undefined') return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 450);
}

function flushSave() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (!state.player) return;
  const now = Date.now();
  savedAtRef = now;
  writeSave(state.player, now);
}

function commit(p: PlayerState, extra: Partial<GameState> = {}) {
  state = { ...state, ...extra, player: p, hasSave: true };
  notify();
  scheduleSave();
}

function removeToast(id: number) {
  if (!state.toasts.some((t) => t.id === id)) return;
  setUi({ toasts: state.toasts.filter((t) => t.id !== id) });
}

function mkToast(text: string, icon?: IconName, tone?: Toast['tone'], duration = 3200): Toast {
  const t: Toast = { id: ++toastSeq, text, icon, tone };
  setTimeout(() => removeToast(t.id), duration);
  return t;
}

function addToast(text: string, icon?: IconName, tone?: Toast['tone'], duration = 3200) {
  setUi({ toasts: [...state.toasts, mkToast(text, icon, tone, duration)].slice(-MAX_TOASTS) });
}

function withToasts(base: Toast[], extra: Toast[]): Toast[] {
  return [...base, ...extra].slice(-MAX_TOASTS);
}

/** Toasts for reaching a new level, including any slot, off-hand or advanced job unlock. */
function levelUpToasts(fromLevel: number, toLevel: number, cls: HeroClass): Toast[] {
  if (toLevel <= fromLevel) return [];
  const ts = [mkToast(`Level up! You reached Lv ${toLevel}`, 'arrowUp', 'gold', 3600)];
  if (unlockedSlotCount(toLevel) > unlockedSlotCount(fromLevel)) {
    ts.push(mkToast('New skill slot unlocked! Open Hero → Skills.', 'sparkle', 'violet', 4200));
  }
  if (unlockedPassiveSlotCount(toLevel) > unlockedPassiveSlotCount(fromLevel)) {
    ts.push(mkToast('New passive slot unlocked! Open Hero → Passive.', 'star', 'violet', 4200));
  }
  if (fromLevel < OFFHAND_UNLOCK && toLevel >= OFFHAND_UNLOCK) {
    ts.push(mkToast('Off-hand gear slot unlocked!', 'offhand', 'violet', 4200));
  }
  for (const job of jobsUnlockedByLevel(cls, fromLevel, toLevel)) {
    ts.push(mkToast(`Tier ${job.tier} job ready in Summon: ${job.name}`, 'crown', 'violet', 4600));
  }
  return ts;
}

function applyBattleOutcome(draftB: BattleState) {
  const p = state.player;
  if (!p) {
    setUi({ battle: draftB });
    return;
  }
  if (draftB.status === 'won' && !draftB.rewarded) {
    draftB.rewarded = true;
    const draftP: PlayerState = structuredClone(p);
    const r = draftB.rewards;
    const ts: Toast[] = [];
    let regionClear = state.regionClear;
    if (r) {
      draftP.gold += r.gold;
      draftP.ore += r.ore;
      draftP.dawnium += r.dawnium;
      draftP.inventory.push(...r.items);
      const prevLevel = draftP.level;
      grantXp(draftP, r.xp);
      draftP.counters.battlesWon += 1;

      let slotUps = 0;
      for (let i = 0; i < 4; i++) {
        if (draftP.loadout[i]?.skillId && draftP.level >= SLOT_UNLOCK[i]) {
          slotUps += grantSlotXp(draftP, i, 12);
        }
      }
      ts.push(...levelUpToasts(prevLevel, draftP.level, draftP.cls));
      if (slotUps > 0) ts.push(mkToast('A skill slot leveled up!', 'sparkle', 'violet'));

      const region = REGION_MAP[draftB.regionId];
      if (draftB.isBoss && region && r.firstClear) {
        const rp = draftP.regions[region.id];
        if (rp && !rp.bossDefeated) {
          rp.bossDefeated = true;
          rp.collected.boss = true;
          draftP.counters.bossesDefeated += 1;
          const idx = REGION_ORDER.indexOf(region.id);
          const nextId = REGION_ORDER[idx + 1] ?? null;
          if (nextId && !draftP.unlockedRegions.includes(nextId)) {
            draftP.unlockedRegions.push(nextId);
            draftP.regions[nextId] = createRegionProgress(REGION_MAP[nextId]);
          }
          regionClear = { regionId: region.id, nextRegionId: nextId };
          ts.push(mkToast(`${region.name} cleared!`, 'crown', 'gold', 4200));
        }
      }
    }
    const ps = state.pendingSpawn;
    if (ps && ps.regionId === draftB.regionId) {
      const rp = draftP.regions[ps.regionId];
      if (rp) {
        rp.spawnsDeadUntil[ps.spawnIdx] = Date.now() + SPAWN_RESPAWN_MS;
        rp.kills += 1;
      }
    }
    commit(draftP, {
      battle: draftB,
      regionClear,
      pendingSpawn: null,
      toasts: ts.length > 0 ? withToasts(state.toasts, ts) : state.toasts,
    });
  } else {
    setUi({ battle: draftB });
  }
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export const actions = {
  addToast,

  newGame(avatar?: Partial<AvatarConfig>) {
    const p = createNewPlayer(Date.now());
    p.avatar = normalizeAvatar(avatar);
    savedAtRef = Date.now();
    state = {
      ...freshState(p, 0),
      screen: 'title',
      dialogue: {
        title: 'Prologue · The Fog',
        lines: introLines(p),
        cta: 'Enter Kanstein',
        action: 'enterWorld',
      },
    };
    notify();
    scheduleSave();
  },

  continueGame() {
    const p = state.player;
    if (!p) return;
    const now = Date.now();
    const away = Math.max(0, now - savedAtRef);
    let player: PlayerState = p;
    let merchantCreated = false;
    const m = p.idle.merchant;
    if (away >= MERCHANT_AWAY_MS && (!m || (m.items.length === 0 && m.giftClaimed))) {
      player = structuredClone(p);
      player.idle.merchant = rollMerchant(player, now);
      merchantCreated = true;
    }
    const pending = idlePending(player, now);
    const showWelcome = away >= 90 * 1000 && pending.gold + pending.xp + pending.dawnium > 0;
    const welcome: WelcomeInfo | null = showWelcome
      ? {
          seconds: Math.floor(away / 1000),
          gold: pending.gold,
          xp: pending.xp,
          dawnium: pending.dawnium,
          merchant: merchantCreated || !!player.idle.merchant,
        }
      : null;
    const extras: Toast[] = [];
    if (merchantCreated) extras.push(mkToast('The Traveling Merchant has arrived!', 'merchant', 'violet', 4200));
    savedAtRef = now;
    commit(player, {
      screen: 'world',
      battle: null,
      pendingSpawn: null,
      battleFromWorld: false,
      welcome,
      dialogue: null,
      regionClear: null,
      toasts: extras.length > 0 ? withToasts(state.toasts, extras) : state.toasts,
    });
  },

  finishDialogue() {
    const d = state.dialogue;
    if (!d) return;
    if (d.action === 'enterWorld' && state.player) {
      const p = structuredClone(state.player);
      p.flags.introDone = true;
      commit(p, { dialogue: null, screen: 'world' });
    } else {
      setUi({ dialogue: null });
    }
  },

  go(screen: Screen) {
    if (state.screen === screen && !state.battle) return;
    setUi({ screen, battle: screen === 'battle' ? state.battle : null, pendingSpawn: null, regionClear: null, battleFromWorld: false });
  },

  setHeroTab(tab: HeroTab) {
    setUi({ heroTab: tab });
  },

  setRegion(regionId: string) {
    const p = state.player;
    if (!p || !REGION_MAP[regionId]) return;
    if (!p.unlockedRegions.includes(regionId)) {
      const idx = REGION_ORDER.indexOf(regionId);
      const prev = idx > 0 ? REGION_MAP[REGION_ORDER[idx - 1]] : null;
      addToast(prev ? `Clear ${prev.name} to unlock ${REGION_MAP[regionId].name}.` : 'This region is locked.', 'lock', 'red');
      return;
    }
    if (p.currentRegion === regionId) return;
    const draft = structuredClone(p);
    draft.currentRegion = regionId;
    if (!draft.regions[regionId]) draft.regions[regionId] = createRegionProgress(REGION_MAP[regionId]);
    commit(draft, {
      toasts: withToasts(state.toasts, [mkToast(`Welcome to ${REGION_MAP[regionId].name}!`, 'portal', 'violet', 3600)]),
    });
  },

  worldStep(regionId: string, x: number, y: number) {
    const p = state.player;
    if (!p) return;
    const region = REGION_MAP[regionId];
    const base = p.regions[regionId];
    if (!region || !base) return;
    if (x === base.pos.x && y === base.pos.y) return;
    const draft: PlayerState = structuredClone(p);
    const rp = draft.regions[regionId];
    rp.pos = { x, y };
    revealAround(rp.revealed, x, y, 1);
    const rIdx = Math.max(0, REGION_ORDER.indexOf(regionId));
    const ts: Toast[] = [];

    // Treasure chest
    const tIdx = region.treasures.findIndex(([tx, ty]) => tx === x && ty === y);
    if (tIdx >= 0) {
      const key = `t${tIdx}`;
      if (!rp.collected[key]) {
        rp.collected[key] = true;
        draft.counters.treasures += 1;
        const gold = Math.round((35 + draft.level * 12 + rIdx * 70) * (1 + 0.15 * rIdx));
        const ore = 1 + (Math.random() < 0.5 ? 1 : 0) + rIdx;
        const dawnium = 15 + rIdx * 12;
        draft.gold += gold;
        draft.ore += ore;
        draft.dawnium += dawnium;
        ts.push(mkToast(`Treasure: +${gold} gold, +${ore} ore, +${dawnium} Dawnium`, 'chest', 'gold', 4200));
        if (Math.random() < 0.35) {
          const rarity = rollDropRarity(rIdx, false);
          const slot = GEAR_SLOTS[Math.floor(Math.random() * GEAR_SLOTS.length)];
          const item = createGear(draft, slot, rarity, draft.level + 1);
          draft.inventory.push(item);
          ts.push(mkToast(`Found gear: ${item.name}`, item.icon, 'blue', 3600));
        }
      }
    }

    // Dig site
    const dIdx = region.digs.findIndex(([dx, dy]) => dx === x && dy === y);
    if (dIdx >= 0) {
      const key = `d${dIdx}`;
      if (!rp.collected[key]) {
        rp.collected[key] = true;
        draft.counters.digs += 1;
        const ore = 2 + rIdx;
        const gold = Math.round(20 + draft.level * 6 + rIdx * 32);
        draft.ore += ore;
        draft.gold += gold;
        let msg = `Dug up: +${ore} Refine Ore, +${gold} gold`;
        if (Math.random() < 0.5) {
          const d = 12 + rIdx * 8;
          draft.dawnium += d;
          msg += `, +${d} Dawnium`;
        }
        ts.push(mkToast(msg, 'dig', 'blue', 4000));
      }
    }

    // Statue
    if (x === region.statue[0] && y === region.statue[1] && !rp.collected.statue) {
      rp.collected.statue = true;
      if (!draft.statues.includes(regionId)) draft.statues.push(regionId);
      ts.push(mkToast('Goddess Statue awakened! Idle gains +8%, all stats +3%.', 'statue', 'green', 4600));
    }

    // Companion
    if (x === region.companion.pos[0] && y === region.companion.pos[1] && !rp.collected.companion) {
      rp.collected.companion = true;
      const cid = region.companion.id;
      const def = COMPANION_MAP[cid];
      if (def && !draft.companionsUnlocked.includes(cid)) {
        draft.companionsUnlocked.push(cid);
        if (draft.party.length < MAX_PARTY) draft.party.push(cid);
        const extra: Partial<GameState> = { recruit: cid };
        if (ts.length > 0) extra.toasts = withToasts(state.toasts, ts);
        commit(draft, extra);
        return;
      }
    }

    // Portal: stepping onto the gate after the boss falls travels to the next region.
    const nextId = REGION_ORDER[REGION_ORDER.indexOf(regionId) + 1];
    if (
      nextId &&
      rp.bossDefeated &&
      draft.unlockedRegions.includes(nextId) &&
      x === region.bossPos[0] &&
      y === region.bossPos[1]
    ) {
      const nextDef = REGION_MAP[nextId];
      draft.currentRegion = nextId;
      if (!draft.regions[nextId]) draft.regions[nextId] = createRegionProgress(nextDef);
      ts.push(mkToast(`Welcome to ${nextDef.name}!`, 'portal', 'violet', 3600));
      commit(draft, { toasts: withToasts(state.toasts, ts) });
      return;
    }

    const extra: Partial<GameState> = ts.length > 0 ? { toasts: withToasts(state.toasts, ts) } : {};
    commit(draft, extra);
  },

  startBattle(regionId: string, stageIdx: number, opts?: { spawnIdx?: number; fromWorld?: boolean }) {
    const p = state.player;
    if (!p) return;
    const region = REGION_MAP[regionId];
    if (!region) return;
    const stage = region.stages[stageIdx];
    if (!stage) return;
    // Claim the reward seed on a draft clone so generated gear ids stay unique.
    const draft: PlayerState = structuredClone(p);
    const rewards = calculateRewards(draft, region, stageIdx);
    const battle = createBattle(draft, region, stageIdx, rewards);
    commit(draft, {
      battle,
      screen: 'battle',
      regionClear: null,
      pendingSpawn:
        opts?.spawnIdx !== undefined ? { regionId, spawnIdx: opts.spawnIdx } : null,
      // Retry, Next Stage and auto-repeat inherit the origin; hub clicks start with false.
      battleFromWorld: opts?.fromWorld ?? state.battleFromWorld,
    });
  },

  battleTick(realDtMs: number) {
    const b = state.battle;
    if (!b || b.paused || b.status !== 'fighting') return;
    const draft = structuredClone(b);
    stepBattle(draft, (realDtMs / 1000) * b.speed);
    applyBattleOutcome(draft);
  },

  retryStage() {
    const b = state.battle;
    if (!b) return;
    // A retried map battle keeps its monster link so a win still clears that monster.
    const ps = state.pendingSpawn;
    actions.startBattle(b.regionId, b.stageIndex, {
      ...(ps ? { spawnIdx: ps.spawnIdx } : {}),
      fromWorld: state.battleFromWorld,
    });
  },

  nextStage() {
    const b = state.battle;
    if (!b) return;
    const next = b.isBoss ? b.stageIndex : Math.min(4, b.stageIndex + 1);
    actions.startBattle(b.regionId, next, { fromWorld: state.battleFromWorld });
  },

  returnFromBattle() {
    const backToWorld = state.battleFromWorld;
    setUi({
      battle: null,
      pendingSpawn: null,
      regionClear: null,
      battleFromWorld: false,
      ...(backToWorld ? { screen: 'world' as Screen } : {}),
    });
  },

  setSpeed(speed: number) {
    const b = state.battle;
    if (!b) return;
    const draft = structuredClone(b);
    draft.speed = speed;
    setUi({ battle: draft });
  },

  togglePause() {
    const b = state.battle;
    if (!b || b.status !== 'fighting') return;
    const draft = structuredClone(b);
    draft.paused = !draft.paused;
    setUi({ battle: draft });
  },

  toggleAutoSkills() {
    const b = state.battle;
    if (!b) return;
    const draft = structuredClone(b);
    draft.autoSkills = !draft.autoSkills;
    setUi({ battle: draft });
  },

  toggleAutoRepeat() {
    setUi({ autoRepeat: !state.autoRepeat });
  },

  castSkill(idx: number): boolean {
    const b = state.battle;
    if (!b || b.status !== 'fighting') return false;
    const draft = structuredClone(b);
    const ok = manualCastSkill(draft, idx);
    if (!ok) return false;
    checkBattleEnd(draft);
    applyBattleOutcome(draft);
    return true;
  },

  castUlt(): boolean {
    const b = state.battle;
    if (!b || b.status !== 'fighting') return false;
    const draft = structuredClone(b);
    const ok = manualCastUlt(draft);
    if (!ok) return false;
    checkBattleEnd(draft);
    applyBattleOutcome(draft);
    return true;
  },

  closeRegionClear(nextRegionId?: string) {
    if (nextRegionId && state.player && state.player.unlockedRegions.includes(nextRegionId)) {
      const draft = structuredClone(state.player);
      draft.currentRegion = nextRegionId;
      const region = REGION_MAP[nextRegionId];
      commit(draft, {
        regionClear: null,
        battle: null,
        pendingSpawn: null,
        battleFromWorld: false,
        screen: 'world',
        toasts: withToasts(state.toasts, [mkToast(`Welcome to ${region.name}!`, 'portal', 'violet', 3600)]),
      });
    } else {
      setUi({ regionClear: null });
    }
  },

  closeRecruit() {
    setUi({ recruit: null });
  },

  switchClass(cls: HeroClass) {
    const p = state.player;
    if (!p || p.cls === cls) return;
    const draft = structuredClone(p);
    draft.cls = cls;
    const job = currentJob(draft);
    const tierText = job ? `Tier ${job.tier} ${job.name}` : 'Tier 1';
    commit(draft, {
      toasts: withToasts(state.toasts, [
        mkToast(
          cls === 'sword' ? `Class switched: Warrior (${tierText})` : `Class switched: Mage (${tierText})`,
          cls === 'sword' ? 'sword' : 'staff',
          'gold',
        ),
      ]),
    });
  },

  /** Unlocks an advanced job from the Summon screen when the active base class meets its level gate. */
  unlockJob(jobId: string) {
    const p = state.player;
    if (!p) return;
    const job = getJob(jobId);
    if (!job) return;
    const status = jobStatus(p, job.id);
    if (status === 'unlocked') return;
    if (status === 'level') {
      addToast(`Reach Lv ${job.unlockLevel} as a ${CLASS_TITLE[job.baseClass]} to unlock ${job.name}.`, 'lock', 'red');
      return;
    }
    if (status === 'class') {
      addToast(`Switch to ${CLASS_TITLE[job.baseClass]} to unlock ${job.name}.`, 'lock', 'red');
      return;
    }
    if (status === 'tier') {
      const prev = job.requires ? getJob(job.requires) : undefined;
      addToast(`Unlock ${prev?.name ?? 'the Tier 2 job'} first to advance to ${job.name}.`, 'lock', 'red');
      return;
    }
    const draft = structuredClone(p);
    const unlocked = unlockJobFor(draft, job.id);
    if (!unlocked) return;
    const passive = getPassive(unlocked.passiveId);
    const equipped = !!passive && draft.passives.includes(passive.id);
    commit(draft, {
      toasts: withToasts(state.toasts, [
        mkToast(
          `Tier ${unlocked.tier} job unlocked: ${unlocked.name}! ${passive ? `${passive.name} passive` : 'Passive'} ${equipped ? 'equipped' : 'unlocked'} and ${unlocked.skillIds.length} skills gained.`,
          unlocked.icon,
          'gold',
          4600,
        ),
      ]),
    });
  },

  /** Sets the auto-cast queue. Takes loadout slot indices; invalid input is cleaned to a full 1-2-3-4 order. */
  setCastOrder(order: number[]) {
    const p = state.player;
    if (!p) return;
    const next = normalizeCastOrder(order);
    const cur = normalizeCastOrder(p.castOrder);
    if (next.every((v, i) => v === cur[i])) return;
    const draft = structuredClone(p);
    draft.castOrder = next;
    commit(draft);
  },

  /** Equips or clears one passive slot. A passive already in another slot moves to the new slot. */
  equipPassive(slotIdx: number, passiveId: string | null) {
    const p = state.player;
    if (!p) return;
    if (slotIdx < 0 || slotIdx >= PASSIVE_SLOT_UNLOCK.length) return;
    if (p.level < PASSIVE_SLOT_UNLOCK[slotIdx]) {
      addToast(`Passive slot unlocks at Lv ${PASSIVE_SLOT_UNLOCK[slotIdx]}.`, 'lock', 'red');
      return;
    }
    const def = passiveId ? getPassive(passiveId) : null;
    if (passiveId && !def) return;
    if (def?.job && jobStatus(p, def.job) !== 'unlocked') {
      addToast(`${def.name} unlocks with the ${getJob(def.job)?.name ?? 'advanced'} job in Summon.`, 'lock', 'red');
      return;
    }
    const draft = structuredClone(p);
    const passives = normalizePassives(draft.passives, draft.level, draft.unlockedJobs);
    if (def) {
      const prev = passives.indexOf(def.id);
      if (prev === slotIdx) return;
      if (prev >= 0) passives[prev] = null;
      passives[slotIdx] = def.id;
    } else {
      if (!passives[slotIdx]) return;
      passives[slotIdx] = null;
    }
    draft.passives = passives;
    commit(draft, {
      toasts: def
        ? withToasts(state.toasts, [mkToast(`${def.name} equipped (Passive Slot ${slotIdx + 1})`, def.icon, 'violet')])
        : state.toasts,
    });
  },

  equipSkill(slotIdx: number, skillId: string | null) {
    const p = state.player;
    if (!p) return;
    if (p.level < SLOT_UNLOCK[slotIdx]) {
      addToast(`Slot unlocks at Lv ${SLOT_UNLOCK[slotIdx]}.`, 'lock', 'red');
      return;
    }
    if (skillId && !(skillId in p.ownedSkills)) return;
    const draft = structuredClone(p);
    const slot = draft.loadout[slotIdx];
    slot.skillId = skillId;
    const def = skillId ? SKILL_MAP[skillId] : null;
    commit(draft, {
      toasts: def
        ? withToasts(state.toasts, [mkToast(`${def.name} equipped (slot Lv ${slot.level})`, def.icon, 'violet')])
        : state.toasts,
    });
  },

  equipGear(itemId: string) {
    const p = state.player;
    if (!p) return;
    const idx = p.inventory.findIndex((i) => i.id === itemId);
    if (idx < 0) return;
    const item = p.inventory[idx];
    if (item.slot === 'offhand' && p.level < OFFHAND_UNLOCK) {
      addToast(`Off-hand slot unlocks at Lv ${OFFHAND_UNLOCK}.`, 'lock', 'red');
      return;
    }
    const draft = structuredClone(p);
    const old = draft.gear[item.slot];
    draft.inventory.splice(idx, 1);
    if (old) draft.inventory.push(old);
    draft.gear[item.slot] = item;
    commit(draft, {
      toasts: withToasts(state.toasts, [mkToast(`Equipped ${item.name}`, item.icon, 'green')]),
    });
  },

  enhanceGear(slot: GearSlot) {
    const p = state.player;
    if (!p) return;
    const item = p.gear[slot];
    if (!item) return;
    if (item.enhance >= MAX_ENHANCE) {
      addToast('This item is at max enhance (+15).', 'info', 'blue');
      return;
    }
    const cost = enhanceCost(item);
    if (p.gold < cost.gold || p.ore < cost.ore) {
      addToast(`Need ${cost.gold} gold and ${cost.ore} Refine Ore.`, 'ore', 'red');
      return;
    }
    const draft = structuredClone(p);
    const target = draft.gear[slot]!;
    target.enhance += 1;
    draft.gold -= cost.gold;
    draft.ore -= cost.ore;
    commit(draft, {
      toasts: withToasts(state.toasts, [
        mkToast(`${target.name} enhanced to +${target.enhance}!`, 'arrowUp', 'gold'),
      ]),
    });
  },

  salvageGear(itemId: string) {
    const p = state.player;
    if (!p) return;
    const idx = p.inventory.findIndex((i) => i.id === itemId);
    if (idx < 0) return;
    const item = p.inventory[idx];
    const value = salvageValue(item);
    const draft = structuredClone(p);
    draft.inventory.splice(idx, 1);
    draft.gold += value.gold;
    draft.ore += value.ore;
    commit(draft, {
      toasts: withToasts(state.toasts, [
        mkToast(`Salvaged ${item.name}: +${value.gold} gold, +${value.ore} ore`, 'ore', 'blue'),
      ]),
    });
  },

  toggleParty(companionId: string) {
    const p = state.player;
    if (!p || !p.companionsUnlocked.includes(companionId)) return;
    const draft = structuredClone(p);
    if (draft.party.includes(companionId)) {
      draft.party = draft.party.filter((id) => id !== companionId);
    } else {
      if (draft.party.length >= MAX_PARTY) {
        addToast(`Party is full (${MAX_PARTY} companions). Remove one first.`, 'info', 'red');
        return;
      }
      draft.party.push(companionId);
    }
    commit(draft);
  },

  pull(count: 1 | 10) {
    const p = state.player;
    if (!p) return;
    const cost = count === 1 ? GACHA_COST_1 : GACHA_COST_10;
    if (p.dawnium < cost) {
      addToast(`Not enough Dawnium. You need ${cost}.`, 'gem', 'red');
      return;
    }
    const res = pullGacha(p, count);
    if (!res) return;
    const ts = res.unlockedJobs.map((job) =>
      mkToast(
        `Tier ${job.tier} job unlocked: ${job.name}! Its passive and ${job.skillIds.length} skills are yours.`,
        job.icon,
        'gold',
        4600,
      ),
    );
    commit(res.player, {
      gachaReveal: { results: res.results, count },
      toasts: ts.length > 0 ? withToasts(state.toasts, ts) : state.toasts,
    });
  },

  closeGachaReveal() {
    setUi({ gachaReveal: null });
  },

  claimIdle(silent = false) {
    const p = state.player;
    if (!p) return;
    const now = Date.now();
    const pending = idlePending(p, now);
    if (pending.gold + pending.xp + pending.dawnium <= 0) {
      if (!silent) addToast('Idle storage is still filling. Come back soon!', 'idle', 'blue');
      return;
    }
    const draft = structuredClone(p);
    draft.gold += pending.gold;
    draft.dawnium += pending.dawnium;
    draft.idle.lastClaimAt = now;
    const prevLevel = draft.level;
    grantXp(draft, pending.xp);
    const ts: Toast[] = [];
    ts.push(
      mkToast(
        `Collected ${fmt(pending.gold)} gold, ${fmt(pending.xp)} XP, ${fmt(pending.dawnium)} Dawnium`,
        'idle',
        'gold',
        3800,
      ),
    );
    ts.push(...levelUpToasts(prevLevel, draft.level, draft.cls));
    commit(draft, { welcome: null, toasts: withToasts(state.toasts, ts) });
  },

  closeWelcome() {
    actions.claimIdle(true);
    if (state.welcome) setUi({ welcome: null });
  },

  buyMerchantItem(idx: number) {
    const p = state.player;
    if (!p) return;
    const m = p.idle.merchant;
    if (!m) return;
    const offer = m.items[idx];
    if (!offer) return;
    if (p.gold < offer.price) {
      addToast(`Not enough gold. You need ${fmt(offer.price)}.`, 'coin', 'red');
      return;
    }
    const draft = structuredClone(p);
    const merchant = draft.idle.merchant!;
    const bought = merchant.items[idx];
    merchant.items.splice(idx, 1);
    draft.gold -= bought.price;
    draft.inventory.push(bought.item);
    commit(draft, {
      toasts: withToasts(state.toasts, [mkToast(`Bought ${bought.item.name}`, bought.item.icon, 'gold')]),
    });
  },

  claimMerchantGift() {
    const p = state.player;
    if (!p) return;
    const m = p.idle.merchant;
    if (!m || m.giftClaimed) return;
    const draft = structuredClone(p);
    draft.idle.merchant!.giftClaimed = true;
    draft.dawnium += 50;
    draft.ore += 3;
    commit(draft, {
      toasts: withToasts(state.toasts, [
        mkToast("Traveler's Gift: +50 Dawnium, +3 Refine Ore", 'merchant', 'violet', 3800),
      ]),
    });
  },

  setHelpOpen(open: boolean) {
    setUi({ helpOpen: open });
  },

  setResetConfirm(open: boolean) {
    setUi({ resetConfirm: open });
  },

  resetGame() {
    clearSave();
    savedAtRef = Date.now();
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = null;
    state = freshState(null, 0);
    notify();
  },
};

// ---------------------------------------------------------------------------
// Hook and lifecycle
// ---------------------------------------------------------------------------

export function useGame(): GameState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}

export function getGameState(): GameState {
  return state;
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSave();
  });
  setInterval(() => {
    if (!state.player) return;
    state = { ...state, clock: Date.now() };
    notify();
  }, 1000);
}
