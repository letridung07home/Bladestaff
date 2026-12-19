import { BottomNav } from './components/BottomNav';
import {
  DialogueModal,
  GachaRevealModal,
  HelpModal,
  RecruitModal,
  RegionClearModal,
  ResetConfirmModal,
  WelcomeModal,
} from './components/Modals';
import { Toasts } from './components/Toasts';
import { TopBar } from './components/TopBar';
import { useGame } from './game/store';
import { BattleScreen } from './screens/BattleScreen';
import { HeroScreen } from './screens/HeroScreen';
import { IdleScreen } from './screens/IdleScreen';
import { SummonScreen } from './screens/SummonScreen';
import { TitleScreen } from './screens/TitleScreen';
import { WorldScreen } from './screens/WorldScreen';

export default function App() {
  const s = useGame();
  const inBattle = !!s.battle;
  const showChrome = s.screen !== 'title' && !!s.player && !inBattle;

  let screenContent = null;
  if (s.screen === 'world') screenContent = <WorldScreen />;
  else if (s.screen === 'battle') screenContent = <BattleScreen />;
  else if (s.screen === 'hero') screenContent = <HeroScreen />;
  else if (s.screen === 'summon') screenContent = <SummonScreen />;
  else if (s.screen === 'idle') screenContent = <IdleScreen />;

  return (
    <div className="app-bg">
      <div className="app-frame">
        {s.screen === 'title' || !s.player ? (
          <TitleScreen />
        ) : (
          <>
            {showChrome && <TopBar />}
            <main className={`app-main ${showChrome ? '' : 'full'}`}>
              {inBattle ? <BattleScreen /> : screenContent}
            </main>
            {showChrome && <BottomNav />}
          </>
        )}

        <Toasts />
        {s.dialogue && <DialogueModal key={s.dialogue.title ?? 'dialogue'} dialogue={s.dialogue} />}
        {!s.dialogue && s.welcome && <WelcomeModal info={s.welcome} />}
        {s.recruit && <RecruitModal companionId={s.recruit} />}
        {s.regionClear && <RegionClearModal info={s.regionClear} />}
        {s.gachaReveal && <GachaRevealModal reveal={s.gachaReveal} />}
        {s.helpOpen && <HelpModal />}
        {s.resetConfirm && <ResetConfirmModal />}
      </div>
    </div>
  );
}
