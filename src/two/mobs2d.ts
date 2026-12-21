import { OUT, LINE, ell, ellF, paint, rrectF, limb, strokePath, halo, star4, drawCrown, drawBossAura } from './draw';
import { darken, lighten } from './theme2d';

type Ctx = CanvasRenderingContext2D;

export interface MobState {
  t: number;
  seed: number;
}

/** Big glossy eyes with a colored iris. */
export function mobEyes(ctx: Ctx, ex: number, ey: number, spread: number, iris: string, size = 1): void {
  for (const sx of [-1, 1]) {
    const x = ex + sx * spread;
    ellF(ctx, x, ey, 0.062 * size, 0.08 * size, '#fffdf6', 0.02);
    const g = ctx.createLinearGradient(x, ey - 0.06 * size, x, ey + 0.06 * size);
    g.addColorStop(0, darken(iris, 0.35));
    g.addColorStop(0.5, iris);
    g.addColorStop(1, lighten(iris, 0.4));
    ellF(ctx, x, ey + 0.008 * size, 0.045 * size, 0.058 * size, g, 0.012);
    ellF(ctx, x, ey + 0.01 * size, 0.022 * size, 0.034 * size, '#261a3c', 0);
    ell(ctx, x - 0.018 * size, ey - 0.024 * size, 0.021 * size, 0.024 * size);
    paint(ctx, '#ffffff', 0);
    ell(ctx, x + 0.018 * size, ey + 0.032 * size, 0.01 * size, 0.011 * size);
    paint(ctx, 'rgba(255,255,255,0.9)', 0);
  }
}

function blush(ctx: Ctx, spread: number, y: number): void {
  for (const sx of [-1, 1]) {
    ell(ctx, sx * spread, y, 0.042, 0.024);
    paint(ctx, 'rgba(255,120,140,0.36)', 0);
  }
}

function drawSlime(ctx: Ctx, color: string, boss: boolean, st: MobState): void {
  const wob = Math.sin(st.t * 3.1 + st.seed);
  if (boss) drawBossAura(ctx, st.t, st.seed);
  ctx.save();
  ctx.translate(0, -0.015);
  ctx.scale(1 + wob * 0.035, 1 - wob * 0.035);
  const g = ctx.createLinearGradient(0, -0.86, 0, 0.02);
  g.addColorStop(0, lighten(color, 0.48));
  g.addColorStop(0.5, color);
  g.addColorStop(1, darken(color, 0.24));
  ctx.beginPath();
  ctx.moveTo(-0.33, 0);
  ctx.bezierCurveTo(-0.45, -0.08, -0.43, -0.34, -0.28, -0.52);
  ctx.bezierCurveTo(-0.18, -0.72, -0.1, -0.85, 0, -0.85);
  ctx.bezierCurveTo(0.1, -0.85, 0.18, -0.72, 0.28, -0.52);
  ctx.bezierCurveTo(0.43, -0.34, 0.45, -0.08, 0.33, 0);
  ctx.closePath();
  paint(ctx, g, LINE);
  ell(ctx, 0, -0.22, 0.24, 0.15);
  paint(ctx, 'rgba(255,255,255,0.2)', 0);
  // Glossy highlights.
  ctx.beginPath();
  ctx.moveTo(-0.24, -0.56);
  ctx.quadraticCurveTo(-0.19, -0.72, -0.07, -0.76);
  paint(ctx, null, 0.04, 'rgba(255,255,255,0.62)');
  ell(ctx, -0.27, -0.45, 0.028, 0.045, -0.5);
  paint(ctx, 'rgba(255,255,255,0.6)', 0);
  // Sprout.
  strokePath(ctx, '#3d8f55', 0.026, () => {
    ctx.moveTo(0, -0.84);
    ctx.quadraticCurveTo(0.01, -0.93, 0.05, -0.98);
  });
  ellF(ctx, 0.095, -0.99, 0.07, 0.036, '#79d96c', 0.02, OUT, -0.45);
  ellF(ctx, -0.03, -0.97, 0.06, 0.032, '#9be87a', 0.02, OUT, 0.5);
  mobEyes(ctx, 0, -0.43, 0.115, '#3d2c5c', 1.05);
  blush(ctx, 0.21, -0.33);
  strokePath(ctx, '#3a2747', 0.022, () => {
    ctx.moveTo(-0.045, -0.31);
    ctx.quadraticCurveTo(0, -0.265, 0.045, -0.31);
  });
  if (boss) drawCrown(ctx, 0, -0.9, 0.85);
  ctx.restore();
}

