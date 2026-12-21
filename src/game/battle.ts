import type { IconName } from '../components/Icon';
import { COMPANION_MAP } from './companions';
import { MAX_COOLDOWN_REDUCTION, SLOT_UNLOCK, companionStats, heroStats, normalizeCastOrder, slotPowerMul } from './engine';
import { ELEMENT_INFO, HERO_BASIC, HERO_ULT, SKILL_MAP, elementMultiplier } from './skills';
import type {
  BattleRewards,
  CompanionDef,
  Element,
  HeroClass,
  MobSkillDef,
  PlayerState,
  RegionDef,
  SkillDef,
  SkillType,
} from './types';

export const GRID_W = 8;
export const GRID_H = 5;

export interface BattleSkill {
  def: SkillDef;
  level: number;
}

export interface BattleUnit {
  id: string;
  team: 'ally' | 'enemy';
  name: string;
  icon: IconName;
  color: string;
  element: Element;
  hero?: boolean;
  boss?: boolean;
  portrait?: string;
  companionId?: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shield: number;
  atk: number;
  def: number;
  spd: number;
  crit: number;
  /** Fraction of skill cooldown removed by passives (hero only). */
  cdr: number;
  range: number;
  moveTimer: number;
  attackTimer: number;
  slotCds: number[];
  skillCd: number;
  mobCds: number[];
  ult: number;
  stun: number;
  buffAtk: number;
  buffTimer: number;
  alive: boolean;
  hitFlash: number;
  castFlash: number;
  /** Presentation-only pose trigger; combat logic never reads these. */
  pose?: 'attack' | 'cast' | 'hit' | 'death' | 'victory';
  poseSeq?: number;
  slotSkills: (BattleSkill | null)[];
  mobSkills: MobSkillDef[];
  attackPower: number;
  attackName: string;
}

export type FxVfxKind = 'spark' | 'slash' | 'bolt' | 'explosion' | 'heal' | 'shield' | 'stun' | 'chain' | 'cast' | 'death';

export interface FxItem {
  id: number;
  kind: 'text' | 'burst' | 'vfx';
  x: number;
  y: number;
  /** Presentation-only: source tile of the effect and visual classification. */
  sx?: number;
  sy?: number;
  vfx?: FxVfxKind;
  element?: Element;
  radius?: number;
  text?: string;
  color?: string;
  ttl: number;
  maxTtl: number;
  icon?: IconName;
  big?: boolean;
}

export interface SlotMeta {
  skillId: string | null;
  name: string;
  icon: IconName;
  unlocked: boolean;
  level: number;
  cooldown: number;
  element: Element | null;
  type: SkillType | null;
}

export interface BattleState {
  regionId: string;
  stageIndex: number;
  isBoss: boolean;
  heroClass: HeroClass;
  units: BattleUnit[];
  time: number;
  speed: number;
  paused: boolean;
  autoSkills: boolean;
  status: 'fighting' | 'won' | 'lost';
  fx: FxItem[];
  fxSeq: number;
  rewards: BattleRewards | null;
  rewarded: boolean;
  dealt: number;
  taken: number;
  /** Loadout slot indices in the player's cast order (the auto-cast queue). */
  castOrder: number[];
  /** Next queue position for auto-cast. */
  castCursor: number;
  ultMeta: { name: string; icon: IconName; desc: string; element: Element; power: number };
  slotMeta: SlotMeta[];
}

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function manhattan(ax: number, ay: number, bx: number, by: number): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function unitDist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return manhattan(a.x, a.y, b.x, b.y);
}

function spdFactor(spd: number): number {
  return Math.max(0.6, Math.min(1.9, spd / 15));
}

function moveInterval(u: BattleUnit): number {
  return 0.68 / spdFactor(u.spd);
}

function attackInterval(u: BattleUnit): number {
  return 1.5 / spdFactor(u.spd);
}

function variance(): number {
  return 0.92 + Math.random() * 0.16;
}

// ---------------------------------------------------------------------------
// Battle creation
// ---------------------------------------------------------------------------

export function buildSlotMeta(p: PlayerState): SlotMeta[] {
  const out: SlotMeta[] = [];
  for (let i = 0; i < 4; i++) {
    const unlocked = p.level >= SLOT_UNLOCK[i];
    const slot = p.loadout[i];
    const def = unlocked && slot?.skillId ? SKILL_MAP[slot.skillId] : null;
    if (def && slot) {
      out.push({
        skillId: def.id,
        name: def.name,
        icon: def.icon,
        unlocked: true,
        level: slot.level,
        cooldown: def.cooldown,
        element: def.element,
        type: def.type,
      });
    } else {
      out.push({
        skillId: null,
        name: unlocked ? 'Empty slot' : `Unlocks at Lv ${SLOT_UNLOCK[i]}`,
        icon: unlocked ? 'sparkle' : 'lock',
        unlocked,
        level: unlocked ? slot?.level ?? 1 : 1,
        cooldown: 0,
        element: null,
        type: null,
      });
    }
  }
  return out;
}

