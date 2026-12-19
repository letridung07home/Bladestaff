import * as THREE from 'three';
import type { CompanionDef, HeroClass, MobDef } from '../game/types';

// ---------------------------------------------------------------------------
// Low-poly 3D characters built from simple shapes.
// Every character faces +Z in its own space. Group position = feet on ground.
// ---------------------------------------------------------------------------

export interface FlashMat {
  m: THREE.MeshLambertMaterial;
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
  drift?: THREE.Group;
}

type ColorLike = THREE.ColorRepresentation;

class Kit {
  mats: FlashMat[] = [];

  mat(color: ColorLike, emissive = 0x000000, ei = 1): THREE.MeshLambertMaterial {
    const m = new THREE.MeshLambertMaterial({
      color,
      flatShading: true,
      emissive,
      emissiveIntensity: emissive ? ei : 1,
    });
    this.mats.push({ m, hex: emissive, int: emissive ? ei : 1 });
    return m;
  }

  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, cast = true): THREE.Mesh {
    const ms = new THREE.Mesh(geo, mat);
    ms.position.set(x, y, z);
    ms.castShadow = cast;
    return ms;
  }
}

function basic(color: ColorLike, opacity?: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial(
    opacity === undefined ? { color } : { color, transparent: true, opacity, depthWrite: false },
  );
}

/** Lightens (dl > 0) or darkens (dl < 0) a color. */
function shade(color: ColorLike, dl: number, ds = 0): THREE.Color {
  const c = new THREE.Color(color);
  c.offsetHSL(0, ds, dl);
  return c;
}

function blank(kind: string, k: Kit, height: number, topY: number, phase = 0): BuiltChar {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  return { group, body, kind, phase, height, topY, mats: k.mats };
}

// ---------------------------------------------------------------------------
// Humanoids: hero, companions, bandits, imps
// ---------------------------------------------------------------------------

interface HumanoidCfg {
  skin: number;
  hair: number;
  outfit: ColorLike;
  trim: number;
  pants?: number;
  weapon: 'sword' | 'staff' | 'shield' | 'dagger' | 'none';
  cape?: number;
  horns?: boolean;
  bandana?: number;
  scale?: number;
  hairStyle?: 'short' | 'long';
}