function drawBeast(ctx: Ctx, color: string, boss: boolean, st: MobState): void {
  if (boss) drawBossAura(ctx, st.t, st.seed);
  const belly = lighten(color, 0.5);
  const dark = darken(color, 0.28);
  // Tail.
  const wag = Math.sin(st.t * 4 + st.seed) * 0.08;
  limb(ctx, 0.25, -0.3, 0.45 + wag * 0.3, -0.48 + wag, 0.1, color);
  ellF(ctx, 0.48 + wag * 0.3, -0.51 + wag, 0.07, 0.075, belly, 0.02);
  // Legs.
  for (const lx of [-0.21, -0.07, 0.09, 0.23]) {
    rrectF(ctx, lx - 0.055, -0.16, 0.11, 0.16, 0.045, lx > 0 ? dark : color, LINE);
    ellF(ctx, lx - 0.01, -0.03, 0.06, 0.032, belly, 0.016);
  }
  // Body.
  ellF(ctx, 0, -0.33, 0.29, 0.22, color, LINE);
  ell(ctx, -0.02, -0.27, 0.17, 0.12);
  paint(ctx, belly, 0);
  // Head.
  ctx.beginPath();
  ctx.moveTo(-0.24, -0.56);
  ctx.quadraticCurveTo(-0.25, -0.75, -0.08, -0.81);
  ctx.quadraticCurveTo(0.08, -0.85, 0.2, -0.72);
  ctx.quadraticCurveTo(0.28, -0.6, 0.2, -0.46);
  ctx.quadraticCurveTo(0.06, -0.36, -0.1, -0.4);
  ctx.quadraticCurveTo(-0.2, -0.44, -0.24, -0.56);
  ctx.closePath();
  paint(ctx, color, LINE);
  // Ears.
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 0.07 - 0.065, -0.75);
    ctx.lineTo(sx * 0.16 - 0.02, -0.97);
    ctx.lineTo(sx * 0.2 + 0.025, -0.74);
    ctx.closePath();
    paint(ctx, dark, LINE);
    ctx.beginPath();
    ctx.moveTo(sx * 0.07 - 0.035, -0.77);
    ctx.lineTo(sx * 0.15 - 0.02, -0.91);
    ctx.lineTo(sx * 0.18 + 0.01, -0.76);
    ctx.closePath();
    paint(ctx, '#ffb7c6', 0);
  }
  // Cheek fluff.
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 0.19, -0.54);
    ctx.lineTo(sx * 0.3, -0.5);
    ctx.lineTo(sx * 0.21, -0.44);
    ctx.closePath();
    paint(ctx, color, 0.02);
  }
  // Muzzle.
  ellF(ctx, 0.01, -0.475, 0.115, 0.075, belly, 0.02);
  ctx.beginPath();
  ctx.moveTo(-0.035, -0.51);
  ctx.quadraticCurveTo(0.01, -0.525, 0.055, -0.51);
  ctx.quadraticCurveTo(0.04, -0.475, 0.01, -0.475);
  ctx.quadraticCurveTo(-0.02, -0.475, -0.035, -0.51);
  ctx.closePath();
  paint(ctx, '#3a2747', 0.012);
  strokePath(ctx, OUT, 0.018, () => {
    ctx.moveTo(0.01, -0.475);
    ctx.lineTo(0.01, -0.45);
    ctx.moveTo(0.01, -0.45);
    ctx.quadraticCurveTo(-0.02, -0.425, -0.045, -0.445);
    ctx.moveTo(0.01, -0.45);
    ctx.quadraticCurveTo(0.04, -0.425, 0.06, -0.445);
  });
  // Fangs.
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0.01 + sx * 0.035, -0.435);
    ctx.lineTo(0.01 + sx * 0.025, -0.405);
    ctx.lineTo(0.01 + sx * 0.05, -0.435);
    ctx.closePath();
    paint(ctx, '#fffdf5', 0.012);
  }
  mobEyes(ctx, 0.0, -0.62, 0.088, '#ffb43a', 0.92);
  // Angry cute brows.
  for (const sx of [-1, 1]) {
    strokePath(ctx, dark, 0.03, () => {
      ctx.moveTo(sx * 0.045, -0.725);
      ctx.lineTo(sx * 0.145, -0.7);
    });
  }
  // Head tuft.
  ctx.beginPath();
  ctx.moveTo(-0.04, -0.83);
  ctx.quadraticCurveTo(0.02, -0.94, 0.09, -0.86);
  ctx.quadraticCurveTo(0.12, -0.9, 0.16, -0.82);
  ctx.closePath();
  paint(ctx, belly, 0.02);
  if (boss) drawCrown(ctx, 0.0, -0.86, 0.8);
}

