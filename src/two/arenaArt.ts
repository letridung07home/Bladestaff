import { darken, lighten, mixHex, type Theme2D } from './theme2d';

type Ctx = CanvasRenderingContext2D;

export interface ArenaGeom {
  cx: number;
  /** Unit scale for sprites, rings and effects. */
  s: number;
  horizon: number;
  /** Feet band on the courtyard floor (screen px), used as the fan-out limit. */
  floorTop: number;
  floorBottom: number;
  /** Half-width of the lane band at the back/front rows and at the middle row. */
  topHalf: number;
  botHalf: number;
  midHalf: number;
  /** 1 = elliptical courtyard arc, 0 = straight trapezoid (code-drawn fallback). */
  arc: number;
  /** Screen y of the first and last lane centre. */
  laneTop: number;
  laneBottom: number;
  perspTop: number;
  perspBot: number;
}

/** Pixel size of the painted arena images in public/art/arena-*.webp. */
export const ARENA_ART_W = 880;
export const ARENA_ART_H = 1184;

interface PaintedFloor {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** Standing area on each painted courtyard, in arena image pixels. */
export const ARENA_FLOORS: Record<string, PaintedFloor> = {
  verdantglade: { cx: 440, cy: 835, rx: 330, ry: 170 },
  cinder: { cx: 440, cy: 800, rx: 245, ry: 135 },
  aqualis: { cx: 440, cy: 808, rx: 188, ry: 132 },
  loong: { cx: 445, cy: 880, rx: 285, ry: 150 },
};

/** Share of the painted floor radius used by the five grid lanes. */
export const LANE_SPREAD = 0.72;
/** Share of the lane width used by the eight grid columns; the rest holds fan-out. */
export const LANE_FILL = 0.94;
/** Image scale on a 390 x 844 battle canvas, used as the sprite scale reference. */
const UNIT_SCALE_REF = 0.727;

export interface ArenaImageRect {
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
}

/** Space kept clear at the top and bottom of the battle canvas for the HUD. */
export interface ArenaHudSafe {
  top: number;
  bottom: number;
}

/** Default HUD clearance when no bars are measured yet (117px top bar, 101px bottom deck plus margins). */
const DEFAULT_HUD: ArenaHudSafe = { top: 128, bottom: 110 };

/** Cover-fit rectangle of the arena painting on a w x h canvas. */
export function arenaImageRect(w: number, h: number): ArenaImageRect {
  const scale = Math.max(w / ARENA_ART_W, h / ARENA_ART_H) * 1.02;
  const dw = ARENA_ART_W * scale;
  const dh = ARENA_ART_H * scale;
  return { x: (w - dw) / 2, y: (h - dh) / 2, w: dw, h: dh, scale };
}

/**
 * Cover-fit rect for the painting, sized and moved so the painted floor rows sit inside the
 * HUD-safe play area. If the floor sits low in the image, the painting zooms just enough that its
 * front row clears the bottom HUD; then it slides within its vertical slack to centre the floor.
 */
export function arenaPaintedRect(w: number, h: number, regionId: string, hud: ArenaHudSafe = DEFAULT_HUD): ArenaImageRect {
  const floor = ARENA_FLOORS[regionId] ?? ARENA_FLOORS.verdantglade;
  const base = Math.max(w / ARENA_ART_W, h / ARENA_ART_H) * 1.02;
  const imgBottom = floor.cy + floor.ry * LANE_SPREAD;
  // Smallest scale that keeps the front row above the bottom HUD when the image bottom is on screen.
  const floorScale = Math.min(hud.bottom / Math.max(1, ARENA_ART_H - imgBottom), base * 1.6);
  const scale = Math.max(base, floorScale);
  const dw = ARENA_ART_W * scale;
  const dh = ARENA_ART_H * scale;
  const rect: ArenaImageRect = { x: (w - dw) / 2, y: (h - dh) / 2, w: dw, h: dh, scale };
  const slack = dh - h;
  if (slack > 0.5) {
    const targetCenter = (hud.top + (h - hud.bottom)) / 2;
    const wantY = targetCenter - floor.cy * scale;
    rect.y = Math.max(-slack, Math.min(0, wantY));
  }
  return rect;
}

/** Sprite scale that follows the painted courtyard: 0.76 on short phones, 1.14 on tall ones. */
function unitScaleFor(scale: number): number {
  return Math.max(0.76, Math.min(scale / UNIT_SCALE_REF, 1.14));
}

/** Feet geometry mapped from the painted courtyard in the region arena image. */
export function arenaPaintedGeom(w: number, h: number, regionId: string, hud: ArenaHudSafe = DEFAULT_HUD): ArenaGeom {
  const floor = ARENA_FLOORS[regionId] ?? ARENA_FLOORS.verdantglade;
  const rect = arenaPaintedRect(w, h, regionId, hud);
  const s = unitScaleFor(rect.scale);
  const cx = rect.x + floor.cx * rect.scale;
  const rx = floor.rx * rect.scale;
  // Rows stay inside the painted ellipse and clear of the top and bottom HUD.
  const safeTop = hud.top;
  const safeBottom = h - hud.bottom;
  const laneHalf = floor.ry * LANE_SPREAD;
  let top = rect.y + (floor.cy - laneHalf) * rect.scale;
  let bottom = rect.y + (floor.cy + laneHalf) * rect.scale;
  // Slide the band inside the safe area while there is room; a very short canvas squeezes it.
  if (bottom > safeBottom) {
    const shift = Math.min(bottom - safeBottom, Math.max(0, top - safeTop));
    top -= shift;
    bottom -= shift;
  }
  if (top < safeTop) top = safeTop;
  if (bottom > safeBottom) bottom = safeBottom;
  if (bottom < top + 8) bottom = top + 8;
  // 44*s leaves room for the sprite body beside the screen edge; the 0.9 cap keeps the back and
  // front rows narrower than the middle row so they never touch the screen edges.
  const edge = 44 * s;
  const midHalf = Math.max(24, Math.min(rx, w * 0.5 - edge));
  const endHalf = Math.min(rx * Math.sqrt(1 - LANE_SPREAD * LANE_SPREAD), midHalf * 0.9);
  return {
    cx,
    s,
    horizon: h * 0.34,
    floorTop: top,
    floorBottom: bottom,
    topHalf: endHalf,
    botHalf: endHalf,
    midHalf,
    arc: 1,
    laneTop: top,
    laneBottom: bottom,
    perspTop: 0.86,
    perspBot: 1.11,
  };
}

/** Half-width of the lane band at a fractional row (-1 = back lane, 1 = front lane). */
export function laneHalfAt(g: ArenaGeom, q: number): number {
  const end = g.topHalf + (g.botHalf - g.topHalf) * ((q + 1) * 0.5);
  return end + (g.midHalf - end) * g.arc * Math.sqrt(Math.max(0, 1 - q * q));
}

/** Code-drawn fallback courtyard geometry, used when a region painting cannot load. */
export function arenaGeom(w: number, h: number): ArenaGeom {
  const s = unitScaleFor(arenaImageRect(w, h).scale);
  const floorTop = h * 0.5;
  // Leave room under the front row for its nameplates above the bottom HUD deck.
  const floorBottom = Math.max(floorTop + 64, Math.min(h * 0.87, h - 124));
  const topHalf = w * 0.33;
  const botHalf = w * 0.452;
  return {
    cx: w / 2,
    s,
    horizon: h * 0.34,
    floorTop,
    floorBottom,
    topHalf,
    botHalf,
    midHalf: (topHalf + botHalf) / 2,
    arc: 0,
    laneTop: floorTop + (floorBottom - floorTop) * 0.07,
    laneBottom: floorTop + (floorBottom - floorTop) * 0.93,
    perspTop: 0.86,
    perspBot: 1.11,
  };
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function cloud(ctx: Ctx, x: number, y: number, s: number, color: string, shade: string, alpha = 0.7): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.ellipse(0, 8, 58, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  for (const [px, py, r] of [[-36, 2, 18], [-12, -10, 24], [16, -14, 26], [42, -2, 20], [6, 6, 26]] as [number, number, number][]) {
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Sky, region skyline, ground apron, back wall and grand pillars. */
export function drawArenaBackdrop(ctx: Ctx, w: number, h: number, th: Theme2D, regionId: string, t: number): void {
  const g = arenaGeom(w, h);
  const { cx, s, horizon, floorTop, topHalf } = g;
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 30);
  sky.addColorStop(0, th.arenaSky[0]);
  sky.addColorStop(0.62, th.arenaSky[1]);
  sky.addColorStop(1, th.arenaSky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sun glow.
  const sg = ctx.createRadialGradient(w * 0.72, horizon * 0.42, 4, w * 0.72, horizon * 0.42, w * 0.62);
  sg.addColorStop(0, 'rgba(255,250,220,0.72)');
  sg.addColorStop(0.45, 'rgba(255,244,200,0.22)');
  sg.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, w, horizon + 40);

  // Clouds.
  cloud(ctx, w * 0.16 + Math.sin(t * 0.12) * 8, horizon * 0.36, 0.9 * s, th.cloud, th.cloudShade, 0.72);
  cloud(ctx, w * 0.84 + Math.cos(t * 0.1) * 8, horizon * 0.28, 1.05 * s, th.cloud, th.cloudShade, 0.62);
  cloud(ctx, w * 0.5, horizon * 0.18, 0.68 * s, th.cloud, th.cloudShade, 0.5);

  // Region skyline behind the arena.
  drawArenaSkyline(ctx, w, h, th, regionId, t);

  // Ground apron.
  const apron = ctx.createLinearGradient(0, horizon, 0, h);
  if (regionId === 'cinder') {
    apron.addColorStop(0, '#8e493a');
    apron.addColorStop(1, '#4d2a2c');
  } else if (regionId === 'aqualis') {
    apron.addColorStop(0, '#3a6eac');
    apron.addColorStop(1, '#244a86');
  } else if (regionId === 'loong') {
    apron.addColorStop(0, '#f0d9a8');
    apron.addColorStop(1, '#cfa974');
  } else {
    apron.addColorStop(0, th.grass[1]);
    apron.addColorStop(1, th.grass[2]);
  }
  ctx.fillStyle = apron;
  ctx.fillRect(0, horizon, w, h - horizon);

  // Apron decoration blobs.
  ctx.save();
  if (regionId === 'aqualis') {
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = `rgba(190,240,255,${0.3 + Math.sin(t * 1.2 + i) * 0.12})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(w * (0.1 + i * 0.2), horizon + 46 + (i % 2) * 44, 34, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (regionId === 'loong') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(255,250,232,${0.5 + Math.sin(t * 0.8 + i) * 0.12})`;
      ctx.beginPath();
      ctx.arc(w * (0.08 + i * 0.22) + Math.sin(t * 0.3 + i) * 8, horizon + 52 + (i % 2) * 56, 36 + (i % 3) * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (regionId === 'verdantglade') {
    ctx.fillStyle = 'rgba(255,255,240,0.22)';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.ellipse(w * (0.05 + i * 0.135), horizon + 60 + (i % 3) * 40, 40, 16, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(255,180,90,0.24)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(i % 2 === 0 ? w * 0.05 : w * 0.95, horizon + 60 + i * 38, 50, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Back wall base.
  const wallH = 30 * s;
  const wallTop = floorTop - wallH;
  const wallG = ctx.createLinearGradient(0, wallTop, 0, floorTop + 4);
  wallG.addColorStop(0, lighten(th.arenaEdge[0], 0.18));
  wallG.addColorStop(1, th.arenaEdge[0]);
  ctx.fillStyle = wallG;
  ctx.fillRect(cx - topHalf - 22 * s, wallTop, topHalf * 2 + 44 * s, wallH + 8);
  ctx.strokeStyle = 'rgba(44,44,76,0.45)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(cx - topHalf - 22 * s, wallTop, topHalf * 2 + 44 * s, wallH + 8);
  // Wall blocks.
  ctx.strokeStyle = 'rgba(52,54,90,0.22)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 9; i++) {
    const bx = cx - topHalf - 22 * s + ((topHalf * 2 + 44 * s) * i) / 9;
    ctx.beginPath();
    ctx.moveTo(bx, wallTop + 3);
    ctx.lineTo(bx, floorTop + 4);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - topHalf - 22 * s, wallTop + wallH * 0.52);
  ctx.lineTo(cx + topHalf + 22 * s, wallTop + wallH * 0.52);
  ctx.stroke();
  // Crenellation blocks on the wall.
  for (let i = 0; i < 12; i++) {
    const bx = cx - topHalf - 16 * s + i * ((topHalf * 2 + 32 * s) / 11.4);
    ctx.fillStyle = lighten(th.arenaEdge[0], 0.12);
    rr(ctx, bx, wallTop - 8 * s, 16 * s, 10 * s, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(44,44,76,0.4)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Grand pillars framing the arena.
  for (const sx of [-1, 1]) {
    const px = cx + sx * (topHalf + 16 * s);
    const pw = 25 * s;
    const pillarTop = floorTop - 150 * s;
    const base = floorTop + 14 * s;
    const pg = ctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
    pg.addColorStop(0, lighten(th.arenaFrame, 0.1));
    pg.addColorStop(0.5, th.arenaFrame);
    pg.addColorStop(1, darken(th.arenaFrame, 0.18));
    ctx.fillStyle = pg;
    ctx.strokeStyle = 'rgba(40,42,74,0.62)';
    ctx.lineWidth = 2.6;
    rr(ctx, px - pw / 2, pillarTop, pw, base - pillarTop, 4);
    ctx.fill();
    ctx.stroke();
    // Base and capital.
    rr(ctx, px - pw * 0.72, base - 14 * s, pw * 1.44, 18 * s, 4);
    ctx.fillStyle = th.arenaEdge[0];
    ctx.fill();
    ctx.stroke();
    rr(ctx, px - pw * 0.7, pillarTop - 10 * s, pw * 1.4, 14 * s, 4);
    ctx.fillStyle = lighten(th.arenaEdge[0], 0.14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = th.arenaEdge[0];
    rr(ctx, px - pw * 0.58, pillarTop - 26 * s, pw * 1.16, 18 * s, 5);
    ctx.fill();
    ctx.stroke();
    // Fluting.
    ctx.strokeStyle = 'rgba(60,62,100,0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - pw * 0.18, pillarTop + 10 * s);
    ctx.lineTo(px - pw * 0.18, base - 18 * s);
    ctx.moveTo(px + pw * 0.18, pillarTop + 10 * s);
    ctx.lineTo(px + pw * 0.18, base - 18 * s);
    ctx.stroke();
    // Hanging banner.
    const bw = 26 * s;
    const bh = 60 * s;
    const bx = px - sx * (pw * 0.5 + bw * 0.45);
    const by = pillarTop + 14 * s;
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2, by);
    ctx.lineTo(bx + bw / 2, by);
    ctx.lineTo(bx + bw / 2, by + bh - 12 * s);
    ctx.lineTo(bx, by + bh);
    ctx.lineTo(bx - bw / 2, by + bh - 12 * s);
    ctx.closePath();
    const bg = ctx.createLinearGradient(0, by, 0, by + bh);
    bg.addColorStop(0, th.arenaBanner[0]);
    bg.addColorStop(1, darken(th.arenaBanner[0], 0.2));
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,40,70,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = th.arenaBanner[1];
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2 + 3, by + 5 * s);
    ctx.lineTo(bx + bw / 2 - 3, by + 5 * s);
    ctx.stroke();
    // Emblem on banner.
    ctx.fillStyle = th.arenaBanner[1];
    ctx.beginPath();
    ctx.arc(bx, by + bh * 0.42, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central region centrepiece behind the wall.
  drawCentrepiece(ctx, th, regionId, t, g);

  // Warm sunbeams slanting from the upper right.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const bx = w * (0.56 + i * 0.11);
    const bw = 24 + i * 10;
    const g2 = ctx.createLinearGradient(0, 0, 0, floorTop + 60);
    g2.addColorStop(0, `rgba(255, 246, 205, ${0.15 - i * 0.025})`);
    g2.addColorStop(1, 'rgba(255, 246, 205, 0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx + bw, 0);
    ctx.lineTo(bx - w * 0.2, floorTop + 60);
    ctx.lineTo(bx - w * 0.2 - bw * 1.8, floorTop + 60);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Soft haze over the horizon.
  const haze = ctx.createLinearGradient(0, horizon - 30, 0, floorTop + 8);
  haze.addColorStop(0, 'rgba(255,255,255,0)');
  haze.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  haze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon - 30, w, floorTop - horizon + 40);
}

function drawArenaSkyline(ctx: Ctx, w: number, h: number, th: Theme2D, regionId: string, t: number): void {
  const hz = h * 0.36;
  ctx.save();
  if (regionId === 'verdantglade') {
    // Leafy hill line.
    ctx.fillStyle = th.far[1];
    ctx.beginPath();
    ctx.moveTo(0, hz + 40);
    for (let x = 0; x <= w; x += 30) ctx.lineTo(x, hz - 22 + Math.sin(x * 0.02 + 1) * 16);
    ctx.lineTo(w, hz + 60);
    ctx.lineTo(0, hz + 60);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = th.far[0];
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc((i + 0.4) * (w / 6), hz - 10 - (i % 2) * 14, 34 + (i % 3) * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (regionId === 'cinder') {
    // Volcano ridge.
    ctx.fillStyle = th.far[0];
    ctx.beginPath();
    ctx.moveTo(0, hz + 60);
    ctx.lineTo(w * 0.16, hz - 78);
    ctx.lineTo(w * 0.23, hz - 56);
    ctx.lineTo(w * 0.3, hz - 86);
    ctx.lineTo(w * 0.46, hz + 10);
    ctx.lineTo(w * 0.64, hz - 30);
    ctx.lineTo(w * 0.82, hz - 74);
    ctx.lineTo(w, hz + 4);
    ctx.lineTo(w, hz + 70);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,160,80,0.35)';
    ctx.beginPath();
    ctx.arc(w * 0.26, hz - 70, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,100,0.8)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.26, hz - 72);
    ctx.lineTo(w * 0.22, hz - 34);
    ctx.lineTo(w * 0.27, hz - 6);
    ctx.stroke();
  } else if (regionId === 'aqualis') {
    // Moon and rolling sea line.
    const mx = w * 0.24;
    const my = h * 0.15;
    const mg = ctx.createRadialGradient(mx, my, 6, mx, my, 86);
    mg.addColorStop(0, 'rgba(255,252,236,0.95)');
    mg.addColorStop(0.62, 'rgba(220,240,255,0.5)');
    mg.addColorStop(1, 'rgba(220,240,255,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,252,238,0.92)';
    ctx.beginPath();
    ctx.arc(mx, my, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = th.far[0];
    ctx.beginPath();
    ctx.moveTo(0, hz + 60);
    for (let x = 0; x <= w; x += 26) ctx.lineTo(x, hz - 6 + Math.sin(x * 0.03) * 12);
    ctx.lineTo(w, hz + 60);
    ctx.closePath();
    ctx.fill();
  } else {
    // Golden cloud banks and floating peaks.
    ctx.fillStyle = th.far[1];
    ctx.beginPath();
    ctx.moveTo(0, hz + 60);
    ctx.lineTo(w * 0.12, hz - 34);
    ctx.lineTo(w * 0.22, hz - 10);
    ctx.lineTo(w * 0.36, hz - 56);
    ctx.lineTo(w * 0.5, hz + 6);
    ctx.lineTo(w * 0.7, hz - 26);
    ctx.lineTo(w * 0.86, hz - 66);
    ctx.lineTo(w, hz - 8);
    ctx.lineTo(w, hz + 60);
    ctx.closePath();
    ctx.fill();
    cloud(ctx, w * 0.12 + Math.sin(t * 0.2) * 4, hz + 26, 0.9, th.cloud, th.cloudShade, 0.9);
    cloud(ctx, w * 0.86, hz + 22, 1.0, th.cloud, th.cloudShade, 0.9);
  }
  ctx.restore();
}

function drawCentrepiece(ctx: Ctx, th: Theme2D, regionId: string, t: number, g: ArenaGeom): void {
  const { cx, s, horizon, floorTop } = g;
  const baseY = floorTop - 8 * s;
  ctx.save();
  if (regionId === 'verdantglade') {
    const tx = cx;
    // Soft glow behind the canopy.
    const tg = ctx.createRadialGradient(tx, baseY - 150 * s, 10, tx, baseY - 150 * s, 180 * s);
    tg.addColorStop(0, 'rgba(255, 246, 200, 0.4)');
    tg.addColorStop(1, 'rgba(255, 246, 200, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(tx, baseY - 150 * s, 180 * s, 0, Math.PI * 2);
    ctx.fill();
    // Trunk with flared roots and a split branch.
    const trunkG = ctx.createLinearGradient(tx - 44 * s, 0, tx + 44 * s, 0);
    trunkG.addColorStop(0, '#b98454');
    trunkG.addColorStop(0.45, '#9a6a42');
    trunkG.addColorStop(1, '#70492f');
    ctx.fillStyle = trunkG;
    ctx.strokeStyle = 'rgba(52, 36, 34, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx - 54 * s, baseY + 2);
    ctx.bezierCurveTo(tx - 36 * s, baseY - 8 * s, tx - 30 * s, baseY - 26 * s, tx - 26 * s, baseY - 52 * s);
    ctx.bezierCurveTo(tx - 22 * s, baseY - 90 * s, tx - 34 * s, baseY - 130 * s, tx - 56 * s, baseY - 162 * s);
    ctx.lineTo(tx - 24 * s, baseY - 178 * s);
    ctx.bezierCurveTo(tx - 8 * s, baseY - 140 * s, tx - 4 * s, baseY - 96 * s, tx + 2 * s, baseY - 66 * s);
    ctx.bezierCurveTo(tx + 8 * s, baseY - 96 * s, tx + 20 * s, baseY - 136 * s, tx + 44 * s, baseY - 174 * s);
    ctx.lineTo(tx + 70 * s, baseY - 152 * s);
    ctx.bezierCurveTo(tx + 44 * s, baseY - 124 * s, tx + 28 * s, baseY - 86 * s, tx + 30 * s, baseY - 46 * s);
    ctx.bezierCurveTo(tx + 32 * s, baseY - 22 * s, tx + 42 * s, baseY - 6 * s, tx + 58 * s, baseY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bark lines and lit ridge.
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 226, 166, 0.55)';
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(tx - 10 * s, baseY - 12 * s);
    ctx.bezierCurveTo(tx - 4 * s, baseY - 54 * s, tx - 12 * s, baseY - 96 * s, tx - 26 * s, baseY - 132 * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(84, 54, 36, 0.5)';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(tx + 10 * s, baseY - 18 * s);
    ctx.bezierCurveTo(tx + 12 * s, baseY - 52 * s, tx + 8 * s, baseY - 82 * s, tx + 2 * s, baseY - 108 * s);
    ctx.moveTo(tx + 26 * s, baseY - 38 * s);
    ctx.bezierCurveTo(tx + 26 * s, baseY - 70 * s, tx + 34 * s, baseY - 104 * s, tx + 46 * s, baseY - 128 * s);
    ctx.stroke();
    // Small glowing knot on the trunk.
    ctx.fillStyle = 'rgba(255, 236, 168, 0.9)';
    ctx.beginPath();
    ctx.ellipse(tx - 4 * s, baseY - 58 * s, 5 * s, 7 * s, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Layered canopy: dark base, mid clusters, sunlit crowns.
    const clusters: [number, number, number, number][] = [
      [-120, -138, 40, 0], [-84, -170, 48, 0], [-36, -196, 54, 0], [20, -206, 56, 0], [72, -188, 50, 0], [114, -158, 44, 0], [136, -128, 34, 0], [-142, -112, 32, 0],
      [-96, -166, 34, 1], [-44, -190, 40, 2], [10, -198, 42, 2], [64, -180, 36, 1], [104, -150, 30, 1], [-2, -162, 42, 1], [-64, -146, 34, 1], [54, -138, 34, 1],
    ];
    for (let i = 0; i < clusters.length; i++) {
      const [bx, by, br, layer] = clusters[i];
      const px = tx + bx * s;
      const py = baseY + by * s + Math.sin(t * 0.9 + i) * 1.8;
      const col = layer === 0 ? th.foliage[0] : layer === 1 ? th.foliage[1] : th.foliage[2];
      const rg = ctx.createRadialGradient(px - br * 0.32 * s, py - br * 0.36 * s, 2, px, py, br * s);
      rg.addColorStop(0, lighten(col, 0.22));
      rg.addColorStop(0.62, col);
      rg.addColorStop(1, darken(col, 0.2));
      ctx.fillStyle = rg;
      ctx.strokeStyle = 'rgba(36, 84, 66, 0.62)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(px, py, br * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Leaf sprigs on the silhouette.
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI * 0.92 + (i / 11) * Math.PI * 0.84;
      const rr = (1 + (i % 2) * 0.06) * (118 + (i % 3) * 12) * s;
      const px = tx + Math.cos(a) * rr * 1.14;
      const py = baseY - 150 * s + Math.sin(a) * rr * 0.62;
      ctx.fillStyle = i % 3 === 0 ? th.foliage[2] : th.foliage[1];
      ctx.strokeStyle = 'rgba(36, 84, 66, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, 13 * s, 7 * s, a + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Blossoms, fireflies and hanging lanterns.
    for (let i = 0; i < 10; i++) {
      const fx = tx + Math.sin(i * 2.3 + 0.4) * 118 * s;
      const fy = baseY - (152 + ((i * 37) % 52)) * s + Math.sin(t * 1.4 + i) * 3;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 214, 228, 0.95)' : 'rgba(255, 244, 176, 0.95)';
      ctx.beginPath();
      ctx.arc(fx, fy, (3.4 + (i % 2) * 1.2) * s, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [lx, ly, col] of [[-78, -112, '#ffe08a'], [64, -118, '#ffd36b'], [-18, -104, '#fff0b8']] as [number, number, string][]) {
      const ax = tx + lx * s;
      const ay = baseY + ly * s;
      const sway = Math.sin(t * 1.5 + lx) * 3 * s;
      ctx.strokeStyle = 'rgba(92, 66, 40, 0.75)';
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.moveTo(ax, ay - 14 * s);
      ctx.lineTo(ax + sway, ay);
      ctx.stroke();
      const lg = ctx.createRadialGradient(ax + sway, ay + 7 * s, 1, ax + sway, ay + 7 * s, 24 * s);
      lg.addColorStop(0, 'rgba(255, 232, 150, 0.72)');
      lg.addColorStop(1, 'rgba(255, 232, 150, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(ax + sway, ay + 7 * s, 24 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(84, 56, 30, 0.8)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(ax + sway, ay + 7 * s, 6 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Grass tufts and tiny flowers along the wall top.
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const gx = tx + sx * (58 + i * 22) * s;
        const gy = baseY - 8 * s + (i % 2) * 2 * s;
        ctx.strokeStyle = '#4ea35c';
        ctx.lineWidth = 2.4 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + (i % 2 ? 3 : -3) * s, gy - 9 * s, gx + (i % 2 ? 7 : -7) * s, gy - 13 * s);
        ctx.stroke();
        if (i % 2 === 0) {
          ctx.fillStyle = i === 0 ? '#ffd36b' : '#ff9ecb';
          ctx.beginPath();
          ctx.arc(gx + sx * 2 * s, gy - 15 * s, 3.4 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (regionId === 'cinder') {
    // Fortburg gate with fiery arch.
    ctx.fillStyle = '#58323a';
    ctx.strokeStyle = 'rgba(32,20,34,0.7)';
    ctx.lineWidth = 3;
    rr(ctx, cx - 72 * s, baseY - 114 * s, 46 * s, 114 * s, 4);
    ctx.fill();
    ctx.stroke();
    rr(ctx, cx + 26 * s, baseY - 114 * s, 46 * s, 114 * s, 4);
    ctx.fill();
    ctx.stroke();
    rr(ctx, cx - 36 * s, baseY - 138 * s, 72 * s, 138 * s, 4);
    ctx.fill();
    ctx.stroke();
    // Roofs.
    for (const [tx, ty, tw] of [[-72, -114, 46], [26, -114, 46], [-36, -138, 72]] as [number, number, number][]) {
      ctx.beginPath();
      ctx.moveTo(cx + (tx - 8) * s, baseY + ty * s);
      ctx.lineTo(cx + (tx + tw / 2) * s, baseY + (ty - 34) * s);
      ctx.lineTo(cx + (tx + tw + 8) * s, baseY + ty * s);
      ctx.closePath();
      ctx.fillStyle = '#492f60';
      ctx.fill();
      ctx.stroke();
    }
    // Glowing gate.
    const gx = cx;
    const gy = baseY - 40 * s;
    const gg = ctx.createRadialGradient(gx, gy, 4, gx, gy, 62 * s);
    gg.addColorStop(0, 'rgba(255,224,130,0.95)');
    gg.addColorStop(0.45, 'rgba(255,130,50,0.55)');
    gg.addColorStop(1, 'rgba(255,130,50,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(gx, gy, 62 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a202a';
    ctx.beginPath();
    ctx.moveTo(cx - 20 * s, baseY);
    ctx.lineTo(cx - 20 * s, baseY - 30 * s);
    ctx.quadraticCurveTo(cx, baseY - 54 * s, cx + 20 * s, baseY - 30 * s);
    ctx.lineTo(cx + 20 * s, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(cx - 11 * s, baseY);
    ctx.lineTo(cx - 11 * s, baseY - 24 * s);
    ctx.quadraticCurveTo(cx, baseY - 36 * s, cx + 11 * s, baseY - 24 * s);
    ctx.lineTo(cx + 11 * s, baseY);
    ctx.closePath();
    ctx.fill();
    // Glow windows.
    ctx.fillStyle = 'rgba(255,214,120,0.92)';
    for (const [wx, wy] of [[-57, -82], [47, -82], [-8, -112], [6, -112]] as [number, number][]) {
      rr(ctx, cx + wx * s, baseY + wy * s, 7 * s, 12 * s, 3);
      ctx.fill();
    }
    // Hanging banners.
    for (const sx of [-1, 1]) {
      const bx = cx + sx * 52 * s;
      ctx.fillStyle = '#6a3fb0';
      ctx.beginPath();
      ctx.moveTo(bx - 8 * s, baseY - 94 * s);
      ctx.lineTo(bx + 8 * s, baseY - 94 * s);
      ctx.lineTo(bx + 8 * s, baseY - 62 * s);
      ctx.lineTo(bx, baseY - 70 * s);
      ctx.lineTo(bx - 8 * s, baseY - 62 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (regionId === 'aqualis') {
    // Great vermilion torii gate.
    ctx.strokeStyle = 'rgba(40,34,66,0.7)';
    ctx.lineWidth = 3;
    const red = ctx.createLinearGradient(cx - 96 * s, 0, cx + 96 * s, 0);
    red.addColorStop(0, '#ff8270');
    red.addColorStop(0.5, '#e85349');
    red.addColorStop(1, '#b7363a');
    for (const sx of [-1, 1]) {
      ctx.fillStyle = red;
      rr(ctx, cx + sx * 58 * s - 11 * s, baseY - 154 * s, 22 * s, 154 * s, 5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = red;
    rr(ctx, cx - 84 * s, baseY - 118 * s, 168 * s, 15 * s, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#39406a';
    ctx.beginPath();
    ctx.moveTo(cx - 116 * s, baseY - 170 * s);
    ctx.quadraticCurveTo(cx, baseY - 146 * s, cx + 116 * s, baseY - 170 * s);
    ctx.lineTo(cx + 108 * s, baseY - 152 * s);
    ctx.quadraticCurveTo(cx, baseY - 130 * s, cx - 108 * s, baseY - 152 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = red;
    ctx.beginPath();
    ctx.moveTo(cx - 106 * s, baseY - 156 * s);
    ctx.quadraticCurveTo(cx, baseY - 133 * s, cx + 106 * s, baseY - 156 * s);
    ctx.lineTo(cx + 100 * s, baseY - 139 * s);
    ctx.quadraticCurveTo(cx, baseY - 116 * s, cx - 100 * s, baseY - 139 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Plaque + lanterns.
    ctx.fillStyle = '#ffe08a';
    rr(ctx, cx - 12 * s, baseY - 148 * s, 24 * s, 22 * s, 4);
    ctx.fill();
    ctx.stroke();
    for (const lx of [-58, 58]) {
      const ly = baseY - 84 * s + Math.sin(t * 1.8 + lx) * 3 * s;
      const lg = ctx.createRadialGradient(cx + lx * s, ly, 2, cx + lx * s, ly, 25 * s);
      lg.addColorStop(0, 'rgba(255,224,140,0.7)');
      lg.addColorStop(1, 'rgba(255,224,140,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(cx + lx * s, ly, 25 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd36b';
      ctx.beginPath();
      ctx.ellipse(cx + lx * s, ly, 8 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Bronze jade arch with a coiling dragon.
    const halo = ctx.createRadialGradient(cx, baseY - 104 * s, 6, cx, baseY - 104 * s, 130 * s);
    halo.addColorStop(0, 'rgba(255,232,170,0.55)');
    halo.addColorStop(1, 'rgba(255,232,170,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, baseY - 104 * s, 130 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,48,0.85)';
    ctx.lineWidth = 10 * s;
    ctx.beginPath();
    ctx.arc(cx, baseY - 98 * s, 76 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd889';
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.arc(cx, baseY - 98 * s, 76 * s, 0, Math.PI * 2);
    ctx.stroke();
    // Jpuran-style pillars.
    for (const sx of [-1, 1]) {
      const px = cx + sx * 96 * s;
      const pg = ctx.createLinearGradient(px - 12 * s, 0, px + 12 * s, 0);
      pg.addColorStop(0, '#f0cd82');
      pg.addColorStop(0.5, '#b88c4e');
      pg.addColorStop(1, '#79572f');
      ctx.fillStyle = pg;
      ctx.strokeStyle = 'rgba(46,34,44,0.8)';
      ctx.lineWidth = 2.6;
      rr(ctx, px - 11 * s, baseY - 112 * s, 22 * s, 112 * s, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5fd6ae';
      ctx.fillRect(px - 12 * s, baseY - 78 * s, 24 * s, 7 * s);
    }
    // Dragon body coil.
    const body = (): void => {
      ctx.beginPath();
      ctx.moveTo(cx - 88 * s, baseY - 16 * s);
      ctx.bezierCurveTo(cx - 128 * s, baseY - 88 * s, cx - 62 * s, baseY - 170 * s, cx + 2 * s, baseY - 152 * s);
      ctx.bezierCurveTo(cx + 48 * s, baseY - 138 * s, cx + 68 * s, baseY - 190 * s, cx + 100 * s, baseY - 150 * s);
      ctx.bezierCurveTo(cx + 116 * s, baseY - 128 * s, cx + 96 * s, baseY - 92 * s, cx + 62 * s, baseY - 98 * s);
    };
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(42,42,60,0.85)';
    ctx.lineWidth = 22 * s;
    body();
    ctx.stroke();
    const bg = ctx.createLinearGradient(cx - 100 * s, baseY - 180 * s, cx + 80 * s, baseY - 60 * s);
    bg.addColorStop(0, '#ffe6a2');
    bg.addColorStop(0.5, '#d9a552');
    bg.addColorStop(1, '#2f9a7c');
    ctx.strokeStyle = bg;
    ctx.lineWidth = 16 * s;
    body();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,242,205,0.65)';
    ctx.lineWidth = 2.5 * s;
    ctx.setLineDash([5 * s, 8 * s]);
    body();
    ctx.stroke();
    ctx.setLineDash([]);
    // Dragon head.
    ctx.save();
    ctx.translate(cx + 66 * s, baseY - 98 * s);
    ctx.rotate(0.32);
    ctx.fillStyle = '#ffe7a6';
    ctx.strokeStyle = 'rgba(42,42,60,0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-6 * s, -12 * s);
    ctx.quadraticCurveTo(0, -32 * s, 16 * s, -36 * s);
    ctx.quadraticCurveTo(8 * s, -24 * s, 10 * s, -11 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 24 * s, 18 * s, 0, 0, Math.PI * 2);
    const hg = ctx.createLinearGradient(0, -18 * s, 0, 18 * s);
    hg.addColorStop(0, '#ffe6a0');
    hg.addColorStop(1, '#a37538');
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#223a3a';
    ctx.beginPath();
    ctx.arc(8 * s, -4 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(130,255,214,${0.85 + Math.sin(t * 3) * 0.15})`;
    ctx.beginPath();
    ctx.arc(8 * s, -4 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(7 * s, -5 * s, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    void th;
  }
  ctx.restore();
  void horizon;
}

/** Perspective stone floor with a soft border and rune circle. */
function blossom(ctx: Ctx, x: number, y: number, r: number, petal: string, center: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = petal;
  ctx.strokeStyle = 'rgba(70, 54, 74, 0.4)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.58, r * 0.4, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function tuft(ctx: Ctx, x: number, y: number, s: number, col: string, petal: string, center: string, seed: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const lean = i * 3.4 * s + Math.sin(seed + i) * 1.6 * s;
    ctx.strokeStyle = i % 2 === 0 ? col : darken(col, 0.16);
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(x + i * 2.2 * s, y);
    ctx.quadraticCurveTo(x + lean * 0.5, y - 7 * s, x + lean, y - (11 + (i % 2 ? 3 : 0)) * s);
    ctx.stroke();
  }
  blossom(ctx, x + Math.sin(seed) * 4 * s, y - 12 * s, 4.2 * s, petal, center);
  ctx.restore();
}

function bush(ctx: Ctx, x: number, y: number, r: number, th: Theme2D): void {
  ctx.save();
  const blobs: [number, number, number][] = [[-r * 0.75, 0, r * 0.72], [r * 0.75, 0, r * 0.68], [0, -r * 0.45, r * 0.95], [-r * 0.3, -r * 0.15, r * 0.7], [r * 0.38, -r * 0.2, r * 0.66]];
  for (const [bx, by, br] of blobs) {
    ctx.fillStyle = th.foliage[0];
    ctx.strokeStyle = 'rgba(40, 70, 52, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(x + bx, y + by, br, br * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const [bx, by, br] of [[-r * 0.3, -r * 0.7, r * 0.55], [r * 0.25, -r * 0.62, r * 0.48], [-r * 0.85, -r * 0.18, r * 0.4]]) {
    ctx.fillStyle = th.foliage[1];
    ctx.beginPath();
    ctx.ellipse(x + bx, y + by, br, br * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = th.foliage[2];
  for (const [bx, by, br] of [[-r * 0.42, -r * 0.86, r * 0.26], [r * 0.12, -r * 0.8, r * 0.22], [r * 0.52, -r * 0.55, r * 0.18]]) {
    ctx.beginPath();
    ctx.ellipse(x + bx, y + by, br, br * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.7;
    ctx.fillStyle = i % 2 ? th.accent : '#fff7e6';
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.7, y - r * 0.3 + Math.sin(a) * r * 0.4, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawArenaFloor(ctx: Ctx, w: number, h: number, th: Theme2D, regionId: string, t: number): void {
  const g = arenaGeom(w, h);
  const { cx, floorTop, floorBottom, topHalf, botHalf, s } = g;

  const edge = (inset: number, extraY = 0): void => {
    const th0 = topHalf - inset * 2.4;
    const bh = botHalf - inset;
    ctx.beginPath();
    ctx.moveTo(cx - th0, floorTop - inset * 0.4 + extraY);
    ctx.lineTo(cx + th0, floorTop - inset * 0.4 + extraY);
    ctx.lineTo(cx + bh, floorBottom + inset * 0.6 + extraY);
    ctx.lineTo(cx - bh, floorBottom + inset * 0.6 + extraY);
    ctx.closePath();
  };

  // Drop shadow around the stage.
  ctx.save();
  ctx.fillStyle = 'rgba(16, 24, 58, 0.28)';
  edge(16, 12);
  ctx.fill();
  ctx.restore();

  // Stone rim.
  edge(-9);
  const rim = ctx.createLinearGradient(0, floorTop, 0, floorBottom);
  rim.addColorStop(0, lighten(th.arenaEdge[0], 0.22));
  rim.addColorStop(1, th.arenaEdge[1]);
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.strokeStyle = 'rgba(36, 38, 76, 0.7)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Floor surface.
  edge(0);
  const fg = ctx.createLinearGradient(0, floorTop, 0, floorBottom);
  fg.addColorStop(0, th.arenaFloor[0]);
  fg.addColorStop(0.55, th.arenaFloor[1]);
  fg.addColorStop(1, th.arenaFloor[2]);
  ctx.fillStyle = fg;
  ctx.fill();

  // Clip to floor for tiles + light.
  ctx.save();
  edge(0);
  ctx.clip();

  const rows = [0, 0.1, 0.22, 0.36, 0.52, 0.7, 0.87, 1];
  const cols = 10;
  const halfAt = (ty: number): number => topHalf + (botHalf - topHalf) * ty;
  const yAt = (ty: number): number => floorTop + (floorBottom - floorTop) * ty;
  const xAt = (fx: number, ty: number): number => cx + fx * halfAt(ty);
  const gap = 1.2 * s;
  for (let r = 0; r < rows.length - 1; r++) {
    const t0 = rows[r];
    const t1 = rows[r + 1];
    const stagger = r % 2 === 0 ? 0 : 0.5;
    for (let c = -1; c < cols; c++) {
      const f0 = ((c + stagger) / (cols / 2 - 0.5)) * 0.985;
      const f1 = ((c + 1 + stagger) / (cols / 2 - 0.5)) * 0.985;
      const a = { x: xAt(f0, t0), y: yAt(t0) };
      const b = { x: xAt(f1, t0), y: yAt(t0) };
      const c2 = { x: xAt(f1, t1), y: yAt(t1) };
      const d = { x: xAt(f0, t1), y: yAt(t1) };
      ctx.beginPath();
      ctx.moveTo(a.x + gap, a.y + gap);
      ctx.lineTo(b.x - gap, b.y + gap);
      ctx.lineTo(c2.x - gap, c2.y - gap);
      ctx.lineTo(d.x + gap, d.y - gap);
      ctx.closePath();
      const h = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
      const tone = h - Math.floor(h);
      ctx.fillStyle = mixHex((r + c) % 2 === 0 ? th.arenaTile[0] : th.arenaTile[1], '#ffffff', tone * 0.16);
      ctx.globalAlpha = 0.86;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(104, 90, 96, 0.3)';
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
      // Top-edge light.
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.moveTo(a.x + gap + 2, a.y + gap + 1);
      ctx.lineTo(b.x - gap - 2, b.y + gap + 1);
      ctx.stroke();
    }
  }

  // Warm light pool in the middle of the arena.
  const cxm = cx;
  const cym = floorTop + (floorBottom - floorTop) * 0.58;
  const pool = ctx.createRadialGradient(cxm, cym, 10, cxm, cym, w * 0.46);
  pool.addColorStop(0, 'rgba(255, 250, 224, 0.34)');
  pool.addColorStop(0.55, 'rgba(255, 250, 224, 0.1)');
  pool.addColorStop(1, 'rgba(255, 250, 224, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, floorTop, w, floorBottom - floorTop);

  // Rune circle in the centre.
  ctx.save();
  ctx.translate(cx, cym);
  ctx.scale(1, 0.42);
  const ringR = w * 0.17;
  ctx.strokeStyle = 'rgba(255, 238, 190, 0.42)';
  ctx.lineWidth = 3.2 * s;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.arc(0, 0, ringR * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(t * 0.12);
  ctx.strokeStyle = 'rgba(255, 238, 190, 0.3)';
  ctx.lineWidth = 2 * s;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * ringR * 0.5, Math.sin(a) * ringR * 0.5);
    ctx.lineTo(Math.cos(a) * ringR * 0.78, Math.sin(a) * ringR * 0.78);
    ctx.stroke();
  }
  ctx.restore();

  // Sun-dappled leaf shadows and warm light pools.
  for (let i = 0; i < 8; i++) {
    const px = cx + Math.sin(i * 2.4 + 0.5) * w * 0.36;
    const py = floorTop + (0.08 + ((i * 0.29) % 0.86)) * (floorBottom - floorTop);
    ctx.fillStyle = 'rgba(64, 92, 72, 0.075)';
    ctx.beginPath();
    ctx.ellipse(px, py, 38 * s, 13 * s, 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    const px = cx + Math.sin(i * 1.9 + 0.8) * w * 0.3;
    const py = floorTop + (0.16 + i * 0.16) * (floorBottom - floorTop);
    const lp = ctx.createRadialGradient(px, py, 2, px, py, 60 * s);
    lp.addColorStop(0, 'rgba(255, 251, 224, 0.34)');
    lp.addColorStop(1, 'rgba(255, 251, 224, 0)');
    ctx.fillStyle = lp;
    ctx.beginPath();
    ctx.ellipse(px, py, 60 * s, 24 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft shading toward the front.
  const front = ctx.createLinearGradient(0, floorTop, 0, floorBottom);
  front.addColorStop(0, 'rgba(30, 30, 70, 0.12)');
  front.addColorStop(0.25, 'rgba(30, 30, 70, 0)');
  front.addColorStop(0.8, 'rgba(30, 30, 70, 0)');
  front.addColorStop(1, 'rgba(30, 30, 70, 0.2)');
  ctx.fillStyle = front;
  ctx.fillRect(0, floorTop, w, floorBottom - floorTop);
  ctx.restore();

  // Floor outline + inner highlight.
  edge(0);
  ctx.strokeStyle = 'rgba(38, 40, 78, 0.55)';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  edge(-5);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Region accent strips on the rim.
  ctx.fillStyle = th.arenaBanner[1];
  ctx.globalAlpha = 0.8;
  rr(ctx, cx - 48 * s, floorBottom + 1 * s, 96 * s, 5 * s, 2.5 * s);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Painted flora around the arena edges.
  const yAt2 = (ty: number): number => floorTop + (floorBottom - floorTop) * ty;
  const halfAt2 = (ty: number): number => topHalf + (botHalf - topHalf) * ty;
  const petal = regionId === 'cinder' ? '#ffb35c' : regionId === 'aqualis' ? '#ffd9ee' : regionId === 'loong' ? '#ffe08a' : '#ff9ecb';
  const center = regionId === 'cinder' ? '#fff0b0' : '#ffd45e';
  const grassCol = regionId === 'cinder' ? '#e58a48' : regionId === 'aqualis' ? '#4fb9b4' : regionId === 'loong' ? '#6cc49a' : '#63c269';
  const rimSpots: [number, number][] = [[.12, 1], [.36, -1], [.62, 1], [.86, -1], [.24, -1], [.5, 1], [.74, -1], [.95, 1]];
  for (let i = 0; i < rimSpots.length; i++) {
    const [ty, side] = rimSpots[i];
    const px = cx + side * (halfAt2(ty) + 7 * s);
    const py = yAt2(ty) + 3 * s;
    if (i % 3 === 0) bush(ctx, px, py - 4 * s, (11 + (i % 2) * 3) * s, th);
    else tuft(ctx, px, py, s * (0.9 + (i % 2) * 0.2), grassCol, i % 2 ? petal : '#fff8ea', center, i * 1.7);
  }
  // Small flower beds on the front corners of the floor.
  for (const sx of [-1, 1]) {
    const bx = cx + sx * (botHalf - 42 * s);
    const by = floorBottom - 20 * s;
    tuft(ctx, bx - 12 * s, by, 1.05 * s, grassCol, petal, center, sx + 1);
    tuft(ctx, bx + 2 * s, by + 8 * s, 1.15 * s, grassCol, '#fff8ea', center, sx + 3);
    tuft(ctx, bx + 16 * s, by - 2 * s, 0.95 * s, grassCol, petal, center, sx + 5);
  }
  // Tiny drifting petals near the front edge.
  for (let i = 0; i < 5; i++) {
    const px = cx + Math.sin(t * 0.5 + i * 2.1) * w * 0.4;
    const py = floorTop + 24 * s + i * (floorBottom - floorTop - 46 * s) / 4 + Math.sin(t * 1.2 + i) * 5 * s;
    ctx.fillStyle = i % 2 ? 'rgba(255, 248, 226, 0.7)' : mixHex(petal, '#ffffff', 0.2);
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.ellipse(px, py, 3.4 * s, 1.8 * s, t * 0.4 + i, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
