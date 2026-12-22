import { COMPANION_MAP } from '../game/companions';
import { bfsAdjacent, bfsPath, inMap, isWalkable, spawnMobForStage, tileChar } from '../game/engine';
import { actions, getGameState } from '../game/store';
import { MAP_H, MAP_W, REGION_MAP, REGION_ORDER } from '../game/world';
import type { RegionDef } from '../game/types';
import { avatarLookKey, normalizeAvatar } from './looks';
import { buildGroundLayer, drawBackdrop, drawTileFx, gridAt, tRand, TILE, tileAtWorld, WORLD_H, WORLD_W, WORLD_X, WORLD_Y } from './worldArt';
import { drawChest, drawDig, drawFogPuff, drawPortal, drawStatue } from './worldPois';
import { borderProps, drawLandmark, drawTileProp } from './worldProps';
import { drawSprite, preloadSprites, SpriteGate, spriteLoadKey, type SpriteSpec } from './sprite2d';
import { theme2d, type Theme2D } from './theme2d';
import { star4 } from './draw';

type Step = { x: number; y: number };
type After = { type: 'spawn'; idx: number } | { type: 'boss' } | null;

const WALK_TIME = 0.19;
const HERO_SIZE = 88;
const COMP_SIZE = 68;
const TRAIL_STEP = 6;
const TRAIL_LEN = 46;
const FOG_FADE = 0.7;
const PROP_SCALE = 0.94;
/** Slightly closer than cover so the camera can follow the hero while the padded map fills the screen. */
const FOLLOW_FILL = 1.28;
/** World-space headroom above the hero's feet, including a small HUD gap. */
const HERO_HEAD_CLEAR = HERO_SIZE * 1.18 + 10;
/** Formation offsets (world px) so companions flank the hero without covering nearby pickups. */
const COMP_OFFSETS: [number, number][] = [
  [-46, 26],
  [28, 44],
];

interface Poi {
  kind: 'chest' | 'dig' | 'statue' | 'companion' | 'portal';
  key: string;
  x: number;
  y: number;
  pop: number;
  shown: boolean;
}

interface EnemyVis {
  idx: number;
  x: number;
  y: number;
  spec: SpriteSpec;
  pop: number;
  shown: boolean;
}

interface PropVis {
  x: number;
  y: number;
  ch: string;
}

interface FogFade {
  x: number;
  y: number;
  t: number;
  seed: number;
}

interface Particle {
  x: number;
  y: number;
  vy: number;
  vx: number;
  ph: number;
  size: number;
}

interface CompState {
  x: number;
  y: number;
  flip: number;
  walk: number;
}

export class WorldView2D {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private raf = 0;
  private ro: ResizeObserver;
  private disposed = false;
  private time = 0;
  private last = 0;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private zoom = 0.9;
  private hudTop = 210;
  private groundLayer: HTMLCanvasElement | null = null;

  private regionId = '';
  private region!: RegionDef;
  private th!: Theme2D;
  private revealed: boolean[] = [];
  private revealKey = '';
  private prevRevealed: boolean[] | null = null;
  private fogFades: FogFade[] = [];
  private props: PropVis[] = [];
  private enemies: EnemyVis[] = [];
  private bossEnemy: EnemyVis | null = null;
  private pois: Poi[] = [];
  private particles: Particle[] = [];

  private heroSpec: SpriteSpec | null = null;
  private heroKey = '';
  private partySpecs: SpriteSpec[] = [];
  private partyKey = '';
  private gate: SpriteGate;

  private heroPos = { x: 0, y: 0 };
  private heroTile: Step = { x: -99, y: -99 };
  private heroFacing = 1;
  private walking = false;
  private walkT = 0;
  private stepTarget: Step | null = null;
  private fromPos = { x: 0, y: 0 };
  private path: Step[] = [];
  private after: After = null;
  private trail: Step[] = [];
  private comps: CompState[] = [];

  private cam = { x: 0, y: 0 };
  private pan = { x: 0, y: 0 };
  private panTarget = { x: 0, y: 0 };
  private snapCam = true;

