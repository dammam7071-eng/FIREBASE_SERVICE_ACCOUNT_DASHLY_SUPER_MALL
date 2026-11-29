import React, { useState } from 'react';
import {
  Radio,
  AlertTriangle,
  Clock,
  CheckCircle,
  RotateCcw,
  Bike,
  MapPin,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { MallStore } from '../services/store';

interface ReturnRadarSlaPanelProps {
  selectedBranchId: string;
  compact?: boolean;
}

export const ReturnRadarSlaPanel: React.FC<ReturnRadarSlaPanelProps> = ({
  selectedBranchId,
  compact = false,
}) => {
  const storeState = MallStore.getState();
  const summary = MallStore.getBranchReturnRadarSummary(selectedBranchId);
  const branchRiders = storeState.users.filter(
    (u) => u.role === 'RiderApp' && u.branchId === selectedBranchId
  );
  const fallbackRiders =
    branchRiders.length > 0
      ? branchRiders
      : storeState.users.filter((u) => u.role === 'RiderApp');

  const [selectedRiderByReturn, setSelectedRiderByReturn] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const handleDispatchPriority = (returnId: string) => {
    const riderId = selectedRiderByReturn[returnId] || fallbackRiders[0]?.userId;
    if (!riderId) {
      setFeedback({ type: 'error', msg: 'इस ब्रांच में कोई सक्रिय राइडर उपलब्ध नहीं है।' });
      return;
    }
    const res = MallStore.dispatchPriorityReturnPickup(returnId, riderId);
    if (res.success) {
      setFeedback({
        type: 'success',
        msg: `🚨 प्रायोरिटी पिकअप सक्रिय! रिटर्न ${returnId} सीधे राइडर ${res.riderName} के ऐप पर अनलॉक हो गया है।`,
      });
    } else {
      setFeedback({ type: 'error', msg: res.error || 'असाइन करने में त्रुटि।' });
    }
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleConvertSelfReturn = (selfReturnId: string) => {
    const res = MallStore.convertSelfReturnToRiderRadar(selfReturnId);
    if (res.success && res.returnOrder) {
      setFeedback({
        type: 'success',
        msg: `✅ सेल्फ-रिटर्न ${selfReturnId} को राइडर रूट-रडार (${res.returnOrder.returnId}) में शिफ्ट कर दिया गया है! अब टेबल A→B क्लस्टरिंग में यह अपने-आप जुड़ जाएगा।`,
      });
    } else {
      setFeedback({ type: 'error', msg: res.error || 'कन्वर्ट करने में त्रुटि।' });
    }
    setTimeout(() => setFeedback(null), 6000);
  };

  return (
    <div className="bg-white rounded-3xl border-2 border-indigo-200 p-5 sm:p-6 space-y-5 shadow-xs">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                24×7 ऑटो रूट-रिटर्न रडार & 7-दिन SLA सुरक्षा
              </h3>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
                3 KM रूट दायरा · अधिकतम 2 रिटर्न/ट्रिप
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              टेबल A ➔ B सॉर्टिंग पर उसी रूट के रिटर्न ऑटो जुड़ते हैं। यदि 5–6 दिन तक रूट पर डिलीवरी न जाए, तो यहाँ लाल/पीला अलर्ट दिखता है।
            </p>
          </div>
        </div>

        {/* 3-Level SLA Counters */}
        <div className="grid grid-cols-3 gap-2 shrink-0">
          <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-center">
            <div className="text-[10px] font-bold text-rose-700">🔴 दिन 6-7</div>
            <div className="text-lg font-black font-mono text-rose-900">{summary.redEmergencyCount}</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-center">
            <div className="text-[10px] font-bold text-amber-800">🟡 दिन 5</div>
            <div className="text-lg font-black font-mono text-amber-950">{summary.yellowAlertCount}</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
            <div className="text-[10px] font-bold text-emerald-700">🟢 दिन 1-4</div>
            <div className="text-lg font-black font-mono text-emerald-950">{summary.greenRouteCount}</div>
          </div>
        </div>
      </div>

      {/* Action Feedback */}
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.msg}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] underline shrink-0"
          >
            बंद करें
          </button>
        </div>
      )}

      {/* Active Return Queue sorted by SLA urgency */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-black text-slate-700 uppercase tracking-wider">
          <span>सक्रिय डोरस्टेप रिटर्न कतार ({summary.allActiveReturns.length})</span>
          <span className="text-[11px] font-semibold text-indigo-700 normal-case">
            लंबित (रूट-मैच प्रतीक्षा): {summary.pendingUnassigned.length}
          </span>
        </div>

        {summary.allActiveReturns.length === 0 ? (
          <div className="p-6 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500">
            ✅ इस ब्रांच में कोई लंबित रिटर्न पिकअप बाकी नहीं है।
          </div>
        ) : (
          <div className="space-y-2.5">
            {summary.allActiveReturns.map(({ returnOrder, sla }) => {
              const assignedRider = storeState.users.find(
                (u) => u.userId === returnOrder.assignedRiderId
              );
              const linkedCluster = returnOrder.clusterId
                ? storeState.routeClusters.find((c) => c.clusterId === returnOrder.clusterId)
                : null;
              const isRed = sla.slaLevel === 'RED_DAY6_EMERGENCY';
              const isYellow = sla.slaLevel === 'YELLOW_DAY5_ALERT';

              return (
                <div
                  key={returnOrder.returnId}
                  className={`p-4 rounded-2xl border-2 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs transition-all ${
                    isRed && returnOrder.status === 'Pending'
                      ? 'bg-rose-50/80 border-rose-300 shadow-xs'
                      : isYellow && returnOrder.status === 'Pending'
                      ? 'bg-amber-50/70 border-amber-300'
                      : 'bg-slate-50/80 border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-black text-slate-900">
                        {returnOrder.returnId}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                          isRed
                            ? 'bg-rose-100 text-rose-900 border-rose-300'
                            : isYellow
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-emerald-100 text-emerald-900 border-emerald-200'
                        }`}
                      >
                        {sla.badgeText}
                      </span>
                      {returnOrder.status === 'Pending' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                          📡 टेबल A→B ऑटो-मैच प्रतीक्षा
                        </span>
                      ) : returnOrder.status === 'AssignedToRider' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-900">
                          {returnOrder.isPriorityStandalone
                            ? `🚨 प्रायोरिटी राइडर: ${assignedRider?.name || returnOrder.assignedRiderId}`
                            : `📦 बॉक्स ${linkedCluster?.tableBBin || 'B'} · राइडर ${assignedRider?.name || returnOrder.assignedRiderId} (अंत में)`}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          ✓ राइडर ने पिकअप कर लिया (हब इनवर्ड लंबित)
                        </span>
                      )}
                      {typeof returnOrder.matchedDistanceKm === 'number' && (
                        <span className="text-[10px] font-mono font-bold text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200">
                          📍 रूट से {returnOrder.matchedDistanceKm} KM
                        </span>
                      )}
                      {returnOrder.sourceSelfReturnId && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                          🔄 सेल्फ-रिटर्न ({returnOrder.sourceSelfReturnId}) से शिफ्ट
                        </span>
                      )}
                    </div>

                    <div className="font-bold text-slate-900">
                      {returnOrder.customerName} · {returnOrder.itemName}{' '}
                      <span className="font-mono text-indigo-700">({returnOrder.itemBarcode})</span>
                    </div>
                    <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{returnOrder.customerAddress}</span>
                    </div>
                  </div>

                  {/* Direct Priority Dispatch Action for Pending Returns */}
                  {returnOrder.status === 'Pending' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={selectedRiderByReturn[returnOrder.returnId] || fallbackRiders[0]?.userId || ''}
                        onChange={(e) =>
                          setSelectedRiderByReturn((prev) => ({
                            ...prev,
                            [returnOrder.returnId]: e.target.value,
                          }))
                        }
                        className="px-2.5 py-2 text-[11px] font-bold bg-white border border-slate-300 rounded-xl focus:outline-none"
                      >
                        {fallbackRiders.map((r) => (
                          <option key={r.userId} value={r.userId}>
                            🏍️ {r.name} ({r.userId})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDispatchPriority(returnOrder.returnId)}
                        className={`px-3.5 py-2 rounded-xl font-black text-[11px] text-white flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors ${
                          isRed
                            ? 'bg-rose-600 hover:bg-rose-700'
                            : 'bg-indigo-600 hover:bg-indigo-700'
                        }`}
                      >
                        {isRed ? (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        ) : (
                          <Bike className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isRed ? '🚨 इमरजेंसी पिकअप भेजें' : 'सीधा राइडर असाइन करें'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Self-Return Backup Section (Prevent 7-Day Expiry due to un-dropped Self-Returns) */}
      {!compact && (
        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-xs font-black text-purple-900">
              <RotateCcw className="w-4 h-4 text-purple-600" />
              <span>
                सेल्फ-रिटर्न बैकअप मॉनिटर ({summary.pendingSelfReturns.length} लंबित ड्रॉप-ऑफ)
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              यदि ग्राहक खुद दुकान/वेयरहाउस पर जमा न करे, तो 1 क्लिक में राइडर रूट-रडार में बदलें
            </span>
          </div>

          {summary.pendingSelfReturns.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-purple-50/40 border border-purple-100 text-xs text-slate-500">
              कोई लंबित सेल्फ-रिटर्न ड्रॉप-ऑफ बाकी नहीं है।
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {summary.pendingSelfReturns.map((sr) => {
                const srSla = MallStore.getReturnSlaInfo(sr.createdAt);
                return (
                  <div
                    key={sr.selfReturnId}
                    className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-black text-purple-950">
                          {sr.selfReturnId}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-purple-800 border border-purple-200 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {srSla.badgeText}
                        </span>
                      </div>
                      <div className="font-bold text-slate-800">
                        {sr.customerName} · {sr.itemName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        ऑर्डर: {sr.orderId} · रिफंड: ₹{sr.refundAmount} (वॉलेट)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleConvertSelfReturn(sr.selfReturnId)}
                      className="px-3 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px] rounded-xl flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <span>राइडर रडार में बदलें</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
