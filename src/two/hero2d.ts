import { OUT, LINE, ell, ellF, paint, rrectF, limb, strokePath, animeEye, star4 } from './draw';
import type { Look } from './looks';
import { weaponTilt, drawWeapon, drawDagger } from './weapon2d';

type Ctx = CanvasRenderingContext2D;

export interface HumanoidState {
  t: number;
  seed: number;
  walk: number;
  phase: number;
  act: string;
  at: number;
  wr: number;
}

function drawBackHair(ctx: Ctx, L: Look): void {
  const { hair, hairL, hairD, hairL: hl } = L;
  if (L.style === 'long') {
    ellF(ctx, 0, -0.55, 0.265, 0.34, hairD, LINE);
    ctx.beginPath();
    ctx.moveTo(-0.27, -0.56);
    ctx.quadraticCurveTo(-0.34, -0.4, -0.3, -0.25);
    ctx.quadraticCurveTo(-0.24, -0.33, -0.18, -0.3);
    ctx.quadraticCurveTo(-0.1, -0.4, 0, -0.42);
    ctx.quadraticCurveTo(0.1, -0.4, 0.18, -0.3);
    ctx.quadraticCurveTo(0.24, -0.33, 0.3, -0.25);
    ctx.quadraticCurveTo(0.34, -0.4, 0.27, -0.56);
    ctx.closePath();
    paint(ctx, hairD, LINE);
    strokePath(ctx, hairL, 0.028, () => {
      ctx.moveTo(-0.2, -0.55);
      ctx.quadraticCurveTo(-0.25, -0.42, -0.24, -0.33);
    });
    strokePath(ctx, hl, 0.024, () => {
      ctx.moveTo(0.18, -0.56);
      ctx.quadraticCurveTo(0.23, -0.43, 0.22, -0.33);
    });
  } else if (L.style === 'ponytail') {
    ctx.beginPath();
    ctx.moveTo(0.08, -0.86);
    ctx.quadraticCurveTo(0.32, -1.02, 0.46, -0.82);
    ctx.quadraticCurveTo(0.56, -0.64, 0.45, -0.48);
    ctx.quadraticCurveTo(0.54, -0.36, 0.44, -0.24);
    ctx.quadraticCurveTo(0.38, -0.36, 0.3, -0.44);
    ctx.quadraticCurveTo(0.35, -0.6, 0.25, -0.76);
    ctx.quadraticCurveTo(0.16, -0.8, 0.08, -0.86);
    ctx.closePath();
    paint(ctx, hair, LINE);
    strokePath(ctx, hairL, 0.032, () => {
      ctx.moveTo(0.2, -0.88);
      ctx.quadraticCurveTo(0.38, -0.84, 0.4, -0.62);
    });
    ellF(ctx, 0.22, -0.86, 0.06, 0.045, L.trim, 0.018, OUT, 0.5);
  } else if (L.style === 'twintails') {
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * 0.2, -0.82);
      ctx.quadraticCurveTo(sx * 0.44, -0.96, sx * 0.53, -0.72);
      ctx.quadraticCurveTo(sx * 0.57, -0.5, sx * 0.46, -0.33);
      ctx.quadraticCurveTo(sx * 0.42, -0.24, sx * 0.37, -0.3);
      ctx.quadraticCurveTo(sx * 0.35, -0.48, sx * 0.29, -0.63);
      ctx.quadraticCurveTo(sx * 0.25, -0.74, sx * 0.2, -0.82);
      ctx.closePath();
      paint(ctx, hair, LINE);
      strokePath(ctx, hairL, 0.028, () => {
        ctx.moveTo(sx * 0.3, -0.84);
        ctx.quadraticCurveTo(sx * 0.46, -0.78, sx * 0.43, -0.56);
      });
      ellF(ctx, sx * 0.275, -0.8, 0.05, 0.05, L.trim, 0.02);
      ell(ctx, sx * 0.275, -0.8, 0.02, 0.02);
      paint(ctx, '#ffffff', 0);
    }
  } else if (L.style === 'bob') {
    ellF(ctx, 0, -0.63, 0.285, 0.235, hairD, LINE);
  } else {
    ellF(ctx, 0, -0.72, 0.245, 0.21, hairD, LINE);
  }
}

