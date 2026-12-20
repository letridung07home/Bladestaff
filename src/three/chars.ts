import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CompanionDef, HeroClass, MobDef } from '../game/types';

// ---------------------------------------------------------------------------
// Chibi 3D character system: cel-shaded toon materials, big heads, readable
// faces, distinct silhouettes, weapons, capes and action poses.
// Every character faces +Z in its own space. Group position = feet on ground.
// ---------------------------------------------------------------------------

export type CharAction = 'idle' | 'attack' | 'cast' | 'hit' | 'death' | 'victory';

export interface FlashMat {
  m: THREE.MeshToonMaterial;
  hex: number;
  int: number;
}

export interface BuiltChar {
  group: THREE.Group;
  body: THREE.Group;
  kind: string;
  phase: number;
  height: number;
  topY: number;
  mats: FlashMat[];
  legL?: THREE.Group;
  legR?: THREE.Group;
  armR?: THREE.Group;
  armL?: THREE.Group;
  head?: THREE.Group;
  weapon?: THREE.Group;
  cape?: THREE.Group;
  hairTail?: THREE.Group;
  drift?: THREE.Group;
  wingL?: THREE.Group;
  wingR?: THREE.Group;
  orb?: THREE.Mesh;
  aura?: THREE.Object3D;
  armRBaseZ?: number;
  armLBaseZ?: number;
  baseY?: number;
  crownY?: number;
  crownZ?: number;
  staffType?: boolean;
  action: CharAction;
  actionT: number;
  actionDur: number;
  lastT?: number;
}

type ColorLike = THREE.ColorRepresentation;

let _toonRamp: THREE.DataTexture | null = null;

/** Shared 4-step ramp that gives every character material crisp cel bands. */
function toonRamp(): THREE.DataTexture {
  if (_toonRamp) return _toonRamp;
  const data = new Uint8Array([86, 150, 208, 252]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _toonRamp = tex;
  return tex;
}

class Kit {
  mats: FlashMat[] = [];
  private matCache = new Map<string, THREE.MeshToonMaterial>();

  mat(color: ColorLike, emissive: ColorLike = 0x000000, ei = 1, opts: Partial<{ side: THREE.Side; transparent: boolean; opacity: number }> = {}): THREE.MeshToonMaterial {
    const c = new THREE.Color(color);
    const e = new THREE.Color(emissive);
    const hasEm = e.getHex() !== 0;
    const side = opts.side ?? THREE.FrontSide;
    const transparent = !!opts.transparent;
    const opacity = opts.opacity ?? 1;
    const key = `${c.getHexString()}|${e.getHexString()}|${hasEm ? ei : 1}|${side}|${transparent ? 1 : 0}|${opacity}`;
    let m = this.matCache.get(key);
    if (!m) {
      m = new THREE.MeshToonMaterial({
        color,
        gradientMap: toonRamp(),
        emissive: emissive as THREE.ColorRepresentation,
        emissiveIntensity: hasEm ? ei : 1,
        ...opts,
      });
      this.matCache.set(key, m);
      this.mats.push({ m, hex: e.getHex(), int: hasEm ? ei : 1 });
    }
    return m;
  }

  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, cast = true): THREE.Mesh {
    const ms = new THREE.Mesh(geo, mat);
    ms.position.set(x, y, z);
    // Only sizeable parts cast into the 512px shadow map. Eyes, lashes and tiny
    // ornaments would add shadow draws with no visible result.
    if (cast) {
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      ms.castShadow = (geo.boundingSphere?.radius ?? 0) >= 0.12;
    }
    return ms;
  }
}

const basicCache = new Map<string, THREE.MeshBasicMaterial>();

function basic(color: ColorLike, opacity?: number): THREE.MeshBasicMaterial {
  const c = new THREE.Color(color);
  const key = `${c.getHexString()}|${opacity ?? 'opaque'}`;
  let m = basicCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial(
      opacity === undefined ? { color } : { color, transparent: true, opacity, depthWrite: false },
    );
    m.userData.shared = true;
    basicCache.set(key, m);
  }
  return m;
}

function shade(color: ColorLike, dl: number, ds = 0): THREE.Color {
  const c = new THREE.Color(color);
  c.offsetHSL(0, ds, dl);
  return c;
}

function blank(kind: string, k: Kit, height: number, topY: number, phase = 0): BuiltChar {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  return {
    group,
    body,
    kind,
    phase,
    height,
    topY,
    mats: k.mats,
    action: 'idle',
    actionT: 0,
    actionDur: 0.5,
  };
}

/** Two-sided slightly-curved cape sheet that hangs from a pivot. */
function capeGeometry(topW: number, bottomW: number, len: number): THREE.BufferGeometry {
  const cols = 4;
  const rows = 4;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1);
    const w = topW + (bottomW - topW) * v;
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1);
      const x = (u - 0.5) * w;
      const y = -len * v;
      const z = -0.1 * v - 0.045 * Math.cos((u - 0.5) * Math.PI) - 0.02 * Math.sin(v * Math.PI);
      pos.push(x, y, z);
    }
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Humanoid chibi builder
// ---------------------------------------------------------------------------

type HairStyle = 'spiky' | 'swept' | 'ponytail' | 'long' | 'bob' | 'twintails' | 'short' | 'beard';
type WeaponKind = 'sword' | 'staff' | 'saber' | 'greatsword' | 'blossom' | 'tide' | 'trident' | 'dagger' | 'none';
type FaceKind = 'smile' | 'grin' | 'calm' | 'determined';

interface ChibiCfg {
  skin: ColorLike;
  hair: ColorLike;
  eye: ColorLike;
  hairStyle: HairStyle;
  outfit: ColorLike;
  trim: ColorLike;
  accent?: ColorLike;
  pants?: ColorLike;
  boots?: ColorLike;
  cape?: ColorLike;
  capeTrim?: ColorLike;
  robe?: boolean;
  armor?: boolean;
  stocky?: boolean;
  wideSleeves?: boolean;
  weapon: WeaponKind;
  orbColor?: ColorLike;
  orbEmissive?: ColorLike;
  face?: FaceKind;
  beard?: ColorLike;
  horns?: boolean;
  bandana?: ColorLike;
  halo?: boolean;
  leaf?: boolean;
  dragonCrest?: boolean;
  shield?: boolean;
  offhandOrb?: ColorLike;
  petalWings?: boolean;
  scale?: number;
}

function buildWeapon(k: Kit, kind: WeaponKind, cfg: ChibiCfg): { group: THREE.Group; orb?: THREE.Mesh } {
  const g = new THREE.Group();
  const gold = k.mat(cfg.trim, 0x4a3208, 0.25);
  const wood = k.mat(0x5f3f2c);
  let orb: THREE.Mesh | undefined;

  if (kind === 'sword' || kind === 'saber' || kind === 'greatsword') {
    const big = kind === 'greatsword';
    const bladeM = k.mat(kind === 'greatsword' ? 0xffd9b0 : kind === 'saber' ? 0xfff0f2 : 0xe9f1fb, kind === 'greatsword' ? 0xff6b2a : 0x7fa8d8, kind === 'greatsword' ? 0.8 : 0.25);
    g.add(k.mesh(new THREE.CylinderGeometry(0.028, 0.03, big ? 0.2 : 0.15, 6), wood, 0, 0, 0));
    g.add(k.mesh(new THREE.SphereGeometry(0.045, 7, 6), gold, 0, big ? -0.12 : -0.09, 0));
    g.add(k.mesh(new THREE.BoxGeometry(big ? 0.3 : kind === 'saber' ? 0.17 : 0.23, 0.05, 0.075), gold, 0, 0.105, 0));
    const bladeW = big ? 0.155 : kind === 'sword' ? 0.11 : 0.075;
    const bladeL = big ? 0.62 : kind === 'sword' ? 0.48 : 0.42;
    const blade = k.mesh(new THREE.BoxGeometry(bladeW, bladeL, 0.035), bladeM, 0, 0.13 + bladeL / 2, 0);
    g.add(blade);
    if (kind === 'saber') {
      g.add(k.mesh(new THREE.BoxGeometry(bladeW, 0.07, 0.045), gold, 0, 0.09, 0));
      blade.position.x = 0.025;
      blade.position.y = 0.08 + bladeL / 2;
      g.add(k.mesh(new THREE.BoxGeometry(0.03, 0.12, 0.05), gold, 0.06, 0.11, 0));
    }
    if (big) {
      g.add(k.mesh(new THREE.BoxGeometry(0.045, 0.5, 0.045), gold, 0, 0.13 + bladeL / 2, 0.004));
      g.add(k.mesh(new THREE.OctahedronGeometry(0.075, 0), k.mat(0xffa74a, 0xff5a10, 0.9), 0, 0.1, 0.05, false));
    }
    const tip = k.mesh(new THREE.ConeGeometry(bladeW / 2, 0.16, 4), bladeM, kind === 'saber' ? 0.025 : 0, 0.13 + bladeL + 0.07, 0);
    tip.rotation.y = Math.PI / 4;
    g.add(tip);
    g.rotation.x = 0.16;
  } else if (kind === 'staff' || kind === 'tide' || kind === 'blossom') {
    const isWand = kind === 'blossom';
    const shaftLen = isWand ? 0.72 : 1.34;
    const shaft = k.mesh(new THREE.CylinderGeometry(isWand ? 0.025 : 0.032, isWand ? 0.03 : 0.038, shaftLen, 7), isWand ? k.mat(0x7d5a3c) : wood, 0, shaftLen / 2 - 0.34, 0);
    g.add(shaft);
    const topY = shaftLen - 0.34;
    g.add(k.mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.07, 8), gold, 0, topY - 0.12, 0));
    if (!isWand) {
      g.add(k.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), gold, 0, topY - 0.42, 0));
    }
    const orbColor = cfg.orbColor ?? (kind === 'tide' ? 0x7be3ff : kind === 'blossom' ? 0xffb6d5 : 0xbfe0ff);
    const orbEm = cfg.orbEmissive ?? (kind === 'tide' ? 0x2f9fe0 : kind === 'blossom' ? 0xff6fa8 : 0x7fb8ff);
    const ring = k.mesh(new THREE.TorusGeometry(isWand ? 0.075 : 0.115, isWand ? 0.022 : 0.028, 6, 16), gold, 0, topY, 0, false);
    g.add(ring);
    // Small wing prongs around the orb ring give each staff a unique top silhouette.
    for (const sx of [-1, 1]) {
      const prong = k.mesh(new THREE.ConeGeometry(0.04, 0.18, 4), gold, sx * 0.12, topY + 0.03, 0, false);
      prong.rotation.z = -sx * 0.72;
      g.add(prong);
    }
    orb = k.mesh(new THREE.SphereGeometry(isWand ? 0.085 : 0.105, 12, 10), k.mat(orbColor, orbEm, 1.25), 0, topY, 0, false);
    g.add(orb);
    const shine = k.mesh(new THREE.SphereGeometry(0.032, 6, 5), basic(0xffffff, 0.85), -0.035, topY + 0.045, 0.075, false);
    g.add(shine);
    if (kind === 'blossom') {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const petal = k.mesh(new THREE.SphereGeometry(0.06, 7, 5), k.mat(0xffc4dc, 0x7a2048, 0.35), Math.cos(a) * 0.115, topY + Math.sin(a) * 0.115, -0.02, false);
        petal.scale.set(1, 0.72, 0.5);
        g.add(petal);
      }
    }
    if (kind === 'tide') {
      const crescent = k.mesh(new THREE.TorusGeometry(0.15, 0.025, 5, 14, Math.PI * 1.25), gold, 0, topY, -0.02, false);
      crescent.rotation.z = -0.4;
      g.add(crescent);
    }
    g.rotation.x = 0.08;
  } else if (kind === 'trident') {
    const pole = k.mesh(new THREE.CylinderGeometry(0.03, 0.036, 1.22, 7), k.mat(0x3a2434), 0, 0.25, 0);
    g.add(pole);
    const head = k.mesh(new THREE.BoxGeometry(0.24, 0.05, 0.055), k.mat(0xff8a4f, 0x7a2408, 0.5), 0, 0.86, 0);
    g.add(head);
    for (const [x, ry] of [[-0.11, 0], [0, 0], [0.11, 0]] as [number, number][]) {
      const prong = k.mesh(new THREE.ConeGeometry(0.042, 0.24 + (ry ? 0 : 0.1), 4), k.mat(0xffe1c4, 0xff7a3a, 0.45), x, 1.0 + (x === 0 ? 0.05 : 0), 0);
      g.add(prong);
    }
    g.rotation.x = 0.16;
  } else if (kind === 'dagger') {
    const bladeM = k.mat(0xd9e3f0, 0x3a5a80, 0.35);
    g.add(k.mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.13, 6), wood, 0, 0, 0));
    g.add(k.mesh(new THREE.BoxGeometry(0.14, 0.04, 0.055), gold, 0, 0.085, 0));
    g.add(k.mesh(new THREE.BoxGeometry(0.07, 0.32, 0.028), bladeM, 0, 0.27, 0));
    const tip = k.mesh(new THREE.ConeGeometry(0.035, 0.1, 4), bladeM, 0, 0.48, 0);
    tip.rotation.y = Math.PI / 4;
    g.add(tip);
    g.rotation.x = 0.18;
  }
  return { group: g, orb };
}

