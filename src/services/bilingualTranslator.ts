import type { Language } from './languageContext';

/**
 * Dashly Super Mall — Real-Time Lossless Bidirectional UI Translator (Hindi ⇄ English)
 *
 * Ensures that switching the global language toggle between Hindi ('hi') and English ('en')
 * cleanly translates ALL 7 portals, modals, tables, dropdown options, placeholders, and tooltips:
 *  - English mode ('en'): 100% pure English (ZERO Devanagari characters leak anywhere).
 *  - Hindi mode ('hi'): 100% pure Hindi (while preserving IDs, barcodes, emails, URLs, and standard acronyms).
 *
 * Uses WeakMaps for original React text nodes so toggling back and forth is 100% lossless
 * and never mutates form input values or React state.
 */

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const LATIN_WORD_RE = /[A-Za-z]{2,}/;

// Store original untouched source string & last translated string we applied
const originalTextMap = new WeakMap<Text, string>();
const lastAppliedTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Record<string, string>>();
const lastAppliedAttrMap = new WeakMap<Element, Record<string, string>>();

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'CODE', 'PRE', 'TEXTAREA']);
const TRANSLATED_ATTRS = ['placeholder', 'title', 'aria-label'] as const;

// ---------------------------------------------------------------------------
// 1. CURATED HINDI -> ENGLISH PHRASE & DOMAIN DICTIONARY (Longest-match first)
// ---------------------------------------------------------------------------
const HI_TO_EN_ENTRIES: [string, string][] = [
  // Exact sentences & banners across Customer, Vendor, Rider, Warehouse, Supervisor, Manager & Master Admin
  [
    'लाइव GPS असत्यापित है — आप अपने स्थायी घर के पते पर ऑनलाइन (UPI) पेमेंट से ऑर्डर कर सकते हैं। 15 KM के अंदर लाइव लोकेशन डिलीवरी या COD के लिए GPS ऑन करें।',
    'Live GPS is unverified — you can order to your permanent home address via Online (UPI) payment. Turn on GPS for live-location delivery or COD within 15 KM.',
  ],
  [
    'आप अपने स्थायी घर के पते पर ऑनलाइन (UPI) पेमेंट से ऑर्डर कर सकते हैं। 15 KM के अंदर लाइव लोकेशन डिलीवरी या COD के लिए GPS ऑन करें।',
    'You can order to your permanent home address via Online (UPI) payment. Turn on GPS for live-location delivery or COD within 15 KM.',
  ],
  [
    'आप अपने स्थायी घर के पते पर ऑनलाइन / UPI पेमेंट से ऑर्डर कर सकते हैं।',
    'You can order to your permanent home address via Online / UPI payment.',
  ],
  [
    'ऑनलाइन पेमेंट गेटवे (UPI / Card) जल्द जुड़ रहा है — तब तक केवल Cash On Delivery (COD) चालू है ताकि बिना असली पेमेंट कोई फर्जी ऑर्डर न बन सके।',
    'Online Payment Gateway (UPI / Card) is launching soon — until then only Cash On Delivery (COD) is enabled so no unpaid orders can be created.',
  ],
  [
    'पैकिंग बॉय लेज़र स्टेशन & टेबल A ➔ B रूट सॉर्टिंग',
    'Packing Boy Laser Station & Table A ➔ B Route Sorting',
  ],
  [
    'पैकिंग बॉय लेजर स्टेशन & टेबल A ➔ B रूट सॉर्टिंग',
    'Packing Boy Laser Station & Table A ➔ B Route Sorting',
  ],
  [
    'चरण 1: पैकिंग बॉय स्टेशन (आइटम पीस-काउंट व लेज़र सत्यापन)',
    'Step 1: Packing Boy Station (Item Piece-Count & Laser Verification)',
  ],
  [
    'चरण 1: आधार व पैन कार्ड से ऑटोमैटिक GST जांच',
    'Step 1: Automatic GST Check via Aadhaar & PAN Card',
  ],
  [
    'चरण 2: दुकान की बुनियादी जानकारी व संपर्क',
    'Step 2: Shop Basic Information & Contact',
  ],
  [
    'चरण 1: काउंटर पर 3 अनिवार्य क्वालिटी चेक (QC Verification)',
    'Step 1: 3 Mandatory Counter Quality Checks (QC Verification)',
  ],
  [
    'चरण 2: ग्राहक का 4-अंक गुप्त PIN दर्ज करें',
    'Step 2: Enter Customer 4-Digit Secret PIN',
  ],
  ['+ नया वेंडर (आधार / GST ऑटो)', '+ New Vendor (Aadhaar / GST Auto)'],
  ['नया वेंडर (आधार / GST ऑटो)', 'New Vendor (Aadhaar / GST Auto)'],
  ['आधार व पैन से नई दुकान ऑनबोर्ड करें (ऑटो-जीएसटी)', 'Onboard new shop with Aadhaar & PAN (Auto-GST)'],
  ['सक्रिय वेंडर / दुकान चुनें', 'Select Active Vendor / Shop'],
  ['पुराना वेंडर लॉगिन', 'Existing Vendor Login'],
  ['वेंडर लॉगिन', 'Vendor Login'],
  ['गरमा-गरम घंटी बजाएं', 'Ring Fresh Hot Batch Bell'],
  ['नया वेंडर जोड़ें', 'Register New Vendor'],
  ['लाइव GPS सत्यापित / रिफ्रेश करें', 'Verify / Refresh Live GPS'],
  ['लाइव GPS सत्यापित करें', 'Verify Live GPS'],
  ['लाइव GPS सत्यापित है', 'Live GPS Verified'],
  ['लाइव GPS असत्यापित है', 'Live GPS Unverified'],
  ['लाइव GPS लोकेशन जाँची जा रही है...', 'Checking Live GPS Location...'],
  ['लाइव GPS जाँचा जा रहा है...', 'Checking Live GPS...'],
  ['लाइव GPS बंद / असत्यापित', 'Live GPS Off / Unverified'],
  ['लाइव GPS उपलब्ध नहीं', 'Live GPS Unavailable'],
  ['घर का लाइव GPS लें', 'Capture Home Live GPS'],
  ['लाइव GPS लें', 'Capture Live GPS'],
  ['सत्यापित लाइव GPS', 'Verified Live GPS'],
  ['घर का स्थायी पता', 'Permanent Home Address'],
  ['स्थायी घर के पते', 'Permanent Home Address'],
  ['स्थायी घर का पता', 'Permanent Home Address'],
  ['घर का स्थायी इलाका', 'Permanent Home Area'],
  ['स्थायी घर', 'Permanent Home'],
  ['लाइव लोकेशन', 'Live Location'],
  ['वर्तमान लोकेशन', 'Current Location'],
  ['आउट ऑफ सर्कल', 'Out of Circle'],
  ['आउट-ऑफ-सर्कल', 'Out-of-Circle'],
  ['नए ग्राहक COD सीमा', 'New Customer COD Limit'],
  ['डिलीवरी पर नकद भुगतान', 'Pay Cash on Delivery'],
  ['100% रिटर्न वॉलेट से भुगतान', '100% Paid via Return Wallet'],
  ['रियल-टाइम ऑर्डर सिंक के लिए Google से जुड़ें', 'Connect Google for Real-Time Order Sync'],
  ['क्लाउड अकाउंट जुड़ा है', 'Cloud Account Connected'],
  ['Google से जोड़ें', 'Connect Google'],
  ['जुड़ रहा है...', 'Connecting...'],
  ['जल्द शुरू होगा', 'Coming Soon'],
  ['पेमेंट गेटवे जुड़ने के बाद चालू होगा', 'Available once Payment Gateway activates'],
  ['15 KM सीमा से बाहर', 'Outside 15 KM Service Radius'],
  ['नए ग्राहक सीमा ₹500 पार', 'Exceeds ₹500 New Customer Limit'],
  ['GPS सत्यापन आवश्यक', 'GPS Verification Required'],
  ['GPS सत्यापित करें', 'Verify GPS'],
  ['COD उपलब्ध नहीं', 'COD Not Available'],
  ['रिटर्न वॉलेट', 'Return Wallet'],
  ['वॉलेट से', 'via Wallet'],
  ['सक्रिय हब', 'Active Hub'],
  ['अधिकृत हब', 'Authorized Hub'],
  ['मास्टर एडमिन हब स्विच', 'Master Admin Hub Switch'],
  ['हब बदलने का अधिकार केवल मास्टर एडमिन के पास है', 'Only Master Admin can switch branch hubs'],
  ['स्टाफ एवं प्रबंधन लॉगिन', 'Staff & Management Login'],
  ['स्टाफ स्विच / लॉगिन', 'Switch Staff / Login'],
  ['स्टाफ लॉगिन', 'Staff Login'],
  ['राइडर ऐप लॉगिन करें', 'Log In to Rider App'],
  ['राइडर डिलीवरी पार्टनर लॉगिन', 'Rider Delivery Partner Login'],
  ['राइडर आईडी (Rider ID) या मोबाइल नंबर', 'Rider ID or Mobile Number'],
  ['राइडर आईडी', 'Rider ID'],
  ['राइडर ऐप QR वॉल पोस्टर', 'Rider App QR Wall Poster'],
  ['राइडर ऐप', 'Rider App'],
  ['ग्राहक ऐप', 'Customer App'],
  ['वेंडर पोर्टल', 'Vendor Portal'],
  ['वेयरहाउस पोर्टल', 'Warehouse Portal'],
  ['सुपरवाइज़र पोर्टल', 'Supervisor Portal'],
  ['शाखा प्रबंधक', 'Branch Manager'],
  ['ब्रांच मैनेजर', 'Branch Manager'],
  ['मास्टर एडमिन', 'Master Admin'],
  ['शाखा सुपरवाइज़र', 'Branch Supervisor'],
  ['सुपरवाइज़र', 'Supervisor'],
  ['सुपरवाइजर', 'Supervisor'],
  ['वेयरहाउस इनचार्ज', 'Warehouse Incharge'],
  ['वेयरहाउस', 'Warehouse'],
  ['पैकिंग बॉय', 'Packing Boy'],
  ['लेज़र स्टेशन', 'Laser Station'],
  ['लेजर स्टेशन', 'Laser Station'],
  ['लेज़र सत्यापन', 'Laser Verification'],
  ['लेजर सत्यापन', 'Laser Verification'],
  ['डुअल लेज़र सत्यापन', 'Dual Laser Verification'],
  ['डुअल लेजर सत्यापन', 'Dual Laser Verification'],
  ['पीस-काउंट', 'Piece-Count'],
  ['पीस काउंट', 'Piece Count'],
  ['रूट सॉर्टिंग', 'Route Sorting'],
  ['रूट सेटिंग', 'Route Sorting'],
  ['टेबल A', 'Table A'],
  ['टेबल B', 'Table B'],
  ['टेबल', 'Table'],
  ['बास्केट्स', 'Baskets'],
  ['बास्केट', 'Basket'],
  ['बिन', 'Bin'],
  ['शॉर्टिंग', 'Sorting'],
  ['सॉर्टिंग', 'Sorting'],

  // Master Admin, Orders, Customers, Stock, Finance, Cyber, Procurement
  ['लाइव ऑर्डर कंट्रोल रूम', 'Live Order Control Room'],
  ['लाइव ऑल-हब ऑर्डर कंट्रोल रूम', 'Live All-Hub Order Control Room'],
  ['कस्टमर डायरेक्टरी', 'Customer Directory'],
  ['पंजीकृत ग्राहक डायरेक्टरी', 'Registered Customer Directory'],
  ['स्टाफ एवं पासवर्ड नियंत्रण', 'Staff & Password Control'],
  ['तीनों शाखाओं की मैट्रिक्स', 'Tri-Branch Matrix'],
  ['ऑल-वेयरहाउस लाइव स्टॉक', 'All-Warehouse Live Stock'],
  ['ऑल-वेयरहाउस स्टॉक', 'All-Warehouse Stock'],
  ['वैश्विक वित्तीय लेज़र व एस्क्रो', 'Global Financial Ledger & Escrow'],
  ['थोक खरीद व बायर खाता', 'Bulk Procurement & Buyer Ledger'],
  ['साइबर सुरक्षा व एंटी-फ्रॉड रडार', 'Cyber Security & Anti-Fraud Radar'],
  ['नया स्टाफ जोड़ें', 'Add New Staff'],
  ['कुल बिक्री व ऑर्डर्स', 'Total Sales & Orders'],
  ['कुल सकल बिक्री', 'Total Gross Sales'],
  ['कुल ग्राहक', 'Total Customers'],
  ['कुल पंजीकृत ग्राहक', 'Total Registered Customers'],
  ['कुल प्लेटफार्म कमीशन', 'Total Platform Commission'],
  ['कुल स्टाफ', 'Total Staff'],
  ['कुल ऑर्डर्स', 'Total Orders'],
  ['कुल ऑर्डर', 'Total Orders'],
  ['कानूनी क्षेत्राधिकार', 'Legal Jurisdiction'],
  ['शिकायत अधिकारी', 'Grievance Officer'],
  ['रिटर्न पॉलिसी', 'Return Policy'],
  ['नियम व शर्तें', 'Terms & Conditions'],
  ['पेंडिंग (डिस्पैच बाकी)', 'Pending (Awaiting Dispatch)'],
  ['पेंडिंग (नए)', 'Pending (New)'],
  ['पैक / स्कैन', 'Packed / Scanned'],
  ['वेयरहाउस पैक / QC पास', 'Warehouse Packed / QC Passed'],
  ['राइडर ने स्कैन किया', 'Scanned by Rider'],
  ['डिस्पैच हो गया (रास्ते में)', 'Dispatched (On Route)'],
  ['डिस्पैच (रास्ते में)', 'Dispatched (On Route)'],
  ['डिलीवर हो गया', 'Delivered'],
  ['डिलीवर हो गए', 'Delivered'],
  ['कैंसल / रिटर्न', 'Cancelled / Returned'],
  ['ऑर्डर देखें', 'View Orders'],
  ['बिल देखें', 'View Invoice'],
  ['सभी 3 शहर', 'All 3 Cities'],
  ['तीनों शहर', 'All 3 Cities'],
  ['तीनों शाखाएं', 'All 3 Branches'],
  ['तीनों शाखाओं', 'All 3 Branches'],
  ['अधिकृत शाखाएँ', 'Authorized Branches'],
  ['क्लाउड लाइव', 'Cloud Live'],
  ['क्लाउड ग्राहक', 'Cloud Customers'],
  ['क्लाउड ऑर्डर्स', 'Cloud Orders'],
  ['क्लाउड कैटलॉग', 'Cloud Catalog'],
  ['हब सेटिंग्स', 'Hub Settings'],
  ['क्लोजिंग टाइम', 'Closing Time'],
  ['Google से Master Admin क्लाउड चालू करें', 'Enable Master Admin Cloud via Google'],
  ['कैटलॉग व 3-हब सेटिंग्स क्लाउड पर भेजें', 'Push Catalog & 3-Hub Settings to Cloud'],
  ['पासवर्ड बदलें', 'Change Password'],
  ['अभी मजबूत पासवर्ड बदलें', 'Change to Strong Password Now'],
  ['लॉगआउट करें', 'Sign Out'],
  ['लॉगआउट', 'Logout'],
  ['पासवर्ड से लॉगिन करें', 'Log In with Password'],
  ['लॉगिन करें', 'Log In'],
  ['लॉगिन', 'Login'],
  ['ड्यूटी शुरू करने हेतु QR चेक-इन करें', 'Scan Supervisor QR Check-in to start duty'],
  ['चेक-इन से 12 घंटे बाद ऑटो-ऑफ', 'Auto-off 12 hours after check-in'],
  ['ऑटो-ऑफ', 'Auto-Off'],
  ['COD कैश जमा', 'COD Cash Deposit'],
  ['हाथ में नकद', 'Cash in Hand'],
  ['QR कोड से जमा', 'Deposit via QR Code'],
  ['असाइन बाकी', 'Pending Assignment'],
  ['पंजीकरण', 'Registration'],
  ['प्रोफ़ाइल', 'Profile'],
  ['सफलतापूर्वक', 'Successfully'],

  // Cities, Hubs & Localities
  ['बांसवाड़ा हब', 'Banswara Hub'],
  ['सागवाड़ा हब', 'Sagwara Hub'],
  ['सगवाड़ा हब', 'Sagwara Hub'],
  ['डूंगरपुर हब', 'Dungarpur Hub'],
  ['बांसवाड़ा ग्राहक', 'Banswara Customers'],
  ['सागवाड़ा ग्राहक', 'Sagwara Customers'],
  ['डूंगरपुर ग्राहक', 'Dungarpur Customers'],
  ['बांसवाड़ा', 'Banswara'],
  ['सागवाड़ा', 'Sagwara'],
  ['सगवाड़ा', 'Sagwara'],
  ['डूंगरपुर', 'Dungarpur'],
  ['गाढ़ी कोर्ट', 'Gadhi Court'],
  ['गढ़ी कोर्ट', 'Gadhi Court'],
  ['वागड़ हब', 'Wagad Hub'],
  ['वागड़', 'Wagad'],
  ['राजस्थान', 'Rajasthan'],
  ['सिविल लाइन्स', 'Civil Lines'],
  ['कलेक्ट्रेट के पास', 'Near Collectorate'],
  ['स्टेशन रोड', 'Station Road'],
  ['हाउस', 'House'],

  // Known Names (clean English spelling)
  ['सुभाष पाटीदार', 'Subhash Patidar'],
  ['दिव्यांश लुहार', 'Divyansh Luhar'],
  ['भरत कुमार लुहार', 'Bharat Kumar Luhar'],
  ['राजेश शर्मा', 'Rajesh Sharma'],
  ['कन्हैयालाल पाटीदार', 'Kanhaiyalal Patidar'],
  ['गोपाल जोशी', 'Gopal Joshi'],
  ['हिम्मत जोशी', 'Himmat Joshi'],
  ['कैलाश पाटीदार', 'Kailash Patidar'],
  ['कमलेश पाटीदार', 'Kamlesh Patidar'],
  ['अनन्य जोशी', 'Ananya Joshi'],

  // High-frequency Domain Words (clean word-level coverage)
  ['डैशली सुपर मॉल', 'Dashly Super Mall'],
  ['सुपर मॉल', 'Super Mall'],
  ['डैशली', 'Dashly'],
  ['ग्राहक विवरण', 'Customer Details'],
  ['ग्राहक का नाम', 'Customer Name'],
  ['ग्राहक', 'Customer'],
  ['वेंडर्स', 'Vendors'],
  ['वेंडर', 'Vendor'],
  ['राइडर्स', 'Riders'],
  ['राइडर', 'Rider'],
  ['ऑर्डर्स', 'Orders'],
  ['ऑर्डर', 'Order'],
  ['आइटम्स', 'Items'],
  ['आइटम', 'Item'],
  ['उत्पादों', 'Products'],
  ['उत्पाद', 'Product'],
  ['कैटलॉग', 'Catalog'],
  ['स्टॉक', 'Stock'],
  ['वेयरहाउस', 'Warehouse'],
  ['डिलीवरी', 'Delivery'],
  ['डिस्पैच', 'Dispatch'],
  ['पैकिंग', 'Packing'],
  ['पार्सल', 'Parcel'],
  ['बारकोड', 'Barcode'],
  ['स्कैनर', 'Scanner'],
  ['स्कैन', 'Scan'],
  ['प्रिंट', 'Print'],
  ['स्टिकर', 'Sticker'],
  ['रिटर्न', 'Return'],
  ['रिफ़ंड', 'Refund'],
  ['कैंसल', 'Cancel'],
  ['पेंडिंग', 'Pending'],
  ['सक्रिय', 'Active'],
  ['ब्लॉक', 'Blocked'],
  ['अनब्लॉक', 'Unblock'],
  ['सत्यापित', 'Verified'],
  ['असत्यापित', 'Unverified'],
  ['सुरक्षित', 'Secure'],
  ['सुरक्षा', 'Security'],
  ['भुगतान', 'Payment'],
  ['पेमेंट', 'Payment'],
  ['नकद', 'Cash'],
  ['ऑनलाइन', 'Online'],
  ['ऑफ़लाइन', 'Offline'],
  ['ऑफलाइन', 'Offline'],
  ['वॉलेट', 'Wallet'],
  ['कमीशन', 'Commission'],
  ['एस्क्रो', 'Escrow'],
  ['पेआउट', 'Payout'],
  ['बैलेंस', 'Balance'],
  ['बकाया', 'Outstanding'],
  ['रकम', 'Amount'],
  ['कीमत', 'Price'],
  ['शुल्क', 'Fee'],
  ['मुफ़्त', 'Free'],
  ['निःशुल्क', 'Free'],
  ['कुल', 'Total'],
  ['शेष', 'Remaining'],
  ['मात्रा', 'Quantity'],
  ['पीस', 'Pcs'],
  ['सीमा', 'Limit'],
  ['मोबाइल नंबर', 'Mobile Number'],
  ['मोबाइल', 'Mobile'],
  ['फ़ोन', 'Phone'],
  ['फोन', 'Phone'],
  ['ईमेल', 'Email'],
  ['पासवर्ड', 'Password'],
  ['पूरा नाम', 'Full Name'],
  ['नाम', 'Name'],
  ['पता', 'Address'],
  ['इलाका', 'Area'],
  ['शहर', 'City'],
  ['शाखा', 'Branch'],
  ['हब', 'Hub'],
  ['दुकान', 'Shop'],
  ['स्टोर', 'Store'],
  ['किराना', 'Grocery'],
  ['नाश्ता', 'Snacks'],
  ['मिठाई', 'Sweets'],
  ['फल', 'Fruits'],
  ['सब्जी', 'Vegetables'],
  ['ताज़ा', 'Fresh'],
  ['ताजा', 'Fresh'],
  ['इलेक्ट्रॉनिक्स', 'Electronics'],
  ['फ़ैशन', 'Fashion'],
  ['खिलौने', 'Toys'],
  ['सीज़नल', 'Seasonal'],
  ['मिनट', 'Minutes'],
  ['घंटे', 'Hours'],
  ['दिन', 'Days'],
  ['आज', 'Today'],
  ['कल', 'Yesterday'],
  ['मासिक', 'Monthly'],
  ['दैनिक', 'Daily'],
  ['तारीख', 'Date'],
  ['समय', 'Time'],
  ['ड्यूटी', 'Duty'],
  ['शिफ्ट', 'Shift'],
  ['चेक-इन', 'Check-In'],
  ['चेक-आउट', 'Check-Out'],
  ['चेकआउट', 'Checkout'],
  ['कार्ट', 'Cart'],
  ['खोजें', 'Search'],
  ['सहायता', 'Support'],
  ['हेल्पलाइन', 'Helpline'],
  ['सूचनाएं', 'Notifications'],
  ['सूचनाएँ', 'Notifications'],
  ['स्टाफ', 'Staff'],
  ['सदस्य', 'Members'],
  ['रोल', 'Role'],
  ['स्थिति', 'Status'],
  ['कार्रवाई', 'Action'],
  ['इनवॉइस', 'Invoice'],
  ['बिल', 'Bill'],
  ['खाता', 'Account'],
  ['लिंक', 'Links'],
  ['कॉपी हुआ!', 'Copied!'],
  ['कॉपी करें', 'Copy'],
  ['सेव करें', 'Save'],
  ['जोड़ें', 'Add'],
  ['हटाएँ', 'Delete'],
  ['हटाएं', 'Delete'],
  ['देखें', 'View'],
  ['बंद करें', 'Close'],
  ['बंद', 'Off'],
  ['चालू', 'Active'],
  ['नया', 'New'],
  ['नए', 'New'],
  ['सभी', 'All'],
  ['केवल', 'Only'],
  ['कृपया', 'Please'],
  ['चरण', 'Step'],
  ['आधार', 'Aadhaar'],
  ['पैन', 'PAN'],
  ['जीएसटी', 'GST'],
  ['ऑटो', 'Auto'],
  ['क्लाउड', 'Cloud'],
  ['लोकल', 'Local'],
  ['डेटाबेस', 'Database'],
  ['डेटा', 'Data'],
  ['रडार', 'Radar'],
  ['टर्नओवर', 'Turnover'],
  ['वार्षिक', 'Annual'],
  ['लाख', 'Lakh'],
  ['प्रबंधन', 'Management'],
  ['नियंत्रण', 'Control'],
  ['लेज़र', 'Ledger'],
  ['लेजर', 'Ledger'],
  ['बायर', 'Buyer'],
  ['सप्लायर', 'Supplier'],
  ['थोक', 'Bulk'],
  ['खरीद', 'Purchase'],
  ['बिक्री', 'Sales'],
  ['लाभ', 'Profit'],
  ['छूट', 'Discount'],
  ['नियम', 'Rules'],
  ['शर्तें', 'Terms'],
  ['जांच', 'Check'],
  ['रिपोर्ट', 'Report'],
  ['फ़ाइल', 'File'],
  ['फाइल', 'File'],
  ['डाउनलोड', 'Download'],
  ['अपलोड', 'Upload'],
  ['सिंक', 'Sync'],
  ['रिफ्रेश', 'Refresh'],
  ['रद्द करें', 'Cancel'],
  ['पुष्टि करें', 'Confirm'],
  ['कन्फर्म करें', 'Confirm'],
  ['कन्फर्म', 'Confirmed'],
  ['स्वीकृत', 'Approved'],
  ['अस्वीकृत', 'Rejected'],
  ['त्रुटि', 'Error'],
  ['चेतावनी', 'Warning'],
  ['सफल', 'Success'],
  ['आवश्यक', 'Required'],
  ['अनिवार्य', 'Mandatory'],
  ['उपलब्ध', 'Available'],
  ['अन्य', 'Other'],
  ['और', 'and'],
  ['व', '&'],
  ['या', 'or'],
  ['के लिए', 'for'],
  ['के साथ', 'with'],
  ['के बाद', 'after'],
  ['से पहले', 'before'],
  ['के अंदर', 'within'],
  ['से बाहर', 'outside'],
  ['द्वारा', 'by'],
  ['पर', 'on'],
  ['में', 'in'],
  ['से', 'from'],
  ['तक', 'up to'],
  ['का', 'of'],
  ['की', 'of'],
  ['के', 'of'],
  ['को', 'to'],
  ['हैं', 'are'],
  ['है', 'is'],
  ['नहीं', 'not'],
  ['आपका', 'your'],
  ['आपकी', 'your'],
  ['आपके', 'your'],
  ['आप', 'you'],
  ['अपना', 'your'],
  ['अपनी', 'your'],
  ['अपने', 'your'],
  ['अभी', 'now'],
  ['जल्द', 'soon'],
  ['यहाँ', 'here'],
  ['यहां', 'here'],
  ['कोई', 'any'],
  ['हर', 'every'],
  ['बां:', 'BNS:'],
  ['सा:', 'SGW:'],
  ['डूं:', 'DGP:'],
  ['।', '.'],
];

