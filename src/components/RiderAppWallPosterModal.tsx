import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Printer, Copy, Check, Bike, ShieldCheck, Smartphone, QrCode } from 'lucide-react';
import { BRAND_LOGO_IMAGE } from '../services/store';

interface RiderAppWallPosterModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchId: string;
}

const LIVE_RIDER_APP_URL = 'https://dashlysupermall.com/?mode=rider';

export const RiderAppWallPosterModal: React.FC<RiderAppWallPosterModalProps> = ({
  isOpen,
  onClose,
  branchId,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    QRCode.toDataURL(LIVE_RIDER_APP_URL, {
      width: 440,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'H',
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('Rider wall QR error:', err));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopyUrl = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(LIVE_RIDER_APP_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden my-auto print:shadow-none print:border-0 print:max-w-none print:rounded-none">
        {/* Non-print Action Toolbar */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2 text-xs font-black">
            <QrCode className="w-4 h-4 text-amber-400" />
            <span>सुपरवाइज़र दीवार QR पोस्टर (A4 Print Ready)</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'लिंक कॉपी हुआ' : 'लिंक कॉपी'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>प्रिंट करें</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              aria-label="बंद करें"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* PRINTABLE A4 WALL POSTER CONTENT */}
        <div className="p-6 sm:p-8 bg-white text-center space-y-5">
          {/* Brand Header */}
          <div className="flex flex-col items-center space-y-2 border-b-2 border-slate-900 pb-4">
            <div className="flex items-center gap-3">
              <img
                src={BRAND_LOGO_IMAGE}
                alt="Dashly Super Mall"
                className="w-12 h-12 rounded-2xl object-contain border border-slate-200 p-1 bg-white"
              />
              <div className="text-left">
                <div className="text-xl sm:text-2xl font-black tracking-tight text-slate-950 leading-none">
                  DASHLY SUPER MALL
                </div>
                <div className="text-xs font-bold text-amber-700 uppercase tracking-wider mt-1">
                  राइडर ऐप डाउनलोड स्टेशन · {branchId} हब
                </div>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-950 border border-amber-300 text-xs font-black">
              <Bike className="w-4 h-4" />
              <span>सुपरवाइज़र काउंटर — केवल अधिकृत डिलीवरी राइडर्स के लिए</span>
            </div>
          </div>

          {/* Giant Scannable QR Code */}
          <div className="flex flex-col items-center space-y-3">
            <div className="p-4 bg-white border-4 border-slate-950 rounded-3xl shadow-md inline-block">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Dashly Rider App Download QR"
                  className="w-60 h-60 sm:w-64 sm:h-64 object-contain"
                />
              ) : (
                <div className="w-60 h-60 flex items-center justify-center text-slate-400 text-xs font-bold">
                  QR तैयार हो रहा है...
                </div>
              )}
            </div>
            <div className="font-mono font-black text-xs sm:text-sm text-slate-800 bg-slate-100 border border-slate-300 px-3.5 py-1.5 rounded-xl select-all">
              {LIVE_RIDER_APP_URL}
            </div>
          </div>

          {/* 3 Simple Steps for Rider */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left pt-1">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="text-[11px] font-black text-amber-800 uppercase">स्टेप 1</div>
              <div className="text-xs font-black text-slate-900">कैमरे से QR स्कैन करें</div>
              <p className="text-[11px] text-slate-600 leading-snug">
                फोन का कैमरा या Google Lens खोलकर ऊपर दिया QR स्कैन करें।
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="text-[11px] font-black text-emerald-800 uppercase flex items-center gap-1">
                <Smartphone className="w-3 h-3" />
                <span>स्टेप 2</span>
              </div>
              <div className="text-xs font-black text-slate-900">Rider App इंस्टॉल करें</div>
              <p className="text-[11px] text-slate-600 leading-snug">
                वेबसाइट खुलते ही ऊपर **"Install App / Add to Home Screen"** दबाएं।
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="text-[11px] font-black text-indigo-800 uppercase">स्टेप 3</div>
              <div className="text-xs font-black text-slate-900">ID व पासवर्ड से लॉगिन</div>
              <p className="text-[11px] text-slate-600 leading-snug">
                ब्रांच मैनेजर की दी हुई **Rider ID (उदा. RID-004)** और **पासवर्ड** डालें।
              </p>
            </div>
          </div>

          {/* Security Footer Note */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-center gap-2 text-[11px] text-slate-600 font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              नई Rider ID केवल ब्रांच मैनेजर द्वारा बनाई जाएगी · बिना ID व पासवर्ड के लॉगिन संभव नहीं है
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
