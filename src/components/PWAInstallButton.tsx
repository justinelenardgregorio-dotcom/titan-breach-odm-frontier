import React, { useEffect, useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex h-10 items-center gap-1.5 rounded-lg border border-amber-500/70 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 whitespace-nowrap shrink-0"
        title="Install as an offline app on Laptop or Android"
      >
        <Download className="h-4 w-4 text-amber-400" />
        <span className="hidden sm:inline">Install Offline</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="flex h-10 items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 text-xs font-semibold text-stone-200 transition-colors hover:border-stone-500 whitespace-nowrap shrink-0"
        title="How to play offline on Laptop or Phone"
      >
        <Download className="h-4 w-4 text-amber-400" />
        <span className="hidden sm:inline">Offline App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4">
          <div className="w-full max-w-sm rounded-xl border border-stone-700 bg-stone-900 p-5 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-stone-100">
              {isIOS ? 'Install on iPhone / iPad' : 'Install for Offline Play'}
            </h3>
            {isIOS ? (
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-stone-300">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Scroll down and select <strong>Add to Home Screen</strong> to play offline anytime.
              </p>
            ) : (
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-stone-300">
                This game caches automatically for offline play. In Chrome or Edge on Laptop/Android, open the browser menu and select <strong>Install App</strong> or <strong>Add to Home Screen</strong>.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-lg bg-amber-500 py-2.5 font-display text-xs font-bold text-stone-950 transition-colors hover:bg-amber-400"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed bottom-3 left-3 z-40 flex items-center gap-1.5 rounded-md border border-amber-500/60 bg-stone-950/90 px-2.5 py-1 text-[11px] font-medium text-amber-300 shadow-lg">
      <WifiOff className="h-3.5 w-3.5" />
      <span>Offline Mode</span>
    </div>
  );
};
