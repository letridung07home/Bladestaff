import { darken, lighten } from './theme2d';

export const OUT = '#3a2747';
export const LINE = 0.024;

export type Ctx = CanvasRenderingContext2D;

export function clamp(v: number, a = 0, b = 1): number {
  return Math.max(a, Math.min(b, v));
}

export function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.0001, rx), Math.max(0.0001, ry), rot, 0, Math.PI * 2);
}

export function paint(ctx: Ctx, fill: string | CanvasGradient | null, lw = LINE, stroke: string = OUT): void {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

export function ellF(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  lw = LINE,
  stroke: string = OUT,
  rot = 0,
): void {
  ell(ctx, x, y, rx, ry, rot);
  paint(ctx, fill, lw, stroke);
}

export function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export function rrectF(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  lw = LINE,
  stroke: string = OUT,
): void {
  rrect(ctx, x, y, w, h, r);
  paint(ctx, fill, lw, stroke);
}

/** Thick rounded line (arms, tails, branches). Draws the outline first, then the fill. */
export function limb(
  ctx: Ctx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w: number,
  color: string | CanvasGradient,
  lw = LINE,
): void {
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = w + lw * 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function strokePath(ctx: Ctx, color: string, w: number, draw: () => void): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  draw();
  ctx.stroke();
}

/** Glossy anime eye with a colored iris, pupil and two catchlights. */
export function animeEye(ctx: Ctx, ex: number, ey: number, iris: string, opts: { w?: number; h?: number; lash?: boolean; tilt?: number } = {}): void {
  const rx = opts.w ?? 0.047;
  const ry = opts.h ?? 0.06;
  const tilt = opts.tilt ?? 0;
  ell(ctx, ex, ey, rx, ry);
  paint(ctx, '#fffdf8', 0.016, OUT);
  const g = ctx.createLinearGradient(ex, ey - ry, ex, ey + ry);
  g.addColorStop(0, darken(iris, 0.45));
  g.addColorStop(0.45, iris);
  g.addColorStop(1, lighten(iris, 0.45));
  ell(ctx, ex, ey + 0.004, rx * 0.78, ry * 0.82);
  paint(ctx, g, 0.012, darken(iris, 0.55));
  ell(ctx, ex, ey + 0.006, rx * 0.38, ry * 0.46);
  paint(ctx, '#2a1b3f', 0);
  ell(ctx, ex - rx * 0.28, ey - ry * 0.36, rx * 0.32, ry * 0.3);
  paint(ctx, '#ffffff', 0);
  ell(ctx, ex + rx * 0.3, ey + ry * 0.38, rx * 0.15, ry * 0.15);
  paint(ctx, 'rgba(255,255,255,0.9)', 0);
  if (opts.lash !== false) {
    strokePath(ctx, OUT, 0.02, () => {
      ctx.moveTo(ex - rx * 1.08, ey - ry * 0.42 + tilt);
      ctx.quadraticCurveTo(ex - rx * 0.25, ey - ry * 1.18, ex + rx * 1.02, ey - ry * 0.52 - tilt);
    });
  }
}

/** Small gold crown for bosses. Anchor is the base center (0, 0) pointing up. */
export function drawCrown(ctx: Ctx, x: number, y: number, s = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-0.135, 0);
  ctx.lineTo(-0.17, -0.13);
  ctx.lineTo(-0.085, -0.065);
  ctx.lineTo(0, -0.185);
  ctx.lineTo(0.085, -0.065);
  ctx.lineTo(0.17, -0.13);
  ctx.lineTo(0.135, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -0.19, 0, 0.02);
  g.addColorStop(0, '#fff3a8');
  g.addColorStop(0.55, '#ffd05a');
  g.addColorStop(1, '#f09a2e');
  paint(ctx, g, 0.022);
  for (const gx of [-0.13, 0, 0.13]) {
    ell(ctx, gx, -0.045, 0.022, 0.026);
    paint(ctx, gx === 0 ? '#ff6b8a' : '#6fd8ff', 0.012);
  }
  rrect(ctx, -0.135, -0.03, 0.27, 0.036, 0.014);
  paint(ctx, '#ffe58e', 0.018);
  ctx.restore();
}

/** Soft golden boss aura drawn behind the sprite in local space. */
export function drawBossAura(ctx: Ctx, t: number, seed: number, color = '255,214,120'): void {
  const pulse = 1 + Math.sin(t * 2.6 + seed) * 0.06;
  const g = ctx.createRadialGradient(0, -0.45, 0.05, 0, -0.45, 0.62 * pulse);
  g.addColorStop(0, `rgba(${color},0.5)`);
  g.addColorStop(0.55, `rgba(${color},0.2)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, -0.45, 0.52 * pulse, 0.62 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const a = t * 0.9 + i * 1.57 + seed;
    const sx = Math.cos(a) * 0.4;
    const sy = -0.45 + Math.sin(a * 1.3) * 0.34;
    star4(ctx, sx, sy, 0.045 + 0.012 * Math.sin(t * 4 + i), `rgba(${color},0.9)`);
  }
}

export function star4(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
  ctx.fill();
}

/** Soft light halo that works in every browser (no color-mix dependency). */
export function halo(ctx: Ctx, x: number, y: number, r: number, rgb: string, alpha = 0.55): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(0.5, `rgba(${rgb},${alpha * 0.4})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