function drawCape(ctx: Ctx, L: Look, st: HumanoidState): void {
  if (!L.cape) return;
  const sway = Math.sin(st.t * 3 + st.seed) * 0.018 + st.walk * 0.02;
  ctx.save();
  ctx.translate(0, -0.45);
  ctx.rotate(sway);
  if (L.cape.half) {
    ctx.beginPath();
    ctx.moveTo(-0.04, 0);
    ctx.quadraticCurveTo(0.18, 0.02, 0.3, 0.31);
    ctx.quadraticCurveTo(0.35, 0.4, 0.27, 0.41);
    ctx.quadraticCurveTo(0.15, 0.36, 0.04, 0.28);
    ctx.closePath();
  } else {
    ctx.beginPath();
    ctx.moveTo(-0.19, 0);
    ctx.quadraticCurveTo(-0.32, 0.2, -0.34, 0.4);
    ctx.quadraticCurveTo(-0.22, 0.36, -0.13, 0.42);
    ctx.quadraticCurveTo(0, 0.36, 0.13, 0.42);
    ctx.quadraticCurveTo(0.22, 0.36, 0.34, 0.4);
    ctx.quadraticCurveTo(0.32, 0.2, 0.19, 0);
    ctx.closePath();
  }
  const g = ctx.createLinearGradient(0, 0, 0, 0.42);
  g.addColorStop(0, L.cape.color);
  g.addColorStop(1, L.cape.trim);
  paint(ctx, g, LINE);
  if (!L.cape.half) {
    ctx.beginPath();
    ctx.moveTo(-0.19, 0);
    ctx.quadraticCurveTo(-0.3, 0.2, -0.3, 0.36);
    ctx.lineTo(-0.16, 0.36);
    ctx.quadraticCurveTo(-0.16, 0.18, -0.1, 0.02);
    ctx.closePath();
    paint(ctx, 'rgba(30,20,70,0.16)', 0);
  }
  ctx.restore();
}

function drawWings(ctx: Ctx, L: Look, st: HumanoidState): void {
  if (!L.petalWings) return;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const flap = Math.sin(st.t * 5 + i * 0.7 + st.seed) * 0.12;
      const a = sx * (0.75 + i * 0.26) + flap;
      const px = sx * (0.2 + i * 0.055);
      const py = -0.42 - i * 0.075;
      const g = ctx.createLinearGradient(px, py - 0.18, px, py + 0.18);
      g.addColorStop(0, '#e6fbe9');
      g.addColorStop(1, '#7fd8ae');
      ellF(ctx, px, py, 0.075, 0.2 - i * 0.025, g, 0.02, OUT, a);
      strokePath(ctx, 'rgba(255,255,255,0.7)', 0.016, () => {
        ctx.moveTo(px - sx * 0.03, py - 0.1);
        ctx.lineTo(px + sx * 0.04, py + 0.08);
      });
    }
  }
}

function drawLegs(ctx: Ctx, L: Look, st: HumanoidState): void {
  const stocky = !!L.stocky;
  const wd = stocky ? 0.09 : 0.074;
  const off = stocky ? 0.086 : 0.074;
  const liftL = st.walk > 0 ? Math.max(0, Math.sin(st.phase)) * 0.055 * st.walk : 0;
  const liftR = st.walk > 0 ? Math.max(0, -Math.sin(st.phase)) * 0.055 * st.walk : 0;
  const legs: [number, number][] = [
    [-off, -liftL],
    [off, -liftR],
  ];
  for (const [lx, lift] of legs) {
    limb(ctx, lx, -0.22, lx, -0.085 + lift, wd, L.pants, 0.02);
    // Boot.
    const bg = ctx.createLinearGradient(lx, -0.1 + lift, lx, 0.01 + lift);
    bg.addColorStop(0, L.boots);
    bg.addColorStop(1, L.hairD === '' ? '#2b1c18' : '#3a2720');
    ellF(ctx, lx, -0.045 + lift, wd * 1.06, 0.055, bg, LINE);
    ell(ctx, lx - wd * 0.28, -0.06 + lift, wd * 0.35, 0.016, -0.3);
    paint(ctx, 'rgba(255,255,255,0.25)', 0);
    rrectF(ctx, lx - wd * 0.92, -0.11 + lift, wd * 1.84, 0.034, 0.014, L.trim, 0.016);
  }
}

