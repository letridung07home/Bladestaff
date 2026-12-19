import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { GRID_H, GRID_W, type FxItem } from '../game/battle';
import { SLOT_UNLOCK, gearStatText, itemPower, stageBaseReward } from '../game/engine';
import { ELEMENT_INFO, RARITY_COLOR, RARITY_NAME, SKILL_MAP } from '../game/skills';
import { actions, getGameState, useGame } from '../game/store';
import { REGION_MAP, REGIONS } from '../game/world';
import type { RegionDef } from '../game/types';
import { fmt } from '../ui';

function compText(region: RegionDef, comp: { mob: string; count: number }[]) {
  return comp
    .map((c) => {
      const m = c.mob === region.boss.id ? region.boss : region.mobs.find((x) => x.id === c.mob);
      return `${m?.name ?? c.mob} ×${c.count}`;
    })
    .join(' · ');
}

// ---------------------------------------------------------------------------
// Stage hub
// ---------------------------------------------------------------------------

function BattleHub() {
  const s = useGame();
  const p = s.player!;
  const [hubRegion, setHubRegion] = useState(p.currentRegion);

  useEffect(() => {
    if (!p.unlockedRegions.includes(hubRegion)) setHubRegion(p.currentRegion);
  }, [p.currentRegion, p.unlockedRegions, hubRegion]);

  const region = REGION_MAP[hubRegion] ?? REGION_MAP[p.currentRegion];
  const regionNum = REGIONS.findIndex((r) => r.id === region.id) + 1;

  return (
    <div className="screen-scroll battle-hub">
      <div className="screen-head">
        <div>
          <div className="kicker">Adventure Stages</div>
          <h2 className="screen-title">Battle Grounds</h2>
        </div>
        <button
          className={`toggle ${s.autoRepeat ? 'on' : ''}`}
          onClick={actions.toggleAutoRepeat}
          title="Repeat normal stages automatically after victory"
        >
          <span className="toggle-dot" />
          <Icon name="auto" size={13} /> Auto-repeat {s.autoRepeat ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="region-chips">
        {REGIONS.map((r) => {
          const unlocked = p.unlockedRegions.includes(r.id);
          return (
            <button
              key={r.id}
              className={`rchip ${r.id === region.id ? 'active' : ''} ${unlocked ? '' : 'locked'}`}
              disabled={!unlocked}
              onClick={() => setHubRegion(r.id)}
            >
              {!unlocked && <Icon name="lock" size={11} />}
              {r.name}
            </button>
          );
        })}
      </div>

      <div className="card stage-hero" style={{ backgroundImage: `url(${region.art})` }}>
        <div className="stage-hero-shade" />
        <div className="stage-hero-body">
          <div className="kicker">
            Region {regionNum} · Rec. Lv {region.recLevel[0]}–{region.recLevel[1]}
          </div>
          <h3>{region.name}</h3>
          <p>{region.epithet}</p>
        </div>
      </div>

      <div className="stage-list">
        {region.stages.map((stage) => {
          const isBoss = stage.isBoss;
          const cleared = isBoss && !!p.regions[region.id]?.bossDefeated;
          const rw = stageBaseReward(region, stage.index);
          return (
            <button
              key={stage.index}
              className={`card stage-row ${isBoss ? 'boss' : ''}`}
              onClick={() => actions.startBattle(region.id, stage.index)}
            >
              <div className={`stage-num ${isBoss ? 'boss' : ''}`}>
                {isBoss ? <Icon name="skull" size={18} /> : stage.index + 1}
              </div>
              <div className="stage-info">
                <div className="stage-name">
                  {stage.name}
                  {cleared && <span className="badge badge-green">Cleared</span>}
                  {isBoss && !cleared && <span className="badge badge-gold">Boss</span>}
                </div>
                <div className="stage-sub">{compText(region, stage.comp)}</div>
                <div className="stage-reward">
                  <span><Icon name="coin" size={12} />{fmt(rw.gold)}</span>
                  <span><Icon name="star" size={12} />{fmt(rw.xp)} XP</span>
                  {isBoss && <span className="gold-text">{cleared ? 'Repeatable' : 'First clear: 100+ Dawnium & rare gear'}</span>}
                </div>
              </div>
              <div className="stage-go">
                {isBoss ? 'Challenge' : 'Battle'}
                <Icon name="arrowRight" size={14} />
              </div>
            </button>
          );
        })}
      </div>

      <p className="hint-line">
        <Icon name="info" size={13} /> Allies fight on their own. Tap skills and your ultimate in battle to take control anytime.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Arena FX
// ---------------------------------------------------------------------------

function FxView({ f }: { f: FxItem }) {
  const left = `${((f.x + 0.5) / GRID_W) * 100}%`;
  const top = `${((f.y + 0.5) / GRID_H) * 100}%`;
  if (f.kind === 'burst') {
    return (
      <div
        className={`fx-burst ${f.big ? 'big' : ''}`}
        style={{ left, top, borderColor: f.color, color: f.color, animationDuration: `${f.maxTtl}s` }}
      />
    );
  }
  return (
    <div
      className={`fx-text ${f.big ? 'big' : ''} ${f.icon ? 'cast' : ''}`}
      style={{ left, top, color: f.color, animationDuration: `${f.maxTtl}s` }}
    >
      {f.icon && <Icon name={f.icon} size={12} />}
      <span>{f.text}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Arena
// ---------------------------------------------------------------------------

function BattleArena() {
  const s = useGame();
  const b = s.battle!;
  const region = REGION_MAP[b.regionId];
  const hero = b.units.find((u) => u.hero)!;
  const [shake, setShake] = useState<number | null>(null);
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = b.status === 'fighting' && !b.paused;

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => actions.battleTick(100), 100);
    return () => clearInterval(id);
  }, [active]);

  // Auto-repeat normal stages after a victory.
  useEffect(() => {
    if (b.status !== 'won' || !s.autoRepeat || b.isBoss) return;
    const id = setTimeout(() => actions.startBattle(b.regionId, b.stageIndex), 1900);
    return () => clearTimeout(id);
  }, [b.status, s.autoRepeat, b.isBoss, b.regionId, b.stageIndex]);

  const cast = (i: number) => {
    const st = getGameState().battle;
    if (!st || st.status !== 'fighting') return;
    const ok = actions.castSkill(i);
    if (!ok) {
      setShake(i);
      if (shakeTimer.current) clearTimeout(shakeTimer.current);
      shakeTimer.current = setTimeout(() => setShake(null), 340);
    }
  };
  const castRef = useRef(cast);
  castRef.current = cast;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const st = getGameState();
      if (!st.battle) return;
      const k = e.key.toLowerCase();
      if (k === '1' || k === '2' || k === '3' || k === '4') castRef.current(Number(k) - 1);
      else if (k === ' ' || k === 'q') {
        e.preventDefault();
        actions.castUlt();
      } else if (k === 'p') actions.togglePause();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    return () => {
      if (shakeTimer.current) clearTimeout(shakeTimer.current);
    };
  }, []);

  const enemiesLeft = b.units.filter((u) => u.team === 'enemy' && u.alive).length;
  const ultReady = hero.alive && hero.ult >= 100 && b.status === 'fighting';
  const canAct = b.status === 'fighting' && hero.alive;
  const stage = region.stages[b.stageIndex];
  const ultDeg = Math.max(0, Math.min(100, hero.ult)) * 3.6;

  return (
    <div className="battle-arena" style={{ backgroundImage: `url(${region.art})` }}>
      <div className="arena-shade" />

      <div className="battle-top">
        <button className="icon-btn round" onClick={actions.returnFromBattle} title="Retreat to stage select" aria-label="Retreat">
          <Icon name="close" size={17} />
        </button>
        <div className="battle-title">
          <div className="battle-stage-name">{stage.name}</div>
          <div className="battle-sub">
            {b.isBoss ? 'Hieromon' : `Stage ${b.stageIndex + 1}`} · {region.name} · {enemiesLeft} foe{enemiesLeft === 1 ? '' : 's'} left
          </div>
        </div>
        <div className="battle-ctrls">
          <button className={`icon-btn wide ${b.autoSkills ? 'on' : ''}`} onClick={actions.toggleAutoSkills} title="Auto-cast skills and ultimate">
            <Icon name="auto" size={14} />
            <span>{b.autoSkills ? 'AUTO' : 'MANUAL'}</span>
          </button>
          <button className="icon-btn wide" onClick={() => actions.setSpeed(b.speed === 1 ? 2 : b.speed === 2 ? 3 : 1)} title="Battle speed">
            <Icon name="fast" size={13} />
            <span>×{b.speed}</span>
          </button>
          <button className="icon-btn round" onClick={actions.togglePause} title="Pause" aria-label="Pause">
            <Icon name={b.paused ? 'play' : 'pause'} size={15} />
          </button>
        </div>
      </div>

      <div className={`battle-stage ${b.status === 'fighting' ? 'live' : ''}`}>
        <div className="battle-grid" />
        {b.units.map(
          (u) =>
            u.alive && (
              <div
                key={u.id}
                className={`bunit team-${u.team} ${u.boss ? 'boss' : ''} ${u.hero ? 'hero' : ''} ${
                  u.hitFlash > 0 ? 'hit' : ''
                } ${u.castFlash > 0 ? 'cast' : ''} ${u.stun > 0 ? 'stunned' : ''}`}
                style={{
                  left: `${((u.x + 0.5) / GRID_W) * 100}%`,
                  top: `${((u.y + 0.5) / GRID_H) * 100}%`,
                  ['--uc' as string]: u.color,
                }}
              >
                <div className="bunit-token">
                  {u.portrait ? <img src={u.portrait} alt={u.name} /> : <Icon name={u.icon} size={u.boss ? 26 : 18} />}
                  {u.boss && (
                    <span className="bunit-crown">
                      <Icon name="crown" size={10} />
                    </span>
                  )}
                </div>
                <div className="bunit-hp">
                  <div className={`bunit-hp-fill ${u.team}`} style={{ width: `${Math.max(0, (u.hp / u.maxHp) * 100)}%` }} />
                  {u.shield > 0 && (
                    <div className="bunit-shield" style={{ width: `${Math.min(100, (u.shield / u.maxHp) * 100)}%` }} />
                  )}
                </div>
                {u.stun > 0 && (
                  <span className="bunit-stun">
                    <Icon name="sparkle" size={9} />
                  </span>
                )}
                {u.buffTimer > 0 && (
                  <span className="bunit-buff">
                    <Icon name="arrowUp" size={8} strokeWidth={3.2} />
                  </span>
                )}
                {(u.boss || u.hero) && <div className="bunit-name">{u.name}</div>}
              </div>
            ),
        )}
        {b.fx.map((f) => (
          <FxView key={f.id} f={f} />
        ))}
        {b.paused && b.status === 'fighting' && (
          <div className="paused-banner">
            <Icon name="pause" size={16} /> Paused
          </div>
        )}
      </div>

      <div className="battle-bottom">
        <div className="battle-deck">
          <button
            className={`ult-btn ${ultReady ? 'ready' : ''}`}
            onClick={() => actions.castUlt()}
            disabled={!ultReady}
            title={`${b.ultMeta.name} — ${b.ultMeta.desc}`}
          >
            <span className="ult-ring" style={{ background: `conic-gradient(#ffd36b ${ultDeg}deg, rgba(255,255,255,.13) 0deg)` }} />
            <span className="ult-core">
              <Icon name={b.ultMeta.icon} size={22} />
            </span>
            <span className="ult-label">{ultReady ? 'ULT!' : `${Math.floor(hero.ult)}%`}</span>
          </button>

          <div className="skill-bar">
            {b.slotMeta.map((m, i) => {
              const def = m.skillId ? SKILL_MAP[m.skillId] : null;
              const cd = hero.slotCds[i] ?? 0;
              const onCd = !!def && cd > 0;
              const frac = def && onCd ? Math.min(1, cd / def.cooldown) : 0;
              const ready = !!def && !onCd && canAct;
              const cls = [
                'skill-btn',
                ready ? 'ready' : '',
                shake === i ? 'shake' : '',
                !def ? 'empty' : '',
                onCd ? 'cooling' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={i}
                  className={cls}
                  onClick={() => {
                    if (def) cast(i);
                  }}
                  title={def ? `${def.name} — ${def.desc}` : m.name}
                  style={{
                    ['--ec' as string]: m.element ? ELEMENT_INFO[m.element].color : '#8f97bd',
                    ['--rc' as string]: def ? RARITY_COLOR[def.rarity] : '#3a4270',
                  }}
                >
                  <span className="skill-ico">
                    <Icon name={m.icon} size={20} />
                  </span>
                  <span className="skill-name">{def ? def.name : m.unlocked ? 'Empty' : `Lv ${SLOT_UNLOCK[i]}`}</span>
                  {def && <span className="skill-lv">Lv {m.level}</span>}
                  {onCd && (
                    <span
                      className="skill-cd"
                      style={{ background: `conic-gradient(rgba(6,8,22,.84) ${frac * 360}deg, rgba(6,8,22,.28) 0deg)` }}
                    >
                      <b>{Math.ceil(cd)}</b>
                    </span>
                  )}
                  <span className="skill-key">{def ? i + 1 : ''}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="battle-hint">
          {b.autoSkills
            ? 'Auto skills ON — tap a skill or ULT to cast early'
            : 'Manual mode — tap skills to cast'}
          <span className="hint-keys"> · Keys 1–4, Q, P</span>
        </div>
      </div>

      {b.status !== 'fighting' && (
        <div className="battle-result-backdrop">
          <div className={`battle-result ${b.status}`}>
            {b.status === 'won' ? (
              <>
                <div className="result-burst" aria-hidden="true" />
                <div className="kicker center">{b.isBoss ? 'Hieromon Defeated' : 'Victory'}</div>
                <h2 className="result-title">{b.isBoss ? `${region.boss.name} Falls!` : 'Stage Clear!'}</h2>
                {b.rewards && (
                  <>
                    <div className="reward-grid">
                      <div className="reward-tile gold">
                        <Icon name="coin" size={16} />
                        <b>+{fmt(b.rewards.gold)}</b>
                        <span>Gold</span>
                      </div>
                      <div className="reward-tile violet">
                        <Icon name="star" size={16} />
                        <b>+{fmt(b.rewards.xp)}</b>
                        <span>XP</span>
                      </div>
                      {b.rewards.ore > 0 && (
                        <div className="reward-tile blue">
                          <Icon name="ore" size={16} />
                          <b>+{b.rewards.ore}</b>
                          <span>Ore</span>
                        </div>
                      )}
                      {b.rewards.dawnium > 0 && (
                        <div className="reward-tile pink">
                          <Icon name="gem" size={16} />
                          <b>+{fmt(b.rewards.dawnium)}</b>
                          <span>Dawnium</span>
                        </div>
                      )}
                    </div>
                    {b.rewards.items.map((it) => (
                      <div key={it.id} className="reward-gear" style={{ ['--rc' as string]: RARITY_COLOR[it.rarity] }}>
                        <span className="reward-gear-ico">
                          <Icon name={it.icon} size={18} />
                        </span>
                        <div className="reward-gear-info">
                          <b style={{ color: RARITY_COLOR[it.rarity] }}>{it.name}</b>
                          <span>
                            {RARITY_NAME[it.rarity]} · {gearStatText(it)} · Power {fmt(itemPower(it))} · sent to bag
                          </span>
                        </div>
                      </div>
                    ))}
                  </>
                )}
                <div className="result-stats">
                  Time {b.time.toFixed(1)}s · Damage dealt {fmt(b.dealt)}
                </div>
                <div className="result-btns">
                  {!b.isBoss && b.stageIndex < 4 && (
                    <button className="btn btn-gold btn-grow" onClick={actions.nextStage}>
                      Next Stage
                    </button>
                  )}
                  <button className={`btn ${b.isBoss || b.stageIndex >= 4 ? 'btn-gold' : 'btn-ghost'} btn-grow`} onClick={actions.retryStage}>
                    Fight Again
                  </button>
                  <button className="btn btn-ghost btn-grow" onClick={actions.returnFromBattle}>
                    Return
                  </button>
                </div>
                {s.autoRepeat && !b.isBoss && (
                  <div className="auto-note">
                    <Icon name="auto" size={12} /> Auto-repeating this stage in a moment. Press Return to stop.
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="kicker center">Defeat</div>
                <h2 className="result-title">Your party fell</h2>
                <p className="modal-text center">
                  Sharpen your build: equip new skills, enhance gear, or bring a healer. No resources were lost.
                </p>
                <div className="result-stats">
                  Time {b.time.toFixed(1)}s · Damage dealt {fmt(b.dealt)}
                </div>
                <div className="result-btns">
                  <button className="btn btn-gold btn-grow" onClick={actions.retryStage}>
                    Retry
                  </button>
                  <button className="btn btn-ghost btn-grow" onClick={actions.returnFromBattle}>
                    Retreat
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function BattleScreen() {
  const s = useGame();
  if (!s.player) return null;
  if (s.battle) return <BattleArena />;
  return <BattleHub />;
}
