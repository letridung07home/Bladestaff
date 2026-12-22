import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modals';
import { actions, useGame } from '../game/store';
import { REGION_MAP } from '../game/world';
import type { AvatarConfig } from '../game/types';
import {
  AVATAR_EYE_COLORS,
  AVATAR_HAIR_COLORS,
  AVATAR_HAIR_STYLES,
  AVATAR_SHOUT_PACKS,
  AVATAR_SKIN_TONES,
  DEFAULT_AVATAR,
  resolveAvatar,
} from '../two/looks';
import { drawSprite, type SpriteSpec } from '../two/sprite2d';

/** Animated full-body preview of the starting hero with the draft avatar. */
function AvatarPreview({ avatar }: { avatar: AvatarConfig }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { hairStyle, hairColor, eyeColor, skinTone } = avatar;

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const W = 164;
    const H = 196;
    const dpr = 2;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    // The shout pack does not change the drawing, so it is not an effect dependency.
    const spec: SpriteSpec = {
      kind: 'hero',
      cls: 'sword',
      avatar: { hairStyle, hairColor, eyeColor, skinTone, shoutPack: DEFAULT_AVATAR.shoutPack },
    };
    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const t = (now - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawSprite(ctx, spec, { x: W * 0.44, y: H - 2, size: 160, t, seed: 0.4, action: 'idle' });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [hairStyle, hairColor, eyeColor, skinTone]);

  return <canvas ref={ref} className="avatar-preview-canvas" aria-label="Hero avatar preview" />;
}

/** Background for a round eye or skin swatch. */
function swatchDot(color: string, kind: 'eye' | 'skin'): string {
  const shine = kind === 'eye' ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.55)';
  return `radial-gradient(circle at 34% 30%, ${shine} 0 15%, transparent 17%), ${color}`;
}

function OptionGroup({
  label,
  current,
  grid,
  children,
}: {
  label: string;
  current: string;
  grid: string;
  children: ReactNode;
}) {
  return (
    <div className="avatar-group">
      <div className="avatar-group-head">
        <span>{label}</span>
        <b>{current}</b>
      </div>
      <div className={grid}>{children}</div>
    </div>
  );
}

function ChoiceButton({
  name,
  blurb,
  on,
  shout,
  onPick,
}: {
  name: string;
  blurb: string;
  on: boolean;
  shout?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      className={`avatar-choice${shout ? ' shout' : ''}${on ? ' on' : ''}`}
      aria-pressed={on}
      onClick={onPick}
    >
      <b>{name}</b>
      <small>{blurb}</small>
    </button>
  );
}

function SwatchButton({
  name,
  label,
  dot,
  on,
  onPick,
}: {
  name: string;
  label: string;
  dot: string;
  on: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      className={`avatar-swatch${on ? ' on' : ''}`}
      aria-label={label}
      aria-pressed={on}
      title={name}
      onClick={onPick}
    >
      <span className="swatch-dot" style={{ background: dot }} />
      <small>{name}</small>
    </button>
  );
}

