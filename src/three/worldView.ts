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
  buildAuroradrasil,
  buildChest,
  buildCloud,
  buildDig,
  buildDragonShrine,
  buildFloatingIsle,
  buildForge,
  buildFortburgGate,
  buildHut,
  buildLantern,
  buildPillar,
  buildPortal,
  buildReeds,
  buildRock,
  buildShrine,
  buildStatue,
  buildTorii,
  buildTree,
  glowRing,
  makeAlertSprite,
  makeGlowSprite,
  makeNameSprite,
  shadowDisc,
  type PoiModel,
  type Rng,
  type TreeVariant,
} from './props';
import { batchRigidTree, batchStaticProps } from './batch';
import { cloudNoiseTexture } from './noise';
import { themeFor, type RegionTheme } from './theme';

type Step = { x: number; y: number };
type After = { type: 'spawn'; idx: number } | { type: 'boss' } | null;

const HALF_W = (MAP_W - 1) / 2;
const HALF_H = (MAP_H - 1) / 2;
const WALK_TIME = 0.2;
// Closer diorama camera: the chibi hero stays readable on a phone screen.
const CAM_BACK = 7.3;
const CAM_HEIGHT = 9.7;
const CAM_AHEAD = 0.5;
const TRAIL_STEP = 0.06;
const TRAIL_LEN = 40;
const FOLLOW_GAP = 13;
const FOG_PAD = 0.8;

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
  mesh: THREE.Sprite;
  t: number;
  baseScale: number;
}

