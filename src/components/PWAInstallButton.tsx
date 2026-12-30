import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center gap-2 rounded-lg bg-[#16A34A] text-white font-medium hover:bg-[#15803D] transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
        }`}
      >
        <Download className="w-4 h-4" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#293548] px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Install on iOS
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-6 shadow-xl">
              <h3 className="text-base font-semibold text-[#172033] dark:text-[#F8FAFC]">Install FitTrack on iPhone or iPad</h3>
              <p className="mt-3 text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                1. Tap the <strong className="text-[#172033] dark:text-white">Share</strong> button in Safari.<br />
                2. Scroll down and select <strong className="text-[#172033] dark:text-white">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#16A34A] py-2 text-sm font-medium text-white hover:bg-[#15803D]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