function drawTreant(ctx: Ctx, color: string, boss: boolean, st: MobState): void {
  if (boss) drawBossAura(ctx, st.t, st.seed, '160,255,190');
  const bark = '#8e5c3c';
  const barkD = '#5f3b2c';
  const sway = Math.sin(st.t * 2 + st.seed) * 0.02;
  // Root feet.
  for (const sx of [-1, 1]) {
    rrectF(ctx, sx * 0.13 - 0.075, -0.14, 0.15, 0.14, 0.05, barkD, LINE);
    ellF(ctx, sx * 0.19, -0.025, 0.07, 0.035, bark, 0.018);
  }
  // Branch arms with leaf puffs.
  for (const sx of [-1, 1]) {
    const ay = -0.42 + Math.sin(st.t * 2.4 + sx) * 0.02;
    limb(ctx, sx * 0.17, -0.46, sx * 0.35, ay - 0.04, 0.075, bark, LINE);
    limb(ctx, sx * 0.35, ay - 0.04, sx * 0.4, ay - 0.17, 0.05, bark, LINE);
    ellF(ctx, sx * 0.4, ay - 0.22, 0.1, 0.1, color, 0.022);
    ell(ctx, sx * 0.4 - 0.025, ay - 0.25, 0.04, 0.035);
    paint(ctx, lighten(color, 0.35), 0);
  }
  // Trunk body.
  ctx.beginPath();
  ctx.moveTo(-0.2, 0.0);
  ctx.quadraticCurveTo(-0.24, -0.25, -0.18, -0.52);
  ctx.quadraticCurveTo(0, -0.6, 0.18, -0.52);
  ctx.quadraticCurveTo(0.24, -0.25, 0.2, 0.0);
  ctx.closePath();
  const tg = ctx.createLinearGradient(-0.2, 0, 0.2, 0);
  tg.addColorStop(0, barkD);
  tg.addColorStop(0.45, bark);
  tg.addColorStop(1, barkD);
  paint(ctx, tg, LINE);
  // Bark grooves.
  for (const [bx, by, bh] of [[-0.12, -0.3, 0.11], [0.11, -0.23, 0.13], [-0.02, -0.16, 0.08]] as [number, number, number][]) {
    strokePath(ctx, 'rgba(60,32,20,0.45)', 0.022, () => {
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + 0.02, by + bh * 0.5, bx, by + bh);
    });
  }
  // Belly swirl.
  ellF(ctx, 0, -0.2, 0.055, 0.06, '#9ff0c8', 0.018, OUT);
  // Face.
  const eyeCol = boss ? '#ffe17a' : '#ffd56b';
  for (const sx of [-1, 1]) {
    ellF(ctx, sx * 0.08, -0.4, 0.052, 0.06, '#3b2a2a', 0.018);
    ellF(ctx, sx * 0.08, -0.398, 0.034, 0.042, eyeCol, 0);
    ell(ctx, sx * 0.08 - 0.012, -0.414, 0.013, 0.015);
    paint(ctx, '#ffffff', 0);
  }
  strokePath(ctx, '#3a2420', 0.024, () => {
    ctx.moveTo(-0.055, -0.29);
    ctx.quadraticCurveTo(0, -0.245, 0.055, -0.29);
  });
  // Canopy.
  ctx.save();
  ctx.translate(0, -0.55);
  ctx.rotate(sway);
  const cg = ctx.createRadialGradient(-0.08, -0.2, 0.02, 0, -0.12, 0.44);
  cg.addColorStop(0, lighten(color, 0.35));
  cg.addColorStop(0.5, color);
  cg.addColorStop(1, darken(color, 0.25));
  ellF(ctx, 0, -0.17, 0.34, 0.26, cg, LINE);
  ellF(ctx, -0.24, -0.08, 0.2, 0.17, darken(color, 0.08), LINE);
  ellF(ctx, 0.24, -0.08, 0.2, 0.17, color, LINE);
  ellF(ctx, 0, -0.32, 0.2, 0.16, lighten(color, 0.16), LINE);
  // Leaf highlights.
  ell(ctx, -0.12, -0.32, 0.085, 0.06, -0.4);
  paint(ctx, 'rgba(255,255,255,0.32)', 0);
  ell(ctx, 0.16, -0.24, 0.06, 0.045, 0.3);
  paint(ctx, 'rgba(255,255,255,0.26)', 0);
  // Little blossoms.
  const blossoms: [number, number, string][] = [[-0.2, -0.2, '#ffd36b'], [0.08, -0.36, '#ffb0cf'], [0.24, -0.12, '#fff2b0']];
  for (const [fx, fy, fc] of blossoms) {
    ell(ctx, fx, fy, 0.028, 0.028);
    paint(ctx, fc, 0.012, OUT);
  }
  if (boss) drawCrown(ctx, 0, -0.46, 0.82);
  ctx.restore();
}

function drawGolem(ctx: Ctx, color: string, boss: boolean, st: MobState): void {
  if (boss) drawBossAura(ctx, st.t, st.seed, '255,190,110');
  const gearW = Math.sin(st.t * 2.2 + st.seed) * 0.012;
  const hi = lighten(color, 0.32);
  const lo = darken(color, 0.3);
  const glow = '#ffe089';
  // Legs.
  for (const sx of [-1, 1]) {
    rrectF(ctx, sx * 0.14 - 0.085, -0.17, 0.17, 0.17, 0.055, lo, LINE);
    ellF(ctx, sx * 0.15, -0.03, 0.09, 0.04, darken(color, 0.45), 0.02);
  }
  // Arms: giant boulder fists.
  for (const sx of [-1, 1]) {
    const ay = -0.35 + sx * gearW;
    rrectF(ctx, sx * 0.34 - 0.125, ay - 0.13, 0.25, 0.34, 0.095, color, LINE);
    ellF(ctx, sx * 0.35, ay + 0.02, 0.09, 0.11, hi, 0.016);
    rrectF(ctx, sx * 0.34 - 0.135, ay - 0.07, 0.27, 0.055, 0.02, '#c9954a', 0.02);
    strokePath(ctx, 'rgba(50,30,25,0.35)', 0.024, () => {
      ctx.moveTo(sx * 0.38, ay + 0.12);
      ctx.lineTo(sx * 0.41, ay + 0.2);
    });
    // Shoulder moss or rivets.
    for (let i = 0; i < 3; i++) {
      ellF(ctx, sx * (0.35 + (i - 1) * 0.06), ay + 0.145, 0.018, 0.018, glow, 0.012);
    }
  }
  // Torso.
  rrectF(ctx, -0.255, -0.52, 0.51, 0.43, 0.12, color, LINE);
  ctx.beginPath();
  ctx.moveTo(-0.21, -0.49);
  ctx.quadraticCurveTo(-0.08, -0.52, 0.02, -0.47);
  ctx.lineTo(-0.06, -0.26);
  ctx.lineTo(-0.22, -0.2);
  ctx.closePath();
  paint(ctx, 'rgba(255,255,255,0.18)', 0);
  // Glowing cracks.
  strokePath(ctx, 'rgba(255,225,150,0.4)', 0.06, () => {
    ctx.moveTo(-0.14, -0.34);
    ctx.lineTo(-0.06, -0.38);
    ctx.lineTo(0.0, -0.29);
    ctx.lineTo(0.1, -0.31);
  });
  strokePath(ctx, glow, 0.026, () => {
    ctx.moveTo(-0.14, -0.34);
    ctx.lineTo(-0.06, -0.38);
    ctx.lineTo(0.0, -0.29);
    ctx.lineTo(0.1, -0.31);
  });
  // Core gem.
  ellF(ctx, 0.0, -0.24, 0.055, 0.06, '#ffd36b', 0.018);
  ellF(ctx, 0.0, -0.24, 0.028, 0.032, '#fff7cc', 0);
  // Head.
  rrectF(ctx, -0.175, -0.73, 0.35, 0.23, 0.085, hi, LINE);
  rrectF(ctx, -0.14, -0.62, 0.28, 0.085, 0.035, lo, 0.018);
  // Glowing eyes.
  for (const sx of [-1, 1]) {
    ellF(ctx, sx * 0.075, -0.69, 0.036, 0.042, '#3a2a2a', 0.016);
    ellF(ctx, sx * 0.075, -0.69, 0.022, 0.028, glow, 0);
    ell(ctx, sx * 0.075 - 0.007, -0.7, 0.008, 0.009);
    paint(ctx, '#ffffff', 0);
  }
  // Brow ridge.
  strokePath(ctx, lo, 0.035, () => {
    ctx.moveTo(-0.13, -0.735);
    ctx.lineTo(-0.02, -0.715);
    ctx.moveTo(0.13, -0.735);
    ctx.lineTo(0.02, -0.715);
  });
  // Bronze rune on forehead.
  star4(ctx, 0, -0.655, 0.032, '#ffd36b');
  // Head bolt.
  rrectF(ctx, -0.035, -0.77, 0.07, 0.045, 0.015, '#c9954a', 0.016);
  if (boss) drawCrown(ctx, 0, -0.78, 0.82);
}

