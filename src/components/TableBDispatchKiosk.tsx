import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  Layers,
  QrCode,
  Scan,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  CheckCircle,
  Clock,
  Sparkles,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Zap,
  RefreshCw,
  X,
  Radio,
  Bike,
} from 'lucide-react';
import { Order, RouteCluster } from '../types';
import { MallStore, BRANCHES } from '../services/store';

interface TableBDispatchKioskProps {
  selectedBranchId?: string;
  isOpen?: boolean;
  onClose?: () => void;
  isStandalone?: boolean;
}

export const TableBDispatchKiosk: React.FC<TableBDispatchKioskProps> = ({
  selectedBranchId,
  isOpen = true,
  onClose,
  isStandalone = false,
}) => {
  if (!isOpen) return null;
  const storeState = MallStore.getState();
  const effectiveBranch = selectedBranchId || BRANCHES[0]?.id || 'Banswara';
  const clusters = storeState.routeClusters.filter((c) => c.branchId === effectiveBranch);
  const orders = storeState.orders.filter((o) => o.branchId === effectiveBranch);

  const TABLE_B_BINS = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10'];

  // Ready clusters waiting at Table B
  const readyClusters = clusters.filter((c) => c.status === 'ReadyAtBinB');

  // Currently focused bin (defaults to first ready cluster or B1)
  const [activeBin, setActiveBin] = useState<string>(
    readyClusters[0]?.tableBBin || 'B1'
  );

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [currentTime, setCurrentTime] = useState<string>('');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(true);
  const [scanSuccessBanner, setScanSuccessBanner] = useState<{
    bin: string;
    riderId: string;
    parcelCount: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Live Clock update
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('hi-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Selected cluster for the active bin
  const selectedCluster = clusters.find(
    (c) => c.tableBBin.toUpperCase() === activeBin.toUpperCase() && c.status === 'ReadyAtBinB'
  );
  const selectedClusterReturns = selectedCluster
    ? storeState.returnOrders.filter(
        (r) =>
          r.clusterId === selectedCluster.clusterId ||
          selectedCluster.attachedReturnIds?.includes(r.returnId)
      )
    : [];

  // If active bin becomes empty but another bin has ready parcel, auto-switch
  useEffect(() => {
    if (!selectedCluster && readyClusters.length > 0) {
      setActiveBin(readyClusters[0].tableBBin);
    }
  }, [readyClusters.length, selectedCluster]);

  // Audio Chime synthesizer via Web Audio API (Muted permanently per user preference)
  const playWarehouseChime = (type: 'handoff' | 'new_parcel') => {
    void type;
    return;
    if (!isSoundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (type === 'handoff') {
        // Success 2-tone pleasant handoff beep
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.26);
      } else {
        // Attention chime for newly placed parcel
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1); // A5
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.36);
      }
    } catch {
      // Audio fallback safe
    }
  };

  // Generate High-Contrast Live QR Code for the active Table-B Bin
  useEffect(() => {
    if (selectedCluster) {
      const payload = JSON.stringify({
        type: 'TABLE_B_CLUSTER_PICKUP',
        hub: selectedBranchId,
        tableBBin: selectedCluster.tableBBin,
        clusterId: selectedCluster.clusterId,
        orderIds: selectedCluster.orderIds,
        routeArea: selectedCluster.routeAreaName,
        timestamp: Date.now(),
      });

      QRCode.toDataURL(payload, {
        width: 340,
        margin: 1,
        color: {
          dark: '#022c22', // Deep emerald dark
          light: '#ffffff',
        },
        errorCorrectionLevel: 'H',
      })
        .then((url: string) => setQrDataUrl(url))
        .catch((err: Error) => console.error('Table-B QR error', err));
    } else {
      // If no cluster in this bin, generate QR with bin identifier for manual rider check
      const payload = JSON.stringify({
        type: 'TABLE_B_BIN_CHECK',
        hub: selectedBranchId,
        tableBBin: activeBin,
        timestamp: Date.now(),
      });

      QRCode.toDataURL(payload, {
        width: 340,
        margin: 1,
        color: {
          dark: '#1e293b',
          light: '#f8fafc',
        },
        errorCorrectionLevel: 'M',
      })
        .then((url: string) => setQrDataUrl(url))
        .catch((err: Error) => console.error('Bin QR error', err));
    }
  }, [selectedCluster, activeBin, selectedBranchId]);

  // Fullscreen toggle for wall-mounted tablet
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      if (containerRef.current?.requestFullscreen) {
        containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  };

  // Simulate Rider Scanning QR Code from Phone
  const handleSimulateRiderScan = () => {
    if (!selectedCluster) return;

    const assignedRider = 'RID-001 (मुकेश डामोर)';
    const res = MallStore.riderConfirmPickupCluster(selectedCluster.clusterId, 'RID-001');

    if (res.success) {
      playWarehouseChime('handoff');
      setScanSuccessBanner({
        bin: selectedCluster.tableBBin,
        riderId: assignedRider,
        parcelCount: selectedCluster.orderIds.length,
      });

      setTimeout(() => {
        setScanSuccessBanner(null);
        // Switch to next ready bin if available
        const remaining = clusters.filter(
          (c) => c.status === 'ReadyAtBinB' && c.clusterId !== selectedCluster.clusterId
        );
        if (remaining.length > 0) {
          setActiveBin(remaining[0].tableBBin);
        }
      }, 4000);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`bg-slate-950 text-white min-h-[600px] flex flex-col justify-between select-none ${
        isStandalone ? 'fixed inset-0 z-50 overflow-y-auto' : 'rounded-3xl border-2 border-emerald-500/40 shadow-2xl overflow-hidden'
      }`}
    >
      {/* KIOSK HEADER BAR */}
      <div className="bg-slate-900/90 border-b border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center font-black">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-black tracking-wider text-emerald-400 uppercase">
                टेबल-B लाइव डिस्पैच क्योस्क टर्मिनल
              </span>
              <span className="px-2 py-0.2 bg-emerald-950 text-emerald-400 border border-emerald-800/80 rounded-full font-mono text-[10px] font-bold">
                SCREEN SYNC: ON
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
              <span>{selectedBranchId} वेयरहाउस · राइडर हैंडऑफ काउंटर</span>
            </h2>
          </div>
        </div>

        {/* Live Clock & Action Controls */}
        <div className="flex items-center gap-2.5">
          <div className="px-3 py-1.5 bg-slate-800/80 border border-slate-700/80 rounded-xl font-mono font-bold text-xs text-amber-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>{currentTime || '11:00:00 AM'}</span>
          </div>

          <button
            type="button"
            onClick={() => setIsSoundEnabled(!isSoundEnabled)}
            className={`p-2 rounded-xl border transition-colors ${
              isSoundEnabled
                ? 'bg-slate-800 border-slate-700 text-emerald-400'
                : 'bg-slate-800/40 border-slate-700/40 text-slate-500'
            }`}
            title={isSoundEnabled ? 'ध्वनि चालू' : 'ध्वनि बंद'}
          >
            {isSoundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-xl transition-colors"
            title="टैबलेट फुल-स्क्रीन करें"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 bg-rose-950/60 hover:bg-rose-900 border border-rose-800 text-rose-300 rounded-xl transition-colors"
              title="क्योस्क बंद करें"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* SCAN CONFIRMATION BANNER */}
      {scanSuccessBanner && (
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4 flex items-center justify-between text-white shadow-xl animate-in slide-in-from-top duration-300">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white text-emerald-800 flex items-center justify-center font-black">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <div className="font-black text-sm sm:text-base">
                🎉 बॉक्स {scanSuccessBanner.bin} हैंडऑफ सफल! ({scanSuccessBanner.parcelCount} पार्सल)
              </div>
              <div className="text-xs text-emerald-100">
                राइडर: <strong>{scanSuccessBanner.riderId}</strong> ने पार्सल स्कैन कर लिए हैं। ट्रिप चालू!
              </div>
            </div>
          </div>
          <span className="font-mono text-xs bg-black/20 px-3 py-1 rounded-full font-bold">
            OUT FOR DELIVERY
          </span>
        </div>
      )}

      {/* MAIN KIOSK BODY: 2 COLUMN SPLIT */}
      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
        {/* LEFT COLUMN: 10 BINS STATUS SELECTOR (B1 TO B10) */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-400" />
                <span>टेबल-B डिस्पैच बॉक्स (B1 से B10)</span>
              </span>
              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full font-mono text-[10px] font-bold">
                {readyClusters.length} बॉक्स रेडी
              </span>
            </div>

            <p className="text-[11px] text-slate-400 mt-2 mb-3">
              टेबल-A से सॉर्टिंग होते ही बॉक्स का रंग हरा हो जाता है। किसी भी बॉक्स पर टैप करके उसका लाइव QR स्क्रीन पर लाएं:
            </p>

            {/* 10 Bins Grid (2 rows of 5) */}
            <div className="grid grid-cols-5 gap-2">
              {TABLE_B_BINS.map((bin) => {
                const cluster = clusters.find(
                  (c) => c.tableBBin.toUpperCase() === bin.toUpperCase() && c.status === 'ReadyAtBinB'
                );
                const isSelected = activeBin.toUpperCase() === bin.toUpperCase();

                return (
                  <button
                    key={bin}
                    type="button"
                    onClick={() => setActiveBin(bin)}
                    className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center justify-between min-h-[85px] relative ${
                      isSelected
                        ? 'border-2 border-amber-400 ring-4 ring-amber-400/20 bg-slate-900 shadow-lg scale-102 z-10'
                        : cluster
                        ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300 hover:bg-emerald-900/60'
                        : 'bg-slate-900/40 border-slate-800 text-slate-500 hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="font-mono font-black text-sm">{bin}</div>

                    {cluster ? (
                      <div className="space-y-0.5">
                        <span className="inline-block px-1.5 py-0.2 bg-emerald-500 text-slate-950 font-black text-[9px] rounded-md font-mono">
                          {cluster.orderIds.length} पार्सल
                        </span>
                        {storeState.returnOrders.some(
                          (r) =>
                            r.clusterId === cluster.clusterId ||
                            cluster.attachedReturnIds?.includes(r.returnId)
                        ) ? (
                          <div className="text-[8.5px] text-indigo-300 font-black truncate max-w-[60px]">
                            +रिटर्न अंत में
                          </div>
                        ) : (
                          <div className="text-[9px] text-emerald-400 font-bold truncate max-w-[55px]">
                            रेडी
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-600 font-medium">खाली</span>
                    )}

                    {cluster && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Table-B Operational Hardware Instruction */}
          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 text-xs space-y-2">
            <div className="flex items-center gap-2 text-amber-300 font-bold">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>वेयरहाउस डिस्प्ले निर्देश (Warehouse Wall Setup):</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              यह स्क्रीन टेबल-B डिस्पैच रैक के ऊपर लगे <strong>7 से 10 इंच के टैबलेट</strong> पर हमेशा खुली रहेगी। टेबल-A से सॉर्टर जैसे ही पार्सल टेबल-B में रखेगा, स्क्रीन पर ऑटोमैटिक बड़ा QR कोड आ जाएगा। राइडर बिना किसी ऑपरेटर को बुलाए तुरंत स्कैन करेगा।
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: GIANT QR CODE & PARCELS SEQUENCE LIST */}
        <div className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          {selectedCluster ? (
            <div className="space-y-5">
              {/* Cluster Header Badge */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <span className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-mono font-black text-sm rounded-xl shadow-md">
                    📦 बॉक्स {selectedCluster.tableBBin}
                  </span>
                  <div>
                    <h3 className="font-extrabold text-white text-sm sm:text-base">
                      {selectedCluster.routeAreaName}
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      डिलीवरी क्लस्टर ID: <strong className="font-mono text-emerald-400">{selectedCluster.clusterId}</strong>
                    </span>
                  </div>
                </div>

                <span className="px-3 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/40 rounded-full font-mono text-xs font-bold flex items-center gap-1.5">
                  <Bike className="w-3.5 h-3.5" />
                  <span>{selectedCluster.orderIds.length} / 3 पार्सल तैयार</span>
                </span>
              </div>

              {/* Giant QR Code Display with Scanner Crosshairs */}
              <div className="flex flex-col sm:flex-row items-center gap-6 bg-slate-950 p-5 rounded-2xl border border-slate-800 shadow-inner">
                {/* QR Box with Scan Crosshairs */}
                <div className="relative p-2 bg-white rounded-2xl shadow-xl shrink-0 group">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`Table-B QR ${selectedCluster.tableBBin}`}
                      className="w-48 h-48 sm:w-56 sm:h-56 object-contain rounded-xl"
                    />
                  ) : (
                    <div className="w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center bg-slate-100 rounded-xl">
                      <RefreshCw className="w-8 h-8 text-slate-400 animate-spin" />
                    </div>
                  )}

                  {/* Corner Target Markers */}
                  <div className="absolute top-1 left-1 w-4 h-4 border-t-2 border-l-2 border-emerald-600 rounded-tl pointer-events-none" />
                  <div className="absolute top-1 right-1 w-4 h-4 border-t-2 border-r-2 border-emerald-600 rounded-tr pointer-events-none" />
                  <div className="absolute bottom-1 left-1 w-4 h-4 border-b-2 border-l-2 border-emerald-600 rounded-bl pointer-events-none" />
                  <div className="absolute bottom-1 right-1 w-4 h-4 border-b-2 border-r-2 border-emerald-600 rounded-br pointer-events-none" />
                </div>

                {/* Instructions & Quick Action */}
                <div className="space-y-3 flex-1 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 text-emerald-400 font-black text-xs uppercase tracking-wider">
                    <Scan className="w-4 h-4 animate-bounce" />
                    <span>राइडर तुरंत स्कैन करे</span>
                  </div>
                  <h4 className="text-base sm:text-lg font-black text-white leading-snug">
                    राइडर अपने मोबाइल से यह QR स्कैन करें
                  </h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    स्कैन होते ही तीनों पार्सल राइडर के ऐप में ऑटोमैटिक <strong className="text-emerald-300">A ➔ B ➔ C डिलीवरी सीक्वेंस</strong> में लोड हो जाएंगे।
                  </p>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleSimulateRiderScan}
                      className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-slate-950 font-black text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 transform active:scale-95"
                    >
                      <Bike className="w-4 h-4" />
                      <span>📱 टेस्ट: राइडर स्कैन सिम्युलेट करें (Simulate Scan)</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Parcels Multi-Order Sequence Preview (A ➔ B ➔ C) */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                  इस बॉक्स के पार्सल (Delivery Route Sequence):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {selectedCluster.orderIds.map((ordId, idx) => {
                    const ord = orders.find((o) => o.orderId === ordId);
                    const stopLabel = ['स्टॉप A', 'स्टॉप B', 'स्टॉप C'][idx] || `स्टॉप ${idx + 1}`;
                    return (
                      <div
                        key={ordId}
                        className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-md font-mono font-bold text-[10px]">
                            {stopLabel}
                          </span>
                          <span className="font-mono text-slate-500 text-[10px]">#{ordId.slice(-4)}</span>
                        </div>
                        <div className="font-bold text-white truncate">
                          {ord?.customer.name || 'ग्राहक'}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                          <span>{ord?.customer.address || 'स्थानीय पता'}</span>
                        </div>
                        <div className="font-mono font-bold text-[10px] text-cyan-400 pt-1 border-t border-slate-800">
                          {ord?.riderWorkflow.parcelBarcode}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Auto-Attached Return Pickups (Unlock at End of Trip) */}
                {selectedClusterReturns.length > 0 && (
                  <div className="mt-2 p-3 bg-indigo-950/70 border border-indigo-500/40 rounded-xl space-y-1.5">
                    <div className="text-[11px] font-black text-indigo-300 flex items-center justify-between">
                      <span>🔄 रूट रिटर्न पिकअप (डिलीवरी खत्म होते ही अंत में अनलॉक):</span>
                      <span className="font-mono text-amber-300">{selectedClusterReturns.length} रिटर्न</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {selectedClusterReturns.map((ret) => (
                        <div
                          key={ret.returnId}
                          className="px-2.5 py-1.5 bg-slate-950/80 border border-indigo-500/30 rounded-lg text-[11px] flex items-center justify-between gap-2"
                        >
                          <div className="truncate">
                            <span className="font-mono font-bold text-indigo-300">{ret.returnId}</span>{' '}
                            <span className="text-white font-semibold">· {ret.customerName}</span>
                          </div>
                          {typeof ret.matchedDistanceKm === 'number' && (
                            <span className="font-mono text-[10px] text-amber-300 shrink-0">
                              {ret.matchedDistanceKm} KM
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* EMPTY BIN STATE */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
              <div className="w-20 h-20 rounded-3xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center text-slate-600">
                <QrCode className="w-10 h-10" />
              </div>

              <div className="space-y-1">
                <h4 className="text-lg font-black text-white">
                  बॉक्स {activeBin} वर्तमान में खाली है
                </h4>
                <p className="text-xs text-slate-400 max-w-md">
                  जैसे ही टेबल-A (पैकिंग स्टेशन) पर पार्सल पैक होकर बॉक्स {activeBin} में रखा जाएगा, यहाँ तुरंत लाइव QR कोड और रूट विवरण प्रकट हो जाएगा।
                </p>
              </div>

              {readyClusters.length > 0 && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveBin(readyClusters[0].tableBBin)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5"
                  >
                    <span>तैयार बॉक्स {readyClusters[0].tableBBin} पर जाएं ({readyClusters.length} रेडी)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* FOOTER BAR: JURISDICTION & AUDIT */}
      <div className="bg-slate-900/60 border-t border-slate-800 px-5 py-2.5 flex flex-wrap items-center justify-between text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>DASHLY SUPER MALL · टेबल-A से टेबल-B लेज़र बारकोड व QR हैंडऑफ सिस्टम</span>
        </div>
        <div className="font-mono text-slate-500">
          न्यायिक क्षेत्र: गाढ़ी कोर्ट (बांसवाड़ा, राजस्थान)
        </div>
      </div>
    </div>
  );
};
