import type { IconName } from '../components/Icon';
import { COMPANION_MAP } from './companions';
import { DUPE_REFUND, GACHA_POOL, JOBS, STARTER_SKILLS, getJob, getPassive, passiveStatsAt } from './skills';
import { MAP_H, MAP_W, REGION_MAP, REGION_ORDER, REGIONS } from './world';
import type {
  BattleRewards,
  CompanionDef,
  GachaResult,
  GearItem,
  GearSlot,
  HeroClass,
  HeroStats,
  JobDef,
  JobTier,
  MerchantState,
  PassiveStat,
  PlayerState,
  Rarity,
  RegionDef,
  RegionProgress,
} from './types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const SLOT_UNLOCK = [1, 2, 5, 9];
export const PASSIVE_SLOT_UNLOCK = [1, 3, 6, 10];
export const MAX_PASSIVE_SLOTS = PASSIVE_SLOT_UNLOCK.length;
export const DEFAULT_CAST_ORDER = [0, 1, 2, 3];
export const MAX_COOLDOWN_REDUCTION = 0.4;
export const MAX_SLOT_LEVEL = 30;
export const OFFHAND_UNLOCK = 8;
export const MAX_PARTY = 2;
export const IDLE_CAP_SECONDS = 12 * 3600;
export const GACHA_COST_1 = 100;
export const GACHA_COST_10 = 900;
export const MERCHANT_AWAY_MS = 10 * 60 * 1000;
export const SPAWN_RESPAWN_MS = 30 * 1000;
export const EXPLORE_BONUS_MAX = 0.3;
export const STATUE_IDLE_BONUS = 0.08;
export const STATUE_STAT_BONUS = 0.03;
export const MAX_ENHANCE = 15;
export const SAVE_KEY = 'bladestaff_save_v1';

export const GEAR_SLOTS: GearSlot[] = ['weapon', 'helm', 'armor', 'boots', 'offhand'];

export const GEAR_SLOT_INFO: Record<GearSlot, { name: string; icon: IconName; stat: string; statName: string }> = {
  weapon: { name: 'Weapon', icon: 'sword', stat: 'atk', statName: 'ATK' },
  helm: { name: 'Helm', icon: 'helmet', stat: 'hp', statName: 'HP' },
  armor: { name: 'Armor', icon: 'armor', stat: 'def', statName: 'DEF' },
  boots: { name: 'Boots', icon: 'boots', stat: 'spd', statName: 'SPD' },
  offhand: { name: 'Off-hand', icon: 'offhand', stat: 'atk', statName: 'ATK' },
};

const RARITY_MUL: Record<Rarity, number> = { common: 1, rare: 1.35, epic: 1.8, legendary: 2.4 };
const RARITY_IDX: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };

const GEAR_NAMES: Record<GearSlot, Record<Rarity, string[]>> = {
  weapon: {
    common: ['Traveler Blade', 'Oak Staff'],
    rare: ['Knight Blade', 'Runed Staff'],
    epic: ['Dawnblade', 'Starwood Staff'],
    legendary: ['Aurora Fang', 'Worldtree Staff'],
  },
  helm: {
    common: ['Leather Cap', 'Scholar Hood'],
    rare: ['Iron Helm', 'Mystic Circlet'],
    epic: ['Guardian Helm', 'Astral Crown'],
    legendary: ['Dragonsoul Helm', 'Crown of Stars'],
  },
  armor: {
    common: ['Cloth Tunic', 'Apprentice Robe'],
    rare: ['Chainmail', 'Mage Vestment'],
    epic: ['Knight Cuirass', 'Celestial Mantle'],
    legendary: ['Aegis Plate', 'Robe of Eternity'],
  },
  boots: {
    common: ['Trail Boots', 'Soft Sandals'],
    rare: ['Windstep Boots', 'Rune Greaves'],
    epic: ['War Greaves', 'Starlight Shoes'],
    legendary: ['Skywalker Greaves', 'Comet Treads'],
  },
  offhand: {
    common: ['Wooden Buckler', 'Novice Tome'],
    rare: ['Steel Shield', 'Tome of Echoes'],
    epic: ['Aegis Shield', 'Grimoire of Dawn'],
    legendary: ['Bulwark of Aeons', 'Orb of Creation'],
  },
};

