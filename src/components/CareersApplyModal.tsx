import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cloud,
  Copy,
  GraduationCap,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  INTERNSHIP_DURATION_OPTIONS,
  InternshipDuration,
  JOB_POSITION_OPTIONS,
  JobApplication,
  JobApplicationStatus,
  JobApplicationType,
  JobPositionRole,
} from '../types';
import { MallStore } from '../services/store';
import { CloudSessionState, FirebaseSyncService } from '../services/firebaseSync';
import { InternshipCertificateModal } from './InternshipCertificateModal';

interface CareersApplyModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultBranchId: string;
  jobApplications: JobApplication[];
  cloudSession: CloudSessionState;
}

const STATUS_META: Record<
  JobApplicationStatus,
  { labelHi: string; badgeClass: string; descHi: string }
> = {
  New: {
    labelHi: 'नया आवेदन प्राप्त',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    descHi: 'आपका आवेदन Dashly HR / Master Admin को भेज दिया गया है।',
  },
  Interview_Scheduled: {
    labelHi: 'इंटरव्यू तय (Interview)',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    descHi: 'HR टीम आपसे कॉल या WhatsApp पर इंटरव्यू के लिए संपर्क करेगी।',
  },
  Selected: {
    labelHi: 'चयनित (Selected)',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    descHi: 'बधाई हो! आपका चयन हो गया है। जॉइनिंग के लिए हब पर संपर्क करें।',
  },
  Joined: {
    labelHi: 'जॉइन कर लिया (Active)',
    badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300',
    descHi: 'आप Dashly Super Mall टीम / इंटर्नशिप बैच में सक्रिय हैं।',
  },
  Completed_Certified: {
    labelHi: 'पूर्ण व सर्टिफाइड 🏆',
    badgeClass: 'bg-emerald-700 text-white border-emerald-800',
    descHi: 'आपका ऑफिशियल Dashly सर्टिफिकेट जारी हो चुका है — नीचे से प्रिंट/PDF डाउनलोड करें।',
  },
  Rejected: {
    labelHi: 'अभी चयन नहीं हुआ',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    descHi: 'इस बैच में चयन नहीं हो पाया। भविष्य की भर्ती के लिए पुनः प्रयास करें।',
  },
};

