import type { AvatarConfig, HeroClass } from '../game/types';
import { clamp } from './draw';
import { hexHsl, hueDelta, mixRgb, parseHex, rgbToHsl, shiftHsl, type Rgb } from './color';
import { AVATAR_EYE_COLORS, AVATAR_HAIR_COLORS, AVATAR_SKIN_TONES, avatarColorKey, resolveAvatar } from './looks';

// ---------------------------------------------------------------------------
// Painted hero pose recoloring
// ---------------------------------------------------------------------------
//
// Each class has one painted hair shape per pose. The painted art uses chestnut hair, amber
// eyes and fair skin. To show the chosen avatar colors without new image files, this module
// finds those regions in the pixels and moves them to the chosen colors:
//  - face: the largest connected skin patch, plus its shading halo and outer rim tones;
//  - hair: the warm brown art in the head box around the face, outside the face centre;
//  - eyes: two small saturated iris patches in the upper face, with their sclera and lashes kept;
//  - hands: small skin patches beside the body, outside the head box.
// Recolored poses are cached per pose and colors.

const tintCache = new Map<string, CanvasImageSource>();
const TINT_CACHE_MAX = 72;

interface MaskBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface MaskBlob extends MaskBox {
  n: number;
  pixels: number[];
}

const NEIGHBORS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Connected regions of a pixel mask (4-neighbour). */
function maskBlobs(mask: Uint8Array, w: number, h: number): MaskBlob[] {
  const seen = new Uint8Array(w * h);
  const out: MaskBlob[] = [];
  const stack: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || seen[i]) continue;
    const pixels: number[] = [];
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    seen[i] = 1;
    stack.push(i);
    while (stack.length) {
      const p = stack.pop()!;
      pixels.push(p);
      const x = p % w;
      const y = (p / w) | 0;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      for (const [dx, dy] of NEIGHBORS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (mask[q] && !seen[q]) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    out.push({ n: pixels.length, pixels, x0, y0, x1, y1 });
  }
  return out;
}

/** Lightness steps of the painted chestnut hair palette (shadow, base, highlight). */
const HAIR_STEPS = [
  hexHsl(AVATAR_HAIR_COLORS[0].hairD)[2],
  hexHsl(AVATAR_HAIR_COLORS[0].hair)[2],
  hexHsl(AVATAR_HAIR_COLORS[0].hairL)[2],
] as const;

/** Map a painted hair pixel onto the chosen hair palette by its lightness, so volume stays. */
function hairTone(l: number, dark: Rgb, mid: Rgb, light: Rgb): Rgb {
  const [darkL, midL, lightL] = HAIR_STEPS;
  if (l <= darkL) {
    const k = clamp(0.35 + 0.65 * (l / darkL), 0.25, 1);
    return [Math.round(dark[0] * k), Math.round(dark[1] * k), Math.round(dark[2] * k)];
  }
  if (l <= midL) return mixRgb(dark, mid, (l - darkL) / (midL - darkL));
  if (l <= lightL) return mixRgb(mid, light, (l - midL) / (lightL - midL));
  return mixRgb(light, [255, 255, 255], clamp((l - lightL) / 0.3) * 0.5);
}

/** Any light warm skin pixel: lit skin, cheek blush, ear and soft shadow tones. */
function isSkinPixel(r: number, h: number, s: number, l: number): boolean {
  return r >= 225 && h >= 12 && h <= 42 && s >= 0.2 && l >= 0.7 && l <= 0.97;
}

/** Bright or pink skin beside the face box; orange hair highlights there are darker. */
function isSkinTone(r: number, h: number, s: number, l: number): boolean {
  return isSkinPixel(r, h, s, l) && s >= 0.22 && (l >= 0.78 || h <= 19);
}

// Face rim skin band, as fractions of the face box, and guards on blue/red ratio: gold, cape and
// chestnut hair are more orange, so skin edge tones keep more blue.
const RIM_SIDE = 0.25;
const RIM_BOTTOM = 0.1;
const RIM_BLUE = 0.52;
const RIM_BLUE_PEACH = 0.54;
const RIM_BLUE_PINK = 0.6;

/** Darker warm skin shading (blush, cheek and chin shadow). A narrower hue window is used in the eye margin so cream sclera stays. */
function isSkinShadow(r: number, h: number, s: number, l: number, hMin = 3, hMax = 36): boolean {
  return r >= 150 && h >= hMin && h <= hMax && s >= 0.1 && l >= 0.5 && l <= 0.97;
}

