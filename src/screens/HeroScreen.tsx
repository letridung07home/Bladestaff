import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Icon } from '../components/Icon';
import { COMPANIONS, REGION_COMPANION } from '../game/companions';
import {
  GEAR_SLOTS,
  GEAR_SLOT_INFO,
  MAX_COOLDOWN_REDUCTION,
  MAX_ENHANCE,
  OFFHAND_UNLOCK,
  PASSIVE_SLOT_UNLOCK,
  SLOT_UNLOCK,
  companionStats,
  currentJob,
  enhanceCost,
  equippedPassives,
  gearStatText,
  heroStats,
  itemPower,
  jobForClass,
  jobStatus,
  jobTier,
  normalizeCastOrder,
  passiveAvailable,
  passiveTotals,
  salvageValue,
  slotPowerMul,
  slotXpToNext,
  xpToNext,
} from '../game/engine';
import {
  ELEMENT_INFO,
  HERO_BASIC,
  HERO_ULT,
  JOBS,
  PASSIVES,
  PASSIVE_STATS,
  PASSIVE_STAT_INFO,
  RARITY_COLOR,
  RARITY_NAME,
  RARITY_ORDER,
  SKILLS,
  SKILL_MAP,
  formatPassiveStat,
  getJob,
  getPassive,
  jobPassive,
  jobSkills,
  passiveSummary,
  skillTypeLabel,
} from '../game/skills';
import { actions, useGame } from '../game/store';
import { REGION_MAP } from '../game/world';
import type { GearSlot, HeroClass, HeroTab, PassiveDef, PlayerState } from '../game/types';
import { fmt, fmt1, pctWidth } from '../ui';

const TABS: { id: HeroTab; label: string; icon: 'person' | 'sparkle' | 'star' | 'shield' }[] = [
  { id: 'overview', label: 'Overview', icon: 'person' },
  { id: 'skills', label: 'Skills', icon: 'sparkle' },
  { id: 'passive', label: 'Passive', icon: 'star' },
  { id: 'gear', label: 'Gear', icon: 'shield' },
];

const HERO_ART: Record<HeroClass, string> = {
  sword: '/art/hero-sword.webp',
  staff: '/art/hero-staff.webp',
};

const CLASS_INFO: Record<HeroClass, { name: string; tag: string; blurb: string }> = {
  sword: { name: 'Warrior', tag: 'Melee · Sturdy', blurb: '+15% HP, +12% DEF. Basic attack hits an adjacent foe.' },
  staff: { name: 'Mage', tag: 'Ranged · Burst', blurb: '+12% ATK, +1 SPD. Basic attack hits from 3 tiles away.' },
};

function ownedSkills(p: PlayerState) {
  return SKILLS.filter((sk) => sk.id in p.ownedSkills).sort(
    (a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity) || a.name.localeCompare(b.name),
  );
}

