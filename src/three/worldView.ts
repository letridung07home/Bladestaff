import * as THREE from 'three';
import { COMPANION_MAP } from '../game/companions';
import { bfsAdjacent, bfsPath, inMap, isWalkable, spawnMobForStage, tileChar } from '../game/engine';
import { actions, getGameState } from '../game/store';
import { MAP_H, MAP_W, REGION_MAP } from '../game/world';
import type { HeroClass, RegionDef, RegionProgress } from '../game/types';
import {
  animateChar,
  buildCompanion,
  buildHero,
  buildMob,
  disposeTree,
  type BuiltChar,
} from './chars';
import {
  buildChest,
  buildCloud,
  buildDig,
  buildPillar,
  buildPortal,
  buildRock,
  buildStatue,
  buildTree,
  glowRing,
  makeAlertSprite,
  makeNameSprite,
  type PoiModel,
  type Rng,
} from './props';
import { themeFor, type RegionTheme } from './theme';

type Step = { x: number; y: number };
type After = { type: 'spawn'; idx: number } | { type: 'boss' } | null;

const HALF_W = (MAP_W - 1) / 2;
const HALF_H = (MAP_H - 1) / 2;
const WALK_TIME = 0.2;
const CAM_BACK = 8.4;
const CAM_HEIGHT = 11.0;
const CAM_AHEAD = 1.2;
const TRAIL_STEP = 0.06;
const TRAIL_LEN = 40;
const FOLLOW_GAP = 13;

const wx = (x: number) => x - HALF_W;
const wz = (y: number) => y - HALF_H;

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

function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

interface PoiEntry {
  kind: 'chest' | 'dig' | 'statue' | 'companion' | 'portal';
  key: string;
  tile: Step;
  model: PoiModel;
  char?: BuiltChar;
  baseScale: number;
  shown: boolean;
  pop: number;
  alert?: { sprite: THREE.Sprite; baseY: number };
  awaken?: (burst?: boolean) => void;
  awake?: boolean;
  primed?: boolean;
  wake?: number;
}

interface EnemyEntry {
  idx: number;
  tile: Step;
  char: BuiltChar;
  ring: THREE.Mesh;
  baseScale: number;
  shown: boolean;
  pop: number;
  label?: THREE.Sprite;
}

interface FogFade {
  mesh: THREE.Mesh;
  t: number;
}

function softDotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Quad builder for merged ground, water, lava and fog meshes. */
class QuadBatch {
  pos: number[] = [];
  col: number[] = [];
  idx: number[] = [];

  add(x: number, z: number, y: number, color: THREE.Color, size = 1): void {
    const h = size / 2;
    const base = this.pos.length / 3;
    const x0 = x - h;
    const x1 = x + h;
    const z0 = z - h;
    const z1 = z + h;
    this.pos.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0);
    for (let i = 0; i < 4; i++) this.col.push(color.r, color.g, color.b);
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  build(material: THREE.Material): THREE.Mesh | null {
    if (this.idx.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setIndex(this.idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, material);
  }
}

export class WorldView {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private clock = new THREE.Clock();
  private raf = 0;
  private ro: ResizeObserver;
  private disposed = false;
  private time = 0;

  private regionId = '';
  private region!: RegionDef;
  private theme!: RegionTheme;
  private readonly regionGroup = new THREE.Group();
  private fogMesh: THREE.Mesh | null = null;
  private fogMist: THREE.Mesh | null = null;
  private fogFades: FogFade[] = [];
  private revealKey = '';
  private prevRevealed: boolean[] | null = null;

  private tileProps = new Map<number, THREE.Object3D[]>();
  private pois: PoiEntry[] = [];
  private enemies: EnemyEntry[] = [];
  private bossEntry: EnemyEntry | null = null;
  private interactables: THREE.Object3D[] = [];
  private lavaMat: THREE.MeshLambertMaterial | null = null;
  private clouds: { obj: THREE.Object3D; baseY: number; phase: number }[] = [];
  private motes: { points: THREE.Points; base: Float32Array; data: number[][] } | null = null;

  private hero: BuiltChar | null = null;
  private heroCls: HeroClass | null = null;
  private comps: BuiltChar[] = [];
  private partyKey = '';

  private heroTile: Step = { x: -99, y: -99 };
  private readonly heroPos = new THREE.Vector3();
  private heroYaw = 0;
  private heroTargetYaw = 0;
  private trail: THREE.Vector3[] = [];
  private path: Step[] = [];
  private after: After = null;
  private walking = false;
  private stepTarget: Step | null = null;
  private fromPos = new THREE.Vector3();
  private walkT = 0;

  private camYaw = 0;
  private readonly camFocus = new THREE.Vector3();
  private modalOpen = false;