function drawBody(ctx: Ctx, L: Look): void {
  const sw = L.stocky ? 1.13 : 1;
  ctx.save();
  ctx.scale(sw, 1);
  if (L.robe) {
    // Bell-shaped robe.
    ctx.beginPath();
    ctx.moveTo(-0.155, -0.455);
    ctx.lineTo(0.155, -0.455);
    ctx.quadraticCurveTo(0.2, -0.34, 0.255, -0.145);
    ctx.quadraticCurveTo(0.0, -0.075, -0.255, -0.145);
    ctx.quadraticCurveTo(-0.2, -0.34, -0.155, -0.455);
    ctx.closePath();
    const og = ctx.createLinearGradient(-0.25, 0, 0.25, 0);
    og.addColorStop(0, L.outfitD);
    og.addColorStop(0.45, L.outfit);
    og.addColorStop(1, L.outfitD);
    paint(ctx, og, LINE);
    // Side fold.
    strokePath(ctx, 'rgba(40,24,90,0.24)', 0.03, () => {
      ctx.moveTo(-0.12, -0.37);
      ctx.quadraticCurveTo(-0.15, -0.25, -0.18, -0.15);
    });
    // Center panel.
    ctx.beginPath();
    ctx.moveTo(-0.056, -0.445);
    ctx.lineTo(0.056, -0.445);
    ctx.lineTo(0.082, -0.135);
    ctx.lineTo(-0.082, -0.135);
    ctx.closePath();
    paint(ctx, L.accent, 0.018);
    // Gold trim edges and hem.
    for (const sx of [-1, 1]) {
      strokePath(ctx, L.trim, 0.026, () => {
        ctx.moveTo(sx * 0.062, -0.44);
        ctx.lineTo(sx * 0.09, -0.14);
      });
      strokePath(ctx, OUT, 0.012, () => {
        ctx.moveTo(sx * 0.062, -0.44);
        ctx.lineTo(sx * 0.09, -0.14);
      });
    }
    // Hem band follows the curve.
    strokePath(ctx, OUT, 0.06, () => {
      ctx.moveTo(-0.247, -0.15);
      ctx.quadraticCurveTo(0, -0.082, 0.247, -0.15);
    });
    strokePath(ctx, L.trim, 0.038, () => {
      ctx.moveTo(-0.247, -0.15);
      ctx.quadraticCurveTo(0, -0.082, 0.247, -0.15);
    });
    // Belt + sash bow.
    rrectF(ctx, -0.16, -0.3, 0.32, 0.055, 0.02, L.outfitD, 0.018);
    rrectF(ctx, -0.19, -0.302, 0.06, 0.06, 0.016, L.trim, 0.016);
    rrectF(ctx, 0.13, -0.302, 0.06, 0.06, 0.016, L.trim, 0.016);
    ellF(ctx, 0, -0.272, 0.046, 0.036, L.trim, 0.018);
    ellF(ctx, 0, -0.272, 0.022, 0.018, L.orb ?? '#7be3ff', 0);
  } else {
    // Tunic.
    ctx.beginPath();
    ctx.moveTo(-0.155, -0.455);
    ctx.quadraticCurveTo(-0.205, -0.32, -0.215, -0.155);
    ctx.quadraticCurveTo(0.0, -0.1, 0.215, -0.155);
    ctx.quadraticCurveTo(0.205, -0.32, 0.155, -0.455);
    ctx.closePath();
    const og = ctx.createLinearGradient(-0.22, 0, 0.22, 0);
    og.addColorStop(0, L.outfitD);
    og.addColorStop(0.5, L.outfit);
    og.addColorStop(1, L.outfitD);
    paint(ctx, og, LINE);
    // Center trim stripe.
    rrectF(ctx, -0.028, -0.44, 0.056, 0.27, 0.02, L.outfitD, 0.014);
    strokePath(ctx, OUT, 0.056, () => {
      ctx.moveTo(-0.205, -0.16);
      ctx.quadraticCurveTo(0, -0.106, 0.205, -0.16);
    });
    strokePath(ctx, L.trim, 0.036, () => {
      ctx.moveTo(-0.205, -0.16);
      ctx.quadraticCurveTo(0, -0.106, 0.205, -0.16);
    });
    if (L.armor) {
      // Chest plate.
      ctx.beginPath();
      ctx.moveTo(-0.15, -0.43);
      ctx.quadraticCurveTo(0, -0.47, 0.15, -0.43);
      ctx.lineTo(0.17, -0.24);
      ctx.quadraticCurveTo(0, -0.17, -0.17, -0.24);
      ctx.closePath();
      const ag = ctx.createLinearGradient(0, -0.46, 0, -0.18);
      ag.addColorStop(0, L.accent);
      ag.addColorStop(1, L.outfitD);
      paint(ctx, ag, 0.02);
      strokePath(ctx, L.trim, 0.024, () => {
        ctx.moveTo(-0.1, -0.38);
        ctx.quadraticCurveTo(0, -0.33, 0.1, -0.38);
      });
      strokePath(ctx, 'rgba(255,255,255,0.4)', 0.02, () => {
        ctx.moveTo(-0.1, -0.4);
        ctx.lineTo(-0.06, -0.3);
      });
    }
    // Belt.
    rrectF(ctx, -0.165, -0.295, 0.33, 0.055, 0.02, L.outfitD, 0.018);
    ellF(ctx, 0, -0.267, 0.05, 0.042, L.trim, 0.018);
    ellF(ctx, 0, -0.267, 0.024, 0.02, L.orb ?? '#ffd36b', 0);
  }
  // Collar and chest gem.
  if (L.robe) {
    rrectF(ctx, -0.085, -0.46, 0.17, 0.036, 0.016, L.trim, 0.016);
  }
  ctx.save();
  ctx.translate(0, -0.385);
  ctx.rotate(Math.PI / 4);
  rrectF(ctx, -0.036, -0.036, 0.072, 0.072, 0.012, L.robe ? '#fff0b0' : L.trim, 0.018);
  ctx.restore();
  ctx.restore();
}