/** Big anime eyes, brows, mouth, nose, blush and optional facial hair. */
function addFace(k: Kit, head: THREE.Group, cfg: ChibiCfg): void {
  const eyeM = basic(cfg.eye);
  const eyeDark = basic(0x241530);
  const white = basic(0xfffbf2);
  const shine = basic(0xffffff);
  const lash = k.mat(0x2a1a2e, 0x000000, 0);
  const browM = k.mat(shade(cfg.hair, -0.1).getHex(), 0x000000, 0);
  const mouthM = basic(0x5a2434);

  for (const sx of [-1, 1]) {
    const ex = sx * 0.118;
    const ey = 0.015;
    const ez = 0.286;
    const w = k.mesh(new THREE.SphereGeometry(0.079, 10, 8), white, ex, ey, ez, false);
    w.scale.set(0.96, 1.2, 0.3);
    head.add(w);
    const iris = k.mesh(new THREE.SphereGeometry(0.061, 10, 8), eyeM, ex, ey - 0.004, ez + 0.015, false);
    iris.scale.set(0.94, 1.16, 0.3);
    head.add(iris);
    const pupil = k.mesh(new THREE.SphereGeometry(0.033, 8, 6), eyeDark, ex, ey - 0.004, ez + 0.032, false);
    pupil.scale.set(0.92, 1.18, 0.24);
    head.add(pupil);
    const hi1 = k.mesh(new THREE.SphereGeometry(0.023, 6, 5), shine, ex - 0.02, ey + 0.032, ez + 0.04, false);
    head.add(hi1);
    const hi2 = k.mesh(new THREE.SphereGeometry(0.012, 6, 5), shine, ex + 0.022, ey - 0.028, ez + 0.04, false);
    head.add(hi2);
    // Bold upper lash.
    const upper = k.mesh(new THREE.BoxGeometry(0.155, 0.03, 0.035), lash, ex, ey + 0.086, ez + 0.012, false);
    upper.rotation.z = sx * -0.16;
    head.add(upper);
    // Brows: angry/determined slope down toward the nose; gentle faces slope up.
    const tilt = cfg.face === 'determined' || cfg.face === 'grin' ? -0.16 : 0.08;
    const brow = k.mesh(new THREE.BoxGeometry(0.13, 0.032, 0.035), browM, ex, ey + 0.172, ez - 0.018, false);
    brow.rotation.z = sx * tilt;
    head.add(brow);
    // Soft blush.
    const blush = k.mesh(new THREE.SphereGeometry(0.06, 8, 5), basic(0xff7f9c, 0.42), sx * 0.2, -0.085, 0.222, false);
    blush.scale.set(1.0, 0.48, 0.2);
    head.add(blush);
  }

  // Nose.
  const nose = k.mesh(new THREE.SphereGeometry(0.023, 6, 5), basic(shade(cfg.skin, -0.12).getHex()), 0, -0.048, 0.314, false);
  head.add(nose);

  // Mouth.
  if (cfg.face === 'grin') {
    const mouth = k.mesh(new THREE.SphereGeometry(0.06, 8, 6), mouthM, 0, -0.118, 0.288, false);
    mouth.scale.set(1.0, 0.62, 0.25);
    head.add(mouth);
    const teeth = k.mesh(new THREE.BoxGeometry(0.078, 0.022, 0.022), white, 0, -0.102, 0.301, false);
    head.add(teeth);
    const tongue = k.mesh(new THREE.SphereGeometry(0.028, 6, 5), basic(0xff8093), 0, -0.132, 0.301, false);
    tongue.scale.set(1.1, 0.5, 0.25);
    head.add(tongue);
  } else {
    const arc = cfg.face === 'calm' ? Math.PI * 0.72 : Math.PI;
    const mouth = k.mesh(new THREE.TorusGeometry(0.045, 0.014, 5, 12, arc), mouthM, 0, -0.098, 0.294, false);
    mouth.rotation.z = Math.PI + (Math.PI - arc) / 2;
    head.add(mouth);
  }

  if (cfg.beard !== undefined) {
    const beardM = k.mat(cfg.beard);
    const bMain = k.mesh(new THREE.SphereGeometry(0.2, 10, 8), beardM, 0, -0.2, 0.18);
    bMain.scale.set(1.18, 0.95, 0.72);
    head.add(bMain);
    const bTip = k.mesh(new THREE.ConeGeometry(0.15, 0.24, 7), beardM, 0, -0.36, 0.17);
    head.add(bTip);
    for (const sx of [-1, 1]) {
      const side = k.mesh(new THREE.SphereGeometry(0.11, 8, 6), beardM, sx * 0.2, -0.13, 0.15);
      side.scale.set(0.85, 1.25, 0.75);
      head.add(side);
      const stache = k.mesh(new THREE.CapsuleGeometry(0.035, 0.11, 3, 6), beardM, sx * 0.075, -0.1, 0.275);
      stache.rotation.z = Math.PI / 2 + sx * 0.3;
      head.add(stache);
    }
  }
}

/** Hair cap, bangs, side locks, a signature silhouette and a swaying tail group. */
function addHair(k: Kit, c: BuiltChar, head: THREE.Group, cfg: ChibiCfg): void {
  const hairM = k.mat(cfg.hair);
  const hairHi = k.mat(shade(cfg.hair, 0.12, 0.05).getHex());
  const hairDark = k.mat(shade(cfg.hair, -0.08).getHex());
  const tieM = k.mat(cfg.trim, 0x4a3208, 0.25);

  const cap = k.mesh(new THREE.SphereGeometry(0.342, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), hairM, 0, 0.035, -0.012);
  cap.rotation.x = -0.14;
  head.add(cap);

  // Back volume so the head reads as hair from every camera angle.
  const back = k.mesh(new THREE.SphereGeometry(0.31, 12, 9), hairM, 0, -0.02, -0.13);
  back.scale.set(1.04, 0.98, 0.68);
  head.add(back);

  // Side locks frame the cheeks.
  for (const sx of [-1, 1]) {
    const lock = k.mesh(new THREE.CapsuleGeometry(0.056, 0.19, 3, 6), hairM, sx * 0.275, -0.1, 0.075);
    lock.rotation.z = sx * 0.1;
    head.add(lock);
  }

  // Fringe pieces (swept or parted).
  const style = cfg.hairStyle;
  const bangXs = style === 'swept' ? [-0.19, -0.06, 0.08, 0.2] : [-0.18, -0.055, 0.07, 0.185];
  bangXs.forEach((bx, i) => {
    const len = 0.19 + (i === 1 || i === 2 ? 0.04 : 0);
    const bang = k.mesh(new THREE.ConeGeometry(0.078 - (i === 2 ? 0.008 : 0), len, 5), i % 2 ? hairM : hairHi, bx, 0.19, 0.292);
    bang.rotation.x = Math.PI - 0.16;
    bang.rotation.z = style === 'swept' ? (i < 2 ? -0.34 : 0.26) : (i < 2 ? 0.12 : -0.12);
    bang.scale.set(1, 1, 0.52);
    head.add(bang);
  });
  // A little top tuft adds anime volume.
  const tuft = k.mesh(new THREE.ConeGeometry(0.11, 0.16, 5), hairHi, style === 'swept' ? 0.08 : 0, 0.3, 0.12);
  tuft.rotation.x = -0.35;
  tuft.rotation.z = style === 'swept' ? 0.4 : 0.12;
  tuft.scale.z = 0.75;
  head.add(tuft);

  if (style === 'spiky') {
    for (const [x, y, z, rz, rx, h] of [
      [0, 0.34, -0.02, 0, -0.25, 0.24],
      [-0.15, 0.29, -0.06, 0.52, -0.32, 0.2],
      [0.15, 0.29, -0.06, -0.52, -0.32, 0.2],
      [0.02, 0.27, -0.16, 0.1, -0.7, 0.2],
    ] as [number, number, number, number, number, number][]) {
      const spike = k.mesh(new THREE.ConeGeometry(0.09, h, 5), hairM, x, y, z);
      spike.rotation.z = rz;
      spike.rotation.x = rx;
      spike.scale.z = 0.8;
      head.add(spike);
    }
  } else if (style === 'ponytail') {
    const tail = new THREE.Group();
    tail.position.set(0, 0.21, -0.24);
    tail.add(k.mesh(new THREE.TorusGeometry(0.105, 0.036, 6, 12), tieM, 0, 0.0, -0.02));
    const segs: [number, number, number, number][] = [
      [0, 0.01, -0.1, 0.155],
      [0, -0.11, -0.23, 0.15],
      [0.025, -0.27, -0.3, 0.135],
      [0.055, -0.43, -0.28, 0.11],
      [0.085, -0.57, -0.2, 0.08],
    ];
    segs.forEach(([x, y, z, r], i) => {
      const s = k.mesh(new THREE.SphereGeometry(r, 10, 8), i % 2 ? hairM : hairHi, x, y, z);
      s.scale.set(0.9, 1.06, 1.0);
      tail.add(s);
    });
    const tip = k.mesh(new THREE.ConeGeometry(0.075, 0.2, 6), hairM, 0.1, -0.7, -0.13);
    tip.rotation.x = 2.75;
    tail.add(tip);
    head.add(tail);
    c.hairTail = tail;
  } else if (style === 'long') {
    const tail = new THREE.Group();
    tail.position.set(0, 0.12, -0.2);
    const mass = k.mesh(new THREE.SphereGeometry(0.32, 12, 9), hairM, 0, -0.06, -0.13);
    mass.scale.set(1.05, 1.08, 0.6);
    tail.add(mass);
    for (const sx of [-1, 1]) {
      const stream = k.mesh(new THREE.CapsuleGeometry(0.085, 0.38, 3, 8), sx < 0 ? hairHi : hairM, sx * 0.225, -0.3, -0.06);
      stream.rotation.z = sx * 0.08;
      tail.add(stream);
      const end = k.mesh(new THREE.ConeGeometry(0.085, 0.24, 6), hairM, sx * 0.26, -0.64, -0.04);
      end.rotation.z = sx * 0.1;
      tail.add(end);
    }
    const mid = k.mesh(new THREE.CapsuleGeometry(0.17, 0.42, 3, 8), hairDark, 0, -0.39, -0.22);
    tail.add(mid);
    const midTip = k.mesh(new THREE.ConeGeometry(0.16, 0.3, 7), hairM, 0, -0.76, -0.21);
    tail.add(midTip);
    // Gold star hairpin.
    const pin = k.mesh(new THREE.OctahedronGeometry(0.06, 0), tieM, 0.24, 0.19, 0.21, false);
    tail.add(pin);
    head.add(tail);
    c.hairTail = tail;
  } else if (style === 'twintails') {
    const tail = new THREE.Group();
    tail.position.set(0, 0.17, -0.12);
    for (const sx of [-1, 1]) {
      tail.add(k.mesh(new THREE.TorusGeometry(0.085, 0.03, 6, 12), tieM, sx * 0.27, 0.02, -0.02));
      const segs: [number, number, number][] = [
        [0.085, -0.06, -0.03],
        [0.1, -0.2, -0.06],
        [0.115, -0.34, -0.08],
        [0.125, -0.47, -0.07],
      ];
      segs.forEach(([dx, y, r], i) => {
        const s = k.mesh(new THREE.SphereGeometry(r, 9, 7), i % 2 ? hairM : hairHi, sx * (0.27 + dx), y, -0.02);
        s.scale.set(0.88, 1.12, 0.95);
        tail.add(s);
      });
      const tip = k.mesh(new THREE.ConeGeometry(0.085, 0.18, 6), hairM, sx * 0.4, -0.59, 0.0);
      tip.rotation.x = Math.PI;
      tail.add(tip);
    }
    head.add(tail);
    c.hairTail = tail;
  } else if (style === 'bob') {
    for (const sx of [-1, 1]) {
      const side = k.mesh(new THREE.SphereGeometry(0.15, 10, 8), sx < 0 ? hairHi : hairM, sx * 0.245, -0.075, -0.03);
      side.scale.set(0.85, 0.95, 0.95);
      head.add(side);
      const flip = k.mesh(new THREE.ConeGeometry(0.085, 0.16, 5), hairM, sx * 0.3, -0.17, 0.0);
      flip.rotation.z = sx * 2.7;
      head.add(flip);
    }
    const backLow = k.mesh(new THREE.SphereGeometry(0.29, 12, 8), hairM, 0, -0.1, -0.12);
    backLow.scale.set(1.04, 0.72, 0.66);
    head.add(backLow);
  } else if (style === 'swept' || style === 'short') {
    // Extra slicked volume at the back for the swept silhouette.
    const backSwoop = k.mesh(new THREE.ConeGeometry(0.13, 0.22, 6), hairHi, -0.03, 0.26, -0.17);
    backSwoop.rotation.x = -0.95;
    head.add(backSwoop);
  }

  if (cfg.beard !== undefined) {
    // Short cropped hair on top for the bearded guardian.
    const crop = k.mesh(new THREE.SphereGeometry(0.335, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.34), hairM, 0, 0.05, 0.01);
    crop.rotation.x = -0.2;
    head.add(crop);
  }

  if (cfg.leaf) {
    const leafM = k.mat(0x6fd66f, 0x1f5a2a, 0.2);
    for (const sx of [-1, 1]) {
      const leaf = k.mesh(new THREE.SphereGeometry(0.075, 8, 6), leafM, sx * 0.075, 0.39, 0.02);
      leaf.scale.set(0.55, 1.55, 0.32);
      leaf.rotation.z = sx * -0.55;
      head.add(leaf);
    }
    const flower = k.mesh(new THREE.OctahedronGeometry(0.06, 0), k.mat(0xffe17a, 0x7a4a08, 0.25), 0.21, 0.25, 0.18);
    head.add(flower);
    head.add(k.mesh(new THREE.SphereGeometry(0.045, 6, 5), k.mat(0xff9ec2, 0x6b2040, 0.25), 0.24, 0.22, 0.2));
  }

  if (cfg.dragonCrest) {
    const crestM = k.mat(0x2f8a6a, 0x0f4a34, 0.45);
    const goldM = k.mat(cfg.trim, 0x5a3a08, 0.3);
    for (const sx of [-1, 1]) {
      const horn = k.mesh(new THREE.ConeGeometry(0.05, 0.2, 5), goldM, sx * 0.16, 0.32, 0.06);
      horn.rotation.z = sx * -0.45;
      horn.rotation.x = -0.25;
      head.add(horn);
      const fin = k.mesh(new THREE.ConeGeometry(0.055, 0.16, 4), crestM, sx * 0.22, 0.25, -0.06);
      fin.rotation.z = sx * -0.8;
      head.add(fin);
    }
    head.add(k.mesh(new THREE.OctahedronGeometry(0.055, 0), crestM, 0, 0.35, 0.04));
  }

  if (cfg.halo) {
    const halo = k.mesh(new THREE.TorusGeometry(0.2, 0.022, 5, 22), k.mat(0xffe08a, 0xffc040, 1.0), 0, 0.52, -0.02, false);
    halo.rotation.x = Math.PI / 2;
    head.add(halo);
    const star = k.mesh(new THREE.OctahedronGeometry(0.055, 0), k.mat(0xfff0b0, 0xffd060, 1.1), 0.18, 0.46, 0.1, false);
    head.add(star);
  }

  if (cfg.horns) {
    const hornM = k.mat(0xffe4bc, 0x6a3a18, 0.2);
    for (const sx of [-1, 1]) {
      const horn = k.mesh(new THREE.ConeGeometry(0.06, 0.24, 6), hornM, sx * 0.22, 0.26, 0.02);
      horn.rotation.z = sx * -0.62;
      horn.rotation.x = -0.18;
      head.add(horn);
      const ear = k.mesh(new THREE.ConeGeometry(0.06, 0.17, 4), k.mat(cfg.skin), sx * 0.31, 0.02, 0);
      ear.rotation.z = sx * -1.25;
      head.add(ear);
    }
  }

  if (cfg.bandana !== undefined) {
    const bandM = k.mat(cfg.bandana);
    const band = k.mesh(new THREE.TorusGeometry(0.3, 0.052, 6, 16), bandM, 0, -0.09, 0.045);
    band.rotation.x = Math.PI / 2 - 0.14;
    head.add(band);
    const tail1 = k.mesh(new THREE.ConeGeometry(0.055, 0.25, 4), bandM, 0.33, -0.12, -0.08);
    tail1.rotation.z = -0.9;
    tail1.rotation.x = 0.4;
    head.add(tail1);
    const tail2 = k.mesh(new THREE.ConeGeometry(0.045, 0.2, 4), bandM, 0.34, -0.19, -0.1);
    tail2.rotation.z = -1.25;
    tail2.rotation.x = 0.35;
    head.add(tail2);
  }
}

