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

function lam(color: THREE.ColorRepresentation, emissive = 0x000000, ei = 1): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, emissive, emissiveIntensity: emissive ? ei : 1 });
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  return m;
}

export function shadows(group: THREE.Object3D, cast = true): void {
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = cast;
  });
}

// ---------------------------------------------------------------------------
// Ground glow rings and sprites
// ---------------------------------------------------------------------------

export function glowRing(color: THREE.ColorRepresentation, r = 0.34, opacity = 0.72): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(r, r + 0.1, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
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
  return spriteFromCanvas(c, 0.5);
}

/** Dark pill with a name, used above bosses. */
export function makeNameSprite(text: string, color = '#ffe6a8'): THREE.Sprite {
  const font = '800 44px Nunito, system-ui, sans-serif';
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 56;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = 88;
  const ctx = c.getContext('2d')!;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rad = 26;
  ctx.beginPath();
  ctx.roundRect(3, 10, w - 6, 68, rad);
  ctx.fillStyle = 'rgba(10, 12, 32, 0.78)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 211, 107, 0.6)';
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, 46);
  return spriteFromCanvas(c, 0.36);
}

// ---------------------------------------------------------------------------
// Scenery
// ---------------------------------------------------------------------------

export function buildTree(rng: Rng, theme: RegionTheme): THREE.Group {
  const g = new THREE.Group();
  const trunkM = lam(theme.trunk);
  const leafM = theme.leaf.map((c) => lam(c));
  const s = 0.85 + rng() * 0.45;
  g.add(mesh(new THREE.CylinderGeometry(0.085 * s, 0.14 * s, 0.7 * s, 6), trunkM, 0, 0.35 * s, 0));
  const blobs: [number, number, number, number][] = [
    [0, 0.98, 0, 0.38],
    [0.22, 0.8, 0.1, 0.26],
    [-0.2, 0.84, -0.08, 0.27],
  ];
  for (const [x, y, z, r] of blobs) {
    const b = mesh(new THREE.IcosahedronGeometry(r * s, 0), leafM[Math.floor(rng() * leafM.length)], x * s, y * s, z * s);
    b.rotation.set(rng() * 2, rng() * 3, rng() * 2);
    g.add(b);
  }
  return g;
}

export function buildRock(rng: Rng, theme: RegionTheme): THREE.Group {
  const g = new THREE.Group();
  const rocks = [lam(theme.rock), lam(new THREE.Color(theme.rock).offsetHSL(0, 0, -0.07).getHex())];
  const n = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < n; i++) {
    const r = 0.26 + rng() * 0.24;
    const m = mesh(new THREE.DodecahedronGeometry(r, 0), rocks[i % 2], (rng() - 0.5) * 0.36, r * 0.62, (rng() - 0.5) * 0.36);
    m.scale.y = 0.7 + rng() * 0.45;
    m.rotation.set(rng() * 2, rng() * 3, rng() * 2);
    g.add(m);
  }
  return g;
}

export function buildPillar(rng: Rng, theme: RegionTheme): THREE.Group {
  const g = new THREE.Group();
  const stone = lam(theme.pillar);
  const stoneDark = lam(new THREE.Color(theme.pillar).offsetHSL(0, 0, -0.12).getHex());
  const gold = lam(0xd9b25e, 0x4a3208, 0.4);
  const h = 1.5 + rng() * 0.9;
  g.add(mesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), stoneDark, 0, 0.09, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.23, h, 8), stone, 0, 0.18 + h / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(0.58, 0.16, 0.58), stone, 0, 0.18 + h + 0.06, 0));
  g.add(mesh(new THREE.BoxGeometry(0.64, 0.1, 0.64), gold, 0, 0.18 + h + 0.19, 0));
  if (rng() < 0.5) g.rotation.z = (rng() - 0.5) * 0.12;
  return g;
}