function drawLeftArm(ctx: Ctx, L: Look, st: HumanoidState): void {
  const sx = L.stocky ? -0.195 : -0.165;
  const hx = L.wideSleeves ? -0.28 : L.stocky ? -0.28 : -0.245;
  const hy = -0.265 + Math.sin(st.t * 2.2 + st.seed) * 0.01;
  if (L.wideSleeves) {
    ctx.beginPath();
    ctx.moveTo(sx - 0.03, -0.44);
    ctx.lineTo(sx + 0.06, -0.43);
    ctx.quadraticCurveTo(hx + 0.07, -0.3, hx - 0.02, -0.2);
    ctx.quadraticCurveTo(hx - 0.16, -0.25, hx - 0.1, -0.34);
    ctx.closePath();
    paint(ctx, L.outfit, LINE);
    strokePath(ctx, L.trim, 0.034, () => {
      ctx.moveTo(hx - 0.1, -0.215);
      ctx.quadraticCurveTo(hx - 0.05, -0.19, hx + 0.0, -0.205);
    });
    ellF(ctx, hx - 0.04, -0.18, 0.048, 0.045, L.skin, 0.02);
  } else {
    limb(ctx, sx, -0.42, hx, hy, L.stocky ? 0.078 : 0.068, L.outfitD, 0.022);
    ellF(ctx, hx, hy, 0.048, 0.046, L.skin, 0.02);
  }
  if (L.shield) {
    ctx.save();
    ctx.translate(hx - 0.06, hy - 0.01);
    ellF(ctx, 0, 0, 0.175, 0.185, L.accent, LINE);
    ellF(ctx, 0, 0, 0.14, 0.148, L.outfit, 0.018);
    ellF(ctx, 0, 0, 0.1, 0.106, L.trim, 0.016);
    // Sun emboss.
    ellF(ctx, 0, 0, 0.05, 0.052, '#fff0a8', 0.016);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      strokePath(ctx, '#fff0a8', 0.018, () => {
        ctx.moveTo(Math.cos(a) * 0.07, Math.sin(a) * 0.072);
        ctx.lineTo(Math.cos(a) * 0.105, Math.sin(a) * 0.11);
      });
    }
    ell(ctx, -0.06, -0.075, 0.055, 0.04, -0.6);
    paint(ctx, 'rgba(255,255,255,0.28)', 0);
    ctx.restore();
  }
  if (L.offhandBlade) {
    ctx.save();
    ctx.translate(hx - 0.02, hy - 0.015);
    ctx.rotate(-0.5);
    ctx.scale(0.82, 0.82);
    drawDagger(ctx, L.trim);
    ctx.restore();
  }
}