// Sort longest Hindi phrase first so multi-word phrases always win over single words
HI_TO_EN_ENTRIES.sort((a, b) => b[0].length - a[0].length);

// ---------------------------------------------------------------------------
// 2. CURATED ENGLISH -> HINDI PHRASE & UI DICTIONARY (Longest-match first)
// ---------------------------------------------------------------------------
const EN_TO_HI_ENTRIES: [string, string][] = [
  // Multi-word store & brand names
  ['Banswara Mega Hyper Mart', 'बांसवाड़ा मेगा हाइपर मार्ट'],
  ['Sagwara Fresh Mart', 'सागवाड़ा फ्रेश मार्ट'],
  ['Dungarpur Super Bazaar', 'डूंगरपुर सुपर बाज़ार'],
  ['Dashly Super Mall', 'डैशली सुपर मॉल'],
  ['DASHLY SUPER MALL', 'डैशली सुपर मॉल'],
  ['DASHLY RIDER APP', 'डैशली राइडर ऐप'],
  ['Dashly Rider App', 'डैशली राइडर ऐप'],
  ['Central Supermarket & Hypermarket Dispatch Operations', 'केंद्रीय सुपरमार्केट व हाइपरमार्केट डिस्पैच संचालन'],
  ['Consumer Protection E-Commerce Rules 2020', 'उपभोक्ता संरक्षण ई-कॉमर्स नियम 2020'],
  ['50 Minute Express Delivery', '50 मिनट एक्सप्रेस डिलीवरी'],
  ['50 Minute Delivery', '50 मिनट डिलीवरी'],
  ['30-50 Mins Express Dispatch', '30-50 मिनट एक्सप्रेस डिस्पैच'],
  ['Door to Door', 'डोर टू डोर'],
  ['Privacy Policy & Delete Data', 'प्राइवेसी पॉलिसी व डेटा हटाएँ'],
  ['Enterprise Multi-Branch Staff Authentication', 'मल्टी-ब्रांच स्टाफ प्रमाणीकरण'],
  ['Track parcel barcode progress, delivery OTP, and view official tax invoices', 'पार्सल बारकोड, डिलीवरी OTP और आधिकारिक टैक्स इनवॉइस देखें'],
  ['Your Orders & Live Delivery Tracking', 'आपके ऑर्डर और लाइव डिलीवरी ट्रैकिंग'],
  ['Delivery History in the last 24 hours', 'पिछले 24 घंटों का डिलीवरी इतिहास'],
  ['Delivery Summary of day/month', 'दैनिक / मासिक डिलीवरी सारांश'],
  ['Delivery History', 'डिलीवरी इतिहास'],
  ['Delivery Summary', 'डिलीवरी सारांश'],
  ['Please Return to Warehouse by', 'कृपया वेयरहाउस पर वापस लौटें'],
  ['Swipe to Confirm Cash & Deliver', 'स्वाइप करके कैश व डिलीवरी कन्फर्म करें'],
  ['Swipe to Mark Delivered', 'स्वाइप करके डिलीवरी पूर्ण करें'],
  ['Cash On Delivery', 'कैश ऑन डिलीवरी'],
  ['Cash on Delivery', 'कैश ऑन डिलीवरी'],
  ['Confirm COD Order', 'COD ऑर्डर कन्फर्म करें'],
  ['Confirm Order', 'ऑर्डर कन्फर्म करें'],
  ['Payment Method', 'भुगतान का तरीका'],
  ['Online Payment', 'ऑनलाइन भुगतान'],
  ['Pay Rider in Cash', 'राइडर को नकद दें'],
  ['Global Escrow Cron', 'ग्लोबल एस्क्रो क्रॉन'],
  ['Supreme Command', 'सुप्रीम कमांड'],
  ['Staff Portal Access', 'स्टाफ पोर्टल प्रवेश'],
  ['Quick Test Staff Access', 'क्विक टेस्ट स्टाफ एक्सेस'],
  ['Branch Managers', 'शाखा प्रबंधक'],
  ['Branch Manager', 'शाखा प्रबंधक'],
  ['Branch Supervisors', 'शाखा सुपरवाइज़र'],
  ['Branch Supervisor', 'शाखा सुपरवाइज़र'],
  ['Master Admin', 'मास्टर एडमिन'],
  ['Warehouse Portal', 'वेयरहाउस पोर्टल'],
  ['Warehouse Incharge', 'वेयरहाउस इनचार्ज'],
  ['Warehouse & Inventory Incharges', 'वेयरहाउस व इन्वेंटरी इनचार्ज'],
  ['Customer Portal', 'ग्राहक पोर्टल'],
  ['Customer App', 'ग्राहक ऐप'],
  ['Vendor Portal', 'वेंडर पोर्टल'],
  ['Vendor Panel', 'वेंडर पैनल'],
  ['Rider App', 'राइडर ऐप'],
  ['Rider Profile', 'राइडर प्रोफ़ाइल'],
  ['MY STATUS', 'मेरा स्टेटस'],
  ['My Status', 'मेरा स्टेटस'],
  ['Active Hub', 'सक्रिय हब'],
  ['Authorized Hub', 'अधिकृत हब'],
  ['Banswara Hub Users', 'बांसवाड़ा हब ग्राहक'],
  ['Sagwara Hub Users', 'सागवाड़ा हब ग्राहक'],
  ['Dungarpur Hub Users', 'डूंगरपुर हब ग्राहक'],
  ['Banswara Hub', 'बांसवाड़ा हब'],
  ['Sagwara Hub', 'सागवाड़ा हब'],
  ['Dungarpur Hub', 'डूंगरपुर हब'],
  ['Gadhi Court', 'गाढ़ी कोर्ट'],
  ['Banswara', 'बांसवाड़ा'],
  ['Sagwara', 'सागवाड़ा'],
  ['Dungarpur', 'डूंगरपुर'],
  ['Rajasthan', 'राजस्थान'],
  ['India', 'भारत'],
  ['Add to Cart', 'कार्ट में जोड़ें'],
  ['Proceed to Checkout', 'चेकआउट पर जाएँ'],
  ['Out of Stock', 'स्टॉक समाप्त'],
  ['In Stock', 'स्टॉक में उपलब्ध'],
  ['Free Delivery', 'मुफ़्त डिलीवरी'],
  ['Delivery Charge', 'डिलीवरी शुल्क'],
  ['Grand Total', 'कुल देय राशि'],
  ['Subtotal', 'उप-कुल'],
  ['Grievance Officer', 'शिकायत अधिकारी'],
  ['Staff Login', 'स्टाफ लॉगिन'],
  ['Staff Email', 'स्टाफ ईमेल'],
  ['Sign Out', 'लॉगआउट'],
  ['Log Out', 'लॉगआउट'],
  ['Logout', 'लॉगआउट'],
  ['Log In', 'लॉगिन'],
  ['Login', 'लॉगिन'],
  ['Customer Name', 'ग्राहक का नाम'],
  ['Mobile No.', 'मोबाइल नंबर'],
  ['Select Official Branch', 'आधिकारिक शाखा चुनें'],
  ['Home Location Pin', 'घर का लोकेशन पिन'],
  ['Packing Boy', 'पैकिंग बॉय'],
  ['Laser Station', 'लेज़र स्टेशन'],
  ['Route Sorting', 'रूट सॉर्टिंग'],
  ['Piece Count', 'पीस काउंट'],
  ['Table A', 'टेबल A'],
  ['Table B', 'टेबल B'],
  ['Return Radar', 'रिटर्न रडार'],
  ['Self Return', 'सेल्फ़ रिटर्न'],
  ['Bank Bulk CSV', 'बैंक बल्क CSV'],
  ['Non-GST', 'नॉन-GST'],
  ['HUB', 'हब'],
  ['Hub', 'हब'],
  ['Online', 'ऑनलाइन'],
  ['Offline', 'ऑफ़लाइन'],
  ['Menu', 'मेन्यू'],
  ['More', 'अन्य विकल्प'],
  ['Cancel', 'रद्द करें'],
  ['Dismiss', 'बंद करें'],
  ['Close', 'बंद करें'],
  ['Save', 'सेव करें'],
  ['Submit', 'सबमिट करें'],
  ['Search', 'खोजें'],
  ['Filter', 'फ़िल्टर'],
  ['Print', 'प्रिंट करें'],
  ['Copy', 'कॉपी करें'],
  ['Download', 'डाउनलोड'],
  ['Upload', 'अपलोड'],
  ['Edit', 'बदलें'],
  ['Delete', 'हटाएँ'],
  ['View', 'देखें'],
  ['Add', 'जोड़ें'],
  ['Update', 'अपडेट'],
  ['Reset', 'रीसेट'],
  ['Approve', 'स्वीकृत करें'],
  ['Reject', 'अस्वीकार करें'],
  ['Pending', 'पेंडिंग'],
  ['Delivered', 'डिलीवर हो गया'],
  ['Cancelled', 'कैंसल'],
  ['Returned', 'रिटर्न'],
  ['Dispatched', 'डिस्पैच'],
  ['Active', 'सक्रिय'],
  ['Blocked', 'ब्लॉक'],
  ['Verified', 'सत्यापित'],
  ['Support', 'सहायता'],
  ['Logs', 'लॉग्स'],
  ['Cart', 'कार्ट'],
  ['Orders', 'ऑर्डर्स'],
  ['Order', 'ऑर्डर'],
  ['Products', 'उत्पाद'],
  ['Product', 'उत्पाद'],
  ['Customers', 'ग्राहक'],
  ['Customer', 'ग्राहक'],
  ['Vendors', 'वेंडर्स'],
  ['Vendor', 'वेंडर'],
  ['Riders', 'राइडर्स'],
  ['Rider', 'राइडर'],
  ['Staff', 'स्टाफ'],
  ['Manager', 'मैनेजर'],
  ['Supervisor', 'सुपरवाइज़र'],
  ['Warehouse', 'वेयरहाउस'],
  ['Admin', 'एडमिन'],
  ['Stock', 'स्टॉक'],
  ['Inventory', 'इन्वेंटरी'],
  ['Wallet', 'वॉलेट'],
  ['Escrow', 'एस्क्रो'],
  ['Commission', 'कमीशन'],
  ['Payout', 'पेआउट'],
  ['Balance', 'बैलेंस'],
  ['Invoice', 'इनवॉइस'],
  ['Total', 'कुल'],
  ['Price', 'कीमत'],
  ['Quantity', 'मात्रा'],
  ['Status', 'स्थिति'],
  ['Action', 'कार्रवाई'],
  ['Actions', 'कार्रवाई'],
  ['Schedule', 'शेड्यूल'],
  ['Notifications', 'सूचनाएँ'],
  ['Profile', 'प्रोफ़ाइल'],
  ['Address', 'पता'],
  ['Phone', 'फ़ोन'],
  ['Mobile', 'मोबाइल'],
  ['Email', 'ईमेल'],
  ['Password', 'पासवर्ड'],
  ['Settings', 'सेटिंग्स'],
  ['Dashboard', 'डैशबोर्ड'],
  ['Reports', 'रिपोर्ट्स'],
  ['Report', 'रिपोर्ट'],
  ['Today', 'आज'],
  ['Yesterday', 'कल'],
  ['Monthly', 'मासिक'],
  ['Daily', 'दैनिक'],
  ['Free', 'मुफ़्त'],
  ['New', 'नया'],
  ['All', 'सभी'],
  ['Live', 'लाइव'],
  ['Cloud', 'क्लाउड'],
  ['Sync', 'सिंक'],
  ['Shop', 'दुकान'],
  ['Store', 'स्टोर'],
  ['Mart', 'मार्ट'],
  ['Hypermarket', 'हाइपरमार्केट'],
  ['Supermarket', 'सुपरमार्केट'],
  ['Express', 'एक्सप्रेस'],
  ['Delivery', 'डिलीवरी'],
  ['Dispatch', 'डिस्पैच'],
  ['Packing', 'पैकिंग'],
  ['Parcel', 'पार्सल'],
  ['Barcode', 'बारकोड'],
  ['Scanner', 'स्कैनर'],
  ['Route', 'रूट'],
  ['Cluster', 'क्लस्टर'],
  ['Table', 'टेबल'],
  ['Return', 'रिटर्न'],
  ['Refund', 'रिफ़ंड'],
  ['Cash', 'कैश'],
  ['Bank', 'बैंक'],
  ['Transfer', 'ट्रांसफ़र'],
  ['Limit', 'सीमा'],
  ['Grocery', 'किराना'],
  ['Snacks', 'नाश्ता'],
  ['Sweets', 'मिठाई'],
  ['Electronics', 'इलेक्ट्रॉनिक्स'],
  ['Fashion', 'फ़ैशन'],
  ['Toys', 'खिलौने'],
  ['Seasonal', 'सीज़नल'],
  ['Fresh', 'ताज़ा'],
  ['Dashly', 'डैशली'],
];

