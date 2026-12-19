/** Visual palette for each region's 3D scene (sky, light, ground and props). */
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
  wall: number;
  base: number;
  water: number;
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
}

export const REGION_THEMES: Record<string, RegionTheme> = {
  verdantglade: {
    skyTop: '#2c6fb5',
    skyMid: '#7cc4c9',
    skyBottom: '#d7efc4',
    fog: 0xa9d6c2,
    fogNear: 16,
    fogFar: 34,
    sun: 0xfff3d0,
    sunIntensity: 2.7,
    hemiSky: 0xcdeaff,
    hemiGround: 0x3f6a34,
    hemiIntensity: 1.55,
    floor: 0x4f9a52,
    floorAlt: 0x58a55a,
    grass: 0x63b65e,
    path: 0xcaa96c,
    wall: 0x2f6b3f,
    base: 0x3f8048,
    water: 0x3f9fd6,
    waterEmissive: 0x0b2e4a,
    lava: 0xff7a1f,
    lavaEmissive: 0xff5a10,
    cloud: 0xe3eef8,
    trunk: 0x7a5233,
    leaf: [0x2f8f4a, 0x46a85a, 0x227a43],
    rock: 0x8d948c,
    pillar: 0xb9b3a3,
    mote: 0xfff4a0,
    fogTile: 0x2c3a72,
  },
  cinder: {
    skyTop: '#3a1d52',
    skyMid: '#c8543c',
    skyBottom: '#f4b066',
    fog: 0xd98a5c,
    fogNear: 16,
    fogFar: 34,
    sun: 0xffc27a,
    sunIntensity: 2.8,
    hemiSky: 0xffd2a8,
    hemiGround: 0x531f14,
    hemiIntensity: 1.4,
    floor: 0xb56b3f,
    floorAlt: 0xbd7445,
    grass: 0xc47c44,
    path: 0xe7c286,
    wall: 0x6b3524,
    base: 0x8a4c30,
    water: 0xd9642e,
    waterEmissive: 0x3a1004,
    lava: 0xff7a1f,
    lavaEmissive: 0xff5a10,
    cloud: 0xf2d8c0,
    trunk: 0x6b3f2a,
    leaf: [0xc2562e, 0xd98a3a, 0xa8452a],
    rock: 0x8a4a34,
    pillar: 0xb08a6a,
    mote: 0xffb347,
    fogTile: 0x3a2140,
  },
  aqualis: {
    skyTop: '#101a4a',
    skyMid: '#2b4a8c',
    skyBottom: '#7fb6d8',
    fog: 0x6d9bc6,
    fogNear: 15,
    fogFar: 32,
    sun: 0xbfe0ff,
    sunIntensity: 2.3,
    hemiSky: 0xa5ccff,
    hemiGround: 0x1c3554,
    hemiIntensity: 1.5,
    floor: 0x4a8a9a,
    floorAlt: 0x5293a2,
    grass: 0x5a9aa8,
    path: 0xd9c48a,
    wall: 0x1f4a6b,
    base: 0x1b4668,
    water: 0x1e5c9a,
    waterEmissive: 0x071c38,
    lava: 0xff7a1f,
    lavaEmissive: 0xff5a10,
    cloud: 0xe3eef8,
    trunk: 0x5c7a7a,
    leaf: [0x3f8a8a, 0x57a0a0, 0x2f706e],
    rock: 0x5f5a86,
    pillar: 0x9aa8b8,
    mote: 0x9fe0ff,
    fogTile: 0x1d2c5c,
  },
  loong: {
    skyTop: '#1f3f6b',
    skyMid: '#68a6c6',
    skyBottom: '#f2d49a',
    fog: 0xcac09c,
    fogNear: 16,
    fogFar: 34,
    sun: 0xffe2a8,
    sunIntensity: 2.7,
    hemiSky: 0xfff0d0,
    hemiGround: 0x35564a,
    hemiIntensity: 1.5,
    floor: 0x4f9080,
    floorAlt: 0x579a88,
    grass: 0x5fa88e,
    path: 0xd9bd7a,
    wall: 0x2b5a58,
    base: 0x3c7466,
    water: 0xdfe9f4,
    waterEmissive: 0x4a5a66,
    lava: 0xff7a1f,
    lavaEmissive: 0xff5a10,
    cloud: 0xe6eef8,
    trunk: 0x6a5236,
    leaf: [0x3f9a7a, 0x57b08c, 0x2f8168],
    rock: 0x8a7a5a,
    pillar: 0xc9b27a,
    mote: 0xffe08a,
    fogTile: 0x2d3d5e,
  },
};

export function themeFor(regionId: string): RegionTheme {
  return REGION_THEMES[regionId] ?? REGION_THEMES.verdantglade;
}
