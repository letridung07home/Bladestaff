import type { IconName } from '../components/Icon';

export type Element = 'fire' | 'water' | 'wind' | 'earth' | 'light' | 'dark';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type HeroClass = 'sword' | 'staff';
export type SkillClass = 'sword' | 'staff';
export type HairStyleId = 'spiky' | 'swept' | 'ponytail' | 'long';
export type HairColorId = 'chestnut' | 'golden' | 'raven' | 'crimson' | 'silver' | 'azure';
export type EyeColorId = 'amber' | 'emerald' | 'sapphire' | 'violet' | 'rose';
export type SkinToneId = 'fair' | 'peach' | 'honey' | 'bronze';
export type ShoutPackId = 'heroic' | 'fierce' | 'calm';

/** The hero's chosen look and voice, set at New Journey and kept in the save. */
export interface AvatarConfig {
  hairStyle: HairStyleId;
  hairColor: HairColorId;
  eyeColor: EyeColorId;
  skinTone: SkinToneId;
  shoutPack: ShoutPackId;
}
export type JobTier = 1 | 2 | 3;
export type SkillType = 'attack' | 'heal' | 'shield' | 'buff';
export type Targeting = 'single' | 'aoe' | 'all' | 'chain';
export type GearSlot = 'weapon' | 'helm' | 'armor' | 'boots' | 'offhand';
export type Screen = 'title' | 'world' | 'battle' | 'hero' | 'summon' | 'idle';
export type HeroTab = 'overview' | 'skills' | 'passive' | 'gear';
export type PassiveStat = 'atk' | 'hp' | 'def' | 'crit' | 'cooldown';
export type Pt = [number, number];

export interface PassiveDef {
  id: string;
  name: string;
  rarity: Rarity;
  element: Element;
  icon: IconName;
  desc: string;
  /** Set when this passive is granted by an advanced job. It can be equipped only after that job is unlocked. */
  job?: string;
  /** Stat bonuses are fractions at hero Lv 1: 0.06 = +6% ATK/HP/DEF, +6 CRIT points, or -6% cooldown. */
  stats: Partial<Record<PassiveStat, { base: number; perLevel: number }>>;
}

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
  /** Set when this skill belongs to an advanced job. */
  job?: string;
  stun?: number;
  buffAtk?: number;
  buffDur?: number;
  hits?: number;
}

export interface JobDef {
  id: string;
  name: string;
  /** Short role label shown beside the job name. */
  title: string;
  baseClass: HeroClass;
  /** Advanced job tier above the Tier 1 base class. */
  tier: 2 | 3;
  /** Hero level the active base class needs before Summon can unlock this job. */
  unlockLevel: number;
  /** Tier 2 job id that must be unlocked before this job. */
  requires?: string;
  element: Element;
  icon: IconName;
  desc: string;
  /** Id of the passive this job grants. */
  passiveId: string;
  /** Ids of the six or more skills this job grants. */
  skillIds: string[];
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
  /** Chosen at New Journey. Missing on old saves; normalized to the default look when loaded. */
  avatar?: AvatarConfig;
  /** Advanced job ids unlocked through Summon, for both base classes. */
  unlockedJobs: string[];
  level: number;
  xp: number;
  gold: number;
  dawnium: number;
  ore: number;
  ownedSkills: Record<string, number>;
  loadout: LoadoutSlot[];
  /** Equipped passive skill ids for the 4 passive slots (null = empty). */
  passives: (string | null)[];
  /** Loadout slot indices in the order auto-battle casts them. Default [0, 1, 2, 3]. */
  castOrder: number[];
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
  /** Fraction of cooldown removed by passives (0.05 = 5% shorter cooldowns). */
  cooldownPct: number;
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
  /** Draw the player's own avatar as the portrait instead of a file path. */
  heroPortrait?: boolean;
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
