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

// ---------------------------------------------------------------------------
// Painted hero sprites
// ---------------------------------------------------------------------------

const HERO_SPRITE_POSES = ['idle-1', 'idle-2', 'walk-1', 'walk-2', 'attack', 'cast', 'hit', 'down', 'victory'] as const;
type HeroSpritePose = (typeof HERO_SPRITE_POSES)[number];

/** Canvas height of a painted sprite relative to `size`, and feet line as a fraction of the canvas. */
const PAINTED_HEIGHT = 1.18;
const PAINTED_FEET = 0.953;

const paintedHeroSprites = new Map<string, HTMLImageElement>();
const paintedHeroBroken = new Set<string>();
const paintedHeroPreloaded = new Set<HeroClass>();

function paintedHeroSprite(cls: HeroClass, pose: HeroSpritePose): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const key = `${cls}/${pose}`;
  if (paintedHeroBroken.has(key)) return null;
  let img = paintedHeroSprites.get(key);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.onerror = () => paintedHeroBroken.add(key);
    img.src = `/art/sprites/hero-${cls}-${pose}.webp`;
    paintedHeroSprites.set(key, img);
  }
  // While an image is still loading, or if it failed, drawSprite falls back to hero2d.
  if (!img.complete || img.naturalWidth === 0) return null;
  return img;
}

/** Fetch the active hero class once so its painted poses are ready before the first action. */
function preloadPaintedHero(cls: HeroClass): void {
  if (paintedHeroPreloaded.has(cls)) return;
  paintedHeroPreloaded.add(cls);
  for (const pose of HERO_SPRITE_POSES) paintedHeroSprite(cls, pose);
}

/** Shared breathing / stride oscillators so pose choice and bounced motion stay in sync. */
function paintedHeroIdleWave(t: number, seed: number): number {
  return Math.sin(t * 2.2 + seed);
}

function paintedHeroWalkWave(t: number, seed: number): number {
  return Math.sin(t * 12 + seed * 3);
}

function paintedHeroPose(action: SpriteAction, walk: number, t: number, seed: number): HeroSpritePose {
  if (action === 'death') return 'down';
  if (action === 'idle') {
    if (walk > 0.08) return paintedHeroWalkWave(t, seed) >= 0 ? 'walk-1' : 'walk-2';
    return paintedHeroIdleWave(t, seed) >= 0 ? 'idle-2' : 'idle-1';
  }
  return action;
}

function drawPaintedHero(
  ctx: CanvasRenderingContext2D,
  cls: HeroClass,
  img: HTMLImageElement,
  opts: SpriteDrawOpts,
  action: SpriteAction,
  at: number,
  walk: number,
  alpha: number,
  seed: number,
): void {
  const { x, y, size, t } = opts;
  const dir = opts.flip ? -1 : 1;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);

  if (opts.shadow !== false) {
    ctx.save();
    ctx.scale(size, size);
    ell(ctx, 0.02 * dir, 0.025, cls === 'staff' ? 0.255 : 0.265, 0.082);
    paint(ctx, 'rgba(22, 32, 66, 0.22)', 0);
    ctx.restore();
  }

  let hop = 0;
  let slide = 0;
  let lean = 0;
  let pulse = 1;
  let fade = 1;

  if (action === 'attack') {
    const k = Math.sin(clamp(at * 1.25) * Math.PI);
    slide = 0.035 * k;
    lean = 0.045 * k;
    hop = -0.03 * k;
  } else if (action === 'cast') {
    const k = Math.sin(clamp(at * 1.4) * Math.PI);
    pulse = 1 + 0.028 * k;
    hop = -0.045 * k;
    lean = 0.018 * k;
  } else if (action === 'hit') {
    const k = Math.sin(clamp(at) * Math.PI);
    slide = -0.05 * k;
    lean = -0.07 * k;
    hop = -0.015 * k;
  } else if (action === 'victory') {
    hop = -Math.abs(Math.sin(t * 5 + seed)) * 0.055;
    lean = Math.sin(t * 5 + seed) * 0.022;
  } else if (action === 'death') {
    fade = 1 - 0.18 * clamp(at);
    hop = -0.045 * (1 - Math.min(1, at / 0.25));
  } else if (walk > 0.05) {
    hop = -Math.abs(paintedHeroWalkWave(t, seed)) * 0.028 * walk;
    lean = 0.012 * walk;
  } else {
    hop = paintedHeroIdleWave(t, seed) * 0.008;
  }

  ctx.translate(slide * dir * size, hop * size);
  if (lean !== 0) {
    ctx.translate(0, -0.55 * size);
    ctx.rotate(lean * dir);
    ctx.translate(0, 0.55 * size);
  }
  if (fade < 1) ctx.globalAlpha *= fade;
  ctx.scale(dir * size * pulse, size * pulse);
  ctx.drawImage(img, -PAINTED_HEIGHT / 2, -PAINTED_FEET * PAINTED_HEIGHT, PAINTED_HEIGHT, PAINTED_HEIGHT);
  ctx.restore();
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

  if (spec.kind === 'hero') {
    preloadPaintedHero(spec.cls);
    const pose = paintedHeroPose(action, walk, t, seed);
    const img = paintedHeroSprite(spec.cls, pose);
    if (img) {
      drawPaintedHero(ctx, spec.cls, img, opts, action, at, walk, alpha, seed);
      return;
    }
  }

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
