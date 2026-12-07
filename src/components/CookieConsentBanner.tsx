import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, SlidersHorizontal, Check, X } from 'lucide-react';
import {
  ConsentPreferences,
  getConsentPreferences,
  acceptAllConsent,
  rejectOptionalConsent,
  saveConsentPreferences,
  subscribeConsentChanges,
} from '../utils/consent';

interface CookieConsentBannerProps {
  forceOpen?: boolean;
  onCloseForceOpen?: () => void;
  onOpenPrivacyPolicy?: () => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  forceOpen = false,
  onCloseForceOpen,
  onOpenPrivacyPolicy,
}) => {
  const [prefs, setPrefs] = useState<ConsentPreferences>(() => getConsentPreferences());
  const [showCustomize, setShowCustomize] = useState(false);
  const [draftLocation, setDraftLocation] = useState(prefs.locationMemory);
  const [draftOffers, setDraftOffers] = useState(prefs.offersAndAlerts);

  useEffect(() => {
    const unsub = subscribeConsentChanges((next) => {
      setPrefs(next);
      setDraftLocation(next.locationMemory);
      setDraftOffers(next.offersAndAlerts);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (forceOpen) {
      const current = getConsentPreferences();
      setPrefs(current);
      setDraftLocation(current.locationMemory);
      setDraftOffers(current.offersAndAlerts);
      setShowCustomize(true);
    }
  }, [forceOpen]);

  const isVisible = forceOpen || prefs.status === 'unset';
  if (!isVisible) return null;

  const handleAcceptAll = () => {
    acceptAllConsent();
    setShowCustomize(false);
    onCloseForceOpen?.();
  };

  const handleRejectOptional = () => {
    rejectOptionalConsent();
    setShowCustomize(false);
    onCloseForceOpen?.();
  };

  const handleSaveCustom = () => {
    saveConsentPreferences({
      locationMemory: draftLocation,
      offersAndAlerts: draftOffers,
      status: 'customized',
    });
    setShowCustomize(false);
    onCloseForceOpen?.();
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie and Consent Preferences"
      className="fixed bottom-16 sm:bottom-4 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-lg z-40 animate-in fade-in slide-in-from-bottom-4 duration-200"
    >
      <div className="rounded-2xl bg-slate-950/98 text-white border border-amber-400/50 shadow-2xl p-4 space-y-3 backdrop-blur-md">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <Cookie className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <div className="text-xs font-black text-amber-200 flex items-center gap-1.5 flex-wrap">
                <span>कुकीज़ व डेटा सहमति (Cookies &amp; DPDP Consent)</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                हम कोई थर्ड-पार्टी विज्ञापन ट्रैकिंग नहीं करते। केवल कार्ट, सुरक्षित लॉगिन व बेहतर डिलीवरी के लिए स्टोरेज का उपयोग होता है — आप कभी भी सहमति बदल या वापस ले सकते हैं।{' '}
                {onOpenPrivacyPolicy && (
                  <button
                    type="button"
                    onClick={onOpenPrivacyPolicy}
                    className="text-amber-300 hover:text-amber-200 underline font-bold cursor-pointer"
                  >
                    Privacy Policy पढ़ें
                  </button>
                )}
              </p>
            </div>
          </div>

          {forceOpen && onCloseForceOpen && (
            <button
              type="button"
              onClick={onCloseForceOpen}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Optional Granular Controls ("Choose") */}
        {showCustomize && (
          <div className="rounded-xl bg-slate-900 border border-slate-700/80 p-3 space-y-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>आवश्यक स्टोरेज (Essential — कार्ट व सुरक्षा)</span>
                </div>
                <div className="text-[10px] text-slate-400">
                  ऑर्डर कार्ट, लॉगिन सुरक्षा व हब सेशन के लिए हमेशा सक्रिय।
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-bold text-[10px] shrink-0">
                सदैव चालू
              </span>
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800 cursor-pointer">
              <div>
                <div className="font-bold text-slate-100">
                  लोकेशन व नज़दीकी हब याद रखना (Location Preference)
                </div>
                <div className="text-[10px] text-slate-400">
                  बांसवाड़ा / सागवाड़ा / डूंगरपुर हब व डिलीवरी पिन याद रखने हेतु।
                </div>
              </div>
              <input
                type="checkbox"
                checked={draftLocation}
                onChange={(e) => setDraftLocation(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800 cursor-pointer">
              <div>
                <div className="font-bold text-slate-100">
                  ऑफ़र व उत्पाद सूचनाएं (Offers &amp; Alerts)
                </div>
                <div className="text-[10px] text-slate-400">
                  नए ऑफ़र, गरमा-गरम स्नैक्स अलर्ट व अपडेट्स के लिए वैकल्पिक सहमति।
                </div>
              </div>
              <input
                type="checkbox"
                checked={draftOffers}
                onChange={(e) => setDraftOffers(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded shrink-0 cursor-pointer"
              />
            </label>
          </div>
        )}

        {/* Action Buttons: Accept / Reject / Choose */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleAcceptAll}
            className="flex-1 min-w-[110px] py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Accept (स्वीकार)</span>
          </button>

          <button
            type="button"
            onClick={handleRejectOptional}
            className="flex-1 min-w-[110px] py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 font-bold text-xs transition-colors cursor-pointer"
          >
            Reject (केवल ज़रूरी)
          </button>

          {!showCustomize ? (
            <button
              type="button"
              onClick={() => setShowCustomize(true)}
              className="py-2 px-3 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/40 font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Choose (चुनें)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveCustom}
              className="py-2 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-colors cursor-pointer"
            >
              पसंद सेव करें
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
