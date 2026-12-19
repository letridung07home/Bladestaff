import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { COMPANION_MAP } from '../game/companions';
import { regionRevealedPct } from '../game/engine';
import { actions, getGameState, useGame } from '../game/store';
import { REGION_MAP, REGION_ORDER, REGIONS } from '../game/world';
import { WorldView } from '../three/worldView';
import { themeFor } from '../three/theme';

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

  // Mount the 3D scene once; the view stays alive while this screen is shown.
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

  // Push store changes (fog, pickups, respawns, party, modals) into the scene.
  useEffect(() => {
    viewRef.current?.sync();
  });

  useEffect(() => {
    setSheetOpen(false);
  }, [regionId]);

  // Keyboard movement (camera-relative, same input as the joystick).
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

  // ---- Joystick (drag inside the ring to move, camera-relative) ----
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
              Region {regionNum} of {REGIONS.length} · {region.epithet}
            </span>
            <div className="world3d-name-row">
              <h1 className="world3d-name">{region.name}</h1>
              {cleared ? (
                <span className="badge badge-gold">
                  <Icon name="check" size={11} strokeWidth={3} /> Cleared
                </span>
              ) : (
                <span className="badge">
                  Rec. Lv {region.recLevel[0]}–{region.recLevel[1]}
                </span>
              )}
            </div>
            <div className="explore-row">
              <div className="explore-bar">
                <div className="explore-fill" style={{ width: `${exploredPct}%` }} />
              </div>
              <span className="explore-pct">Explored {exploredPct}%</span>
            </div>
          </div>
          <button className="world3d-goals-btn" onClick={() => setSheetOpen(true)} title="Region goals and legend">
            <Icon name="map" size={15} />
            <span>Goals</span>
            <b>
              {goalsDone}/3
            </b>
          </button>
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
          <Icon name="compass" size={12} /> Tap the ground to walk · Drag to turn the camera
          <span className="hint-keys"> · WASD to move</span>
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
