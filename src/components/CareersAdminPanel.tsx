import React, { useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  GraduationCap,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  INTERNSHIP_DURATION_OPTIONS,
  JOB_POSITION_OPTIONS,
  JobApplication,
  JobApplicationStatus,
} from '../types';
import { MallStore } from '../services/store';
import { InternshipCertificateModal } from './InternshipCertificateModal';

interface CareersAdminPanelProps {
  applications: JobApplication[];
  branchScope?: string; // 'ALL' or specific branchId
  onConvertToStaff?: (app: JobApplication) => void;
}

const STATUS_BADGES: Record<JobApplicationStatus, { label: string; cls: string }> = {
  New: { label: 'नया आवेदन', cls: 'bg-sky-100 text-sky-900 border-sky-200' },
  Interview_Scheduled: { label: 'इंटरव्यू तय', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
  Selected: { label: 'चयनित (Selected)', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  Joined: { label: 'जॉइन किया (Active)', cls: 'bg-indigo-100 text-indigo-900 border-indigo-300' },
  Completed_Certified: { label: 'सर्टिफाइड 🏆', cls: 'bg-emerald-700 text-white border-emerald-800' },
  Rejected: { label: 'अस्वीकृत', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
};

function addMonthsIso(startIso: string, months: number): string {
  const d = new Date(startIso || Date.now());
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export const CareersAdminPanel: React.FC<CareersAdminPanelProps> = ({
  applications,
  branchScope = 'ALL',
  onConvertToStaff,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'FullTimeJob' | 'Internship'>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>(branchScope);
  const [statusFilter, setStatusFilter] = useState<'ALL' | JobApplicationStatus>('ALL');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [certIssueTarget, setCertIssueTarget] = useState<JobApplication | null>(null);
  const [certStartDate, setCertStartDate] = useState('');
  const [certEndDate, setCertEndDate] = useState('');
  const [viewCertApp, setViewCertApp] = useState<JobApplication | null>(null);
  const [copiedApplyLink, setCopiedApplyLink] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const scopedApps = useMemo(() => {
    const base =
      branchScope !== 'ALL'
        ? (applications || []).filter((a) => a.branchId === branchScope || a.branchId === 'ALL')
        : applications || [];
    return base;
  }, [applications, branchScope]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedApps.filter((a) => {
      if (typeFilter !== 'ALL' && a.applicationType !== typeFilter) return false;
      if (branchFilter !== 'ALL' && a.branchId !== branchFilter && a.branchId !== 'ALL') return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.applicantName.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q) ||
        a.applicationId.toLowerCase().includes(q) ||
        a.positionRole.toLowerCase().includes(q) ||
        a.cityAddress.toLowerCase().includes(q)
      );
    });
  }, [scopedApps, searchQuery, typeFilter, branchFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = scopedApps.length;
    const newCount = scopedApps.filter((a) => a.status === 'New').length;
    const internCount = scopedApps.filter((a) => a.applicationType === 'Internship').length;
    const selectedOrCert = scopedApps.filter(
      (a) =>
        a.status === 'Selected' || a.status === 'Joined' || a.status === 'Completed_Certified'
    ).length;
    return { total, newCount, internCount, selectedOrCert };
  }, [scopedApps]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleStatusUpdate = (app: JobApplication, nextStatus: JobApplicationStatus) => {
    const draftNote =
      noteDrafts[app.applicationId] !== undefined
        ? noteDrafts[app.applicationId]
        : app.interviewNote;
    const res = MallStore.updateJobApplicationStatus(app.applicationId, {
      status: nextStatus,
      interviewNote: draftNote,
    });
    if (res.success) {
      showToast(`${app.applicantName} का स्टेटस "${STATUS_BADGES[nextStatus].label}" अपडेट हुआ।`);
    }
  };

  const openCertIssuer = (app: JobApplication) => {
    const today = new Date().toISOString().slice(0, 10);
    const durOpt = INTERNSHIP_DURATION_OPTIONS.find((d) => d.value === app.internshipDuration);
    const defaultStart = app.startDate || today;
    const defaultEnd =
      app.endDate ||
      (app.applicationType === 'Internship' && durOpt
        ? addMonthsIso(defaultStart, durOpt.months)
        : today);
    setCertStartDate(defaultStart);
    setCertEndDate(defaultEnd);
    setCertIssueTarget(app);
  };

  const handleIssueCertificateConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!certIssueTarget) return;
    const note =
      noteDrafts[certIssueTarget.applicationId] !== undefined
        ? noteDrafts[certIssueTarget.applicationId]
        : certIssueTarget.interviewNote;
    const res = MallStore.issueInternshipCertificate(
      certIssueTarget.applicationId,
      certStartDate,
      certEndDate,
      note
    );
    if (res.success && res.application) {
      setCertIssueTarget(null);
      setViewCertApp(res.application);
      showToast(`🏆 ${res.application.applicantName} का सर्टिफिकेट जारी हो गया!`);
    }
  };

  const handleCopyCareersLink = () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://www.dashlysupermall.com';
    const url = `${origin}/?mode=careers`;
    navigator.clipboard?.writeText(url);
    setCopiedApplyLink(true);
    setTimeout(() => setCopiedApplyLink(false), 2500);
  };

  const buildWhatsAppInviteUrl = (app: JobApplication) => {
    const pos = JOB_POSITION_OPTIONS.find((p) => p.value === app.positionRole);
    const dur = INTERNSHIP_DURATION_OPTIONS.find((d) => d.value === app.internshipDuration);
    const clean10 = app.phone.replace(/\D/g, '').slice(-10);
    const note = noteDrafts[app.applicationId] ?? app.interviewNote ?? '';
    const msg = `नमस्ते ${app.applicantName} जी,\nDashly Super Mall (${app.branchId} हब) में आपके ${
      app.applicationType === 'Internship'
        ? `इंटर्नशिप (${dur?.labelHi || app.internshipDuration})`
        : 'फुल-टाइम नौकरी'
    } आवेदन (${app.applicationId}) — पद: ${pos?.labelHi || app.positionRole} — के संबंध में आपसे संपर्क किया जा रहा है।${
      note ? `\n\nHR नोट: ${note}` : ''
    }\n\nकृपया अपना आधार कार्ड और रिज़्यूमे लेकर हब ऑफिस पधारें।\n— Dashly Super Mall HR टीम`;
    return `https://wa.me/91${clean10}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-5">
      {/* Top Banner + Share Public Apply Link */}
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 rounded-2xl p-5 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <h2 className="text-lg font-black tracking-tight">
              Dashly HR — नौकरी व इंटर्नशिप भर्ती केंद्र (3 / 6 / 12 महीने)
            </h2>
            <p className="text-xs text-emerald-200 mt-0.5">
              ऑनलाइन आवेदन लाइव सिंक होते हैं — आप मोबाइल या लैपटॉप से इंटरव्यू, चयन, स्टाफ जॉइनिंग और सर्टिफिकेट जारी कर सकते हैं।
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopyCareersLink}
          className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 shadow-sm shrink-0 cursor-pointer transition"
        >
          {copiedApplyLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copiedApplyLink ? 'अप्लाई लिंक कॉपी हुआ!' : 'कॉलेज / WhatsApp अप्लाई लिंक कॉपी करें'}
        </button>
      </div>

      {toastMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-extrabold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          {toastMsg}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500">कुल प्राप्त आवेदन</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
        </div>
        <div className="bg-sky-50 rounded-2xl border border-sky-200 p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-sky-700">नए अनदेखे आवेदन</p>
          <p className="text-2xl font-black text-sky-950 mt-1">{stats.newCount}</p>
        </div>
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-amber-800">इंटर्नशिप (3/6/12 माह)</p>
          <p className="text-2xl font-black text-amber-950 mt-1">{stats.internCount}</p>
        </div>
        <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-emerald-800">चयनित / सर्टिफाइड</p>
          <p className="text-2xl font-black text-emerald-950 mt-1">{stats.selectedOrCert}</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="नाम, मोबाइल नंबर, APP ID या शहर से खोजें..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'FullTimeJob' | 'Internship')}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
          >
            <option value="ALL">सभी प्रकार (Job + Internship)</option>
            <option value="FullTimeJob">💼 फुल-टाइम नौकरी</option>
            <option value="Internship">🎓 इंटर्नशिप (3/6/12 माह)</option>
          </select>

          {branchScope === 'ALL' && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
            >
              <option value="ALL">सभी शाखाएं</option>
              <option value="Banswara">बांसवाड़ा</option>
              <option value="Sagwara">सागवाड़ा</option>
              <option value="Dungarpur">डूंगरपुर</option>
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | JobApplicationStatus)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
          >
            <option value="ALL">सभी स्टेटस</option>
            <option value="New">नया आवेदन</option>
            <option value="Interview_Scheduled">इंटरव्यू तय</option>
            <option value="Selected">चयनित (Selected)</option>
            <option value="Joined">जॉइन किया</option>
            <option value="Completed_Certified">सर्टिफाइड 🏆</option>
            <option value="Rejected">अस्वीकृत</option>
          </select>
        </div>
      </div>

      {/* Applications List */}
      {filteredApps.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <Users className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-extrabold text-slate-700">अभी इस फ़िल्टर में कोई आवेदन नहीं है</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            ऊपर दिए <strong>&quot;कॉलेज / WhatsApp अप्लाई लिंक कॉपी करें&quot;</strong> बटन से लिंक शेयर करें — जैसे ही कोई उम्मीदवार नौकरी या 3/6/12 महीने की इंटर्नशिप के लिए फॉर्म भरेगा, वह यहाँ तुरंत लाइव दिखाई देगा।
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredApps.map((app) => {
            const pos = JOB_POSITION_OPTIONS.find((p) => p.value === app.positionRole);
            const dur = INTERNSHIP_DURATION_OPTIONS.find(
              (d) => d.value === app.internshipDuration
            );
            const badge = STATUS_BADGES[app.status] || STATUS_BADGES.New;
            const noteVal =
              noteDrafts[app.applicationId] !== undefined
                ? noteDrafts[app.applicationId]
                : app.interviewNote || '';

            return (
              <div
                key={app.applicationId}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3"
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-black px-2 py-0.5 rounded-lg bg-slate-900 text-amber-300">
                        {app.applicationId}
                      </span>
                      <span
                        className={`text-[11px] font-black px-2.5 py-0.5 rounded-lg border ${
                          app.applicationType === 'Internship'
                            ? 'bg-amber-50 text-amber-900 border-amber-300'
                            : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                        }`}
                      >
                        {app.applicationType === 'Internship'
                          ? `🎓 ${dur?.labelHi || app.internshipDuration}`
                          : '💼 फुल-टाइम नौकरी'}
                      </span>
                      <span className="text-[11px] font-bold text-slate-600 inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-emerald-600" />
                        {app.branchId === 'ALL' ? 'तीनों हब (ALL)' : app.branchId}
                      </span>
                    </div>
                    <h3 className="text-base font-black text-slate-900">
                      {app.applicantName}{' '}
                      <span className="text-xs font-bold text-emerald-800">
                        — {pos ? `${pos.emoji} ${pos.labelHi}` : app.positionRole}
                      </span>
                    </h3>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`text-xs font-extrabold px-3 py-1 rounded-xl border ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(app.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block">मोबाइल / कॉल</span>
                    <a
                      href={`tel:${app.phone}`}
                      className="font-bold text-emerald-800 hover:underline inline-flex items-center gap-1"
                    >
                      <Phone className="w-3 h-3" /> {app.phone}
                    </a>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block">शिक्षा (Education)</span>
                    <span className="font-bold text-slate-800">{app.education}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block">शहर / पता</span>
                    <span className="font-bold text-slate-800">{app.cityAddress}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block">ईमेल / अपेक्षित वेतन</span>
                    <span className="font-semibold text-slate-700 break-all">
                      {app.email || '—'}
                      {app.expectedSalaryOrStipend ? ` · ${app.expectedSalaryOrStipend}` : ''}
                    </span>
                  </div>
                </div>

                {app.experienceSummary && (
                  <p className="text-xs text-slate-700 bg-white border border-slate-200 rounded-xl px-3 py-2">
                    <strong className="text-slate-900">अनुभव / विवरण:</strong> {app.experienceSummary}
                  </p>
                )}

                {/* HR Note + Action Buttons */}
                <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center pt-1">
                  <input
                    type="text"
                    value={noteVal}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [app.applicationId]: e.target.value }))
                    }
                    placeholder="इंटरव्यू तारीख / समय या HR नोट लिखें (उम्मीदवार को दिखेगा)..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(app, 'Interview_Scheduled')}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition"
                    >
                      <Calendar className="w-3.5 h-3.5" /> इंटरव्यू
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(app, 'Selected')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> चयनित
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(app, 'Joined')}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition"
                    >
                      <Briefcase className="w-3.5 h-3.5" /> जॉइन
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(app, 'Rejected')}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition"
                    >
                      <XCircle className="w-3.5 h-3.5" /> रिजेक्ट
                    </button>
                  </div>
                </div>

                {/* Power Actions Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildWhatsAppInviteUrl(app)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp इंटरव्यू संदेश
                    </a>

                    {onConvertToStaff && (
                      <button
                        type="button"
                        onClick={() => onConvertToStaff(app)}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        स्टाफ खाते में जोड़ें
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {app.status === 'Completed_Certified' ? (
                      <button
                        type="button"
                        onClick={() => setViewCertApp(app)}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition shadow-xs"
                      >
                        <Award className="w-4 h-4" />
                        सर्टिफिकेट प्रिंट करें ({app.certificateNumber})
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openCertIssuer(app)}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
                      >
                        <Award className="w-4 h-4 text-amber-700" />
                        सर्टिफिकेट जारी करें
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Certificate Date Picker Mini-Modal */}
      {certIssueTarget && (
        <div className="fixed inset-0 z-[85] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleIssueCertificateConfirm}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-amber-200 overflow-hidden"
          >
            <div className="bg-emerald-950 text-white px-5 py-4 flex items-center gap-2.5">
              <Award className="w-5 h-5 text-amber-400" />
              <div>
                <h3 className="text-sm font-black">ऑफिशियल सर्टिफिकेट जारी करें</h3>
                <p className="text-[11px] text-emerald-200">
                  {certIssueTarget.applicantName} ({certIssueTarget.applicationId})
                </p>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    शुरुआत तारीख (Start Date)
                  </label>
                  <input
                    type="date"
                    required
                    value={certStartDate}
                    onChange={(e) => setCertStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    समाप्ति तारीख (End Date)
                  </label>
                  <input
                    type="date"
                    required
                    value={certEndDate}
                    onChange={(e) => setCertEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-200">
                जारी करते ही एक यूनिक <strong>CERT-DASHLY-...</strong> नंबर बनेगा, क्लाउड में सेव होगा और उम्मीदवार अपने पोर्टल से भी इसे डाउनलोड कर सकेगा।
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCertIssueTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Award className="w-4 h-4 text-amber-300" />
                  जारी करें व प्रिंट देखें
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Printable Certificate View */}
      <InternshipCertificateModal
        application={viewCertApp}
        onClose={() => setViewCertApp(null)}
      />
    </div>
  );
};