export function buildCloud(rng: Rng, color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = lam(color);
  for (let i = 0; i < 3; i++) {
    const r = 0.3 + rng() * 0.18;
    const m = mesh(new THREE.IcosahedronGeometry(r, 0), mat, (rng() - 0.5) * 0.5, 0.3 + rng() * 0.14, (rng() - 0.5) * 0.4, false);
    m.scale.y = 0.62;
    m.rotation.y = rng() * 3;
    g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Interactive objects
// ---------------------------------------------------------------------------

export function buildChest(): PoiModel {
  const group = new THREE.Group();
  const wood = lam(0x8a5a2e);
  const woodDark = lam(0x5f3b1d);
  const gold = lam(0xffd36b, 0x6b4300, 0.5);
  group.add(mesh(new THREE.BoxGeometry(0.5, 0.28, 0.36), wood, 0, 0.14, 0));
  const lid = mesh(new THREE.BoxGeometry(0.54, 0.14, 0.4), woodDark, 0, 0.34, -0.01);
  lid.rotation.x = -0.18;
  group.add(lid);
  group.add(mesh(new THREE.BoxGeometry(0.54, 0.06, 0.4), gold, 0, 0.285, 0));
  group.add(mesh(new THREE.BoxGeometry(0.1, 0.14, 0.05), gold, 0, 0.3, 0.2));
  for (const sx of [-1, 1]) group.add(mesh(new THREE.BoxGeometry(0.06, 0.3, 0.38), gold, sx * 0.21, 0.16, 0));

  const spin = new THREE.Group();
  const spark = mesh(new THREE.OctahedronGeometry(0.11, 0), lam(0xffe08a, 0xffc040, 1.1), 0, 0, 0, false);
  spin.add(spark);
  spin.position.y = 0.92;
  group.add(spin);

  const ring = glowRing(0xffd36b, 0.36, 0.65);
  group.add(ring);
  return { group, spin, ring };
}

export function buildDig(): PoiModel {
  const group = new THREE.Group();
  const sandy = lam(0xc9a86a);
  const mound = mesh(new THREE.SphereGeometry(0.32, 9, 6), sandy, 0, 0.02, 0);
  mound.scale.set(1, 0.34, 1);
  group.add(mound);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    group.add(mesh(new THREE.DodecahedronGeometry(0.07, 0), lam(0xa9854c), Math.sin(a) * 0.26, 0.06, Math.cos(a) * 0.26));
  }
  const float = new THREE.Group();
  float.position.y = 0.7;
  const gem = mesh(new THREE.OctahedronGeometry(0.15, 0), lam(0xbff0ff, 0x3fb0ff, 1.1), 0, 0, 0, false);
  gem.scale.set(0.85, 1.25, 0.85);
  float.add(gem);
  group.add(float);
  const ring = glowRing(0x5fd0ff, 0.36, 0.6);
  group.add(ring);
  return { group, spin: float, float, baseFloatY: 0.7, ring };
}

export function buildStatue(): PoiModel & {
  halo: THREE.Mesh;
  glow: THREE.Mesh;
  stoneMats: THREE.MeshLambertMaterial[];
  lightMat: THREE.MeshLambertMaterial;
} {
  const group = new THREE.Group();
  const stone = lam(0xb9b3a3);
  const light = lam(0xd8d4c6);
  group.add(mesh(new THREE.BoxGeometry(0.56, 0.2, 0.56), stone, 0, 0.1, 0));
  group.add(mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.18, 8), stone, 0, 0.29, 0));
  const body = mesh(new THREE.CylinderGeometry(0.15, 0.27, 0.62, 8), light, 0, 0.69, 0);
  group.add(body);
  group.add(mesh(new THREE.SphereGeometry(0.15, 10, 8), light, 0, 1.1, 0));
  const hair = mesh(new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), lam(0x8f9a8a), 0, 1.12, -0.02);
  hair.rotation.x = -0.2;
  group.add(hair);
  // Folded arms / offering bowl with a glowing orb.
  group.add(mesh(new THREE.TorusGeometry(0.17, 0.045, 5, 10), light, 0, 0.86, 0.1));
  const glowM = lam(0x9ff2c4, 0x4fe39a, 1.1);
  const glow = mesh(new THREE.SphereGeometry(0.08, 8, 6), glowM, 0, 0.9, 0.2, false);
  group.add(glow);
  const halo = mesh(new THREE.TorusGeometry(0.22, 0.028, 5, 18), lam(0xffe08a, 0xffc040, 0.9), 0, 1.24, -0.06, false);
  group.add(halo);
  const ring = glowRing(0x6fe7a9, 0.42, 0.6);
  group.add(ring);

  // One-shot awakening flash: an expanding light ring on the ground and a rising light column.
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
  return { group, ring, halo, glow, aura, beam, stoneMats: [stone], lightMat: light };
}

export function buildPortal(): PoiModel {
  const group = new THREE.Group();
  const ringM = lam(0x8fe3ff, 0x2f9fd0, 0.9);
  const ring = mesh(new THREE.TorusGeometry(0.46, 0.075, 8, 24), ringM, 0, 0.72, 0);
  group.add(ring);
  const spin = new THREE.Group();
  spin.position.y = 0.72;
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.4, 24),
    new THREE.MeshBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }),
  );
  spin.add(disc);
  const inner = mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 18), lam(0xffffff, 0x9fe8ff, 1.1), 0, 0, 0.01, false);
  spin.add(inner);
  group.add(spin);
  const base = glowRing(0x6fe0ff, 0.4, 0.6);
  group.add(base);
  return { group, spin, ring: base };
}