function buildHumanoid(cfg: HumanoidCfg): BuiltChar {
  const k = new Kit();
  const c = blank('humanoid', k, 1.25, 1.24);
  const { body } = c;

  const skin = k.mat(cfg.skin);
  const outfit = k.mat(cfg.outfit);
  const trim = k.mat(cfg.trim);
  const pants = k.mat(cfg.pants ?? 0x28304f);
  const shoe = k.mat(0x3a2a22);
  const hairM = k.mat(cfg.hair);

  // Legs (pivot at the hip so they can swing while walking).
  const legGeo = new THREE.CapsuleGeometry(0.062, 0.17, 2, 6);
  const bootGeo = new THREE.BoxGeometry(0.13, 0.09, 0.19);
  const mkLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.32, 0);
    leg.add(k.mesh(legGeo, pants, 0, -0.12, 0));
    leg.add(k.mesh(bootGeo, shoe, 0, -0.275, 0.025));
    body.add(leg);
    return leg;
  };
  c.legL = mkLeg(-0.095);
  c.legR = mkLeg(0.095);

  // Tunic torso with belt, collar and chest emblem.
  body.add(k.mesh(new THREE.CylinderGeometry(0.15, 0.225, 0.4, 8), outfit, 0, 0.52, 0));
  body.add(k.mesh(new THREE.CylinderGeometry(0.228, 0.234, 0.055, 8), trim, 0, 0.345, 0));
  body.add(k.mesh(new THREE.CylinderGeometry(0.163, 0.168, 0.04, 8), trim, 0, 0.703, 0));
  const emblem = k.mesh(new THREE.OctahedronGeometry(0.055, 0), trim, 0, 0.58, 0.185);
  body.add(emblem);

  // Arms (pivot at the shoulder).
  const armGeo = new THREE.CapsuleGeometry(0.05, 0.2, 2, 6);
  const handGeo = new THREE.SphereGeometry(0.058, 7, 6);
  const mkArm = (x: number) => {
    const arm = new THREE.Group();
    arm.position.set(x, 0.66, 0);
    arm.rotation.z = x < 0 ? 0.24 : -0.24;
    arm.add(k.mesh(armGeo, outfit, 0, -0.12, 0));
    arm.add(k.mesh(handGeo, skin, 0, -0.26, 0));
    body.add(arm);
    return arm;
  };
  const armL = mkArm(-0.215);
  c.armR = mkArm(0.215);

  // Head.
  const head = new THREE.Group();
  head.position.set(0, 0.98, 0);
  body.add(head);
  const skull = k.mesh(new THREE.SphereGeometry(0.235, 12, 9), skin, 0, 0, 0);
  skull.scale.set(1, 0.96, 0.96);
  head.add(skull);
  const hairCap = k.mesh(
    new THREE.SphereGeometry(0.252, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairM,
    0,
    0.012,
    -0.012,
  );
  hairCap.rotation.x = -0.22;
  head.add(hairCap);
  const fringe = k.mesh(new THREE.SphereGeometry(0.11, 8, 6), hairM, 0.02, 0.155, 0.165);
  fringe.scale.set(1.55, 0.55, 0.6);
  head.add(fringe);
  if (cfg.hairStyle === 'long') {
    const lockGeo = new THREE.CapsuleGeometry(0.06, 0.26, 2, 6);
    head.add(k.mesh(lockGeo, hairM, -0.215, -0.12, -0.02));
    head.add(k.mesh(lockGeo, hairM, 0.215, -0.12, -0.02));
    const back = k.mesh(new THREE.CapsuleGeometry(0.13, 0.24, 2, 6), hairM, 0, -0.16, -0.12);
    head.add(back);
  }
  const eyeM = basic(0x1b1630);
  const eyeGeo = new THREE.SphereGeometry(0.032, 6, 5);
  for (const sx of [-1, 1]) {
    const eye = k.mesh(eyeGeo, eyeM, sx * 0.082, 0, 0.212, false);
    eye.scale.set(0.85, 1.15, 0.6);
    head.add(eye);
  }
  if (cfg.horns) {
    const hornM = k.mat(0xf3e6c8);
    for (const sx of [-1, 1]) {
      const horn = k.mesh(new THREE.ConeGeometry(0.045, 0.2, 5), hornM, sx * 0.13, 0.24, 0.02);
      horn.rotation.z = -sx * 0.25;
      head.add(horn);
    }
  }
  if (cfg.bandana !== undefined) {
    const band = k.mesh(new THREE.TorusGeometry(0.225, 0.035, 5, 12), k.mat(cfg.bandana), 0, 0.06, 0);
    band.rotation.x = Math.PI / 2 - 0.1;
    head.add(band);
  }
  if (cfg.cape !== undefined) {
    const cape = k.mesh(new THREE.BoxGeometry(0.36, 0.44, 0.03), k.mat(cfg.cape), 0, 0.5, -0.2);
    cape.rotation.x = 0.16;
    body.add(cape);
  }

  // Weapon in the right hand.
  const hand = new THREE.Group();
  hand.position.set(0, -0.26, 0.06);
  c.armR.add(hand);
  if (cfg.weapon === 'sword' || cfg.weapon === 'shield') {
    const bladeM = k.mat(0xdfe7f2, 0x2a3442, 0.55);
    const gold = k.mat(0xd8b25a);
    const sword = new THREE.Group();
    sword.add(k.mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.15, 6), k.mat(0x4a2f22), 0, 0.02, 0));
    sword.add(k.mesh(new THREE.BoxGeometry(0.19, 0.045, 0.06), gold, 0, 0.105, 0));
    const blade = k.mesh(new THREE.BoxGeometry(0.075, 0.5, 0.03), bladeM, 0, 0.38, 0);
    sword.add(blade);
    const tip = k.mesh(new THREE.ConeGeometry(0.053, 0.14, 4), bladeM, 0, 0.7, 0);
    tip.rotation.y = Math.PI / 4;
    sword.add(tip);
    sword.rotation.x = 1.1;
    hand.add(sword);
  } else if (cfg.weapon === 'staff') {
    const wood = k.mat(0x7a5233);
    const gold = k.mat(0xd8b25a);
    const staffG = new THREE.Group();
    staffG.add(k.mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.95, 6), wood, 0, 0.16, 0));
    const halo = k.mesh(new THREE.TorusGeometry(0.105, 0.02, 5, 12), gold, 0, 0.72, 0);
    staffG.add(halo);
    const orb = k.mesh(new THREE.SphereGeometry(0.085, 10, 8), k.mat(0xbfe0ff, 0x7fb8ff, 1.1), 0, 0.72, 0, false);
    staffG.add(orb);
    staffG.position.set(0, 0.06, 0.04);
    staffG.rotation.x = 0.28;
    hand.add(staffG);
  } else if (cfg.weapon === 'dagger') {
    const bladeM = k.mat(0xc9d3df, 0x222a33, 0.5);
    const dagger = new THREE.Group();
    dagger.add(k.mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 6), k.mat(0x3a241a), 0, 0, 0));
    dagger.add(k.mesh(new THREE.BoxGeometry(0.06, 0.28, 0.025), bladeM, 0, 0.2, 0));
    dagger.rotation.x = 1.0;
    hand.add(dagger);
  }
  if (cfg.weapon === 'shield') {
    const shield = new THREE.Group();
    const disc = k.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.045, 10), trim, 0, 0, 0);
    disc.rotation.x = Math.PI / 2;
    const boss = k.mesh(new THREE.SphereGeometry(0.06, 7, 6), k.mat(0xd8b25a), 0, 0, 0.035);
    shield.add(disc, boss);
    shield.position.set(-0.02, -0.2, 0.1);
    shield.rotation.y = 0.2;
    armL.add(shield);
  }

  const s = cfg.scale ?? 1;
  c.group.scale.setScalar(s);
  c.height *= s;
  c.topY *= s;
  return c;
}

