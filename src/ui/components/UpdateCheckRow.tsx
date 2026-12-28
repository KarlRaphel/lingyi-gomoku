import { useState } from 'react';
import { sfx } from '../../audio/synth.ts';
import { APP_VERSION, checkForAppUpdate } from '../../pwa/registerPwa.ts';

export function UpdateCheckRow() {
  const [status, setStatus] = useState<'idle' | 'checking' | 'latest' | 'found' | 'unsupported'>('idle');

  const handleCheck = async () => {
    if (status === 'checking') return;
    sfx.select();
    setStatus('checking');
    const res = await checkForAppUpdate();
    if (res === 'update-found') setStatus('found');
    else if (res === 'up-to-date') setStatus('latest');
    else setStatus('unsupported');
  };

  return (
    <div
      className="flex items-center justify-between gap-2 pt-2.5 mt-2.5 border-t text-[11px]"
      style={{ borderColor: 'var(--hairline)', color: 'var(--ink-soft)' }}
    >
      <span className="font-mono tracking-wide">灵弈 · {APP_VERSION}</span>

      <div className="flex items-center gap-2">
        {status === 'latest' && (
          <span className="text-[11px] font-medium" style={{ color: 'var(--heal)' }}>
            已是最新版本
          </span>
        )}
        {status === 'found' && (
          <span className="text-[11px] font-semibold" style={{ color: 'var(--accent-2)' }}>
            发现新版，请点底部更新
          </span>
        )}
        {status === 'unsupported' && (
          <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
            当前环境已为最新
          </span>
        )}

        <button
          type="button"
          onClick={handleCheck}
          disabled={status === 'checking'}
          className="glass-pill btn-press rounded-full px-2.5 py-1 text-[11px] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-60"
          style={{ color: 'var(--ink)' }}
        >
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={status === 'checking' ? 'animate-spin' : ''}
          >
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
          </svg>
          {status === 'checking' ? '检查中…' : '检查更新'}
        </button>
      </div>
    </div>
  );
}
