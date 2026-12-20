import * as THREE from 'three';
import { GRID_H, GRID_W, type BattleState, type BattleUnit, type FxItem } from '../game/battle';
import type { PlayerState, RegionDef } from '../game/types';
import { COMPANION_MAP } from '../game/companions';
import {
  animateChar,
  buildCompanion,
  buildHero,
  buildMob,
  disposeTree,
  playAction,
  setCharFlash,
  type BuiltChar,
  type CharAction,
} from './chars';
import {
  buildAuroradrasil,
  buildCloud,
  buildDragonShrine,
  buildFloatingIsle,
  buildForge,
  buildFortburgGate,
  buildHut,
  buildLantern,
  buildPillar,
  buildReeds,
  buildRock,
  buildShrine,
  buildTorii,
  buildTree,
  glowRing,
  makeGlowSprite,
  shadowDisc,
  type Rng,
} from './props';
import { batchRigidTree, batchStaticProps } from './batch';
import { cloudNoiseTexture } from './noise';
import { themeFor, type RegionTheme } from './theme';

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

function easeOutCubic(k: number): number {
  return 1 - Math.pow(1 - k, 3);
}

function easeOutBack(k: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
}

// ---------------------------------------------------------------------------
// FX textures (shared by all battle effects)
// ---------------------------------------------------------------------------

function radialTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function starTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 60);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 60 : 11;
    const x = 64 + Math.cos(ang) * r;
    const y = 64 + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function plusTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 60);
  g.addColorStop(0, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.2)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffffff';
  const arm = 46;
  const th = 16;
  ctx.fillRect(64 - th / 2, 64 - arm, th, arm * 2);
  ctx.fillRect(64 - arm, 64 - th / 2, arm * 2, th);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function puffTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(9191);
  for (let i = 0; i < 8; i++) {
    const x = 36 + rng() * 56;
    const y = 40 + rng() * 48;
    const r = 22 + rng() * 18;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.38)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Merged quad batch (called "decor" to avoid confusion with the props helper). */
class QuadDecor {
  pos: number[] = [];
  col: number[] = [];
  idx: number[] = [];

