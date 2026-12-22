/** Shared color helpers for the 2D sprite color variants. */

import { clamp } from './draw';

export type Rgb = [number, number, number];

export function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** RGB (0..255) to HSL with h in degrees (0..360) and s, l in 0..1. */
export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const mx = Math.max(rn, gn, bn);
  const mn = Math.min(rn, gn, bn);
  const l = (mx + mn) / 2;
  const d = mx - mn;
  if (d < 1e-6) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (mx === rn) h = ((gn - bn) / d) % 6;
  else if (mx === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

/** HSL (h in degrees, s and l in 0..1) back to RGB (0..255). */
export function hslToRgb(h: number, s: number, l: number): Rgb {
  const hh = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb: Rgb;
  if (hh < 60) rgb = [c, x, 0];
  else if (hh < 120) rgb = [x, c, 0];
  else if (hh < 180) rgb = [0, c, x];
  else if (hh < 240) rgb = [0, x, c];
  else if (hh < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return [Math.round((rgb[0] + m) * 255), Math.round((rgb[1] + m) * 255), Math.round((rgb[2] + m) * 255)];
}

/** Signed hue difference a - b wrapped to -180..180. */
export function hueDelta(a: number, b: number): number {
  return ((a - b + 540) % 360) - 180;
}

/** Hex color to HSL. */
export function hexHsl(hex: string): [number, number, number] {
  const rgb = parseHex(hex) ?? [0, 0, 0];
  return rgbToHsl(rgb[0], rgb[1], rgb[2]);
}

/** Blend two RGB colors; t is clamped to 0..1. */
export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = clamp(t);
  return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
}

/** Move one pixel to a new hue, saturation scale and lightness offset, so its shading stays. */
export function shiftHsl(h: number, s: number, l: number, hueShift: number, satMul: number, lumShift: number): Rgb {
  return hslToRgb(h + hueShift, clamp(s * satMul, 0.12, 1), clamp(l + lumShift, 0.02, 0.98));
}