function drawWisp(ctx: Ctx, color: string, boss: boolean, st: MobState): void {
  const bob = Math.sin(st.t * 2.5 + st.seed) * 0.035;
  if (boss) drawBossAura(ctx, st.t, st.seed, '140,225,255');
  ctx.save();
  ctx.translate(0, bob - 0.1);
  halo(ctx, 0, -0.46, 0.48, boss ? '170,235,255' : '130,215,255', 0.5);
  // Orbiting sparkles.
  for (let i = 0; i < 3; i++) {
    const a = st.t * 1.8 + i * 2.1 + st.seed;
    star4(ctx, Math.cos(a) * 0.34, -0.46 + Math.sin(a) * 0.12, 0.045, 'rgba(255,245,190,0.95)');
  }
  // Ghost-flame body.
  const g = ctx.createLinearGradient(0, -0.88, 0, -0.05);
  g.addColorStop(0, lighten(color, 0.6));
  g.addColorStop(0.55, color);
  g.addColorStop(1, darken(color, 0.18));
  ctx.beginPath();
  ctx.moveTo(0, -0.92);
  ctx.quadraticCurveTo(0.12, -0.8, 0.22, -0.68);
  ctx.quadraticCurveTo(0.36, -0.52, 0.3, -0.32);
  ctx.quadraticCurveTo(0.24, -0.14, 0.12, -0.16);
  ctx.quadraticCurveTo(0.06, -0.05, 0.0, -0.14);
  ctx.quadraticCurveTo(-0.06, -0.04, -0.12, -0.16);
  ctx.quadraticCurveTo(-0.26, -0.14, -0.3, -0.32);
  ctx.quadraticCurveTo(-0.36, -0.52, -0.22, -0.68);
  ctx.quadraticCurveTo(-0.12, -0.8, 0, -0.92);
  ctx.closePath();
  paint(ctx, g, LINE);
  // Little wisp arms.
  ellF(ctx, -0.31, -0.44, 0.075, 0.055, color, 0.02, OUT, -0.5);
  ellF(ctx, 0.31, -0.44, 0.075, 0.055, color, 0.02, OUT, 0.5);
  // Top droplet.
  ell(ctx, -0.04, -0.76, 0.04, 0.07, -0.3);
  paint(ctx, 'rgba(255,255,255,0.55)', 0);
  mobEyes(ctx, 0, -0.5, 0.095, '#5a3fa8', 0.95);
  blush(ctx, 0.19, -0.38);
  strokePath(ctx, '#3a2747', 0.02, () => {
    ctx.moveTo(-0.035, -0.37);
    ctx.quadraticCurveTo(0, -0.34, 0.035, -0.37);
  });
  if (boss) drawCrown(ctx, 0, -0.88, 0.8);
  ctx.restore();
}

