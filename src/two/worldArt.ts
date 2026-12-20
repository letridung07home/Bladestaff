import { MAP_H, MAP_W } from '../game/world';
import { mixHex, type Theme2D } from './theme2d';

type Ctx = CanvasRenderingContext2D;

export const TW = 104;
export const TH = 56;
export const ISLAND_THICK = 62;

export interface Pt {
  x: number;
  y: number;
}

/** Tile (x, y) center in island world coordinates. */
export function isoAt(x: number, y: number): Pt {
  return { x: (x - y) * (TW / 2), y: (x + y) * (TH / 2) };
}

/** Inverse of isoAt for fractional tile coordinates. */
export function tileAtWorld(wx: number, wy: number): Pt {
  const a = wx / (TW / 2);
  const b = wy / (TH / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

export function tRand(x: number, y: number, salt: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

export const ISLAND = (() => {
  const top = isoAt(0, 0);
  const right = isoAt(MAP_W - 1, 0);
  const bottom = isoAt(MAP_W - 1, MAP_H - 1);
  const left = isoAt(0, MAP_H - 1);
  return {
    top: { x: top.x, y: top.y - TH / 2 },
    right: { x: right.x + TW / 2, y: right.y },
    bottom: { x: bottom.x, y: bottom.y + TH / 2 },
    left: { x: left.x - TW / 2, y: left.y },
  };
})();

function diamond(ctx: Ctx, cx: number, cy: number, s = 1): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - (TH / 2) * s);
  ctx.lineTo(cx + (TW / 2) * s, cy);
  ctx.lineTo(cx, cy + (TH / 2) * s);
  ctx.lineTo(cx - (TW / 2) * s, cy);
  ctx.closePath();
}

function diamondClip(ctx: Ctx, cx: number, cy: number): void {
  diamond(ctx, cx, cy, 0.98);
  ctx.clip();
}

function softCloud(ctx: Ctx, x: number, y: number, s: number, color: string, shade: string, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(s, s);
  // Soft underside.
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.ellipse(0, 12, 86, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  const puffs: [number, number, number][] = [
    [-56, 4, 28], [-24, -12, 36], [14, -22, 42], [50, -8, 34], [78, 8, 24], [0, 10, 42], [-40, 14, 26],
  ];
  for (const [px, py, r] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Top highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(-8, -34, 30, 14, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function floatingIsle(ctx: Ctx, x: number, y: number, s: number, th: Theme2D, seed: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // Rock underside.
  ctx.beginPath();
  ctx.moveTo(-62, 0);
  ctx.quadraticCurveTo(-50, 34, -18, 62);
  ctx.quadraticCurveTo(-6, 78, 0, 86);
  ctx.quadraticCurveTo(10, 66, 28, 50);
  ctx.quadraticCurveTo(56, 26, 66, 0);
  ctx.closePath();
  const rg = ctx.createLinearGradient(0, 0, 0, 86);
  rg.addColorStop(0, th.cliff[0]);
  rg.addColorStop(0.6, th.cliff[1]);
  rg.addColorStop(1, th.cliff[2]);
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(50,40,70,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Grass cap.
  ctx.beginPath();
  ctx.ellipse(0, 0, 68, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = th.grass[1];
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-6, -5, 52, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = th.grass[0];
  ctx.fill();
  // Tiny tree.
  ctx.fillStyle = th.trunk;
  ctx.fillRect(-8 + seed * 14, -44, 8, 42);
  const lg = ctx.createRadialGradient(-14, -62, 2, -6, -52, 34);
  lg.addColorStop(0, th.foliage[2]);
  lg.addColorStop(0.6, th.foliage[1]);
  lg.addColorStop(1, th.foliage[0]);
  ctx.fillStyle = lg;
  for (const [cx, cy, r] of [[-16, -54, 22], [12, -60, 24], [0, -76, 22], [-26, -70, 16], [26, -44, 18]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Small lush island with beach, foam ring and trees floating in the turquoise sea. */
function seaIsle(ctx: Ctx, x: number, y: number, s: number, seed: number, t: number, tone: string): void {
  // Region-flavoured island greenery so each sea keeps its own identity.
  const cap =
    tone === 'cinder'
      ? ['#ffd59a', '#ea8f50', '#b85a33']
      : tone === 'aqualis'
        ? ['#b4e9f4', '#69c3da', '#3d8fae']
        : tone === 'loong'
          ? ['#dcf3a6', '#93d28c', '#4fa77e']
          : ['#8fe37a', '#58c26a', '#3a9d58'];
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 0.45 + seed * 2.1) * 2);
  ctx.scale(s, s);
  // Shallow turquoise water halo.
  const halo = ctx.createRadialGradient(0, 12, 24, 0, 12, 150);
  halo.addColorStop(0, 'rgba(196,252,242,0.6)');
  halo.addColorStop(0.55, 'rgba(140,240,232,0.3)');
  halo.addColorStop(1, 'rgba(130,232,230,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(0, 12, 150, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  // Foam ring.
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([26, 10, 12, 8]);
  ctx.beginPath();
  ctx.ellipse(0, 16, 104, 38, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Sand shelf.
  ctx.fillStyle = '#f9e7b8';
  ctx.beginPath();
  ctx.ellipse(0, 8, 92, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(206,162,92,0.4)';
  ctx.beginPath();
  ctx.ellipse(4, 18, 78, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  // Grass mound.
  const g = ctx.createLinearGradient(0, -44, 0, 26);
  g.addColorStop(0, cap[0]);
  g.addColorStop(0.6, cap[1]);
  g.addColorStop(1, cap[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(-4, -8, 66, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(38,98,70,0.28)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Rock outcrop.
  ctx.fillStyle = '#b8916a';
  ctx.beginPath();
  ctx.moveTo(30, -2);
  ctx.lineTo(48, -20);
  ctx.lineTo(66, -6);
  ctx.lineTo(58, 12);
  ctx.lineTo(36, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(30, -2);
  ctx.lineTo(48, -20);
  ctx.lineTo(54, -10);
  ctx.lineTo(38, 4);
  ctx.closePath();
  ctx.fill();
  // Trees.
  const trees: [number, number, number][] = [
    [-36, -8, 30],
    [-6, -24, 38],
    [-58, -2, 22],
  ];
  for (let i = 0; i < trees.length; i++) {
    const [tx, ty, r] = trees[i];
    ctx.fillStyle = '#7c5738';
    ctx.fillRect(tx - 4, ty - 6, 8, 20);
    const lg = ctx.createRadialGradient(tx - r * 0.35, ty - r * 1.05, 3, tx, ty - r * 0.8, r * 1.5);
    lg.addColorStop(0, cap[0]);
    lg.addColorStop(0.55, cap[1]);
    lg.addColorStop(1, cap[2]);
    ctx.fillStyle = lg;
    for (const [cx, cy, cr] of [[-r * 0.5, -r * 0.7, r * 0.62], [r * 0.45, -r * 0.78, r * 0.66], [0, -r * 1.28, r * 0.72], [0, -r * 0.5, r * 0.6]]) {
      ctx.beginPath();
      ctx.arc(tx + cx, ty + cy + Math.sin(t * 0.7 + seed + i) * 1.2, cr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,246,180,0.8)';
    ctx.beginPath();
    ctx.arc(tx - r * 0.2, ty - r * 1.05, 3.5, 0, Math.PI * 2);
    ctx.arc(tx + r * 0.36, ty - r * 0.66, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tiny dock.
  ctx.fillStyle = '#a97a4a';
  ctx.fillRect(-8, 22, 40, 6);
  ctx.fillStyle = '#c79862';
  ctx.fillRect(-8, 20, 40, 4);
  for (let i = 0; i < 4; i++) ctx.fillRect(4 + i * 10, 24, 3, 12);
  ctx.restore();
}

/** Bright turquoise ocean with parallax waves, lush islets and soft clouds. Runs in screen space. */
const SEA_PALETTES: Record<string, [string, string, string, string]> = {
  verdantglade: ['#128fc6', '#1cb1d4', '#34c9d8', '#73e4dd'],
  cinder: ['#1a6c98', '#2796ac', '#45bfbe', '#efc78a'],
  aqualis: ['#142f74', '#1e5da0', '#2ea0c0', '#83e4e6'],
  loong: ['#0f7f9c', '#22b2b4', '#59d6c2', '#c9f3d8'],
};

export function drawBackdrop(
  ctx: Ctx,
  w: number,
  h: number,
  _th: Theme2D,
  regionId: string,
  t: number,
  camX: number,
  camY: number,
  zoom: number,
): void {
  void drawSkyline;
  void floatingIsle;
  // Base water gradient, tinted per region.
  const seaCols = SEA_PALETTES[regionId] ?? SEA_PALETTES.verdantglade;
  const sea = ctx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, seaCols[0]);
  sea.addColorStop(0.32, seaCols[1]);
  sea.addColorStop(0.7, seaCols[2]);
  sea.addColorStop(1, seaCols[3]);
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);

  // Region mood light: sunset for Cinder, moon glow for Aqualis, golden haze for Loong.
  if (regionId !== 'verdantglade') {
    const mood = ctx.createRadialGradient(w * 0.78, h * 0.06, 10, w * 0.78, h * 0.06, Math.max(w, h) * 0.75);
    if (regionId === 'cinder') {
      mood.addColorStop(0, 'rgba(255,176,96,0.34)');
      mood.addColorStop(0.5, 'rgba(255,150,80,0.1)');
    } else if (regionId === 'aqualis') {
      mood.addColorStop(0, 'rgba(170,214,255,0.34)');
      mood.addColorStop(0.5, 'rgba(140,190,255,0.1)');
    } else {
      mood.addColorStop(0, 'rgba(255,232,150,0.3)');
      mood.addColorStop(0.5, 'rgba(255,224,140,0.08)');
    }
    mood.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mood;
    ctx.fillRect(0, 0, w, h);
  }

  // Soft sunlit pools.
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const px = ((i * 0.27 + 0.1) * w + Math.sin(t * 0.2 + i) * 16 - camX * zoom * 0.03 + w * 4) % (w + 200) - 100;
    const py = ((i * 0.37 + 0.14) * h - camY * zoom * 0.03 + h * 4) % h;
    const rg = ctx.createRadialGradient(px, py, 10, px, py, 190);
    rg.addColorStop(0, 'rgba(190,250,244,0.26)');
    rg.addColorStop(1, 'rgba(190,250,244,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(px - 200, py - 200, 400, 400);
  }
  ctx.restore();

  // Rolling wave bands (parallax against the camera).
  const ox = -camX * zoom * 0.06;
  const oy = -camY * zoom * 0.06;
  const span = h + 240;
  ctx.save();
  ctx.lineCap = 'round';
  for (let b = 0; b < 10; b++) {
    const baseY = (((b * 132 + 30 + oy) % span) + span) % span - 120;
    ctx.beginPath();
    for (let x = -40; x <= w + 40; x += 24) {
      const yy = baseY + Math.sin((x - ox + b * 90 + t * 12) * 0.016) * 15 + Math.sin((x + ox * 0.5 - t * 8) * 0.036 + b) * 5;
      if (x === -40) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    if (b % 2 === 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.24)';
      ctx.lineWidth = 3.5;
    } else {
      ctx.strokeStyle = 'rgba(8,104,150,0.16)';
      ctx.lineWidth = 9;
    }
    ctx.stroke();
  }
  ctx.restore();

  // Glittering wave crests.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const bx = ((i * 173.7) % (w + 80)) - 40;
    const by = (((i * 311.9) % h) + oy * 1.4 + span * 3) % h;
    const len = 8 + (i % 4) * 4;
    const a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.6 + i * 1.7));
    ctx.globalAlpha = a;
    ctx.lineWidth = 2.2;
    const xx = (((bx + ox * 1.3) % (w + 80)) + (w + 80)) % (w + 80) - 40;
    ctx.beginPath();
    ctx.moveTo(xx - len, by);
    ctx.quadraticCurveTo(xx, by - 4, xx + len, by);
    ctx.stroke();
  }
  ctx.restore();

  // Lush islets with parallax wrapping.
  const isles: { u: number; v: number; s: number; seed: number }[] = [
    { u: 0.12, v: 0.14, s: 0.62, seed: 1.2 },
    { u: 0.86, v: 0.22, s: 0.52, seed: 2.6 },
    { u: 0.76, v: 0.84, s: 0.7, seed: 3.1 },
    { u: 0.08, v: 0.78, s: 0.56, seed: 4.4 },
    { u: 0.52, v: 0.05, s: 0.4, seed: 5.8 },
    { u: 0.94, v: 0.56, s: 0.46, seed: 6.3 },
  ];
  for (const il of isles) {
    const par = 0.07 * (0.55 + il.seed * 0.08);
    const wx = w + 420;
    const wy = h + 360;
    const x = ((((il.u * w - camX * zoom * par) % wx) + wx) % wx) - 210;
    const y = ((((il.v * h - camY * zoom * par) % wy) + wy) % wy) - 180;
    // Skip islets that would hide right behind screen-center HUD-heavy areas.
    seaIsle(ctx, x, y, il.s * (0.78 + zoom * 0.22), il.seed, t, regionId);
  }

  // High soft clouds drifting slowly.
  const drift = t * 5;
  const cw = w + 340;
  softCloud(ctx, (((w * 0.2 + drift - camX * zoom * 0.05) % cw) + cw) % cw - 170, h * 0.09, 0.86, '#ffffff', '#d8f1fa', 0.66);
  softCloud(ctx, (((w * 0.8 + drift * 0.7 - camX * zoom * 0.04) % cw) + cw) % cw - 170, h * 0.44, 0.76, '#ffffff', '#d8f1fa', 0.5);
  softCloud(ctx, (((w * 0.45 + drift * 1.1) % cw) + cw) % cw - 170, h * 0.93, 1.0, '#ffffff', '#d8f1fa', 0.62);

  // Warm sun rays from the top-left.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sx = w * 0.12;
  const sy = -h * 0.04;
  for (let i = 0; i < 5; i++) {
    const spread = 0.5 + i * 0.11;
    const rg = ctx.createLinearGradient(sx, sy, sx + Math.cos(spread) * h, sy + Math.sin(spread) * h);
    rg.addColorStop(0, 'rgba(255,250,214,0.16)');
    rg.addColorStop(1, 'rgba(255,250,214,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(spread - 0.045) * h * 0.9, sy + Math.sin(spread - 0.045) * h * 0.9);
    ctx.lineTo(sx + Math.cos(spread + 0.05) * h * 0.9, sy + Math.sin(spread + 0.05) * h * 0.9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSkyline(ctx: Ctx, w: number, h: number, th: Theme2D, regionId: string, t: number, camX: number, camY: number): void {
  ctx.save();
  const px = -camX * 0.035;
  const py = -camY * 0.02;
  if (regionId === 'verdantglade') {
    // Distant world tree.
    const tx = w * 0.72 + px * 0.3;
    const ty = h * 0.66 + py;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = mixHex(th.far[1], th.trunk, 0.35);
    ctx.beginPath();
    ctx.moveTo(tx - 44, ty);
    ctx.quadraticCurveTo(tx - 20, ty - 80, tx - 26, ty - 170);
    ctx.lineTo(tx + 26, ty - 170);
    ctx.quadraticCurveTo(tx + 20, ty - 80, tx + 44, ty);
    ctx.closePath();
    ctx.fill();
    const tg = ctx.createRadialGradient(tx - 30, ty - 230, 10, tx, ty - 200, 190);
    tg.addColorStop(0, th.foliage[2]);
    tg.addColorStop(0.55, th.foliage[1]);
    tg.addColorStop(1, th.foliage[0]);
    ctx.fillStyle = tg;
    for (const [cx, cy, r] of [[-90, -190, 80], [80, -200, 84], [0, -250, 96], [-40, -150, 70], [60, -140, 74], [-130, -140, 56], [130, -140, 56]]) {
      ctx.beginPath();
      ctx.arc(tx + cx, ty + cy + Math.sin(t * 0.5 + cx) * 2, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,236,150,0.85)';
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.arc(tx + Math.sin(i * 2.3) * 110, ty - 140 - (i % 4) * 32, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Far hills.
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = th.far[0];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 40) ctx.lineTo(x, h * 0.83 + Math.sin(x * 0.012 + 1) * 30 + px * 0.04);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = th.far[1];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 36) ctx.lineTo(x, h * 0.9 + Math.sin(x * 0.017 + 3) * 24 + px * 0.05);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  } else if (regionId === 'cinder') {
    // Volcano and fortress silhouette.
    const vx = w * 0.24 + px * 0.3;
    const vy = h * 0.72 + py;
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = th.far[0];
    ctx.beginPath();
    ctx.moveTo(vx - 220, vy + 120);
    ctx.lineTo(vx - 44, vy - 170);
    ctx.lineTo(vx - 20, vy - 160);
    ctx.lineTo(vx + 6, vy - 182);
    ctx.lineTo(vx + 34, vy - 156);
    ctx.lineTo(vx + 56, vy - 166);
    ctx.lineTo(vx + 250, vy + 120);
    ctx.closePath();
    ctx.fill();
    // Lava glow at crater.
    const cg = ctx.createRadialGradient(vx, vy - 168, 4, vx, vy - 168, 120);
    cg.addColorStop(0, 'rgba(255,190,90,0.9)');
    cg.addColorStop(0.4, 'rgba(255,110,50,0.35)');
    cg.addColorStop(1, 'rgba(255,110,50,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(vx - 140, vy - 300, 280, 240);
    ctx.strokeStyle = 'rgba(255,180,90,0.8)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(vx - 10, vy - 168);
    ctx.lineTo(vx - 44, vy - 96);
    ctx.lineTo(vx - 26, vy - 42);
    ctx.lineTo(vx - 66, vy + 30);
    ctx.stroke();
    // Smoke puffs.
    ctx.fillStyle = 'rgba(60,36,70,0.28)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(vx + 10 + Math.sin(t * 0.3 + i) * 20, vy - 215 - i * 34, 30 + i * 10, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fortress towers on the right.
    const fx = w * 0.8 + px * 0.24;
    const fy = h * 0.62 + py;
    ctx.fillStyle = mixHex(th.far[0], '#3a1c2c', 0.4);
    for (const [ox, tw, thh] of [[-52, 34, 86], [0, 44, 128], [54, 32, 74]] as [number, number, number][]) {
      ctx.fillRect(fx + ox - tw / 2, fy - thh, tw, thh + 80);
      for (let m = 0; m < 3; m++) ctx.fillRect(fx + ox - tw / 2 + m * (tw / 2.4), fy - thh - 12, tw / 5, 14);
      ctx.beginPath();
      ctx.moveTo(fx + ox - tw / 2 - 6, fy - thh);
      ctx.lineTo(fx + ox, fy - thh - 42);
      ctx.lineTo(fx + ox + tw / 2 + 6, fy - thh);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,200,110,0.85)';
    for (const ox of [-52, 0, 54]) {
      ctx.fillRect(fx + ox - 4, fy - 46, 8, 13);
      ctx.fillRect(fx + ox - 4, fy - 72, 8, 13);
    }
    // Far ridge.
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = th.far[1];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 44) ctx.lineTo(x, h * 0.86 + Math.sin(x * 0.02) * 22 + px * 0.05);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  } else if (regionId === 'aqualis') {
    // Huge pale moon and torii silhouette.
    const mx = w * 0.26 + px * 0.16;
    const my = h * 0.2 + py;
    const mg = ctx.createRadialGradient(mx, my, 8, mx, my, 110);
    mg.addColorStop(0, 'rgba(255,252,232,0.95)');
    mg.addColorStop(0.6, 'rgba(220,240,255,0.55)');
    mg.addColorStop(1, 'rgba(200,230,255,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,252,238,0.92)';
    ctx.beginPath();
    ctx.arc(mx, my, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(170,205,240,0.4)';
    for (const [cx, cy, r] of [[-18, -14, 13], [22, 16, 18], [-8, 28, 8], [26, -24, 9]]) {
      ctx.beginPath();
      ctx.arc(mx + cx, my + cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Torii on the far ridge.
    const tx = w * 0.8 + px * 0.24;
    const ty = h * 0.7 + py;
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = mixHex(th.far[0], '#7a2f3a', 0.55);
    for (const sx of [-1, 1]) ctx.fillRect(tx + sx * 38 - 7, ty - 110, 14, 150);
    ctx.beginPath();
    ctx.moveTo(tx - 74, ty - 116);
    ctx.quadraticCurveTo(tx, ty - 96, tx + 74, ty - 116);
    ctx.lineTo(tx + 68, ty - 98);
    ctx.quadraticCurveTo(tx, ty - 82, tx - 68, ty - 98);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(tx - 56, ty - 84, 112, 11);
    // Floating lanterns.
    ctx.fillStyle = 'rgba(255,214,130,0.9)';
    for (let i = 0; i < 7; i++) {
      const lx = ((i * 83 + 50 + px * 0.5) % (w + 40) + (w + 40)) % (w + 40) - 20;
      const ly = h * 0.38 + ((i * 53) % 150) + Math.sin(t * 0.8 + i) * 6;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,214,130,0.25)';
      ctx.beginPath();
      ctx.arc(lx, ly, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,214,130,0.9)';
    }
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = th.far[1];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 40) ctx.lineTo(x, h * 0.86 + Math.sin(x * 0.016 + 2) * 20 + px * 0.05);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  } else {
    // Loong Haven: distant bronze dragon over clouds.
    const dx = w * 0.66 + px * 0.2;
    const dy = h * 0.24 + py;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = mixHex(th.far[1], '#b8964c', 0.5);
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(dx - 170, dy + 40);
    ctx.bezierCurveTo(dx - 110, dy - 66, dx - 20, dy + 74, dx + 44, dy - 4);
    ctx.bezierCurveTo(dx + 84, dy - 52, dx + 130, dy - 10, dx + 136, dy + 36);
    ctx.stroke();
    ctx.fillStyle = mixHex(th.far[1], '#c8a354', 0.55);
    ctx.beginPath();
    ctx.ellipse(dx + 150, dy + 36, 34, 22, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(dx + 138, dy + 22);
    ctx.lineTo(dx + 118, dy - 10);
    ctx.lineTo(dx + 156, dy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(160,255,220,0.9)';
    ctx.beginPath();
    ctx.arc(dx + 160, dy + 30, 4, 0, Math.PI * 2);
    ctx.fill();
    // Floating pagoda silhouette on right.
    const px2 = w * 0.86 + px * 0.26;
    const py2 = h * 0.7 + py;
    ctx.fillStyle = mixHex(th.far[0], '#6f5030', 0.45);
    for (let i = 0; i < 3; i++) {
      const rw = 44 - i * 8;
      const ry = py2 - i * 34;
      ctx.beginPath();
      ctx.moveTo(px2 - rw, ry);
      ctx.quadraticCurveTo(px2, ry - 14, px2 + rw, ry);
      ctx.lineTo(px2 + rw - 14, ry + 12);
      ctx.lineTo(px2 - rw + 14, ry + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px2 - rw + 18, ry + 10, (rw - 18) * 2, 24);
    }
    ctx.restore();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = th.far[0];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 44) ctx.lineTo(x, h * 0.86 + Math.sin(x * 0.014 + 4) * 26 + px * 0.05);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Floating-island cliff, waterfall, roots and underside shadow. Call inside the world transform. */
export function drawIslandBase(ctx: Ctx, th: Theme2D, regionId: string, t: number): void {
  const base = ISLAND;
  // Grow the island footprint so a sandy beach apron and foam ring show around the tiles.
  const gx = (base.left.x + base.right.x) / 2;
  const gy = (base.top.y + base.bottom.y) / 2;
  const ex = 1.082;
  const grow = (p: Pt, k: number): Pt => ({ x: gx + (p.x - gx) * ex * k, y: gy + (p.y - gy) * ex * k });
  const top = grow(base.top, 1);
  const right = grow(base.right, 1);
  const bottom = grow(base.bottom, 1);
  const left = grow(base.left, 1);
  const d = ISLAND_THICK + 4;

  // Rounded diamond outline: soft corners make the island read as organic land, not a board.
  const roundDiamond = (pts: Pt[], round: number): void => {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const p = pts[i];
      const prev = pts[(i + 3) % 4];
      const next = pts[(i + 1) % 4];
      const a = { x: p.x + (prev.x - p.x) * round, y: p.y + (prev.y - p.y) * round };
      const b = { x: p.x + (next.x - p.x) * round, y: p.y + (next.y - p.y) * round };
      if (i === 0) ctx.moveTo(a.x, a.y);
      else ctx.lineTo(a.x, a.y);
      ctx.quadraticCurveTo(p.x, p.y, b.x, b.y);
    }
    ctx.closePath();
  };

  // Shallow lagoon halo and broken surf line around the beach.
  ctx.save();
  const hT = grow(base.top, 1.135);
  const hR = grow(base.right, 1.135);
  const hB = grow(base.bottom, 1.135);
  const hL = grow(base.left, 1.135);
  const halo = ctx.createLinearGradient(0, hT.y - 20, 0, hB.y + 40);
  halo.addColorStop(0, 'rgba(186,250,242,0.52)');
  halo.addColorStop(1, 'rgba(120,232,230,0.26)');
  ctx.fillStyle = halo;
  roundDiamond([hT, hR, hB, hL], 0.22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.setLineDash([22, 15, 9, 13]);
  ctx.lineDashOffset = -t * 14;
  roundDiamond([grow(base.top, 1.1), grow(base.right, 1.1), grow(base.bottom, 1.1), grow(base.left, 1.1)], 0.2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Narrow sandy beach fringe.
  ctx.save();
  roundDiamond([top, right, bottom, left], 0.14);
  const sand = ctx.createLinearGradient(0, top.y, 0, bottom.y);
  sand.addColorStop(0, '#fdf1cc');
  sand.addColorStop(0.5, '#f8e2ab');
  sand.addColorStop(1, '#ebc684');
  ctx.fillStyle = sand;
  ctx.fill();
  ctx.strokeStyle = 'rgba(146,106,64,0.45)';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Wet-sand edge on the two front faces.
  ctx.strokeStyle = 'rgba(198,146,82,0.36)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(right.x - 26, right.y + 2);
  ctx.lineTo(bottom.x, bottom.y - 8);
  ctx.lineTo(left.x + 26, left.y + 2);
  ctx.stroke();
  // Shells and pebbles scattered on the beach rim.
  for (let i = 0; i < 12; i++) {
    const k = (i + 0.5) / 12;
    const useRight = i % 2 === 0;
    const px = useRight ? right.x + (bottom.x - right.x) * k : bottom.x + (left.x - bottom.x) * k;
    const py = useRight ? right.y + (bottom.y - right.y) * k : bottom.y + (left.y - bottom.y) * k;
    const nx = useRight ? 12 : -12;
    const ny = -8 - tRand(i, 4, 2) * 8;
    ctx.fillStyle = i % 3 === 0 ? '#ff9e8a' : i % 3 === 1 ? '#fff6e2' : '#ffd27a';
    ctx.strokeStyle = 'rgba(120,80,50,0.3)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(px + nx, py + ny, 4.8, 3, tRand(i, 2, 8) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Soft drop shadow on the sea below.
  ctx.save();
  ctx.fillStyle = 'rgba(10,88,120,0.22)';
  ctx.beginPath();
  ctx.ellipse((right.x + left.x) / 2, bottom.y + d + 22, 540, 70, -0.02, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Painterly earthen cliff with a smooth rounded underside and lush overhanging grass.
  const R2 = { x: right.x, y: right.y + 4 };
  const B2 = { x: bottom.x, y: bottom.y - 2 };
  const L2 = { x: left.x, y: left.y + 4 };
  const R3 = { x: R2.x, y: R2.y + d };
  const B3 = { x: B2.x, y: B2.y + d + 8 };
  const L3 = { x: L2.x, y: L2.y + d };
  // Pull the two lower corners of the rounded apex inward along each edge.
  const edgePoint = (a: Pt, b: Pt, fromB: number): Pt => {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const k = Math.min(0.42, fromB / len);
    return { x: b.x + (a.x - b.x) * k, y: b.y + (a.y - b.y) * k };
  };
  const A1 = edgePoint(L3, B3, 96);
  const A2 = edgePoint(R3, B3, 110);
  const cliffPath = (): void => {
    ctx.beginPath();
    ctx.moveTo(R2.x, R2.y);
    ctx.lineTo(B2.x, B2.y);
    ctx.lineTo(L2.x, L2.y);
    ctx.lineTo(L3.x, L3.y);
    ctx.lineTo(A1.x, A1.y);
    ctx.quadraticCurveTo(B3.x - 30, B3.y, B3.x - 10, B3.y);
    ctx.quadraticCurveTo(B3.x + 14, B3.y - 2, A2.x, A2.y);
    ctx.lineTo(R3.x, R3.y);
    ctx.closePath();
  };
  ctx.save();
  cliffPath();
  const cg = ctx.createLinearGradient(0, bottom.y - 110, 0, bottom.y + d + 10);
  cg.addColorStop(0, th.cliff[0]);
  cg.addColorStop(0.42, th.cliff[1]);
  cg.addColorStop(1, th.cliff[2]);
  ctx.fillStyle = cg;
  ctx.fill();
  cliffPath();
  ctx.clip();
  // Soft alternating rock faces, then scattered boulders and soil pockets.
  const face = (a: Pt, b: Pt, seedBase: number): void => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const k0 = i / n;
      const k1 = (i + 1) / n;
      const p0 = { x: a.x + (b.x - a.x) * k0, y: a.y + (b.y - a.y) * k0 };
      const p1 = { x: a.x + (b.x - a.x) * k1, y: a.y + (b.y - a.y) * k1 };
      const d0 = d * (1.02 + tRand(i, seedBase, 71) * 0.3);
      const d1 = d * (1.02 + tRand(i + 1, seedBase, 72) * 0.3);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y - 6);
      ctx.lineTo(p1.x + (i % 2 ? 3 : -3), p1.y - 6);
      ctx.lineTo(p1.x + (i % 2 ? 1 : -1), p1.y + d1 + 8);
      ctx.lineTo(p0.x, p0.y + d0 + 8);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,220,0.08)' : 'rgba(18,16,44,0.13)';
      ctx.fill();
    }
  };
  face(R2, B2, 3);
  face(B2, L2, 7);
  // Left face sits in cooler shade.
  ctx.fillStyle = 'rgba(14,14,44,0.2)';
  ctx.beginPath();
  ctx.moveTo(B2.x, B2.y);
  ctx.lineTo(L2.x, L2.y);
  ctx.lineTo(L2.x, L2.y + d + 14);
  ctx.lineTo(B2.x, B2.y + d + 20);
  ctx.closePath();
  ctx.fill();
  // Embedded boulders and dark soil crevices.
  for (let i = 0; i < 18; i++) {
    const onRight = i % 2 === 0;
    const tt = 0.08 + tRand(i, 2, 81) * 0.84;
    const a = onRight ? R2 : B2;
    const b = onRight ? B2 : L2;
    const px = a.x + (b.x - a.x) * tt;
    const py = a.y + (b.y - a.y) * tt + d * (0.34 + tRand(i, 3, 82) * 0.5);
    const rx = 14 + tRand(i, 4, 83) * 22;
    const ry = rx * (0.5 + tRand(i, 5, 84) * 0.25);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,244,222,0.14)' : 'rgba(20,16,40,0.16)';
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, tRand(i, 6, 85) * 1.2 - 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Darker gradient toward the underside for depth.
  const shade = ctx.createLinearGradient(0, bottom.y, 0, bottom.y + d + 14);
  shade.addColorStop(0, 'rgba(16,12,36,0)');
  shade.addColorStop(1, 'rgba(16,12,36,0.34)');
  ctx.fillStyle = shade;
  ctx.fillRect(right.x - 900, bottom.y - 120, 1800, d + 260);
  ctx.restore();

  // Outline and lush grass tufts spilling over the cliff rim.
  ctx.save();
  cliffPath();
  ctx.strokeStyle = 'rgba(44,34,58,0.42)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  for (let i = 0; i < 34; i++) {
    const onRight = i < 17;
    const tt = (onRight ? i : i - 17) / 16;
    const a = onRight ? R2 : B2;
    const b = onRight ? B2 : L2;
    const px = a.x + (b.x - a.x) * tt;
    const py = a.y + (b.y - a.y) * tt;
    const r = 9 + tRand(i, 5, 31) * 9;
    ctx.fillStyle = i % 3 === 0 ? th.foliage[1] : i % 3 === 1 ? th.grass[2] : th.grass[1];
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.ellipse(px, py + 4 + tRand(i, 6, 32) * 8, r, r * 0.56, onRight ? 0.32 : -0.32, 0, Math.PI * 2);
    ctx.fill();
    // A few blades hang past the lip.
    if (i % 2 === 0) {
      ctx.strokeStyle = th.foliage[0];
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py + 6);
      ctx.quadraticCurveTo(px + 2, py + 14, px + (onRight ? 4 : -4), py + 18 + tRand(i, 7, 33) * 6);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Hanging roots and vines.
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const k = (i + 0.5) / 16;
    const useRight = i % 2 === 0;
    const ax = useRight ? right.x + (bottom.x - right.x) * k : bottom.x + (left.x - bottom.x) * k;
    const ay = useRight ? right.y + (bottom.y - right.y) * k : bottom.y + (left.y - bottom.y) * k;
    const len = 20 + tRand(i, 3, 1) * 34;
    const sway = Math.sin(t * 0.9 + i) * 1.6;
    ctx.strokeStyle = i % 3 === 0 ? th.foliage[0] : th.cliff[2];
    ctx.lineWidth = i % 3 === 0 ? 4 : 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay + 2);
    ctx.quadraticCurveTo(ax + sway * 2, ay + d * 0.45 + len * 0.3, ax + sway * 4 + (i % 2 ? 3 : -3), ay + d * 0.42 + len);
    ctx.stroke();
    if (i % 3 === 0) {
      // Leaf cluster at the rim where the vine spills over the edge.
      ctx.fillStyle = th.foliage[1];
      ctx.strokeStyle = 'rgba(36, 70, 52, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(ax - 1, ay + 4, 8, 4.6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(ax + 5, ay + 6, 6.4, 3.8, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  // Small glowing crystals / gold ore on the cliff.
  for (let i = 0; i < 10; i++) {
    const k = tRand(i, 9, 3);
    const ax = right.x + (bottom.x - right.x) * k - 30 + tRand(i, 2, 4) * 60;
    const ay = right.y + (bottom.y - right.y) * k + d * (0.45 + tRand(i, 4, 5) * 0.35);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(tRand(i, 6, 6) * 2);
    ctx.fillStyle = regionId === 'cinder' ? 'rgba(255,170,80,0.8)' : 'rgba(255,236,160,0.75)';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Waterfall spilling off the island.
  if (regionId === 'verdantglade' || regionId === 'aqualis' || regionId === 'loong') {
    const k = 0.44;
    const fx = right.x + (bottom.x - right.x) * k;
    const fy = right.y + (bottom.y - right.y) * k + 3;
    const fg = ctx.createLinearGradient(0, fy, 0, fy + 148);
    fg.addColorStop(0, 'rgba(228,252,255,0.96)');
    fg.addColorStop(0.6, 'rgba(138,228,255,0.85)');
    fg.addColorStop(1, 'rgba(138,228,255,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(fx - 13, fy);
    ctx.quadraticCurveTo(fx - 18, fy + 70, fx - 10, fy + 148);
    ctx.lineTo(fx + 12, fy + 148);
    ctx.quadraticCurveTo(fx + 22, fy + 66, fx + 15, fy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx - 3, fy + 8);
    ctx.quadraticCurveTo(fx - 6, fy + 66, fx + 1, fy + 120);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 5; i++) {
      const my = fy + 132 + Math.sin(t * 1.4 + i * 1.3) * 6;
      ctx.beginPath();
      ctx.arc(fx + (i - 2) * 9, my, 7 + (i % 2) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  void top;
}

function tileStroke(ctx: Ctx, cx: number, cy: number, color: string, w: number, top = false): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (top) {
    ctx.moveTo(cx - TW / 2 + 2, cy);
    ctx.lineTo(cx, cy - TH / 2 + 2);
    ctx.lineTo(cx + TW / 2 - 2, cy);
  } else {
    ctx.moveTo(cx - TW / 2 + 2, cy);
    ctx.lineTo(cx, cy + TH / 2 - 2);
    ctx.lineTo(cx + TW / 2 - 2, cy);
  }
  ctx.stroke();
}

/** Draws the ground plane tile (walkable terrain, water, lava or hidden cloud tile). */
export function drawTile(
  ctx: Ctx,
  th: Theme2D,
  regionId: string,
  x: number,
  y: number,
  ch: string,
  revealed: boolean,
  t: number,
): void {
  const { x: cx, y: cy } = isoAt(x, y);
  const r1 = tRand(x, y, 1);
  const r2 = tRand(x, y, 2);

  if (!revealed) {
    // Draw the real terrain, then veil it in pale sea mist (SxS shows the whole island).
    drawTile(ctx, th, regionId, x, y, ch, true, t);
    diamond(ctx, cx, cy);
    const g = ctx.createLinearGradient(cx, cy - TH / 2, cx, cy + TH / 2);
    g.addColorStop(0, 'rgba(232,244,252,0.5)');
    g.addColorStop(1, 'rgba(198,222,242,0.42)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    return;
  }

  // Terrain type.
  const wallTile = ch === 't' || ch === '^' || ch === 'r' || ch === 'k' || ch === 'x';
  const isWater = ch === '~' && regionId !== 'loong';
  const isCloud = ch === '~' && regionId === 'loong';
  const isLava = ch === 'l';
  const isPath = ch === 'p';

  if (isWater) {
    diamond(ctx, cx, cy);
    const g = ctx.createLinearGradient(cx - 20, cy - 24, cx + 24, cy + 26);
    g.addColorStop(0, th.water[0]);
    g.addColorStop(1, th.water[1]);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.save();
    diamondClip(ctx, cx, cy);
    // Animated wave glints.
    ctx.strokeStyle = th.foam;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.5 + r1 + i * 0.37) % 1;
      const wx = cx + (r2 - 0.5) * 56 + Math.sin(t * 0.8 + i + x) * 5;
      const wy = cy - 16 + ph * 32;
      ctx.globalAlpha = 0.55 * Math.sin(ph * Math.PI);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(wx - 10, wy);
      ctx.quadraticCurveTo(wx - 4, wy - 4, wx, wy);
      ctx.quadraticCurveTo(wx + 4, wy + 4, wx + 10, wy);
      ctx.stroke();
    }
    // Lily pad.
    if (r2 > 0.6) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.foliage[1];
      ctx.beginPath();
      ctx.ellipse(cx - 10 + r1 * 20, cy + 4, 10, 5.5, 0, 0.3, Math.PI * 2 - 0.2);
      ctx.lineTo(cx - 10 + r1 * 20, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffc4dc';
      ctx.beginPath();
      ctx.arc(cx - 12 + r1 * 20, cy + 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (isCloud) {
    diamond(ctx, cx, cy);
    const g = ctx.createLinearGradient(cx, cy - TH / 2, cx, cy + TH / 2);
    g.addColorStop(0, th.water[0]);
    g.addColorStop(1, th.water[1]);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    diamondClip(ctx, cx, cy);
    for (let i = 0; i < 4; i++) {
      const px = cx + (tRand(x + i, y, 7) - 0.5) * 70;
      const py = cy + (tRand(x, y + i, 8) - 0.5) * 30;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.8)' : 'rgba(238,214,168,0.55)';
      ctx.beginPath();
      ctx.arc(px + Math.sin(t * 0.4 + i + x) * 3, py, 14 + i * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (isLava) {
    diamond(ctx, cx, cy);
    const g = ctx.createLinearGradient(cx - 20, cy - 20, cx + 20, cy + 26);
    g.addColorStop(0, '#fff09a');
    g.addColorStop(0.45, '#ff9b2e');
    g.addColorStop(1, '#e24a1c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    diamondClip(ctx, cx, cy);
    ctx.strokeStyle = '#fff6b8';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.7 + Math.sin(t * 2.4 + x + y) * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy - 2);
    ctx.quadraticCurveTo(cx - 12, cy - 14 + Math.sin(t * 1.6 + y) * 4, cx + 6, cy + 2);
    ctx.quadraticCurveTo(cx + 20, cy + 10, cx + 36, cy - 4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(90,24,18,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx - 16, cy + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Grass / earth base.
  diamond(ctx, cx, cy);
  const g = ctx.createLinearGradient(cx - 10, cy - TH / 2, cx + 10, cy + TH / 2);
  g.addColorStop(0, th.grass[0]);
  g.addColorStop(0.55, th.grass[1]);
  g.addColorStop(1, th.grass[2]);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  diamondClip(ctx, cx, cy);
  // Painterly colour patches.
  ctx.fillStyle = r1 > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(30,70,40,0.1)';
  ctx.beginPath();
  ctx.ellipse(cx - 16 + r1 * 34, cy - 10 + r2 * 18, 26 + r1 * 12, 14 + r2 * 6, r1 * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,60,40,0.1)';
  ctx.beginPath();
  ctx.ellipse(cx + 14 - r2 * 26, cy + 12 - r1 * 8, 22, 11, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (isPath) {
    // Warm path patch blends into the grass.
    diamond(ctx, cx, cy, 0.99);
    const pg = ctx.createLinearGradient(cx - 20, cy - 20, cx + 20, cy + 24);
    pg.addColorStop(0, th.path[0]);
    pg.addColorStop(1, th.path[1]);
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.save();
    diamondClip(ctx, cx, cy);
    // Soft grass scallops at the edges.
    ctx.fillStyle = th.grass[1];
    for (let i = 0; i < 4; i++) {
      const rx = cx + (i % 2 ? 1 : -1) * (TW * 0.43);
      const ry = cy + (i < 2 ? -1 : 1) * (TH * 0.36);
      ctx.beginPath();
      ctx.arc(rx, ry, 10 + r1 * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stepping stones.
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(cx - 12 + r1 * 24, cy - 4 + r2 * 8, 12 + r1 * 4, 5.5, r1 - 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(140,92,50,0.2)';
    ctx.beginPath();
    ctx.ellipse(cx + 10 - r2 * 26, cy + 7 - r1 * 6, 9, 4.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,102,56,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx + 10 - r2 * 26, cy + 7 - r1 * 6, 9, 4.5, 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else {
    // Grass tufts and wildflowers.
    const tuftCount = 2 + Math.floor(r1 * 3);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < tuftCount; i++) {
      const tx = cx + (tRand(x + i, y, 11) - 0.5) * 64;
      const ty = cy + (tRand(x, y + i, 12) - 0.5) * 28;
      ctx.strokeStyle = i % 2 ? th.grass[2] : th.grass[0];
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 2.4;
      const sway = Math.sin(t * 1.4 + i + x * 0.7 + y * 0.4) * 2;
      ctx.beginPath();
      ctx.moveTo(tx - 4, ty);
      ctx.quadraticCurveTo(tx - 6, ty - 6, tx - 7 + sway, ty - 10);
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + sway * 0.5, ty - 7, tx + sway, ty - 12);
      ctx.moveTo(tx + 4, ty);
      ctx.quadraticCurveTo(tx + 6, ty - 5, tx + 8 + sway, ty - 9);
      ctx.stroke();
    }
    if (r2 > 0.52 && !wallTile && !isPath) {
      const fx = cx + (r1 - 0.5) * 50;
      const fy = cy + (tRand(x, y, 13) - 0.5) * 22;
      const col = th.grassDot[Math.floor(r1 * th.grassDot.length) % th.grassDot.length];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + r1 * 2;
        ctx.fillStyle = p === 0 ? '#ffe58a' : col;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 4.2, fy + Math.sin(a) * 3, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Facet light and shade.
  tileStroke(ctx, cx, cy, 'rgba(255,255,255,0.2)', 2, true);
  tileStroke(ctx, cx, cy, 'rgba(34,44,84,0.12)', 2.4, false);
}

