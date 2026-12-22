import { GRID_H, GRID_W, type BattleState, type BattleUnit, type FxItem } from '../game/battle';
import { COMPANION_MAP } from '../game/companions';
import type { PlayerState, RegionDef } from '../game/types';
import { arenaGeom, arenaPaintedGeom, arenaPaintedRect, drawArenaBackdrop, drawArenaFloor, LANE_FILL, laneHalfAt, type ArenaGeom } from './arenaArt';
import { drawVfx2D, type FxDraw } from './battleFx';
import { clamp, star4 } from './draw';
import { drawSprite, imageReady, preloadSprites, SpriteGate, spriteLoadKey, type SpriteAction, type SpriteSpec } from './sprite2d';
import { avatarLookKey, normalizeAvatar, shoutLinesFor } from './looks';
import { theme2d, type Theme2D } from './theme2d';

interface UnitVis2D {
  id: string;
  spec: SpriteSpec;
  team: 'ally' | 'enemy';
  boss: boolean;
  hero: boolean;
  jx: number;
  jy: number;
  px: number;
  py: number;
  sepX: number;
  sepY: number;
  persp: number;
  walk: number;
  flip: boolean;
  action: SpriteAction;
  actionT: number;
  actionDur: number;
  poseSeq: number;
  lunge: number;
  lungeKind: 'attack' | 'cast';
  castPrev: number;
  deadPose: boolean;
  victoryPose: boolean;
  bar: HTMLDivElement;
  fill: HTMLDivElement;
  shield: HTMLDivElement;
  stun: HTMLSpanElement;
  buff: HTMLSpanElement;
  foot: HTMLDivElement;
  bubble: HTMLDivElement;
  bubbleUntil: number;
  bubbleFreeAt: number;
  seed: number;
}

/** Painted region courtyards. Loaded once and reused between battles. */
const ARENA_IMAGES = new Map<string, HTMLImageElement>();
function arenaImage(regionId: string): HTMLImageElement {
  let img = ARENA_IMAGES.get(regionId);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = `/art/arena-${regionId}.webp`;
    ARENA_IMAGES.set(regionId, img);
  }
  return img;
}

interface VfxEntry2D {
  id: number;
  draw: FxDraw;
  t: number;
  max: number;
}