function drawSerpent(ctx: Ctx, color: string, boss: boolean, st: MobState): void {
  if (boss) drawBossAura(ctx, st.t, st.seed, '120,235,205');
  const hi = lighten(color, 0.35);
  const belly = lighten(color, 0.62);
  const lo = darken(color, 0.3);
  // Bottom coil.
  ellF(ctx, 0, -0.11, 0.33, 0.14, lo, LINE);
  ell(ctx, 0, -0.13, 0.24, 0.085);
  paint(ctx, belly, 0.016);
  strokePath(ctx, lo, 0.018, () => {
    ctx.moveTo(-0.12, -0.17);
    ctx.lineTo(-0.12, -0.09);
    ctx.moveTo(0.0, -0.19);
    ctx.lineTo(0.0, -0.07);
    ctx.moveTo(0.12, -0.17);
    ctx.lineTo(0.12, -0.09);
  });
  // Tail tip.
  ctx.beginPath();
  ctx.moveTo(0.24, -0.18);
  ctx.quadraticCurveTo(0.44, -0.2, 0.46, -0.38);
  ctx.quadraticCurveTo(0.38, -0.3, 0.24, -0.28);
  ctx.closePath();
  paint(ctx, color, LINE);
  // Upper coil.
  ellF(ctx, -0.04, -0.27, 0.25, 0.115, color, LINE);
  ell(ctx, -0.04, -0.29, 0.16, 0.06);
  paint(ctx, belly, 0.014);
  ell(ctx, -0.13, -0.35, 0.06, 0.03, 0.5);
  paint(ctx, 'rgba(255,255,255,0.3)', 0);
  // Neck + hood frill.
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(sx * 0.11, -0.64 - i * 0.015);
      ctx.lineTo(sx * (0.26 + i * 0.045), -0.7 - i * 0.08);
      ctx.lineTo(sx * (0.18 + i * 0.03), -0.56 - i * 0.035);
      ctx.closePath();
      paint(ctx, i % 2 ? hi : color, 0.02);
    }
  }
  limb(ctx, -0.04, -0.3, -0.03, -0.54, 0.135, color, LINE);
  // Head.
  const hg = ctx.createLinearGradient(0, -0.85, 0, -0.48);
  hg.addColorStop(0, hi);
  hg.addColorStop(0.55, color);
  hg.addColorStop(1, lo);
  ellF(ctx, 0, -0.64, 0.205, 0.17, hg, LINE);
  // Brow ridge + horns.
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 0.1, -0.79);
    ctx.quadraticCurveTo(sx * 0.16, -0.94, sx * 0.26, -0.95);
    ctx.quadraticCurveTo(sx * 0.19, -0.86, sx * 0.15, -0.77);
    ctx.closePath();
    paint(ctx, '#ffe7a6', 0.022);
  }
  ell(ctx, -0.07, -0.75, 0.06, 0.035, -0.25);
  paint(ctx, 'rgba(255,255,255,0.35)', 0);
  mobEyes(ctx, 0, -0.665, 0.09, '#ffe17a', 0.9);
  // Snout + smile.
  strokePath(ctx, OUT, 0.02, () => {
    ctx.moveTo(-0.075, -0.57);
    ctx.quadraticCurveTo(0, -0.53, 0.075, -0.57);
  });
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 0.04, -0.575);
    ctx.lineTo(sx * 0.052, -0.54);
    ctx.lineTo(sx * 0.07, -0.575);
    ctx.closePath();
    paint(ctx, '#fffdf4', 0.012);
  }
  // Forked tongue.
  strokePath(ctx, '#ff7590', 0.018, () => {
    ctx.moveTo(0.02, -0.545);
    ctx.lineTo(0.07, -0.515);
    ctx.moveTo(0.07, -0.515);
    ctx.lineTo(0.085, -0.53);
    ctx.moveTo(0.07, -0.515);
    ctx.lineTo(0.088, -0.505);
  });
  // Forehead jewel.
  ellF(ctx, 0, -0.755, 0.032, 0.04, '#7df0d2', 0.016);
  if (boss) drawCrown(ctx, 0, -0.82, 0.8);
}

function drawDragon(ctx: Ctx, color: string, boss: boolean, st: MobState): void {
  if (boss) drawBossAura(ctx, st.t, st.seed, '255,210,120');
  const hi = lighten(color, 0.4);
  const belly = lighten(color, 0.66);
  const lo = darken(color, 0.32);
  const flap = Math.sin(st.t * 3 + st.seed) * 0.035;
  // Wings.
  for (const sx of [-1, 1]) {
    ctx.save();
    ctx.translate(sx * 0.14, -0.47 + flap);
    ctx.scale(sx, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0.02);
    ctx.quadraticCurveTo(0.16, -0.38, 0.47, -0.36);
    ctx.quadraticCurveTo(0.36, -0.22, 0.4, -0.1);
    ctx.quadraticCurveTo(0.28, -0.16, 0.25, -0.02);
    ctx.quadraticCurveTo(0.15, -0.08, 0.09, 0.04);
    ctx.closePath();
    const wg = ctx.createLinearGradient(0, -0.36, 0.4, 0);
    wg.addColorStop(0, lo);
    wg.addColorStop(1, color);
    paint(ctx, wg, LINE);
    strokePath(ctx, '#ffe6a8', 0.022, () => {
      ctx.moveTo(0.06, -0.03);
      ctx.lineTo(0.36, -0.28);
      ctx.moveTo(0.07, -0.02);
      ctx.lineTo(0.24, -0.12);
    });
    ctx.restore();
  }
  // Tail.
  limb(ctx, 0.17, -0.22, 0.36, -0.16, 0.09, color, LINE);
  limb(ctx, 0.36, -0.16, 0.48, -0.3, 0.055, lo, LINE);
  ctx.beginPath();
  ctx.moveTo(0.46, -0.28);
  ctx.lineTo(0.58, -0.42);
  ctx.lineTo(0.42, -0.36);
  ctx.closePath();
  paint(ctx, '#ffe28a', 0.018);
  // Feet.
  for (const sx of [-1, 1]) {
    ellF(ctx, sx * 0.13, -0.065, 0.095, 0.07, lo, LINE);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(sx * 0.13 + i * 0.045 - 0.02, -0.03);
      ctx.lineTo(sx * 0.13 + i * 0.045, 0.015);
      ctx.lineTo(sx * 0.13 + i * 0.045 + 0.02, -0.03);
      ctx.closePath();
      paint(ctx, '#fff3cf', 0.014);
    }
  }
  // Body.
  const bg = ctx.createRadialGradient(-0.08, -0.45, 0.03, 0, -0.34, 0.34);
  bg.addColorStop(0, hi);
  bg.addColorStop(0.55, color);
  bg.addColorStop(1, lo);
  ellF(ctx, 0, -0.34, 0.24, 0.245, bg, LINE);
  ellF(ctx, 0, -0.31, 0.155, 0.19, belly, 0.018);
  strokePath(ctx, lo, 0.018, () => {
    ctx.moveTo(-0.11, -0.36);
    ctx.quadraticCurveTo(0, -0.32, 0.11, -0.36);
    ctx.moveTo(-0.1, -0.27);
    ctx.quadraticCurveTo(0, -0.23, 0.1, -0.27);
    ctx.moveTo(-0.07, -0.18);
    ctx.quadraticCurveTo(0, -0.15, 0.07, -0.18);
  });
  // Little arms.
  for (const sx of [-1, 1]) {
    limb(ctx, sx * 0.19, -0.4, sx * 0.3, -0.32, 0.06, color, LINE);
    ellF(ctx, sx * 0.31, -0.31, 0.045, 0.04, hi, 0.016);
  }
  // Horns behind head.
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 0.09, -0.76);
    ctx.quadraticCurveTo(sx * 0.15, -0.98, sx * 0.28, -1.01);
    ctx.quadraticCurveTo(sx * 0.2, -0.9, sx * 0.17, -0.74);
    ctx.closePath();
    paint(ctx, '#fff0c2', 0.022);
    // Ear fin.
    ctx.beginPath();
    ctx.moveTo(sx * 0.18, -0.67);
    ctx.quadraticCurveTo(sx * 0.34, -0.76, sx * 0.32, -0.58);
    ctx.quadraticCurveTo(sx * 0.25, -0.62, sx * 0.19, -0.59);
    ctx.closePath();
    paint(ctx, '#5dd6b8', 0.02);
  }
  // Head.
  const hg = ctx.createLinearGradient(0, -0.86, 0, -0.46);
  hg.addColorStop(0, hi);
  hg.addColorStop(0.55, color);
  hg.addColorStop(1, lo);
  ellF(ctx, 0, -0.63, 0.21, 0.185, hg, LINE);
  // Muzzle.
  ellF(ctx, 0, -0.545, 0.125, 0.085, belly, 0.02);
  ellF(ctx, -0.04, -0.565, 0.017, 0.02, lo, 0);
  ellF(ctx, 0.04, -0.565, 0.017, 0.02, lo, 0);
  mobEyes(ctx, 0, -0.675, 0.088, '#ffb43a', 0.86);
  strokePath(ctx, OUT, 0.02, () => {
    ctx.moveTo(-0.06, -0.525);
    ctx.quadraticCurveTo(0, -0.485, 0.06, -0.525);
  });
  // Fangs.
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 0.04, -0.52);
    ctx.lineTo(sx * 0.052, -0.48);
    ctx.lineTo(sx * 0.07, -0.52);
    ctx.closePath();
    paint(ctx, '#fffdf4', 0.012);
  }
  // Forehead crest.
  ctx.beginPath();
  ctx.moveTo(-0.055, -0.78);
  ctx.lineTo(0.0, -0.87);
  ctx.lineTo(0.055, -0.78);
  ctx.lineTo(0.0, -0.805);
  ctx.closePath();
  paint(ctx, '#5dd6b8', 0.018);
  ellF(ctx, 0, -0.815, 0.022, 0.028, '#ffe58a', 0.012);
  if (boss) drawCrown(ctx, 0, -0.83, 0.85);
}