function drawFace(ctx: Ctx, L: Look): void {
  // Ears.
  for (const sx of [-1, 1]) {
    ellF(ctx, sx * 0.218, -0.665, 0.046, 0.056, L.skin, LINE);
    ell(ctx, sx * 0.226, -0.662, 0.018, 0.028);
    paint(ctx, 'rgba(225,140,120,0.55)', 0);
  }
  // Face.
  const fg = ctx.createRadialGradient(-0.05, -0.76, 0.02, 0, -0.68, 0.26);
  fg.addColorStop(0, '#fff0dc');
  fg.addColorStop(0.45, L.skin);
  fg.addColorStop(1, '#f1b992');
  ellF(ctx, 0, -0.685, 0.228, 0.205, fg, LINE);
  ell(ctx, 0, -0.595, 0.16, 0.07);
  paint(ctx, 'rgba(214,128,104,0.15)', 0);

  const lashTilt = L.face === 'calm' || L.face === 'smile' ? -0.006 : 0;
  for (const sx of [-1, 1]) {
    animeEye(ctx, sx * 0.086, -0.68, L.eye, { tilt: sx * lashTilt });
    // Blush.
    ell(ctx, sx * 0.145, -0.625, 0.043, 0.023);
    paint(ctx, 'rgba(255,120,140,0.34)', 0);
    // Brows.
    const by = -0.79;
    const slant = L.face === 'determined' ? sx * 0.026 : L.face === 'grin' ? sx * 0.012 : -sx * 0.008;
    strokePath(ctx, L.hairD, 0.022, () => {
      const bx = sx * 0.086;
      ctx.moveTo(bx - 0.04, by + slant);
      ctx.quadraticCurveTo(bx, by - 0.016, bx + 0.04, by - slant);
    });
  }

  // Beard and moustache.
  if (L.beard) {
    const B = L.beard;
    for (const sx of [-1, 1]) {
      ellF(ctx, sx * 0.185, -0.63, 0.085, 0.125, B, LINE, OUT, sx * 0.2);
    }
    ctx.beginPath();
    ctx.moveTo(-0.215, -0.63);
    ctx.quadraticCurveTo(-0.245, -0.46, -0.12, -0.335);
    ctx.quadraticCurveTo(0, -0.235, 0.12, -0.335);
    ctx.quadraticCurveTo(0.245, -0.46, 0.215, -0.63);
    ctx.quadraticCurveTo(0.11, -0.57, 0, -0.59);
    ctx.quadraticCurveTo(-0.11, -0.57, -0.215, -0.63);
    ctx.closePath();
    const bg = ctx.createLinearGradient(0, -0.6, 0, -0.25);
    bg.addColorStop(0, L.hairL);
    bg.addColorStop(0.5, B);
    bg.addColorStop(1, L.hairD);
    paint(ctx, bg, LINE);
    strokePath(ctx, 'rgba(255,230,190,0.35)', 0.022, () => {
      ctx.moveTo(-0.07, -0.42);
      ctx.quadraticCurveTo(0, -0.34, 0.07, -0.42);
    });
    for (const sx of [-1, 1]) {
      ellF(ctx, sx * 0.055, -0.605, 0.06, 0.032, B, 0.018, OUT, sx * 0.3);
    }
  }

  // Mouth.
  const my = L.beard ? -0.575 : -0.578;
  if (L.face === 'grin') {
    ellF(ctx, 0, my, 0.046, 0.034, '#5a2638', 0.016);
    ell(ctx, 0, my + 0.018, 0.026, 0.015);
    paint(ctx, '#ff8fa2', 0);
    rrectF(ctx, -0.032, my - 0.028, 0.064, 0.017, 0.006, '#ffffff', 0);
  } else if (L.face === 'calm') {
    strokePath(ctx, OUT, 0.017, () => {
      ctx.moveTo(-0.022, my - 0.004);
      ctx.quadraticCurveTo(0, my + 0.018, 0.022, my - 0.004);
    });
  } else if (L.face === 'determined') {
    strokePath(ctx, OUT, 0.018, () => {
      ctx.moveTo(-0.03, my + 0.004);
      ctx.quadraticCurveTo(0, my + 0.012, 0.034, my - 0.008);
    });
  } else {
    strokePath(ctx, OUT, 0.018, () => {
      ctx.moveTo(-0.034, my - 0.006);
      ctx.quadraticCurveTo(0, my + 0.03, 0.034, my - 0.006);
    });
  }
  // Tiny nose.
  strokePath(ctx, 'rgba(150,80,70,0.55)', 0.014, () => {
    ctx.moveTo(-0.008, -0.632);
    ctx.quadraticCurveTo(0, -0.624, 0.01, -0.632);
  });
}

