import * as THREE from 'three';
import { GRID_H, GRID_W, type BattleState, type BattleUnit } from '../game/battle';
import type { PlayerState, RegionDef } from '../game/types';
import { COMPANION_MAP } from '../game/companions';
import {
  animateChar,
  buildCompanion,
  buildHero,
  buildMob,
  disposeTree,
  setCharFlash,
  type BuiltChar,
} from './chars';
import { buildPillar, buildRock, buildTree, type Rng } from './props';
import { themeFor } from './theme';

const HALF_GW = (GRID_W - 1) / 2;
const HALF_GH = (GRID_H - 1) / 2;

const gx = (x: number) => x - HALF_GW;
const gz = (y: number) => y - HALF_GH;

function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

interface UnitVis {
  id: string;
  root: THREE.Group;
  char: BuiltChar;
  baseScale: number;
  team: 'ally' | 'enemy';
  px: number;
  pz: number;
  lunge: number;
  dead: number;
  gone: boolean;
  castPrev: number;
  yaw: number;
  bar: HTMLDivElement;
  fill: HTMLDivElement;
  shield: HTMLDivElement;
  stun: HTMLSpanElement;
  buff: HTMLSpanElement;
}

export class BattleView {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private overlay: HTMLDivElement;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private raf = 0;
  private ro: ResizeObserver;
  private disposed = false;
  private time = 0;

  private readonly arenaGroup = new THREE.Group();
  private readonly unitsGroup = new THREE.Group();
  private arenaRegionId = '';

  private sig = '';
  private lastTime = 0;
  private unitMap = new Map<string, BattleUnit>();
  private units: UnitVis[] = [];
  private fxNodes = new Map<number, HTMLDivElement>();

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'battle3d-canvas';
    container.appendChild(this.renderer.domElement);

    this.overlay = document.createElement('div');
    this.overlay.className = 'b3d-overlay';
    container.appendChild(this.overlay);

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
    this.scene.add(this.arenaGroup, this.unitsGroup);
    this.ro = new ResizeObserver(() => this.fitCamera());
    this.ro.observe(container);
    this.fitCamera();
    this.loop();
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  sync(b: BattleState | null, region: RegionDef, _player: PlayerState): void {
    if (!b) return;

    if (region.id !== this.arenaRegionId) {
      this.arenaRegionId = region.id;
      this.buildArena(region);
      this.fitCamera();
    }

    const sig = `${b.regionId}:${b.stageIndex}:${b.heroClass}:${b.units.map((u) => `${u.id}/${u.icon}`).join(',')}`;
    const restarted = b.time + 0.05 < this.lastTime;
    this.lastTime = b.time;
    if (sig !== this.sig || restarted) {
      this.sig = sig;
      this.buildUnits(b);
    }

    this.unitMap.clear();
    for (const u of b.units) this.unitMap.set(u.id, u);

    // Unit bars.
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
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.overlay.remove();
  }

  // -------------------------------------------------------------------------
  // Arena
  // -------------------------------------------------------------------------

  private buildArena(region: RegionDef): void {
    disposeTree(this.arenaGroup);
    this.arenaGroup.clear();
    const th = themeFor(region.id);
    const g = this.arenaGroup;
    const rng = mulberry32(hashString(region.id) + 7);
    this.scene.fog = new THREE.Fog(th.fog, 26, 64);

    g.add(new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemiIntensity));
    const sun = new THREE.DirectionalLight(th.sun, th.sunIntensity);
    sun.position.set(-5, 13, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -8;
    sc.right = 8;
    sc.top = 8;
    sc.bottom = -8;
    sc.near = 1;
    sc.far = 34;
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.04;
    g.add(sun, sun.target);

    // Wide ground below the platform.
    const base = new THREE.Mesh(new THREE.CircleGeometry(92, 48), new THREE.MeshLambertMaterial({ color: th.base }));
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.3;
    base.receiveShadow = true;
    g.add(base);

    // Platform rim + top.
    const rimW = GRID_W + 1.5;
    const rimD = GRID_H + 1.3;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(rimW, 0.34, rimD), new THREE.MeshLambertMaterial({ color: th.wall }));
    rim.position.y = -0.19;
    rim.receiveShadow = true;
    rim.castShadow = true;
    g.add(rim);