// ---------------------------------------------------------------------------
// XP and levels
// ---------------------------------------------------------------------------

export function xpToNext(level: number): number {
  return Math.floor(50 + 35 * level + 6 * level * level);
}

/** Adds XP and levels up as needed. Mutates the player. Returns the new level (or 0 if no level-up). */
export function grantXp(p: PlayerState, amount: number): { levelsGained: number; newLevel: number } {
  p.xp += Math.max(0, Math.floor(amount));
  let gained = 0;
  while (p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    p.level += 1;
    gained += 1;
  }
  return { levelsGained: gained, newLevel: p.level };
}

export function slotPowerMul(level: number): number {
  return 1 + 0.07 * (level - 1);
}

export function slotXpToNext(level: number): number {
  return 40 + (level - 1) * 30;
}

/** Adds XP to a loadout slot. Mutates the player. Returns number of slot levels gained. */
export function grantSlotXp(p: PlayerState, slotIdx: number, amount: number): number {
  const slot = p.loadout[slotIdx];
  if (!slot || !slot.skillId || slot.level >= MAX_SLOT_LEVEL) return 0;
  slot.xp += amount;
  let gained = 0;
  while (slot.level < MAX_SLOT_LEVEL && slot.xp >= slotXpToNext(slot.level)) {
    slot.xp -= slotXpToNext(slot.level);
    slot.level += 1;
    gained += 1;
  }
  if (slot.level >= MAX_SLOT_LEVEL) slot.xp = 0;
  return gained;
}

// ---------------------------------------------------------------------------
// Gear
// ---------------------------------------------------------------------------

export function createGear(p: PlayerState, slot: GearSlot, rarity: Rarity, ilvl: number): GearItem {
  p.gearSeq = (p.gearSeq ?? 0) + 1;
  const names = GEAR_NAMES[slot][rarity];
  const name = names[Math.floor(Math.random() * names.length)];
  return {
    id: `g${p.gearSeq}`,
    slot,
    rarity,
    ilvl: Math.max(1, Math.round(ilvl)),
    enhance: 0,
    name,
    icon: GEAR_SLOT_INFO[slot].icon,
  };
}

export function gearMainValue(item: GearItem): number {
  const ilvl = item.ilvl;
  let base: number;
  switch (item.slot) {
    case 'weapon':
      base = 4 + ilvl * 1.7;
      break;
    case 'helm':
      base = 18 + ilvl * 8;
      break;
    case 'armor':
      base = 2 + ilvl * 0.85;
      break;
    case 'boots':
      base = 1.2 + ilvl * 0.28;
      break;
    default:
      base = 1.5 + ilvl * 0.8;
  }
  const raw = base * RARITY_MUL[item.rarity] * (1 + 0.08 * item.enhance);
  if (item.slot === 'boots') return Math.round(raw * 10) / 10;
  return Math.max(1, Math.round(raw));
}

export function gearStatText(item: GearItem): string {
  const info = GEAR_SLOT_INFO[item.slot];
  const v = gearMainValue(item);
  return `+${info.stat === 'spd' ? v.toFixed(1) : v} ${info.statName}`;
}

export function itemPower(item: GearItem): number {
  const v = gearMainValue(item);
  switch (item.slot) {
    case 'weapon':
    case 'offhand':
      return Math.round(v * 4);
    case 'helm':
      return Math.round(v * 0.5);
    case 'armor':
      return Math.round(v * 5);
    case 'boots':
      return Math.round(v * 4);
  }
}

export function enhanceCost(item: GearItem): { gold: number; ore: number } {
  return {
    gold: Math.round((60 + 36 * item.ilvl * (item.enhance + 1)) * (1 + 0.25 * RARITY_IDX[item.rarity])),
    ore: 1 + Math.floor(item.enhance / 3),
  };
}

export function salvageValue(item: GearItem): { gold: number; ore: number } {
  return {
    gold: Math.round(25 * item.ilvl * (1 + RARITY_IDX[item.rarity])),
    ore: 1 + RARITY_IDX[item.rarity],
  };
}