function hairSpike(ctx: Ctx, bx: number, by: number, tx: number, ty: number, w: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(bx - w, by);
  ctx.quadraticCurveTo(bx - w * 0.55, by - 0.075, tx, ty);
  ctx.quadraticCurveTo(bx + w * 0.35, by - 0.08, bx + w, by);
  ctx.closePath();
  paint(ctx, color, 0.022);
}

function drawHairFront(ctx: Ctx, L: Look): void {
  const { hair, hairL, style } = L;
  // Side locks frame the cheeks.
  if (style !== 'beard' && style !== 'bob') {
    for (const sx of [-1, 1]) {
      ellF(ctx, sx * 0.236, -0.64, 0.048, style === 'long' ? 0.17 : 0.135, hair, LINE, OUT, sx * -0.08);
    }
  }
  // Main cap with bangs.
  ctx.beginPath();
  ctx.moveTo(-0.255, -0.66);
  ctx.bezierCurveTo(-0.29, -0.86, -0.17, -0.995, 0, -0.995);
  ctx.bezierCurveTo(0.17, -0.995, 0.29, -0.86, 0.255, -0.66);
  ctx.quadraticCurveTo(0.246, -0.72, 0.224, -0.795);
  ctx.quadraticCurveTo(0.19, -0.765, 0.16, -0.825);
  ctx.quadraticCurveTo(0.12, -0.78, 0.082, -0.842);
  ctx.quadraticCurveTo(0.03, -0.785, -0.022, -0.85);
  ctx.quadraticCurveTo(-0.07, -0.785, -0.122, -0.842);
  ctx.quadraticCurveTo(-0.16, -0.775, -0.192, -0.815);
  ctx.quadraticCurveTo(-0.22, -0.745, -0.236, -0.795);
  ctx.quadraticCurveTo(-0.25, -0.72, -0.255, -0.66);
  ctx.closePath();
  const hg = ctx.createLinearGradient(0, -1.0, 0, -0.66);
  hg.addColorStop(0, hair);
  hg.addColorStop(1, L.hairD);
  paint(ctx, hg, LINE);
  // Glossy highlight band.
  ctx.save();
  ctx.globalAlpha = 0.85;
  strokePath(ctx, hairL, 0.036, () => {
    ctx.moveTo(-0.17, -0.875);
    ctx.quadraticCurveTo(-0.08, -0.935, 0.03, -0.93);
  });
  strokePath(ctx, 'rgba(255,255,255,0.4)', 0.016, () => {
    ctx.moveTo(-0.13, -0.9);
    ctx.quadraticCurveTo(-0.07, -0.945, 0.0, -0.94);
  });
  ctx.restore();

  if (style === 'spiky') {
    hairSpike(ctx, -0.02, -0.96, 0.0, -1.115, 0.09, hair);
    hairSpike(ctx, -0.14, -0.93, -0.27, -1.05, 0.085, hair);
    hairSpike(ctx, 0.14, -0.93, 0.28, -1.03, 0.085, hairL);
    hairSpike(ctx, -0.225, -0.82, -0.36, -0.89, 0.07, hair);
    hairSpike(ctx, 0.225, -0.82, 0.36, -0.87, 0.07, hair);
  } else if (style === 'swept') {
    // Big side-swept forelock + top curl.
    ctx.beginPath();
    ctx.moveTo(-0.13, -0.875);
    ctx.quadraticCurveTo(0.0, -0.985, 0.15, -0.885);
    ctx.quadraticCurveTo(0.235, -0.84, 0.255, -0.765);
    ctx.quadraticCurveTo(0.13, -0.83, -0.03, -0.83);
    ctx.quadraticCurveTo(-0.1, -0.83, -0.13, -0.875);
    ctx.closePath();
    paint(ctx, hair, 0.022);
    ctx.beginPath();
    ctx.moveTo(0.0, -0.965);
    ctx.quadraticCurveTo(0.08, -1.115, 0.18, -1.04);
    ctx.quadraticCurveTo(0.11, -1.02, 0.07, -0.955);
    ctx.closePath();
    paint(ctx, hair, 0.022);
  } else if (style === 'bob') {
    for (const sx of [-1, 1]) {
      ellF(ctx, sx * 0.25, -0.62, 0.075, 0.135, hair, LINE, OUT, sx * 0.14);
      ctx.beginPath();
      ctx.moveTo(sx * 0.3, -0.6);
      ctx.quadraticCurveTo(sx * 0.34, -0.52, sx * 0.23, -0.5);
      ctx.quadraticCurveTo(sx * 0.26, -0.56, sx * 0.24, -0.62);
      ctx.closePath();
      paint(ctx, hair, 0.02);
    }
    // Straight fringe.
    strokePath(ctx, L.hairD, 0.018, () => {
      ctx.moveTo(-0.12, -0.8);
      ctx.lineTo(0.12, -0.8);
    });
  } else if (style === 'ponytail') {
    ctx.beginPath();
    ctx.moveTo(-0.06, -0.9);
    ctx.quadraticCurveTo(0.08, -0.99, 0.2, -0.88);
    ctx.quadraticCurveTo(0.25, -0.83, 0.25, -0.78);
    ctx.quadraticCurveTo(0.12, -0.83, 0.0, -0.835);
    ctx.closePath();
    paint(ctx, hair, 0.022);
  } else if (style === 'long') {
    star4(ctx, 0.175, -0.865, 0.06, '#ffe38a');
    star4(ctx, 0.175, -0.865, 0.034, '#fff8dc');
  } else if (style === 'twintails') {
    // Parted fringe.
    strokePath(ctx, L.hairD, 0.018, () => {
      ctx.moveTo(0.0, -0.9);
      ctx.lineTo(0.0, -0.82);
    });
  } else if (style === 'short') {
    hairSpike(ctx, 0.03, -0.95, 0.1, -1.05, 0.07, hair);
  } else if (style === 'beard') {
    // Cropped hair for the guardian.
    for (const sx of [-1, 1]) {
      ellF(ctx, sx * 0.19, -0.83, 0.075, 0.055, hairL, 0.018, OUT, sx * 0.3);
    }
  }
}

