import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import { nextAutoCastSlot } from '../game/battle';
import { SLOT_UNLOCK, gearStatText, heroStats, itemPower, normalizeCastOrder, stageBaseReward } from '../game/engine';
import { ELEMENT_INFO, RARITY_COLOR, RARITY_NAME, SKILL_MAP } from '../game/skills';
import { actions, getGameState, useGame } from '../game/store';
import { REGION_MAP, REGIONS } from '../game/world';
import type { RegionDef } from '../game/types';
import { BattleView2D } from '../two/BattleView2D';
import { heroPortraitDataUrl } from '../two/sprite2d';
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

      <div className="card stage-hero" style={{ backgroundImage: `url(/art/arena-${region.id}.webp)` }}>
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
// Arena (2D stage + DOM HUD)
// ---------------------------------------------------------------------------

const settingsPanelStyle: CSSProperties = {
  position: 'absolute',
  top: 'calc(100% + 8px)',
  right: 0,
  zIndex: 12,
  width: 214,
  gap: 8,
  padding: 10,
  borderRadius: 16,
  border: '1.5px solid #e6c485',
  boxShadow: '0 10px 24px rgba(8, 14, 40, 0.42), inset 0 1px 0 #fff',
  pointerEvents: 'auto',
};
const settingsRowStyle: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 };
const settingsSegStyle: CSSProperties = { flex: 1, maxWidth: 134, padding: 3, borderRadius: 12 };
const settingsSegBtnStyle: CSSProperties = { padding: '6px 4px', fontSize: 10 };