function drawImp(ctx: Ctx, color: string, boss: boolean, st: MobState): void {
  if (boss) drawBossAura(ctx, st.t, st.seed, '255,150,100');
  const hi = lighten(color, 0.35);
  const lo = darken(color, 0.32);
  const wingFlap = Math.sin(st.t * 6 + st.seed) * 0.04;
  // Bat wings.
  for (const sx of [-1, 1]) {
    ctx.save();
    ctx.translate(sx * 0.12, -0.4 + wingFlap);
    ctx.scale(sx, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0.02);
    ctx.quadraticCurveTo(0.12, -0.26, 0.38, -0.2);
    ctx.quadraticCurveTo(0.3, -0.1, 0.33, 0.02);
    ctx.quadraticCurveTo(0.22, -0.04, 0.18, 0.06);
    ctx.quadraticCurveTo(0.1, 0.0, 0.05, 0.07);
    ctx.closePath();
    paint(ctx, lo, LINE);
    strokePath(ctx, color, 0.022, () => {
      ctx.moveTo(0.05, 0.02);
      ctx.lineTo(0.28, -0.15);
      ctx.moveTo(0.05, 0.03);
      ctx.lineTo(0.18, 0.0);
    });
    ctx.restore();
  }
  // Flame-tipped tail.
  limb(ctx, 0.13, -0.2, 0.33, -0.17, 0.038, lo, LINE);
  limb(ctx, 0.33, -0.17, 0.42, -0.3, 0.032, lo, LINE);
  halo(ctx, 0.43, -0.35, 0.13, '255,180,70', 0.7);
  ctx.beginPath();
  ctx.moveTo(0.42, -0.3);
  ctx.quadraticCurveTo(0.37, -0.39, 0.46, -0.47);
  ctx.quadraticCurveTo(0.44, -0.39, 0.5, -0.36);
  ctx.quadraticCurveTo(0.47, -0.31, 0.42, -0.3);
  ctx.closePath();
  paint(ctx, '#ffb23e', 0.018);
  ellF(ctx, 0.44, -0.36, 0.022, 0.035, '#fff0a2', 0, OUT, 0.4);
  // Legs.
  for (const sx of [-1, 1]) {
    rrectF(ctx, sx * 0.085 - 0.055, -0.15, 0.11, 0.15, 0.04, lo, LINE);
    ellF(ctx, sx * 0.09, -0.035, 0.07, 0.038, '#4a2a3a', 0.018);
  }
  // Body.
  const bg = ctx.createLinearGradient(0, -0.46, 0, -0.12);
  bg.addColorStop(0, hi);
  bg.addColorStop(0.5, color);
  bg.addColorStop(1, lo);
  ellF(ctx, 0, -0.3, 0.18, 0.175, bg, LINE);
  ell(ctx, 0, -0.26, 0.11, 0.1);
  paint(ctx, lighten(color, 0.5), 0);
  // Arms.
  for (const sx of [-1, 1]) {
    limb(ctx, sx * 0.15, -0.34, sx * 0.27, -0.25, 0.06, color, LINE);
    ellF(ctx, sx * 0.285, -0.24, 0.048, 0.044, hi, 0.02);
  }
  // Horns behind head.
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 0.1, -0.72);
    ctx.quadraticCurveTo(sx * 0.16, -0.9, sx * 0.26, -0.95);
    ctx.quadraticCurveTo(sx * 0.2, -0.83, sx * 0.16, -0.69);
    ctx.closePath();
    paint(ctx, '#ffe7b8', 0.022);
    // Pointed ears.
    ctx.beginPath();
    ctx.moveTo(sx * 0.17, -0.58);
    ctx.lineTo(sx * 0.36, -0.64);
    ctx.lineTo(sx * 0.2, -0.48);
    ctx.closePath();
    paint(ctx, color, 0.02);
  }
  // Head.
  const hg = ctx.createLinearGradient(0, -0.82, 0, -0.4);
  hg.addColorStop(0, hi);
  hg.addColorStop(0.55, color);
  hg.addColorStop(1, lo);
  ellF(ctx, 0, -0.57, 0.22, 0.19, hg, LINE);
  ell(ctx, -0.08, -0.7, 0.07, 0.04, -0.4);
  paint(ctx, 'rgba(255,255,255,0.35)', 0);
  mobEyes(ctx, 0, -0.6, 0.09, '#ffe06a', 0.9);
  // Slanted brows.
  for (const sx of [-1, 1]) {
    strokePath(ctx, '#3d2638', 0.032, () => {
      ctx.moveTo(sx * 0.04, -0.71);
      ctx.lineTo(sx * 0.145, -0.675);
    });
  }
  // Grin with fangs.
  ellF(ctx, 0.01, -0.49, 0.08, 0.045, '#5a2638', 0.018);
  rrectF(ctx, -0.04, -0.52, 0.1, 0.02, 0.006, '#fffdf4', 0);
  for (const fx of [0.02, 0.07]) {
    ctx.beginPath();
    ctx.moveTo(fx, -0.47);
    ctx.lineTo(fx + 0.018, -0.43);
    ctx.lineTo(fx + 0.034, -0.47);
    ctx.closePath();
    paint(ctx, '#fffdf4', 0.012);
  }
  blush(ctx, 0.19, -0.52);
  if (boss) drawCrown(ctx, 0, -0.73, 0.82);
}

