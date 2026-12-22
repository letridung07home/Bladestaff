import type {
  AvatarConfig,
  EyeColorId,
  HairColorId,
  HairStyleId,
  HeroClass,
  ShoutPackId,
  SkinToneId,
} from '../game/types';

export type HairStyle = 'spiky' | 'swept' | 'ponytail' | 'long' | 'bob' | 'twintails' | 'short' | 'beard';
export type WeaponKind = 'sword' | 'saber' | 'greatsword' | 'staff' | 'blossom' | 'tide' | 'none';

export interface Look {
  skin: string;
  hair: string;
  hairL: string;
  hairD: string;
  eye: string;
  outfit: string;
  outfitD: string;
  trim: string;
  accent: string;
  pants: string;
  boots: string;
  style: HairStyle;
  weapon: WeaponKind;
  cape?: { color: string; trim: string; half?: boolean };
  robe?: boolean;
  armor?: boolean;
  stocky?: boolean;
  wideSleeves?: boolean;
  orb?: string;
  orbRgb?: string;
  halo?: boolean;
  leaf?: boolean;
  dragon?: boolean;
  shield?: boolean;
  beard?: string;
  face?: 'smile' | 'grin' | 'calm' | 'determined';
  petalWings?: boolean;
  offhandBlade?: boolean;
}

export const HERO_LOOKS: Record<HeroClass, Look> = {
  sword: {
    skin: '#ffd9b8',
    hair: '#8b5431',
    hairL: '#c1814d',
    hairD: '#5f3720',
    eye: '#ff9f2e',
    outfit: '#2f6fe4',
    outfitD: '#2153b4',
    trim: '#ffd36b',
    accent: '#5a9bff',
    pants: '#2b3360',
    boots: '#7b4c2d',
    style: 'spiky',
    weapon: 'sword',
    cape: { color: '#e24552', trim: '#ffd36b' },
    face: 'grin',
  },
  staff: {
    skin: '#ffd9b8',
    hair: '#8b5431',
    hairL: '#c1814d',
    hairD: '#5f3720',
    eye: '#b487ff',
    outfit: '#7250e0',
    outfitD: '#5336b4',
    trim: '#ffd36b',
    accent: '#a98cff',
    pants: '#352a6a',
    boots: '#55407a',
    style: 'swept',
    weapon: 'staff',
    cape: { color: '#3a2f9e', trim: '#9be8ff' },
    robe: true,
    orb: '#cdf4ff',
    orbRgb: '96,206,255',
    face: 'smile',
  },
};

// ---------------------------------------------------------------------------
// Player avatar options (chosen at New Journey)
// ---------------------------------------------------------------------------

export interface HairStyleOption {
  id: HairStyleId;
  name: string;
  blurb: string;
}

export interface HairColorOption {
  id: HairColorId;
  name: string;
  hair: string;
  hairL: string;
  hairD: string;
}

export interface EyeColorOption {
  id: EyeColorId;
  name: string;
  color: string;
}

export interface SkinToneOption {
  id: SkinToneId;
  name: string;
  color: string;
}

export interface ShoutPackOption {
  id: ShoutPackId;
  name: string;
  blurb: string;
  /** Line the hero speaks in the prologue. */
  greeting: string;
  /** Battle cheers shown above the hero. */
  lines: readonly string[];
}

export const AVATAR_HAIR_STYLES: readonly HairStyleOption[] = [
  { id: 'spiky', name: 'Spiky', blurb: 'Bold and wild' },
  { id: 'swept', name: 'Swept', blurb: 'Smooth side part' },
  { id: 'ponytail', name: 'Ponytail', blurb: 'High and lively' },
  { id: 'long', name: 'Long', blurb: 'Loose and flowing' },
];

export const AVATAR_HAIR_COLORS: readonly HairColorOption[] = [
  { id: 'chestnut', name: 'Chestnut', hair: '#8b5431', hairL: '#c1814d', hairD: '#5f3720' },
  { id: 'golden', name: 'Golden', hair: '#d39a32', hairL: '#f6d06a', hairD: '#95651c' },
  { id: 'raven', name: 'Raven', hair: '#2f2738', hairL: '#5f5170', hairD: '#181320' },
  { id: 'crimson', name: 'Crimson', hair: '#b03545', hairL: '#e66470', hairD: '#741d2e' },
  { id: 'silver', name: 'Silver', hair: '#b8c2d6', hairL: '#eef3fb', hairD: '#7a88a3' },
  { id: 'azure', name: 'Azure', hair: '#3c6fc4', hairL: '#79a9f2', hairD: '#244a8c' },
];

export const AVATAR_EYE_COLORS: readonly EyeColorOption[] = [
  { id: 'amber', name: 'Amber', color: '#ff9f2e' },
  { id: 'emerald', name: 'Emerald', color: '#2fc47e' },
  { id: 'sapphire', name: 'Sapphire', color: '#3f8cff' },
  { id: 'violet', name: 'Violet', color: '#b487ff' },
  { id: 'rose', name: 'Rose', color: '#ff5d7c' },
];