/** Skin tones on the face rim: peach blush, pink shadow and pale beige edge blend. */
function isSkinRim(r: number, b: number, h: number, s: number, l: number, pinkHue: boolean): boolean {
  if (r < 145 || l < 0.49 || l > 0.97 || b < r * RIM_BLUE) return false;
  if (h >= 3 && h <= 19) return s >= 0.12;
  if (h > 19 && h <= 36 && s >= 0.1 && s <= 0.34) return true;
  if (h >= 12 && h <= 34 && s > 0.34 && s <= 0.62) return l >= 0.55 && l <= 0.86;
  if (h > 19 && h <= 27 && s > 0.62) return b >= r * RIM_BLUE_PEACH && l >= 0.58 && l <= 0.83;
  // Rose pink ear and cheek tones wrap around the hue circle.
  return pinkHue && r >= 180 && s >= 0.25 && l >= 0.64 && l <= 0.9 && b >= r * RIM_BLUE_PINK && (h <= 2 || h >= 340);
}

/** Warm brown hair art (chestnut palette), from deep shadow to highlight. */
function isHairColor(h: number, s: number, l: number): boolean {
  return h >= 8 && h <= 36 && s >= 0.17 && s <= 0.94 && l >= 0.1 && l <= 0.75;
}

/** Store a recolor in the cache, dropping old entries when it grows large. */
function rememberTint(key: string, source: CanvasImageSource): void {
  if (!tintCache.has(key) && tintCache.size >= TINT_CACHE_MAX) {
    for (const k of tintCache.keys()) {
      if (tintCache.size < TINT_CACHE_MAX) break;
      tintCache.delete(k);
    }
  }
  tintCache.set(key, source);
}

