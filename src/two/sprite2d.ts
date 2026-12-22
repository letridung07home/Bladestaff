import type { AvatarConfig, HeroClass } from '../game/types';
import { clamp, drawBossAura, drawCrown, ell, paint, star4 } from './draw';
import { drawHumanoid, type HumanoidState } from './hero2d';
import { avatarSummary, COMPANION_IDS, companionLook, HERO_LOOKS, heroLook, normalizeAvatar, type Look } from './looks';
import { drawMobArt, paintedMobInfo } from './mobs2d';

export type SpriteSpec =
  | { kind: 'hero'; cls: HeroClass; avatar?: AvatarConfig }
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
// Painted sprite cache (heroes, companions and mobs)
// ---------------------------------------------------------------------------

const HERO_POSES = ['idle-1', 'idle-2', 'walk-1', 'walk-2', 'attack', 'cast', 'hit', 'down', 'victory'] as const;

const ACTOR_POSES = ['idle', 'walk', 'attack', 'hit', 'down'] as const;

/** Canvas height of a painted sprite relative to `size`, and feet line as a fraction of the canvas. */
const PAINTED_HEIGHT = 1.18;
const PAINTED_FEET = 0.953;

const paintedImages = new Map<string, HTMLImageElement>();
const paintedBroken = new Set<string>();
const paintedLoads = new Map<string, Promise<void>>();
const paintedSetLoads = new Map<string, Promise<void>>();
const paintedTints = new Map<string, CanvasImageSource>();

/** Longest wait for one image (load or decode). Failed images resolve at once and keep the code-drawn fallback. */
const IMAGE_LOAD_TIMEOUT_MS = 8000;

/** Run a wait and resolve when `done` is called, or after the timeout. */
function settleWithin(run: (done: () => void) => void): Promise<void> {
  return new Promise<void>((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = (): void => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      resolve();
    };
    timer = setTimeout(done, IMAGE_LOAD_TIMEOUT_MS);
    run(done);
  });
}

/** Resolve when an image is loaded and decoded, or when it failed or timed out. */
export function imageReady(img: HTMLImageElement): Promise<void> {
  return settleWithin((done) => {
    const onLoad = (): void => {
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onLoad);
      done();
    };
    img.addEventListener('load', onLoad);
    img.addEventListener('error', onLoad);
    if (img.complete) onLoad();
  }).then(() =>
    settleWithin((done) => {
      if (typeof img.decode !== 'function' || !img.complete || img.naturalWidth === 0) done();
      else img.decode().then(done, done);
    }),
  );
}

/** Create the image for `/art/sprites/<file>.webp` once. Returns null outside the browser or after a load error. */
function paintedEntry(file: string): HTMLImageElement | null {
  if (typeof Image === 'undefined' || paintedBroken.has(file)) return null;
  let img = paintedImages.get(file);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.onerror = () => paintedBroken.add(file);
    img.src = `/art/sprites/${file}.webp`;
    paintedImages.set(file, img);
  }
  return img;
}

/** Returns the loaded image for one sprite file. Null while it loads or when it failed, so callers fall back to code art. */
function paintedImage(file: string): HTMLImageElement | null {
  const img = paintedEntry(file);
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  return img;
}

/** Resolve when one sprite file is loaded and decoded, or when it failed or timed out. */
function paintedFileReady(file: string): Promise<void> {
  const known = paintedLoads.get(file);
  if (known) return known;
  const img = paintedEntry(file);
  const p = img === null ? Promise.resolve() : imageReady(img);
  paintedLoads.set(file, p);
  return p;
}

/** Load every pose of one painted set once and resolve when they are decoded, so actions never wait on the network. */
function preloadPainted(key: string, poses: readonly string[]): Promise<void> {
  const existing = paintedSetLoads.get(key);
  if (existing) return existing;
  const p = Promise.all(poses.map((pose) => paintedFileReady(`${key}-${pose}`))).then(() => undefined);
  paintedSetLoads.set(key, p);
  return p;
}