export function HeroScreen() {
  const s = useGame();

  return (
    <div className="screen-scroll hero-screen">
      <div className="screen-head">
        <div>
          <div className="kicker">Chosen Adventurer</div>
          <h2 className="screen-title">Hero</h2>
        </div>
      </div>

      <div className="seg">
        {TABS.map((t) => (
          <button key={t.id} className={`seg-btn ${s.heroTab === t.id ? 'active' : ''}`} onClick={() => actions.setHeroTab(t.id)}>
            <Icon name={t.icon} size={14} /> {t.label}
          </button>
        ))}
      </div>

      {s.heroTab === 'overview' && <Overview />}
      {s.heroTab === 'skills' && <SkillsTab />}
      {s.heroTab === 'passive' && <PassiveTab />}
      {s.heroTab === 'gear' && <GearTab />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

function Overview() {
  const s = useGame();
  const p = s.player!;
  const st = heroStats(p);
  const need = xpToNext(p.level);
  const cls = CLASS_INFO[p.cls];
  const job = currentJob(p);
  const tier = jobTier(p);
  const unlockedJobs = p.unlockedJobs ?? [];
  const nextJob =
    JOBS.filter((j) => j.baseClass === p.cls && !unlockedJobs.includes(j.id)).sort((a, b) => a.tier - b.tier)[0] ?? null;

  return (
    <>
      <section className={`card hero-card hero-card-${p.cls}`}>
        <div className="hero-card-art" style={{ backgroundImage: `url(${HERO_ART[p.cls]})` }}>
          <span className={`hero-emblem cls-${p.cls}`}>
            <Icon name={p.cls === 'sword' ? 'sword' : 'staff'} size={17} />
          </span>
        </div>
        <div className="hero-card-body">
          <div className="hero-name">
            {p.name} <span className="hero-class-tag">{cls.name} · Tier {tier}</span>
          </div>
          <div className="hero-sub">
            Lv {p.level} · {job ? `${job.name} · ${job.title}` : 'Tier 1 base class'} · {p.companionsUnlocked.length}/6 companions · {p.statues.length}/4 statues
          </div>
          <div className="xp-bar big">
            <div className="xp-bar-fill" style={{ width: pctWidth(p.xp, need) }} />
            <span className="xp-bar-text">XP {fmt(p.xp)} / {fmt(need)}</span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Class</h3>
          <span className="muted small">One-tap switch · dual-class skills</span>
        </div>
        <div className="class-switch">
          {(['sword', 'staff'] as HeroClass[]).map((c) => {
            const active = p.cls === c;
            const info = CLASS_INFO[c];
            const basic = HERO_BASIC[c];
            const ult = HERO_ULT[c];
            const cJob = jobForClass(p, c);
            const cTier = cJob?.tier ?? 1;
            const cPassive = cJob ? jobPassive(cJob) : null;
            const cNext =
              JOBS.filter((j) => j.baseClass === c && !unlockedJobs.includes(j.id)).sort((a, b) => a.tier - b.tier)[0] ?? null;
            return (
              <button key={c} className={`class-card ${c} ${active ? 'active' : ''}`} onClick={() => actions.switchClass(c)}>
                <div className="class-art" style={{ backgroundImage: `url(${HERO_ART[c]})` }}>
                  <span className="class-ico"><Icon name={c === 'sword' ? 'sword' : 'staff'} size={14} /></span>
                </div>
                <div className="class-main">
                  <div className="class-top">
                    <div className="class-title">
                      <b>{info.name}</b>
                      <span>{info.tag}</span>
                    </div>
                    {active && (
                      <span className="class-on">
                        <Icon name="check" size={11} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <div className="class-blurb">{info.blurb}</div>
                  <div className="class-line">
                    <Icon name={basic.icon} size={12} /> <b>{basic.name}</b> — {basic.power * 100}% ATK, range {basic.range}
                  </div>
                  <div className="class-line">
                    <Icon name={ult.icon} size={12} /> <b>{ult.name}</b> — ultimate, all foes
                  </div>
                  <div className="class-line">
                    <Icon name="crown" size={12} /> <b>Tier {cTier}{cJob ? ` · ${cJob.name}` : ' · Base class'}</b>
                    {cNext ? ` — next: ${cNext.name} (Lv ${cNext.unlockLevel})` : ' — top tier reached'}
                  </div>
                  {cJob && cPassive && (
                    <div className="class-line">
                      <Icon name={cPassive.icon} size={12} /> <b>{cPassive.name}</b> — {passiveSummary(cPassive, p.level)}
                    </div>
                  )}
                  <div className="class-cta">{active ? `Current class · Tier ${cTier}` : 'Tap to switch'}</div>
                </div>
              </button>
            );
          })}
        </div>
        <p className="sheet-note">
          <Icon name="info" size={12} /> Your class sets your basic attack and ultimate. You can still equip both Sword and Staff skills.
        </p>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Job Tier</h3>
          <span className="muted small">{cls.name} · Tier {tier}{job ? ` ${job.name}` : ''}</span>
        </div>
        <div className="collection">
          {JOBS.filter((j) => j.baseClass === p.cls).map((j) => {
            const status = jobStatus(p, j.id);
            const jp = jobPassive(j);
            const skills = jobSkills(j);
            const el = ELEMENT_INFO[j.element];
            const active = job?.id === j.id;
            return (
              <div
                key={j.id}
                className="coll-row"
                style={{
                  ['--rc' as string]: active ? RARITY_COLOR.legendary : status === 'unlocked' ? RARITY_COLOR.epic : '#c9b28b',
                  ['--ec' as string]: el.color,
                }}
              >
                <span className="coll-ico">
                  <Icon name={status === 'unlocked' ? j.icon : 'lock'} size={18} />
                </span>
                <div className="coll-body">
                  <div className="coll-name">
                    Tier {j.tier} · {j.name} <em style={{ color: el.color }}>{j.title}</em>
                    {active && <span className="badge badge-gold">Current job</span>}
                    {status === 'unlocked' && !active && <span className="badge">Unlocked</span>}
                    {status === 'available' && <span className="badge badge-green">Ready in Summon</span>}
                  </div>
                  <div className="coll-meta">
                    {active
                      ? 'Active tier'
                      : status === 'unlocked'
                        ? 'Unlocked'
                        : status === 'available'
                          ? 'Unlock it in Summon'
                          : status === 'tier'
                            ? `Unlock ${getJob(j.requires ?? '')?.name ?? 'Tier 2'} in Summon first`
                            : `Needs Lv ${j.unlockLevel} as ${CLASS_INFO[j.baseClass].name}`}
                    {jp ? ` · Passive: ${jp.name} (${passiveSummary(jp, p.level)})` : ''} · {skills.length} skills
                  </div>
                  <div className="coll-desc">
                    {status === 'unlocked' ? `${j.desc} Skills: ${skills.map((sk) => sk.name).join(', ')}.` : j.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <p className="sheet-note">
          <Icon name="info" size={12} /> Summon unlocks each job when its base class reaches the needed level. Each job grants its passive and {JOBS[0].skillIds.length} skills{nextJob ? `. Next ${cls.name} job: ${nextJob.name} at Lv ${nextJob.unlockLevel}` : ''}.
        </p>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Stats</h3>
          <span className="power-inline"><Icon name="battle" size={13} /> Power {fmt(st.power)}</span>
        </div>
        <div className="stat-grid">
          <div className="stat-tile"><span>HP</span><b>{fmt(st.hp)}</b></div>
          <div className="stat-tile"><span>ATK</span><b>{fmt1(st.atk)}</b></div>
          <div className="stat-tile"><span>DEF</span><b>{fmt1(st.def)}</b></div>
          <div className="stat-tile"><span>SPD</span><b>{fmt1(st.spd)}</b></div>
          <div className="stat-tile"><span>CRIT</span><b>{fmt1(st.crit)}%</b></div>
          <div className="stat-tile highlight"><span>POWER</span><b>{fmt(st.power)}</b></div>
        </div>
        <div className="stat-bonus-row">
          <span><Icon name="compass" size={12} /> Exploration +{Math.round(st.exploreBonus * 100)}%</span>
          <span><Icon name="statue" size={12} /> Statues +{Math.round(st.statueBonus * 100)}%</span>
          {st.cooldownPct > 0 && (
            <span><Icon name="clock" size={12} /> Cooldowns -{(st.cooldownPct * 100).toFixed(1)}%</span>
          )}
          <span><Icon name="crown" size={12} /> Party passives</span>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Companions</h3>
          <span className="muted small">Party {p.party.length}/{2} · they fight beside you</span>
        </div>
        <div className="comp-list">
          {COMPANIONS.map((def) => {
            const unlocked = p.companionsUnlocked.includes(def.id);
            if (!unlocked) {
              const regionId = Object.entries(REGION_COMPANION).find(([, cid]) => cid === def.id)?.[0];
              const region = regionId ? REGION_MAP[regionId] : null;
              return (
                <div key={def.id} className="comp-row locked">
                  <div className="comp-portrait locked">
                    <Icon name="lock" size={15} />
                  </div>
                  <div className="comp-info">
                    <div className="comp-name">??? <span>{def.role}</span></div>
                    <div className="comp-passive">Waiting somewhere in {region ? region.name : 'Kanstein'}. Explore to find them.</div>
                  </div>
                </div>
              );
            }
            const cs = companionStats(def, p.level);
            const inParty = p.party.includes(def.id);
            const el = ELEMENT_INFO[def.element];
            return (
              <div key={def.id} className={`comp-row ${inParty ? 'in-party' : ''}`}>
                <div className="comp-portrait-wrap">
                  <img className="comp-portrait" src={def.portrait} alt={def.name} />
                  <span className="comp-el" style={{ color: el.color, borderColor: `${el.color}88` }}>
                    <Icon name={el.icon} size={10} />
                  </span>
                </div>
                <div className="comp-info">
                  <div className="comp-name">
                    {def.name} <span>{def.title}</span>
                  </div>
                  <div className="comp-meta">
                    <span className="tag">{def.role}</span>
                    <span className="tag" style={{ color: el.color, borderColor: `${el.color}55` }}>
                      <Icon name={el.icon} size={10} /> {el.name}
                    </span>
                  </div>
                  <div className="comp-stats">
                    HP {fmt(cs.hp)} · ATK {cs.atk} · DEF {cs.def} · SPD {fmt1(cs.spd)}
                    {def.range > 1 ? ` · RNG ${def.range}` : ''}
                  </div>
                  <div className="comp-passive">{def.passiveDesc}</div>
                </div>
                <button
                  className={`btn btn-sm ${inParty ? 'btn-ghost active' : 'btn-primary'}`}
                  onClick={() => actions.toggleParty(def.id)}
                >
                  {inParty ? 'In Party' : 'Add'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

function PickerFrame({
  kicker,
  title,
  note,
  onClose,
  children,
}: {
  kicker: string;
  title: string;
  note: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div>
            <div className="kicker">{kicker}</div>
            <h3>{title}</h3>
          </div>
          <button className="icon-btn round" onClick={onClose} aria-label="Close">
            <Icon name="close" size={17} />
          </button>
        </div>
        <p className="sheet-note">
          <Icon name="info" size={12} /> {note}
        </p>
        <div className="sheet-list">{children}</div>
      </div>
    </div>
  );
}

function SkillPicker({ slotIdx, onClose }: { slotIdx: number; onClose: () => void }) {
  const s = useGame();
  const p = s.player!;
  const slot = p.loadout[slotIdx];
  const mul = slotPowerMul(slot.level);
  const owned = ownedSkills(p);

  return (
    <PickerFrame
      kicker={`Skill Slot ${slotIdx + 1} · Lv ${slot.level}`}
      title="Choose a Skill"
      note={<>Slot power ×{mul.toFixed(2)}. A new skill inherits this slot's level.</>}
      onClose={onClose}
    >
          {slot.skillId && (
            <button
              className="skill-opt unequip"
              onClick={() => {
                actions.equipSkill(slotIdx, null);
                onClose();
              }}
            >
              <Icon name="close" size={14} /> Unequip this slot
            </button>
          )}
          {owned.map((sk) => {
            const eq = slot.skillId === sk.id;
            const el = ELEMENT_INFO[sk.element];
            return (
              <button
                key={sk.id}
                className={`skill-opt ${eq ? 'equipped' : ''}`}
                style={{ ['--rc' as string]: RARITY_COLOR[sk.rarity], ['--ec' as string]: el.color }}
                onClick={() => {
                  actions.equipSkill(slotIdx, sk.id);
                  onClose();
                }}
              >
                <span className="skill-opt-ico">
                  <Icon name={sk.icon} size={19} />
                </span>
                <span className="skill-opt-body">
                  <span className="skill-opt-name">
                    {sk.name} <em style={{ color: RARITY_COLOR[sk.rarity] }}>{RARITY_NAME[sk.rarity]}</em>
                    {eq && <span className="badge badge-gold">Equipped</span>}
                  </span>
                  <span className="skill-opt-meta">
                    {skillTypeLabel(sk.type, sk.targeting)} · {sk.class === 'sword' ? 'Sword' : 'Staff'} ·{' '}
                    <i style={{ color: el.color }}>{el.name}</i> · Power ×{(sk.power * mul).toFixed(2)} · CD {sk.cooldown}s
                  </span>
                  <span className="skill-opt-desc">{sk.desc}</span>
                </span>
              </button>
            );
          })}
    </PickerFrame>
  );
}

function moveOrder(order: number[], from: number, to: number): number[] {
  const next = [...order];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, item);
  return next;
}

interface CastDrag {
  from: number;
  over: number;
  startY: number;
  moved: boolean;
}

function CastOrderCard({ p, onPickSlot }: { p: PlayerState; onPickSlot: (slotIdx: number) => void }) {
  const st = heroStats(p);
  const order = normalizeCastOrder(p.castOrder);
  const [drag, setDrag] = useState<CastDrag | null>(null);
  const dragRef = useRef<CastDrag | null>(null);
  dragRef.current = drag;
  const orderRef = useRef(order);
  orderRef.current = order;
  const rowRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const preview = drag && drag.moved ? moveOrder(order, drag.from, drag.over) : order;
  const dragging = drag !== null;

  const findOver = (clientY: number, shown: number[]): number => {
    let bestPos = 0;
    let bestDist = Infinity;
    shown.forEach((slotIdx, pos) => {
      const el = rowRefs.current[slotIdx];
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const dist = Math.abs(clientY - (rect.top + rect.height / 2));
      if (dist < bestDist) {
        bestDist = dist;
        bestPos = pos;
      }
    });
    return bestPos;
  };

  // The drag session listens on window: rows move in the DOM while dragging, so
  // row-level pointer capture drops events as soon as the order changes.
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const moved = d.moved || Math.abs(e.clientY - d.startY) > 5;
      const shown = d.moved ? moveOrder(orderRef.current, d.from, d.over) : orderRef.current;
      const over = moved ? findOver(e.clientY, shown) : d.over;
      if (moved !== d.moved || over !== d.over) setDrag({ ...d, moved, over });
    };
    const onEnd = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      setDrag(null);
      const committed = e.type === 'pointerup';
      if (!d.moved) {
        if (committed) {
          const slotIdx = orderRef.current[d.from];
          if (p.level >= SLOT_UNLOCK[slotIdx]) onPickSlot(slotIdx);
        }
        return;
      }
      if (committed && d.over !== d.from) actions.setCastOrder(moveOrder(orderRef.current, d.from, d.over));
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [dragging, p.level, onPickSlot]);

  const onPointerDown = (pos: number) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragRef.current = { from: pos, over: pos, startY: e.clientY, moved: false };
    setDrag(dragRef.current);
  };

  const onKeyDown = (pos: number) => (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' && pos > 0) {
      e.preventDefault();
      actions.setCastOrder(moveOrder(order, pos, pos - 1));
    } else if (e.key === 'ArrowDown' && pos < order.length - 1) {
      e.preventDefault();
      actions.setCastOrder(moveOrder(order, pos, pos + 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const slotIdx = order[pos];
      if (p.level >= SLOT_UNLOCK[slotIdx]) onPickSlot(slotIdx);
    }
  };

  return (
    <section className="card">
      <div className="card-head">
        <h3>Cast Order</h3>
        <span className="muted small">Drag to reorder · auto-cast 1 → 4</span>
      </div>
      <div className="cast-list">
        {preview.map((slotIdx, pos) => {
          const slot = p.loadout[slotIdx];
          const unlocked = p.level >= SLOT_UNLOCK[slotIdx];
          const def = unlocked && slot?.skillId ? SKILL_MAP[slot.skillId] : null;
          const isDragging = !!drag && drag.moved && order[drag.from] === slotIdx;
          const el = def ? ELEMENT_INFO[def.element] : null;
          return (
            <div
              key={slotIdx}
              ref={(node) => {
                rowRefs.current[slotIdx] = node;
              }}
              className={`cast-row ${def ? 'filled' : ''} ${unlocked ? '' : 'locked'} ${isDragging ? 'dragging' : ''}`}
              style={{
                ['--rc' as string]: def ? RARITY_COLOR[def.rarity] : '#c9b28b',
                ['--ec' as string]: el ? el.color : '#8f97bd',
              }}
              role="button"
              tabIndex={0}
              aria-label={`Cast position ${pos + 1}: ${!unlocked ? `slot ${slotIdx + 1} locked` : def ? def.name : 'empty'}. Arrow up or down moves it.`}
              onPointerDown={onPointerDown(pos)}
              onKeyDown={onKeyDown(pos)}
            >
              <span className="cast-no">{pos + 1}</span>
              <span className="cast-ico">
                <Icon name={!unlocked ? 'lock' : def ? def.icon : 'sparkle'} size={17} />
              </span>
              <span className="cast-body">
                <b>
                  {!unlocked
                    ? `Slot ${slotIdx + 1} · Unlocks Lv ${SLOT_UNLOCK[slotIdx]}`
                    : def
                      ? def.name
                      : `Slot ${slotIdx + 1} · Empty`}
                </b>
                <span>
                  {def
                    ? `Slot ${slotIdx + 1} · Lv ${slot.level} · CD ${(def.cooldown * (1 - st.cooldownPct)).toFixed(1)}s`
                    : unlocked
                      ? 'Tap to equip a skill'
                      : `Opens at hero Lv ${SLOT_UNLOCK[slotIdx]}`}
                </span>
              </span>
              <span className="cast-grip" aria-hidden="true">
                <i /><i /><i /><i /><i /><i />
              </span>
            </div>
          );
        })}
      </div>
      <p className="sheet-note">
        <Icon name="info" size={12} /> Auto-battle casts ready skills from 1 to 4, then starts again at 1. Skills on cooldown are skipped. Tap a skill to change it.
      </p>
    </section>
  );
}

function SkillsTab() {
  const s = useGame();
  const p = s.player!;
  const [pickSlot, setPickSlot] = useState<number | null>(null);
  const owned = ownedSkills(p);
  const basic = HERO_BASIC[p.cls];
  const ult = HERO_ULT[p.cls];
  const job = currentJob(p);
  const tier = jobTier(p);
  const jobPas = job ? jobPassive(job) : null;
  const castOrder = normalizeCastOrder(p.castOrder);

  return (
    <>
      <CastOrderCard p={p} onPickSlot={setPickSlot} />

      <section className="card">
        <div className="card-head">
          <h3>Skill Loadout</h3>
          <span className="muted small">Tap a slot to change its skill</span>
        </div>
        <div className="loadout-grid">
          {p.loadout.map((slot, i) => {
            const unlocked = p.level >= SLOT_UNLOCK[i];
            const def = unlocked && slot.skillId ? SKILL_MAP[slot.skillId] : null;
            const need = slotXpToNext(slot.level);
            return (
              <button
                key={i}
                className={`slot-card ${unlocked ? '' : 'locked'} ${def ? 'filled' : ''}`}
                style={{
                  ['--rc' as string]: def ? RARITY_COLOR[def.rarity] : '#3a4270',
                  ['--ec' as string]: def ? ELEMENT_INFO[def.element].color : '#8f97bd',
                }}
                onClick={() => {
                  if (unlocked) setPickSlot(i);
                }}
              >
                <span className="slot-no">Slot {i + 1}</span>
                {unlocked && def && <span className="slot-rarity">{RARITY_NAME[def.rarity]}</span>}
                <span className="slot-ico">
                  <Icon name={unlocked ? (def ? def.icon : 'sparkle') : 'lock'} size={22} />
                </span>
                <span className="slot-name">{!unlocked ? `Unlocks Lv ${SLOT_UNLOCK[i]}` : def ? def.name : 'Empty'}</span>
                {unlocked && (
                  <span className="slot-lv">
                    Lv {slot.level} · Cast #{castOrder.indexOf(i) + 1}
                  </span>
                )}
                {unlocked && def && (
                  <span className="slot-xp">
                    <i style={{ width: pctWidth(slot.xp, need) }} />
                  </span>
                )}
                {!unlocked && <span className="slot-lv muted">Tap after Lv {SLOT_UNLOCK[i]}</span>}
              </button>
            );
          })}
        </div>
        <p className="sheet-note">
          <Icon name="info" size={12} /> Slots keep their level. A new skill placed in a leveled slot inherits that level at once. Slots gain XP when you cast skills and win battles.
        </p>
      </section>

      <section className="card kit-card">
        <div className="card-head">
          <h3>{CLASS_INFO[p.cls].name} Kit · Tier {tier}{job ? ` ${job.name}` : ''}</h3>
          <span className="muted small">{job ? `${job.name} job` : 'Base class'}</span>
        </div>
        <div className="kit-row">
          <span className="kit-ico"><Icon name={basic.icon} size={16} /></span>
          <div><b>{basic.name}</b><span>{basic.desc}</span></div>
        </div>
        <div className="kit-row ult">
          <span className="kit-ico"><Icon name={ult.icon} size={16} /></span>
          <div><b>{ult.name} <em>Ultimate</em></b><span>{ult.desc}</span></div>
        </div>
        {job && jobPas && (
          <div className="kit-row">
            <span className="kit-ico"><Icon name={jobPas.icon} size={16} /></span>
            <div>
              <b>{jobPas.name} <em>Job passive · Tier {job.tier}</em></b>
              <span>{passiveSummary(jobPas, p.level)} — {jobPas.desc} Equip it in the Passive tab.</span>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Skill Collection</h3>
          <button className="btn btn-sm btn-primary" onClick={() => actions.go('summon')}>
            <Icon name="summon" size={13} /> Summon
          </button>
        </div>
        <div className="muted small" style={{ marginBottom: 8 }}>
          {owned.length} of {SKILLS.length} skills owned · {SKILLS.filter((sk) => sk.pool).length} in the gacha pool
        </div>
        <div className="collection">
          {owned.map((sk) => {
            const el = ELEMENT_INFO[sk.element];
            const equippedSlot = p.loadout.findIndex((sl, i) => sl.skillId === sk.id && p.level >= SLOT_UNLOCK[i]);
            return (
              <div
                key={sk.id}
                className="coll-row"
                style={{ ['--rc' as string]: RARITY_COLOR[sk.rarity], ['--ec' as string]: el.color }}
              >
                <span className="coll-ico"><Icon name={sk.icon} size={18} /></span>
                <div className="coll-body">
                  <div className="coll-name">
                    {sk.name} <em style={{ color: RARITY_COLOR[sk.rarity] }}>{RARITY_NAME[sk.rarity]}</em>
                    {equippedSlot >= 0 && <span className="badge">Slot {equippedSlot + 1}</span>}
                  </div>
                  <div className="coll-meta">
                    {skillTypeLabel(sk.type, sk.targeting)} · {sk.class === 'sword' ? 'Sword' : 'Staff'} ·{' '}
                    <i style={{ color: el.color }}>{el.name}</i> · Power ×{sk.power.toFixed(2)} · CD {sk.cooldown}s
                  </div>
                  <div className="coll-desc">{sk.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {pickSlot !== null && <SkillPicker slotIdx={pickSlot} onClose={() => setPickSlot(null)} />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Passive
// ---------------------------------------------------------------------------

function PassivePicker({ slotIdx, onClose }: { slotIdx: number; onClose: () => void }) {
  const s = useGame();
  const p = s.player!;
  const slots = equippedPassives(p);
  const available = PASSIVES.filter((def) => passiveAvailable(p, def.id));

  return (
    <PickerFrame
      kicker={`Passive Slot ${slotIdx + 1}`}
      title="Choose a Passive"
      note={
        <>
          Bonuses scale with your hero level (Lv {p.level}). A passive can sit in one slot only.
        </>
      }
      onClose={onClose}
    >
          {slots[slotIdx] && (
            <button
              className="skill-opt unequip"
              onClick={() => {
                actions.equipPassive(slotIdx, null);
                onClose();
              }}
            >
              <Icon name="close" size={14} /> Unequip this slot
            </button>
          )}
          {available.map((def) => {
            const el = ELEMENT_INFO[def.element];
            const eqSlot = slots.indexOf(def.id);
            const here = eqSlot === slotIdx;
            return (
              <button
                key={def.id}
                className={`skill-opt ${here ? 'equipped' : ''}`}
                style={{ ['--rc' as string]: RARITY_COLOR[def.rarity], ['--ec' as string]: el.color }}
                onClick={() => {
                  actions.equipPassive(slotIdx, def.id);
                  onClose();
                }}
              >
                <span className="skill-opt-ico">
                  <Icon name={def.icon} size={19} />
                </span>
                <span className="skill-opt-body">
                  <span className="skill-opt-name">
                    {def.name} <em style={{ color: RARITY_COLOR[def.rarity] }}>{RARITY_NAME[def.rarity]}</em>
                    {def.job && <span className="badge">Job · {getJob(def.job)?.name}</span>}
                    {here && <span className="badge badge-gold">Equipped</span>}
                    {eqSlot >= 0 && !here && <span className="badge">Moves from Slot {eqSlot + 1}</span>}
                  </span>
                  <span className="skill-opt-meta">
                    <i>{passiveSummary(def, p.level)}</i> · <i style={{ color: el.color }}>{el.name}</i>
                  </span>
                  <span className="skill-opt-desc">{def.desc}</span>
                </span>
              </button>
            );
          })}
    </PickerFrame>
  );
}

function PassiveTab() {
  const s = useGame();
  const p = s.player!;
  const [pickSlot, setPickSlot] = useState<number | null>(null);
  const slots = equippedPassives(p);
  const totals = passiveTotals(p);
  const activeStats = PASSIVE_STATS.filter((stat) => totals[stat] > 0);
  const unlockedCount = PASSIVE_SLOT_UNLOCK.filter((lv) => p.level >= lv).length;
  const available = PASSIVES.filter((def) => passiveAvailable(p, def.id));

  const quickEquip = (def: PassiveDef) => {
    const at = slots.indexOf(def.id);
    if (at >= 0) {
      actions.equipPassive(at, null);
      return;
    }
    const empty = PASSIVE_SLOT_UNLOCK.findIndex((lv, i) => p.level >= lv && !slots[i]);
    if (empty < 0) {
      actions.addToast(
        unlockedCount >= PASSIVE_SLOT_UNLOCK.length
          ? 'All passive slots are full. Tap a slot to swap.'
          : 'No empty passive slot yet. Unlock the next one by leveling up.',
        'info',
        'red',
      );
      return;
    }
    actions.equipPassive(empty, def.id);
  };

  return (
    <>
      <section className="card">
        <div className="card-head">
          <h3>Passive Slots</h3>
          <span className="muted small">{unlockedCount}/4 unlocked · tap a slot to change</span>
        </div>
        <div className="loadout-grid">
          {PASSIVE_SLOT_UNLOCK.map((unlockLv, i) => {
            const unlocked = p.level >= unlockLv;
            const def = getPassive(slots[i]);
            const el = def ? ELEMENT_INFO[def.element] : null;
            return (
              <button
                key={i}
                className={`slot-card passive-slot ${unlocked ? '' : 'locked'} ${def ? 'filled' : ''}`}
                style={{
                  ['--rc' as string]: def ? RARITY_COLOR[def.rarity] : '#c9b28b',
                  ['--ec' as string]: el ? el.color : '#8f97bd',
                }}
                onClick={() => {
                  if (unlocked) setPickSlot(i);
                }}
              >
                <span className="slot-no">Passive {i + 1}</span>
                {unlocked && def && <span className="slot-rarity">{RARITY_NAME[def.rarity]}</span>}
                <span className="slot-ico">
                  <Icon name={!unlocked ? 'lock' : def ? def.icon : 'star'} size={22} />
                </span>
                <span className="slot-name">{!unlocked ? `Unlocks Lv ${unlockLv}` : def ? def.name : 'Empty'}</span>
                {def ? (
                  <span className="slot-bonus">{passiveSummary(def, p.level)}</span>
                ) : unlocked ? (
                  <span className="slot-lv muted">Tap to equip</span>
                ) : (
                  <span className="slot-lv muted">Opens at Lv {unlockLv}</span>
                )}
              </button>
            );
          })}
        </div>
        <div className="passive-total">
          {activeStats.length === 0 ? (
            <span className="muted">No passive bonuses yet. Equip a passive to raise your stats.</span>
          ) : (
            activeStats.map((stat) => (
              <span key={stat}>
                <Icon name={PASSIVE_STAT_INFO[stat].icon} size={12} />{' '}
                {formatPassiveStat(stat, stat === 'cooldown' ? Math.min(MAX_COOLDOWN_REDUCTION, totals[stat]) : totals[stat])}
              </span>
            ))
          )}
        </div>
        <p className="sheet-note">
          <Icon name="info" size={12} /> Passive slots unlock at Lv {PASSIVE_SLOT_UNLOCK.join(', ')}. Passives add their stats to your Hero stats and work in every battle. Values grow with your hero level. Job passives appear here after Summon unlocks their job.
        </p>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Passive Collection</h3>
          <span className="muted small">{available.length} of {PASSIVES.length} passives</span>
        </div>
        <div className="collection passive-collection">
          {available.map((def) => {
            const el = ELEMENT_INFO[def.element];
            const eqSlot = slots.indexOf(def.id);
            return (
              <div
                key={def.id}
                className="coll-row"
                style={{ ['--rc' as string]: RARITY_COLOR[def.rarity], ['--ec' as string]: el.color }}
              >
                <span className="coll-ico">
                  <Icon name={def.icon} size={18} />
                </span>
                <div className="coll-body">
                  <div className="coll-name">
                    {def.name} <em style={{ color: RARITY_COLOR[def.rarity] }}>{RARITY_NAME[def.rarity]}</em>
                    {def.job && <span className="badge badge-gold">Job · {getJob(def.job)?.name}</span>}
                    {eqSlot >= 0 && <span className="badge">Passive Slot {eqSlot + 1}</span>}
                  </div>
                  <div className="coll-meta">
                    <b>{passiveSummary(def, p.level)}</b> · <i style={{ color: el.color }}>{el.name}</i>
                  </div>
                  <div className="coll-desc">{def.desc}</div>
                </div>
                <button
                  className={`btn btn-sm ${eqSlot >= 0 ? 'btn-ghost active' : 'btn-primary'}`}
                  onClick={() => quickEquip(def)}
                >
                  {eqSlot >= 0 ? 'Remove' : 'Equip'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {pickSlot !== null && <PassivePicker slotIdx={pickSlot} onClose={() => setPickSlot(null)} />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Gear
// ---------------------------------------------------------------------------

function GearTab() {
  const s = useGame();
  const p = s.player!;
  const [sel, setSel] = useState<GearSlot>('weapon');
  const item = p.gear[sel] ?? null;
  const locked = sel === 'offhand' && p.level < OFFHAND_UNLOCK;
  const invItems = p.inventory.filter((i) => i.slot === sel).sort((a, b) => itemPower(b) - itemPower(a));
  const cost = item ? enhanceCost(item) : null;
  const canEnhance = !!item && item.enhance < MAX_ENHANCE && !!cost && p.gold >= cost.gold && p.ore >= cost.ore;

  return (
    <>
      <section className="card">
        <div className="card-head">
          <h3>Equipment</h3>
          <span className="muted small">Tap a slot to view, equip and enhance</span>
        </div>
        <div className="gear-grid">
          {GEAR_SLOTS.map((slot) => {
            const it = p.gear[slot] ?? null;
            const isLocked = slot === 'offhand' && p.level < OFFHAND_UNLOCK;
            const bag = p.inventory.filter((i) => i.slot === slot).length;
            return (
              <button
                key={slot}
                className={`gear-slot ${sel === slot ? 'sel' : ''} ${isLocked ? 'locked' : ''}`}
                style={{ ['--rc' as string]: it ? RARITY_COLOR[it.rarity] : '#3a4270' }}
                onClick={() => setSel(slot)}
              >
                <span className="gear-slot-label">{GEAR_SLOT_INFO[slot].name}</span>
                {it && !isLocked && <span className="gear-slot-rarity" style={{ color: RARITY_COLOR[it.rarity] }}>{RARITY_NAME[it.rarity]}</span>}
                <span className="gear-slot-ico">
                  <Icon name={it ? it.icon : isLocked ? 'lock' : GEAR_SLOT_INFO[slot].icon} size={20} />
                </span>
                {isLocked ? (
                  <span className="gear-slot-name muted">Unlocks at Lv {OFFHAND_UNLOCK}</span>
                ) : it ? (
                  <>
                    <span className="gear-slot-name" style={{ color: RARITY_COLOR[it.rarity] }}>
                      {it.name}
                      {it.enhance > 0 ? ` +${it.enhance}` : ''}
                    </span>
                    <span className="gear-slot-stat">{gearStatText(it)}</span>
                  </>
                ) : (
                  <span className="gear-slot-name muted">Empty</span>
                )}
                {bag > 0 && !isLocked && <span className="gear-bag-count">{bag} in bag</span>}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>{GEAR_SLOT_INFO[sel].name}</h3>
          {item && <span className="muted small">Item Power {fmt(itemPower(item))}</span>}
        </div>
        {locked ? (
          <p className="modal-text">
            The off-hand slot opens when you reach <b>Lv {OFFHAND_UNLOCK}</b>. Keep clearing stages and claiming Idle XP.
          </p>
        ) : item ? (
          <>
            <div className="equipped-row" style={{ ['--rc' as string]: RARITY_COLOR[item.rarity] }}>
              <span className="inv-ico big"><Icon name={item.icon} size={22} /></span>
              <div className="inv-info">
                <b style={{ color: RARITY_COLOR[item.rarity] }}>
                  {item.name}
                  {item.enhance > 0 ? ` +${item.enhance}` : ''}
                </b>
                <span>
                  {RARITY_NAME[item.rarity]} · Item Lv {item.ilvl} · {gearStatText(item)}
                </span>
              </div>
            </div>
            <div className="enhance-row">
              <div className="enhance-info">
                {item.enhance >= MAX_ENHANCE ? (
                  <b className="gold-text">Max enhance reached (+{MAX_ENHANCE})</b>
                ) : (
                  <>
                    <b>Enhance to +{item.enhance + 1}</b>
                    <span>
                      <i className={p.gold < (cost?.gold ?? 0) ? 'lack' : ''}>
                        <Icon name="coin" size={11} /> {fmt(cost?.gold ?? 0)}
                      </i>
                      <i className={p.ore < (cost?.ore ?? 0) ? 'lack' : ''}>
                        <Icon name="ore" size={11} /> {cost?.ore ?? 0}
                      </i>
                      <em>+8% base stat</em>
                    </span>
                  </>
                )}
              </div>
              <button className="btn btn-gold btn-sm" disabled={!canEnhance} onClick={() => actions.enhanceGear(sel)}>
                <Icon name="arrowUp" size={13} /> Enhance
              </button>
            </div>
          </>
        ) : (
          <p className="modal-text">Nothing equipped in this slot yet. Win battles, open chests or visit the merchant to find gear.</p>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Bag · {GEAR_SLOT_INFO[sel].name}</h3>
          <span className="muted small">{invItems.length} item{invItems.length === 1 ? '' : 's'}</span>
        </div>
        {invItems.length === 0 ? (
          <p className="modal-text muted">
            No spare {GEAR_SLOT_INFO[sel].name.toLowerCase()} items. Gear drops from stages, bosses, chests and the Traveling Merchant.
          </p>
        ) : (
          <div className="inv-list">
            {invItems.map((it) => {
              const delta = itemPower(it) - (item ? itemPower(item) : 0);
              const sv = salvageValue(it);
              return (
                <div key={it.id} className="inv-row" style={{ ['--rc' as string]: RARITY_COLOR[it.rarity] }}>
                  <span className="inv-ico"><Icon name={it.icon} size={18} /></span>
                  <div className="inv-info">
                    <b style={{ color: RARITY_COLOR[it.rarity] }}>
                      {it.name}
                      {it.enhance > 0 ? ` +${it.enhance}` : ''}
                    </b>
                    <span>
                      {gearStatText(it)} · Power {fmt(itemPower(it))}{' '}
                      {delta !== 0 && (
                        <em className={delta > 0 ? 'up' : 'down'}>
                          {delta > 0 ? `▲ +${fmt(delta)}` : `▼ -${fmt(Math.abs(delta))}`}
                        </em>
                      )}
                    </span>
                  </div>
                  <div className="inv-btns">
                    <button className="btn btn-sm btn-gold" onClick={() => actions.equipGear(it.id)}>
                      Equip
                    </button>
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => actions.salvageGear(it.id)}
                      title={`Salvage for ${sv.gold} gold and ${sv.ore} ore`}
                    >
                      Salvage
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
