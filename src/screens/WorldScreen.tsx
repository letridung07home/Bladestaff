import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { COMPANION_MAP } from '../game/companions';
import {
  bfsAdjacent,
  bfsPath,
  inMap,
  isWalkable,
  regionRevealedPct,
  spawnMobForStage,
  tileChar,
} from '../game/engine';
import { actions, getGameState, useGame } from '../game/store';
import { MAP_H, MAP_W, REGION_MAP, REGION_ORDER, REGIONS } from '../game/world';

type Step = { x: number; y: number };
type After = { type: 'spawn'; idx: number } | { type: 'boss' } | null;

function wallClass(ch: string, regionId: string): string {
  if (ch === 't') return 'w-tree';
  if (ch === '~') return regionId === 'loong' ? 'w-cloud' : 'w-water';
  if (ch === 'l') return 'w-lava';
  if (ch === 'x') return 'w-pillar';
  if (ch === 'k') return 'w-rock';
  if (ch === '^' || ch === 'r') return 'w-rock';
  return 'w-wall';
}

function wallIconFor(ch: string, regionId: string): IconName {
  if (ch === 't') return 'tree';
  if (ch === '~') return regionId === 'loong' ? 'cloud' : 'waves';
  if (ch === 'x') return 'pillar';
  return 'mountain';
}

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