const COMP_CHEERS = ['Go, go, go!', 'Leave it to me!', 'Together!', 'Nice!', 'Right behind you!'];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class BattleView2D {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private overlay: HTMLDivElement;
  private raf = 0;
  private ro: ResizeObserver;
  private disposed = false;
  private time = 0;
  private last = 0;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private hudTop = 128;
  private hudBottom = 110;
  private geomCache: ArenaGeom | null = null;
  private geomCacheKey = '';
  private geomPainted = false;
  /** False until units are snapped to the painted floor layout for this battle. */
  private layoutReady = false;

  private regionId = '';
  private th: Theme2D = theme2d('verdantglade');
  private sig = '';
  private gate: SpriteGate;
  private lastTime = 0;
  private battleStatus: BattleState['status'] = 'fighting';
  private fxPaused = false;
  private unitMap = new Map<string, BattleUnit>();
  private units: UnitVis2D[] = [];
  private fxNodes = new Map<number, HTMLDivElement>();
  private vfx: VfxEntry2D[] = [];
  private spawnedFx = new Set<number>();
  private focusId: string | null = null;
  private focusUntil = 0;
  private bgImg: HTMLImageElement | null = null;
  private cheerSeq = 0;
  /** Battle lines for the hero's chosen shout pack (old saves use Heroic). */
  private heroShouts: readonly string[] = shoutLinesFor('heroic');

  constructor(container: HTMLElement) {
    this.container = container;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'battle2d-canvas';
    container.appendChild(this.canvas);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas is not supported in this browser.');
    this.ctx = ctx;
    // Stay hidden until the painted sprites and arena for this battle are decoded, so the code-drawn fallback never shows.
    this.gate = new SpriteGate(container);

    this.overlay = document.createElement('div');
    this.overlay.className = 'b3d-overlay';
    container.appendChild(this.overlay);

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  sync(b: BattleState | null, region: RegionDef, player: PlayerState): void {
    if (!b) return;
    this.heroShouts = shoutLinesFor(player.avatar?.shoutPack);
    const heroAvatar = normalizeAvatar(player.avatar);
    if (region.id !== this.regionId) {
      this.regionId = region.id;
      this.th = theme2d(region.id);
      this.bgImg = arenaImage(region.id);
    }
    this.battleStatus = b.status;
    this.fxPaused = b.paused;
    this.overlay.classList.toggle('fx-paused', b.paused);

    const sig = `${b.regionId}:${b.stageIndex}:${b.heroClass}:${avatarLookKey(heroAvatar)}:${b.units.map((u) => `${u.id}/${u.icon}`).join(',')}`;
    const restarted = b.time + 0.05 < this.lastTime;
    this.lastTime = b.time;
    if (sig !== this.sig || restarted) {
      this.sig = sig;
      this.measureHud();
      this.buildUnits(b, region, player);
    }

    this.unitMap.clear();
    for (const u of b.units) this.unitMap.set(u.id, u);

    for (const v of this.units) {
      const u = this.unitMap.get(v.id);
      if (!u) continue;
      const pct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
      v.fill.style.width = `${pct}%`;
      v.fill.className = `b3d-fill ${u.team}`;
      v.shield.style.width = u.shield > 0 ? `${Math.min(100, (u.shield / u.maxHp) * 100)}%` : '0';
      v.stun.style.display = u.stun > 0 ? '' : 'none';
      v.buff.style.display = u.buffTimer > 0 ? '' : 'none';
    }

    if (b.status === 'fighting') this.syncFx(b);
    else this.clearFx();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.gate.dispose();
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.clearFx();
    for (const v of this.units) {
      v.bar.remove();
      v.foot.remove();
      v.bubble.remove();
    }
    this.units = [];
    this.canvas.remove();
    this.overlay.remove();
  }

  // -------------------------------------------------------------------------
  // Geometry
  // -------------------------------------------------------------------------

  /** Painted arena image once it is decoded, or null while it loads or when it failed. */
  private paintedArena(): HTMLImageElement | null {
    const img = this.bgImg;
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  /** Measure the HUD bars around the arena so feet stay on the visible courtyard. */
  private measureHud(): void {
    const arena = this.container.closest('.battle-arena');
    if (!arena) return;
    const self = this.container.getBoundingClientRect();
    const topEl = arena.querySelector<HTMLElement>('.battle-top');
    const bottomEl = arena.querySelector<HTMLElement>('.battle-bottom');
    const top = topEl ? topEl.getBoundingClientRect().bottom - self.top : 0;
    const bottom = bottomEl ? self.bottom - bottomEl.getBoundingClientRect().top : 0;
    this.hudTop = top > 0 ? Math.round(top) + 10 : 128;
    this.hudBottom = bottom > 0 ? Math.round(bottom) + 9 : 110;
  }

  private geom(): ArenaGeom {
    const ready = !!this.paintedArena();
    const key = `${this.w}|${this.h}|${this.regionId}|${this.hudTop}|${this.hudBottom}|${ready ? 1 : 0}`;
    if (this.geomCache && key === this.geomCacheKey) return this.geomCache;
    if (ready !== this.geomPainted) {
      // The painting arrived late (or failed): snap units to the new layout on the next frame.
      this.geomPainted = ready;
      this.layoutReady = false;
    }
    this.geomCacheKey = key;
    this.geomCache = ready
      ? arenaPaintedGeom(this.w, this.h, this.regionId || 'verdantglade', { top: this.hudTop, bottom: this.hudBottom })
      : arenaGeom(this.w, this.h);
    return this.geomCache;
  }

  /** Screen position (feet) + perspective scale for a fractional grid tile. */
  private tilePoint(fx: number, fy: number): { x: number; y: number; persp: number } {
    const g = this.geom();
    const nx = clamp((fx - (GRID_W - 1) / 2) / ((GRID_W - 1) / 2), -1, 1);
    const q = clamp((fy - (GRID_H - 1) / 2) / ((GRID_H - 1) / 2), -1, 1);
    const ty = (q + 1) * 0.5;
    return {
      x: g.cx + nx * laneHalfAt(g, q) * LANE_FILL,
      y: g.laneTop + (g.laneBottom - g.laneTop) * ty,
      persp: g.perspTop + (g.perspBot - g.perspTop) * ty,
    };
  }

  private unitBaseSize(v: { hero: boolean; boss: boolean; spec: SpriteSpec }): number {
    if (v.hero) return 98;
    if (v.boss) return 112;
    if (v.spec.kind === 'companion') return 82;
    return 70;
  }

  private unitHeight(v: UnitVis2D): number {
    return this.unitBaseSize(v) * v.persp * this.geom().s;
  }

  // -------------------------------------------------------------------------
  // Units
  // -------------------------------------------------------------------------

  private buildUnits(b: BattleState, region: RegionDef, player: PlayerState): void {
    const heroAvatar = normalizeAvatar(player.avatar);
    this.clearFx();
    this.layoutReady = false;
    this.focusId = null;
    this.focusUntil = 0;
    for (const v of this.units) {
      v.bar.remove();
      v.foot.remove();
      v.bubble.remove();
    }
    this.units = [];

    for (const u of b.units) {
      const lvl = u.hero || u.companionId ? player.level : u.boss ? region.recLevel[1] : Math.min(region.recLevel[1], region.recLevel[0] + b.stageIndex);
      let spec: SpriteSpec;
      if (u.hero) spec = { kind: 'hero', cls: b.heroClass, avatar: heroAvatar };
      else if (u.companionId && COMPANION_MAP[u.companionId]) spec = { kind: 'companion', id: u.companionId };
      else spec = { kind: 'mob', icon: u.icon, color: u.color, boss: !!u.boss };

      const h = hashStr(u.id);
      const jx = u.hero || u.boss ? 0 : ((h & 255) / 255 - 0.5) * 0.34;
      const jy = u.hero || u.boss ? 0 : (((h >> 8) & 255) / 255 - 0.5) * 0.36;
      const p = this.tilePoint(u.x + jx, u.y + jy);

      const bar = document.createElement('div');
      bar.className = `b3d-bar ${u.team} ${u.boss ? 'boss' : ''} ${u.hero ? 'hero' : ''}`;
      bar.style.setProperty('--uc', u.color);
      bar.dataset.unit = u.id;
      const name = document.createElement('div');
      name.className = 'b3d-name';
      name.textContent = u.name;
      bar.appendChild(name);
      const hp = document.createElement('div');
      hp.className = 'b3d-hp';
      const fill = document.createElement('div');
      fill.className = `b3d-fill ${u.team}`;
      fill.style.width = '100%';
      const shield = document.createElement('div');
      shield.className = 'b3d-shield';
      shield.style.width = '0';
      hp.append(fill, shield);
      bar.appendChild(hp);
      const stun = document.createElement('span');
      stun.className = 'b3d-stun';
      stun.textContent = '✦';
      stun.style.display = 'none';
      const buff = document.createElement('span');
      buff.className = 'b3d-buff';
      buff.textContent = '▲';
      buff.style.display = 'none';
      bar.append(stun, buff);

      const foot = document.createElement('div');
      foot.className = `b3d-foot ${u.team} ${u.hero ? 'hero' : ''} ${u.boss ? 'boss' : ''}`;
      const lv = document.createElement('span');
      lv.className = 'b3d-foot-lv';
      lv.textContent = `Lv.${lvl}`;
      const fn = document.createElement('span');
      fn.textContent = u.name;
      foot.append(lv, fn);
      this.overlay.appendChild(foot);

      const bubble = document.createElement('div');
      bubble.className = 'b3d-bubble';
      this.overlay.appendChild(bubble);

      const id = u.id;
      bar.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const v = this.units.find((x) => x.id === id);
        if (!v) return;
        this.focusId = this.focusId === id ? null : id;
        this.focusUntil = this.time + 2.8;
        v.bar.classList.toggle('show-name', !!v.hero || !!v.boss || this.focusId === id);
      });
      this.overlay.appendChild(bar);

      this.units.push({
        id,
        spec,
        team: u.team,
        boss: !!u.boss,
        hero: !!u.hero,
        jx,
        jy,
        px: p.x,
        py: p.y,
        sepX: 0,
        sepY: 0,
        persp: p.persp,
        walk: 0,
        flip: u.team === 'enemy',
        action: 'idle',
        actionT: 0,
        actionDur: 0.4,
        poseSeq: u.poseSeq ?? 0,
        lunge: 0,
        lungeKind: 'attack',
        castPrev: u.castFlash,
        deadPose: false,
        victoryPose: false,
        bar,
        fill,
        shield,
        stun,
        buff,
        foot,
        bubble,
        bubbleUntil: 0,
        bubbleFreeAt: 0,
        seed: (h % 1000) / 160,
      });
      bar.classList.toggle('show-name', !!u.hero || !!u.boss);
      if (u.hero) this.cheer(this.units[this.units.length - 1], 1.9);
    }
    this.ensureSprites();
  }

  /** Put every unit on its painted-floor tile at once, instead of easing in from fallback spots. */
  private snapUnits(): void {
    for (const v of this.units) {
      const u = this.unitMap.get(v.id);
      if (!u) continue;
      const p = this.tilePoint(u.x + v.jx, u.y + v.jy);
      v.px = p.x;
      v.py = p.y;
      v.persp = p.persp;
      v.sepX = 0;
      v.sepY = 0;
    }
  }

  /** Preload the hero, party, stage mob sprites and painted arena before the battle's first frame. */
  private ensureSprites(): void {
    const specs = this.units.map((v) => v.spec);
    const bg = this.bgImg;
    this.gate.hold(spriteLoadKey(specs, this.regionId), () =>
      Promise.all([preloadSprites(specs), bg ? imageReady(bg) : Promise.resolve()]),
    );
  }

  /** Short SxS-style speech bubble above an ally's head. */
  private cheer(v: UnitVis2D, hold = 1.05): void {
    if (v.team !== 'ally') return;
    if (this.time < v.bubbleFreeAt) return;
    const pool = v.hero ? this.heroShouts : COMP_CHEERS;
    v.bubble.textContent = pool[this.cheerSeq++ % pool.length];
    v.bubbleUntil = this.time + hold;
    // Throttle so the party does not talk over each other in melee.
    v.bubbleFreeAt = this.time + (v.hero ? 1.9 : 2.9);
  }

  private playAction(v: UnitVis2D, action: SpriteAction, dur?: number): void {
    v.action = action;
    v.actionT = 0;
    v.actionDur = dur ?? (action === 'attack' ? 0.4 : action === 'cast' ? 0.5 : action === 'hit' ? 0.28 : action === 'death' ? 0.8 : 0.45);
    if (action === 'attack' || action === 'cast') this.cheer(v);
  }

  // -------------------------------------------------------------------------
  // FX sync
  // -------------------------------------------------------------------------

  private syncFx(b: BattleState): void {
    const live = new Set<number>();
    for (const f of b.fx) {
      live.add(f.id);
      if (f.kind === 'vfx') {
        if (!this.spawnedFx.has(f.id)) {
          this.spawnedFx.add(f.id);
          this.spawnVfx(f);
        }
        continue;
      }
      if (this.fxNodes.has(f.id)) continue;
      const el = document.createElement('div');
      el.style.animationDuration = `${f.maxTtl}s`;
      el.style.color = f.color ?? '#fff';
      if (f.kind === 'burst') {
        el.className = `fx-burst ${f.big ? 'big' : ''}`;
        el.style.borderColor = f.color ?? '#fff';
        const p = this.tilePoint(f.x, f.y);
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y - 34 * this.geom().s}px`;
      } else {
        el.className = `fx-text ${f.big ? 'big' : ''} ${f.icon ? 'cast' : ''}`;
        el.textContent = f.text ?? '';
        const unit = this.unitAtTile(f.x, f.y);
        const lift = unit ? this.unitHeight(unit) + 16 : 70;
        const p = this.tilePoint(f.x, f.y);
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y - lift - (f.icon ? 26 : 0)}px`;
      }
      this.overlay.appendChild(el);
      this.fxNodes.set(f.id, el);
    }
    for (const [id, el] of this.fxNodes) {
      if (!live.has(id)) {
        el.remove();
        this.fxNodes.delete(id);
      }
    }
    for (const id of [...this.spawnedFx]) {
      if (!live.has(id)) this.spawnedFx.delete(id);
    }
  }

  private clearFx(): void {
    for (const el of this.fxNodes.values()) el.remove();
    this.fxNodes.clear();
    this.vfx = [];
    this.spawnedFx.clear();
  }

  private spawnVfx(f: FxItem): void {
    const kind = f.vfx ?? 'spark';
    const s = this.geom().s;
    const src = this.tilePoint(f.sx ?? f.x, f.sy ?? f.y);
    const dst = this.tilePoint(f.x, f.y);
    const bodyLift = (p: { persp: number }, factor = 0.58): number => 86 * p.persp * s * factor;
    const scale = s * 0.96 * (f.radius ? Math.max(0.82, Math.min(2.4, f.radius * 0.72)) : 1);
    const draw: FxDraw = {
      kind,
      color: f.color ?? '#ffe6a6',
      big: !!f.big,
      x1: src.x,
      y1: src.y - bodyLift(src, kind === 'cast' ? 0.35 : 0.55),
      x2: dst.x,
      y2: dst.y - bodyLift(dst, kind === 'cast' || kind === 'heal' || kind === 'shield' || kind === 'stun' ? 0.42 : 0.58),
      scale,
      seed: (f.id * 1.618) % 6.28,
    };
    this.vfx.push({ id: f.id, draw, t: 0, max: f.maxTtl });
  }

  private unitAtTile(x: number, y: number): UnitVis2D | null {
    const tx = Math.round(x);
    const ty = Math.round(y);
    for (const v of this.units) {
      const u = this.unitMap.get(v.id);
      if (u && u.alive && u.x === tx && u.y === ty) return v;
    }
    return null;
  }

  // -------------------------------------------------------------------------
  // Updates
  // -------------------------------------------------------------------------

  private lungeK(v: UnitVis2D): number {
    return Math.sin(clamp(v.lunge) * Math.PI);
  }

  private lungeOffsetX(v: UnitVis2D): number {
    const dist = (v.lungeKind === 'cast' ? 7 : 24) * this.geom().s * v.persp;
    return (v.team === 'ally' ? 1 : -1) * this.lungeK(v) * dist;
  }

  private lungeHop(v: UnitVis2D): number {
    return this.lungeK(v) * (v.lungeKind === 'cast' ? 4 : 10) * this.geom().s;
  }

  private updateVfx(dt: number): void {
    if (this.fxPaused) return;
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      const f = this.vfx[i];
      f.t += dt;
      if (f.t >= f.max) this.vfx.splice(i, 1);
    }
  }

  private updateUnits(dt: number): void {
    const t = this.time;
    const alive: UnitVis2D[] = [];
    const ease = Math.min(1, dt * 12);
    for (const v of this.units) {
      const u = this.unitMap.get(v.id);
      if (!u) continue;
      if (!u.alive || (this.battleStatus === 'lost' && v.team === 'ally')) {
        if (!v.deadPose) {
          v.deadPose = true;
          this.playAction(v, 'death', 0.85);
          v.bar.style.display = 'none';
          v.foot.style.display = 'none';
          v.bubble.classList.remove('show');
          v.bubbleUntil = 0;
        }
        v.lunge = 0;
        v.sepX += (0 - v.sepX) * Math.min(1, dt * 6);
        v.sepY += (0 - v.sepY) * Math.min(1, dt * 6);
        v.actionT = Math.min(1, v.actionT + dt / v.actionDur);
        continue;
      }
      if (this.battleStatus === 'won' && v.team === 'ally' && !v.victoryPose) {
        v.victoryPose = true;
        this.playAction(v, 'victory', 0.5);
        v.lunge = 0;
      }
      if ((u.poseSeq ?? 0) !== v.poseSeq) {
        v.poseSeq = u.poseSeq ?? 0;
        const pose = u.pose;
        if (pose === 'attack' || pose === 'cast' || pose === 'hit') {
          this.playAction(v, pose, pose === 'hit' ? 0.28 : pose === 'cast' ? 0.5 : 0.4);
          if (pose === 'attack' || pose === 'cast') {
            v.lunge = 1;
            v.lungeKind = pose;
            v.victoryPose = false;
          } else if (v.team === 'enemy') {
            this.focusId = v.id;
            this.focusUntil = t + 1.1;
          }
        }
      }

      const tp = this.tilePoint(u.x + v.jx, u.y + v.jy);
      const ox0 = v.px;
      const oy0 = v.py;
      v.px += (tp.x - v.px) * ease;
      v.py += (tp.y - v.py) * ease;
      v.persp += (tp.persp - v.persp) * ease;
      const speed = dt > 0 ? Math.hypot(v.px - ox0, v.py - oy0) / dt : 0;
      v.walk += (clamp(speed / 70) - v.walk) * Math.min(1, dt * 9);

      if (u.castFlash > v.castPrev + 0.05) {
        v.lunge = Math.max(v.lunge, 0.85);
        if (v.action === 'idle') v.lungeKind = 'cast';
      }
      v.castPrev = u.castFlash;
      if (v.lunge > 0) v.lunge = Math.max(0, v.lunge - dt * 5);

      if (v.action === 'death') {
        v.actionT = Math.min(1, v.actionT + dt / v.actionDur);
      } else if (v.action !== 'victory' && v.action !== 'idle') {
        v.actionT += dt / v.actionDur;
        if (v.actionT >= 1) {
          v.action = 'idle';
          v.actionT = 0;
        }
      }
      alive.push(v);
    }

    // Fan crowded units apart so sprites and plates stay readable in melee.
    const g = this.geom();
    const n = alive.length;
    const ox = new Array<number>(n).fill(0);
    const oy = new Array<number>(n).fill(0);
    const sz = alive.map((v) => this.unitHeight(v));
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const vi = alive[i];
          const vj = alive[j];
          const minX = (sz[i] + sz[j]) * 0.42;
          const minY = (sz[i] + sz[j]) * 0.5;
          const ddx = vi.px + ox[i] - (vj.px + ox[j]);
          const ddy = vi.py + oy[i] - (vj.py + oy[j]);
          const ax = Math.abs(ddx);
          const ay = Math.abs(ddy);
          if (ax >= minX || ay >= minY) continue;
          const pushY = (minY - ay) * 0.34;
          const dirY = ddy === 0 ? ((i + j) % 2 === 0 ? 1 : -1) : Math.sign(ddy);
          oy[i] += dirY * pushY;
          oy[j] -= dirY * pushY;
          // Push sideways harder: units fan out around the dais instead of stacking.
          const sameTeam = vi.team === vj.team;
          const pushX = (minX - ax) * (sameTeam ? 0.62 : 0.7);
          let dirX: number;
          if (!sameTeam) dirX = vi.team === 'ally' ? -1 : 1;
          else dirX = ddx === 0 ? (i % 2 === 0 ? -1 : 1) * (vi.team === 'ally' ? 1 : -1) : Math.sign(ddx);
          ox[i] += dirX * pushX;
          ox[j] -= dirX * pushX;
        }
      }
    }
    const kOff = 1 - Math.exp(-dt * 9);
    const laneSpan = g.laneBottom - g.laneTop;
    for (let i = 0; i < n; i++) {
      const v = alive[i];
      let tx = clamp(ox[i], -58 * g.s, 58 * g.s);
      let ty = clamp(oy[i], -44 * g.s, 44 * g.s);
      // Keep fanned-out units on the painted courtyard and inside the screen edges.
      if (v.py + ty < g.floorTop) ty = g.floorTop - v.py;
      if (v.py + ty > g.floorBottom) ty = g.floorBottom - v.py;
      const q = laneSpan > 0.01 ? clamp(((v.py + ty - g.laneTop) / laneSpan) * 2 - 1, -1, 1) : 0;
      const half = laneHalfAt(g, q);
      if (v.px + tx < g.cx - half) tx = g.cx - half - v.px;
      if (v.px + tx > g.cx + half) tx = g.cx + half - v.px;
      v.sepX += (tx - v.sepX) * kOff;
      v.sepY += (ty - v.sepY) * kOff;
    }

    // HP plates follow the fanned units; high-priority plates keep their spot.
    const placed: { el: HTMLDivElement; x: number; y: number; w: number; prio: number }[] = [];
    for (const v of alive) {
      const u = this.unitMap.get(v.id);
      if (!u) continue;
      const showName = !!u.hero || !!u.boss || (v.id === this.focusId && t < this.focusUntil);
      v.bar.classList.toggle('show-name', showName);
      if (v.bar.style.display === 'none') v.bar.style.display = '';
      const size = this.unitHeight(v);
      const bx = v.px + v.sepX + this.lungeOffsetX(v);
      const by = v.py + v.sepY - this.lungeHop(v) - size - 9 * g.s;
      placed.push({
        el: v.bar,
        x: bx,
        y: by,
        w: u.boss ? 96 : u.hero ? 68 : 60,
        prio: u.boss ? 4 : u.hero ? 3 : showName ? 2 : 1,
      });
    }
    placed.sort((a, b) => b.prio - a.prio || a.y - b.y);
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      for (let j = 0; j < i; j++) {
        const b = placed[j];
        const padX = (a.w + b.w) / 2 - 8;
        const padY = 19;
        if (Math.abs(a.x - b.x) < padX && Math.abs(a.y - b.y) < padY) {
          a.y = b.y - padY;
        }
      }
    }
    for (const p of placed) {
      p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }

    // Foot nameplates ("Lv.3 Elder Treant") and ally speech bubbles.
    const bubbles: { v: UnitVis2D; x: number; y: number }[] = [];
    for (const p of placed) {
      const v = alive.find((x) => x.bar === p.el);
      if (!v) continue;
      v.bar.classList.toggle('focused', v.id === this.focusId && t < this.focusUntil);
      const bx = v.px + v.sepX + this.lungeOffsetX(v);
      const gy = v.py + v.sepY + 7 * g.s;
      v.foot.style.transform = `translate3d(${bx.toFixed(1)}px, ${gy.toFixed(1)}px, 0) translate(-50%, 0)`;
      const show = v.team === 'ally' && t < v.bubbleUntil;
      v.bubble.classList.toggle('show', show);
      if (show) bubbles.push({ v, x: p.x, y: Math.max(p.y - 6, g.floorTop * 0.3 + 105) });
    }
    // Stack overlapping speech bubbles so each line stays readable.
    bubbles.sort((a, b) => a.y - b.y);
    const settled: { x: number; y: number }[] = [];
    for (const b of bubbles) {
      let y = b.y;
      for (let guard = 0; guard < 4; guard++) {
        const hit = settled.find((s) => Math.abs(s.x - b.x) < 76 && Math.abs(s.y - y) < 25);
        if (!hit) break;
        y = hit.y - 25;
      }
      y = Math.max(y, 116);
      settled.push({ x: b.x, y });
      b.v.bubble.style.transform = `translate3d(${b.x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }

  // -------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------

  private drawMotes(): void {
    const ctx = this.ctx;
    const g = this.geom();
    const col = this.th.ambient[0];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const seed = i * 12.9898;
      const sp = 0.25 + (i % 4) * 0.09;
      const x = ((Math.sin(seed) * 0.5 + 0.5) * this.w + Math.sin(this.time * sp + i) * 22 * g.s + this.w) % this.w;
      const prog = (this.time * sp * 0.12 + i * 0.137) % 1;
      const y = g.floorTop - 24 + prog * (g.floorBottom - g.floorTop + 20);
      const a = Math.sin(prog * Math.PI) * (0.34 + (i % 3) * 0.12);
      star4(ctx, x, y, (2.6 + (i % 3) * 1.3) * g.s, alpha(col, a));
    }
    ctx.restore();
  }

  private drawUnit(v: UnitVis2D): void {
    const ctx = this.ctx;
    const u = this.unitMap.get(v.id);
    const g = this.geom();
    const size = this.unitHeight(v);
    const gy = v.py + v.sepY;
    const dx = v.px + v.sepX + this.lungeOffsetX(v);
    const dy = gy - this.lungeHop(v);

    // Contact shadow and team ring on the arena floor.
    ctx.save();
    ctx.fillStyle = 'rgba(28, 36, 78, 0.24)';
    ctx.beginPath();
    ctx.ellipse(dx, gy + 3, size * (v.boss ? 0.31 : 0.24), size * (v.boss ? 0.095 : 0.075), 0, 0, Math.PI * 2);
    ctx.fill();
    const pulse = 0.72 + Math.sin(this.time * 3 + v.seed * 4) * 0.12;
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = v.team === 'ally' ? '#ffd36b' : v.boss ? '#ffb35c' : '#ff8a9c';
    ctx.lineWidth = (v.boss ? 3.2 : 2.2) * g.s;
    ctx.beginPath();
    ctx.ellipse(dx, gy + 2, size * (v.boss ? 0.33 : 0.255), size * (v.boss ? 0.11 : 0.088), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = v.team === 'ally' ? 'rgba(255, 214, 120, 0.2)' : 'rgba(255, 122, 142, 0.14)';
    ctx.fill();
    ctx.restore();

    const isCasting = v.action === 'cast' ? Math.sin(clamp(v.actionT * 1.5) * Math.PI) : 0;
    if (v.hero || isCasting > 0.05) {
      const gy = dy - size * 0.48;
      const gr = size * (0.62 + isCasting * 0.14);
      const gg = ctx.createRadialGradient(dx, gy, 2, dx, gy, gr);
      gg.addColorStop(0, `rgba(255, 240, 180, ${(v.hero ? 0.28 : 0.12) + isCasting * 0.34})`);
      gg.addColorStop(1, 'rgba(255, 240, 180, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(dx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawSprite(ctx, v.spec, {
      x: dx,
      y: dy,
      size,
      t: this.time,
      seed: v.seed,
      flip: v.flip,
      walk: v.walk,
      action: v.action,
      actionT: v.actionT,
      shadow: false,
      glow: isCasting,
    });

    if (u && v.action !== 'death' && v.action !== 'victory') {
      if (u.hitFlash > 0.02) {
        const a = Math.min(1, u.hitFlash * 4.5);
        star4(ctx, dx, dy - size * 0.56, size * 0.2 * a + 2, `rgba(255,255,255,${a * 0.9})`);
        star4(ctx, dx, dy - size * 0.56, size * 0.36 * a + 2, `rgba(255,128,108,${a * 0.55})`);
      }
      if (u.stun > 0) {
        for (let i = 0; i < 3; i++) {
          const a = this.time * 4 + (i / 3) * Math.PI * 2;
          star4(ctx, dx + Math.cos(a) * size * 0.26, dy - size * 1.02 + Math.sin(a) * size * 0.07, 5.5 * g.s, '#ffe17a');
        }
      }
    }
  }

  /** Painted arena courtyard, scaled to cover the canvas (same rect the feet geometry uses). */
  private drawArenaImage(img: HTMLImageElement): void {
    const ctx = this.ctx;
    const r = arenaPaintedRect(this.w, this.h, this.regionId || 'verdantglade', { top: this.hudTop, bottom: this.hudBottom });
    ctx.save();
    ctx.drawImage(img, r.x, r.y, r.w, r.h);
    // Warm pooled sunlight across the courtyard.
    const glow = ctx.createRadialGradient(this.w * 0.5, this.h * 0.26, 10, this.w * 0.5, this.h * 0.26, this.h * 0.56);
    glow.addColorStop(0, 'rgba(255,248,220,0.2)');
    glow.addColorStop(0.6, 'rgba(255,248,220,0.05)');
    glow.addColorStop(1, 'rgba(255,248,220,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.w, this.h);
    // Top and bottom ink gradients keep the HUD readable over the art.
    const topG = ctx.createLinearGradient(0, 0, 0, this.h * 0.2);
    topG.addColorStop(0, 'rgba(12, 20, 46, 0.42)');
    topG.addColorStop(1, 'rgba(12, 20, 46, 0)');
    ctx.fillStyle = topG;
    ctx.fillRect(0, 0, this.w, this.h * 0.2);
    const botG = ctx.createLinearGradient(0, this.h * 0.78, 0, this.h);
    botG.addColorStop(0, 'rgba(10, 16, 38, 0)');
    botG.addColorStop(1, 'rgba(10, 16, 38, 0.62)');
    ctx.fillStyle = botG;
    ctx.fillRect(0, this.h * 0.78, this.w, this.h * 0.22);
    ctx.restore();
  }

  private draw(): void {
    const ctx = this.ctx;
    const g = this.geom();
    const rid = this.regionId || 'verdantglade';
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    const arena = this.paintedArena();
    if (arena) {
      this.drawArenaImage(arena);
    } else {
      drawArenaBackdrop(ctx, this.w, this.h, this.th, rid, this.time);
      drawArenaFloor(ctx, this.w, this.h, this.th, rid, this.time);
    }
    this.drawMotes();
    const list = this.units.slice().sort((a, b) => a.py + a.sepY - (b.py + b.sepY));
    for (const v of list) this.drawUnit(v);
    for (const f of this.vfx) drawVfx2D(ctx, f.draw, clamp(f.t / f.max), this.time);
    // Soft shade along the front edge.
    const top = g.floorBottom - 40 * g.s;
    const veil = ctx.createLinearGradient(0, top, 0, this.h);
    veil.addColorStop(0, 'rgba(20, 26, 66, 0)');
    veil.addColorStop(1, 'rgba(20, 26, 66, 0.2)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, top, this.w, this.h - top + 2);
  }

  // -------------------------------------------------------------------------
  // Loop and sizing
  // -------------------------------------------------------------------------

  private loop = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    // Hold the first frame until the painted sprites and arena are decoded (see ensureSprites).
    if (!this.gate.ready) {
      this.raf = requestAnimationFrame(this.loop);
      return;
    }
    if (!this.layoutReady) {
      this.layoutReady = true;
      this.snapUnits();
    }
    this.time += dt;
    this.updateVfx(dt);
    this.updateUnits(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  private resize(): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.measureHud();
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    // Pixel-cached FX were placed for the old size; rebuild them on the next sync.
    this.clearFx();
  }
}

function alpha(hex: string, a: number): string {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return `rgba(255, 238, 190, ${clamp(a)})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${clamp(a)})`;
}