export function buildHero(cls: HeroClass): BuiltChar {
  if (cls === 'sword') {
    return buildHumanoid({
      skin: 0xffd7b2,
      hair: 0x5c3b27,
      outfit: 0x3b5bc9,
      trim: 0xffd36b,
      pants: 0x252c52,
      weapon: 'sword',
      cape: 0xb4394a,
    });
  }
  return buildHumanoid({
    skin: 0xffd7b2,
    hair: 0x5c3b27,
    outfit: 0x5a3fc6,
    trim: 0x8fe3ff,
    pants: 0x2c2560,
    weapon: 'staff',
    cape: 0x3a2a8a,
  });
}

const COMPANION_LOOKS: Record<string, Partial<HumanoidCfg>> = {
  aria: { hair: 0xff6f80, outfit: 0xd94f63, trim: 0xffe2a8, weapon: 'sword', hairStyle: 'long', cape: 0x7a2632 },
  lyra: { hair: 0xb79cff, outfit: 0x6d4fd8, trim: 0xffe2a8, weapon: 'staff', hairStyle: 'long', cape: 0x3a2a8a },
  sylph: { hair: 0x8fe8ab, outfit: 0x3f9a6a, trim: 0xdff7c8, weapon: 'staff', hairStyle: 'long' },
  garrick: { hair: 0x8a6a48, outfit: 0xb08540, trim: 0xd8c8a8, weapon: 'shield', hairStyle: 'short' },
  mizuki: { hair: 0x4aa8e0, outfit: 0x2f7fb8, trim: 0xc8f0ff, weapon: 'staff', hairStyle: 'long' },
  long: { hair: 0x3a2a22, outfit: 0xc9822e, trim: 0xffe08a, weapon: 'sword', hairStyle: 'short' },
};

export function buildCompanion(def: CompanionDef): BuiltChar {
  return buildHumanoid({
    skin: 0xffd7b2,
    hair: 0x6b4a8f,
    outfit: def.color,
    trim: 0xfff0c8,
    pants: 0x2b2f55,
    weapon: 'sword',
    ...COMPANION_LOOKS[def.id],
  });
}

// ---------------------------------------------------------------------------
// Monsters
// ---------------------------------------------------------------------------

