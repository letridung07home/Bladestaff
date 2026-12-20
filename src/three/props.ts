import * as THREE from 'three';
import type { RegionTheme } from './theme';

export type Rng = () => number;

export interface PoiModel {
  group: THREE.Group;
  spin?: THREE.Object3D;
  float?: THREE.Object3D;
  ring?: THREE.Mesh;
  halo?: THREE.Mesh;
  aura?: THREE.Mesh;
  beam?: THREE.Mesh;
  baseFloatY?: number;
}

// Scenery materials are shared by color. Runtime-mutated materials use lamUnique().
const lamCache = new Map<string, THREE.MeshLambertMaterial>();

function lam(color: THREE.ColorRepresentation, emissive = 0x000000, ei = 1): THREE.MeshLambertMaterial {
  const c = new THREE.Color(color);
  const e = new THREE.Color(emissive);
  const hasEm = e.getHex() !== 0;
  const key = `${c.getHexString()}|${hasEm ? e.getHexString() : '0'}|${hasEm ? ei : 1}`;
  let mat = lamCache.get(key);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({ color: c, flatShading: true, emissive: e, emissiveIntensity: hasEm ? ei : 1 });
    mat.userData.shared = true;
    lamCache.set(key, mat);
  }
  return mat;
}

function lamUnique(color: THREE.ColorRepresentation, emissive = 0x000000, ei = 1): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, emissive, emissiveIntensity: emissive !== 0 ? ei : 1 });
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  // Only sizeable pieces cast into the 512px sun shadow map. Tiny ornaments and
  // decorative bits would add shadow draw calls without a visible shadow.
  if (cast) {
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    m.castShadow = (geo.boundingSphere?.radius ?? 0) >= 0.12;
  }
  return m;
}

// ---------------------------------------------------------------------------
// Ground glow rings and sprites
// ---------------------------------------------------------------------------

export function glowRing(color: THREE.ColorRepresentation, r = 0.34, opacity = 0.72): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(r, r + 0.1, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  return m;
}

/** Soft contact shadow disc that grounds a prop or character. */
export function shadowDisc(r = 0.34, opacity = 0.24): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 20),
    new THREE.MeshBasicMaterial({ color: 0x0a1020, transparent: true, opacity, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.026;
  return m;
}

function spriteFromCanvas(canvas: HTMLCanvasElement, worldHeight: number): THREE.Sprite {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  spr.scale.set((canvas.width / canvas.height) * worldHeight, worldHeight, 1);
  spr.renderOrder = 20;
  return spr;
}

/** Gold "!" badge that floats over a waiting companion or a quest object. */
export function makeAlertSprite(): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffd36b';
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#fff6dc';
  ctx.stroke();
  ctx.fillStyle = '#2a1704';
  ctx.font = '900 82px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 64, 69);
  return spriteFromCanvas(c, 0.46);
}

/** Dark pill with a name, used above bosses. */
export function makeNameSprite(text: string, color = '#ffe6a8'): THREE.Sprite {
  const font = '800 44px Nunito, system-ui, sans-serif';
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 64;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = 92;
  const ctx = c.getContext('2d')!;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.beginPath();
  ctx.roundRect(4, 10, w - 8, 72, 28);
  ctx.fillStyle = 'rgba(10, 12, 32, 0.84)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 211, 107, 0.85)';
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, 48);
  return spriteFromCanvas(c, 0.34);
}

