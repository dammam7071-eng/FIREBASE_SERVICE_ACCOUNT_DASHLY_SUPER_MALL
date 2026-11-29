import React, { useState } from 'react';
import { Flame, Bell, X, Check, Sparkles, MapPin } from 'lucide-react';
import { MallStore } from '../services/store';
import { LocationCoords } from '../types';

interface HotBatchBellModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchId: string;
  vendorShopName: string;
  vendorLocation?: LocationCoords;
}

const POPULAR_HOT_ITEMS = [
  'देसी घी गरमा-गरम समोसे (Hot Fresh Samosas)',
  'खस्ता हींग दाल कचौरी (Crispy Heeng Kachoris)',
  'ताज़ा गरमा-गरम पोहा व सेव (Hot Steaming Poha)',
  'कड़ाही से निकली ताज़ा जलेबी (Crisp Golden Jalebi)',
  'गरमा-गरम मिर्ची बड़ा व पकोड़े (Hot Mirchi Bada)',
];

export const HotBatchBellModal: React.FC<HotBatchBellModalProps> = ({
  isOpen,
  onClose,
  branchId,
  vendorShopName,
  vendorLocation,
}) => {
  const [selectedItem, setSelectedItem] = useState(POPULAR_HOT_ITEMS[0]);
  const [customItem, setCustomItem] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isOpen) return null;

  const handleBroadcast = () => {
    const finalItem = customItem.trim() || selectedItem;
    MallStore.broadcastHotBatch({
      itemName: finalItem,
      branchId,
      vendorShopName: vendorShopName || 'Local Master Halwai',
      vendorLocation,
    });
    setIsSuccess(true);
    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-amber-200 relative animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-600 shadow-sm">
            <Flame className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-1.5">
              <span>गरमा-गरम नाश्ता घंटी बजाएं</span>
              <Sparkles className="w-4 h-4 text-amber-500" />
            </h2>
            <p className="text-xs text-slate-500">
              कड़ाही से ताज़ा निकलते ही घंटी बजाएं — 30 मिनट में डिलीवरी!
            </p>
          </div>
        </div>

        {isSuccess ? (
          <div className="py-8 text-center space-y-3">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto animate-bounce">
              <Check className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900">घंटी बज चुकी है! 🔔</h3>
            <p className="text-xs text-slate-600 max-w-xs mx-auto">
              {branchId} के सभी ग्राहकों को लाइव अलर्ट भेज दिया गया है कि ताज़ा नाश्ता तैयार है।
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                अभी कड़ाही से क्या ताज़ा निकला है?
              </label>
              <div className="space-y-2">
                {POPULAR_HOT_ITEMS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setSelectedItem(item);
                      setCustomItem('');
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all ${
                      selectedItem === item && !customItem
                        ? 'border-amber-500 bg-amber-50 text-amber-950 font-bold shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    🔥 {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                या कोई अन्य खास आइटम लिखें:
              </label>
              <input
                type="text"
                placeholder="उदा: देसी घी की गरमा-गरम बालूशाही..."
                value={customItem}
                onChange={(e) => setCustomItem(e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
              />
            </div>

            {/* Fast Delivery Tip */}
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/60 text-[11px] text-amber-900 flex items-start gap-2">
              <span className="text-base">⚡</span>
              <div>
                <strong>30 मिनट कमिटमेंट:</strong> घंटी बजाते ही ग्राहक को तुरंत सूचना जाएगी। कृपया ऑर्डर आने पर गरमा-गरम पैकेट तुरंत तैयार रखें!
              </div>
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="w-1/3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleBroadcast}
                className="w-2/3 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-xs rounded-xl shadow-md shadow-amber-500/20 flex items-center justify-center gap-1.5"
              >
                <Bell className="w-4 h-4 animate-bounce" />
                <span>🔔 घंटी बजाएं (Live Broadcast)</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
