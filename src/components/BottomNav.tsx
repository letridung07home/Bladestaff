import { Icon, type IconName } from './Icon';
import { idlePending } from '../game/engine';
import { actions, useGame } from '../game/store';
import type { Screen } from '../game/types';

const TABS: { id: Screen; label: string; icon: IconName }[] = [
  { id: 'world', label: 'World', icon: 'map' },
  { id: 'battle', label: 'Battle', icon: 'battle' },
  { id: 'hero', label: 'Hero', icon: 'crown' },
  { id: 'summon', label: 'Summon', icon: 'summon' },
  { id: 'idle', label: 'Idle', icon: 'idle' },
];

export function BottomNav() {
  const s = useGame();
  const p = s.player;
  const pending = p ? idlePending(p, s.clock || Date.now()) : null;
  const idleReady = !!pending && pending.gold + pending.xp + pending.dawnium > 5;
  const merchant = p?.idle.merchant;
  const merchantReady = !!merchant && (merchant.items.length > 0 || !merchant.giftClaimed);

  return (
    <nav className="bottom-nav">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={`nav-btn ${s.screen === t.id ? 'active' : ''}`}
          onClick={() => actions.go(t.id)}
        >
          <span className="nav-ico">
            <Icon name={t.icon} size={21} />
            {t.id === 'idle' && (idleReady || merchantReady) && <span className="nav-dot" />}
          </span>
          <span className="nav-label">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
