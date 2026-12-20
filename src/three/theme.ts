/** Visual palette and mood for each region's 3D world and battle arena. */
export interface RegionTheme {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  fog: number;
  fogNear: number;
  fogFar: number;
  sun: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  floor: number;
  floorAlt: number;
  grass: number;
  path: number;
  pathEdge: number;
  wall: number;
  base: number;
  water: number;
  waterDeep: number;
  waterEmissive: number;
  lava: number;
  lavaEmissive: number;
  cloud: number;
  trunk: number;
  leaf: number[];
  rock: number;
  pillar: number;
  mote: number;
  fogTile: number;
  mist: number;
  accent: number;
  flowers: number[];
}

export const REGION_THEMES: Record<string, RegionTheme> = {
  verdantglade: {
    skyTop: '#1f6fba',
    skyMid: '#74c9c6',
    skyBottom: '#f4efc0',
    fog: 0xa9dfc8,
    fogNear: 20,
    fogFar: 44,
    sun: 0xfff0c4,
    sunIntensity: 3.0,
    hemiSky: 0xd8f3ff,
    hemiGround: 0x3f7a3a,
    hemiIntensity: 1.62,
    floor: 0x4fa257,
    floorAlt: 0x5aad5f,
    grass: 0x6cc45f,
    path: 0xe0c07b,
    pathEdge: 0xb48a50,
    wall: 0x2f6b3f,
    base: 0x3f8a4c,
    water: 0x3fa6dc,
    waterDeep: 0x1c6aa8,
    waterEmissive: 0x0e3a58,
    lava: 0xff7a1f,
    lavaEmissive: 0xff5a10,
    cloud: 0xf2f7ef,
    trunk: 0x7a5233,
    leaf: [0x2f9a52, 0x52be62, 0x237f4a, 0x7ad46a],
    rock: 0x8d9a8a,
    pillar: 0xd6cfb8,
    mote: 0xfff3a0,
    fogTile: 0x2c3f7a,
    mist: 0xcfe9ff,
    accent: 0x9cff7a,
    flowers: [0xfff2a8, 0xffa8c8, 0xffffff, 0xffd36b],
  },
  cinder: {
    skyTop: '#3b1d66',
    skyMid: '#b94a52',
    skyBottom: '#ffb25c',
    fog: 0xe09566,
    fogNear: 20,
    fogFar: 44,
    sun: 0xffc27a,
    sunIntensity: 3.1,
    hemiSky: 0xffd2a8,
    hemiGround: 0x5a2014,
    hemiIntensity: 1.46,
    floor: 0xb5623f,
    floorAlt: 0xc06e46,
    grass: 0xc88448,
    path: 0xf0ca8a,
    pathEdge: 0x9a4a2c,
    wall: 0x6b2f24,
    base: 0x7a3a2a,
    water: 0xff7b2a,
    waterDeep: 0x9a2a12,
    waterEmissive: 0xff4a10,
    lava: 0xff8a28,
    lavaEmissive: 0xff4a0e,
    cloud: 0xf2d0b0,
    trunk: 0x5a3426,
    leaf: [0xd2622e, 0xf09a3e, 0xa8442a, 0xffb347],
    rock: 0x8f4432,
    pillar: 0xb58460,
    mote: 0xffb347,
    fogTile: 0x452348,
    mist: 0xffc8a0,
    accent: 0xff8a3c,
    flowers: [0xffcf6b, 0xff7a54],
  },
  aqualis: {
    skyTop: '#0e1b52',
    skyMid: '#234a96',
    skyBottom: '#78b6e0',
    fog: 0x5d8cc4,
    fogNear: 20,
    fogFar: 44,
    sun: 0xbfe0ff,
    sunIntensity: 2.65,
    hemiSky: 0xa5ccff,
    hemiGround: 0x173350,
    hemiIntensity: 1.62,
    floor: 0x3f8a9e,
    floorAlt: 0x4a97aa,
    grass: 0x4f9da8,
    path: 0xe0cc94,
    pathEdge: 0x6a7f9a,
    wall: 0x1c4a70,
    base: 0x143c62,
    water: 0x1f66b0,
    waterDeep: 0x0b2a66,
    waterEmissive: 0x0a3a80,
    lava: 0xff7a1f,
    lavaEmissive: 0xff5a10,
    cloud: 0xe3eef8,
    trunk: 0x456a78,
    leaf: [0x3f9aa0, 0x5fc0bc, 0x2b7682, 0x8ae6d6],
    rock: 0x5a5a8c,
    pillar: 0x9eb6cc,
    mote: 0x9fe8ff,
    fogTile: 0x1b2c66,
    mist: 0xbfe0ff,
    accent: 0x55e6e0,
    flowers: [0x9fe8ff, 0xffd9a0, 0xd8c4ff],
  },
  loong: {
    skyTop: '#1c4a8a',
    skyMid: '#5fa8d4',
    skyBottom: '#ffe0a4',
    fog: 0xdfd3b0,
    fogNear: 20,
    fogFar: 44,
    sun: 0xffe2a8,
    sunIntensity: 2.95,
    hemiSky: 0xfff0d0,
    hemiGround: 0x2f5a50,
    hemiIntensity: 1.58,
    floor: 0x4f9a8c,
    floorAlt: 0x5da698,
    grass: 0x62b096,
    path: 0xe8cc88,
    pathEdge: 0x9a7a44,
    wall: 0x285a56,
    base: 0x3c8478,
    water: 0xf6e8c4,
    waterDeep: 0xc9a86a,
    waterEmissive: 0x7a6a40,
    lava: 0xff7a1f,
    lavaEmissive: 0xff5a10,
    cloud: 0xfff4dc,
    trunk: 0x6a5236,
    leaf: [0x3f9a7a, 0x5fc09a, 0x2f8168],
    rock: 0x8a7a5a,
    pillar: 0xdcc488,
    mote: 0xffe08a,
    fogTile: 0x2d4472,
    mist: 0xfff0d0,
    accent: 0x53d6a8,
    flowers: [0xffd36b, 0x7be8c0],
  },
};

export function themeFor(regionId: string): RegionTheme {
  return REGION_THEMES[regionId] ?? REGION_THEMES.verdantglade;
}