interface AnimItem {
  obj: THREE.Object3D;
  kind: 'smoke' | 'flame' | 'glow' | 'bob' | 'drift';
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  amp: number;
  speed: number;
  baseScale: number;
  baseOpacity: number;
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

/** Soft cloud puff texture for the fading mist that lifts off a revealed tile. */
function cloudPuffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(4242);
  for (let i = 0; i < 9; i++) {
    const x = 34 + rng() * 60;
    const y = 42 + rng() * 46;
    const r = 22 + rng() * 20;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.4)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Quad builder for merged ground, water, lava and cloud meshes. */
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

const FOG_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FOG_FRAG = /* glsl */ `
  uniform sampler2D uMask;
  uniform sampler2D uNoise;
  uniform float uTime;
  uniform vec2 uMapSize;
  uniform vec2 uPlane;
  uniform float uPad;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  varying vec2 vUv;
  void main() {
    vec2 tileUv = (vUv * uPlane - vec2(uPad)) / uMapSize;
    vec2 inb = step(vec2(0.0), tileUv) * step(tileUv, vec2(1.0));
    float inside = inb.x * inb.y;
    float rev = texture2D(uMask, clamp(tileUv, 0.0, 1.0)).r * inside;
    // Revealed tiles skip the cloud shader completely.
    if (rev > 0.992) discard;
    vec2 q = tileUv * vec2(0.84, 1.0);
    float n1 = texture2D(uNoise, q + vec2(uTime * 0.007, uTime * 0.0024)).r;
    float n2 = texture2D(uNoise, q * 2.1 - vec2(uTime * 0.011, 0.0) + 0.37).g;
    float d = clamp(n1 * 0.72 + n2 * 0.45 - 0.12, 0.0, 1.0);
    float cloud = smoothstep(0.26, 0.7, d);
    vec3 col = mix(uColorA, uColorB, cloud);
    col = mix(col, uColorC, smoothstep(0.6, 0.9, n2) * 0.55);
    float rim = smoothstep(0.45, 0.62, d) * (1.0 - smoothstep(0.62, 0.82, d));
    col += uColorC * rim * 0.24;
    float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
    float alpha = (1.0 - rev) * mix(0.84, 0.99, cloud) * edge;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const LIQUID_VERT = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uShine;
  varying vec2 vP;
  void main() {
    float w1 = sin(vP.x * 2.6 + uTime * 1.4) * 0.5 + sin(vP.y * 3.2 - uTime * 1.7) * 0.5;
    float w2 = sin((vP.x + vP.y) * 4.4 + uTime * 2.0) * 0.5 + 0.5;
    float w3 = sin(vP.x * 6.0 - vP.y * 2.4 - uTime * 1.1) * 0.5 + 0.5;
    float caust = smoothstep(0.78, 0.98, w2 * 0.55 + w3 * 0.45);
    float glint = smoothstep(0.86, 1.0, sin(vP.x * 5.2 + vP.y * 3.6 + uTime * 2.4) * 0.5 + 0.5);
    vec3 col = mix(uDeep, uShallow, w1 * 0.28 + 0.5);
    col = mix(col, uShine, clamp(caust * 0.55 + glint * 0.45, 0.0, 1.0));
    gl_FragColor = vec4(col, 0.9);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const CLOUD_SEA_FRAG = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uShine;
  varying vec2 vP;
  void main() {
    vec2 p = vP * 0.27 + vec2(uTime * 0.007, uTime * 0.0024);
    float n = texture2D(uNoise, p).r;
    float n2 = texture2D(uNoise, p * 2.2 - vec2(uTime * 0.01, 0.0) + 0.21).g;
    float puff = smoothstep(0.32, 0.72, n * 0.7 + n2 * 0.42);
    vec3 col = mix(uDeep, uShallow, puff);
    col = mix(col, uShine, smoothstep(0.66, 0.92, n2 + puff * 0.2) * 0.7);
    gl_FragColor = vec4(col, 0.96);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const LAVA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uHot;
  uniform vec3 uShine;
  varying vec2 vP;
  void main() {
    float f = sin(vP.x * 4.0 + sin(vP.y * 3.0 + uTime * 1.3) * 1.5 + uTime * 1.1) * 0.5 + 0.5;
    float f2 = sin(vP.y * 5.6 + sin(vP.x * 2.6 - uTime * 0.9) * 1.8 - uTime * 0.8) * 0.5 + 0.5;
    float hot = smoothstep(0.28, 0.92, f * 0.55 + f2 * 0.55);
    vec3 col = mix(uDeep, uHot, hot);
    col = mix(col, uShine, smoothstep(0.72, 0.96, f * f2 * 1.8) * 0.65);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class WorldView {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private compact: boolean;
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
  private fogMat: THREE.ShaderMaterial | null = null;
  private fogMesh: THREE.Mesh | null = null;
  private fogMaskTex: THREE.DataTexture | null = null;
  private fogMaskData: Uint8Array | null = null;
  private fogFades: FogFade[] = [];
  private revealKey = '';
  private prevRevealed: boolean[] | null = null;
  private readonly liquidMats: { mat: THREE.ShaderMaterial }[] = [];
  private animated: AnimItem[] = [];
  private puffTex: THREE.CanvasTexture | null = null;

  private tileProps = new Map<number, THREE.Object3D[]>();
  private pois: PoiEntry[] = [];
  private enemies: EnemyEntry[] = [];
  private bossEntry: EnemyEntry | null = null;
  private interactables: THREE.Object3D[] = [];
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
    const dpr = window.devicePixelRatio || 1;
    // Phone-sized viewports get lighter pixels: 1x CSS pixels (1.0 DPR cap),
    // no MSAA at high DPR and no extra shadow pass (contact shadow discs
    // still ground everything). The 2D HUD stays at native resolution.
    this.compact = Math.min(window.innerWidth, window.innerHeight) <= 600 || window.matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: !this.compact || dpr <= 1.25, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(dpr, this.compact ? 1.0 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.compact;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = 'world3d-canvas';
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 140);
    this.scene.add(this.regionGroup);
    this.puffTex = cloudPuffTexture();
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
      this.hero.group.scale.setScalar(1.04);
      this.hero.group.add(shadowDisc(0.34, 0.24));
      this.hero.group.position.copy(this.heroPos);
      this.hero.group.rotation.y = this.heroYaw;
      this.scene.add(this.hero.group);
    }

    // Party followers (chibi, clearly visible beside the hero).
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
        c.group.scale.setScalar(0.95);
        c.group.add(shadowDisc(0.36, 0.22));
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
    this.fogMaskTex?.dispose();
    this.puffTex?.dispose();
    disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    if (el.parentElement === this.container) this.container.removeChild(el);
  }

  // -------------------------------------------------------------------------
  // Region scene
  // -------------------------------------------------------------------------

  private placeObj(obj: THREE.Object3D, x: number, z: number, ry = 0, s = 1, y = 0): THREE.Object3D {
    obj.position.set(x, y, z);
    obj.rotation.y = ry;
    if (s !== 1) obj.scale.multiplyScalar(s);
    this.regionGroup.add(obj);
    this.collectAnimated(obj);
    return obj;
  }

  private collectAnimated(root: THREE.Object3D): void {
    root.traverse((o) => {
      const ud = o.userData as Record<string, unknown>;
      let kind: AnimItem['kind'] | null = null;
      if (ud.smoke) kind = 'smoke';
      else if (ud.flame) kind = 'flame';
      else if (ud.flameGlow) kind = 'glow';
      else if (ud.bob) kind = 'bob';
      else if (ud.drift) kind = 'drift';
      if (!kind) return;
      const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
      this.animated.push({
        obj: o,
        kind,
        baseX: o.position.x,
        baseY: o.position.y,
        baseZ: o.position.z,
        phase: typeof ud.phase === 'number' ? ud.phase : this.animated.length * 1.37,
        amp: typeof ud.amp === 'number' ? ud.amp : 1,
        speed: typeof ud.speed === 'number' ? ud.speed : 1,
        baseScale: o.scale.x,
        baseOpacity: mat && 'opacity' in mat ? (mat as THREE.MeshBasicMaterial).opacity : 1,
      });
    });
  }

  private addPuff(x: number, y: number, z: number, color: THREE.ColorRepresentation, scale: number, opacity: number, speed = 1): THREE.Sprite {
    const tex = this.puffTex!;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false }));
    spr.position.set(x, y, z);
    spr.scale.set(scale, scale * 0.75, 1);
    spr.userData.bob = true;
    spr.userData.amp = 0.08;
    spr.userData.speed = speed;
    spr.userData.noCollect = true;
    return spr;
  }

  private addGlow(x: number, y: number, z: number, color: THREE.ColorRepresentation, size: number, opacity: number, bob = 0.1): THREE.Sprite {
    const spr = makeGlowSprite(color, size, opacity);
    spr.position.set(x, y, z);
    if (bob > 0) {
      spr.userData.bob = true;
      spr.userData.amp = bob;
      spr.userData.speed = 1.2;
      spr.userData.phase = x + z;
    }
    return spr;
  }

  private buildSky(th: RegionTheme, rng: Rng): void {
    const group = this.regionGroup;
    const geo = new THREE.SphereGeometry(48, 28, 18);
    const pos = geo.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    const top = new THREE.Color(th.skyTop);
    const mid = new THREE.Color(th.skyMid);
    const bottom = new THREE.Color(th.skyBottom);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 48;
      if (y > 0.08) {
        const k = Math.min(1, (y - 0.08) / 0.7);
        tmp.copy(mid).lerp(top, Math.pow(k, 0.8));
      } else {
        const k = Math.max(0, Math.min(1, (0.08 - y) / 0.3));
        tmp.copy(mid).lerp(bottom, k);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const sky = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    sky.renderOrder = -10;
    group.add(sky);

    // Glowing sun and far horizon clouds.
    const sun = makeGlowSprite(th.sun, 26, 0.8);
    sun.position.set(-15, 12, -32);
    group.add(sun);
    const sunCore = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24), new THREE.MeshBasicMaterial({ color: th.sun, fog: false }));
    sunCore.position.set(-15, 12, -33);
    sunCore.lookAt(0, 3, 0);
    group.add(sunCore);

    for (let i = 0; i < 9; i++) {
      const cloud = buildCloud(rng, th.cloud);
      cloud.scale.setScalar(4.5 + rng() * 4.5);
      cloud.position.set((rng() - 0.5) * 60, 7 + rng() * 7, -26 - rng() * 10);
      cloud.userData.drift = true;
      cloud.userData.amp = 2.5;
      cloud.userData.speed = 0.05 + rng() * 0.03;
      cloud.userData.phase = i * 1.4;
      cloud.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = new THREE.MeshBasicMaterial({ color: th.cloud, transparent: true, opacity: 0.78, fog: false });
      });
      group.add(cloud);
      this.collectAnimated(cloud);
      cloud.traverse((o) => {
        if (o !== cloud) {
          const idx = this.animated.findIndex((a) => a.obj === o);
          if (idx >= 0) this.animated.splice(idx, 1);
        }
      });
    }
  }

  private buildLandmarks(th: RegionTheme, rng: Rng): void {
    const id = this.regionId;
    if (id === 'verdantglade') {
      // Auroradrasil world tree and the Drasilgard village at its roots.
      this.placeObj(buildAuroradrasil(rng, th), 2.4, -10.6, 0.08, 0.86);
      this.placeObj(buildHut(rng, th), -7.6, -8.6, 0.5, 1.45);
      this.placeObj(buildHut(rng, th), 8.6, -8.9, -0.45, 1.35);
      this.placeObj(buildHut(rng, th), -9.0, -5.2, 1.0, 1.25);
      this.placeObj(buildHut(rng, th), 9.4, -4.4, -0.9, 1.2);
      for (const [x, z, y] of [[2.4, -9.9, 3.4], [-0.8, -9.2, 5.6], [5.4, -9.5, 6.2], [4.4, -11.4, 8.0], [-2.5, -8.0, 1.2], [6.6, -7.6, 1.3]]) {
        const glow = this.addGlow(x, y, z, 0xffe18a, 2.2 + rng() * 2.2, 0.5, 0.35);
        this.regionGroup.add(glow);
        this.animated.push({ obj: glow, kind: 'bob', baseX: x, baseY: y, baseZ: z, phase: rng() * 6, amp: 0.35, speed: 1.1, baseScale: glow.scale.x, baseOpacity: 0.5 });
      }
      for (const [x, z] of [[-6.1, -7.4], [7.2, -7.7], [-8.0, -3.6], [8.3, -2.8]]) {
        this.placeObj(buildLantern(0xffd27a, 1.1), x, z, 0, 1, 0);
      }
    } else if (id === 'cinder') {
      // Fortburg fortress gate, a forge with smoke, and glowing lava fissures.
      this.placeObj(buildFortburgGate(rng, th), 6.7, -8.7, -0.1, 1.28);
      const forge = buildForge(rng, th);
      forge.userData.phase = 1.1;
      this.placeObj(forge, -5.2, -8.9, 0.42, 1.45);
      const forge2 = buildForge(rng, th);
      forge2.userData.phase = 3.2;
      forge2.userData.speed = 1.2;
      this.placeObj(forge2, 9.9, -4.6, -1.1, 1.15);
      for (const [x, z, r] of [[-8.6, -6.2, 2.0], [-3.8, -8.7, 1.5], [8.5, -9.6, 1.4], [8.8, -1.0, 1.6]]) {
        const pool = new THREE.Mesh(
          new THREE.CircleGeometry(r, 22),
          new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.9 }),
        );
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(x, -0.045, z);
        this.regionGroup.add(pool);
        const glow = this.addGlow(x, 0.3, z, 0xff7a2a, r * 3.2, 0.5, 0.08);
        this.regionGroup.add(glow);
        this.animated.push({ obj: glow, kind: 'glow', baseX: x, baseY: 0.3, baseZ: z, phase: rng() * 6, amp: 1, speed: 2.1, baseScale: glow.scale.x, baseOpacity: 0.5 });
      }
    } else if (id === 'aqualis') {
      // Moonlit shrine and floating lanterns across the lagoon.
      this.placeObj(buildShrine(rng, th), 7.2, -9.0, -0.14, 1.3);
      this.placeObj(buildTorii(rng, th), -7.4, -8.4, 0.2, 1.75);
      for (let i = 0; i < 10; i++) {
        const x = i < 6 ? -9 + i * 3.4 : (i % 2 ? -8.4 : 8.8);
        const z = i < 6 ? -8.2 - Math.sin(i * 1.7) * 1.6 : -5 + (i - 6) * 3.2;
        const lan = buildLantern(i % 2 ? 0xffd27a : 0x8fe8ff, 0.85 + rng() * 0.35);
        lan.position.set(x, 0.18, z);
        lan.userData.bob = true;
        lan.userData.amp = 0.08;
        lan.userData.speed = 1.1 + rng() * 0.4;
        lan.userData.phase = i * 1.9;
        this.regionGroup.add(lan);
        this.collectAnimated(lan);
      }
      for (let i = 0; i < 7; i++) {
        const x = (rng() - 0.5) * 22;
        const z = -10.5 - rng() * 2.2;
        const lan = buildLantern(i % 2 ? 0xffd27a : 0x9fe8ff, 0.7 + rng() * 0.3);
        lan.position.set(x, 0.35, z);
        lan.userData.bob = true;
        lan.userData.amp = 0.16;
        lan.userData.speed = 0.8 + rng() * 0.3;
        lan.userData.phase = i * 2.3;
        this.regionGroup.add(lan);
        this.collectAnimated(lan);
      }
    } else if (id === 'loong') {
      // Bronze dragon shrine and floating isles above a sea of golden clouds.
      this.placeObj(buildDragonShrine(rng, th), 2.2, -9.8, -0.06, 1.16);
      for (const [x, y, z, s, k] of [
        [-8.8, 2.7, -9.0, 1.55, 'pillar'], [9.2, 3.3, -8.4, 1.5, 'tree'], [-10.2, 2.0, 1.2, 1.25, 'tree'],
        [10.2, 2.5, 2.8, 1.2, 'pillar'], [0.6, 5.3, -13.2, 1.7, 'pillar'], [-4.6, 4.0, -12.0, 1.15, 'tree'],
      ] as [number, number, number, number, 'tree' | 'pillar'][]) {
        const isle = buildFloatingIsle(rng, th, k);
        isle.position.set(x, y, z);
        isle.scale.setScalar(s);
        isle.userData.bob = true;
        isle.userData.amp = 0.28;
        isle.userData.speed = 0.55 + rng() * 0.25;
        isle.userData.phase = rng() * 6;
        this.regionGroup.add(isle);
        this.animated.push({ obj: isle, kind: 'bob', baseX: x, baseY: y, baseZ: z, phase: isle.userData.phase as number, amp: 0.28, speed: isle.userData.speed as number, baseScale: s, baseOpacity: 1 });
      }
      for (const [x, z, y, s] of [[-7.2, -8.2, 0.7, 2.2], [8.4, -8.8, 1.1, 2.4], [-8.8, 0.6, 0.4, 2.0], [8.6, 2.2, 0.6, 2.0]]) {
        const puff = this.addPuff(x, y, z, th.cloud, s, 0.62, 0.7);
        this.regionGroup.add(puff);
        this.animated.push({ obj: puff, kind: 'bob', baseX: x, baseY: y, baseZ: z, phase: rng() * 6, amp: 0.12, speed: 0.8, baseScale: s, baseOpacity: 0.62 });
      }
    }
  }

  private addOuterScenery(th: RegionTheme, rng: Rng): void {
    const id = this.regionId;
    const keepOut: [number, number, number][] =
      id === 'verdantglade' ? [[2.4, -10.6, 5.6], [-7.6, -8.6, 2.4], [8.6, -8.9, 2.4], [-9.0, -5.2, 2.0], [9.4, -4.4, 2.0]]
      : id === 'cinder' ? [[6.7, -8.7, 4.2], [-5.2, -8.9, 3.0], [9.9, -4.6, 2.4]]
      : id === 'aqualis' ? [[7.2, -9.0, 4.0], [-7.4, -8.4, 3.0]]
      : [[2.2, -9.8, 5.6], [-8.8, -9.0, 2.4], [9.2, -8.4, 2.4], [0.6, -13.2, 2.8]];
    const blocked = (x: number, z: number) => keepOut.some(([kx, kz, r]) => Math.hypot(x - kx, z - kz) < r);
    let placed = 0;
    for (let i = 0; i < 90 && placed < 30; i++) {
      const ang = rng() * Math.PI * 2;
      const rx = 7.0 + rng() * 8.5;
      const rz = 7.4 + rng() * 8.0;
      const x = Math.cos(ang) * rx;
      const z = Math.sin(ang) * rz;
      if (Math.abs(x) < 6.5 && Math.abs(z) < 7.0) continue;
      if (blocked(x, z)) continue;
      let kind: 'tree' | 'pine' | 'rock' | 'pillar' | 'cloud' = 'tree';
      const roll = rng();
      if (id === 'verdantglade') kind = roll < 0.62 ? 'tree' : roll < 0.8 ? 'pine' : roll < 0.94 ? 'rock' : 'pillar';
      else if (id === 'cinder') kind = roll < 0.62 ? 'rock' : roll < 0.82 ? 'pillar' : roll < 0.92 ? 'tree' : 'cloud';
      else if (id === 'aqualis') kind = roll < 0.5 ? 'pine' : roll < 0.76 ? 'rock' : roll < 0.9 ? 'pillar' : 'tree';
      else kind = roll < 0.42 ? 'pillar' : roll < 0.62 ? 'pine' : roll < 0.82 ? 'rock' : roll < 0.92 ? 'tree' : 'cloud';
      let obj: THREE.Object3D;
      if (kind === 'tree') obj = buildTree(rng, th, id === 'verdantglade' ? (rng() < 0.5 ? 'blossom' : 'round') : 'round');
      else if (kind === 'pine') obj = buildTree(rng, th, 'pine');
      else if (kind === 'rock') obj = buildRock(rng, th, id === 'aqualis' || id === 'loong' ? rng() < 0.5 : false);
      else if (kind === 'pillar') obj = buildPillar(rng, th);
      else {
        obj = buildCloud(rng, th.cloud);
        obj.position.set(x, 0.15 + rng() * 0.25, z);
        obj.scale.setScalar(1.6 + rng() * 1.4);
        obj.rotation.y = rng() * 6.28;
        this.regionGroup.add(obj);
        placed++;
        continue;
      }
      obj.position.set(x, 0, z);
      obj.rotation.y = rng() * 6.28;
      const sc = (kind === 'rock' ? 1.25 : 1.05) + rng() * 0.55;
      obj.scale.multiplyScalar(sc);
      this.regionGroup.add(obj);
      placed++;
    }
    // Outer colored lights / reeds for a rich diorama rim.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const x = Math.cos(a) * 9.6;
      const z = Math.sin(a) * 10.4;
      if (id === 'aqualis') {
        const reeds = buildReeds(rng, th);
        reeds.position.set(x, 0.06, z);
        reeds.scale.setScalar(1.9);
        this.regionGroup.add(reeds);
        const lan = buildLantern(i % 2 ? 0xffd27a : 0x9fe8ff, 0.95);
        lan.position.set(x + 0.9, 0.25, z + 0.5);
        lan.userData.bob = true;
        lan.userData.amp = 0.09;
        lan.userData.speed = 1.1;
        lan.userData.phase = i * 1.3;
        this.regionGroup.add(lan);
        this.animated.push({ obj: lan, kind: 'bob', baseX: lan.position.x, baseY: 0.25, baseZ: lan.position.z, phase: i * 1.3, amp: 0.09, speed: 1.1, baseScale: 0.95, baseOpacity: 1 });
      } else if (id === 'verdantglade') {
        const spr = buildTree(rng, th, 'blossom');
        spr.position.set(x, 0, z);
        spr.scale.multiplyScalar(1.35);
        this.regionGroup.add(spr);
      }
    }
  }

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
    sun.position.set(7, 14, 8);
    sun.castShadow = !this.compact;
    sun.shadow.mapSize.set(512, 512);
    const sc = sun.shadow.camera;
    sc.left = -9;
    sc.right = 9;
    sc.top = 9;
    sc.bottom = -9;
    sc.near = 1;
    sc.far = 40;
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.04;
    group.add(sun, sun.target);
    // A soft cool fill light separates the diorama from the sky.
    const rim = new THREE.DirectionalLight(0xbfd8ff, 0.55);
    rim.position.set(-8, 6, -9);
    group.add(rim);

    this.buildSky(th, rng);

    // Wide diorama island with a brighter top shelf under the map.
    const base = new THREE.Mesh(
      new THREE.CircleGeometry(52, 48),
      new THREE.MeshLambertMaterial({ color: th.base }),
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.08;
    base.receiveShadow = true;
    group.add(base);
    const plateau = new THREE.Mesh(
      new THREE.CircleGeometry(10.6, 40),
      new THREE.MeshLambertMaterial({ color: new THREE.Color(th.base).offsetHSL(0, 0.03, 0.045) }),
    );
    plateau.rotation.x = -Math.PI / 2;
    plateau.position.y = -0.03;
    plateau.receiveShadow = true;
    group.add(plateau);
    for (const [x, z, r] of [[-7.5, -4.5, 2.6], [8.2, 3.6, 2.4], [0, 8.6, 2.8], [-8.4, 4.2, 2.2]]) {
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(r, 16),
        new THREE.MeshLambertMaterial({ color: new THREE.Color(th.grass).offsetHSL(0, 0.02, 0.04) }),
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, -0.02, z);
      pad.receiveShadow = true;
      group.add(pad);
    }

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
    const tuftGeo = new THREE.ConeGeometry(0.055, 0.19, 4);
    const flowerMats = th.flowers.map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.16, flatShading: true }));
    const pebbleMats = [
      new THREE.MeshLambertMaterial({ color: new THREE.Color(th.rock).offsetHSL(0, 0, -0.05).getHex(), flatShading: true }),
      new THREE.MeshLambertMaterial({ color: new THREE.Color(th.rock).offsetHSL(0, 0.02, 0.08).getHex(), flatShading: true }),
    ];
    const edgeMat = new THREE.MeshLambertMaterial({ color: th.pathEdge, flatShading: true });
    const slabMats = [
      new THREE.MeshLambertMaterial({ color: new THREE.Color(th.path).offsetHSL(0, 0, 0.05).getHex(), flatShading: true }),
      new THREE.MeshLambertMaterial({ color: new THREE.Color(th.path).offsetHSL(0, 0, -0.04).getHex(), flatShading: true }),
    ];
    const cloudLoong = regionId === 'loong';
    const isAqualis = regionId === 'aqualis';
    const isCinder = regionId === 'cinder';
    const isVerdant = regionId === 'verdantglade';
    const hutTiles = new Set(['0,0', '9,0']);

    const neighbor = (x: number, y: number): string => {
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '';
      return this.region.map[y][x];
    };

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const ch = this.region.map[y][x];
        const idx = y * MAP_W + x;
        const cx = wx(x);
        const cz = wz(y);
        const key = `${x},${y}`;

        // ---- Ground color per tile (soft, painterly variation instead of a checkerboard) ----
        let color: THREE.Color;
        if (ch === ',') color = new THREE.Color(th.grass);
        else if (ch === 'p') color = new THREE.Color(th.path);
        else if (ch === '.') color = new THREE.Color(th.floor).lerp(new THREE.Color(th.floorAlt), 0.5 + 0.5 * Math.sin(x * 1.7 + y * 2.3));
        else if (ch === '~') color = cloudLoong ? new THREE.Color(th.cloud).multiplyScalar(0.72) : new THREE.Color(th.water).multiplyScalar(0.4);
        else if (ch === 'l') color = new THREE.Color(0x451a12);
        else color = new THREE.Color(th.wall);
        color.offsetHSL((rng() - 0.5) * 0.018, 0, (rng() - 0.5) * 0.055);
        ground.add(cx, cz, 0, color);

        if (ch === '~') {
          if (cloudLoong) cloudTiles.add(cx, cz, 0.06, new THREE.Color(th.cloud));
          else water.add(cx, cz, 0.06, new THREE.Color(th.water));
        } else if (ch === 'l') {
          lava.add(cx, cz, 0.065, new THREE.Color(th.lava));
        }

        // ---- Wall and ground props ----
        const props: THREE.Object3D[] = [];
        const put = (obj: THREE.Object3D, ox = 0, oz = 0, ry = 0, oy = 0, s = 1) => {
          obj.position.set(cx + ox, oy, cz + oz);
          obj.rotation.y = ry;
          if (s !== 1) obj.scale.multiplyScalar(s);
          group.add(obj);
          this.collectAnimated(obj);
          props.push(obj);
          return obj;
        };

        // Path edges and stepping stones.
        if (ch === 'p') {
          const edges: [number, number, number, number][] = [];
          if (neighbor(x, y - 1) !== 'p') edges.push([0, -0.47, 1.0, 0.07]);
          if (neighbor(x, y + 1) !== 'p') edges.push([0, 0.47, 1.0, 0.07]);
          if (neighbor(x - 1, y) !== 'p') edges.push([-0.47, 0, 0.07, 1.0]);
          if (neighbor(x + 1, y) !== 'p') edges.push([0.47, 0, 0.07, 1.0]);
          for (const [ox, oz, w, d] of edges) {
            const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), edgeMat);
            e.position.set(cx + ox, 0.025, cz + oz);
            e.receiveShadow = true;
            group.add(e);
            props.push(e);
          }
          const slabCount = special.has(key) ? 1 : 2 + Math.floor(rng() * 2);
          for (let i = 0; i < slabCount; i++) {
            const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.15 + rng() * 0.07, 0.17 + rng() * 0.07, 0.022, 7), slabMats[(i + x + y) % 2]);
            slab.position.set(cx + (rng() - 0.5) * 0.56, 0.015, cz + (rng() - 0.5) * 0.56);
            slab.rotation.y = rng() * 3;
            group.add(slab);
            props.push(slab);
          }
        }

        if (ch === 't') {
          if (isVerdant && hutTiles.has(key)) {
            put(buildHut(rng, th), 0, 0.04, 0.05, 0, 1.02);
          } else {
            const variant: TreeVariant = isCinder ? 'round' : regionId === 'aqualis' ? 'pine' : rng() < 0.45 ? 'blossom' : rng() < 0.7 ? 'round' : 'pine';
            put(buildTree(rng, th, variant), (rng() - 0.5) * 0.14, (rng() - 0.5) * 0.14, rng() * 6.28, 0, 0.92 + rng() * 0.32);
          }
        } else if (ch === '^') {
          put(buildRock(rng, th, isCinder), (rng() - 0.5) * 0.12, (rng() - 0.5) * 0.12, rng() * 6.28, 0, 1.3 + rng() * 0.25);
        } else if (ch === 'r') {
          if (isCinder && rng() < 0.34) put(buildRock(rng, th, true), 0, 0, rng() * 6.28, 0, 1.0);
          else put(buildRock(rng, th, isCinder && rng() < 0.4), (rng() - 0.5) * 0.12, (rng() - 0.5) * 0.12, rng() * 6.28, 0, 1.15 + rng() * 0.25);
        } else if (ch === 'k') {
          if (isAqualis) {
            put(buildTorii(rng, th), 0, 0, 0, 0, 1.0);
          } else {
            put(buildRock(rng, th), 0, 0, rng() * 6.28, 0, 1.2);
          }
        } else if (ch === 'x') {
          put(buildPillar(rng, th), (rng() - 0.5) * 0.1, (rng() - 0.5) * 0.1, rng() * 0.5 - 0.25, 0, 1.0);
          if (regionId === 'loong') {
            const orb = put(buildLantern(0x7fffe0, 0.75), 0.3, 0.25, 0, 0.35, 1);
            orb.userData.bob = true;
            orb.userData.amp = 0.09;
          }
        } else if (ch === '~' && cloudLoong) {
          // Puffy cloud sea with a few floating ruins.
          if (!special.has(key) && rng() < 0.22) {
            const cloud = buildCloud(rng, th.cloud);
            const baseY = 0.16 + rng() * 0.12;
            cloud.position.set(cx + (rng() - 0.5) * 0.25, baseY, cz + (rng() - 0.5) * 0.25);
            cloud.scale.setScalar(0.95 + rng() * 0.4);
            group.add(cloud);
            props.push(cloud);
            this.clouds.push({ obj: cloud, baseY, phase: rng() * 6.28 });
          }
        } else if (ch === '~' && !cloudLoong) {
          // Aqualis lanterns / lotus, Verdantglade lily pads. All decorative, on water only.
          if (!special.has(key) && rng() < (isAqualis ? 0.4 : 0.28)) {
            const lan = buildLantern(isAqualis && rng() < 0.55 ? 0xffd27a : isAqualis ? 0x9fe8ff : 0xfff0c0, 0.6 + rng() * 0.25);
            lan.position.set(cx + (rng() - 0.5) * 0.4, 0.2, cz + (rng() - 0.5) * 0.4);
            lan.userData.bob = true;
            lan.userData.amp = 0.06;
            lan.userData.speed = 1.2;
            lan.userData.phase = rng() * 6;
            group.add(lan);
            this.collectAnimated(lan);
            props.push(lan);
          } else if (!special.has(key) && rng() < 0.35) {
            const pad = new THREE.Mesh(
              new THREE.CylinderGeometry(0.23, 0.25, 0.025, 9),
              new THREE.MeshLambertMaterial({ color: th.leaf[1], flatShading: true }),
            );
            pad.position.set(cx + (rng() - 0.5) * 0.5, 0.085, cz + (rng() - 0.5) * 0.5);
            group.add(pad);
            props.push(pad);
            if (isAqualis) {
              const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshLambertMaterial({ color: 0xffc4dc, emissive: 0x6a2040, emissiveIntensity: 0.35, flatShading: true }));
              bud.position.copy(pad.position).setY(0.17);
              group.add(bud);
              props.push(bud);
            }
          }
          if (isAqualis && !special.has(key) && rng() < 0.25) {
            const reeds = buildReeds(rng, th);
            const ox = rng() < 0.5 ? -0.38 : 0.38;
            const oz = rng() < 0.5 ? -0.38 : 0.38;
            reeds.position.set(cx + ox, 0.07, cz + oz);
            group.add(reeds);
            props.push(reeds);
          }
        } else if (ch === 'l') {
          if (rng() < 0.45) {
            const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xffd36b }));
            ember.position.set(cx + (rng() - 0.5) * 0.5, 0.14, cz + (rng() - 0.5) * 0.5);
            ember.userData.bob = true;
            ember.userData.amp = 0.07;
            ember.userData.phase = rng() * 6;
            group.add(ember);
            props.push(ember);
            this.collectAnimated(ember);
          }
        } else if (!special.has(key) && ch !== '~') {
          // Grass tufts, wildflowers, and pebbles.
          const tuftChance = ch === ',' ? 0.78 : ch === '.' ? (regionId === 'loong' ? 0.34 : 0.26) : 0;
          if (tuftChance > 0 && rng() < tuftChance) {
            const n = 1 + Math.floor(rng() * 2);
            for (let i = 0; i < n; i++) {
              const tuft = new THREE.Mesh(tuftGeo, tuftMats[Math.floor(rng() * tuftMats.length)]);
              tuft.position.set(cx + (rng() - 0.5) * 0.66, 0.085, cz + (rng() - 0.5) * 0.66);
              tuft.rotation.y = rng() * 3;
              tuft.rotation.z = (rng() - 0.5) * 0.3;
              tuft.scale.setScalar(0.85 + rng() * 0.5);
              group.add(tuft);
              props.push(tuft);
            }
            if (rng() < (isCinder ? 0.22 : 0.45)) {
              const flower = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), flowerMats[Math.floor(rng() * flowerMats.length)]);
              flower.position.set(cx + (rng() - 0.5) * 0.62, 0.17, cz + (rng() - 0.5) * 0.62);
              flower.rotation.y = rng() * 3;
              group.add(flower);
              props.push(flower);
            }
          } else if (ch === '.' && rng() < 0.18) {
            const pebble = new THREE.Mesh(
              new THREE.DodecahedronGeometry(0.055 + rng() * 0.035, 0),
              pebbleMats[Math.floor(rng() * 2)],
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

    // ---- Animated liquid / lava / cloud-sea materials ----
    const waterMat = new THREE.ShaderMaterial({
      vertexShader: LIQUID_VERT,
      fragmentShader: WATER_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color(th.waterDeep ?? th.water) },
        uShallow: { value: new THREE.Color(th.water) },
        uShine: { value: new THREE.Color(th.mote).lerp(new THREE.Color(0xffffff), 0.35) },
      },
      transparent: true,
    });
    const waterMesh = water.build(waterMat);
    if (waterMesh) {
      group.add(waterMesh);
      this.liquidMats.push({ mat: waterMat });
    }

    const lavaMat = new THREE.ShaderMaterial({
      vertexShader: LIQUID_VERT,
      fragmentShader: LAVA_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color(0x7a1c0e) },
        uHot: { value: new THREE.Color(0xff7a1f) },
        uShine: { value: new THREE.Color(0xffe07a) },
      },
    });
    const lavaMesh = lava.build(lavaMat);
    if (lavaMesh) {
      group.add(lavaMesh);
      this.liquidMats.push({ mat: lavaMat });
    }

    const cloudMat = new THREE.ShaderMaterial({
      vertexShader: LIQUID_VERT,
      fragmentShader: CLOUD_SEA_FRAG,
      uniforms: {
        uNoise: { value: cloudNoiseTexture() },
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color(th.waterDeep ?? 0xc9a86a) },
        uShallow: { value: new THREE.Color(th.cloud) },
        uShine: { value: new THREE.Color(0xfff8e6) },
      },
      transparent: true,
    });
    const cloudFloor = cloudTiles.build(cloudMat);
    if (cloudFloor) {
      group.add(cloudFloor);
      this.liquidMats.push({ mat: cloudMat });
    }

    // ---- Region landmarks, outer scenery ----
    this.buildLandmarks(th, rng);
    this.addOuterScenery(th, rng);

    // ---- Soft cloud veil (unrevealed tiles) ----
    this.buildFogPlane(th);

    // ---- Interactive objects, enemies and ambient motes ----
    this.buildPois(group);
    this.buildEnemies(group, rng);
    this.buildMotes(group);

    // ---- Merge static scenery so the scene draws in a few batches ----
    this.optimizeRegion();
  }

  /**
   * Collapse static meshes into vertex-colored batches. Tiles keep their own
   * batches so unrevealed props can still be hidden; animated subtrees, POIs
   * and enemies are never touched.
   */
  private optimizeRegion(): void {
    const group = this.regionGroup;
    group.updateMatrixWorld(true);

    const dynamic = new Set<THREE.Object3D>();
    const mark = (o: THREE.Object3D): void => {
      o.traverse((c) => dynamic.add(c));
    };
    for (const a of this.animated) mark(a.obj);
    for (const c of this.clouds) mark(c.obj);
    for (const p of this.pois) {
      mark(p.model.group);
      if (p.char) mark(p.char.group);
      if (p.alert) mark(p.alert.sprite);
    }
    for (const e of this.enemies) {
      mark(e.char.group);
      mark(e.ring);
      if (e.label) mark(e.label);
    }
    if (this.bossEntry) {
      mark(this.bossEntry.char.group);
      mark(this.bossEntry.ring);
      if (this.bossEntry.label) mark(this.bossEntry.label);
    }
    if (this.motes) mark(this.motes.points);
    // Some flags are set after collectAnimated ran; keep those subtrees too.
    const flagged: THREE.Object3D[] = [];
    group.traverse((o) => {
      const ud = o.userData as Record<string, unknown>;
      if (ud && (ud.smoke || ud.flame || ud.flameGlow || ud.bob || ud.drift)) flagged.push(o);
    });
    for (const o of flagged) mark(o);

    const collect = (root: THREE.Object3D, out: THREE.Mesh[]): void => {
      if (dynamic.has(root)) return;
      if ((root as THREE.Mesh).isMesh) out.push(root as THREE.Mesh);
      for (const child of root.children) collect(child, out);
    };
    const prune = (root: THREE.Object3D): void => {
      if (dynamic.has(root) || (root as THREE.Mesh).isMesh) return;
      for (const child of [...root.children]) prune(child);
      if ((root as THREE.Group).isGroup && root.children.length === 0) root.removeFromParent();
    };

    // 1) One or two batches per tile keep tile-level fog hiding intact.
    for (const [idx, props] of this.tileProps) {
      const meshes: THREE.Mesh[] = [];
      for (const prop of props) collect(prop, meshes);
      if (meshes.length === 0) continue;
      const batches = batchStaticProps(group, meshes, { cast: 'any', receive: 'any' });
      for (const prop of props) prune(prop);
      const keep = props.filter((p) => p.parent === group);
      this.tileProps.set(idx, [...keep, ...batches]);
    }

    // 2) Moving groups (lanterns, floating isles, sky clouds, POIs) keep their
    // own transform, but their static contents still merge inside each group.
    const animatedObjs = new Set<THREE.Object3D>();
    for (const a of this.animated) animatedObjs.add(a.obj);
    const nonRootFlagged = (o: THREE.Object3D): boolean => {
      const ud = o.userData as Record<string, unknown>;
      return !!(ud.smoke || ud.flame || ud.flameGlow || ud.bob || ud.drift);
    };
    const rigidDone = new Set<THREE.Object3D>();
    const runRigid = (root: THREE.Object3D, extraSkip?: Set<THREE.Object3D>): void => {
      if (!(root as THREE.Group).isGroup || rigidDone.has(root)) return;
      rigidDone.add(root);
      const skip = new Set<THREE.Object3D>(extraSkip ?? []);
      root.traverse((o) => {
        if (o !== root && (animatedObjs.has(o) || nonRootFlagged(o))) skip.add(o);
      });
      batchRigidTree(root, skip, { cast: 'any', receive: 'any', mergeSharedTransparent: true });
    };
    const rigidCandidates: THREE.Object3D[] = [];
    for (const a of this.animated) if ((a.obj as THREE.Group).isGroup) rigidCandidates.push(a.obj);
    for (const o of flagged) if ((o as THREE.Group).isGroup) rigidCandidates.push(o);
    for (const c of this.clouds) rigidCandidates.push(c.obj);
    for (const p of this.pois) {
      // The statue changes its stone material when it wakes, so leave it as authored.
      if (p.kind === 'statue' || p.kind === 'companion') continue;
      const skip = new Set<THREE.Object3D>();
      for (const ref of [p.model.ring, p.model.halo, p.model.aura, p.model.beam]) if (ref) skip.add(ref);
      runRigid(p.model.group, skip);
    }
    for (const root of rigidCandidates) runRigid(root);

    // 3) Landmarks, outer scenery and sky decor merge into a few global batches.
    const tileOwned = new Set<THREE.Object3D>();
    const markOwned = (o: THREE.Object3D): void => {
      o.traverse((c) => tileOwned.add(c));
    };
    for (const props of this.tileProps.values()) for (const p of props) markOwned(p);
    const leftovers: THREE.Mesh[] = [];
    const collectLeft = (root: THREE.Object3D): void => {
      if (dynamic.has(root) || tileOwned.has(root)) return;
      if ((root as THREE.Mesh).isMesh) leftovers.push(root as THREE.Mesh);
      for (const child of root.children) collectLeft(child);
    };
    for (const child of [...group.children]) collectLeft(child);
    if (leftovers.length > 0) batchStaticProps(group, leftovers, { cast: 'per', receive: 'per' });
  }

  private buildFogPlane(th: RegionTheme): void {
    const W = MAP_W + FOG_PAD * 2;
    const H = MAP_H + FOG_PAD * 2;
    const data = new Uint8Array(MAP_W * MAP_H * 4);
    const tex = new THREE.DataTexture(data, MAP_W, MAP_H, THREE.RGBAFormat);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    this.fogMaskTex = tex;
    this.fogMaskData = data;

    const colA = new THREE.Color(th.fogTile);
    const colB = new THREE.Color(th.mist);
    const colC = new THREE.Color(th.cloud).lerp(new THREE.Color(0xffffff), 0.3);
    const mat = new THREE.ShaderMaterial({
      vertexShader: FOG_VERT,
      fragmentShader: FOG_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMask: { value: tex },
        uNoise: { value: cloudNoiseTexture() },
        uTime: { value: 0 },
        uMapSize: { value: new THREE.Vector2(MAP_W, MAP_H) },
        uPlane: { value: new THREE.Vector2(W, H) },
        uPad: { value: FOG_PAD },
        uColorA: { value: colA.lerp(colB, 0.42) },
        uColorB: { value: colB },
        uColorC: { value: colC },
      },
    });
    const geo = new THREE.PlaneGeometry(W, H);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.2;
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    this.fogMat = mat;
    this.fogMesh = mesh;
    this.regionGroup.add(mesh);
  }

  private clearRegion(): void {
    disposeTree(this.regionGroup);
    this.regionGroup.clear();
    this.tileProps.clear();
    this.pois = [];
    this.enemies = [];
    this.bossEntry = null;
    this.interactables = [];
    this.fogMat = null;
    this.fogMesh = null;
    if (this.fogMaskTex) {
      this.fogMaskTex.dispose();
      this.fogMaskTex = null;
      this.fogMaskData = null;
    }
    this.fogFades = [];
    this.revealKey = '';
    this.prevRevealed = null;
    this.liquidMats.length = 0;
    this.animated = [];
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
      const e = attach(buildChest(), x, y, 1.12);
      e.kind = 'chest';
      e.key = `t${i}`;
      this.pois.push(e);
    });

    r.digs.forEach(([x, y], i) => {
      const e = attach(buildDig(), x, y, 1.08);
      e.kind = 'dig';
      e.key = `d${i}`;
      this.pois.push(e);
    });

    {
      const model = buildStatue();
      const e = attach(model, r.statue[0], r.statue[1], 1.16);
      // Sit the statue toward the back of its tile so the hero can stand in front of it.
      model.group.position.set(wx(r.statue[0]) - 0.16, 0, wz(r.statue[1]) - 0.26);
      e.kind = 'statue';
      e.key = 'statue';
      e.awaken = (burst = true) => {
        const ring = model.ring;
        if (ring) {
          (ring.material as THREE.MeshBasicMaterial).color.setHex(0xffd36b);
          ring.scale.setScalar(1.18);
        }
        (model.halo.material as THREE.Material).dispose();
        model.halo.material = new THREE.MeshLambertMaterial({ color: 0xfff0b0, emissive: 0xffc246, emissiveIntensity: 1.5, flatShading: true });
        (model.glow.material as THREE.Material).dispose();
        model.glow.material = new THREE.MeshLambertMaterial({ color: 0xe8fff4, emissive: 0x6fe8b0, emissiveIntensity: 1.6, flatShading: true });
        model.stoneMat.emissive.setHex(0xffb347);
        model.stoneMat.emissiveIntensity = 0.14;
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
        ch.group.scale.setScalar(1.02);
        ch.group.position.set(wx(r.companion.pos[0]), 0, wz(r.companion.pos[1]));
        ch.group.rotation.y = 0.35;
        ch.group.visible = false;
        ch.group.userData.tile = { x: r.companion.pos[0], y: r.companion.pos[1] };
        ch.group.add(shadowDisc(0.36, 0.22));
        group.add(ch.group);
        const alert = makeAlertSprite();
        const baseY = ch.topY + 0.42;
        alert.position.set(0, baseY, 0);
        ch.group.add(alert);
        this.interactables.push(ch.group);
        this.pois.push({
          kind: 'companion',
          key: 'companion',
          tile: { x: r.companion.pos[0], y: r.companion.pos[1] },
          model: { group: ch.group },
          char: ch,
          baseScale: 1.02,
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
      m.group.scale.setScalar(1.14);
      m.group.visible = false;
      m.group.userData.tile = { x: bx, y: by };
      group.add(m.group);
      this.interactables.push(m.group);
      this.pois.push({ kind: 'portal', key: 'portal', tile: { x: bx, y: by }, model: m, baseScale: 1.14, shown: false, pop: 0 });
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
      ch.group.add(shadowDisc(0.36, 0.22));
      ch.group.position.set(wx(x), 0, wz(y));
      ch.group.rotation.y = (rng() - 0.5) * 1.4;
      ch.group.visible = false;
      ch.group.userData.tile = { x, y };
      group.add(ch.group);
      const ring = glowRing(0xff6b7a, 0.34, 0.58);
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
      ch.group.rotation.y = Math.PI + 0.15;
      ch.group.visible = false;
      ch.group.userData.tile = { x: bx, y: by };
      group.add(ch.group);
      const ring = glowRing(0xffb347, 0.5, 0.7);
      ring.position.x = wx(bx);
      ring.position.z = wz(by);
      ring.visible = false;
      group.add(ring);
      const label = makeNameSprite(`${r.boss.name} · Hieromon`, '#ffe1c0');
      label.position.set(wx(bx), ch.height + 0.42, wz(by));
      label.visible = false;
      group.add(label);
      this.interactables.push(ch.group);
      this.bossEntry = { idx: -1, tile: { x: bx, y: by }, char: ch, ring, baseScale: base, shown: false, pop: 0, label };
    }
  }

  private buildMotes(group: THREE.Group): void {
    const COUNT = 96;
    const base = new Float32Array(COUNT * 3);
    const data: number[][] = [];
    const rng = mulberry32(1234);
    const cinder = this.regionId === 'cinder';
    for (let i = 0; i < COUNT; i++) {
      const x = (rng() - 0.5) * 14;
      const z = (rng() - 0.5) * 16;
      const y0 = cinder ? 0.2 + rng() * 2.0 : 0.25 + rng() * 2.8;
      base[i * 3] = x;
      base[i * 3 + 1] = y0;
      base[i * 3 + 2] = z;
      data.push([x, y0, z, rng() * 6.28, cinder ? 1.2 + rng() * 1.4 : 0.25 + rng() * 0.45, 0.3 + rng() * 0.8]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
    const mat = new THREE.PointsMaterial({
      color: this.theme.mote,
      size: cinder ? 0.13 : 0.17,
      map: softDotTexture(),
      transparent: true,
      opacity: 0.92,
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

    if (this.fogMaskData && this.fogMaskTex) {
      const data = this.fogMaskData;
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          const row = MAP_H - 1 - y;
          const p = (row * MAP_W + x) * 4;
          const v = prog.revealed[y * MAP_W + x] ? 255 : 0;
          data[p] = v;
          data[p + 1] = v;
          data[p + 2] = v;
          data[p + 3] = 255;
        }
      }
      this.fogMaskTex.needsUpdate = true;
    }

    // A fully explored region has no fog left to draw: skip the full-screen
    // transparent pass entirely.
    if (this.fogMesh) this.fogMesh.visible = prog.revealed.some((r) => !r);

    // Hide props that stand on unrevealed tiles.
    for (let i = 0; i < MAP_W * MAP_H; i++) {
      const props = this.tileProps.get(i);
      if (!props) continue;
      const show = !!prog.revealed[i];
      for (const o of props) o.visible = show;
    }
  }

  private addFogFade(x: number, y: number): void {
    if (!this.puffTex) return;
    const col = new THREE.Color(this.theme.mist).lerp(new THREE.Color(0xffffff), 0.2);
    const mat = new THREE.SpriteMaterial({ map: this.puffTex, color: col, transparent: true, opacity: 0.88, depthWrite: false });
    const spr = new THREE.Sprite(mat);
    const baseScale = 1.85;
    spr.position.set(wx(x), 0.38, wz(y));
    spr.scale.set(baseScale, baseScale * 0.75, 1);
    spr.renderOrder = 6;
    this.regionGroup.add(spr);
    this.fogFades.push({ mesh: spr, t: 0, baseScale });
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
      this.comps[i].group.position.set(t.x, 0, t.z + 0.16);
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
    this.camera.lookAt(this.camFocus.x - sy * CAM_AHEAD, 0.72, this.camFocus.z - cy * CAM_AHEAD);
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
    return !!(st.dialogue || st.welcome || st.recruit || st.regionClear || st.gachaReveal);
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
      const dx = t.x + (i === 0 ? 0.2 : -0.2) - g.position.x;
      const dz = t.z + 0.16 - g.position.z;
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

    // Fog puffs fading out after a reveal.
    for (let i = this.fogFades.length - 1; i >= 0; i--) {
      const f = this.fogFades[i];
      f.t += dt;
      const k = Math.min(1, f.t / 0.62);
      const mat = f.mesh.material as THREE.SpriteMaterial;
      mat.opacity = 0.88 * Math.pow(1 - k, 1.3);
      f.mesh.position.y = 0.38 + k * 0.62;
      const sc = f.baseScale * (1 + k * 0.55);
      f.mesh.scale.set(sc, sc * 0.75, 1);
      mat.rotation += dt * 0.5;
      if (k >= 1) {
        this.regionGroup.remove(f.mesh);
        mat.dispose();
        this.fogFades.splice(i, 1);
      }
    }

    if (this.fogMat) this.fogMat.uniforms.uTime.value = t;
    for (const lm of this.liquidMats) lm.mat.uniforms.uTime.value = t;

    // Animated landmark parts: smoke, flames, glows, floating isles and drifting sky clouds.
    for (const a of this.animated) {
      if (a.kind === 'smoke') {
        const prog = ((t * 0.3 + a.phase * 0.17) % 1 + 1) % 1;
        a.obj.position.y = a.baseY + prog * 1.25;
        a.obj.position.x = a.baseX + Math.sin(t * 0.9 + a.phase) * 0.25 + prog * 0.22;
        const s = 0.75 + prog * 1.15;
        a.obj.scale.setScalar(s);
        const mat = (a.obj as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = 0.4 * (1 - prog);
      } else if (a.kind === 'flame') {
        a.obj.scale.y = 1 + Math.sin(t * 9 + a.phase) * 0.16;
        a.obj.scale.x = 0.92 + Math.sin(t * 11 + a.phase) * 0.08;
        a.obj.rotation.y = t * 2.2;
      } else if (a.kind === 'glow') {
        const s = a.baseScale * (1 + Math.sin(t * a.speed * 2.2 + a.phase) * 0.1);
        a.obj.scale.set(s, s, 1);
        const mat = (a.obj as THREE.Sprite).material as THREE.SpriteMaterial;
        mat.opacity = a.baseOpacity * (0.82 + Math.sin(t * a.speed * 2.6 + a.phase) * 0.18);
      } else if (a.kind === 'bob') {
        a.obj.position.y = a.baseY + Math.sin(t * a.speed + a.phase) * (a.amp > 0.5 ? 0.075 : a.amp);
        if (a.amp > 0.2 && a.amp < 0.5) a.obj.position.x = a.baseX + Math.sin(t * 0.6 + a.phase) * 0.18;
      } else if (a.kind === 'drift') {
        a.obj.position.x = a.baseX + Math.sin(t * a.speed + a.phase) * a.amp;
      }
    }
    // Sky clouds use local child positions; fix their group drift with a simple sine on the stored baseX.
    for (const c of this.clouds) c.obj.position.y = c.baseY + Math.sin(t * 0.8 + c.phase) * 0.06;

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
        const wake = poi.wake ?? 0;
        if (wake > 0) {
          poi.wake = Math.max(0, wake - dt / 1.6);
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
        const sc = 0.44 + Math.sin(t * 3.2) * 0.035;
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
      if (e.label) e.label.position.y = e.char.height + 0.42 + Math.sin(t * 2) * 0.05;
    };
    for (const e of this.enemies) animEnemy(e);
    if (this.bossEntry) animEnemy(this.bossEntry);

    // Light motes.
    if (this.motes) {
      const attr = this.motes.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < this.motes.data.length; i++) {
        const d = this.motes.data[i];
        arr[i * 3] = d[0] + Math.sin(t * d[4] * 0.5 + d[3]) * 0.22;
        arr[i * 3 + 1] = d[1] + Math.sin(t * d[4] + d[3]) * d[5];
        arr[i * 3 + 2] = d[2] + Math.cos(t * d[4] * 0.4 + d[3]) * 0.2;
      }
      attr.needsUpdate = true;
      const mat = this.motes.points.material as THREE.PointsMaterial;
      mat.opacity = 0.78 + Math.sin(t * 1.6) * 0.1;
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