function buildChibi(cfg: ChibiCfg, kind = 'humanoid', phase = 0): BuiltChar {
  const k = new Kit();
  const c = blank(kind, k, 1.38, 1.38, phase);
  const { body } = c;
  const stocky = !!cfg.stocky;
  const skin = k.mat(cfg.skin);
  const outfit = k.mat(cfg.outfit);
  const trim = k.mat(cfg.trim, 0x4a3208, 0.22);
  const accent = k.mat(cfg.accent ?? cfg.trim, 0x3a2608, 0.18);
  const pants = k.mat(cfg.pants ?? 0x28304f);
  const boot = k.mat(cfg.boots ?? 0x4a3124);

  // ---- Legs and boots (pivot at hip for walk and attack) ----
  const legX = stocky ? 0.125 : 0.105;
  const legGeo = new THREE.CapsuleGeometry(stocky ? 0.078 : 0.066, 0.15, 3, 7);
  const bootGeo = new THREE.BoxGeometry(stocky ? 0.17 : 0.15, 0.105, 0.215);
  const cuffGeo = new THREE.CylinderGeometry(stocky ? 0.095 : 0.082, stocky ? 0.095 : 0.082, 0.055, 8);
  const mkLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.32, 0);
    leg.add(k.mesh(legGeo, pants, 0, -0.085, 0));
    leg.add(k.mesh(cuffGeo, trim, 0, -0.19, 0));
    leg.add(k.mesh(bootGeo, boot, 0, -0.255, 0.03));
    body.add(leg);
    return leg;
  };
  c.legL = mkLeg(-legX);
  c.legR = mkLeg(legX);

  // ---- Torso / robe ----
  if (cfg.robe) {
    const skirt = k.mesh(new THREE.CylinderGeometry(0.18, 0.295, 0.47, 10), outfit, 0, 0.49, 0);
    body.add(skirt);
    body.add(k.mesh(new THREE.CylinderGeometry(0.298, 0.306, 0.06, 10), trim, 0, 0.275, 0));
    // Inner front panel in a lighter accent.
    const panel = k.mesh(new THREE.BoxGeometry(0.13, 0.36, 0.035), k.mat(cfg.accent ?? cfg.trim, 0x3a2608, 0.15), 0, 0.47, 0.245);
    panel.rotation.x = -0.1;
    body.add(panel);
    for (const sx of [-1, 1]) {
      const sash = k.mesh(new THREE.BoxGeometry(0.04, 0.44, 0.035), trim, sx * 0.11, 0.49, 0.255);
      sash.rotation.x = -0.1;
      body.add(sash);
    }
  } else {
    const torso = k.mesh(new THREE.CylinderGeometry(stocky ? 0.19 : 0.16, stocky ? 0.255 : 0.23, 0.37, 9), outfit, 0, 0.53, 0);
    body.add(torso);
    body.add(k.mesh(new THREE.CylinderGeometry(stocky ? 0.26 : 0.235, stocky ? 0.265 : 0.24, 0.06, 9), trim, 0, 0.36, 0));
    body.add(k.mesh(new THREE.CylinderGeometry(stocky ? 0.2 : 0.17, stocky ? 0.2 : 0.17, 0.045, 9), k.mat(cfg.accent ?? cfg.outfit), 0, 0.405, 0));
    if (cfg.armor) {
      const plate = k.mesh(new THREE.BoxGeometry(stocky ? 0.34 : 0.28, 0.24, 0.07), accent, 0, 0.57, 0.13);
      body.add(plate);
      const rim = k.mesh(new THREE.BoxGeometry(stocky ? 0.35 : 0.29, 0.045, 0.08), trim, 0, 0.445, 0.135);
      body.add(rim);
      for (const sx of [-1, 1]) {
        const sidePlate = k.mesh(new THREE.SphereGeometry(0.11, 8, 6), accent, sx * 0.165, 0.6, 0.07);
        sidePlate.scale.set(0.7, 0.85, 0.65);
        body.add(sidePlate);
      }
    } else {
      // Tunic hem split + front emblem.
      const split = k.mesh(new THREE.BoxGeometry(0.085, 0.17, 0.03), trim, 0, 0.31, 0.195);
      body.add(split);
    }
  }

  // Belt, collar and chest gem.
  body.add(k.mesh(new THREE.TorusGeometry(0.155, 0.03, 5, 14), trim, 0, 0.725, 0));
  const beltBuckle = k.mesh(new THREE.OctahedronGeometry(0.068, 0), trim, 0, 0.43, 0.225);
  body.add(beltBuckle);
  const chestGem = k.mesh(new THREE.OctahedronGeometry(0.058, 0), k.mat(cfg.accent ?? cfg.trim, 0x4a2a08, 0.35), 0, 0.6, 0.215);
  body.add(chestGem);

  // ---- Shoulders and arms ----
  const armX = stocky ? 0.25 : 0.222;
  const padM = cfg.armor ? trim : accent;
  for (const sx of [-1, 1]) {
    const pad = k.mesh(new THREE.SphereGeometry(0.095, 9, 7), padM, sx * armX, 0.685, 0);
    pad.scale.set(1.05, 0.72, 0.95);
    body.add(pad);
  }
  const mkArm = (x: number) => {
    const arm = new THREE.Group();
    arm.position.set(x, 0.65, 0);
    const baseZ = x > 0 ? 0.26 : -0.26;
    arm.rotation.z = baseZ;
    if (cfg.wideSleeves) {
      arm.add(k.mesh(new THREE.CylinderGeometry(0.07, 0.135, 0.28, 8), outfit, 0, -0.13, 0));
      arm.add(k.mesh(new THREE.CylinderGeometry(0.138, 0.14, 0.045, 8), trim, 0, -0.265, 0));
      arm.add(k.mesh(new THREE.SphereGeometry(0.058, 8, 6), skin, 0, -0.28, 0.015));
    } else {
      arm.add(k.mesh(new THREE.CapsuleGeometry(0.052, 0.16, 3, 7), outfit, 0, -0.09, 0));
      arm.add(k.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8), trim, 0, -0.172, 0));
      arm.add(k.mesh(new THREE.SphereGeometry(0.06, 8, 6), skin, 0, -0.235, 0.01));
    }
    body.add(arm);
    return arm;
  };
  c.armL = mkArm(-armX);
  c.armR = mkArm(armX);
  c.armRBaseZ = 0.26;
  c.armLBaseZ = -0.26;

  // ---- Cape with trim hem ----
  if (cfg.cape !== undefined) {
    const cape = new THREE.Group();
    cape.position.set(0, 0.705, -0.155);
    const capeM = k.mat(cfg.cape, 0x000000, 1, { side: THREE.DoubleSide });
    const length = stocky ? 0.56 : 0.6;
    cape.add(k.mesh(capeGeometry(stocky ? 0.43 : 0.38, stocky ? 0.62 : 0.56, length), capeM, 0, 0, 0));
    if (cfg.capeTrim !== undefined) {
      const trimM = k.mat(cfg.capeTrim, 0x4a3208, 0.2, { side: THREE.DoubleSide });
      const hem = k.mesh(new THREE.BoxGeometry(stocky ? 0.6 : 0.54, 0.045, 0.035), trimM, 0, -length + 0.03, -0.105);
      cape.add(hem);
    }
    cape.rotation.x = 0.16;
    body.add(cape);
    c.cape = cape;
  }

  // ---- Head and face ----
  const head = new THREE.Group();
  head.position.set(0, 1.0, 0.01);
  body.add(head);
  c.head = head;
  const skull = k.mesh(new THREE.SphereGeometry(0.31, 18, 14), skin, 0, 0, 0);
  skull.scale.set(1.02, 0.96, 0.98);
  head.add(skull);
  addFace(k, head, cfg);
  addHair(k, c, head, cfg);

  // ---- Weapon and offhand ----
  const hand = new THREE.Group();
  hand.position.set(0, cfg.wideSleeves ? -0.28 : -0.235, 0.055);
  c.armR.add(hand);
  const w = buildWeapon(k, cfg.weapon, cfg);
  hand.add(w.group);
  c.weapon = w.group;
  c.orb = w.orb;
  c.staffType = cfg.weapon === 'staff' || cfg.weapon === 'tide' || cfg.weapon === 'blossom';

  const handL = new THREE.Group();
  handL.position.set(0, cfg.wideSleeves ? -0.28 : -0.235, 0.055);
  c.armL.add(handL);

  if (cfg.shield) {
    const shield = new THREE.Group();
    const disc = k.mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.06, 18), k.mat(cfg.accent ?? cfg.outfit), 0, 0, 0);
    disc.rotation.x = Math.PI / 2;
    shield.add(disc);
    const rim = k.mesh(new THREE.TorusGeometry(0.255, 0.038, 7, 22), trim, 0, 0, 0.025);
    shield.add(rim);
    const boss = k.mesh(new THREE.SphereGeometry(0.095, 10, 8), k.mat(cfg.trim, 0x5a3a08, 0.4), 0, 0, 0.045);
    boss.scale.z = 0.6;
    shield.add(boss);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rivet = k.mesh(new THREE.SphereGeometry(0.028, 6, 5), trim, Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.058);
      shield.add(rivet);
    }
    shield.position.set(0.04, -0.02, 0.14);
    shield.rotation.y = 0.22;
    handL.add(shield);
  }
  if (cfg.offhandOrb !== undefined) {
    const orbM = k.mat(cfg.offhandOrb, 0x2f9fe0, 1.2);
    const orb = k.mesh(new THREE.SphereGeometry(0.09, 10, 8), orbM, 0, -0.05, 0.14, false);
    handL.add(orb);
    const ring = k.mesh(new THREE.TorusGeometry(0.125, 0.02, 5, 16), trim, 0, -0.05, 0.14, false);
    ring.rotation.x = 1.1;
    handL.add(ring);
  }
  if (cfg.weapon === 'saber') {
    // Aria carries a short off-hand blade for a twin-sword silhouette.
    const short = buildWeapon(k, 'dagger', { ...cfg, trim: cfg.trim });
    short.group.scale.setScalar(0.92);
    handL.add(short.group);
  }

  // ---- Optional wings ----
  if (cfg.petalWings) {
    const wingM = k.mat(0xa8ecb8, 0x2a6b3a, 0.25, { side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    for (const sx of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(sx * 0.1, 0.62, -0.22);
      for (let i = 0; i < 3; i++) {
        const petal = k.mesh(new THREE.ConeGeometry(0.09, 0.3 - i * 0.04, 5), wingM, sx * (0.15 + i * 0.08), 0.15 - i * 0.1, -0.02 - i * 0.02);
        petal.rotation.z = sx * (-1.05 - i * 0.16);
        petal.rotation.x = 0.25;
        petal.scale.z = 0.32;
        wing.add(petal);
      }
      body.add(wing);
      if (sx < 0) c.wingL = wing;
      else c.wingR = wing;
    }
  }

  // Stocky frame: broader body and slightly larger overall.
  if (stocky) {
    body.scale.set(1.08, 1.02, 1.06);
    c.height *= 1.06;
    c.topY *= 1.06;
  }
  const s = cfg.scale ?? 1;
  if (s !== 1) {
    c.group.scale.setScalar(s);
    c.height *= s;
    c.topY *= s;
  }
  return c;
}

// ---------------------------------------------------------------------------
// Character batching: merge rigid parts into vertex-colored material buckets
// ---------------------------------------------------------------------------

const charBasicCache = new Map<number, THREE.MeshBasicMaterial>();

function charBasicBatch(side: THREE.Side): THREE.MeshBasicMaterial {
  let m = charBasicCache.get(side);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side });
    m.userData.shared = true;
    charBasicCache.set(side, m);
  }
  return m;
}