function drawHead(ctx: Ctx, L: Look, st: HumanoidState): void {
  // Dragon horns and fins sit behind the hair cap.
  if (L.dragon) {
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * 0.13, -0.88);
      ctx.quadraticCurveTo(sx * 0.2, -1.02, sx * 0.32, -1.03);
      ctx.quadraticCurveTo(sx * 0.25, -0.94, sx * 0.2, -0.85);
      ctx.closePath();
      paint(ctx, '#ffd980', 0.022);
      ctx.beginPath();
      ctx.moveTo(sx * 0.22, -0.76);
      ctx.quadraticCurveTo(sx * 0.35, -0.82, sx * 0.34, -0.68);
      ctx.quadraticCurveTo(sx * 0.27, -0.72, sx * 0.22, -0.7);
      ctx.closePath();
      paint(ctx, '#39a887', 0.018);
    }
  }
  drawFace(ctx, L);
  drawHairFront(ctx, L);
  if (L.leaf) {
    for (const sx of [-1, 1]) {
      ellF(ctx, sx * 0.055, -1.02, 0.045, 0.105, '#7ada75', 0.02, OUT, sx * -0.62);
      strokePath(ctx, '#d6f7b7', 0.014, () => {
        ctx.moveTo(sx * 0.03, -0.98);
        ctx.lineTo(sx * 0.075, -1.08);
      });
    }
    ellF(ctx, 0.0, -1.0, 0.04, 0.04, '#ff9ec2', 0.018);
    ellF(ctx, 0.0, -1.0, 0.02, 0.02, '#ffe58a', 0);
  }
  if (L.halo) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ell(ctx, 0, -1.075 + Math.sin(st.t * 2.2) * 0.012, 0.175, 0.05);
    paint(ctx, null, 0.08, 'rgba(255,214,120,0.35)');
    ctx.restore();
    ell(ctx, 0, -1.075 + Math.sin(st.t * 2.2) * 0.012, 0.17, 0.046);
    paint(ctx, null, 0.034, '#ffe08a');
    star4(ctx, 0.17, -1.07 + Math.sin(st.t * 2.2) * 0.012, 0.045, '#fff3b8');
  }
}