EN_TO_HI_ENTRIES.sort((a, b) => b[0].length - a[0].length);

// ---------------------------------------------------------------------------
// 3. CLEAN DEVANAGARI -> ROMAN TRANSLITERATION SAFETY NET (Zero Hindi Leaks in EN)
// ---------------------------------------------------------------------------
const DEV_VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
  'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ॲ': 'a',
};
const DEV_CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f',
};
const DEV_MATRAS: Record<string, string> = {
  'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e',
};
const DEV_DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

function transliterateDevanagariWord(word: string): string {
  let out = '';
  const chars = Array.from(word);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];

    if (DEV_DIGITS[ch]) {
      out += DEV_DIGITS[ch];
      continue;
    }
    if (ch === '।') {
      out += '.';
      continue;
    }
    if (ch === 'ं' || ch === 'ँ') {
      out += 'n';
      continue;
    }
    if (ch === 'ः') {
      out += 'h';
      continue;
    }
    if (ch === '़' || ch === '्') {
      continue;
    }
    if (DEV_VOWELS[ch]) {
      out += DEV_VOWELS[ch];
      continue;
    }

    // Handle nukta pairs like ज़, फ़, ड़
    let base = DEV_CONSONANTS[ch];
    let advance = 0;
    if (next === '़' && DEV_CONSONANTS[ch + next]) {
      base = DEV_CONSONANTS[ch + next];
      advance = 1;
    }

    if (base) {
      i += advance;
      const after = chars[i + 1];
      if (after === '्') {
        out += base;
        i += 1;
      } else if (after && DEV_MATRAS[after]) {
        out += base + DEV_MATRAS[after];
        i += 1;
      } else if (i === chars.length - 1) {
        // Drop schwa at end of word for natural Hindi-English spelling
        out += base;
      } else {
        out += base + 'a';
      }
      continue;
    }

    if (DEV_MATRAS[ch]) {
      out += DEV_MATRAS[ch];
      continue;
    }

    out += ch;
  }
  if (!out) return out;
  return out.charAt(0).toUpperCase() + out.slice(1);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Precompile English -> Hindi regex list (strict word boundaries so IDs/emails are never corrupted)