export function createBattle(
  player: PlayerState,
  region: RegionDef,
  stageIdx: number,
  rewards: BattleRewards | null,
): BattleState {
  const stage = region.stages[stageIdx];
  const stats = heroStats(player);
  const basic = HERO_BASIC[player.cls];
  const ult = HERO_ULT[player.cls];
  const units: BattleUnit[] = [];

  // ---- Hero ----
  const heroSkills: (BattleSkill | null)[] = [];
  for (let i = 0; i < 4; i++) {
    const unlocked = player.level >= SLOT_UNLOCK[i];
    const slot = player.loadout[i];
    const def = unlocked && slot?.skillId ? SKILL_MAP[slot.skillId] : null;
    heroSkills.push(def && slot ? { def, level: slot.level } : null);
  }
  const hero: BattleUnit = {
    id: 'hero',
    team: 'ally',
    name: player.name,
    icon: player.cls === 'sword' ? 'sword' : 'staff',
    color: '#ffd36b',
    element: 'light',
    hero: true,
    x: 1,
    y: 2,
    hp: stats.hp,
    maxHp: stats.hp,
    shield: 0,
    atk: stats.atk,
    def: stats.def,
    spd: stats.spd,
    crit: stats.crit,
    cdr: stats.cooldownPct,
    range: basic.range,
    moveTimer: 0.2,
    attackTimer: 0.55,
    slotCds: [0.8, 1.5, 2.2, 2.9],
    skillCd: 0,
    mobCds: [],
    ult: 0,
    stun: 0,
    buffAtk: 0,
    buffTimer: 0,
    alive: true,
    hitFlash: 0,
    castFlash: 0,
    slotSkills: heroSkills,
    mobSkills: [],
    attackPower: basic.power,
    attackName: basic.name,
  };
  units.push(hero);

  // ---- Companions ----
  const occupied = new Set<string>([`${hero.x},${hero.y}`]);
  const compSlots = [
    { x: 0, y: 1 },
    { x: 0, y: 3 },
    { x: 1, y: 1 },
    { x: 1, y: 3 },
    { x: 0, y: 2 },
    { x: 1, y: 0 },
    { x: 0, y: 0 },
    { x: 1, y: 4 },
    { x: 0, y: 4 },
  ];
  for (const cid of player.party) {
    if (units.filter((u) => u.team === 'ally').length >= 3) break;
    if (!player.companionsUnlocked.includes(cid)) continue;
    const def = COMPANION_MAP[cid];
    if (!def) continue;
    const pos = compSlots.find((s) => !occupied.has(`${s.x},${s.y}`));
    if (!pos) break;
    occupied.add(`${pos.x},${pos.y}`);
    const cs = companionStats(def, player.level);
    units.push({
      id: `c-${def.id}`,
      team: 'ally',
      name: def.name,
      icon: def.basic.icon,
      color: def.color,
      element: def.element,
      portrait: def.portrait,
      companionId: def.id,
      x: pos.x,
      y: pos.y,
      hp: cs.hp,
      maxHp: cs.hp,
      shield: 0,
      atk: cs.atk,
      def: cs.def,
      spd: cs.spd,
      crit: cs.crit,
      cdr: 0,
      range: cs.range,
      moveTimer: 0.35,
      attackTimer: 0.75,
      slotCds: [0, 0, 0, 0],
      skillCd: def.skill.cooldown * 0.45,
      mobCds: [],
      ult: 0,
      stun: 0,
      buffAtk: 0,
      buffTimer: 0,
      alive: true,
      hitFlash: 0,
      castFlash: 0,
      slotSkills: [],
      mobSkills: [],
      attackPower: def.basic.power,
      attackName: def.basic.name,
    });
  }

  // ---- Enemies ----
  const enemyUnits: BattleUnit[] = [];
  const mobLookup = new Map<string, RegionDef['mobs'][number]>();
  for (const m of region.mobs) mobLookup.set(m.id, m);
  mobLookup.set(region.boss.id, region.boss);
  let eSeq = 0;
  for (const group of stage.comp) {
    for (let n = 0; n < group.count; n++) {
      const mob = mobLookup.get(group.mob);
      if (!mob) continue;
      const isBossMob = mob.id === region.boss.id;
      let hp: number;
      let atk: number;
      let def: number;
      let crit: number;
      if (isBossMob) {
        hp = mob.hp;
        atk = mob.atk;
        def = mob.def;
        crit = 5;
      } else {
        const scaleIdx = stage.isBoss ? 4 : stageIdx;
        hp = Math.round(mob.hp * (1 + 0.18 * scaleIdx));
        atk = Math.round(mob.atk * (1 + 0.07 * scaleIdx));
        def = Math.round(mob.def * (1 + 0.08 * scaleIdx));
        crit = 4;
      }
      enemyUnits.push({
        id: `e${eSeq++}`,
        team: 'enemy',
        name: mob.name,
        icon: mob.icon,
        color: mob.color,
        element: mob.element,
        boss: isBossMob,
        x: 6,
        y: 2,
        hp,
        maxHp: hp,
        shield: 0,
        atk,
        def,
        spd: mob.spd,
        crit,
        cdr: 0,
        range: mob.range,
        moveTimer: 0.45 + eSeq * 0.06,
        attackTimer: 0.8 + Math.random() * 0.5,
        slotCds: [0, 0, 0, 0],
        skillCd: 0,
        mobCds: mob.skills.map((s) => s.cooldown * (0.4 + Math.random() * 0.25)),
        ult: 0,
        stun: 0,
        buffAtk: 0,
        buffTimer: 0,
        alive: true,
        hitFlash: 0,
        castFlash: 0,
        slotSkills: [],
        mobSkills: mob.skills,
        attackPower: 1.0,
        attackName: 'Strike',
      });
    }
  }

  // Placement: melee-ish frontliners closer, ranged in the back; the boss holds the center.
  const enemyTiles: { x: number; y: number }[] = [
    { x: 5, y: 1 },
    { x: 5, y: 3 },
    { x: 5, y: 2 },
    { x: 6, y: 1 },
    { x: 6, y: 3 },
    { x: 5, y: 0 },
    { x: 5, y: 4 },
    { x: 6, y: 0 },
    { x: 6, y: 4 },
    { x: 7, y: 2 },
    { x: 7, y: 1 },
    { x: 7, y: 3 },
    { x: 4, y: 2 },
    { x: 7, y: 0 },
    { x: 7, y: 4 },
  ];
  const usedTiles = new Set<string>();
  const bossUnit = enemyUnits.find((u) => u.boss);
  if (bossUnit) {
    const bossTile = { x: 6, y: 2 };
    bossUnit.x = bossTile.x;
    bossUnit.y = bossTile.y;
    usedTiles.add(`${bossTile.x},${bossTile.y}`);
  }
  const meleeFirst = [...enemyUnits].sort((a, b) => {
    const aScore = (a.boss ? 100 : 0) + a.range;
    const bScore = (b.boss ? 100 : 0) + b.range;
    return aScore - bScore;
  });
  for (const u of meleeFirst) {
    if (u.boss) continue;
    const tile = enemyTiles.find((t) => !usedTiles.has(`${t.x},${t.y}`));
    if (!tile) break;
    usedTiles.add(`${tile.x},${tile.y}`);
    u.x = tile.x;
    u.y = tile.y;
  }
  units.push(...enemyUnits);

  return {
    regionId: region.id,
    stageIndex: stageIdx,
    isBoss: stage.isBoss,
    heroClass: player.cls,
    units,
    time: 0,
    speed: 1,
    paused: false,
    autoSkills: true,
    status: 'fighting',
    fx: [],
    fxSeq: 0,
    rewards,
    rewarded: false,
    dealt: 0,
    taken: 0,
    castOrder: normalizeCastOrder(player.castOrder),
    castCursor: 0,
    ultMeta: { name: ult.name, icon: ult.icon, desc: ult.desc, element: ult.element, power: ult.power },
    slotMeta: buildSlotMeta(player),
  };
}

