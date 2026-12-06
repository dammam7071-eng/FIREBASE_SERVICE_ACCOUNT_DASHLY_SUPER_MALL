import React, { useState, useEffect } from 'react';
import {
  Store,
  ShieldCheck,
  CreditCard,
  Building,
  CheckCircle,
  AlertCircle,
  Search,
  ArrowRight,
  Phone,
  Sparkles,
  Lock,
  X,
  FileCheck,
  Zap,
  Info,
  MapPin,
  Clock,
} from 'lucide-react';
import { User, ProductCategory } from '../types';
import { MallStore, CITY_LOCAL_ZONES, formatLockoutDurationHi } from '../services/store';

interface VendorAuthOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  allVendors: User[];
  onSelectVendor: (vendorId: string) => void;
  defaultTab?: 'new' | 'existing';
  allowCreate?: boolean;
}

export const VendorAuthOnboardingModal: React.FC<VendorAuthOnboardingModalProps> = ({
  isOpen,
  onClose,
  allVendors,
  onSelectVendor,
  defaultTab = 'existing',
  allowCreate = false,
}) => {
  const [activeTab, setActiveTab] = useState<'new' | 'existing'>(
    allowCreate ? defaultTab : 'existing'
  );
  const effectiveTab: 'new' | 'existing' = allowCreate ? activeTab : 'existing';

  // Existing Vendor Login States
  const [existingMobile, setExistingMobile] = useState('');
  const [existingPin, setExistingPin] = useState('');
  const [selectedExistingId, setSelectedExistingId] = useState(allVendors[0]?.userId || '');
  const [loginError, setLoginError] = useState<string | null>(null);

  // New Vendor Smart Registration States
  const [aadhaarInput, setAadhaarInput] = useState('');
  const [panInput, setPanInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<{
    verified: boolean;
    isGst: boolean;
    gstin?: string;
    tradeName?: string;
    legalName?: string;
    panNumber: string;
    taxMessage: string;
  } | null>(null);

  // Shop details
  const [shopName, setShopName] = useState('');
  const [proprietorName, setProprietorName] = useState('');
  const [phone, setPhone] = useState('');
  const [branchId, setBranchId] = useState('Banswara');
  const [shopZoneId, setShopZoneId] = useState(CITY_LOCAL_ZONES.Banswara[0].id);
  const [customGpsCoords, setCustomGpsCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [gpsStatusText, setGpsStatusText] = useState<string | null>(null);
  const [category, setCategory] = useState<ProductCategory>('DailyNeeds');
  const [closingTime, setClosingTime] = useState('21:30');
  const [selfDelivery, setSelfDelivery] = useState(false);
  const [bankAccountHolder, setBankAccountHolder] = useState('');
  const [bankHolderTouched, setBankHolderTouched] = useState(false);
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfscCode, setBankIfscCode] = useState('');
  const [enrolmentId, setEnrolmentId] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [taxDeclarationAccepted, setTaxDeclarationAccepted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [vendorLockStatus, setVendorLockStatus] = useState(() =>
    MallStore.getAuthLockoutStatus('vendor')
  );

  useEffect(() => {
    if (!isOpen) return;
    setVendorLockStatus(MallStore.getAuthLockoutStatus('vendor'));
    const timer = window.setInterval(() => {
      const next = MallStore.getAuthLockoutStatus('vendor');
      setVendorLockStatus(next);
      if (!next.isLocked) {
        setLoginError((prev) => (prev && prev.includes('सुरक्षा लॉक सक्रिय') ? null : prev));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const branchZones = CITY_LOCAL_ZONES[branchId] || CITY_LOCAL_ZONES.Banswara;
  const activeShopZone = branchZones.find((z) => z.id === shopZoneId) || branchZones[0];
  const resolvedShopLocation = customGpsCoords || {
    latitude: activeShopZone.lat,
    longitude: activeShopZone.lon,
  };
  const computedDeliveryRadiusKM =
    (verificationResult && !verificationResult.isGst) ||
    selfDelivery ||
    category === 'HotSnacks'
      ? 2
      : 15;

  const handleCaptureShopGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatusText('इस ब्राउज़र में GPS उपलब्ध नहीं है — कृपया ऊपर से इलाका चुनें।');
      return;
    }
    setGpsStatusText('दुकान की GPS लोकेशन ली जा रही है...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomGpsCoords({
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
        });
        setGpsStatusText(
          `✅ लाइव GPS सेव (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        );
      },
      () => {
        setGpsStatusText('GPS अनुमति नहीं मिली — ऊपर से बांसवाड़ा/शहर का इलाका चुन लें।');
      },
      { timeout: 6000 }
    );
  };

  const normalizePersonName = (s: string) =>
    s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim();
  const hasBothNames = Boolean(proprietorName.trim() && bankAccountHolder.trim());
  const isBankNameMatched =
    hasBothNames &&
    normalizePersonName(proprietorName) === normalizePersonName(bankAccountHolder);
  const isEnrolmentValid = /^[A-Z0-9]{15}$/.test(enrolmentId.trim().toUpperCase());

  // Smart Aadhaar / PAN Verification with automated GST detection
  const handleVerifyAadhaarPan = (customPan?: string) => {
    const rawPan = (customPan || panInput || '').trim().toUpperCase();
    const rawAadhaar = aadhaarInput.trim().replace(/[^0-9]/g, '');

    setSubmitError(null);
    if (!rawPan && rawAadhaar.length < 12) {
      setSubmitError('कृपया 12-अंकों का आधार नंबर अथवा 10-अंकों का पैन कार्ड नंबर दर्ज करें।');
      return;
    }

    setIsVerifying(true);
    setVerificationResult(null);

    setTimeout(() => {
      setIsVerifying(false);

      // Intelligent GST Detection rule:
      // If PAN ends in certain digits or contains 'GST' or if user enters GSTIN-like or tests GST
      const isGstMerchant =
        rawPan.includes('GST') ||
        rawPan.startsWith('08') ||
        rawPan.endsWith('1ZM') ||
        rawPan === 'AABCS9821R' ||
        (rawPan.length === 10 && ['C', 'F', 'T'].includes(rawPan[3]));

      const resolvedPan = (rawPan || 'ABCDE' + (rawAadhaar.slice(-4) || '1234') + 'F').slice(0, 10);

      if (isGstMerchant) {
        const detectedGstin = `08${resolvedPan.slice(0, 10)}1ZM`;
        const defaultName = proprietorName || 'कैलाश चंद्र पाटीदार';
        setVerificationResult({
          verified: true,
          isGst: true,
          gstin: detectedGstin,
          tradeName: 'मेसर्स ' + (shopName || 'बांसवाड़ा रिटेल मार्ट'),
          legalName: defaultName,
          panNumber: resolvedPan,
          taxMessage:
            'जीएसटीएन पोर्टल पर सक्रिय GST पंजीकरण पाया गया। सिस्टम ने स्वचालित रूप से "GST पंजीकृत फर्म (10% कमीशन + 1% TCS Sec 52)" निर्धारित किया है।',
        });
        if (!proprietorName) setProprietorName(defaultName);
        if (!bankHolderTouched && !bankAccountHolder) setBankAccountHolder(defaultName);
      } else {
        const defaultName = proprietorName || 'मोहन लाल शर्मा';
        setVerificationResult({
          verified: true,
          isGst: false,
          panNumber: resolvedPan,
          taxMessage:
            'आधार-पैन लिंक सत्यापित। कोई सक्रिय GST पंजीकरण नहीं मिला। सिस्टम ने स्वतः "Non-GST छोटी दुकान (केवल राज्य के भीतर बिक्री · Sec 52 TCS से मुक्त)" निर्धारित किया है। कृपया नीचे 15-अंकीय फ्री Enrolment ID दर्ज करें।',
        });
        if (!proprietorName) setProprietorName(defaultName);
        if (!bankHolderTouched && !bankAccountHolder) setBankAccountHolder(defaultName);
      }
    }, 900);
  };

  // Submit New Vendor Onboarding
  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!verificationResult) {
      setSubmitError('कृपया पहले आधार अथवा पैन कार्ड से GST स्टेटस सत्यापित करें।');
      return;
    }
    if (!shopName.trim() || !proprietorName.trim() || !phone.trim()) {
      setSubmitError('दुकान का नाम, प्रोपराइटर का नाम और मोबाइल नंबर अनिवार्य हैं।');
      return;
    }
    if (!verificationResult.isGst && !isEnrolmentValid) {
      setSubmitError(
        'Non-GST वेंडर के लिए www.gst.gov.in की 15-अंकीय फ्री Enrolment ID अनिवार्य है।'
      );
      return;
    }
    if (!isBankNameMatched) {
      setSubmitError(
        'बैंक नाम मिलान लॉक: PAN / संचालक का नाम और बैंक खाताधारक का नाम बिल्कुल एक समान होना अनिवार्य है।'
      );
      return;
    }
    if (!taxDeclarationAccepted) {
      setSubmitError('कृपया कानूनी टैक्स ज़िम्मेदारी घोषणा-पत्र (Self-Declaration) पर टिक करें।');
      return;
    }

    const res = MallStore.registerVendor({
      shopName: shopName.trim(),
      name: proprietorName.trim(),
      phone: phone.trim(),
      branchId,
      isGstRegistered: verificationResult.isGst,
      gstin: verificationResult.gstin || '',
      panNumber: verificationResult.panNumber,
      enrolmentId: verificationResult.isGst ? undefined : enrolmentId.trim().toUpperCase(),
      fssaiNumber: fssaiNumber.replace(/\D/g, '') || undefined,
      taxDeclarationAccepted,
      categoryType: category,
      closingTime,
      isSelfDeliveryEnabled: selfDelivery || computedDeliveryRadiusKM <= 2,
      location: resolvedShopLocation,
      shopAreaLabel: customGpsCoords ? `${activeShopZone.label} (GPS)` : activeShopZone.label,
      deliveryRadiusKM: computedDeliveryRadiusKM,
      bankAccountHolder: bankAccountHolder.trim(),
      bankName: bankName.trim(),
      bankAccountNumber: bankAccountNumber.trim(),
      bankIfscCode: bankIfscCode.trim().toUpperCase(),
    });

    if (res.success && res.vendor) {
      onSelectVendor(res.vendor.userId);
      onClose();
    } else {
      setSubmitError(res.error || 'वेंडर पंजीकरण में समस्या आई।');
    }
  };

  // Handle Existing Vendor Login (Protected by 5-attempt / 5-minute lockout)
  const handleExistingLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = MallStore.authenticateVendor({
      mobile: existingMobile,
      selectedVendorId: selectedExistingId,
      pin: existingPin,
      vendorsList: allVendors,
    });
    setVendorLockStatus(MallStore.getAuthLockoutStatus('vendor'));

    if (!res.success || !res.vendor) {
      setLoginError(res.error || 'लॉगिन असफल रहा। कृपया सही विवरण दर्ज करें।');
      return;
    }

    onSelectVendor(res.vendor.userId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden my-6">
        {/* Top Header */}
        <div className="bg-gradient-to-r from-slate-950 via-blue-950 to-slate-900 text-white p-6 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 text-blue-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Store className="w-4 h-4" />
            <span>डैशली वेंडर पोर्टल & प्ले स्टोर ऐप एक्सेस</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black tracking-tight">
            वेंडर लॉगिन व स्मार्ट ऑनबोर्डिंग
          </h3>
          <p className="text-xs text-slate-300 mt-1">
            आधार व पैन कार्ड द्वारा ऑटोमैटिक GST/Non-GST पहचान प्रणाली
          </p>
        </div>

        {/* Mode Switcher: New Vendor Onboarding ONLY for Master Admin */}
        {allowCreate ? (
          <div className="flex border-b border-slate-200 bg-slate-50 p-2 gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('new')}
              className={`flex-1 py-3 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
                effectiveTab === 'new'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>🟢 नया वेंडर जोड़ें (Master Admin)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('existing')}
              className={`flex-1 py-3 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
                effectiveTab === 'existing'
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Building className="w-4 h-4 text-blue-300" />
              <span>🔵 पंजीकृत वेंडर सूची ({allVendors.length})</span>
            </button>
          </div>
        ) : (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-3 flex items-center gap-2 text-xs font-bold text-amber-950">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              🔒 नया वेंडर या राइडर खाता स्वयं नहीं बनाया जा सकता — केवल Master Admin (डैशली ऑफिस) ही नई ID बना सकते हैं।
            </span>
          </div>
        )}

        {/* TAB 1: NEW VENDOR SMART AADHAAR / GST ONBOARDING (MASTER ADMIN ONLY) */}
        {allowCreate && effectiveTab === 'new' && (
          <form onSubmit={handleRegisterSubmit} className="p-6 space-y-5 text-xs">
            {submitError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{submitError}</span>
              </div>
            )}

            {/* STEP 1: AADHAAR & PAN SMART VERIFICATION */}
            <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-blue-600" />
                  <span className="font-black text-xs text-blue-950 uppercase tracking-wider">
                    चरण 1: आधार व पैन कार्ड से ऑटोमैटिक GST जांच
                  </span>
                </div>
                <span className="text-[10px] font-bold text-blue-700 bg-white border border-blue-200 px-2 py-0.5 rounded-full">
                  स्मार्ट ऑटो-डिटेक्ट
                </span>
              </div>

              <p className="text-[11px] text-blue-800 leading-relaxed">
                आधार अथवा पैन दर्ज करें। सिस्टम स्वचालित जांच करेगा कि आपका GST बना है या नहीं, ताकि आप किसी लूप या टैक्स उलझन में न रहें:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    आधार कार्ड नंबर (12 अंक)
                  </label>
                  <input
                    type="text"
                    maxLength={14}
                    placeholder="उदा. 4819 2831 9920"
                    value={aadhaarInput}
                    onChange={(e) => setAadhaarInput(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-xs focus:ring-2 focus:ring-blue-500/20 focus:outline-none bg-white"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    पैन कार्ड नंबर (PAN - 10 अंक)
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="उदा. ABCDE1234F"
                    value={panInput}
                    onChange={(e) => setPanInput(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-xs uppercase focus:ring-2 focus:ring-blue-500/20 focus:outline-none bg-white"
                  />
                </div>
              </div>

              {/* Quick sample test buttons */}
              <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-500">
                <span className="font-semibold">क्विक डेमो:</span>
                <button
                  type="button"
                  onClick={() => {
                    setPanInput('AABCS9821R');
                    handleVerifyAadhaarPan('AABCS9821R');
                  }}
                  className="text-blue-700 hover:text-blue-900 font-bold underline"
                >
                  GST वेंडर जांचें
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => {
                    setPanInput('ABCDE7788P');
                    handleVerifyAadhaarPan('ABCDE7788P');
                  }}
                  className="text-emerald-700 hover:text-emerald-900 font-bold underline"
                >
                  Non-GST छोटी दुकान जांचें
                </button>
              </div>

              {/* Verify Trigger Button */}
              <button
                type="button"
                disabled={isVerifying}
                onClick={() => handleVerifyAadhaarPan()}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                {isVerifying ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>सरकारी GSTN व NSDL पोर्टल पर जांच हो रही है...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>सत्यापित करें व GST स्टेटस स्वतः पता लगाएं</span>
                  </>
                )}
              </button>

              {/* Verification Feedback Banner */}
              {verificationResult && (
                <div
                  className={`p-4 rounded-xl border text-xs space-y-1.5 animate-in fade-in ${
                    verificationResult.isGst
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-indigo-50 border-indigo-300 text-indigo-950'
                  }`}
                >
                  <div className="flex items-center justify-between font-black">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle
                        className={`w-4 h-4 ${
                          verificationResult.isGst ? 'text-emerald-600' : 'text-indigo-600'
                        }`}
                      />
                      <span>
                        {verificationResult.isGst
                          ? '✅ GST पंजीकृत फर्म सत्यापित!'
                          : 'ℹ️ Non-GST छोटी दुकान सत्यापित!'}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-slate-200">
                      PAN: {verificationResult.panNumber}
                    </span>
                  </div>

                  {verificationResult.gstin && (
                    <div className="font-mono font-bold text-emerald-800 text-[11px]">
                      GSTIN: {verificationResult.gstin}
                    </div>
                  )}

                  <p className="text-[11px] leading-relaxed opacity-90">
                    {verificationResult.taxMessage}
                  </p>
                </div>
              )}

              {/* LOCK #1: Non-GST 15-Digit Enrolment ID + Free 5-Min GST Portal Guide */}
              {verificationResult && !verificationResult.isGst && (
                <div className="p-4 rounded-xl bg-amber-50/90 border border-amber-300 space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 font-black text-amber-950 text-xs">
                      <FileCheck className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>सुरक्षा लॉक #1: 15-अंकीय Non-GST Enrolment ID (अनिवार्य) *</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEnrolmentId(`08${verificationResult.panNumber.slice(0, 10)}1E5`)
                      }
                      className="text-[11px] font-bold text-amber-900 bg-white hover:bg-amber-100 border border-amber-300 px-2.5 py-0.5 rounded-lg transition-colors"
                    >
                      डेमो ID भरें
                    </button>
                  </div>

                  <div>
                    <input
                      type="text"
                      maxLength={15}
                      required
                      placeholder="उदा. 08ABCDE7788P1E5 (15 अंक)"
                      value={enrolmentId}
                      onChange={(e) =>
                        setEnrolmentId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                      }
                      className="w-full px-3 py-2 border border-amber-300 rounded-xl font-mono text-xs uppercase bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                    />
                    <div className="mt-1 flex items-center justify-between text-[10px]">
                      <span className="text-amber-900 font-semibold">
                        सरकारी GST नियम (अक्टूबर 2023): बिना GST ऑनलाइन बेचने हेतु Enrolment ID जरूरी है
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          isEnrolmentValid ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {enrolmentId.length}/15
                      </span>
                    </div>
                  </div>

                  {/* Built-in Free 4-step Hindi guide */}
                  <div className="bg-white/90 border border-amber-200 rounded-xl p-3 space-y-1.5 text-[11px] text-slate-700">
                    <div className="flex items-center justify-between gap-2 font-black text-slate-900">
                      <span className="flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>5 मिनट में फ्री Enrolment ID कैसे बनाएं?</span>
                      </span>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        ₹0 सरकारी फीस · कोई GST रिटर्न नहीं
                      </span>
                    </div>
                    <ol className="list-decimal list-inside space-y-1 text-[10.5px] leading-relaxed text-slate-600">
                      <li>
                        सरकारी पोर्टल <strong className="font-mono text-slate-900">www.gst.gov.in</strong> खोलें →{' '}
                        <strong>Services ➔ User Services ➔ Generate User ID for Unregistered Applicant</strong> चुनें।
                      </li>
                      <li>
                        <strong>&ldquo;To apply for enrolment as supplier through e-commerce operator&rdquo;</strong> विकल्प चुनें।
                      </li>
                      <li>
                        अपना <strong>PAN कार्ड, मोबाइल OTP, ईमेल व राज्य (राजस्थान)</strong> भरकर सबमिट करें।
                      </li>
                      <li>
                        तुरंत <strong>15-अंकीय Enrolment ID</strong> मिल जाएगी — किसी CA खर्च या मासिक रिटर्न की ज़रूरत नहीं।
                      </li>
                    </ol>
                  </div>
                </div>
              )}
            </div>

            {/* STEP 2: STORE PROFILE & CONTACT */}
            <div className="space-y-3">
              <div className="font-black text-slate-800 uppercase tracking-wider text-[11px]">
                चरण 2: दुकान की बुनियादी जानकारी व संपर्क
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    दुकान / प्रतिष्ठान का नाम *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="उदा. श्री सांवरिया सेठ जनरल स्टोर"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    संचालक / PAN कार्ड पर नाम *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="उदा. कैलाश पाटीदार"
                    value={proprietorName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProprietorName(val);
                      if (!bankHolderTouched) setBankAccountHolder(val);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    मोबाइल नंबर (व्हाट्सएप अलर्ट हेतु) *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="उदा. +91-98290-12345"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    शाखा (Branch Hub) *
                  </label>
                  <select
                    value={branchId}
                    onChange={(e) => {
                      const nextBranch = e.target.value;
                      setBranchId(nextBranch);
                      const firstZone = (CITY_LOCAL_ZONES[nextBranch] || CITY_LOCAL_ZONES.Banswara)[0];
                      setShopZoneId(firstZone.id);
                      setCustomGpsCoords(null);
                      setGpsStatusText(null);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold bg-white focus:outline-none"
                  >
                    <option value="Banswara">बांसवाड़ा (Banswara Hub)</option>
                    <option value="Sagwara">सागवाड़ा (Sagwara Hub)</option>
                    <option value="Dungarpur">डूंगरपुर (Dungarpur Hub)</option>
                  </select>
                </div>
              </div>

              {/* Shop Area / GPS Location & Automatic 2 KM vs 15 KM Geofence */}
              <div className="p-3.5 bg-indigo-50/70 rounded-xl border border-indigo-200 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-indigo-950 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>दुकान का इलाका व डिलीवरी दायरा (Geofence) *</span>
                  </span>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                      computedDeliveryRadiusKM <= 2
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    }`}
                  >
                    {computedDeliveryRadiusKM <= 2
                      ? '⚡ छोटा वेंडर / ताज़ा नाश्ता: 2 KM दायरा'
                      : '🚚 बड़ा वेंडर / शोरूम: 15 KM दायरा'}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={shopZoneId}
                    onChange={(e) => {
                      setShopZoneId(e.target.value);
                      setCustomGpsCoords(null);
                      setGpsStatusText(null);
                    }}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs font-semibold focus:outline-none"
                  >
                    {branchZones
                      .filter((z) => !z.id.includes('OUTSIDE'))
                      .map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.label}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleCaptureShopGps}
                    className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] whitespace-nowrap flex items-center justify-center gap-1"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>लाइव GPS लें</span>
                  </button>
                </div>
                {gpsStatusText && (
                  <div className="text-[10.5px] font-semibold text-indigo-900">{gpsStatusText}</div>
                )}
                <p className="text-[10px] text-indigo-800">
                  {computedDeliveryRadiusKM <= 2
                    ? 'छोटे नाश्ता/मिठाई वेंडर के उत्पाद केवल इस दुकान से 2 KM के अंदर वाले ग्राहकों को ही ऑर्डर के लिए उपलब्ध होंगे।'
                    : 'बड़े वेंडर के उत्पाद पूरे 15 KM शहरी क्षेत्र के ग्राहकों को डिलीवर किए जाएंगे।'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    प्राथमिक श्रेणी (Primary Category)
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:outline-none"
                  >
                    <option value="DailyNeeds">Daily Needs (दैनिक ज़रूरतें)</option>
                    <option value="HotSnacks">🔥 Hot Snacks (समोसा, कचौरी, पोहा)</option>
                    <option value="SweetsMithai">🍯 Sweets & Mithai (मिठाई हलवाई)</option>
                    <option value="MobileAccessories">📱 Mobile Accessories (मोबाइल)</option>
                    <option value="ClothingApparel">Clothing (कपड़े)</option>
                    <option value="GeneralCatalog">General Catalog (सामान्य)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    दुकान बंद होने का समय
                  </label>
                  <input
                    type="time"
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none"
                  />
                </div>
              </div>

              {/* LOCK #2: Same-Name Bank Account Lock + 7-Day Manual Payout */}
              <div className="p-3.5 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-2.5">
                <div className="font-bold text-emerald-950 flex items-center justify-between gap-2 flex-wrap">
                  <span>🏦 सुरक्षा लॉक #2: PAN-लिंक्ड बैंक खाता (अनिवार्य) *</span>
                  <span className="text-[10px] font-semibold text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200">
                    7-दिन बाद मैनुअल NEFT / IMPS
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="बैंक का नाम * (उदा. SBI / Bank of Baroda)"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    placeholder="खाताधारक नाम * (PAN नाम के समान)"
                    value={bankAccountHolder}
                    onChange={(e) => {
                      setBankHolderTouched(true);
                      setBankAccountHolder(e.target.value);
                    }}
                    className={`w-full px-3 py-2 border rounded-lg bg-white text-xs focus:outline-none ${
                      hasBothNames && !isBankNameMatched
                        ? 'border-rose-400 ring-1 ring-rose-300'
                        : 'border-slate-300'
                    }`}
                  />
                  <input
                    type="text"
                    required
                    placeholder="बैंक खाता नंबर * (Account Number)"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono text-xs focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    maxLength={11}
                    placeholder="IFSC कोड * (उदा. SBIN0000321)"
                    value={bankIfscCode}
                    onChange={(e) => setBankIfscCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono text-xs uppercase focus:outline-none"
                  />
                </div>

                {/* Live Same-Name Lock Feedback */}
                {hasBothNames && isBankNameMatched && (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-white/90 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>PAN / संचालक नाम और बैंक खाताधारक नाम मिलान सही है।</span>
                  </div>
                )}
                {hasBothNames && !isBankNameMatched && (
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-rose-900 bg-rose-50 border border-rose-300 rounded-lg px-2.5 py-2">
                    <div className="flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>
                        PAN नाम (&ldquo;{proprietorName.trim()}&rdquo;) और बैंक खाताधारक नाम अलग है — किसी दूसरे व्यक्ति का बैंक खाता मान्य नहीं है।
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBankAccountHolder(proprietorName);
                        setBankHolderTouched(false);
                      }}
                      className="shrink-0 px-2 py-1 bg-white border border-rose-300 text-rose-800 rounded text-[10px] hover:bg-rose-100"
                    >
                      PAN नाम मिलाएं
                    </button>
                  </div>
                )}

                <div className="text-[10px] text-emerald-800 leading-relaxed">
                  🔒 भुगतान नीति: किसी भी ऑर्डर का पैसा तुरंत नहीं जाएगा — हर आइटम की <strong>7-दिन रिटर्न अवधि</strong> पूरी होने पर मास्टर एडमिन द्वारा इसी PAN-लिंक्ड बैंक खाते में मैनुअल भुगतान किया जाएगा।
                </div>
              </div>

              {/* Hot Snacks Self Delivery Option */}
              <div className="flex items-center justify-between p-3 bg-amber-50 rounded-xl border border-amber-200">
                <div>
                  <div className="font-bold text-amber-950">ताज़ा नाश्ता सेल्फ़-डिलीवरी (2 KM)</div>
                  <div className="text-[10px] text-amber-800">
                    दुकानदार अपने लड़के से 30 मिनट में ताज़ा नाश्ता डिलीवर करेगा
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={selfDelivery}
                  onChange={(e) => setSelfDelivery(e.target.checked)}
                  className="w-4 h-4 text-amber-600 rounded cursor-pointer"
                />
              </div>

              {/* Optional Soft FSSAI Input for Food / Snacks / Grocery Vendors (Never Blocks Registration) */}
              <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-200 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-blue-950 text-xs">
                    🍽️ FSSAI नंबर (ऐच्छिक / Optional — नाश्ता, मिठाई व खाद्य उत्पाद हेतु)
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200">
                    अभी खाली छोड़ सकते हैं
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={14}
                  placeholder="14-अंकीय FSSAI नंबर (यदि उपलब्ध हो, वरना खाली छोड़ें)"
                  value={fssaiNumber}
                  onChange={(e) => setFssaiNumber(e.target.value.replace(/\D/g, '').slice(0, 14))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <p className="text-[10.5px] text-blue-900 leading-relaxed">
                  <strong>💡 छोटे दुकानदारों के लिए टिप:</strong> अभी FSSAI न होने पर भी आप बिना किसी रुकावट के दुकान शुरू कर सकते हैं। बाद में सिर्फ <strong>₹100/साल सरकारी फीस</strong> में किसी भी ई-मित्र या <span className="font-mono font-bold">foscos.fssai.gov.in</span> से बेसिक FSSAI बनवाकर जोड़ने पर आपकी दुकान पर <strong>✅ FSSAI Verified</strong> बैज दिखने लगेगा।
                </p>
              </div>

              {/* LOCK #3: Mandatory Legal Tax & Food Quality Liability Self-Declaration Checkbox */}
              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-300 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={taxDeclarationAccepted}
                  onChange={(e) => setTaxDeclarationAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 text-blue-600 rounded shrink-0 cursor-pointer"
                />
                <div className="space-y-1">
                  <div className="font-black text-slate-900 flex items-center gap-1.5 text-[11px]">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>सुरक्षा लॉक #3: कानूनी टैक्स व गुणवत्ता ज़िम्मेदारी घोषणा-पत्र (अनिवार्य) *</span>
                  </div>
                  <p className="text-[10.5px] text-slate-600 leading-relaxed">
                    मैं प्रमाणित करता/करती हूँ कि मेरे द्वारा दिया गया <strong>PAN, GSTIN / Enrolment ID और बैंक खाता</strong> पूरी तरह मेरा स्वयं का व सही है। सालाना बिक्री <strong>₹40 लाख</strong> पार करने पर GST पंजीकरण लेना, सभी सरकारी करों (GST / Income Tax), तथा बेचे जाने वाले <strong>खाने-पीने की शुद्धता, ताज़गी, वज़न व स्थानीय खाद्य सुरक्षा नियमों</strong> की संपूर्ण कानूनी ज़िम्मेदारी मेरी स्वयं की होगी; मैं कोई भी निषिद्ध उत्पाद (शराब, तंबाकू, सिगरेट, दवाई) नहीं बेचूँगा। किसी भी गलत जानकारी या उत्पाद गुणवत्ता विवाद के लिए डैशली सुपर मॉल ज़िम्मेदार नहीं होगा।
                  </p>
                </div>
              </label>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="w-1/3 py-2.5 border border-slate-300 rounded-xl font-semibold hover:bg-slate-50"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                className="w-2/3 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-2"
              >
                <span>दुकान ऑनबोर्ड करें व बिक्री शुरू करें</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: EXISTING VENDOR LOGIN */}
        {effectiveTab === 'existing' && (
          <form onSubmit={handleExistingLogin} className="p-6 space-y-4 text-xs">
            {vendorLockStatus.isLocked && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-medium flex items-start gap-2.5">
                <Clock className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-black">🔒 वेंडर लॉगिन 5 मिनट के लिए लॉक है</div>
                  <div>
                    लगातार 5 गलत प्रयासों के कारण सुरक्षा लॉक सक्रिय हुआ है। कृपया{' '}
                    <strong className="font-mono text-rose-700">
                      {formatLockoutDurationHi(vendorLockStatus.remainingSeconds)}
                    </strong>{' '}
                    बाद पुनः प्रयास करें।
                  </div>
                </div>
              </div>
            )}

            {loginError && !vendorLockStatus.isLocked && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-slate-700 font-bold mb-1.5">
                अपनी पंजीकृत दुकान चुनें (Select Your Store)
              </label>
              <select
                value={selectedExistingId}
                onChange={(e) => setSelectedExistingId(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-bold text-slate-900 bg-slate-50 focus:outline-none"
              >
                {allVendors.map((v) => (
                  <option key={v.userId} value={v.userId}>
                    {v.shopName} ({v.branchId} Hub · {v.isGstRegistered ? 'GST 10%' : 'Non-GST'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                अथवा पंजीकृत मोबाइल नंबर (WhatsApp Phone)
              </label>
              <input
                type="tel"
                placeholder="उदा. 98290-77889"
                value={existingMobile}
                onChange={(e) => setExistingMobile(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                4-अंकों का वेंडर पिन (पंजीकृत मोबाइल के अंतिम 4 अंक) *
              </label>
              <input
                type="password"
                maxLength={4}
                placeholder="••••"
                value={existingPin}
                onChange={(e) => setExistingPin(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-center tracking-widest text-base focus:outline-none"
              />
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-500 text-[11px] leading-relaxed flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                सुरक्षा लॉक सक्रिय: 5 गलत पिन प्रयासों पर लॉगिन 5 मिनट के लिए ऑटो-लॉक हो जाता है।
                {!vendorLockStatus.isLocked && vendorLockStatus.failedAttempts > 0 && (
                  <strong className="text-amber-700 ml-1">
                    (बचे प्रयास: {vendorLockStatus.remainingAttempts}/5)
                  </strong>
                )}
              </span>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-1/3 py-2.5 border border-slate-300 rounded-xl font-semibold hover:bg-slate-50"
              >
                बंद करें
              </button>
              <button
                type="submit"
                disabled={vendorLockStatus.isLocked}
                className="w-2/3 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 disabled:cursor-not-allowed text-white rounded-xl font-black shadow-md flex items-center justify-center gap-2"
              >
                {vendorLockStatus.isLocked ? (
                  <>
                    <Clock className="w-4 h-4 text-amber-200" />
                    <span>लॉक ({formatLockoutDurationHi(vendorLockStatus.remainingSeconds)})</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-amber-400" />
                    <span>वेंडर डैशबोर्ड में लॉगिन करें</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