interface CharBucket {
  material: THREE.MeshToonMaterial | THREE.MeshBasicMaterial;
  toon: boolean;
  flashable: boolean;
  flash?: FlashMat;
  cast: boolean;
  renderOrder: number;
  geos: THREE.BufferGeometry[];
  meshes: THREE.Mesh[];
}

/**
 * Merge each rigid part group (head, torso, weapon, limb...) into a few
 * vertex-colored meshes. Animated sub-groups (legs, arms, hair tail, cape,
 * wings, orb, aura) keep their own transforms, so every pose still works
 * while a character drops from ~75 draw calls to roughly 15-25.
 */
function finalizeChar(c: BuiltChar): void {
  const flashInfo = new Map<THREE.Material, FlashMat>();
  for (const f of c.mats) flashInfo.set(f.m, f);
  const skip = new Set<THREE.Object3D>();
  if (c.orb) skip.add(c.orb);
  if (c.aura) c.aura.traverse((o) => skip.add(o));

  const newToonMats = new Map<THREE.Material, { flash: boolean; info: FlashMat }>();
  const removedGeos = new Set<THREE.BufferGeometry>();
  const removedMats = new Set<THREE.Material>();

  const processGroup = (group: THREE.Group): void => {
    const buckets = new Map<string, CharBucket>();

    for (const child of group.children) {
      if (!(child as THREE.Mesh).isMesh || skip.has(child)) continue;
      const mesh = child as THREE.Mesh;
      const anyMesh = mesh as THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isBatchedMesh?: boolean };
      if (anyMesh.isInstancedMesh || anyMesh.isSkinnedMesh || anyMesh.isBatchedMesh) continue;
      const geo = mesh.geometry;
      if (!geo || !geo.getAttribute('position') || geo.getAttribute('color') || Object.keys(geo.morphAttributes).length > 0) continue;
      const mat = mesh.material;
      if (!mat || Array.isArray(mat)) continue;
      const m = mat as THREE.Material & { map?: unknown; alphaMap?: unknown; vertexColors?: boolean; fog?: boolean };
      if (!m.visible || m.transparent || m.opacity < 0.999 || m.map || m.alphaMap || m.vertexColors) continue;

      const indexed = geo.index ? 'i' : 'n';
      let key: string;
      let toon = false;
      let flashable = false;
      let flash: FlashMat | undefined;
      let side: THREE.Side = THREE.FrontSide;
      let emHex = 0;
      let emInt = 1;
      let basicMat: THREE.MeshBasicMaterial | null = null;

      if (mat instanceof THREE.MeshToonMaterial) {
        const rawHex = mat.emissive.getHex();
        const rawInt = mat.emissiveIntensity;
        const hasEm = rawHex !== 0 && rawInt > 0;
        emHex = hasEm ? rawHex : 0;
        emInt = hasEm ? rawInt : 1;
        side = mat.side;
        flashable = flashInfo.has(mat);
        flash = flashInfo.get(mat);
        key = `t|${side}|${emHex}|${emInt.toFixed(3)}|${flashable ? 1 : 0}|${mesh.renderOrder}|${indexed}`;
        toon = true;
      } else if (mat instanceof THREE.MeshBasicMaterial) {
        if (mat.blending !== THREE.NormalBlending || m.fog === false) continue;
        side = mat.side;
        basicMat = charBasicBatch(side);
        key = `b|${side}|${mesh.renderOrder}|${indexed}`;
      } else {
        continue;
      }

      let bucket = buckets.get(key);
      if (!bucket) {
        const material: THREE.MeshToonMaterial | THREE.MeshBasicMaterial = toon
          ? new THREE.MeshToonMaterial({
              color: 0xffffff,
              gradientMap: toonRamp(),
              vertexColors: true,
              side,
              emissive: emHex,
              emissiveIntensity: emInt,
            })
          : basicMat!;
        bucket = {
          material,
          toon,
          flashable,
          flash,
          cast: false,
          renderOrder: mesh.renderOrder,
          geos: [],
          meshes: [],
        };
        buckets.set(key, bucket);
      }
      if (mesh.castShadow) bucket.cast = true;
      bucket.meshes.push(mesh);

      mesh.updateMatrix();
      const baked = geo.clone();
      baked.applyMatrix4(mesh.matrix);
      baked.morphAttributes = {};
      baked.clearGroups();
      for (const name of Object.keys(baked.attributes)) {
        if (name !== 'position' && name !== 'normal') baked.deleteAttribute(name);
      }
      if (!baked.getAttribute('normal')) baked.computeVertexNormals();
      const pos = baked.getAttribute('position');
      const colors = new Float32Array(pos.count * 3);
      const col = (mat as THREE.MeshBasicMaterial).color;
      for (let i = 0; i < pos.count; i++) {
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      baked.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      bucket.geos.push(baked);
    }

    for (const bucket of buckets.values()) {
      if (bucket.meshes.length < 2) {
        for (const g of bucket.geos) g.dispose();
        continue;
      }
      const merged = mergeGeometries(bucket.geos, false);
      for (const g of bucket.geos) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const out = new THREE.Mesh(merged, bucket.material);
      out.castShadow = bucket.cast;
      out.renderOrder = bucket.renderOrder;
      group.add(out);
      if (bucket.toon) {
        const tm = bucket.material as THREE.MeshToonMaterial;
        const info: FlashMat = bucket.flash
          ? { m: tm, hex: bucket.flash.hex, int: bucket.flash.int }
          : { m: tm, hex: 0, int: 1 };
        newToonMats.set(tm, { flash: bucket.flashable, info });
      }
      for (const mesh of bucket.meshes) {
        removedGeos.add(mesh.geometry);
        if (!Array.isArray(mesh.material)) removedMats.add(mesh.material);
        mesh.removeFromParent();
      }
    }

    for (const child of [...group.children]) {
      if (skip.has(child)) continue;
      if ((child as THREE.Group).isGroup) processGroup(child as THREE.Group);
    }
  };

  processGroup(c.group);

  // Keep only materials still in the model and rebuild the flash list.
  const usedMats = new Set<THREE.Material>();
  const usedGeos = new Set<THREE.BufferGeometry>();
  c.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) usedGeos.add(mesh.geometry);
    const mat = (o as unknown as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) mat.forEach((x) => usedMats.add(x));
    else if (mat) usedMats.add(mat);
  });
  for (const old of removedMats) if (!usedMats.has(old) && !old.userData?.shared) old.dispose();
  for (const old of removedGeos) if (!usedGeos.has(old)) old.dispose();

  const mats: FlashMat[] = [];
  const seen = new Set<THREE.Material>();
  for (const mat of usedMats) {
    const nt = newToonMats.get(mat);
    if (nt) {
      if (nt.flash && !seen.has(mat)) {
        mats.push(nt.info);
        seen.add(mat);
      }
      continue;
    }
    const fi = flashInfo.get(mat);
    if (fi && !seen.has(mat)) {
      mats.push(fi);
      seen.add(mat);
    }
  }
  c.mats = mats;
}

// ---------------------------------------------------------------------------
// Heroes and companions
// ---------------------------------------------------------------------------

function buildHeroRaw(cls: HeroClass): BuiltChar {
  if (cls === 'sword') {
    return buildChibi({
      skin: 0xffd7b2,
      hair: 0x7a4a2a,
      eye: 0xffa62e,
      hairStyle: 'spiky',
      outfit: 0x2f66d8,
      trim: 0xffd36b,
      accent: 0x3f86f2,
      pants: 0x28305c,
      boots: 0x6b4229,
      cape: 0xd83a4a,
      capeTrim: 0xffd36b,
      armor: false,
      weapon: 'sword',
      face: 'grin',
    });
  }
  return buildChibi({
    skin: 0xffd7b2,
    hair: 0x7a4a2a,
    eye: 0xc38bff,
    hairStyle: 'swept',
    outfit: 0x6a45d8,
    trim: 0xffd36b,
    accent: 0x8f6bf0,
    pants: 0x2b2560,
    boots: 0x4a3560,
    cape: 0x32288e,
    capeTrim: 0x8fe3ff,
    robe: true,
    weapon: 'staff',
    orbColor: 0xd9f4ff,
    orbEmissive: 0x4fb8ff,
    face: 'smile',
  });
}

export function buildHero(cls: HeroClass): BuiltChar {
  const c = buildHeroRaw(cls);
  finalizeChar(c);
  return c;
}