/** Shared breathing / stride oscillators so pose choice and bounced motion stay in sync. */
function paintedIdleWave(t: number, seed: number): number {
  return Math.sin(t * 2.2 + seed);
}

function paintedWalkWave(t: number, seed: number): number {
  return Math.sin(t * 12 + seed * 3);
}

/**
 * Map a game action to a painted pose suffix. Heroes have a full set: two idle and two walk
 * frames that alternate on the shared wave, plus cast and victory poses. Companions and mobs
 * reuse one idle, walk, attack, hit and down pose.
 */
function poseFor(action: SpriteAction, walk: number, t: number, seed: number, fullSet: boolean): string {
  if (action === 'death') return 'down';
  if (action === 'idle') {
    if (fullSet) {
      if (walk > 0.08) return paintedWalkWave(t, seed) >= 0 ? 'walk-1' : 'walk-2';
      return paintedIdleWave(t, seed) >= 0 ? 'idle-2' : 'idle-1';
    }
    return walk > 0.08 ? 'walk' : 'idle';
  }
  if (fullSet) return action;
  if (action === 'attack' || action === 'cast') return 'attack';
  if (action === 'hit') return 'hit';
  return 'idle';
}

interface PaintedSet {
  /** File prefix, for example `hero-staff` or `mob-slime`. */
  prefix: string;
  poses: readonly string[];
  /** Stable identity of the sprite request, including the mob color variant. */
  id: string;
}

/** Painted files and identity for one spec, or null when only code-drawn art exists. */
function paintedSetFor(spec: SpriteSpec): PaintedSet | null {
  if (spec.kind === 'hero') {
    // A chosen avatar uses the code-drawn hero, which carries every hair and color choice.
    if (spec.avatar) return null;
    const prefix = `hero-${spec.cls}`;
    return { prefix, poses: HERO_POSES, id: `hero:${spec.cls}` };
  }
  if (spec.kind === 'companion') {
    if (!COMPANION_IDS.includes(spec.id)) return null;
    return { prefix: `comp-${spec.id}`, poses: ACTOR_POSES, id: `companion:${spec.id}` };
  }
  if (paintedMobInfo(spec.icon) === null) return null;
  return { prefix: `mob-${spec.icon}`, poses: ACTOR_POSES, id: `mob:${spec.icon}:${spec.color.toLowerCase()}` };
}

/** Key for a set of sprite specs, used by scenes to tell when their preload set changes. */
export function spriteLoadKey(specs: readonly SpriteSpec[], extra = ''): string {
  const ids = new Set<string>();
  for (const spec of specs) {
    const set = paintedSetFor(spec);
    if (set) ids.add(set.id);
  }
  return `${extra}|${[...ids].sort().join('|')}`;
}

/**
 * Load and decode every painted pose for the given sprites. Scenes await this before their
 * first frame, so the code-drawn fallback never flashes while images load. Unknown ids and
 * failed files also resolve, because those sprites keep the code-drawn fallback by design.
 */
export function preloadSprites(specs: readonly SpriteSpec[]): Promise<void> {
  const jobs: Promise<void>[] = [];
  const seen = new Set<string>();
  for (const spec of specs) {
    const set = paintedSetFor(spec);
    if (!set || seen.has(set.id)) continue;
    seen.add(set.id);
    let job = preloadPainted(set.prefix, set.poses);
    if (spec.kind === 'mob') {
      // Warm the color-variant cache so the first frame draws the recolored mob at once.
      job = job.then(() => {
        for (const pose of set.poses) {
          const img = paintedImages.get(`${set.prefix}-${pose}`);
          if (img && img.complete && img.naturalWidth > 0) paintedMobSource(spec.icon, pose, img, spec.color);
        }
      });
    }
    jobs.push(job);
  }
  return Promise.all(jobs).then(() => undefined);
}