function buildSlime(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('slime', k, 0.62, 0.6, Math.random() * 6);
  const main = k.mat(color);
  const blob = k.mesh(new THREE.SphereGeometry(0.36, 10, 7), main, 0, 0.26, 0);
  blob.scale.set(1, 0.78, 1);
  c.body.add(blob);
  c.body.add(k.mesh(new THREE.SphereGeometry(0.07, 6, 5), basic(0xffffff, 0.4), -0.15, 0.42, 0.21, false));
  const eyeW = basic(0xffffff);
  const eyeB = basic(0x1a1626);
  for (const sx of [-1, 1]) {
    c.body.add(k.mesh(new THREE.SphereGeometry(0.072, 7, 6), eyeW, sx * 0.12, 0.32, 0.285, false));
    c.body.add(k.mesh(new THREE.SphereGeometry(0.036, 6, 5), eyeB, sx * 0.12, 0.32, 0.342, false));
  }
  c.body.add(k.mesh(new THREE.BoxGeometry(0.08, 0.03, 0.03), eyeB, 0, 0.17, 0.335, false));
  return c;
}

function buildBeast(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('beast', k, 0.9, 0.84, Math.random() * 6);
  const main = k.mat(color);
  const dark = k.mat(shade(color, -0.1).getHex());
  const light = k.mat(shade(color, 0.16, -0.1).getHex());
  c.body.add(k.mesh(new THREE.BoxGeometry(0.3, 0.28, 0.56), main, 0, 0.44, -0.02));
  c.body.add(k.mesh(new THREE.SphereGeometry(0.17, 8, 6), light, 0, 0.42, 0.2));
  c.body.add(k.mesh(new THREE.BoxGeometry(0.26, 0.24, 0.26), main, 0, 0.58, 0.34));
  c.body.add(k.mesh(new THREE.BoxGeometry(0.15, 0.12, 0.15), light, 0, 0.53, 0.51));
  c.body.add(k.mesh(new THREE.SphereGeometry(0.045, 6, 5), basic(0x1a1626), 0, 0.555, 0.59, false));
  for (const sx of [-1, 1]) {
    const ear = k.mesh(new THREE.ConeGeometry(0.065, 0.17, 4), dark, sx * 0.1, 0.74, 0.32);
    ear.rotation.z = -sx * 0.15;
    c.body.add(ear);
    c.body.add(k.mesh(new THREE.SphereGeometry(0.032, 6, 5), basic(0xffe17a), sx * 0.078, 0.62, 0.475, false));
  }
  const legGeo = new THREE.CapsuleGeometry(0.055, 0.15, 2, 5);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      c.body.add(k.mesh(legGeo, dark, sx * 0.11, 0.16, sz * 0.2));
    }
  }
  const tail = k.mesh(new THREE.ConeGeometry(0.075, 0.34, 5), main, 0, 0.56, -0.38);
  tail.rotation.x = -0.95;
  c.body.add(tail);
  return c;
}

function buildTreant(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('treant', k, 1.22, 1.2, Math.random() * 6);
  const trunk = k.mat(0x6b4a30);
  const leafA = k.mat(color);
  const leafB = k.mat(shade(color, 0.07).getHex());
  const leafC = k.mat(shade(color, -0.06).getHex());
  c.body.add(k.mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.62, 7), trunk, 0, 0.31, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const root = k.mesh(new THREE.ConeGeometry(0.09, 0.24, 5), trunk, Math.sin(a) * 0.26, 0.08, Math.cos(a) * 0.26);
    root.rotation.z = -Math.sin(a) * 1.2;
    root.rotation.x = Math.cos(a) * 1.2;
    c.body.add(root);
  }
  c.body.add(k.mesh(new THREE.IcosahedronGeometry(0.36, 0), leafA, 0, 0.92, 0));
  c.body.add(k.mesh(new THREE.IcosahedronGeometry(0.27, 0), leafB, 0.23, 0.82, 0.12));
  c.body.add(k.mesh(new THREE.IcosahedronGeometry(0.25, 0), leafC, -0.22, 0.84, -0.1));
  c.body.add(k.mesh(new THREE.IcosahedronGeometry(0.22, 0), leafB, 0.02, 1.12, -0.05));
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.24, 0.56, 0);
    arm.rotation.z = sx * 1.05;
    arm.add(k.mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.46, 6), trunk, 0, 0.2, 0));
    arm.add(k.mesh(new THREE.IcosahedronGeometry(0.14, 0), leafC, 0, 0.46, 0));
    c.body.add(arm);
    c.body.add(k.mesh(new THREE.SphereGeometry(0.045, 6, 5), basic(0xffe17a), sx * 0.09, 0.46, 0.245, false));
  }
  c.body.add(k.mesh(new THREE.BoxGeometry(0.12, 0.035, 0.04), basic(0x231409), 0, 0.34, 0.262, false));
  return c;
}

