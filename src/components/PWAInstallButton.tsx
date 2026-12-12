import { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[38px] px-4 py-1.5 rounded-xl border border-[#7c3d28] bg-[#1a1210] hover:bg-[#261814] text-[#f5d5b8] text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-red-500" />
        Install Android App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="min-h-[38px] px-4 py-1.5 rounded-xl border border-[#4a3228] bg-[#161110] hover:bg-[#221916] text-[#ead9c9] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-red-500" />
          Add to Home
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#141110] border border-[#3a2a24] p-6 space-y-4 text-center">
              <h3 className="font-gothic text-2xl text-red-500">Install on Device</h3>
              <p className="text-xs text-zinc-300 leading-relaxed">
                Tap the browser <strong>Share</strong> icon, then choose{' '}
                <strong>Add to Home Screen</strong> to launch Tattoo Studio Pro like a native app.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-red-700 hover:bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-[#2a1210] border border-red-700 px-4 py-2 text-xs font-medium text-[#f5efe8] shadow-xl whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-red-400 shrink-0" />
      <span>Offline Mode — Reconnect to generate new flash art</span>
    </div>
  );
}