export function gearPrice(item: GearItem): number {
  return Math.round(itemPower(item) * 2.2 + 40 * item.ilvl);
}

export function rollDropRarity(regionIdx: number, isBoss: boolean): Rarity {
  const r = Math.random() * 100;
  const leg = Math.min(12, 1 + regionIdx * 1.5 + (isBoss ? 4 : 0));
  const epi = 8 + regionIdx * 4 + (isBoss ? 22 : 0);
  const rar = 28 + regionIdx * 4 + (isBoss ? 20 : 0);
  if (r < leg) return 'legendary';
  if (r < leg + epi) return 'epic';
  if (r < leg + epi + rar) return 'rare';
  return 'common';
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------

export function companionStats(def: CompanionDef, level: number) {
  const l = Math.max(0, level - 1);
  return {
    hp: Math.round(def.hp + l * def.hp * 0.2),
    atk: Math.round(def.atk + l * def.atk * 0.14),
    def: Math.round(def.def + l * def.def * 0.12),
    spd: Math.round((def.spd + l * 0.1) * 10) / 10,
    crit: 8,
    range: def.range,
  };
}

export function totalExplorePct(p: PlayerState): number {
  let revealed = 0;
  for (const r of REGIONS) {
    const rp = p.regions[r.id];
    if (!rp) continue;
    for (let i = 0; i < rp.revealed.length; i++) if (rp.revealed[i]) revealed += 1;
  }
  return revealed / (MAP_W * MAP_H * REGIONS.length);
}

export function regionRevealedPct(p: PlayerState, regionId: string): number {
  const rp = p.regions[regionId];
  if (!rp) return 0;
  let n = 0;
  for (let i = 0; i < rp.revealed.length; i++) if (rp.revealed[i]) n += 1;
  return n / rp.revealed.length;
}

/** Cleans a cast-order list into a permutation of all active slot indices. Missing or invalid entries fall back to slot order. */
export function normalizeCastOrder(order: unknown): number[] {
  const out: number[] = [];
  if (Array.isArray(order)) {
    for (const v of order) {
      const n = Number(v);
      if (Number.isInteger(n) && n >= 0 && n < SLOT_UNLOCK.length && !out.includes(n)) out.push(n);
    }
  }
  for (let i = 0; i < SLOT_UNLOCK.length; i++) {
    if (!out.includes(i)) out.push(DEFAULT_CAST_ORDER[i]);
  }
  return out;
}

/** Cleans a passives list into 4 entries with known, unique passive ids. Slots locked at `level` are cleared, and job passives need their job in `unlockedJobs`. */
export function normalizePassives(list: unknown, level?: number, unlockedJobs?: string[]): (string | null)[] {
  const raw: unknown[] = Array.isArray(list) ? list : [];
  const seen = new Set<string>();
  const unlocked = new Set(unlockedJobs ?? []);
  return Array.from({ length: MAX_PASSIVE_SLOTS }, (_, i) => {
    if (level !== undefined && level < PASSIVE_SLOT_UNLOCK[i]) return null;
    const def = getPassive(raw[i]);
    if (!def || seen.has(def.id)) return null;
    if (def.job && !unlocked.has(def.job)) return null;
    seen.add(def.id);
    return def.id;
  });
}

/** Fills fields that old saves do not have: unlocked jobs, 4 empty passive slots and cast order 1-2-3-4. */
export function normalizePlayer(p: PlayerState): PlayerState {
  p.unlockedJobs = normalizeUnlockedJobs(p.unlockedJobs);
  p.passives = normalizePassives(p.passives, p.level ?? 1, p.unlockedJobs);
  p.castOrder = normalizeCastOrder(p.castOrder);
  return p;
}

export function unlockedPassiveSlotCount(level: number): number {
  return PASSIVE_SLOT_UNLOCK.filter((l) => level >= l).length;
}

/** Equipped passive ids in slot order, including unlocked job passives. */
export function equippedPassives(p: PlayerState): (string | null)[] {
  return normalizePassives(p.passives, p.level ?? 1, normalizeUnlockedJobs(p.unlockedJobs));
}

/** Combined bonuses of the equipped passives in unlocked slots, as fractions. */
export function passiveTotals(p: PlayerState): Record<PassiveStat, number> {
  const out: Record<PassiveStat, number> = { atk: 0, hp: 0, def: 0, crit: 0, cooldown: 0 };
  const level = p.level ?? 1;
  for (const id of equippedPassives(p)) {
    const def = getPassive(id);
    if (!def) continue;
    const bonus = passiveStatsAt(def, level);
    out.atk += bonus.atk ?? 0;
    out.hp += bonus.hp ?? 0;
    out.def += bonus.def ?? 0;
    out.crit += bonus.crit ?? 0;
    out.cooldown += bonus.cooldown ?? 0;
  }
  return out;
}

export function heroStats(p: PlayerState): HeroStats {
  const l = p.level;
  let hp = 110 + 26 * (l - 1);
  let atk = 15 + 3.1 * (l - 1);
  let def = 5 + 0.8 * (l - 1);
  let spd = 15 + 0.25 * (l - 1);
  let crit = 5 + 0.12 * l;

  if (p.cls === 'sword') {
    hp *= 1.15;
    def *= 1.12;
  } else {
    atk *= 1.12;
    spd += 1;
  }

  for (const slot of GEAR_SLOTS) {
    const item = p.gear[slot];
    if (!item) continue;
    const v = gearMainValue(item);
    if (slot === 'weapon' || slot === 'offhand') atk += v;
    else if (slot === 'helm') hp += v;
    else if (slot === 'armor') def += v;
    else if (slot === 'boots') spd += v;
  }

  const explorePct = totalExplorePct(p);
  const exploreBonus = EXPLORE_BONUS_MAX * explorePct;
  const statueBonus = p.statues.length * STATUE_STAT_BONUS;

  let atkPct = 0;
  let hpPct = 0;
  let defPct = 0;
  for (const id of p.party) {
    if (!p.companionsUnlocked.includes(id)) continue;
    const c = COMPANION_MAP[id];
    if (!c) continue;
    atkPct += c.passive.atkPct ?? 0;
    hpPct += c.passive.hpPct ?? 0;
    defPct += c.passive.defPct ?? 0;
    crit += c.passive.crit ?? 0;
  }

  const pas = passiveTotals(p);
  atkPct += pas.atk;
  hpPct += pas.hp;
  defPct += pas.def;
  crit += pas.crit * 100;
  const cooldownPct = Math.min(MAX_COOLDOWN_REDUCTION, pas.cooldown);

  const worldMul = 1 + exploreBonus + statueBonus;
  hp *= (1 + hpPct) * worldMul;
  atk *= (1 + atkPct) * worldMul;
  def *= (1 + defPct) * worldMul;
  crit = Math.min(75, crit);

  const power = Math.round(atk * 4.2 + hp * 0.55 + def * 5 + spd * 3 + crit * 2 + cooldownPct * 300);
  return {
    hp: Math.round(hp),
    atk: Math.round(atk * 10) / 10,
    def: Math.round(def * 10) / 10,
    spd: Math.round(spd * 10) / 10,
    crit: Math.round(crit * 10) / 10,
    cooldownPct: Math.round(cooldownPct * 1000) / 1000,
    power,
    explorePct,
    exploreBonus,
    statueBonus,
  };
}

// ---------------------------------------------------------------------------
// Idle / offline rewards
// ---------------------------------------------------------------------------

export function idleRates(p: PlayerState) {
  const statueMul = 1 + STATUE_IDLE_BONUS * p.statues.length;
  let partyGold = 0;
  for (const id of p.party) {
    if (!p.companionsUnlocked.includes(id)) continue;
    partyGold += COMPANION_MAP[id]?.passive.idlePct ?? 0;
  }
  return {
    gold: (0.8 + 0.22 * p.level) * statueMul * (1 + partyGold),
    xp: (0.35 + 0.09 * p.level) * statueMul,
    dawnium: 0.012 * statueMul,
  };
}

export function idlePending(p: PlayerState, now: number) {
  const elapsed = Math.max(0, (now - p.idle.lastClaimAt) / 1000);
  const capped = Math.min(elapsed, IDLE_CAP_SECONDS);
  const rates = idleRates(p);
  return {
    elapsed,
    capped,
    gold: Math.floor(rates.gold * capped),
    xp: Math.floor(rates.xp * capped),
    dawnium: Math.floor(rates.dawnium * capped),
    rates,
  };
}

// ---------------------------------------------------------------------------
// Advanced jobs
// ---------------------------------------------------------------------------

export type JobStatus = 'unlocked' | 'available' | 'level' | 'class' | 'tier';

/** Cleans a job list to known, unique job ids. */
export function normalizeUnlockedJobs(list: unknown): string[] {
  const out: string[] = [];
  if (Array.isArray(list)) {
    for (const v of list) {
      const job = getJob(v);
      if (job && !out.includes(job.id)) out.push(job.id);
    }
  }
  return out;
}

export function isJobUnlocked(p: PlayerState, jobId: string): boolean {
  if (!Array.isArray(p.unlockedJobs)) return false;
  const job = getJob(jobId);
  return !!job && p.unlockedJobs.includes(job.id);
}

/** Highest unlocked job for a base class, or null when that class is still Tier 1. */
export function jobForClass(p: PlayerState, cls: HeroClass): JobDef | null {
  let best: JobDef | null = null;
  for (const job of JOBS) {
    if (job.baseClass !== cls || !isJobUnlocked(p, job.id)) continue;
    if (!best || job.tier > best.tier) best = job;
  }
  return best;
}

/** Current job of the active base class. Null means Tier 1 (base class only). */
export function currentJob(p: PlayerState): JobDef | null {
  return jobForClass(p, p.cls);
}

/** Job tier of the active base class: 1 for the base class, 2 or 3 for an advanced job. */
export function jobTier(p: PlayerState): JobTier {
  return currentJob(p)?.tier ?? 1;
}

/** Why a job can or cannot be unlocked yet. */
export function jobStatus(p: PlayerState, jobId: string): JobStatus {
  const job = getJob(jobId);
  if (!job) return 'class';
  if (isJobUnlocked(p, job.id)) return 'unlocked';
  if (p.level < job.unlockLevel) return 'level';
  if (p.cls !== job.baseClass) return 'class';
  if (job.requires && !isJobUnlocked(p, job.requires)) return 'tier';
  return 'available';
}

/** Jobs for the active base class that are ready to unlock. */
export function eligibleJobs(p: PlayerState): JobDef[] {
  return JOBS.filter((job) => jobStatus(p, job.id) === 'available');
}

/** True when a passive can be equipped: base passives always, job passives only after their job is unlocked. */
export function passiveAvailable(p: PlayerState, passiveId: string): boolean {
  const def = getPassive(passiveId);
  if (!def) return false;
  return !def.job || isJobUnlocked(p, def.job);
}

/** Unlocks one job on a draft player. The active base class, hero level and Tier 2 prerequisite must be met. Auto-equips the job passive into the first open passive slot. Returns the job, or null if locked. */
export function unlockJobFor(p: PlayerState, jobId: string): JobDef | null {
  const job = getJob(jobId);
  if (!job) return null;
  p.unlockedJobs = normalizeUnlockedJobs(p.unlockedJobs);
  if (p.unlockedJobs.includes(job.id)) return null;
  if (p.cls !== job.baseClass || p.level < job.unlockLevel) return null;
  if (job.requires && !p.unlockedJobs.includes(job.requires)) return null;
  p.unlockedJobs.push(job.id);
  const passive = getPassive(job.passiveId);
  const passives = normalizePassives(p.passives, p.level, p.unlockedJobs);
  if (passive && passive.job === job.id && !passives.includes(passive.id)) {
    const open = PASSIVE_SLOT_UNLOCK.findIndex((lv, i) => p.level >= lv && !passives[i]);
    if (open >= 0) passives[open] = passive.id;
  }
  p.passives = passives;
  for (const skillId of job.skillIds) {
    if (!(skillId in p.ownedSkills)) p.ownedSkills[skillId] = 1;
  }
  return job;
}

/** Unlocks every job the active base class qualifies for, in tier order. Summon pulls call this. */
export function unlockEligibleJobs(p: PlayerState): JobDef[] {
  const out: JobDef[] = [];
  p.unlockedJobs = normalizeUnlockedJobs(p.unlockedJobs);
  for (const job of JOBS) {
    if (job.baseClass !== p.cls || p.level < job.unlockLevel || p.unlockedJobs.includes(job.id)) continue;
    if (job.requires && !p.unlockedJobs.includes(job.requires)) continue;
    const unlocked = unlockJobFor(p, job.id);
    if (unlocked) out.push(unlocked);
  }
  return out;
}

/** Jobs whose level gate opens for `cls` between two hero levels. */
export function jobsUnlockedByLevel(cls: HeroClass, fromLevel: number, toLevel: number): JobDef[] {
  return JOBS.filter((job) => job.baseClass === cls && job.unlockLevel > fromLevel && job.unlockLevel <= toLevel);
}

// ---------------------------------------------------------------------------
// Skill gacha
// ---------------------------------------------------------------------------

export function pullGacha(p: PlayerState, count: 1 | 10): { player: PlayerState; results: GachaResult[]; cost: number; unlockedJobs: JobDef[] } | null {
  const cost = count === 1 ? GACHA_COST_1 : GACHA_COST_10;
  if (p.dawnium < cost) return null;
  const next: PlayerState = structuredClone(p);
  next.dawnium -= cost;
  const results: GachaResult[] = [];

  for (let i = 0; i < count; i++) {
    next.gacha.pityRare += 1;
    next.gacha.pityEpic += 1;
    next.gacha.pityLegend += 1;

    const roll = Math.random();
    let rarity: Rarity = roll < 0.01 ? 'legendary' : roll < 0.09 ? 'epic' : roll < 0.31 ? 'rare' : 'common';
    if (next.gacha.pityLegend >= 70) rarity = 'legendary';
    else if (next.gacha.pityEpic >= 30 && RARITY_IDX[rarity] < 2) rarity = 'epic';
    else if (next.gacha.pityRare >= 10 && rarity === 'common') rarity = 'rare';

    if (rarity === 'legendary') {
      next.gacha.pityLegend = 0;
      next.gacha.pityEpic = 0;
      next.gacha.pityRare = 0;
    } else if (rarity === 'epic') {
      next.gacha.pityEpic = 0;
      next.gacha.pityRare = 0;
    } else if (rarity === 'rare') {
      next.gacha.pityRare = 0;
    }

    const pool = GACHA_POOL.filter((s) => s.rarity === rarity);
    const skill = pool[Math.floor(Math.random() * pool.length)];
    const isNew = !(skill.id in next.ownedSkills);
    let refund = 0;
    if (isNew) next.ownedSkills[skill.id] = 1;
    else {
      next.ownedSkills[skill.id] += 1;
      refund = DUPE_REFUND[rarity];
      next.dawnium += refund;
    }
    next.gacha.totalPulls += 1;
    results.push({ skill, isNew, refund });
  }
  // A summon also breaks the seal on every advanced job the active base class has reached.
  const unlockedJobs = unlockEligibleJobs(next);
  return { player: next, results, cost, unlockedJobs };
}

// ---------------------------------------------------------------------------
// Maps and exploration
// ---------------------------------------------------------------------------

export function isWalkable(ch: string): boolean {
  return ch === '.' || ch === ',' || ch === 'p';
}

export function inMap(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
}

export function tileChar(region: RegionDef, x: number, y: number): string {
  return region.map[y][x];
}

export function revealAround(revealed: boolean[], cx: number, cy: number, radius = 1): number {
  let n = 0;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (!inMap(x, y)) continue;
      const i = y * MAP_W + x;
      if (!revealed[i]) {
        revealed[i] = true;
        n += 1;
      }
    }
  }
  return n;
}