function buildGolem(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('golem', k, 1.05, 1.03, Math.random() * 6);
  const main = k.mat(shade(color, -0.04).getHex());
  const dark = k.mat(shade(color, -0.12).getHex());
  const glow = basic(0xffb347);
  const torso = k.mesh(new THREE.DodecahedronGeometry(0.31, 0), main, 0, 0.5, 0);
  torso.scale.set(1, 1.05, 0.85);
  c.body.add(torso);
  c.body.add(k.mesh(new THREE.DodecahedronGeometry(0.17, 0), main, 0, 0.9, 0));
  for (const sx of [-1, 1]) {
    const arm = k.mesh(new THREE.DodecahedronGeometry(0.15, 0), dark, sx * 0.4, 0.5, 0);
    arm.scale.set(0.85, 1.25, 0.85);
    c.body.add(arm);
    const leg = k.mesh(new THREE.DodecahedronGeometry(0.15, 0), dark, sx * 0.16, 0.12, 0);
    leg.scale.set(0.9, 0.9, 0.9);
    c.body.add(leg);
    c.body.add(k.mesh(new THREE.SphereGeometry(0.04, 6, 5), glow, sx * 0.065, 0.91, 0.152, false));
  }
  c.body.add(k.mesh(new THREE.OctahedronGeometry(0.07, 0), glow, 0, 0.55, 0.27, false));
  return c;
}

function buildWisp(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('wisp', k, 1.0, 0.95, Math.random() * 6);
  const glowHex = new THREE.Color(color).getHex();
  c.body.add(k.mesh(new THREE.SphereGeometry(0.17, 10, 8), k.mat(color, glowHex, 1.1), 0, 0, 0, false));
  c.body.add(k.mesh(new THREE.SphereGeometry(0.24, 9, 7), basic(color, 0.26), 0, 0, 0, false));
  for (const sx of [-1, 1]) {
    c.body.add(k.mesh(new THREE.SphereGeometry(0.032, 6, 5), basic(0x1b1630), sx * 0.065, 0.02, 0.152, false));
  }
  const drift = new THREE.Group();
  drift.position.set(0, 0, 0);
  const ring = k.mesh(new THREE.TorusGeometry(0.3, 0.018, 5, 16), k.mat(0xfff3c8, 0xffe08a, 0.8), 0, 0, 0, false);
  ring.rotation.x = 1.15;
  drift.add(ring);
  drift.add(k.mesh(new THREE.SphereGeometry(0.05, 6, 5), basic(0xffffff), 0.3, 0, 0, false));
  drift.add(k.mesh(new THREE.SphereGeometry(0.045, 6, 5), basic(color), -0.3, 0, 0, false));
  c.body.add(drift);
  c.drift = drift;
  return c;
}

function buildSerpent(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('serpent', k, 0.9, 0.85, Math.random() * 6);
  const main = k.mat(color);
  const dark = k.mat(shade(color, -0.1).getHex());
  const drift = new THREE.Group();
  drift.position.y = 0.34;
  c.body.add(drift);
  c.drift = drift;
  const pts: [number, number, number][] = [
    [0, 0.02, 0.36],
    [0, 0.1, 0.14],
    [0, 0.02, -0.08],
    [0, 0.1, -0.3],
    [0, 0.03, -0.5],
  ];
  pts.forEach(([x, y, z], i) => {
    const r = 0.18 - i * 0.02;
    drift.add(k.mesh(new THREE.SphereGeometry(r, 8, 6), i % 2 ? dark : main, x, y, z));
  });
  const tail = k.mesh(new THREE.ConeGeometry(0.1, 0.3, 5), dark, 0, 0.0, -0.7);
  tail.rotation.x = -Math.PI / 2;
  drift.add(tail);
  drift.add(k.mesh(new THREE.SphereGeometry(0.2, 8, 7), main, 0, 0.08, 0.42));
  for (const sx of [-1, 1]) {
    drift.add(k.mesh(new THREE.SphereGeometry(0.04, 6, 5), basic(0xffe17a), sx * 0.1, 0.16, 0.56, false));
    const fin = k.mesh(new THREE.ConeGeometry(0.05, 0.18, 4), dark, sx * 0.12, 0.26, 0.3);
    fin.rotation.z = -sx * 0.4;
    drift.add(fin);
  }
  return c;
}

