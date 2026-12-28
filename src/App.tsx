import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { sfx } from './audio/synth.ts';
import { PwaBanner } from './pwa/PwaBanner.tsx';
import { useGameStore } from './store/gameStore.ts';
import { CodexModal } from './ui/components/CodexModal.tsx';
import { GameStage } from './ui/components/GameStage.tsx';
import { Lobby } from './ui/components/Lobby.tsx';
import { TipModal } from './ui/components/TipModal.tsx';

const showTipEnabled = import.meta.env.VITE_SHOW_TIP === '1';

export default function App() {
  const screen = useGameStore((s) => s.screen);
  const theme = useGameStore((s) => s.theme);
  const errorToast = useGameStore((s) => s.errorToast);
  const [showCodex, setShowCodex] = useState(false);
  const [showTip, setShowTip] = useState(false);

  // Sync [data-theme], theme-color meta, and solid root background
  useEffect(() => {
    const bg = theme === 'dark' ? '#0d1f19' : '#e6dcc6';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', bg);
  }, [theme]);

  // Unlock Web Audio API on first user gesture
  useEffect(() => {
    const unlock = () => sfx.resume();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  return (
    <>
      {screen === 'lobby' ? (
        <Lobby
          onOpenCodex={() => setShowCodex(true)}
          onOpenTip={showTipEnabled ? () => setShowTip(true) : undefined}
        />
      ) : (
        <GameStage onOpenCodex={() => setShowCodex(true)} />
      )}

      {showCodex && <CodexModal onClose={() => setShowCodex(false)} />}

      <AnimatePresence>
        {showTipEnabled && showTip && <TipModal onClose={() => setShowTip(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {errorToast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 glass-panel rounded-full px-4 py-2 text-xs font-semibold"
            style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
          >
            {errorToast}
          </motion.div>
        )}
      </AnimatePresence>

      <PwaBanner />
    </>
  );
}
