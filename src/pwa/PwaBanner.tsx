import { useEffect, useState } from 'react';
import { initPwa } from './registerPwa.ts';

export function PwaBanner() {
  const [updateFn, setUpdateFn] = useState<(() => Promise<void>) | null>(null);
  const [offlineReady, setOfflineReady] = useState(false);

  useEffect(() => {
    initPwa({
      onNeedRefresh: (fn) => setUpdateFn(() => fn),
      onOfflineReady: () => {
        setOfflineReady(true);
        setTimeout(() => setOfflineReady(false), 3800);
      },
    });
  }, []);

  if (!updateFn && !offlineReady) return null;

  return (
    <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 glass-panel rounded-full px-3.5 py-1.5 text-[11px] flex items-center gap-2.5 whitespace-nowrap shadow-lg">
      {updateFn ? (
        <>
          <span>发现新版本，可立即更新</span>
          <button
            type="button"
            onClick={() => void updateFn()}
            className="btn-press rounded-full px-3 py-1 font-semibold"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            立即更新
          </button>
        </>
      ) : (
        <span>离线资源已就绪，断网也可随时开局</span>
      )}
    </div>
  );
}
