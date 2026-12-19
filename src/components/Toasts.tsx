import { Icon } from './Icon';
import { useGame } from '../game/store';

export function Toasts() {
  const s = useGame();
  if (s.toasts.length === 0) return null;
  return (
    <div className="toasts" aria-live="polite">
      {s.toasts.map((t) => (
        <div key={t.id} className={`toast tone-${t.tone ?? 'blue'}`}>
          {t.icon && <Icon name={t.icon} size={15} />}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}
