import { registerSW } from 'virtual:pwa-register';

export const APP_VERSION = 'v1.15';

export interface PwaCallbacks {
  onNeedRefresh: (update: () => Promise<void>) => void;
  onOfflineReady: () => void;
}

let swRegistration: ServiceWorkerRegistration | null = null;
let cachedUpdateSW: ((reloadPage?: boolean) => Promise<void>) | null = null;
let cachedCallbacks: PwaCallbacks | null = null;

export function initPwa(cb: PwaCallbacks): void {
  cachedCallbacks = cb;
  try {
    if (navigator.storage?.persist) {
      void navigator.storage.persist();
    }
    const updateSW = registerSW({
      immediate: false,
      onRegisteredSW(_swUrl, reg) {
        if (reg) swRegistration = reg;
      },
      onNeedRefresh() {
        cb.onNeedRefresh(() => updateSW(true));
      },
      onOfflineReady() {
        cb.onOfflineReady();
      },
    });
    cachedUpdateSW = updateSW;
  } catch {
    // Dev mode or unsupported browser
  }
}

export type UpdateCheckResult = 'update-found' | 'up-to-date' | 'unsupported';

/** Manually check for a newer Service Worker bundle. */
export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return 'unsupported';
  }
  try {
    const reg =
      swRegistration ??
      (await navigator.serviceWorker.getRegistration('/gomoku/')) ??
      (await navigator.serviceWorker.getRegistration());
    if (!reg) return 'unsupported';
    swRegistration = reg;

    if (reg.waiting) {
      if (cachedCallbacks && cachedUpdateSW) {
        cachedCallbacks.onNeedRefresh(() => cachedUpdateSW!(true));
      }
      return 'update-found';
    }

    await reg.update();

    if (reg.waiting || reg.installing) {
      // Wait briefly for installing worker to reach installed state
      const worker = reg.waiting ?? reg.installing;
      if (worker && worker.state !== 'installed') {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 3500);
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' || worker.state === 'redundant') {
              clearTimeout(timer);
              resolve();
            }
          });
        });
      }
      if (reg.waiting) {
        if (cachedCallbacks && cachedUpdateSW) {
          cachedCallbacks.onNeedRefresh(() => cachedUpdateSW!(true));
        }
        return 'update-found';
      }
    }

    return 'up-to-date';
  } catch {
    return 'unsupported';
  }
}
