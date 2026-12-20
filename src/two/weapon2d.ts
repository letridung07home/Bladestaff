import { OUT, ell, ellF, paint, rrectF, strokePath, halo, star4, clamp } from './draw';
import type { Look } from './looks';

type Ctx = CanvasRenderingContext2D;

const WOOD = '#7b5234';
const WOOD_L = '#a8754a';
const STEEL = '#eef3ff';
const STEEL_D = '#b8c9ea';

/** Rotation of the weapon in the hand. 0 points straight up. */
export function weaponTilt(act: string, at: number, seed: number, t: number): number {
  if (act === 'attack') {
    if (at < 0.32) return 0.18 + (at / 0.32) * 0.62;
    return 0.8 - ((at - 0.32) / 0.68) * 2.15;
  }
  if (act === 'cast' || act === 'victory') return -0.1;
  return 0.14 + Math.sin(t * 2.2 + seed) * 0.025;
}

export function drawWeapon(ctx: Ctx, look: Look, kind: Look['weapon'], boost: number, t: number): void {
  if (kind === 'none') return;
  if (kind === 'sword' || kind === 'saber' || kind === 'greatsword') {
    drawBlade(ctx, look, kind, boost);
  } else if (kind === 'staff' || kind === 'tide' || kind === 'blossom') {
    drawStaff(ctx, look, kind, boost, t);
  }
}

function drawBlade(ctx: Ctx, look: Look, kind: 'sword' | 'saber' | 'greatsword', boost: number): void {
  const big = kind === 'greatsword';
  const saber = kind === 'saber';
  const gold = look.trim;
  // Grip + pommel.
  rrectF(ctx, -0.026, -0.04, 0.052, big ? 0.19 : 0.15, 0.02, WOOD, 0.018);
  strokePath(ctx, WOOD_L, 0.015, () => {
    ctx.moveTo(-0.01, -0.02);
    ctx.lineTo(-0.01, 0.1);
  });
  const pommelG = ctx.createRadialGradient(-0.012, (big ? 0.16 : 0.12) - 0.012, 0.004, 0, big ? 0.16 : 0.12, 0.045);
  pommelG.addColorStop(0, '#fff3b8');
  pommelG.addColorStop(1, '#e9a43a');
  ellF(ctx, 0, big ? 0.16 : 0.12, 0.04, 0.038, pommelG, 0.018);
  // Crossguard.
  const gw = big ? 0.34 : saber ? 0.2 : 0.26;
  const gg = ctx.createLinearGradient(0, -0.06, 0, -0.005);
  gg.addColorStop(0, '#fff0a6');
  gg.addColorStop(0.5, gold);
  gg.addColorStop(1, '#d68f2c');
  rrectF(ctx, -gw / 2, -0.062, gw, 0.05, 0.022, gg, 0.02);
  ellF(ctx, 0, -0.037, 0.028, 0.024, kind === 'greatsword' ? '#ff8a3a' : look.orb ?? '#6fd0ff', 0.012);
  // Blade.
  const len = big ? 0.62 : saber ? 0.42 : 0.48;
  const wd = big ? 0.155 : saber ? 0.07 : 0.1;
  ctx.beginPath();
  if (saber) {
    ctx.moveTo(-wd / 2, -0.07);
    ctx.quadraticCurveTo(-wd / 2 - 0.04, -len * 0.62, -wd * 0.15 - 0.025, -len);
    ctx.lineTo(wd * 0.55, -len + 0.035);
    ctx.quadraticCurveTo(wd * 0.9, -len * 0.58, wd / 2, -0.07);
  } else {
    ctx.moveTo(-wd / 2, -0.07);
    ctx.lineTo(-wd / 2, -len);
    ctx.lineTo(0, -len - 0.1);
    ctx.lineTo(wd / 2, -len);
    ctx.lineTo(wd / 2, -0.07);
  }
  ctx.closePath();
  const bg = ctx.createLinearGradient(-wd / 2, 0, wd / 2, 0);
  if (big) {
    bg.addColorStop(0, '#ffe3b0');
    bg.addColorStop(0.35, '#ffb45c');
    bg.addColorStop(0.5, '#6f4350');
    bg.addColorStop(0.75, '#ff9c4a');
    bg.addColorStop(1, '#ffe7c0');
  } else if (saber) {
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.5, '#ffe6ef');
    bg.addColorStop(1, '#ffb9cf');
  } else {
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.45, STEEL);
    bg.addColorStop(1, STEEL_D);
  }
  paint(ctx, bg, 0.022);
  // Fuller / shine.
  strokePath(ctx, big ? 'rgba(255,236,170,0.9)' : 'rgba(255,255,255,0.85)', big ? 0.035 : 0.018, () => {
    ctx.moveTo(big ? -0.012 : 0.0, -0.11);
    ctx.lineTo(big ? -0.012 : 0.0, -len + 0.04);
  });
  if (big) {
    halo(ctx, 0, -len * 0.55, 0.28 + boost * 0.1, '255,140,60', 0.35 + boost * 0.2);
    strokePath(ctx, 'rgba(255,220,140,0.85)', 0.022, () => {
      ctx.moveTo(wd / 2, -0.1);
      ctx.lineTo(wd / 2, -len);
    });
    star4(ctx, 0, -len - 0.02, 0.05 + boost * 0.03, 'rgba(255,236,170,0.9)');
  }
  if (saber) {
    // Gold guard wing.
    ctx.beginPath();
    ctx.moveTo(-0.055, -0.065);
    ctx.quadraticCurveTo(-0.11, -0.09, -0.1, -0.14);
    ctx.quadraticCurveTo(-0.055, -0.105, -0.02, -0.08);
    ctx.closePath();
    paint(ctx, gold, 0.018);
  }
}

