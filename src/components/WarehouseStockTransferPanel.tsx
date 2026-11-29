import React, { useMemo, useState } from 'react';
import {
  Truck,
  ArrowRight,
  Printer,
  CheckCircle,
  AlertTriangle,
  X,
  KeyRound,
  RotateCcw,
  PackageCheck,
  Boxes,
  Send,
} from 'lucide-react';
import { Product, WarehouseStockTransfer } from '../types';
import { MallStore } from '../services/store';
import { extractProductShortNumber } from '../utils/code128Barcode';

const HUBS = [
  { id: 'Banswara', labelHi: 'बांसवाड़ा' },
  { id: 'Sagwara', labelHi: 'सागवाड़ा' },
  { id: 'Dungarpur', labelHi: 'डूंगरपुर' },
] as const;

function hubLabel(id: string): string {
  return HUBS.find((h) => h.id === id)?.labelHi || id;
}

function getHubQty(p: Product, branchId: string): number {
  if (p.branchStock && typeof p.branchStock[branchId] === 'number') {
    return Math.max(0, p.branchStock[branchId]);
  }
  return Math.max(0, p.stockQuantity || 0);
}

export interface WarehouseStockTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  dashlyProducts: Product[];
  mode: 'branch' | 'master_admin';
  branchId: string;
  initialProductId?: string;
  actorName: string;
  actorRole: string;
  onSuccess?: (transfer: WarehouseStockTransfer, message: string) => void;
}