// ---------------------------------------------------------------------------
// FX and combat helpers
// ---------------------------------------------------------------------------

function addTextFx(
  s: BattleState,
  x: number,
  y: number,
  text: string,
  color: string,
  opts?: { icon?: IconName; duration?: number; big?: boolean },
) {
  s.fx.push({
    id: ++s.fxSeq,
    kind: 'text',
    x,
    y,
    text,
    color,
    ttl: opts?.duration ?? 0.95,
    maxTtl: opts?.duration ?? 0.95,
    icon: opts?.icon,
    big: opts?.big,
  });
  if (s.fx.length > 90) s.fx.shift();
}

function addBurstFx(s: BattleState, x: number, y: number, color: string, big = false) {
  s.fx.push({
    id: ++s.fxSeq,
    kind: 'burst',
    x,
    y,
    color,
    ttl: 0.5,
    maxTtl: 0.5,
    big,
  });
  if (s.fx.length > 90) s.fx.shift();
}

function addVfx(
  s: BattleState,
  vfx: FxVfxKind,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  color: string,
  opts: { big?: boolean; element?: Element; radius?: number; ttl?: number } = {},
) {
  const baseTtl: Record<FxVfxKind, number> = {
    spark: 0.3,
    slash: 0.42,
    bolt: 0.36,
    explosion: 0.64,
    heal: 0.95,
    shield: 0.95,
    stun: 0.9,
    chain: 0.46,
    cast: 0.55,
    death: 0.72,
  };
  const ttl = opts.ttl ?? baseTtl[vfx];
  s.fx.push({
    id: ++s.fxSeq,
    kind: 'vfx',
    vfx,
    x: tx,
    y: ty,
    sx,
    sy,
    color,
    element: opts.element,
    radius: opts.radius,
    big: opts.big,
    ttl,
    maxTtl: ttl,
  });
  if (s.fx.length > 120) s.fx.shift();
}

function addCastFx(s: BattleState, u: BattleUnit, name: string, icon: IconName, element?: Element | null) {
  const color = element ? ELEMENT_INFO[element].color : '#ffe6a8';
  addTextFx(s, u.x, u.y - 0.32, name, color, { icon, duration: 1.05 });
  u.pose = 'cast';
  u.poseSeq = (u.poseSeq ?? 0) + 1;
  addVfx(s, 'cast', u.x, u.y, u.x, u.y, color, { element: element ?? undefined, radius: u.boss ? 1.3 : 0.8, big: !!u.boss });
}

function occupied(s: BattleState, x: number, y: number): boolean {
  return s.units.some((u) => u.alive && u.x === x && u.y === y);
}

function livingFoes(s: BattleState, u: BattleUnit): BattleUnit[] {
  return s.units.filter((o) => o.alive && o.team !== u.team);
}

function livingAllies(s: BattleState, u: BattleUnit): BattleUnit[] {
  return s.units.filter((o) => o.alive && o.team === u.team);
}

function nearestFoe(s: BattleState, u: BattleUnit, range = 999): BattleUnit | null {
  const foes = livingFoes(s, u).filter((f) => unitDist(u, f) <= range);
  if (foes.length === 0) return null;
  foes.sort((a, b) => unitDist(u, a) - unitDist(u, b) || a.hp - b.hp);
  return foes[0];
}

