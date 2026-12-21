import type { HeroClass } from '../game/types';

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
