import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Static props are merged into a few vertex-colored batches. This keeps the
// same colors and cel/flat shading while cutting draw calls by an order of
// magnitude. Batch materials are shared and never disposed with a single scene.

export interface BatchOptions {
  cast?: 'any' | 'per' | 'none';
  receive?: 'any' | 'per' | 'none';
  /** Merge transparent meshes that already share the exact same material. */
  mergeSharedTransparent?: boolean;
}

interface Bucket {
  key: string;
  material: THREE.Material;
  cast: boolean;
  receive: boolean;
  renderOrder: number;
  geos: THREE.BufferGeometry[];
  meshes: THREE.Mesh[];
}

const batchMaterials = new Map<string, THREE.Material>();

function cachedMaterial<T extends THREE.Material>(key: string, make: () => T): T {
  let m = batchMaterials.get(key) as T | undefined;
  if (!m) {
    m = make();
    m.userData.shared = true;
    batchMaterials.set(key, m);
  }
  return m;
}

function lambertBatch(flat: boolean, side: THREE.Side): THREE.Material {
  return cachedMaterial(
    `lam|${flat ? 1 : 0}|${side}`,
    () => new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: flat, side }),
  );
}

function basicBatch(side: THREE.Side): THREE.Material {
  return cachedMaterial(
    `basic|${side}`,
    () => new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side }),
  );
}

interface MeshInfo {
  material: THREE.Material;
  color: THREE.Color | null;
}

/** Decide whether a prop mesh can join a batch. */
function batchInfo(mesh: THREE.Mesh, mergeTransparent: boolean): MeshInfo | null {
  const anyMesh = mesh as THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isBatchedMesh?: boolean };
  if (!mesh.isMesh || anyMesh.isInstancedMesh || anyMesh.isSkinnedMesh || anyMesh.isBatchedMesh) return null;
  const geo = mesh.geometry;
  if (!geo || !geo.getAttribute('position')) return null;
  if (geo.getAttribute('color') || Object.keys(geo.morphAttributes).length > 0) return null;
  const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
  if (!mat || Array.isArray(mat) || !mat.visible) return null;
  const m = mat as THREE.Material & {
    map?: unknown;
    alphaMap?: unknown;
    fog?: boolean;
    opacity: number;
    color?: THREE.Color;
    vertexColors?: boolean;
  };
  if (m.map || m.alphaMap || !m.color || m.vertexColors) return null;

  if (m.transparent) {
    if (!mergeTransparent || m.opacity < 0.01) return null;
    if (!(mat instanceof THREE.MeshBasicMaterial) && !(mat instanceof THREE.MeshLambertMaterial)) return null;
    // Keep the original material so blending, opacity, fog and color stay exact.
    return { material: mat, color: null };
  }

  if (m.opacity < 0.999 || m.blending !== THREE.NormalBlending || m.fog === false) return null;
  if (mat instanceof THREE.MeshLambertMaterial) {
    const flat = !!mat.flatShading;
    if (mat.emissive.getHex() !== 0 && mat.emissiveIntensity > 0) {
      // Fold glow into the vertex color so glowing and plain Lambert props land
      // in the same batch instead of needing a second draw call.
      const baked = mat.color.clone();
      const k = Math.min(1, mat.emissiveIntensity * 0.65);
      baked.r = Math.min(1, baked.r + mat.emissive.r * k);
      baked.g = Math.min(1, baked.g + mat.emissive.g * k);
      baked.b = Math.min(1, baked.b + mat.emissive.b * k);
      return { material: lambertBatch(flat, mat.side), color: baked };
    }
    return { material: lambertBatch(flat, mat.side), color: mat.color };
  }
  if (mat instanceof THREE.MeshBasicMaterial) {
    return { material: basicBatch(mat.side), color: mat.color };
  }
  return null;
}

function geoSignature(geo: THREE.BufferGeometry): string {
  return `${Object.keys(geo.attributes).sort().join(',')}|${geo.index ? 'i' : 'n'}`;
}