  add(x: number, z: number, y: number, color: THREE.Color, sx = 1, sz = 1): void {
    const hx = sx / 2;
    const hz = sz / 2;
    const base = this.pos.length / 3;
    this.pos.push(x - hx, y, z + hz, x + hx, y, z + hz, x + hx, y, z - hz, x - hx, y, z - hz);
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

function roundedSlab(w: number, d: number, r: number, h: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hd = d / 2;
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 8 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// ---------------------------------------------------------------------------
// Arena shaders (lava, water, golden cloud sea)
// ---------------------------------------------------------------------------

const LIQUID_VERT = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LAVA_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vP;
  void main() {
    float f = sin(vP.x * 1.3 + sin(vP.y * 1.5 + uTime * 1.1) * 1.6 + uTime * 1.0) * 0.5 + 0.5;
    float f2 = sin(vP.y * 1.7 + sin(vP.x * 1.1 - uTime * 0.8) * 1.8 - uTime * 0.7) * 0.5 + 0.5;
    float hot = smoothstep(0.3, 0.92, f * 0.55 + f2 * 0.55);
    vec3 deep = vec3(0.28, 0.045, 0.03);
    vec3 mid = vec3(0.95, 0.32, 0.06);
    vec3 shine = vec3(1.0, 0.82, 0.36);
    vec3 col = mix(deep, mid, hot);
    col = mix(col, shine, smoothstep(0.7, 0.97, f * f2 * 1.8) * 0.7);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uShine;
  varying vec2 vP;
  void main() {
    float w1 = sin(vP.x * 1.2 + uTime * 1.2) * 0.5 + sin(vP.y * 1.5 - uTime * 1.5) * 0.5;
    float w2 = sin((vP.x + vP.y) * 2.2 + uTime * 1.8) * 0.5 + 0.5;
    float w3 = sin(vP.x * 3.0 - vP.y * 1.3 - uTime * 1.0) * 0.5 + 0.5;
    float caust = smoothstep(0.78, 0.98, w2 * 0.55 + w3 * 0.45);
    float glint = smoothstep(0.88, 1.0, sin(vP.x * 2.6 + vP.y * 1.9 + uTime * 2.2) * 0.5 + 0.5);
    vec3 col = mix(uDeep, uShallow, w1 * 0.28 + 0.5);
    col = mix(col, uShine, clamp(caust * 0.5 + glint * 0.5, 0.0, 1.0) * 0.8);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const CLOUD_FRAG = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uShine;
  varying vec2 vP;
  void main() {
    vec2 p = vP * 0.15 + vec2(uTime * 0.006, uTime * 0.002);
    float n = texture2D(uNoise, p).r;
    float n2 = texture2D(uNoise, p * 2.2 - vec2(uTime * 0.009, 0.0) + 0.21).g;
    float puff = smoothstep(0.3, 0.72, n * 0.7 + n2 * 0.42);
    vec3 col = mix(uDeep, uShallow, puff);
    col = mix(col, uShine, smoothstep(0.66, 0.92, n2 + puff * 0.2) * 0.7);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ---------------------------------------------------------------------------
// View types
// ---------------------------------------------------------------------------

interface UnitVis {
  id: string;
  root: THREE.Group;
  char: BuiltChar;
  baseScale: number;
  team: 'ally' | 'enemy';
  px: number;
  pz: number;
  jx: number;
  jz: number;
  lunge: number;
  lungeKind: 'attack' | 'cast';
  deadPose: boolean;
  victoryPose: boolean;
  castPrev: number;
  poseSeq: number;
  yaw: number;
  bar: HTMLDivElement;
  fill: HTMLDivElement;
  shield: HTMLDivElement;
  stun: HTMLSpanElement;
  buff: HTMLSpanElement;
  gone: boolean;
}

interface AnimItem {
  obj: THREE.Object3D;
  kind: 'smoke' | 'flame' | 'glow' | 'bob';
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  amp: number;
  speed: number;
  baseScale: number;
  baseOpacity: number;
}

interface VfxEntry {
  id: number;
  group: THREE.Group;
  t: number;
  max: number;
  update: (k: number, e: number, dt: number) => void;
}

export class BattleView {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private compact: boolean;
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
  private readonly fxGroup = new THREE.Group();
  private arenaRegionId = '';
  private arenaAnim: AnimItem[] = [];
  private arenaLiquids: THREE.ShaderMaterial[] = [];
  private arenaClouds: { obj: THREE.Object3D; baseY: number; phase: number }[] = [];

  private sig = '';
  private lastTime = 0;
  private battleStatus: BattleState['status'] = 'fighting';
  private fxPaused = false;
  private unitMap = new Map<string, BattleUnit>();
  private units: UnitVis[] = [];
  private fxNodes = new Map<number, HTMLDivElement>();
  private vfx: VfxEntry[] = [];
  private liveFxIds = new Set<number>();

  private hoveredId: string | null = null;
  private pinnedId: string | null = null;
  private focusId: string | null = null;
  private focusUntil = 0;
  private pinTimer: ReturnType<typeof setTimeout> | null = null;

  // Shared FX textures.
  private texGlow: THREE.CanvasTexture;
  private texStar: THREE.CanvasTexture;
  private texPlus: THREE.CanvasTexture;
  private texPuff: THREE.CanvasTexture;

  constructor(container: HTMLElement) {
    this.container = container;
    const dpr = window.devicePixelRatio || 1;
    // Same compact-viewport budget as the world: 1x CSS pixels (1.0 DPR cap),
    // no MSAA at high DPR and skip the extra shadow pass.
    this.compact = Math.min(window.innerWidth, window.innerHeight) <= 600 || window.matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: !this.compact || dpr <= 1.25, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(dpr, this.compact ? 1.0 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.compact;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = 'battle3d-canvas';
    container.appendChild(this.renderer.domElement);

    this.overlay = document.createElement('div');
    this.overlay.className = 'b3d-overlay';
    container.appendChild(this.overlay);

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 150);
    this.texGlow = radialTex();
    this.texStar = starTex();
    this.texPlus = plusTex();
    this.texPuff = puffTex();

    this.scene.add(this.arenaGroup, this.unitsGroup, this.fxGroup);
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

    this.battleStatus = b.status;
    this.fxPaused = b.paused;

    const sig = `${b.regionId}:${b.stageIndex}:${b.heroClass}:${b.units.map((u) => `${u.id}/${u.icon}`).join(',')}`;
    const restarted = b.time + 0.05 < this.lastTime;
    this.lastTime = b.time;
    if (sig !== this.sig || restarted) {
      this.sig = sig;
      this.buildUnits(b);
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
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    if (this.pinTimer) clearTimeout(this.pinTimer);
    this.clearFx();
    disposeTree(this.scene);
    this.texGlow.dispose();
    this.texStar.dispose();
    this.texPlus.dispose();
    this.texPuff.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.overlay.remove();
  }

  // -------------------------------------------------------------------------
  // Arena
  // -------------------------------------------------------------------------

  private addArena(obj: THREE.Object3D, x: number, z: number, ry = 0, s = 1, y = 0): THREE.Object3D {
    obj.position.set(x, y, z);
    obj.rotation.y = ry;
    if (s !== 1) obj.scale.multiplyScalar(s);
    this.arenaGroup.add(obj);
    this.collectArenaAnim(obj);
    return obj;
  }

  private collectArenaAnim(root: THREE.Object3D): void {
    root.traverse((o) => {
      const ud = o.userData as Record<string, unknown>;
      let kind: AnimItem['kind'] | null = null;
      if (ud.smoke) kind = 'smoke';
      else if (ud.flame) kind = 'flame';
      else if (ud.flameGlow) kind = 'glow';
      else if (ud.bob) kind = 'bob';
      if (!kind) return;
      const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
      this.arenaAnim.push({
        obj: o,
        kind,
        baseX: o.position.x,
        baseY: o.position.y,
        baseZ: o.position.z,
        phase: typeof ud.phase === 'number' ? ud.phase : this.arenaAnim.length * 1.31,
        amp: typeof ud.amp === 'number' ? ud.amp : 1,
        speed: typeof ud.speed === 'number' ? ud.speed : 1,
        baseScale: o.scale.x,
        baseOpacity: mat && 'opacity' in mat ? (mat as THREE.MeshBasicMaterial).opacity : 1,
      });
    });
  }

  private makePuff(color: THREE.ColorRepresentation, scale: number, opacity: number, x: number, y: number, z: number): THREE.Sprite {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texPuff, color, transparent: true, opacity, depthWrite: false }));
    spr.position.set(x, y, z);
    spr.scale.set(scale, scale * 0.72, 1);
    return spr;
  }

  private buildArena(region: RegionDef): void {
    this.clearFx();
    disposeTree(this.arenaGroup);
    this.arenaGroup.clear();
    this.arenaAnim = [];
    this.arenaLiquids = [];
    this.arenaClouds = [];

    const th = themeFor(region.id);
    const g = this.arenaGroup;
    const rng = mulberry32(hashString(region.id) + 7);
    this.scene.fog = new THREE.Fog(th.fog, 34, 92);

    g.add(new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemiIntensity));
    const key = new THREE.DirectionalLight(th.sun, th.sunIntensity);
    key.position.set(-5, 13, 9);
    key.castShadow = !this.compact;
    key.shadow.mapSize.set(512, 512);
    const sc = key.shadow.camera;
    sc.left = -7.5;
    sc.right = 7.5;
    sc.top = 7;
    sc.bottom = -7;
    sc.near = 1;
    sc.far = 36;
    key.shadow.bias = -0.0015;
    key.shadow.normalBias = 0.04;
    g.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xbfd8ff, 0.6);
    fill.position.set(7, 5, -8);
    g.add(fill);

    // Sky dome (vertex gradient) so the upper arena is a real sky, not flat ground.
    const skyGeo = new THREE.SphereGeometry(72, 28, 18);
    const skyPos = skyGeo.getAttribute('position');
    const skyCols = new Float32Array(skyPos.count * 3);
    const cTop = new THREE.Color(th.skyTop);
    const cMid = new THREE.Color(th.skyMid);
    const cBot = new THREE.Color(th.skyBottom);
    const cTmp = new THREE.Color();
    for (let i = 0; i < skyPos.count; i++) {
      const yy = skyPos.getY(i) / 72;
      if (yy > 0.04) cTmp.copy(cMid).lerp(cTop, Math.min(1, (yy - 0.04) / 0.62));
      else cTmp.copy(cMid).lerp(cBot, Math.max(0, Math.min(1, (0.04 - yy) / 0.24)));
      skyCols[i * 3] = cTmp.r;
      skyCols[i * 3 + 1] = cTmp.g;
      skyCols[i * 3 + 2] = cTmp.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(skyCols, 3));
    const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    sky.renderOrder = -10;
    g.add(sky);

    // Sun glow and soft distant clouds.
    const sun = makeGlowSprite(th.sun, 28, 0.7);
    sun.position.set(-11, 10, -20);
    g.add(sun);
    const sunCore = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), new THREE.MeshBasicMaterial({ color: th.sun, fog: false }));
    sunCore.position.set(-11, 10, -21);
    sunCore.lookAt(0, 1, 0);
    g.add(sunCore);

    // Region backdrop.
    const isCinder = region.id === 'cinder';
    const isAqualis = region.id === 'aqualis';
    const isLoong = region.id === 'loong';

    if (isCinder) {
      const lavaMat = new THREE.ShaderMaterial({
        vertexShader: LIQUID_VERT,
        fragmentShader: LAVA_FRAG,
        uniforms: { uTime: { value: 0 } },
      });
      const moat = new THREE.Mesh(new THREE.CircleGeometry(14, 48), lavaMat);
      moat.rotation.x = -Math.PI / 2;
      moat.position.y = -0.62;
      g.add(moat);
      this.arenaLiquids.push(lavaMat);
    } else if (isAqualis) {
      const waterMat = new THREE.ShaderMaterial({
        vertexShader: LIQUID_VERT,
        fragmentShader: WATER_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uDeep: { value: new THREE.Color(0x0a2554) },
          uShallow: { value: new THREE.Color(th.water) },
          uShine: { value: new THREE.Color(0xbff0ff) },
        },
      });
      const sea = new THREE.Mesh(new THREE.CircleGeometry(15, 48), waterMat);
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = -0.62;
      g.add(sea);
      this.arenaLiquids.push(waterMat);
    } else if (isLoong) {
      const cloudMat = new THREE.ShaderMaterial({
        vertexShader: LIQUID_VERT,
        fragmentShader: CLOUD_FRAG,
        uniforms: {
          uNoise: { value: cloudNoiseTexture() },
          uTime: { value: 0 },
          uDeep: { value: new THREE.Color(th.waterDeep) },
          uShallow: { value: new THREE.Color(th.cloud) },
          uShine: { value: new THREE.Color(0xfff8e6) },
        },
      });
      const sea = new THREE.Mesh(new THREE.CircleGeometry(15, 48), cloudMat);
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = -0.62;
      g.add(sea);
      this.arenaLiquids.push(cloudMat);
    } else {
      // Verdantglade: a floating meadow island seen against the sky dome.
      const shore = new THREE.Mesh(new THREE.CircleGeometry(11.6, 48), new THREE.MeshLambertMaterial({ color: th.base }));
      shore.rotation.x = -Math.PI / 2;
      shore.position.y = -0.68;
      g.add(shore);
      const meadow = new THREE.Mesh(new THREE.CircleGeometry(10.8, 48), new THREE.MeshLambertMaterial({ color: th.grass }));
      meadow.rotation.x = -Math.PI / 2;
      meadow.position.y = -0.6;
      meadow.receiveShadow = true;
      g.add(meadow);
      const ringTrees: [number, number, 'round' | 'pine' | 'blossom', number][] = [
        [-7.9, -4.4, 'round', 1.25], [7.9, -4.5, 'blossom', 1.2], [-8.7, -0.2, 'blossom', 1.05], [8.7, -0.1, 'round', 1.15],
        [-8.2, 3.4, 'pine', 1.05], [8.3, 3.4, 'blossom', 1.05], [-3.4, -6.6, 'blossom', 1.15], [3.6, -6.6, 'round', 1.2],
      ];
      for (const [tx, tz, variant, ts] of ringTrees) {
        const tree = buildTree(rng, th, variant);
        this.addArena(tree, tx, tz, rng() * 6.28, ts, -0.6);
      }
      for (let i = 0; i < 14; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const rock = buildRock(rng, th);
        this.addArena(rock, side * (7.3 + rng() * 2.2), -5.6 + rng() * 9.6, rng() * 6, 0.7 + rng() * 0.4, -0.58);
      }
    }

