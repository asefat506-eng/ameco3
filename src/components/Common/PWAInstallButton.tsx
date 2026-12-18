import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useLanguage } from '../../context/LanguageContext';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { language } = useLanguage();
  const isAm = language === 'am';

  // Hide when already running inside the installed standalone app
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop native install prompt
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="px-3 py-2 rounded-xl bg-[#005BAC] hover:bg-blue-800 text-white font-bold text-xs shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer shrink-0"
        title={isAm ? 'አፑን ስልክዎ ወይም ኮምፒውተርዎ ላይ ይጫኑ' : 'Install AMECO Mobile App'}
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{isAm ? 'አፕ ጫን' : 'Install App'}</span>
        <span className="sm:hidden">{isAm ? 'ጫን' : 'Install'}</span>
      </button>
    );
  }

  // iOS Safari guided Add to Home Screen prompt
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="px-3 py-2 rounded-xl bg-[#005BAC] hover:bg-blue-800 text-white font-bold text-xs shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer shrink-0"
          title={isAm ? 'iPhone/iPad ላይ አፕ አድርገው ይጫኑ' : 'Install on iPhone / iPad'}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{isAm ? 'አፕ ጫን' : 'Install App'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-6 shadow-2xl text-slate-900 dark:text-zinc-100">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-black flex items-center space-x-2">
                  <Smartphone className="w-5 h-5 text-[#005BAC] dark:text-blue-400" />
                  <span>{isAm ? 'iPhone / iPad ላይ ይጫኑ' : 'Install on iPhone / iPad'}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                <div className="flex items-start space-x-2.5">
                  <Share className="w-4 h-4 text-[#005BAC] dark:text-blue-400 shrink-0 mt-0.5" />
                  <p>
                    {isAm
                      ? '1. በSafari ታችኛው አሞሌ ላይ ያለውን "Share" (መጋሪያ) ምልክት ይንኩ።'
                      : '1. Tap the Share button in the Safari toolbar.'}
                  </p>
                </div>
                <div className="flex items-start space-x-2.5">
                  <PlusSquare className="w-4 h-4 text-[#005BAC] dark:text-blue-400 shrink-0 mt-0.5" />
                  <p>
                    {isAm
                      ? '2. ወደ ታች ይውረዱና "Add to Home Screen" የሚለውን ይምረጡ።'
                      : '2. Scroll down and tap "Add to Home Screen".'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-xl bg-[#005BAC] hover:bg-blue-800 py-2.5 text-xs font-bold text-white transition cursor-pointer"
              >
                {isAm ? 'ተረድቻለሁ' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