function bakedGeometry(mesh: THREE.Mesh, invParent: THREE.Matrix4, color: THREE.Color | null): THREE.BufferGeometry {
  mesh.updateWorldMatrix(true, false);
  const rel = new THREE.Matrix4().multiplyMatrices(invParent, mesh.matrixWorld);
  const geo = mesh.geometry.clone();
  geo.applyMatrix4(rel);
  geo.morphAttributes = {};
  geo.clearGroups();
  if (color) {
    const pos = geo.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  return geo;
}

/**
 * Merge eligible meshes into shared batches under `parent`. The caller chooses
 * the mesh list, so tile-level visibility and animated subtrees stay under its
 * control. Returns the newly created batch meshes.
 */
export function batchStaticProps(parent: THREE.Object3D, meshes: THREE.Mesh[], opts: BatchOptions = {}): THREE.Mesh[] {
  const castMode = opts.cast ?? 'per';
  const receiveMode = opts.receive ?? 'per';
  const mergeTransparent = !!opts.mergeSharedTransparent;
  const unique = Array.from(new Set(meshes));
  parent.updateMatrixWorld(true);
  const invParent = parent.matrixWorld.clone().invert();
  const buckets = new Map<string, Bucket>();

  for (const mesh of unique) {
    const info = batchInfo(mesh, mergeTransparent);
    if (!info) continue;
    const geo = mesh.geometry;
    const key = [
      info.material.uuid,
      mesh.renderOrder,
      geoSignature(geo),
      castMode === 'per' ? (mesh.castShadow ? 1 : 0) : '',
      receiveMode === 'per' ? (mesh.receiveShadow ? 1 : 0) : '',
    ].join('|');
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        key,
        material: info.material,
        cast: false,
        receive: false,
        renderOrder: mesh.renderOrder,
        geos: [],
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
    if (mesh.castShadow) bucket.cast = true;
    if (mesh.receiveShadow) bucket.receive = true;
    bucket.geos.push(bakedGeometry(mesh, invParent, info.color));
  }

  const added: THREE.Mesh[] = [];
  const removedMats = new Set<THREE.Material>();
  const removedGeos = new Set<THREE.BufferGeometry>();

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) {
      for (const g of bucket.geos) g.dispose();
      continue;
    }
    const merged = mergeGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    const out = new THREE.Mesh(merged, bucket.material);
    out.castShadow = castMode === 'none' ? false : bucket.cast;
    out.receiveShadow = receiveMode === 'none' ? false : bucket.receive;
    out.renderOrder = bucket.renderOrder;
    parent.add(out);
    added.push(out);
    for (const mesh of bucket.meshes) {
      removedGeos.add(mesh.geometry);
      if (!Array.isArray(mesh.material)) removedMats.add(mesh.material);
      mesh.removeFromParent();
    }
  }

  if (removedMats.size > 0 || removedGeos.size > 0) {
    const usedMats = new Set<THREE.Material>();
    const usedGeos = new Set<THREE.BufferGeometry>();
    parent.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) usedGeos.add(mesh.geometry);
      const mat = (o as unknown as { material?: THREE.Material | THREE.Material[] }).material;
      if (Array.isArray(mat)) mat.forEach((m) => usedMats.add(m));
      else if (mat) usedMats.add(mat);
    });
    for (const mat of removedMats) {
      if (!usedMats.has(mat) && !mat.userData?.shared) mat.dispose();
    }
    for (const geo of removedGeos) {
      if (!usedGeos.has(geo)) geo.dispose();
    }
  }

  return added;
}

/**
 * Batch inside every rigid group of a moving subtree. Groups keep their own
 * transforms (so a bobbing lantern or floating island still moves as one),
 * while the static parts inside each group collapse into a few meshes.
 */
export function batchRigidTree(root: THREE.Object3D, skip: Set<THREE.Object3D>, opts: BatchOptions = {}): void {
  const visit = (group: THREE.Object3D): void => {
    if (skip.has(group)) return;
    const direct: THREE.Mesh[] = [];
    for (const child of group.children) {
      if ((child as THREE.Mesh).isMesh && !skip.has(child)) direct.push(child as THREE.Mesh);
    }
    if (direct.length >= 2) batchStaticProps(group, direct, opts);
    for (const child of [...group.children]) {
      if (skip.has(child)) continue;
      if ((child as THREE.Group).isGroup) visit(child);
    }
  };
  visit(root);
}