export const CareersApplyModal: React.FC<CareersApplyModalProps> = ({
  isOpen,
  onClose,
  defaultBranchId,
  jobApplications,
  cloudSession,
}) => {
  const [activeTab, setActiveTab] = useState<'apply' | 'track'>('apply');
  const [applicationType, setApplicationType] = useState<JobApplicationType>('FullTimeJob');
  const [positionRole, setPositionRole] = useState<JobPositionRole>('BranchManager');
  const [internshipDuration, setInternshipDuration] = useState<InternshipDuration>('3_Months');
  const [branchId, setBranchId] = useState<string>(defaultBranchId || 'Banswara');
  const [applicantName, setApplicantName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [cityAddress, setCityAddress] = useState('');
  const [education, setEducation] = useState('');
  const [experienceSummary, setExperienceSummary] = useState('');
  const [expectedSalaryOrStipend, setExpectedSalaryOrStipend] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifyingGoogle, setIsVerifyingGoogle] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedApp, setSubmittedApp] = useState<{
    app: JobApplication;
    syncedToCloud: boolean;
  } | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [trackSearch, setTrackSearch] = useState('');
  const [certificateApp, setCertificateApp] = useState<JobApplication | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (cloudSession.displayName && !applicantName) {
        setApplicantName(cloudSession.displayName);
      }
      if (cloudSession.email && !email) {
        setEmail(cloudSession.email);
      }
    }
  }, [isOpen, cloudSession.displayName, cloudSession.email, applicantName, email]);

  const filteredPositions = useMemo(
    () => JOB_POSITION_OPTIONS.filter((p) => p.type === applicationType),
    [applicationType]
  );

  const handleTypeChange = (nextType: JobApplicationType) => {
    setApplicationType(nextType);
    const firstOption = JOB_POSITION_OPTIONS.find((p) => p.type === nextType);
    if (firstOption) {
      setPositionRole(firstOption.value);
    }
    if (nextType === 'Internship' && internshipDuration === 'None') {
      setInternshipDuration('3_Months');
    }
  };

  // Applications visible to this user in Track Status tab
  const myApplications = useMemo(() => {
    const q = trackSearch.trim().toLowerCase();
    return (jobApplications || []).filter((a) => {
      const isMine =
        (cloudSession.uid && a.ownerUid === cloudSession.uid) ||
        a.ownerUid.startsWith('LOCAL-') ||
        cloudSession.isMasterAdmin;
      if (!isMine) return false;
      if (!q) return true;
      return (
        a.applicationId.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q) ||
        a.applicantName.toLowerCase().includes(q)
      );
    });
  }, [jobApplications, cloudSession.uid, cloudSession.isMasterAdmin, trackSearch]);

  if (!isOpen) return null;

  const handleGoogleVerify = async () => {
    setErrorMsg(null);
    setIsVerifyingGoogle(true);
    const res = await FirebaseSyncService.signInWithGooglePopup();
    setIsVerifyingGoogle(false);
    if (!res.success && res.error) {
      setErrorMsg(
        'Google वेरिफिकेशन पॉपअप ब्लॉक हुआ या बंद हो गया। आप फिर से प्रयास कर सकते हैं या सीधे आवेदन सबमिट कर सकते हैं।'
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      // If user is not Google-verified yet, attempt 1-click Google sign-in first so application syncs live to cloud!
      const liveSession = FirebaseSyncService.getSession();
      if (!liveSession.uid || !liveSession.emailVerified) {
        await FirebaseSyncService.signInWithGooglePopup();
      }

      const res = await MallStore.submitJobApplication({
        applicationType,
        positionRole,
        internshipDuration: applicationType === 'Internship' ? internshipDuration : 'None',
        branchId,
        applicantName,
        phone,
        email,
        cityAddress,
        education,
        experienceSummary,
        expectedSalaryOrStipend,
      });

      if (!res.success || !res.application) {
        setErrorMsg(res.error || 'आवेदन सबमिट नहीं हो पाया। कृपया सभी जरूरी जानकारी भरें।');
        setIsSubmitting(false);
        return;
      }

      setSubmittedApp({
        app: res.application,
        syncedToCloud: Boolean(res.syncedToCloud),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedApp(null);
    setErrorMsg(null);
    setExperienceSummary('');
    setExpectedSalaryOrStipend('');
  };

  const handleCopyId = (id: string) => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const getWhatsAppConfirmHref = (app: JobApplication) => {
    const pos = JOB_POSITION_OPTIONS.find((p) => p.value === app.positionRole);
    const dur = INTERNSHIP_DURATION_OPTIONS.find((d) => d.value === app.internshipDuration);
    const text = `नमस्ते Dashly Super Mall HR टीम,\nमैंने ${
      app.applicationType === 'Internship'
        ? `इंटर्नशिप (${dur?.labelHi || app.internshipDuration})`
        : 'फुल-टाइम नौकरी'
    } के लिए आवेदन किया है।\n• आवेदन ID: ${app.applicationId}\n• नाम: ${app.applicantName}\n• पद: ${
      pos?.labelHi || app.positionRole
    }\n• पसंदीदा शाखा: ${app.branchId}\n• मोबाइल: ${app.phone}`;
    return `https://wa.me/919414000001?text=${encodeURIComponent(text)}`;
  };

  return (
    <>
      <div className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
        <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-emerald-100 overflow-hidden my-auto max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6 text-amber-300" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black tracking-tight leading-tight">
                  Dashly Careers &amp; Internship Portal
                </h2>
                <p className="text-[11px] sm:text-xs text-emerald-200 font-medium">
                  नौकरी व इंटर्नशिप (3 / 6 / 12 महीने) — बांसवाड़ा • सागवाड़ा • डूंगरपुर
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              aria-label="Close careers modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Sub-Navigation Tabs */}
          <div className="px-5 pt-3 pb-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('apply')}
              className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeTab === 'apply'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Briefcase className="w-4 h-4" />
              नया आवेदन करें (Apply Now)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('track')}
              className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeTab === 'track'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              मेरे आवेदन व स्टेटस ({myApplications.length})
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            {activeTab === 'apply' ? (
              submittedApp ? (
                /* Success Card */
                <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-6 text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-emerald-950">
                      आवेदन सफलतापूर्वक जमा हो गया!
                    </h3>
                    <p className="text-xs sm:text-sm text-emerald-800 mt-1">
                      आपका फॉर्म Dashly Super Mall की HR और Master Admin टीम को मिल गया है।
                    </p>
                  </div>

                  <div className="bg-white border border-emerald-200 rounded-xl p-4 inline-flex flex-col items-center gap-2 shadow-sm">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      आपका आवेदन नंबर (Application ID)
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-mono font-black text-emerald-900">
                        {submittedApp.app.applicationId}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyId(submittedApp.app.applicationId)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedId ? 'कॉपी हुआ' : 'कॉपी'}
                      </button>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        submittedApp.syncedToCloud
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {submittedApp.syncedToCloud
                        ? '☁️ लाइव क्लाउड में सेव हो गया — एडमिन तुरंत देख सकते हैं'
                        : '📱 डिवाइस पर सेव हुआ — नीचे WhatsApp पर भी भेज दें'}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                    <a
                      href={getWhatsAppConfirmHref(submittedApp.app)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition"
                    >
                      <MessageCircle className="w-4 h-4" />
                      WhatsApp पर HR को भेजें
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('track');
                        setSubmittedApp(null);
                      }}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-extrabold cursor-pointer transition"
                    >
                      अपना स्टेटस देखें
                    </button>
                    <button
                      type="button"
                      onClick={resetForm}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer transition"
                    >
                      नया आवेदन भरें
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Cloud Verification Strip */}
                  <div
                    className={`rounded-2xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      cloudSession.emailVerified
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-amber-50 border-amber-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Cloud
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          cloudSession.emailVerified ? 'text-emerald-600' : 'text-amber-600'
                        }`}
                      />
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">
                          {cloudSession.emailVerified
                            ? `Google वेरिफाइड: ${cloudSession.email}`
                            : 'लाइव क्लाउड सिंक के लिए 1-क्लिक Google वेरिफिकेशन'}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {cloudSession.emailVerified
                            ? 'आपका आवेदन सीधे Master Admin के मोबाइल/लैपटॉप पर दिखेगा और आप कभी भी स्टेटस व सर्टिफिकेट देख सकेंगे।'
                            : 'सबमिट करने पर Google वेरिफिकेशन से आपका फॉर्म तुरंत ऑनलाइन सेव हो जाएगा।'}
                        </p>
                      </div>
                    </div>
                    {!cloudSession.emailVerified && (
                      <button
                        type="button"
                        disabled={isVerifyingGoogle}
                        onClick={handleGoogleVerify}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold shrink-0 cursor-pointer transition disabled:opacity-60"
                      >
                        {isVerifyingGoogle ? 'कनेक्ट हो रहा है...' : 'Google वेरिफाई करें'}
                      </button>
                    )}
                  </div>

                  {/* Step 1: Choose Full-Time Job vs Internship */}
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-2">
                      1. आप किसके लिए आवेदन करना चाहते हैं?
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleTypeChange('FullTimeJob')}
                        className={`text-left p-3.5 rounded-2xl border-2 transition cursor-pointer ${
                          applicationType === 'FullTimeJob'
                            ? 'border-emerald-600 bg-emerald-50/80 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Briefcase className="w-4 h-4 text-emerald-700" />
                          <span className="text-sm font-black text-slate-900">
                            फुल-टाइम नौकरी (Job)
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          मैनेजर, सुपरवाइजर, वेयरहाउस, कैशियर, पैकिंग व डिलीवरी राइडर पद
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTypeChange('Internship')}
                        className={`text-left p-3.5 rounded-2xl border-2 transition cursor-pointer ${
                          applicationType === 'Internship'
                            ? 'border-amber-500 bg-amber-50/80 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <GraduationCap className="w-4 h-4 text-amber-700" />
                          <span className="text-sm font-black text-slate-900">
                            इंटर्नशिप (3 / 6 / 12 महीने)
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          कॉलेज छात्रों व फ्रेशर्स के लिए प्रैक्टिकल ट्रेनिंग + ऑफिशियल सर्टिफिकेट
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Step 2: Internship Duration Selector (only for Internship) */}
                  {applicationType === 'Internship' && (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 space-y-2.5">
                      <label className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
                        <Clock className="w-4 h-4 text-amber-600" />
                        इंटर्नशिप की अवधि चुनें (Duration):
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {INTERNSHIP_DURATION_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setInternshipDuration(opt.value)}
                            className={`text-left p-3 rounded-xl border-2 transition cursor-pointer ${
                              internshipDuration === opt.value
                                ? 'border-amber-600 bg-white shadow-sm'
                                : 'border-amber-200/80 bg-white/60 hover:bg-white'
                            }`}
                          >
                            <p className="text-xs font-black text-slate-900">{opt.labelHi}</p>
                            <p className="text-[10px] text-slate-600 mt-0.5 leading-snug">
                              {opt.highlightHi}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Step 3: Role & Preferred Branch */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        {applicationType === 'Internship'
                          ? 'इंटर्नशिप विभाग / ट्रैक चुनें *'
                          : 'पद चुनें (Position) *'}
                      </label>
                      <select
                        value={positionRole}
                        onChange={(e) => setPositionRole(e.target.value as JobPositionRole)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        {filteredPositions.map((pos) => (
                          <option key={pos.value} value={pos.value}>
                            {pos.emoji} {pos.labelHi}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        पसंदीदा शाखा / हब (Branch) *
                      </label>
                      <select
                        value={branchId}
                        onChange={(e) => setBranchId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="Banswara">📍 बांसवाड़ा हब (Banswara)</option>
                        <option value="Sagwara">📍 सागवाड़ा हब (Sagwara)</option>
                        <option value="Dungarpur">📍 डूंगरपुर हब (Dungarpur)</option>
                        <option value="ALL">🌐 कोई भी शाखा (तीनों हब के लिए तैयार)</option>
                      </select>
                    </div>
                  </div>

                  {/* Step 4: Applicant Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        आपका पूरा नाम *
                      </label>
                      <input
                        type="text"
                        required
                        value={applicantName}
                        onChange={(e) => setApplicantName(e.target.value)}
                        placeholder="जैसे: राहुल पाटीदार"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        मोबाइल / WhatsApp नंबर (10 अंक) *
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="जैसे: 9829012345"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        शिक्षा / योग्यता (Education) *
                      </label>
                      <input
                        type="text"
                        required
                        value={education}
                        onChange={(e) => setEducation(e.target.value)}
                        placeholder="जैसे: 12th, B.Com, BBA, MBA, BCA"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        ईमेल (वैकल्पिक — Gmail हो तो लिखें)
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="example@gmail.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        शहर / गांव व पता *
                      </label>
                      <input
                        type="text"
                        required
                        value={cityAddress}
                        onChange={(e) => setCityAddress(e.target.value)}
                        placeholder="जैसे: मोहन कॉलोनी, बांसवाड़ा"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        {applicationType === 'Internship'
                          ? 'अपेक्षित स्टाइपेंड / ट्रेनिंग मोड (वैकल्पिक)'
                          : 'अपेक्षित सैलरी (वैकल्पिक)'}
                      </label>
                      <input
                        type="text"
                        value={expectedSalaryOrStipend}
                        onChange={(e) => setExpectedSalaryOrStipend(e.target.value)}
                        placeholder={
                          applicationType === 'Internship'
                            ? 'जैसे: स्टाइपेंड या सर्टिफिकेट ट्रेनिंग'
                            : 'जैसे: ₹15,000 - ₹25,000 / माह'
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1">
                      अनुभव / स्किल्स (Experience / Resume Summary)
                    </label>
                    <textarea
                      rows={3}
                      value={experienceSummary}
                      onChange={(e) => setExperienceSummary(e.target.value)}
                      placeholder="अपने पिछले काम, कंप्यूटर/मोबाइल ज्ञान, या आप Dashly Super Mall में क्या सीखना/करना चाहते हैं — संक्षेप में लिखें..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 text-white font-black text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    {isSubmitting
                      ? 'आवेदन जमा हो रहा है...'
                      : applicationType === 'Internship'
                      ? 'इंटर्नशिप आवेदन सबमिट करें'
                      : 'नौकरी आवेदन सबमिट करें'}
                  </button>
                </form>
              )
            ) : (
              /* Track Status Tab */
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={trackSearch}
                      onChange={(e) => setTrackSearch(e.target.value)}
                      placeholder="आवेदन ID (APP-...) या मोबाइल नंबर से खोजें..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  {!cloudSession.emailVerified && (
                    <button
                      type="button"
                      onClick={handleGoogleVerify}
                      className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer transition"
                    >
                      Google से लाइव स्टेटस देखें
                    </button>
                  )}
                </div>

                {myApplications.length === 0 ? (
                  <div className="text-center py-10 bg-slate-50 border border-dashed border-slate-300 rounded-2xl space-y-2">
                    <UserCheck className="w-10 h-10 text-slate-400 mx-auto" />
                    <p className="text-sm font-extrabold text-slate-700">
                      अभी कोई आवेदन नहीं मिला
                    </p>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      यदि आपने पहले दूसरे मोबाइल से आवेदन किया था, तो ऊपर दिए बटन से उसी Google खाते से साइन-इन करें।
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myApplications.map((app) => {
                      const pos = JOB_POSITION_OPTIONS.find((p) => p.value === app.positionRole);
                      const dur = INTERNSHIP_DURATION_OPTIONS.find(
                        (d) => d.value === app.internshipDuration
                      );
                      const st = STATUS_META[app.status] || STATUS_META.New;
                      return (
                        <div
                          key={app.applicationId}
                          className="border border-slate-200 rounded-2xl p-4 bg-white shadow-sm space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-xs font-black text-emerald-900 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                                  {app.applicationId}
                                </span>
                                <span className="text-xs font-extrabold text-slate-900">
                                  {pos ? `${pos.emoji} ${pos.labelHi}` : app.positionRole}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                                <span>{app.applicantName}</span>
                                <span>•</span>
                                <span className="inline-flex items-center gap-0.5">
                                  <MapPin className="w-3 h-3" /> {app.branchId}
                                </span>
                                {app.applicationType === 'Internship' && dur && (
                                  <>
                                    <span>•</span>
                                    <span className="font-bold text-amber-700">{dur.labelHi}</span>
                                  </>
                                )}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-extrabold px-2.5 py-1 rounded-xl border ${st.badgeClass}`}
                            >
                              {st.labelHi}
                            </span>
                          </div>

                          <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2">
                            {st.descHi}
                          </p>

                          {app.interviewNote && (
                            <div className="text-xs text-amber-950 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                              <strong>HR संदेश:</strong> {app.interviewNote}
                            </div>
                          )}

                          {app.status === 'Completed_Certified' && (
                            <div className="pt-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => setCertificateApp(app)}
                                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer transition"
                              >
                                <Award className="w-4 h-4" />
                                सर्टिफिकेट देखें / PDF प्रिंट करें
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Printable Certificate Preview */}
      <InternshipCertificateModal
        application={certificateApp}
        onClose={() => setCertificateApp(null)}
      />
    </>
  );
};