const COMPANION_LOOKS: Record<string, ChibiCfg> = {
  aria: {
    skin: 0xffd9c0, hair: 0xff6f80, eye: 0xff5e78, hairStyle: 'ponytail',
    outfit: 0xe8556d, trim: 0xffe2a8, accent: 0xff8fa0, pants: 0x3a2a52, boots: 0x7a4a5a,
    cape: 0x2a9d9a, capeTrim: 0xffe2a8, armor: true, weapon: 'saber', face: 'grin',
  },
  lyra: {
    skin: 0xffe2cc, hair: 0xb79cff, eye: 0x9a6bff, hairStyle: 'long',
    outfit: 0x6d4fd8, trim: 0xffe08a, accent: 0x8f74ee, pants: 0x2c2560, boots: 0x4a3a7a,
    cape: 0x3a2a8a, capeTrim: 0xffe08a, robe: true, weapon: 'staff', orbColor: 0xfff0b0, orbEmissive: 0xffc95e, halo: true, face: 'calm',
  },
  sylph: {
    skin: 0xffe6cf, hair: 0x8fe8ab, eye: 0x38b878, hairStyle: 'bob',
    outfit: 0x4faa78, trim: 0xfff0c0, accent: 0xdff7c8, pants: 0x3a7a5a, boots: 0x7a5a3a,
    cape: 0x7fd6a0, capeTrim: 0xfff0c0, robe: true, weapon: 'blossom', orbColor: 0xffc4dc, orbEmissive: 0xff6fa8, leaf: true, petalWings: true, face: 'smile',
  },
  garrick: {
    skin: 0xf0bd93, hair: 0xa55a2e, eye: 0x8a5a28, hairStyle: 'beard',
    outfit: 0x9a6a34, trim: 0xffd36b, accent: 0xe0a84a, pants: 0x4a3428, boots: 0x3f2c22,
    cape: 0xd9602e, capeTrim: 0xffd36b, armor: true, stocky: true, weapon: 'sword', shield: true, beard: 0x9a5228, face: 'smile',
  },
  mizuki: {
    skin: 0xffe0cc, hair: 0x3f86d8, eye: 0x2fc4e8, hairStyle: 'twintails',
    outfit: 0x2f7fb8, trim: 0xffe8c0, accent: 0x57c4d8, pants: 0x1f3468, boots: 0x2a3a6a,
    cape: 0x1f4f9a, capeTrim: 0x7be3ff, robe: true, wideSleeves: true, weapon: 'tide', orbColor: 0xbff4ff, orbEmissive: 0x2f9fe0, offhandOrb: 0x8fe8ff, face: 'calm',
  },
  long: {
    skin: 0xffd7b2, hair: 0x2a2028, eye: 0xffb02e, hairStyle: 'swept',
    outfit: 0xb8762a, trim: 0xffd36b, accent: 0x2f9a78, pants: 0x3a2e2a, boots: 0x4a3222,
    cape: 0x2f8a6a, capeTrim: 0xffd36b, armor: true, weapon: 'greatsword', dragonCrest: true, face: 'determined',
  },
};

export function buildCompanion(def: CompanionDef): BuiltChar {
  const look: ChibiCfg = COMPANION_LOOKS[def.id] ?? {
    skin: 0xffd7b2, hair: 0x6b4a8f, eye: 0x8f6bff, hairStyle: 'short',
    outfit: def.color, trim: 0xfff0c8, accent: 0xffe08a, weapon: 'sword', face: 'smile',
  };
  const c = buildChibi(look, 'humanoid', Math.random() * 6.28);
  finalizeChar(c);
  return c;
}

// ---------------------------------------------------------------------------
// Monsters
// ---------------------------------------------------------------------------

function addMobFace(
  k: Kit,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  spread: number,
  eyeColor: ColorLike,
  eyeR = 0.07,
  mouth = true,
): void {
  const white = basic(0xfffbf2);
  const iris = basic(eyeColor);
  const dark = basic(0x1c1428);
  const shine = basic(0xffffff);
  for (const sx of [-1, 1]) {
    const w = k.mesh(new THREE.SphereGeometry(eyeR, 10, 8), white, x + sx * spread, y, z, false);
    w.scale.set(0.95, 1.18, 0.42);
    parent.add(w);
    const ir = k.mesh(new THREE.SphereGeometry(eyeR * 0.62, 8, 6), iris, x + sx * spread, y - 0.005, z + eyeR * 0.25, false);
    ir.scale.set(0.95, 1.15, 0.35);
    parent.add(ir);
    const pu = k.mesh(new THREE.SphereGeometry(eyeR * 0.32, 7, 5), dark, x + sx * spread, y - 0.005, z + eyeR * 0.42, false);
    pu.scale.set(0.9, 1.25, 0.3);
    parent.add(pu);
    const hi = k.mesh(new THREE.SphereGeometry(eyeR * 0.24, 6, 5), shine, x + sx * spread - eyeR * 0.24, y + eyeR * 0.36, z + eyeR * 0.52, false);
    parent.add(hi);
  }
  if (mouth) {
    const m = k.mesh(new THREE.TorusGeometry(eyeR * 0.72, eyeR * 0.2, 5, 10, Math.PI), basic(0x3a1c2a), x, y - eyeR * 1.6, z + eyeR * 0.3, false);
    m.rotation.z = Math.PI;
    parent.add(m);
  }
}

function buildSlime(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('slime', k, 0.82, 0.82, Math.random() * 6);
  const main = k.mat(color, shade(color, -0.1).getHex(), 0.18);
  const light = k.mat(shade(color, 0.14, -0.08).getHex());
  const belly = k.mesh(new THREE.SphereGeometry(0.42, 16, 12), main, 0, 0.35, 0);
  belly.scale.set(1.06, 0.8, 0.96);
  c.body.add(belly);
  const top = k.mesh(new THREE.SphereGeometry(0.28, 14, 10), light, 0, 0.57, -0.03);
  top.scale.set(0.95, 0.62, 0.9);
  c.body.add(top);
  const skirt = k.mesh(new THREE.TorusGeometry(0.36, 0.075, 7, 20), light, 0, 0.1, 0);
  skirt.rotation.x = Math.PI / 2;
  c.body.add(skirt);
  const gloss = k.mesh(new THREE.SphereGeometry(0.085, 8, 6), basic(0xffffff, 0.55), -0.2, 0.6, 0.2, false);
  gloss.scale.set(1.15, 0.55, 0.5);
  gloss.rotation.z = -0.45;
  c.body.add(gloss);
  addMobFace(k, c.body, 0, 0.4, 0.36, 0.125, 0x2a8a5a, 0.085);
  // A little leaf sprout gives slimes a forest-readable top line.
  const leafM = k.mat(0x4fc47a, 0x1f6a3a, 0.25);
  const sprout = k.mesh(new THREE.ConeGeometry(0.07, 0.2, 5), leafM, 0.04, 0.78, 0);
  sprout.rotation.z = -0.45;
  sprout.scale.z = 0.45;
  c.body.add(sprout);
  c.crownY = 0.72;
  return c;
}

function buildBeast(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('beast', k, 0.95, 0.95, Math.random() * 6);
  const main = k.mat(color, shade(color, -0.12).getHex(), 0.12);
  const dark = k.mat(shade(color, -0.12).getHex());
  const light = k.mat(shade(color, 0.18, -0.12).getHex());
  const body = k.mesh(new THREE.SphereGeometry(0.32, 12, 9), main, 0, 0.46, -0.06);
  body.scale.set(0.95, 0.9, 1.3);
  c.body.add(body);
  const chest = k.mesh(new THREE.SphereGeometry(0.2, 9, 7), light, 0, 0.5, 0.2);
  chest.scale.set(0.95, 1.0, 0.7);
  c.body.add(chest);
  const head = new THREE.Group();
  head.position.set(0, 0.71, 0.34);
  c.body.add(head);
  c.head = head;
  const skull = k.mesh(new THREE.SphereGeometry(0.21, 12, 9), main, 0, 0, 0);
  skull.scale.set(1.0, 0.9, 0.95);
  head.add(skull);
  const snout = k.mesh(new THREE.SphereGeometry(0.125, 9, 7), light, 0, -0.055, 0.19);
  snout.scale.set(0.95, 0.78, 1.15);
  head.add(snout);
  head.add(k.mesh(new THREE.SphereGeometry(0.052, 7, 6), basic(0x241a24), 0, -0.025, 0.318, false));
  for (const sx of [-1, 1]) {
    const ear = k.mesh(new THREE.ConeGeometry(0.082, 0.22, 5), dark, sx * 0.13, 0.2, -0.02);
    ear.rotation.z = -sx * 0.22;
    head.add(ear);
    const inner = k.mesh(new THREE.ConeGeometry(0.045, 0.13, 4), k.mat(0xffc4cc), sx * 0.125, 0.185, 0.015);
    inner.rotation.z = -sx * 0.22;
    head.add(inner);
    head.add(k.mesh(new THREE.SphereGeometry(0.048, 8, 6), basic(0xffe17a), sx * 0.1, 0.05, 0.175, false));
    head.add(k.mesh(new THREE.SphereGeometry(0.022, 6, 5), basic(0x241a24), sx * 0.1, 0.05, 0.215, false));
    const fang = k.mesh(new THREE.ConeGeometry(0.025, 0.07, 4), basic(0xfffbf2), sx * 0.055, -0.08, 0.29, false);
    fang.rotation.x = Math.PI;
    head.add(fang);
  }
  // Raised hackles.
  for (let i = 0; i < 3; i++) {
    const tuft = k.mesh(new THREE.ConeGeometry(0.075, 0.22, 5), dark, 0, 0.73 + (i === 1 ? 0.05 : 0), -0.15 - i * 0.14);
    tuft.rotation.x = -0.45;
    tuft.scale.z = 0.7;
    c.body.add(tuft);
  }
  // Four legs.
  const legGeo = new THREE.CapsuleGeometry(0.065, 0.17, 3, 7);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = k.mesh(legGeo, sx > 0 ? main : dark, sx * 0.17, 0.18, sz * 0.22 + 0.02);
      c.body.add(leg);
      const paw = k.mesh(new THREE.SphereGeometry(0.085, 8, 6), light, sx * 0.17, 0.055, sz * 0.22 + 0.08);
      paw.scale.set(1.0, 0.62, 1.25);
      c.body.add(paw);
    }
  }
  // Tail group for animation.
  const tail = new THREE.Group();
  tail.position.set(0, 0.52, -0.4);
  const tail1 = k.mesh(new THREE.ConeGeometry(0.13, 0.42, 6), main, 0, 0.16, -0.2);
  tail1.rotation.x = -0.95;
  tail.add(tail1);
  const tailTip = k.mesh(new THREE.SphereGeometry(0.11, 7, 6), light, 0, 0.32, -0.37);
  tail.add(tailTip);
  c.body.add(tail);
  c.drift = tail;
  c.crownY = 0.93;
  c.crownZ = 0.3;
  return c;
}

function buildTreant(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('treant', k, 1.42, 1.42, Math.random() * 6);
  const trunk = k.mat(0x6b4630);
  const bark = k.mat(0x855a3c);
  const leafA = k.mat(color, shade(color, -0.14).getHex(), 0.15);
  const leafB = k.mat(shade(color, 0.1, 0.04).getHex());
  const leafC = k.mat(shade(color, -0.07).getHex());
  const limb = k.mesh(new THREE.CylinderGeometry(0.21, 0.32, 0.64, 8), trunk, 0, 0.34, 0);
  c.body.add(limb);
  // Bark ridges.
  for (const sx of [-1, 1]) {
    const ridge = k.mesh(new THREE.CapsuleGeometry(0.055, 0.36, 3, 6), bark, sx * 0.1, 0.35, 0.23);
    ridge.rotation.z = sx * 0.18;
    c.body.add(ridge);
  }
  // Roots.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.35;
    const root = k.mesh(new THREE.ConeGeometry(0.1, 0.28, 5), trunk, Math.sin(a) * 0.27, 0.1, Math.cos(a) * 0.27);
    root.rotation.z = -Math.sin(a) * 1.15;
    root.rotation.x = Math.cos(a) * 1.15;
    c.body.add(root);
  }
  // Glowing bark face on the trunk front.
  c.body.add(k.mesh(new THREE.SphereGeometry(0.075, 8, 6), basic(0xffe17a), -0.1, 0.52, 0.265, false));
  c.body.add(k.mesh(new THREE.SphereGeometry(0.075, 8, 6), basic(0xffe17a), 0.1, 0.52, 0.265, false));
  c.body.add(k.mesh(new THREE.SphereGeometry(0.035, 6, 5), basic(0x2a1608), -0.1, 0.52, 0.318, false));
  c.body.add(k.mesh(new THREE.SphereGeometry(0.035, 6, 5), basic(0x2a1608), 0.1, 0.52, 0.318, false));
  const mouth = k.mesh(new THREE.TorusGeometry(0.085, 0.024, 5, 10, Math.PI), basic(0x2a1608), 0, 0.36, 0.295, false);
  mouth.rotation.z = Math.PI;
  c.body.add(mouth);
  // Branch arms.
  const mkBranch = (sx: number) => {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.25, 0.58, 0.02);
    arm.rotation.z = sx * 0.95;
    arm.add(k.mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.46, 6), trunk, 0, 0.22, 0));
    const claw = k.mesh(new THREE.SphereGeometry(0.16, 8, 6), leafC, 0, 0.48, 0);
    arm.add(claw);
    for (const dx of [-0.1, 0.1]) {
      const twig = k.mesh(new THREE.ConeGeometry(0.04, 0.18, 4), trunk, dx, 0.64, 0);
      twig.rotation.z = dx * 2.2;
      arm.add(twig);
    }
    c.body.add(arm);
    return arm;
  };
  c.armL = mkBranch(-1);
  c.armR = mkBranch(1);
  // Canopy.
  const crown = new THREE.Group();
  crown.position.set(0, 1.05, -0.02);
  const blobs: [number, number, number, number][] = [
    [0, 0.08, 0, 0.36], [0.24, -0.03, 0.03, 0.26], [-0.25, -0.02, 0, 0.27],
    [0.08, 0.27, -0.05, 0.25], [-0.12, 0.22, 0.12, 0.22], [0.02, -0.06, 0.22, 0.2],
  ];
  blobs.forEach(([x, y, z, r], i) => {
    const blob = k.mesh(new THREE.SphereGeometry(r, 9, 7), i % 3 === 0 ? leafA : i % 3 === 1 ? leafB : leafC, x, y, z);
    blob.scale.set(1.0, 0.86, 0.95);
    crown.add(blob);
  });
  // Glowing fruit / blossoms in the canopy.
  for (const [x, y, z] of [[-0.18, 0.12, 0.25], [0.22, 0.1, 0.2], [0, 0.3, 0.13]]) {
    crown.add(k.mesh(new THREE.OctahedronGeometry(0.055, 0), k.mat(0xfff3a8, 0xffd060, 1.1), x, y, z, false));
  }
  c.body.add(crown);
  c.head = crown;
  c.crownY = 1.54;
  c.height = 1.86;
  c.topY = 1.86;
  return c;
}