function drawStaff(ctx: Ctx, look: Look, kind: 'staff' | 'tide' | 'blossom', boost: number, t: number): void {
  const wand = kind === 'blossom';
  const wood = wand ? '#9c7450' : WOOD;
  const top = wand ? -0.5 : -0.69;
  // Shaft.
  const sg = ctx.createLinearGradient(-0.025, 0, 0.025, 0);
  sg.addColorStop(0, '#c59464');
  sg.addColorStop(0.5, wood);
  sg.addColorStop(1, '#5c3d28');
  rrectF(ctx, -0.023, top, 0.046, -top + 0.14, 0.02, sg, 0.02);
  // Gold bands.
  const gold = ctx.createLinearGradient(-0.04, 0, 0.04, 0);
  gold.addColorStop(0, '#fff2aa');
  gold.addColorStop(0.5, look.trim);
  gold.addColorStop(1, '#d28d2a');
  rrectF(ctx, -0.034, top + 0.12, 0.068, 0.05, 0.02, gold, 0.016);
  if (!wand) rrectF(ctx, -0.032, -0.18, 0.064, 0.045, 0.018, gold, 0.016);
  const oy = top - 0.075;
  const rgb = look.orbRgb ?? '96,206,255';
  const orbColor = look.orb ?? '#cdf4ff';
  const pulse = 1 + Math.sin(t * 3.2) * 0.08;
  halo(ctx, 0, oy, (0.22 + boost * 0.12) * pulse, rgb, 0.55 + boost * 0.25);
  // Ring / crescent behind the orb.
  if (kind === 'tide') {
    strokePath(ctx, OUT, 0.062, () => {
      ctx.arc(0, oy, 0.135, Math.PI * 0.18, Math.PI * 1.28);
    });
    strokePath(ctx, look.trim, 0.036, () => {
      ctx.arc(0, oy, 0.135, Math.PI * 0.18, Math.PI * 1.28);
    });
  } else if (!wand) {
    strokePath(ctx, OUT, 0.058, () => {
      ctx.arc(0, oy, 0.118, 0, Math.PI * 2);
    });
    strokePath(ctx, look.trim, 0.034, () => {
      ctx.arc(0, oy, 0.118, 0, Math.PI * 2);
    });
  }
  if (wand) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - 0.4;
      ellF(ctx, Math.cos(a) * 0.115, oy + Math.sin(a) * 0.115, 0.065, 0.045, i % 2 ? '#ffd0e3' : '#ffb3d1', 0.018, OUT, a);
    }
  } else {
    // Wing prongs on both sides of the head.
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * 0.09, oy - 0.03);
      ctx.quadraticCurveTo(sx * 0.22, oy - 0.17, sx * 0.2, oy - 0.25);
      ctx.quadraticCurveTo(sx * 0.13, oy - 0.19, sx * 0.085, oy - 0.1);
      ctx.closePath();
      paint(ctx, gold, 0.018);
    }
  }
  // Orb.
  const og = ctx.createRadialGradient(-0.025, oy - 0.025, 0.008, 0, oy, 0.092);
  og.addColorStop(0, '#ffffff');
  og.addColorStop(0.35, orbColor);
  og.addColorStop(1, `rgb(${rgb})`);
  ellF(ctx, 0, oy, wand ? 0.07 : 0.09, wand ? 0.075 : 0.095, og, 0.02);
  ell(ctx, -0.028, oy - 0.032, 0.024, 0.017, -0.5);
  paint(ctx, 'rgba(255,255,255,0.9)', 0);
  if (boost > 0.2) star4(ctx, 0.06, oy - 0.09, 0.05 * clamp(boost), 'rgba(255,255,255,0.9)');
}

/** Short off-hand blade for the twin sword fighter. */
export function drawDagger(ctx: Ctx, trim: string): void {
  rrectF(ctx, -0.02, -0.02, 0.04, 0.11, 0.016, WOOD, 0.016);
  rrectF(ctx, -0.07, -0.045, 0.14, 0.038, 0.016, trim, 0.018);
  ctx.beginPath();
  ctx.moveTo(-0.032, -0.05);
  ctx.lineTo(-0.032, -0.29);
  ctx.lineTo(0, -0.36);
  ctx.lineTo(0.032, -0.29);
  ctx.lineTo(0.032, -0.05);
  ctx.closePath();
  const g = ctx.createLinearGradient(-0.03, 0, 0.03, 0);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#e9f1ff');
  g.addColorStop(1, '#b5c6e8');
  paint(ctx, g, 0.02);
  strokePath(ctx, 'rgba(255,255,255,0.85)', 0.014, () => {
    ctx.moveTo(0, -0.09);
    ctx.lineTo(0, -0.28);
  });
}
