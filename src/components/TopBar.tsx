import { Icon } from './Icon';
import { heroStats, totalExplorePct, xpToNext } from '../game/engine';
import { useGame } from '../game/store';
import { fmt } from '../ui';

export function TopBar() {
  const s = useGame();
  const p = s.player;
  if (!p) return null;
  const st = heroStats(p);
  const need = xpToNext(p.level);
  const clsLabel = p.cls === 'sword' ? 'Warrior' : 'Mage';
  const explore = Math.round(totalExplorePct(p) * 100);

  return (
    <header className="topbar">
      <div className="topbar-main">
        <div className={`avatar-ring cls-${p.cls}`}>
          <img className="avatar-art" src={p.cls === 'sword' ? '/art/hero-sword.webp' : '/art/hero-staff.webp'} alt="" />
        </div>
        <div className="topbar-id">
          <div className="topbar-name">
            {p.name} <span className="topbar-lv">Lv {p.level}</span>
          </div>
          <div className="topbar-sub">
            {clsLabel} · {p.party.length > 0 ? `Party of ${p.party.length + 1}` : 'Solo'}
          </div>
        </div>
        <div className="power-pill" title="Total power">
          <Icon name="battle" size={14} />
          <span>{fmt(st.power)}</span>
        </div>
      </div>
      <div className="topbar-chips">
        <span className="chip chip-gold" title="Gold">
          <Icon name="coin" size={13} />
          {fmt(p.gold)}
        </span>
        <span className="chip chip-violet" title="Dawnium">
          <Icon name="gem" size={13} />
          {fmt(p.dawnium)}
        </span>
        <span className="chip chip-blue" title="Refine Ore">
          <Icon name="ore" size={13} />
          {fmt(p.ore)}
        </span>
        <span className="chip chip-green" title="World explored">
          <Icon name="compass" size={13} />
          {explore}%
        </span>
      </div>
      <div className="xp-line" title={`XP ${fmt(p.xp)} / ${fmt(need)}`}>
        <div className="xp-fill" style={{ width: `${Math.min(100, (p.xp / need) * 100)}%` }} />
      </div>
    </header>
  );
}