function buildGolem(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('golem', k, 1.28, 1.28, Math.random() * 6);
  const main = k.mat(shade(color, -0.04).getHex());
  const dark = k.mat(shade(color, -0.15).getHex());
  const light = k.mat(shade(color, 0.1).getHex());
  const glowC = new THREE.Color(color).offsetHSL(0.48, 0.22, 0.22).getHex();
  const glow = k.mat(glowC, glowC, 1.2);
  const torso = k.mesh(new THREE.DodecahedronGeometry(0.34, 0), main, 0, 0.56, 0);
  torso.scale.set(1.05, 1.05, 0.86);
  c.body.add(torso);
  const chestPlate = k.mesh(new THREE.BoxGeometry(0.36, 0.28, 0.09), light, 0, 0.6, 0.24);
  c.body.add(chestPlate);
  const head = new THREE.Group();
  head.position.set(0, 0.98, 0.02);
  c.body.add(head);
  c.head = head;
  const skull = k.mesh(new THREE.BoxGeometry(0.36, 0.28, 0.34), light, 0, 0, 0.02);
  head.add(skull);
  const brow = k.mesh(new THREE.BoxGeometry(0.4, 0.08, 0.36), dark, 0, 0.12, 0.02);
  head.add(brow);
  for (const sx of [-1, 1]) {
    head.add(k.mesh(new THREE.SphereGeometry(0.06, 8, 6), glow, sx * 0.095, 0.0, 0.195, false));
    const tusk = k.mesh(new THREE.ConeGeometry(0.04, 0.12, 4), dark, sx * 0.14, -0.13, 0.16);
    tusk.rotation.x = Math.PI;
    head.add(tusk);
  }
  // Glowing rune core.
  const core = k.mesh(new THREE.OctahedronGeometry(0.095, 0), glow, 0, 0.56, 0.3, false);
  c.body.add(core);
  c.orb = core;
  // Big arms with fists (groups so poses can lift them).
  const mkGolemArm = (sx: number) => {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.42, 0.7, 0);
    arm.rotation.z = sx * 0.16;
    const upper = k.mesh(new THREE.DodecahedronGeometry(0.16, 0), sx > 0 ? light : main, 0, -0.12, 0);
    upper.scale.set(0.95, 1.25, 0.95);
    arm.add(upper);
    const fist = k.mesh(new THREE.DodecahedronGeometry(0.2, 0), dark, sx * 0.04, -0.38, 0.04);
    fist.scale.set(1.0, 1.05, 1.05);
    arm.add(fist);
    const knuckle = k.mesh(new THREE.OctahedronGeometry(0.06, 0), glow, sx * 0.04, -0.4, 0.22, false);
    arm.add(knuckle);
    c.body.add(arm);
    return arm;
  };
  c.armL = mkGolemArm(-1);
  c.armR = mkGolemArm(1);
  for (const sx of [-1, 1]) {
    const leg = k.mesh(new THREE.DodecahedronGeometry(0.17, 0), dark, sx * 0.17, 0.14, 0);
    leg.scale.set(0.95, 0.85, 1.0);
    c.body.add(leg);
    const foot = k.mesh(new THREE.BoxGeometry(0.24, 0.1, 0.3), main, sx * 0.18, 0.05, 0.05);
    c.body.add(foot);
  }
  // Stone shoulder crystals.
  for (const sx of [-1, 1]) {
    const crystal = k.mesh(new THREE.ConeGeometry(0.075, 0.22, 5), light, sx * 0.36, 0.9, -0.02);
    crystal.rotation.z = sx * -0.3;
    c.body.add(crystal);
  }
  c.crownY = 1.17;
  return c;
}

function buildWisp(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('wisp', k, 1.24, 1.24, Math.random() * 6);
  c.baseY = 0.82;
  c.body.position.y = c.baseY;
  const col = new THREE.Color(color);
  const hex = col.getHex();
  const main = k.mat(hex, hex, 0.85);
  const lightM = k.mat(shade(hex, 0.18).getHex(), hex, 0.7);
  const orb = k.mesh(new THREE.SphereGeometry(0.25, 16, 12), main, 0, 0, 0, false);
  orb.scale.set(1.0, 1.08, 1.0);
  c.body.add(orb);
  c.orb = orb;
  // Ghostly flame plume and trailing wisps.
  const plume = k.mesh(new THREE.ConeGeometry(0.16, 0.36, 8), lightM, 0, 0.3, 0, false);
  plume.rotation.z = 0.22;
  c.body.add(plume);
  const plume2 = k.mesh(new THREE.ConeGeometry(0.1, 0.24, 7), main, -0.11, 0.25, 0.02, false);
  plume2.rotation.z = -0.42;
  c.body.add(plume2);
  for (let i = 0; i < 3; i++) {
    const tail = k.mesh(new THREE.SphereGeometry(0.085 - i * 0.02, 8, 6), lightM, (i % 2 ? 1 : -1) * 0.08 * i, -0.25 - i * 0.1, -0.04, false);
    c.body.add(tail);
  }
  // Big bright eyes and smile.
  addMobFace(k, c.body, 0, 0.015, 0.212, 0.095, 0x2a6a9a, 0.075);
  // Soft translucent halo aura.
  const halo = k.mesh(new THREE.SphereGeometry(0.36, 12, 9), basic(hex, 0.2), 0, 0, 0, false);
  c.body.add(halo);
  // Orbiting star ring.
  const drift = new THREE.Group();
  const ring = k.mesh(new THREE.TorusGeometry(0.38, 0.022, 5, 26), k.mat(0xfff3c8, 0xffd36b, 0.9), 0, 0, 0, false);
  ring.rotation.x = 1.15;
  drift.add(ring);
  for (const sx of [-1, 1]) {
    drift.add(k.mesh(new THREE.OctahedronGeometry(0.055, 0), k.mat(0xfff3c8, 0xffd060, 1.0), sx * 0.38, 0.05, 0, false));
  }
  c.body.add(drift);
  c.drift = drift;
  c.crownY = 0.42;
  return c;
}

function buildSerpent(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('serpent', k, 1.28, 1.28, Math.random() * 6);
  const main = k.mat(color, shade(color, -0.14).getHex(), 0.15);
  const dark = k.mat(shade(color, -0.13).getHex());
  const light = k.mat(shade(color, 0.18, -0.08).getHex());
  // Coiled base.
  const coil = k.mesh(new THREE.TorusGeometry(0.32, 0.17, 9, 18), main, 0, 0.2, -0.02);
  coil.rotation.x = Math.PI / 2;
  c.body.add(coil);
  const coil2 = k.mesh(new THREE.TorusGeometry(0.22, 0.14, 8, 16), dark, 0, 0.4, -0.06);
  coil2.rotation.x = Math.PI / 2;
  c.body.add(coil2);
  // Rising S-body inside a sway group.
  const drift = new THREE.Group();
  drift.position.set(0, 0.42, 0.02);
  c.body.add(drift);
  c.drift = drift;
  const pts: [number, number, number, number][] = [
    [0, 0.06, 0.14, 0.18], [0, 0.22, -0.04, 0.17], [0, 0.38, 0.04, 0.165], [0, 0.55, 0.14, 0.18],
  ];
  pts.forEach(([x, y, z, r], i) => {
    const s = k.mesh(new THREE.SphereGeometry(r, 11, 8), i % 2 ? main : dark, x, y, z);
    s.scale.set(0.95, 1.0, 1.0);
    drift.add(s);
    const belly = k.mesh(new THREE.SphereGeometry(r * 0.6, 8, 6), light, x, y, z + r * 0.45);
    belly.scale.set(0.9, 1.0, 0.4);
    drift.add(belly);
  });
  // Head.
  const head = new THREE.Group();
  head.position.set(0, 0.74, 0.18);
  drift.add(head);
  const skullM = k.mesh(new THREE.SphereGeometry(0.23, 12, 9), main, 0, 0, 0.03);
  skullM.scale.set(1.08, 0.88, 1.15);
  head.add(skullM);
  const snout = k.mesh(new THREE.SphereGeometry(0.13, 9, 7), light, 0, -0.055, 0.23);
  snout.scale.set(1.0, 0.72, 1.12);
  head.add(snout);
  for (const sx of [-1, 1]) {
    const hood = k.mesh(new THREE.ConeGeometry(0.13, 0.34, 4), dark, sx * 0.21, 0.05, -0.06);
    hood.rotation.z = sx * -1.05;
    hood.scale.z = 0.45;
    head.add(hood);
    const eyeW = k.mesh(new THREE.SphereGeometry(0.078, 9, 7), basic(0xfff2a8), sx * 0.115, 0.075, 0.17, false);
    eyeW.scale.set(1.0, 0.8, 0.45);
    eyeW.rotation.z = sx * -0.25;
    head.add(eyeW);
    const slit = k.mesh(new THREE.SphereGeometry(0.034, 6, 6), basic(0x241a24), sx * 0.115, 0.075, 0.205, false);
    slit.scale.set(0.45, 1.25, 0.4);
    head.add(slit);
    const fang = k.mesh(new THREE.ConeGeometry(0.032, 0.1, 4), basic(0xfffbf2), sx * 0.06, -0.1, 0.29, false);
    fang.rotation.x = Math.PI;
    head.add(fang);
    const horn = k.mesh(new THREE.ConeGeometry(0.045, 0.2, 5), light, sx * 0.1, 0.2, -0.05);
    horn.rotation.x = -0.55;
    horn.rotation.z = sx * -0.25;
    head.add(horn);
  }
  // Forked tongue.
  for (const sx of [-1, 1]) {
    const tng = k.mesh(new THREE.CapsuleGeometry(0.018, 0.12, 2, 5), basic(0xff5b7a), sx * 0.035, -0.09, 0.37, false);
    tng.rotation.z = Math.PI / 2 + sx * 0.38;
    head.add(tng);
  }
  c.head = head;
  const tail = k.mesh(new THREE.ConeGeometry(0.13, 0.46, 6), main, 0, 0.27, -0.46);
  tail.rotation.x = -1.0;
  tail.rotation.z = 0.35;
  c.body.add(tail);
  c.crownY = 1.2;
  c.crownZ = 0.22;
  return c;
}