function drawBandit(ctx: Ctx, color: string, boss: boolean, st: MobState): void {
  if (boss) drawBossAura(ctx, st.t, st.seed, '255,190,120');
  const cloak = darken(color, 0.18);
  const cloakL = lighten(color, 0.25);
  const skin = '#ffd9b8';
  // Scarf tail.
  ctx.beginPath();
  ctx.moveTo(-0.13, -0.48);
  ctx.quadraticCurveTo(-0.34, -0.42, -0.38, -0.22);
  ctx.quadraticCurveTo(-0.28, -0.3, -0.12, -0.34);
  ctx.closePath();
  paint(ctx, '#c94b3e', LINE);
  // Legs.
  for (const sx of [-1, 1]) {
    limb(ctx, sx * 0.075, -0.22, sx * 0.08, -0.08, 0.075, '#4b3a52', 0.02);
    ellF(ctx, sx * 0.085, -0.045, 0.078, 0.055, '#5a3a2a', LINE);
  }
  // Tunic torso.
  ctx.beginPath();
  ctx.moveTo(-0.15, -0.45);
  ctx.quadraticCurveTo(-0.2, -0.32, -0.2, -0.16);
  ctx.quadraticCurveTo(0, -0.11, 0.2, -0.16);
  ctx.quadraticCurveTo(0.2, -0.32, 0.15, -0.45);
  ctx.closePath();
  paint(ctx, cloakL, LINE);
  // Vest.
  ctx.beginPath();
  ctx.moveTo(-0.1, -0.45);
  ctx.lineTo(0, -0.3);
  ctx.lineTo(0.1, -0.45);
  ctx.lineTo(0.13, -0.22);
  ctx.lineTo(0.04, -0.15);
  ctx.lineTo(-0.04, -0.15);
  ctx.lineTo(-0.13, -0.22);
  ctx.closePath();
  paint(ctx, '#6c4736', 0.018);
  rrectF(ctx, -0.17, -0.28, 0.34, 0.052, 0.02, '#4a332c', 0.018);
  rrectF(ctx, -0.045, -0.29, 0.09, 0.072, 0.02, '#ffd36b', 0.018);
  // Left arm.
  limb(ctx, -0.155, -0.42, -0.25, -0.27, 0.068, cloak, 0.022);
  ellF(ctx, -0.255, -0.26, 0.046, 0.044, skin, 0.02);
  // Head.
  ellF(ctx, 0, -0.67, 0.21, 0.19, skin, LINE);
  // Hood.
  ctx.beginPath();
  ctx.moveTo(-0.24, -0.62);
  ctx.quadraticCurveTo(-0.26, -0.86, -0.03, -0.93);
  ctx.quadraticCurveTo(0.17, -0.95, 0.25, -0.76);
  ctx.quadraticCurveTo(0.28, -0.64, 0.22, -0.56);
  ctx.quadraticCurveTo(0.19, -0.76, 0.03, -0.8);
  ctx.quadraticCurveTo(-0.13, -0.8, -0.19, -0.56);
  ctx.quadraticCurveTo(-0.22, -0.55, -0.24, -0.62);
  ctx.closePath();
  paint(ctx, cloak, LINE);
  ctx.beginPath();
  ctx.moveTo(0.02, -0.9);
  ctx.quadraticCurveTo(0.15, -1.0, 0.24, -0.92);
  ctx.quadraticCurveTo(0.14, -0.91, 0.08, -0.85);
  ctx.closePath();
  paint(ctx, cloakL, 0.02);
  // Eyes.
  mobEyes(ctx, 0, -0.675, 0.085, '#4a7fd8', 0.82);
  // Mask over nose and mouth.
  ctx.beginPath();
  ctx.moveTo(-0.2, -0.64);
  ctx.quadraticCurveTo(0, -0.67, 0.2, -0.64);
  ctx.quadraticCurveTo(0.21, -0.52, 0, -0.48);
  ctx.quadraticCurveTo(-0.21, -0.52, -0.2, -0.64);
  ctx.closePath();
  paint(ctx, '#b8423a', LINE);
  strokePath(ctx, 'rgba(255,220,200,0.5)', 0.022, () => {
    ctx.moveTo(-0.1, -0.6);
    ctx.quadraticCurveTo(0, -0.62, 0.1, -0.6);
  });
  // Right arm with dagger.
  const bob = Math.sin(st.t * 2.2 + st.seed) * 0.008;
  limb(ctx, 0.155, -0.42, 0.26, -0.29 + bob, 0.068, cloakL, 0.022);
  ellF(ctx, 0.265, -0.28 + bob, 0.048, 0.046, skin, 0.02);
  ctx.save();
  ctx.translate(0.27, -0.275 + bob);
  ctx.rotate(0.2);
  rrectF(ctx, -0.02, -0.04, 0.04, 0.12, 0.016, '#5a3a2a', 0.016);
  rrectF(ctx, -0.07, -0.06, 0.14, 0.038, 0.016, '#ffd36b', 0.018);
  ctx.beginPath();
  ctx.moveTo(-0.035, -0.065);
  ctx.lineTo(-0.03, -0.34);
  ctx.lineTo(0.03, -0.4);
  ctx.lineTo(0.04, -0.065);
  ctx.closePath();
  const dg = ctx.createLinearGradient(-0.04, 0, 0.04, 0);
  dg.addColorStop(0, '#ffffff');
  dg.addColorStop(0.5, '#e9f1ff');
  dg.addColorStop(1, '#b5c6e8');
  paint(ctx, dg, 0.02);
  ctx.restore();
  if (boss) drawCrown(ctx, 0, -0.9, 0.8);
}