function bestFoeInRange(s: BattleState, u: BattleUnit, range: number, element: Element): BattleUnit | null {
  const foes = livingFoes(s, u).filter((f) => (range <= 0 ? true : unitDist(u, f) <= range));
  if (foes.length === 0) return null;
  foes.sort((a, b) => {
    const wa = elementMultiplier(element, a.element) > 1 ? 0 : 1;
    const wb = elementMultiplier(element, b.element) > 1 ? 0 : 1;
    if (wa !== wb) return wa - wb;
    const ha = a.hp / a.maxHp;
    const hb = b.hp / b.maxHp;
    if (ha !== hb) return ha - hb;
    return unitDist(u, a) - unitDist(u, b);
  });
  return foes[0];
}

function lowestAlly(s: BattleState, u: BattleUnit, threshold: number): BattleUnit | null {
  const allies = livingAllies(s, u).filter((a) => a.hp < a.maxHp * threshold);
  if (allies.length === 0) return null;
  allies.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
  return allies[0];
}

function dealDamage(
  s: BattleState,
  src: BattleUnit,
  tgt: BattleUnit,
  power: number,
  element: Element,
): number {
  if (!tgt.alive) return 0;
  const eff = elementMultiplier(element, tgt.element);
  let raw = src.atk * (1 + (src.buffAtk > 0 ? src.buffAtk : 0)) * power * eff * variance();
  raw *= 100 / (100 + tgt.def * 1.8);
  let crit = false;
  if (Math.random() * 100 < src.crit) {
    raw *= 1.55;
    crit = true;
  }
  let dmg = Math.max(1, Math.round(raw));
  if (tgt.shield > 0) {
    const absorbed = Math.min(tgt.shield, dmg);
    tgt.shield -= absorbed;
    dmg -= absorbed;
    if (absorbed > 0) {
      addTextFx(s, tgt.x + 0.18, tgt.y - 0.22, `-${absorbed}`, '#8fd3ff', { duration: 0.8 });
    }
  }
  tgt.hp = Math.max(0, tgt.hp - dmg);
  tgt.hitFlash = 0.24;
  tgt.pose = 'hit';
  tgt.poseSeq = (tgt.poseSeq ?? 0) + 1;

  if (src.team === 'ally') {
    src.ult = Math.min(100, src.ult + (src.hero ? 9 : 12));
    s.dealt += dmg;
  }
  if (tgt.team === 'ally') {
    s.taken += dmg;
    tgt.ult = Math.min(100, tgt.ult + (dmg / Math.max(1, tgt.maxHp)) * 18);
  }

  if (dmg > 0) {
    let color = src.team === 'enemy' ? '#ff8585' : '#f6f2ff';
    if (crit) color = '#ffd45e';
    else if (eff > 1) color = '#8dffb0';
    else if (eff < 1) color = '#b9c2e0';
    addTextFx(s, tgt.x, tgt.y - 0.1, crit ? `${dmg}!` : `${dmg}`, color, { duration: 0.9, big: crit });
    addVfx(s, 'spark', src.x, src.y, tgt.x, tgt.y, src.team === 'enemy' ? '#ff8a7a' : crit ? '#ffd45e' : eff > 1 ? '#8dffb0' : '#fff2c0', { big: crit });
  }
  if (tgt.hp <= 0) {
    tgt.alive = false;
    tgt.shield = 0;
    tgt.pose = 'death';
    tgt.poseSeq = (tgt.poseSeq ?? 0) + 1;
    addVfx(s, 'death', src.x, src.y, tgt.x, tgt.y, '#ffd36b', { big: !!tgt.boss });
    addBurstFx(s, tgt.x, tgt.y, '#ffd36b', false);
  }
  return dmg;
}

function healUnit(s: BattleState, tgt: BattleUnit, amount: number): number {
  if (!tgt.alive) return 0;
  const amt = Math.min(tgt.maxHp - tgt.hp, Math.max(1, Math.round(amount)));
  if (amt <= 0) return 0;
  tgt.hp += amt;
  addTextFx(s, tgt.x, tgt.y - 0.12, `+${amt}`, '#7dffb2', { duration: 0.9 });
  addVfx(s, 'heal', tgt.x, tgt.y, tgt.x, tgt.y, '#7dffb2');
  return amt;
}

function shieldUnit(s: BattleState, tgt: BattleUnit, amount: number) {
  if (!tgt.alive) return;
  const amt = Math.max(1, Math.round(amount));
  tgt.shield = Math.min(Math.round(tgt.maxHp * 1.5), tgt.shield + amt);
  addTextFx(s, tgt.x + 0.1, tgt.y - 0.18, `+${amt}`, '#8fd3ff', { duration: 0.85 });
  addVfx(s, 'shield', tgt.x, tgt.y, tgt.x, tgt.y, '#8fd3ff');
}

function buffTeam(s: BattleState, u: BattleUnit, atkPct: number, dur: number) {
  for (const a of livingAllies(s, u)) {
    a.buffAtk = Math.max(a.buffAtk, atkPct);
    a.buffTimer = Math.max(a.buffTimer, dur);
  }
}

function tryMove(s: BattleState, u: BattleUnit, target: BattleUnit) {
  if (u.moveTimer > 0) return;
  const cur = unitDist(u, target);
  let best: { x: number; y: number } | null = null;
  let bestDist = cur;
  for (const [dx, dy] of DIRS) {
    const nx = u.x + dx;
    const ny = u.y + dy;
    if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) continue;
    if (occupied(s, nx, ny)) continue;
    const nd = manhattan(nx, ny, target.x, target.y);
    if (nd < bestDist) {
      bestDist = nd;
      best = { x: nx, y: ny };
    }
  }
  if (best) {
    u.x = best.x;
    u.y = best.y;
    u.moveTimer = moveInterval(u);
  } else {
    u.moveTimer = 0.25;
  }
}

