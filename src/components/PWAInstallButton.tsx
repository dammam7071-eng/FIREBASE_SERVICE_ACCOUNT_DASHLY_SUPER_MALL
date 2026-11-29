import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';
import { useLanguage } from '../services/languageContext';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { language } = useLanguage();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className="px-2.5 py-1.5 text-xs font-extrabold rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-xs flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap cursor-pointer"
        title={language === 'hi' ? 'फ़ोन में Dashly ऐप इंस्टॉल करें' : 'Install Dashly App on Phone'}
      >
        <Download className="w-3.5 h-3.5 shrink-0 text-amber-200" />
        <span className="hidden sm:inline">
          {language === 'hi' ? 'ऐप इंस्टॉल' : 'Install App'}
        </span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border-2 border-emerald-200 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {language === 'hi' ? 'फ़ोन में ऐप इंस्टॉल करें' : 'Install Dashly Super Mall'}
                  </h3>
                  <p className="text-[11px] font-semibold text-emerald-700">
                    {isIOS ? 'iPhone / iPad Safari' : 'Android Chrome / Browser'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-2 leading-relaxed">
                <p>
                  <strong>1.</strong> Safari में नीचे <strong>Share (⬆️)</strong> बटन दबाएँ।
                </p>
                <p>
                  <strong>2.</strong> नीचे स्क्रॉल करके <strong>&quot;Add to Home Screen&quot;</strong> चुनें।
                </p>
                <p>
                  <strong>3.</strong> ऊपर <strong>Add</strong> दबाते ही फ़ोन में Dashly ऐप बन जाएगा।
                </p>
              </div>
            ) : (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-2 leading-relaxed">
                <p>
                  <strong>1.</strong> Chrome ब्राउज़र में ऊपर दाईं तरफ <strong>3-Dots (⋮)</strong> मेन्यू खोलें।
                </p>
                <p>
                  <strong>2.</strong> <strong>&quot;Install app&quot;</strong> या <strong>&quot;Add to Home screen&quot;</strong> दबाएँ।
                </p>
                <p>
                  <strong>3.</strong> बिना Play Store के फ़ोन स्क्रीन पर असली Dashly आइकन आ जाएगा!
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
            >
              {language === 'hi' ? 'समझ गया / बंद करें' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { language } = useLanguage();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg border border-amber-400">
      <WifiOff className="w-3.5 h-3.5 animate-pulse shrink-0" />
      <span>
        {language === 'hi'
          ? 'ऑफ़लाइन मोड — सुरक्षित कैश्ड डेटा चल रहा है'
          : 'Offline Mode — Cached data is active'}
      </span>
    </div>
  );
};