    // Floating platform: rim slab, top slab, front steps.
    const rimMat = new THREE.MeshLambertMaterial({ color: th.wall, flatShading: true });
    const rim = new THREE.Mesh(roundedSlab(9.7, 6.9, 0.95, 0.3), rimMat);
    rim.position.y = -0.54;
    rim.receiveShadow = true;
    g.add(rim);
    const topColor = new THREE.Color(th.floor).lerp(new THREE.Color(th.pillar), 0.22).offsetHSL(0, -0.04, -0.13);
    const topSlab = new THREE.Mesh(roundedSlab(9.2, 6.4, 0.82, 0.26), new THREE.MeshLambertMaterial({ color: topColor, flatShading: true }));
    topSlab.position.y = -0.28;
    topSlab.receiveShadow = true;
    g.add(topSlab);
    const stepMat = new THREE.MeshLambertMaterial({ color: th.path, flatShading: true });
    for (let i = 0; i < 2; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.9 - i * 0.35, 0.12, 0.42), stepMat);
      step.position.set(0, -0.06 - i * 0.13, 3.55 + i * 0.36);
      step.receiveShadow = true;
      step.castShadow = true;
      g.add(step);
    }

    // Board tiles: soft, non-checkerboard, with an inner glow toward the arena center.
    const tiles = new QuadDecor();
    const baseFloor = new THREE.Color(th.floor);
    const altFloor = new THREE.Color(th.floorAlt);
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        const cx = gx(x);
        const cz = gz(y);
        const n = (Math.sin(x * 1.9 + y * 2.7) + 1) * 0.5;
        const c = baseFloor.clone().lerp(altFloor, n * 0.45 + rng() * 0.18);
        const centerGlow = Math.max(0, 1 - Math.hypot(cx, cz) / 6.2);
        c.offsetHSL((rng() - 0.5) * 0.012, 0, centerGlow * 0.085 + (rng() - 0.5) * 0.035);
        tiles.add(cx, cz, 0.035, c, 0.935, 0.935);
      }
    }
    const tileMesh = tiles.build(new THREE.MeshLambertMaterial({ vertexColors: true }));
    if (tileMesh) {
      tileMesh.receiveShadow = true;
      g.add(tileMesh);
    }

    // Board frame: corner posts, trim strips and a central medallion ring.
    const trimMat = new THREE.MeshLambertMaterial({ color: isCinder ? 0x5a2c22 : th.pillar, emissive: isCinder ? 0xff5a1a : 0x000000, emissiveIntensity: isCinder ? 0.4 : 0, flatShading: true });
    const trimY = 0.075;
    for (const [x, z, w, d] of [[0, -2.67, 8.35, 0.09], [0, 2.67, 8.35, 0.09], [-4.12, 0, 0.09, 5.25], [4.12, 0, 0.09, 5.25]]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), trimMat);
      strip.position.set(x, trimY - 0.03, z);
      strip.receiveShadow = true;
      g.add(strip);
    }
    const cornerOrbMat = new THREE.MeshBasicMaterial({ color: isCinder ? 0xff9a4a : th.mote });
    for (const [x, z] of [[-4.28, -2.78], [4.28, -2.78], [-4.28, 2.78], [4.28, 2.78]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.52, 6), trimMat);
      post.position.set(x, 0.2, z);
      post.castShadow = true;
      g.add(post);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), cornerOrbMat);
      orb.position.set(x, 0.58, z);
      g.add(orb);
      const halo = makeGlowSprite(isCinder ? 0xff8a3a : th.mote, 0.72, 0.55);
      halo.position.set(x, 0.58, z);
      g.add(halo);
    }

    // Center medallion decal (subtle, under the units).
    const decal = new THREE.Mesh(
      new THREE.RingGeometry(1.95, 2.05, 48),
      new THREE.MeshBasicMaterial({ color: th.pathEdge, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
    );
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(0, 0.06, 0);
    g.add(decal);

    // Soft cloud wisps lapping at the platform edges.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.35;
      const puff = this.makePuff(th.mist, 1.8 + rng() * 1.1, 0.34, Math.cos(a) * 5.6, -0.28 + rng() * 0.18, Math.sin(a) * 4.2);
      puff.userData.bob = true;
      puff.userData.amp = 0.08;
      puff.userData.speed = 0.6 + rng() * 0.4;
      g.add(puff);
      this.collectArenaAnim(puff);
    }

    this.buildArenaTheme(th, rng, region);
    this.optimizeArena();
  }

  /** Merge static arena props into shared vertex-colored batches. */
  private optimizeArena(): void {
    const g = this.arenaGroup;
    g.updateMatrixWorld(true);
    const dynamic = new Set<THREE.Object3D>();
    const mark = (o: THREE.Object3D): void => {
      o.traverse((c) => dynamic.add(c));
    };
    for (const a of this.arenaAnim) mark(a.obj);
    for (const c of this.arenaClouds) mark(c.obj);
    const flagged: THREE.Object3D[] = [];
    g.traverse((o) => {
      const ud = o.userData as Record<string, unknown>;
      if (ud && (ud.smoke || ud.flame || ud.flameGlow || ud.bob)) flagged.push(o);
    });
    for (const o of flagged) mark(o);

    const meshes: THREE.Mesh[] = [];
    const collect = (root: THREE.Object3D): void => {
      if (dynamic.has(root)) return;
      if ((root as THREE.Mesh).isMesh) meshes.push(root as THREE.Mesh);
      for (const child of root.children) collect(child);
    };
    for (const child of [...g.children]) collect(child);
    if (meshes.length > 0) batchStaticProps(g, meshes, { cast: 'any', receive: 'any', mergeSharedTransparent: true });

    // Moving groups (floating lanterns, distant clouds) merge internally while
    // keeping their own animation transforms.
    const animatedObjs = new Set<THREE.Object3D>();
    for (const a of this.arenaAnim) animatedObjs.add(a.obj);
    const nonRootFlagged = (o: THREE.Object3D): boolean => {
      const ud = o.userData as Record<string, unknown>;
      return !!(ud.smoke || ud.flame || ud.flameGlow || ud.bob);
    };
    const rigidDone = new Set<THREE.Object3D>();
    const runRigid = (root: THREE.Object3D): void => {
      if (!(root as THREE.Group).isGroup || rigidDone.has(root)) return;
      rigidDone.add(root);
      const skip = new Set<THREE.Object3D>();
      root.traverse((o) => {
        if (o !== root && (animatedObjs.has(o) || nonRootFlagged(o))) skip.add(o);
      });
      batchRigidTree(root, skip, { cast: 'any', receive: 'any', mergeSharedTransparent: true });
    };
    for (const a of this.arenaAnim) if ((a.obj as THREE.Group).isGroup) runRigid(a.obj);
    for (const o of flagged) if ((o as THREE.Group).isGroup) runRigid(o);
    for (const c of this.arenaClouds) runRigid(c.obj);
  }

  private buildArenaTheme(th: RegionTheme, rng: Rng, region: RegionDef): void {
    const g = this.arenaGroup;
    const id = region.id;
    const addBob = (spr: THREE.Object3D, amp: number, speed: number, phase: number) => {
      spr.userData.bob = true;
      spr.userData.amp = amp;
      spr.userData.speed = speed;
      spr.userData.phase = phase;
    };

    if (id === 'verdantglade') {
      // World tree and village behind a mossy arena.
      this.addArena(buildAuroradrasil(rng, th), 0, -5.2, 0.05, 0.56);
      this.addArena(buildHut(rng, th), -4.7, -4.1, 0.5, 0.9);
      this.addArena(buildHut(rng, th), 4.7, -4.2, -0.45, 0.85);
      this.addArena(buildTree(rng, th, 'blossom'), -5.25, -1.3, 0.4, 1.15);
      this.addArena(buildTree(rng, th, 'round'), 5.3, -1.1, 1.2, 1.1);
      this.addArena(buildTree(rng, th, 'blossom'), -5.15, 1.75, 2.2, 1.0);
      this.addArena(buildTree(rng, th, 'pine'), 5.2, 1.95, 0.2, 1.05);
      this.addArena(buildRock(rng, th), -5.0, 3.25, 0.5, 0.9);
      this.addArena(buildRock(rng, th), 5.05, 3.2, 1.4, 0.85);
      // Small pond and wildflowers on the front-left lip.
      const pond = new THREE.Mesh(
        new THREE.CircleGeometry(0.6, 20),
        new THREE.MeshLambertMaterial({ color: th.water, emissive: 0x0e3a58, emissiveIntensity: 0.35 }),
      );
      pond.rotation.x = -Math.PI / 2;
      pond.position.set(-5.25, -0.27, 3.45);
      g.add(pond);
      const flowerMats = th.flowers.map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.2, flatShading: true }));
      for (let i = 0; i < 18; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), flowerMats[i % flowerMats.length]);
        fl.position.set(side * (4.35 + rng() * 0.75), -0.22, -2.9 + rng() * 6.0);
        g.add(fl);
      }
      for (const [x, y, z, s] of [[-1.6, 2.4, -4.4, 1.8], [1.8, 3.2, -4.8, 2.2], [0, 4.0, -5.0, 2.0], [-2.5, 0.6, -3.6, 0.8], [2.5, 1.2, -3.8, 0.9]]) {
        const glow = makeGlowSprite(0xffe18a, s, 0.5);
        glow.position.set(x, y, z);
        addBob(glow, 0.22, 1.1, rng() * 6);
        g.add(glow);
        this.collectArenaAnim(glow);
      }
      this.addArena(buildLantern(0xffd27a, 0.85), -4.6, 3.35, 0, 1, -0.26);
      this.addArena(buildLantern(0xffd27a, 0.85), 4.6, 3.35, 0, 1, -0.26);
    } else if (id === 'cinder') {
      // Fortburg rampart, forges and basalt spires over a lava moat.
      this.addArena(buildFortburgGate(rng, th), 0, -5.5, -0.04, 0.84);
      this.addArena(buildForge(rng, th), -5.1, -4.0, 0.5, 1.08);
      this.addArena(buildForge(rng, th), 5.1, -4.0, -0.5, 1.0);
      this.addArena(buildRock(rng, th, true), -5.35, -1.4, 0.4, 1.15);
      this.addArena(buildRock(rng, th, true), 5.35, -1.2, 1.8, 1.1);
      this.addArena(buildPillar(rng, th), -5.3, 1.55, 0.3, 0.9);
      this.addArena(buildPillar(rng, th), 5.3, 1.75, 1.1, 0.9);
      this.addArena(buildRock(rng, th, true), -5.1, 3.3, 0.9, 0.95);
      this.addArena(buildRock(rng, th, true), 5.15, 3.25, 2.4, 0.9);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        const r = 6.4 + rng() * 1.8;
        const rock = buildRock(rng, th, i % 2 === 0);
        this.addArena(rock, Math.cos(a) * r, Math.sin(a) * r * 0.8, rng() * 6, 1.1 + rng() * 0.6, -0.55);
      }
      for (const [x, z] of [[-5.0, -2.6], [5.0, -2.6], [-4.95, 3.1], [4.95, 3.1]]) {
        const glow = makeGlowSprite(0xff7a2a, 1.7, 0.55);
        glow.position.set(x, 0.35, z);
        addBob(glow, 0.06, 2.4, rng() * 6);
        g.add(glow);
        this.collectArenaAnim(glow);
      }
    } else if (id === 'aqualis') {
      // Moonlit lagoon shrine with torii gates and floating lanterns.
      this.addArena(buildShrine(rng, th), 0, -5.35, -0.04, 0.86);
      this.addArena(buildTorii(rng, th), -4.45, -3.9, 0.22, 1.22);
      this.addArena(buildTorii(rng, th), 4.45, -3.9, -0.22, 1.22);
      this.addArena(buildTree(rng, th, 'pine'), -5.25, -1.35, 0.3, 1.15);
      this.addArena(buildTree(rng, th, 'pine'), 5.25, -1.2, 1.0, 1.1);
      this.addArena(buildRock(rng, th, true), -5.2, 1.65, 0.7, 1.0);
      this.addArena(buildRock(rng, th, true), 5.2, 1.8, 2.0, 1.0);
      this.addArena(buildReeds(rng, th), -5.1, 3.35, 0.4, 1.5, -0.25);
      this.addArena(buildReeds(rng, th), 5.05, 3.3, 2.2, 1.5, -0.25);
      this.addArena(buildLantern(0xffd27a, 0.9), -4.55, 3.3, 0, 1, -0.25);
      this.addArena(buildLantern(0x9fe8ff, 0.9), 4.55, 3.3, 0, 1, -0.25);
      // Floating lanterns drifting on the lagoon.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.4;
        const r = 6.0 + rng() * 2.6;
        const lan = buildLantern(i % 2 === 0 ? 0xffd27a : 0x9fe8ff, 0.8 + rng() * 0.35);
        lan.position.set(Math.cos(a) * r, -0.32, Math.sin(a) * r * 0.8);
        addBob(lan, 0.09, 0.9 + rng() * 0.4, i * 1.7);
        g.add(lan);
        this.collectArenaAnim(lan);
      }
      const moon = makeGlowSprite(0xcfe8ff, 7.5, 0.8);
      moon.position.set(9, 7.5, -16);
      g.add(moon);
      const moonCore = new THREE.Mesh(new THREE.CircleGeometry(1.2, 28), new THREE.MeshBasicMaterial({ color: 0xf2f8ff, fog: false }));
      moonCore.position.set(9, 7.5, -16.4);
      moonCore.lookAt(0, 1, 0);
      g.add(moonCore);
    } else {
      // Loong: bronze dragon shrine floating above a sea of golden clouds.
      this.addArena(buildDragonShrine(rng, th), 0, -5.5, -0.03, 0.74);
      this.addArena(buildFloatingIsle(rng, th, 'pillar'), -5.05, -4.0, 0.2, 0.95, 1.9);
      this.addArena(buildFloatingIsle(rng, th, 'tree'), 5.1, -3.8, 1.2, 0.9, 2.3);
      this.addArena(buildPillar(rng, th), -5.3, -0.9, 0.3, 1.0);
      this.addArena(buildPillar(rng, th), 5.3, -0.7, 1.2, 1.0);
      this.addArena(buildPillar(rng, th), -5.15, 2.0, 0.8, 0.95);
      this.addArena(buildPillar(rng, th), 5.15, 2.1, 2.0, 0.95);
      this.addArena(buildFloatingIsle(rng, th, 'tree'), -5.2, 3.5, 0.5, 0.62, 1.6);
      this.addArena(buildFloatingIsle(rng, th, 'pillar'), 5.2, 3.55, 2.1, 0.62, 1.8);
      for (const [x, z] of [[-5.3, -0.9], [5.3, -0.7]]) {
        const orb = buildLantern(0x7fffe0, 0.95);
        orb.position.set(x, 1.25, z);
        addBob(orb, 0.1, 1.4, x + z);
        g.add(orb);
        this.collectArenaAnim(orb);
      }
      for (const [x, y, z, s] of [[-6.2, 0.45, -3.2, 2.1], [6.1, 0.5, -2.8, 2.0], [-6.0, 0.35, 2.6, 1.9], [6.1, 0.3, 2.7, 2.0], [0, 0.55, -6.6, 2.6]]) {
        const puff = this.makePuff(th.cloud, s, 0.72, x, y, z);
        addBob(puff, 0.1, 0.7, rng() * 6);
        g.add(puff);
        this.collectArenaAnim(puff);
      }
    }

    // Distant clouds for every arena.
    for (let i = 0; i < 6; i++) {
      const cloud = buildCloud(rng, th.cloud);
      cloud.scale.setScalar(3.6 + rng() * 3.0);
      cloud.position.set((rng() - 0.5) * 46, 6 + rng() * 6, -24 - rng() * 8);
      cloud.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = new THREE.MeshBasicMaterial({ color: th.cloud, transparent: true, opacity: 0.55, fog: false });
      });
      g.add(cloud);
      this.arenaClouds.push({ obj: cloud, baseY: cloud.position.y, phase: rng() * 6 });
    }
  }

  // -------------------------------------------------------------------------
  // Units
  // -------------------------------------------------------------------------

  private buildUnits(b: BattleState): void {
    this.clearFx();
    if (this.pinTimer) clearTimeout(this.pinTimer);
    this.pinnedId = null;
    this.hoveredId = null;
    this.focusId = null;
    this.focusUntil = 0;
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

      const mult = u.hero ? 1.55 : u.companionId ? 1.42 : u.boss ? 1.12 : 1.3;
      const root = new THREE.Group();
      root.add(char.group);
      const yaw = u.team === 'ally' ? Math.PI / 2 : -Math.PI / 2;
      root.rotation.y = yaw;

      const h = hashString(u.id);
      const jx = u.hero || u.boss ? 0 : ((h & 255) / 255 - 0.5) * 0.14;
      const jz = u.hero || u.boss ? 0 : (((h >> 8) & 255) / 255 - 0.5) * 0.2;
      const px = gx(u.x) + jx;
      const pz = gz(u.y) + jz;
      this.units.push({
        id: u.id,
        root,
        char,
        baseScale: char.group.scale.x * mult,
        team: u.team,
        px,
        pz,
        jx,
        jz,
        lunge: 0,
        lungeKind: 'attack',
        deadPose: false,
        victoryPose: false,
        castPrev: 0,
        poseSeq: 0,
        yaw,
        bar: document.createElement('div'),
        fill: document.createElement('div'),
        shield: document.createElement('div'),
        stun: document.createElement('span'),
        buff: document.createElement('span'),
        gone: false,
      });
      const v = this.units[this.units.length - 1];
      char.group.scale.setScalar(v.baseScale);
      root.position.set(px, 0, pz);
      // Team ring + contact shadow.
      const ringColor = u.team === 'ally' ? 0xffd36b : u.boss ? 0xffb347 : 0xff6b7a;
      const ring = glowRing(ringColor, u.boss ? 0.7 : u.hero ? 0.54 : 0.44, u.boss ? 0.6 : 0.38);
      ring.position.y = 0.072;
      root.add(ring);
      const disc = shadowDisc(u.boss ? 0.66 : 0.48, 0.3);
      disc.position.y = 0.06;
      root.add(disc);
      this.unitsGroup.add(root);

      // Compact HP plate. Names are hidden for regular units until hovered, tapped or hit.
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

      bar.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'touch') this.hoveredId = u.id;
      });
      bar.addEventListener('pointerleave', () => {
        if (this.hoveredId === u.id) this.hoveredId = null;
      });
      bar.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.pinnedId = this.pinnedId === u.id ? null : u.id;
        if (this.pinTimer) clearTimeout(this.pinTimer);
        if (this.pinnedId) {
          this.pinTimer = setTimeout(() => {
            if (this.pinnedId === u.id) this.pinnedId = null;
          }, 2800);
        }
      });
      this.overlay.appendChild(bar);

      v.bar = bar;
      v.fill = fill;
      v.shield = shield;
      v.stun = stun;
      v.buff = buff;
      bar.classList.toggle('show-name', !!u.hero || !!u.boss);
    }
  }

  // -------------------------------------------------------------------------
  // FX: DOM text + bursts, and 3D skill effects
  // -------------------------------------------------------------------------

  private tileTop(x: number, y: number): number {
    const tx = Math.round(x);
    const ty = Math.round(y);
    for (const v of this.units) {
      const u = this.unitMap.get(v.id);
      if (!u || !u.alive) continue;
      if (u.x === tx && u.y === ty) return v.char.height + 0.34;
    }
    return 1.75;
  }

  private unitAtTile(x: number, y: number): UnitVis | null {
    const tx = Math.round(x);
    const ty = Math.round(y);
    for (const v of this.units) {
      const u = this.unitMap.get(v.id);
      if (u && u.x === tx && u.y === ty) return v;
    }
    return null;
  }

  private syncFx(b: BattleState): void {
    const live = new Set<number>();
    for (const f of b.fx) {
      live.add(f.id);
      if (f.kind === 'vfx') {
        if (!this.vfx.some((v) => v.id === f.id)) this.spawnVfx(f);
        continue;
      }
      if (this.fxNodes.has(f.id)) continue;
      const el = document.createElement('div');
      el.style.animationDuration = `${f.maxTtl}s`;
      el.style.color = f.color ?? '#fff';
      if (f.kind === 'burst') {
        el.className = `fx-burst ${f.big ? 'big' : ''}`;
        el.style.borderColor = f.color ?? '#fff';
        const p = this.project(gx(f.x), 0.1, gz(f.y));
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y}px`;
      } else {
        el.className = `fx-text ${f.big ? 'big' : ''} ${f.icon ? 'cast' : ''}`;
        el.textContent = f.text ?? '';
        const top = this.tileTop(f.x, f.y) + (f.icon ? 1.05 : 0.16);
        const p = this.project(gx(f.x), top, gz(f.y));
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y}px`;
      }
      this.overlay.appendChild(el);
      this.fxNodes.set(f.id, el);
    }
    this.liveFxIds = live;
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
    for (const v of this.vfx) this.disposeVfx(v.group);
    this.vfx = [];
    this.liveFxIds.clear();
  }

  private disposeVfx(group: THREE.Group): void {
    group.removeFromParent();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry) m.geometry.dispose();
      const mat = (o as unknown as { material?: THREE.Material | THREE.Material[] }).material;
      if (Array.isArray(mat)) mat.forEach((x) => { if (!x.userData?.shared) x.dispose(); });
      else if (mat && !mat.userData?.shared) mat.dispose();
    });
  }

  private sprite(tex: THREE.CanvasTexture, color: THREE.ColorRepresentation, sx: number, sy: number, additive = true): THREE.Sprite {
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const s = new THREE.Sprite(mat);
    s.scale.set(sx, sy, 1);
    return s;
  }

  private flatRing(inner: number, outer: number, color: THREE.ColorRepresentation, opacity: number, seg = 36): THREE.Mesh {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, seg),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.rotation.x = -Math.PI / 2;
    return m;
  }

  private spawnVfx(f: FxItem): void {
    const kind = f.vfx ?? 'spark';
    const sx = gx(f.sx ?? f.x);
    const sz = gz(f.sy ?? f.y);
    const tx = gx(f.x);
    const tz = gz(f.y);
    const col = new THREE.Color(f.color ?? '#ffe6a8');
    const big = !!f.big;
    const rad = f.radius ?? 1.2;
    const unit = this.unitAtTile(f.x, f.y);
    const group = new THREE.Group();
    this.fxGroup.add(group);
    const max = Math.max(0.14, f.maxTtl - 0.015);
    let update: VfxEntry['update'] = () => undefined;

    if (kind === 'spark') {
      const star = this.sprite(this.texStar, col, 0.72, 0.72);
      star.position.set(tx, 1.02, tz);
      const starWhite = this.sprite(this.texStar, 0xffffff, 0.4, 0.4);
      starWhite.position.set(tx, 1.02, tz + 0.02);
      group.add(star, starWhite);
      const streaks: { s: THREE.Sprite; dx: number; dz: number }[] = [];
      const n = big ? 8 : 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + f.id * 0.7;
        const s = this.sprite(this.texStar, i % 2 === 0 ? col : new THREE.Color(0xffffff), 0.3, 0.09);
        s.material.rotation = -a;
        s.position.set(tx, 1.0, tz);
        group.add(s);
        streaks.push({ s, dx: Math.cos(a), dz: Math.sin(a) * 0.55 });
      }
      update = (k, _e, _dt) => {
        const sc = (big ? 1.35 : 0.95) * (0.55 + k * 1.25);
        star.scale.set(sc, sc, 1);
        starWhite.scale.set(sc * 0.5, sc * 0.5, 1);
        (star.material as THREE.SpriteMaterial).opacity = 1 - k;
        (starWhite.material as THREE.SpriteMaterial).opacity = (1 - k) * 0.9;
        for (const st of streaks) {
          const dist = (0.22 + k * (big ? 0.85 : 0.55));
          st.s.position.set(tx + st.dx * dist, 1.0 + k * 0.32, tz + st.dz * dist);
          (st.s.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - k * 1.15);
        }
      };
    } else if (kind === 'death') {
      const star = this.sprite(this.texStar, 0xfff0c0, 1.6, 1.6);
      star.position.set(tx, 1.0, tz);
      group.add(star);
      const ring = this.flatRing(0.82, 1.0, col, 0.9);
      ring.position.set(tx, 0.09, tz);
      group.add(ring);
      const puffs: { s: THREE.Sprite; a: number; r: number; dark: boolean }[] = [];
      for (let i = 0; i < 7; i++) {
        const dark = i < 3;
        const s = this.sprite(this.texPuff, dark ? 0x4a3a6a : big ? 0xffd98a : col, 0.8, 0.62, false);
        s.position.set(tx, 0.8, tz);
        group.add(s);
        puffs.push({ s, a: (i / 7) * Math.PI * 2 + f.id, r: 0.35 + (i % 3) * 0.16, dark });
      }
      update = (k) => {
        const sc = (big ? 2.6 : 1.7) * (0.4 + easeOutCubic(k) * 1.1);
        star.scale.set(sc, sc, 1);
        (star.material as THREE.SpriteMaterial).opacity = Math.pow(1 - k, 1.6);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.8;
        ring.scale.setScalar((big ? 1.8 : 1.05) * (0.4 + easeOutCubic(k)));
        for (const p of puffs) {
          const rr = p.r * (0.5 + k * 1.5);
          p.s.position.set(tx + Math.cos(p.a) * rr, 0.7 + k * (p.dark ? 0.9 : 0.55), tz + Math.sin(p.a) * rr * 0.6);
          const ps = (p.dark ? 0.62 : 0.85) * (0.6 + k * 0.9);
          p.s.scale.set(ps, ps * 0.8, 1);
          (p.s.material as THREE.SpriteMaterial).opacity = Math.pow(1 - k, 1.2) * 0.85;
        }
      };
    } else if (kind === 'slash') {
      // Curved sword arc with a bright white edge, sweeping across the target.
      const dir = f.id % 2 === 0 ? 1 : -1;
      const makeArc = (rIn: number, rOut: number, color: THREE.ColorRepresentation, opacity: number) =>
        new THREE.Mesh(
          new THREE.RingGeometry(rIn, rOut, 24, 1, 0, 2.3),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
        );
      const arcGroup = new THREE.Group();
      const outer = makeArc(0.55, 0.86, col, 0.95);
      const inner = makeArc(0.74, 0.83, 0xffffff, 0.9);
      const glow = this.sprite(this.texGlow, col, 1.9, 1.9);
      glow.position.set(0, 0, -0.08);
      arcGroup.add(glow, outer, inner);
      arcGroup.position.set(tx - (tx - sx) * 0.18, 1.08, tz - (tz - sz) * 0.18 + 0.06);
      arcGroup.rotation.x = -0.22;
      arcGroup.rotation.y = (f.sx !== undefined ? Math.atan2(sx - tx, sz - tz) : 0) * 0.25;
      group.add(arcGroup);
      const star = this.sprite(this.texStar, col, 0.9, 0.9);
      star.position.set(tx + 0.2, 1.1, tz + 0.1);
      group.add(star);
      update = (k) => {
        const e = easeOutCubic(k);
        arcGroup.rotation.z = dir * (1.2 - e * 2.5);
        const sc = (big ? 1.55 : 1.08) * (0.72 + e * 0.55);
        arcGroup.scale.set(sc, sc, 1);
        const fade = Math.pow(1 - k, 0.75);
        (outer.material as THREE.MeshBasicMaterial).opacity = fade * 0.95;
        (inner.material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
        (glow.material as THREE.SpriteMaterial).opacity = fade * 0.55;
        star.scale.setScalar((big ? 1.4 : 0.9) * (0.5 + e));
        (star.material as THREE.SpriteMaterial).opacity = Math.pow(1 - k, 2);
      };
    } else if (kind === 'bolt') {
      // Projectile: glowing core with an aura and a stretched trail.
      const pS = this.project(sx, 1.05, sz);
      const pT = this.project(tx, 1.05, tz);
      const screenAngle = Math.atan2(pT.y - pS.y, pT.x - pS.x);
      const aura = this.sprite(this.texGlow, col, big ? 1.7 : 1.1, big ? 1.7 : 1.1);
      const core = this.sprite(this.texStar, 0xffffff, big ? 1.05 : 0.72, big ? 1.05 : 0.72);
      const trail = this.sprite(this.texGlow, col, big ? 2.7 : 1.8, big ? 0.55 : 0.38);
      trail.material.rotation = -screenAngle;
      group.add(trail, aura, core);
      const endStar = this.sprite(this.texStar, col, 1.6, 1.6);
      endStar.position.set(tx, 1.05, tz);
      (endStar.material as THREE.SpriteMaterial).opacity = 0;
      group.add(endStar);
      const dx = tx - sx;
      const dz = tz - sz;
      update = (k, e) => {
        const p = Math.min(1, k / 0.72);
        const x = sx + dx * p;
        const z = sz + dz * p;
        const y = 1.05 + Math.sin(p * Math.PI) * 0.22 * (big ? 1.2 : 0.7);
        aura.position.set(x, y, z);
        core.position.set(x, y, z + 0.02);
        const back = 0.3 + (big ? 0.22 : 0.12);
        trail.position.set(x - (dx / Math.max(0.001, Math.hypot(dx, dz))) * back, y, z - (dz / Math.max(0.001, Math.hypot(dx, dz))) * back);
        const pulse = 1 + Math.sin(e * 40) * 0.08;
        aura.scale.setScalar((big ? 1.7 : 1.1) * pulse);
        core.scale.setScalar((big ? 1.05 : 0.72) * pulse);
        const fade = p >= 1 ? Math.max(0, 1 - (k - 0.72) / 0.28) : 1;
        (aura.material as THREE.SpriteMaterial).opacity = fade;
        (core.material as THREE.SpriteMaterial).opacity = fade;
        (trail.material as THREE.SpriteMaterial).opacity = fade * 0.75;
        const burstK = k <= 0.72 ? 0 : (k - 0.72) / 0.28;
        endStar.scale.setScalar((big ? 1.9 : 1.25) * (0.3 + easeOutCubic(burstK) * 0.9));
        (endStar.material as THREE.SpriteMaterial).opacity = burstK > 0 ? (1 - burstK) : 0;
      };
    } else if (kind === 'explosion') {
      // Expanding AoE ring with delayed inner ring, flash, shards and optional pillar.
      const ring1 = this.flatRing(0.86, 1.0, col, 0.95, 44);
      ring1.position.set(tx, 0.09, tz);
      const ring2 = this.flatRing(0.93, 1.0, 0xffffff, 0.85, 44);
      ring2.position.set(tx, 0.1, tz);
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(1, 32),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(tx, 0.075, tz);
      group.add(ring1, ring2, disc);
      const flash = this.sprite(this.texStar, col, 2.4, 2.4);
      flash.position.set(tx, 0.75, tz);
      const flashCore = this.sprite(this.texStar, 0xffffff, 1.2, 1.2);
      flashCore.position.set(tx, 0.75, tz + 0.02);
      group.add(flash, flashCore);
      const shards: { s: THREE.Sprite; a: number; r: number; sp: number }[] = [];
      const n = big ? 10 : 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + f.id * 0.5;
        const s = this.sprite(this.texStar, i % 2 === 0 ? col : 0xfff4d0, 0.34, 0.34);
        s.position.set(tx, 0.3, tz);
        group.add(s);
        shards.push({ s, a, r: 0.65 + (i % 3) * 0.22, sp: 0.8 + (i % 4) * 0.25 });
      }
      let pillar: THREE.Mesh | null = null;
      if (big) {
        pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.62, 3.2, 18, 1, true),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
        );
        pillar.position.set(tx, 1.6, tz);
        group.add(pillar);
      }
      update = (k, e) => {
        const r1 = rad * (0.28 + easeOutCubic(k) * 0.92);
        ring1.scale.set(r1, r1, 1);
        (ring1.material as THREE.MeshBasicMaterial).opacity = Math.pow(1 - k, 1.25);
        const k2 = Math.max(0, (k - 0.14) / 0.86);
        ring2.scale.setScalar(rad * 0.76 * easeOutCubic(k2));
        (ring2.material as THREE.MeshBasicMaterial).opacity = k2 > 0 ? Math.pow(1 - k2, 1.6) * 0.85 : 0;
        const ds = rad * (0.15 + easeOutCubic(k) * 0.5);
        disc.scale.set(ds, ds, 1);
        (disc.material as THREE.MeshBasicMaterial).opacity = 0.42 * Math.pow(1 - k, 2);
        const fs = (big ? 3.0 : 1.9) * (0.45 + easeOutCubic(Math.min(1, k / 0.6)));
        flash.scale.set(fs, fs, 1);
        flashCore.scale.set(fs * 0.45, fs * 0.45, 1);
        (flash.material as THREE.SpriteMaterial).opacity = Math.pow(1 - k, 1.7);
        (flashCore.material as THREE.SpriteMaterial).opacity = Math.pow(1 - k, 2.2);
        for (const sh of shards) {
          const dist = rad * sh.r * (0.2 + easeOutCubic(k) * 0.85);
          sh.s.position.set(tx + Math.cos(sh.a) * dist, 0.3 + Math.sin(Math.min(1, k * 1.6) * Math.PI) * (big ? 1.5 : 0.9) * sh.sp + k * 0.3, tz + Math.sin(sh.a) * dist * 0.72);
          sh.s.scale.setScalar((big ? 0.44 : 0.3) * (0.6 + k * 0.7));
          (sh.s.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - k * 1.1);
        }
        if (pillar) {
          const mat = pillar.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.26 * Math.pow(1 - k, 2);
          const h = 0.35 + easeOutCubic(Math.min(1, k / 0.65)) * 0.75;
          pillar.scale.set(0.7 + k * 0.3, h, 0.7 + k * 0.3);
          pillar.position.y = 1.6 * h;
          pillar.rotation.y = e * 0.6;
        }
      };
    } else if (kind === 'heal') {
      // Green rising plus signs, aura and a soft ground ring.
      const ring = this.flatRing(0.78, 1.0, 0x7dffb2, 0.8);
      ring.position.set(tx, 0.09, tz);
      group.add(ring);
      const aura = this.sprite(this.texGlow, 0x7dffb2, 2.0, 2.0);
      aura.position.set(tx, 0.8, tz);
      group.add(aura);
      const pluses: { s: THREE.Sprite; ox: number; oz: number; delay: number; sway: number; sc: number }[] = [];
      const n = big ? 10 : 5;
      const spread = big ? 0.85 : 0.3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + f.id;
        const ox = i === 0 ? 0 : Math.cos(a) * spread * (0.55 + (i % 3) * 0.24);
        const oz = i === 0 ? 0 : Math.sin(a) * spread * 0.55 * (0.55 + (i % 2) * 0.4);
        const s = this.sprite(this.texPlus, i % 3 === 0 ? 0xd8ffe8 : 0x7dffb2, 0.36, 0.36);
        s.position.set(tx + ox, 0.3, tz + oz);
        group.add(s);
        pluses.push({ s, ox, oz, delay: (i % 4) * 0.12, sway: (i % 2 === 0 ? 1 : -1) * 0.12, sc: (big ? 0.42 : 0.3) + (i % 3) * 0.05 });
      }
      update = (k, e) => {
        const rr = rad * (0.35 + easeOutCubic(Math.min(1, k / 0.7)) * 0.85);
        ring.scale.set(rr, rr, 1);
        (ring.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.min(1, k * 1.25) * Math.PI) * 0.8;
        (aura.material as THREE.SpriteMaterial).opacity = Math.pow(1 - k, 1.4) * 0.42;
        for (const p of pluses) {
          const q = Math.max(0, Math.min(1, (k - p.delay) / (1 - p.delay)));
          const fade = Math.sin(q * Math.PI);
          p.s.position.set(tx + p.ox + Math.sin(e * 3 + p.delay * 20) * p.sway, 0.28 + q * (big ? 2.0 : 1.55), tz + p.oz);
          p.s.scale.set(p.sc, p.sc, 1);
          (p.s.material as THREE.SpriteMaterial).opacity = fade * 0.95;
        }
      };
    } else if (kind === 'shield') {
      // Translucent dome with a rotating arcane lattice.
      const r = unit?.char ? (Math.round(f.x) === this.unitMap.get(unit.id)?.x && this.unitMap.get(unit.id)?.boss ? 1.08 : 0.74) : 0.74;
      const domeMat = new THREE.MeshBasicMaterial({ color: 0x8fd3ff, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), domeMat);
      dome.position.set(tx, 0.03, tz);
      const latticeMat = new THREE.MeshBasicMaterial({ color: 0xd8f3ff, transparent: true, opacity: 0.42, wireframe: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const lattice = new THREE.Mesh(new THREE.IcosahedronGeometry(1.02, 1), latticeMat);
      lattice.position.set(tx, 0.03, tz);
      const ring = this.flatRing(0.93, 1.0, 0x8fd3ff, 0.75, 40);
      ring.position.set(tx, 0.085, tz);
      group.add(dome, lattice, ring);
      update = (k, e) => {
        const pop = easeOutBack(Math.min(1, k / 0.3));
        const sc = r * (0.35 + 0.65 * Math.max(0.2, pop)) * (1 + Math.sin(e * 9) * 0.012);
        dome.scale.set(sc, sc * 0.86, sc);
        lattice.scale.set(sc * 0.985, sc * 0.85, sc * 0.985);
        lattice.rotation.y = e * 0.9;
        ring.scale.setScalar(sc * 1.04);
        const fade = k < 0.75 ? 1 : Math.max(0, (1 - k) / 0.25);
        domeMat.opacity = 0.24 * fade;
        latticeMat.opacity = 0.42 * fade;
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.75 * fade;
      };
    } else if (kind === 'stun') {
      // Three little stars circling the target's head.
      const top = unit ? unit.char.height + 0.16 : 1.9;
      const stars: THREE.Sprite[] = [];
      for (let i = 0; i < 3; i++) {
        const s = this.sprite(this.texStar, i === 1 ? 0xfff3b0 : 0xffe17a, 0.3, 0.3);
        s.position.set(tx, top, tz);
        group.add(s);
        stars.push(s);
      }
      const ring = this.flatRing(0.86, 1.0, 0xffe17a, 0.6, 28);
      ring.position.set(tx, 0.1, tz);
      group.add(ring);
      update = (k, e) => {
        const fade = Math.sin(Math.sqrt(k) * Math.PI);
        (ring.material as THREE.MeshBasicMaterial).opacity = fade * 0.55;
        ring.scale.setScalar(0.75 - k * 0.3);
        for (let i = 0; i < 3; i++) {
          const a = e * 5.2 + (i * Math.PI * 2) / 3;
          stars[i].position.set(tx + Math.cos(a) * 0.36, top + Math.sin(e * 6 + i) * 0.06, tz + Math.sin(a) * 0.22);
          const sc = 0.24 + Math.sin(e * 7 + i * 2) * 0.04;
          stars[i].scale.set(sc, sc, 1);
          (stars[i].material as THREE.SpriteMaterial).opacity = fade;
        }
      };
    } else if (kind === 'chain') {
      // Forked lightning arc between caster and target, re-jittered every frame.
      const N = 11;
      const mkLine = (color: THREE.ColorRepresentation, opacity: number, scale: number) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
        const line = new THREE.Line(
          geo,
          new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }),
        );
        line.frustumCulled = false;
        line.userData.scale = scale;
        return line;
      };
      const outer = mkLine(col, 0.9, 1.3);
      const core = mkLine(0xffffff, 0.95, 0.6);
      group.add(outer, core);
      const srcGlow = this.sprite(this.texStar, col, 0.8, 0.8);
      srcGlow.position.set(sx, 1.05, sz);
      const tgtGlow = this.sprite(this.texStar, col, big ? 1.5 : 1.05, big ? 1.5 : 1.05);
      tgtGlow.position.set(tx, 1.05, tz);
      group.add(srcGlow, tgtGlow);
      const dx = tx - sx;
      const dz = tz - sz;
      const len = Math.max(0.001, Math.hypot(dx, dz));
      const px = -dz / len;
      const pz = dx / len;
      const writeLine = (line: THREE.Line, e: number, seed: number) => {
        const arr = (line.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
        const ampMax = (big ? 0.4 : 0.28) * Number(line.userData.scale);
        for (let i = 0; i < N; i++) {
          const t = i / (N - 1);
          const env = Math.sin(t * Math.PI);
          const j = Math.sin(t * 23.7 + e * 34 + seed) * 0.6 + Math.sin(t * 61.3 - e * 47 + seed * 2.1) * 0.4;
          const off = j * ampMax * env;
          arr[i * 3] = sx + dx * t + px * off;
          arr[i * 3 + 1] = 1.05 + Math.sin(t * Math.PI) * 0.22 + j * 0.08 * env;
          arr[i * 3 + 2] = sz + dz * t + pz * off;
        }
        line.geometry.getAttribute('position').needsUpdate = true;
      };
      update = (k, e) => {
        writeLine(outer, e, f.id * 1.7);
        writeLine(core, e, f.id * 1.7);
        const fade = k > 0.65 ? Math.max(0, 1 - (k - 0.65) / 0.35) : 1;
        (outer.material as THREE.LineBasicMaterial).opacity = fade * 0.9;
        (core.material as THREE.LineBasicMaterial).opacity = fade * 0.95;
        (srcGlow.material as THREE.SpriteMaterial).opacity = fade * 0.8;
        tgtGlow.scale.setScalar((big ? 1.5 : 1.05) * (0.6 + Math.min(1, k / 0.35) * 0.6));
        (tgtGlow.material as THREE.SpriteMaterial).opacity = fade;
      };
    } else {
      // cast: rotating rune circle + light pillar around the caster.
      const circle = new THREE.Group();
      const r = rad;
      const ringO = this.flatRing(r * 0.82, r * 0.9, col, 0.9, 44);
      const ringI = this.flatRing(r * 0.44, r * 0.49, col, 0.75, 36);
      const runeMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const rune = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.24, r * 0.24), runeMat);
        rune.rotation.x = -Math.PI / 2;
        rune.rotation.z = Math.PI / 4;
        rune.position.set(Math.cos(a) * r * 0.66, 0, Math.sin(a) * r * 0.66);
        circle.add(rune);
      }
      circle.add(ringO, ringI);
      circle.position.set(tx, 0.085, tz);
      group.add(circle);
      const pillarMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.52, r * 0.74, 2.6, 20, 1, true), pillarMat);
      pillar.position.set(tx, 1.3, tz);
      group.add(pillar);
      const glow = this.sprite(this.texGlow, col, r * 2.2, r * 2.2);
      glow.position.set(tx, 1.0, tz);
      group.add(glow);
      const motes: { s: THREE.Sprite; a: number; d: number }[] = [];
      for (let i = 0; i < 5; i++) {
        const s = this.sprite(this.texStar, i % 2 === 0 ? col : 0xffffff, 0.26, 0.26);
        s.position.set(tx, 0.3, tz);
        group.add(s);
        motes.push({ s, a: (i / 5) * Math.PI * 2 + f.id, d: r * (0.5 + (i % 2) * 0.2) });
      }
      update = (k, e) => {
        const cg = 1 - Math.pow(1 - Math.min(1, k / 0.4), 3);
        circle.scale.setScalar(0.55 + cg * 0.5);
        circle.rotation.y = e * 2.6;
        ringO.rotation.z = -e * 1.2;
        const fade = k > 0.66 ? Math.max(0, 1 - (k - 0.66) / 0.34) : 1;
        (ringO.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
        (ringI.material as THREE.MeshBasicMaterial).opacity = 0.75 * fade;
        runeMat.opacity = 0.9 * fade;
        const h = 0.25 + cg * 0.85;
        pillar.scale.set(0.75 + cg * 0.25, h, 0.75 + cg * 0.25);
        pillar.position.y = 1.3 * h;
        pillar.rotation.y = e * 1.4;
        pillarMat.opacity = 0.24 * fade;
        (glow.material as THREE.SpriteMaterial).opacity = 0.35 * fade;
        for (const m of motes) {
          const q = Math.min(1, k * 1.15);
          const a = m.a + e * 3.5;
          m.s.position.set(tx + Math.cos(a) * m.d, 0.25 + q * 1.8, tz + Math.sin(a) * m.d * 0.7);
          (m.s.material as THREE.SpriteMaterial).opacity = Math.sin(q * Math.PI) * fade;
        }
      };
    }

    this.vfx.push({ id: f.id, group, t: 0, max, update });
  }

  // -------------------------------------------------------------------------
  // Camera + projection
  // -------------------------------------------------------------------------

  private fitCamera(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = 34;
    this.camera.updateProjectionMatrix();

    const el = 0.52;
    const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el));
    const target = new THREE.Vector3(0, 0.95, 0.1);
    const pts: [number, number, number][] = [
      [-4.05, 0, 2.9], [4.05, 0, 2.9], [-4.05, 0, -2.9], [4.05, 0, -2.9],
      [-3.95, 3.4, -2.9], [3.95, 3.4, -2.9], [0, 0.4, 3.3],
    ];
    const v = new THREE.Vector3();
    let d = 16;
    for (let i = 0; i < 8; i++) {
      this.camera.position.copy(target).addScaledVector(dir, d);
      this.camera.lookAt(target);
      this.camera.updateMatrixWorld(true);
      let maxN = 0.2;
      for (const [x, y, z] of pts) {
        v.set(x, y, z).project(this.camera);
        const nx = Math.abs(v.x) / 0.99;
        const ny = (v.y > 0 ? v.y / 0.86 : -v.y / 0.94);
        maxN = Math.max(maxN, nx, ny);
      }
      d = Math.max(9.4, d * maxN);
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

  private updateArena(dt: number): void {
    const t = this.time;
    for (const m of this.arenaLiquids) m.uniforms.uTime.value = t;
    for (const a of this.arenaAnim) {
      if (a.kind === 'smoke') {
        const p = ((t * 0.3 + a.phase * 0.17) % 1 + 1) % 1;
        a.obj.position.y = a.baseY + p * 1.15;
        a.obj.position.x = a.baseX + Math.sin(t * 0.9 + a.phase) * 0.22 + p * 0.18;
        a.obj.scale.setScalar(0.72 + p * 1.05);
        ((a.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.38 * (1 - p);
      } else if (a.kind === 'flame') {
        a.obj.scale.y = 1 + Math.sin(t * 9 + a.phase) * 0.16;
        a.obj.scale.x = 0.92 + Math.sin(t * 11 + a.phase) * 0.08;
        a.obj.rotation.y = t * 2.2;
      } else if (a.kind === 'glow') {
        const s = a.baseScale * (1 + Math.sin(t * a.speed * 2.2 + a.phase) * 0.1);
        a.obj.scale.set(s, s, 1);
        ((a.obj as THREE.Sprite).material as THREE.SpriteMaterial).opacity = a.baseOpacity * (0.82 + Math.sin(t * a.speed * 2.6 + a.phase) * 0.18);
      } else {
        a.obj.position.y = a.baseY + Math.sin(t * 0.7 + a.phase) * (a.amp > 0.5 ? 0.07 : a.amp);
      }
    }
    for (const c of this.arenaClouds) c.obj.position.x = Math.sin(t * 0.045 + c.phase) * 3.2 + c.phase * 0.6;
    void dt;
  }

  private updateVfx(dt: number): void {
    if (this.fxPaused) return;
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      const v = this.vfx[i];
      v.t += dt;
      const k = Math.min(1, v.t / v.max);
      if (v.t >= v.max || !this.liveFxIds.has(v.id)) {
        this.disposeVfx(v.group);
        this.vfx.splice(i, 1);
        continue;
      }
      v.update(k, v.t, dt);
    }
  }

  private updateUnits(dt: number): void {
    const t = this.time;
    const bars: { el: HTMLDivElement; x: number; y: number; prio: number }[] = [];

    for (const v of this.units) {
      const u = this.unitMap.get(v.id);
      if (!u) continue;

      if (!u.alive || (this.battleStatus === 'lost' && v.team === 'ally')) {
        if (!v.deadPose) {
          v.deadPose = true;
          playAction(v.char, 'death');
          v.bar.style.display = 'none';
        }
        animateChar(v.char, t, 0);
        continue;
      }

      if (this.battleStatus === 'won' && v.team === 'ally' && !v.victoryPose) {
        v.victoryPose = true;
        playAction(v.char, 'victory');
        v.lunge = 0;
      }

      // Pose changes triggered by combat events.
      if (u.poseSeq !== v.poseSeq) {
        v.poseSeq = u.poseSeq ?? 0;
        const pose = u.pose;
        if (pose === 'attack' || pose === 'cast' || pose === 'hit') {
          const action: CharAction = pose;
          playAction(v.char, action, pose === 'hit' ? 0.28 : undefined);
          if (pose === 'attack' || pose === 'cast') {
            v.lunge = 1;
            v.lungeKind = pose;
            v.victoryPose = false;
          } else if (v.team === 'enemy') {
            // Only the most recently struck foe shows its name (keeps plates clean).
            this.focusId = v.id;
            this.focusUntil = t + 1.05;
          }
        }
      }

      // Smooth move toward the grid tile.
      const tx = gx(u.x) + v.jx;
      const tz = gz(u.y) + v.jz;
      const k = 1 - Math.exp(-dt * 11);
      const oldX = v.px;
      const oldZ = v.pz;
      v.px += (tx - v.px) * k;
      v.pz += (tz - v.pz) * k;
      const speed = dt > 0 ? Math.hypot(v.px - oldX, v.pz - oldZ) / dt : 0;
      const walk = Math.min(1, speed / 2.0);

      if (u.castFlash > v.castPrev + 0.05) v.lunge = Math.max(v.lunge, 0.85);
      v.castPrev = u.castFlash;
      if (v.lunge > 0) v.lunge = Math.max(0, v.lunge - dt * 5.0);
      const lk = Math.sin(Math.min(1, v.lunge) * Math.PI);
      const lungeDist = v.lungeKind === 'cast' ? 0.14 : 0.34;

      v.root.position.x = v.px + Math.sin(v.yaw) * lk * lungeDist;
      v.root.position.z = v.pz + Math.cos(v.yaw) * lk * lungeDist;
      v.root.position.y = 0;

      animateChar(v.char, t, walk);
      v.char.group.scale.setScalar(v.baseScale * (1 + lk * 0.045));

      if (u.hitFlash > 0.02) setCharFlash(v.char, 0xff5a4a, Math.min(1, u.hitFlash * 5));
      else if (u.castFlash > 0.02) setCharFlash(v.char, 0xffe08a, Math.min(1, u.castFlash * 2.2));
      else setCharFlash(v.char, 0, 0);

      // Names: hero + boss always; others on hover, tap pin or recent hit.
      const showName = !!u.hero || !!u.boss || this.hoveredId === v.id || this.pinnedId === v.id || (v.id === this.focusId && t < this.focusUntil);
      v.bar.classList.toggle('show-name', showName);

      // HP plate above the head, resolved for collisions below.
      const top = v.char.height * (1 + lk * 0.045) + 0.36;
      const p = this.project(v.root.position.x, top, v.root.position.z);
      const prio = u.boss ? 4 : u.hero ? 3 : showName ? 2 : 1;
      bars.push({ el: v.bar, x: p.x, y: p.y, prio });
    }

    // Resolve overlapping plates: higher priority keeps its spot, others shift up.
    bars.sort((a, b) => b.prio - a.prio || b.y - a.y);
    const placed: { x: number; y: number }[] = [];
    for (const b of bars) {
      let y = b.y;
      for (let pass = 0; pass < 5; pass++) {
        let hit = false;
        for (const p of placed) {
          if (Math.abs(b.x - p.x) < 48 && Math.abs(y - p.y) < 21) {
            y = p.y - 21;
            hit = true;
          }
        }
        if (!hit) break;
      }
      placed.push({ x: b.x, y });
      b.el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    this.updateArena(dt);
    this.updateUnits(dt);
    this.updateVfx(dt);
    this.renderer.render(this.scene, this.camera);
  };
}