function buildDragon(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('dragon', k, 2.05, 2.05, 0);
  const main = k.mat(color, 0x4a3208, 0.25);
  const dark = k.mat(shade(color, -0.12).getHex());
  const belly = k.mat(shade(color, 0.24, -0.16).getHex());
  const horn = k.mat(0xfff0d0, 0x5a3a18, 0.15);
  const jade = k.mat(0x53d6a8, 0x1f7a5a, 0.5);
  const eye = basic(0x6ff2d0);

  const torso = k.mesh(new THREE.SphereGeometry(0.38, 14, 10), main, 0, 0.66, 0);
  torso.scale.set(1.0, 0.95, 1.25);
  c.body.add(torso);
  const bellyMesh = k.mesh(new THREE.SphereGeometry(0.27, 10, 8), belly, 0, 0.58, 0.22);
  bellyMesh.scale.set(0.92, 0.92, 0.62);
  c.body.add(bellyMesh);
  // Plated belly bands.
  for (let i = 0; i < 3; i++) {
    const band = k.mesh(new THREE.TorusGeometry(0.22 - i * 0.02, 0.022, 5, 12, Math.PI), belly, 0, 0.42 + i * 0.13, 0.28 - i * 0.03, false);
    band.rotation.x = 0.25;
    c.body.add(band);
  }
  // Long neck and big head.
  const neck1 = k.mesh(new THREE.SphereGeometry(0.2, 10, 8), main, 0, 0.98, 0.24);
  c.body.add(neck1);
  const neck2 = k.mesh(new THREE.SphereGeometry(0.18, 10, 8), main, 0, 1.2, 0.38);
  c.body.add(neck2);
  const head = new THREE.Group();
  head.position.set(0, 1.42, 0.46);
  c.body.add(head);
  c.head = head;
  const skull = k.mesh(new THREE.SphereGeometry(0.26, 14, 10), main, 0, 0, 0);
  skull.scale.set(1.05, 0.86, 1.0);
  head.add(skull);
  const snout = k.mesh(new THREE.SphereGeometry(0.16, 10, 8), belly, 0, -0.055, 0.22);
  snout.scale.set(0.95, 0.68, 1.18);
  head.add(snout);
  for (const sx of [-1, 1]) {
    head.add(k.mesh(new THREE.SphereGeometry(0.06, 8, 6), eye, sx * 0.135, 0.065, 0.2, false));
    head.add(k.mesh(new THREE.SphereGeometry(0.026, 6, 5), basic(0x1a2620), sx * 0.135, 0.065, 0.248, false));
    const browHorn = k.mesh(new THREE.ConeGeometry(0.07, 0.34, 6), horn, sx * 0.15, 0.23, -0.08);
    browHorn.rotation.x = -0.72;
    browHorn.rotation.z = sx * -0.28;
    head.add(browHorn);
    const cheek = k.mesh(new THREE.ConeGeometry(0.055, 0.16, 4), jade, sx * 0.23, 0.02, -0.05);
    cheek.rotation.z = sx * -1.2;
    head.add(cheek);
    const nostril = k.mesh(new THREE.SphereGeometry(0.025, 6, 5), basic(0x2a2418), sx * 0.06, 0.0, 0.37, false);
    head.add(nostril);
  }
  // Chin beard tendrils.
  const beard = k.mesh(new THREE.ConeGeometry(0.06, 0.22, 5), jade, 0, -0.2, 0.22);
  beard.rotation.x = 0.3;
  head.add(beard);
  // Wings (groups for flapping).
  for (const sx of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(sx * 0.24, 0.88, 0.0);
    const arm = k.mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.55, 6), dark, sx * 0.22, 0.14, -0.02);
    arm.rotation.z = sx * -1.05;
    wing.add(arm);
    const membraneM = k.mat(shade(color, 0.06).getHex(), shade(color, -0.15).getHex(), 0.15, { side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const fin = k.mesh(new THREE.ConeGeometry(0.2 - i * 0.035, 0.72 - i * 0.1, 3), membraneM, sx * (0.55 + i * 0.12), 0.22 - i * 0.12, -0.04 - i * 0.06);
      fin.rotation.z = sx * (-1.05 - i * 0.28);
      fin.rotation.x = 0.12;
      fin.scale.z = 0.2;
      wing.add(fin);
    }
    const claw = k.mesh(new THREE.ConeGeometry(0.05, 0.16, 5), horn, sx * 0.48, 0.35, 0);
    claw.rotation.z = sx * -0.6;
    wing.add(claw);
    c.body.add(wing);
    if (sx < 0) c.wingL = wing;
    else c.wingR = wing;
  }
  // Legs with claws.
  const legGeo = new THREE.CylinderGeometry(0.095, 0.12, 0.34, 7);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = k.mesh(legGeo, sx > 0 ? main : dark, sx * 0.25, 0.2, sz * 0.25 + 0.04);
      c.body.add(leg);
      const paw = k.mesh(new THREE.SphereGeometry(0.12, 8, 6), dark, sx * 0.25, 0.06, sz * 0.25 + 0.11);
      paw.scale.set(1.0, 0.62, 1.2);
      c.body.add(paw);
      for (const dx of [-0.06, 0, 0.06]) {
        const claw = k.mesh(new THREE.ConeGeometry(0.028, 0.1, 4), horn, sx * 0.25 + dx, 0.045, sz * 0.25 + 0.26);
        claw.rotation.x = Math.PI / 2;
        c.body.add(claw);
      }
    }
  }
  // Tail chain and spine spikes.
  const tail = new THREE.Group();
  tail.position.set(0, 0.5, -0.44);
  const tailSegs: [number, number, number, number][] = [
    [0, 0.02, -0.14, 0.2], [0, 0.04, -0.36, 0.16], [0, 0.08, -0.56, 0.125], [0, 0.16, -0.74, 0.095],
  ];
  tailSegs.forEach(([x, y, z, r], i) => tail.add(k.mesh(new THREE.SphereGeometry(r, 9, 7), i % 2 ? dark : main, x, y, z)));
  const tailTip = k.mesh(new THREE.ConeGeometry(0.12, 0.3, 5), jade, 0, 0.28, -0.88);
  tailTip.rotation.x = -0.5;
  tail.add(tailTip);
  c.body.add(tail);
  c.drift = tail;
  for (let i = 0; i < 4; i++) {
    const spike = k.mesh(new THREE.ConeGeometry(0.07, 0.2, 4), horn, 0, 0.95 - i * 0.06, 0.12 - i * 0.21);
    spike.rotation.x = -0.3;
    c.body.add(spike);
  }
  // Glowing pearl.
  const pearl = k.mesh(new THREE.SphereGeometry(0.085, 10, 8), k.mat(0x9fffe0, 0x3fd6a8, 1.2), 0, 0.72, 0.36, false);
  c.body.add(pearl);
  c.orb = pearl;
  c.crownY = 1.65;
  c.crownZ = 0.46;
  c.height = 2.05;
  c.topY = 2.05;
  return c;
}

// ---------------------------------------------------------------------------
// Boss ornament: crown, ground aura ring and halo (applied on top of any mob)
// ---------------------------------------------------------------------------

function makeCrown(accent: THREE.ColorRepresentation): THREE.Group {
  const g = new THREE.Group();
  const gold = new THREE.MeshToonMaterial({ color: 0xffd36b, emissive: 0x5a3a08, emissiveIntensity: 0.35, gradientMap: toonRamp() });
  const gem = new THREE.MeshToonMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.5, gradientMap: toonRamp() });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.09, 10), gold);
  band.position.y = 0.05;
  g.add(band);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, i % 2 === 0 ? 0.19 : 0.13, 4), gold);
    spike.position.set(Math.sin(a) * 0.165, 0.16, Math.cos(a) * 0.165);
    g.add(spike);
  }
  const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), gem);
  jewel.position.set(0, 0.08, 0.205);
  g.add(jewel);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false;
  });
  return g;
}

function applyBoss(c: BuiltChar, color: ColorLike): void {
  // Bosses get a distinct crown, glowing ground sigil, floating halo and larger frame.
  const accent = new THREE.Color(color).offsetHSL(0.08, 0.12, 0.14).getHex();
  const crown = makeCrown(accent);
  crown.position.set(0, c.crownY ?? c.height + 0.02, c.crownZ ?? 0);
  c.body.add(crown);

  const aura = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.66, 32),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  aura.add(ring);
  const ring2 = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.735, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = 0.06;
  aura.add(ring2);
  const haloM = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.032, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  haloM.position.set(0, c.height + 0.18, 0);
  aura.add(haloM);
  c.group.add(aura);
  c.aura = aura;

  const s = 1.52;
  c.group.scale.multiplyScalar(s);
  c.height *= s;
  c.topY *= s;
}

function buildMobRaw(mob: Pick<MobDef, 'icon' | 'color'>, boss = false): BuiltChar {
  const color = mob.color;
  let c: BuiltChar;
  switch (mob.icon) {
    case 'slime':
      c = buildSlime(color);
      break;
    case 'beast':
      c = buildBeast(color);
      break;
    case 'treant':
      c = buildTreant(color);
      break;
    case 'golem':
      c = buildGolem(color);
      break;
    case 'wisp':
      c = buildWisp(color);
      break;
    case 'serpent':
      c = buildSerpent(color);
      break;
    case 'dragon':
      c = buildDragon(color);
      break;
    case 'imp':
      c = buildChibi({
        skin: 0xe85f44, hair: 0x3a1a2a, eye: 0xffd25e, hairStyle: 'spiky',
        outfit: color, trim: 0xffd36b, accent: 0x8a2a1a, pants: 0x3a1a24, boots: 0x2c1418,
        weapon: 'trident', horns: true, face: 'grin', cape: 0x5a1e2a, capeTrim: 0xffb347,
      }, 'humanoid', Math.random() * 6.28);
      break;
    default:
      c = buildChibi({
        skin: 0xe6b98f, hair: 0x3a2a24, eye: 0xd88a3a, hairStyle: 'short',
        outfit: color, trim: 0xffd36b, accent: 0x6b3a2a, pants: 0x3a2f28, boots: 0x2c2018,
        weapon: 'dagger', bandana: 0xb2333f, face: 'determined', cape: undefined,
      }, 'humanoid', Math.random() * 6.28);
  }
  if (boss) applyBoss(c, color);
  return c;
}

export function buildMob(mob: Pick<MobDef, 'icon' | 'color'>, boss = false): BuiltChar {
  const c = buildMobRaw(mob, boss);
  finalizeChar(c);
  return c;
}

// ---------------------------------------------------------------------------
// Poses and animation
// ---------------------------------------------------------------------------

const ACTION_DUR: Record<CharAction, number> = {
  idle: 0,
  attack: 0.46,
  cast: 0.62,
  hit: 0.32,
  death: 1.1,
  victory: 1.5,
};

/** Start a presentation-only pose. Combat state never reads this. */
export function playAction(c: BuiltChar, action: CharAction, dur?: number): void {
  c.action = action;
  c.actionT = 0;
  c.actionDur = dur ?? ACTION_DUR[action];
}

function easeOut(k: number): number {
  return 1 - Math.pow(1 - k, 3);
}

