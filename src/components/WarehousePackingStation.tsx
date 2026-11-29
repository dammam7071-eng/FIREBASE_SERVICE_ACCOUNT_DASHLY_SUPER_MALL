import React, { useState } from 'react';
import {
  Boxes,
  Barcode,
  Scan,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  Headphones,
  Printer,
  Package,
  Layers,
  MapPin,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Zap,
  X,
  QrCode,
  Monitor,
  Radio,
  RotateCcw,
} from 'lucide-react';
import { Order, RouteCluster } from '../types';
import { MallStore } from '../services/store';
import { ThermalParcelSticker } from './ThermalParcelSticker';
import { TableBDispatchKiosk } from './TableBDispatchKiosk';
import { ReturnRadarSlaPanel } from './ReturnRadarSlaPanel';
import { extractShortCode, maskOrderNumber, maskParcelBarcode } from '../utils/parcelLabel';
import { extractProductShortNumber } from '../utils/code128Barcode';

interface WarehousePackingStationProps {
  orders: Order[];
  selectedBranchId: string;
  onViewInvoice?: (order: Order) => void;
}

export const WarehousePackingStation: React.FC<WarehousePackingStationProps> = ({
  orders,
  selectedBranchId,
  onViewInvoice,
}) => {
  const storeState = MallStore.getState();
  const clusters = storeState.routeClusters.filter((c) => c.branchId === selectedBranchId);

  // Packing Boy States
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [isPackingStarted, setIsPackingStarted] = useState(false);
  const [isMasterBarcodeScanned, setIsMasterBarcodeScanned] = useState(false);
  const [laserBarcodeInput, setLaserBarcodeInput] = useState('');
  const [packingScanFeedback, setPackingScanFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Table A & Table B States
  const [selectedBinA, setSelectedBinA] = useState<string>('A1');
  const [selectedBinB, setSelectedBinB] = useState<string>('B2');
  const [sortingNotification, setSortingNotification] = useState<string | null>(null);
  const [showPrintBinsModal, setShowPrintBinsModal] = useState(false);
  const [showTableBKiosk, setShowTableBKiosk] = useState(false);
  const [printStickerOrder, setPrintStickerOrder] = useState<Order | null>(null);

  // Filter orders needing packing or sorting in this branch
  const branchOrders = orders.filter((o) => o.branchId === selectedBranchId);
  const activeOrder = branchOrders.find((o) => o.orderId === selectedOrderId);

  // Table A bins (A1 to A10)
  const TABLE_A_BINS = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10'];
  // Table B bins (B1 to B10)
  const TABLE_B_BINS = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10'];

  // Orders currently sitting on Table A
  const ordersOnTableA = branchOrders.filter((o) => o.tableABin);

  // Live Auto Route-Return Radar preview for parcels currently on Table A (3 KM corridor, max 2 returns)
  const previewClusterOrderIds = ordersOnTableA.map((o) => o.orderId).slice(0, 3);
  const previewNearbyReturns = MallStore.findNearbyPendingReturnsForOrders(
    previewClusterOrderIds,
    selectedBranchId,
    3,
    2
  );
  const branchRadarSummary = MallStore.getBranchReturnRadarSummary(selectedBranchId);

  // Start Packing Flow for an Order
  const handleStartPacking = (orderId: string) => {
    setSelectedOrderId(orderId);
    setIsPackingStarted(true);
    setIsMasterBarcodeScanned(false);
    setLaserBarcodeInput('');
    setPackingScanFeedback(null);
    MallStore.startOrderPacking(orderId);
  };

  // Packing Boy scans Master Barcode from screen
  const handleScanMasterBarcode = () => {
    setIsMasterBarcodeScanned(true);
    setPackingScanFeedback({
      type: 'success',
      message: 'मास्टर बारकोड सत्यापित! अब शेल्फ पर जाकर प्रत्येक सामान का लेज़र बारकोड स्कैन करें।',
    });
  };

  // Laser scanner simulation for item barcode
  const handleLaserScanItem = (barcodeToScan?: string) => {
    const code = barcodeToScan || laserBarcodeInput;
    if (!selectedOrderId || !code.trim()) return;

    const res = MallStore.scanPackingItem(selectedOrderId, code.trim());
    if (res.success) {
      setPackingScanFeedback({
        type: 'success',
        message: `सत्यापित: ${res.itemName} (${res.scannedCount}/${res.targetCount} Pcs)${
          res.isAllItemsComplete ? ' — 🎉 सभी आइटम पूरे हुए!' : ''
        }`,
      });
      setLaserBarcodeInput('');
    } else {
      setPackingScanFeedback({
        type: 'error',
        message: res.error || 'स्कैन त्रुटि!',
      });
    }
  };

  // Complete packing & place into Table A bin
  const handleAssignToTableA = () => {
    if (!selectedOrderId || !selectedBinA) return;
    const res = MallStore.completePackingAndAssignBinA(selectedOrderId, selectedBinA);
    if (res.success) {
      setSortingNotification(
        `पार्सल ${res.parcelBarcode} बॉक्स ${selectedBinA} में रख दिया गया है। रूट क्लस्टरिंग सक्रिय!`
      );
      setIsPackingStarted(false);
      setSelectedOrderId(null);
      setIsMasterBarcodeScanned(false);
      setTimeout(() => setSortingNotification(null), 5000);
    }
  };

  // Cluster & Move from Table A to Table B (Up to 3 orders max + Auto-Attach up to 2 nearby returns)
  const handleClusterAndMoveToTableB = (orderIdsToMove: string[], binB: string, areaName: string) => {
    const res = MallStore.moveClusterToBinB(orderIdsToMove, binB, areaName);
    if (res.success) {
      const attachedCount = res.attachedReturns?.length || 0;
      const returnSuffix =
        attachedCount > 0
          ? ` साथ ही इसी रूट के ${attachedCount} रिटर्न पार्सल (${res.attachedReturns!
              .map((r) => r.returnId)
              .join(', ')}) अंत के लिए ऑटो जुड़ गए हैं!`
          : '';
      setSortingNotification(
        `✅ हेडसेट आदेश निष्पादित! पार्सल बॉक्स ${binB} में ट्रांसफर हो चुके हैं।${returnSuffix} राइडर पिकअप हेतु तैयार!`
      );
      setTimeout(() => setSortingNotification(null), 6000);
    } else if (res.error) {
      setSortingNotification(`⚠️ ${res.error}`);
      setTimeout(() => setSortingNotification(null), 5000);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Top Banner Notice */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 border border-blue-800">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300">
            <Zap className="w-4 h-4 text-amber-400" />
            <span>वेयरहाउस ऑटोमेशन व डिस्पैच हब · {selectedBranchId}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            पैकिंग बॉय लेज़र स्टेशन & टेबल A ➔ B रूट सॉर्टिंग
          </h2>
          <p className="text-xs text-blue-200/90 max-w-2xl leading-relaxed">
            1. स्क्रीन पर मास्टर बारकोड ➔ 2. शेल्फ पर प्रति पीस लेज़र सत्यापन (गलती निवारण) ➔ 3. टेबल A (A1-A10) ➔ 4. स्मार्ट रूट क्लस्टरिंग (अधिकतम 3 पार्सल) ➔ 5. टेबल B (B1-B10) राइडर डिस्पैच।
          </p>
        </div>

        {/* Live Metrics */}
        <div className="flex items-center gap-3">
          <div className="bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-2.5 rounded-2xl text-center">
            <div className="text-[10px] text-blue-200 uppercase font-semibold">टेबल A पार्सल</div>
            <div className="text-xl font-black font-mono text-amber-300">{ordersOnTableA.length}</div>
          </div>
          <div className="bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-2.5 rounded-2xl text-center">
            <div className="text-[10px] text-blue-200 uppercase font-semibold">टेबल B क्लस्टर</div>
            <div className="text-xl font-black font-mono text-emerald-300">{clusters.length}</div>
          </div>
          <div
            className={`backdrop-blur-sm border px-4 py-2.5 rounded-2xl text-center ${
              branchRadarSummary.redEmergencyCount > 0
                ? 'bg-rose-500/25 border-rose-400/50'
                : 'bg-white/10 border-white/15'
            }`}
          >
            <div className="text-[10px] text-blue-100 uppercase font-semibold">रूट रिटर्न रडार</div>
            <div className="text-xl font-black font-mono text-rose-200">
              {branchRadarSummary.pendingUnassigned.length}
              {branchRadarSummary.redEmergencyCount > 0 && (
                <span className="text-[10px] ml-1 text-rose-300">🔴</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Global Action Notification */}
      {sortingNotification && (
        <div className="bg-emerald-50 border-2 border-emerald-400 text-emerald-950 p-4 rounded-2xl flex items-center justify-between shadow-sm animate-in fade-in">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <p className="text-xs sm:text-sm font-bold">{sortingNotification}</p>
          </div>
          <button
            onClick={() => setSortingNotification(null)}
            className="text-xs font-bold text-emerald-800 hover:text-emerald-950 px-2 py-1"
          >
            बंद करें
          </button>
        </div>
      )}

      {/* STEP 1: PACKING BOY LASER STATION */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center font-black">
              1
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">
                चरण 1: पैकिंग बॉय स्टेशन (आइटम पीस-काउंट व लेज़र सत्यापन)
              </h3>
              <p className="text-xs text-slate-500">
                मास्टर बारकोड स्कैन करें और रैक/शेल्फ पर लेज़र स्कैनर से प्रत्येक पीस की जांच करें
              </p>
            </div>
          </div>

          {activeOrder && (
            <span className="text-xs font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-xl">
              सक्रिय ऑर्डर: {activeOrder.orderId}
            </span>
          )}
        </div>

        {/* Order Selection if not started */}
        {!isPackingStarted ? (
          <div>
            <div className="text-xs font-bold text-slate-600 mb-3 uppercase tracking-wider">
              पैकिंग हेतु उपलब्ध ऑर्डर सूची (Select Order to Start Packing):
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {branchOrders
                .filter((o) => !o.isPackingComplete && !o.tableABin)
                .map((ord) => (
                  <div
                    key={ord.orderId}
                    className="p-4 rounded-2xl border border-slate-200 hover:border-blue-400 bg-slate-50/60 flex flex-col justify-between gap-3 transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-black text-slate-900 text-sm">
                          {ord.orderId}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          {ord.items.reduce((acc, it) => acc + it.quantity, 0)} Items
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 font-semibold mt-1">
                        ग्राहक: {ord.customer.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{ord.customer.address}</div>
                      <div className="text-[11px] text-blue-700 font-mono mt-1 font-semibold">
                        मास्टर बारकोड: {ord.riderWorkflow.parcelBarcode}
                      </div>
                    </div>

                    <button
                      onClick={() => handleStartPacking(ord.orderId)}
                      className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                    >
                      <Scan className="w-3.5 h-3.5" />
                      <span>पैकिंग शुरू करें (Start Packing)</span>
                    </button>
                  </div>
                ))}
              {branchOrders.filter((o) => !o.isPackingComplete && !o.tableABin).length === 0 && (
                <div className="col-span-3 py-8 text-center text-slate-400 text-xs">
                  सभी वर्तमान ऑर्डर्स की पैकिंग पूरी हो चुकी है या टेबल A/B में रखे हैं।
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ACTIVE PACKING WORKFLOW */
          activeOrder && (
            <div className="space-y-6">
              {/* Screen Master Barcode Presentation */}
              <div className="bg-gradient-to-br from-slate-900 to-blue-950 text-white p-6 rounded-2xl border border-blue-900 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] text-blue-300 font-bold uppercase tracking-wider">
                      स्क्रीन पर मुख्य पार्सल बारकोड (Master Barcode on Screen)
                    </div>
                    <div className="text-3xl font-black font-mono tracking-widest text-amber-400 mt-1">
                      {activeOrder.riderWorkflow.parcelBarcode}
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      ऑर्डर: <span className="font-mono font-bold">{activeOrder.orderId}</span> · ग्राहक:{' '}
                      <span className="font-semibold">{activeOrder.customer.name}</span>
                    </p>
                  </div>

                  {!isMasterBarcodeScanned ? (
                    <button
                      onClick={handleScanMasterBarcode}
                      className="px-5 py-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 animate-bounce"
                    >
                      <Scan className="w-4 h-4" />
                      <span>लेज़र से मास्टर बारकोड स्कैन करें (Confirm Screen Barcode)</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/20 border border-emerald-400/40 rounded-xl text-emerald-300 text-xs font-bold">
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                      <span>मास्टर बारकोड सत्यापित</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Feedback Alert */}
              {packingScanFeedback && (
                <div
                  className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
                    packingScanFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-rose-50 border-rose-300 text-rose-900 animate-shake'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {packingScanFeedback.type === 'success' ? (
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                    )}
                    <span>{packingScanFeedback.message}</span>
                  </div>
                  <button
                    onClick={() => setPackingScanFeedback(null)}
                    className="text-[10px] underline"
                  >
                    हटाएं
                  </button>
                </div>
              )}

              {/* Item Laser Scanning Checklist */}
              {isMasterBarcodeScanned && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <Barcode className="w-4 h-4 text-blue-600" />
                      <span>शेल्फ आइटम लेज़र स्कैन सूची (Piece Count & Barcode Match):</span>
                    </h4>

                    {/* Manual or handheld laser input */}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="लेज़र बारकोड (उदा. BC-115)..."
                        value={laserBarcodeInput}
                        onChange={(e) => setLaserBarcodeInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleLaserScanItem()}
                        className="px-3 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none w-44"
                      />
                      <button
                        onClick={() => handleLaserScanItem()}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition-colors"
                      >
                        स्कैन
                      </button>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
                    {activeOrder.items.map((item) => {
                      const scannedCount = activeOrder.packedItemScans?.[item.productId] || 0;
                      const isComplete = scannedCount >= item.quantity;
                      const matchedProd = storeState.products.find(
                        (p) => p.productId === item.productId || p.barcode === item.barcode
                      );
                      const shortNo = extractProductShortNumber(item.barcode);
                      const shelfRack = matchedProd?.shelfRack;

                      return (
                        <div
                          key={item.productId}
                          className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                            isComplete ? 'bg-emerald-50/50' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            {/* Giant Visual Short Number Badge for Packing Boy (Check number first, then laser scan!) */}
                            <div className="px-2.5 py-1.5 bg-amber-300 border-2 border-slate-900 rounded-xl text-center shrink-0 shadow-2xs">
                              <div className="text-[9px] font-black uppercase text-slate-800 leading-none">
                                बॉक्स नं.
                              </div>
                              <div className="text-lg font-black font-mono text-slate-950 leading-tight">
                                #{shortNo}
                              </div>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-900 text-sm">{item.name}</span>
                                {shelfRack && (
                                  <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded bg-slate-900 text-white">
                                    📍 {shelfRack}
                                  </span>
                                )}
                                {isComplete && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                    ✓ पूर्ण (Verified)
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 flex items-center gap-2.5 flex-wrap">
                                <span>
                                  बारकोड:{' '}
                                  <span className="font-mono font-bold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                    {item.barcode}
                                  </span>
                                </span>
                                <span>·</span>
                                <span>प्रति पीस मूल्य: ₹{item.price}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 self-end sm:self-auto">
                            {/* Piece counter display */}
                            <div className="text-right">
                              <div
                                className={`text-base font-black font-mono ${
                                  isComplete ? 'text-emerald-700' : 'text-amber-600'
                                }`}
                              >
                                {scannedCount} / {item.quantity} Pcs
                              </div>
                              <div className="text-[10px] text-slate-400">सत्यापित पीस</div>
                            </div>

                            {/* Laser Scan Button simulation */}
                            {!isComplete ? (
                              <button
                                onClick={() => handleLaserScanItem(item.barcode)}
                                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-2xs"
                              >
                                <Scan className="w-3.5 h-3.5" />
                                <span>लेज़र स्कैन (1 Pc)</span>
                              </button>
                            ) : (
                              <div className="p-1.5 bg-emerald-100 text-emerald-700 rounded-lg">
                                <CheckCircle className="w-5 h-5" />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Wrong item test button to showcase error handling */}
                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                    <span>डेमो त्रुटि जांच (Mismatch Test):</span>
                    <button
                      onClick={() => handleLaserScanItem('BC-WRONG-999')}
                      className="text-rose-600 hover:text-rose-700 font-bold underline"
                    >
                      गलत बारकोड स्कैन करके त्रुटि देखें (Scan Wrong Item)
                    </button>
                  </div>

                  {/* ALL ITEMS COMPLETE - SEAL PARCEL & ASSIGN TO TABLE A */}
                  {activeOrder.items.every(
                    (it) => (activeOrder.packedItemScans?.[it.productId] || 0) >= it.quantity
                  ) && (
                    <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 space-y-4 animate-in fade-in">
                      <div className="flex items-start gap-3">
                        <CheckCircle className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <h4 className="text-sm font-black text-emerald-950">
                            🎉 सभी आइटम व पीस सत्यापित! पार्सल सील करें।
                          </h4>
                          <p className="text-xs text-emerald-800 mt-0.5">
                            पार्सल बारकोड (<span className="font-mono font-bold">{maskParcelBarcode(activeOrder.riderWorkflow.parcelBarcode)}</span>) · शॉर्ट कोड: <span className="font-mono font-black bg-amber-300 text-slate-950 px-2 py-0.5 rounded-lg border border-amber-400">#{extractShortCode(activeOrder.riderWorkflow.parcelBarcode, activeOrder.orderId)}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setPrintStickerOrder(activeOrder)}
                          className="px-4 py-2 bg-slate-950 hover:bg-slate-900 text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-sm transition-all transform active:scale-95"
                        >
                          <Printer className="w-3.5 h-3.5 text-amber-400" />
                          <span>थर्मल स्टीकर प्रिंट करें (Print Sticker #{extractShortCode(activeOrder.riderWorkflow.parcelBarcode, activeOrder.orderId)})</span>
                        </button>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2 border-t border-emerald-200">
                        <label className="text-xs font-bold text-emerald-950 whitespace-nowrap">
                          टेबल A (A1 से A10) बॉक्स चुनें:
                        </label>
                        <select
                          value={selectedBinA}
                          onChange={(e) => setSelectedBinA(e.target.value)}
                          className="px-3 py-2 text-xs font-mono font-bold border border-emerald-300 rounded-xl bg-white focus:outline-none"
                        >
                          {TABLE_A_BINS.map((bin) => {
                            const occupied = ordersOnTableA.some((o) => o.tableABin === bin);
                            return (
                              <option key={bin} value={bin} disabled={occupied}>
                                बॉक्स {bin} {occupied ? '(भरा हुआ)' : '(खाली)'}
                              </option>
                            );
                          })}
                        </select>

                        <button
                          onClick={handleAssignToTableA}
                          className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all"
                        >
                          <Boxes className="w-4 h-4" />
                          <span>टेबल A ({selectedBinA}) में रखें व क्लस्टरिंग शुरू करें</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        )}
      </div>

      {/* ONE-TIME BIN BARCODE PRINT ACTION BANNER */}
      <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-teal-950 text-white rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm border border-indigo-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <Barcode className="w-4 h-4" />
            <span>वेयरहाउस भौतिक क्रेट स्टिकर गाइड (Physical Bins Setup)</span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-white">
            टेबल A (A1-A10) व टेबल B (B1-B10) स्थायी बारकोड स्टिकर्स
          </h3>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            📌 <strong>नियम:</strong> यह स्टिकर रोज़-रोज़ नहीं बदलने होते! यह केवल <strong>एक बार (ONE-TIME)</strong> प्रिंट करके प्लास्टिक क्रेट/बास्केट पर चिपकाने हैं। रोज़ केवल पार्सल का शिपिंग लेबल बदलता है।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowTableBKiosk(true)}
            className="px-5 py-3 bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition-all transform active:scale-95 shrink-0 whitespace-nowrap"
          >
            <QrCode className="w-4 h-4 text-slate-950" />
            <span>🖥️ टेबल-B डिस्प्ले (अलग स्क्रीन/टैबलेट खोलें)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPrintBinsModal(true)}
            className="px-5 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all transform active:scale-95 shrink-0 whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-slate-900" />
            <span>स्टिकर्स शीट प्रिंट करें (Print 20 Bins)</span>
          </button>
        </div>
      </div>

      {/* STEP 2: TABLE A (A1-A10) HOLDING & ROUTE CLUSTERING ENGINE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Table A (A1 to A10) Visual Grid */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Boxes className="w-5 h-5 text-indigo-600" />
              <h3 className="text-base font-black text-slate-900">टेबल A: पार्सल होल्डिंग (A1 से A10)</h3>
            </div>
            <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full">
              {ordersOnTableA.length} बॉक्स भरे
            </span>
          </div>

          <p className="text-xs text-slate-500">
            पैकिंग के तुरंत बाद पार्सल टेबल A में रखे जाते हैं। सिस्टम आसपास के रूट को स्कैन करता है:
          </p>

          <div className="grid grid-cols-5 gap-2.5">
            {TABLE_A_BINS.map((bin) => {
              const orderInBin = ordersOnTableA.find((o) => o.tableABin === bin);
              return (
                <div
                  key={bin}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    orderInBin
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-950 shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  <div className="font-mono font-black text-xs">{bin}</div>
                  {orderInBin ? (
                    <div className="mt-1 space-y-0.5">
                      <div className="text-[10px] font-bold text-indigo-800 truncate">
                        {orderInBin.customer.name.split(' ')[0]}
                      </div>
                      <div className="text-[9px] font-mono text-indigo-600 truncate">
                        {orderInBin.riderWorkflow.parcelBarcode}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 mt-2">खाली</div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Smart Route Clustering Suggestion + Live Auto Route-Return Radar */}
          {ordersOnTableA.length > 0 && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                  <Headphones className="w-4 h-4 text-amber-600" />
                  <span>हेडसेट निर्देश (Sorting Boy Audio/Screen Guidance):</span>
                </div>
                <select
                  value={selectedBinB}
                  onChange={(e) => setSelectedBinB(e.target.value)}
                  className="px-2.5 py-1 text-[11px] font-mono font-black bg-white border border-amber-300 rounded-lg text-amber-950 focus:outline-none"
                >
                  {TABLE_B_BINS.map((b) => (
                    <option key={b} value={b}>
                      टेबल B बॉक्स {b}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                📢 "सॉर्टिंग बॉय कृपया ध्यान दें: टेबल A से पार्सल{' '}
                <span className="font-mono font-bold">
                  {ordersOnTableA.slice(0, 3).map((o) => `${o.tableABin} (${o.customer.name})`).join(', ')}
                </span>{' '}
                को उठाएं और <strong>टेबल B के बॉक्स {selectedBinB}</strong> में रखें (अधिकतम 3 डिलीवरी पार्सल)!"
              </p>

              {/* LIVE AUTO ROUTE-RETURN RADAR PREVIEW */}
              {previewNearbyReturns.length > 0 ? (
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-black text-indigo-900">
                    <Radio className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                    <span>
                      📡 ऑटो रूट-रिटर्न रडार: इस रूट के 3 KM दायरे में {previewNearbyReturns.length} रिटर्न पार्सल मिले!
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {previewNearbyReturns.map((m) => (
                      <div
                        key={m.returnOrder.returnId}
                        className="bg-white px-2.5 py-1.5 rounded-lg border border-indigo-200/80 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="truncate">
                          <span className="font-mono font-black text-indigo-800">
                            {m.returnOrder.returnId}
                          </span>{' '}
                          <span className="font-bold text-slate-800">
                            · {m.returnOrder.customerName}
                          </span>{' '}
                          <span className="text-slate-500">({m.nearestDistanceKm} KM दूर)</span>
                        </div>
                        <span className="text-[10px] font-bold shrink-0">{m.sla.badgeText}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10.5px] text-indigo-800 font-semibold">
                    ✓ टेबल B में ट्रांसफर करते ही ये रिटर्न राइडर के अंत में (डिलीवरी खत्म होने के बाद) ऑटो जुड़ जाएंगे।
                  </p>
                </div>
              ) : (
                <div className="bg-white/70 border border-amber-200/70 rounded-xl px-3 py-2 text-[11px] text-slate-600 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>ऑटो रूट-रिटर्न रडार सक्रिय: इस रूट के 3 KM आसपास अभी कोई लंबित रिटर्न नहीं है।</span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() =>
                    handleClusterAndMoveToTableB(
                      previewClusterOrderIds,
                      selectedBinB,
                      'Civil Lines & Collectorate Route'
                    )
                  }
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>
                    टेबल B ({selectedBinB}) में ट्रांसफर करें ({previewClusterOrderIds.length} डिलीवरी
                    {previewNearbyReturns.length > 0 ? ` + ${previewNearbyReturns.length} ऑटो रिटर्न` : ''})
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* STEP 3: TABLE B (B1-B10) DISPATCH BINS & ROUTE CLUSTERS */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-black text-slate-900">
                टेबल B: राइडर डिस्पैच बॉक्स (B1 से B10)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowTableBKiosk(true)}
                className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-emerald-300 font-bold text-xs rounded-xl border border-emerald-500/40 shadow-xs flex items-center gap-1.5 transition-all"
              >
                <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                <span>🖥️ लाइव क्योस्क QR</span>
              </button>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                राइडर पिकअप हब
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            प्रत्येक बॉक्स में अधिकतम 3 पार्सल एक ही रूट के होते हैं। राइडर बॉक्स B2 स्कैन करके ट्रिप शुरू करेगा:
          </p>

          <div className="grid grid-cols-5 gap-2.5">
            {TABLE_B_BINS.map((bin) => {
              const clusterInBin = clusters.find((c) => c.tableBBin === bin);
              const linkedReturnsCount = clusterInBin
                ? storeState.returnOrders.filter(
                    (r) =>
                      r.clusterId === clusterInBin.clusterId ||
                      clusterInBin.attachedReturnIds?.includes(r.returnId)
                  ).length
                : 0;
              return (
                <div
                  key={bin}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    clusterInBin
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  <div className="font-mono font-black text-xs">{bin}</div>
                  {clusterInBin ? (
                    <div className="mt-1 space-y-0.5">
                      <div className="text-[10px] font-bold text-emerald-800">
                        {clusterInBin.orderIds.length} पार्सल
                      </div>
                      {linkedReturnsCount > 0 ? (
                        <div className="text-[9px] font-black text-indigo-700 bg-indigo-100 rounded px-1 py-0.2">
                          +{linkedReturnsCount} रिटर्न
                        </div>
                      ) : (
                        <div className="text-[9px] text-emerald-700 font-semibold truncate">
                          {clusterInBin.status}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 mt-2">खाली</div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Active Route Clusters in Table B */}
          <div className="space-y-3 pt-2">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              तैयार क्लस्टर्स (Ready for Rider Pickup):
            </div>
            {clusters.map((cluster) => {
              const clusterReturns = storeState.returnOrders.filter(
                (r) =>
                  r.clusterId === cluster.clusterId ||
                  cluster.attachedReturnIds?.includes(r.returnId)
              );
              return (
                <div
                  key={cluster.clusterId}
                  className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 space-y-3"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-emerald-700 text-white font-mono font-black text-xs">
                        बॉक्स {cluster.tableBBin}
                      </span>
                      <span className="font-bold text-slate-900 text-xs">{cluster.routeAreaName}</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900">
                        {cluster.orderIds.length} / 3 पार्सल (A ➔ B ➔ C)
                      </span>
                      {clusterReturns.length > 0 && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                          🔄 +{clusterReturns.length} रूट रिटर्न (अंत में)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    {cluster.orderIds.map((ordId, idx) => {
                      const ord = orders.find((o) => o.orderId === ordId);
                      const label = ['Order A', 'Order B', 'Order C'][idx] || `Order ${idx + 1}`;
                      return (
                        <div
                          key={ordId}
                          className="flex items-center justify-between bg-white px-3 py-1.5 rounded-xl border border-emerald-200/80"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-indigo-700 font-mono text-[11px]">{label}:</span>
                            <span className="font-mono text-slate-800 text-[11px]">{ordId}</span>
                            <span className="text-slate-500 text-[11px]">· {ord?.customer.name}</span>
                          </div>
                          <span className="font-mono font-bold text-[11px] text-blue-700">
                            {ord?.riderWorkflow.parcelBarcode}
                          </span>
                        </div>
                      );
                    })}

                    {/* Auto-Attached Return Pickups at End of Route */}
                    {clusterReturns.map((ret, rIdx) => (
                      <div
                        key={ret.returnId}
                        className="flex items-center justify-between bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-200"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <RotateCcw className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="font-black text-indigo-900 font-mono text-[11px]">
                            रिटर्न {rIdx === 0 ? 'D' : 'E'} (अंत में):
                          </span>
                          <span className="font-mono text-indigo-800 text-[11px]">{ret.returnId}</span>
                          <span className="text-slate-600 text-[11px] truncate">
                            · {ret.customerName}
                            {typeof ret.matchedDistanceKm === 'number'
                              ? ` (${ret.matchedDistanceKm} KM)`
                              : ''}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-[10px] text-indigo-700 shrink-0">
                          {ret.itemBarcode}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 24x7 LIVE AUTO ROUTE-RETURN RADAR & 7-DAY SLA SAFETY NET */}
      <ReturnRadarSlaPanel selectedBranchId={selectedBranchId} />

      {/* MODAL: PRINT BIN BARCODES SHEET (A1-A10 & B1-B10) */}
      {showPrintBinsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-3xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-black">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    टेबल A व B स्थायी बारकोड स्टिकर्स शीट (One-Time Print)
                  </h3>
                  <p className="text-xs text-slate-500">
                    ये 20 स्टिकर्स वेयरहाउस के प्लास्टिक क्रेट्स पर एक बार चिपकाए जाते हैं। रोज़ प्रिंट करने की जरूरत नहीं है।
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPrintBinsModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Instruction Banner */}
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold">वेयरहाउस नियम:</span>
                <p className="leading-relaxed">
                  इस शीट को किसी भी सामान्य या थर्मल प्रिंटर से प्रिंट करें। कैंची से 20 चौकोर स्टिकर काटकर टेबल A के 10 बास्केट्स (A1 से A10) और टेबल B के 10 बास्केट्स (B1 से B10) पर चिपका दें। पैकिंग बॉय और राइडर रोज़ इन्हीं को स्कैन करेंगे।
                </p>
              </div>
            </div>

            {/* SECTION 1: TABLE A (A1 to A10) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Boxes className="w-4 h-4 text-indigo-600" />
                  <span>टेबल A: पार्सल होल्डिंग स्टिकर्स (A1 से A10)</span>
                </span>
                <span className="text-indigo-600 font-mono text-[11px]">10 क्रेट्स</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {TABLE_A_BINS.map((bin) => (
                  <div
                    key={`print-${bin}`}
                    className="p-3 bg-white border-2 border-dashed border-indigo-300 rounded-xl text-center space-y-1 shadow-2xs font-mono"
                  >
                    <div className="text-[10px] text-slate-400 font-bold uppercase">टेबल A बॉक्स</div>
                    <div className="text-xl font-black text-indigo-900">{bin}</div>
                    <div className="text-base tracking-widest text-slate-800 select-all font-mono font-bold">
                      ||| | || ||| |
                    </div>
                    <div className="text-[9px] text-slate-500 font-bold">BIN-TABLE-{bin}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* SECTION 2: TABLE B (B1 to B10) */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  <span>टेबल B: राइडर डिस्पैच स्टिकर्स (B1 से B10)</span>
                </span>
                <span className="text-emerald-600 font-mono text-[11px]">10 रूट बॉक्सेस</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {TABLE_B_BINS.map((bin) => (
                  <div
                    key={`print-${bin}`}
                    className="p-3 bg-white border-2 border-dashed border-emerald-300 rounded-xl text-center space-y-1 shadow-2xs font-mono"
                  >
                    <div className="text-[10px] text-slate-400 font-bold uppercase">टेबल B बॉक्स</div>
                    <div className="text-xl font-black text-emerald-900">{bin}</div>
                    <div className="text-base tracking-widest text-slate-800 select-all font-mono font-bold">
                      ||| || | | |||
                    </div>
                    <div className="text-[9px] text-slate-500 font-bold">BIN-TABLE-{bin}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.print();
                  }
                }}
                className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm"
              >
                <Printer className="w-4 h-4" />
                <span>प्रिंट करें (Print All 20 Bin Stickers)</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPrintBinsModal(false)}
                className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Thermal Parcel Sticker (Exact photo layout) */}
      {printStickerOrder && (
        <ThermalParcelSticker
          order={printStickerOrder}
          onClose={() => setPrintStickerOrder(null)}
        />
      )}

      {/* TABLE-B DEDICATED TABLET SCREEN / KIOSK DISPLAY (Wall Terminal Mode) */}
      {showTableBKiosk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-6xl max-h-[96vh] overflow-y-auto rounded-3xl shadow-2xl border border-slate-800">
            <TableBDispatchKiosk
              selectedBranchId={selectedBranchId}
              onClose={() => setShowTableBKiosk(false)}
              isStandalone={false}
            />
          </div>
        </div>
      )}
    </div>
  );
};