/** Warm lantern glow billboard. */
export function makeGlowSprite(color: THREE.ColorRepresentation, size = 0.8, opacity = 0.7): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  const col = new THREE.Color(color);
  const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  g.addColorStop(0, `rgba(${rgb},${opacity})`);
  g.addColorStop(0.4, `rgba(${rgb},${opacity * 0.45})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  spr.scale.set(size, size, 1);
  return spr;
}

// ---------------------------------------------------------------------------
// Scenery: trees, rocks, pillars, clouds, region set pieces
// ---------------------------------------------------------------------------

export type TreeVariant = 'round' | 'pine' | 'blossom';

export function buildTree(rng: Rng, theme: RegionTheme, variant: TreeVariant = 'round'): THREE.Group {
  const g = new THREE.Group();
  const trunkM = lam(theme.trunk);
  const leafM = theme.leaf.map((c) => lam(c, new THREE.Color(c).multiplyScalar(0.18).getHex(), 0.25));
  const s = 0.82 + rng() * 0.45;

  if (variant === 'pine') {
    g.add(mesh(new THREE.CylinderGeometry(0.075 * s, 0.13 * s, 0.56 * s, 6), trunkM, 0, 0.28 * s, 0));
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const r = (0.4 - i * 0.075) * s;
      const h = (0.48 - i * 0.04) * s;
      const tier = mesh(new THREE.ConeGeometry(r, h, 7), leafM[i % leafM.length], 0, (0.52 + i * 0.25) * s, 0);
      tier.rotation.y = i * 0.5;
      g.add(tier);
    }
    return g;
  }

  g.add(mesh(new THREE.CylinderGeometry(0.08 * s, 0.15 * s, 0.72 * s, 6), trunkM, 0, 0.36 * s, 0));
  // Two branch stubs.
  for (const sx of [-1, 1]) {
    const br = mesh(new THREE.CylinderGeometry(0.035 * s, 0.06 * s, 0.32 * s, 5), trunkM, sx * 0.14 * s, 0.68 * s, 0);
    br.rotation.z = sx * -0.85;
    g.add(br);
  }
  const blobs: [number, number, number, number][] = [
    [0, 1.06, 0, 0.4],
    [0.25, 0.86, 0.1, 0.28],
    [-0.24, 0.9, -0.06, 0.29],
    [0.04, 0.82, -0.22, 0.26],
    [0.1, 1.22, -0.04, 0.25],
  ];
  blobs.forEach(([x, y, z, r], i) => {
    const b = mesh(new THREE.IcosahedronGeometry(r * s, 0), leafM[(i + Math.floor(rng() * 2)) % leafM.length], x * s, y * s, z * s);
    b.rotation.set(rng() * 2, rng() * 3, rng() * 2);
    b.scale.y = 0.82 + rng() * 0.2;
    g.add(b);
  });
  if (variant === 'blossom' || rng() < 0.45) {
    const blossomM = lam(theme.flowers[Math.floor(rng() * theme.flowers.length)], 0x332200, 0.25);
    for (let i = 0; i < 3; i++) {
      const b = mesh(new THREE.OctahedronGeometry(0.07 * s, 0), blossomM, (rng() - 0.5) * 0.6 * s, (0.86 + rng() * 0.3) * s, (rng() - 0.5) * 0.45 * s + 0.2 * s, false);
      g.add(b);
    }
  }
  return g;
}

export function buildRock(rng: Rng, theme: RegionTheme, crystals = false): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Color(theme.rock);
  const rocks = [lam(theme.rock), lam(base.clone().offsetHSL(0, 0, -0.09).getHex()), lam(base.clone().offsetHSL(0.02, 0.05, 0.08).getHex())];
  const n = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < n; i++) {
    const r = 0.24 + rng() * 0.26;
    const m = mesh(new THREE.DodecahedronGeometry(r, 0), rocks[i % 3], (rng() - 0.5) * 0.4, r * 0.6, (rng() - 0.5) * 0.4);
    m.scale.y = 0.7 + rng() * 0.5;
    m.rotation.set(rng() * 2, rng() * 3, rng() * 2);
    g.add(m);
  }
  if (crystals) {
    const cm = lam(theme.accent, theme.accent, 0.75);
    for (let i = 0; i < 2; i++) {
      const c = mesh(new THREE.OctahedronGeometry(0.12 + rng() * 0.06, 0), cm, (rng() - 0.5) * 0.4, 0.34, (rng() - 0.5) * 0.4, false);
      c.scale.y = 1.9;
      c.rotation.z = (rng() - 0.5) * 0.7;
      g.add(c);
    }
  }
  return g;
}

export function buildPillar(rng: Rng, theme: RegionTheme): THREE.Group {
  const g = new THREE.Group();
  const stone = lam(theme.pillar);
  const dark = lam(new THREE.Color(theme.pillar).offsetHSL(0, 0, -0.14).getHex());
  const gold = lam(0xf0c66a, 0x4a3208, 0.35);
  const h = 1.35 + rng() * 0.75;
  g.add(mesh(new THREE.BoxGeometry(0.68, 0.16, 0.68), dark, 0, 0.08, 0));
  g.add(mesh(new THREE.BoxGeometry(0.54, 0.12, 0.54), stone, 0, 0.2, 0));
  const shaft = mesh(new THREE.CylinderGeometry(0.18, 0.23, h, 8), stone, 0, 0.26 + h / 2, 0);
  g.add(shaft);
  // Fluting rings.
  for (let i = 0; i < 2; i++) g.add(mesh(new THREE.TorusGeometry(0.2, 0.03, 5, 12), gold, 0, 0.42 + i * (h * 0.48), 0));
  g.add(mesh(new THREE.BoxGeometry(0.58, 0.14, 0.58), stone, 0, 0.26 + h + 0.07, 0));
  g.add(mesh(new THREE.BoxGeometry(0.66, 0.1, 0.66), gold, 0, 0.26 + h + 0.19, 0));
  if (rng() < 0.4) g.rotation.z = (rng() - 0.5) * 0.1;
  return g;
}

export function buildCloud(rng: Rng, color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.3).getHex(), emissiveIntensity: 0.4 });
  for (let i = 0; i < 4; i++) {
    const r = 0.32 + rng() * 0.2;
    const m = mesh(new THREE.IcosahedronGeometry(r, 1), mat, (rng() - 0.5) * 0.75, 0.28 + rng() * 0.16, (rng() - 0.5) * 0.5, false);
    m.scale.y = 0.6;
    m.rotation.y = rng() * 3;
    g.add(m);
  }
  return g;
}

/** Drasilgard timber hut with a leaf-gold roof and warm windows. */
export function buildHut(rng: Rng, theme: RegionTheme): THREE.Group {
  void theme;
  const g = new THREE.Group();
  const wood = lam(0x8a5a34);
  const woodDark = lam(0x5f3a22);
  const plaster = lam(0xf0e2be);
  const roofA = lam(0x4c9a58);
  const roofB = lam(0xf0c65a, 0x5a3a08, 0.25);
  const glow = lam(0xffe08a, 0xffb43a, 1.05);
  const stone = lam(0x9a9484);
  const s = 0.88 + rng() * 0.14;

  g.add(mesh(new THREE.BoxGeometry(0.96, 0.16, 0.86), stone, 0, 0.08, 0));
  g.add(mesh(new THREE.BoxGeometry(0.82, 0.52, 0.72), plaster, 0, 0.42, 0));
  // Timber framing.
  for (const sx of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.09, 0.56, 0.78), wood, sx * 0.38, 0.42, 0));
    const beam = mesh(new THREE.BoxGeometry(0.88, 0.08, 0.08), woodDark, 0, 0.68, sx * 0.36);
    g.add(beam);
  }
  g.add(mesh(new THREE.BoxGeometry(0.84, 0.07, 0.08), woodDark, 0, 0.26, 0.37));
  // Door and window.
  g.add(mesh(new THREE.BoxGeometry(0.22, 0.36, 0.05), woodDark, -0.17, 0.3, 0.37));
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.4, 0.1), wood, -0.3, 0.31, 0.37));
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.4, 0.1), wood, -0.04, 0.31, 0.37));
  for (const sx of [0.16, 0.29]) {
    g.add(mesh(new THREE.BoxGeometry(0.11, 0.15, 0.04), glow, sx, 0.45, 0.365, false));
  }
  g.add(mesh(new THREE.BoxGeometry(0.17, 0.05, 0.06), woodDark, 0.225, 0.45, 0.365));
  // Roof: two steep tiers, leaf-green with a gold ridge.
  const roof1 = mesh(new THREE.ConeGeometry(0.78, 0.56, 4), roofA, 0, 0.95, 0);
  roof1.rotation.y = Math.PI / 4;
  roof1.scale.set(1.04, 1, 0.9);
  g.add(roof1);
  const roof2 = mesh(new THREE.ConeGeometry(0.5, 0.42, 4), roofA, 0, 1.28, -0.02);
  roof2.rotation.y = Math.PI / 4;
  roof2.scale.set(1.05, 1, 0.9);
  g.add(roof2);
  g.add(mesh(new THREE.BoxGeometry(0.62, 0.07, 0.09), roofB, 0, 1.02, 0.32));
  g.add(mesh(new THREE.BoxGeometry(0.44, 0.06, 0.08), roofB, 0, 1.33, 0.25));
  g.add(mesh(new THREE.SphereGeometry(0.07, 7, 6), roofB, 0, 1.54, -0.02, false));
  // Chimney and curling roots.
  g.add(mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), stone, 0.28, 1.12, -0.16));
  const rootM = lam(0x5a7a3c);
  for (const sx of [-1, 1]) {
    const root = mesh(new THREE.TorusGeometry(0.26, 0.075, 6, 10, Math.PI * 0.9), rootM, sx * 0.42, 0.06, 0.1);
    root.rotation.x = Math.PI / 2;
    root.rotation.z = sx * 0.4;
    g.add(root);
  }
  // Hanging lantern by the door.
  const lantern = mesh(new THREE.SphereGeometry(0.07, 8, 6), glow, -0.41, 0.55, 0.3, false);
  lantern.scale.y = 1.15;
  g.add(lantern);
  g.add(makeGlowSprite(0xffc45a, 0.6, 0.55).translateX(-0.41).translateY(0.55).translateZ(0.32));
  g.scale.setScalar(s);
  return g;
}

/** The giant glowing Auroradrasil tree landmark for Verdantglade. */
export function buildAuroradrasil(rng: Rng, theme: RegionTheme): THREE.Group {
  void theme;
  const g = new THREE.Group();
  const bark = lam(0x7a5a3a);
  const barkLight = lam(0xa07a4c);
  const sap = lam(0xffe58a, 0xffc246, 1.15);
  const leaf = [lam(0x2f9a52, 0x0d3a1c, 0.4), lam(0x4fc468, 0x124a24, 0.4), lam(0x7fe07a, 0x1d5a26, 0.45), lam(0x23905a, 0x0a3a22, 0.4)];
  const blossom = lam(0xfff2a8, 0xffc246, 0.9);

  // Root buttresses spreading around the base.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const len = 1.5 + rng() * 1.3;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.sin(a) * 0.55, 0.55, Math.cos(a) * 0.55),
      new THREE.Vector3(Math.sin(a) * (len * 0.45), 0.32, Math.cos(a) * (len * 0.45)),
      new THREE.Vector3(Math.sin(a + 0.16) * len, 0.08, Math.cos(a + 0.16) * len),
    ]);
    const root = mesh(new THREE.TubeGeometry(curve, 10, 0.22, 7, false), i % 2 ? bark : barkLight, 0, 0, 0);
    root.scale.set(1, 1, 1);
    g.add(root);
    const tip = mesh(new THREE.ConeGeometry(0.2, 0.55, 6), bark, Math.sin(a + 0.16) * (len + 0.2), 0.08, Math.cos(a + 0.16) * (len + 0.2));
    tip.rotation.z = Math.PI / 2;
    tip.rotation.y = a + 0.16;
    g.add(tip);
  }
  // Twisted main trunk built from three overlapping tapered columns.
  g.add(mesh(new THREE.CylinderGeometry(0.72, 1.32, 3.4, 10), bark, 0, 1.9, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.6, 0.88, 2.6, 9), barkLight, 0.34, 4.3, 0.12));
  const twist1 = mesh(new THREE.TorusGeometry(0.9, 0.16, 7, 18, Math.PI * 1.6), bark, -0.08, 2.1, 0.08);
  twist1.rotation.set(0.2, 0.5, 0.8);
  g.add(twist1);
  const twist2 = mesh(new THREE.TorusGeometry(0.68, 0.13, 7, 16, Math.PI * 1.5), barkLight, 0.16, 3.4, 0.04);
  twist2.rotation.set(-0.2, 1.0, -0.6);
  g.add(twist2);
  // Glowing sap veins climbing the trunk.
  for (let i = 0; i < 7; i++) {
    const a = i * 1.9;
    const vein = mesh(new THREE.CapsuleGeometry(0.045, 0.9 + rng() * 0.8, 3, 5), sap, Math.sin(a) * 0.82, 1.0 + i * 0.52, Math.cos(a) * 0.82, false);
    vein.rotation.z = Math.sin(a) * 0.28;
    vein.rotation.x = Math.cos(a) * 0.28;
    g.add(vein);
  }
  // Major boughs.
  const boughDirs: [number, number, number][] = [
    [-1, 0.5, 0.2], [1, 0.45, -0.15], [0.2, 0.5, 1], [-0.25, 0.4, -1], [0.8, 0.6, 0.8], [-0.8, 0.55, -0.7],
  ];
  boughDirs.forEach(([x, y, z], i) => {
    const end = new THREE.Vector3(x * 2.2, 5.6 + y * 1.8, z * 2.0);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 4.7 + (i % 2) * 0.5, 0),
      new THREE.Vector3(end.x * 0.5, end.y * 0.86, end.z * 0.5),
      end,
    ]);
    g.add(mesh(new THREE.TubeGeometry(curve, 8, 0.26 - i * 0.015, 6, false), i % 2 ? bark : barkLight));
  });
  // Layered canopy: huge, bright, golden-lit.
  const canopyY = 7.5;
  const blobs: [number, number, number, number][] = [
    [0, 0.1, 0, 2.15], [-1.7, -0.3, 0.3, 1.55], [1.7, -0.2, -0.2, 1.6],
    [0.2, -0.25, 1.6, 1.4], [-0.2, -0.1, -1.6, 1.45], [1.1, 0.9, 0.8, 1.35],
    [-1.2, 0.85, -0.8, 1.4], [0, 1.55, -0.1, 1.5], [2.1, 0.5, -1.0, 1.05],
    [-2.0, 0.35, 1.1, 1.08], [0.7, -0.02, -1.9, 1.0], [-0.8, 0.2, 1.9, 1.02],
  ];
  blobs.forEach(([x, y, z, r], i) => {
    const b = mesh(new THREE.IcosahedronGeometry(r, 1), leaf[i % leaf.length], x, canopyY + y, z);
    b.scale.set(1, 0.76, 1);
    b.rotation.set(rng(), rng() * 3, rng());
    g.add(b);
  });
  // Golden blossoms and hanging light strands.
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 0.6 + rng() * 2.2;
    const b = mesh(new THREE.OctahedronGeometry(0.1 + rng() * 0.09, 0), blossom, Math.sin(a) * rad, canopyY - 0.4 + rng() * 2.1, Math.cos(a) * rad, false);
    g.add(b);
  }
  for (let i = 0; i < 9; i++) {
    const x = (rng() - 0.5) * 5.6;
    const z = (rng() - 0.5) * 4.6;
    const len = 0.8 + rng() * 1.3;
    g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 4), sap, x, canopyY - 0.9 - len / 2, z, false));
    const bulb = mesh(new THREE.SphereGeometry(0.09, 7, 5), sap, x, canopyY - 0.95 - len, z, false);
    g.add(bulb);
  }
  // A warm trunk hollow like a lantern window.
  g.add(mesh(new THREE.BoxGeometry(0.36, 0.52, 0.1), lam(0xffe08a, 0xffb43a, 1.05), 0, 2.6, 1.2, false));
  return g;
}

/** Fortburg gate: iron-bound timber gate framed by towers, banners and braziers. */
export function buildFortburgGate(rng: Rng, theme: RegionTheme): THREE.Group {
  void rng;
  void theme;
  const g = new THREE.Group();
  const stone = lam(0x8a5a4a);
  const stoneDark = lam(0x5f3a34);
  const stoneLight = lam(0xb0826a);
  const iron = lam(0x353242);
  const wood = lam(0x7a4a2c);
  const woodDark = lam(0x4f2e1c);
  const gold = lam(0xffc45a, 0x6a3a08, 0.5);
  const glow = lam(0xffa83a, 0xff6a10, 1.15);
  const bannerA = lam(0xe0602e);
  const bannerB = lam(0x5a3a9a);

  // Flanking towers.
  for (const sx of [-1, 1]) {
    const tower = mesh(new THREE.BoxGeometry(0.92, 2.5, 0.92), sx < 0 ? stone : stoneLight, sx * 1.12, 1.25, 0);
    g.add(tower);
    g.add(mesh(new THREE.BoxGeometry(1.06, 0.24, 1.06), stoneDark, sx * 1.12, 2.58, 0));
    for (let i = 0; i < 3; i++) {
      g.add(mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), stoneDark, sx * 1.12 + (i - 1) * 0.36, 2.84, 0.36));
    }
    // Arrow slit.
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.42, 0.05), iron, sx * 1.12, 1.62, 0.47));
    // Banner.
    const banner = mesh(new THREE.BoxGeometry(0.42, 0.84, 0.05), sx < 0 ? bannerA : bannerB, sx * 1.12, 1.95, 0.5);
    g.add(banner);
    g.add(mesh(new THREE.BoxGeometry(0.46, 0.07, 0.08), gold, sx * 1.12, 2.39, 0.51));
    g.add(mesh(new THREE.OctahedronGeometry(0.11, 0), gold, sx * 1.12, 2.02, 0.54));
    const tail = mesh(new THREE.ConeGeometry(0.2, 0.24, 4), sx < 0 ? bannerA : bannerB, sx * 1.12, 1.42, 0.5);
    tail.rotation.y = Math.PI / 4;
    g.add(tail);
  }
  // Center gatehouse.
  g.add(mesh(new THREE.BoxGeometry(1.38, 1.9, 0.72), stone, 0, 1.12, 0));
  g.add(mesh(new THREE.BoxGeometry(1.56, 0.22, 0.88), stoneDark, 0, 2.1, 0));
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(0.22, 0.26, 0.24), stoneLight, -0.54 + i * 0.36, 2.34, 0.32));
  // Arch stones around the gate opening.
  const arch = mesh(new THREE.TorusGeometry(0.52, 0.12, 6, 16, Math.PI), stoneDark, 0, 1.5, 0.34);
  g.add(arch);
  // Gate doors made of vertical planks with iron bands.
  for (let i = 0; i < 6; i++) {
    g.add(mesh(new THREE.BoxGeometry(0.155, 1.36, 0.13), i % 2 ? wood : woodDark, -0.42 + i * 0.168, 0.74, 0.4));
  }
  for (const y of [0.36, 0.86, 1.28]) g.add(mesh(new THREE.BoxGeometry(1.06, 0.09, 0.16), iron, 0, y, 0.43));
  g.add(mesh(new THREE.TorusGeometry(0.13, 0.035, 5, 12), gold, 0, 0.86, 0.5));
  // Braziers with flame glow.
  for (const sx of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.12, 8), iron, sx * 0.62, 0.5, 0.95));
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.48, 6), iron, sx * 0.62, 0.24, 0.95));
    const flame = mesh(new THREE.ConeGeometry(0.14, 0.38, 7), glow, sx * 0.62, 0.76, 0.95, false);
    flame.userData.flame = true;
    g.add(flame);
    const halo = makeGlowSprite(0xffa83a, 1.0, 0.7);
    halo.position.set(sx * 0.62, 0.78, 0.98);
    halo.userData.flameGlow = true;
    g.add(halo);
  }
  // Iron-bound extra props: anvil and shield rack.
  const anvil = new THREE.Group();
  anvil.add(mesh(new THREE.BoxGeometry(0.34, 0.12, 0.2), iron, 0, 0.42, 0));
  anvil.add(mesh(new THREE.BoxGeometry(0.2, 0.16, 0.14), iron, 0, 0.28, 0));
  anvil.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 7), wood, 0, 0.12, 0));
  const anvilGlow = mesh(new THREE.BoxGeometry(0.26, 0.03, 0.16), glow, 0, 0.49, 0, false);
  anvil.add(anvilGlow);
  anvil.position.set(-0.86, 0, 1.1);
  anvil.rotation.y = 0.4;
  g.add(anvil);
  for (let i = 0; i < 2; i++) {
    const shield = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 10), i ? bannerA : stoneLight, 0.86 + i * 0.35, 0.5, 1.02);
    shield.rotation.x = Math.PI / 2;
    shield.rotation.z = 0.2;
    g.add(shield);
    g.add(mesh(new THREE.SphereGeometry(0.06, 7, 6), gold, 0.86 + i * 0.35, 0.5, 1.07));
  }
  g.scale.setScalar(1.0);
  return g;
}

/** Forge with molten mouth and animated smoke puffs. */
export function buildForge(rng: Rng, theme: RegionTheme): THREE.Group {
  void theme;
  const g = new THREE.Group();
  const stone = lam(0x7a4a3e);
  const stoneDark = lam(0x502f2c);
  const iron = lam(0x3a3440);
  const glow = lam(0xffae3a, 0xff6412, 1.2);
  g.add(mesh(new THREE.BoxGeometry(1.0, 1.3, 0.9), stone, 0, 0.65, 0));
  g.add(mesh(new THREE.BoxGeometry(1.1, 0.2, 1.0), stoneDark, 0, 1.36, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.9, 7), stoneDark, 0.3, 1.86, -0.16));
  g.add(mesh(new THREE.TorusGeometry(0.3, 0.09, 6, 8), glow, 0, 0.74, 0.46, false));
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.32, 0.08), glow, 0, 0.5, 0.47, false));
  g.add(mesh(new THREE.BoxGeometry(0.72, 0.12, 0.58), iron, 0, 0.62, 0.72));
  g.add(makeGlowSprite(0xff8a3a, 1.3, 0.65).translateY(0.7).translateZ(0.55));
  // Smoke puffs animated by worldView.
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.16 + rng() * 0.1, 1),
      new THREE.MeshBasicMaterial({ color: 0xe8d4c4, transparent: true, opacity: 0.32 - i * 0.05, depthWrite: false }),
    );
    puff.position.set(0.3 + (rng() - 0.5) * 0.3, 2.4 + i * 0.36, -0.16 - i * 0.12);
    puff.userData.smoke = true;
    puff.userData.baseY = puff.position.y;
    puff.userData.baseX = puff.position.x;
    puff.userData.phase = i * 1.7;
    g.add(puff);
  }
  return g;
}

/** Vermilion torii gate with hanging lanterns. */
export function buildTorii(rng: Rng, theme: RegionTheme): THREE.Group {
  void rng;
  void theme;
  const g = new THREE.Group();
  const red = lam(0xe04a34, 0x4a1208, 0.3);
  const redDark = lam(0xb2342a, 0x3a0c06, 0.25);
  const dark = lam(0x2a2636);
  const gold = lam(0xffd36b, 0x5a3808, 0.45);
  const glow = lam(0xffe0a0, 0xffb040, 1.1);
  const h = 1.75 + rng() * 0.2;
  for (const sx of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.095, h, 8), red, sx * 0.44, h / 2, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 8), dark, sx * 0.44, 0.08, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.08, 8), dark, sx * 0.44, h - 0.04, 0));
  }
  // Lower tie beam.
  g.add(mesh(new THREE.BoxGeometry(1.06, 0.11, 0.13), red, 0, h * 0.75, 0));
  // Curved top lintels.
  const top = mesh(new THREE.BoxGeometry(1.56, 0.13, 0.22), redDark, 0, h + 0.06, 0);
  g.add(top);
  const cap = mesh(new THREE.BoxGeometry(1.72, 0.08, 0.28), dark, 0, h + 0.16, 0);
  g.add(cap);
  for (const sx of [-1, 1]) {
    const end = mesh(new THREE.BoxGeometry(0.24, 0.1, 0.27), dark, sx * 0.86, h + 0.21, 0);
    end.rotation.z = sx * 0.32;
    g.add(end);
  }
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.26, 0.14), gold, 0, h * 0.75 - 0.02, 0.02));
  // Hanging paper lanterns.
  for (const sx of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 4), dark, sx * 0.26, h * 0.75 - 0.18, 0.02, false));
    const lan = mesh(new THREE.SphereGeometry(0.105, 9, 7), glow, sx * 0.26, h * 0.75 - 0.36, 0.02, false);
    lan.scale.y = 1.25;
    g.add(lan);
    g.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 8), dark, sx * 0.26, h * 0.75 - 0.49, 0.02, false));
  }
  return g;
}

export function buildLantern(color = 0xffd27a, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const glow = lam(color, color, 1.1);
  const dark = lam(0x3a2a36);
  const body = mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.26, 8), glow, 0, 0.2, 0, false);
  g.add(body);
  const body2 = mesh(new THREE.SphereGeometry(0.13, 9, 6), glow, 0, 0.2, 0, false);
  body2.scale.y = 0.95;
  g.add(body2);
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 8), dark, 0, 0.345, 0, false));
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.035, 8), dark, 0, 0.06, 0, false));
  g.add(makeGlowSprite(color, 0.9 * scale, 0.55).translateY(0.2));
  g.scale.setScalar(scale);
  return g;
}

/** Curved-roof Aqualis shrine for the outer islet. */
export function buildShrine(rng: Rng, theme: RegionTheme): THREE.Group {
  void rng;
  void theme;
  const g = new THREE.Group();
  const stone = lam(0xa8b4c8);
  const stoneDark = lam(0x6a7a96);
  const red = lam(0xd94a34, 0x3a0e08, 0.25);
  const plaster = lam(0xf2ead8);
  const roofM = lam(0x24445e);
  const roofHi = lam(0x3a7a8e);
  const gold = lam(0xffd36b, 0x5a3808, 0.45);
  const glow = lam(0xffe0a0, 0xffb040, 1.1);

  // Stone plinth and steps.
  g.add(mesh(new THREE.BoxGeometry(2.4, 0.22, 1.9), stoneDark, 0, 0.11, 0));
  g.add(mesh(new THREE.BoxGeometry(2.1, 0.18, 1.6), stone, 0, 0.3, 0));
  g.add(mesh(new THREE.BoxGeometry(0.95, 0.12, 0.34), stone, 0, 0.12, 1.04));
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.12, 0.25), stone, 0, 0.22, 0.95));
  // Sanctuary walls and vermilion pillars.
  g.add(mesh(new THREE.BoxGeometry(1.56, 0.92, 1.14), plaster, 0, 0.86, -0.08));
  for (const sx of [-1, -0.3, 0.3, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.18, 8), red, sx * 0.72, 0.98, 0.52));
  }
  for (const sx of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.18, 8), red, sx * 0.68, 0.98, -0.56));
  }
  // Lattice door and warm inside glow.
  g.add(mesh(new THREE.BoxGeometry(0.66, 0.62, 0.05), lam(0xffdf9a, 0xffb43a, 0.9), 0, 0.78, 0.51, false));
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.BoxGeometry(0.035, 0.62, 0.07), roofM, -0.3 + i * 0.15, 0.78, 0.52));
  for (const y of [0.58, 0.8, 1.0]) g.add(mesh(new THREE.BoxGeometry(0.66, 0.035, 0.07), roofM, 0, y, 0.52));
  // Curved roof: stacked tapered layers with upturned ends.
  const roof1 = mesh(new THREE.BoxGeometry(2.3, 0.18, 1.9), roofM, 0, 1.52, -0.05);
  g.add(roof1);
  const roof2 = mesh(new THREE.BoxGeometry(1.9, 0.2, 1.55), roofHi, 0, 1.7, -0.05);
  roof2.rotation.x = 0.04;
  g.add(roof2);
  const ridge = mesh(new THREE.BoxGeometry(1.72, 0.15, 0.5), roofM, 0, 1.87, -0.05);
  g.add(ridge);
  for (const sx of [-1, 1]) {
    const upturn = mesh(new THREE.BoxGeometry(0.5, 0.16, 1.5), roofM, sx * 1.14, 1.6, -0.05);
    upturn.rotation.z = sx * 0.36;
    g.add(upturn);
    const tip = mesh(new THREE.SphereGeometry(0.07, 6, 5), gold, sx * 1.36, 1.78, 0.55, false);
    g.add(tip);
    const tip2 = tip.clone();
    tip2.position.z = -0.65;
    g.add(tip2);
  }
  // Ridge ornaments.
  for (const x of [-0.6, 0.6]) {
    const ornament = mesh(new THREE.ConeGeometry(0.09, 0.26, 5), gold, x, 2.02, -0.05);
    g.add(ornament);
  }
  // Hanging lanterns and a sacred rope.
  for (const sx of [-0.86, 0, 0.86]) {
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 4), roofM, sx, 1.32, 0.86, false));
    const lan = mesh(new THREE.SphereGeometry(0.1, 8, 6), glow, sx, 1.16, 0.86, false);
    lan.scale.y = 1.2;
    g.add(lan);
    g.add(makeGlowSprite(0xffc45a, 0.75, 0.5).translateX(sx).translateY(1.16).translateZ(0.88));
  }
  // Offering box and little fox-less stone lanterns.
  g.add(mesh(new THREE.BoxGeometry(0.46, 0.28, 0.34), lam(0x7a4a2c), 0, 0.52, 0.83));
  const rope = mesh(new THREE.TorusGeometry(0.44, 0.03, 5, 14, Math.PI), lam(0xe8d8a8), 0, 1.28, 0.6);
  rope.rotation.x = 0.15;
  g.add(rope);
  return g;
}

/** Bronze-and-jade dragon coiling around a ruined Loong Haven altar. */
export function buildDragonShrine(rng: Rng, theme: RegionTheme): THREE.Group {
  const g = new THREE.Group();
  const bronze = lam(0xb9823e, 0x4a2c08, 0.35);
  const bronzeDark = lam(0x6f4a26, 0x2a1804, 0.3);
  const bronzeHi = lam(0xe8b05a, 0x5a3608, 0.4);
  const jade = lam(0x45c89a, 0x0f5a44, 0.55);
  const jadeHi = lam(0x9ff2d2, 0x3fbf94, 0.8);
  const stone = lam(0x8a9a8a);
  const gold = lam(0xffd36b, 0x5a3808, 0.5);
  const eye = lam(0x7fffe0, 0x3fd6a8, 1.3);

  // Circular stepped altar.
  g.add(mesh(new THREE.CylinderGeometry(1.85, 2.05, 0.24, 14), stone, 0, 0.12, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.5, 1.65, 0.2, 14), bronzeDark, 0, 0.34, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.2, 1.28, 0.12, 14), jade, 0.0, 0.5, 0));
  const runeRing = mesh(new THREE.TorusGeometry(1.54, 0.045, 5, 28), gold, 0, 0.46, 0);
  runeRing.rotation.x = Math.PI / 2;
  g.add(runeRing);
  // Jade gate arch at the back.
  const archL = mesh(new THREE.BoxGeometry(0.44, 2.7, 0.44), bronze, -1.15, 1.6, -0.75);
  g.add(archL);
  const archR = mesh(new THREE.BoxGeometry(0.44, 2.7, 0.44), bronze, 1.15, 1.6, -0.75);
  g.add(archR);
  const lintel = mesh(new THREE.BoxGeometry(2.95, 0.42, 0.55), bronzeDark, 0, 3.0, -0.75);
  g.add(lintel);
  for (const sx of [-1, 1]) {
    const tip = mesh(new THREE.ConeGeometry(0.24, 0.7, 4), gold, sx * 1.65, 3.32, -0.75);
    tip.rotation.z = sx * -0.55;
    g.add(tip);
  }
  g.add(mesh(new THREE.OctahedronGeometry(0.3, 0), jade, 0, 3.0, -0.44, false));
  // Broken pillars and braziers.
  for (const [x, z, h, broken] of [[-1.65, 0.55, 1.75, false], [1.65, 0.55, 1.25, true]] as [number, number, number, boolean][]) {
    g.add(mesh(new THREE.CylinderGeometry(0.24, 0.28, h, 8), bronze, x, 0.35 + h / 2, z));
    g.add(mesh(new THREE.BoxGeometry(0.72, 0.16, 0.72), bronzeDark, x, 0.42, z));
    g.add(mesh(new THREE.BoxGeometry(0.68, 0.15, 0.68), gold, x, 0.35 + h + 0.08, z));
    if (!broken) g.add(mesh(new THREE.SphereGeometry(0.2, 9, 7), jade, x, 0.35 + h + 0.34, z, false));
    else {
      const top = mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.42, 8), bronzeDark, x + 0.24, 0.58, z + 0.2);
      top.rotation.z = 1.2;
      g.add(top);
    }
  }
  // Coiling serpentine dragon body: spheres along a lifted spiral.
  const body: [number, number, number, number][] = [
    [0.2, 0.72, 0.25, 0.42], [0.78, 0.72, 0.1, 0.38], [1.18, 0.95, -0.3, 0.34],
    [0.95, 1.26, -0.82, 0.32], [0.3, 1.46, -1.04, 0.3], [-0.42, 1.72, -0.94, 0.3],
    [-0.92, 2.08, -0.62, 0.3], [-1.0, 2.45, -0.18, 0.3], [-0.62, 2.72, 0.2, 0.31],
    [-0.02, 2.86, 0.36, 0.33],
  ];
  body.forEach(([x, y, z, r], i) => {
    const seg = mesh(new THREE.SphereGeometry(r, 11, 8), i % 3 === 0 ? bronzeHi : i % 3 === 1 ? bronze : bronzeDark, x, y, z);
    seg.scale.set(1.05, 1.0, 1.15);
    g.add(seg);
    // Belly plates on the outer curve.
    const plate = mesh(new THREE.SphereGeometry(r * 0.56, 8, 6), jade, x * 0.96, y - r * 0.15, z + r * 0.62);
    plate.scale.set(1.0, 0.62, 0.46);
    g.add(plate);
    // Dorsal jade fin.
    if (i > 1) {
      const fin = mesh(new THREE.ConeGeometry(0.11, 0.28, 4), jade, x, y + r * 0.9, z - r * 0.2);
      fin.rotation.x = -0.45;
      fin.scale.z = 0.5;
      g.add(fin);
    }
  });
  // Dragon head, facing forward-right.
  const head = new THREE.Group();
  head.position.set(0.42, 2.92, 0.5);
  head.rotation.set(0.12, 0.35, -0.08);
  g.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.38, 13, 10), bronzeHi, 0, 0, 0);
  skull.scale.set(1.08, 0.88, 1.16);
  head.add(skull);
  const snout = mesh(new THREE.SphereGeometry(0.23, 10, 8), bronze, 0, -0.09, 0.36);
  snout.scale.set(1.0, 0.72, 1.2);
  head.add(snout);
  head.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), eye, 0.18, 0.1, 0.3, false));
  head.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), eye, -0.18, 0.1, 0.3, false));
  head.add(mesh(new THREE.SphereGeometry(0.03, 6, 5), lam(0x1a2620), 0.18, 0.1, 0.365, false));
  head.add(mesh(new THREE.SphereGeometry(0.03, 6, 5), lam(0x1a2620), -0.18, 0.1, 0.365, false));
  for (const sx of [-1, 1]) {
    const horn = mesh(new THREE.ConeGeometry(0.1, 0.62, 6), bronzeDark, sx * 0.23, 0.38, -0.1);
    horn.rotation.x = -0.7;
    horn.rotation.z = sx * -0.3;
    head.add(horn);
    // Whiskers.
    const whisker = mesh(new THREE.CapsuleGeometry(0.025, 0.55, 3, 5), jadeHi, sx * 0.34, -0.03, 0.3, false);
    whisker.rotation.z = sx * 1.25;
    whisker.rotation.x = 0.3;
    head.add(whisker);
    const ear = mesh(new THREE.ConeGeometry(0.09, 0.25, 4), jade, sx * 0.36, 0.16, -0.1);
    ear.rotation.z = sx * -1.05;
    head.add(ear);
    // Teeth.
    const fang = mesh(new THREE.ConeGeometry(0.04, 0.16, 4), gold, sx * 0.1, -0.25, 0.45);
    fang.rotation.x = Math.PI;
    head.add(fang);
  }
  head.add(mesh(new THREE.ConeGeometry(0.1, 0.34, 5), jade, 0, -0.34, 0.35));
  // Luminous pearl under the dragon's chin.
  const pearl = mesh(new THREE.SphereGeometry(0.2, 12, 10), lam(0xd8fff2, 0x6fe8c6, 1.35), 0.55, 0.92, 0.72, false);
  g.add(pearl);
  g.add(makeGlowSprite(0x7fffe0, 1.5, 0.6).translateX(0.55).translateY(0.95).translateZ(0.74));
  g.userData.pearl = pearl;
  // Small cloud wisps around the altar base.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const cloud = buildCloud(rng, theme.cloud);
    cloud.scale.setScalar(0.9 + rng() * 0.4);
    cloud.position.set(Math.sin(a) * 2.0, 0.1, Math.cos(a) * 2.0);
    g.add(cloud);
  }
  return g;
}

/** Floating island with rock underside, grassy cap and a tiny ruin. */
export function buildFloatingIsle(rng: Rng, theme: RegionTheme, kind: 'tree' | 'pillar'): THREE.Group {
  const g = new THREE.Group();
  const rock = lam(new THREE.Color(theme.rock).offsetHSL(0, 0, -0.05).getHex());
  const rockDark = lam(new THREE.Color(theme.rock).offsetHSL(0, 0, -0.14).getHex());
  const top = lam(theme.grass);
  const under = mesh(new THREE.ConeGeometry(1.25, 1.9, 8), rockDark, 0, -0.95, 0);
  under.rotation.x = Math.PI;
  g.add(under);
  g.add(mesh(new THREE.DodecahedronGeometry(0.72, 0), rock, 0.42, -0.5, 0.16));
  g.add(mesh(new THREE.DodecahedronGeometry(0.6, 0), rockDark, -0.36, -0.62, -0.2));
  const cap = mesh(new THREE.CylinderGeometry(1.3, 1.14, 0.24, 10), top, 0, 0.02, 0);
  g.add(cap);
  g.add(mesh(new THREE.TorusGeometry(1.22, 0.07, 5, 12), lam(theme.accent, theme.accent, 0.35), 0, 0.14, 0));
  if (kind === 'tree') {
    const tree = buildTree(rng, theme, 'round');
    tree.scale.setScalar(0.95);
    tree.position.set(0.18, 0.12, -0.15);
    g.add(tree);
    g.add(mesh(new THREE.ConeGeometry(0.1, 0.3, 5), lam(theme.accent, theme.accent, 0.4), -0.62, 0.3, 0.36, false));
  } else {
    const pillar = buildPillar(rng, theme);
    pillar.scale.setScalar(0.7);
    pillar.position.set(0, 0.14, 0);
    g.add(pillar);
  }
  const cloud = buildCloud(rng, theme.cloud);
  cloud.position.set(0.2, -0.42, 0.5);
  cloud.scale.setScalar(0.8);
  g.add(cloud);
  return g;
}

export function buildReeds(rng: Rng, theme: RegionTheme): THREE.Group {
  void theme;
  const g = new THREE.Group();
  const stem = lam(0x4a8a5a);
  const tip = lam(0x8a5a34);
  for (let i = 0; i < 5; i++) {
    const h = 0.3 + rng() * 0.3;
    const x = (rng() - 0.5) * 0.3;
    const z = (rng() - 0.5) * 0.3;
    g.add(mesh(new THREE.CylinderGeometry(0.018, 0.024, h, 4), stem, x, h / 2, z, false));
    if (i % 2 === 0) g.add(mesh(new THREE.CapsuleGeometry(0.036, 0.1, 2, 5), tip, x, h + 0.03, z, false));
  }
  return g;
}

// ---------------------------------------------------------------------------
// Interactive objects (kept compatible with existing WorldView fields)
// ---------------------------------------------------------------------------

export function buildChest(): PoiModel {
  const group = new THREE.Group();
  const wood = lam(0x9a5f2e);
  const woodDark = lam(0x623a1e);
  const gold = lam(0xffd36b, 0x6b4300, 0.55);
  const gem = lam(0xff6f8a, 0x8a1a2a, 0.7);
  group.add(mesh(new THREE.BoxGeometry(0.56, 0.3, 0.4), wood, 0, 0.16, 0));
  const lid = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.58, 12, 1, false, 0, Math.PI), woodDark, 0, 0.31, 0);
  lid.rotation.z = Math.PI / 2;
  lid.rotation.y = Math.PI / 2;
  group.add(lid);
  for (const x of [-0.2, 0, 0.2]) group.add(mesh(new THREE.BoxGeometry(0.065, 0.36, 0.44), gold, x, 0.23, 0));
  group.add(mesh(new THREE.BoxGeometry(0.15, 0.17, 0.06), gold, 0, 0.28, 0.21));
  group.add(mesh(new THREE.OctahedronGeometry(0.05, 0), gem, 0, 0.28, 0.25));
  group.add(mesh(new THREE.BoxGeometry(0.62, 0.06, 0.46), gold, 0, 0.03, 0));

  const spin = new THREE.Group();
  const spark = mesh(new THREE.OctahedronGeometry(0.12, 0), lam(0xffe08a, 0xffc040, 1.15), 0, 0, 0, false);
  spin.add(spark);
  const spark2 = mesh(new THREE.OctahedronGeometry(0.065, 0), lam(0xfff6d0, 0xffd060, 1.2), 0.19, 0.1, 0.02, false);
  spin.add(spark2);
  spin.position.y = 0.95;
  group.add(spin);

  const ring = glowRing(0xffd36b, 0.38, 0.65);
  group.add(ring);
  group.add(shadowDisc(0.36, 0.2));
  return { group, spin, ring };
}

export function buildDig(): PoiModel {
  const group = new THREE.Group();
  const sandy = lam(0xc9a86a);
  const sandDark = lam(0xa9854c);
  const mound = mesh(new THREE.SphereGeometry(0.34, 10, 7), sandy, 0, 0.02, 0);
  mound.scale.set(1, 0.36, 1);
  group.add(mound);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    group.add(mesh(new THREE.DodecahedronGeometry(0.075, 0), sandDark, Math.sin(a) * 0.27, 0.06, Math.cos(a) * 0.27));
  }
  // Stuck shovel.
  const shovel = new THREE.Group();
  shovel.add(mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.52, 5), lam(0x7a5233), 0, 0.28, 0));
  shovel.add(mesh(new THREE.BoxGeometry(0.16, 0.2, 0.035), lam(0xc2ccd8, 0x304050, 0.4), 0, 0.0, 0));
  shovel.position.set(0.2, 0.22, -0.08);
  shovel.rotation.z = -0.45;
  group.add(shovel);
  const float = new THREE.Group();
  float.position.y = 0.75;
  const gem = mesh(new THREE.OctahedronGeometry(0.16, 0), lam(0xbff0ff, 0x3fb0ff, 1.15), 0, 0, 0, false);
  gem.scale.set(0.85, 1.25, 0.85);
  float.add(gem);
  group.add(float);
  const ring = glowRing(0x5fd0ff, 0.38, 0.6);
  group.add(ring);
  group.add(shadowDisc(0.36, 0.16));
  return { group, spin: float, float, baseFloatY: 0.75, ring };
}

export function buildStatue(): PoiModel & {
  halo: THREE.Mesh;
  glow: THREE.Mesh;
  stoneMat: THREE.MeshLambertMaterial;
  lightMat: THREE.MeshLambertMaterial;
} {
  const group = new THREE.Group();
  // These are changed when the statue wakes, so keep them private to this model.
  const stone = lamUnique(0xc4c0b2);
  const stoneDark = lam(0x9a988e);
  const light = lamUnique(0xe2ddce);
  const gold = lamUnique(0xd9b25e, 0x4a3208, 0.3);
  group.add(mesh(new THREE.BoxGeometry(0.66, 0.2, 0.66), stoneDark, 0, 0.1, 0));
  group.add(mesh(new THREE.BoxGeometry(0.56, 0.1, 0.56), stone, 0, 0.25, 0));
  group.add(mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.16, 8), stone, 0, 0.38, 0));
  // Flowing robe and folded arms.
  const body = mesh(new THREE.CylinderGeometry(0.13, 0.29, 0.66, 8), light, 0, 0.78, 0);
  group.add(body);
  group.add(mesh(new THREE.CylinderGeometry(0.3, 0.31, 0.07, 8), gold, 0, 0.47, 0));
  const sash = mesh(new THREE.BoxGeometry(0.09, 0.56, 0.04), stone, 0.1, 0.76, 0.22);
  sash.rotation.z = 0.16;
  group.add(sash);
  group.add(mesh(new THREE.SphereGeometry(0.155, 11, 9), light, 0, 1.2, 0));
  const hair = mesh(new THREE.SphereGeometry(0.172, 11, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), lam(0x8f9a8a), 0, 1.22, -0.025);
  hair.rotation.x = -0.25;
  group.add(hair);
  for (const sx of [-1, 1]) {
    const lock = mesh(new THREE.CapsuleGeometry(0.045, 0.2, 2, 5), lam(0x8f9a8a), sx * 0.15, 1.1, -0.02);
    group.add(lock);
    // Folded sleeves.
    const sleeve = mesh(new THREE.CapsuleGeometry(0.06, 0.18, 2, 6), light, sx * 0.16, 0.86, 0.12);
    sleeve.rotation.z = sx * 0.7;
    sleeve.rotation.x = 0.4;
    group.add(sleeve);
  }
  group.add(mesh(new THREE.TorusGeometry(0.2, 0.045, 6, 14), light, 0, 0.98, 0.11));
  const glowM = lamUnique(0x9ff2c4, 0x4fe39a, 1.15);
  const glow = mesh(new THREE.SphereGeometry(0.09, 9, 7), glowM, 0, 1.0, 0.23, false);
  group.add(glow);
  const halo = mesh(new THREE.TorusGeometry(0.25, 0.03, 6, 20), gold, 0, 1.44, -0.04, false);
  group.add(halo);
  // Ceremonial arch behind the statue.
  const arch = mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 20, Math.PI), stoneDark, 0, 0.28, -0.34);
  group.add(arch);
  const ring = glowRing(0x6fe7a9, 0.46, 0.6);
  group.add(ring);
  group.add(shadowDisc(0.45, 0.2));

  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 0.62, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.05;
  aura.visible = false;
  group.add(aura);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.42, 2.6, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe6a0,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beam.position.y = 1.3;
  beam.visible = false;
  group.add(beam);
  return { group, ring, halo, glow, aura, beam, stoneMat: stone, lightMat: light };
}

export function buildPortal(): PoiModel {
  const group = new THREE.Group();
  const ringM = lam(0x8fe3ff, 0x2f9fd0, 0.95);
  const goldM = lam(0xffd36b, 0x5a3808, 0.5);
  const ring = mesh(new THREE.TorusGeometry(0.46, 0.075, 8, 26), ringM, 0, 0.72, 0);
  group.add(ring);
  const spin = new THREE.Group();
  spin.position.y = 0.72;
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.4, 26),
    new THREE.MeshBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  spin.add(disc);
  const inner = mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 20), lam(0xffffff, 0x9fe8ff, 1.15), 0, 0, 0.02, false);
  spin.add(inner);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    spin.add(mesh(new THREE.OctahedronGeometry(0.05, 0), goldM, Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0.02, false));
  }
  group.add(spin);
  for (const sx of [-1, 1]) {
    group.add(mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.86, 6), goldM, sx * 0.5, 0.43, 0));
    group.add(mesh(new THREE.ConeGeometry(0.08, 0.2, 5), goldM, sx * 0.5, 0.94, 0));
  }
  const base = glowRing(0x6fe0ff, 0.42, 0.62);
  group.add(base);
  group.add(shadowDisc(0.42, 0.2));
  return { group, spin, ring: base };
}
