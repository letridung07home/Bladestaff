import { useState } from 'react';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modals';
import { actions, useGame } from '../game/store';
import { REGION_MAP } from '../game/world';

export function TitleScreen() {
  const s = useGame();
  const [confirmNew, setConfirmNew] = useState(false);
  const p = s.player;
  const canContinue = s.hasSave && !!p;

  return (
    <div className="title-screen" style={{ backgroundImage: "url('/art/title.webp')" }}>
      <div className="title-shade" />
      <div className="title-rays" aria-hidden="true" />
      <div className="title-sparks" aria-hidden="true">
        {Array.from({ length: 12 }).map((_, i) => (
          <span
            key={i}
            style={{
              left: `${6 + i * 8}%`,
              animationDelay: `${i * 0.65}s`,
              animationDuration: `${4 + (i % 4)}s`,
            }}
          />
        ))}
      </div>
      <div className="title-shards" aria-hidden="true">
        {Array.from({ length: 9 }).map((_, i) => (
          <span key={i} className={`shard shard-${i}`} />
        ))}
      </div>
      <div className="title-content">
        <div className="title-top">
          <span className="title-kicker">A Sword × Staff Replica</span>
          <h1 className="title-logo">
            Blade<span>staff</span>
          </h1>
          <div className="title-rule">
            <span />
            <Icon name="sword" size={14} />
            <Icon name="staff" size={14} />
            <span />
          </div>
        </div>

        <div className="title-bottom">
          <div className="title-panel">
            <p className="title-tag">Explore Kanstein. Master sword and staff. Grow stronger while you rest.</p>
            {canContinue ? (
              <>
                <button className="btn btn-gold btn-xl btn-block" onClick={actions.continueGame}>
                  <span className="btn-stack">
                    <b>Continue Journey</b>
                    <small>
                      Lv {p!.level} {p!.cls === 'sword' ? 'Warrior' : 'Mage'} · {REGION_MAP[p!.currentRegion]?.name}
                    </small>
                  </span>
                </button>
                <button className="btn btn-ghost btn-block" onClick={() => setConfirmNew(true)}>
                  New Journey
                </button>
              </>
            ) : (
              <button className="btn btn-gold btn-xl btn-block" onClick={actions.newGame}>
                <span className="btn-stack">
                  <b>Begin Adventure</b>
                  <small>New Journey</small>
                </span>
              </button>
            )}
          </div>
          <p className="title-foot">Fan-made single-player web replica. Not affiliated with Boltray Games.</p>
        </div>
      </div>

      {confirmNew && (
        <Modal className="confirm-modal" onClose={() => setConfirmNew(false)}>
          <h2 className="modal-title center">Start a new journey?</h2>
          <p className="modal-text center">Your current save will be overwritten.</p>
          <div className="row gap8">
            <button className="btn btn-ghost btn-grow" onClick={() => setConfirmNew(false)}>
              Cancel
            </button>
            <button
              className="btn btn-gold btn-grow"
              onClick={() => {
                setConfirmNew(false);
                actions.newGame();
              }}
            >
              Start New Journey
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
