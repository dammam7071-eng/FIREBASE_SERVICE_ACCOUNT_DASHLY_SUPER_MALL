import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  ShieldCheck,
  Clock,
  CheckCircle,
  AlertTriangle,
  X,
  UserCheck,
  Bike,
  Sparkles,
  Maximize2,
  RefreshCw,
  Sliders,
  AlertOctagon,
} from 'lucide-react';
import { User, StaffUser, RiderDutyCheckInRecord } from '../types';
import { MallStore } from '../services/store';

interface SupervisorDutyTerminalModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchId: string;
  currentStaffUser: StaffUser | null;
}

export const SupervisorDutyTerminalModal: React.FC<SupervisorDutyTerminalModalProps> = ({
  isOpen,
  onClose,
  branchId,
  currentStaffUser,
}) => {
  if (!isOpen) return null;

  const storeState = MallStore.getState();
  const branchRiders = storeState.users.filter(
    (u) => u.role === 'RiderApp' && u.branchId === branchId
  );
  const checkInRecords = (storeState.riderDutyCheckIns || []).filter(
    (r) => r.branchId === branchId
  );

  const supervisorId = currentStaffUser?.userId || 'STAFF-BANS-SUP-01';
  const supervisorName = currentStaffUser?.name || 'गोपाल जोशी (सुपरवाइज़र)';

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [currentTime, setCurrentTime] = useState<string>('');
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  // Demo Time Simulator State (Default to 08:05 AM for perfect within-window testing)
  const [simulatedHour, setSimulatedHour] = useState<number>(8);
  const [simulatedMinute, setSimulatedMinute] = useState<number>(5);
  const [useSimulatedTime, setUseSimulatedTime] = useState<boolean>(true);

  // Generate Terminal Check-In QR
  useEffect(() => {
    const payload = JSON.stringify({
      type: 'SUPERVISOR_DUTY_CHECKIN',
      branchId,
      supervisorId,
      supervisorName,
      timestamp: Date.now(),
      shiftScheduledTime: '08:00',
      allowedWindow: '±30 minutes (07:30 AM to 08:30 AM)',
      dutyDurationHours: 12,
    });

    QRCode.toDataURL(
      payload,
      {
        width: 320,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      },
      (err, url) => {
        if (!err && url) {
          setQrDataUrl(url);
        }
      }
    );
  }, [branchId, supervisorId, supervisorName]);

  // Live Clock
  useEffect(() => {
    const update = () => {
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
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleSimulateCheckIn = (rider: User, customMinutes?: number) => {
    const minutesToUse =
      customMinutes !== undefined
        ? customMinutes
        : useSimulatedTime
        ? simulatedHour * 60 + simulatedMinute
        : undefined;

    const res = MallStore.checkInRiderAtSupervisorTerminal({
      riderId: rider.userId,
      terminalBranchId: branchId,
      supervisorId,
      supervisorName,
      simulatedCurrentMinutes: minutesToUse,
    });

    if (res.success) {
      setFeedback({
        text: `✅ उपस्थिति स्वीकृत! राइडर "${rider.name}" की 12 घंटे की ड्यूटी ऑन हुई। (12 घंटे बाद ऑटो-ऑफ)`,
        isError: false,
      });
    } else {
      setFeedback({
        text: res.error || 'चेक-इन अस्वीकृत',
        isError: true,
      });
    }
    setTimeout(() => setFeedback(null), 7000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border-2 border-emerald-400 rounded-3xl max-w-4xl w-full max-h-[95vh] overflow-y-auto shadow-2xl flex flex-col text-white">
        {/* Terminal Header */}
        <div className="p-5 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-emerald-500/20">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-400 text-slate-950 px-2 py-0.5 rounded-md">
                  वेयरहाउस सुपरवाइज़र कंप्यूटर टर्मिनल
                </span>
                <span className="text-[11px] text-emerald-300 font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  {branchId} हब
                </span>
              </div>
              <h3 className="text-lg font-black text-white mt-0.5">
                राइडर दैनिक ड्यूटी चेक-इन व उपस्थिति QR टर्मिनल
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-slate-900 border border-slate-800 px-3.5 py-1.5 rounded-xl text-right">
              <span className="text-[10px] text-slate-400 font-bold block uppercase">
                लाइव टर्मिनल समय:
              </span>
              <span className="text-xs font-mono font-black text-amber-400">
                {currentTime || '08:00:00 AM'}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Strict Policy Banner */}
        <div className="bg-amber-950/70 border-b border-amber-500/30 px-5 py-3 flex items-start gap-3 text-xs text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <span className="font-black text-amber-300">अनिवार्य नियम: </span>
            राइडर घर बैठे ऑन-ड्यूटी नहीं हो सकता। उसे वेयरहाउस आकर सुपरवाइज़र की स्क्रीन पर दिख रहे इस QR कोड को स्कैन करना होगा।
            <span className="underline ml-1 font-bold">
              शिफ्ट सुबह 08:00 AM है, तो केवल 07:30 AM से 08:30 AM (±30 मिनट) में ही स्कैन मान्य होगा।
            </span>
            30 मिनट से पहले या बाद में आने पर सिस्टम स्वतः रिजेक्ट कर देगा। सुपरवाइज़र के पास इसे अनियंत्रित बायपास करने का अधिकार नहीं है।
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`m-4 p-3.5 rounded-2xl flex items-center justify-between text-xs font-bold border-2 ${
              feedback.isError
                ? 'bg-rose-950/80 border-rose-500 text-rose-200'
                : 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.isError ? (
                <AlertOctagon className="w-5 h-5 text-rose-400 shrink-0" />
              ) : (
                <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              onClick={() => setFeedback(null)}
              className="text-xs font-bold underline px-2"
            >
              हटाएं
            </button>
          </div>
        )}

        {/* Body Content */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT: QR Code Display on Supervisor Screen */}
          <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-3xl p-5 flex flex-col items-center justify-center text-center shadow-inner">
            <span className="text-[10px] font-black uppercase tracking-wider bg-slate-800 text-amber-400 px-3 py-1 rounded-full border border-amber-400/30 mb-3">
              📱 राइडर अपने मोबाइल से स्कैन करेगा
            </span>

            {/* QR Card Container */}
            <div className="p-4 bg-white rounded-3xl shadow-2xl border-4 border-emerald-400 inline-block relative">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Supervisor Check-In QR"
                  className="w-56 h-56 rounded-2xl object-contain mx-auto"
                />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-slate-400 text-xs font-mono">
                  QR कोड जनरेट हो रहा है...
                </div>
              )}
              <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-slate-900 text-emerald-400 border border-emerald-400/50 text-[10px] font-black px-3 py-0.5 rounded-full whitespace-nowrap shadow-md">
                ✓ 12H ऑटो-ऑफ एन्क्रिप्टेड
              </div>
            </div>

            <div className="mt-5 space-y-1">
              <div className="text-sm font-black text-white">
                सुपरवाइज़र: {supervisorName}
              </div>
              <div className="text-xs text-slate-400 font-mono">
                टर्मिनल ID: {supervisorId} · {branchId} हब
              </div>
            </div>

            {/* Shift Rules Box */}
            <div className="mt-4 w-full bg-slate-900/90 rounded-2xl p-3 border border-slate-800 text-left text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">तय शिफ्ट समय:</span>
                <span className="font-mono font-black text-amber-400">08:00 AM (सुबह)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">अनुमत विंडो (±30m):</span>
                <span className="font-mono font-bold text-emerald-300">07:30 AM - 08:30 AM</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ड्यूटी अवधि:</span>
                <span className="font-mono font-black text-white">12 घंटे (ऑटो-ऑफ)</span>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Roster & ±30 Min Window Simulator */}
          <div className="lg:col-span-7 space-y-5">
            {/* DEMO TIME SIMULATOR: Allows testing the ±30 min rule easily */}
            <div className="bg-slate-950 border border-indigo-500/40 rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-black text-indigo-200">
                    ⏱️ समय सिमुलेटर (Demo Time Simulator):
                  </span>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useSimulatedTime}
                    onChange={(e) => setUseSimulatedTime(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-0"
                  />
                  <span>सिमुलेशन समय उपयोग करें</span>
                </label>
              </div>

              <p className="text-[11px] text-slate-400">
                नीचे दिए गए बटनों से तुरंत टेस्ट करें कि 08:00 AM की शिफ्ट में 30 मिनट पहले, सही समय और 30 मिनट बाद क्या होता है:
              </p>

              <div className="grid grid-cols-3 gap-2 text-xs">
                {/* 1. Too Early: 07:15 AM (Rejected) */}
                <button
                  type="button"
                  onClick={() => {
                    setSimulatedHour(7);
                    setSimulatedMinute(15);
                    setUseSimulatedTime(true);
                  }}
                  className={`p-2 rounded-xl border text-center transition-all ${
                    simulatedHour === 7 && simulatedMinute === 15
                      ? 'bg-rose-950 border-rose-500 text-rose-300 ring-2 ring-rose-400'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="font-mono font-black block">07:15 AM</span>
                  <span className="text-[9px] text-rose-400 block mt-0.5">
                    ❌ 45 मिनट पहले (रिजेक्ट)
                  </span>
                </button>

                {/* 2. On Time: 08:05 AM (Accepted) */}
                <button
                  type="button"
                  onClick={() => {
                    setSimulatedHour(8);
                    setSimulatedMinute(5);
                    setUseSimulatedTime(true);
                  }}
                  className={`p-2 rounded-xl border text-center transition-all ${
                    simulatedHour === 8 && simulatedMinute === 5
                      ? 'bg-emerald-950 border-emerald-500 text-emerald-300 ring-2 ring-emerald-400'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="font-mono font-black block">08:05 AM</span>
                  <span className="text-[9px] text-emerald-400 block mt-0.5">
                    ✅ 5 मिनट बाद (स्वीकृत)
                  </span>
                </button>

                {/* 3. Too Late: 08:45 AM (Rejected) */}
                <button
                  type="button"
                  onClick={() => {
                    setSimulatedHour(8);
                    setSimulatedMinute(45);
                    setUseSimulatedTime(true);
                  }}
                  className={`p-2 rounded-xl border text-center transition-all ${
                    simulatedHour === 8 && simulatedMinute === 45
                      ? 'bg-rose-950 border-rose-500 text-rose-300 ring-2 ring-rose-400'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="font-mono font-black block">08:45 AM</span>
                  <span className="text-[9px] text-rose-400 block mt-0.5">
                    ❌ 45 मिनट देरी (रिजेक्ट)
                  </span>
                </button>
              </div>
            </div>

            {/* Riders List in this Hub */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300 uppercase tracking-wider">
                  {branchId} हब के राइडर उपस्थिति रोस्टर ({branchRiders.length}):
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  12 घंटे बाद ऑटो-ऑफ
                </span>
              </div>

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {branchRiders.map((rider) => {
                  const checkInRec = checkInRecords.find((r) => r.riderId === rider.userId);
                  const isDutyActive = rider.isOnline;

                  // Remaining hours calculation if duty is active
                  let remainingTimeStr = '12 घंटे';
                  if (isDutyActive && rider.dutyExpiresAt) {
                    const diffMs = new Date(rider.dutyExpiresAt).getTime() - Date.now();
                    if (diffMs > 0) {
                      const hrs = Math.floor(diffMs / 3600000);
                      const mins = Math.floor((diffMs % 3600000) / 60000);
                      remainingTimeStr = `${hrs} घंटे ${mins} मिनट शेष`;
                    } else {
                      remainingTimeStr = 'समय समाप्त (ऑटो-ऑफ)';
                    }
                  }

                  return (
                    <div
                      key={rider.userId}
                      className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isDutyActive
                          ? 'bg-emerald-950/40 border-emerald-500/50'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              isDutyActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                            }`}
                          />
                          <span className="font-black text-sm text-white">{rider.name}</span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {rider.userId}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                          <span>तय शिफ्ट: <strong className="text-amber-400 font-mono">08:00 AM</strong></span>
                          <span>·</span>
                          {isDutyActive ? (
                            <span className="text-emerald-300 font-bold">
                              🟢 ऑन ड्यूटी ({remainingTimeStr})
                            </span>
                          ) : (
                            <span className="text-slate-400">
                              🔴 ऑफ ड्यूटी (सुपरवाइज़र QR स्कैन प्रतीक्षित)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        {!isDutyActive ? (
                          <button
                            type="button"
                            onClick={() => handleSimulateCheckIn(rider)}
                            className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>QR स्कैन चेक-इन</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              MallStore.toggleRiderStatus(rider.userId);
                              setFeedback({
                                text: `राइडर "${rider.name}" की ड्यूटी ऑफ कर दी गई।`,
                                isError: false,
                              });
                            }}
                            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs rounded-xl border border-slate-700"
                          >
                            ड्यूटी ऑफ करें
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between text-[11px] text-slate-400 gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>DASHLY SUPER MALL · 100% सुपरवाइज़र काउंटर स्कैन अनिवार्य (बायोमेट्रिक QR सुरक्षा)</span>
          </div>
          <div className="font-mono text-slate-500">
            न्यायिक क्षेत्र: गाढ़ी कोर्ट (बांसवाड़ा, राजस्थान)
          </div>
        </div>
      </div>
    </div>
  );
};
