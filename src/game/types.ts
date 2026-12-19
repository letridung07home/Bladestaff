import type { IconName } from '../components/Icon';

export type Element = 'fire' | 'water' | 'wind' | 'earth' | 'light' | 'dark';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type HeroClass = 'sword' | 'staff';
export type SkillClass = 'sword' | 'staff';
export type SkillType = 'attack' | 'heal' | 'shield' | 'buff';
export type Targeting = 'single' | 'aoe' | 'all' | 'chain';
export type GearSlot = 'weapon' | 'helm' | 'armor' | 'boots' | 'offhand';
export type Screen = 'title' | 'world' | 'battle' | 'hero' | 'summon' | 'idle';
export type HeroTab = 'overview' | 'skills' | 'gear';
export type Pt = [number, number];

export interface SkillDef {
  id: string;
  name: string;
  class: SkillClass;
  element: Element;
  rarity: Rarity;
  type: SkillType;
  targeting: Targeting;
  power: number;
  cooldown: number;
  range: number;
  icon: IconName;
  desc: string;
  pool: boolean;
  stun?: number;
  buffAtk?: number;
  buffDur?: number;
  hits?: number;
}

export interface CompanionDef {
  id: string;
  name: string;
  title: string;
  role: string;
  portrait: string;
  element: Element;
  color: string;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  range: number;
  passive: { label: string; atkPct?: number; hpPct?: number; defPct?: number; crit?: number; idlePct?: number };
  passiveDesc: string;
  basic: { name: string; icon: IconName; power: number };
  skill: {
    name: string;
    desc: string;
    icon: IconName;
    element: Element;
    kind: 'single' | 'aoe' | 'all' | 'heal' | 'shieldTeam' | 'buffTeam';
    power: number;
    cooldown: number;
    range: number;
  };
  ult: {
    name: string;
    desc: string;
    icon: IconName;
    element: Element;
    kind: 'single' | 'aoe' | 'all' | 'healAll' | 'shieldTeam' | 'buffTeam';
    power: number;
    stun?: number;
  };
}

export interface MobSkillDef {
  name: string;
  power: number;
  cooldown: number;
  kind: 'single' | 'aoe' | 'all';
  icon: IconName;
}

export interface MobDef {
  id: string;
  name: string;
  icon: IconName;
  element: Element;
  color: string;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  range: number;
  skills: MobSkillDef[];
}

export interface StageDef {
  index: number;
  name: string;
  isBoss: boolean;
  comp: { mob: string; count: number }[];
}

export interface RegionDef {
  id: string;
  name: string;
  epithet: string;
  desc: string;
  art: string;
  recLevel: [number, number];
  element: Element;
  map: string[];
  entry: Pt;
  companion: { id: string; pos: Pt };
  statue: Pt;
  bossPos: Pt;
  treasures: Pt[];
  digs: Pt[];
  spawns: { pos: Pt; stage: number }[];
  mobs: MobDef[];
  boss: MobDef;
  stages: StageDef[];
  rewardMul: number;
}

export interface RegionProgress {
  revealed: boolean[];
  pos: { x: number; y: number };
  collected: Record<string, boolean>;
  bossDefeated: boolean;
  spawnsDeadUntil: number[];
  kills: number;
}

export interface GearItem {
  id: string;
  slot: GearSlot;
  rarity: Rarity;
  ilvl: number;
  enhance: number;
  name: string;
  icon: IconName;
}

export interface LoadoutSlot {
  skillId: string | null;
  level: number;
  xp: number;
}

export interface MerchantState {
  items: { item: GearItem; price: number }[];
  giftClaimed: boolean;
  createdAt: number;
}

export interface PlayerState {
  name: string;
  cls: HeroClass;
  level: number;
  xp: number;
  gold: number;
  dawnium: number;
  ore: number;
  ownedSkills: Record<string, number>;
  loadout: LoadoutSlot[];
  gear: Partial<Record<GearSlot, GearItem>>;
  inventory: GearItem[];
  companionsUnlocked: string[];
  party: string[];
  statues: string[];
  unlockedRegions: string[];
  currentRegion: string;
  regions: Record<string, RegionProgress>;
  gacha: { pityRare: number; pityEpic: number; pityLegend: number; totalPulls: number };
  idle: { lastClaimAt: number; merchant: MerchantState | null };
  counters: { battlesWon: number; bossesDefeated: number; digs: number; treasures: number };
  flags: { introDone: boolean };
  gearSeq: number;
}

export interface HeroStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
  crit: number;
  power: number;
  explorePct: number;
  exploreBonus: number;
  statueBonus: number;
}

export interface GachaResult {
  skill: SkillDef;
  isNew: boolean;
  refund: number;
}

export interface Toast {
  id: number;
  text: string;
  icon?: IconName;
  tone?: 'gold' | 'green' | 'violet' | 'red' | 'blue';
}

export interface DialogueLine {
  speaker: string;
  portrait?: string;
  text: string;
}

export interface DialogueState {
  title?: string;
  lines: DialogueLine[];
  cta?: string;
  action: 'enterWorld' | 'none';
}

export interface WelcomeInfo {
  seconds: number;
  gold: number;
  xp: number;
  dawnium: number;
  merchant: boolean;
}

export interface BattleRewards {
  gold: number;
  xp: number;
  ore: number;
  dawnium: number;
  items: GearItem[];
  firstClear: boolean;
}
