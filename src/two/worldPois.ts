import { star4 } from './draw';

type Ctx = CanvasRenderingContext2D;

const OUT = 'rgba(48, 40, 74, 0.82)';

function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, a: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.5, `rgba(${rgb},${a * 0.35})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function groundRing(ctx: Ctx, rx: number, ry: number, color: string, a: number): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = a;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 3, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Small treasure chest with a warm glow. Origin is the tile center. */
export function drawChest(ctx: Ctx, t: number, seed: number): void {
  glow(ctx, 0, -18, 46, '255,214,120', 0.5 + Math.sin(t * 2.6 + seed) * 0.12);
  ctx.fillStyle = 'rgba(24,38,70,0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 25, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(0, 4 + Math.sin(t * 2.4 + seed) * 2);
  // Chest base.
  const g = ctx.createLinearGradient(-22, 0, 22, 0);
  g.addColorStop(0, '#b8763c');
  g.addColorStop(0.5, '#96592c');
  g.addColorStop(1, '#70401f');
  ctx.fillStyle = g;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(-22, -24, 44, 26, 5);
  ctx.fill();
  ctx.stroke();
  // Lid (open slightly to show the glow inside).
  ctx.beginPath();
  ctx.moveTo(-23, -24);
  ctx.quadraticCurveTo(-23, -42, 0, -44);
  ctx.quadraticCurveTo(23, -42, 23, -24);
  ctx.closePath();
  const lg = ctx.createLinearGradient(0, -44, 0, -24);
  lg.addColorStop(0, '#d99652');
  lg.addColorStop(1, '#a56331');
  ctx.fillStyle = lg;
  ctx.fill();
  ctx.stroke();
  // Gold bands.
  ctx.fillStyle = '#ffd36b';
  for (const bx of [-14, 12]) {
    ctx.beginPath();
    ctx.roundRect(bx, -43, 5, 44, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.roundRect(-24, -27, 48, 7, 3);
  ctx.fillStyle = '#ffd36b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.6)';
  ctx.stroke();
  // Lock.
  ctx.beginPath();
  ctx.roundRect(-6, -30, 12, 13, 3);
  ctx.fillStyle = '#fff0a2';
  ctx.fill();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#5a3a24';
  ctx.beginPath();
  ctx.arc(0, -24, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Twinkling sparkles.
  star4(ctx, -18 + Math.sin(t * 1.3 + seed) * 4, -38 + Math.cos(t * 1.7 + seed) * 5, 5.5, 'rgba(255,248,200,0.95)');
  star4(ctx, 20, -30 + Math.sin(t * 2 + seed) * 4, 4, 'rgba(255,236,160,0.9)');
  star4(ctx, 8, -48, 3.4 + Math.sin(t * 3 + seed), 'rgba(255,255,255,0.85)');
}

/** Sparkling dig spot. Origin is the tile center. */
export function drawDig(ctx: Ctx, t: number, seed: number): void {
  glow(ctx, 0, -6, 34, '130,225,255', 0.42 + Math.sin(t * 2.4 + seed) * 0.1);
  groundRing(ctx, 23, 9, 'rgba(140,235,255,0.75)', 0.8);
  // Soil mound.
  ctx.beginPath();
  ctx.ellipse(0, 2, 21, 9, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(21, 5);
  ctx.ellipse(0, 5, 21, 8, 0, 0, Math.PI);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -8, 0, 12);
  g.addColorStop(0, '#b38154');
  g.addColorStop(1, '#7c5438');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Crystals poking out.
  for (const [cx, ch, col1, col2, rot] of [
    [-8, 20, '#e6fbff', '#6fd6ff', -0.25],
    [3, 26, '#ffffff', '#8fe6ff', 0.08],
    [11, 16, '#dff8ff', '#57c4f2', 0.34],
  ] as [number, number, string, string, number][]) {
    ctx.save();
    ctx.translate(cx, 0);
    ctx.rotate(rot + Math.sin(t * 2 + seed + cx) * 0.03);
    const cg = ctx.createLinearGradient(-5, 0, 5, 0);
    cg.addColorStop(0, col1);
    cg.addColorStop(1, col2);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(-4, -ch * 0.65);
    ctx.lineTo(0, -ch);
    ctx.lineTo(4, -ch * 0.65);
    ctx.lineTo(5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.moveTo(-2, -3);
    ctx.lineTo(-1, -ch * 0.6);
    ctx.lineTo(0, -ch * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Sparkles.
  for (let i = 0; i < 3; i++) {
    const a = t * 1.6 + i * 2.1 + seed;
    star4(ctx, Math.cos(a) * 22, -22 + Math.sin(a) * 9, 3.8, 'rgba(220,250,255,0.95)');
  }
}

/** Goddess statue. Origin is the tile center (statue sits slightly back). */
export function drawStatue(ctx: Ctx, awake: boolean, t: number): void {
  ctx.save();
  if (awake) {
    glow(ctx, 0, -46, 84, '255,224,130', 0.55 + Math.sin(t * 2.2) * 0.08);
    // Ascending light beam.
    const bg = ctx.createLinearGradient(0, -120, 0, -20);
    bg.addColorStop(0, 'rgba(255,240,170,0)');
    bg.addColorStop(0.5, `rgba(255,238,160,${0.3 + Math.sin(t * 2) * 0.06})`);
    bg.addColorStop(1, 'rgba(255,238,160,0.05)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-34, -20);
    ctx.lineTo(-12, -130);
    ctx.lineTo(12, -130);
    ctx.lineTo(34, -20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    glow(ctx, 0, -42, 46, '170,215,235', 0.28);
  }
  ctx.fillStyle = 'rgba(24,38,70,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 30, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Pedestal.
  const pg = ctx.createLinearGradient(0, -12, 0, 8);
  pg.addColorStop(0, awake ? '#f6ebd0' : '#dfe3df');
  pg.addColorStop(1, awake ? '#c9b68c' : '#a6b3bb');
  ctx.fillStyle = pg;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-27, 6);
  ctx.lineTo(-22, -8);
  ctx.lineTo(22, -8);
  ctx.lineTo(27, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = awake ? 'rgba(255,226,140,0.8)' : 'rgba(150,170,190,0.5)';
  for (const fx of [-14, -5, 4, 13]) {
    ctx.beginPath();
    ctx.roundRect(fx, -5, 5, 8, 1.5);
    ctx.fill();
  }
  // Robed figure.
  const robe = ctx.createLinearGradient(-20, 0, 20, 0);
  robe.addColorStop(0, awake ? '#fff8e4' : '#eef2ee');
  robe.addColorStop(0.5, awake ? '#f1e2bd' : '#d6e0e0');
  robe.addColorStop(1, awake ? '#cdb88c' : '#a4b6c2');
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.quadraticCurveTo(-20, -60, -24, -8);
  ctx.lineTo(24, -8);
  ctx.quadraticCurveTo(20, -60, 0, -72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Mantle wings.
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 7, -64);
    ctx.quadraticCurveTo(sx * 28, -68, sx * 34, -38);
    ctx.quadraticCurveTo(sx * 24, -46, sx * 15, -32);
    ctx.quadraticCurveTo(sx * 14, -48, sx * 7, -56);
    ctx.closePath();
    ctx.fillStyle = awake ? '#fff2cc' : '#dfe8e6';
    ctx.fill();
    ctx.stroke();
  }
  // Fold lines.
  ctx.strokeStyle = 'rgba(92,96,120,0.38)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, -44);
  ctx.quadraticCurveTo(-11, -26, -13, -10);
  ctx.moveTo(7, -44);
  ctx.quadraticCurveTo(11, -26, 13, -10);
  ctx.moveTo(0, -40);
  ctx.lineTo(0, -10);
  ctx.stroke();
  // Praying hands.
  ctx.fillStyle = awake ? '#ffeccb' : '#e9eef0';
  ctx.beginPath();
  ctx.ellipse(0, -46, 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Head and hair.
  ctx.beginPath();
  ctx.arc(0, -78, 13, 0, Math.PI * 2);
  ctx.fillStyle = awake ? '#fff0d2' : '#e9eef0';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -82, 14, Math.PI * 1.03, Math.PI * 1.97);
  ctx.quadraticCurveTo(0, -84, 0, -86);
  ctx.fillStyle = awake ? '#e7c27c' : '#c3d0d6';
  ctx.fill();
  ctx.stroke();
  // Closed eyes and calm smile.
  ctx.strokeStyle = 'rgba(70,64,96,0.75)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7, -78);
  ctx.quadraticCurveTo(-4, -75.5, -1.5, -78);
  ctx.moveTo(1.5, -78);
  ctx.quadraticCurveTo(4, -75.5, 7, -78);
  ctx.moveTo(-3, -71);
  ctx.quadraticCurveTo(0, -68.5, 3, -71);
  ctx.stroke();
  // Crown/halo.
  ctx.strokeStyle = awake ? '#ffe38a' : 'rgba(180,200,215,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, -98, 21, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (awake) {
    ctx.strokeStyle = 'rgba(255,220,130,0.35)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, -98, 21, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = t * 1.2 + i * 1.26;
      star4(ctx, Math.cos(a) * 34, -60 + Math.sin(a * 1.4) * 28, 4.2, 'rgba(255,244,190,0.95)');
    }
  }
  ctx.restore();
}

/** Swirling travel gate. Origin is the tile center. */
export function drawPortal(ctx: Ctx, t: number, seed: number): void {
  glow(ctx, 0, -42, 74, '150,140,255', 0.6 + Math.sin(t * 2.2 + seed) * 0.1);
  ctx.fillStyle = 'rgba(24,38,70,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 28, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(0, -42);
  // Outer stone arch.
  ctx.fillStyle = '#e8dcc2';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, 2, 32, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Inner portal.
  const pg = ctx.createRadialGradient(-6, -8, 2, 0, 0, 38);
  pg.addColorStop(0, '#ffffff');
  pg.addColorStop(0.28, '#b6f2ff');
  pg.addColorStop(0.62, '#7e7cf5');
  pg.addColorStop(1, '#3a2b96');
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 35, 0, 0, Math.PI * 2);
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.stroke();
  // Swirl arcs.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 35, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a0 = t * 1.9 + i * 1.5 + seed;
    ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,0.75)' : 'rgba(190,240,255,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10 + i * 5, 16 + i * 6, a0, 0, Math.PI * 1.1);
    ctx.stroke();
  }
  ctx.restore();
  // Gold rune ring.
  ctx.strokeStyle = '#ffd36b';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 27.5, 39.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + t * 0.5;
    star4(ctx, Math.cos(a) * 27.5, Math.sin(a) * 39.5, 4, '#fff0a8');
  }
  // Rising sparkles.
  for (let i = 0; i < 4; i++) {
    const k = (t * 0.5 + i * 0.25 + seed) % 1;
    ctx.fillStyle = `rgba(220,240,255,${(1 - k) * 0.9})`;
    ctx.beginPath();
    ctx.arc(Math.sin(i * 2.4 + t) * 20, 34 - k * 88, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Fluffy fog cloud that hides an unrevealed tile. */
export function drawFogPuff(ctx: Ctx, x: number, y: number, s: number, t: number, seed: number, alpha: number, light: string, shade: string): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y + 4);
  ctx.scale(s, s);
  // Soft blue underside.
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.ellipse(0, 12, 42, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-24, 4, 18, 0, Math.PI * 2);
  ctx.arc(24, 4, 19, 0, Math.PI * 2);
  ctx.arc(0, 8, 23, 0, Math.PI * 2);
  ctx.fill();
  // Main puffs.
  ctx.fillStyle = light;
  const px = Math.sin(t * 0.35 + seed * 5) * 3;
  ctx.beginPath();
  ctx.arc(-24 + px, 0, 20, 0, Math.PI * 2);
  ctx.arc(22 + px, 0, 21, 0, Math.PI * 2);
  ctx.arc(-2 + px, -12, 26, 0, Math.PI * 2);
  ctx.arc(12 + px, 6, 20, 0, Math.PI * 2);
  ctx.arc(-12 + px, 8, 18, 0, Math.PI * 2);
  ctx.fill();
  // Top highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(-8 + px, -22, 16, 8, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
