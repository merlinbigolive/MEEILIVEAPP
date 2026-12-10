import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        className={
          variant === 'header'
            ? 'inline-flex items-center gap-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]'
            : 'inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 dark:bg-stone-100 px-4 py-2.5 text-xs font-semibold text-white dark:text-stone-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 min-h-[44px]'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{isIOS ? 'Install on iOS' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 shadow-2xl text-stone-900 dark:text-stone-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-stone-800 dark:text-stone-200">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="font-serif text-lg font-bold">
                  Install on iOS & Android
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm text-stone-600 dark:text-stone-300">
              <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800">
                <p className="font-semibold text-stone-900 dark:text-stone-100">
                  iPhone & iPad (Safari)
                </p>
                <ol className="mt-1.5 space-y-1 text-xs leading-relaxed list-decimal list-inside">
                  <li>
                    Tap the <Share className="w-3.5 h-3.5 inline mx-0.5" />{' '}
                    Share button in the Safari toolbar.
                  </li>
                  <li>
                    Scroll down and choose{' '}
                    <span className="font-semibold text-stone-900 dark:text-stone-100">
                      Add to Home Screen
                    </span>
                    .
                  </li>
                </ol>
              </div>

              <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800">
                <p className="font-semibold text-stone-900 dark:text-stone-100">
                  Android (Chrome / Edge)
                </p>
                <ol className="mt-1.5 space-y-1 text-xs leading-relaxed list-decimal list-inside">
                  <li>Open the browser menu (top-right three dots).</li>
                  <li>
                    Tap{' '}
                    <span className="font-semibold text-stone-900 dark:text-stone-100">
                      Install app
                    </span>{' '}
                    or{' '}
                    <span className="font-semibold text-stone-900 dark:text-stone-100">
                      Add to Home screen
                    </span>
                    .
                  </li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 font-semibold text-sm hover:opacity-90 transition-opacity"
            >
              Done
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
    <div className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached studio active</span>
    </div>
  );
};