function basicAndMove(s: BattleState, u: BattleUnit) {
  const target = nearestFoe(s, u);
  if (!target) return;
  const d = unitDist(u, target);
  if (d <= u.range) {
    if (u.attackTimer <= 0) {
      const element: Element = u.hero ? 'light' : u.element;
      dealDamage(s, u, target, u.attackPower, element);
      u.pose = 'attack';
      u.poseSeq = (u.poseSeq ?? 0) + 1;
      const atkColor = u.team === 'enemy' ? '#ff9a8a' : u.hero ? '#ffe6a8' : u.color;
      if (d > 1) addVfx(s, 'bolt', u.x, u.y, target.x, target.y, atkColor, { element });
      else addVfx(s, 'slash', u.x, u.y, target.x, target.y, atkColor, { element });
      addBurstFx(s, target.x, target.y, u.hero ? '#ffe6a8' : u.color, false);
      u.attackTimer = attackInterval(u);
    }
  } else {
    tryMove(s, u, target);
  }
}

// ---------------------------------------------------------------------------
// Hero skills
// ---------------------------------------------------------------------------

/** Auto-cast heals only when an ally is under this HP share, and skips a shield while it is still above this share of max HP. */
const AUTO_HEAL_BELOW = 0.8;
const AUTO_SHIELD_KEEP = 0.35;

/**
 * Auto-cast preconditions of heroCastSkill without side effects. The auto queue
 * skips a ready skill when it cannot do anything now (no foe in reach, no ally
 * to heal, or a shield/buff that is already up).
 */
function autoCastReady(s: BattleState, hero: BattleUnit, idx: number): boolean {
  const sk = hero.slotSkills[idx];
  if (!sk) return false;
  const def = sk.def;
  if (def.type === 'heal') {
    if (def.targeting === 'all') return livingAllies(s, hero).some((a) => a.hp < a.maxHp);
    return !!lowestAlly(s, hero, AUTO_HEAL_BELOW);
  }
  if (def.type === 'shield') return hero.shield <= hero.maxHp * AUTO_SHIELD_KEEP;
  if (def.type === 'buff') return hero.buffAtk <= 0;
  if (livingFoes(s, hero).length === 0) return false;
  if (def.targeting === 'all') return true;
  return !!bestFoeInRange(s, hero, def.range, def.element);
}

export function heroCastSkill(s: BattleState, hero: BattleUnit, idx: number, manual: boolean): boolean {
  if (!hero.alive || s.status !== 'fighting') return false;
  const sk = hero.slotSkills[idx];
  if (!sk) return false;
  if (hero.slotCds[idx] > 0) return false;
  if (!manual && !autoCastReady(s, hero, idx)) return false;
  const { def, level } = sk;
  const power = def.power * slotPowerMul(level);
  const enemies = livingFoes(s, hero);
  const allies = livingAllies(s, hero);
  let cast = false;

  if (def.type === 'heal') {
    if (def.targeting === 'all') {
      const hurt = allies.filter((a) => a.hp < a.maxHp);
      if (hurt.length === 0) return false;
      for (const a of hurt) healUnit(s, a, hero.atk * power * 2.2);
      addVfx(s, 'heal', hero.x, hero.y, hero.x, hero.y, '#7dffb2', { big: true, radius: 2.4 });
      addBurstFx(s, hero.x, hero.y, '#7dffb2', true);
      cast = true;
    } else {
      const t = lowestAlly(s, hero, manual ? 0.999 : AUTO_HEAL_BELOW);
      if (!t) return false;
      healUnit(s, t, hero.atk * power * 2.2);
      addBurstFx(s, t.x, t.y, '#7dffb2', false);
      cast = true;
    }
  } else if (def.type === 'shield') {
    if (!manual && hero.shield > hero.maxHp * AUTO_SHIELD_KEEP) return false;
    shieldUnit(s, hero, hero.atk * power * 2.0);
    addBurstFx(s, hero.x, hero.y, '#8fd3ff', false);
    cast = true;
  } else if (def.type === 'buff') {
    if (!manual && hero.buffAtk > 0) return false;
    hero.buffAtk = Math.max(hero.buffAtk, def.buffAtk ?? 0.2);
    hero.buffTimer = Math.max(hero.buffTimer, def.buffDur ?? 6);
    addTextFx(s, hero.x, hero.y - 0.25, 'ATK UP', '#ffd45e', { duration: 0.9 });
    addVfx(s, 'cast', hero.x, hero.y, hero.x, hero.y, '#ffd45e', { radius: 1.6, element: 'light' });
    cast = true;
  } else {
    if (enemies.length === 0) return false;
    if (def.targeting === 'all') {
      const cx = Math.round(enemies.reduce((a, e) => a + e.x, 0) / enemies.length);
      const cy = Math.round(enemies.reduce((a, e) => a + e.y, 0) / enemies.length);
      for (const e of enemies) {
        dealDamage(s, hero, e, power, def.element);
        if (def.stun && e.alive) {
          e.stun = Math.max(e.stun, def.stun);
          addTextFx(s, e.x, e.y - 0.3, 'STUN', '#ffe17a', { duration: 0.85 });
          addVfx(s, 'stun', e.x, e.y, e.x, e.y, '#ffe17a');
        }
      }
      addVfx(s, 'explosion', hero.x, hero.y, cx, cy, ELEMENT_INFO[def.element].color, { big: true, radius: 2.6, element: def.element });
      addBurstFx(s, cx, cy, ELEMENT_INFO[def.element].color, true);
      cast = true;
    } else {
      const primary = bestFoeInRange(s, hero, def.range, def.element);
      if (!primary) return false;
      let targets: BattleUnit[];
      if (def.targeting === 'single') {
        targets = [primary];
      } else if (def.targeting === 'aoe') {
        targets = enemies.filter((e) => Math.abs(e.x - primary.x) <= 1 && Math.abs(e.y - primary.y) <= 1);
      } else {
        const others = enemies
          .filter((e) => e !== primary)
          .sort(
            (a, b) =>
              manhattan(a.x, a.y, primary.x, primary.y) - manhattan(b.x, b.y, primary.x, primary.y) ||
              a.hp - b.hp,
          );
        targets = [primary, ...others.slice(0, Math.max(0, (def.hits ?? 2) - 1))];
      }
      for (const t of targets) {
        dealDamage(s, hero, t, power, def.element);
        if (def.stun && t.alive) {
          t.stun = Math.max(t.stun, def.stun);
          addTextFx(s, t.x, t.y - 0.3, 'STUN', '#ffe17a', { duration: 0.85 });
          addVfx(s, 'stun', t.x, t.y, t.x, t.y, '#ffe17a');
        }
      }
      const ecol = ELEMENT_INFO[def.element].color;
      if (def.targeting === 'chain') {
        for (const t of targets) addVfx(s, 'chain', hero.x, hero.y, t.x, t.y, ecol, { big: def.type !== 'attack', element: def.element });
      } else if (def.targeting === 'aoe') {
        addVfx(s, 'explosion', hero.x, hero.y, primary.x, primary.y, ecol, { big: def.type !== 'attack', radius: 1.45, element: def.element });
      } else {
        addVfx(s, 'slash', hero.x, hero.y, primary.x, primary.y, ecol, { big: def.type !== 'attack', element: def.element });
      }
      addBurstFx(s, primary.x, primary.y, ELEMENT_INFO[def.element].color, def.targeting !== 'single');
      cast = true;
    }
  }

  if (!cast) return false;
  const cdr = Math.max(0, Math.min(MAX_COOLDOWN_REDUCTION, hero.cdr || 0));
  hero.slotCds[idx] = def.cooldown * (1 - cdr);
  hero.ult = Math.min(100, hero.ult + 5);
  hero.castFlash = 0.45;
  addCastFx(s, hero, def.name, def.icon, def.element);
  return true;
}