    // Checkered tiles, merged into one mesh.
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const cA = new THREE.Color(th.floor);
    const cB = new THREE.Color(th.floorAlt);
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        const cx = gx(x);
        const cz = gz(y);
        const c = (x + y) % 2 === 0 ? cA : cB;
        const b = pos.length / 3;
        pos.push(cx - 0.5, 0.0, cz + 0.5, cx + 0.5, 0.0, cz + 0.5, cx + 0.5, 0.0, cz - 0.5, cx - 0.5, 0.0, cz - 0.5);
        for (let i = 0; i < 4; i++) col.push(c.r, c.g, c.b);
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
    const tileGeo = new THREE.BufferGeometry();
    tileGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    tileGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    tileGeo.setIndex(idx);
    tileGeo.computeVertexNormals();
    const tiles = new THREE.Mesh(tileGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    tiles.receiveShadow = true;
    g.add(tiles);

    // Scenery around the arena (kept to the sides and the back).
    const spots: [number, number][] = [
      [-6.6, -4.4], [6.6, -4.4], [-3.4, -5.0], [0, -5.4], [3.4, -5.0],
      [-7.2, -1.6], [7.2, -1.6], [-7.4, 1.4], [7.4, 1.4], [-6.2, 3.9], [6.2, 3.9],
    ];
    spots.forEach(([x, z], i) => {
      let obj: THREE.Object3D;
      const kind = region.id === 'loong' ? (i % 3 === 0 ? 'tree' : 'pillar') : region.id === 'cinder' ? (i % 3 === 0 ? 'rock' : 'pillar') : i % 3 === 0 ? 'rock' : 'tree';
      if (kind === 'tree') obj = buildTree(rng, th);
      else if (kind === 'pillar') obj = buildPillar(rng, th);
      else obj = buildRock(rng, th);
      if (kind !== 'tree') obj.scale.multiplyScalar(1.15);
      obj.position.set(x, -0.3, z);
      obj.rotation.y = rng() * 6.28;
      g.add(obj);
    });
  }

  // -------------------------------------------------------------------------
  // Units
  // -------------------------------------------------------------------------

  private buildUnits(b: BattleState): void {
    this.clearFx();
    for (const v of this.units) {
      this.unitsGroup.remove(v.root);
      disposeTree(v.root);
      v.bar.remove();
    }
    this.units = [];

    for (const u of b.units) {
      let char: BuiltChar;
      if (u.hero) char = buildHero(b.heroClass);
      else if (u.companionId && COMPANION_MAP[u.companionId]) char = buildCompanion(COMPANION_MAP[u.companionId]);
      else char = buildMob({ icon: u.icon, color: u.color }, !!u.boss);

      const root = new THREE.Group();
      root.add(char.group);
      const yaw = u.team === 'ally' ? Math.PI / 2 : -Math.PI / 2;
      root.rotation.y = yaw;
      const px = gx(u.x);
      const pz = gz(u.y);
      root.position.set(px, 0, pz);
      this.unitsGroup.add(root);

      // HP bar DOM.
      const bar = document.createElement('div');
      bar.className = `b3d-bar ${u.team} ${u.boss ? 'boss' : ''} ${u.hero ? 'hero' : ''}`;
      bar.style.setProperty('--uc', u.color);
      if (u.boss || u.hero) {
        const name = document.createElement('div');
        name.className = 'b3d-name';
        name.textContent = u.name;
        bar.appendChild(name);
      }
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
      this.overlay.appendChild(bar);

      this.units.push({
        id: u.id,
        root,
        char,
        baseScale: char.group.scale.x,
        team: u.team,
        px,
        pz,
        lunge: 0,
        dead: 0,
        gone: false,
        castPrev: 0,
        yaw,
        bar,
        fill,
        shield,
        stun,
        buff,
      });
    }
  }

  // -------------------------------------------------------------------------
  // FX overlay
  // -------------------------------------------------------------------------

