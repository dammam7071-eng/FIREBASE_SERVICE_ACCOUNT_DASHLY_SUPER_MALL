import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldCheck,
  Lock,
  MapPin,
  Camera,
  Phone,
  Scale,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Truck,
  Clock,
  ShieldAlert,
  UserCheck,
  Cookie,
  RotateCcw,
} from 'lucide-react';
import { SystemSetting, CustomerProfile } from '../types';
import { MallStore } from '../services/store';
import {
  ConsentPreferences,
  getConsentPreferences,
  acceptAllConsent,
  subscribeConsentChanges,
} from '../utils/consent';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchSetting: SystemSetting;
  customerProfile: CustomerProfile;
  onAccountDeleted?: () => void;
  onOpenCookieSettings?: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
  branchSetting,
  customerProfile,
  onAccountDeleted,
  onOpenCookieSettings,
}) => {
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState<{
    done: boolean;
    cloudDeleted: boolean;
  } | null>(null);
  const [consentPrefs, setConsentPrefs] = useState<ConsentPreferences>(() =>
    getConsentPreferences()
  );
  const [consentFeedback, setConsentFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setConsentPrefs(getConsentPreferences());
    return subscribeConsentChanges(setConsentPrefs);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    setConfirmDeleteStep(false);
    setDeleteSuccess(null);
    setConsentFeedback(null);
    onClose();
  };

  const handleWithdrawConsent = () => {
    MallStore.withdrawCustomerConsent();
    setConsentPrefs(getConsentPreferences());
    setConsentFeedback(
      'आपकी वैकल्पिक सहमति सफलतापूर्वक वापस ले ली गई है (लाइव GPS व ऑफ़र अनुमति बंद कर दी गई है)।'
    );
  };

  const handleRestoreConsent = () => {
    acceptAllConsent();
    setConsentPrefs(getConsentPreferences());
    setConsentFeedback('आपकी सहमति प्राथमिकताएं फिर से सक्रिय कर दी गई हैं।');
  };

  const handleConfirmDeleteAccount = () => {
    const result = MallStore.deleteCustomerAccount();
    setConfirmDeleteStep(false);
    setDeleteSuccess({
      done: result.success,
      cloudDeleted: result.cloudDeleteTriggered,
    });
    onAccountDeleted?.();
  };

  const consentStatusLabel: Record<ConsentPreferences['status'], string> = {
    unset: 'चयन बाकी (Not Set)',
    accepted: 'स्वीकृत (Accepted)',
    rejected: 'केवल ज़रूरी (Essential Only)',
    customized: 'कस्टम पसंद (Customized)',
    withdrawn: 'सहमति वापस ली गई (Withdrawn)',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-3xl bg-white border-2 border-emerald-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#042f24] via-[#064e3b] to-[#042f24] px-5 py-4 text-white flex items-center justify-between border-b-2 border-amber-400">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">
                कानूनी सुरक्षा, DPDP डेटा अधिकार, शिपिंग व शिकायत नीति
              </h3>
              <p className="text-[11px] text-emerald-100/90">
                DPDP Act 2023 · Consumer Protection (E-Commerce) Rules, 2020 · बांसवाड़ा, सागवाड़ा, डूंगरपुर
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
          {/* 1. Privacy Policy, Data Collection & Retention Period */}
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
            <div className="font-black text-emerald-950 text-sm flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>1. गोपनीयता, डेटा सुरक्षा व स्टोरेज अवधि (Privacy Policy &amp; Data Retention)</span>
            </div>
            <ul className="space-y-2 text-slate-700">
              <li className="flex items-start gap-2">
                <Phone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>नाम, मोबाइल नंबर व डिलीवरी पता:</strong> केवल आपके ऑर्डर की 50-मिनट डिलीवरी, OTP सत्यापन, WhatsApp ऑर्डर अपडेट और टैक्स चालान (Invoice) बनाने हेतु उपयोग होता है।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>लोकेशन (GPS - वैकल्पिक):</strong> केवल आपके 15 KM क्षेत्र का नज़दीकी वेयरहाउस हब (बांसवाड़ा, सागवाड़ा या डूंगरपुर) पहचानने और सटीक होम डिलीवरी के लिए। बैकग्राउंड में कोई अनावश्यक ट्रैकिंग नहीं की जाती।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Camera className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>कैमरा अनुमति (Camera Permission):</strong> केवल पार्सल QR/बारकोड स्कैन करने के लिए उपयोग होती है (कोई फोटो बिना अनुमति अपलोड नहीं होती)।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>डेटा स्टोरेज अवधि (Data Retention Period):</strong> आपकी ग्राहक प्रोफ़ाइल तब तक सुरक्षित रहती है जब तक आपका खाता सक्रिय है या आप इसे डिलीट नहीं करते। ऑर्डर व टैक्स/GST बिल रिकॉर्ड भारतीय कर कानून के अनुसार अधिकतम <strong>6 से 8 वर्ष</strong> तक सुरक्षित रखे जाते हैं। अस्थायी लाइव GPS लोकेशन सहमति वापस लेने या खाता हटाने पर तुरंत मिटा दी जाती है।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>कोई डेटा बिक्री नहीं (Zero Data Selling):</strong> Dashly Super Mall आपका व्यक्तिगत डेटा किसी थर्ड-पार्टी विज्ञापनदाता या डेटा ब्रोकर को नहीं बेचता।
                </span>
              </li>
            </ul>
          </div>

          {/* 2. Consent Management & 1-Click Consent Withdrawal (DPDP Act) */}
          <div className="p-4 rounded-2xl bg-indigo-50/75 border-2 border-indigo-200 space-y-3">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div>
                <div className="font-black text-indigo-950 text-sm flex items-center gap-2">
                  <Cookie className="w-4 h-4 text-indigo-700 shrink-0" />
                  <span>2. सहमति प्रबंधन व 1-क्लिक वापसी (Consent &amp; Withdraw Consent)</span>
                </div>
                <p className="text-[11px] text-indigo-900/85 mt-1">
                  DPDP Act 2023 के तहत सहमति देना और वापस लेना (Withdraw Consent) दोनों बराबर आसान हैं। आप एक क्लिक में अपनी वैकल्पिक लोकेशन व ऑफ़र सहमति वापस ले सकते हैं।
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-white border border-indigo-200 text-[10px] font-black text-indigo-900">
                स्थिति: {consentStatusLabel[consentPrefs.status]}
              </span>
            </div>

            <div className="grid sm:grid-cols-3 gap-2 text-[11px]">
              <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                <div className="text-slate-500">आवश्यक (Essential)</div>
                <div className="font-black text-emerald-700">हमेशा चालू (कार्ट व सुरक्षा)</div>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                <div className="text-slate-500">लोकेशन याद रखना</div>
                <div className={`font-black ${consentPrefs.locationMemory ? 'text-emerald-700' : 'text-slate-600'}`}>
                  {consentPrefs.locationMemory ? 'सक्रिय (Allowed)' : 'बंद (Off)'}
                </div>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                <div className="text-slate-500">ऑफ़र व अलर्ट</div>
                <div className={`font-black ${consentPrefs.offersAndAlerts ? 'text-emerald-700' : 'text-slate-600'}`}>
                  {consentPrefs.offersAndAlerts ? 'सक्रिय (Allowed)' : 'बंद (Off)'}
                </div>
              </div>
            </div>

            {consentFeedback && (
              <div className="p-2.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-950 font-bold text-[11px] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{consentFeedback}</span>
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleWithdrawConsent}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>सहमति वापस लें (Withdraw Consent)</span>
              </button>

              {consentPrefs.status === 'withdrawn' || consentPrefs.status === 'rejected' ? (
                <button
                  type="button"
                  onClick={handleRestoreConsent}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>फिर से सहमति दें (Re-Enable)</span>
                </button>
              ) : null}

              {onOpenCookieSettings && (
                <button
                  type="button"
                  onClick={onOpenCookieSettings}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-100 text-indigo-900 border border-indigo-300 font-bold text-xs transition-colors cursor-pointer"
                >
                  <Cookie className="w-3.5 h-3.5" />
                  <span>कुकीज़ पसंद बदलें (Choose Cookies)</span>
                </button>
              )}
            </div>
          </div>

          {/* 3. Shipping & Delivery Policy + Terms, Return & Refund */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="font-black text-slate-900 text-sm flex items-center gap-2">
              <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>3. शिपिंग / डिलीवरी, रिटर्न, रिफंड व सेवा शर्तें (Shipping, Return &amp; Terms)</span>
            </div>
            <ul className="list-disc list-inside space-y-1.5 text-[11px] text-slate-700">
              <li>
                <strong>शिपिंग व 50-मिनट एक्सप्रेस डिलीवरी नीति:</strong> बांसवाड़ा, सागवाड़ा और डूंगरपुर वेयरहाउस हब के <strong>15 KM दायरे</strong> में डोर-टू-डोर डिलीवरी सामान्यतः 50 मिनट के भीतर की जाती है (मौसम, ट्रैफ़िक या त्यौहार के समय हल्का बदलाव संभव है)। डिलीवरी शुल्क और कुल बिल चेकआउट से पहले स्पष्ट रूप से दिखाया जाता है।
              </li>
              <li>
                <strong>ऑर्डर कैंसलेशन, रिटर्न व रिफंड पॉलिसी:</strong> डिस्पैच से पहले ऑर्डर सीधे रद्द किया जा सकता है। डिलीवरी के बाद <strong>7 दिनों के भीतर</strong> रिटर्न नज़दीकी वेयरहाउस Self-Return काउंटर (सुबह 10 AM – शाम 4 PM) पर स्वीकार किया जाता है और सत्यापन के बाद रिफंड राशि आपके Dashly रिटर्न वॉलेट / मूल माध्यम में समायोजित की जाती है।
              </li>
              <li>
                <strong>COD सुरक्षा नियम:</strong> नए ग्राहकों के लिए अधिकतम Cash On Delivery (COD) सीमा <strong>₹500</strong> है (1 सफल डिलीवरी के बाद यह सीमा हट जाती है)। लगातार 2 ऑर्डर कैंसल/रिजेक्ट होने पर COD स्वतः बंद हो जाता है। 15 KM सेवा क्षेत्र से बाहर के पते पर केवल प्रीपेड ऑर्डर मान्य हैं।
              </li>
              <li>
                <strong>मार्केटप्लेस व वेंडर ज़िम्मेदारी (IT Act Sec 79):</strong> हर प्रोडक्ट कार्ड पर बेचने वाले वेंडर का नाम व Country of Origin प्रदर्शित है। थर्ड-पार्टी वेंडर द्वारा बेचे गए उत्पादों की गुणवत्ता, शुद्धता, वज़न व स्थानीय टैक्स/फूड नियमों की संपूर्ण ज़िम्मेदारी संबंधित वेंडर की है। आपत्तिजनक या एक्सपायरी उत्पाद शिकायत के 24 घंटे में हटा दिए जाते हैं।
              </li>
              <li>
                <strong>निषिद्ध उत्पाद (Zero Tolerance):</strong> शराब, तंबाकू, गुटखा, सिगरेट, बिना लाइसेंस अंग्रेज़ी दवाई व गैर-कानूनी वस्तुओं की बिक्री डैशली सुपर मॉल पर पूर्णतः प्रतिबंधित है।
              </li>
            </ul>
          </div>

          {/* 4. Children's Data Protection (DPDP Act Section 9) */}
          <div className="p-4 rounded-2xl bg-sky-50/75 border border-sky-200 space-y-2">
            <div className="font-black text-sky-950 text-sm flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-sky-700 shrink-0" />
              <span>4. बच्चों के डेटा की सुरक्षा (18+ व अभिभावक सहमति — DPDP Section 9)</span>
            </div>
            <p className="text-[11px] text-slate-700">
              Dashly Super Mall पर खाता बनाने व ऑर्डर करने के लिए उपयोगकर्ता की आयु <strong>18 वर्ष या अधिक</strong> होनी चाहिए। यदि कोई उपयोगकर्ता 18 वर्ष से कम है, तो वह केवल अपने माता-पिता या वैध अभिभावक (Parent / Legal Guardian) की देखरेख व स्पष्ट सहमति से ही सेवा का उपयोग कर सकता है। हम बच्चों पर कोई भी बिहेवियरल ट्रैकिंग या टार्गेटेड विज्ञापन नहीं चलाते।
            </p>
          </div>

          {/* 5. Data Security & Data Breach Notification Policy (DPDP Act Section 8(6)) */}
          <div className="p-4 rounded-2xl bg-violet-50/70 border border-violet-200 space-y-2">
            <div className="font-black text-violet-950 text-sm flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-violet-700 shrink-0" />
              <span>5. डेटा सुरक्षा व डेटा ब्रीच सूचना नीति (Security &amp; Breach Notification)</span>
            </div>
            <p className="text-[11px] text-slate-700">
              आपके डेटा की सुरक्षा के लिए HTTPS/TLS एन्क्रिप्शन, सुरक्षित क्लाउड एक्सेस नियम, रोल-आधारित अनुमतियाँ और 5-प्रयास ऑटो-लॉकआउट सुरक्षा लागू है। यदि दुर्भाग्यवश कभी कोई अनधिकृत डेटा लीक या सुरक्षा उल्लंघन (Personal Data Breach) होता है, तो Dashly Super Mall <strong>DPDP Act, 2023</strong> के अनुसार प्रभावित उपयोगकर्ताओं तथा <strong>Data Protection Board of India (DPBI)</strong> को बिना अनावश्यक देरी के सूचित करेगा और तुरंत सुधारात्मक कदम उठाएगा।
            </p>
          </div>

          {/* 6. Grievance Officer & Legal Jurisdiction */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
            <div className="font-black text-amber-950 text-sm flex items-center gap-2">
              <Scale className="w-4 h-4 text-amber-700 shrink-0" />
              <span>6. शिकायत अधिकारी, कंपनी पहचान व कानूनी क्षेत्राधिकार (Grievance Officer)</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5 text-[11px] bg-white/90 p-3 rounded-xl border border-amber-100">
              <div>
                <div className="text-slate-500">प्लेटफ़ॉर्म व शिकायत अधिकारी (Grievance Officer):</div>
                <div className="font-bold text-slate-900">Dashly Super Mall · Bharat Kumar Luhar</div>
              </div>
              <div>
                <div className="text-slate-500">शाखा हेल्पलाइन ({branchSetting.branchId}):</div>
                <div className="font-bold text-slate-900 font-mono">{branchSetting.customerCareNumber}</div>
              </div>
              <div>
                <div className="text-slate-500">आधिकारिक ईमेल व संचालन केंद्र:</div>
                <div className="font-bold text-slate-900">
                  dammam7071@gmail.com · बांसवाड़ा / सागवाड़ा / डूंगरपुर (राज.)
                </div>
              </div>
              <div>
                <div className="text-slate-500">शिकायत निस्तारण समय (SLA):</div>
                <div className="font-bold text-emerald-800">
                  48 घंटे में पावती · 30 दिन के भीतर समाधान
                </div>
              </div>
              <div>
                <div className="text-slate-500">कर व कानूनी अनुपालन:</div>
                <div className="font-bold text-slate-900">
                  DPDP Act 2023 · GST Sec 52 · IT Act Sec 79
                </div>
              </div>
              <div>
                <div className="text-slate-500">कानूनी क्षेत्राधिकार (Jurisdiction):</div>
                <div className="font-bold text-emerald-900">
                  गढ़ी / बांसवाड़ा कोर्ट (Garhi / Banswara Court, Rajasthan)
                </div>
              </div>
            </div>
          </div>

          {/* 7. Account & Data Deletion (Local + Cloud — DPDP Right to Erasure) */}
          <div className="p-4 rounded-2xl bg-rose-50/70 border-2 border-rose-200 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="font-black text-rose-950 text-sm flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>7. अपना खाता व व्यक्तिगत डेटा हटाएं (Delete Account &amp; Data)</span>
                </div>
                <p className="text-[11px] text-rose-800 mt-1">
                  DPDP Act 2023 व Google Play डेटा सुरक्षा नियम के तहत आप किसी भी समय अपना नाम, मोबाइल नंबर, पता, लोकेशन डेटा और क्लाउड प्रोफ़ाइल स्थायी रूप से मिटा सकते हैं।
                </p>
              </div>
            </div>

            {customerProfile.isRegistered && (
              <div className="text-[11px] bg-white px-3 py-2 rounded-xl border border-rose-200 text-slate-700">
                वर्तमान सक्रिय खाता: <strong>{customerProfile.name || 'ग्राहक'}</strong> (
                {customerProfile.phone || '—'})
              </div>
            )}

            {deleteSuccess?.done ? (
              <div className="p-3 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-950 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  आपका व्यक्तिगत खाता डेटा (नाम, मोबाइल, पता, GPS निर्देशांक व वैकल्पिक सहमति){' '}
                  {deleteSuccess.cloudDeleted
                    ? 'डिवाइस और क्लाउड सर्वर दोनों से सफलतापूर्वक हटा दिया गया है।'
                    : 'इस डिवाइस से सफलतापूर्वक हटा दिया गया है।'}
                </span>
              </div>
            ) : !confirmDeleteStep ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteStep(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition-colors shadow-xs cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>अपना खाता और डेटा स्थायी रूप से हटाएं (Delete Account &amp; Data)</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-white border-2 border-rose-400 space-y-2.5">
                <div className="flex items-start gap-2 text-rose-900 font-bold">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    पुष्टि करें: क्या आप वाकई अपना कस्टमर प्रोफ़ाइल, फ़ोन नंबर, पता, लाइव GPS और क्लाउड प्रोफ़ाइल डेटा हमेशा के लिए हटाना चाहते हैं?
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleConfirmDeleteAccount}
                    className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-black text-xs cursor-pointer"
                  >
                    हाँ, मेरा सारा पर्सनल डेटा अभी डिलीट करें
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteStep(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
                  >
                    रद्द करें (Cancel)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Action */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-500">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-emerald-700" />
              <span>अंतिम अपडेट: 2026 · Dashly Super Mall</span>
            </span>
            <a
              href="/privacy-policy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-700 hover:text-emerald-900 font-bold underline"
            >
              वेब पेज लिंक (/privacy-policy.html)
            </a>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
          >
            बंद करें (Close)
          </button>
        </div>
      </div>
    </div>
  );
};
