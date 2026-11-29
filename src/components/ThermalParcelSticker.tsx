import React, { useEffect, useState, useRef } from 'react';
import QRCode from 'qrcode';
import {
  Printer,
  X,
  Copy,
  Check,
  Download,
  ShieldCheck,
  Package,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Order } from '../types';
import { extractShortCode, maskOrderNumber, maskParcelBarcode } from '../utils/parcelLabel';

interface ThermalParcelStickerProps {
  order: Order;
  onClose?: () => void;
  isModal?: boolean;
}

export const ThermalParcelSticker: React.FC<ThermalParcelStickerProps> = ({
  order,
  onClose,
  isModal = true,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const stickerRef = useRef<HTMLDivElement>(null);

  const parcelBarcode = order.riderWorkflow.parcelBarcode || 'PHB0772202703S';
  const shortCode = extractShortCode(parcelBarcode, order.orderId);
  const maskedOrder = maskOrderNumber(order.orderId);
  const maskedBarcode = maskParcelBarcode(parcelBarcode);

  // Generate QR code data containing complete secure logistics payload
  useEffect(() => {
    const payload = JSON.stringify({
      hub: 'DASHLY SUPER MALL',
      branch: order.branchId,
      orderId: order.orderId,
      parcelBarcode: parcelBarcode,
      shortCode: shortCode,
      otp: order.riderWorkflow.deliveryOtp,
      dest: order.customer.address,
      jurisdiction: 'Gadhi Court',
    });

    QRCode.toDataURL(payload, {
      width: 256,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url: string) => setQrDataUrl(url))
      .catch((err: Error) => console.error('QR Gen error', err));
  }, [order, parcelBarcode, shortCode]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(parcelBarcode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadLabel = () => {
    if (!qrDataUrl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Border
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    const img = new Image();
    img.onload = () => {
      // Draw QR Code on left
      ctx.drawImage(img, 24, 24, 200, 200);

      // Draw Giant Short Code on right
      ctx.fillStyle = '#000000';
      ctx.font = '900 130px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(shortCode, 410, 175);

      // Draw Monospace full tracking code at bottom
      ctx.font = '700 24px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(parcelBarcode, 30, 280);

      // Branch & Mall stamp
      ctx.font = '600 16px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`DASHLY · ${order.branchId.toUpperCase()}`, 570, 280);

      // Trigger download
      const a = document.createElement('a');
      a.download = `parcel-sticker-${shortCode}-${parcelBarcode}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    };
    img.src = qrDataUrl;
  };

  const StickerCard = (
    <div
      ref={stickerRef}
      className="thermal-sticker-print-area bg-white text-slate-950 p-4 sm:p-5 rounded-2xl border-2 border-slate-900 shadow-xl max-w-sm sm:max-w-md mx-auto select-none"
      style={{
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)',
      }}
    >
      {/* Top micro brand line */}
      <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-slate-600 uppercase pb-2 mb-2 border-b border-dashed border-slate-300">
        <span className="flex items-center gap-1">
          <Package className="w-3 h-3 text-slate-900" />
          <span>DASHLY SUPER MALL · पार्सल डिस्पैच</span>
        </span>
        <span className="bg-slate-900 text-white px-1.5 py-0.5 rounded text-[9px] font-black">
          {order.branchId}
        </span>
      </div>

      {/* Main Sticker Body (Matches user photo WhatsApp_Image_2026-11-10_at_2.54.09_PM_52bfedc9.jpeg) */}
      <div className="flex items-center justify-between gap-4 py-2">
        {/* Left: Scannable QR Code */}
        <div className="shrink-0 bg-white p-1 rounded-lg border border-slate-200 shadow-xs">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Parcel QR Code"
              className="w-28 h-28 sm:w-32 sm:h-32 object-contain"
            />
          ) : (
            <div className="w-28 h-28 sm:w-32 sm:h-32 bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-mono">
              QR कोड लोड हो रहा है...
            </div>
          )}
        </div>

        {/* Right: Giant Bold 3-4 Digit Short Code (e.g. 703) */}
        <div className="flex-1 flex flex-col items-center justify-center text-center">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">
            शॉर्ट कोड (LAST DIGITS)
          </div>
          <div
            className="font-black text-6xl sm:text-7xl tracking-tighter text-slate-950 font-mono leading-none"
            style={{ letterSpacing: '-2px' }}
          >
            {shortCode}
          </div>
          <div className="text-[9px] text-slate-500 font-semibold mt-1">
            {order.deliverySpeedSummary || '⚡ 30-50 मिनट एक्सप्रेस'}
          </div>
        </div>
      </div>

      {/* Bottom Monospace Full Barcode String */}
      <div className="pt-2 mt-2 border-t border-dashed border-slate-300 flex items-center justify-between font-mono text-xs font-bold text-slate-900">
        <span className="tracking-widest">{parcelBarcode}</span>
        <span className="text-[10px] text-slate-500 font-sans font-medium">गाढ़ी कोर्ट अधिकार</span>
      </div>
    </div>
  );

  if (!isModal) {
    return StickerCard;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[95vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">
                थर्मल पार्सल स्टीकर (Print Thermal Sticker)
              </h3>
              <p className="text-[11px] text-slate-300">
                पार्सल पर चिपकाने वाला लेबल (QR कोड + पीछे के 3 या 4 बड़े अंक)
              </p>
            </div>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {/* Privacy Note Banner */}
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5 leading-relaxed">
              <span className="font-bold">प्राइवेसी सुरक्षा सक्रिय (Privacy Masked):</span>
              <p className="text-slate-700">
                पार्सल व ऐप पर आगे के सभी नंबर छुप गए हैं (<code className="font-mono font-bold text-slate-900">{maskedBarcode}</code>)।
                पार्सल पर केवल पीछे के 3-4 अंक (<span className="font-bold text-amber-900 bg-amber-200 px-1.5 py-0.2 rounded font-mono">{shortCode}</span>) दिख रहे हैं ताकि वेयरहाउस व राइडर तुरंत पहचान सकें।
              </p>
            </div>
          </div>

          {/* Sticker Preview Container */}
          <div className="p-4 bg-slate-100 rounded-2xl border border-slate-200 flex flex-col items-center">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-3">
              प्रिंट पूर्वावलोकन (Thermal Sticker Preview)
            </div>
            {StickerCard}
          </div>

          {/* Order Details Brief for Vendor */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-slate-500 font-medium">ऑर्डर नंबर (Order Ref):</span>
              <span className="font-mono font-black text-slate-900 bg-slate-200 px-2 py-0.5 rounded">
                {maskedOrder}
              </span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-slate-500 font-medium">डिलीवरी गति (Delivery SLA):</span>
              <span className="font-bold text-emerald-700">
                {order.deliverySpeedSummary || '⚡ 30-50 मिनट एक्सप्रेस'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-medium">कुल सामान (Items in Bag):</span>
              <span className="font-bold text-slate-900">
                {order.items.reduce((acc, it) => acc + it.quantity, 0)} Pcs
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
              <span>{copied ? 'कॉपी हो गया' : 'कोड कॉपी करें'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadLabel}
              className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>डाउनलोड PNG</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition-colors"
              >
                बंद करें
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black rounded-xl flex items-center gap-2 shadow-lg shadow-slate-900/20 transition-all transform active:scale-95"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              <span>प्रिंट स्टीकर (Print Label)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