function drawRightArm(ctx: Ctx, L: Look, st: HumanoidState): void {
  const sx = L.stocky ? 0.195 : 0.165;
  const sy = -0.43;
  const raise = st.wr;
  let hx = (L.stocky ? 0.28 : 0.248) + raise * 0.018;
  let hy = -0.275 - raise * 0.105 + Math.sin(st.t * 2.2 + st.seed) * 0.008;
  if (st.act === 'attack') {
    hx += 0.025;
    hy -= 0.02;
  }
  if (L.wideSleeves) {
    ctx.beginPath();
    ctx.moveTo(sx - 0.055, sy - 0.005);
    ctx.lineTo(sx + 0.035, sy + 0.01);
    ctx.quadraticCurveTo(hx + 0.13, hy - 0.06, hx + 0.03, hy + 0.055);
    ctx.quadraticCurveTo(hx - 0.08, hy + 0.03, hx - 0.085, hy - 0.055);
    ctx.closePath();
    paint(ctx, L.outfit, LINE);
    strokePath(ctx, L.trim, 0.034, () => {
      ctx.moveTo(hx - 0.07, hy + 0.0);
      ctx.quadraticCurveTo(hx - 0.01, hy + 0.04, hx + 0.055, hy + 0.01);
    });
    ellF(ctx, hx, hy, 0.048, 0.046, L.skin, 0.02);
  } else {
    limb(ctx, sx, sy, hx, hy, L.stocky ? 0.078 : 0.068, L.robe ? L.outfit : L.outfitD, 0.022);
    const t = 0.78;
    ellF(ctx, sx + (hx - sx) * t, sy + (hy - sy) * t, 0.045, 0.036, L.trim, 0.016, OUT, Math.atan2(hy - sy, hx - sx) + Math.PI / 2);
    ellF(ctx, hx, hy, 0.05, 0.048, L.skin, 0.02);
  }
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(weaponTilt(st.act, st.at, st.seed, st.t));
  const boost = st.act === 'cast' ? Math.sin(Math.min(1, st.at * 1.6) * Math.PI) : st.act === 'victory' ? 0.65 : 0.12;
  drawWeapon(ctx, L, L.weapon, boost, st.t);
  ctx.restore();
}

export function drawHumanoid(ctx: Ctx, L: Look, st: HumanoidState): void {
  drawWings(ctx, L, st);
  drawBackHair(ctx, L);
  drawCape(ctx, L, st);
  drawLegs(ctx, L, st);
  drawBody(ctx, L);
  drawLeftArm(ctx, L, st);
  ctx.save();
  ctx.translate(0, Math.sin(st.t * 2.2 + st.seed) * 0.01);
  drawHead(ctx, L, st);
  ctx.restore();
  drawRightArm(ctx, L, st);
}