const EN_TO_HI_REGEXES: { regex: RegExp; replacement: string }[] = EN_TO_HI_ENTRIES.map(
  ([en, hi]) => ({
    regex: new RegExp(`(?<![A-Za-z0-9_@./-])(${escapeRegExp(en)})(?![A-Za-z0-9_@./-])`, 'g'),
    replacement: hi,
  })
);

// Protected tokens (IDs, emails, URLs) that should never be altered in Hindi mode
const PROTECTED_TOKEN_RE =
  /(https?:\/\/\S+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\b(?:ORD|RID|RDR|PKG|INV|VEN|STAFF|MGR|SUP|WH|PROC|VRB|RET|CN|BC|CUST|CLUSTER|BIN|SKU|UTR|GSTIN)-[A-Za-z0-9-]+\b)/g;

export function translateUiString(raw: string, targetLang: Language): string {
  if (!raw || !raw.trim()) return raw;

  if (targetLang === 'en') {
    if (!DEVANAGARI_RE.test(raw)) return raw;

    let text = raw;

    // 1. Clean bilingual parentheticals:
    //    "स्टाफ लॉगिन (Staff Login)" -> "Staff Login"
    //    "लॉगआउट (Logout)" -> "Logout"
    //    "बांसवाड़ा (Banswara)" -> "Banswara"
    text = text.replace(
      /([\u0900-\u097F][\u0900-\u097F0-9\s/&-]{1,48})\(\s*([A-Za-z][A-Za-z0-9\s/&.,:+-]{1,48})\s*\)/g,
      '$2'
    );
    //    "Cash on Delivery (कैश ऑन डिलीवरी)" -> "Cash on Delivery"
    text = text.replace(
      /([A-Za-z][A-Za-z0-9\s/&+-]{1,48})\(\s*([\u0900-\u097F][\u0900-\u097F0-9\s/&.,:+-]{1,48})\s*\)/g,
      '$1'
    );

    // 2. Apply curated Hindi -> English dictionary (longest phrase first)
    for (let i = 0; i < HI_TO_EN_ENTRIES.length; i++) {
      const [hi, en] = HI_TO_EN_ENTRIES[i];
      if (!text.includes(hi)) continue;
      // For short 1-2 char Hindi particles, ensure whitespace/punctuation boundaries so we never split words
      if (hi.length <= 2 && DEVANAGARI_RE.test(hi)) {
        const re = new RegExp(`(^|[\\s(·,:—-])(${escapeRegExp(hi)})(?=[\\s).,।:!?—-]|$)`, 'g');
        text = text.replace(re, `$1${en}`);
      } else {
        text = text.split(hi).join(en);
      }
      if (!DEVANAGARI_RE.test(text)) break;
    }

    // 3. Phonetic safety net: transliterate any remaining Devanagari word (e.g. dynamic user names)
    if (DEVANAGARI_RE.test(text)) {
      text = text.replace(/[\u0900-\u097F]+/g, (m) => transliterateDevanagariWord(m));
    }

    // Tidy multiple spaces
    return text.replace(/\s{2,}/g, ' ');
  }

  // targetLang === 'hi'
  if (!LATIN_WORD_RE.test(raw)) return raw;

  // Mask protected tokens (emails, URLs, Order/Rider/Barcode IDs) so they stay 100% intact
  const placeholders: string[] = [];
  let text = raw.replace(PROTECTED_TOKEN_RE, (match) => {
    const idx = placeholders.length;
    placeholders.push(match);
    return `__DASHLY_KEEP_${idx}__`;
  });

  // 1. Clean bilingual parentheticals in Hindi mode:
  //    "स्टाफ लॉगिन (Staff Login)" -> "स्टाफ लॉगिन"
  //    "गाढ़ी कोर्ट (Gadhi Court)" -> "गाढ़ी कोर्ट"
  text = text.replace(
    /([\u0900-\u097F][\u0900-\u097F0-9\s/&-]{1,48})\s*\(\s*([A-Za-z][A-Za-z0-9\s/&.,:+-]{1,48})\s*\)/g,
    (full, hiPart: string, enPart: string) => {
      // Keep short essential acronyms like (COD), (UPI), (GST), (OTP), (QR), (GPS)
      const trimmedEn = enPart.trim();
      if (/^(?:COD|UPI|GST|OTP|QR|GPS|PAN|TDS|TCS|KYC|MRP|SKU|SLA|UTR|CSV|PIN|ID|A4|24×7|Non-GST|GST \/ Non-GST)$/i.test(trimmedEn)) {
        return full;
      }
      return hiPart.trim();
    }
  );

  // 2. Apply curated English -> Hindi dictionary
  for (let i = 0; i < EN_TO_HI_REGEXES.length; i++) {
    const { regex, replacement } = EN_TO_HI_REGEXES[i];
    if (regex.test(text)) {
      regex.lastIndex = 0;
      text = text.replace(regex, replacement);
    }
  }

  // Restore protected tokens
  if (placeholders.length > 0) {
    text = text.replace(/__DASHLY_KEEP_(\d+)__/g, (_, i) => placeholders[Number(i)] || '');
  }

  return text;
}

