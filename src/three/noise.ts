import * as THREE from 'three';

// Tileable cloud noise baked once on the CPU. Shaders sample it twice instead
// of running 8 octaves of sin-hash noise per pixel, which was one of the most
// expensive parts of the world and battle backdrops on phone GPUs.

let _noiseTex: THREE.DataTexture | null = null;

function lattice(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = Math.imul(x + seed * 131, 374761393) ^ Math.imul(y + seed * 197, 668265263) ^ Math.imul(period + seed * 17, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = lattice(x0, y0, period, seed);
  const b = lattice(x0 + 1, y0, period, seed);
  const c = lattice(x0, y0 + 1, period, seed);
  const d = lattice(x0 + 1, y0 + 1, period, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

function periodicFbm(u: number, v: number, seed: number): number {
  return (
    valueNoise(u, v, 5, seed) * 0.5 +
    valueNoise(u, v, 10, seed + 1) * 0.25 +
    valueNoise(u, v, 20, seed + 2) * 0.125 +
    valueNoise(u, v, 40, seed + 3) * 0.0625
  ) / 0.9375;
}

export function cloudNoiseTexture(): THREE.DataTexture {
  if (_noiseTex) return _noiseTex;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const p = (y * size + x) * 4;
      data[p] = Math.round(periodicFbm(u, v, 11) * 255);
      data[p + 1] = Math.round(periodicFbm(u, v, 53) * 255);
      data[p + 2] = Math.round(periodicFbm(u, v, 97) * 255);
      data[p + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  _noiseTex = tex;
  return tex;
}
