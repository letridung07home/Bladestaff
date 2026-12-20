import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { COMPANION_MAP } from '../game/companions';
import { regionRevealedPct } from '../game/engine';
import { actions, getGameState, useGame } from '../game/store';
import { MAP_H, MAP_W, REGION_MAP, REGION_ORDER, REGIONS } from '../game/world';
import type { RegionDef, RegionProgress } from '../game/types';
import { WorldView } from '../three/worldView';
import { themeFor, type RegionTheme } from '../three/theme';

function GoalRow({ done, icon, title, sub }: { done: boolean; icon: IconName; title: string; sub: string }) {
  return (
    <div className={`goal-row ${done ? 'done' : ''}`}>
      <span className="goal-check">{done ? <Icon name="check" size={12} strokeWidth={3} /> : <Icon name={icon} size={13} />}</span>
      <div>
        <b>{title}</b>
        <span>{sub}</span>
      </div>
    </div>
  );
}

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Compact minimap built only from existing region + progress data. */
function RegionMinimap({ region, prog, theme }: { region: RegionDef; prog: RegionProgress; theme: RegionTheme }) {
  const now = Date.now();
  const tileFill = (ch: string): string => {
    switch (ch) {
      case ',':
        return hex(theme.grass);
      case 'p':
        return hex(theme.path);
      case '.':
        return hex(theme.floor);
      case '~':
        return region.id === 'loong' ? hex(theme.cloud) : hex(theme.water);
      case 'l':
        return '#ff7a2f';
      case 't':
        return hex(theme.leaf[1]);
      case '^':
      case 'r':
        return hex(theme.rock);
      case 'k':
      case 'x':
        return hex(theme.pillar);
      default:
        return hex(theme.wall);
    }
  };

  const marker = (x: number, y: number) => ({ cx: (x + 0.5) * 10, cy: (y + 0.5) * 10 });

  // Remember the last step direction so the gold player arrow points where you walked.
  const lastPos = useRef({ x: prog.pos.x, y: prog.pos.y });
  const dir = useRef({ x: 0, y: 1 });
  if (lastPos.current.x !== prog.pos.x || lastPos.current.y !== prog.pos.y) {
    const dx = prog.pos.x - lastPos.current.x;
    const dy = prog.pos.y - lastPos.current.y;
    if (Math.abs(dx) >= Math.abs(dy)) dir.current = { x: Math.sign(dx) || 1, y: 0 };
    else dir.current = { x: 0, y: Math.sign(dy) || 1 };
    lastPos.current = { x: prog.pos.x, y: prog.pos.y };
  }
  const pPos = marker(prog.pos.x, prog.pos.y);
  const pAngle = (Math.atan2(dir.current.y, dir.current.x) * 180) / Math.PI;

  return (
    <svg className="mm-svg" viewBox={`0 0 ${MAP_W * 10} ${MAP_H * 10}`} role="img" aria-label={`${region.name} minimap`}>
      <rect x="0" y="0" width={MAP_W * 10} height={MAP_H * 10} rx="3" fill="rgba(7,10,28,0.72)" />
      {region.map.map((row, y) =>
        row.split('').map((ch, x) => {
          const rev = !!prog.revealed[y * MAP_W + x];
          return (
            <rect
              key={`${x}-${y}`}
              x={x * 10 + 0.35}
              y={y * 10 + 0.35}
              width="9.3"
              height="9.3"
              rx="2"
              fill={rev ? tileFill(ch) : 'rgba(17,22,52,0.82)'}
              opacity={rev ? 0.92 : 0.8}
            />
          );
        }),
      )}
      {/* Unrevealed fog hint: faint cloud dots. */}
      {region.map.map((_, y) =>
        _.split('').map((__, x) =>
          prog.revealed[y * MAP_W + x] ? null : (
            <circle key={`f${x}-${y}`} cx={x * 10 + 5} cy={y * 10 + 5} r="1.1" fill="rgba(190,205,255,0.22)" />
          ),
        ),
      )}

      {/* Statue */}
      {prog.revealed[region.statue[1] * MAP_W + region.statue[0]] && (
        <g transform={`translate(${marker(region.statue[0], region.statue[1]).cx} ${marker(region.statue[0], region.statue[1]).cy})`}>
          <polygon points="0,-4 3.8,3 -3.8,3" fill={prog.collected.statue ? '#8bf0c0' : '#bfe9d4'} stroke="#0c2a20" strokeWidth="0.8" />
        </g>
      )}
      {/* Companion */}
      {prog.revealed[region.companion.pos[1] * MAP_W + region.companion.pos[0]] && !prog.collected.companion && (
        <circle cx={marker(region.companion.pos[0], region.companion.pos[1]).cx} cy={marker(region.companion.pos[0], region.companion.pos[1]).cy} r="3" fill="#ff9ecb" stroke="#4a1230" strokeWidth="0.8" />
      )}
      {/* Treasures */}
      {region.treasures.map(([x, y], i) =>
        prog.revealed[y * MAP_W + x] && !prog.collected[`t${i}`] ? (
          <rect key={`t${i}`} x={x * 10 + 3} y={y * 10 + 3} width="4" height="4" rx="1" fill="#ffd36b" stroke="#4a3006" strokeWidth="0.7" />
        ) : null,
      )}
      {/* Dig spots */}
      {region.digs.map(([x, y], i) =>
        prog.revealed[y * MAP_W + x] && !prog.collected[`d${i}`] ? (
          <polygon key={`d${i}`} points={`${x * 10 + 5},${y * 10 + 2.6} ${x * 10 + 7.4},${y * 10 + 5} ${x * 10 + 5},${y * 10 + 7.4} ${x * 10 + 2.6},${y * 10 + 5}`} fill="#7fe5ff" stroke="#0c2e44" strokeWidth="0.6" />
        ) : null,
      )}
      {/* Portal */}
      {prog.revealed[region.bossPos[1] * MAP_W + region.bossPos[0]] && prog.bossDefeated && (
        <circle cx={marker(region.bossPos[0], region.bossPos[1]).cx} cy={marker(region.bossPos[0], region.bossPos[1]).cy} r="3.4" fill="none" stroke="#c79bff" strokeWidth="1.7" />
      )}
      {/* Enemies */}
      {region.spawns.map((sp, i) =>
        prog.revealed[sp.pos[1] * MAP_W + sp.pos[0]] && now >= (prog.spawnsDeadUntil[i] ?? 0) ? (
          <circle key={`e${i}`} cx={marker(sp.pos[0], sp.pos[1]).cx} cy={marker(sp.pos[0], sp.pos[1]).cy} r="1.9" fill="#ff6b7a" stroke="#3a0a10" strokeWidth="0.6" />
        ) : null,
      )}
      {/* Boss */}
      {!prog.bossDefeated && prog.revealed[region.bossPos[1] * MAP_W + region.bossPos[0]] && (
        <g transform={`translate(${marker(region.bossPos[0], region.bossPos[1]).cx} ${marker(region.bossPos[0], region.bossPos[1]).cy})`}>
          <polygon points="0,-4.6 4,0 0,4.6 -4,0" fill="#b78cff" stroke="#2a124a" strokeWidth="0.9" />
          <circle r="1.1" fill="#fff0c8" />
        </g>
      )}
      {/* Player marker */}
      <circle className="mm-player-ring" cx={pPos.cx} cy={pPos.cy} r="6" fill="none" stroke="#ffe08a" strokeWidth="1.1" />
      <g transform={`translate(${pPos.cx} ${pPos.cy}) rotate(${pAngle})`}>
        <path d="M 6.2 0 L -4.2 -4.2 L -2.2 0 L -4.2 4.2 Z" fill="#fff8e6" stroke="#2a1704" strokeWidth="1.2" strokeLinejoin="round" />
      </g>
      <text x="3.5" y="8" className="mm-north">N</text>
    </svg>
  );
}

const MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
const heldKeys = new Set<string>();

export function WorldScreen() {
  const s = useGame();
  const p = s.player!;
  const regionId = p.currentRegion;
  const region = REGION_MAP[regionId];
  const prog = p.regions[regionId];
  const theme = themeFor(regionId);

  const mountRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<WorldView | null>(null);
  const joyRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const joyId = useRef<number | null>(null);
  const keyVec = useRef({ x: 0, y: 0 });
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const view = new WorldView(el);
    viewRef.current = view;
    return () => {
      viewRef.current = null;
      view.dispose();
    };
  }, []);

  useEffect(() => {
    viewRef.current?.sync();
  });

  useEffect(() => {
    setSheetOpen(false);
  }, [regionId]);

  useEffect(() => {
    const apply = () => {
      let x = 0;
      let y = 0;
      if (heldKeys.has('a') || heldKeys.has('arrowleft')) x -= 1;
      if (heldKeys.has('d') || heldKeys.has('arrowright')) x += 1;
      if (heldKeys.has('w') || heldKeys.has('arrowup')) y -= 1;
      if (heldKeys.has('s') || heldKeys.has('arrowdown')) y += 1;
      keyVec.current = { x, y };
      viewRef.current?.setInput(x, y);
    };
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!MOVE_KEYS.includes(k)) return;
      const st = getGameState();
      if (st.screen !== 'world' || st.battle) return;
      e.preventDefault();
      heldKeys.add(k);
      apply();
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!heldKeys.delete(k)) return;
      apply();
    };
    const onBlur = () => {
      heldKeys.clear();
      apply();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      heldKeys.clear();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  if (!prog) return null;

  const exploredPct = Math.round(regionRevealedPct(p, regionId) * 100);
  const cleared = prog.bossDefeated;
  const regionNum = REGION_ORDER.indexOf(regionId) + 1;
  const hasCompanion = !!prog.collected.companion;
  const hasStatue = !!prog.collected.statue;
  const cdef = COMPANION_MAP[region.companion.id];
  const goalsDone = [hasCompanion, hasStatue, cleared].filter(Boolean).length;

  const applyJoy = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = joyRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const maxR = r.width * 0.3;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    if (thumbRef.current) thumbRef.current.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    let vx = dx / maxR;
    let vy = dy / maxR;
    const m = Math.hypot(vx, vy);
    const dead = 0.16;
    if (m < dead) {
      vx = 0;
      vy = 0;
    } else {
      const k = (m - dead) / (1 - dead) / m;
      vx *= k;
      vy *= k;
    }
    if (keyVec.current.x === 0 && keyVec.current.y === 0) viewRef.current?.setInput(vx, vy);
  };

  const joyDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyId.current !== null) return;
    joyId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture is best-effort.
    }
    applyJoy(e);
  };
  const joyMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyId.current !== e.pointerId) return;
    applyJoy(e);
  };
  const joyEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyId.current !== e.pointerId) return;
    joyId.current = null;
    if (thumbRef.current) thumbRef.current.style.transform = 'translate(0px, 0px)';
    viewRef.current?.setInput(keyVec.current.x, keyVec.current.y);
  };

  return (
    <div
      className="world3d"
      style={{ background: `linear-gradient(180deg, ${theme.skyTop} 0%, ${theme.skyMid} 48%, ${theme.skyBottom} 100%)` }}
    >
      <div className="world3d-mount" ref={mountRef} />

      <div className="world3d-hud">
        <div className="world3d-top">
          <div className="world3d-title">
            <span className="world3d-kicker">
              Region {regionNum}/{REGIONS.length} · {region.epithet}
            </span>
            <div className="world3d-name-row">
              <h1 className="world3d-name">{region.name}</h1>
              {cleared ? (
                <span className="badge badge-gold">
                  <Icon name="check" size={10} strokeWidth={3} /> Cleared
                </span>
              ) : (
                <span className="badge">Lv {region.recLevel[0]}–{region.recLevel[1]}</span>
              )}
            </div>
            <div className="explore-row">
              <div className="explore-bar">
                <div className="explore-fill" style={{ width: `${exploredPct}%` }} />
              </div>
              <span className="explore-pct">{exploredPct}%</span>
            </div>
          </div>
          <div className="world3d-map-col">
            <div className="world3d-map">
              <RegionMinimap region={region} prog={prog} theme={theme} />
            </div>
            <button className="world3d-goals-btn" onClick={() => setSheetOpen(true)} title="Region goals and legend">
              <Icon name="map" size={12} />
              <span>Goals</span>
              <b>{goalsDone}/3</b>
            </button>
          </div>
        </div>

        <div className="world3d-pips">
          {REGIONS.map((r) => {
            const unlocked = p.unlockedRegions.includes(r.id);
            const active = r.id === regionId;
            const done = p.regions[r.id]?.bossDefeated;
            return (
              <button
                key={r.id}
                className={`region-pip ${active ? 'active' : ''} ${unlocked ? '' : 'locked'} ${done ? 'done' : ''}`}
                style={{ backgroundImage: unlocked ? `url(${r.art})` : undefined }}
                onClick={() => actions.setRegion(r.id)}
                title={unlocked ? r.name : 'Locked'}
              >
                <span className="region-pip-shade" />
                {unlocked ? (
                  <span className="region-pip-name">{r.name}</span>
                ) : (
                  <span className="region-pip-lock">
                    <Icon name="lock" size={13} />
                  </span>
                )}
                {done && (
                  <span className="region-pip-check">
                    <Icon name="check" size={9} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="world3d-bottom">
        <div
          className="world3d-joy"
          ref={joyRef}
          onPointerDown={joyDown}
          onPointerMove={joyMove}
          onPointerUp={joyEnd}
          onPointerCancel={joyEnd}
          aria-label="Move"
        >
          <div className="joy-ring" />
          <div className="joy-thumb" ref={thumbRef} />
        </div>
        <div className="world3d-hint">
          <Icon name="compass" size={12} />
          <span>Tap to walk · Drag to turn<span className="hint-keys"> · WASD</span></span>
        </div>
        <button className="world3d-cam" onClick={() => viewRef.current?.resetCamera()} title="Center camera" aria-label="Center camera">
          <Icon name="compass" size={18} />
        </button>
      </div>

      {sheetOpen && (
        <div className="sheet-backdrop" onClick={() => setSheetOpen(false)}>
          <div className="world3d-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <div>
                <div className="kicker">
                  Region {regionNum} of {REGIONS.length} · {region.epithet}
                </div>
                <h3>{region.name} Goals</h3>
              </div>
              <button className="icon-btn round" onClick={() => setSheetOpen(false)} aria-label="Close goals">
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="goals-card">
              <GoalRow
                done={hasCompanion}
                icon="person"
                title={hasCompanion ? `${cdef.name} recruited` : `Recruit ${cdef.name}`}
                sub={hasCompanion ? `${cdef.title} fights at your side.` : `${cdef.title} is waiting somewhere in ${region.name}.`}
              />
              <GoalRow
                done={hasStatue}
                icon="statue"
                title={hasStatue ? 'Goddess Statue awakened' : 'Awaken the Goddess Statue'}
                sub={hasStatue ? '+8% Idle Gold & XP, +3% all stats.' : 'Permanent bonuses to Idle gains and all stats.'}
              />
              <GoalRow
                done={cleared}
                icon="skull"
                title={cleared ? `${region.boss.name}, Hieromon of ${region.name}, defeated` : `Defeat ${region.boss.name}, the region Hieromon`}
                sub={
                  cleared
                    ? regionId === 'loong'
                      ? 'All of Kanstein is free.'
                      : 'The next region is open.'
                    : `Recommended Lv ${region.recLevel[0]}–${region.recLevel[1]}. Find it at the far side of the map.`
                }
              />
            </div>
            <p className="world3d-desc">{region.desc}</p>
            <div className="legend">
              <span><i className="lg-dot gold"><Icon name="chest" size={11} /></i>Treasure</span>
              <span><i className="lg-dot cyan"><Icon name="dig" size={11} /></i>Dig</span>
              <span><i className="lg-dot green"><Icon name="statue" size={11} /></i>Statue</span>
              <span><i className="lg-dot pink"><Icon name="person" size={11} /></i>Companion</span>
              <span><i className="lg-dot red"><Icon name="skull" size={11} /></i>Foe</span>
              <span><i className="lg-dot purple"><Icon name="crown" size={11} /></i>Hieromon</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
