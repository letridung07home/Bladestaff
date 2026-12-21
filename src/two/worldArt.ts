import { MAP_H, MAP_W } from '../game/world';

type Ctx = CanvasRenderingContext2D;

/** Painted orthographic world tile size in world pixels. */
export const TILE = 96;
/** Natural painted border around the 11 x 12 region map, in tiles. */
export const PAD_L = 2;
export const PAD_R = 2;
export const PAD_T = 5;
export const PAD_B = 1;
export const WORLD_X = -PAD_L * TILE;
export const WORLD_Y = -PAD_T * TILE;
export const WORLD_W = (MAP_W + PAD_L + PAD_R) * TILE;
export const WORLD_H = (MAP_H + PAD_T + PAD_B) * TILE;
/** Resolution multiplier of the cached ground painting. */
export const GROUND_SCALE = 1.5;

export interface Pt {
  x: number;
  y: number;
}

/** Centre of tile (x, y) in world pixels. */
export function gridAt(x: number, y: number): Pt {
  return { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE };
}

/** Inverse of gridAt: world pixels to fractional tile coordinates (round to the nearest tile). */
export function tileAtWorld(wx: number, wy: number): Pt {
  return { x: wx / TILE - 0.5, y: wy / TILE - 0.5 };
}

export function tRand(x: number, y: number, salt: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

interface GroundPalette {
  base: [string, string, string];
  outer: [string, string, string];
  patches: [string, string, string, string];
  dabs: [string, string];
  tuft: [string, string];
  flowers: string[];
  path: [string, string];
  pathStone: [string, string];
  pathLine: string;
  water: [string, string, string];
  waterBank: string;
  cloud: [string, string, string];
  cloudBank: string;
  lava: [string, string, string];
  lavaCrust: [string, string];
  outline: string;
}

const PALETTES: Record<string, GroundPalette> = {
  verdantglade: {
    base: ['#a3e27c', '#76c96c', '#52aa5d'],
    outer: ['#6cb56e', '#4c9a63', '#3a8358'],
    patches: ['rgba(214,246,154,0.3)', 'rgba(54,146,88,0.24)', 'rgba(255,240,172,0.18)', 'rgba(38,116,78,0.2)'],
    dabs: ['rgba(255,255,230,0.16)', 'rgba(34,104,70,0.14)'],
    tuft: ['#c8ef8e', '#3d9256'],
    flowers: ['#fff6d8', '#ffe07a', '#ffc0d8', '#c9b6ff'],
    path: ['#fbe8b8', '#e7c07e'],
    pathStone: ['#fff1cc', '#d7a968'],
    pathLine: 'rgba(96,62,62,0.52)',
    water: ['#a2edf5', '#4fb4e8', '#2c7fc8'],
    waterBank: '#d9b77a',
    cloud: ['#fffdf4', '#eef7ff', '#cfe9f5'],
    cloudBank: '#d8c49a',
    lava: ['#ffe36a', '#ff9a2e', '#d9431f'],
    lavaCrust: ['#a6583c', '#6b302c'],
    outline: '#57384a',
  },
  cinder: {
    base: ['#e6a060', '#c97a4c', '#a3583e'],
    outer: ['#a65e43', '#874838', '#6c3733'],
    patches: ['rgba(255,200,120,0.26)', 'rgba(104,42,38,0.24)', 'rgba(255,150,80,0.17)', 'rgba(66,28,34,0.2)'],
    dabs: ['rgba(255,232,180,0.15)', 'rgba(88,34,34,0.18)'],
    tuft: ['#f0b070', '#8f4638'],
    flowers: ['#ffd36b', '#ff9a5a', '#ffe8b0'],
    path: ['#f9d9a2', '#dfa468'],
    pathStone: ['#ffe6b8', '#c98a56'],
    pathLine: 'rgba(86,44,48,0.58)',
    water: ['#ffe36b', '#ff9a2e', '#d9431f'],
    waterBank: '#7c3a32',
    cloud: ['#ffe7d2', '#f8cba9', '#e9a586'],
    cloudBank: '#c78568',
    lava: ['#ffe36a', '#ff9a2e', '#d9431f'],
    lavaCrust: ['#a8543a', '#64292a'],
    outline: '#47232f',
  },
  aqualis: {
    base: ['#6cc4b8', '#459ca4', '#2f7a8e'],
    outer: ['#3f8891', '#307182', '#275c73'],
    patches: ['rgba(160,235,220,0.25)', 'rgba(22,76,108,0.26)', 'rgba(190,220,255,0.15)', 'rgba(18,56,92,0.2)'],
    dabs: ['rgba(220,250,255,0.14)', 'rgba(16,58,90,0.18)'],
    tuft: ['#9ce6d6', '#2a6f86'],
    flowers: ['#d8f6ff', '#ffd0e4', '#fff2c0', '#b8c8ff'],
    path: ['#e6f2f2', '#b6d0d8'],
    pathStone: ['#f6fcfb', '#9ab8c8'],
    pathLine: 'rgba(52,70,104,0.55)',
    water: ['#6ab8f0', '#2f78cc', '#1b4a9a'],
    waterBank: '#7196ac',
    cloud: ['#f1f8ff', '#cfe4f5', '#a8c2e8'],
    cloudBank: '#8ea8c8',
    lava: ['#ffe36a', '#ff9a2e', '#d9431f'],
    lavaCrust: ['#a8543a', '#64292a'],
    outline: '#28385a',
  },
  loong: {
    base: ['#b8e9bc', '#80cf9e', '#58ad88'],
    outer: ['#74b79a', '#58a089', '#488a7c'],
    patches: ['rgba(232,250,204,0.28)', 'rgba(42,128,108,0.24)', 'rgba(255,230,150,0.19)', 'rgba(32,102,94,0.19)'],
    dabs: ['rgba(255,250,220,0.17)', 'rgba(30,96,86,0.15)'],
    tuft: ['#c8efbf', '#3f8f7a'],
    flowers: ['#ffe58a', '#fff6d8', '#ffd0a0', '#c8f5d8'],
    path: ['#fbe7b6', '#dfb77a'],
    pathStone: ['#fff2cf', '#cfa260'],
    pathLine: 'rgba(86,58,58,0.54)',
    water: ['#fff8e6', '#f3ddb0', '#d6b27a'],
    waterBank: '#c49a62',
    cloud: ['#fff8e6', '#f3ddb0', '#d6b27a'],
    cloudBank: '#c49a62',
    lava: ['#ffe36a', '#ff9a2e', '#d9431f'],
    lavaCrust: ['#a8543a', '#64292a'],
    outline: '#49384c',
  },
};

function paletteFor(regionId: string): GroundPalette {
  return PALETTES[regionId] ?? PALETTES.verdantglade;
}

function fillTile(ctx: Ctx, cx: number, cy: number, colors: [string, string, string], x = 0, y = 0): void {
  // Edges share the mid tone so adjacent painted tiles blend instead of forming a diagonal checkerboard.
  ctx.fillStyle = colors[1];
  ctx.fillRect(cx - TILE / 2, cy - TILE / 2, TILE, TILE);
  const r1 = tRand(x, y, 2);
  const r2 = tRand(x, y, 3);
  const r3 = tRand(x, y, 4);
  const ox = (r1 - 0.5) * 20;
  const oy = (r2 - 0.5) * 20;
  const g = ctx.createRadialGradient(cx + ox - 8, cy + oy - 10, 3, cx + ox, cy + oy, TILE * 0.68);
  g.addColorStop(0, colors[0]);
  g.addColorStop(0.52, colors[1]);
  g.addColorStop(1, colors[1]);
  ctx.fillStyle = g;
  ctx.fillRect(cx - TILE / 2, cy - TILE / 2, TILE, TILE);
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = colors[2];
  ctx.beginPath();
  ctx.ellipse(cx + (r3 - 0.5) * 28, cy + (r2 - 0.5) * 28, 24, 17, r1 * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function clipTile(ctx: Ctx, cx: number, cy: number): void {
  ctx.beginPath();
  ctx.rect(cx - TILE / 2, cy - TILE / 2, TILE, TILE);
  ctx.clip();
}

function blob(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, Math.PI * 2);
  ctx.fill();
}

function paintBrushwork(ctx: Ctx, cx: number, cy: number, x: number, y: number, pal: GroundPalette): void {
  for (let i = 0; i < 4; i++) {
    const bx = cx + (tRand(x, y, 10 + i) - 0.5) * 46;
    const by = cy + (tRand(x, y, 20 + i) - 0.5) * 46;
    const rx = 17 + tRand(x, y, 30 + i) * 12;
    const ry = 10 + tRand(x, y, 40 + i) * 7;
    blob(ctx, bx, by, rx, ry, (tRand(x, y, 50 + i) - 0.5) * 1.6, pal.patches[i % pal.patches.length]);
  }
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const dx = cx + (tRand(x, y, 60 + i) - 0.5) * TILE * 0.78;
    const dy = cy + (tRand(x, y, 70 + i) - 0.5) * TILE * 0.78;
    const len = 8 + tRand(x, y, 80 + i) * 14;
    const ang = 0.35 + (tRand(x, y, 90 + i) - 0.5) * 1.0;
    ctx.strokeStyle = i % 2 ? pal.dabs[0] : pal.dabs[1];
    ctx.lineWidth = 2.4 + tRand(x, y, 95 + i) * 2.4;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.quadraticCurveTo(dx + Math.cos(ang) * len * 0.5, dy + Math.sin(ang) * len * 0.5 - 3, dx + Math.cos(ang) * len, dy + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTuft(ctx: Ctx, tx: number, ty: number, pal: GroundPalette, x: number, y: number, idx: number, scale: number): void {
  const sway = (tRand(x + idx, y, 111) - 0.5) * 2.2;
  const blades: [number, number, number][] = [
    [-4.2 * scale, 0, -7.5 * scale + sway],
    [0, 0, 0.6 * scale + sway],
    [4.2 * scale, 0, 7.5 * scale + sway],
  ];
  ctx.save();
  ctx.translate(tx, ty);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(38, 42, 70, 0.32)';
  ctx.lineWidth = 4.2 * scale;
  for (const [bx, by, tip] of blades) {
    ctx.beginPath();
    ctx.moveTo(bx * 0.55, by);
    ctx.quadraticCurveTo(bx * 0.9, -5 * scale, tip, -11 * scale);
    ctx.stroke();
  }
  ctx.lineWidth = 2.3 * scale;
  for (let i = 0; i < blades.length; i++) {
    const [bx, , tip] = blades[i];
    ctx.strokeStyle = i === 1 ? pal.tuft[1] : pal.tuft[0];
    ctx.beginPath();
    ctx.moveTo(bx * 0.55, 0);
    ctx.quadraticCurveTo(bx * 0.9, -5 * scale, tip, -11 * scale);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFlower(ctx: Ctx, fx: number, fy: number, color: string, scale: number, rot: number): void {
  ctx.save();
  ctx.translate(fx, fy);
  blob(ctx, 1.8, 3, 5.4 * scale, 2.4 * scale, 0, 'rgba(36, 40, 68, 0.18)');
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(58, 44, 80, 0.42)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 4 * scale, Math.sin(a) * 3.2 * scale, 2.8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe07a';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(116, 68, 32, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

function drawPebble(ctx: Ctx, px: number, py: number, scale: number, pal: GroundPalette, seedX: number, seedY: number): void {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate((tRand(seedX, seedY, 141) - 0.5) * 1.4);
  ctx.fillStyle = pal.pathStone[1];
  ctx.strokeStyle = 'rgba(54, 40, 74, 0.38)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.5 * scale, 3.6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  blob(ctx, -1.5 * scale, -1.2 * scale, 2.2 * scale, 1.1 * scale, -0.4, 'rgba(255, 255, 255, 0.45)');
  ctx.restore();
}

function sameKind(regionId: string, ch: string | null, kind: 'water' | 'cloud' | 'lava' | 'path'): boolean {
  if (ch === null) return false;
  if (kind === 'water') return ch === '~' && regionId !== 'loong';
  if (kind === 'cloud') return ch === '~' && regionId === 'loong';
  if (kind === 'lava') return ch === 'l';
  return ch === 'p';
}

function neighborAt(map: string[], x: number, y: number, dx: number, dy: number): string | null {
  const ny = y + dy;
  const nx = x + dx;
  if (ny < 0 || ny >= map.length) return null;
  const row = map[ny];
  if (!row || nx < 0 || nx >= row.length) return null;
  return row[nx] ?? null;
}

type Side = 'n' | 'e' | 's' | 'w';

/** Painted bank strip on a terrain tile edge that touches different ground. */
function drawBankStrip(
  ctx: Ctx,
  side: Side,
  cx: number,
  cy: number,
  outer: string,
  inner: string,
  outline: string,
  accent: string,
  x: number,
  y: number,
  seed: number,
): void {
  const angle = side === 'n' ? 0 : side === 'e' ? Math.PI / 2 : side === 's' ? Math.PI : -Math.PI / 2;
  const half = TILE / 2;
  const th = 11 + tRand(x, y, seed) * 4;
  const w1 = (tRand(x, y, seed + 1) - 0.5) * 9;
  const w2 = (tRand(x, y, seed + 2) - 0.5) * 9;
  const w3 = (tRand(x, y, seed + 3) - 0.5) * 9;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-half - 1, -half - 1);
  ctx.lineTo(half + 1, -half - 1);
  ctx.lineTo(half + 1, -half + th);
  ctx.quadraticCurveTo(half * 0.55, -half + th + w1, half * 0.1, -half + th + w2);
  ctx.quadraticCurveTo(-half * 0.45, -half + th + w3, -half - 1, -half + th);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -half, 0, -half + th + 8);
  g.addColorStop(0, outer);
  g.addColorStop(1, inner);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-half * 0.74, -half + th + 3);
  ctx.quadraticCurveTo(0, -half + th + 5 + w2 * 0.4, half * 0.74, -half + th + 2);
  ctx.stroke();
  ctx.restore();
}

function drawLily(ctx: Ctx, lx: number, ly: number, scale: number, regionId: string): void {
  ctx.save();
  ctx.translate(lx, ly);
  blob(ctx, 1.5, 2.5, 14 * scale, 7.5 * scale, 0.15, 'rgba(8, 40, 80, 0.22)');
  ctx.fillStyle = regionId === 'aqualis' ? '#4fb8a2' : '#66c26c';
  ctx.strokeStyle = 'rgba(38, 62, 72, 0.58)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14 * scale, 7.5 * scale, 0.2, 0.28, Math.PI * 2 - 0.2);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  blob(ctx, -3 * scale, -2 * scale, 6 * scale, 2.4 * scale, -0.3, 'rgba(255, 255, 255, 0.26)');
  if (regionId === 'aqualis' || scale > 1.02) {
    drawFlower(ctx, 4 * scale, -3 * scale, regionId === 'aqualis' ? '#ffd0e4' : '#fff4e0', 1.1 * scale, 0.3);
  }
  ctx.restore();
}

function paintGrassTile(
  ctx: Ctx,
  cx: number,
  cy: number,
  x: number,
  y: number,
  pal: GroundPalette,
  wall: boolean,
  rich: boolean,
): void {
  ctx.save();
  clipTile(ctx, cx, cy);
  fillTile(ctx, cx, cy, pal.base, x, y);
  paintBrushwork(ctx, cx, cy, x, y, pal);
  if (wall) {
    blob(ctx, cx, cy + 9, 35, 16, 0, 'rgba(34, 28, 56, 0.22)');
    blob(ctx, cx - 2, cy + 6, 25, 11, 0, 'rgba(118, 82, 60, 0.3)');
  }
  const tuftCount = rich ? 4 : 2 + (tRand(x, y, 220) > 0.5 ? 1 : 0);
  for (let i = 0; i < tuftCount; i++) {
    const tx = cx + (tRand(x + i, y, 221) - 0.5) * 72;
    const ty = cy + (tRand(x, y + i, 222) - 0.5) * 66;
    drawTuft(ctx, tx, ty, pal, x, y, i, 0.82 + tRand(x + i, y, 223) * 0.35);
  }
  const flowerCount = rich ? 1 + (tRand(x, y, 224) > 0.45 ? 1 : 0) : tRand(x, y, 225) > 0.64 ? 1 : 0;
  for (let i = 0; i < flowerCount; i++) {
    const fx = cx + (tRand(x + i, y, 226) - 0.5) * 66;
    const fy = cy + (tRand(x, y + i, 227) - 0.5) * 58;
    const color = pal.flowers[Math.floor(tRand(x + i, y, 228) * pal.flowers.length) % pal.flowers.length];
    drawFlower(ctx, fx, fy, color, 0.84 + tRand(x, y + i, 229) * 0.32, tRand(x, y + i, 230) * 2);
  }
  if (tRand(x, y, 231) > 0.52) {
    drawPebble(ctx, cx + (tRand(x, y, 232) - 0.5) * 64, cy + (tRand(x, y, 233) - 0.5) * 58, 0.8 + tRand(x, y, 234) * 0.4, pal, x, y + 4);
  }
  blob(ctx, cx - 20, cy - 24, 30, 15, -0.35, 'rgba(255, 255, 255, 0.07)');
  ctx.restore();
}

function paintWaterTile(
  ctx: Ctx,
  cx: number,
  cy: number,
  x: number,
  y: number,
  regionId: string,
  pal: GroundPalette,
  map: string[],
): void {
  const r1 = tRand(x, y, 241);
  const r2 = tRand(x, y, 242);
  const r3 = tRand(x, y, 243);
  ctx.save();
  clipTile(ctx, cx, cy);
  fillTile(ctx, cx, cy, pal.water, x, y);
  for (let i = 0; i < 3; i++) {
    const bx = cx + (tRand(x, y, 244 + i) - 0.5) * 66;
    const by = cy + (tRand(x, y, 250 + i) - 0.5) * 66;
    blob(ctx, bx, by, 25 + tRand(x, y, 256 + i) * 12, 14 + tRand(x, y, 262 + i) * 8, tRand(x, y, 268 + i) * 1.3, i % 2 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(10, 48, 110, 0.18)');
  }
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const sx = cx + (tRand(x + i, y, 274) - 0.5) * 58;
    const sy = cy + (tRand(x, y + i, 275) - 0.5) * 58;
    const len = 8 + tRand(x + i, y, 276) * 10;
    ctx.beginPath();
    ctx.moveTo(sx - len, sy);
    ctx.quadraticCurveTo(sx - len * 0.4, sy - 3.5, sx, sy);
    ctx.quadraticCurveTo(sx + len * 0.4, sy + 3.5, sx + len, sy);
    ctx.stroke();
  }
  ctx.restore();
  if (r2 > 0.54) {
    drawLily(ctx, cx + (r1 - 0.5) * 34, cy + (r3 - 0.5) * 30, 0.86 + r1 * 0.32, regionId);
  }
  const sides: [Side, number, number][] = [
    ['n', 0, -1],
    ['e', 1, 0],
    ['s', 0, 1],
    ['w', -1, 0],
  ];
  for (const [side, dx, dy] of sides) {
    if (!sameKind(regionId, neighborAt(map, x, y, dx, dy), 'water')) {
      drawBankStrip(ctx, side, cx, cy, pal.base[2], pal.waterBank, pal.outline, 'rgba(255, 255, 255, 0.58)', x, y, 280);
    }
  }
  ctx.restore();
}

function paintCloudTile(
  ctx: Ctx,
  cx: number,
  cy: number,
  x: number,
  y: number,
  regionId: string,
  pal: GroundPalette,
  map: string[],
): void {
  ctx.save();
  clipTile(ctx, cx, cy);
  fillTile(ctx, cx, cy, pal.cloud, x, y);
  const r1 = tRand(x, y, 291);
  for (let i = 0; i < 3; i++) {
    blob(
      ctx,
      cx + (tRand(x, y, 292 + i) - 0.5) * 62,
      cy + (tRand(x, y, 298 + i) - 0.5) * 62,
      26 + tRand(x, y, 304 + i) * 12,
      15 + tRand(x, y, 310 + i) * 8,
      tRand(x, y, 316 + i) * 1.4,
      i % 2 ? 'rgba(255, 255, 255, 0.42)' : 'rgba(188, 138, 82, 0.16)',
    );
  }
  const puffs: [number, number, number][] = [
    [-22, -18, 23],
    [20, -15, 25],
    [-4, -30, 21],
    [27, 15, 20],
    [-24, 19, 21],
    [-2, 10, 25],
  ];
  for (let i = 0; i < puffs.length; i++) {
    const [px, py, pr] = puffs[i];
    const jx = (tRand(x + i, y, 322) - 0.5) * 9;
    const jy = (tRand(x, y + i, 323) - 0.5) * 9;
    const rr = pr * (0.9 + tRand(x + i, y + i, 324) * 0.24);
    const g = ctx.createRadialGradient(cx + px + jx - rr * 0.35, cy + py + jy - rr * 0.4, 2, cx + px + jx, cy + py + jy, rr * 1.15);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, pal.cloud[0]);
    g.addColorStop(1, pal.cloud[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx + px + jx, cy + py + jy, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.strokeStyle = 'rgba(170, 120, 68, 0.3)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const sx = cx + (r1 - 0.5) * 36 + i * 14 - 8;
    const sy = cy + (tRand(x, y, 330 + i) - 0.5) * 38;
    ctx.beginPath();
    ctx.moveTo(sx - 14, sy);
    ctx.quadraticCurveTo(sx - 6, sy - 6, sx, sy);
    ctx.quadraticCurveTo(sx + 6, sy + 6, sx + 14, sy - 1);
    ctx.stroke();
  }
  ctx.restore();
  const sides: [Side, number, number][] = [
    ['n', 0, -1],
    ['e', 1, 0],
    ['s', 0, 1],
    ['w', -1, 0],
  ];
  for (const [side, dx, dy] of sides) {
    if (!sameKind(regionId, neighborAt(map, x, y, dx, dy), 'cloud')) {
      drawBankStrip(ctx, side, cx, cy, pal.base[2], pal.cloudBank, pal.outline, 'rgba(255, 250, 226, 0.68)', x, y, 336);
    }
  }
  ctx.restore();
}

function drawLavaPlate(ctx: Ctx, px: number, py: number, rx: number, ry: number, rot: number, pal: GroundPalette, seed: number): void {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(rot);
  const n = 7;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rad = 0.84 + tRand(px + i, py, 350 + seed) * 0.26;
    const vx = Math.cos(a) * rx * rad;
    const vy = Math.sin(a) * ry * rad;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
  g.addColorStop(0, pal.lavaCrust[0]);
  g.addColorStop(1, pal.lavaCrust[1]);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-rx * 0.22, -ry * 0.26, rx * 0.46, ry * 0.32, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 190, 120, 0.22)';
  ctx.fill();
  ctx.restore();
}

function paintLavaTile(
  ctx: Ctx,
  cx: number,
  cy: number,
  x: number,
  y: number,
  regionId: string,
  pal: GroundPalette,
  map: string[],
): void {
  const r1 = tRand(x, y, 361);
  const r2 = tRand(x, y, 362);
  const r3 = tRand(x, y, 363);
  ctx.save();
  clipTile(ctx, cx, cy);
  fillTile(ctx, cx, cy, pal.lava, x, y);
  for (let i = 0; i < 3; i++) {
    blob(
      ctx,
      cx + (tRand(x, y, 364 + i) - 0.5) * 62,
      cy + (tRand(x, y, 370 + i) - 0.5) * 62,
      22 + tRand(x, y, 376 + i) * 14,
      14 + tRand(x, y, 382 + i) * 8,
      tRand(x, y, 388 + i) * 1.4,
      i % 2 ? 'rgba(255, 248, 178, 0.55)' : 'rgba(186, 46, 22, 0.22)',
    );
  }
  drawLavaPlate(ctx, cx - 17 + (r1 - 0.5) * 10, cy - 18 + (r2 - 0.5) * 8, 23, 16, -0.35 + r3 * 0.3, pal, 1);
  drawLavaPlate(ctx, cx + 19 + (r2 - 0.5) * 10, cy - 9 + (r3 - 0.5) * 8, 21, 17, 0.35 + r1 * 0.3, pal, 2);
  drawLavaPlate(ctx, cx - 3 + (r3 - 0.5) * 12, cy + 23 + (r1 - 0.5) * 8, 27, 15, 0.1 + r2 * 0.2, pal, 3);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 246, 176, 0.86)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 40, cy + 2 + r1 * 6);
  ctx.quadraticCurveTo(cx - 22, cy - 4, cx - 2, cy + 4);
  ctx.quadraticCurveTo(cx + 16, cy + 12, cx + 38, cy + 3 + r2 * 6);
  ctx.stroke();
  ctx.restore();
  const sides: [Side, number, number][] = [
    ['n', 0, -1],
    ['e', 1, 0],
    ['s', 0, 1],
    ['w', -1, 0],
  ];
  for (const [side, dx, dy] of sides) {
    if (!sameKind(regionId, neighborAt(map, x, y, dx, dy), 'lava')) {
      drawBankStrip(ctx, side, cx, cy, pal.base[2], pal.lavaCrust[1], pal.outline, 'rgba(255, 170, 84, 0.72)', x, y, 394);
    }
  }
  ctx.restore();
}

function paintPathTile(
  ctx: Ctx,
  cx: number,
  cy: number,
  x: number,
  y: number,
  regionId: string,
  pal: GroundPalette,
  map: string[],
): void {
  const r1 = tRand(x, y, 401);
  const r2 = tRand(x, y, 402);
  const r3 = tRand(x, y, 403);
  ctx.save();
  clipTile(ctx, cx, cy);
  fillTile(ctx, cx, cy, pal.base, x, y);
  paintBrushwork(ctx, cx, cy, x, y, pal);
  const n = sameKind(regionId, neighborAt(map, x, y, 0, -1), 'path');
  const e = sameKind(regionId, neighborAt(map, x, y, 1, 0), 'path');
  const s = sameKind(regionId, neighborAt(map, x, y, 0, 1), 'path');
  const w = sameKind(regionId, neighborAt(map, x, y, -1, 0), 'path');
  const insN = n ? 0 : 9 + r1 * 5;
  const insE = e ? 0 : 9 + r2 * 5;
  const insS = s ? 0 : 9 + r3 * 5;
  const insW = w ? 0 : 9 + r1 * 4;
  const half = TILE / 2;
  const x0 = cx - half + insW;
  const x1 = cx + half - insE;
  const y0 = cy - half + insN;
  const y1 = cy + half - insS;
  const pw = x1 - x0;
  const ph = y1 - y0;
  const rTL = insN > 0 && insW > 0 ? 22 : 0;
  const rTR = insN > 0 && insE > 0 ? 22 : 0;
  const rBR = insS > 0 && insE > 0 ? 22 : 0;
  const rBL = insS > 0 && insW > 0 ? 22 : 0;
  const shape = (): void => {
    ctx.beginPath();
    ctx.roundRect(x0, y0, pw, ph, [rTL, rTR, rBR, rBL]);
  };
  const pg = ctx.createLinearGradient(x0, y0, x1, y1);
  pg.addColorStop(0, pal.path[0]);
  pg.addColorStop(1, pal.path[1]);
  shape();
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 70, 52, 0.32)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.save();
  shape();
  ctx.clip();
  for (let i = 0; i < 4; i++) {
    blob(
      ctx,
      cx + (tRand(x, y, 404 + i) - 0.5) * pw * 0.8,
      cy + (tRand(x, y, 410 + i) - 0.5) * ph * 0.8,
      24 + tRand(x, y, 416 + i) * 12,
      13 + tRand(x, y, 422 + i) * 8,
      tRand(x, y, 428 + i) * 1.4,
      i % 2 ? 'rgba(255, 255, 255, 0.22)' : 'rgba(130, 82, 50, 0.1)',
    );
  }
  shape();
  ctx.strokeStyle = 'rgba(112, 70, 50, 0.2)';
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  shape();
  ctx.clip();
  const gap = 4.5;
  const splitX = pw * (0.44 + tRand(x, y, 436) * 0.12);
  const splitY = ph * (0.44 + tRand(x, y, 437) * 0.12);
  const colW = [splitX, pw - splitX];
  const rowH = [splitY, ph - splitY];
  const colX = [x0, x0 + splitX];
  const rowY = [y0, y0 + splitY];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const cw = colW[col];
      const chh = rowH[row];
      const cellX = colX[col];
      const cellY = rowY[row];
      const jx = (tRand(x + col * 3, y + row * 5, 430) - 0.5) * 11;
      const jy = (tRand(x + col * 5, y + row * 3, 431) - 0.5) * 11;
      const jw = (tRand(x + col, y + row, 432) - 0.5) * 11;
      const jh = (tRand(x + col, y + row, 433) - 0.5) * 11;
      const sx = Math.max(cellX + 3, cellX + gap + jx);
      const sy = Math.max(cellY + 3, cellY + gap + jy);
      const sw = Math.min(cellX + cw - 3 - sx, cw - gap * 2 + jw);
      const sh = Math.min(cellY + chh - 3 - sy, chh - gap * 2 + jh);
      if (sw < 13 || sh < 13) continue;
      const rad = 5 + tRand(x + col, y + row, 434) * 5;
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, rad);
      const sg = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
      sg.addColorStop(0, pal.pathStone[0]);
      sg.addColorStop(1, pal.pathStone[1]);
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = pal.pathLine;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + rad, sy + 5);
      ctx.lineTo(sx + sw * 0.55, sy + 4.5);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(80, 45, 42, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx + sw * 0.45, sy + sh - 5);
      ctx.lineTo(sx + sw - 5, sy + sh - 5);
      ctx.stroke();
      if (regionId === 'aqualis') {
        ctx.strokeStyle = 'rgba(214, 248, 255, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(sx + 8, sy + sh * 0.55);
        ctx.quadraticCurveTo(sx + sw * 0.3, sy + sh * 0.45, sx + sw * 0.48, sy + sh * 0.56);
        ctx.stroke();
      } else if (regionId === 'loong') {
        ctx.fillStyle = 'rgba(96, 214, 176, 0.75)';
        ctx.beginPath();
        ctx.arc(sx + sw * 0.78, sy + sh * 0.24, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(110, 76, 34, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (regionId === 'cinder') {
        ctx.fillStyle = 'rgba(255, 172, 74, 0.7)';
        ctx.beginPath();
        ctx.arc(sx + sw * 0.24, sy + sh * 0.74, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (tRand(x + col, y + row, 435) > 0.58) {
        ctx.fillStyle = 'rgba(86, 154, 86, 0.7)';
        ctx.beginPath();
        ctx.ellipse(sx + sw * 0.72, sy + sh - 4, 3.2, 1.7, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  ctx.fillStyle = pal.base[1];
  const scallop = (px: number, py: number, rad: number, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  };
  if (!n) {
    for (let i = -1; i <= 1; i++) {
      scallop(cx + i * 27 + (r1 - 0.5) * 7, y0 + 2, 9 + r2 * 4, pal.base[1]);
      scallop(cx + i * 27 + (r2 - 0.5) * 7 + 5, y0 + 1, 5 + r1 * 3, pal.base[0]);
    }
  }
  if (!s) {
    for (let i = -1; i <= 1; i++) {
      scallop(cx + i * 27 + (r2 - 0.5) * 7, y1 - 2, 9 + r3 * 4, pal.base[2]);
      scallop(cx + i * 27 + (r3 - 0.5) * 7 - 5, y1 - 1, 5 + r2 * 3, pal.base[1]);
    }
  }
  if (!w) {
    for (let i = -1; i <= 1; i++) {
      scallop(x0 + 2, cy + i * 24 + (r1 - 0.5) * 7, 8 + r3 * 4, pal.base[1]);
      scallop(x0 + 1, cy + i * 24 + (r3 - 0.5) * 7 + 4, 4.5 + r1 * 3, pal.base[0]);
    }
  }
  if (!e) {
    for (let i = -1; i <= 1; i++) {
      scallop(x1 - 2, cy + i * 24 + (r2 - 0.5) * 7, 8 + r3 * 4, pal.base[2]);
      scallop(x1 - 1, cy + i * 24 + (r1 - 0.5) * 7 - 4, 4.5 + r2 * 3, pal.base[1]);
    }
  }
  ctx.restore();
}

function paintOuterTile(ctx: Ctx, cx: number, cy: number, x: number, y: number, regionId: string, pal: GroundPalette): void {
  const r1 = tRand(x, y, 501);
  const r2 = tRand(x, y, 502);
  const r3 = tRand(x, y, 503);
  ctx.save();
  clipTile(ctx, cx, cy);
  fillTile(ctx, cx, cy, pal.outer, x, y);
  for (let i = 0; i < 5; i++) {
    blob(
      ctx,
      cx + (tRand(x, y, 504 + i) - 0.5) * TILE * 0.86,
      cy + (tRand(x, y, 510 + i) - 0.5) * TILE * 0.86,
      24 + tRand(x, y, 516 + i) * 24,
      14 + tRand(x, y, 522 + i) * 16,
      tRand(x, y, 528 + i) * 1.5,
      i % 2 ? 'rgba(255, 255, 255, 0.08)' : 'rgba(10, 22, 44, 0.2)',
    );
  }
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const dx = cx + (tRand(x, y, 534 + i) - 0.5) * TILE * 0.76;
    const dy = cy + (tRand(x, y, 540 + i) - 0.5) * TILE * 0.76;
    const len = 10 + tRand(x, y, 546 + i) * 14;
    const ang = 0.4 + (tRand(x, y, 552 + i) - 0.5) * 1.1;
    ctx.strokeStyle = i % 2 ? 'rgba(255, 244, 214, 0.10)' : 'rgba(8, 20, 38, 0.16)';
    ctx.lineWidth = 3 + tRand(x, y, 558 + i) * 2.4;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx + Math.cos(ang) * len, dy + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
  if (regionId === 'verdantglade') {
    for (let i = 0; i < 3; i++) {
      const lx = cx + (tRand(x + i, y, 561) - 0.5) * 64;
      const ly = cy + (tRand(x, y + i, 562) - 0.5) * 64;
      const rot = tRand(x + i, y + i, 563) * 2;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = i % 2 ? 'rgba(120, 190, 112, 0.78)' : 'rgba(62, 140, 92, 0.85)';
      ctx.strokeStyle = 'rgba(34, 74, 58, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220, 248, 190, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-7, -1.2);
      ctx.lineTo(6, -1.2);
      ctx.stroke();
      ctx.restore();
    }
    if (r3 > 0.45) drawTuft(ctx, cx + (r1 - 0.5) * 60, cy + (r2 - 0.5) * 60, pal, x, y, 2, 0.9);
  } else if (regionId === 'cinder') {
    for (let i = 0; i < 2; i++) {
      drawLavaPlate(ctx, cx + (tRand(x + i, y, 564) - 0.5) * 44, cy + (tRand(x, y + i, 565) - 0.5) * 42, 20 + i * 5, 13 + i * 3, tRand(x, y + i, 566) * 1.5, pal, 11 + i);
    }
    ctx.save();
    ctx.strokeStyle = `rgba(255, 160, 76, ${0.45 + r1 * 0.3})`;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const sx = cx + (r2 - 0.5) * 40;
    const sy = cy + (r3 - 0.5) * 40;
    ctx.beginPath();
    ctx.moveTo(sx - 16, sy - 4);
    ctx.lineTo(sx - 4, sy + 4);
    ctx.lineTo(sx + 8, sy - 2);
    ctx.lineTo(sx + 18, sy + 5);
    ctx.stroke();
    ctx.restore();
  } else if (regionId === 'aqualis') {
    ctx.save();
    ctx.strokeStyle = 'rgba(190, 232, 255, 0.2)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const sx = cx + (tRand(x + i, y, 567) - 0.5) * 56;
      const sy = cy + (tRand(x, y + i, 568) - 0.5) * 56;
      ctx.beginPath();
      ctx.moveTo(sx - 18, sy);
      ctx.quadraticCurveTo(sx - 8, sy - 8, sx, sy);
      ctx.quadraticCurveTo(sx + 8, sy + 8, sx + 18, sy);
      ctx.stroke();
    }
    ctx.restore();
    const glowA = 0.65 + Math.sin(x * 1.7 + y * 0.9) * 0.2;
    blob(ctx, cx + (r1 - 0.5) * 56, cy + (r2 - 0.5) * 56, 3.4, 3.4, 0, `rgba(160, 240, 255, ${glowA})`);
    if (r3 > 0.5) {
      ctx.save();
      ctx.strokeStyle = 'rgba(118, 186, 196, 0.7)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      const rx = cx + (r2 - 0.5) * 50;
      const ry = cy + 26;
      for (const ox of [-8, 0, 7]) {
        ctx.beginPath();
        ctx.moveTo(rx + ox, ry);
        ctx.quadraticCurveTo(rx + ox + 3, ry - 14, rx + ox + (ox > 0 ? 7 : -5), ry - 22);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 228, 156, 0.34)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const sx = cx + (tRand(x + i, y, 569) - 0.5) * 54;
      const sy = cy + (tRand(x, y + i, 570) - 0.5) * 54;
      ctx.beginPath();
      ctx.arc(sx, sy, 13 + i * 4, 0.2, Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
    blob(ctx, cx + (r1 - 0.5) * 58, cy + (r2 - 0.5) * 58, 3.2, 3.2, 0, 'rgba(112, 232, 192, 0.72)');
    blob(ctx, cx + (r3 - 0.5) * 58, cy + (r1 - 0.5) * 58, 2.4, 2.4, 0, 'rgba(255, 226, 140, 0.8)');
  }
  blob(ctx, cx - 18, cy - 24, 30, 15, -0.35, 'rgba(255, 255, 255, 0.045)');
  ctx.restore();
}

function paintInsideTile(ctx: Ctx, regionId: string, pal: GroundPalette, x: number, y: number, ch: string, map: string[]): void {
  const { x: cx, y: cy } = gridAt(x, y);
  if (ch === '~' && regionId === 'loong') paintCloudTile(ctx, cx, cy, x, y, regionId, pal, map);
  else if (ch === '~') paintWaterTile(ctx, cx, cy, x, y, regionId, pal, map);
  else if (ch === 'l') paintLavaTile(ctx, cx, cy, x, y, regionId, pal, map);
  else if (ch === 'p') paintPathTile(ctx, cx, cy, x, y, regionId, pal, map);
  else {
    const wall = ch === 't' || ch === '^' || ch === 'r' || ch === 'k' || ch === 'x';
    paintGrassTile(ctx, cx, cy, x, y, pal, wall, ch === ',');
  }
}

/** Bake the whole painted region map, including its natural border, into one cached canvas. */
export function buildGroundLayer(regionId: string, map: string[]): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(WORLD_W * GROUND_SCALE));
  cv.height = Math.max(1, Math.round(WORLD_H * GROUND_SCALE));
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const pal = paletteFor(regionId);
  ctx.setTransform(GROUND_SCALE, 0, 0, GROUND_SCALE, -WORLD_X * GROUND_SCALE, -WORLD_Y * GROUND_SCALE);
  ctx.fillStyle = pal.outer[2];
  ctx.fillRect(WORLD_X, WORLD_Y, WORLD_W, WORLD_H);
  for (let y = -PAD_T; y < MAP_H + PAD_B; y++) {
    for (let x = -PAD_L; x < MAP_W + PAD_R; x++) {
      const { x: cx, y: cy } = gridAt(x, y);
      const inside = x >= 0 && x < MAP_W && y >= 0 && y < MAP_H;
      if (inside) paintInsideTile(ctx, regionId, pal, x, y, map[y]?.[x] ?? '.', map);
      else paintOuterTile(ctx, cx, cy, x, y, regionId, pal);
    }
  }
  return cv;
}

/** Full-screen fallback ground under the map. Never draws sea, sky, islands or clouds. */
export function drawBackdrop(ctx: Ctx, w: number, h: number, regionId: string, t: number): void {
  const pal = paletteFor(regionId);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, pal.outer[1]);
  g.addColorStop(0.55, pal.outer[2]);
  g.addColorStop(1, pal.outer[0]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const radius = Math.max(w, h) * 0.38;
  for (let i = 0; i < 4; i++) {
    const px = w * (0.14 + i * 0.24) + Math.sin(t * 0.15 + i) * 10;
    const py = h * (0.18 + (i % 2) * 0.36);
    const rg = ctx.createRadialGradient(px, py, 4, px, py, radius);
    rg.addColorStop(0, 'rgba(255, 244, 208, 0.12)');
    rg.addColorStop(1, 'rgba(255, 244, 208, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
  }
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const bx = tRand(i, 0, 302) * w;
    const by = tRand(i, 1, 303) * h;
    const len = 22 + tRand(i, 2, 304) * 40;
    const ang = 0.35 + (tRand(i, 3, 305) - 0.5) * 0.9;
    ctx.strokeStyle = i % 2 ? 'rgba(255, 255, 255, 0.055)' : 'rgba(10, 20, 40, 0.09)';
    ctx.lineWidth = 4 + tRand(i, 4, 306) * 4;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + Math.cos(ang) * len * 0.5, by + Math.sin(ang) * len * 0.5 - 4, bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

/** Small live highlights drawn over the baked water, lava and cloud tiles. */
export function drawTileFx(ctx: Ctx, regionId: string, x: number, y: number, ch: string, t: number): void {
  if (ch !== '~' && ch !== 'l') return;
  const { x: cx, y: cy } = gridAt(x, y);
  const r1 = tRand(x, y, 321);
  const r2 = tRand(x, y, 322);
  if (ch === '~' && regionId === 'loong') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 250, 234, 0.58)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const ph = (t * 0.12 + r1 + i * 0.5) % 1;
      const px = cx + (r2 - 0.5) * 42 + Math.sin(t * 0.5 + i + x) * 4;
      const py = cy - 30 + ph * 56;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.6;
      ctx.beginPath();
      ctx.moveTo(px - 14, py);
      ctx.quadraticCurveTo(px - 5, py - 6, px, py);
      ctx.quadraticCurveTo(px + 6, py + 5, px + 14, py - 1);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (ch === '~') {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const ph = (t * 0.26 + r1 + i * 0.5) % 1;
      const wx = cx + (r2 - 0.5) * 46 + Math.sin(t * 0.7 + i + x * 0.6) * 4;
      const wy = cy - 28 + ph * 56;
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.sin(ph * Math.PI) * 0.62})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(wx - 10, wy);
      ctx.quadraticCurveTo(wx - 4, wy - 4, wx, wy);
      ctx.quadraticCurveTo(wx + 4, wy + 4, wx + 10, wy);
      ctx.stroke();
    }
    const tw = 0.5 + 0.5 * Math.sin(t * 2.2 + r1 * 8);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 + tw * 0.45})`;
    ctx.lineWidth = 1.8;
    const gx = cx + (r2 - 0.5) * 44;
    const gy = cy + (r1 - 0.5) * 40;
    ctx.beginPath();
    ctx.moveTo(gx - 5, gy);
    ctx.lineTo(gx + 5, gy);
    ctx.moveTo(gx, gy - 5);
    ctx.lineTo(gx, gy + 5);
    ctx.stroke();
    ctx.restore();
    return;
  }
  ctx.save();
  const a = 0.5 + 0.5 * Math.sin(t * 2.2 + r1 * 6);
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
  g.addColorStop(0, `rgba(255, 230, 130, ${0.1 + a * 0.14})`);
  g.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - 48, cy - 48, 96, 96);
  ctx.fillStyle = `rgba(255, 246, 188, ${0.55 + a * 0.35})`;
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.35 + r1 + i * 0.33) % 1;
    const ex = cx + (r2 - 0.5) * 54 + Math.sin(t * 2 + i + x) * 4;
    const ey = cy + 26 - ph * 56;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
    ctx.beginPath();
    ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
