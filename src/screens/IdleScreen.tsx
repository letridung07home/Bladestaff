import { Icon, type IconName } from '../components/Icon';
import {
  EXPLORE_BONUS_MAX,
  IDLE_CAP_SECONDS,
  STATUE_IDLE_BONUS,
  STATUE_STAT_BONUS,
  gearStatText,
  idlePending,
  itemPower,
  totalExplorePct,
} from '../game/engine';
import { RARITY_COLOR, RARITY_NAME } from '../game/skills';
import { actions, useGame } from '../game/store';
import { REGIONS } from '../game/world';
import { fmt, fmtDuration } from '../ui';

interface Hotspot {
  id: string;
  label: string;
  icon: IconName;
  left: string;
  top: string;
  target: string;
}

// Percent positions line up with the bed, cart, statues and vendor stall in idle-home.webp.
const HOTSPOTS: Hotspot[] = [
  { id: 'bed', label: 'Bed', icon: 'idle', left: '21%', top: '48%', target: 'idle-storage' },
  { id: 'cart', label: 'Cart', icon: 'chest', left: '38%', top: '35%', target: 'idle-storage' },
  { id: 'statues', label: 'Statues', icon: 'statue', left: '62%', top: '39%', target: 'idle-statues' },
  { id: 'vendor', label: 'Vendor', icon: 'merchant', left: '82%', top: '52%', target: 'idle-merchant' },
];