  private modalOpen = false;
  private input = { x: 0, y: 0 };
  private pointer: { id: number; x: number; y: number; lx: number; ly: number; moved: boolean } | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'world2d-canvas';
    container.appendChild(this.canvas);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas is not supported in this browser.');
    this.ctx = ctx;
    // Stay hidden until the painted sprites for this region are decoded, so the code-drawn fallback never shows.
    this.gate = new SpriteGate(container);

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);

    const el = this.canvas;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointercancel', this.onPointerCancel);

    this.sync();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  sync(): void {
    const st = getGameState();
    const p = st.player;
    if (!p) return;
    const rid = p.currentRegion;
    if (rid !== this.regionId && REGION_MAP[rid]) this.buildRegion(rid);
    const prog = p.regions[rid];
    if (!prog) return;

    this.modalOpen = !!(st.dialogue || st.welcome || st.recruit || st.regionClear || st.gachaReveal || st.helpOpen || st.resetConfirm);

    const avatar = normalizeAvatar(p.avatar);
    const heroKey = `${p.cls}:${avatarLookKey(avatar)}`;
    if (!this.heroSpec || this.heroKey !== heroKey) {
      this.heroKey = heroKey;
      this.heroSpec = { kind: 'hero', cls: p.cls, avatar };
    }
    const partyKey = p.party.join(',');
    if (partyKey !== this.partyKey) {
      this.partyKey = partyKey;
      this.partySpecs = p.party.filter((id) => !!COMPANION_MAP[id]).map((id) => ({ kind: 'companion', id }));
      this.resetTrail();
    }

    if (!this.walking && this.path.length === 0 && (prog.pos.x !== this.heroTile.x || prog.pos.y !== this.heroTile.y)) {
      this.teleportHero(prog.pos.x, prog.pos.y);
    }

    this.syncFog(prog.revealed);
    this.syncPois(prog.revealed, prog.collected, prog.bossDefeated);
    this.syncEnemies(prog.revealed, prog.spawnsDeadUntil, prog.bossDefeated);
    this.ensureSprites();
  }

  /** Preload the hero, party, region companion and stage mob sprites before the region's first frame. */
  private ensureSprites(): void {
    if (!this.region) return;
    const specs: SpriteSpec[] = [];
    if (this.heroSpec) specs.push(this.heroSpec);
    specs.push(...this.partySpecs);
    specs.push({ kind: 'companion', id: this.region.companion.id });
    for (const e of this.enemies) specs.push(e.spec);
    if (this.bossEnemy) specs.push(this.bossEnemy.spec);
    this.gate.hold(spriteLoadKey(specs), () => preloadSprites(specs));
  }

  setInput(x: number, y: number): void {
    this.input.x = x;
    this.input.y = y;
  }

  resetCamera(): void {
    this.panTarget.x = 0;
    this.panTarget.y = 0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.gate.dispose();
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    const el = this.canvas;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointercancel', this.onPointerCancel);
    el.remove();
  }

  // -------------------------------------------------------------------------
  // Region setup + state sync
  // -------------------------------------------------------------------------

  private buildRegion(rid: string): void {
    this.regionId = rid;
    this.region = REGION_MAP[rid];
    this.th = theme2d(rid);
    this.groundLayer = buildGroundLayer(rid, this.region.map);
    this.measureHud();
    this.props = [];
    this.enemies = [];
    this.bossEnemy = null;
    this.pois = [];
    this.fogFades = [];
    this.revealed = [];
    this.revealKey = '';
    this.prevRevealed = null;
    this.path = [];
    this.after = null;
    this.walking = false;

    const r = this.region;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const ch = r.map[y][x];
        if (ch === 't' || ch === '^' || ch === 'r' || ch === 'k' || ch === 'x') this.props.push({ x, y, ch });
      }
    }
    this.props.push(...borderProps(rid));
    r.treasures.forEach(([x, y], i) => this.pois.push({ kind: 'chest', key: `t${i}`, x, y, pop: 0, shown: false }));
    r.digs.forEach(([x, y], i) => this.pois.push({ kind: 'dig', key: `d${i}`, x, y, pop: 0, shown: false }));
    this.pois.push({ kind: 'statue', key: 'statue', x: r.statue[0], y: r.statue[1], pop: 1, shown: false });
    this.pois.push({ kind: 'companion', key: 'companion', x: r.companion.pos[0], y: r.companion.pos[1], pop: 0, shown: false });
    this.pois.push({ kind: 'portal', key: 'portal', x: r.bossPos[0], y: r.bossPos[1], pop: 1, shown: false });

    r.spawns.forEach((sp, i) => {
      const mob = spawnMobForStage(r, sp.stage);
      this.enemies.push({
        idx: i,
        x: sp.pos[0],
        y: sp.pos[1],
        spec: { kind: 'mob', icon: mob.icon, color: mob.color },
        pop: 0,
        shown: false,
      });
    });
    this.bossEnemy = {
      idx: -1,
      x: r.bossPos[0],
      y: r.bossPos[1],
      spec: { kind: 'mob', icon: r.boss.icon, color: r.boss.color, boss: true },
      pop: 0,
      shown: false,
    };

    // Ambient particles.
    this.particles = [];
    for (let i = 0; i < 34; i++) {
      this.particles.push({
        x: tRand(i, 1, 41),
        y: tRand(i, 2, 42),
        vy: 0.008 + tRand(i, 3, 43) * 0.02,
        vx: (tRand(i, 4, 44) - 0.5) * 0.02,
        ph: tRand(i, 5, 45) * 6.28,
        size: 1.6 + tRand(i, 6, 46) * 2.6,
      });
    }

    const prog = getGameState().player?.regions[rid];
    const start = prog ? [prog.pos.x, prog.pos.y] : r.entry;
    this.snapCam = true;
    this.teleportHero(start[0], start[1]);
  }

  private syncFog(revealed: boolean[]): void {
    const key = revealed.map((v) => (v ? '1' : '0')).join('');
    if (key === this.revealKey) return;
    this.revealKey = key;
    if (this.prevRevealed) {
      for (let i = 0; i < revealed.length; i++) {
        if (revealed[i] && !this.prevRevealed[i]) {
          const x = i % MAP_W;
          const y = Math.floor(i / MAP_W);
          this.fogFades.push({ x, y, t: 0, seed: tRand(x, y, 51) });
        }
      }
    }
    this.prevRevealed = revealed.slice();
    this.revealed = revealed.slice();
  }

  private syncPois(revealed: boolean[], collected: Record<string, boolean>, bossDefeated: boolean): void {
    for (const poi of this.pois) {
      const rev = !!revealed[poi.y * MAP_W + poi.x];
      let show: boolean;
      if (poi.kind === 'statue') show = rev;
      else if (poi.kind === 'portal') show = rev && bossDefeated;
      else show = rev && !collected[poi.key];
      if (show && !poi.shown) {
        poi.shown = true;
        poi.pop = poi.kind === 'statue' || poi.kind === 'portal' ? 1 : 0;
      } else if (!show) {
        poi.shown = false;
      }
    }
  }

  private syncEnemies(revealed: boolean[], spawnsDeadUntil: number[], bossDefeated: boolean): void {
    const now = Date.now();
    const upd = (e: EnemyVis, alive: boolean): void => {
      const show = alive && !!revealed[e.y * MAP_W + e.x];
      if (show && !e.shown) e.pop = 0;
      e.shown = show;
    };
    for (const e of this.enemies) upd(e, now >= (spawnsDeadUntil[e.idx] ?? 0));
    if (this.bossEnemy) upd(this.bossEnemy, !bossDefeated);
  }

  // -------------------------------------------------------------------------
  // Movement
  // -------------------------------------------------------------------------

  private heroWorld(): Step {
    return gridAt(this.heroPos.x, this.heroPos.y);
  }

  private resetTrail(): void {
    const hw = this.heroWorld();
    this.trail = Array.from({ length: TRAIL_LEN }, (_, i) => ({ x: hw.x - this.heroFacing * i * TRAIL_STEP * 0.7, y: hw.y + i * TRAIL_STEP * 0.8 }));
    this.comps = this.partySpecs.map((_, i) => {
      const off = COMP_OFFSETS[i % COMP_OFFSETS.length];
      return { x: hw.x + off[0], y: hw.y + off[1], flip: this.heroFacing, walk: 0 };
    });
  }

  private teleportHero(x: number, y: number): void {
    this.heroTile = { x, y };
    this.heroPos = { x, y };
    this.walking = false;
    this.stepTarget = null;
    this.path = [];
    this.after = null;
    const hw = this.heroWorld();
    if (this.snapCam) {
      const c = this.clampCamera(hw.x, hw.y);
      this.cam.x = c.x;
      this.cam.y = c.y;
      this.pan.x = 0;
      this.pan.y = 0;
      this.panTarget.x = 0;
      this.panTarget.y = 0;
      this.snapCam = false;
    }
    this.resetTrail();
  }

  private blockedSet(now: number): Set<string> {
    const blocked = new Set<string>();
    const p = getGameState().player;
    const prog = p?.regions[this.regionId];
    if (!prog) return blocked;
    this.region.spawns.forEach((sp, i) => {
      if (now >= (prog.spawnsDeadUntil[i] ?? 0)) blocked.add(`${sp.pos[0]},${sp.pos[1]}`);
    });
    if (!prog.bossDefeated) blocked.add(`${this.region.bossPos[0]},${this.region.bossPos[1]}`);
    return blocked;
  }

  private runAfter(): void {
    const a = this.after;
    this.after = null;
    if (!a) return;
    const rid = this.regionId;
    if (a.type === 'boss') actions.startBattle(rid, 5, { fromWorld: true });
    else actions.startBattle(rid, this.region.spawns[a.idx].stage, { spawnIdx: a.idx, fromWorld: true });
  }

  private immediateModal(): boolean {
    const st = getGameState();
    return !!(st.dialogue || st.welcome || st.recruit || st.regionClear || st.gachaReveal);
  }

  private clickTile(x: number, y: number): void {
    if (this.modalOpen) return;
    const p = getGameState().player;
    if (!p) return;
    const prog = p.regions[this.regionId];
    if (!prog) return;
    const now = Date.now();
    const origin = this.walking && this.stepTarget ? this.stepTarget : this.heroTile;
    const from = { x: origin.x, y: origin.y };
    const blocked = this.blockedSet(now);
    const spawnIdx = this.region.spawns.findIndex(
      (sp, i) => sp.pos[0] === x && sp.pos[1] === y && now >= (prog.spawnsDeadUntil[i] ?? 0),
    );
    const isBoss = !prog.bossDefeated && this.region.bossPos[0] === x && this.region.bossPos[1] === y;

    if (spawnIdx >= 0 || isBoss) {
      const route = bfsAdjacent(this.region, from, { x, y }, blocked);
      if (route === null) {
        actions.addToast('No path to that foe.', 'info', 'red');
        return;
      }
      this.after = isBoss ? { type: 'boss' } : { type: 'spawn', idx: spawnIdx };
      this.path = route;
      if (route.length === 0 && !this.walking && !this.modalOpen) this.runAfter();
      return;
    }

    if (!inMap(x, y) || !isWalkable(tileChar(this.region, x, y)) || blocked.has(`${x},${y}`)) return;
    const route = bfsPath(this.region, from, { x, y }, blocked);
    if (!route) {
      actions.addToast('No path there.', 'info', 'red');
      return;
    }
    if (route.length === 0) return;
    this.after = null;
    this.path = route;
  }

  private tryHeldStep(): void {
    if (this.modalOpen || this.after || this.walking) return;
    const v = this.input;
    if (Math.abs(v.x) < 0.2 && Math.abs(v.y) < 0.2) return;
    // Pick the grid neighbor whose top-down direction best matches the hidden WASD input.
    const cands: { dx: number; dy: number; sx: number; sy: number }[] = [
      { dx: 1, dy: 0, sx: 1, sy: 0 },
      { dx: -1, dy: 0, sx: -1, sy: 0 },
      { dx: 0, dy: 1, sx: 0, sy: 1 },
      { dx: 0, dy: -1, sx: 0, sy: -1 },
    ];
    let best: (typeof cands)[number] | null = null;
    let bestDot = 0.3;
    for (const c of cands) {
      const len = Math.hypot(c.sx, c.sy);
      const dot = (c.sx / len) * v.x + (c.sy / len) * v.y;
      if (dot > bestDot) {
        bestDot = dot;
        best = c;
      }
    }
    if (!best) return;
    const nx = this.heroTile.x + best.dx;
    const ny = this.heroTile.y + best.dy;
    if (!inMap(nx, ny)) return;
    const p = getGameState().player;
    if (!p) return;
    const prog = p.regions[this.regionId];
    if (!prog) return;
    const now = Date.now();
    const spawnIdx = this.region.spawns.findIndex(
      (sp, i) => sp.pos[0] === nx && sp.pos[1] === ny && now >= (prog.spawnsDeadUntil[i] ?? 0),
    );
    const isBoss = !prog.bossDefeated && this.region.bossPos[0] === nx && this.region.bossPos[1] === ny;
    if (spawnIdx >= 0 || isBoss) {
      this.after = isBoss ? { type: 'boss' } : { type: 'spawn', idx: spawnIdx };
      this.path = [];
      this.runAfter();
      return;
    }
    if (!isWalkable(tileChar(this.region, nx, ny))) return;
    this.path = [{ x: nx, y: ny }];
  }

  private updateWalk(dt: number): void {
    if (!this.walking) {
      if (this.path.length > 0) {
        if (this.modalOpen) return;
        const next = this.path.shift()!;
        this.stepTarget = next;
        this.fromPos = { x: this.heroPos.x, y: this.heroPos.y };
        this.walking = true;
        this.walkT = 0;
        const dxScreen = next.x - this.fromPos.x;
        if (Math.abs(dxScreen) > 0.01) this.heroFacing = dxScreen > 0 ? 1 : -1;
      } else if (this.after) {
        if (!this.modalOpen) this.runAfter();
      } else {
        this.tryHeldStep();
      }
      return;
    }

    const target = this.stepTarget!;
    this.walkT += dt / WALK_TIME;
    const t = Math.min(1, this.walkT);
    const e = t * t * (3 - 2 * t);
    this.heroPos.x = this.fromPos.x + (target.x - this.fromPos.x) * e;
    this.heroPos.y = this.fromPos.y + (target.y - this.fromPos.y) * e;
    if (t >= 1) {
      this.walking = false;
      this.heroTile = { x: target.x, y: target.y };
      this.heroPos = { x: target.x, y: target.y };
      this.stepTarget = null;
      actions.worldStep(this.regionId, target.x, target.y);
      if (this.path.length === 0 && this.after && !this.immediateModal()) this.runAfter();
    }
  }

  /** Keep a follower soft-anchored inside the painted map. */
  private keepNearMap(tx: number, ty: number): Step {
    const m = 28;
    return {
      x: Math.max(m, Math.min(MAP_W * TILE - m, tx)),
      y: Math.max(m, Math.min(MAP_H * TILE - m, ty)),
    };
  }

  private updateFollowers(dt: number): void {
    const hw = this.heroWorld();
    const head = this.trail[0];
    if (!head || Math.hypot(hw.x - head.x, hw.y - head.y) > TRAIL_STEP * 0.7) {
      this.trail.unshift({ x: hw.x, y: hw.y });
      if (this.trail.length > TRAIL_LEN) this.trail.pop();
    }
    for (let i = 0; i < this.comps.length; i++) {
      const c = this.comps[i];
      const off = COMP_OFFSETS[i % COMP_OFFSETS.length];
      const bob = Math.sin(this.time * 2.1 + i * 1.7) * 2;
      const safe = this.keepNearMap(hw.x + off[0], hw.y + off[1] + bob);
      const tx = safe.x;
      const ty = safe.y;
      const dx = tx - c.x;
      const dy = ty - c.y;
      const dist = Math.hypot(dx, dy);
      const k = 1 - Math.exp(-dt * 8);
      c.x += dx * k;
      c.y += dy * k;
      c.walk += (Math.min(1, dist / 9) - c.walk) * Math.min(1, dt * 10);
      if (dx > 2) c.flip = 1;
      else if (dx < -2) c.flip = -1;
      else if (Math.abs(dx) < 0.6) c.flip = this.heroFacing;
    }
  }

  // -------------------------------------------------------------------------
  // Camera + frame update
  // -------------------------------------------------------------------------

  /** Measure where the top HUD ends so the hero sits in the open map area below it. */
  private measureHud(): void {
    const shell = this.container.closest('.world3d');
    if (!shell) return;
    const self = this.container.getBoundingClientRect();
    const pips = shell.querySelector<HTMLElement>('.world3d-pips');
    if (!pips) return;
    const bottom = pips.getBoundingClientRect().bottom - self.top;
    if (bottom > 0) this.hudTop = Math.round(bottom) + 8;
  }

  private viewCY(): number {
    // Keep the whole hero sprite below the top HUD, even on short phones.
    const safeTop = this.hudTop + HERO_HEAD_CLEAR * this.zoom;
    const lo = Math.max(this.h * 0.52, safeTop);
    const hi = Math.max(lo, Math.min(this.h * 0.78, this.h - 52));
    const focus = (this.hudTop + this.h) / 2;
    return Math.min(hi, Math.max(lo, focus));
  }

  /** Clamp a camera target so the padded painted world always fills the canvas. */
  private clampCamera(x: number, y: number): Step {
    const cy = this.viewCY();
    const halfW = this.w / (2 * this.zoom);
    const topH = cy / this.zoom;
    const botH = (this.h - cy) / this.zoom;
    const minX = WORLD_X + halfW;
    const maxX = WORLD_X + WORLD_W - halfW;
    const minY = WORLD_Y + topH;
    const maxY = WORLD_Y + WORLD_H - botH;
    return {
      x: maxX >= minX ? Math.max(minX, Math.min(maxX, x)) : (minX + maxX) / 2,
      y: maxY >= minY ? Math.max(minY, Math.min(maxY, y)) : (minY + maxY) / 2,
    };
  }

  private worldToScreen(wx: number, wy: number): Step {
    return {
      x: this.w / 2 + (wx - this.cam.x) * this.zoom,
      y: this.viewCY() + (wy - this.cam.y) * this.zoom,
    };
  }

  private screenToWorld(sx: number, sy: number): Step {
    return {
      x: this.cam.x + (sx - this.w / 2) / this.zoom,
      y: this.cam.y + (sy - this.viewCY()) / this.zoom,
    };
  }

  private updateCamera(dt: number): void {
    if (this.walking) {
      const decay = Math.exp(-dt * 1.4);
      this.panTarget.x *= decay;
      this.panTarget.y *= decay;
    }
    const kp = 1 - Math.exp(-dt * 12);
    this.pan.x += (this.panTarget.x - this.pan.x) * kp;
    this.pan.y += (this.panTarget.y - this.pan.y) * kp;
    const hw = this.heroWorld();
    const target = this.clampCamera(hw.x + this.pan.x, hw.y + this.pan.y);
    const k = 1 - Math.exp(-dt * 6.5);
    this.cam.x += (target.x - this.cam.x) * k;
    this.cam.y += (target.y - this.cam.y) * k;
  }

  private update(dt: number): void {
    this.time += dt;
    this.updateWalk(dt);
    this.updateFollowers(dt);
    this.updateCamera(dt);
    for (const poi of this.pois) {
      if (poi.shown && poi.pop < 1) poi.pop = Math.min(1, poi.pop + dt / 0.32);
    }
    const bump = (e: EnemyVis | null): void => {
      if (e && e.shown && e.pop < 1) e.pop = Math.min(1, e.pop + dt / 0.3);
    };
    for (const e of this.enemies) bump(e);
    bump(this.bossEnemy);
    for (let i = this.fogFades.length - 1; i >= 0; i--) {
      this.fogFades[i].t += dt;
      if (this.fogFades[i].t >= FOG_FADE) this.fogFades.splice(i, 1);
    }
    for (const p of this.particles) {
      p.y -= p.vy * dt;
      p.x += p.vx * dt + Math.sin(this.time * 0.5 + p.ph) * 0.0002;
      if (p.y < -0.05) p.y += 1.1;
      if (p.x < -0.05) p.x += 1.1;
      if (p.x > 1.05) p.x -= 1.1;
    }
  }

  // -------------------------------------------------------------------------
  // Frame renderer
  // -------------------------------------------------------------------------

  private draw(): void {
    const { ctx, w, h, dpr, th } = this;
    if (!w || !h || !this.region) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    drawBackdrop(ctx, w, h, this.regionId, this.time);

    ctx.save();
    ctx.translate(w / 2, this.viewCY());
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    if (this.groundLayer) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.groundLayer, WORLD_X, WORLD_Y, WORLD_W, WORLD_H);
      ctx.restore();
    }
    this.drawTileFx();
    drawLandmark(ctx, this.regionId, th, this.time);

    // Depth-sorted props, pickups, foes and party on the top-down painted map.
    const items: { y: number; z: number; draw: () => void }[] = [];
    for (const pr of this.props) {
      const inside = pr.x >= 0 && pr.x < MAP_W && pr.y >= 0 && pr.y < MAP_H;
      const rev = inside ? !!this.revealed[pr.y * MAP_W + pr.x] : true;
      const p = gridAt(pr.x, pr.y);
      items.push({
        y: p.y + 8,
        z: 0,
        draw: () => {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.scale(PROP_SCALE, PROP_SCALE);
          ctx.translate(-p.x, -p.y);
          // Unrevealed scenery sits under the fog bank until the tile is found.
          if (!rev) ctx.globalAlpha = 0.55;
          drawTileProp(ctx, this.regionId, th, pr.ch, pr.x, pr.y, this.time);
          ctx.restore();
        },
      });
    }
    for (const poi of this.pois) {
      if (!poi.shown) continue;
      const p = gridAt(poi.x, poi.y);
      items.push({ y: p.y, z: 1, draw: () => this.drawPoi(poi, p) });
    }
    for (const e of this.enemies) {
      if (!e.shown) continue;
      const p = gridAt(e.x, e.y);
      items.push({ y: p.y, z: 2, draw: () => this.drawEnemy(e, p, false) });
    }
    if (this.bossEnemy?.shown) {
      const be = this.bossEnemy;
      const p = gridAt(be.x, be.y);
      items.push({ y: p.y, z: 2, draw: () => this.drawEnemy(be, p, true) });
    }
    for (let i = 0; i < this.comps.length; i++) {
      const c = this.comps[i];
      const spec = this.partySpecs[i];
      if (!spec) continue;
      items.push({
        y: c.y,
        z: 3,
        draw: () =>
          drawSprite(ctx, spec, {
            x: c.x,
            y: c.y + 1,
            size: COMP_SIZE,
            t: this.time,
            seed: 1.2 + i * 1.7,
            flip: c.flip < 0,
            walk: c.walk,
          }),
      });
    }
    const hw = this.heroWorld();
    items.push({ y: hw.y + 0.02, z: 4, draw: () => this.drawHero(hw) });
    items.sort((a, b) => a.y - b.y || a.z - b.z);
    for (const it of items) it.draw();

    this.drawWorldLabels();
    this.drawFog();
    ctx.restore();

    this.drawAmbient();
  }

  /** Labels are UI: draw them above the depth-sorted scenery so props cannot hide them. */
  private drawWorldLabels(): void {
    if (!this.portalHasNextRegion()) return;
    for (const poi of this.pois) {
      if (!poi.shown || poi.kind !== 'portal') continue;
      const p = gridAt(poi.x, poi.y);
      this.pill('Next Region', p.x, p.y + 26, 'violet');
    }
  }

  /** Live sparkle, ripple and cloud layer over the visible water, lava and cloud tiles. */
  private drawTileFx(): void {
    const left = this.cam.x - this.w / (2 * this.zoom) - TILE;
    const right = this.cam.x + this.w / (2 * this.zoom) + TILE;
    const cy = this.viewCY();
    const top = this.cam.y - cy / this.zoom - TILE;
    const bottom = this.cam.y + (this.h - cy) / this.zoom + TILE;
    const x0 = Math.max(0, Math.floor(left / TILE));
    const x1 = Math.min(MAP_W - 1, Math.floor(right / TILE));
    const y0 = Math.max(0, Math.floor(top / TILE));
    const y1 = Math.min(MAP_H - 1, Math.floor(bottom / TILE));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const ch = this.region.map[y]?.[x];
        if (ch) drawTileFx(this.ctx, this.regionId, x, y, ch, this.time);
      }
    }
  }

  private drawHero(hw: Step): void {
    if (!this.heroSpec) return;
    drawSprite(this.ctx, this.heroSpec, {
      x: hw.x,
      y: hw.y + 2,
      size: HERO_SIZE,
      t: this.time,
      seed: 0.4,
      flip: this.heroFacing < 0,
      walk: this.walking ? 1 : 0,
    });
  }

  // -------------------------------------------------------------------------
  // World objects
  // -------------------------------------------------------------------------

  private easeBack(k: number): number {
    const c = 1.7;
    const t = k - 1;
    return 1 + (c + 1) * t * t * t + c * t * t;
  }

  private pill(text: string, x: number, y: number, tone: 'gold' | 'pink' | 'violet'): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '800 11.5px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 18;
    const h = 20;
    ctx.fillStyle = tone === 'gold' ? 'rgba(64,42,28,0.86)' : tone === 'pink' ? 'rgba(104,40,74,0.86)' : 'rgba(40,36,92,0.86)';
    ctx.strokeStyle = tone === 'gold' ? 'rgba(255,224,150,0.85)' : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tone === 'gold' ? '#ffe6a6' : tone === 'pink' ? '#ffd9e8' : '#eae4ff';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  private drawPoi(poi: Poi, p: Step): void {
    const ctx = this.ctx;
    const pop = poi.pop >= 1 ? 1 : Math.max(0.05, this.easeBack(Math.max(0, poi.pop)));
    ctx.save();
    ctx.translate(p.x, p.y);
    if (poi.kind === 'companion') {
      ctx.save();
      ctx.scale(pop, pop);
      drawSprite(ctx, { kind: 'companion', id: this.region.companion.id }, { x: 0, y: 3, size: COMP_SIZE + 4, t: this.time, seed: 2.3 });
      const by = -COMP_SIZE - 10 + Math.sin(this.time * 2.6) * 4;
      ctx.fillStyle = '#fffaf0';
      ctx.strokeStyle = '#3a2747';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.roundRect(-12, by - 12, 24, 24, 9);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, by + 11);
      ctx.lineTo(0, by + 20);
      ctx.lineTo(5, by + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(-3.5, by + 9, 8, 4);
      ctx.fillStyle = '#e58a22';
      ctx.font = '900 16px Nunito, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, by + 1);
      const def = COMPANION_MAP[this.region.companion.id];
      if (def) this.pill(def.name, 0, 22, 'pink');
      ctx.restore();
    } else {
      ctx.save();
      ctx.scale(pop, pop);
      if (poi.kind === 'chest') drawChest(ctx, this.time, poi.x * 1.3 + poi.y);
      else if (poi.kind === 'dig') drawDig(ctx, this.time, poi.x * 0.7 + poi.y * 1.1);
      else if (poi.kind === 'statue') {
        const prog = getGameState().player?.regions[this.regionId];
        drawStatue(ctx, !!prog?.collected.statue, this.time);
      } else if (poi.kind === 'portal') {
        drawPortal(ctx, this.time, poi.x * 0.4);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /** True only when the portal can travel onward, mirroring the world step rule. */
  private portalHasNextRegion(): boolean {
    const idx = REGION_ORDER.indexOf(this.regionId);
    const nextId = idx >= 0 ? REGION_ORDER[idx + 1] : undefined;
    const player = getGameState().player;
    return !!nextId && !!player?.regions[this.regionId]?.bossDefeated && player.unlockedRegions.includes(nextId);
  }

  private drawEnemy(e: EnemyVis, p: Step, boss: boolean): void {
    const ctx = this.ctx;
    const pop = e.pop >= 1 ? 1 : Math.max(0.05, this.easeBack(Math.max(0, e.pop)));
    const size = boss ? 98 : 58;
    ctx.save();
    ctx.translate(p.x, p.y);
    // Ground ring marks a foe you can fight.
    const pulse = 0.7 + Math.sin(this.time * 3 + e.x * 1.3) * 0.18;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = boss ? '#ffcf66' : '#ff7a8c';
    ctx.lineWidth = boss ? 3.6 : 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 4, boss ? 34 : 22, boss ? 13 : 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = boss ? 'rgba(255,205,100,0.2)' : 'rgba(255,110,130,0.16)';
    ctx.beginPath();
    ctx.ellipse(0, 4, boss ? 32 : 20, boss ? 12 : 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(pop, pop);
    drawSprite(ctx, e.spec, { x: 0, y: 2, size, t: this.time, seed: e.x * 1.7 + e.y * 2.1 });
    if (boss) this.pill(`${this.region.boss.name} · Hieromon`, 0, -size * 1.04 - 8, 'gold');
    ctx.restore();
  }

  private drawFog(): void {
    const ctx = this.ctx;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (this.revealed[y * MAP_W + x]) continue;
        const p = gridAt(x, y);
        const seed = tRand(x, y, 61);
        const drift = Math.sin(this.time * 0.35 + seed * 6) * 3;
        ctx.save();
        const g = ctx.createLinearGradient(p.x, p.y - TILE / 2, p.x, p.y + TILE / 2);
        g.addColorStop(0, this.th.cloud);
        g.addColorStop(1, this.th.cloudShade);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(p.x - TILE / 2 - 5, p.y - TILE / 2 - 5, TILE + 10, TILE + 10, 22);
        ctx.fill();
        ctx.restore();
        drawFogPuff(ctx, p.x + drift, p.y + 2, 1.05 + seed * 0.08, this.time, seed, 0.92, this.th.cloud, this.th.cloudShade);
      }
    }
    for (const f of this.fogFades) {
      const k = Math.min(1, f.t / FOG_FADE);
      const p = gridAt(f.x, f.y);
      drawFogPuff(
        ctx,
        p.x,
        p.y + 2 - k * 18,
        1.12 + k * 0.38,
        this.time,
        f.seed,
        Math.pow(1 - k, 1.3) * 0.9,
        this.th.cloud,
        this.th.cloudShade,
      );
    }
  }

  private drawAmbient(): void {
    const { ctx, w, h, th } = this;
    ctx.save();
    for (const p of this.particles) {
      const x = p.x * w + Math.sin(this.time * 0.7 + p.ph) * 14;
      const y = p.y * h + Math.cos(this.time * 0.5 + p.ph) * 8;
      const tw = 0.55 + 0.45 * Math.sin(this.time * 2 + p.ph);
      if (th.ambient === 'fireflies') {
        const g = ctx.createRadialGradient(x, y, 0, x, y, p.size * 5);
        g.addColorStop(0, `rgba(255,244,170,${0.65 * tw})`);
        g.addColorStop(1, 'rgba(255,244,170,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, p.size * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,252,214,${0.85 * tw})`;
        ctx.beginPath();
        ctx.arc(x, y, p.size * 0.75, 0, Math.PI * 2);
        ctx.fill();
      } else if (th.ambient === 'embers') {
        const g = ctx.createRadialGradient(x, y, 0, x, y, p.size * 4);
        g.addColorStop(0, `rgba(255,170,80,${0.6 * tw})`);
        g.addColorStop(1, 'rgba(255,170,80,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, p.size * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255,214,130,${0.85 * tw})`;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y + p.size * 1.2);
        ctx.lineTo(x, y - p.size * 1.2);
        ctx.stroke();
      } else if (th.ambient === 'spirit') {
        star4(ctx, x, y, p.size * (1.6 + tw), `rgba(205,246,255,${0.55 + 0.4 * tw})`);
        ctx.fillStyle = `rgba(190,240,255,${0.14 * tw})`;
        ctx.beginPath();
        ctx.arc(x, y, p.size * 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.time * 0.5 + p.ph);
        ctx.fillStyle = `rgba(255,238,210,${0.5 + 0.3 * tw})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.8, p.size * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,205,160,${0.45 * tw})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 2.2, p.size * 0.9, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    // Gentle edge shading keeps the HUD readable without dulling the scene.
    const top = ctx.createLinearGradient(0, 0, 0, h * 0.24);
    top.addColorStop(0, 'rgba(14, 28, 64, 0.24)');
    top.addColorStop(1, 'rgba(14, 28, 64, 0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, w, h * 0.24);
    const bot = ctx.createLinearGradient(0, h * 0.8, 0, h);
    bot.addColorStop(0, 'rgba(14, 24, 58, 0)');
    bot.addColorStop(1, 'rgba(14, 24, 58, 0.3)');
    ctx.fillStyle = bot;
    ctx.fillRect(0, h * 0.8, w, h * 0.2);
    const vig = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.4, w / 2, h * 0.48, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(20,30,70,0)');
    vig.addColorStop(1, 'rgba(20,30,70,0.2)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  private onPointerDown = (e: PointerEvent): void => {
    if (this.pointer) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const p = this.pointer;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) p.moved = true;
    if (p.moved) {
      this.panTarget.x -= (e.clientX - p.lx) / this.zoom;
      this.panTarget.y -= (e.clientY - p.ly) / this.zoom;
      const len = Math.hypot(this.panTarget.x, this.panTarget.y);
      if (len > 180) {
        this.panTarget.x = (this.panTarget.x / len) * 180;
        this.panTarget.y = (this.panTarget.y / len) * 180;
      }
      p.lx = e.clientX;
      p.ly = e.clientY;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const p = this.pointer;
    if (!p || p.id !== e.pointerId) return;
    this.pointer = null;
    if (!p.moved) this.handleTap(e.clientX, e.clientY);
  };

  private onPointerCancel = (e: PointerEvent): void => {
    if (this.pointer && this.pointer.id === e.pointerId) this.pointer = null;
  };

  private handleTap(cx: number, cy: number): void {
    if (this.modalOpen) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const sx = cx - rect.left;
    const sy = cy - rect.top;
    let best: { x: number; y: number; d: number } | null = null;
    const test = (wx: number, wy: number, lift: number, tx: number, ty: number, baseRad: number): void => {
      const sp = this.worldToScreen(wx, wy - lift);
      const rad = baseRad * (0.72 + this.zoom * 0.3);
      const d = Math.hypot(sx - sp.x, sy - sp.y);
      if (d <= rad && (!best || d / rad < best.d)) best = { x: tx, y: ty, d: d / rad };
    };
    for (const poi of this.pois) {
      if (!poi.shown) continue;
      const p = gridAt(poi.x, poi.y);
      const lift = poi.kind === 'statue' ? 44 : poi.kind === 'portal' ? 40 : poi.kind === 'companion' ? 34 : poi.kind === 'chest' ? 20 : 10;
      const rad = poi.kind === 'statue' || poi.kind === 'portal' ? 40 : 32;
      test(p.x, p.y, lift, poi.x, poi.y, rad);
    }
    for (const e of this.enemies) {
      if (!e.shown) continue;
      const p = gridAt(e.x, e.y);
      test(p.x, p.y, 24, e.x, e.y, 30);
    }
    if (this.bossEnemy?.shown) {
      const b = this.bossEnemy;
      const p = gridAt(b.x, b.y);
      test(p.x, p.y, 44, b.x, b.y, 48);
    }
    if (best) {
      const hit = best as { x: number; y: number; d: number };
      this.clickTile(hit.x, hit.y);
      return;
    }
    const wp = this.screenToWorld(sx, sy);
    const g = tileAtWorld(wp.x, wp.y);
    const tx = Math.round(g.x);
    const ty = Math.round(g.y);
    if (inMap(tx, ty)) this.clickTile(tx, ty);
  }

  // -------------------------------------------------------------------------
  // Sizing + loop
  // -------------------------------------------------------------------------

  private resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.w = w;
    this.h = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.measureHud();
    // Slightly closer than cover so the camera can follow the hero on both axes while the padded map fills the screen.
    // The 0.74 floor keeps the top-row hero clear of the HUD on short phones.
    this.zoom = Math.max(0.74, Math.min(1.45, Math.max(w / (MAP_W * TILE), h / (MAP_H * TILE)) * FOLLOW_FILL));
    if (this.region && this.heroTile.x > -90) {
      const hw = this.heroWorld();
      const c = this.clampCamera(hw.x + this.pan.x, hw.y + this.pan.y);
      this.cam.x = c.x;
      this.cam.y = c.y;
    }
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    // Hold the first frame until the painted sprites are decoded (see ensureSprites).
    if (!this.region || !this.gate.ready) return;
    this.update(dt);
    this.draw();
  };
}