export function heroCastUlt(s: BattleState, hero: BattleUnit): boolean {
  if (!hero.alive || s.status !== 'fighting' || hero.ult < 100) return false;
  const enemies = livingFoes(s, hero);
  if (enemies.length === 0) return false;
  const meta = s.ultMeta;
  const cx = Math.round(enemies.reduce((a, e) => a + e.x, 0) / enemies.length);
  const cy = Math.round(enemies.reduce((a, e) => a + e.y, 0) / enemies.length);
  for (const e of enemies) {
    dealDamage(s, hero, e, meta.power, meta.element);
  }
  const ultColor = ELEMENT_INFO[meta.element].color;
  addVfx(s, 'explosion', hero.x, hero.y, cx, cy, ultColor, { big: true, radius: 3.0, element: meta.element });
  addBurstFx(s, cx, cy, ultColor, true);
  if (s.heroClass === 'sword') {
    addVfx(s, 'slash', hero.x, hero.y, cx, cy, ultColor, { big: true, element: meta.element });
    shieldUnit(s, hero, hero.maxHp * 0.2);
  } else {
    addVfx(s, 'heal', hero.x, hero.y, hero.x, hero.y, '#7dffb2', { big: true, radius: 2.6 });
    for (const a of livingAllies(s, hero)) healUnit(s, a, a.maxHp * 0.2);
  }
  hero.ult = 0;
  hero.castFlash = 0.6;
  addCastFx(s, hero, meta.name, meta.icon, meta.element);
  return true;
}

export function manualCastSkill(s: BattleState, idx: number): boolean {
  const hero = s.units.find((u) => u.hero);
  return hero ? heroCastSkill(s, hero, idx, true) : false;
}

export function manualCastUlt(s: BattleState): boolean {
  const hero = s.units.find((u) => u.hero);
  return hero ? heroCastUlt(s, hero) : false;
}

// ---------------------------------------------------------------------------
// Companion actions
// ---------------------------------------------------------------------------