function BattleArena() {
  const s = useGame();
  const b = s.battle!;
  const region = REGION_MAP[b.regionId];
  const hero = b.units.find((u) => u.hero)!;
  const [shake, setShake] = useState<number | null>(null);
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<BattleView2D | null>(null);
  const ctrlRef = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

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

  // Close the settings popover when the fight ends.
  useEffect(() => {
    if (b.status !== 'fighting') setSettingsOpen(false);
  }, [b.status]);

  // Close the settings popover on an outside tap or Escape.
  useEffect(() => {
    if (!settingsOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!ctrlRef.current?.contains(e.target as Node)) setSettingsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [settingsOpen]);

  // Mount the 2D arena once.
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const view = new BattleView2D(el);
    viewRef.current = view;
    const st = getGameState();
    if (st.battle && st.player) view.sync(st.battle, REGION_MAP[st.battle.regionId], st.player);
    return () => {
      viewRef.current = null;
      view.dispose();
    };
  }, []);

  // Push every battle tick into the scene.
  useEffect(() => {
    const st = getGameState();
    if (st.battle && st.player) viewRef.current?.sync(st.battle, REGION_MAP[st.battle.regionId], st.player);
  });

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

  const p = s.player!;
  const powers = heroStats(p);
  // The battle HUD shows the same generated avatar portrait as the Hero screen and dialogue.
  const hudPortrait =
    heroPortraitDataUrl(p.cls, p.avatar) ?? (p.cls === 'sword' ? '/art/hero-sword.webp' : '/art/hero-staff.webp');
  const foes = b.units.filter((u) => u.team === 'enemy');
  const enemiesLeft = foes.filter((u) => u.alive).length;
  const leadFoe = foes.find((u) => u.alive && u.boss) ?? foes.find((u) => u.alive) ?? foes[0];
  // The top bar tracks the current lead foe, like SxS; the counter shows how many remain.
  const foePct = leadFoe && leadFoe.maxHp > 0 ? Math.max(0, Math.min(100, (leadFoe.hp / leadFoe.maxHp) * 100)) : 0;
  const heroPct = Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100));
  const ultReady = hero.alive && hero.ult >= 100 && b.status === 'fighting';
  const canAct = b.status === 'fighting' && hero.alive;
  const stage = region.stages[b.stageIndex];
  const ultDeg = Math.max(0, Math.min(100, hero.ult)) * 3.6;
  // Cast order queue as this battle uses it, plus the skill auto-cast will try
  // next (the queue-head highlight).
  const castQueue = normalizeCastOrder(b.castOrder);
  const nextCastSlot = nextAutoCastSlot(b);

  return (
    <div className="battle-arena">
      <div className="arena-shade" />

      <div className="battle-top">
        <div className="battle-top-row">
          <div className="battle-player">
            <button className="battle-retreat" onClick={actions.returnFromBattle} title={s.battleFromWorld ? 'Retreat to the world map' : 'Retreat to stage select'} aria-label="Retreat">
              <Icon name="close" size={13} />
            </button>
            <div className={`bp-avatar cls-${p.cls}`}>
              <img src={hudPortrait} alt="" />
            </div>
            <div className="bp-info">
              <div className="bp-line">
                <b>{p.name}</b>
                <span className="bp-lv">Lv {p.level}</span>
              </div>
              <div className="bp-power">
                <Icon name="battle" size={11} /> {fmt(powers.power)} <small>Power</small>
              </div>
              <div className="bp-hp">
                <i style={{ width: `${heroPct}%` }} />
              </div>
            </div>
          </div>
          <div className="battle-ctrls" ref={ctrlRef} style={{ position: 'relative' }}>
            <button
              className={`icon-btn round ${settingsOpen ? 'on' : ''}`}
              onClick={() => setSettingsOpen((v) => !v)}
              title="Battle settings"
              aria-label="Battle settings"
              aria-expanded={settingsOpen}
              aria-controls="battle-settings-panel"
              style={{ width: 40, height: 40 }}
            >
              <Icon name="settings" size={16} style={{ ['--icon-bg' as string]: '#fffaf0' }} />
            </button>
            {settingsOpen && (
              <div id="battle-settings-panel" className="card" role="group" aria-label="Battle controls" style={settingsPanelStyle}>
                <div style={settingsRowStyle}>
                  <span className="kicker">Skills</span>
                  <div className="seg" style={{ ...settingsSegStyle, gridTemplateColumns: '1fr 1fr' }}>
                    <button
                      className={`seg-btn ${b.autoSkills ? 'active' : ''}`}
                      onClick={() => {
                        if (!b.autoSkills) actions.toggleAutoSkills();
                      }}
                      aria-pressed={b.autoSkills}
                      style={settingsSegBtnStyle}
                    >
                      AUTO
                    </button>
                    <button
                      className={`seg-btn ${!b.autoSkills ? 'active' : ''}`}
                      onClick={() => {
                        if (b.autoSkills) actions.toggleAutoSkills();
                      }}
                      aria-pressed={!b.autoSkills}
                      style={settingsSegBtnStyle}
                    >
                      MANUAL
                    </button>
                  </div>
                </div>
                <div style={settingsRowStyle}>
                  <span className="kicker">Speed</span>
                  <div className="seg" style={{ ...settingsSegStyle, gridTemplateColumns: 'repeat(3, 1fr)' }}>
                    {[1, 2, 3].map((sp) => (
                      <button
                        key={sp}
                        className={`seg-btn ${b.speed === sp ? 'active' : ''}`}
                        onClick={() => actions.setSpeed(sp)}
                        aria-pressed={b.speed === sp}
                        style={{ ...settingsSegBtnStyle, padding: '6px 2px' }}
                      >
                        ×{sp}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  className={`toggle ${b.paused ? 'on' : ''}`}
                  onClick={() => {
                    actions.togglePause();
                    setSettingsOpen(false);
                  }}
                  disabled={b.status !== 'fighting'}
                  style={{ justifyContent: 'center', width: '100%', padding: '7px 10px', fontSize: 10.5 }}
                >
                  <Icon name={b.paused ? 'play' : 'pause'} size={12} />
                  {b.paused ? 'Resume' : 'Pause'}
                </button>
              </div>
            )}
          </div>
        </div>
        <div className={`battle-enemybar ${b.isBoss ? 'boss' : ''}`}>
          <span className="be-orb">
            <Icon name={leadFoe?.icon ?? 'sword'} size={16} />
          </span>
          <div className="be-main">
            <div className="be-line">
              <b>{leadFoe?.name ?? stage.name}</b>
              <span>
                {b.isBoss ? 'Hieromon' : `Stage ${b.stageIndex + 1}`} · {region.name}
              </span>
            </div>
            <div className="be-hp">
              <i style={{ width: `${foePct}%` }} />
            </div>
          </div>
          <span className="be-count">
            <b>{enemiesLeft}</b>
            <small>left</small>
          </span>
        </div>
      </div>

      <div className="battle3d-wrap">
        <div className={`battle-stage3d ${b.status === 'fighting' ? 'live' : ''} region-${region.id}`}>
          <div className="battle3d-mount" ref={mountRef} />
          {b.paused && b.status === 'fighting' && (
            <div className="paused-banner">
              <Icon name="pause" size={16} /> Paused
            </div>
          )}
        </div>
      </div>

      <div className="battle-bottom">
        <div className="battle-deck">
          <button
            className={`ult-btn ${ultReady ? 'ready' : ''}`}
            onClick={() => actions.castUlt()}
            disabled={!ultReady}
            title={`${b.ultMeta.name} — ${b.ultMeta.desc}`}
          >
            <span className="ult-ring" style={{ background: `conic-gradient(#f0a63c ${ultDeg}deg, rgba(120,96,70,.22) 0deg)` }} />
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
              const castNo = castQueue.indexOf(i) + 1;
              const upNext = !!def && i === nextCastSlot;
              const cls = [
                'skill-btn',
                ready ? 'ready' : '',
                upNext ? 'queue-head' : '',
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
                  title={
                    def
                      ? `${def.name} — ${def.desc} · Cast #${castNo}${upNext ? ' · next in queue' : ''}`
                      : m.name
                  }
                  style={{
                    ['--ec' as string]: m.element ? ELEMENT_INFO[m.element].color : '#8f97bd',
                    ['--rc' as string]: def ? RARITY_COLOR[def.rarity] : '#3a4270',
                  }}
                >
                  {def && (
                    <span
                      className="skill-order"
                      role="img"
                      aria-label={`Cast order ${castNo}${upNext ? ', next in queue' : ''}`}
                    >
                      {castNo}
                    </span>
                  )}
                  <span className="skill-ico">
                    <Icon name={m.icon} size={20} />
                  </span>
                  <span className="skill-name">{def ? def.name : m.unlocked ? 'Empty' : `Lv ${SLOT_UNLOCK[i]}`}</span>
                  {def && <span className="skill-lv">Lv {m.level}</span>}
                  {onCd && (
                    <span
                      className="skill-cd"
                      style={{ background: `conic-gradient(rgba(74,58,44,.62) ${frac * 360}deg, rgba(74,58,44,.14) 0deg)` }}
                    >
                      <b>{Math.ceil(cd)}</b>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {b.status !== 'fighting' && (
        <div className="battle-result-backdrop">
          <div className={`battle-result ${b.status}`}>
            {b.status === 'won' ? (
              <>
                <div className="result-burst" aria-hidden="true" />
                <div className="result-art" aria-hidden="true">
                  <img src="/art/victory.webp" alt="" />
                </div>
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
