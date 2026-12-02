import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  VideoOff,
  X,
  AlertCircle,
  Calendar,
  Building2,
} from 'lucide-react';
import { StaffAttendanceRecord, StaffUser, User } from '../types';
import { MallStore } from '../services/store';
import { useLanguage } from '../services/languageContext';
import { isSafeRasterImageDataUrl } from '../utils/security';

interface WarehouseAttendanceKioskProps {
  staffUsers: StaffUser[];
  riders: User[];
  attendanceLogs: StaffAttendanceRecord[];
  defaultBranchId?: string;
  lockBranch?: boolean;
  defaultView?: 'kiosk' | 'register';
  isStandaloneScreen?: boolean;
}

interface UnifiedEmployee {
  userId: string;
  name: string;
  phone: string;
  roleLabel: string;
  branchId: string;
}

const BRANCH_OPTIONS = ['Banswara', 'Sagwara', 'Dungarpur'] as const;

function getTodayDateStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function normalizePhone10(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function formatTimeIn(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function roleDisplayName(role: string, customTitle?: string, isHindi?: boolean): string {
  if (role === 'Custom' && customTitle) return customTitle;
  switch (role) {
    case 'MasterAdmin':
      return isHindi ? 'मास्टर एडमिन' : 'Master Admin';
    case 'BranchManager':
      return isHindi ? 'ब्रांच मैनेजर' : 'Branch Manager';
    case 'BranchSupervisor':
      return isHindi ? 'ब्रांच सुपरवाइजर' : 'Branch Supervisor';
    case 'WarehouseStaff':
      return isHindi ? 'वेयरहाउस / पैकिंग स्टाफ' : 'Warehouse / Packing Staff';
    case 'RiderApp':
      return isHindi ? 'डिलीवरी राइडर' : 'Delivery Rider';
    default:
      return role;
  }
}

export const WarehouseAttendanceKiosk: React.FC<WarehouseAttendanceKioskProps> = ({
  staffUsers,
  riders,
  attendanceLogs,
  defaultBranchId = 'Banswara',
  lockBranch = false,
  defaultView = 'kiosk',
  isStandaloneScreen = false,
}) => {
  const { isHindi } = useLanguage();
  const initialBranch =
    defaultBranchId && defaultBranchId !== 'ALL' ? defaultBranchId : 'Banswara';

  const [activeView, setActiveView] = useState<'kiosk' | 'register'>(defaultView);
  const [selectedBranch, setSelectedBranch] = useState<string>(initialBranch);
  const [registerBranchFilter, setRegisterBranchFilter] = useState<string>(
    lockBranch ? initialBranch : 'ALL'
  );
  const [registerSubTab, setRegisterSubTab] = useState<'daily' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr());
  const [selectedMonth, setSelectedMonth] = useState<string>(getTodayDateStr().slice(0, 7));

  // Live clock
  const [nowClock, setNowClock] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNowClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraStatus, setCameraStatus] = useState<'idle' | 'active' | 'error'>('idle');
  const [cameraErrorMsg, setCameraErrorMsg] = useState<string | null>(null);

  // Employee lookup & feedback
  const [mobileInput, setMobileInput] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    record?: StaffAttendanceRecord;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{
    url: string;
    caption: string;
  } | null>(null);

  // Unified employee roster (Staff + Riders)
  const allEmployees = useMemo<UnifiedEmployee[]>(() => {
    const staffList: UnifiedEmployee[] = staffUsers
      .filter((s) => s.status === 'active')
      .map((s) => ({
        userId: s.userId,
        name: s.name,
        phone: normalizePhone10(s.phone) || s.phone,
        roleLabel: roleDisplayName(s.role, s.customRoleTitle, isHindi),
        branchId: s.branchId === 'ALL' ? selectedBranch : s.branchId,
      }));

    const riderList: UnifiedEmployee[] = riders
      .filter((r) => r.role === 'RiderApp' && !r.isBlockedByAdmin)
      .map((r) => ({
        userId: r.userId,
        name: r.name,
        phone: normalizePhone10(r.phone) || r.phone,
        roleLabel: roleDisplayName('RiderApp', undefined, isHindi),
        branchId: r.branchId || selectedBranch,
      }));

    return [...staffList, ...riderList];
  }, [staffUsers, riders, isHindi, selectedBranch]);

  const branchEmployees = useMemo(() => {
    return allEmployees.filter(
      (e) =>
        e.branchId === selectedBranch ||
        staffUsers.some((s) => s.userId === e.userId && s.branchId === 'ALL')
    );
  }, [allEmployees, selectedBranch, staffUsers]);

  // Auto-match employee by 10-digit phone input or manual selection
  const matchedEmployee = useMemo<UnifiedEmployee | null>(() => {
    const clean10 = normalizePhone10(mobileInput);
    if (clean10.length >= 4) {
      const exact = allEmployees.find((e) => normalizePhone10(e.phone) === clean10);
      if (exact) return exact;
      const partial = branchEmployees.find(
        (e) =>
          normalizePhone10(e.phone).includes(clean10) ||
          e.name.toLowerCase().includes(mobileInput.trim().toLowerCase())
      );
      if (partial) return partial;
    }
    if (selectedEmpId) {
      return allEmployees.find((e) => e.userId === selectedEmpId) || null;
    }
    return null;
  }, [mobileInput, selectedEmpId, allEmployees, branchEmployees]);

  const todayStr = getTodayDateStr();

  const todayStatusByUserId = useMemo(() => {
    const map = new Map<string, StaffAttendanceRecord>();
    attendanceLogs.forEach((log) => {
      if (log.dateStr === todayStr && !map.has(log.staffUserId)) {
        map.set(log.staffUserId, log);
      }
    });
    return map;
  }, [attendanceLogs, todayStr]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus('idle');
  };

  const startCamera = async () => {
    setCameraErrorMsg(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('error');
      setCameraErrorMsg(
        isHindi
          ? 'इस डिवाइस ब्राउज़र में फ्रंट कैमरा उपलब्ध नहीं है। आप बिना फोटो के भी हाज़िरी दर्ज कर सकते हैं।'
          : 'Front camera is not available in this browser. You can still record attendance without a photo.'
      );
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCameraStatus('active');
    } catch {
      setCameraStatus('error');
      setCameraErrorMsg(
        isHindi
          ? 'कैमरा अनुमति नहीं मिली या कैमरा कनेक्ट नहीं है। अनुमति दें या बिना फोटो के हाज़िरी लगाएं।'
          : 'Camera permission denied or unavailable. Allow camera access or record attendance without photo.'
      );
    }
  };

  useEffect(() => {
    if (activeView === 'kiosk') {
      void startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView]);

  const captureFaceSnapshot = (): string | undefined => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || cameraStatus !== 'active' || video.videoWidth === 0) {
      return undefined;
    }
    const size = 240;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const minDim = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - minDim) / 2;
    const sy = (video.videoHeight - minDim) / 2;

    // Mirror selfie horizontally so it looks natural
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, minDim, minDim, -size, 0, size, size);
    ctx.restore();

    // Timestamp watermark strip at bottom of face photo
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(0, size - 24, size, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    const stamp = `${selectedBranch.toUpperCase()} · ${new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })}`;
    ctx.fillText(stamp, size / 2, size - 8);

    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.62);
      return isSafeRasterImageDataUrl(dataUrl, 150000) ? dataUrl : undefined;
    } catch {
      return undefined;
    }
  };

  const handleCheckIn = () => {
    if (!matchedEmployee) {
      setFeedback({
        type: 'error',
        message: isHindi
          ? 'कृपया पहले 10 अंकों का मोबाइल नंबर डालें या सूची में से स्टाफ चुनें।'
          : 'Please enter a 10-digit mobile number or select a staff member first.',
      });
      return;
    }
    const photoDataUrl = captureFaceSnapshot();
    const res = MallStore.markStaffFaceCheckIn({
      staffUserId: matchedEmployee.userId,
      staffName: matchedEmployee.name,
      staffPhone: matchedEmployee.phone,
      staffRole: matchedEmployee.roleLabel,
      branchId: selectedBranch,
      photoDataUrl,
    });
    if (!res.success) {
      setFeedback({ type: 'error', message: res.error || 'Check-In विफल रहा।' });
      return;
    }
    setFeedback({
      type: 'success',
      message: isHindi
        ? `✅ ${matchedEmployee.name} की Check-In हाज़िरी दर्ज हो गई (${formatTimeIn(
            res.record?.checkInTime
          )})`
        : `✅ Check-In recorded for ${matchedEmployee.name} at ${formatTimeIn(
            res.record?.checkInTime
          )}`,
      record: res.record,
    });
    setMobileInput('');
  };

  const handleCheckOut = () => {
    if (!matchedEmployee) {
      setFeedback({
        type: 'error',
        message: isHindi
          ? 'कृपया पहले 10 अंकों का मोबाइल नंबर डालें या सूची में से स्टाफ चुनें।'
          : 'Please enter a 10-digit mobile number or select a staff member first.',
      });
      return;
    }
    const photoDataUrl = captureFaceSnapshot();
    const res = MallStore.markStaffFaceCheckOut({
      staffUserId: matchedEmployee.userId,
      photoDataUrl,
    });
    if (!res.success) {
      setFeedback({ type: 'error', message: res.error || 'Check-Out विफल रहा।' });
      return;
    }
    setFeedback({
      type: 'success',
      message: isHindi
        ? `🚪 ${matchedEmployee.name} की Check-Out हाज़िरी दर्ज हो गई · कुल समय: ${
            res.record?.totalHoursWorked ?? 0
          } घंटे`
        : `🚪 Check-Out recorded for ${matchedEmployee.name} · Total: ${
            res.record?.totalHoursWorked ?? 0
          } hrs`,
      record: res.record,
    });
    setMobileInput('');
  };

  const handleCopyKioskLink = async () => {
    const url = `${window.location.origin}/?mode=attendance&branch=${encodeURIComponent(
      selectedBranch
    )}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2600);
    } catch {
      setCopiedLink(false);
    }
  };

  // Register filtering
  const filteredDailyLogs = useMemo(() => {
    return attendanceLogs.filter((l) => {
      if (l.dateStr !== selectedDate) return false;
      if (registerBranchFilter !== 'ALL' && l.branchId !== registerBranchFilter) return false;
      return true;
    });
  }, [attendanceLogs, selectedDate, registerBranchFilter]);

  const dailyKpis = useMemo(() => {
    const present = filteredDailyLogs.length;
    const onDuty = filteredDailyLogs.filter((l) => l.status === 'Present_OnDuty').length;
    const checkedOut = filteredDailyLogs.filter((l) => l.status === 'Checked_Out').length;
    const late = filteredDailyLogs.filter((l) => l.isLate).length;
    return { present, onDuty, checkedOut, late };
  }, [filteredDailyLogs]);

  const monthlySummary = useMemo(() => {
    const monthLogs = attendanceLogs.filter((l) => {
      if (!l.dateStr.startsWith(selectedMonth)) return false;
      if (registerBranchFilter !== 'ALL' && l.branchId !== registerBranchFilter) return false;
      return true;
    });
    const byStaff = new Map<
      string,
      {
        staffUserId: string;
        staffName: string;
        staffPhone: string;
        staffRole: string;
        branchId: string;
        daysSet: Set<string>;
        totalHours: number;
        lateDays: number;
      }
    >();
    monthLogs.forEach((l) => {
      const existing = byStaff.get(l.staffUserId) || {
        staffUserId: l.staffUserId,
        staffName: l.staffName,
        staffPhone: l.staffPhone,
        staffRole: l.staffRole,
        branchId: l.branchId,
        daysSet: new Set<string>(),
        totalHours: 0,
        lateDays: 0,
      };
      existing.daysSet.add(l.dateStr);
      existing.totalHours = Math.round((existing.totalHours + (l.totalHoursWorked || 0)) * 100) / 100;
      if (l.isLate) existing.lateDays += 1;
      byStaff.set(l.staffUserId, existing);
    });
    return Array.from(byStaff.values()).map((row) => ({
      ...row,
      daysPresent: row.daysSet.size,
      avgHours:
        row.daysSet.size > 0
          ? Math.round((row.totalHours / row.daysSet.size) * 100) / 100
          : 0,
    }));
  }, [attendanceLogs, selectedMonth, registerBranchFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Branch',
      'Staff ID',
      'Name',
      'Phone',
      'Role',
      'Check-In',
      'Check-Out',
      'Total Hours',
      'Late',
      'Status',
    ];
    const source =
      registerSubTab === 'daily'
        ? filteredDailyLogs
        : attendanceLogs.filter(
            (l) =>
              l.dateStr.startsWith(selectedMonth) &&
              (registerBranchFilter === 'ALL' || l.branchId === registerBranchFilter)
          );
    const rows = source.map((l) => [
      l.dateStr,
      l.branchId,
      l.staffUserId,
      `"${(l.staffName || '').replace(/"/g, '""')}"`,
      l.staffPhone,
      `"${(l.staffRole || '').replace(/"/g, '""')}"`,
      formatTimeIn(l.checkInTime),
      formatTimeIn(l.checkOutTime),
      l.totalHoursWorked ?? 0,
      l.isLate ? 'YES' : 'NO',
      l.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dashly-attendance-${
      registerSubTab === 'daily' ? selectedDate : selectedMonth
    }.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeEmployeeTodayRecord = matchedEmployee
    ? todayStatusByUserId.get(matchedEmployee.userId)
    : undefined;

  return (
    <div
      className={`${
        isStandaloneScreen ? 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6' : ''
      } space-y-6`}
    >
      {/* Hidden canvas for compressed JPEG snapshot */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Top Header Strip */}
      <div className="bg-slate-950 text-white rounded-3xl p-5 sm:p-6 shadow-md border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
            <Camera className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black tracking-tight">
                {isHindi
                  ? 'वेयरहाउस गेट — लाइव फेस अटेंडेंस कियोस्क'
                  : 'Warehouse Gate — Live Face Attendance Kiosk'}
              </h2>
              <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                {selectedBranch} HUB
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              {isHindi
                ? 'दीवार पर लगे टैबलेट/स्क्रीन के लिए · स्टाफ व राइडर के आने-जाने का समय + लाइव फेस फोटो सीधा क्लाउड रजिस्टर में सेव होता है'
                : 'Built for wall-mounted warehouse tablets · Captures Check-In/Out time & live face photo directly into cloud register'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Live Digital Clock */}
          <div className="bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-right">
            <div className="text-base sm:text-lg font-mono font-black text-emerald-400 leading-none">
              {nowClock.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true,
              })}
            </div>
            <div className="text-[10px] text-slate-400 font-medium mt-0.5">
              {nowClock.toLocaleDateString('en-IN', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </div>
          </div>

          {/* Copy Standalone Wall-Tablet Kiosk Link */}
          <button
            type="button"
            onClick={handleCopyKioskLink}
            className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            {copiedLink ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>{isHindi ? 'टैबलेट लिंक कॉपी हुआ!' : 'Tablet Link Copied!'}</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-300" />
                <span>{isHindi ? 'कियोस्क लिंक कॉपी करें' : 'Copy Tablet Link'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mode Switcher Tabs + Branch Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex bg-white p-1 rounded-2xl border border-slate-200 shadow-2xs w-fit">
          <button
            type="button"
            onClick={() => setActiveView('kiosk')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
              activeView === 'kiosk'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>{isHindi ? 'लाइव फेस कियोस्क (गेट स्क्रीन)' : 'Live Face Kiosk (Gate)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('register')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
              activeView === 'register'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>
              {isHindi ? 'दैनिक / मासिक रजिस्टर' : 'Daily / Monthly Register'} ({attendanceLogs.length})
            </span>
          </button>
        </div>

        {!lockBranch && activeView === 'kiosk' && (
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-500" />
            <span className="text-xs font-bold text-slate-600">
              {isHindi ? 'वेयरहाउस हब:' : 'Warehouse Hub:'}
            </span>
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {BRANCH_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b} Warehouse
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* =============================================================== */}
      {/* VIEW 1: LIVE GATE FACE-CAPTURE KIOSK                            */}
      {/* =============================================================== */}
      {activeView === 'kiosk' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Live Front Camera + Check-In / Check-Out Action Deck */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <span>{isHindi ? 'लाइव फेस कैप्चर कैमरा' : 'Live Face Capture Camera'}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isHindi
                    ? 'चेहरा गोले के अंदर रखें, अपना मोबाइल नंबर डालें और Check-In या Check-Out दबाएं'
                    : 'Align face inside the circle, enter mobile number, and tap Check-In or Check-Out'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void startCamera()}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isHindi ? 'कैमरा रीस्टार्ट' : 'Restart Camera'}</span>
              </button>
            </div>

            {/* Camera Preview Viewport */}
            <div className="relative aspect-4/3 sm:aspect-16/10 bg-slate-950 rounded-2xl overflow-hidden border-2 border-slate-800 flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover -scale-x-100 ${
                  cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'
                }`}
              />

              {/* Circular Face Alignment Guide */}
              {cameraStatus === 'active' && (
                <>
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-full border-4 border-dashed border-emerald-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.35)]" />
                  </div>
                  <div className="absolute top-3 left-3 bg-emerald-600/90 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    <span>{isHindi ? 'फ्रंट कैमरा लाइव' : 'Front Camera Live'}</span>
                  </div>
                </>
              )}

              {/* Camera Error / Fallback State */}
              {cameraStatus !== 'active' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-300 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-400">
                    <VideoOff className="w-7 h-7" />
                  </div>
                  <p className="text-xs sm:text-sm max-w-md font-medium">
                    {cameraErrorMsg ||
                      (isHindi ? 'फ्रंट कैमरा शुरू हो रहा है...' : 'Starting front camera...')}
                  </p>
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{isHindi ? 'कैमरा चालू करें' : 'Enable Camera'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Selected Employee Verification Banner */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {matchedEmployee ? (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-800 font-black text-base flex items-center justify-center shrink-0">
                      {matchedEmployee.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-sm font-black text-slate-900">
                        {matchedEmployee.name}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {matchedEmployee.phone} · {matchedEmployee.roleLabel}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    {activeEmployeeTodayRecord ? (
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold ${
                          activeEmployeeTodayRecord.status === 'Present_OnDuty'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        {activeEmployeeTodayRecord.status === 'Present_OnDuty'
                          ? isHindi
                            ? `ड्यूटी पर (In: ${formatTimeIn(activeEmployeeTodayRecord.checkInTime)})`
                            : `On Duty (In: ${formatTimeIn(activeEmployeeTodayRecord.checkInTime)})`
                          : isHindi
                          ? `चेक-आउट पूर्ण (${activeEmployeeTodayRecord.totalHoursWorked ?? 0}h)`
                          : `Checked Out (${activeEmployeeTodayRecord.totalHoursWorked ?? 0}h)`}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
                        {isHindi ? 'आज Check-In बाकी है' : 'Not Checked In Today'}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-500 font-medium flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-slate-400" />
                  <span>
                    {isHindi
                      ? 'दाईं ओर से स्टाफ चुनें या 10 अंकों का मोबाइल नंबर दर्ज करें'
                      : 'Select staff member on the right or enter their 10-digit mobile number'}
                  </span>
                </div>
              )}
            </div>

            {/* Check-In & Check-Out Big Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCheckIn}
                className="py-4 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-black text-sm shadow-sm inline-flex items-center justify-center gap-2.5 transition-all"
              >
                <LogIn className="w-5 h-5" />
                <span>
                  {isHindi ? 'फेस फोटो + Check-In (आने की हाज़िरी)' : 'Capture Face + Check-In'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCheckOut}
                className="py-4 px-5 rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-black text-sm shadow-sm inline-flex items-center justify-center gap-2.5 transition-all"
              >
                <LogOut className="w-5 h-5 text-amber-400" />
                <span>
                  {isHindi ? 'फेस फोटो + Check-Out (जाने की हाज़िरी)' : 'Capture Face + Check-Out'}
                </span>
              </button>
            </div>

            {/* Instant Confirmation / Error Card */}
            {feedback && (
              <div
                className={`p-4 rounded-2xl border flex items-center gap-3.5 ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {feedback.record &&
                (feedback.record.checkOutPhotoDataUrl || feedback.record.checkInPhotoDataUrl) ? (
                  <img
                    src={
                      feedback.record.checkOutPhotoDataUrl || feedback.record.checkInPhotoDataUrl
                    }
                    alt={feedback.record.staffName}
                    className="w-14 h-14 rounded-xl object-cover border-2 border-emerald-400 shrink-0"
                  />
                ) : feedback.type === 'success' ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-6 h-6 text-rose-600 shrink-0" />
                )}
                <div className="flex-1 text-xs sm:text-sm font-bold">{feedback.message}</div>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="p-1 rounded-lg hover:bg-black/5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Right 5 Cols: 10-Digit Mobile Lookup + Branch Staff/Rider List */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-slate-700" />
                <span>{isHindi ? 'स्टाफ / राइडर पहचान' : 'Staff / Rider Identification'}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isHindi
                  ? '10 अंकों का मोबाइल नंबर डालें या नीचे नाम पर क्लिक करें'
                  : 'Type 10-digit mobile number or tap name below'}
              </p>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mobileInput}
                onChange={(e) => {
                  setMobileInput(e.target.value);
                  setFeedback(null);
                }}
                placeholder={
                  isHindi ? '10 अंकों का मोबाइल नंबर या नाम लिखें...' : 'Enter 10-digit mobile or name...'
                }
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {branchEmployees.length === 0 ? (
                <div className="p-6 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 space-y-1.5">
                  <p className="text-xs font-bold text-slate-700">
                    {isHindi
                      ? `${selectedBranch} में अभी कोई अतिरिक्त स्टाफ नहीं जुड़ा है`
                      : `No additional staff added in ${selectedBranch} yet`}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {isHindi
                      ? 'Master Admin या Branch Manager द्वारा नया स्टाफ/राइडर जोड़ते ही वह यहाँ दिखेगा।'
                      : 'Staff and riders created by Master Admin or Branch Manager appear here immediately.'}
                  </p>
                </div>
              ) : (
                branchEmployees.map((emp) => {
                  const isSelected = matchedEmployee?.userId === emp.userId;
                  const todayRec = todayStatusByUserId.get(emp.userId);
                  return (
                    <button
                      key={emp.userId}
                      type="button"
                      onClick={() => {
                        setSelectedEmpId(emp.userId);
                        setMobileInput('');
                        setFeedback(null);
                      }}
                      className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {emp.name}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono truncate">
                          {emp.phone} · {emp.roleLabel}
                        </div>
                      </div>
                      <div className="shrink-0">
                        {todayRec?.status === 'Present_OnDuty' ? (
                          <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800">
                            🟢 {isHindi ? 'ड्यूटी पर' : 'On Duty'}
                          </span>
                        ) : todayRec?.status === 'Checked_Out' ? (
                          <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-slate-200 text-slate-700">
                            ✅ {todayRec.totalHoursWorked ?? 0}h
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                            ⚪ {isHindi ? 'बाकी' : 'Pending'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* =============================================================== */}
      {/* VIEW 2: DAILY & MONTHLY ATTENDANCE REGISTER                     */}
      {/* =============================================================== */}
      {activeView === 'register' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500">
                {isHindi ? 'उपस्थित (Present)' : 'Present'}
              </div>
              <div className="text-2xl font-black font-mono text-slate-900 mt-1">
                {dailyKpis.present}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-emerald-200 p-4">
              <div className="text-xs font-semibold text-emerald-700">
                {isHindi ? 'अभी ड्यूटी पर (On Duty)' : 'Currently On Duty'}
              </div>
              <div className="text-2xl font-black font-mono text-emerald-700 mt-1">
                {dailyKpis.onDuty}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500">
                {isHindi ? 'चेक-आउट पूर्ण' : 'Checked Out'}
              </div>
              <div className="text-2xl font-black font-mono text-slate-800 mt-1">
                {dailyKpis.checkedOut}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-amber-200 p-4">
              <div className="text-xs font-semibold text-amber-700">
                {isHindi ? 'लेट एंट्री (>9:15 AM)' : 'Late Entry (>9:15 AM)'}
              </div>
              <div className="text-2xl font-black font-mono text-amber-700 mt-1">
                {dailyKpis.late}
              </div>
            </div>
          </div>

          {/* Filter & Export Toolbar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setRegisterSubTab('daily')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    registerSubTab === 'daily'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  {isHindi ? 'दैनिक हाज़िरी' : 'Daily Log'}
                </button>
                <button
                  type="button"
                  onClick={() => setRegisterSubTab('monthly')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    registerSubTab === 'monthly'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  {isHindi ? 'मासिक रिपोर्ट (सैलरी)' : 'Monthly Summary'}
                </button>
              </div>

              {registerSubTab === 'daily' ? (
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-800"
                />
              ) : (
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-800"
                />
              )}

              {!lockBranch && (
                <select
                  value={registerBranchFilter}
                  onChange={(e) => setRegisterBranchFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
                >
                  <option value="ALL">{isHindi ? 'सभी हब (All Hubs)' : 'All Hubs'}</option>
                  {BRANCH_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>{isHindi ? 'CSV डाउनलोड करें' : 'Export CSV'}</span>
            </button>
          </div>

          {/* Daily Table */}
          {registerSubTab === 'daily' ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase">
                      <th className="py-3 px-4">{isHindi ? 'स्टाफ / पद' : 'Staff / Role'}</th>
                      <th className="py-3 px-4">{isHindi ? 'ब्रांच' : 'Hub'}</th>
                      <th className="py-3 px-4">{isHindi ? 'Check-In (फोटो + समय)' : 'Check-In'}</th>
                      <th className="py-3 px-4">{isHindi ? 'Check-Out (फोटो + समय)' : 'Check-Out'}</th>
                      <th className="py-3 px-4">{isHindi ? 'कुल घंटे' : 'Hours'}</th>
                      <th className="py-3 px-4">{isHindi ? 'स्थिति' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDailyLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-500">
                          {isHindi
                            ? `${selectedDate} के लिए अभी कोई हाज़िरी दर्ज नहीं है।`
                            : `No attendance logs recorded for ${selectedDate} yet.`}
                        </td>
                      </tr>
                    ) : (
                      filteredDailyLogs.map((log) => (
                        <tr key={log.attendanceId} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{log.staffName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {log.staffPhone} · {log.staffRole}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-700">{log.branchId}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              {log.checkInPhotoDataUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewPhoto({
                                      url: log.checkInPhotoDataUrl!,
                                      caption: `${log.staffName} — Check-In (${formatTimeIn(
                                        log.checkInTime
                                      )})`,
                                    })
                                  }
                                  className="shrink-0"
                                >
                                  <img
                                    src={log.checkInPhotoDataUrl}
                                    alt="Check-In"
                                    className="w-10 h-10 rounded-lg object-cover border border-emerald-300 hover:scale-105 transition-transform"
                                  />
                                </button>
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 text-[10px]">
                                  No Cam
                                </div>
                              )}
                              <div>
                                <div className="font-mono font-bold text-slate-900">
                                  {formatTimeIn(log.checkInTime)}
                                </div>
                                {log.isLate && (
                                  <span className="text-[10px] font-bold text-amber-700">
                                    ⚠ Late (&gt;9:15 AM)
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {log.checkOutTime ? (
                              <div className="flex items-center gap-2.5">
                                {log.checkOutPhotoDataUrl ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewPhoto({
                                        url: log.checkOutPhotoDataUrl!,
                                        caption: `${log.staffName} — Check-Out (${formatTimeIn(
                                          log.checkOutTime
                                        )})`,
                                      })
                                    }
                                    className="shrink-0"
                                  >
                                    <img
                                      src={log.checkOutPhotoDataUrl}
                                      alt="Check-Out"
                                      className="w-10 h-10 rounded-lg object-cover border border-slate-300 hover:scale-105 transition-transform"
                                    />
                                  </button>
                                ) : (
                                  <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 text-[10px]">
                                    No Cam
                                  </div>
                                )}
                                <span className="font-mono font-bold text-slate-900">
                                  {formatTimeIn(log.checkOutTime)}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            {typeof log.totalHoursWorked === 'number'
                              ? `${log.totalHoursWorked}h`
                              : '—'}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                                log.status === 'Present_OnDuty'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              {log.status === 'Present_OnDuty'
                                ? isHindi
                                  ? 'ऑन ड्यूटी'
                                  : 'On Duty'
                                : isHindi
                                ? 'चेक-आउट पूर्ण'
                                : 'Checked Out'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* Monthly Summary Table */
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase">
                      <th className="py-3 px-4">{isHindi ? 'स्टाफ / मोबाइल' : 'Staff / Mobile'}</th>
                      <th className="py-3 px-4">{isHindi ? 'हब' : 'Hub'}</th>
                      <th className="py-3 px-4">{isHindi ? 'उपस्थित दिन' : 'Days Present'}</th>
                      <th className="py-3 px-4">{isHindi ? 'कुल घंटे' : 'Total Hours'}</th>
                      <th className="py-3 px-4">{isHindi ? 'औसत घंटे/दिन' : 'Avg Hrs/Day'}</th>
                      <th className="py-3 px-4">{isHindi ? 'लेट दिन' : 'Late Days'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monthlySummary.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-500">
                          {isHindi
                            ? `${selectedMonth} के लिए अभी कोई मासिक रिकॉर्ड नहीं है।`
                            : `No attendance records found for ${selectedMonth}.`}
                        </td>
                      </tr>
                    ) : (
                      monthlySummary.map((row) => (
                        <tr key={row.staffUserId} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{row.staffName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {row.staffPhone} · {row.staffRole}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-700">{row.branchId}</td>
                          <td className="py-3 px-4 font-mono font-black text-emerald-700">
                            {row.daysPresent}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            {row.totalHours}h
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-700">{row.avgHours}h</td>
                          <td className="py-3 px-4 font-mono font-bold text-amber-700">
                            {row.lateDays}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Enlarged Photo Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="bg-white rounded-3xl p-4 max-w-sm w-full space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-800 truncate">{previewPhoto.caption}</div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewPhoto.url}
              alt={previewPhoto.caption}
              className="w-full rounded-2xl object-cover border border-slate-200"
            />
          </div>
        </div>
      )}
    </div>
  );
};