/**
 * Keeps a scene's mount hidden until the painted images it needs are loaded and decoded, so the
 * first frame comes from painted art and never from the code-drawn fallback. A newer request
 * supersedes an older one, and failed or slow images resolve without leaving the scene hidden.
 */
export class SpriteGate {
  private key: string | null = null;
  private seq = 0;
  private held = true;
  private disposed = false;

  constructor(private readonly container: HTMLElement) {
    container.style.visibility = 'hidden';
  }

  /** True when the current load resolved and the scene may draw. */
  get ready(): boolean {
    return !this.held;
  }

  /** Hide the mount and wait for `load` when `key` changed since the last call. */
  hold(key: string, load: () => Promise<unknown>): void {
    if (this.disposed || key === this.key) return;
    this.key = key;
    this.held = true;
    this.container.style.visibility = 'hidden';
    const seq = ++this.seq;
    const release = (): void => {
      if (seq !== this.seq) return;
      this.held = false;
      this.container.style.visibility = '';
    };
    void load().then(release, release);
  }

  /** Stop waiting and release the mount, so a reused container is never left invisible. */
  dispose(): void {
    this.disposed = true;
    this.seq += 1;
    this.held = true;
    this.container.style.visibility = '';
  }
}

// ---------------------------------------------------------------------------
// Painted actor drawing
// ---------------------------------------------------------------------------

interface PaintedLook {
  /** Contact shadow half-width in sprite units. */
  shadow: number;
  /** Boss aura color as "r,g,b", drawn behind the sprite. */
  aura?: string;
  /** Boss crown anchor [x, y] in 256 px sprite space and crown scale, drawn on top. */
  crown?: [number, number, number];
  /** Cast glow color as "r,g,b" for staff wielders. */
  glowRgb?: string;
}

