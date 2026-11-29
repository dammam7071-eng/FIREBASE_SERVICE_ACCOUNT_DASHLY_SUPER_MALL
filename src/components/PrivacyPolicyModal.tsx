import React, { useState } from 'react';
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
} from 'lucide-react';
import { SystemSetting, CustomerProfile } from '../types';
import { MallStore } from '../services/store';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchSetting: SystemSetting;
  customerProfile: CustomerProfile;
  onAccountDeleted?: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
  branchSetting,
  customerProfile,
  onAccountDeleted,
}) => {
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    setConfirmDeleteStep(false);
    setDeleteSuccess(false);
    onClose();
  };

  const handleConfirmDeleteAccount = () => {
    MallStore.deleteCustomerAccount();
    setConfirmDeleteStep(false);
    setDeleteSuccess(true);
    onAccountDeleted?.();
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
                कानूनी सुरक्षा, शिकायत अधिकारी व नियम (Legal, Grievance &amp; Privacy)
              </h3>
              <p className="text-[11px] text-emerald-100/90">
                Consumer Protection (E-Commerce) Rules, 2020 · बांसवाड़ा, सागवाड़ा, डूंगरपुर
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
          {/* Play Store Data Safety Summary */}
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
            <div className="font-black text-emerald-950 text-sm flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>1. गोपनीयता व डेटा सुरक्षा (Privacy Policy &amp; Data Safety)</span>
            </div>
            <ul className="space-y-2 text-slate-700">
              <li className="flex items-start gap-2">
                <Phone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>नाम, मोबाइल नंबर व डिलीवरी पता:</strong> केवल आपके ऑर्डर की 50-मिनट डिलीवरी, OTP सत्यापन, WhatsApp ऑर्डर अपडेट और GST/टैक्स चालान (Invoice) बनाने हेतु उपयोग होता है।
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
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>कोई डेटा बिक्री नहीं (Zero Data Selling):</strong> Dashly Super Mall आपका व्यक्तिगत डेटा किसी थर्ड-पार्टी विज्ञापनदाता या डेटा ब्रोकर को नहीं बेचता।
                </span>
              </li>
            </ul>
          </div>

          {/* Consumer Protection (E-Commerce) Rules, 2020 — Grievance Officer & Jurisdiction */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
            <div className="font-black text-amber-950 text-sm flex items-center gap-2">
              <Scale className="w-4 h-4 text-amber-700 shrink-0" />
              <span>2. शिकायत अधिकारी व कानूनी क्षेत्राधिकार (Grievance Officer &amp; Jurisdiction)</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5 text-[11px] bg-white/90 p-3 rounded-xl border border-amber-100">
              <div>
                <div className="text-slate-500">शिकायत अधिकारी (Grievance Officer):</div>
                <div className="font-bold text-slate-900">Bharat Kumar Luhar</div>
              </div>
              <div>
                <div className="text-slate-500">शाखा हेल्पलाइन ({branchSetting.branchId}):</div>
                <div className="font-bold text-slate-900 font-mono">{branchSetting.customerCareNumber}</div>
              </div>
              <div>
                <div className="text-slate-500">आधिकारिक ईमेल व कार्यालय:</div>
                <div className="font-bold text-slate-900">
                  dammam7071@gmail.com · बांसवाड़ा / सागवाड़ा / डूंगरपुर (राज.)
                </div>
              </div>
              <div>
                <div className="text-slate-500">शिकायत निस्तारण समय (SLA):</div>
                <div className="font-bold text-emerald-800">
                  48 घंटे में टिकट नंबर · 30 दिन के भीतर समाधान
                </div>
              </div>
              <div>
                <div className="text-slate-500">कर व ई-कॉमर्स अनुपालन:</div>
                <div className="font-bold text-slate-900">
                  GST Sec 52 · IT Sec 194-O · IT Act Sec 79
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

          {/* Terms, Return Policy, COD Limits & Marketplace Safe Harbour */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="font-black text-slate-900 text-xs flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-600 shrink-0" />
              <span>3. सेवा की शर्तें, रिटर्न पॉलिसी व COD नियम (Terms, Return &amp; Anti-Fraud Policy)</span>
            </div>
            <ul className="list-disc list-inside space-y-1.5 text-[11px] text-slate-600">
              <li>
                <strong>रिटर्न व रिफंड पॉलिसी:</strong> डिस्पैच से पहले ऑर्डर सीधे रद्द किया जा सकता है। डिलीवरी के बाद 7 दिनों के भीतर रिटर्न केवल नज़दीकी वेयरहाउस Self-Return काउंटर (सुबह 10 AM – शाम 4 PM) पर स्वीकार किया जाता है और रिफंड राशि आपके Dashly रिटर्न वॉलेट में जमा होती है।
              </li>
              <li>
                <strong>COD सुरक्षा नियम:</strong> नए ग्राहकों के लिए अधिकतम Cash On Delivery (COD) सीमा <strong>₹500</strong> है (₹500 से बड़े ऑर्डर पर ऑनलाइन UPI उपलब्ध है; 1 सफल डिलीवरी के बाद यह सीमा हट जाती है)। लगातार 2 ऑर्डर कैंसल/रिजेक्ट होने पर COD स्वतः बंद हो जाता है। साथ ही <strong>15 KM सेवा क्षेत्र (आउट-ऑफ-सर्कल) से बाहर</strong> भारत में कहीं से भी स्थायी घर के पते पर ऑर्डर करने के लिए <strong>केवल ऑनलाइन (UPI) पेमेंट अनिवार्य</strong> है (COD केवल 15 KM के अंदर सत्यापित लाइव GPS पर ही उपलब्ध है)।
              </li>
              <li>
                <strong>मार्केटप्लेस व वेंडर ज़िम्मेदारी (IT Act Sec 79):</strong> हर प्रोडक्ट कार्ड पर बेचने वाले वेंडर का नाम व Country of Origin (Made in India) प्रदर्शित है। थर्ड-पार्टी वेंडर द्वारा बेचे गए उत्पादों की गुणवत्ता, शुद्धता, वज़न व स्थानीय टैक्स/फूड नियमों की संपूर्ण ज़िम्मेदारी संबंधित वेंडर की है। शिकायत मिलने पर आपत्तिजनक/एक्सपायरी उत्पाद 24 घंटे में हटा दिए जाते हैं।
              </li>
              <li>
                <strong>निषिद्ध उत्पाद (Zero Tolerance):</strong> शराब, तंबाकू, गुटखा, सिगरेट, बिना लाइसेंस अंग्रेज़ी दवाई व गैर-कानूनी वस्तुओं की बिक्री डैशली सुपर मॉल पर पूर्णतः प्रतिबंधित है।
              </li>
            </ul>
          </div>

          {/* Account & Data Deletion (Mandatory Play Store Policy) */}
          <div className="p-4 rounded-2xl bg-rose-50/70 border-2 border-rose-200 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="font-black text-rose-950 text-sm flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>4. अपना खाता व व्यक्तिगत डेटा हटाएं (Delete My Account &amp; Data)</span>
                </div>
                <p className="text-[11px] text-rose-800 mt-1">
                  Google Play Store डेटा सुरक्षा नियम के अनुसार आप किसी भी समय अपना नाम, मोबाइल नंबर, पता और लोकेशन डेटा इस डिवाइस से स्थायी रूप से मिटा सकते हैं।
                </p>
              </div>
            </div>

            {customerProfile.isRegistered && (
              <div className="text-[11px] bg-white px-3 py-2 rounded-xl border border-rose-200 text-slate-700">
                वर्तमान सक्रिय खाता: <strong>{customerProfile.name || 'ग्राहक'}</strong> (
                {customerProfile.phone || '—'})
              </div>
            )}

            {deleteSuccess ? (
              <div className="p-3 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-950 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  आपका व्यक्तिगत खाता डेटा (नाम, मोबाइल, पता व GPS निर्देशांक) सफलतापूर्वक हटा दिया गया है।
                </span>
              </div>
            ) : !confirmDeleteStep ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteStep(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition-colors shadow-xs"
              >
                <Trash2 className="w-4 h-4" />
                <span>अपना खाता और डेटा स्थायी रूप से हटाएं (Delete Account &amp; Data)</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-white border-2 border-rose-400 space-y-2.5">
                <div className="flex items-start gap-2 text-rose-900 font-bold">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    पुष्टि करें: क्या आप वाकई अपना कस्टमर प्रोफ़ाइल, फ़ोन नंबर, पता, लाइव GPS और रिटर्न वॉलेट सत्र इस डिवाइस से हमेशा के लिए हटाना चाहते हैं?
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleConfirmDeleteAccount}
                    className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-black text-xs"
                  >
                    हाँ, मेरा सारा पर्सनल डेटा अभी डिलीट करें
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteStep(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs"
                  >
                    रद्द करें (Cancel)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Action */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>अंतिम अपडेट: 2026 · Dashly Super Mall</span>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
          >
            बंद करें (Close)
          </button>
        </div>
      </div>
    </div>
  );
};
