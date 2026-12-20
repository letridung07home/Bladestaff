import { Icon } from '../components/Icon';
import { GACHA_COST_10, GACHA_COST_1 } from '../game/engine';
import { DUPE_REFUND, GACHA_RATES, PITY, RARITY_COLOR, RARITY_NAME, SKILLS } from '../game/skills';
import { actions, useGame } from '../game/store';
import { fmt } from '../ui';
import type { Rarity } from '../game/types';

const RARITIES: Rarity[] = ['legendary', 'epic', 'rare', 'common'];

export function SummonScreen() {
  const s = useGame();
  const p = s.player!;
  const g = p.gacha;
  const ownedCount = SKILLS.filter((sk) => sk.id in p.ownedSkills).length;
  const poolCount = SKILLS.filter((sk) => sk.pool).length;
  const canPull1 = p.dawnium >= GACHA_COST_1;
  const canPull10 = p.dawnium >= GACHA_COST_10;

  return (
    <div className="screen-scroll summon-screen">
      <div className="screen-head">
        <div>
          <div className="kicker">Skill Gacha</div>
          <h2 className="screen-title">Summon</h2>
        </div>
        <div className="chip chip-violet big">
          <Icon name="gem" size={15} />
          {fmt(p.dawnium)}
        </div>
      </div>

      <section className="summon-banner" style={{ backgroundImage: "url('/art/summon-altar.webp')" }}>
        <div className="summon-banner-shade" />
        <div className="summon-stars" aria-hidden="true" />
        <div className="summon-banner-body">
          <div className="summon-sigil">
            <Icon name="summon" size={16} />
            <span>Skill Altar</span>
          </div>
          <h3 className="summon-title">Call Forth a New Skill</h3>
          <p className="summon-desc">
            Summon skills, not heroes. Every skill can be equipped by the Chosen Adventurer — mix Sword and Staff freely.
          </p>
        </div>
        <div className="summon-btns">
          <button className="btn btn-primary btn-summon" disabled={!canPull1} onClick={() => actions.pull(1)}>
            <b>Summon ×1</b>
            <span><Icon name="gem" size={12} /> {GACHA_COST_1}</span>
          </button>
          <button className="btn btn-gold btn-summon" disabled={!canPull10} onClick={() => actions.pull(10)}>
            <b>Summon ×10</b>
            <span><Icon name="gem" size={12} /> {GACHA_COST_10} <em>save 100</em></span>
          </button>
        </div>
        {!canPull1 && (
          <div className="summon-warn">
            <Icon name="info" size={12} /> Not enough Dawnium. Clear regions, open chests, or claim Idle Storage.
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Pity</h3>
          <span className="muted small">Guaranteed pulls</span>
        </div>
        <div className="pity-row">
          {RARITIES.slice(0, 3).map((r) => {
            const cur = r === 'rare' ? g.pityRare : r === 'epic' ? g.pityEpic : g.pityLegend;
            const need = PITY[r as 'rare' | 'epic' | 'legendary'];
            return (
              <div key={r} className="pity-tile" style={{ ['--rc' as string]: RARITY_COLOR[r] }}>
                <span>{RARITY_NAME[r]}</span>
                <b>≤ {Math.max(1, need - cur)}</b>
                <i>pulls</i>
              </div>
            );
          })}
        </div>
        <p className="sheet-note">
          <Icon name="info" size={12} /> Each pull raises all counters. A Rare or better resets the Rare counter; Epic or better resets Epic and Rare; Legendary resets all three.
        </p>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Rates</h3>
          <span className="muted small">Base rate per pull</span>
        </div>
        <div className="rate-list">
          {RARITIES.map((r) => (
            <div key={r} className="rate-row" style={{ ['--rc' as string]: RARITY_COLOR[r] }}>
              <span className="rate-name" style={{ color: RARITY_COLOR[r] }}>{RARITY_NAME[r]}</span>
              <div className="rate-bar">
                <div style={{ width: `${GACHA_RATES[r] * 100}%` }} />
              </div>
              <b>{Math.round(GACHA_RATES[r] * 100)}%</b>
              <em>dup +{DUPE_REFUND[r]} <Icon name="gem" size={10} /></em>
            </div>
          ))}
        </div>
        <p className="sheet-note">
          <Icon name="info" size={12} /> Duplicate skills convert to Dawnium automatically. Legendary skills never appear from a lower-rarity guarantee.
        </p>
      </section>

      <section className="card collection-stats">
        <div>
          <span className="kicker">Collection</span>
          <b>{ownedCount} / {SKILLS.length} skills owned</b>
        </div>
        <div>
          <span className="kicker">Gacha Pool</span>
          <b>{poolCount} skills · {g.totalPulls} {g.totalPulls === 1 ? 'pull' : 'pulls'} made</b>
        </div>
      </section>
    </div>
  );
}