  private syncFx(b: BattleState): void {
    const live = new Set<number>();
    for (const f of b.fx) {
      live.add(f.id);
      if (this.fxNodes.has(f.id)) continue;
      const el = document.createElement('div');
      el.style.animationDuration = `${f.maxTtl}s`;
      el.style.color = f.color ?? '#fff';
      if (f.kind === 'burst') {
        el.className = `fx-burst ${f.big ? 'big' : ''}`;
        el.style.borderColor = f.color ?? '#fff';
        const p = this.project(gx(f.x), 0.08, gz(f.y));
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y}px`;
      } else {
        el.className = `fx-text ${f.big ? 'big' : ''} ${f.icon ? 'cast' : ''}`;
        el.textContent = f.text ?? '';
        const p = this.project(gx(f.x), 1.55, gz(f.y));
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y}px`;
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
  }

  private clearFx(): void {
    for (const el of this.fxNodes.values()) el.remove();
    this.fxNodes.clear();
  }

  // -------------------------------------------------------------------------
  // Camera
  // -------------------------------------------------------------------------

  private fitCamera(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    const el = 0.76;
    const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el));
    const target = new THREE.Vector3(0, 1.0, -0.15);
    const pts = [
      [-5.0, 0, 3.0], [5.0, 0, 3.0], [-5.0, 0, -3.0], [5.0, 0, -3.0],
      [-3.2, 4.0, -2.2], [3.2, 4.0, -2.2], [0, 3.9, 2.4],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z));

    let d = 13;
    const v = new THREE.Vector3();
    for (let i = 0; i < 5; i++) {
      this.camera.position.copy(target).addScaledVector(dir, d);
      this.camera.lookAt(target);
      this.camera.updateMatrixWorld(true);
      let maxN = 0;
      for (const p of pts) {
        v.copy(p).project(this.camera);
        maxN = Math.max(maxN, Math.abs(v.x), Math.abs(v.y));
      }
      d *= maxN / 0.94;
    }
    this.camera.position.copy(target).addScaledVector(dir, d);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld(true);
  }

  private project(x: number, y: number, z: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.container.clientWidth,
      y: (-v.y * 0.5 + 0.5) * this.container.clientHeight,
    };
  }

  // -------------------------------------------------------------------------
  // Frame loop
  // -------------------------------------------------------------------------

  private updateUnits(dt: number): void {
    const t = this.time;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    for (const v of this.units) {
      const u = this.unitMap.get(v.id);
      if (!u) continue;

      if (!u.alive) {
        if (!v.gone) {
          v.dead = Math.min(1, v.dead + dt * 2.4);
          v.root.rotation.z = (v.team === 'ally' ? 1 : -1) * v.dead * 1.3;
          v.root.position.y = -v.dead * 0.25;
          v.root.scale.setScalar(Math.max(0.001, 1 - v.dead * 0.45));
          v.bar.style.display = 'none';
          if (v.dead >= 1) {
            v.gone = true;
            v.root.visible = false;
          }
        }
        continue;
      }

      // Smooth move toward the grid tile.
      const tx = gx(u.x);
      const tz = gz(u.y);
      const k = 1 - Math.exp(-dt * 12);
      const oldX = v.px;
      const oldZ = v.pz;
      v.px += (tx - v.px) * k;
      v.pz += (tz - v.pz) * k;
      const speed = dt > 0 ? Math.hypot(v.px - oldX, v.pz - oldZ) / dt : 0;
      const walk = Math.min(1, speed / 2.2);

      // Lunge when a skill or the ultimate goes off.
      if (u.castFlash > v.castPrev + 0.05) v.lunge = 1;
      v.castPrev = u.castFlash;
      if (v.lunge > 0) v.lunge = Math.max(0, v.lunge - dt * 5.5);
      const lungeK = Math.sin(Math.min(1, v.lunge) * Math.PI) * 0.5;

      v.root.position.x = v.px + Math.sin(v.yaw) * lungeK;
      v.root.position.z = v.pz + Math.cos(v.yaw) * lungeK;
      v.root.position.y = 0;
      animateChar(v.char, t, walk);
      v.char.group.scale.setScalar(v.baseScale * (1 + Math.sin(Math.min(1, v.lunge) * Math.PI) * 0.05));

      // Hit flash, else cast glow.
      if (u.hitFlash > 0.02) setCharFlash(v.char, 0xff5a4a, Math.min(1, u.hitFlash * 5));
      else if (u.castFlash > 0.02) setCharFlash(v.char, 0xffe08a, Math.min(1, u.castFlash * 2.2));
      else setCharFlash(v.char, 0, 0);

      // HP bar above the head.
      const top = v.char.height * (1 + Math.sin(Math.min(1, v.lunge) * Math.PI) * 0.05) + 0.42;
      const p = this.project(v.root.position.x, top, v.root.position.z);
      v.bar.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      void w;
      void h;
    }
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    this.updateUnits(dt);
    this.renderer.render(this.scene, this.camera);
  };
}
