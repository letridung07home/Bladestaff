/** Painted 2D palette for each region's island world and battle courtyard. */
export interface Theme2D {
  sky: [string, string, string];
  sun: string;
  sunGlow: string;
  cloud: string;
  cloudShade: string;
  far: string[];
  grass: [string, string, string];
  grassDot: string[];
  path: [string, string];
  pathEdge: string;
  cliff: [string, string, string];
  foliage: [string, string, string, string];
  trunk: string;
  water: [string, string];
  foam: string;
  rock: [string, string];
  pillar: [string, string];
  accent: string;
  ambient: 'fireflies' | 'embers' | 'spirit' | 'petals';
  ambientColor: string;
  landmark: 'tree' | 'fort' | 'shrine' | 'dragon';
  arenaSky: [string, string, string];
  arenaFloor: [string, string, string];
  arenaTile: [string, string];
  arenaEdge: [string, string];
  arenaBanner: [string, string];
  arenaFrame: string;
}

export const THEMES: Record<string, Theme2D> = {
  verdantglade: {
    sky: ['#63c9f4', '#b9edf5', '#fff2c9'],
    sun: '#fff6cf',
    sunGlow: 'rgba(255, 238, 168, 0.7)',
    cloud: '#fffdf4',
    cloudShade: '#cfe9f5',
    far: ['#a7dceb', '#8fd0c8', '#c4ead8'],
    grass: ['#a8e47a', '#76cf6d', '#4eae62'],
    grassDot: ['#d7f59a', '#59bb66', '#ffe58a'],
    path: ['#fcebc2', '#e8c88a'],
    pathEdge: '#c79a5c',
    cliff: ['#d6a06a', '#a66f4d', '#6d4838'],
    foliage: ['#3a9f5a', '#63c76b', '#9de27a', '#2b8252'],
    trunk: '#8a5a38',
    water: ['#93e6ff', '#3da5e6'],
    foam: '#f2fdff',
    rock: ['#bfcab6', '#899785'],
    pillar: ['#f3ecd6', '#c6bba0'],
    accent: '#ffd36b',
    ambient: 'fireflies',
    ambientColor: '#fff2a0',
    landmark: 'tree',
    arenaSky: ['#6dcdf4', '#c4eef4', '#fff2ca'],
    arenaFloor: ['#f4e7c8', '#dfd1b3', '#c0b69f'],
    arenaTile: ['#f9efd9', '#e7d9bc'],
    arenaEdge: ['#bfcbd0', '#8da1ae'],
    arenaBanner: ['#3c9d63', '#ffd36b'],
    arenaFrame: '#e7f2ef',
  },
  cinder: {
    sky: ['#5a327f', '#d8665b', '#ffd186'],
    sun: '#ffe2a3',
    sunGlow: 'rgba(255, 170, 90, 0.62)',
    cloud: '#ffe7d2',
    cloudShade: '#e9a586',
    far: ['#a2546a', '#c86c55', '#8e4651'],
    grass: ['#eda65f', '#cb7d4c', '#a65b3f'],
    grassDot: ['#ffc778', '#b8663f', '#ffdf8e'],
    path: ['#ffe4ad', '#e7ad6d'],
    pathEdge: '#b2703f',
    cliff: ['#9c5037', '#703628', '#47211d'],
    foliage: ['#e56936', '#f8a13f', '#ffd066', '#b23a29'],
    trunk: '#633529',
    water: ['#ffe36b', '#ff6a1e'],
    foam: '#fff2b0',
    rock: ['#d48863', '#8f4534'],
    pillar: ['#d9ab86', '#986148'],
    accent: '#ff9d45',
    ambient: 'embers',
    ambientColor: '#ffb75a',
    landmark: 'fort',
    arenaSky: ['#63387f', '#e07962', '#ffd08a'],
    arenaFloor: ['#f1c9a0', '#dca57c', '#bd7e5e'],
    arenaTile: ['#f8dab9', '#e5b790'],
    arenaEdge: ['#a85a41', '#70382e'],
    arenaBanner: ['#b5412f', '#ffcf6b'],
    arenaFrame: '#f6dcc0',
  },
  aqualis: {
    sky: ['#28499e', '#4b8fd6', '#bfe6f5'],
    sun: '#e8f8ff',
    sunGlow: 'rgba(170, 220, 255, 0.55)',
    cloud: '#f1f8ff',
    cloudShade: '#a8c2e8',
    far: ['#2f5b9e', '#487bb8', '#6ba3cf'],
    grass: ['#93e2cb', '#58bdb6', '#3796a3'],
    grassDot: ['#c3f5e4', '#3fa3aa', '#ffe5a6'],
    path: ['#f0f5e6', '#c2d5cc'],
    pathEdge: '#86a7a8',
    cliff: ['#56779a', '#3a597b', '#243b58'],
    foliage: ['#259a9b', '#5ad0be', '#9df0dc', '#1f788d'],
    trunk: '#3d5f70',
    water: ['#9deeff', '#2f7ed4'],
    foam: '#f3feff',
    rock: ['#8e9cc2', '#5c6a98'],
    pillar: ['#dce9ef', '#9ab2c6'],
    accent: '#ffd36b',
    ambient: 'spirit',
    ambientColor: '#b8f2ff',
    landmark: 'shrine',
    arenaSky: ['#2a4ea0', '#5b9cdc', '#c9ebf6'],
    arenaFloor: ['#dcebed', '#b9d3de', '#8eb1c5'],
    arenaTile: ['#e9f4f5', '#c9dfe7'],
    arenaEdge: ['#3f6d94', '#2b4c72'],
    arenaBanner: ['#c74a44', '#ffd36b'],
    arenaFrame: '#e8f5fa',
  },
  loong: {
    sky: ['#3f93d6', '#95d6ef', '#fff0c8'],
    sun: '#fff5d6',
    sunGlow: 'rgba(255, 226, 166, 0.66)',
    cloud: '#fff9e9',
    cloudShade: '#e8d2aa',
    far: ['#77b9d2', '#9ccfc9', '#e6d2a5'],
    grass: ['#b1e8bb', '#76cd9e', '#4fa987'],
    grassDot: ['#d8f7c8', '#4fa584', '#ffe590'],
    path: ['#ffe7b4', '#deb579'],
    pathEdge: '#b18a54',
    cliff: ['#c69f62', '#957348', '#644b36'],
    foliage: ['#329b78', '#6ecb9c', '#b4edb6', '#277f6d'],
    trunk: '#715539',
    water: ['#fff6df', '#f0d5a3'],
    foam: '#ffffff',
    rock: ['#d2bd96', '#95805f'],
    pillar: ['#f0dba2', '#c09c58'],
    accent: '#ffd36b',
    ambient: 'petals',
    ambientColor: '#ffe9a8',
    landmark: 'dragon',
    arenaSky: ['#3f93d6', '#9dd9ef', '#fff0ca'],
    arenaFloor: ['#f5e3be', '#e5c996', '#c9a875'],
    arenaTile: ['#fbeed2', '#ead3a8'],
    arenaEdge: ['#c9a15d', '#8f6a42'],
    arenaBanner: ['#2f9a7c', '#ffd36b'],
    arenaFrame: '#fbf1d8',
  },
};

export function theme2d(regionId: string): Theme2D {
  return THEMES[regionId] ?? THEMES.verdantglade;
}

/** Mix two hex colors. t = 0 returns a, t = 1 returns b. */
export function mixHex(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * k);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * k);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * k);
  return `rgb(${r}, ${g}, ${bl})`;
}

export function lighten(hex: string, t: number): string {
  return mixHex(hex, '#ffffff', t);
}

export function darken(hex: string, t: number): string {
  return mixHex(hex, '#241b3d', t);
}

function parseHex(hex: string): [number, number, number] {
  let h = hex.trim();
  if (h.startsWith('rgb')) {
    const m = h.match(/\d+/g);
    if (m && m.length >= 3) return [Number(m[0]), Number(m[1]), Number(m[2])];
  }
  if (h.startsWith('#')) h = h.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