export function WorldScreen() {
  const s = useGame();
  const p = s.player!;
  const regionId = p.currentRegion;
  const region = REGION_MAP[regionId];
  const prog = p.regions[regionId];
  const now = s.clock || Date.now();

  const [path, setPath] = useState<Step[]>([]);
  const afterRef = useRef<After>(null);
  const pathRef = useRef<Step[]>([]);
  pathRef.current = path;
  const stepMoveRef = useRef<(dx: number, dy: number) => void>(() => {});

  // Reset any walking when the region changes.
  useEffect(() => {
    setPath([]);
    afterRef.current = null;
  }, [regionId]);

  // Walk the queued path one tile at a time.
  useEffect(() => {
    if (path.length === 0) {
      const after = afterRef.current;
      if (after) {
        afterRef.current = null;
        if (after.type === 'boss') actions.startBattle(regionId, 5);
        else actions.startBattle(regionId, region.spawns[after.idx].stage, { spawnIdx: after.idx });
      }
      return;
    }
    const next = path[0];
    const t = setTimeout(() => {
      setPath((prev) => prev.slice(1));
      actions.worldStep(regionId, next.x, next.y);
    }, 125);
    return () => clearTimeout(t);
  }, [path, regionId]);

  const makeBlocked = () => {
    const blocked = new Set<string>();
    region.spawns.forEach((sp, i) => {
      if (now >= (prog.spawnsDeadUntil[i] ?? 0)) blocked.add(`${sp.pos[0]},${sp.pos[1]}`);
    });
    if (!prog.bossDefeated) blocked.add(`${region.bossPos[0]},${region.bossPos[1]}`);
    return blocked;
  };

  const modalOpen = !!(s.dialogue || s.welcome || s.recruit || s.regionClear);

  const handleTileClick = (x: number, y: number) => {
    if (modalOpen) return;
    const from = { ...prog.pos };
    const blocked = makeBlocked();
    const spawnIdx = region.spawns.findIndex(
      (sp, i) => sp.pos[0] === x && sp.pos[1] === y && now >= (prog.spawnsDeadUntil[i] ?? 0),
    );
    const isBoss = !prog.bossDefeated && region.bossPos[0] === x && region.bossPos[1] === y;

    if (spawnIdx >= 0 || isBoss) {
      const route = bfsAdjacent(region, from, { x, y }, blocked);
      if (route === null) {
        actions.addToast('No path to that foe.', 'info', 'red');
        return;
      }
      if (route.length === 0) {
        setPath([]);
        afterRef.current = null;
        if (isBoss) actions.startBattle(regionId, 5);
        else actions.startBattle(regionId, region.spawns[spawnIdx].stage, { spawnIdx });
        return;
      }
      afterRef.current = isBoss ? { type: 'boss' } : { type: 'spawn', idx: spawnIdx };
      setPath(route);
      return;
    }

    if (!inMap(x, y) || !isWalkable(tileChar(region, x, y)) || blocked.has(`${x},${y}`)) return;
    const route = bfsPath(region, from, { x, y }, blocked);
    if (!route) {
      actions.addToast('No path there.', 'info', 'red');
      return;
    }
    if (route.length === 0) return;
    afterRef.current = null;
    setPath(route);
  };

  const stepMove = (dx: number, dy: number) => {
    if (modalOpen || pathRef.current.length > 0) return;
    const from = prog.pos;
    const nx = from.x + dx;
    const ny = from.y + dy;
    if (!inMap(nx, ny)) return;
    const spawnIdx = region.spawns.findIndex(
      (sp, i) => sp.pos[0] === nx && sp.pos[1] === ny && now >= (prog.spawnsDeadUntil[i] ?? 0),
    );
    const isBoss = !prog.bossDefeated && region.bossPos[0] === nx && region.bossPos[1] === ny;
    if (spawnIdx >= 0 || isBoss) {
      if (isBoss) actions.startBattle(regionId, 5);
      else actions.startBattle(regionId, region.spawns[spawnIdx].stage, { spawnIdx });
      return;
    }
    if (isWalkable(tileChar(region, nx, ny))) actions.worldStep(regionId, nx, ny);
  };
  stepMoveRef.current = stepMove;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      let dx = 0;
      let dy = 0;
      if (k === 'arrowup' || k === 'w') dy = -1;
      else if (k === 'arrowdown' || k === 's') dy = 1;
      else if (k === 'arrowleft' || k === 'a') dx = -1;
      else if (k === 'arrowright' || k === 'd') dx = 1;
      else return;
      const st = getGameState();
      if (st.screen !== 'world' || st.battle) return;
      e.preventDefault();
      stepMoveRef.current(dx, dy);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ---- Tiles ----
  const tiles: ReactNode[] = [];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const ch = region.map[y][x];
      const idx = y * MAP_W + x;
      const revealed = prog.revealed[idx];
      const walk = isWalkable(ch);
      const cls = [
        'tile',
        walk ? (ch === 'p' ? 't-path' : ch === ',' ? 't-grass' : 't-floor') : `t-wall ${wallClass(ch, regionId)}`,
        revealed ? '' : 'tile-fog',
        x === region.entry[0] && y === region.entry[1] ? 't-entry' : '',
      ]
        .filter(Boolean)
        .join(' ');
      tiles.push(
        <button key={idx} type="button" className={cls} onClick={() => handleTileClick(x, y)} aria-label={`Tile ${x},${y}`}>
          {!revealed ? (
            <Icon name="cloud" size={13} className="fog-ico" />
          ) : !walk ? (
            <Icon name={wallIconFor(ch, regionId)} size={15} className="wall-ico" />
          ) : null}
        </button>,
      );
    }
  }

  // ---- Markers ----
  const markers: ReactNode[] = [];
  const posStyle = (x: number, y: number): CSSProperties => ({
    left: `${((x + 0.5) / MAP_W) * 100}%`,
    top: `${((y + 0.5) / MAP_H) * 100}%`,
  });
  const revealedAt = (x: number, y: number) => prog.revealed[y * MAP_W + x];
  const addMarker = (key: string, cls: string, x: number, y: number, title: string, content: ReactNode, extraStyle?: CSSProperties) => {
    markers.push(
      <button
        key={key}
        className={`marker ${cls}`}
        style={{ ...posStyle(x, y), ...extraStyle }}
        onClick={(e) => {
          e.stopPropagation();
          handleTileClick(x, y);
        }}
        title={title}
      >
        {content}
      </button>,
    );
  };

  region.treasures.forEach(([x, y], i) => {
    if (revealedAt(x, y) && !prog.collected[`t${i}`]) addMarker(`t${i}`, 'm-chest', x, y, 'Treasure chest', <Icon name="chest" size={15} />);
  });

  region.digs.forEach(([x, y], i) => {
    if (revealedAt(x, y) && !prog.collected[`d${i}`]) addMarker(`d${i}`, 'm-dig', x, y, 'Dig site', <Icon name="dig" size={14} />);
  });

  const [sx, sy] = region.statue;
  if (revealedAt(sx, sy) && !prog.collected.statue) addMarker('statue', 'm-statue', sx, sy, 'Goddess Statue', <Icon name="statue" size={15} />);

  const cdef = COMPANION_MAP[region.companion.id];
  const [cx, cy] = region.companion.pos;
  if (revealedAt(cx, cy) && !prog.collected.companion) {
    addMarker('companion', 'm-comp', cx, cy, `${cdef.name} is waiting here`, <img src={cdef.portrait} alt={cdef.name} />);
  }

  region.spawns.forEach((sp, i) => {
    const [x, y] = sp.pos;
    if (now < (prog.spawnsDeadUntil[i] ?? 0) || !revealedAt(x, y)) return;
    const mob = spawnMobForStage(region, sp.stage);
    addMarker(`e${i}`, 'm-enemy', x, y, `${mob.name} · Stage ${sp.stage + 1}`, <Icon name={mob.icon} size={15} />, {
      ['--mc' as string]: mob.color,
    });
  });

  const [bx, by] = region.bossPos;
  if (revealedAt(bx, by)) {
    if (!prog.bossDefeated) {
      addMarker(
        'boss',
        'm-boss',
        bx,
        by,
        `${region.boss.name} · Hieromon`,
        <>
          <Icon name={region.boss.icon} size={20} />
          <span className="m-crown">
            <Icon name="crown" size={9} />
          </span>
        </>,
      );
    } else {
      addMarker('portal', 'm-portal', bx, by, 'Region cleared', <Icon name="portal" size={16} />);
    }
  }

  markers.push(
    <div
      key="hero"
      className={`marker m-hero ${path.length > 0 ? 'walking' : ''}`}
      style={posStyle(prog.pos.x, prog.pos.y)}
    >
      <Icon name={p.cls === 'sword' ? 'sword' : 'staff'} size={16} />
    </div>,
  );

  const exploredPct = Math.round(regionRevealedPct(p, regionId) * 100);
  const cleared = prog.bossDefeated;
  const regionNum = REGION_ORDER.indexOf(regionId) + 1;
  const hasCompanion = !!prog.collected.companion;
  const hasStatue = !!prog.collected.statue;

  return (
    <div className="screen-scroll world-screen">
      <section className="region-hero" style={{ backgroundImage: `url(${region.art})` }}>
        <div className="region-hero-shade" />
        <div className="region-hero-body">
          <div className="region-hero-top">
            <span className="kicker">
              Region {regionNum} of {REGIONS.length} · {region.epithet}
            </span>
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
          <h1 className="region-name">{region.name}</h1>
          <p className="region-desc">{region.desc}</p>
          <div className="explore-row">
            <div className="explore-bar">
              <div className="explore-fill" style={{ width: `${exploredPct}%` }} />
            </div>
            <span className="explore-pct">Explored {exploredPct}%</span>
          </div>
        </div>
      </section>

      <div className="region-picker">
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
                  <Icon name="lock" size={15} />
                </span>
              )}
              {done && (
                <span className="region-pip-check">
                  <Icon name="check" size={10} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <section className={`map-wrap theme-${regionId}`}>
        <div className="map-grid">{tiles}</div>
        <div className="map-markers">{markers}</div>
      </section>
      <p className="hint-line center">
        <Icon name="compass" size={13} /> Tap a tile to walk, or use the D-pad / WASD. Walk into a foe to start a battle.
      </p>

      <section className="card goals-card">
        <div className="card-head">
          <h3>Region Goals</h3>
          <span className="muted small">Discovery boosts all stats</span>
        </div>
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
          sub={cleared ? (regionId === 'loong' ? 'All of Kanstein is free.' : 'The next region is open.') : `Recommended Lv ${region.recLevel[0]}–${region.recLevel[1]}. Find it at the far side of the map.`}
        />
      </section>

      <section className="card map-footer">
        <div className="legend">
          <span><i className="lg-dot gold"><Icon name="chest" size={11} /></i>Treasure</span>
          <span><i className="lg-dot cyan"><Icon name="dig" size={11} /></i>Dig</span>
          <span><i className="lg-dot green"><Icon name="statue" size={11} /></i>Statue</span>
          <span><i className="lg-dot pink"><Icon name="person" size={11} /></i>Companion</span>
          <span><i className="lg-dot red"><Icon name="skull" size={11} /></i>Foe</span>
          <span><i className="lg-dot purple"><Icon name="crown" size={11} /></i>Hieromon</span>
        </div>
        <div className="dpad" aria-label="Move">
          <button className="dpad-btn up" onClick={() => stepMove(0, -1)} aria-label="Move up"><Icon name="arrowUp" size={15} /></button>
          <button className="dpad-btn left" onClick={() => stepMove(-1, 0)} aria-label="Move left"><Icon name="arrowUp" size={15} /></button>
          <button className="dpad-btn right" onClick={() => stepMove(1, 0)} aria-label="Move right"><Icon name="arrowUp" size={15} /></button>
          <button className="dpad-btn down" onClick={() => stepMove(0, 1)} aria-label="Move down"><Icon name="arrowUp" size={15} /></button>
        </div>
      </section>
    </div>
  );
}