export function createRegionProgress(region: RegionDef): RegionProgress {
  const revealed: boolean[] = new Array(MAP_W * MAP_H).fill(false);
  const pos = { x: region.entry[0], y: region.entry[1] };
  revealAround(revealed, pos.x, pos.y, 2);
  return {
    revealed,
    pos,
    collected: {},
    bossDefeated: false,
    spawnsDeadUntil: region.spawns.map(() => 0),
    kills: 0,
  };
}

export function spawnMobForStage(region: RegionDef, stageIdx: number) {
  const stage = region.stages[stageIdx];
  const first = stage.comp[0];
  const mob = region.mobs.find((m) => m.id === first.mob) ?? region.boss;
  return stage.isBoss ? region.boss : mob;
}

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

type Step = { x: number; y: number };

function reconstructPath(prev: Map<string, string | null>, fromKey: string, toKey: string): Step[] {
  const path: Step[] = [];
  let k: string | null | undefined = toKey;
  while (k && k !== fromKey) {
    const [x, y] = k.split(',').map(Number);
    path.push({ x, y });
    k = prev.get(k);
  }
  return path.reverse();
}

/** Breadth-first search over walkable tiles. Stops at the first tile where `isGoal` is true and returns the path to it (start tile excluded). */
function bfs(region: RegionDef, from: Step, blocked: Set<string> | undefined, isGoal: (x: number, y: number) => boolean): Step[] | null {
  const key = (x: number, y: number) => `${x},${y}`;
  const fromKey = key(from.x, from.y);
  const prev = new Map<string, string | null>([[fromKey, null]]);
  const q: Step[] = [{ x: from.x, y: from.y }];
  while (q.length > 0) {
    const cur = q.shift()!;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inMap(nx, ny)) continue;
      const k = key(nx, ny);
      if (prev.has(k)) continue;
      const ch = region.map[ny][nx];
      if (ch === undefined || !isWalkable(ch)) continue;
      if (blocked?.has(k)) continue;
      prev.set(k, key(cur.x, cur.y));
      if (isGoal(nx, ny)) return reconstructPath(prev, fromKey, k);
      q.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** BFS path from `from` to `to` (excluding the start tile, including `to`). `blocked` tiles cannot be entered unless they are the goal. */
export function bfsPath(region: RegionDef, from: Step, to: Step, blocked?: Set<string>): Step[] | null {
  if (from.x === to.x && from.y === to.y) return [];
  if (!inMap(to.x, to.y) || !isWalkable(region.map[to.y][to.x])) return null;
  const goalKey = `${to.x},${to.y}`;
  const walls = new Set(blocked);
  walls.delete(goalKey);
  return bfs(region, from, walls, (x, y) => `${x},${y}` === goalKey);
}

/** BFS path to any walkable, unblocked tile adjacent to `target`. Returns [] when already adjacent, or null when unreachable. */
export function bfsAdjacent(region: RegionDef, from: Step, target: Step, blocked?: Set<string>): Step[] | null {
  if (Math.abs(from.x - target.x) + Math.abs(from.y - target.y) === 1) return [];
  // The target tile itself is never entered on the way to a neighbour.
  const walls = new Set(blocked);
  walls.add(`${target.x},${target.y}`);
  return bfs(region, from, walls, (x, y) => Math.abs(x - target.x) + Math.abs(y - target.y) === 1);
}

// ---------------------------------------------------------------------------
// Battle rewards and the traveling merchant
// ---------------------------------------------------------------------------

/** Gold and XP for a stage before ore, Dawnium and gear rolls. */
export function stageBaseReward(region: RegionDef, stageIdx: number): { gold: number; xp: number } {
  const stage = region.stages[stageIdx];
  const s = stageIdx + 1;
  const baseGold = 14 + 6 * s + 4 * s * s;
  const mul = region.rewardMul * (stage.isBoss ? 2.2 : 1);
  return { gold: Math.round(baseGold * mul), xp: Math.round(baseGold * 0.85 * mul) };
}

export function calculateRewards(p: PlayerState, region: RegionDef, stageIdx: number): BattleRewards {
  const stage = region.stages[stageIdx];
  const isBoss = stage.isBoss;
  const regionIdx = Math.max(0, REGION_ORDER.indexOf(region.id));
  const { gold, xp } = stageBaseReward(region, stageIdx);

  let ore = 0;
  if (isBoss) ore = 3 + regionIdx;
  else if (Math.random() < 0.6) ore = 1 + (regionIdx >= 2 ? 1 : 0);

  let dawnium = 0;
  const rp = p.regions[region.id];
  const firstClear = isBoss && !(rp?.bossDefeated ?? false);
  if (isBoss) dawnium = firstClear ? 100 + regionIdx * 30 : 35 + regionIdx * 12;
  else if (Math.random() < 0.28) dawnium = 8 + regionIdx * 5 + Math.floor(Math.random() * 8);

  const items: GearItem[] = [];
  const dropChance = isBoss ? 1 : 0.3 + regionIdx * 0.03;
  if (Math.random() < dropChance) {
    const rarity = rollDropRarity(regionIdx, isBoss);
    const slot = GEAR_SLOTS[Math.floor(Math.random() * GEAR_SLOTS.length)];
    const ilvl = Math.max(1, p.level + (isBoss ? 2 : 0) + (Math.random() < 0.25 ? 1 : 0));
    items.push(createGear(p, slot, rarity, ilvl));
  }
  return { gold, xp, ore, dawnium, items, firstClear };
}

export function rollMerchant(p: PlayerState, now: number): MerchantState {
  const draft: PlayerState = structuredClone(p);
  const items: { item: GearItem; price: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const r = Math.random() * 100;
    const rarity: Rarity = r < 10 ? 'legendary' : r < 45 ? 'epic' : 'rare';
    const slot = GEAR_SLOTS[Math.floor(Math.random() * GEAR_SLOTS.length)];
    const item = createGear(draft, slot, rarity, p.level + 2);
    items.push({ item, price: Math.round(gearPrice(item) * 1.45) });
  }
  return { items, giftClaimed: false, createdAt: now };
}

// ---------------------------------------------------------------------------
// New player and persistence
// ---------------------------------------------------------------------------

export function createNewPlayer(now = Date.now()): PlayerState {
  const firstRegion = REGION_MAP[REGION_ORDER[0]];
  const p: PlayerState = {
    name: 'Chosen',
    cls: 'sword',
    unlockedJobs: [],
    level: 1,
    xp: 0,
    gold: 300,
    dawnium: 1200,
    ore: 6,
    ownedSkills: Object.fromEntries(STARTER_SKILLS.map((id) => [id, 1])),
    loadout: [
      { skillId: 'slash', level: 1, xp: 0 },
      { skillId: 'spirit_bolt', level: 1, xp: 0 },
      { skillId: null, level: 1, xp: 0 },
      { skillId: null, level: 1, xp: 0 },
    ],
    passives: [null, null, null, null],
    castOrder: [...DEFAULT_CAST_ORDER],
    gear: {},
    inventory: [],
    companionsUnlocked: ['aria', 'lyra'],
    party: ['aria', 'lyra'],
    statues: [],
    unlockedRegions: [firstRegion.id],
    currentRegion: firstRegion.id,
    regions: { [firstRegion.id]: createRegionProgress(firstRegion) },
    gacha: { pityRare: 0, pityEpic: 0, pityLegend: 0, totalPulls: 0 },
    idle: { lastClaimAt: now, merchant: null },
    counters: { battlesWon: 0, bossesDefeated: 0, digs: 0, treasures: 0 },
    flags: { introDone: false },
    gearSeq: 0,
  };
  const weapon = createGear(p, 'weapon', 'common', 1);
  weapon.name = 'Traveler Blade';
  const armor = createGear(p, 'armor', 'common', 1);
  armor.name = 'Traveler Tunic';
  p.gear.weapon = weapon;
  p.gear.armor = armor;
  return p;
}

export function unlockedSlotCount(level: number): number {
  return SLOT_UNLOCK.filter((l) => level >= l).length;
}

export function loadSave(): { player: PlayerState; savedAt: number } | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const p = data?.player as PlayerState | undefined;
    if (!p || !p.regions || !Array.isArray(p.loadout) || !p.idle || !p.gear) return null;
    normalizePlayer(p);
    return { player: p, savedAt: typeof data.savedAt === 'number' ? data.savedAt : Date.now() };
  } catch {
    return null;
  }
}

export function writeSave(player: PlayerState, savedAt: number): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, savedAt, player }));
  } catch {
    // Storage can be full or blocked; the game keeps running in memory.
  }
}

export function clearSave(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore.
  }
}