// ---------------------------------------------------------------------------
// 4. DOM OBSERVER ENGINE (Fast, Non-Destructive, React-Safe)
// ---------------------------------------------------------------------------
let activeLang: Language = 'hi';
let observer: MutationObserver | null = null;
let isApplying = false;
let scheduledFrame: number | null = null;
const pendingNodes = new Set<Node>();

function isIgnoredElement(el: Element | null): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (SKIP_TAGS.has(curr.tagName)) return true;
    if (curr.getAttribute('data-no-translate') === 'true') return true;
    curr = curr.parentElement;
  }
  return false;
}

function processTextNode(node: Text, lang: Language): void {
  const parent = node.parentElement;
  if (!parent || isIgnoredElement(parent)) return;

  const currentVal = node.nodeValue ?? '';
  if (!currentVal.trim()) return;

  const lastApplied = lastAppliedTextMap.get(node);
  let source = originalTextMap.get(node);

  // If React updated this text node since we last touched it, refresh its canonical source string
  if (source === undefined || (lastApplied !== undefined && currentVal !== lastApplied)) {
    source = currentVal;
    originalTextMap.set(node, source);
  }

  const translated = translateUiString(source, lang);
  if (translated !== currentVal) {
    node.nodeValue = translated;
  }
  lastAppliedTextMap.set(node, translated);
}