export function IdleScreen() {
  const s = useGame();
  const p = s.player!;
  const now = s.clock || Date.now();
  const pending = idlePending(p, now);
  const capPct = Math.min(100, (pending.capped / IDLE_CAP_SECONDS) * 100);
  const canClaim = pending.gold + pending.xp + pending.dawnium > 0;
  const m = p.idle.merchant;
  const idleBonus = Math.round(p.statues.length * STATUE_IDLE_BONUS * 100);
  const statBonus = Math.round(p.statues.length * STATUE_STAT_BONUS * 100);
  const explorePct = totalExplorePct(p);
  const exploreBonus = Math.round(explorePct * EXPLORE_BONUS_MAX * 100);

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="screen-scroll idle-screen">
      <div className="screen-head">
        <div>
          <div className="kicker">Camp & Storage</div>
          <h2 className="screen-title">Idle</h2>
        </div>
        <div className="chip chip-green big">
          <Icon name="compass" size={14} />
          {Math.round(explorePct * 100)}% explored
        </div>
      </div>

      <section className="card idle-home-card">
        <div className="idle-home-art" style={{ backgroundImage: "url('/art/idle-home.webp')" }}>
          <div className="idle-home-shade" />
          {HOTSPOTS.map((h) => (
            <button
              key={h.id}
              className={`idle-spot spot-${h.id}`}
              style={{ left: h.left, top: h.top }}
              onClick={() => jumpTo(h.target)}
              aria-label={`Jump to ${h.label}`}
            >
              <span className="idle-spot-pin">
                <Icon name={h.icon} size={11} />
              </span>
              <span className="idle-spot-label">{h.label}</span>
            </button>
          ))}
          <div className="idle-home-caption">
            <b>Your Camp</b>
            <span>Tap a spot to jump to its station</span>
          </div>
        </div>
      </section>

      <section className="card idle-card idle-jump" id="idle-storage">
        <div className="idle-top">
          <span className="idle-emblem">
            <Icon name="idle" size={24} />
          </span>
          <div className="idle-heading">
            <h3>Idle Storage</h3>
            <span className="muted small">
              {fmtDuration(pending.capped)} / 12h stored
              {pending.elapsed > IDLE_CAP_SECONDS ? ' · full' : ''}
            </span>
          </div>
          <button className="btn btn-gold" disabled={!canClaim} onClick={() => actions.claimIdle()}>
            <Icon name="chest" size={14} /> Claim
          </button>
        </div>
        <div className="storage-bar">
          <div style={{ width: `${capPct}%` }} />
        </div>
        <div className="reward-grid">
          <div className="reward-tile gold">
            <Icon name="coin" size={16} />
            <b>{fmt(pending.gold)}</b>
            <span>Gold</span>
          </div>
          <div className="reward-tile violet">
            <Icon name="star" size={16} />
            <b>{fmt(pending.xp)}</b>
            <span>XP</span>
          </div>
          <div className="reward-tile pink">
            <Icon name="gem" size={16} />
            <b>{fmt(pending.dawnium)}</b>
            <span>Dawnium</span>
          </div>
        </div>
        <div className="rate-line">
          <Icon name="clock" size={12} /> Gathering {(pending.rates.gold * 60).toFixed(1)} gold/min ·{' '}
          {(pending.rates.xp * 60).toFixed(1)} XP/min · {(pending.rates.dawnium * 60).toFixed(2)} Dawnium/min
          {idleBonus > 0 ? ` · Statues +${idleBonus}%` : ''}
        </div>
        <p className="sheet-note">
          <Icon name="info" size={12} /> Storage fills while you play and while you are away, up to 12 hours. Smaller levels fill faster as your rates grow, so claim often.
        </p>
      </section>

      <section className="card idle-jump" id="idle-merchant">
        <div className="card-head">
          <h3>Traveling Merchant</h3>
          {m ? <span className="badge badge-gold">Visiting</span> : <span className="muted small">Rest to meet them</span>}
        </div>
        {m ? (
          <>
            <div className="merchant-items">
              {m.items.map((offer, i) => {
                const it = offer.item;
                const affordable = p.gold >= offer.price;
                return (
                  <div key={it.id} className="merchant-row" style={{ ['--rc' as string]: RARITY_COLOR[it.rarity] }}>
                    <span className="inv-ico">
                      <Icon name={it.icon} size={18} />
                    </span>
                    <div className="inv-info">
                      <b style={{ color: RARITY_COLOR[it.rarity] }}>{it.name}</b>
                      <span>
                        {RARITY_NAME[it.rarity]} · {gearStatText(it)} · Power {fmt(itemPower(it))}
                      </span>
                    </div>
                    <button
                      className={`btn btn-sm ${affordable ? 'btn-gold' : 'btn-ghost'}`}
                      onClick={() => actions.buyMerchantItem(i)}
                    >
                      <Icon name="coin" size={12} />
                      {fmt(offer.price)}
                    </button>
                  </div>
                );
              })}
              {m.items.length === 0 && (
                <p className="modal-text muted">Stock sold out. The merchant returns after you rest for a while.</p>
              )}
            </div>
            {!m.giftClaimed && (
              <button className="btn btn-primary btn-block" onClick={actions.claimMerchantGift}>
                <Icon name="merchant" size={15} /> Claim Traveler's Gift — 50 Dawnium + 3 Refine Ore
              </button>
            )}
            {m.giftClaimed && m.items.length === 0 && (
              <p className="sheet-note center">Thanks for trading! Leave for 10+ minutes and the merchant may visit again.</p>
            )}
          </>
        ) : (
          <p className="modal-text">
            <Icon name="merchant" size={14} /> Leave for 10 minutes or more. When you return, the Traveling Merchant may be
            waiting with rare gear and a free gift.
          </p>
        )}
      </section>

      <section className="card idle-jump" id="idle-statues">
        <div className="card-head">
          <h3>Goddess Statues</h3>
          <span className="muted small">
            Awakened {p.statues.length}/{REGIONS.length}
          </span>
        </div>
        <div className="statue-list">
          {REGIONS.map((r) => {
            const on = p.statues.includes(r.id);
            return (
              <div key={r.id} className={`statue-row ${on ? 'on' : ''}`}>
                <span className="statue-ico">
                  <Icon name="statue" size={16} />
                </span>
                <div className="statue-info">
                  <b>{r.name}</b>
                  <span>{on ? 'Awakened · +8% Idle Gold & XP, +3% all stats' : `Still sleeping in ${r.name}`}</span>
                </div>
                {on && <Icon name="check" size={15} strokeWidth={3} />}
              </div>
            );
          })}
        </div>
        <div className="bonus-summary">
          <span>
            Idle bonus <b>+{idleBonus}%</b>
          </span>
          <span>
            Stat bonus <b>+{statBonus}%</b>
          </span>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>World Discovery</h3>
          <span className="muted small">{Math.round(explorePct * 100)}% of Kanstein uncovered</span>
        </div>
        <div className="storage-bar green">
          <div style={{ width: `${Math.min(100, explorePct * 100)}%` }} />
        </div>
        <p className="sheet-note">
          <Icon name="compass" size={12} />
          <span>
            How strong you get is tied to how much of the world you uncover. Right now your exploration adds{' '}
            <b>+{exploreBonus}%</b> to HP, ATK and DEF (up to +{Math.round(EXPLORE_BONUS_MAX * 100)}%).
          </span>
        </p>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Help & Settings</h3>
        </div>
        <div className="row gap8">
          <button className="btn btn-ghost btn-grow" onClick={() => actions.setHelpOpen(true)}>
            <Icon name="info" size={14} /> How to Play
          </button>
          <button className="btn btn-ghost btn-grow" onClick={() => actions.setResetConfirm(true)}>
            <Icon name="settings" size={14} /> Reset Journey
          </button>
        </div>
        <p className="sheet-note center">
          Bladestaff · fan-made single-player replica of Sword x Staff. Progress saves in this browser. Not affiliated with
          Boltray Games.
        </p>
      </section>
    </div>
  );
}
