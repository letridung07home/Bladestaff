import { useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { COMPANION_MAP } from '../game/companions';
import { ELEMENT_INFO, RARITY_COLOR, RARITY_NAME, skillTypeLabel } from '../game/skills';
import { actions, useGame, type GachaReveal, type RegionClearInfo } from '../game/store';
import { REGION_MAP } from '../game/world';
import type { DialogueState, GachaResult, WelcomeInfo } from '../game/types';
import { heroPortraitDataUrl } from '../two/sprite2d';
import { fmt, fmtDuration } from '../ui';

export function Modal({
  children,
  onClose,
  className,
}: {
  children: ReactNode;
  onClose?: () => void;
  className?: string;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal ${className ?? ''}`} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function DialogueModal({ dialogue }: { dialogue: DialogueState }) {
  const s = useGame();
  const [idx, setIdx] = useState(0);
  const line = dialogue.lines[Math.min(idx, dialogue.lines.length - 1)];
  const last = idx >= dialogue.lines.length - 1;
  const heroPortrait = line.heroPortrait && s.player ? heroPortraitDataUrl(s.player.cls, s.player.avatar) : null;
  const advance = () => {
    if (last) actions.finishDialogue();
    else setIdx((i) => i + 1);
  };

  return (
    <div className="modal-backdrop modal-dialogue" onClick={advance}>
      <div className="dialogue-art" aria-hidden="true" />
      <div className="dialogue-card" onClick={(e) => e.stopPropagation()}>
        {dialogue.title && <div className="kicker center dialogue-kicker">{dialogue.title}</div>}
        <div className="dialogue-stage">
          <div className="dialogue-portrait-wrap">
            {heroPortrait ? (
              <img className="dialogue-portrait hero-portrait" src={heroPortrait} alt={line.speaker} />
            ) : line.portrait ? (
              <img className="dialogue-portrait" src={line.portrait} alt={line.speaker} />
            ) : (
              <div className="dialogue-portrait placeholder">
                <Icon name="sparkle" size={44} />
              </div>
            )}
            <div className="dialogue-name-plate">{line.speaker}</div>
          </div>
          <div className="dialogue-bubble">
            <p className="dialogue-text">{line.text}</p>
          </div>
        </div>
        <div className="dialogue-dots">
          {dialogue.lines.map((_, i) => (
            <span key={i} className={i === idx ? 'on' : ''} />
          ))}
        </div>
        <button className="btn btn-gold btn-block" onClick={advance}>
          {last ? dialogue.cta ?? 'Continue' : 'Next'}
          <Icon name="arrowRight" size={15} />
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function WelcomeModal({ info }: { info: WelcomeInfo }) {
  return (
    <Modal className="welcome-modal">
      <div className="modal-emblem gold">
        <Icon name="idle" size={26} />
      </div>
      <div className="kicker center">Idle Storage</div>
      <h2 className="modal-title">Welcome back, Chosen</h2>
      <p className="modal-text center">
        You were away for <b>{fmtDuration(info.seconds)}</b>. Your party kept gathering while you rested.
      </p>
      <div className="reward-grid">
        <div className="reward-tile">
          <Icon name="coin" size={17} />
          <b>{fmt(info.gold)}</b>
          <span>Gold</span>
        </div>
        <div className="reward-tile">
          <Icon name="star" size={17} />
          <b>{fmt(info.xp)}</b>
          <span>XP</span>
        </div>
        <div className="reward-tile">
          <Icon name="gem" size={17} />
          <b>{fmt(info.dawnium)}</b>
          <span>Dawnium</span>
        </div>
      </div>
      {info.merchant && (
        <div className="merchant-note">
          <Icon name="merchant" size={16} />
          The Traveling Merchant is waiting in the Idle tab.
        </div>
      )}
      <button className="btn btn-gold btn-block" onClick={actions.closeWelcome}>
        Claim Rewards
      </button>
    </Modal>
  );
}

// ---------------------------------------------------------------------------

export function RecruitModal({ companionId }: { companionId: string }) {
  const s = useGame();
  const def = COMPANION_MAP[companionId];
  if (!def) return null;
  const inParty = s.player?.party.includes(companionId) ?? false;
  const el = ELEMENT_INFO[def.element];
  return (
    <Modal className="recruit-modal">
      <div className="recruit-banner" style={{ backgroundImage: `url(${def.portrait})` }}>
        <div className="recruit-banner-shade" />
        <div className="kicker center">New Companion</div>
        <div className="recruit-portrait-wrap">
          <div className="recruit-glow" style={{ background: `radial-gradient(circle, ${def.color}66, transparent 70%)` }} />
          <img className="recruit-portrait" src={def.portrait} alt={def.name} />
        </div>
      </div>
      <h2 className="modal-title center">{def.name}</h2>
      <div className="center muted">{def.title}</div>
      <div className="chip-row center">
        <span className="tag">{def.role}</span>
        <span className="tag" style={{ color: el.color, borderColor: `${el.color}55` }}>
          <Icon name={el.icon} size={12} /> {el.name}
        </span>
      </div>
      <p className="modal-text center">{def.passiveDesc}</p>
      <div className="recruit-kit">
        <div className="recruit-kit-row">
          <span className="kit-ico"><Icon name={def.skill.icon} size={15} /></span>
          <div>
            <b>{def.skill.name}</b>
            <span>{def.skill.desc}</span>
          </div>
        </div>
        <div className="recruit-kit-row ult">
          <span className="kit-ico"><Icon name={def.ult.icon} size={15} /></span>
          <div>
            <b>{def.ult.name} <em>Ultimate</em></b>
            <span>{def.ult.desc}</span>
          </div>
        </div>
      </div>
      <div className={`party-note ${inParty ? 'ok' : ''}`}>
        <Icon name={inParty ? 'check' : 'info'} size={14} />
        {inParty ? `${def.name} joined your party.` : 'Your party is full. Swap companions in the Hero tab.'}
      </div>
      <button className="btn btn-gold btn-block" onClick={actions.closeRecruit}>
        Welcome, {def.name}
      </button>
    </Modal>
  );
}

// ---------------------------------------------------------------------------

export function RegionClearModal({ info }: { info: RegionClearInfo }) {
  const region = REGION_MAP[info.regionId];
  const next = info.nextRegionId ? REGION_MAP[info.nextRegionId] : null;
  if (!region) return null;
  return (
    <Modal className="region-clear-modal">
      <div className="clear-banner" style={{ backgroundImage: `url(${region.art})` }}>
        <div className="clear-banner-shade" />
        <div className="clear-crown">
          <img src="/art/victory.webp" alt="" aria-hidden="true" />
          <span><Icon name="crown" size={16} /></span>
        </div>
        <div className="kicker center">Region Cleared</div>
        <h2 className="modal-title center">{region.name}</h2>
        <p className="clear-sub">The {region.boss.name} Hieromon has fallen.</p>
      </div>
      {next ? (
        <>
          <p className="modal-text center">
            The fog lifts over <b>{next.name}</b> — <i>{next.epithet}</i>. Recommended Lv {next.recLevel[0]}–{next.recLevel[1]}.
          </p>
          <button className="btn btn-gold btn-block" onClick={() => actions.closeRegionClear(next.id)}>
            Travel to {next.name} <Icon name="arrowRight" size={15} />
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => actions.closeRegionClear()}>
            Stay in {region.name}
          </button>
        </>
      ) : (
        <>
          <p className="modal-text center">
            All four regions of Kanstein are free. The fog is gone, and the Chosen Adventurer's legend is written.
            Keep exploring, summoning skills and growing stronger.
          </p>
          <button className="btn btn-gold btn-block" onClick={() => actions.closeRegionClear()}>
            Continue the Journey
          </button>
        </>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------

function GachaCard({ result, index }: { result: GachaResult; index: number }) {
  const { skill, isNew, refund } = result;
  const el = ELEMENT_INFO[skill.element];
  const beam = skill.rarity === 'epic' || skill.rarity === 'legendary';
  return (
    <div
      className={`gacha-card r-${skill.rarity} ${beam ? 'has-beam' : ''}`}
      style={{ ['--rc' as string]: RARITY_COLOR[skill.rarity], ['--i' as string]: index }}
    >
      {beam && <span className="gacha-card-beam" aria-hidden="true" />}
      {isNew ? <span className="gacha-new">NEW</span> : <span className="gacha-dupe">+{refund} <Icon name="gem" size={10} /></span>}
      <div className="gacha-ico" style={{ color: el.color }}>
        <span className="gacha-ico-ring" />
        <Icon name={skill.icon} size={26} />
        <span className="gacha-el"><Icon name={el.icon} size={9} /> {el.name}</span>
      </div>
      <div className="gacha-name">{skill.name}</div>
      <div className="gacha-rarity" style={{ color: RARITY_COLOR[skill.rarity] }}>{RARITY_NAME[skill.rarity]}</div>
      <div className="gacha-meta">
        {skillTypeLabel(skill.type, skill.targeting)} · {skill.class === 'sword' ? 'Sword' : 'Staff'}
      </div>
    </div>
  );
}

const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'] as const;

export function GachaRevealModal({ reveal }: { reveal: GachaReveal }) {
  const best = reveal.results.reduce((acc, r) => Math.max(acc, RARITY_ORDER.indexOf(r.skill.rarity)), 0);
  const bestName = RARITY_ORDER[best];
  const newCount = reveal.results.filter((r) => r.isNew).length;
  const refundTotal = reveal.results.reduce((a, r) => a + (r.isNew ? 0 : r.refund), 0);
  return (
    <div className="modal-backdrop gacha-backdrop">
      <div className={`gacha-panel best-${bestName}`}>
        {best >= 2 && (
          <div className="gacha-beam-field" aria-hidden="true">
            {Array.from({ length: best === 3 ? 11 : 7 }).map((_, i) => (
              <i key={i} style={{ ['--b' as string]: i, ['--n' as string]: best === 3 ? 11 : 7 }} />
            ))}
          </div>
        )}
        <div className="gacha-head">
          <div className="kicker center">Skill Altar</div>
          <h2 className="modal-title center">Summon Results</h2>
          <div className="gacha-summary">
            <span><Icon name="summon" size={11} /> {reveal.count} pull{reveal.count === 1 ? '' : 's'}</span>
            <span className="new"><Icon name="sparkle" size={11} /> {newCount} new</span>
            {refundTotal > 0 && <span className="dupe"><Icon name="gem" size={11} /> +{refundTotal} refunded</span>}
            {best >= 1 && <span className={`best-tag ${bestName}`}>{RARITY_NAME[bestName]} best</span>}
          </div>
        </div>
        <div className={`gacha-grid ${reveal.count === 1 ? 'single' : 'many'}`}>
          {reveal.results.map((r, i) => (
            <GachaCard key={i} result={r} index={i} />
          ))}
        </div>
        <p className="gacha-note center">Duplicates convert to Dawnium. New skills are ready to equip in Hero → Skills.</p>
        <button className="btn btn-gold btn-block" onClick={actions.closeGachaReveal}>
          Continue
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

const HELP_ROWS: { icon: 'map' | 'compass' | 'battle' | 'crown' | 'summon' | 'idle' | 'offhand'; title: string; text: string }[] = [
  {
    icon: 'map',
    title: 'Walk the world',
    text: 'Tap the ground to walk, hold the joystick, or use WASD / arrow keys. Drag on the scene to pan the camera. Fog lifts around you as you explore, and monsters start a battle when you reach them.',
  },
  {
    icon: 'compass',
    title: 'Explore for power',
    text: 'Open treasure chests, dig at sparkles, awaken Goddess Statues (+8% Idle gains, +3% stats) and recruit companions. Every region has a companion, a statue, treasures and a Hieromon boss.',
  },
  {
    icon: 'battle',
    title: 'Auto-battles in 2D',
    text: 'Your party moves and attacks on its own in a painted 2D arena. Tap a skill button (or keys 1–4) to cast it early, and tap the ULT button (or Q) when it is charged. Stages can auto-repeat.',
  },
  {
    icon: 'crown',
    title: 'Dual-class hero',
    text: 'Switch between Warrior (melee, sturdy) and Mage (ranged, burst) with one tap. Both Sword and Staff skills can be equipped. Slots keep their level, so a new skill inherits the slot level. Slot 2 unlocks at Lv 2, slot 3 at Lv 5, slot 4 at Lv 9.',
  },
  {
    icon: 'summon',
    title: 'Skill gacha',
    text: 'Spend Dawnium to summon skills: Common 69%, Rare 22%, Epic 8%, Legendary 1%. Pity guarantees Rare within 10, Epic within 30, Legendary within 70. Duplicates refund Dawnium.',
  },
  {
    icon: 'idle',
    title: 'Idle and offline gains',
    text: 'Gold, XP and Dawnium gather in Idle Storage even while you are away (up to 12h). Leave for 10+ minutes and the Traveling Merchant may visit with rare gear and a free gift.',
  },
  {
    icon: 'offhand',
    title: 'Gear',
    text: 'Equip a weapon, helm, armor and boots. The off-hand slot opens at Lv 8. Enhance gear with gold and Refine Ore; salvage spare items from the bag.',
  },
];

export function HelpModal() {
  return (
    <Modal className="help-modal" onClose={() => actions.setHelpOpen(false)}>
      <div className="modal-head">
        <h2 className="modal-title">How to Play</h2>
        <button className="icon-btn" onClick={() => actions.setHelpOpen(false)} aria-label="Close">
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="help-list">
        {HELP_ROWS.map((r) => (
          <div key={r.title} className="help-row">
            <span className="help-ico"><Icon name={r.icon} size={18} /></span>
            <div>
              <b>{r.title}</b>
              <p>{r.text}</p>
            </div>
          </div>
        ))}
      </div>
      <button className="btn btn-gold btn-block" onClick={() => actions.setHelpOpen(false)}>
        Got it
      </button>
    </Modal>
  );
}

export function ResetConfirmModal() {
  return (
    <Modal className="confirm-modal" onClose={() => actions.setResetConfirm(false)}>
      <div className="modal-emblem red">
        <Icon name="info" size={24} />
      </div>
      <h2 className="modal-title center">Reset your journey?</h2>
      <p className="modal-text center">
        This erases your level, skills, gear, companions, map progress and Idle Storage. It cannot be undone.
      </p>
      <div className="row gap8">
        <button className="btn btn-ghost btn-grow" onClick={() => actions.setResetConfirm(false)}>
          Cancel
        </button>
        <button className="btn btn-danger btn-grow" onClick={actions.resetGame}>
          Reset Everything
        </button>
      </div>
    </Modal>
  );
}