  private inputVec = { x: 0, y: 0 };
  private pointer: { id: number; x: number; y: number; lx: number; ly: number; moved: boolean } | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'world3d-canvas';
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 120);
    this.scene.add(this.regionGroup);
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);

    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointercancel', this.onPointerCancel);

    this.sync();
    this.loop();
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

    // Hero appearance follows the class.
    if (!this.hero || this.heroCls !== p.cls) {
      if (this.hero) {
        this.scene.remove(this.hero.group);
        disposeTree(this.hero.group);
      }
      this.hero = buildHero(p.cls);
      this.heroCls = p.cls;
      this.hero.group.position.copy(this.heroPos);
      this.hero.group.rotation.y = this.heroYaw;
      this.scene.add(this.hero.group);
    }

    // Party followers.
    const partyKey = p.party.join(',');
    if (partyKey !== this.partyKey) {
      for (const c of this.comps) {
        this.scene.remove(c.group);
        disposeTree(c.group);
      }
      this.comps = [];
      for (const id of p.party) {
        const def = COMPANION_MAP[id];
        if (!def) continue;
        const c = buildCompanion(def);
        c.group.scale.multiplyScalar(0.92);
        this.scene.add(c.group);
        this.comps.push(c);
      }
      this.partyKey = partyKey;
      this.resetTrail();
    }

    // Region switch, reset or teleport: keep the hero on the stored tile.
    if (!this.walking && this.path.length === 0 && (prog.pos.x !== this.heroTile.x || prog.pos.y !== this.heroTile.y)) {
      this.teleportHero(prog.pos.x, prog.pos.y);
    }

    this.syncFog(prog);
    this.syncPois(prog);
    this.syncEnemies(prog);
  }

  setInput(x: number, y: number): void {
    this.inputVec.x = x;
    this.inputVec.y = y;
  }

  resetCamera(): void {
    this.camYaw = 0;
    this.snapCamera();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointercancel', this.onPointerCancel);
    disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    if (el.parentElement === this.container) this.container.removeChild(el);
  }

  // -------------------------------------------------------------------------
  // Region scene
  // -------------------------------------------------------------------------

  private buildRegion(regionId: string): void {
    this.regionId = regionId;
    this.region = REGION_MAP[regionId];
    this.theme = themeFor(regionId);
    this.clearRegion();

    this.path = [];
    this.after = null;
    this.walking = false;
    this.stepTarget = null;
    this.heroTile = { x: -99, y: -99 };

    const th = this.theme;
    const group = this.regionGroup;
    const rng = mulberry32(hashString(regionId));
    this.scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);

    group.add(new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemiIntensity));
    const sun = new THREE.DirectionalLight(th.sun, th.sunIntensity);
    sun.position.set(6, 13, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -9;
    sc.right = 9;
    sc.top = 9;
    sc.bottom = -9;
    sc.near = 1;
    sc.far = 34;
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.04;
    group.add(sun, sun.target);

    // Wide base land so the map never ends in empty space.
    const base = new THREE.Mesh(
      new THREE.CircleGeometry(48, 44),
      new THREE.MeshLambertMaterial({ color: th.base }),
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.04;
    base.receiveShadow = true;
    group.add(base);

    // Special tiles get no small decorations.
    const special = new Set<string>();
    const addSpecial = (x: number, y: number) => special.add(`${x},${y}`);
    addSpecial(this.region.entry[0], this.region.entry[1]);
    addSpecial(this.region.statue[0], this.region.statue[1]);
    addSpecial(this.region.companion.pos[0], this.region.companion.pos[1]);
    addSpecial(this.region.bossPos[0], this.region.bossPos[1]);
    this.region.treasures.forEach(([x, y]) => addSpecial(x, y));
    this.region.digs.forEach(([x, y]) => addSpecial(x, y));
    this.region.spawns.forEach((s) => addSpecial(s.pos[0], s.pos[1]));

    const water = new QuadBatch();
    const lava = new QuadBatch();
    const cloudTiles = new QuadBatch();
    const ground = new QuadBatch();
    const tuftMats = th.leaf.map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
    const tuftGeo = new THREE.ConeGeometry(0.05, 0.17, 4);
    const cloudLoong = regionId === 'loong';

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const ch = this.region.map[y][x];
        const idx = y * MAP_W + x;
        const cx = wx(x);
        const cz = wz(y);
        const key = `${x},${y}`;

        // ---- Ground color per tile ----
        let color: THREE.Color;
        if (ch === ',') color = new THREE.Color(th.grass);
        else if (ch === 'p') color = new THREE.Color(th.path);
        else if (ch === '.') color = new THREE.Color((x + y) % 2 === 0 ? th.floor : th.floorAlt);
        else if (ch === '~') color = cloudLoong ? new THREE.Color(th.cloud).multiplyScalar(0.72) : new THREE.Color(th.water).multiplyScalar(0.4);
        else if (ch === 'l') color = new THREE.Color(0x451a12);
        else color = new THREE.Color(th.wall);
        color.offsetHSL((rng() - 0.5) * 0.02, 0, (rng() - 0.5) * 0.05);
        ground.add(cx, cz, 0, color);

        if (ch === '~') {
          if (cloudLoong) cloudTiles.add(cx, cz, 0.05, new THREE.Color(th.cloud));
          else water.add(cx, cz, 0.055, new THREE.Color(th.water));
        } else if (ch === 'l') {
          lava.add(cx, cz, 0.06, new THREE.Color(th.lava));
        }

        // ---- Wall and ground props ----
        const props: THREE.Object3D[] = [];
        const put = (obj: THREE.Object3D, ox = 0, oz = 0, ry = 0) => {
          obj.position.set(cx + ox, 0, cz + oz);
          obj.rotation.y = ry;
          group.add(obj);
          props.push(obj);
        };
        if (ch === 't') {
          put(buildTree(rng, th), (rng() - 0.5) * 0.16, (rng() - 0.5) * 0.16, rng() * 6.28);
        } else if (ch === '^' || ch === 'r' || ch === 'k') {
          const rock = buildRock(rng, th);
          if (ch === '^') rock.scale.setScalar(1.25);
          put(rock, (rng() - 0.5) * 0.14, (rng() - 0.5) * 0.14, rng() * 6.28);
        } else if (ch === 'x') {
          put(buildPillar(rng, th), (rng() - 0.5) * 0.1, (rng() - 0.5) * 0.1, rng() * 0.5 - 0.25);
        } else if (ch === '~' && cloudLoong) {
          const cloud = buildCloud(rng, th.cloud);
          const baseY = 0.02 + rng() * 0.08;
          cloud.position.set(cx + (rng() - 0.5) * 0.2, baseY, cz + (rng() - 0.5) * 0.2);
          group.add(cloud);
          props.push(cloud);
          this.clouds.push({ obj: cloud, baseY, phase: rng() * 6.28 });
        } else if (!special.has(key)) {
          if (ch === ',' && rng() < 0.62) {
            const n = 1 + Math.floor(rng() * 2);
            for (let i = 0; i < n; i++) {
              const tuft = new THREE.Mesh(tuftGeo, tuftMats[Math.floor(rng() * tuftMats.length)]);
              tuft.position.set(cx + (rng() - 0.5) * 0.62, 0.08, cz + (rng() - 0.5) * 0.62);
              tuft.rotation.y = rng() * 3;
              group.add(tuft);
              props.push(tuft);
            }
            if (rng() < 0.3) {
              const flower = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.055, 0),
                new THREE.MeshLambertMaterial({ color: rng() < 0.5 ? 0xfff2a8 : 0xffa8c8, flatShading: true }),
              );
              flower.position.set(cx + (rng() - 0.5) * 0.6, 0.16, cz + (rng() - 0.5) * 0.6);
              group.add(flower);
              props.push(flower);
            }
          } else if (ch === '.' && rng() < 0.14) {
            const pebble = new THREE.Mesh(
              new THREE.DodecahedronGeometry(0.06 + rng() * 0.03, 0),
              new THREE.MeshLambertMaterial({ color: th.rock, flatShading: true }),
            );
            pebble.position.set(cx + (rng() - 0.5) * 0.7, 0.04, cz + (rng() - 0.5) * 0.7);
            pebble.rotation.y = rng() * 3;
            pebble.scale.y = 0.6;
            group.add(pebble);
            props.push(pebble);
          }
        }
        if (props.length > 0) this.tileProps.set(idx, props);
      }
    }

    const groundMesh = ground.build(new THREE.MeshLambertMaterial({ vertexColors: true }));
    if (groundMesh) {
      groundMesh.receiveShadow = true;
      group.add(groundMesh);
    }
    const waterMesh = water.build(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.84,
        emissive: th.waterEmissive,
      }),
    );
    if (waterMesh) {
      waterMesh.receiveShadow = true;
      group.add(waterMesh);
    }
    const lavaMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: th.lavaEmissive, emissiveIntensity: 0.9 });
    const lavaMesh = lava.build(lavaMat);
    if (lavaMesh) {
      lavaMat.emissive = new THREE.Color(th.lavaEmissive);
      this.lavaMat = lavaMat;
      group.add(lavaMesh);
    }
    const cloudFloor = cloudTiles.build(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x6a7888, emissiveIntensity: 0.25 }));
    if (cloudFloor) group.add(cloudFloor);

    // ---- Interactive objects ----
    this.buildPois(group);

    // ---- Enemies and boss ----
    this.buildEnemies(group, rng);

    // ---- Floating light motes ----
    this.buildMotes(group);
  }

  private clearRegion(): void {
    disposeTree(this.regionGroup);
    this.regionGroup.clear();
    this.tileProps.clear();
    this.pois = [];
    this.enemies = [];
    this.bossEntry = null;
    this.interactables = [];
    this.fogMesh = null;
    this.fogMist = null;
    this.fogFades = [];
    this.revealKey = '';
    this.prevRevealed = null;
    this.lavaMat = null;
    this.clouds = [];
    this.motes = null;
  }

  private buildPois(group: THREE.Group): void {
    const r = this.region;
    const attach = (m: PoiModel, x: number, y: number, scale: number): PoiEntry => {
      m.group.position.set(wx(x), 0, wz(y));
      m.group.scale.setScalar(scale);
      m.group.visible = false;
      m.group.userData.tile = { x, y };
      group.add(m.group);
      this.interactables.push(m.group);
      return { kind: 'chest', key: '', tile: { x, y }, model: m, baseScale: scale, shown: false, pop: 1 };
    };

    r.treasures.forEach(([x, y], i) => {
      const e = attach(buildChest(), x, y, 1);
      e.kind = 'chest';
      e.key = `t${i}`;
      this.pois.push(e);
    });

    r.digs.forEach(([x, y], i) => {
      const e = attach(buildDig(), x, y, 1);
      e.kind = 'dig';
      e.key = `d${i}`;
      this.pois.push(e);
    });

    {
      const model = buildStatue();
      const e = attach(model, r.statue[0], r.statue[1], 1);
      // Sit the statue toward the back of its tile so the hero can stand in front of it.
      model.group.position.set(wx(r.statue[0]) - 0.16, 0, wz(r.statue[1]) - 0.26);
      e.kind = 'statue';
      e.key = 'statue';
      e.awaken = (burst = true) => {
        // Sleeping statue: cool grey stone and a green ring. Awake: warm gilded stone and a gold ring.
        const ring = model.ring;
        if (ring) {
          (ring.material as THREE.MeshBasicMaterial).color.setHex(0xffd36b);
          ring.scale.setScalar(1.18);
        }
        (model.halo.material as THREE.Material).dispose();
        model.halo.material = new THREE.MeshLambertMaterial({ color: 0xfff0b0, emissive: 0xffc246, emissiveIntensity: 1.5, flatShading: true });
        (model.glow.material as THREE.Material).dispose();
        model.glow.material = new THREE.MeshLambertMaterial({ color: 0xe8fff4, emissive: 0x6fe8b0, emissiveIntensity: 1.6, flatShading: true });
        for (const sm of model.stoneMats) {
          sm.emissive.setHex(0xffb347);
          sm.emissiveIntensity = 0.14;
        }
        model.lightMat.color.setHex(0xf6e8c8);
        model.lightMat.emissive.setHex(0xffc860);
        model.lightMat.emissiveIntensity = 0.34;
        e.wake = burst ? 1 : 0;
      };
      this.pois.push(e);
    }

    {
      const def = COMPANION_MAP[r.companion.id];
      if (def) {
        const ch = buildCompanion(def);
        ch.group.scale.setScalar(0.95);
        ch.group.position.set(wx(r.companion.pos[0]), 0, wz(r.companion.pos[1]));
        ch.group.rotation.y = 0.35;
        ch.group.visible = false;
        ch.group.userData.tile = { x: r.companion.pos[0], y: r.companion.pos[1] };
        group.add(ch.group);
        const alert = makeAlertSprite();
        const baseY = ch.topY + 0.55;
        alert.position.set(0, baseY, 0);
        ch.group.add(alert);
        this.interactables.push(ch.group);
        this.pois.push({
          kind: 'companion',
          key: 'companion',
          tile: { x: r.companion.pos[0], y: r.companion.pos[1] },
          model: { group: ch.group },
          char: ch,
          baseScale: 0.95,
          shown: false,
          pop: 1,
          alert: { sprite: alert, baseY },
        });
      }
    }

    {
      const m = buildPortal();
      const [bx, by] = r.bossPos;
      m.group.position.set(wx(bx), 0, wz(by));
      m.group.visible = false;
      m.group.userData.tile = { x: bx, y: by };
      group.add(m.group);
      this.interactables.push(m.group);
      this.pois.push({ kind: 'portal', key: 'portal', tile: { x: bx, y: by }, model: m, baseScale: 1, shown: false, pop: 0 });
    }
  }

  private buildEnemies(group: THREE.Group, rng: Rng): void {
    const r = this.region;
    this.enemies = [];
    this.bossEntry = null;
    r.spawns.forEach((sp, i) => {
      const mob = spawnMobForStage(r, sp.stage);
      const ch = buildMob(mob, false);
      const [x, y] = sp.pos;
      ch.group.position.set(wx(x), 0, wz(y));
      ch.group.rotation.y = (rng() - 0.5) * 1.4;
      ch.group.visible = false;
      ch.group.userData.tile = { x, y };
      group.add(ch.group);
      const ring = glowRing(0xff6b7a, 0.34, 0.55);
      ring.position.x = wx(x);
      ring.position.z = wz(y);
      ring.visible = false;
      group.add(ring);
      this.interactables.push(ch.group);
      this.enemies.push({ idx: i, tile: { x, y }, char: ch, ring, baseScale: 1, shown: false, pop: 0 });
    });

    {
      const [bx, by] = r.bossPos;
      const ch = buildMob(r.boss, true);
      const base = ch.group.scale.x;
      ch.group.position.set(wx(bx), 0, wz(by));
      ch.group.rotation.y = Math.PI;
      ch.group.visible = false;
      ch.group.userData.tile = { x: bx, y: by };
      group.add(ch.group);
      const ring = glowRing(0xffb347, 0.5, 0.7);
      ring.position.x = wx(bx);
      ring.position.z = wz(by);
      ring.visible = false;
      group.add(ring);
      const label = makeNameSprite(`${r.boss.name} · Hieromon`, '#ffd0b8');
      label.position.set(wx(bx), ch.height + 0.45, wz(by));
      label.visible = false;
      group.add(label);
      this.interactables.push(ch.group);
      this.bossEntry = { idx: -1, tile: { x: bx, y: by }, char: ch, ring, baseScale: base, shown: false, pop: 0, label };
    }
  }

  private buildMotes(group: THREE.Group): void {
    const COUNT = 64;
    const base = new Float32Array(COUNT * 3);
    const data: number[][] = [];
    const rng = mulberry32(1234);
    for (let i = 0; i < COUNT; i++) {
      const x = (rng() - 0.5) * 12;
      const z = (rng() - 0.5) * 13;
      const y0 = 0.3 + rng() * 2.6;
      base[i * 3] = x;
      base[i * 3 + 1] = y0;
      base[i * 3 + 2] = z;
      data.push([x, y0, z, rng() * 6.28, 0.25 + rng() * 0.45, 0.3 + rng() * 0.8]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
    const mat = new THREE.PointsMaterial({
      color: this.theme.mote,
      size: 0.17,
      map: softDotTexture(),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    group.add(points);
    this.motes = { points, base, data };
  }

  // -------------------------------------------------------------------------
  // Sync helpers
  // -------------------------------------------------------------------------

  private revealed(prog: RegionProgress, x: number, y: number): boolean {
    return !!prog.revealed[y * MAP_W + x];
  }

  private syncFog(prog: RegionProgress): void {
    const key = prog.revealed.map((r) => (r ? '1' : '0')).join('');
    if (key === this.revealKey) return;
    this.revealKey = key;

    if (this.prevRevealed) {
      for (let i = 0; i < prog.revealed.length; i++) {
        if (prog.revealed[i] && !this.prevRevealed[i]) this.addFogFade(i % MAP_W, Math.floor(i / MAP_W));
      }
    }
    this.prevRevealed = prog.revealed.slice();

    if (this.fogMesh) {
      this.regionGroup.remove(this.fogMesh);
      disposeTree(this.fogMesh);
      this.fogMesh = null;
    }
    if (this.fogMist) {
      this.regionGroup.remove(this.fogMist);
      disposeTree(this.fogMist);
      this.fogMist = null;
    }
    const rng = mulberry32(777);
    const slab = new QuadBatch();
    const mist = new QuadBatch();
    const base = new THREE.Color(this.theme.fogTile);
    const light = new THREE.Color(this.theme.fogTile).offsetHSL(0.02, 0.05, 0.12);
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (prog.revealed[y * MAP_W + x]) continue;
        slab.add(wx(x), wz(y), 0.1, base.clone().offsetHSL(0, 0, (rng() - 0.5) * 0.05));
        if ((x + y) % 2 === 0) mist.add(wx(x), wz(y), 0.16, light, 0.86);
      }
    }
    const slabMesh = slab.build(new THREE.MeshLambertMaterial({ vertexColors: true }));
    if (slabMesh) {
      slabMesh.receiveShadow = true;
      this.fogMesh = slabMesh;
      this.regionGroup.add(slabMesh);
    }
    const mistMesh = mist.build(
      new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.28, depthWrite: false }),
    );
    if (mistMesh) {
      this.fogMist = mistMesh;
      this.regionGroup.add(mistMesh);
    }

    // Hide props that stand on unrevealed tiles.
    for (let i = 0; i < MAP_W * MAP_H; i++) {
      const props = this.tileProps.get(i);
      if (!props) continue;
      const show = !!prog.revealed[i];
      for (const o of props) o.visible = show;
    }
  }

  private addFogFade(x: number, y: number): void {
    const mat = new THREE.MeshLambertMaterial({ color: this.theme.fogTile, transparent: true, opacity: 0.92, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(wx(x), 0.14, wz(y));
    this.regionGroup.add(mesh);
    this.fogFades.push({ mesh, t: 0 });
  }

  private syncPois(prog: RegionProgress): void {
    for (const poi of this.pois) {
      const { x, y } = poi.tile;
      const rev = this.revealed(prog, x, y);
      let show: boolean;
      if (poi.kind === 'statue') show = rev;
      else if (poi.kind === 'portal') show = rev && prog.bossDefeated;
      else show = rev && !prog.collected[poi.key];
      if (poi.kind === 'statue') {
        // The first sync only restores a statue that was already awake; later changes play the burst.
        if (prog.collected.statue && !poi.awake) {
          poi.awake = true;
          poi.awaken?.(!!poi.primed);
        }
        poi.primed = true;
      }
      if (show && !poi.shown) {
        poi.shown = true;
        poi.pop = Math.min(poi.pop, 0.001);
        poi.model.group.visible = true;
      } else if (!show && poi.shown) {
        poi.shown = false;
        poi.model.group.visible = false;
      }
    }
  }

  private syncEnemies(prog: RegionProgress): void {
    const now = Date.now();
    const update = (e: EnemyEntry, alive: boolean): void => {
      const show = alive && this.revealed(prog, e.tile.x, e.tile.y);
      if (show && !e.shown) {
        e.shown = true;
        e.pop = 0;
        e.char.group.visible = true;
        e.ring.visible = true;
        if (e.label) e.label.visible = true;
      } else if (!show && e.shown) {
        e.shown = false;
        e.char.group.visible = false;
        e.ring.visible = false;
        if (e.label) e.label.visible = false;
      }
    };
    for (const e of this.enemies) update(e, now >= (prog.spawnsDeadUntil[e.idx] ?? 0));
    if (this.bossEntry) update(this.bossEntry, !prog.bossDefeated);
  }

  // -------------------------------------------------------------------------
  // Movement
  // -------------------------------------------------------------------------

  private tilePos(x: number, y: number, out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(wx(x), 0, wz(y));
  }

  private resetTrail(): void {
    // Trail points are spaced 0.06 units apart; followers sit 13 points (~0.8 tile) apart.
    this.trail = Array.from({ length: TRAIL_LEN }, (_, i) => new THREE.Vector3(this.heroPos.x, 0, this.heroPos.z + i * TRAIL_STEP));
    for (let i = 0; i < this.comps.length; i++) {
      const t = this.trail[Math.min(this.trail.length - 1, (i + 1) * FOLLOW_GAP)];
      this.comps[i].group.position.set(t.x, 0, t.z);
    }
  }

  private teleportHero(x: number, y: number): void {
    this.heroTile = { x, y };
    this.walking = false;
    this.stepTarget = null;
    this.path = [];
    this.after = null;
    this.tilePos(x, y, this.heroPos);
    this.heroTargetYaw = 0;
    this.heroYaw = 0;
    if (this.hero) this.hero.group.position.copy(this.heroPos);
    this.camFocus.copy(this.heroPos);
    this.resetTrail();
    this.snapCamera();
  }

  private snapCamera(): void {
    this.camFocus.copy(this.heroPos);
    this.positionCamera();
  }

  private positionCamera(): void {
    const sy = Math.sin(this.camYaw);
    const cy = Math.cos(this.camYaw);
    this.camera.position.set(this.camFocus.x + sy * CAM_BACK, CAM_HEIGHT, this.camFocus.z + cy * CAM_BACK);
    this.camera.lookAt(this.camFocus.x - sy * CAM_AHEAD, 0.7, this.camFocus.z - cy * CAM_AHEAD);
  }

  private blockedSet(prog: RegionProgress, now: number): Set<string> {
    const blocked = new Set<string>();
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

  private clickTile(x: number, y: number): void {
    if (this.modalOpen) return;
    const st = getGameState();
    const p = st.player;
    if (!p) return;
    const prog = p.regions[this.regionId];
    if (!prog) return;
    const now = Date.now();
    const origin = this.walking && this.stepTarget ? this.stepTarget : this.heroTile;
    const from = { x: origin.x, y: origin.y };
    const blocked = this.blockedSet(prog, now);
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
    if (this.modalOpen || this.after) return;
    const v = this.inputVec;
    if (Math.abs(v.x) < 0.2 && Math.abs(v.y) < 0.2) return;
    const sy = Math.sin(this.camYaw);
    const cy = Math.cos(this.camYaw);
    // Screen up = camera forward, screen right = camera right.
    const dxW = cy * v.x + sy * v.y;
    const dzW = -sy * v.x + cy * v.y;
    let dx = 0;
    let dy = 0;
    if (Math.abs(dxW) > Math.abs(dzW)) dx = Math.sign(dxW);
    else dy = Math.sign(dzW);
    if (dx === 0 && dy === 0) return;

    const nx = this.heroTile.x + dx;
    const ny = this.heroTile.y + dy;
    if (!inMap(nx, ny)) return;
    const st = getGameState();
    const p = st.player;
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
        this.fromPos.copy(this.heroPos);
        const dst = this.tilePos(next.x, next.y);
        this.heroTargetYaw = Math.atan2(dst.x - this.fromPos.x, dst.z - this.fromPos.z);
        this.walking = true;
        this.walkT = 0;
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
    const dst = this.tilePos(target.x, target.y);
    this.heroPos.lerpVectors(this.fromPos, dst, t);
    this.heroYaw = lerpAngle(this.heroYaw, this.heroTargetYaw, 1 - Math.exp(-dt * 16));

    if (t >= 1) {
      this.walking = false;
      this.heroTile = { x: target.x, y: target.y };
      this.heroPos.copy(dst);
      this.stepTarget = null;
      actions.worldStep(this.regionId, target.x, target.y);
      if (this.path.length === 0 && this.after && !this.immediateModal()) this.runAfter();
    }
  }

  private immediateModal(): boolean {
    const st = getGameState();
    return !!(st.dialogue || st.welcome || st.recruit || st.regionClear);
  }

  // -------------------------------------------------------------------------
  // Per-frame updates
  // -------------------------------------------------------------------------

  private updateHero(dt: number): void {
    const hero = this.hero;
    if (!hero) return;
    hero.group.position.copy(this.heroPos);
    hero.group.rotation.y = this.heroYaw;
    animateChar(hero, this.time, this.walking ? 1 : 0);

    // Trail for the companions.
    const last = this.trail[0];
    if (!last || Math.hypot(this.heroPos.x - last.x, this.heroPos.z - last.z) > TRAIL_STEP) {
      this.trail.unshift(new THREE.Vector3(this.heroPos.x, 0, this.heroPos.z));
      if (this.trail.length > TRAIL_LEN) this.trail.pop();
    }
    for (let i = 0; i < this.comps.length; i++) {
      const c = this.comps[i];
      const t = this.trail[Math.min(this.trail.length - 1, (i + 1) * FOLLOW_GAP)];
      const g = c.group;
      const dx = t.x - g.position.x;
      const dz = t.z - g.position.z;
      const dist = Math.hypot(dx, dz);
      const k = 1 - Math.exp(-dt * 9);
      g.position.x += dx * k;
      g.position.z += dz * k;
      const moving = dist > 0.08;
      if (moving) c.group.rotation.y = lerpAngle(c.group.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 12));
      else c.group.rotation.y = lerpAngle(c.group.rotation.y, this.heroYaw, 1 - Math.exp(-dt * 6));
      animateChar(c, this.time, moving ? Math.min(1, dist * 2.5) : 0);
    }
  }

  private updateScene(dt: number): void {
    const t = this.time;

    // Fog tiles fading out after a reveal.
    for (let i = this.fogFades.length - 1; i >= 0; i--) {
      const f = this.fogFades[i];
      f.t += dt;
      const k = Math.min(1, f.t / 0.45);
      (f.mesh.material as THREE.MeshLambertMaterial).opacity = 0.92 * (1 - k);
      f.mesh.position.y = 0.14 + k * 0.25;
      f.mesh.scale.setScalar(1 + k * 0.12);
      if (k >= 1) {
        this.regionGroup.remove(f.mesh);
        disposeTree(f.mesh);
        this.fogFades.splice(i, 1);
      }
    }

    // POIs.
    for (const poi of this.pois) {
      if (!poi.model.group.visible) continue;
      if (poi.pop < 1) {
        poi.pop = Math.min(1, poi.pop + dt / 0.32);
        poi.model.group.scale.setScalar(poi.baseScale * Math.max(0.01, easeOutBack(poi.pop)));
      }
      const m = poi.model;
      if (m.spin) m.spin.rotation.y = t * 1.8;
      if (m.float) m.float.position.y = (m.baseFloatY ?? 0.7) + Math.sin(t * 2.2) * 0.07;
      if (poi.kind === 'statue') {
        if (m.ring) {
          const mat = m.ring.material as THREE.MeshBasicMaterial;
          mat.opacity = poi.awake ? 0.42 + Math.sin(t * 2.6) * 0.14 : 0.52 + Math.sin(t * 2.8 + poi.tile.x) * 0.14;
        }
        if (poi.awake && m.halo) m.halo.scale.setScalar(1 + Math.sin(t * 2.4) * 0.06);
        if (poi.wake !== undefined && poi.wake > 0) {
          poi.wake = Math.max(0, poi.wake - dt / 1.6);
          const k = 1 - poi.wake;
          if (m.aura) {
            m.aura.visible = true;
            (m.aura.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k) * (1 - k);
            m.aura.scale.setScalar(0.5 + k * 3.0);
          }
          if (m.beam) {
            m.beam.visible = true;
            (m.beam.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k) * (0.55 + 0.45 * Math.sin(Math.min(1, k * 1.5) * Math.PI));
            m.beam.scale.set(1.05 - k * 0.35, 0.3 + k * 0.9, 1.05 - k * 0.35);
          }
          if (poi.wake <= 0) {
            if (m.aura) m.aura.visible = false;
            if (m.beam) m.beam.visible = false;
          }
        }
      } else if (m.ring) {
        (m.ring.material as THREE.MeshBasicMaterial).opacity = 0.62 + Math.sin(t * 2.8 + poi.tile.x) * 0.16;
      }
      if (poi.alert) {
        poi.alert.sprite.position.y = poi.alert.baseY + Math.sin(t * 2.6) * 0.08;
        const sc = 0.5 + Math.sin(t * 3.2) * 0.04;
        poi.alert.sprite.scale.set(sc, sc, 1);
      }
      if (poi.char) animateChar(poi.char, t, 0);
    }

    // Enemies + boss.
    const animEnemy = (e: EnemyEntry) => {
      if (!e.shown) return;
      if (e.pop < 1) {
        e.pop = Math.min(1, e.pop + dt / 0.3);
        e.char.group.scale.setScalar(e.baseScale * Math.max(0.01, easeOutBack(e.pop)));
      }
      animateChar(e.char, t, 0);
      (e.ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 3 + e.tile.x) * 0.16;
      if (e.label) e.label.position.y = e.char.height + 0.45 + Math.sin(t * 2) * 0.05;
    };
    for (const e of this.enemies) animEnemy(e);
    if (this.bossEntry) animEnemy(this.bossEntry);

    // Lava glow.
    if (this.lavaMat) this.lavaMat.emissiveIntensity = 0.8 + Math.sin(t * 2.4) * 0.22;

    // Drifting clouds.
    for (const c of this.clouds) c.obj.position.y = c.baseY + Math.sin(t * 0.8 + c.phase) * 0.06;

    // Light motes.
    if (this.motes) {
      const attr = this.motes.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < this.motes.data.length; i++) {
        const d = this.motes.data[i];
        arr[i * 3 + 1] = d[1] + Math.sin(t * d[4] + d[3]) * d[5];
      }
      attr.needsUpdate = true;
    }
  }

  private updateCamera(dt: number): void {
    const k = 1 - Math.exp(-dt * 7);
    this.camFocus.x += (this.heroPos.x - this.camFocus.x) * k;
    this.camFocus.z += (this.heroPos.z - this.camFocus.z) * k;
    this.camFocus.y = 0;
    this.positionCamera();
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    this.updateWalk(dt);
    this.updateHero(dt);
    this.updateScene(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  private onPointerDown = (e: PointerEvent): void => {
    if (this.pointer) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore: capture is best-effort.
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const p = this.pointer;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) > 8) p.moved = true;
    if (p.moved) {
      this.camYaw -= (e.clientX - p.lx) * 0.0075;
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
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);

    // 1) Tappable things: monsters, boss, chests, dig sites, statue, companion, portal.
    const live = this.interactables.filter((o) => {
      let cur: THREE.Object3D | null = o;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    });
    let tile: Step | null = null;
    const hits = this.raycaster.intersectObjects(live, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.tile) o = o.parent;
      if (o?.userData.tile) {
        tile = { x: o.userData.tile.x, y: o.userData.tile.y };
        break;
      }
    }

    // 2) Otherwise the ground tile under the finger.
    if (!tile) {
      const p = new THREE.Vector3();
      if (!this.raycaster.ray.intersectPlane(this.groundPlane, p)) return;
      const x = Math.round(p.x + HALF_W);
      const y = Math.round(p.z + HALF_H);
      if (!inMap(x, y)) return;
      tile = { x, y };
    }
    this.clickTile(tile.x, tile.y);
  }

  // -------------------------------------------------------------------------

  private resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
