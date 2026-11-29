import React, { useMemo, useState } from 'react';
import { Printer, X, Download, Barcode, CheckCircle, Layers, Tag } from 'lucide-react';
import { Product } from '../types';
import { encodeCode128B, extractProductShortNumber } from '../utils/code128Barcode';

interface ProductBarcodeStickerModalProps {
  product: Product | null;
  rackTag?: string;
  onClose: () => void;
}

const Code128BarcodeSvg: React.FC<{ value: string; height?: number }> = ({
  value,
  height = 44,
}) => {
  const encoded = useMemo(() => encodeCode128B(value), [value]);
  return (
    <svg
      viewBox={`0 0 ${encoded.totalModules} ${height}`}
      className="w-full h-11 block bg-white"
      preserveAspectRatio="none"
      role="img"
      aria-label={`Code 128 Barcode ${encoded.value}`}
    >
      <rect width={encoded.totalModules} height={height} fill="#FFFFFF" />
      {encoded.bars.map((bar, idx) => (
        <rect
          key={idx}
          x={bar.x}
          y={0}
          width={bar.width}
          height={height}
          fill="#000000"
        />
      ))}
    </svg>
  );
};

export const ProductBarcodeStickerModal: React.FC<ProductBarcodeStickerModalProps> = ({
  product,
  rackTag,
  onClose,
}) => {
  const [copyCount, setCopyCount] = useState<number>(6);
  const [layoutMode, setLayoutMode] = useState<'thermal' | 'a4_grid'>('thermal');
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  if (!product) return null;

  const shortNum = extractProductShortNumber(product.barcode);
  const resolvedRack = product.shelfRack || rackTag || 'Rack A-1';
  const safeCopies = Math.max(1, Math.min(100, copyCount || 1));
  const encoded = encodeCode128B(product.barcode);

  const handlePrintStickers = () => {
    window.print();
  };

  const handleDownloadStickerPng = () => {
    const canvas = document.createElement('canvas');
    const W = 500;
    const H = 260;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    // Header
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(4, 4, W - 8, 36);
    ctx.fillStyle = '#FBBF24';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('DASHLY SUPER MALL', 16, 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(resolvedRack.toUpperCase(), W - 16, 28);

    // Giant Short Number Box + MRP
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(16, 50, 170, 56);
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 50, 170, 56);
    ctx.fillStyle = '#0F172A';
    ctx.font = '900 36px monospace';
    ctx.fillText(`#${shortNum}`, 28, 90);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = '900 28px monospace';
    ctx.fillText(`MRP ₹${product.price}`, W - 16, 86);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('बॉक्स / पीस स्टीकर', W - 16, 104);

    // Product Name
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 16px sans-serif';
    const shortName = product.name.length > 42 ? product.name.slice(0, 42) + '…' : product.name;
    ctx.fillText(shortName, 16, 132);

    // Real Code-128B Bars
    const barAreaX = 24;
    const barAreaY = 144;
    const barAreaW = W - 48;
    const barAreaH = 74;
    const scaleX = barAreaW / encoded.totalModules;
    ctx.fillStyle = '#000000';
    for (const bar of encoded.bars) {
      ctx.fillRect(barAreaX + bar.x * scaleX, barAreaY, Math.max(1, bar.width * scaleX), barAreaH);
    }

    // Full Barcode text
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(product.barcode, W / 2, 242);

    const link = document.createElement('a');
    link.download = `dashly-barcode-${product.barcode}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 3000);
  };

  const renderSingleSticker = (keyIdx: number) => (
    <div
      key={keyIdx}
      className="bg-white border-2 border-slate-900 rounded-xl p-2.5 flex flex-col justify-between break-inside-avoid shadow-2xs print:shadow-none print:rounded-none"
      style={
        layoutMode === 'thermal'
          ? { width: '100%', maxWidth: '300px' }
          : { width: '100%' }
      }
    >
      {/* Top Band */}
      <div className="flex items-center justify-between border-b border-slate-900 pb-1 mb-1.5">
        <span className="text-[9px] font-black tracking-wider uppercase text-slate-900">
          DASHLY SUPER MALL
        </span>
        <span className="text-[9px] font-mono font-black px-1.5 py-0.5 bg-slate-900 text-white rounded">
          {resolvedRack}
        </span>
      </div>

      {/* Giant Short Number (for Packing Boy eye-match) + MRP */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="px-2 py-0.5 bg-amber-200 border-2 border-slate-900 rounded-lg">
          <div className="text-[8px] font-black uppercase text-slate-700 leading-none">
            नंबर (NO.)
          </div>
          <div className="text-xl font-black font-mono leading-tight text-slate-950 tracking-tight">
            #{shortNum}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[9px] font-bold text-slate-500">MRP</div>
          <div className="text-base font-black font-mono text-slate-950">
            ₹{product.price}
          </div>
        </div>
      </div>

      {/* Product Name */}
      <div className="text-[11px] font-extrabold text-slate-900 truncate mb-1.5">
        {product.name}
      </div>

      {/* Real Scannable Code-128B Barcode */}
      <div className="border border-slate-300 rounded p-1 bg-white">
        <Code128BarcodeSvg value={product.barcode} height={44} />
        <div className="text-center font-mono font-black text-[11px] tracking-widest text-slate-950 mt-0.5">
          {product.barcode}
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:block">
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #dashly-barcode-print-sheet,
          #dashly-barcode-print-sheet * {
            visibility: visible !important;
          }
          #dashly-barcode-print-sheet {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 8px !important;
            background: #ffffff !important;
          }
        }
      `}</style>

      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-6 print:shadow-none print:border-none print:my-0 print:max-w-none">
        {/* Modal Header (Hidden in Print) */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Barcode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black">
                बॉक्स व प्रोडक्ट बारकोड स्टीकर प्रिंट (Real Code-128 Scanner Ready)
              </h3>
              <p className="text-[11px] text-slate-300 mt-0.5">
                पैकिंग बॉय पहले बड़ा नंबर (<strong className="text-amber-300">#{shortNum}</strong>) देखेगा और फिर लेज़र गन से बारकोड (<strong>{product.barcode}</strong>) स्कैन करेगा।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls Bar (Hidden in Print) */}
        <div className="p-5 bg-slate-50 border-b border-slate-200 space-y-4 print:hidden">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-700" />
                <span>कितने स्टीकर प्रिंट करें (Copies):</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={copyCount}
                  onChange={(e) => setCopyCount(Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1)))}
                  className="w-20 px-2.5 py-2 border border-slate-300 rounded-xl font-mono font-black text-slate-900 bg-white"
                />
                {[1, 6, 12, 24].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCopyCount(preset)}
                    className={`px-2.5 py-2 rounded-xl font-bold border transition-colors ${
                      copyCount === preset
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-amber-700" />
                <span>प्रिंटर पेपर टाइप (Paper Format):</span>
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setLayoutMode('thermal')}
                  className={`py-2 px-2 rounded-xl font-bold border text-[11px] transition-colors ${
                    layoutMode === 'thermal'
                      ? 'bg-cyan-700 text-white border-cyan-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  🖨️ थर्मल रोल (50×25mm)
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('a4_grid')}
                  className={`py-2 px-2 rounded-xl font-bold border text-[11px] transition-colors ${
                    layoutMode === 'a4_grid'
                      ? 'bg-cyan-700 text-white border-cyan-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  📄 A4 स्टीकर शीट
                </button>
              </div>
            </div>

            <div className="flex flex-col justify-end gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintStickers}
                  className="flex-1 py-2.5 px-3 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-amber-300" />
                  <span>प्रिंट करें ({safeCopies} स्टीकर)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadStickerPng}
                  title="सिंगल स्टीकर PNG डाउनलोड करें"
                  className="py-2.5 px-3 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {downloadSuccess && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span>बारकोड स्टीकर इमेज (PNG) डाउनलोड हो गई!</span>
            </div>
          )}
        </div>

        {/* Live Printable Sticker Sheet Preview */}
        <div className="p-5 max-h-[55vh] overflow-y-auto bg-slate-100/70 print:max-h-none print:overflow-visible print:bg-white print:p-0">
          <div className="text-[11px] font-bold text-slate-500 mb-3 print:hidden">
            प्रिव्यू ({safeCopies} स्टीकर · हर स्टीकर USB/Bluetooth बारकोड स्कैनर से 100% स्कैन होगा):
          </div>

          <div
            id="dashly-barcode-print-sheet"
            className={
              layoutMode === 'thermal'
                ? 'flex flex-wrap gap-3 justify-center print:block print:space-y-2'
                : 'grid grid-cols-2 sm:grid-cols-3 gap-3 print:grid-cols-3 print:gap-2'
            }
          >
            {Array.from({ length: safeCopies }).map((_, i) => renderSingleSticker(i))}
          </div>
        </div>
      </div>
    </div>
  );
};
