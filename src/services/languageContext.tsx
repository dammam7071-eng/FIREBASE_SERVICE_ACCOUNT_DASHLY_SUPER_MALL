import React, { createContext, useContext, useState, useEffect } from 'react';
import { applyBilingualLanguageToDom } from './bilingualTranslator';

export type Language = 'hi' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  isHindi: boolean;
  isEnglish: boolean;
  t: (key: string, defaultHi?: string, defaultEn?: string) => string;
}

const DICTIONARY: Record<string, { hi: string; en: string }> = {
  // Global & Navbar
  'app.brand': { hi: 'Dashly सुपर मॉल', en: 'Dashly Super Mall' },
  'app.tagline': { hi: '50 मिनट डिलीवरी · डोर टू डोर', en: '50 Minute Delivery · Door to Door' },
  'nav.customer': { hi: 'ग्राहक ऐप', en: 'Customer App' },
  'nav.vendor': { hi: 'वेंडर पोर्टल', en: 'Vendor Portal' },
  'nav.rider': { hi: 'राइडर ऐप', en: 'Rider App' },
  'nav.supervisor': { hi: 'सुपरवाइज़र', en: 'Supervisor Portal' },
  'nav.warehouse': { hi: 'वेयरहाउस पोर्टल', en: 'Warehouse Portal' },
  'nav.manager': { hi: 'शाखा प्रबंधक', en: 'Branch Manager' },
  'nav.admin': { hi: 'मास्टर एडमिन', en: 'Master Admin' },
  'nav.cart': { hi: 'कार्ट', en: 'Cart' },
  'nav.support': { hi: 'सहायता', en: 'Support' },
  'nav.staffLogin': { hi: 'स्टाफ लॉगिन', en: 'Staff Login' },
  'nav.selectBranch': { hi: 'शाखा चुनें', en: 'Select Branch' },

  // Rider App (Express Rider Style)
  'rider.online': { hi: '🟢 ऑन ड्यूटी', en: '🟢 On Duty (Online)' },
  'rider.offline': { hi: '⚪ ऑफ़लाइन', en: '⚪ Offline' },
  'rider.menu': { hi: 'मेन्यू', en: 'Menu' },
  'rider.shiftSchedule': { hi: 'शिफ्ट शेड्यूल', en: 'Shift Schedule' },
  'rider.notifications': { hi: 'सूचनाएं', en: 'Notifications' },
  'rider.depositQr': { hi: 'कैश जमा QR', en: 'Deposit Cash QR' },
  'rider.codInHand': { hi: 'हाथ में COD कैश', en: 'COD Cash In Hand' },
  'rider.limit': { hi: 'अधिकतम सीमा', en: 'Cash Limit' },
  'rider.swipeToDeliver': { hi: 'स्वाइप करके डिलीवरी पूर्ण करें', en: 'Swipe to Mark Delivered' },
  'rider.direction': { hi: 'गूगल मैप्स नेविगेशन', en: 'Google Maps Navigation' },
  'rider.callCustomer': { hi: 'ग्राहक को कॉल करें', en: 'Call Customer' },
  'rider.whatsapp': { hi: 'व्हाट्सएप संदेश भेजें', en: 'Send WhatsApp' },
  'rider.returnWarehouse': { hi: 'कृपया इस समय तक वेयरहाउस लौटें:', en: 'Please Return to Warehouse by' },
  'rider.returnNotice': {
    hi: 'नए ऑर्डर्स लेने हेतु कृपया अनडिलीवर्ड पैकेट व नकद वेयरहाउस पर जमा कराएं!',
    en: 'Please handover undelivered packages & collected COD cash to be able to pickup new orders!',
  },
  'rider.doorstepScan': { hi: 'दरवाजे पर पार्सल बारकोड स्कैन करें', en: 'Scan Parcel Barcode at Doorstep' },
  'rider.deliveryOtp': { hi: '4-अंकीय डिलीवरी ओटीपी', en: '4-Digit Delivery OTP' },
  'rider.confirmDelivery': { hi: 'डिलीवरी कन्फर्म करें', en: 'Confirm Delivery' },
  'rider.codCollectionTitle': { hi: 'कैश ऑन डिलीवरी (Cash on Delivery)', en: 'Cash on Delivery (COD)' },
  'rider.collectCashNotice': { hi: 'कृपया ग्राहक से ठीक यह राशि नकद प्राप्त करें', en: 'Please collect the order amount from customer' },
  'rider.swipeCashConfirm': { hi: 'स्वाइप करके कैश व डिलीवरी कन्फर्म करें ➔', en: 'Swipe to Confirm Cash & Deliver ➔' },

  // Supervisor Portal
  'sup.title': { hi: 'शाखा सुपरवाइज़र फील्ड टर्मिनल', en: 'Branch Supervisor Field Terminal' },
  'sup.unassignedOrders': { hi: 'नए अन-असाइंड ऑर्डर', en: 'New Unassigned Orders' },
  'sup.assignNearest': { hi: 'नज़दीकी राइडर असाइन करें 🛵', en: 'Assign Nearest Rider 🛵' },
  'sup.fleetManagement': { hi: 'राइडर फ्लीट प्रबंधन', en: 'Rider Fleet Management' },
  'sup.addRider': { hi: '+ नया राइडर जोड़ें', en: '+ Add New Rider' },
  'sup.qrCashCollection': { hi: 'राइडर QR कैश कलेक्शन', en: 'Rider QR Cash Collection' },
  'sup.supervisorBag': { hi: 'सुपरवाइज़र दैनिक कैश बैग', en: 'Supervisor Daily Cash In-Hand Bag' },
  'sup.looseChangeDiscount': { hi: 'खुला पैसा छूट (Loose Change):', en: 'Loose Change Settlement:' },
  'sup.fullReceived': { hi: 'पूरा जमा', en: 'Full Payment' },
  'sup.minus10': { hi: '-₹10 खुला पैसा', en: '-₹10 Change' },
  'sup.minus20': { hi: '-₹20 खुला पैसा', en: '-₹20 Change' },
  'sup.acceptCashVoucher': { hi: 'कैश स्वीकार करें & डिजिटल बैंक वाउचर जारी करें', en: 'Accept Cash & Issue Bank Voucher' },
  'sup.vaultHandover': { hi: 'शाखा तिजोरी / बैंक चालान हैंडओवर', en: 'Branch Vault / Bank Challan Handover' },
  'sup.transferToVault': { hi: 'तिजोरी में जमा करें', en: 'Deposit to Vault' },
  'sup.dailyRegister': { hi: 'दैनिक QR कैश कलेक्शन रजिस्टर', en: 'Daily QR Cash Collection Register' },

  // Vendor Portal
  'ven.title': { hi: 'वेंडर व्यापार पोर्टल', en: 'Vendor Merchant Portal' },
  'ven.newVendor': { hi: 'नया वेंडर जोड़ें', en: 'Register New Vendor' },
  'ven.existingVendor': { hi: 'पुराना वेंडर लॉगिन', en: 'Existing Vendor Login' },
  'ven.aadhaarVerification': { hi: 'आधार व पैन सत्यापन', en: 'Aadhaar & PAN Verification' },
  'ven.gstStatus': { hi: 'जीएसटी स्थिति', en: 'GST Registration Status' },
  'ven.autoDetectedGst': { hi: 'सिस्टम द्वारा स्वतः पहचाना गया', en: 'System Auto-Detected' },
  'ven.packingStation': { hi: 'वेयरहाउस पैकिंग स्टेशन', en: 'Warehouse Packing Station' },
  'ven.printBinStickers': { hi: 'टेबल A व B स्थायी बारकोड स्टिकर्स', en: 'Table A & B Permanent Bin Barcodes' },
  'ven.printSheet': { hi: 'स्टिकर्स शीट प्रिंट करें', en: 'Print Bin Stickers Sheet' },
  'ven.catalog': { hi: 'दुकान उत्पाद कैटलॉग', en: 'Store Product Catalog' },
  'ven.walletPayouts': { hi: 'वॉलेट व बैंक पेआउट्स', en: 'Wallet Balance & Bank Payouts' },

  // Customer Portal
  'cust.searchPlaceholder': { hi: 'डेली नीड्स, नाश्ता, फैशन, इलेक्ट्रॉनिक्स खोजें...', en: 'Search daily needs, snacks, fashion, electronics...' },
  'cust.instantDelivery': { hi: '30 मिनट डिलीवरी', en: '30 Mins Delivery' },
  'cust.riderMovingLive': { hi: 'स्कूटर राइडर लाइव डिलीवरी पर है', en: 'Scooter Rider Live on Delivery' },
  'cust.addToCart': { hi: 'कार्ट में जोड़ें', en: 'Add to Cart' },
  'cust.checkout': { hi: 'ऑर्डर चेकआउट करें', en: 'Proceed to Checkout' },
  'cust.cod': { hi: 'कैश ऑन डिलीवरी (COD)', en: 'Cash on Delivery (COD)' },
  'cust.upi': { hi: 'ऑनलाइन भुगतान (UPI / कार्ड)', en: 'Online Payment (UPI / Cards)' },

  // Legal & Audit
  'legal.jurisdiction': { hi: 'कानूनी क्षेत्राधिकार: गाढ़ी कोर्ट (बांसवाड़ा)', en: 'Legal Jurisdiction: Gadhi Court (Banswara)' },
  'legal.immutableUtr': { hi: 'इम्यूटेबल बैंक UTR वाउचर सुरक्षित', en: 'Immutable Bank UTR Voucher Secured' },
  'legal.doubleEntry': { hi: 'डबल-एंट्री लेजर ऑडिट सत्यापित', en: 'Double-Entry Audit Ledger Verified' },
};

const LanguageContext = createContext<LanguageContextType>({
  language: 'hi',
  setLanguage: () => {},
  toggleLanguage: () => {},
  isHindi: true,
  isEnglish: false,
  t: (key: string, defaultHi?: string, defaultEn?: string) => defaultHi || key,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('dashly_mall_lang');
      if (saved === 'en' || saved === 'hi') return saved;
    }
    return 'hi'; // Default to Hindi as preferred by local staff & merchants
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    if (typeof window !== 'undefined') {
      localStorage.setItem('dashly_mall_lang', lang);
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === 'hi' ? 'en' : 'hi');
  };

  const t = (key: string, defaultHi?: string, defaultEn?: string): string => {
    const entry = DICTIONARY[key];
    if (entry) {
      return language === 'hi' ? entry.hi : entry.en;
    }
    if (language === 'hi') return defaultHi || defaultEn || key;
    return defaultEn || defaultHi || key;
  };

  const isHindi = language === 'hi';
  const isEnglish = language === 'en';

  useEffect(() => {
    applyBilingualLanguageToDom(language);
    // Run one extra pass after lazy chunks / portals settle
    const timer = window.setTimeout(() => {
      applyBilingualLanguageToDom(language);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [language]);

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        isHindi,
        isEnglish,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