function companionSkill(s: BattleState, u: BattleUnit, def: CompanionDef): boolean {
  const sk = def.skill;
  if (sk.kind === 'heal') {
    const t = lowestAlly(s, u, 0.8);
    if (!t) return false;
    healUnit(s, t, u.atk * sk.power * 2.2);
    addBurstFx(s, t.x, t.y, '#7dffb2', false);
  } else if (sk.kind === 'shieldTeam') {
    for (const a of livingAllies(s, u)) shieldUnit(s, a, u.atk * sk.power * 2.0);
  } else if (sk.kind === 'buffTeam') {
    buffTeam(s, u, 0.25, 6);
    addTextFx(s, u.x, u.y - 0.28, 'ATK UP', '#ffd45e', { duration: 0.9 });
    addVfx(s, 'cast', u.x, u.y, u.x, u.y, '#ffd45e', { radius: 1.8, element: sk.element });
  } else {
    const enemies = livingFoes(s, u);
    if (enemies.length === 0) return false;
    const ecol = ELEMENT_INFO[sk.element].color;
    if (sk.kind === 'all') {
      const cx = Math.round(enemies.reduce((a, e) => a + e.x, 0) / enemies.length);
      const cy = Math.round(enemies.reduce((a, e) => a + e.y, 0) / enemies.length);
      for (const e of enemies) dealDamage(s, u, e, sk.power, sk.element);
      addVfx(s, 'explosion', u.x, u.y, cx, cy, ecol, { big: true, radius: 2.5, element: sk.element });
      addBurstFx(s, cx, cy, ecol, true);
    } else {
      const primary = bestFoeInRange(s, u, sk.range, sk.element);
      if (!primary) return false;
      const targets =
        sk.kind === 'aoe'
          ? enemies.filter((e) => Math.abs(e.x - primary.x) <= 1 && Math.abs(e.y - primary.y) <= 1)
          : [primary];
      for (const t of targets) dealDamage(s, u, t, sk.power, sk.element);
      if (sk.kind === 'aoe') addVfx(s, 'explosion', u.x, u.y, primary.x, primary.y, ecol, { radius: 1.45, element: sk.element });
      else addVfx(s, 'bolt', u.x, u.y, primary.x, primary.y, ecol, { element: sk.element, big: sk.power >= 2.2 });
      addBurstFx(s, primary.x, primary.y, ecol, sk.kind === 'aoe');
    }
  }
  u.castFlash = 0.45;
  u.ult = Math.min(100, u.ult + 8);
  addCastFx(s, u, sk.name, sk.icon, sk.element);
  return true;
}

function companionUlt(s: BattleState, u: BattleUnit, def: CompanionDef): boolean {
  const ult = def.ult;
  const enemies = livingFoes(s, u);
  if (ult.kind === 'healAll') {
    let any = false;
    for (const a of livingAllies(s, u)) {
      if (a.hp < a.maxHp) {
        healUnit(s, a, u.atk * ult.power * 2.2);
        any = true;
      }
    }
    if (!any) return false;
    addVfx(s, 'heal', u.x, u.y, u.x, u.y, '#7dffb2', { big: true, radius: 2.6, element: ult.element });
  } else if (ult.kind === 'shieldTeam') {
    for (const a of livingAllies(s, u)) shieldUnit(s, a, u.atk * ult.power * 2.0);
  } else if (ult.kind === 'buffTeam') {
    buffTeam(s, u, 0.3, 7);
    addTextFx(s, u.x, u.y - 0.28, 'ATK UP', '#ffd45e', { duration: 0.9 });
    addVfx(s, 'cast', u.x, u.y, u.x, u.y, '#ffd45e', { big: true, radius: 2.0, element: ult.element });
  } else {
    if (enemies.length === 0) return false;
    const ecol = ELEMENT_INFO[ult.element].color;
    if (ult.kind === 'single') {
      const target = bestFoeInRange(s, u, 0, ult.element);
      if (!target) return false;
      dealDamage(s, u, target, ult.power, ult.element);
      addVfx(s, 'bolt', u.x, u.y, target.x, target.y, ecol, { big: true, element: ult.element });
      addVfx(s, 'explosion', u.x, u.y, target.x, target.y, ecol, { big: true, radius: 1.2, element: ult.element });
      addBurstFx(s, target.x, target.y, ecol, true);
    } else if (ult.kind === 'all') {
      const cx = Math.round(enemies.reduce((a, e) => a + e.x, 0) / enemies.length);
      const cy = Math.round(enemies.reduce((a, e) => a + e.y, 0) / enemies.length);
      for (const e of enemies) dealDamage(s, u, e, ult.power, ult.element);
      addVfx(s, 'explosion', u.x, u.y, cx, cy, ecol, { big: true, radius: 2.8, element: ult.element });
      addBurstFx(s, cx, cy, ecol, true);
    } else {
      const primary = bestFoeInRange(s, u, 0, ult.element);
      if (!primary) return false;
      const targets = enemies.filter((e) => Math.abs(e.x - primary.x) <= 1 && Math.abs(e.y - primary.y) <= 1);
      for (const t of targets) {
        dealDamage(s, u, t, ult.power, ult.element);
        if (ult.stun && t.alive) {
          t.stun = Math.max(t.stun, ult.stun);
          addTextFx(s, t.x, t.y - 0.3, 'STUN', '#ffe17a', { duration: 0.85 });
          addVfx(s, 'stun', t.x, t.y, t.x, t.y, '#ffe17a');
        }
      }
      addVfx(s, 'explosion', u.x, u.y, primary.x, primary.y, ecol, { big: true, radius: 1.6, element: ult.element });
      addBurstFx(s, primary.x, primary.y, ecol, true);
    }
  }
  u.ult = 0;
  u.castFlash = 0.6;
  addCastFx(s, u, ult.name, ult.icon, ult.element);
  return true;
}

// ---------------------------------------------------------------------------
// Enemy actions
// ---------------------------------------------------------------------------

function enemyCastSkill(s: BattleState, u: BattleUnit, idx: number): boolean {
  const sk = u.mobSkills[idx];
  if (!sk) return false;
  const allies = livingAllies(s, u);
  if (allies.length === 0) return false;
  if (sk.kind === 'all') {
    for (const a of allies) dealDamage(s, u, a, sk.power, u.element);
    const cx = Math.round(allies.reduce((a, e) => a + e.x, 0) / allies.length);
    const cy = Math.round(allies.reduce((a, e) => a + e.y, 0) / allies.length);
    addVfx(s, 'explosion', u.x, u.y, cx, cy, u.color, { big: true, radius: 2.6, element: u.element });
    addBurstFx(s, cx, cy, u.color, true);
  } else {
    const target = nearestFoe(s, u, u.range);
    if (!target) return false;
    const targets =
      sk.kind === 'aoe'
        ? allies.filter((a) => Math.abs(a.x - target.x) <= 1 && Math.abs(a.y - target.y) <= 1)
        : [target];
    for (const t of targets) dealDamage(s, u, t, sk.power, u.element);
    if (sk.kind === 'aoe') addVfx(s, 'explosion', u.x, u.y, target.x, target.y, u.color, { radius: 1.45, element: u.element });
    else addVfx(s, 'bolt', u.x, u.y, target.x, target.y, u.color, { element: u.element });
    addBurstFx(s, target.x, target.y, u.color, sk.kind === 'aoe');
  }
  u.mobCds[idx] = sk.cooldown;
  u.castFlash = 0.45;
  addCastFx(s, u, sk.name, sk.icon, u.element);
  return true;
}

