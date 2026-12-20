import { clamp, star4 } from './draw';

type Ctx = CanvasRenderingContext2D;

export interface FxDraw {
  kind: string;
  color: string;
  big: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Pixel radius scale for explosions, rings and bubbles. */
  scale: number;
  seed: number;
}

function rgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [255, 240, 190];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${clamp(a)})`;
}

function glowCircle(ctx: Ctx, x: number, y: number, r: number, color: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
  g.addColorStop(0, rgba('#ffffff', a * 0.95));
  g.addColorStop(0.35, rgba(color, a * 0.85));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
  ctx.fill();
}

function ring(ctx: Ctx, x: number, y: number, r: number, color: string, w: number, a: number): void {
  ctx.strokeStyle = rgba(color, a);
  ctx.lineWidth = Math.max(1, w);
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, r), Math.max(0.1, r * 0.55), 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** Draws one 2D battle effect at progress k (0..1). */
export function drawVfx2D(ctx: Ctx, f: FxDraw, k: number, time: number): void {
  const p = clamp(k);
  const { x1, y1, x2, y2, color, scale, big, seed } = f;
  const fade = 1 - p;
  ctx.save();
  switch (f.kind) {
    case 'cast': {
      // Magic circle under the caster with rising sparks.
      const gy = y2 + 26 * scale;
      const grow = Math.min(1, p * 3);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowCircle(ctx, x2, y2, 48 * scale * big2(big) * grow, color, 0.35 * fade + 0.15);
      ctx.restore();
      for (let i = 0; i < 2; i++) {
        ring(ctx, x2, gy, (22 + i * 13) * scale * big2(big) * grow, i === 0 ? '#ffffff' : color, 2.6, fade * 0.85);
      }
      ctx.save();
      ctx.translate(x2, gy);
      ctx.scale(1, 0.5);
      ctx.rotate(time * 2 + seed);
      ctx.strokeStyle = rgba(color, fade * 0.9);
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 20 * scale * big2(big), Math.sin(a) * 20 * scale * big2(big));
        ctx.lineTo(Math.cos(a + 0.45) * 34 * scale * big2(big), Math.sin(a + 0.45) * 34 * scale * big2(big));
        ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + seed;
        const rr = (28 + 12 * Math.sin(i * 2.1)) * scale;
        const px = x2 + Math.cos(a) * rr * 0.8;
        const py = gy - p * 54 * scale + Math.sin(a) * rr * 0.3;
        star4(ctx, px, py, (3.4 + (i % 2)) * scale, rgba(color, fade));
      }
      break;
    }
    case 'spark': {
      const r = (16 + 34 * p) * scale * big2(big);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowCircle(ctx, x2, y2, r * 0.9, color, fade * 0.7);
      ctx.restore();
      ring(ctx, x2, y2, r, color, 3 * scale, fade * 0.9);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + seed + 0.4 * Math.sin(i * 3.3);
        const rr = (10 + 38 * p) * scale * big2(big);
        star4(ctx, x2 + Math.cos(a) * rr, y2 + Math.sin(a) * rr * 0.85, (7 - p * 4) * scale, i % 2 ? rgba(color, fade) : `rgba(255,255,255,${fade})`);
      }
      break;
    }
    case 'slash': {
      // Twin crescent sword arcs across the target.
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const r = 35 * scale * big2(big);
      for (let i = 0; i < 2; i++) {
        const sweep = -0.9 + p * 1.8;
        ctx.save();
        ctx.translate(x2, y2);
        ctx.rotate(ang + (i === 0 ? 0.2 : -0.35));
        ctx.globalCompositeOperation = 'lighter';
        for (const [lw, col] of [[13 * scale, rgba(color, fade * 0.45)], [6 * scale, rgba(color, fade * 0.9)], [2.4 * scale, `rgba(255,255,255,${fade})`]] as [number, string][]) {
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, r * (i === 0 ? 1 : 0.72), sweep - 0.85, sweep + 0.85);
          ctx.stroke();
        }
        ctx.restore();
      }
      // Impact glint.
      if (p < 0.6) star4(ctx, x2, y2, (26 - p * 18) * scale * big2(big), `rgba(255,255,255,${(1 - p / 0.6) * 0.95})`);
      break;
    }
    case 'bolt': {
      // Glowing projectile flying from the caster to the target.
      const dur = 0.62;
      const fk = clamp(p / dur);
      const e = fk * fk * (3 - 2 * fk);
      const arc = Math.sin(e * Math.PI) * -24 * scale;
      const bx = x1 + (x2 - x1) * e;
      const by = y1 + (y2 - y1) * e + arc;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 5; i++) {
        const tt = Math.max(0, e - i * 0.045);
        const tx = x1 + (x2 - x1) * tt;
        const ty = y1 + (y2 - y1) * tt + Math.sin(tt * Math.PI) * -24 * scale;
        glowCircle(ctx, tx, ty, (13 - i * 1.7) * scale, color, (1 - i / 6) * 0.6 * (p < 0.98 ? 1 : fade));
      }
      glowCircle(ctx, bx, by, 24 * scale * big2(big), color, 0.95);
      ctx.fillStyle = `rgba(255,255,255,${p < 0.98 ? 0.95 : fade})`;
      ctx.beginPath();
      ctx.arc(bx, by, 5.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (p >= dur) {
        const bk = (p - dur) / (1 - dur);
        const rr = (12 + 26 * bk) * scale * big2(big);
        ring(ctx, x2, y2, rr, color, 3 * scale, 1 - bk);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + seed;
          star4(ctx, x2 + Math.cos(a) * rr, y2 + Math.sin(a) * rr * 0.8, 5 * scale * (1 - bk), rgba(color, 1 - bk));
        }
      }
      break;
    }
    case 'explosion': {
      const e = 1 - Math.pow(1 - p, 2.2);
      const r = (22 + 72 * e) * scale * big2(big);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(x2, y2, 0, x2, y2, r);
      gg.addColorStop(0, `rgba(255,255,255,${fade * 0.95})`);
      gg.addColorStop(0.32, rgba(color, fade * 0.75));
      gg.addColorStop(0.75, rgba(color, fade * 0.25));
      gg.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(x2, y2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ring(ctx, x2 + 6, y2 + 30 * scale, r * 1.05, color, 4 * scale, fade * 0.8);
      ring(ctx, x2 + 6, y2 + 30 * scale, r * 0.72, '#ffffff', 2.2 * scale, fade * 0.6);
      // Radial shards and stars.
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + seed * 0.7;
        const dist = (18 + 62 * e) * scale * big2(big) * (0.7 + 0.3 * Math.sin(i * 3.7 + seed));
        const px = x2 + Math.cos(a) * dist;
        const py = y2 + Math.sin(a) * dist * 0.82;
        if (i % 3 === 0) star4(ctx, px, py, (8 - 4 * p) * scale * big2(big), rgba('#ffffff', fade));
        else {
          ctx.fillStyle = rgba(color, fade * 0.9);
          ctx.beginPath();
          ctx.arc(px, py, (4.4 - 2 * p) * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (p < 0.3) star4(ctx, x2, y2, (38 - p * 100) * scale * big2(big), 'rgba(255,255,255,0.95)');
      break;
    }
    case 'heal': {
      const gy = y2 + 28 * scale;
      ring(ctx, x2, gy, (24 + 22 * p) * scale * (big ? 1.2 : 1), '#7dffb2', 3.4, fade * 0.9);
      ring(ctx, x2, gy, (12 + 14 * p) * scale, '#ffffff', 2, fade * 0.7);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowCircle(ctx, x2, y2, 42 * scale * (big ? 1.3 : 1), '#7dffb2', 0.35 * fade + 0.08);
      ctx.restore();
      for (let i = 0; i < 7; i++) {
        const ox = (Math.sin(i * 2.3 + seed) * 34 + (i - 3) * 6) * scale;
        const rise = p * (66 + (i % 3) * 14) * scale;
        const px = x2 + ox;
        const py = gy - 12 * scale - rise;
        const a = fade * (0.6 + 0.4 * Math.sin(p * Math.PI * 3 + i));
        ctx.fillStyle = rgba(i % 2 ? '#9dffca' : '#ffffff', a);
        const s = 4.2 * scale * (i % 2 ? 1 : 0.8);
        ctx.fillRect(px - s, py - s * 0.38, s * 2, s * 0.76);
        ctx.fillRect(px - s * 0.38, py - s, s * 0.76, s * 2);
      }
      break;
    }
    case 'shield': {
      const grow = Math.min(1, p * 3.2);
      const rx = 38 * scale * grow;
      const ry = 46 * scale * grow;
      const a = p < 0.7 ? 1 : (1 - p) / 0.3;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x2, y2, rx * 0.25, x2, y2, ry);
      g.addColorStop(0, rgba('#8fd3ff', 0.04 * a));
      g.addColorStop(0.75, rgba('#8fd3ff', 0.22 * a));
      g.addColorStop(1, rgba('#d6f2ff', 0.05 * a));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x2, y2, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(190,236,255,${0.9 * a})`;
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.ellipse(x2, y2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${0.65 * a})`;
      ctx.lineWidth = 1.8 * scale;
      ctx.beginPath();
      ctx.ellipse(x2 - rx * 0.2, y2 - ry * 0.1, rx * 0.55, ry * 0.7, -0.4, Math.PI * 0.9, Math.PI * 1.7);
      ctx.stroke();
      ctx.restore();
      star4(ctx, x2 + rx * 0.7, y2 - ry * 0.7, 6 * scale, `rgba(255,255,255,${a})`);
      break;
    }
    case 'stun': {
      for (let i = 0; i < 3; i++) {
        const a = time * 4.2 + (i / 3) * Math.PI * 2 + seed;
        const px = x2 + Math.cos(a) * 26 * scale;
        const py = y2 - 42 * scale + Math.sin(a) * 9 * scale;
        star4(ctx, px, py, 7 * scale, rgba('#ffe17a', fade));
        star4(ctx, px, py, 3.4 * scale, `rgba(255,255,255,${fade})`);
      }
      break;
    }
    case 'chain': {
      // Crackling chain lightning from source to target.
      const k2 = Math.min(1, p * 4);
      const ex = x1 + (x2 - x1) * k2;
      const ey = y1 + (y2 - y1) * k2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let s = 0; s < 2; s++) {
        const pts: [number, number][] = [];
        const segs = 7;
        const dx = ex - x1;
        const dy = ey - y1;
        const nx = -dy;
        const ny = dx;
        const len = Math.hypot(dx, dy) || 1;
        for (let i = 0; i <= segs; i++) {
          const f = i / segs;
          const j = i === 0 || i === segs ? 0 : Math.sin(i * 12.9 + seed + s * 5 + Math.floor(time * 22)) * 15 * scale;
          pts.push([x1 + dx * f + (nx / len) * j, y1 + dy * f + (ny / len) * j]);
        }
        for (const [lw, col] of [[11 * scale, rgba(color, fade * 0.35)], [5 * scale, rgba(color, fade * 0.9)], [2 * scale, `rgba(255,255,255,${fade})`]] as [number, string][]) {
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.beginPath();
          pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          ctx.stroke();
        }
      }
      glowCircle(ctx, ex, ey, 26 * scale, color, fade * 0.8);
      ctx.restore();
      star4(ctx, ex, ey, 13 * scale * fade + 3, `rgba(255,255,255,${fade})`);
      break;
    }
    case 'death': {
      const e = 1 - Math.pow(1 - p, 2);
      const r = (14 + 34 * e) * scale * big2(big);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = color;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + seed;
        ctx.beginPath();
        ctx.arc(x2 + Math.cos(a) * r * 0.55, y2 + Math.sin(a) * r * 0.38 - p * 18 * scale, (12 - p * 5) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowCircle(ctx, x2, y2 - p * 12 * scale, r * 0.9, '#fff2c0', fade * 0.5);
      ctx.restore();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + seed * 0.8;
        star4(ctx, x2 + Math.cos(a) * r * 1.1, y2 + Math.sin(a) * r * 0.8 - p * 20 * scale, 5.2 * scale * fade, 'rgba(255,246,205,0.95)');
      }
      break;
    }
    default: {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowCircle(ctx, x2, y2, (18 + 26 * p) * scale, color, fade * 0.7);
      ctx.restore();
    }
  }
  ctx.restore();
}

function big2(big: boolean): number {
  return big ? 1.25 : 1;
}