function buildDragon(color: ColorLike): BuiltChar {
  const k = new Kit();
  const c = blank('dragon', k, 1.8, 1.78, 0);
  const main = k.mat(color, 0x3a2a08, 0.35);
  const dark = k.mat(shade(color, -0.12).getHex());
  const belly = k.mat(shade(color, 0.22, -0.15).getHex());
  const horn = k.mat(0xfff0d0);
  const eye = basic(0x9ff2ff);

  const torso = k.mesh(new THREE.IcosahedronGeometry(0.38, 1), main, 0, 0.62, 0);
  torso.scale.set(1.05, 0.95, 1.35);
  c.body.add(torso);
  const bellyMesh = k.mesh(new THREE.SphereGeometry(0.27, 9, 7), belly, 0, 0.52, 0.22);
  bellyMesh.scale.set(0.92, 0.95, 0.72);
  c.body.add(bellyMesh);

  // Neck and head.
  c.body.add(k.mesh(new THREE.SphereGeometry(0.21, 9, 7), main, 0, 0.98, 0.34));
  c.body.add(k.mesh(new THREE.SphereGeometry(0.18, 9, 7), main, 0, 1.24, 0.5));
  const head = new THREE.Group();
  head.position.set(0, 1.5, 0.64);
  head.add(k.mesh(new THREE.BoxGeometry(0.34, 0.28, 0.4), main, 0, 0, 0.06));
  head.add(k.mesh(new THREE.BoxGeometry(0.22, 0.16, 0.26), belly, 0, -0.05, 0.34));
  for (const sx of [-1, 1]) {
    const h = k.mesh(new THREE.ConeGeometry(0.055, 0.3, 5), horn, sx * 0.13, 0.2, -0.1);
    h.rotation.x = -0.65;
    h.rotation.z = -sx * 0.25;
    head.add(h);
    head.add(k.mesh(new THREE.SphereGeometry(0.04, 6, 5), eye, sx * 0.115, 0.06, 0.265, false));
  }
  c.body.add(head);

  // Wings.
  for (const sx of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(sx * 0.26, 0.82, 0.02);
    wing.rotation.set(0.35, 0, sx * 0.95);
    const w = k.mesh(new THREE.ConeGeometry(0.44, 1.1, 3), dark, sx * 0.5, 0.32, 0);
    w.scale.z = 0.22;
    w.rotation.z = -sx * Math.PI / 2;
    wing.add(w);
    c.body.add(wing);
  }

  // Legs.
  const legGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.36, 6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      c.body.add(k.mesh(legGeo, dark, sx * 0.25, 0.2, sz * 0.3 + 0.05));
    }
  }

  // Tail.
  const tailPts: [number, number, number, number][] = [
    [0, 0.5, -0.5, 0.17],
    [0, 0.38, -0.76, 0.13],
    [0, 0.28, -0.98, 0.1],
  ];
  for (const [x, y, z, r] of tailPts) c.body.add(k.mesh(new THREE.SphereGeometry(r, 7, 6), main, x, y, z));
  const tip = k.mesh(new THREE.ConeGeometry(0.09, 0.3, 5), dark, 0, 0.22, -1.16);
  tip.rotation.x = -Math.PI / 2 - 0.25;
  c.body.add(tip);

  // Back spines.
  for (let i = 0; i < 3; i++) {
    const spike = k.mesh(new THREE.ConeGeometry(0.06, 0.2, 4), horn, 0, 0.97 - i * 0.03, 0.16 - i * 0.24);
    spike.rotation.x = -0.2;
    c.body.add(spike);
  }
  return c;
}

