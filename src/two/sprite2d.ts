import type { HeroClass } from '../game/types';
import { clamp, ell, paint } from './draw';
import { drawHumanoid, type HumanoidState } from './hero2d';
import { companionLook, HERO_LOOKS, type Look } from './looks';
import { drawMobArt } from './mobs2d';

export type SpriteSpec =
  | { kind: 'hero'; cls: HeroClass }
  | { kind: 'companion'; id: string }
  | { kind: 'mob'; icon: string; color: string; boss?: boolean };

export type SpriteAction = 'idle' | 'attack' | 'cast' | 'hit' | 'death' | 'victory';

export interface SpriteDrawOpts {
  x: number;
  y: number;
  /** Height of the character in canvas pixels (feet anchor to top of head). */
  size: number;
  t: number;
  seed?: number;
  flip?: boolean;
  walk?: number;
  action?: SpriteAction;
  /** Progress of the current action, 0..1. */
  actionT?: number;
  alpha?: number;
  shadow?: boolean;
  glow?: number;
}

function lookFor(spec: SpriteSpec): Look | null {
  if (spec.kind === 'hero') return HERO_LOOKS[spec.cls];
  if (spec.kind === 'companion') return companionLook(spec.id);
  return null;
}

/** Draws a 2D chibi sprite with its feet at (opts.x, opts.y). */
export function drawSprite(ctx: CanvasRenderingContext2D, spec: SpriteSpec, opts: SpriteDrawOpts): void {
  const { x, y, size, t } = opts;
  const seed = opts.seed ?? (spec.kind === 'hero' ? 0.4 : spec.kind === 'companion' ? 1.3 : 2.1);
  const action = opts.action ?? 'idle';
  const at = clamp(opts.actionT ?? 0);
  const walk = clamp(opts.walk ?? 0);
  const alpha = clamp(opts.alpha ?? 1);
  if (alpha <= 0.01) return;

  const phase = t * 10 + seed * 3;
  const idle = Math.sin(t * 2.2 + seed) * 0.011;
  let hop = 0;
  let lean = 0;
  let wr = 0;
  let tilt = 0;

  if (action === 'attack') {
    const k = Math.sin(at * Math.PI);
    lean = 0.1 * k;
    hop = -0.03 * k;
  } else if (action === 'cast') {
    const k = Math.sin(clamp(at * 1.5) * Math.PI);
    wr = k;
    hop = -0.05 * k;
    tilt = Math.sin(t * 3 + seed) * 0.03 * k;
  } else if (action === 'hit') {
    lean = -0.13 * Math.sin(at * Math.PI);
  } else if (action === 'victory') {
    hop = -Math.abs(Math.sin(t * 7 + seed)) * 0.085;
    wr = 0.72;
  } else if (action === 'death') {
    tilt = at * 1.25;
    hop = Math.min(0, idle);
  } else if (walk > 0.05) {
    hop = -Math.abs(Math.sin(phase)) * 0.035 * walk;
  } else {
    hop = idle;
  }

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);

  if (opts.shadow !== false) {
    const sw = spec.kind === 'mob' ? (spec.boss ? 0.36 : spec.icon === 'wisp' ? 0.2 : 0.31) : 0.25;
    ctx.save();
    ctx.scale(size, size);
    ell(ctx, 4, 0.025, sw, sw * 0.32);
    paint(ctx, 'rgba(22, 32, 66, 0.22)', 0);
    ctx.restore();
  }

  let finalAlpha = 1;
  if (action === 'death') finalAlpha = Math.max(0, 1 - at * 0.8);

  ctx.translate(0, hop * size);
  if (tilt !== 0) {
    ctx.translate(0, (action === 'death' ? -0.12 * size : 0));
    ctx.rotate(-tilt);
    ctx.translate(0, action === 'death' ? 0.12 * size : 0);
  }
  ctx.rotate(lean);
  ctx.scale(opts.flip ? -size : size, size);
  if (finalAlpha < 1) ctx.globalAlpha *= finalAlpha;

  const look = lookFor(spec);
  if (look) {
    const st: HumanoidState = { t, seed, walk, phase, act: action, at, wr };
    drawHumanoid(ctx, look, st);
  } else if (spec.kind === 'mob') {
    drawMobArt(ctx, spec.icon, spec.color, !!spec.boss, { t, seed });
  }

  if ((opts.glow ?? 0) > 0.02 && look) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0.24, -0.6, 0.02, 0.24, -0.6, 0.4);
    g.addColorStop(0, `rgba(${look.orbRgb ?? '255,224,150'},${0.55 * clamp(opts.glow ?? 0)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0.24, -0.6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