export const AVATAR_SKIN_TONES: readonly SkinToneOption[] = [
  { id: 'fair', name: 'Fair', color: '#ffd9b8' },
  { id: 'peach', name: 'Peach', color: '#f3b98f' },
  { id: 'honey', name: 'Honey', color: '#dc9d6e' },
  { id: 'bronze', name: 'Bronze', color: '#b87a4c' },
];

export const AVATAR_SHOUT_PACKS: readonly ShoutPackOption[] = [
  {
    id: 'heroic',
    name: 'Heroic',
    blurb: 'Rousing cries for Kanstein',
    greeting: "I'm ready. Let's free Kanstein together!",
    lines: ["Let's go!", 'For Kanstein!', 'Take this!', "I won't lose!", 'Watch this!'],
  },
  {
    id: 'fierce',
    name: 'Fierce',
    blurb: 'Bold taunts and challenges',
    greeting: 'Good. Point me at the Hieromons!',
    lines: ['Come on!', 'Is that all you have?', 'Out of my way!', 'Too slow!', "I'll break through!"],
  },
  {
    id: 'calm',
    name: 'Calm',
    blurb: 'Cool-headed one-liners',
    greeting: "I'll do my part. Let's take it one step at a time.",
    lines: ['Steady now.', 'I see the opening.', 'One step at a time.', 'Not yet.', 'Almost there.'],
  },
];

export const DEFAULT_AVATAR: AvatarConfig = {
  hairStyle: 'spiky',
  hairColor: 'chestnut',
  eyeColor: 'amber',
  skinTone: 'fair',
  shoutPack: 'heroic',
};

/** Pick the option with this id, else the default option. */
function pickOption<T extends string, O extends { id: T }>(list: readonly O[], value: unknown, fallbackId: T): O {
  return (
    (typeof value === 'string' ? list.find((o) => o.id === value) : undefined) ??
    list.find((o) => o.id === fallbackId) ??
    list[0]
  );
}

export interface ResolvedAvatar {
  config: AvatarConfig;
  hairStyle: HairStyleOption;
  hairColor: HairColorOption;
  eyeColor: EyeColorOption;
  skinTone: SkinToneOption;
  shoutPack: ShoutPackOption;
}

/** Normalize an avatar and return the matching option entries in one step. */
export function resolveAvatar(avatar?: unknown): ResolvedAvatar {
  const raw = (avatar && typeof avatar === 'object' ? avatar : {}) as Partial<Record<keyof AvatarConfig, unknown>>;
  const hairStyle = pickOption(AVATAR_HAIR_STYLES, raw.hairStyle, DEFAULT_AVATAR.hairStyle);
  const hairColor = pickOption(AVATAR_HAIR_COLORS, raw.hairColor, DEFAULT_AVATAR.hairColor);
  const eyeColor = pickOption(AVATAR_EYE_COLORS, raw.eyeColor, DEFAULT_AVATAR.eyeColor);
  const skinTone = pickOption(AVATAR_SKIN_TONES, raw.skinTone, DEFAULT_AVATAR.skinTone);
  const shoutPack = pickOption(AVATAR_SHOUT_PACKS, raw.shoutPack, DEFAULT_AVATAR.shoutPack);
  return {
    config: {
      hairStyle: hairStyle.id,
      hairColor: hairColor.id,
      eyeColor: eyeColor.id,
      skinTone: skinTone.id,
      shoutPack: shoutPack.id,
    },
    hairStyle,
    hairColor,
    eyeColor,
    skinTone,
    shoutPack,
  };
}

/** Keep only valid option ids; missing or unknown values fall back to the default look. */
export function normalizeAvatar(value: unknown): AvatarConfig {
  return resolveAvatar(value).config;
}

/** Stable key of the avatar colors used by the painted sprites; the hair style stays painted. */
export function avatarColorKey(config: AvatarConfig): string {
  return `${config.hairColor}:${config.eyeColor}:${config.skinTone}`;
}

/** Stable key of the visible avatar look (hair style and colors); the shout pack does not change the art. */
export function avatarLookKey(config: AvatarConfig): string {
  return `${config.hairStyle}:${avatarColorKey(config)}`;
}

/** Code-drawn look for the hero with the chosen avatar, keeping the class outfit and weapon. */
export function heroLook(cls: HeroClass, avatar?: unknown): Look {
  const base = HERO_LOOKS[cls] ?? HERO_LOOKS.sword;
  const { config, hairColor, eyeColor, skinTone } = resolveAvatar(avatar);
  return {
    ...base,
    style: config.hairStyle,
    skin: skinTone.color,
    hair: hairColor.hair,
    hairL: hairColor.hairL,
    hairD: hairColor.hairD,
    eye: eyeColor.color,
  };
}

/** Short readable line of the chosen look, shown on the Hero card. */
export function avatarSummary(avatar?: unknown): string {
  const { hairStyle, hairColor, eyeColor, skinTone, shoutPack } = resolveAvatar(avatar);
  return `${hairStyle.name} hair · ${hairColor.name} · ${eyeColor.name} eyes · ${skinTone.name} skin · ${shoutPack.name} shouts`;
}

