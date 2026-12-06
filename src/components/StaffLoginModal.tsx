import React, { useState, useEffect } from 'react';
import {
  Lock,
  Smartphone,
  ShieldCheck,
  X,
  UserCheck,
  ArrowRight,
  KeyRound,
  AlertCircle,
  Eye,
  EyeOff,
  Clock,
} from 'lucide-react';
import { StaffUser, PortalMode } from '../types';
import { MallStore, isSandboxPreviewHost, formatLockoutDurationHi } from '../services/store';
import { FirebaseSyncService } from '../services/firebaseSync';

interface StaffLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentStaffUser: StaffUser | null;
  onLoginSuccess: (staff: StaffUser, targetPortal: PortalMode) => void;
}

export const StaffLoginModal: React.FC<StaffLoginModalProps> = ({
  isOpen,
  onClose,
  currentStaffUser,
  onLoginSuccess,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lockStatus, setLockStatus] = useState(() => MallStore.getAuthLockoutStatus('staff'));

  useEffect(() => {
    if (!isOpen) return;
    setLockStatus(MallStore.getAuthLockoutStatus('staff'));
    const timer = window.setInterval(() => {
      const next = MallStore.getAuthLockoutStatus('staff');
      setLockStatus(next);
      if (!next.isLocked) {
        setError((prev) => (prev && prev.includes('सुरक्षा लॉक सक्रिय') ? null : prev));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const isSandbox = isSandboxPreviewHost();
  const staffList = isSandbox ? MallStore.getState().staffUsers : [];

  const mapRoleToPortal = (role: StaffUser['role']): PortalMode => {
    if (role === 'MasterAdmin') return 'master_admin';
    if (role === 'GeneralManager' || role === 'BranchManager' || role === 'CashierAccountant') {
      return 'branch_manager';
    }
    if (role === 'WarehouseStaff') return 'warehouse';
    return 'branch_supervisor';
  };

  const handleGoogleCloudStaffLogin = async () => {
    setError(null);
    setSuccessMsg(null);
    setIsGoogleLoading(true);
    try {
      const cloudRes = await FirebaseSyncService.signInWithGooglePopup();
      if (!cloudRes.success) {
        const rawErr = cloudRes.error || '';
        if (rawErr.includes('unauthorized-domain')) {
          setError(
            'Google लॉगिन के लिए यह डोमेन अभी Firebase Auth में जुड़ना बाकी है — कृपया नीचे अपने मोबाइल नंबर व पासवर्ड से लॉगिन करें।'
          );
        } else {
          setError('Google लॉगिन पूरा नहीं हो सका। कृपया पुनः प्रयास करें या मोबाइल नंबर/पासवर्ड उपयोग करें।');
        }
        setIsGoogleLoading(false);
        return;
      }

      const access = await FirebaseSyncService.resolveActiveCloudStaffAccess();
      if (!access) {
        await FirebaseSyncService.signOutFromCloud();
        setError(
          'यह Google / Gmail अकाउंट अभी किसी अधिकृत स्टाफ खाते से लिंक नहीं है। कृपया मास्टर एडमिन या ब्रांच मैनेजर से पहले स्टाफ सूची में अपना Gmail लिंक करवाएं।'
        );
        setIsGoogleLoading(false);
        return;
      }

      const loginRes = MallStore.loginStaffViaVerifiedCloudAccess(access);
      if (loginRes.success && loginRes.staff) {
        const targetMode = mapRoleToPortal(loginRes.staff.role);
        setSuccessMsg(
          `☁️ क्लाउड सत्यापित लॉगिन सफल: ${loginRes.staff.name} (${loginRes.staff.role} · लाइव मल्टी-डिवाइस सिंक चालू)`
        );
        setTimeout(() => {
          onLoginSuccess(loginRes.staff!, targetMode);
          onClose();
          setSuccessMsg(null);
        }, 450);
      } else {
        await FirebaseSyncService.signOutFromCloud();
        setError(loginRes.error || 'यह Google अकाउंट अधिकृत नहीं है।');
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleManualLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = MallStore.loginStaff(email, password);
    setLockStatus(MallStore.getAuthLockoutStatus('staff'));
    if (res.success && res.staff) {
      setSuccessMsg(`सफलतापूर्वक लॉगिन: ${res.staff.name}`);
      const targetMode = mapRoleToPortal(res.staff.role);
      setTimeout(() => {
        onLoginSuccess(res.staff!, targetMode);
        onClose();
        setSuccessMsg(null);
      }, 500);
    } else {
      setError(res.error || 'लॉगिन विफल');
    }
  };

  const handleQuickLogin = (staff: StaffUser) => {
    setError(null);
    MallStore.setCurrentStaff(staff);
    const targetMode = mapRoleToPortal(staff.role);
    setSuccessMsg(`त्वरित लॉगिन: ${staff.name} (${staff.role})`);
    setTimeout(() => {
      onLoginSuccess(staff, targetMode);
      onClose();
      setSuccessMsg(null);
    }, 400);
  };

  const handleLogout = () => {
    MallStore.logoutStaff();
    setEmail('');
    setPassword('');
    setError(null);
    setSuccessMsg('स्टाफ सत्र समाप्त (Logged Out)');
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-6">
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Enterprise Multi-Branch Staff Authentication · Dashly Hub</span>
          </div>

          <h3 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
            <KeyRound className="w-6 h-6 text-amber-400" />
            <span>स्टाफ एवं प्रबंधन लॉगिन (Staff Portal Access)</span>
          </h3>
          <p className="text-xs text-slate-300 mt-1">
            मास्टर एडमिन, ब्रांच मैनेजर, सुपरवाइजर व वेयरहाउस के लिए 10 अंकों के मोबाइल नंबर और पासवर्ड से आसान लॉगिन।
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* Active Session Banner */}
          {currentStaffUser && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">
                  {currentStaffUser.role === 'MasterAdmin'
                    ? '👑'
                    : currentStaffUser.role === 'GeneralManager'
                    ? '🏅'
                    : currentStaffUser.role === 'BranchManager'
                    ? '👔'
                    : currentStaffUser.role === 'WarehouseStaff'
                    ? '📦'
                    : '📋'}
                </div>
                <div>
                  <div className="font-bold text-emerald-950 text-sm">
                    वर्तमान लॉगिन: {currentStaffUser.name}
                  </div>
                  <div className="text-emerald-700">
                    रोल: <strong>{currentStaffUser.role}</strong> · शाखा:{' '}
                    <strong>{currentStaffUser.branchId}</strong> · 📱{' '}
                    <span className="font-mono font-bold">
                      {currentStaffUser.phone.replace(/\D/g, '').slice(-10) || currentStaffUser.phone}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg transition-colors shadow-2xs whitespace-nowrap"
              >
                लॉगआउट करें (Sign Out)
              </button>
            </div>
          )}

          {/* Active Lockout Countdown Banner */}
          {lockStatus.isLocked && (
            <div className="p-3.5 bg-amber-50 border border-amber-300 text-amber-950 rounded-xl flex items-start gap-2.5 text-xs">
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-black">
                  🔒 सुरक्षा लॉगिन लॉक सक्रिय (5 मिनट ऑटो-लॉक)
                </div>
                <div>
                  5 बार गलत प्रयास होने के कारण पासवर्ड लॉगिन अस्थायी रूप से रोका गया है। कृपया{' '}
                  <strong className="font-mono text-rose-700">
                    {formatLockoutDurationHi(lockStatus.remainingSeconds)}
                  </strong>{' '}
                  बाद पुनः प्रयास करें।
                </div>
              </div>
            </div>
          )}

          {/* Feedback messages */}
          {error && !lockStatus.isLocked && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-900 rounded-xl flex items-center gap-2 text-xs">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl flex items-center gap-2 text-xs">
              <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Verified Google Multi-Device Cloud Staff Sign-In */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-amber-50 border border-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>☁️ किसी भी मोबाइल / लैपटॉप से Google क्लाउड स्टाफ लॉगिन</span>
              </div>
              <p className="text-[11px] text-slate-600">
                मास्टर एडमिन, जनरल मैनेजर, ब्रांच मैनेजर, सुपरवाइजर व वेयरहाउस स्टाफ — अपने लिंक किए Gmail से लॉगिन करें और कहीं से भी लाइव स्टॉक व ऑर्डर अपडेट करें।
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleGoogleCloudStaffLogin()}
              disabled={isGoogleLoading}
              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs shadow-xs transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              {isGoogleLoading ? 'क्लाउड सत्यापन हो रहा है...' : 'Google से क्लाउड लॉगिन करें'}
            </button>
          </div>

          {/* Direct Credential Form */}
          <form onSubmit={handleManualLogin} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  मोबाइल नंबर (लॉगिन ID) *
                </label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="10 अंकों का मोबाइल नंबर (जैसे 9829011001)"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  मास्टर एडमिन या मैनेजर द्वारा बनाया गया मोबाइल नंबर डालें (पुराना Email भी चलता है)
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  पासवर्ड / Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="अपना सुरक्षित पासवर्ड दर्ज करें"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
                    aria-label={showPassword ? 'पासवर्ड छुपाएं' : 'पासवर्ड देखें'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {!lockStatus.isLocked && lockStatus.failedAttempts > 0 && (
              <div className="text-[11px] font-semibold text-amber-800 bg-amber-50/80 border border-amber-200 rounded-lg px-3 py-1.5 flex items-center justify-between">
                <span>सुरक्षा सीमा: लगातार 5 गलत प्रयासों पर 5 मिनट का ऑटो-लॉक</span>
                <span className="font-black">बचे प्रयास: {lockStatus.remainingAttempts}/5</span>
              </div>
            )}

            <button
              type="submit"
              disabled={lockStatus.isLocked}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2"
            >
              {lockStatus.isLocked ? (
                <>
                  <Clock className="w-4 h-4 text-amber-200" />
                  <span>लॉगिन लॉक · {formatLockoutDurationHi(lockStatus.remainingSeconds)} शेष</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  <span>पासवर्ड से लॉगिन करें (Log In)</span>
                </>
              )}
            </button>
          </form>

          {/* 1-Click Quick Selector — STRICTLY Sandbox/Local Preview ONLY (Hidden on Live Domain) */}
          {isSandbox ? (
          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <span>⚡ Quick Test Staff Access (केवल प्रीव्यू मोड में)</span>
              </span>
              <span className="text-[11px] text-slate-400">सभी 7 रोल्स उपलब्ध</span>
            </div>

            <div className="space-y-3">
              {/* Master Admin Card */}
              {staffList
                .filter((s) => s.role === 'MasterAdmin')
                .map((admin) => (
                  <div
                    key={admin.userId}
                    onClick={() => handleQuickLogin(admin)}
                    className="p-3 bg-red-50 hover:bg-red-100/80 border border-red-200 rounded-2xl cursor-pointer transition-all flex items-center justify-between group shadow-2xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                        👑
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-red-950 flex items-center gap-1.5">
                          <span>{admin.name}</span>
                          <span className="px-2 py-0.5 bg-red-200/80 text-red-900 rounded-full text-[10px] font-bold">
                            Supreme Command
                          </span>
                        </div>
                        <div className="text-[11px] text-red-700">
                          📱 <code>{admin.phone.replace(/\D/g, '').slice(-10)}</code> · 🔒 सुरक्षित लॉगिन · तीनों शाखाओं का पूर्ण अधिकार
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-red-700 group-hover:translate-x-1 transition-transform" />
                  </div>
                ))}

              {/* 3 Branch Managers Section */}
              <div className="pt-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                  👔 तीनों शाखाओं के ब्रांच मैनेजर (Branch Managers)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {staffList
                    .filter((s) => s.role === 'BranchManager')
                    .map((mgr) => (
                      <div
                        key={mgr.userId}
                        onClick={() => handleQuickLogin(mgr)}
                        className="p-3 bg-indigo-50/70 hover:bg-indigo-100 border border-indigo-200/80 rounded-xl cursor-pointer transition-all group shadow-2xs"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-black text-indigo-950 flex items-center gap-1">
                            <span>👔</span>
                            <span>{mgr.branchId}</span>
                          </span>
                          <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-100 px-1.5 py-0.5 rounded">
                            Manager
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-slate-800 truncate">
                          {mgr.name.split('(')[0]}
                        </div>
                        <div className="text-[10px] text-slate-600 mt-1 font-mono">
                          📱 {mgr.phone.replace(/\D/g, '').slice(-10)} · 🔒 एन्क्रिप्टेड
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* 3 Branch Supervisors Section */}
              <div className="pt-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                  📋 तीनों शाखाओं के सुपरवाइजर (Branch Supervisors - Dispatch & Fleet)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {staffList
                    .filter((s) => s.role === 'BranchSupervisor')
                    .map((sup) => (
                      <div
                        key={sup.userId}
                        onClick={() => handleQuickLogin(sup)}
                        className="p-3 bg-teal-50/70 hover:bg-teal-100 border border-teal-200/80 rounded-xl cursor-pointer transition-all group shadow-2xs"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-black text-teal-950 flex items-center gap-1">
                            <span>📋</span>
                            <span>{sup.branchId}</span>
                          </span>
                          <span className="text-[10px] font-semibold text-teal-700 bg-teal-100 px-1.5 py-0.5 rounded">
                            Supervisor
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-slate-800 truncate">
                          {sup.name.split('(')[0]}
                        </div>
                        <div className="text-[10px] text-slate-600 mt-1 font-mono">
                          📱 {sup.phone.replace(/\D/g, '').slice(-10)} · 🔒 एन्क्रिप्टेड
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* 3 Warehouse Incharges Section */}
              <div className="pt-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                  📦 तीनों शाखाओं के वेयरहाउस इनचार्ज (Warehouse & Inventory Incharges)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {staffList
                    .filter((s) => s.role === 'WarehouseStaff')
                    .map((wh) => (
                      <div
                        key={wh.userId}
                        onClick={() => handleQuickLogin(wh)}
                        className="p-3 bg-cyan-50/70 hover:bg-cyan-100 border border-cyan-200/80 rounded-xl cursor-pointer transition-all group shadow-2xs"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-black text-cyan-950 flex items-center gap-1">
                            <span>📦</span>
                            <span>{wh.branchId}</span>
                          </span>
                          <span className="text-[10px] font-semibold text-cyan-700 bg-cyan-100 px-1.5 py-0.5 rounded">
                            Warehouse
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-slate-800 truncate">
                          {wh.name.split('(')[0]}
                        </div>
                        <div className="text-[10px] text-slate-600 mt-1 font-mono">
                          📱 {wh.phone.replace(/\D/g, '').slice(-10)} · 🔒 एन्क्रिप्टेड
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
          ) : (
            <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                लाइव सुरक्षा लॉक सक्रिय: 5 गलत प्रयासों पर 5 मिनट का ऑटो-लॉक व Firebase सर्वर-साइड सुरक्षा नियम लागू हैं।
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