export function drawMobArt(ctx: Ctx, icon: string, color: string, boss: boolean, st: MobState): void {
  switch (icon) {
    case 'beast':
      drawBeast(ctx, color, boss, st);
      break;
    case 'treant':
      drawTreant(ctx, color, boss, st);
      break;
    case 'golem':
      drawGolem(ctx, color, boss, st);
      break;
    case 'wisp':
      drawWisp(ctx, color, boss, st);
      break;
    case 'serpent':
      drawSerpent(ctx, color, boss, st);
      break;
    case 'dragon':
      drawDragon(ctx, color, boss, st);
      break;
    case 'imp':
      drawImp(ctx, color, boss, st);
      break;
    case 'bandit':
      drawBandit(ctx, color, boss, st);
      break;
    default:
      drawSlime(ctx, color, boss, st);
  }
}

/**
 * Data for painted mob sprites (public/art/sprites/mob-<icon>-<pose>.webp).
 * Crown anchors use the 256x256 sprite space; `base` is the default mob color for the icon,
 * so other mobs that share an icon get a hue-shifted variant of the same painted art.
 */
export interface PaintedMobInfo {
  /** Default mob color for the icon (for example Moss Slime). Mobs with this color use the painted art as-is. */
  base: string;
  /** Dominant hue of the painted art in degrees (0..360); recolored variants rotate from this hue. */
  hue: number;
  /** Boss aura color as "r,g,b" for drawBossAura. */
  aura: string;
  /** Crown base center [x, y] in 256 px sprite space and the crown scale. */
  crown: [number, number, number];
  /** Contact shadow half-width in sprite units. */
  shadow: number;
}

const PAINTED_MOB_INFO: Record<string, PaintedMobInfo> = {
  slime: { base: '#7fd46b', hue: 73.5, aura: '255,214,120', crown: [128, 100, 0.8], shadow: 0.35 },
  beast: { base: '#9ad14b', hue: 77.9, aura: '255,214,120', crown: [128, 62, 0.6], shadow: 0.33 },
  treant: { base: '#3fae6a', hue: 50.7, aura: '160,255,190', crown: [128, 40, 0.72], shadow: 0.34 },
  golem: { base: '#a58b6a', hue: 24.9, aura: '255,190,110', crown: [128, 42, 0.72], shadow: 0.36 },
  wisp: { base: '#63c7ff', hue: 190.6, aura: '140,225,255', crown: [128, 58, 0.62], shadow: 0.22 },
  serpent: { base: '#53d6a8', hue: 152.7, aura: '120,235,205', crown: [126, 46, 0.62], shadow: 0.34 },
  dragon: { base: '#e0b45a', hue: 29.6, aura: '255,210,120', crown: [128, 46, 0.64], shadow: 0.35 },
  imp: { base: '#ff7a45', hue: 14.1, aura: '255,150,100', crown: [128, 52, 0.68], shadow: 0.31 },
  bandit: { base: '#e3a44b', hue: 22.8, aura: '255,190,120', crown: [128, 32, 0.66], shadow: 0.3 },
};

export function paintedMobInfo(icon: string): PaintedMobInfo | null {
  return Object.prototype.hasOwnProperty.call(PAINTED_MOB_INFO, icon) ? PAINTED_MOB_INFO[icon] : null;
}