/** Soft cast glow at the staff orb position, shared by painted and code-drawn sprites. */
function drawOrbGlow(ctx: CanvasRenderingContext2D, rgb: string, glow: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0.24, -0.6, 0.02, 0.24, -0.6, 0.4);
  g.addColorStop(0, `rgba(${rgb},${0.55 * clamp(glow)})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0.24, -0.6, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPaintedActor(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  opts: SpriteDrawOpts,
  action: SpriteAction,
  at: number,
  walk: number,
  alpha: number,
  seed: number,
  look: PaintedLook,
): void {
  const { x, y, size, t } = opts;
  const dir = opts.flip ? -1 : 1;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);

  if (opts.shadow !== false) {
    ctx.save();
    ctx.scale(size, size);
    ell(ctx, 0.02 * dir, 0.025, look.shadow, look.shadow * 0.32);
    paint(ctx, 'rgba(22, 32, 66, 0.22)', 0);
    ctx.restore();
  }
  // Boss auras stay in code so every painted boss gets the same live glow.
  if (look.aura) {
    ctx.save();
    ctx.scale(size, size);
    drawBossAura(ctx, t, seed, look.aura);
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
    fade = 1 - 0.2 * clamp(at);
    hop = -0.03 * (1 - Math.min(1, at / 0.25));
  } else if (walk > 0.05) {
    hop = -Math.abs(paintedWalkWave(t, seed)) * 0.029 * walk;
    lean = 0.013 * walk;
  } else {
    hop = paintedIdleWave(t, seed) * 0.009;
  }

  ctx.translate(slide * dir * size, hop * size);
  if (lean !== 0) {
    ctx.translate(0, -0.55 * size);
    ctx.rotate(lean * dir);
    ctx.translate(0, 0.55 * size);
  }
  if (fade < 1) ctx.globalAlpha *= fade;
  ctx.scale(dir * size * pulse, size * pulse);
  ctx.drawImage(source, -PAINTED_HEIGHT / 2, -PAINTED_FEET * PAINTED_HEIGHT, PAINTED_HEIGHT, PAINTED_HEIGHT);

  // Boss crowns stay in code too: the anchor map lives in mobs2d.ts, in 256 px sprite space.
  if (look.crown) {
    const cx = ((look.crown[0] - 128) / 256) * PAINTED_HEIGHT;
    const cy = ((look.crown[1] - 243) / 256) * PAINTED_HEIGHT;
    drawCrown(ctx, cx, cy, look.crown[2]);
  }
  const glow = opts.glow ?? 0;
  if (glow > 0.02 && look.glowRgb) drawOrbGlow(ctx, look.glowRgb, glow);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Mob color variants
// ---------------------------------------------------------------------------

type Rgb = [number, number, number];

function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** RGB (0..255) to HSL with h in degrees (0..360) and s, l in 0..1. */
function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const mx = Math.max(rn, gn, bn);
  const mn = Math.min(rn, gn, bn);
  const l = (mx + mn) / 2;
  const d = mx - mn;
  if (d < 1e-6) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (mx === rn) h = ((gn - bn) / d) % 6;
  else if (mx === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

/** HSL (h in degrees, s and l in 0..1) back to RGB (0..255). */
function hslToRgb(h: number, s: number, l: number): Rgb {
  const hh = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb: Rgb;
  if (hh < 60) rgb = [c, x, 0];
  else if (hh < 120) rgb = [x, c, 0];
  else if (hh < 180) rgb = [0, c, x];
  else if (hh < 240) rgb = [0, x, c];
  else if (hh < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return [Math.round((rgb[0] + m) * 255), Math.round((rgb[1] + m) * 255), Math.round((rgb[2] + m) * 255)];
}

/** Signed hue difference a - b wrapped to -180..180. */
function hueDelta(a: number, b: number): number {
  return ((a - b + 540) % 360) - 180;
}

/**
 * Recolor a painted mob toward its data color (for example, the blue Abyssal serpent or the
 * teal Kappa Yokai). Painted art gives the shading and detail; a cached hue shift gives the variant.
 * Only hues near the painted dominant hue move, so far-off accents (gold sparkles, cream bellies,
 * blue eyes) keep their painted color.
 */
function paintedMobSource(icon: string, pose: string, img: HTMLImageElement, color: string): CanvasImageSource {
  const info = paintedMobInfo(icon);
  if (!info) return img;
  const base = parseHex(info.base);
  const target = parseHex(color);
  if (!base || !target) return img;
  const [baseH, baseS] = rgbToHsl(base[0], base[1], base[2]);
  const [targetH, targetS] = rgbToHsl(target[0], target[1], target[2]);
  const colorDelta = Math.abs(hueDelta(targetH, baseH));
  const satRatio = targetS / Math.max(0.05, baseS);
  // Same color family as the default mob: keep the painted art untouched. A clearly more
  // saturated color near the base hue (Bronze Sentinel) still counts as a variant.
  if (colorDelta < 4 || (colorDelta < 6 && satRatio < 1.5)) return img;
  const shift = hueDelta(targetH, info.hue);
  const satMul = clamp(satRatio, 0.8, 1.7);
  const key = `${icon}/${pose}/${color.toLowerCase()}`;
  const cached = paintedTints.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return img;
  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (!g) return img;
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, w, h);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] === 0) continue;
      const [hue, sat, lum] = rgbToHsl(px[i], px[i + 1], px[i + 2]);
      const dist = Math.abs(hueDelta(hue, info.hue));
      if (dist >= 80 || sat < 0.02) continue;
      // Full shift near the painted hue, fading out to no shift at 80 degrees away.
      const weight = dist <= 55 ? 1 : (80 - dist) / 25;
      const out = hslToRgb(hue + shift * weight, clamp(sat * (1 + (satMul - 1) * weight), 0, 1), lum);
      px[i] = out[0];
      px[i + 1] = out[1];
      px[i + 2] = out[2];
    }
    g.putImageData(data, 0, 0);
    paintedTints.set(key, cv);
    return cv;
  } catch {
    // Tainted canvas or no 2D context: keep the painted colors.
    paintedTints.set(key, img);
    return img;
  }
}

function lookFor(spec: SpriteSpec): Look | null {
  if (spec.kind === 'hero') return spec.avatar ? heroLook(spec.cls, spec.avatar) : HERO_LOOKS[spec.cls];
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

  const set = paintedSetFor(spec);
  if (set) {
    preloadPainted(set.prefix, set.poses);
    const pose = poseFor(action, walk, t, seed, spec.kind === 'hero');
    const img = paintedImage(`${set.prefix}-${pose}`);
    if (img) {
      if (spec.kind === 'hero') {
        drawPaintedActor(ctx, img, opts, action, at, walk, alpha, seed, {
          shadow: spec.cls === 'staff' ? 0.255 : 0.265,
        });
      } else {
        const info = spec.kind === 'mob' ? paintedMobInfo(spec.icon) : null;
        const look = lookFor(spec);
        const boss = spec.kind === 'mob' && !!spec.boss;
        // A defeated boss loses its crown and aura with the down pose.
        const bossFx = boss && action !== 'death';
        drawPaintedActor(
          ctx,
          spec.kind === 'mob' ? paintedMobSource(spec.icon, pose, img, spec.color) : img,
          opts,
          action,
          at,
          walk,
          alpha,
          seed,
          {
            shadow: info ? (boss ? Math.max(info.shadow, 0.36) : info.shadow) : 0.265,
            aura: info && bossFx ? info.aura : undefined,
            crown: info && bossFx ? info.crown : undefined,
            glowRgb: look ? (look.orbRgb ?? '255,224,150') : undefined,
          },
        );
      }
      return;
    }
  }

  // Code-drawn fallback: used while a sprite file loads, when it is missing, or for unknown ids.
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

  const glow = opts.glow ?? 0;
  if (glow > 0.02 && look) drawOrbGlow(ctx, look.orbRgb ?? '255,224,150', glow);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Hero avatar portraits (generated from the chosen look, cached as data URLs)
// ---------------------------------------------------------------------------

interface PortraitTheme {
  sky: readonly [string, string, string, string];
  glow: string;
  spark: string;
}

const PORTRAIT_THEMES: Record<HeroClass, PortraitTheme> = {
  sword: {
    sky: ['#7fc6ee', '#c9ebd2', '#fbe6a4', '#79b36d'],
    glow: 'rgba(255, 248, 205, 0.92)',
    spark: '#fff6c8',
  },
  staff: {
    sky: ['#123a5e', '#2b778c', '#73c4bd', '#202b62'],
    glow: 'rgba(214, 255, 242, 0.82)',
    spark: '#e6fff8',
  },
};

const heroPortraitCache = new Map<string, string>();

function paintPortraitBackground(g: CanvasRenderingContext2D, W: number, H: number, cls: HeroClass): void {
  const th = PORTRAIT_THEMES[cls] ?? PORTRAIT_THEMES.sword;
  const sky = g.createLinearGradient(0, 0, 0, H);
  th.sky.forEach((c, i) => sky.addColorStop(i / (th.sky.length - 1), c));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  const gx = W * 0.48;
  const gy = H * 0.43;
  const gr = W * 0.66;
  const glow = g.createRadialGradient(gx, gy, 2, gx, gy, gr);
  glow.addColorStop(0, th.glow);
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  // Sunburst rays behind the head.
  g.save();
  g.translate(gx, gy);
  g.globalAlpha = 0.1;
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 10; i++) {
    g.rotate(Math.PI / 5);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W, -W * 0.05);
    g.lineTo(W, W * 0.05);
    g.closePath();
    g.fill();
  }
  g.restore();

  const spark = (x: number, y: number, r: number, color: string, a: number): void => {
    g.save();
    g.globalAlpha = a;
    star4(g, x * W, y * H, r * W, color);
    g.restore();
  };
  spark(0.13, 0.17, 0.045, th.spark, 0.95);
  spark(0.86, 0.13, 0.034, th.spark, 0.9);
  spark(0.92, 0.43, 0.024, '#ffffff', 0.7);
  spark(0.08, 0.52, 0.028, '#ffffff', 0.55);
  spark(0.76, 0.07, 0.022, th.spark, 0.75);
  spark(0.18, 0.73, 0.02, '#ffffff', 0.45);
  spark(0.89, 0.69, 0.028, th.spark, 0.7);
}

function paintHeroPortrait(cv: HTMLCanvasElement, cls: HeroClass, avatar: AvatarConfig): boolean {
  const g = cv.getContext('2d');
  if (!g) return false;
  const W = cv.width;
  const H = cv.height;
  paintPortraitBackground(g, W, H, cls);
  const look = heroLook(cls, avatar);
  const st: HumanoidState = { t: 0.9, seed: 0.4, walk: 0, phase: 0, act: 'idle', at: 0, wr: 0.07 };
  // Head-and-shoulders crop: the face fills the frame so hair, eyes and skin tone read clearly.
  // A ponytail reaches farther right, so that crop shifts left to keep the whole silhouette in view.
  const ponytail = look.style === 'ponytail';
  const s = W * 1.1;
  const cx = W * (ponytail ? 0.41 : 0.49);
  const feetY = H + 0.075 * s;
  g.save();
  g.translate(cx, feetY);
  g.scale(s, s);
  drawHumanoid(g, look, st);
  g.restore();
  return true;
}

/**
 * Cached PNG data URL of a 3:4 head-and-shoulders portrait of the hero with the chosen avatar.
 * Code art carries hair style, hair color, eye color and skin tone without editing images.
 */
export function heroPortraitDataUrl(cls: HeroClass, avatar?: unknown): string | null {
  if (typeof document === 'undefined') return null;
  const a = normalizeAvatar(avatar);
  const key = `${cls}:${a.hairStyle}:${a.hairColor}:${a.eyeColor}:${a.skinTone}`;
  const hit = heroPortraitCache.get(key);
  if (hit) return hit;
  try {
    const cv = document.createElement('canvas');
    cv.width = 360;
    cv.height = 480;
    if (!paintHeroPortrait(cv, cls, a)) return null;
    const url = cv.toDataURL('image/png');
    heroPortraitCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

let appliedHeroPortraitKey = '';

/**
 * Show the chosen avatar on the Hero screen (a screen this change cannot edit) by setting CSS
 * variables on the root element. The stylesheet reads them for the hero card, the active class
 * card and the top bar avatar. Does nothing outside the browser or when canvas is unavailable.
 */
export function applyHeroPortraitTheme(cls: HeroClass, avatar?: unknown): void {
  if (typeof document === 'undefined') return;
  const a = normalizeAvatar(avatar);
  const key = `${cls}:${a.hairStyle}:${a.hairColor}:${a.eyeColor}:${a.skinTone}:${a.shoutPack}`;
  if (key === appliedHeroPortraitKey) return;
  const art = heroPortraitDataUrl(cls, a);
  if (!art) return;
  appliedHeroPortraitKey = key;
  const root = document.documentElement;
  root.style.setProperty('--hero-avatar-art', `url("${art}")`);
  root.style.setProperty('--hero-avatar-meta', JSON.stringify(`Look: ${avatarSummary(a)}`));
  root.classList.add('has-hero-avatar');
}

/** Remove the avatar theme when there is no player, for example after a reset. */
export function clearHeroPortraitTheme(): void {
  appliedHeroPortraitKey = '';
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('has-hero-avatar');
  root.style.removeProperty('--hero-avatar-art');
  root.style.removeProperty('--hero-avatar-meta');
}