/** Recolored version of one painted hero pose for the chosen avatar, cached per pose and colors. */
export function tintedHeroSource(cls: HeroClass, avatar: AvatarConfig, pose: string, img: HTMLImageElement): CanvasImageSource {
  const { config, hairColor, eyeColor, skinTone } = resolveAvatar(avatar);
  const doHair = config.hairColor !== 'chestnut';
  const doEye = config.eyeColor !== 'amber';
  const doSkin = config.skinTone !== 'fair';
  if (!doHair && !doEye && !doSkin) return img;
  const key = `hero/${cls}/${pose}/${avatarColorKey(config)}`;
  const cached = tintCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return img;
  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (!g) return img;
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, w, h);
    const px = data.data;
    const count = w * h;
    const isOpaque = (i: number): boolean => px[i * 4 + 3] >= 200;
    const hslAt = (i: number): [number, number, number] => rgbToHsl(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);

    // Face: the largest connected skin patch. The stricter test (no very bright cream) keeps gold
    // cloth and trim that touch the neck out of the face patch.
    const skinMask = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      if (!isOpaque(i)) continue;
      const [ph, ps, pl] = hslAt(i);
      if (isSkinPixel(px[i * 4], ph, ps, pl) && ps <= 0.95) skinMask[i] = 1;
    }
    const face = maskBlobs(skinMask, w, h).sort((a, b) => b.n - a.n)[0];
    if (!face) {
      rememberTint(key, img);
      return img;
    }
    const fw = face.x1 - face.x0 + 1;
    const fh = face.y1 - face.y0 + 1;
    const faceCx = (face.x0 + face.x1) / 2;
    // The staff hero has a bob that hangs beside the face; the sword hero has short hair.
    const longSides = cls === 'staff';
    const headX0 = Math.max(0, Math.floor(face.x0 - fw * (longSides ? 0.85 : 0.75)));
    const headX1 = Math.min(w - 1, Math.ceil(face.x1 + fw * (longSides ? 0.95 : 0.85)));
    const headY0 = Math.max(0, Math.floor(face.y0 - fh * 2.2));
    const headY1 = Math.min(h - 1, Math.ceil(face.y1 + fh * (longSides ? 0.8 : 0.25)));
    // Face box edges and bands used by the pixel rules below.
    const faceL = face.x0 - 1;
    const faceR = face.x1 + 1;
    const faceT = face.y0 - 1;
    const faceB = face.y1 + 1;
    const centerL = face.x0 + fw * 0.12;
    const centerR = face.x1 - fw * 0.12;
    const centerT = face.y0 + fh * 0.08;
    const mouthT = face.y0 + fh * 0.42;
    const mouthL = face.x0 + fw * 0.16;
    const mouthR = face.x1 - fw * 0.16;
    const rimX = Math.ceil(fw * RIM_SIDE);
    const rimB = Math.ceil(fh * RIM_BOTTOM);
    const chinT = face.y1 + fh * 0.25;
    const chinL = face.x0 - fw * 0.05;
    const chinR = face.x1 + fw * 0.05;
    const shoulderY = face.y1 + fh * 0.15;

    // Two-pixel halo around the face patch: cheek, ear and chin shading next to lit skin.
    const nearFace = new Uint8Array(count);
    for (const p of face.pixels) {
      const fx = p % w;
      const fy = (p / w) | 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = fx + dx;
          const ny = fy + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) nearFace[ny * w + nx] = 1;
        }
      }
    }

    // Eyes: saturated iris patches in the band across the upper face. A strict mask finds clear
    // irises; a softer mask also catches a dimmer far iris, accepted only beside a clear iris on
    // the other side of the face centre, so cheek and temple pixels stay untouched.
    const bandY0 = Math.max(0, Math.floor(face.y0 + fh * 0.12));
    const bandY1 = Math.min(h - 1, Math.ceil(face.y0 + fh * 0.72));
    const bandX0 = Math.max(0, Math.floor(face.x0 + fw * 0.03));
    const bandX1 = Math.min(w - 1, Math.ceil(face.x1 - fw * 0.03));
    const eyeCand = new Uint8Array(count);
    const eyeStrict = new Uint8Array(count);
    for (let y = bandY0; y <= bandY1; y++) {
      for (let x = bandX0; x <= bandX1; x++) {
        const i = y * w + x;
        if (!isOpaque(i)) continue;
        const [ph, ps, pl] = hslAt(i);
        if (ph < 19 || ph > 46 || ps < 0.32 || pl < 0.18 || pl > 0.73) continue;
        eyeCand[i] = 1;
        if (ph >= 22 && ps >= 0.42 && pl >= 0.2 && pl <= 0.7) eyeStrict[i] = 1;
      }
    }
    const irisBlobs: { b: MaskBlob; cx: number; cy: number; strong: boolean }[] = [];
    for (const b of maskBlobs(eyeCand, w, h)) {
      const cx = (b.x0 + b.x1) / 2;
      if (b.n < 4 || Math.abs(cx - faceCx) < fw * 0.08 || b.y0 > face.y0 + fh * 0.62) continue;
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let strict = 0;
      for (const p of b.pixels) {
        sr += px[p * 4];
        sg += px[p * 4 + 1];
        sb += px[p * 4 + 2];
        if (eyeStrict[p]) strict++;
      }
      if (strict < 5) {
        const [mh, ms, ml] = rgbToHsl(sr / b.n, sg / b.n, sb / b.n);
        if (mh > 46 || ms < 0.34 || ml > 0.7) continue;
      }
      irisBlobs.push({ b, cx, cy: (b.y0 + b.y1) / 2, strong: strict >= 5 });
    }
    const irises = irisBlobs.filter((e) => e.strong);
    for (const e of irisBlobs) {
      if (e.strong) continue;
      const paired = irises.some(
        (a) =>
          (a.cx - faceCx) * (e.cx - faceCx) < 0 &&
          Math.abs(e.cx - (2 * faceCx - a.cx)) <= fw * 0.25 &&
          Math.abs(e.cy - a.cy) <= fh * 0.2,
      );
      if (paired) irises.push(e);
    }
    const eyeMask = new Uint8Array(count);
    const eyeBoxes: MaskBox[] = [];
    const irisBoxes: MaskBox[] = [];
    for (const { b } of irises) {
      eyeBoxes.push({ x0: b.x0 - 2, y0: b.y0 - 2, x1: b.x1 + 2, y1: b.y1 + 2 });
      irisBoxes.push({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });
      for (const p of b.pixels) eyeMask[p] = 1;
    }
    const inEyeBox = (x: number, y: number): boolean => eyeBoxes.some((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);
    const inIrisBox = (x: number, y: number): boolean => irisBoxes.some((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);

    // Hands: small skin patches beside the body, outside the head box. Gold trim is more yellow
    // and cast glow lies farther out, so those keep their painted color.
    const handMask = new Uint8Array(count);
    if (doSkin) {
      const loose = new Uint8Array(count);
      for (let i = 0; i < count; i++) {
        if (!isOpaque(i)) continue;
        const [ph, ps, pl] = hslAt(i);
        if (isSkinPixel(px[i * 4], ph, ps, pl)) loose[i] = 1;
      }
      const hx0 = headX0 - fw * 0.35;
      const hx1 = headX1 + fw * 0.35;
      const hy1 = face.y1 + fh * 2;
      for (const b of maskBlobs(loose, w, h)) {
        if (b.n < 6 || b.n > 80) continue;
        if (b.x1 >= headX0 && b.x0 <= headX1 && b.y1 >= headY0 && b.y0 <= headY1) continue;
        if (b.x0 < hx0 || b.x1 > hx1 || b.y0 < face.y0 || b.y0 > hy1) continue;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        for (const p of b.pixels) {
          sr += px[p * 4];
          sg += px[p * 4 + 1];
          sb += px[p * 4 + 2];
        }
        const [mh, ms, ml] = rgbToHsl(sr / b.n, sg / b.n, sb / b.n);
        if (mh > 31 || ms > 0.92 || ml < 0.78 || ml > 0.92) continue;
        for (const p of b.pixels) handMask[p] = 1;
      }
    }

    // Color shifts derived from the painted defaults (chestnut, amber, fair).
    const hairDark = parseHex(hairColor.hairD) ?? [0, 0, 0];
    const hairMid = parseHex(hairColor.hair) ?? [0, 0, 0];
    const hairLight = parseHex(hairColor.hairL) ?? [0, 0, 0];
    const baseSkin = hexHsl(AVATAR_SKIN_TONES[0].color);
    const targetSkin = hexHsl(skinTone.color);
    const skinHue = hueDelta(targetSkin[0], baseSkin[0]);
    const skinSat = clamp(targetSkin[1] / Math.max(0.2, baseSkin[1]), 0.5, 1.4);
    const skinRatio = targetSkin[2] / Math.max(0.1, baseSkin[2]);
    // Lightness scales with the painted shading, so shadows stay soft on darker skin tones.
    const recolorSkin = (h: number, s: number, l: number): Rgb => shiftHsl(h, s, l, skinHue, skinSat, l * (skinRatio - 1));
    const baseEye = hexHsl(AVATAR_EYE_COLORS[0].color);
    const targetEye = hexHsl(eyeColor.color);
    const eyeHue = hueDelta(targetEye[0], baseEye[0]);
    const eyeSat = clamp(targetEye[1] / 0.65, 0.6, 1.4);
    const eyeLum = (targetEye[2] - baseEye[2]) * 0.6;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!isOpaque(i)) continue;
        const o = i * 4;
        const r = px[o];
        const b = px[o + 2];
        const [ph, ps, pl] = hslAt(i);
        let out: Rgb | null = null;
        if (doEye && eyeMask[i]) {
          out = shiftHsl(ph, ps, pl, eyeHue, eyeSat, eyeLum);
        } else if (handMask[i]) {
          out = recolorSkin(ph, ps, pl);
        } else if (x >= headX0 && x <= headX1 && y >= headY0 && y <= headY1) {
          const inFaceArea = x >= faceL && x <= faceR && y >= faceT && y <= faceB;
          // The middle of the face keeps its painted eyes and brows; only the outer rim of the
          // face box (fringe and side locks) can take the hair color.
          const inFaceCenter = x > centerL && x < centerR && y > centerT && y <= face.y1;
          const inEye = inEyeBox(x, y);
          // The face rim band covers the outer cheek, ear and chin band around the lit skin patch
          // where the painted fair shading blends into the outline.
          const onRim =
            x >= face.x0 - rimX && x <= face.x1 + rimX && y >= face.y0 - 1 && y <= face.y1 + rimB;
          // The iris box stays untouched; the eye box margin still takes skin tones so no fair
          // patches stay beside the eyes, while cream sclera and lashes keep their painted color.
          // In the face box every light warm pixel is skin; beside it, only bright or pink pixels
          // are skin, so orange hair highlights keep the hair palette. Darker shadow tones in the
          // face middle or next to lit face skin are skin too.
          const skin =
            !inIrisBox(x, y) &&
            (inEye
              ? isSkinShadow(r, ph, ps, pl, 5, 34)
              : (inFaceArea && isSkinPixel(r, ph, ps, pl)) ||
                isSkinTone(r, ph, ps, pl) ||
                ((inFaceCenter || nearFace[i] === 1) && isSkinShadow(r, ph, ps, pl)) ||
                (onRim && !inFaceCenter && isSkinRim(r, b, ph, ps, pl, y <= face.y1)));
          if (skin) {
            // Skin pixels never take the hair color, even when the skin tone stays fair.
            if (doSkin) out = recolorSkin(ph, ps, pl);
          } else if (
            !inEye &&
            doHair &&
            !inFaceCenter &&
            (isHairColor(ph, ps, pl) ||
              // Dark red-brown line art inside the hair, above the shoulders only so red capes stay red.
              (ph < 8 && ps >= 0.25 && ps <= 0.75 && pl >= 0.1 && pl <= 0.5 && y < shoulderY))
          ) {
            // Skip the nose and mouth area inside the face, and on the staff hero the collar clasp
            // under the chin, so only hair changes color in those spots.
            const lowerFace = y >= mouthT && x >= mouthL && x <= mouthR;
            const underChin = longSides && y > chinT && x >= chinL && x <= chinR;
            if (!lowerFace && !underChin) out = hairTone(pl, hairDark, hairMid, hairLight);
          }
        }
        if (out) {
          px[o] = out[0];
          px[o + 1] = out[1];
          px[o + 2] = out[2];
        }
      }
    }
    g.putImageData(data, 0, 0);
    rememberTint(key, cv);
    return cv;
  } catch {
    // Tainted canvas or no 2D context: keep the painted colors.
    rememberTint(key, img);
    return img;
  }
}