function easeInOut(k: number): number {
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

function resetPose(c: BuiltChar): void {
  const baseY = c.baseY ?? 0;
  c.body.position.set(0, baseY, 0);
  c.body.rotation.set(0, 0, 0);
  c.body.scale.set(1, 1, 1);
  if (c.head) c.head.rotation.set(0, 0, 0);
  if (c.armR) c.armR.rotation.set(0, 0, c.armRBaseZ ?? 0.26);
  if (c.armL) c.armL.rotation.set(0, 0, c.armLBaseZ ?? -0.26);
  if (c.legL) c.legL.rotation.set(0, 0, 0);
  if (c.legR) c.legR.rotation.set(0, 0, 0);
  if (c.drift) c.drift.rotation.set(0, 0, 0);
  if (c.cape) c.cape.rotation.set(0.16, 0, 0);
  if (c.hairTail) c.hairTail.rotation.set(0, 0, 0);
  if (c.wingL) c.wingL.rotation.set(0, 0, 0);
  if (c.wingR) c.wingR.rotation.set(0, 0, 0);
}

/**
 * Ambient animation plus the current action pose.
 * `t` is seconds; `walk` is 0 (standing) to 1 (walking).
 */
export function animateChar(c: BuiltChar, t: number, walk = 0): void {
  const prevT = c.lastT ?? t;
  const dt = Math.max(0, Math.min(0.06, t - prevT));
  c.lastT = t;
  if (c.action !== 'idle') {
    c.actionT += dt;
    if (c.action !== 'death' && c.actionT >= c.actionDur) {
      c.action = 'idle';
      c.actionT = 0;
    }
  }
  resetPose(c);
  const s = Math.sin(t * 2.2 + c.phase);
  const baseY = c.baseY ?? 0;

  // ---- Ambient motion per family ----
  switch (c.kind) {
    case 'wisp': {
      c.body.position.y = baseY + Math.sin(t * 2.1 + c.phase) * 0.09 + 0.03 * Math.sin(t * 4 + c.phase);
      c.body.rotation.z = Math.sin(t * 1.4 + c.phase) * 0.06;
      if (c.drift) c.drift.rotation.y = t * 1.7 + c.phase;
      break;
    }
    case 'slime': {
      const pulse = 1 + Math.sin(t * 3.2 + c.phase) * 0.075 + walk * 0.04;
      c.body.scale.set(1 / Math.sqrt(pulse), pulse, 1 / Math.sqrt(pulse));
      c.body.position.y = Math.abs(Math.sin(t * 3.2 + c.phase)) * (0.015 + walk * 0.05);
      break;
    }
    case 'serpent': {
      c.body.position.y = baseY + Math.sin(t * 2 + c.phase) * 0.035;
      if (c.drift) {
        c.drift.rotation.y = Math.sin(t * 2.1 + c.phase) * 0.3;
        c.drift.rotation.z = Math.sin(t * 1.7 + c.phase) * 0.08;
      }
      break;
    }
    case 'treant': {
      c.body.rotation.z = Math.sin(t * 1.25 + c.phase) * 0.035;
      c.body.position.y = Math.abs(Math.sin(t * 1.6 + c.phase)) * 0.02;
      if (c.head) c.head.rotation.z = Math.sin(t * 1.1 + c.phase) * 0.04;
      if (c.armL) c.armL.rotation.z = -0.95 + Math.sin(t * 1.5 + c.phase) * 0.08;
      if (c.armR) c.armR.rotation.z = 0.95 - Math.sin(t * 1.5 + c.phase) * 0.08;
      break;
    }
    case 'dragon': {
      c.body.position.y = baseY + Math.sin(t * 1.6 + c.phase) * 0.05;
      c.body.rotation.z = Math.sin(t * 1.1 + c.phase) * 0.025;
      if (c.wingL) c.wingL.rotation.z = Math.sin(t * 2.3 + c.phase) * 0.22 - 0.08;
      if (c.wingR) c.wingR.rotation.z = -Math.sin(t * 2.3 + c.phase) * 0.22 + 0.08;
      if (c.head) c.head.rotation.x = Math.sin(t * 1.4 + c.phase) * 0.05;
      if (c.drift) c.drift.rotation.y = Math.sin(t * 1.3 + c.phase) * 0.16;
      break;
    }
    case 'golem': {
      c.body.position.y = Math.abs(Math.sin(t * 2.4 + c.phase)) * 0.03 + (walk > 0.05 ? Math.abs(Math.sin(t * 9 + c.phase)) * 0.03 * walk : 0);
      c.body.rotation.z = Math.sin(t * 1.3 + c.phase) * 0.028;
      if (c.armL) c.armL.rotation.x = Math.sin(t * 2.4 + c.phase) * 0.08 + Math.sin(t * 9 + c.phase) * 0.3 * walk;
      if (c.armR) c.armR.rotation.x = -Math.sin(t * 2.4 + c.phase) * 0.08 - Math.sin(t * 9 + c.phase) * 0.3 * walk;
      break;
    }
    case 'beast': {
      c.body.position.y = Math.abs(Math.sin(t * (5 + walk * 6) + c.phase)) * (0.02 + walk * 0.09);
      c.body.rotation.x = walk * 0.06;
      if (c.head) c.head.rotation.x = Math.sin(t * 2.1 + c.phase) * 0.045;
      if (c.drift) {
        c.drift.rotation.y = Math.sin(t * 3.4 + c.phase) * 0.38;
        c.drift.rotation.x = Math.sin(t * 2.3 + c.phase) * 0.1;
      }
      break;
    }
    default: {
      // Humanoids: breathing idle, bouncy walk, arm swing.
      const running = walk > 0.05;
      c.body.position.y = running ? Math.abs(Math.sin(t * 12 + c.phase)) * 0.05 : s * 0.016;
      c.body.rotation.x = running ? 0.07 * walk : 0;
      c.body.rotation.z = running ? Math.sin(t * 12 + c.phase) * 0.025 : Math.sin(t * 1.1 + c.phase) * 0.01;
      if (c.legL && c.legR) {
        const sw = Math.sin(t * 12 + c.phase) * 0.72 * walk;
        c.legL.rotation.x = sw;
        c.legR.rotation.x = -sw;
      }
      if (c.armR) c.armR.rotation.x = -Math.sin(t * 12 + c.phase) * (c.staffType ? 0.14 : 0.38) * walk + Math.sin(t * 2.2 + c.phase) * 0.035;
      if (c.armL) c.armL.rotation.x = Math.sin(t * 12 + c.phase) * 0.34 * walk - Math.sin(t * 2.2 + c.phase) * 0.035;
      if (c.head) {
        c.head.rotation.z = Math.sin(t * 1.1 + c.phase) * 0.032;
        c.head.rotation.x = Math.sin(t * 1.7 + c.phase) * 0.018;
      }
      break;
    }
  }

  // Secondary motion: cape, hair tails, wings, floating orb.
  if (c.cape) {
    c.cape.rotation.x = 0.16 + walk * 0.34 + Math.sin(t * 2.4 + c.phase) * 0.05 + Math.abs(c.body.position.y - baseY) * 0.5;
    c.cape.rotation.z = Math.sin(t * 1.8 + c.phase) * 0.035 + (c.body.rotation.z * -0.4);
  }
  if (c.hairTail) {
    c.hairTail.rotation.x = 0.08 + walk * 0.26 + Math.sin(t * 2.3 + c.phase) * 0.055;
    c.hairTail.rotation.z = Math.sin(t * 1.9 + c.phase + 0.6) * 0.065;
  }
  if (c.kind === 'humanoid' && (c.wingL || c.wingR)) {
    if (c.wingL) c.wingL.rotation.y = Math.sin(t * 5 + c.phase) * 0.24;
    if (c.wingR) c.wingR.rotation.y = -Math.sin(t * 5 + c.phase) * 0.24;
  }
  if (c.orb && c.orb.geometry.type === 'SphereGeometry') {
    const pulse = 1 + Math.sin(t * 3.2 + c.phase) * 0.05;
    c.orb.scale.setScalar(pulse);
  }
  if (c.aura) {
    c.aura.rotation.y = t * 0.45;
    const ring = c.aura.children[0] as THREE.Mesh | undefined;
    if (ring) {
      const m = ring.material as THREE.MeshBasicMaterial;
      m.opacity = 0.48 + Math.sin(t * 2.6 + c.phase) * 0.16;
      ring.scale.setScalar(1 + Math.sin(t * 2.2 + c.phase) * 0.05);
    }
  }

  // ---- Action poses ----
  const a = c.action;
  if (a === 'idle') return;
  const raw = Math.max(0, Math.min(1, c.actionT / Math.max(0.01, c.actionDur)));
  const arc = Math.sin(Math.min(1, raw) * Math.PI);
  const humanoid = c.kind === 'humanoid';

  if (a === 'attack') {
    if (humanoid) {
      const wind = raw < 0.28 ? easeOut(raw / 0.28) : 1;
      const strike = raw < 0.28 ? 0 : raw < 0.62 ? easeInOut((raw - 0.28) / 0.34) : 1;
      const recover = raw < 0.62 ? 0 : easeInOut((raw - 0.62) / 0.38);
      c.body.rotation.y += (raw < 0.62 ? wind * 0.3 - strike * 0.62 : -0.32 + recover * 0.32);
      c.body.position.z += raw < 0.62 ? strike * 0.2 * (1 - recover) : 0.2 * (1 - recover);
      c.body.rotation.x += strike * 0.12 * (1 - recover);
      if (c.armR) {
        const rx = raw < 0.28 ? -2.5 * wind : raw < 0.62 ? -2.5 + 2.2 * strike : -0.3 * (1 - recover);
        c.armR.rotation.x += rx;
        c.armR.rotation.z += -0.15 * arc;
      }
      if (c.armL) c.armL.rotation.x += raw < 0.5 ? 0.5 * wind : 0.5 * (1 - recover);
      if (c.legL) c.legL.rotation.x += -0.35 * arc;
      if (c.legR) c.legR.rotation.x += 0.4 * arc;
      if (c.hairTail) c.hairTail.rotation.x += 0.3 * arc;
    } else {
      // Monsters lunge and snap forward.
      c.body.position.z += arc * 0.26;
      c.body.rotation.x += arc * 0.24;
      c.body.position.y += arc * 0.08;
      if (c.kind === 'dragon' || c.kind === 'serpent' || c.kind === 'wisp') {
        if (c.head) c.head.rotation.x += arc * 0.4;
      }
      if (c.armR) c.armR.rotation.x += raw < 0.3 ? -1.8 * easeOut(raw / 0.3) : -1.8 + 1.5 * easeInOut((raw - 0.3) / 0.4);
      if (c.armL) c.armL.rotation.x += raw < 0.3 ? -1.4 * easeOut(raw / 0.3) : -1.4 + 1.2 * easeInOut((raw - 0.3) / 0.4);
    }
  } else if (a === 'cast') {
    const env = easeInOut(Math.min(1, raw * 2.2)) * (1 - Math.max(0, (raw - 0.68) / 0.32));
    c.body.position.y += env * 0.07;
    c.body.rotation.x += -0.07 * env;
    c.body.rotation.y += Math.sin(raw * Math.PI * 2) * 0.08 * env;
    if (c.armR) {
      c.armR.rotation.x += -2.35 * env;
      c.armR.rotation.z += c.staffType ? -0.1 * env : 0.22 * env;
    }
    if (c.armL) {
      c.armL.rotation.x += -0.95 * env;
      c.armL.rotation.z += -0.55 * env;
    }
    if (c.orb) {
      const pulse = 1 + env * (0.55 + Math.sin(t * 22) * 0.14);
      c.orb.scale.setScalar(pulse);
    }
    if (!humanoid) {
      c.body.scale.setScalar(1 + env * 0.06);
      c.body.position.y += env * 0.1;
      c.body.rotation.z += Math.sin(t * 12) * 0.03 * env;
      if (c.drift) c.drift.rotation.y += raw * 5.5;
      if (c.wingL) c.wingL.rotation.z += -0.4 * env;
      if (c.wingR) c.wingR.rotation.z += 0.4 * env;
    }
  } else if (a === 'hit') {
    const env = Math.sin(raw * Math.PI);
    c.body.rotation.x += -0.24 * env;
    c.body.rotation.z += Math.sin(t * 46 + c.phase) * 0.08 * env;
    c.body.position.z += -0.12 * env;
    if (c.armL) c.armL.rotation.x += -0.8 * env;
    if (c.armR) c.armR.rotation.x += -0.6 * env;
    if (c.head) c.head.rotation.x += -0.2 * env;
  } else if (a === 'victory') {
    const hop = Math.abs(Math.sin(Math.min(1, raw * 1.25) * Math.PI * 2)) * (1 - raw * 0.4);
    c.body.position.y += hop * 0.2;
    c.body.rotation.z += Math.sin(raw * Math.PI * 4) * 0.05 * (1 - raw);
    if (c.armR) {
      c.armR.rotation.x += raw < 0.78 ? -2.65 * easeOut(Math.min(1, raw / 0.18)) : -2.65 * (1 - easeInOut((raw - 0.78) / 0.22));
      c.armR.rotation.z += 0.22;
    }
    if (c.armL) c.armL.rotation.x += raw < 0.78 ? -2.3 * easeOut(Math.min(1, raw / 0.2)) : -2.3 * (1 - easeInOut((raw - 0.78) / 0.22));
    if (c.drift && (c.kind === 'wisp' || c.kind === 'serpent')) c.drift.rotation.y += raw * 8;
    if (c.wingL) c.wingL.rotation.z += Math.sin(t * 20) * 0.25;
    if (c.wingR) c.wingR.rotation.z -= Math.sin(t * 20) * 0.25;
  } else if (a === 'death') {
    c.body.rotation.x += raw * 1.1;
    c.body.rotation.z += raw * 0.42;
    c.body.position.y += -raw * 0.22;
  }
}

/** Tint a character toward `hex` (hit flash / cast glow) with strength 0..1+. */
export function setCharFlash(c: BuiltChar, hex: number, amount: number, src?: FlashMat[]): void {
  for (const f of src ?? c.mats) {
    if (amount > 0.02) {
      f.m.emissive.setHex(hex);
      f.m.emissiveIntensity = f.int + amount * 1.35;
    } else if (f.m.emissiveIntensity !== f.int || f.m.emissive.getHex() !== f.hex) {
      f.m.emissive.setHex(f.hex);
      f.m.emissiveIntensity = f.int;
    }
  }
}

/** Dispose all geometries and materials under an object. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = (mesh as unknown as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      for (const m of mat) if (!m.userData?.shared) m.dispose();
    } else if (mat && !mat.userData?.shared) {
      const map = (mat as THREE.MeshBasicMaterial).map;
      if (map) map.dispose();
      mat.dispose();
    }
  });
}