// ---------------------------------------------------------------------------
// Turn processing
// ---------------------------------------------------------------------------

/**
 * Slot index of the skill the auto-cast queue will try next, without changing
 * battle state. Returns -1 when auto-skills are off, the battle is not running,
 * the hero is down, or no queued skill can cast now. The battle skill bar uses
 * this to mark the next skill in the queue.
 */
export function nextAutoCastSlot(s: BattleState): number {
  if (!s.autoSkills || s.status !== 'fighting') return -1;
  const hero = s.units.find((u) => u.hero);
  if (!hero || !hero.alive || hero.stun > 0) return -1;
  const queue = normalizeCastOrder(s.castOrder);
  const n = queue.length;
  const start = (((s.castCursor | 0) % n) + n) % n;
  for (let step = 0; step < n; step++) {
    const idx = queue[(start + step) % n];
    if (!hero.slotSkills[idx] || hero.slotCds[idx] > 0) continue;
    if (autoCastReady(s, hero, idx)) return idx;
  }
  return -1;
}

/**
 * Auto-cast one skill per step. nextAutoCastSlot picks the first skill in queue
 * order that can fire, skipping empty, cooling and unusable slots. After a cast
 * the queue moves past it, so ready skills follow the player's order and not
 * the order their cooldowns end.
 */
function autoCastHeroSkill(s: BattleState, u: BattleUnit): boolean {
  const idx = nextAutoCastSlot(s);
  if (idx < 0 || !heroCastSkill(s, u, idx, false)) return false;
  const queue = normalizeCastOrder(s.castOrder);
  s.castCursor = (queue.indexOf(idx) + 1) % queue.length;
  return true;
}

function actAlly(s: BattleState, u: BattleUnit) {
  if (u.hero) {
    if (s.autoSkills) {
      autoCastHeroSkill(s, u);
      if (u.alive && u.ult >= 100) heroCastUlt(s, u);
    }
    if (u.alive) basicAndMove(s, u);
    return;
  }
  const def = u.companionId ? COMPANION_MAP[u.companionId] : undefined;
  if (def) {
    if (u.ult >= 100) {
      companionUlt(s, u, def);
    } else if (u.skillCd <= 0) {
      if (companionSkill(s, u, def)) u.skillCd = def.skill.cooldown;
    }
  }
  if (u.alive) basicAndMove(s, u);
}

function actEnemy(s: BattleState, u: BattleUnit) {
  // Enemy skills are handled through the mob definition stored on the unit via createBattle.
  for (let i = 0; i < u.mobCds.length; i++) {
    if (u.mobCds[i] <= 0) enemyCastSkill(s, u, i);
  }
  if (u.alive) basicAndMove(s, u);
}

function updateStatus(s: BattleState): boolean {
  const enemiesAlive = s.units.some((u) => u.team === 'enemy' && u.alive);
  const alliesAlive = s.units.some((u) => u.team === 'ally' && u.alive);
  if (!enemiesAlive) {
    s.status = 'won';
    return true;
  }
  if (!alliesAlive) {
    s.status = 'lost';
    return true;
  }
  return false;
}

export function checkBattleEnd(s: BattleState): boolean {
  return updateStatus(s);
}

export function stepBattle(s: BattleState, dt: number) {
  if (s.status !== 'fighting' || dt <= 0) return;
  s.time += dt;

  let expired = false;
  for (const f of s.fx) {
    f.ttl -= dt;
    if (f.ttl <= 0) expired = true;
  }
  if (expired) s.fx = s.fx.filter((f) => f.ttl > 0);

  for (const u of s.units) {
    if (!u.alive) continue;
    u.hitFlash = Math.max(0, u.hitFlash - dt);
    u.castFlash = Math.max(0, u.castFlash - dt);
    if (u.stun > 0) u.stun = Math.max(0, u.stun - dt);
    if (u.buffTimer > 0) {
      u.buffTimer = Math.max(0, u.buffTimer - dt);
      if (u.buffTimer === 0) u.buffAtk = 0;
    }
    u.attackTimer = Math.max(0, u.attackTimer - dt);
    u.moveTimer = Math.max(0, u.moveTimer - dt);
    for (let i = 0; i < u.slotCds.length; i++) u.slotCds[i] = Math.max(0, u.slotCds[i] - dt);
    if (u.skillCd > 0) u.skillCd = Math.max(0, u.skillCd - dt);
    for (let i = 0; i < u.mobCds.length; i++) u.mobCds[i] = Math.max(0, u.mobCds[i] - dt);
  }

  for (const u of s.units) {
    if (s.status !== 'fighting') return;
    if (!u.alive || u.stun > 0) continue;
    if (u.team === 'ally') actAlly(s, u);
    else actEnemy(s, u);
    if (updateStatus(s)) return;
  }
  updateStatus(s);
}
