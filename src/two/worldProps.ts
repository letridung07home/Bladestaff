import { MAP_H, MAP_W } from '../game/world';
import { gridAt, PAD_L, PAD_R, PAD_T, tRand } from './worldArt';
import { darken, lighten, type Theme2D } from './theme2d';

type Ctx = CanvasRenderingContext2D;

const PROP_OUT = 'rgba(48, 42, 78, 0.78)';

function shadow(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.fillStyle = 'rgba(24, 38, 76, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx: Ctx, regionId: string, th: Theme2D, t: number, r1: number, r2: number, x: number, y: number): void {
  const s = 0.88 + r1 * 0.24;
  shadow(ctx, 0, 6, 30 * s, 10 * s);
  ctx.save();
  ctx.translate((r1 - 0.5) * 8, 0);
  ctx.scale(s, s);
  // Trunk.
  const tg = ctx.createLinearGradient(-8, 0, 8, 0);
  tg.addColorStop(0, lighten(th.trunk, 0.25));
  tg.addColorStop(0.5, th.trunk);
  tg.addColorStop(1, darken(th.trunk, 0.25));
  ctx.beginPath();
  ctx.moveTo(-8, 5);
  ctx.quadraticCurveTo(-4, -12, -5, -38);
  ctx.lineTo(5, -38);
  ctx.quadraticCurveTo(4, -12, 8, 5);
  ctx.closePath();
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.strokeStyle = PROP_OUT;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Branch nubs.
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = darken(th.trunk, 0.1);
  ctx.beginPath();
  ctx.moveTo(-4, -24);
  ctx.lineTo(-13, -36);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(4, -28);
  ctx.lineTo(13, -38);
  ctx.stroke();
  // Canopy blob layout (varied by seed).
  const blobs: [number, number, number][] = [
    [-22 - r2 * 5, -44, 21],
    [21 + r1 * 5, -46, 22],
    [0, -62 - r2 * 5, 25],
    [-7 + r1 * 6, -40, 20],
    [13 - r2 * 4, -34, 16],
  ];
  const sway = Math.sin(t * 1.3 + x * 0.8 + y * 0.5) * 1.6;
  ctx.save();
  ctx.translate(0, sway);
  for (let i = 0; i < blobs.length; i++) {
    const [bx, by, br] = blobs[i];
    const g = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.45, 2, bx, by, br * 1.1);
    g.addColorStop(0, lighten(th.foliage[2], 0.12));
    g.addColorStop(0.55, th.foliage[1]);
    g.addColorStop(1, th.foliage[0]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 74, 70, 0.7)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // Soft highlight.
    ctx.fillStyle = 'rgba(255,255,240,0.22)';
    ctx.beginPath();
    ctx.ellipse(bx - br * 0.28, by - br * 0.38, br * 0.44, br * 0.26, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Region details.
  if (regionId === 'verdantglade') {
    for (let i = 0; i < 4; i++) {
      const fx = -26 + tRand(x + i, y, 31) * 52;
      const fy = -66 + tRand(x, y + i, 32) * 28;
      ctx.fillStyle = i % 2 ? '#ffe58a' : '#ffd0e4';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (regionId === 'cinder') {
    // Glowing embers in the canopy.
    for (let i = 0; i < 3; i++) {
      const fx = -18 + i * 16;
      const fy = -50 - (i % 2) * 10;
      ctx.fillStyle = 'rgba(255,232,150,0.85)';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (regionId === 'aqualis') {
    // Hanging paper lanterns.
    for (const lx of [-18, 16]) {
      const ly = -34 + Math.sin(t * 1.8 + lx) * 1.5;
      ctx.strokeStyle = 'rgba(60,60,90,0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 12);
      ctx.lineTo(lx, ly - 5);
      ctx.stroke();
      const lg = ctx.createLinearGradient(lx, ly - 6, lx, ly + 6);
      lg.addColorStop(0, '#fff2b0');
      lg.addColorStop(1, '#ffb84d');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,80,40,0.6)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  } else if (regionId === 'loong') {
    for (let i = 0; i < 4; i++) {
      const fx = -22 + tRand(x + i, y, 33) * 46;
      const fy = -62 + tRand(x, y + i, 34) * 24;
      ctx.fillStyle = i % 2 ? '#ffe38a' : '#bff5d6';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.restore();
}

function drawRock(ctx: Ctx, regionId: string, th: Theme2D, ch: string, t: number, r1: number): void {
  const s = 0.9 + r1 * 0.25;
  shadow(ctx, 2, 6, 28 * s, 9 * s);
  ctx.save();
  ctx.scale(s, s);
  if (regionId === 'cinder' && ch === '^') {
    // Tall canyon spire.
    ctx.beginPath();
    ctx.moveTo(-24, 6);
    ctx.lineTo(-18, -28);
    ctx.quadraticCurveTo(-12, -48, -6, -68);
    ctx.lineTo(4, -58);
    ctx.lineTo(11, -34);
    ctx.lineTo(24, 6);
    ctx.closePath();
    const g = ctx.createLinearGradient(-22, 0, 22, 0);
    g.addColorStop(0, lighten(th.rock[0], 0.22));
    g.addColorStop(0.45, th.rock[0]);
    g.addColorStop(1, th.rock[1]);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = PROP_OUT;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // Lit facet.
    ctx.beginPath();
    ctx.moveTo(-20, 4);
    ctx.lineTo(-14, -28);
    ctx.lineTo(-6, -60);
    ctx.lineTo(-2, -34);
    ctx.lineTo(-8, 4);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,220,160,0.28)';
    ctx.fill();
    // Lava cracks.
    ctx.strokeStyle = 'rgba(255,186,90,0.85)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, -46);
    ctx.lineTo(6, -28);
    ctx.lineTo(1, -12);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.restore();
    return;
  }
  // Boulder cluster.
  const draws = [
    { ox: 10, oy: -4, w: 22, h: 17 },
    { ox: -6, oy: -10, w: 27, h: 26 },
  ];
  for (let i = 0; i < draws.length; i++) {
    const b = draws[i];
    ctx.beginPath();
    ctx.moveTo(b.ox - b.w, 4);
    ctx.quadraticCurveTo(b.ox - b.w - 2, -b.h * 0.9, b.ox - b.w * 0.35, -b.h * 1.35 + b.oy);
    ctx.quadraticCurveTo(b.ox + b.w * 0.15, -b.h * 1.75 + b.oy, b.ox + b.w * 0.65, -b.h * 1.1 + b.oy);
    ctx.quadraticCurveTo(b.ox + b.w + 3, -b.h * 0.5, b.ox + b.w, 4);
    ctx.closePath();
    const g = ctx.createLinearGradient(b.ox - b.w, -b.h, b.ox + b.w, 2);
    g.addColorStop(0, lighten(th.rock[0], 0.25));
    g.addColorStop(0.5, th.rock[0]);
    g.addColorStop(1, th.rock[1]);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = PROP_OUT;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // Highlight facet.
    ctx.beginPath();
    ctx.moveTo(b.ox - b.w * 0.65, -b.h * 0.3);
    ctx.quadraticCurveTo(b.ox - b.w * 0.55, -b.h * 0.95, b.ox - b.w * 0.2, -b.h * 1.18 + b.oy);
    ctx.quadraticCurveTo(b.ox - b.w * 0.02, -b.h * 0.8, b.ox - b.w * 0.2, -b.h * 0.2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fill();
  }
  // Moss or gold flecks.
  ctx.fillStyle =
    regionId === 'loong'
      ? 'rgba(255,222,140,0.8)'
      : regionId === 'cinder'
        ? 'rgba(255,176,88,0.75)'
        : 'rgba(120,200,120,0.75)';
  ctx.beginPath();
  ctx.ellipse(-8, -33, 10, 4, -0.25, 0, Math.PI * 2);
  ctx.fill();
  if (regionId === 'aqualis') {
    // Tiny glowing spirit bloom.
    ctx.fillStyle = `rgba(170,240,255,${0.65 + Math.sin(t * 2.2 + r1 * 4) * 0.25})`;
    ctx.beginPath();
    ctx.arc(4, -30, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPillar(ctx: Ctx, regionId: string, th: Theme2D, t: number, r1: number): void {
  shadow(ctx, 0, 6, 24, 9);
  // Pedestal.
  const pg = ctx.createLinearGradient(0, -10, 0, 8);
  pg.addColorStop(0, th.pillar[0]);
  pg.addColorStop(1, th.pillar[1]);
  ctx.beginPath();
  ctx.moveTo(-22, 6);
  ctx.lineTo(-18, -6);
  ctx.lineTo(18, -6);
  ctx.lineTo(22, 6);
  ctx.closePath();
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.strokeStyle = PROP_OUT;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Column.
  const cg = ctx.createLinearGradient(-12, 0, 12, 0);
  cg.addColorStop(0, lighten(th.pillar[0], 0.2));
  cg.addColorStop(0.5, th.pillar[0]);
  cg.addColorStop(1, th.pillar[1]);
  ctx.beginPath();
  ctx.moveTo(-11, -6);
  ctx.lineTo(-10, -54 - r1 * 8);
  ctx.lineTo(-3, -64 - r1 * 8);
  ctx.lineTo(0, -56 - r1 * 8);
  ctx.lineTo(5, -62 - r1 * 8);
  ctx.lineTo(11, -54);
  ctx.lineTo(11, -6);
  ctx.closePath();
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.stroke();
  // Fluting.
  ctx.strokeStyle = 'rgba(70,60,90,0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -10);
  ctx.lineTo(-4, -50);
  ctx.moveTo(4, -10);
  ctx.lineTo(4, -48);
  ctx.stroke();
  // Region decor.
  if (regionId === 'loong') {
    ctx.fillStyle = '#ffd36b';
    ctx.fillRect(-12, -26, 24, 5);
    ctx.fillStyle = '#5fe0b6';
    ctx.beginPath();
    ctx.arc(0, -42, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (regionId === 'verdantglade') {
    ctx.strokeStyle = th.foliage[1];
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -6);
    ctx.bezierCurveTo(13, -24, 4, -34, 10, -48);
    ctx.stroke();
    ctx.fillStyle = th.foliage[2];
    ctx.beginPath();
    ctx.ellipse(11, -36, 6, 3.4, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (regionId === 'aqualis') {
    ctx.fillStyle = `rgba(160,236,255,${0.6 + Math.sin(t * 2 + r1 * 3) * 0.25})`;
    ctx.beginPath();
    ctx.arc(0, -70 - r1 * 8, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (regionId === 'cinder') {
    ctx.fillStyle = 'rgba(255,150,70,0.8)';
    ctx.fillRect(-12, -22, 24, 4);
  }
}

function drawTorii(ctx: Ctx, t: number, r1: number): void {
  shadow(ctx, 0, 6, 42, 10);
  const red = ctx.createLinearGradient(-40, 0, 40, 0);
  red.addColorStop(0, '#ff7a66');
  red.addColorStop(0.5, '#e85349');
  red.addColorStop(1, '#b7363a');
  ctx.strokeStyle = PROP_OUT;
  ctx.lineWidth = 2.6;
  // Posts.
  for (const sx of [-1, 1]) {
    ctx.fillStyle = red;
    ctx.beginPath();
    ctx.roundRect(sx * 24 - 6, -74, 12, 82, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3c3a5a';
    ctx.beginPath();
    ctx.roundRect(sx * 24 - 8, -8, 16, 13, 4);
    ctx.fill();
    ctx.stroke();
  }
  // Lower beam.
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.roundRect(-34, -54, 68, 9, 4);
  ctx.fill();
  ctx.stroke();
  // Curved top lintel.
  ctx.fillStyle = '#39406a';
  ctx.beginPath();
  ctx.moveTo(-48, -82);
  ctx.quadraticCurveTo(0, -68, 48, -82);
  ctx.lineTo(44, -72);
  ctx.quadraticCurveTo(0, -60, -44, -72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.moveTo(-43, -74);
  ctx.quadraticCurveTo(0, -61, 43, -74);
  ctx.lineTo(40, -63);
  ctx.quadraticCurveTo(0, -52, -40, -63);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Plaque.
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.roundRect(-8, -70, 16, 15, 3);
  ctx.fill();
  ctx.stroke();
  // Lanterns.
  for (const lx of [-24, 24]) {
    const ly = -38 + Math.sin(t * 1.8 + lx + r1 * 3) * 1.6;
    ctx.fillStyle = 'rgba(255,222,130,0.35)';
    ctx.beginPath();
    ctx.arc(lx, ly, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd36b';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 5.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/** Tree, rock, shrine gate or pillar that stands on a blocked tile. Origin = tile center. */
export function drawTileProp(
  ctx: Ctx,
  regionId: string,
  th: Theme2D,
  ch: string,
  x: number,
  y: number,
  t: number,
): void {
  const { x: cx, y: cy } = gridAt(x, y);
  const r1 = tRand(x, y, 21);
  const r2 = tRand(x, y, 22);
  ctx.save();
  ctx.translate(cx, cy);
  if (ch === 't') drawTree(ctx, regionId, th, t, r1, r2, x, y);
  else if (ch === '^' || ch === 'r') drawRock(ctx, regionId, th, ch, t, r1);
  else if (ch === 'k' && regionId === 'aqualis') drawTorii(ctx, t, r1);
  else if (ch === 'k') drawPillar(ctx, regionId, th, t, r1);
  else if (ch === 'x') drawPillar(ctx, regionId, th, t, r1);
  ctx.restore();
}

export interface ScatterProp {
  x: number;
  y: number;
  ch: string;
}

/** Scenic props scattered in the painted border around the walkable region map. */
export function borderProps(regionId: string): ScatterProp[] {
  const out: ScatterProp[] = [];
  const borderChar = (x: number, y: number): string => {
    const k = tRand(x, y, 93);
    if (regionId === 'verdantglade') return k < 0.72 ? 't' : 'r';
    if (regionId === 'cinder') return k < 0.66 ? '^' : 'r';
    if (regionId === 'aqualis') return k < 0.3 ? 'k' : 't';
    return k < 0.42 ? 'x' : 't';
  };
  for (let y = -PAD_T; y < 0; y++) {
    for (let x = -PAD_L; x < MAP_W + PAD_R; x++) {
      if (x >= 3 && x <= 7) continue; // keep the landmark glade clear
      if (tRand(x, y, 91) < (y === -1 ? 0.2 : 0.15)) out.push({ x, y, ch: borderChar(x, y) });
    }
  }
  const sideCols = [-PAD_L, -PAD_L + 1, MAP_W + PAD_R - 2, MAP_W + PAD_R - 1];
  for (let y = 0; y < MAP_H; y++) {
    for (const x of sideCols) {
      if (tRand(x, y, 92) < 0.16) out.push({ x, y, ch: borderChar(x, y) });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Large region landmark painted in the top border above the map
// ---------------------------------------------------------------------------

export function drawLandmark(ctx: Ctx, regionId: string, th: Theme2D, t: number): void {
  const anchor = gridAt(MAP_W / 2 - 0.5, -0.9);
  ctx.save();
  ctx.translate(anchor.x, anchor.y);
  ctx.scale(0.62, 0.62);
  if (regionId === 'verdantglade') landmarkTree(ctx, th, t);
  else if (regionId === 'cinder') landmarkFort(ctx, t);
  else if (regionId === 'aqualis') landmarkShrine(ctx, t);
  else landmarkDragon(ctx, th, t);
  ctx.restore();
}

function landmarkTree(ctx: Ctx, th: Theme2D, t: number): void {
  const glow = ctx.createRadialGradient(0, -190, 20, 0, -190, 340);
  glow.addColorStop(0, 'rgba(255,238,160,0.5)');
  glow.addColorStop(0.5, 'rgba(255,224,130,0.2)');
  glow.addColorStop(1, 'rgba(255,224,130,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -190, 340, 0, Math.PI * 2);
  ctx.fill();
  // Roots.
  const tg = ctx.createLinearGradient(-60, 0, 60, 0);
  tg.addColorStop(0, '#c89058');
  tg.addColorStop(0.5, '#a56b3e');
  tg.addColorStop(1, '#74472c');
  ctx.fillStyle = tg;
  ctx.strokeStyle = 'rgba(64,38,28,0.7)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-118, 32);
  ctx.quadraticCurveTo(-78, 2, -42, -16);
  ctx.lineTo(-34, -124);
  ctx.quadraticCurveTo(-26, -164, 0, -184);
  ctx.quadraticCurveTo(26, -164, 34, -124);
  ctx.lineTo(42, -16);
  ctx.quadraticCurveTo(78, 2, 118, 32);
  ctx.quadraticCurveTo(64, 22, 30, 30);
  ctx.quadraticCurveTo(0, 22, -30, 30);
  ctx.quadraticCurveTo(-64, 22, -118, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Bark lines.
  ctx.strokeStyle = 'rgba(90,52,30,0.5)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const bx of [-18, 0, 18]) {
    ctx.beginPath();
    ctx.moveTo(bx, -16);
    ctx.quadraticCurveTo(bx * 1.4 + 6, -80, bx * 0.6, -150);
    ctx.stroke();
  }
  // Canopy.
  const blobs: [number, number, number][] = [
    [-128, -188, 88], [124, -196, 92], [0, -252, 116], [-64, -146, 78], [72, -138, 82],
    [-176, -132, 62], [174, -136, 64], [0, -168, 96],
  ];
  for (let i = 0; i < blobs.length; i++) {
    const [bx, by, br] = blobs[i];
    const g = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.4, 4, bx, by, br * 1.1);
    g.addColorStop(0, lighten(th.foliage[2], 0.18));
    g.addColorStop(0.55, th.foliage[1]);
    g.addColorStop(1, th.foliage[0]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by + Math.sin(t * 0.8 + i) * 3, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 82, 72, 0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,230,0.2)';
    ctx.beginPath();
    ctx.ellipse(bx - br * 0.28, by - br * 0.36 + Math.sin(t * 0.8 + i) * 3, br * 0.42, br * 0.24, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Golden sap lights and hanging lanterns.
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const lx = Math.sin(i * 2.37) * 170;
    const ly = -150 - (i % 4) * 34 + Math.sin(t * 1.3 + i) * 4;
    ctx.strokeStyle = 'rgba(255,232,160,0.65)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 20);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    const pulse = 0.75 + Math.sin(t * 2.2 + i) * 0.25;
    ctx.fillStyle = `rgba(255,226,120,${pulse})`;
    ctx.beginPath();
    ctx.arc(lx, ly + 5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,230,140,${pulse * 0.3})`;
    ctx.beginPath();
    ctx.arc(lx, ly + 5, 15, 0, Math.PI * 2);
    ctx.fill();
  }
}

function landmarkFort(ctx: Ctx, t: number): void {
  // Rocky base.
  ctx.fillStyle = '#6f3a32';
  ctx.strokeStyle = 'rgba(42,20,28,0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-150, 34);
  ctx.quadraticCurveTo(-110, -24, -64, -34);
  ctx.lineTo(70, -34);
  ctx.quadraticCurveTo(118, -20, 154, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Walls.
  const wall = ctx.createLinearGradient(0, -160, 0, 20);
  wall.addColorStop(0, '#9a6250');
  wall.addColorStop(1, '#5b3434');
  ctx.fillStyle = wall;
  const block = (x: number, y: number, w: number, h: number): void => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.stroke();
  };
  block(-112, -92, 224, 112);
  block(-84, -146, 58, 90);
  block(26, -146, 58, 90);
  block(-40, -186, 80, 120);
  // Crenellations.
  for (const [tx, ty, tw] of [[-84, -156, 58], [26, -156, 58], [-40, -196, 80]] as [number, number, number][]) {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#8b5748';
      ctx.beginPath();
      ctx.roundRect(tx + 3 + i * (tw - 8) / 4, ty - 8, (tw - 8) / 4 - 3, 16, 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  // Roofs.
  for (const [tx, ty, tw] of [[-84, -160, 58], [26, -160, 58], [-40, -200, 80]] as [number, number, number][]) {
    ctx.beginPath();
    ctx.moveTo(tx - 10, ty);
    ctx.lineTo(tx + tw / 2, ty - 44);
    ctx.lineTo(tx + tw + 10, ty);
    ctx.closePath();
    const rg = ctx.createLinearGradient(0, ty - 44, 0, ty);
    rg.addColorStop(0, '#6b4a80');
    rg.addColorStop(1, '#3f2c55');
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.stroke();
  }
  // Gate with forge glow.
  const glow = ctx.createRadialGradient(0, -28, 4, 0, -28, 56);
  glow.addColorStop(0, 'rgba(255,214,120,0.95)');
  glow.addColorStop(0.45, 'rgba(255,130,50,0.55)');
  glow.addColorStop(1, 'rgba(255,130,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -28, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a202a';
  ctx.beginPath();
  ctx.moveTo(-26, 20);
  ctx.lineTo(-26, -26);
  ctx.quadraticCurveTo(0, -54, 26, -26);
  ctx.lineTo(26, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(-14, 20);
  ctx.lineTo(-14, -18);
  ctx.quadraticCurveTo(0, -32, 14, -18);
  ctx.lineTo(14, 20);
  ctx.closePath();
  ctx.fill();
  // Windows.
  ctx.fillStyle = 'rgba(255,214,120,0.95)';
  for (const [wx, wy] of [[-64, -114], [46, -114], [-14, -160], [4, -160], [-64, -64], [52, -64]] as [number, number][]) {
    ctx.beginPath();
    ctx.roundRect(wx, wy + Math.sin(t * 2 + wx) * 0.8, 8, 14, 4);
    ctx.fill();
  }
  // Banners.
  for (const sx of [-1, 1]) {
    const bx = sx * 64;
    ctx.fillStyle = '#6a3fb0';
    ctx.beginPath();
    ctx.moveTo(bx - 9, -80);
    ctx.lineTo(bx + 9, -80);
    ctx.lineTo(bx + 9, -42);
    ctx.lineTo(bx, -50);
    ctx.lineTo(bx - 9, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(bx, -66, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Flag on keep.
  ctx.strokeStyle = '#3a2a3a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -242);
  ctx.lineTo(0, -284);
  ctx.stroke();
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.moveTo(0, -282);
  ctx.quadraticCurveTo(24, -274 + Math.sin(t * 3) * 3, 44, -278);
  ctx.lineTo(36, -266);
  ctx.lineTo(0, -266);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Braziers.
  for (const sx of [-1, 1]) {
    const fx = sx * 96;
    const fg = ctx.createRadialGradient(fx, -112, 2, fx, -112, 26);
    fg.addColorStop(0, `rgba(255,236,150,${0.85 + Math.sin(t * 9 + sx) * 0.1})`);
    fg.addColorStop(0.5, 'rgba(255,150,60,0.5)');
    fg.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(fx, -112, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

function landmarkShrine(ctx: Ctx, t: number): void {
  // Moon halo behind the shrine.
  const mg = ctx.createRadialGradient(0, -170, 20, 0, -170, 220);
  mg.addColorStop(0, 'rgba(200,240,255,0.4)');
  mg.addColorStop(1, 'rgba(200,240,255,0)');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(0, -170, 220, 0, Math.PI * 2);
  ctx.fill();
  // Curved shrine roof.
  const roof = ctx.createLinearGradient(0, -210, 0, -110);
  roof.addColorStop(0, '#3f5f96');
  roof.addColorStop(1, '#243c6e');
  ctx.fillStyle = roof;
  ctx.strokeStyle = 'rgba(26,30,64,0.8)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-176, -104);
  ctx.quadraticCurveTo(-120, -126, -70, -164);
  ctx.lineTo(0, -218);
  ctx.lineTo(70, -164);
  ctx.quadraticCurveTo(120, -126, 176, -104);
  ctx.quadraticCurveTo(132, -112, 104, -94);
  ctx.lineTo(-104, -94);
  ctx.quadraticCurveTo(-132, -112, -176, -104);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(130,200,240,0.4)';
  ctx.lineWidth = 3;
  for (const rx of [-60, 0, 60]) {
    ctx.beginPath();
    ctx.moveTo(rx * 0.3, -212 + Math.abs(rx) * 0.2);
    ctx.quadraticCurveTo(rx * 0.9, -156, rx * 1.5, -110);
    ctx.stroke();
  }
  // Pillars under roof.
  ctx.fillStyle = '#b7443e';
  ctx.strokeStyle = 'rgba(40,24,52,0.75)';
  ctx.lineWidth = 3.5;
  for (const px of [-92, -36, 36, 92]) {
    ctx.beginPath();
    ctx.roundRect(px - 9, -96, 18, 112, 4);
    ctx.fill();
    ctx.stroke();
  }
  // Glowing lanterns under the eaves.
  for (const lx of [-132, -64, 0, 64, 132]) {
    const ly = -98 + Math.sin(t * 1.7 + lx) * 3;
    ctx.fillStyle = 'rgba(255,214,130,0.3)';
    ctx.beginPath();
    ctx.arc(lx, ly + 10, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd980';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 10, 8, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Great torii in front.
  ctx.save();
  ctx.translate(0, 38);
  ctx.scale(2.05, 2.05);
  drawTorii(ctx, t, 0.4);
  ctx.restore();
}

function landmarkDragon(ctx: Ctx, th: Theme2D, t: number): void {
  // Halo disc / bronze ruin ring.
  const halo = ctx.createRadialGradient(0, -160, 20, 0, -160, 210);
  halo.addColorStop(0, 'rgba(255,232,170,0.4)');
  halo.addColorStop(1, 'rgba(255,232,170,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -160, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,218,130,0.6)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, -162, 138, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,90,48,0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -162, 148, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -162, 127, 0, Math.PI * 2);
  ctx.stroke();
  // Ruined bronze pillars.
  for (const sx of [-1, 1]) {
    const px = sx * 128;
    const pg = ctx.createLinearGradient(px - 16, 0, px + 16, 0);
    pg.addColorStop(0, '#f0cd82');
    pg.addColorStop(0.5, '#b88c4e');
    pg.addColorStop(1, '#79572f');
    ctx.fillStyle = pg;
    ctx.strokeStyle = 'rgba(46,34,44,0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(px - 15, -128 - (sx < 0 ? 22 : 0), 30, 164, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5fd6ae';
    ctx.fillRect(px - 16, -92, 32, 9);
    ctx.fillStyle = '#f6d88c';
    ctx.fillRect(px - 18, -148 - (sx < 0 ? 22 : 0), 36, 12);
  }
  // Coiling dragon.
  const wave = Math.sin(t * 0.9) * 6;
  const body = (): void => {
    ctx.beginPath();
    ctx.moveTo(-126, 16);
    ctx.bezierCurveTo(-210, -70, -150, -232, -34, -218 + wave);
    ctx.bezierCurveTo(46, -208, 88, -286, 146, -232 + wave);
    ctx.bezierCurveTo(190, -188, 168, -112, 112, -118 + wave);
  };
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(40, 40, 58, 0.85)';
  ctx.lineWidth = 48;
  body();
  ctx.stroke();
  const bg = ctx.createLinearGradient(-160, -260, 150, -40);
  bg.addColorStop(0, '#ffe6a2');
  bg.addColorStop(0.45, '#d9a552');
  bg.addColorStop(1, '#2f9a7c');
  ctx.strokeStyle = bg;
  ctx.lineWidth = 36;
  body();
  ctx.stroke();
  // Belly plates along the body.
  ctx.strokeStyle = 'rgba(255,240,200,0.6)';
  ctx.lineWidth = 5;
  ctx.setLineDash([10, 16]);
  body();
  ctx.stroke();
  ctx.setLineDash([]);
  // Head at the end of the coil.
  ctx.save();
  ctx.translate(112, -118 + wave);
  ctx.rotate(0.35);
  // Whiskers.
  ctx.strokeStyle = '#ffe7a6';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -6);
  ctx.quadraticCurveTo(-48, -28, -66, -10 + Math.sin(t * 2) * 5);
  ctx.moveTo(-6, 10);
  ctx.quadraticCurveTo(-40, 24, -58, 44);
  ctx.stroke();
  // Mane fins.
  ctx.fillStyle = '#51c9a6';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-14, -18 + i * 14);
    ctx.lineTo(-46 - i * 8, -34 + i * 20);
    ctx.lineTo(-18, -6 + i * 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,40,58,0.7)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Horns.
  ctx.beginPath();
  ctx.moveTo(-8, -22);
  ctx.quadraticCurveTo(-2, -58, 26, -66);
  ctx.quadraticCurveTo(12, -46, 14, -20);
  ctx.closePath();
  ctx.fillStyle = '#fff0c2';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,40,58,0.8)';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  // Head shape.
  ctx.beginPath();
  ctx.ellipse(0, 0, 46, 34, 0, 0, Math.PI * 2);
  const hg = ctx.createLinearGradient(0, -34, 0, 34);
  hg.addColorStop(0, '#ffe6a0');
  hg.addColorStop(0.6, '#d5a04e');
  hg.addColorStop(1, '#8f642f');
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.stroke();
  // Snout.
  ctx.beginPath();
  ctx.ellipse(34, 8, 22, 17, 0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#f5d28a';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4b3324';
  ctx.beginPath();
  ctx.arc(44, 2, 3, 0, Math.PI * 2);
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#223a3a';
  ctx.beginPath();
  ctx.ellipse(14, -8, 10, 8, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(130,255,214,${0.85 + Math.sin(t * 3) * 0.15})`;
  ctx.beginPath();
  ctx.ellipse(14, -8, 6.5, 5.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(12, -10, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Jade pearl.
  const pearlX = 62;
  const pearlY = 28 + Math.sin(t * 1.6) * 6;
  const pg = ctx.createRadialGradient(pearlX - 4, pearlY - 4, 1, pearlX, pearlY, 18);
  pg.addColorStop(0, '#ffffff');
  pg.addColorStop(0.45, '#b9ffe2');
  pg.addColorStop(1, '#4fd6ad');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(pearlX, pearlY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,60,0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  void th;
}