function makeCrown(): THREE.Group {
  const g = new THREE.Group();
  const gold = new THREE.MeshLambertMaterial({ color: 0xffd36b, emissive: 0x6b4300, emissiveIntensity: 0.6, flatShading: true });
  const gem = new THREE.MeshLambertMaterial({ color: 0xff5b6e, emissive: 0xa01024, emissiveIntensity: 0.8, flatShading: true });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.09, 8), gold);
  g.add(band);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), gold);
    spike.position.set(Math.sin(a) * 0.135, 0.1, Math.cos(a) * 0.135);
    g.add(spike);
  }
  const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), gem);
  jewel.position.set(0, 0.02, 0.17);
  g.add(jewel);
  return g;
}

export function buildMob(mob: Pick<MobDef, 'icon' | 'color'>, boss = false): BuiltChar {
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
      c = buildHumanoid({
        skin: 0xd95b3e,
        hair: 0x2c130d,
        outfit: color,
        trim: 0xffd36b,
        pants: 0x2c130d,
        weapon: 'none',
        horns: true,
      });
      break;
    default:
      c = buildHumanoid({
        skin: 0xe6b98f,
        hair: 0x2a1f1a,
        outfit: color,
        trim: 0x3a2a22,
        pants: 0x3a2f28,
        weapon: 'dagger',
        bandana: 0xb2333f,
      });
  }
  if (boss) {
    c.group.scale.multiplyScalar(1.65);
    c.height *= 1.65;
    const crown = makeCrown();
    crown.position.y = c.topY + 0.04;
    c.body.add(crown);
  }
  return c;
}

// ---------------------------------------------------------------------------
// Animation helpers
// ---------------------------------------------------------------------------

/** Idle or walk pose. `walk` is 0 (standing) to 1 (walking). */
export function animateChar(c: BuiltChar, t: number, walk = 0): void {
  const s = Math.sin(t + c.phase);
  switch (c.kind) {
    case 'wisp':
      c.body.position.y = 0.72 + Math.sin(t * 2.1 + c.phase) * 0.1;
      if (c.drift) c.drift.rotation.y = t * 1.7 + c.phase;
      break;
    case 'slime': {
      const pulse = 1 + Math.sin(t * 3.2 + c.phase) * 0.07;
      c.body.scale.set(1 / Math.sqrt(pulse), pulse, 1 / Math.sqrt(pulse));
      c.body.position.y = 0;
      break;
    }
    case 'serpent':
      c.body.position.y = Math.sin(t * 2 + c.phase) * 0.04;
      if (c.drift) c.drift.rotation.y = Math.sin(t * 2.2 + c.phase) * 0.32;
      break;
    case 'treant':
      c.body.rotation.z = Math.sin(t * 1.3 + c.phase) * 0.035;
      break;
    case 'dragon':
      c.body.position.y = Math.sin(t * 1.6 + c.phase) * 0.05;
      c.body.rotation.z = Math.sin(t * 1.1 + c.phase) * 0.03;
      break;
    case 'golem':
      c.body.position.y = Math.abs(Math.sin(t * 2.4 + c.phase)) * 0.03;
      break;
    case 'beast':
      c.body.position.y = s * 0.02;
      break;
    default: {
      // Humanoids.
      const running = walk > 0.05;
      c.body.position.y = running ? Math.abs(Math.sin(t * 12 + c.phase)) * 0.045 : Math.sin(t * 2.2 + c.phase) * 0.015;
      c.body.rotation.x = running ? 0.07 * walk : 0;
      if (c.legL && c.legR) {
        const sw = Math.sin(t * 12 + c.phase) * 0.7 * walk;
        c.legL.rotation.x = sw;
        c.legR.rotation.x = -sw;
      }
      if (c.armR) c.armR.rotation.x = -Math.sin(t * 12 + c.phase) * 0.35 * walk;
    }
  }
}

/** Tint a character toward `hex` (hit flash / cast glow) with strength 0..1+. */
export function setCharFlash(c: BuiltChar, hex: number, amount: number, src?: FlashMat[]): void {
  for (const f of src ?? c.mats) {
    if (amount > 0.02) {
      f.m.emissive.setHex(hex);
      f.m.emissiveIntensity = f.int + amount * 1.4;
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
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else if (mat) {
      const map = (mat as THREE.MeshBasicMaterial).map;
      if (map) map.dispose();
      mat.dispose();
    }
  });
}