function AvatarCreator({
  overwrite,
  onCancel,
  onStart,
}: {
  overwrite: boolean;
  onCancel: () => void;
  onStart: (avatar: AvatarConfig) => void;
}) {
  const [draft, setDraft] = useState<AvatarConfig>(() => ({ ...DEFAULT_AVATAR }));

  function pick<K extends keyof AvatarConfig>(key: K, value: AvatarConfig[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  const { hairStyle, hairColor, eyeColor, skinTone, shoutPack } = resolveAvatar(draft);

  return (
    <Modal className="avatar-modal" onClose={onCancel}>
      <div className="avatar-modal-head">
        <div>
          <div className="kicker">New Journey</div>
          <h2 className="modal-title">Make Your Hero</h2>
        </div>
        {overwrite && <span className="avatar-overwrite">Overwrites current save</span>}
      </div>

      <div className="avatar-stage">
        <div className="avatar-preview">
          <AvatarPreview avatar={draft} />
        </div>
        <div className="avatar-stage-copy">
          <div className="avatar-look-title">
            {hairStyle.name} hair · {eyeColor.name} eyes
          </div>
          <p className="avatar-look-sub">
            {hairColor.name} · {skinTone.name} skin · {shoutPack.name} shouts
          </p>
          <p className="avatar-look-quote">“{shoutPack.lines[0]}”</p>
          <p className="avatar-look-hint">You start as a Warrior. Change class any time in Hero.</p>
        </div>
      </div>

      <OptionGroup label="Hair style" current={hairStyle.name} grid="avatar-choices four">
        {AVATAR_HAIR_STYLES.map((o) => (
          <ChoiceButton
            key={o.id}
            name={o.name}
            blurb={o.blurb}
            on={draft.hairStyle === o.id}
            onPick={() => pick('hairStyle', o.id)}
          />
        ))}
      </OptionGroup>

      <OptionGroup label="Hair color" current={hairColor.name} grid="avatar-swatches six">
        {AVATAR_HAIR_COLORS.map((o) => (
          <SwatchButton
            key={o.id}
            name={o.name}
            label={`${o.name} hair`}
            dot={`linear-gradient(135deg, ${o.hairL}, ${o.hair} 55%, ${o.hairD})`}
            on={draft.hairColor === o.id}
            onPick={() => pick('hairColor', o.id)}
          />
        ))}
      </OptionGroup>

      <OptionGroup label="Eye color" current={eyeColor.name} grid="avatar-swatches five">
        {AVATAR_EYE_COLORS.map((o) => (
          <SwatchButton
            key={o.id}
            name={o.name}
            label={`${o.name} eyes`}
            dot={swatchDot(o.color, 'eye')}
            on={draft.eyeColor === o.id}
            onPick={() => pick('eyeColor', o.id)}
          />
        ))}
      </OptionGroup>

      <OptionGroup label="Skin tone" current={skinTone.name} grid="avatar-swatches four">
        {AVATAR_SKIN_TONES.map((o) => (
          <SwatchButton
            key={o.id}
            name={o.name}
            label={`${o.name} skin`}
            dot={swatchDot(o.color, 'skin')}
            on={draft.skinTone === o.id}
            onPick={() => pick('skinTone', o.id)}
          />
        ))}
      </OptionGroup>

      <OptionGroup label="Shout pack" current={shoutPack.name} grid="avatar-choices three">
        {AVATAR_SHOUT_PACKS.map((o) => (
          <ChoiceButton
            key={o.id}
            name={o.name}
            blurb={o.blurb}
            on={draft.shoutPack === o.id}
            shout
            onPick={() => pick('shoutPack', o.id)}
          />
        ))}
      </OptionGroup>

      <div className="row gap8 avatar-actions">
        <button type="button" className="btn btn-ghost btn-grow" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn btn-gold btn-grow" onClick={() => onStart(draft)}>
          Start New Journey <Icon name="arrowRight" size={15} />
        </button>
      </div>
    </Modal>
  );
}

export function TitleScreen() {
  const s = useGame();
  const [confirmNew, setConfirmNew] = useState(false);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const p = s.player;
  const canContinue = s.hasSave && !!p;

  const openCreator = () => {
    setConfirmNew(false);
    setCreatorOpen(true);
  };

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
              <button className="btn btn-gold btn-xl btn-block" onClick={openCreator}>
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
          <p className="modal-text center">Your current save will be overwritten. Next, you make your hero.</p>
          <div className="row gap8">
            <button className="btn btn-ghost btn-grow" onClick={() => setConfirmNew(false)}>
              Cancel
            </button>
            <button className="btn btn-gold btn-grow" onClick={openCreator}>
              Create New Hero
            </button>
          </div>
        </Modal>
      )}

      {creatorOpen && (
        <AvatarCreator
          overwrite={canContinue}
          onCancel={() => setCreatorOpen(false)}
          onStart={(avatar) => {
            setCreatorOpen(false);
            actions.newGame(avatar);
          }}
        />
      )}
    </div>
  );
}