export const WarehouseStockTransferModal: React.FC<WarehouseStockTransferModalProps> = ({
  isOpen,
  onClose,
  dashlyProducts,
  mode,
  branchId,
  initialProductId,
  actorName,
  actorRole,
  onSuccess,
}) => {
  const defaultProduct =
    dashlyProducts.find((p) => p.productId === initialProductId) || dashlyProducts[0];

  const [selectedProdId, setSelectedProdId] = useState<string>(defaultProduct?.productId || '');
  const [sourceBranch, setSourceBranch] = useState<string>(
    mode === 'branch' ? branchId : 'Banswara'
  );
  const [destBranch, setDestBranch] = useState<string>(() => {
    const src = mode === 'branch' ? branchId : 'Banswara';
    return HUBS.find((h) => h.id !== src)?.id || 'Sagwara';
  });
  const [quantity, setQuantity] = useState<number>(5);
  const [vehicle, setVehicle] = useState<string>('Dashly Supply Van RJ-03-G-1102');
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    const prod =
      dashlyProducts.find((p) => p.productId === initialProductId) || dashlyProducts[0];
    if (prod) {
      setSelectedProdId(prod.productId);
      const src =
        mode === 'branch'
          ? branchId
          : // Pick hub with highest stock automatically for Master Admin convenience
            [...HUBS].sort((a, b) => getHubQty(prod, b.id) - getHubQty(prod, a.id))[0].id;
      setSourceBranch(src);
      const dst =
        [...HUBS]
          .filter((h) => h.id !== src)
          .sort((a, b) => getHubQty(prod, a.id) - getHubQty(prod, b.id))[0]?.id || 'Sagwara';
      setDestBranch(dst);
      const avail = getHubQty(prod, src);
      setQuantity(avail > 0 ? Math.min(Math.max(1, Math.floor(avail / 2)), avail) : 1);
    }
  }, [isOpen, initialProductId, dashlyProducts, mode, branchId]);

  if (!isOpen) return null;

  const selectedProduct = dashlyProducts.find((p) => p.productId === selectedProdId);
  const sourceAvail = selectedProduct ? getHubQty(selectedProduct, sourceBranch) : 0;
  const destCurrent = selectedProduct ? getHubQty(selectedProduct, destBranch) : 0;
  const safeQty = Math.max(0, Math.floor(Number(quantity) || 0));
  const remainingAfterDispatch = Math.max(0, sourceAvail - safeQty);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedProduct) {
      setErrorMsg('कृपया Dashly वेयरहाउस प्रोडक्ट चुनें।');
      return;
    }
    const res = MallStore.createWarehouseStockTransfer({
      productId: selectedProduct.productId,
      sourceBranchId: sourceBranch,
      destinationBranchId: destBranch,
      quantity: safeQty,
      vehicleOrCourier: vehicle,
      notes,
      dispatchedByName: actorName,
      dispatchedByRole: actorRole,
    });
    if (!res.success || !res.transfer) {
      setErrorMsg(res.error || 'स्टॉक ट्रांसफर नहीं हो सका।');
      return;
    }
    const msg = `🚚 चालान ${res.transfer.challanId} रवाना! ${hubLabel(sourceBranch)} से ${safeQty} पीस कम (बाकी: ${res.remainingSourceStock}) · ${hubLabel(destBranch)} रिसीविंग PIN: ${res.transfer.receivingPin}`;
    onSuccess?.(res.transfer, msg);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-6">
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" />
              <span>Inter-Warehouse Stock Rebalancing (केवल Dashly स्टॉक)</span>
            </div>
            <h3 className="text-base font-black mt-0.5">
              एक वेयरहाउस से दूसरे वेयरहाउस में स्टॉक शिफ्ट करें
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 rounded-xl font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Product Picker */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              1. Dashly वेयरहाउस आइटम चुनें:
            </label>
            <select
              value={selectedProdId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedProdId(nextId);
                const nextProd = dashlyProducts.find((p) => p.productId === nextId);
                if (nextProd) {
                  const avail = getHubQty(nextProd, sourceBranch);
                  setQuantity(avail > 0 ? Math.min(Math.max(1, Math.floor(avail / 2)), avail) : 1);
                }
              }}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              {dashlyProducts.map((p) => (
                <option key={p.productId} value={p.productId}>
                  {p.name} (#{extractProductShortNumber(p.barcode)}) — बाँस: {getHubQty(p, 'Banswara')} | साग: {getHubQty(p, 'Sagwara')} | डूँगर: {getHubQty(p, 'Dungarpur')}
                </option>
              ))}
            </select>
          </div>

          {/* Source -> Destination */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                2. कहाँ से निकालना है (From):
              </label>
              {mode === 'branch' ? (
                <div className="px-3 py-2.5 bg-slate-100 border border-slate-200 rounded-xl font-black text-slate-900">
                  📍 {hubLabel(sourceBranch)} ({sourceAvail} पीस)
                </div>
              ) : (
                <select
                  value={sourceBranch}
                  onChange={(e) => {
                    const nextSrc = e.target.value;
                    setSourceBranch(nextSrc);
                    if (nextSrc === destBranch) {
                      setDestBranch(HUBS.find((h) => h.id !== nextSrc)?.id || 'Sagwara');
                    }
                  }}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                >
                  {HUBS.map((h) => (
                    <option key={h.id} value={h.id}>
                      📍 {h.labelHi} ({selectedProduct ? getHubQty(selectedProduct, h.id) : 0} पीस)
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                3. कहाँ भेजना है (To Hub):
              </label>
              <select
                value={destBranch}
                onChange={(e) => setDestBranch(e.target.value)}
                className="w-full px-3 py-2.5 bg-emerald-50 border border-emerald-300 rounded-xl font-black text-emerald-950"
              >
                {HUBS.filter((h) => h.id !== sourceBranch).map((h) => (
                  <option key={h.id} value={h.id}>
                    🎯 {h.labelHi} (अभी: {selectedProduct ? getHubQty(selectedProduct, h.id) : 0} पीस)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quantity Input */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                4. कितने पीस भेजने हैं? (अधिकतम: {sourceAvail})
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, sourceAvail)}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full px-3 py-2.5 bg-white border-2 border-indigo-400 rounded-xl font-mono font-black text-base text-slate-900"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                गाड़ी / सप्लाई वैन नंबर:
              </label>
              <input
                type="text"
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value)}
                placeholder="उदा. RJ-03-G-1102"
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
              />
            </div>
          </div>

          {/* Live Auto-Math Preview */}
          <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-2xl space-y-2">
            <div className="text-[11px] font-black text-indigo-950 uppercase tracking-wider">
              ⚡ ऑटो-स्टॉक अपडेट प्रीव्यू (Dispatch करते ही क्या होगा):
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 bg-white rounded-xl border border-indigo-100">
                <div className="text-[10px] font-bold text-slate-500">
                  {hubLabel(sourceBranch)} (तुरंत कम)
                </div>
                <div className="font-mono font-black text-slate-900 mt-0.5">
                  {sourceAvail} ➔{' '}
                  <span className="text-rose-700">{remainingAfterDispatch} पीस</span>
                </div>
              </div>
              <div className="p-2 bg-amber-50 rounded-xl border border-amber-300">
                <div className="text-[10px] font-bold text-amber-900">🚚 रास्ते में लॉक</div>
                <div className="font-mono font-black text-amber-950 mt-0.5">
                  {safeQty} पीस
                </div>
              </div>
              <div className="p-2 bg-emerald-50 rounded-xl border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-900">
                  {hubLabel(destBranch)} (रिसीव पर)
                </div>
                <div className="font-mono font-black text-emerald-950 mt-0.5">
                  {destCurrent} ➔ +{safeQty} ({destCurrent + safeQty})
                </div>
              </div>
            </div>
            <p className="text-[10px] text-indigo-900 leading-relaxed">
              • रवाना होते ही {hubLabel(sourceBranch)} की ग्राहक लिस्टिंग तुरंत कम हो जाएगी।
              <br />• {hubLabel(destBranch)} वेयरहाउस में 4-अंकीय PIN से रिसीव करते ही वहाँ अपने आप लाइव हो जाएगा (पुराना बारकोड ही चलेगा)।
            </p>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">नोट्स / कारण (वैकल्पिक):</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="उदा. सागवाड़ा में डिमांड ज्यादा होने पर स्टॉक शिफ्ट"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
            >
              रद्द करें
            </button>
            <button
              type="submit"
              disabled={sourceAvail <= 0 || safeQty <= 0 || safeQty > sourceAvail}
              className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white font-black rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>रवाना करें व चालान बनाएं ({safeQty} पीस)</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface WarehouseStockTransferPanelProps {
  mode: 'branch' | 'master_admin';
  branchId?: string;
  dashlyProducts: Product[];
  actorName: string;
  actorRole: string;
  canReceive?: boolean; // True for Warehouse Staff & Master Admin
  onOpenNewTransferModal: (productId?: string) => void;
}

export const WarehouseStockTransferPanel: React.FC<WarehouseStockTransferPanelProps> = ({
  mode,
  branchId = 'Banswara',
  dashlyProducts,
  actorName,
  actorRole,
  canReceive = true,
  onOpenNewTransferModal,
}) => {
  const storeState = MallStore.getState();
  const allTransfers = storeState.warehouseStockTransfers || [];

  const visibleTransfers = useMemo(() => {
    if (mode === 'master_admin') return allTransfers;
    return allTransfers.filter(
      (t) => t.sourceBranchId === branchId || t.destinationBranchId === branchId
    );
  }, [allTransfers, mode, branchId]);

  const inTransitCount = visibleTransfers.filter((t) => t.status === 'InTransit').length;
  const shortageTransfers = visibleTransfers.filter((t) => t.status === 'ReceivedWithShortage');

  const [receiveModalTransfer, setReceiveModalTransfer] = useState<WarehouseStockTransfer | null>(
    null
  );
  const [pinInput, setPinInput] = useState('');
  const [receivedQtyInput, setReceivedQtyInput] = useState<number>(0);
  const [rackInput, setRackInput] = useState('');
  const [shortageReasonInput, setShortageReasonInput] = useState('');
  const [receiveError, setReceiveError] = useState<string | null>(null);

  const [printChallan, setPrintChallan] = useState<WarehouseStockTransfer | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const openReceiveModal = (trf: WarehouseStockTransfer) => {
    setReceiveModalTransfer(trf);
    setPinInput('');
    setReceivedQtyInput(trf.dispatchedQty);
    const prod = dashlyProducts.find((p) => p.productId === trf.productId);
    setRackInput(prod?.shelfRack || 'Rack A-1');
    setShortageReasonInput('');
    setReceiveError(null);
  };

  const handleConfirmReceive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiveModalTransfer) return;
    setReceiveError(null);
    const res = MallStore.receiveWarehouseStockTransfer({
      challanId: receiveModalTransfer.challanId,
      receivingPin: pinInput,
      receivedQty: receivedQtyInput,
      destinationShelfRack: rackInput,
      shortageReason: shortageReasonInput,
      receivedByName: actorName,
    });
    if (!res.success) {
      setReceiveError(res.error || 'रिसीव करने में त्रुटि हुई।');
      return;
    }
    const msg =
      res.shortageQty && res.shortageQty > 0
        ? `⚠️ चालान ${receiveModalTransfer.challanId} प्राप्त (${receivedQtyInput} पीस ${hubLabel(receiveModalTransfer.destinationBranchId)} में लाइव · ${res.shortageQty} पीस शॉर्टेज अलर्ट मास्टर एडमिन को भेजा गया!)`
        : `✅ चालान ${receiveModalTransfer.challanId} पूरा प्राप्त! ${hubLabel(receiveModalTransfer.destinationBranchId)} में +${receivedQtyInput} पीस ऑटो-लिस्ट होकर लाइव हो गए (कुल स्टॉक: ${res.newDestinationStock} पीस)।`;
    setStatusFeedback(msg);
    setReceiveModalTransfer(null);
    setTimeout(() => setStatusFeedback(null), 7000);
  };

  const handleCancelTransfer = (trf: WarehouseStockTransfer) => {
    const res = MallStore.cancelWarehouseStockTransfer(trf.challanId, actorName);
    if (res.success) {
      setStatusFeedback(
        `↩️ चालान ${trf.challanId} रद्द! ${trf.dispatchedQty} पीस वापस ${hubLabel(trf.sourceBranchId)} स्टॉक में जुड़ गए (कुल: ${res.restoredStock} पीस)।`
      );
      setTimeout(() => setStatusFeedback(null), 6000);
    }
  };

  return (
    <div className="space-y-4">
      {/* Isolated Print CSS for Stock Transfer Delivery Challan */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #dashly-stock-transfer-challan-print,
          #dashly-stock-transfer-challan-print * {
            visibility: visible !important;
          }
          #dashly-stock-transfer-challan-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            padding: 16px !important;
          }
          .no-print-challan { display: none !important; }
        }
      `}</style>

      {statusFeedback && (
        <div className="bg-slate-900 text-white px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between shadow-md">
          <span className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusFeedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusFeedback(null)}
            className="text-slate-300 hover:text-white text-xs"
          >
            बंद करें
          </button>
        </div>
      )}

      {/* Master Admin / Branch Manager Shortage Alert Banner */}
      {shortageTransfers.length > 0 && (
        <div className="p-4 bg-rose-50 border-2 border-rose-300 rounded-2xl space-y-2">
          <div className="flex items-center gap-2 text-rose-950 font-black text-xs">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              🚨 स्टॉक ट्रांसफर शॉर्टेज / डैमेज अलर्ट ({shortageTransfers.length} चालान)
            </span>
          </div>
          <div className="space-y-1.5">
            {shortageTransfers.map((s) => (
              <div
                key={s.challanId}
                className="text-[11px] bg-white border border-rose-200 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono font-black text-rose-800">{s.challanId}</span> ·{' '}
                  <strong>{s.productName}</strong> ({hubLabel(s.sourceBranchId)} ➔{' '}
                  {hubLabel(s.destinationBranchId)})
                  <div className="text-rose-700 font-semibold">
                    भेजे: {s.dispatchedQty} पीस · सही मिले: {s.receivedQty} पीस ·{' '}
                    <strong>कम/खराब: {s.shortageQty} पीस</strong> — कारण: &quot;{s.shortageReason}&quot;
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-500">
                  रिसीवर: {s.receivedByName}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Transfer Challan Register Card */}
      <div className="bg-white rounded-3xl border border-indigo-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-950 font-black text-[11px] rounded-full border border-indigo-200 inline-flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-indigo-700" />
                <span>वेयरहाउस-टू-वेयरहाउस स्टॉक शिफ्टिंग (In-Transit Lock)</span>
              </span>
              {inTransitCount > 0 && (
                <span className="px-2.5 py-0.5 bg-amber-100 text-amber-950 font-black text-[11px] rounded-full border border-amber-300">
                  🚚 रास्ते में: {inTransitCount} चालान
                </span>
              )}
            </div>
            <h4 className="text-base font-black text-slate-900 mt-1">
              स्टॉक ट्रांसफर चालान व ऑटो-लिस्टिंग रजिस्टर
            </h4>
            <p className="text-[11px] text-slate-500">
              रवाना करते ही स्रोत वेयरहाउस का स्टॉक तुरंत कम होगा → गंतव्य वेयरहाउस में 4-अंकीय PIN से रिसीव करते ही ऑटो-लाइव हो जाएगा।
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenNewTransferModal()}
            className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Truck className="w-4 h-4" />
            <span>+ नया स्टॉक शिफ्ट करें</span>
          </button>
        </div>

        {visibleTransfers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            अभी कोई वेयरहाउस स्टॉक ट्रांसफर चालान नहीं है। ऊपर <strong>&quot;+ नया स्टॉक शिफ्ट करें&quot;</strong> दबाकर बांसवाड़ा / सागवाड़ा / डूंगरपुर के बीच स्टॉक भेजें।
          </div>
        ) : (
          <div className="space-y-3">
            {visibleTransfers.map((trf) => {
              const isIncomingForMe =
                trf.status === 'InTransit' &&
                canReceive &&
                (mode === 'master_admin' || trf.destinationBranchId === branchId);
              const canCancelThis =
                trf.status === 'InTransit' &&
                (mode === 'master_admin' || trf.sourceBranchId === branchId);
              const shortNum = extractProductShortNumber(trf.barcode);

              return (
                <div
                  key={trf.challanId}
                  className={`p-4 rounded-2xl border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    trf.status === 'InTransit'
                      ? 'bg-amber-50/40 border-amber-300'
                      : trf.status === 'ReceivedWithShortage'
                      ? 'bg-rose-50/40 border-rose-300'
                      : trf.status === 'Cancelled'
                      ? 'bg-slate-50 border-slate-200 opacity-75'
                      : 'bg-emerald-50/30 border-emerald-200'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-black text-xs px-2 py-0.5 rounded-lg bg-slate-900 text-amber-300">
                        {trf.challanId}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 font-black text-xs text-slate-900">
                        <span>📍 {hubLabel(trf.sourceBranchId)}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
                        <span className="text-emerald-800">🎯 {hubLabel(trf.destinationBranchId)}</span>
                      </span>
                      {trf.status === 'InTransit' && (
                        <span className="px-2 py-0.5 bg-amber-200 text-amber-950 font-black text-[10px] rounded-full">
                          🚚 रास्ते में (In-Transit)
                        </span>
                      )}
                      {trf.status === 'Received' && (
                        <span className="px-2 py-0.5 bg-emerald-200 text-emerald-950 font-black text-[10px] rounded-full">
                          ✅ प्राप्त व ऑटो-लिस्टेड
                        </span>
                      )}
                      {trf.status === 'ReceivedWithShortage' && (
                        <span className="px-2 py-0.5 bg-rose-200 text-rose-950 font-black text-[10px] rounded-full">
                          ⚠️ शॉर्टेज ({trf.shortageQty} पीस कम)
                        </span>
                      )}
                      {trf.status === 'Cancelled' && (
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-700 font-bold text-[10px] rounded-full">
                          ↩️ रद्द (स्टॉक वापस)
                        </span>
                      )}
                    </div>

                    <div className="font-extrabold text-sm text-slate-900 flex items-center gap-2 flex-wrap">
                      <span>{trf.productName}</span>
                      <span className="px-1.5 py-0.5 bg-amber-200 border border-slate-900 text-slate-950 font-mono font-black rounded text-[10px]">
                        #{shortNum}
                      </span>
                      <span className="font-mono text-[11px] text-indigo-700">{trf.barcode}</span>
                    </div>

                    <div className="text-[11px] text-slate-600 flex items-center gap-3 flex-wrap">
                      <span>
                        भेजे गए: <strong className="font-mono text-slate-900">{trf.dispatchedQty} पीस</strong>
                      </span>
                      {typeof trf.receivedQty === 'number' && (
                        <span>
                          सही मिले:{' '}
                          <strong className="font-mono text-emerald-800">{trf.receivedQty} पीस</strong>
                        </span>
                      )}
                      <span>
                        रवानाकर्ता: <strong>{trf.dispatchedByName}</strong>
                      </span>
                      {trf.vehicleOrCourier && <span>वैन: {trf.vehicleOrCourier}</span>}
                      {trf.status === 'InTransit' && (
                        <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-900 font-mono font-black rounded-md inline-flex items-center gap-1">
                          <KeyRound className="w-3 h-3" />
                          <span>रिसीविंग PIN: {trf.receivingPin}</span>
                        </span>
                      )}
                    </div>

                    {trf.notes && (
                      <div className="text-[11px] text-slate-500 italic">नोट: {trf.notes}</div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {isIncomingForMe && (
                      <button
                        type="button"
                        onClick={() => openReceiveModal(trf)}
                        className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <PackageCheck className="w-4 h-4" />
                        <span>✅ माल प्राप्त करें (Auto-List)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setPrintChallan(trf)}
                      className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>चालान प्रिंट</span>
                    </button>

                    {canCancelThis && (
                      <button
                        type="button"
                        onClick={() => handleCancelTransfer(trf)}
                        className="px-3 py-2 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-xs rounded-xl flex items-center gap-1 cursor-pointer"
                        title="ट्रांसफर रद्द करके स्टॉक वापस जोड़ें"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>रद्द</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RECEIVE & AUTO-LIST MODAL (With 4-Digit PIN + Short/Damage Alert) */}
      {receiveModalTransfer && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden my-6">
            <div className="bg-emerald-900 text-white p-5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                  {receiveModalTransfer.challanId} · {hubLabel(receiveModalTransfer.sourceBranchId)} ➔{' '}
                  {hubLabel(receiveModalTransfer.destinationBranchId)}
                </div>
                <h3 className="text-base font-black mt-0.5">
                  माल प्राप्त करें व ऑटो-लाइव करें
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiveModalTransfer(null)}
                className="p-1 text-emerald-200 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmReceive} className="p-5 space-y-4 text-xs">
              {receiveError && (
                <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 rounded-xl font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{receiveError}</span>
                </div>
              )}

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <div className="font-black text-slate-900 text-sm">
                  {receiveModalTransfer.productName}
                </div>
                <div className="text-[11px] text-slate-600 font-mono">
                  बॉक्स #{extractProductShortNumber(receiveModalTransfer.barcode)} · बारकोड:{' '}
                  {receiveModalTransfer.barcode}
                </div>
                <div className="text-xs font-bold text-indigo-800 pt-1">
                  भेजी गई मात्रा: {receiveModalTransfer.dispatchedQty} पीस
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  1. चालान पर लिखा 4-अंकीय रिसीविंग PIN दर्ज करें:
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder={`4-अंक PIN (चालान PIN: ${receiveModalTransfer.receivingPin})`}
                  className="w-full px-3 py-2.5 bg-amber-50 border-2 border-amber-400 rounded-xl font-mono font-black text-center text-lg tracking-widest text-slate-900"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    2. सही प्राप्त पीस (0–{receiveModalTransfer.dispatchedQty}):
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={receiveModalTransfer.dispatchedQty}
                    value={receivedQtyInput}
                    onChange={(e) => setReceivedQtyInput(Number(e.target.value))}
                    className="w-full px-3 py-2.5 bg-white border-2 border-emerald-400 rounded-xl font-mono font-black text-base text-slate-900"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    3. नया रैक / शेल्फ लोकेशन:
                  </label>
                  <input
                    type="text"
                    value={rackInput}
                    onChange={(e) => setRackInput(e.target.value)}
                    placeholder="Rack B-2"
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold text-slate-900"
                  />
                </div>
              </div>

              {/* Automatic Shortage / Damage Reason field if received < dispatched */}
              {receivedQtyInput < receiveModalTransfer.dispatchedQty && (
                <div className="p-3 bg-rose-50 border-2 border-rose-300 rounded-2xl space-y-2">
                  <div className="font-black text-rose-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>
                      ⚠️ शॉर्टेज अलर्ट:{' '}
                      {receiveModalTransfer.dispatchedQty - receivedQtyInput} पीस कम हैं!
                    </span>
                  </div>
                  <p className="text-[11px] text-rose-800">
                    {receivedQtyInput} पीस स्टॉक में जुड़ेंगे और बाकी{' '}
                    {receiveModalTransfer.dispatchedQty - receivedQtyInput} पीस का अलर्ट सीधे मास्टर एडमिन को भेजा जाएगा।
                  </p>
                  <input
                    type="text"
                    value={shortageReasonInput}
                    onChange={(e) => setShortageReasonInput(e.target.value)}
                    placeholder="कम / डैमेज होने का कारण लिखें (जैसे 2 बॉक्स रास्ते में फट गए)"
                    className="w-full px-3 py-2 bg-white border border-rose-400 rounded-xl text-slate-900 font-semibold"
                    required
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReceiveModalTransfer(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-black rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <PackageCheck className="w-4 h-4" />
                  <span>कन्फर्म करें व +{receivedQtyInput} लाइव जोड़ें</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE INTER-WAREHOUSE STOCK TRANSFER CHALLAN MODAL */}
      {printChallan && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-6">
            <div className="no-print-challan bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2 font-black text-sm">
                <Boxes className="w-4 h-4 text-amber-300" />
                <span>स्टॉक ट्रांसफर चालान ({printChallan.challanId})</span>
              </div>
              <button
                type="button"
                onClick={() => setPrintChallan(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div id="dashly-stock-transfer-challan-print" className="p-6 space-y-4 text-xs">
              <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between">
                <div>
                  <div className="text-base font-black text-slate-950">
                    DASHLY SUPER MALL
                  </div>
                  <div className="text-[11px] font-bold text-slate-600">
                    www.dashlysupermall.com · Inter-Warehouse Stock Transfer Challan
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-black text-sm text-slate-950">
                    {printChallan.challanId}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {new Date(printChallan.dispatchedAt).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    प्रेषक वेयरहाउस (From)
                  </div>
                  <div className="font-black text-sm text-slate-950">
                    {hubLabel(printChallan.sourceBranchId)} ({printChallan.sourceBranchId})
                  </div>
                  <div className="text-[10px] text-slate-600">
                    रवानाकर्ता: {printChallan.dispatchedByName}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    प्राप्तकर्ता वेयरहाउस (To)
                  </div>
                  <div className="font-black text-sm text-emerald-900">
                    {hubLabel(printChallan.destinationBranchId)} ({printChallan.destinationBranchId})
                  </div>
                  <div className="text-[10px] text-slate-600">
                    वैन/वाहन: {printChallan.vehicleOrCourier || 'Dashly Supply Van'}
                  </div>
                </div>
              </div>

              <table className="w-full border border-slate-300 text-left">
                <thead className="bg-slate-100 text-slate-700 font-bold text-[11px]">
                  <tr>
                    <th className="p-2 border-b border-slate-300">प्रोडक्ट का नाम</th>
                    <th className="p-2 border-b border-slate-300">बॉक्स # / बारकोड</th>
                    <th className="p-2 border-b border-slate-300 text-center">मात्रा</th>
                    <th className="p-2 border-b border-slate-300 text-right">कुल मूल्य</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-2 font-bold text-slate-900">{printChallan.productName}</td>
                    <td className="p-2 font-mono">
                      <strong>#{extractProductShortNumber(printChallan.barcode)}</strong>
                      <div className="text-[10px] text-slate-600">{printChallan.barcode}</div>
                    </td>
                    <td className="p-2 text-center font-mono font-black text-sm">
                      {printChallan.dispatchedQty} पीस
                    </td>
                    <td className="p-2 text-right font-mono font-bold">
                      ₹{(printChallan.dispatchedQty * printChallan.unitPrice).toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="p-3 bg-amber-50 border-2 border-slate-900 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold text-slate-700 uppercase">
                    गंतव्य वेयरहाउस रिसीविंग सुरक्षा PIN
                  </div>
                  <div className="text-[10px] text-slate-600">
                    माल गिनने के बाद यह PIN डालकर ऑटो-लिस्ट करें
                  </div>
                </div>
                <div className="font-mono font-black text-2xl tracking-widest text-slate-950">
                  {printChallan.receivingPin}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-8 text-center text-[10px] text-slate-600">
                <div className="border-t border-slate-400 pt-1">भेजने वाले के हस्ताक्षर</div>
                <div className="border-t border-slate-400 pt-1">ड्राइवर के हस्ताक्षर</div>
                <div className="border-t border-slate-400 pt-1">प्राप्तकर्ता वेयरहाउस सील</div>
              </div>
            </div>

            <div className="no-print-challan p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPrintChallan(null)}
                className="px-4 py-2 bg-white border border-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                बंद करें
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-amber-300 font-black rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>🖨️ चालान प्रिंट करें</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