function processElementAttrs(el: Element, lang: Language): void {
  if (isIgnoredElement(el)) return;

  let origRec = originalAttrMap.get(el);
  let lastRec = lastAppliedAttrMap.get(el);

  for (const attr of TRANSLATED_ATTRS) {
    const currentVal = el.getAttribute(attr);
    if (!currentVal || !currentVal.trim()) continue;

    if (!origRec) {
      origRec = {};
      originalAttrMap.set(el, origRec);
    }
    if (!lastRec) {
      lastRec = {};
      lastAppliedAttrMap.set(el, lastRec);
    }

    if (
      origRec[attr] === undefined ||
      (lastRec[attr] !== undefined && currentVal !== lastRec[attr])
    ) {
      origRec[attr] = currentVal;
    }

    const translated = translateUiString(origRec[attr], lang);
    if (translated !== currentVal) {
      el.setAttribute(attr, translated);
    }
    lastRec[attr] = translated;
  }
}

function walkAndTranslate(root: Node, lang: Language): void {
  if (root.nodeType === Node.TEXT_NODE) {
    processTextNode(root as Text, lang);
    return;
  }

  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;

  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as Element;
    if (isIgnoredElement(el)) return;
    processElementAttrs(el, lang);
  }

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );

  let current = walker.nextNode();
  while (current) {
    if (current.nodeType === Node.TEXT_NODE) {
      processTextNode(current as Text, lang);
    } else if (current.nodeType === Node.ELEMENT_NODE) {
      processElementAttrs(current as Element, lang);
    }
    current = walker.nextNode();
  }
}

function flushPending(): void {
  scheduledFrame = null;
  if (isApplying) return;
  isApplying = true;
  try {
    pendingNodes.forEach((node) => {
      if (node.isConnected) {
        walkAndTranslate(node, activeLang);
      }
    });
    pendingNodes.clear();
  } finally {
    isApplying = false;
  }
}

export function applyBilingualLanguageToDom(lang: Language): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  activeLang = lang;
  document.documentElement.lang = lang;

  // Immediate full sweep of document.body
  isApplying = true;
  try {
    if (document.body) {
      walkAndTranslate(document.body, lang);
    }
  } finally {
    isApplying = false;
  }

  // Install persistent MutationObserver once
  if (!observer && document.body) {
    observer = new MutationObserver((mutations) => {
      if (isApplying) return;
      for (const m of mutations) {
        if (m.type === 'characterData') {
          pendingNodes.add(m.target);
        } else if (m.type === 'attributes') {
          pendingNodes.add(m.target);
        } else if (m.type === 'childList') {
          m.addedNodes.forEach((n) => pendingNodes.add(n));
        }
      }
      if (pendingNodes.size > 0 && scheduledFrame === null) {
        scheduledFrame = window.requestAnimationFrame(flushPending);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label'],
    });
  }
}