export function shoutPackFor(id: unknown): ShoutPackOption {
  return pickOption(AVATAR_SHOUT_PACKS, id, DEFAULT_AVATAR.shoutPack);
}

/** Battle cheers for the chosen shout pack; falls back to the Heroic pack for old saves. */
export function shoutLinesFor(id: unknown): readonly string[] {
  return shoutPackFor(id).lines;
}

export const COMPANION_LOOKS: Record<string, Look> = {
  aria: {
    skin: '#ffe0c8',
    hair: '#ff7688',
    hairL: '#ffa2ae',
    hairD: '#cf4a67',
    eye: '#ff5d7c',
    outfit: '#ee5d76',
    outfitD: '#c23e5c',
    trim: '#ffe5ad',
    accent: '#ff96a8',
    pants: '#43305e',
    boots: '#84566a',
    style: 'ponytail',
    weapon: 'saber',
    cape: { color: '#2fa6a0', trim: '#ffe5ad', half: true },
    armor: true,
    offhandBlade: true,
    face: 'grin',
  },
  lyra: {
    skin: '#ffe6d2',
    hair: '#b9a0ff',
    hairL: '#d7c7ff',
    hairD: '#7f66d6',
    eye: '#8f6bff',
    outfit: '#7256e0',
    outfitD: '#523cb4',
    trim: '#ffe28c',
    accent: '#a58cf5',
    pants: '#332b6a',
    boots: '#56458a',
    style: 'long',
    weapon: 'staff',
    cape: { color: '#40328f', trim: '#ffe28c' },
    robe: true,
    orb: '#fff2b8',
    orbRgb: '255,208,110',
    halo: true,
    face: 'calm',
  },
  sylph: {
    skin: '#ffe9d5',
    hair: '#8ce8aa',
    hairL: '#bdf6cb',
    hairD: '#55b77f',
    eye: '#2fba78',
    outfit: '#58b382',
    outfitD: '#3c9068',
    trim: '#fff2c4',
    accent: '#e4f8cf',
    pants: '#43806a',
    boots: '#8a6a44',
    style: 'bob',
    weapon: 'blossom',
    cape: { color: '#86dbab', trim: '#fff2c4' },
    robe: true,
    orb: '#ffc6dd',
    orbRgb: '255,140,190',
    leaf: true,
    petalWings: true,
    face: 'smile',
  },
  garrick: {
    skin: '#f3c39b',
    hair: '#a85c2e',
    hairL: '#d0864d',
    hairD: '#7a3d1d',
    eye: '#8f5a24',
    outfit: '#a57338',
    outfitD: '#7d5428',
    trim: '#ffd36b',
    accent: '#e5ad4e',
    pants: '#4f382c',
    boots: '#443025',
    style: 'beard',
    weapon: 'sword',
    cape: { color: '#dd652f', trim: '#ffd36b' },
    armor: true,
    stocky: true,
    shield: true,
    beard: '#a35829',
    face: 'smile',
  },
  mizuki: {
    skin: '#ffe4d2',
    hair: '#4389e0',
    hairL: '#7db6f5',
    hairD: '#275ca8',
    eye: '#25bfe6',
    outfit: '#3285bf',
    outfitD: '#21639a',
    trim: '#ffe9c4',
    accent: '#64cde0',
    pants: '#243b72',
    boots: '#2e4278',
    style: 'twintails',
    weapon: 'tide',
    cape: { color: '#224f9e', trim: '#84e6ff' },
    robe: true,
    wideSleeves: true,
    orb: '#c6f5ff',
    orbRgb: '80,205,255',
    face: 'calm',
  },
  long: {
    skin: '#ffd9b8',
    hair: '#2c222c',
    hairL: '#58435a',
    hairD: '#17111b',
    eye: '#ffb02e',
    outfit: '#bb7a2c',
    outfitD: '#8e5a1e',
    trim: '#ffd36b',
    accent: '#329e7c',
    pants: '#3d302c',
    boots: '#4d3524',
    style: 'swept',
    weapon: 'greatsword',
    cape: { color: '#2f9370', trim: '#ffd36b' },
    armor: true,
    dragon: true,
    face: 'determined',
  },
};

/** Story companion ids, in roster order. Painted companion sprites exist for exactly these ids. */
export const COMPANION_IDS: readonly string[] = Object.keys(COMPANION_LOOKS);

export function companionLook(id: string): Look {
  return (
    COMPANION_LOOKS[id] ?? {
      skin: '#ffd9b8',
      hair: '#7050a0',
      hairL: '#9a7cd0',
      hairD: '#4d3478',
      eye: '#8f6bff',
      outfit: '#6d58c8',
      outfitD: '#4f3fa2',
      trim: '#fff0c8',
      accent: '#ffe08a',
      pants: '#3b3168',
      boots: '#57457a',
      style: 'short',
      weapon: 'sword',
      face: 'smile',
    }
  );
}
