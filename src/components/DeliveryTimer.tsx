import React, { useState, useEffect } from 'react';
import { Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { OrderStatus } from '../types';

interface DeliveryTimerProps {
  createdAt: string;
  status: OrderStatus;
  orderId: string;
  deliveredAt?: string;
  compact?: boolean;
}

export const DeliveryTimer: React.FC<DeliveryTimerProps> = ({
  createdAt,
  status,
  deliveredAt,
  compact = false,
}) => {
  const [now, setNow] = useState(Date.now());

  const isDelivered = status === 'Delivered' || status === 'Escrow_Released';
  const isCancelled = status.includes('Cancelled') || status.includes('Rejected') || status === 'Returned';

  useEffect(() => {
    if (isDelivered || isCancelled) return;
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [isDelivered, isCancelled]);

  const createdTime = new Date(createdAt).getTime();
  const effectiveEndTime = isDelivered && deliveredAt ? new Date(deliveredAt).getTime() : now;
  const elapsedSeconds = Math.max(0, Math.floor((effectiveEndTime - createdTime) / 1000));
  const elapsedMinutes = Math.floor(elapsedSeconds / 60);

  // SLA thresholds in minutes
  const TARGET_MINUTES = 20;
  const MAX_MINUTES = 30;

  const isBreached = elapsedMinutes >= MAX_MINUTES;
  const isWarning = elapsedMinutes >= TARGET_MINUTES && !isBreached;

  // Delivered State Display
  if (isDelivered) {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        <span>डिलीवर्ड ({elapsedMinutes} मिनट में पूरा)</span>
      </div>
    );
  }

  if (isCancelled) {
    return null;
  }

  // Active delivery calculations
  const remainingTo30Min = Math.max(0, MAX_MINUTES * 60 - elapsedSeconds);
  const remMinutes = Math.floor(remainingTo30Min / 60);
  const remSeconds = remainingTo30Min % 60;
  const remFormatted = `${remMinutes.toString().padStart(2, '0')}:${remSeconds.toString().padStart(2, '0')}`;

  const overdueSeconds = elapsedSeconds - MAX_MINUTES * 60;
  const overdueMin = Math.floor(overdueSeconds / 60);
  const overdueSec = overdueSeconds % 60;
  const overdueFormatted = `+${overdueMin.toString().padStart(2, '0')}:${overdueSec.toString().padStart(2, '0')}`;

  if (compact) {
    if (isBreached) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-rose-600 text-white animate-pulse">
          <AlertTriangle className="w-3 h-3" />
          <span>🚨 30m अलार्म: {overdueFormatted}</span>
        </span>
      );
    }
    if (isWarning) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500 text-white">
          <Clock className="w-3 h-3" />
          <span>{remFormatted} शेष (त्वरित करें)</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-600 text-white">
        <Clock className="w-3 h-3" />
        <span>30m टारगेट ({remFormatted})</span>
      </span>
    );
  }

  // Full detailed display
  return (
    <div
      className={`p-3 rounded-xl border transition-all ${
        isBreached
          ? 'bg-rose-50 border-rose-400 text-rose-900 shadow-sm shadow-rose-200 animate-pulse'
          : isWarning
          ? 'bg-amber-50 border-amber-300 text-amber-900'
          : 'bg-emerald-50 border-emerald-200 text-emerald-950'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isBreached ? (
            <div className="p-1.5 rounded-lg bg-rose-600 text-white">
              <AlertTriangle className="w-4 h-4 animate-bounce" />
            </div>
          ) : (
            <div className={`p-1.5 rounded-lg ${isWarning ? 'bg-amber-500 text-white' : 'bg-emerald-600 text-white'}`}>
              <Clock className="w-4 h-4" />
            </div>
          )}
          <div>
            <div className="text-xs font-bold flex items-center gap-1.5">
              {isBreached ? (
                <span className="text-rose-700">🚨 30-मिनट अलार्म सक्रिय! (SLA सीमा पार)</span>
              ) : isWarning ? (
                <span className="text-amber-800">⚡ 20 मिनट पार: अंतिम 10 मिनट शेष!</span>
              ) : (
                <span className="text-emerald-800">⚡ 30 मिनट डिलीवरी SLA</span>
              )}
            </div>
            <div className="text-[11px] opacity-80 mt-0.5">
              {isBreached
                ? `अधिकतम 30 मिनट की सीमा पार हो चुकी है (${overdueFormatted} की देरी)`
                : `लक्ष्य: 30 मिनट डिलीवरी SLA | लाइव ट्रैकिंग`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`font-mono font-black text-sm px-2.5 py-1 rounded-lg ${
              isBreached ? 'bg-rose-700 text-white' : isWarning ? 'bg-amber-600 text-white' : 'bg-emerald-700 text-white'
            }`}
          >
            {isBreached ? overdueFormatted : remFormatted}
          </div>
        </div>
      </div>

      {/* SLA Progress Bar */}
      <div className="mt-2.5 bg-black/10 rounded-full h-1.5 overflow-hidden">
        <div
          className={`h-full transition-all duration-1000 ${
            isBreached ? 'bg-rose-600' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
          }`}
          style={{ width: `${Math.min(100, (elapsedSeconds / (MAX_MINUTES * 60)) * 100)}%` }}
        />
      </div>
    </div>
  );
};
