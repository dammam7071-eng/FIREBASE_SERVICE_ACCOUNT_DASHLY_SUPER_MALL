import React, { useState, useEffect, useRef } from 'react';
import {
  ShoppingBag,
  Search,
  CheckCircle,
  Truck,
  Plus,
  Minus,
  FileText,
  Clock,
  MapPin,
  Lock,
  ArrowRight,
  Sparkles,
  UserCheck,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  X,
  Flame,
  Bell,
  Heart,
  Star,
  ChevronLeft,
  ChevronRight,
  Tag,
  Zap,
  Timer,
  Home,
  Navigation,
  CheckCircle2,
  CreditCard,
  RotateCcw,
  Languages,
  Globe,
  SlidersHorizontal,
  LogOut,
  User as UserIcon,
  Menu,
  Info,
  Award,
  QrCode,
  Store as StoreIcon,
  Wallet,
  ExternalLink,
  Package,
  Cloud,
  Trash2,
  ChevronDown,
  LayoutGrid,
  ShoppingCart,
} from 'lucide-react';
import QRCode from 'qrcode';
import { Product, ProductCategory, Order, CustomerProfile, User, WAREHOUSE_COUNTER_LOCATIONS } from '../types';
import {
  MallStore,
  HERO_IMAGE,
  BRANCHES,
  CITY_LOCAL_ZONES,
  calculateDistanceKM,
  BRAND_LOGO_IMAGE,
  resolveProductImageUrl,
  generateOrderIdempotencyKey,
} from '../services/store';
import { FirebaseSyncService, CloudSessionState } from '../services/firebaseSync';
import { CartDrawer } from './CartDrawer';
import { NoonLocationAddressFlow, SavedNoonAddressPayload } from './NoonLocationAddressFlow';
import { DeliveryTimer } from './DeliveryTimer';
import { LiveScooterRiderTracker } from './LiveScooterRiderTracker';
import { useLanguage } from '../services/languageContext';

interface CustomerPortalProps {
  users?: User[];
  products: Product[];
  orders: Order[];
  selectedBranchId: string;
  customerProfile: CustomerProfile;
  isCartDrawerOpen?: boolean;
  setIsCartDrawerOpen?: (open: boolean) => void;
  onCartCountChange?: (count: number) => void;
  onViewInvoice: (order: Order) => void;
  onOpenPrivacyPolicy?: () => void;
}

const CATEGORIES: { key: ProductCategory | 'All'; labelHi: string; labelEn: string }[] = [
  { key: 'All', labelHi: 'सभी सामान', labelEn: 'All Catalog' },
  { key: 'DailyNeeds', labelHi: 'दैनिक ज़रूरतें', labelEn: 'Daily Needs' },
  { key: 'MobileAccessories', labelHi: 'मोबाइल एक्सेसरीज', labelEn: 'Mobile & Accessories' },
  { key: 'FestiveSeasonal', labelHi: 'त्योहार व सीज़नल', labelEn: 'Festive & Seasonal' },
  { key: 'BeautyCare', labelHi: 'सौंदर्य व वेलनेस', labelEn: 'Beauty & Wellness' },
  { key: 'ClothingApparel', labelHi: 'परिधान व कपड़े', labelEn: 'Clothing & Apparel' },
  { key: 'ToysGames', labelHi: 'खिलौने व गेम्स', labelEn: 'Toys & Games' },
  { key: 'GiftingDecor', labelHi: 'उपहार व सजावट', labelEn: 'Gifting & Decor' },
  { key: 'GeneralCatalog', labelHi: 'सामान्य कैटलॉग', labelEn: 'General Catalog' },
];

interface PromoBanner {
  id: string;
  badgeHi: string;
  badgeEn: string;
  deliveryTagHi: string;
  deliveryTagEn: string;
  titleHi: string;
  titleEn: string;
  descHi: string;
  descEn: string;
  ctaHi: string;
  ctaEn: string;
  categoryTarget: ProductCategory | 'All';
  image: string;
  bgGradient: string;
}

const BRANCH_PROMO_BANNERS: Record<string, PromoBanner[]> = {
  Banswara: [
    {
      id: 'banner-banswara-1',
      badgeHi: 'बांसवाड़ा · महा बचत उत्सव (कॉलेज रोड, कस्टम चौराहा)',
      badgeEn: 'BANSWARA · MEGA SAVINGS (College Road, Custom Chouraha)',
      deliveryTagHi: '⚡ 50 मिनट सुपरमॉल डिलीवरी',
      deliveryTagEn: '⚡ 50 Mins Super Mall Delivery',
      titleHi: 'FRESH DAILY ताज़ा ज़रूरतें, त्योहार सज्जा एवं घरेलू सामान',
      titleEn: 'Fresh Daily Needs, Festive Decor & General Essentials',
      descHi: 'बांसवाड़ा शहर व खांदू कॉलोनी क्षेत्र में शुद्धता व सीलबंद क्वालिटी चेक के साथ 50 मिनट सुपर मॉल डिलीवरी।',
      descEn: 'Direct fulfillment with guaranteed freshness, sealed parcel quality check across Banswara city.',
      ctaHi: 'बांसवाड़ा सुपरमॉल देखें',
      ctaEn: 'Explore Banswara Mall',
      categoryTarget: 'DailyNeeds',
      image: HERO_IMAGE,
      bgGradient: 'from-slate-950 via-slate-900 to-indigo-950',
    },
    {
      id: 'banner-banswara-2',
      badgeHi: 'बांसवाड़ा गैजेट्स धमाका · 40% तक छूट',
      badgeEn: 'BANSWARA GADGETS · UP TO 40% OFF',
      deliveryTagHi: '⚡ 30 मिनट एक्सप्रेस',
      deliveryTagEn: '⚡ 30 Mins Express',
      titleHi: 'मोबाइल एक्सेसरीज, हाई-स्पीड चार्जर एवं ऑडियो डिवाइसेज',
      titleEn: 'Mobile Accessories, Fast Chargers & Audio Tech',
      descHi: 'बांसवाड़ा के स्थानीय स्टॉक से ओरिजिनल ईयरबड्स, फोन कवर व फास्ट चार्जर तुरंत आपके घर।',
      descEn: 'Certified original fast chargers and audio devices dispatched instantly from Banswara hub.',
      ctaHi: 'गैजेट्स देखें',
      ctaEn: 'View Gadgets',
      categoryTarget: 'MobileAccessories',
      image: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&q=80',
      bgGradient: 'from-slate-950 via-blue-950 to-slate-900',
    },
    {
      id: 'banner-banswara-4',
      badgeHi: 'बांसवाड़ा त्योहार व परिधान · विशेष छूट',
      badgeEn: 'BANSWARA FESTIVE · CURATED DEALS',
      deliveryTagHi: '⚡ 50 मिनट डिलीवरी',
      deliveryTagEn: '⚡ 50 Mins Delivery',
      titleHi: 'राजस्थानी कुर्ते, उपहार हैंपर्स एवं होम डेकोर कलेक्शन',
      titleEn: 'Handwoven Apparel, Gift Hampers & Festive Home Decor',
      descHi: 'त्योहारों व पारिवारिक आयोजनों के लिए बांसवाड़ा की विशेष पसंद।',
      descEn: 'Festive ethnic wear and curated home gifting sets for Banswara families.',
      ctaHi: 'कलेक्शन देखें',
      ctaEn: 'Browse Collection',
      categoryTarget: 'FestiveSeasonal',
      image: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=900&q=80',
      bgGradient: 'from-slate-950 via-purple-950 to-slate-900',
    },
  ],
  Sagwara: [
    {
      id: 'banner-sagwara-1',
      badgeHi: 'सागवाड़ा · महा बचत उत्सव (मांडवी चौक, गोल चौराहा)',
      badgeEn: 'SAGWARA · MEGA SAVINGS (Mandvi Chowk, Gol Chouraha)',
      deliveryTagHi: '⚡ 50 मिनट सुपरमॉल डिलीवरी',
      deliveryTagEn: '⚡ 50 Mins Super Mall Delivery',
      titleHi: 'FRESH DAILY सागवाड़ा ताज़ा ज़रूरतें एवं घरेलू सामान',
      titleEn: 'Fresh Daily Needs, Festive Decor & General Essentials',
      descHi: 'सागवाड़ा नगर पालिका क्षेत्र व पुनर्वास कॉलोनी में 50 मिनट सुपर मॉल एक्सप्रेस डिलीवरी।',
      descEn: 'Fulfillment with guaranteed freshness and sealed parcel quality check across Sagwara.',
      ctaHi: 'सागवाड़ा सुपरमॉल देखें',
      ctaEn: 'Explore Sagwara Mall',
      categoryTarget: 'DailyNeeds',
      image: HERO_IMAGE,
      bgGradient: 'from-slate-950 via-slate-900 to-indigo-950',
    },
    {
      id: 'banner-sagwara-2',
      badgeHi: 'सागवाड़ा गैजेट्स कार्निवल · 40% तक छूट',
      badgeEn: 'SAGWARA GADGETS · UP TO 40% OFF',
      deliveryTagHi: '⚡ 30 मिनट एक्सप्रेस',
      deliveryTagEn: '⚡ 30 Mins Express',
      titleHi: 'मोबाइल एक्सेसरीज, फास्ट चार्जर एवं ऑडियो सिस्टम',
      titleEn: 'Mobile Accessories, Fast Chargers & Audio Tech',
      descHi: 'सागवाड़ा के ग्राहकों के लिए ओरिजिनल वायरलेस ईयरबड्स, बैककवर और केबल्स।',
      descEn: 'Original certified audio & mobile gear dispatched directly across Sagwara.',
      ctaHi: 'इलेक्ट्रॉनिक्स देखें',
      ctaEn: 'View Electronics',
      categoryTarget: 'MobileAccessories',
      image: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&q=80',
      bgGradient: 'from-slate-950 via-blue-950 to-slate-900',
    },
    {
      id: 'banner-sagwara-4',
      badgeHi: 'सागवाड़ा त्योहार व परिधान · विशेष डील्स',
      badgeEn: 'SAGWARA FESTIVE · CURATED DEALS',
      deliveryTagHi: '⚡ 50 मिनट डिलीवरी',
      deliveryTagEn: '⚡ 50 Mins Delivery',
      titleHi: 'राजस्थानी कुर्ते, उपहार हैंपर्स एवं होम डेकोर कलेक्शन',
      titleEn: 'Handwoven Apparel, Gift Hampers & Festive Home Decor',
      descHi: 'पारिवारिक आयोजनों और उत्सवों के लिए सागवाड़ा की मनपसंद वैरायटी।',
      descEn: 'Traditional festive ethnic wear, brass decor, and gift boxes for Sagwara.',
      ctaHi: 'कलेक्शन देखें',
      ctaEn: 'Browse Collection',
      categoryTarget: 'FestiveSeasonal',
      image: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=900&q=80',
      bgGradient: 'from-slate-950 via-purple-950 to-slate-900',
    },
  ],
  Dungarpur: [
    {
      id: 'banner-dungarpur-1',
      badgeHi: 'डूंगरपुर · महा बचत मेला (गैप सागर की पाल, सिंटेक्स चौराहा)',
      badgeEn: 'DUNGARPUR · MEGA SAVINGS (Gaib Sagar, Sintex Chouraha)',
      deliveryTagHi: '⚡ 50 मिनट सुपरमॉल डिलीवरी',
      deliveryTagEn: '⚡ 50 Mins Super Mall Delivery',
      titleHi: 'FRESH DAILY डूंगरपुर ताज़ा ज़रूरतें एवं घरेलू सामान',
      titleEn: 'Fresh Daily Needs, Festive Decor & General Essentials',
      descHi: 'डूंगरपुर शहर, पुराना बस स्टैंड व शिवाजी नगर में 50 मिनट सुपरमॉल एक्सप्रेस डिलीवरी।',
      descEn: 'Guaranteed freshness and sealed parcel quality check across Dungarpur city.',
      ctaHi: 'डूंगरपुर सुपरमॉल देखें',
      ctaEn: 'Explore Dungarpur Mall',
      categoryTarget: 'DailyNeeds',
      image: HERO_IMAGE,
      bgGradient: 'from-slate-950 via-slate-900 to-indigo-950',
    },
    {
      id: 'banner-dungarpur-2',
      badgeHi: 'डूंगरपुर गैजेट्स उत्सव · 40% तक छूट',
      badgeEn: 'DUNGARPUR GADGETS · UP TO 40% OFF',
      deliveryTagHi: '⚡ 30 मिनट एक्सप्रेस',
      deliveryTagEn: '⚡ 30 Mins Express',
      titleHi: 'मोबाइल एक्सेसरीज, फास्ट चार्जर एवं ऑडियो गैजेट्स',
      titleEn: 'Mobile Accessories, Fast Chargers & Audio Tech',
      descHi: 'डूंगरपुर के ग्राहकों के लिए ओरिजिनल वायरलेस ईयरबड्स, फोन कवर व केबल्स।',
      descEn: 'Certified original fast chargers and accessories dispatched across Dungarpur.',
      ctaHi: 'गैजेट्स देखें',
      ctaEn: 'View Gadgets',
      categoryTarget: 'MobileAccessories',
      image: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&q=80',
      bgGradient: 'from-slate-950 via-blue-950 to-slate-900',
    },
    {
      id: 'banner-dungarpur-4',
      badgeHi: 'डूंगरपुर त्योहार व परिधान · आकर्षक डील्स',
      badgeEn: 'DUNGARPUR FESTIVE · CURATED DEALS',
      deliveryTagHi: '⚡ 50 मिनट डिलीवरी',
      deliveryTagEn: '⚡ 50 Mins Delivery',
      titleHi: 'राजस्थानी कुर्ते, उपहार हैंपर्स एवं होम डेकोर कलेक्शन',
      titleEn: 'Handwoven Apparel, Gift Hampers & Festive Home Decor',
      descHi: 'पारिवारिक आयोजनों और त्योहारों के लिए डूंगरपुर का विशेष संग्रह।',
      descEn: 'Festive wear, pooja brass sets, and gift hampers for Dungarpur.',
      ctaHi: 'कलेक्शन देखें',
      ctaEn: 'Browse Collection',
      categoryTarget: 'FestiveSeasonal',
      image: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=900&q=80',
      bgGradient: 'from-slate-950 via-purple-950 to-slate-900',
    },
  ],
};

interface QuickTile {
  id: string;
  offerHi: string;
  offerEn: string;
  titleHi: string;
  titleEn: string;
  categoryKey: ProductCategory | 'All';
  bgClass: string;
  borderClass: string;
  tagClass: string;
  iconText: string;
}

const QUICK_CATEGORY_TILES: QuickTile[] = [
  {
    id: 'q-hot',
    offerHi: 'कड़ाही से ताज़ा',
    offerEn: 'Fresh Kadhai',
    titleHi: 'गरमा-गरम स्नैक्स',
    titleEn: 'Hot Snacks',
    categoryKey: 'DailyNeeds',
    bgClass: 'bg-amber-50/80 hover:bg-amber-100/80',
    borderClass: 'border-amber-200',
    tagClass: 'bg-amber-500 text-slate-950',
    iconText: '🔥',
  },
  {
    id: 'q-mobile',
    offerHi: '15% अतिरिक्त छूट',
    offerEn: 'Extra 15% Off',
    titleHi: 'मोबाइल एक्सेसरीज',
    titleEn: 'Mobile & Tech',
    categoryKey: 'MobileAccessories',
    bgClass: 'bg-blue-50/80 hover:bg-blue-100/80',
    borderClass: 'border-blue-200',
    tagClass: 'bg-blue-600 text-white',
    iconText: '📱',
  },
  {
    id: 'q-fashion',
    offerHi: '40% तक छूट',
    offerEn: 'Up to 40% Off',
    titleHi: 'परिधान व फैशन',
    titleEn: 'Fashion',
    categoryKey: 'ClothingApparel',
    bgClass: 'bg-purple-50/80 hover:bg-purple-100/80',
    borderClass: 'border-purple-200',
    tagClass: 'bg-purple-600 text-white',
    iconText: '👕',
  },
  {
    id: 'q-festive',
    offerHi: 'मेगा सेविंग्स',
    offerEn: 'Mega Deals',
    titleHi: 'त्योहार व गिफ्ट्स',
    titleEn: 'Gifts & Decor',
    categoryKey: 'FestiveSeasonal',
    bgClass: 'bg-rose-50/80 hover:bg-rose-100/80',
    borderClass: 'border-rose-200',
    tagClass: 'bg-rose-600 text-white',
    iconText: '🎁',
  },
  {
    id: 'q-beauty',
    offerHi: '₹49 से शुरू',
    offerEn: 'From ₹49',
    titleHi: 'सौंदर्य व वेलनेस',
    titleEn: 'Beauty Care',
    categoryKey: 'BeautyCare',
    bgClass: 'bg-pink-50/80 hover:bg-pink-100/80',
    borderClass: 'border-pink-200',
    tagClass: 'bg-pink-600 text-white',
    iconText: '✨',
  },
  {
    id: 'q-toys',
    offerHi: 'किड्स स्पेशल',
    offerEn: 'Kids Special',
    titleHi: 'खिलौने व गेम्स',
    titleEn: 'Toys & Games',
    categoryKey: 'ToysGames',
    bgClass: 'bg-indigo-50/80 hover:bg-indigo-100/80',
    borderClass: 'border-indigo-200',
    tagClass: 'bg-indigo-600 text-white',
    iconText: '🧸',
  },
];

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  users = [],
  products,
  orders,
  selectedBranchId,
  customerProfile,
  isCartDrawerOpen,
  setIsCartDrawerOpen,
  onCartCountChange,
  onViewInvoice,
  onOpenPrivacyPolicy,
}) => {
  const { t, isHindi, language, setLanguage } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isLocationFlowOpen, setIsLocationFlowOpen] = useState(false);
  const [locationFlowStep, setLocationFlowStep] = useState<'map' | 'details'>('map');
  const [pendingCheckoutAfterLocation, setPendingCheckoutAfterLocation] = useState(false);
  const [dismissedTopFarBanner, setDismissedTopFarBanner] = useState(false);
  const [customerDistanceKM, setCustomerDistanceKM] = useState<number>(1.2);
  const [showCustomerMenu, setShowCustomerMenu] = useState(false);
  const [expandedMenuItem, setExpandedMenuItem] = useState<string | null>(null);
  const [preferredPayMethod, setPreferredPayMethod] = useState<'UPI' | 'CARD' | 'COD'>('UPI');
  const [whatsappAlertsEnabled, setWhatsappAlertsEnabled] = useState(true);
  const [expressAlertsEnabled, setExpressAlertsEnabled] = useState(true);

  // Customer Self-Return @ Warehouse Counter States (10 AM - 4 PM, Return Wallet ONLY)
  const storeState = MallStore.getState();
  const selfReturnRequests = storeState.selfReturnRequests || [];
  const [isSelfReturnModalOpen, setIsSelfReturnModalOpen] = useState(false);
  const [selectedSelfReturnOrderId, setSelectedSelfReturnOrderId] = useState<string>('');
  const [selectedSelfReturnBarcode, setSelectedSelfReturnBarcode] = useState<string>('');
  const [selectedSelfReturnReason, setSelectedSelfReturnReason] = useState<string>(
    'सामान सही नहीं / साइज या रंग बदलना है'
  );
  const [selfReturnFeedback, setSelfReturnFeedback] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [activeSelfReturnId, setActiveSelfReturnId] = useState<string | null>(null);
  const [selfReturnQrDataUrl, setSelfReturnQrDataUrl] = useState<string>('');

  const displayedSelfReturnPass =
    (activeSelfReturnId
      ? selfReturnRequests.find((sr) => sr.selfReturnId === activeSelfReturnId)
      : null) ||
    selfReturnRequests.find(
      (sr) =>
        sr.orderId === selectedSelfReturnOrderId &&
        (!selectedSelfReturnBarcode || sr.itemBarcode === selectedSelfReturnBarcode)
    ) ||
    null;

  useEffect(() => {
    if (!displayedSelfReturnPass) {
      setSelfReturnQrDataUrl('');
      return;
    }
    const payload = JSON.stringify({
      type: 'DASHLY_SELF_RETURN',
      selfReturnId: displayedSelfReturnPass.selfReturnId,
      orderId: displayedSelfReturnPass.orderId,
      itemBarcode: displayedSelfReturnPass.itemBarcode,
      branchId: displayedSelfReturnPass.branchId,
      refundTarget: 'ReturnWallet',
      amount: displayedSelfReturnPass.refundAmount,
    });
    QRCode.toDataURL(payload, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    })
      .then((url: string) => setSelfReturnQrDataUrl(url))
      .catch(() => setSelfReturnQrDataUrl(''));
  }, [displayedSelfReturnPass?.selfReturnId, displayedSelfReturnPass?.status]);

  const openSelfReturnModal = (orderId?: string) => {
    setShowCustomerMenu(false);
    setSelfReturnFeedback(null);
    if (orderId) {
      setSelectedSelfReturnOrderId(orderId);
      const targetOrd = orders.find((o) => o.orderId === orderId);
      const barcode = targetOrd?.items[0]?.barcode || '';
      setSelectedSelfReturnBarcode(barcode);
      const existingPass = selfReturnRequests.find((sr) => sr.orderId === orderId);
      setActiveSelfReturnId(existingPass ? existingPass.selfReturnId : null);
    } else {
      const eligibleFirst = orders.find((o) => {
        const isDel =
          o.riderWorkflow.status === 'Delivered' || o.riderWorkflow.status === 'Escrow_Released';
        if (!isDel) return false;
        const dt = new Date(o.riderWorkflow.deliveredAt || o.createdAt).getTime();
        return (Date.now() - dt) / 86400000 <= 7;
      });
      if (eligibleFirst) {
        setSelectedSelfReturnOrderId(eligibleFirst.orderId);
        setSelectedSelfReturnBarcode(eligibleFirst.items[0]?.barcode || '');
        const existingPass = selfReturnRequests.find((sr) => sr.orderId === eligibleFirst.orderId);
        setActiveSelfReturnId(
          existingPass ? existingPass.selfReturnId : selfReturnRequests[0]?.selfReturnId || null
        );
      } else if (selfReturnRequests[0]) {
        setSelectedSelfReturnOrderId(selfReturnRequests[0].orderId);
        setSelectedSelfReturnBarcode(selfReturnRequests[0].itemBarcode);
        setActiveSelfReturnId(selfReturnRequests[0].selfReturnId);
      }
    }
    setIsSelfReturnModalOpen(true);
  };

  const handleCreateSelfReturnPass = () => {
    if (!selectedSelfReturnOrderId) {
      setSelfReturnFeedback({
        text: 'कृपया पहले कोई पात्र (7 दिनों के भीतर डिलीवर) ऑर्डर चुनें।',
        isError: true,
      });
      return;
    }
    const ord = orders.find((o) => o.orderId === selectedSelfReturnOrderId);
    const barcode = selectedSelfReturnBarcode || ord?.items[0]?.barcode || '';
    const res = MallStore.createSelfReturnRequest({
      orderId: selectedSelfReturnOrderId,
      itemBarcode: barcode,
      reason: selectedSelfReturnReason,
    });
    if (res.success && res.request) {
      setActiveSelfReturnId(res.request.selfReturnId);
      setSelfReturnFeedback({
        text: `✅ सेल्फ-रिटर्न पास [${res.request.selfReturnId}] तैयार है! अपना गुप्त PIN [${res.request.secretPin}] वेयरहाउस काउंटर (10 AM – 4 PM) पर QC पास होने के बाद ही बताएं।`,
      });
    } else {
      setSelfReturnFeedback({
        text: res.error || 'पास बनाने में समस्या आई।',
        isError: true,
      });
    }
  };

  // Auto-Sliding Hero Carousel State (Advances every 3.5s, pauses on hover/touch)
  const promoBanners = BRANCH_PROMO_BANNERS[selectedBranchId] || BRANCH_PROMO_BANNERS['Banswara'];
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [isBannerPaused, setIsBannerPaused] = useState(false);

  useEffect(() => {
    setActiveBannerIdx(0);
  }, [selectedBranchId]);

  useEffect(() => {
    if (isBannerPaused) return;
    const interval = setInterval(() => {
      setActiveBannerIdx((prev) => (prev + 1) % promoBanners.length);
    }, 3500);
    return () => clearInterval(interval);
  }, [isBannerPaused, promoBanners.length]);

  // Flash Deals Live Countdown Timer (Ticks every second)
  const [flashSecondsLeft, setFlashSecondsLeft] = useState(27738); // ~07h:42m:18s
  useEffect(() => {
    const timer = setInterval(() => {
      setFlashSecondsLeft((prev) => (prev > 0 ? prev - 1 : 28800));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatFlashTime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h.toString().padStart(2, '0')}h : ${m.toString().padStart(2, '0')}m : ${s.toString().padStart(2, '0')}s`;
  };

  // Wishlist Heart Toggle State
  const [wishlist, setWishlist] = useState<Record<string, boolean>>({});
  const toggleWishlist = (productId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setWishlist((prev) => ({
      ...prev,
      [productId]: !prev[productId],
    }));
  };

  // Refs for horizontal swipe carousels
  const flashCarouselRef = useRef<HTMLDivElement>(null);
  const megaCarouselRef = useRef<HTMLDivElement>(null);

  const scrollContainer = (ref: React.RefObject<HTMLDivElement | null>, direction: 'left' | 'right') => {
    if (ref.current) {
      const scrollOffset = direction === 'left' ? -260 : 260;
      ref.current.scrollBy({ left: scrollOffset, behavior: 'smooth' });
    }
  };

  // Cart Drawer State (Controlled or Local)
  const [localCartDrawerOpen, setLocalCartDrawerOpen] = useState(false);
  const isDrawerOpen = isCartDrawerOpen !== undefined ? isCartDrawerOpen : localCartDrawerOpen;
  const setDrawerOpen = setIsCartDrawerOpen || setLocalCartDrawerOpen;

  // Customer Registration & Legal Terms Acceptance States (Opened on demand, never blocks browsing)
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [regName, setRegName] = useState(customerProfile.name || '');
  const [regPhone, setRegPhone] = useState(customerProfile.phone || '');
  const [regAddress, setRegAddress] = useState(customerProfile.address || '');
  const [regBranch, setRegBranch] = useState(customerProfile.selectedBranchId || selectedBranchId);
  const [regHomeZoneId, setRegHomeZoneId] = useState<string>(
    (CITY_LOCAL_ZONES[customerProfile.selectedBranchId || selectedBranchId] || CITY_LOCAL_ZONES.Banswara)[0].id
  );
  const [regHomeGpsCoords, setRegHomeGpsCoords] = useState<{ latitude: number; longitude: number } | null>(
    customerProfile.homeLocation || null
  );
  const [regGpsMessage, setRegGpsMessage] = useState<string | null>(null);
  const [regAgreed, setRegAgreed] = useState(customerProfile.termsAccepted || false);
  const [regAgeConfirmed, setRegAgeConfirmed] = useState(customerProfile.termsAccepted || false);
  const [regError, setRegError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState(customerProfile.name || '');
  const [customerPhone, setCustomerPhone] = useState(customerProfile.phone || '');
  const [customerAddress, setCustomerAddress] = useState(customerProfile.address || '');
  const [paymentMethod, setPaymentMethod] = useState<'Online' | 'COD'>('COD');
  const [useReturnWallet, setUseReturnWallet] = useState<boolean>(true);
  const [confirmCancelOrderId, setConfirmCancelOrderId] = useState<string | null>(null);
  const [orderSuccessMessage, setOrderSuccessMessage] = useState<string | null>(null);
  const [customerCloudSession, setCustomerCloudSession] = useState<CloudSessionState>(() =>
    FirebaseSyncService.getSession()
  );
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);

  useEffect(() => {
    return FirebaseSyncService.subscribeSession(setCustomerCloudSession);
  }, []);

  const handleConnectGoogleForCloudSync = async () => {
    setRegError(null);
    setIsConnectingGoogle(true);
    try {
      const res = await FirebaseSyncService.signInWithGooglePopup();
      if (res.success) {
        const s = FirebaseSyncService.getSession();
        if (s.displayName && !regName.trim()) {
          setRegName(s.displayName);
        }
        // Immediately sync existing profile if already registered
        if (customerProfile.isRegistered) {
          void FirebaseSyncService.syncCustomerProfileToCloud(customerProfile);
        }
      } else {
        const rawErr = res.error || '';
        if (rawErr.includes('unauthorized-domain')) {
          setRegError(
            'Google क्लाउड लॉगिन अभी इस डोमेन के लिए सक्रिय नहीं है — आप अभी सीधे मोबाइल नंबर से पंजीकरण पूरा कर सकते हैं।'
          );
        } else {
          setRegError('Google लॉगिन पूरा नहीं हो सका। आप दोबारा कोशिश करें या नीचे फॉर्म भरकर आगे बढ़ें।');
        }
      }
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  // Unified Automatic GPS & Delivery Destination States
  const [selectedAddressMode, setSelectedAddressMode] = useState<'permanent' | 'liveLocation'>('permanent');
  const [liveLocationAddress, setLiveLocationAddress] = useState('लाइव GPS लोकेशन जाँची जा रही है...');
  const [liveCoords, setLiveCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'detecting' | 'verified' | 'denied'>('detecting');
  const [showAutoDetectPrompt, setShowAutoDetectPrompt] = useState<boolean>(false);
  const [detectedAddress, setDetectedAddress] = useState<string>('');
  const [detectedCity, setDetectedCity] = useState<string>('');

  // Point 4: Only show active order tracker if customer actually placed an order in this session
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

  const branchConfig = MallStore.getBranchSetting(selectedBranchId);
  const activeBranchObj = BRANCHES.find((b) => b.id === selectedBranchId) || BRANCHES[0];
  const branchLocalZones = CITY_LOCAL_ZONES[selectedBranchId] || CITY_LOCAL_ZONES.Banswara;

  // 1) Saved Permanent Home Coordinates (stored when creating ID or updating Home Zone)
  const hasSavedHomeInBranch = Boolean(
    customerProfile.homeLocation &&
      calculateDistanceKM(
        customerProfile.homeLocation.latitude,
        customerProfile.homeLocation.longitude,
        activeBranchObj.lat,
        activeBranchObj.lon
      ) <= 30
  );
  const savedHomeCoords = hasSavedHomeInBranch && customerProfile.homeLocation
    ? customerProfile.homeLocation
    : { latitude: branchLocalZones[0].lat, longitude: branchLocalZones[0].lon };

  const matchedHomeZone =
    branchLocalZones.find(
      (z) =>
        Math.abs(z.lat - savedHomeCoords.latitude) < 0.002 &&
        Math.abs(z.lon - savedHomeCoords.longitude) < 0.002
    ) || branchLocalZones[0];

  const savedHomeLabel =
    hasSavedHomeInBranch && customerProfile.homeTown
      ? customerProfile.homeTown
      : matchedHomeZone.label;

  const savedHomeDistToHubKM =
    Math.round(
      calculateDistanceKM(
        savedHomeCoords.latitude,
        savedHomeCoords.longitude,
        activeBranchObj.lat,
        activeBranchObj.lon
      ) * 10
    ) / 10;

  // 2) Automatic Real Device GPS Status (100% Tamper-Proof — NO manual live location spoof)
  const deviceDistToHubKM =
    gpsStatus === 'verified' && liveCoords
      ? Math.round(
          calculateDistanceKM(
            liveCoords.latitude,
            liveCoords.longitude,
            activeBranchObj.lat,
            activeBranchObj.lon
          ) * 10
        ) / 10
      : null;

  const isVerifiedInCircle =
    gpsStatus === 'verified' && deviceDistToHubKM !== null && deviceDistToHubKM <= 15;
  const isOutOfCircle =
    gpsStatus === 'verified' && deviceDistToHubKM !== null && deviceDistToHubKM > 15;
  const isGpsUnverified = gpsStatus !== 'verified';

  const effectiveLiveLabel = isVerifiedInCircle
    ? `${liveLocationAddress} (सत्यापित लाइव GPS)`
    : isOutOfCircle
    ? 'आउट ऑफ सर्कल (15 KM से बाहर)'
    : gpsStatus === 'detecting'
    ? 'लाइव GPS जाँचा जा रहा है...'
    : 'लाइव GPS बंद / असत्यापित';

  // Auto-keep delivery destination on Saved Home whenever phone is outside 15 KM or GPS not verified
  useEffect(() => {
    if (!isVerifiedInCircle && selectedAddressMode === 'liveLocation') {
      setSelectedAddressMode('permanent');
    }
  }, [isVerifiedInCircle, selectedAddressMode]);

  // 3) Distance between phone's real verified GPS and Saved Home (only when inside 15 KM circle)
  const distanceFromHomeKM =
    isVerifiedInCircle && liveCoords
      ? Math.round(
          calculateDistanceKM(
            savedHomeCoords.latitude,
            savedHomeCoords.longitude,
            liveCoords.latitude,
            liveCoords.longitude
          ) * 10
        ) / 10
      : 0;
  const isAwayFromHomeInCircle = isVerifiedInCircle && distanceFromHomeKM > 1.0;

  // 4) UNIFIED ACTIVE DELIVERY DESTINATION (Drives ALL 2 KM / 15 KM checks, Hot Batch Bell & Checkout)
  const activeCustomerCoords =
    selectedAddressMode === 'liveLocation' && isVerifiedInCircle && liveCoords
      ? liveCoords
      : savedHomeCoords;
  const activeDeliveryLabel =
    selectedAddressMode === 'liveLocation' && isVerifiedInCircle
      ? effectiveLiveLabel
      : savedHomeLabel;

  // Automatic Real Device GPS Verification Function (cannot be spoofed via UI)
  const detectRealDeviceGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLiveCoords(null);
      setGpsStatus('denied');
      setLiveLocationAddress('लाइव GPS उपलब्ध नहीं');
      return;
    }

    setGpsStatus('detecting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;

        // Always keep TRUE device coordinates (never fabricate local hub coords!)
        setLiveCoords({ latitude: lat, longitude: lon });
        setGpsStatus('verified');

        // Determine closest Wagad branch: Banswara, Sagwara, Dungarpur
        let closest = BRANCHES[0];
        let minDist = 999999;
        BRANCHES.forEach((b) => {
          const d = calculateDistanceKM(lat, lon, b.lat, b.lon);
          if (d < minDist) {
            minDist = d;
            closest = b;
          }
        });

        if (minDist <= 15) {
          const autoStreet =
            closest.id === 'Sagwara'
              ? 'मांडवी चौक, गोल चौराहा, सागवाड़ा (314025)'
              : closest.id === 'Dungarpur'
              ? 'गेपसागर लेक रोड, डूंगरपुर (314001)'
              : 'विवेकानंद कॉलोनी, कलेक्ट्रेट रोड, बांसवाड़ा (327001)';
          setLiveLocationAddress(autoStreet);
          setDetectedAddress(autoStreet);
          setDetectedCity(closest.name.split(' ')[0]);

          // Auto-switch to customer's current city if physically inside that Wagad hub's 15 KM circle
          if (closest.id !== selectedBranchId) {
            MallStore.setBranch(closest.id);
          }

          // If no address saved yet & physically in Wagad, offer saving as Home address
          if (!customerProfile.address || customerProfile.address.trim() === '') {
            setShowAutoDetectPrompt(true);
          }
        } else {
          // Physically outside 15 KM service circle (anywhere in India) -> Out-of-Circle Mode
          setLiveLocationAddress('आउट ऑफ सर्कल (15 KM से बाहर)');
          setSelectedAddressMode('permanent');
        }
      },
      () => {
        setLiveCoords(null);
        setGpsStatus('denied');
        setLiveLocationAddress('लाइव GPS बंद / असत्यापित');
        setSelectedAddressMode('permanent');
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
    );
  };

  // Run automatic GPS verification on mount & branch change
  useEffect(() => {
    detectRealDeviceGps();
  }, [selectedBranchId]);

  // Sync customer distance to active delivery destination whenever mode/location changes
  useEffect(() => {
    const distToHub = calculateDistanceKM(
      activeCustomerCoords.latitude,
      activeCustomerCoords.longitude,
      activeBranchObj.lat,
      activeBranchObj.lon
    );
    setCustomerDistanceKM(distToHub);
  }, [activeCustomerCoords.latitude, activeCustomerCoords.longitude, activeBranchObj.lat, activeBranchObj.lon]);

  // Active delivery order: ONLY when customer has placed an order AND it is not yet Delivered / QC_Rejected
  const activeDeliveringOrder = placedOrderId
    ? orders.find(
        (o) =>
          o.orderId === placedOrderId &&
          o.riderWorkflow.status !== 'Delivered' &&
          o.riderWorkflow.status !== 'QC_Rejected'
      ) || null
    : null;

  // Check if searchQuery matches any vendor or shop name
  const matchedVendor = searchQuery.trim()
    ? users.find(
        (u) =>
          (u.shopName && u.shopName.toLowerCase().includes(searchQuery.toLowerCase().trim())) ||
          (u.name && u.name.toLowerCase().includes(searchQuery.toLowerCase().trim()))
      )
    : null;

  // Helper: Total stock across all 3 hubs (or fallback stockQuantity)
  const getProductTotalStock = (p: Product): number => {
    if (p.branchStock && Object.keys(p.branchStock).length > 0) {
      return Object.values(p.branchStock).reduce((sum, q) => sum + Math.max(0, Number(q) || 0), 0);
    }
    return Math.max(0, Number(p.stockQuantity) || 0);
  };

  // Smart Launch Stock Rule:
  // - While ALL items have 0 stock, keep all product photos visible with a clear "स्टॉक: 0 · जल्द उपलब्ध होगा" overlay.
  // - The moment ANY real item has stock > 0, automatically hide all 0-stock items from customers.
  const activeCatalogProducts = products.filter((p) => !p.isBlockedByAdmin);
  const hasAnyInStockProduct = activeCatalogProducts.some((p) => getProductTotalStock(p) > 0);
  const customerVisibleProducts = hasAnyInStockProduct
    ? activeCatalogProducts.filter((p) => getProductTotalStock(p) > 0)
    : activeCatalogProducts;

  // Filter products: Only visible products, matching category & search query
  const filteredProducts = customerVisibleProducts.filter((p) => {
    if (selectedCategory !== 'All' && p.categoryType !== selectedCategory) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesStandard =
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.categoryType.toLowerCase().includes(q);

      // If user searched a shop name, include that shop's products
      const matchesVendorShop = matchedVendor ? p.vendorId === matchedVendor.userId : false;
      return matchesStandard || matchesVendorShop;
    }
    return true;
  });

  // Daily Needs Quick Re-order shelf (ONLY inside DailyNeeds category - not on front page)
  const pastDailyNeedsProducts = React.useMemo(() => {
    if (selectedCategory !== 'DailyNeeds') return [];
    const pastProductIds = new Set<string>();
    orders.forEach((o) => {
      o.items.forEach((item) => {
        pastProductIds.add(item.productId);
      });
    });
    // Filter active DailyNeeds products that were ordered before or are core essentials
    const matched = products.filter(
      (p) =>
        p.categoryType === 'DailyNeeds' &&
        !p.isBlockedByAdmin &&
        (pastProductIds.has(p.productId) ||
          p.name.toLowerCase().includes('doodh') ||
          p.name.toLowerCase().includes('milk') ||
          p.name.toLowerCase().includes('samosa') ||
          p.name.toLowerCase().includes('bread') ||
          p.name.toLowerCase().includes('veggies'))
    );
    return matched.slice(0, 4);
  }, [selectedCategory, orders, products]);

  const cartItemCount = Object.values(cart).reduce((a, b) => a + b, 0);

  useEffect(() => {
    onCartCountChange?.(cartItemCount);
  }, [cartItemCount, onCartCountChange]);

  const cartItemsList = Object.entries(cart)
    .map(([prodId, qty]) => {
      const prod = products.find((p) => p.productId === prodId);
      return prod && qty > 0 ? { product: prod, quantity: qty } : null;
    })
    .filter(Boolean) as { product: Product; quantity: number }[];

  const itemsSubtotal = cartItemsList.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const deliveryCharge = MallStore.calculateCartDeliveryFee(cartItemsList);
  const grandTotal = itemsSubtotal > 0 ? itemsSubtotal + deliveryCharge : 0;

  // Anti-Fraud COD Guard (Automatic Out-of-Circle >15 KM Online-Only + ₹500 New Customer Cap + 2 Cancel Auto-Block)
  const codPayableAfterWallet = Math.max(
    0,
    grandTotal -
      (useReturnWallet ? Math.min(customerProfile.returnWalletBalance || 0, grandTotal) : 0)
  );
  const codEligibility = MallStore.getCustomerCodEligibility(
    customerPhone || customerProfile.phone || '',
    codPayableAfterWallet,
    {
      branchId: selectedBranchId,
      deviceLocation: liveCoords,
      gpsVerified: gpsStatus === 'verified',
    }
  );

  // Online Payment Gateway Lock: Keep checkout strictly on COD until live payment gateway (Razorpay/UPI) is connected
  const isOnlineGatewayLive = false;

  useEffect(() => {
    if (!isOnlineGatewayLive && paymentMethod === 'Online') {
      setPaymentMethod('COD');
    }
  }, [isOnlineGatewayLive, paymentMethod]);

  // Consumer Protection (E-Commerce) Rules, 2020 — Product Seller & Origin Transparency Helper
  const getProductSellerMeta = (prod: Product) => {
    const isDashlyOwn = Boolean(
      prod.isDashboardAdminProduct || prod.vendorId === 'ADMIN_WAREHOUSE'
    );
    if (isDashlyOwn) {
      return {
        sellerName: 'Dashly Super Mall',
        sellerCity: selectedBranchId,
        fssaiNumber: undefined as string | undefined,
        origin: prod.countryOfOrigin || 'India',
      };
    }
    const vendor = users.find((u) => u.userId === prod.vendorId);
    return {
      sellerName: vendor?.shopName || 'Dashly Partner Store',
      sellerCity: vendor?.branchId || selectedBranchId,
      fssaiNumber: vendor?.fssaiNumber,
      origin: prod.countryOfOrigin || 'India',
    };
  };

  const handleAddToCart = (productId: string) => {
    setCart((prev) => ({
      ...prev,
      [productId]: (prev[productId] || 0) + 1,
    }));
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) => {
      const current = prev[productId] || 0;
      const next = current + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: next };
    });
  };

  const openNoonLocationPicker = (step: 'map' | 'details' = 'map', proceedToCheckout = false) => {
    setLocationFlowStep(step);
    setPendingCheckoutAfterLocation(proceedToCheckout);
    setIsLocationFlowOpen(true);
  };

  const handleStartNoonCheckout = () => {
    setDrawerOpen(false);
    const hasSavedAddress = Boolean(
      customerProfile.termsAccepted &&
        (customerAddress || customerProfile.address || '').trim() &&
        (customerPhone || customerProfile.phone || '').replace(/\D/g, '').length >= 10
    );
    if (!hasSavedAddress) {
      openNoonLocationPicker('map', true);
      return;
    }
    setIsCheckoutOpen(true);
  };

  const handleSaveNoonAddress = (payload: SavedNoonAddressPayload) => {
    MallStore.registerCustomer({
      name: payload.receiverName,
      phone: payload.receiverPhone,
      address: payload.fullAddress,
      branchId: payload.branchId,
      homeLocation: { latitude: payload.latitude, longitude: payload.longitude },
      homeTown: payload.areaName,
      termsAccepted: true,
    });
    MallStore.updateCustomerProfile({
      addressLabel: payload.addressLabel,
      houseFloor: payload.houseFloor,
      directions: payload.directions,
      address: payload.fullAddress,
      homeTown: payload.areaName,
      homeLocation: { latitude: payload.latitude, longitude: payload.longitude },
      name: payload.receiverName,
      phone: payload.receiverPhone,
    });
    setCustomerName(payload.receiverName);
    setCustomerPhone(payload.receiverPhone);
    setCustomerAddress(payload.fullAddress);
    setSelectedAddressMode('permanent');
    setIsLocationFlowOpen(false);

    if (pendingCheckoutAfterLocation && cartItemCount > 0) {
      setPendingCheckoutAfterLocation(false);
      setIsCheckoutOpen(true);
    } else {
      setPendingCheckoutAfterLocation(false);
      setOrderSuccessMessage(
        isHindi
          ? `📍 डिलीवरी पता (${payload.addressLabel} - ${payload.areaName}) पिन व सेव हो गया!`
          : `📍 Delivery location (${payload.addressLabel} - ${payload.areaName}) pinned & saved!`
      );
      setTimeout(() => setOrderSuccessMessage(null), 5000);
    }
  };

  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const isPlacingOrderRef = useRef(false);
  const checkoutIdempotencyKeyRef = useRef<string>(generateOrderIdempotencyKey());
  const cartSignatureKey = cartItemsList
    .map((i) => `${i.product.productId}:${i.quantity}`)
    .sort()
    .join('|');

  useEffect(() => {
    checkoutIdempotencyKeyRef.current = generateOrderIdempotencyKey();
  }, [cartSignatureKey, selectedBranchId, paymentMethod, useReturnWallet]);

  const handlePlaceOrder = async () => {
    if (isPlacingOrderRef.current || cartItemsList.length === 0) return;

    if (!customerProfile.termsAccepted) {
      setIsCheckoutOpen(false);
      setIsRegisterModalOpen(true);
      return;
    }

    if (!isOnlineGatewayLive && codPayableAfterWallet > 0 && paymentMethod === 'Online') {
      setOrderSuccessMessage(
        '🔒 ऑनलाइन पेमेंट गेटवे (UPI/Card) जल्द शुरू होगा। अभी केवल Cash On Delivery (COD) या रिटर्न वॉलेट से ऑर्डर किया जा सकता है।'
      );
      setTimeout(() => setOrderSuccessMessage(null), 6000);
      return;
    }

    if (codPayableAfterWallet > 0 && paymentMethod === 'COD' && !codEligibility.codAllowed) {
      setOrderSuccessMessage(
        `🔒 ${codEligibility.reason || 'इस ऑर्डर पर COD उपलब्ध नहीं है। कृपया ₹500 तक का ऑर्डर रखें या GPS सत्यापित करें।'}`
      );
      setTimeout(() => setOrderSuccessMessage(null), 7000);
      return;
    }

    isPlacingOrderRef.current = true;
    setIsPlacingOrder(true);

    try {
      // Live Pre-Checkout Cloud Stock Re-Check (with 4.5s timeout guard so slow net never hangs)
      const uniqueProdIds = cartItemsList.map((item) => item.product.productId);
      const liveCheck = await FirebaseSyncService.verifyLiveProductsStockFromCloud(
        uniqueProdIds,
        4500
      );
      if (liveCheck.checkedFromCloud && Object.keys(liveCheck.snapshots).length > 0) {
        MallStore.applyLiveCloudStockSnapshots(liveCheck.snapshots);
      }

      const finalAddress =
        selectedAddressMode === 'liveLocation' && isVerifiedInCircle
          ? `📍 लाइव लोकेशन: ${effectiveLiveLabel} (हब से दूरी: ${deviceDistToHubKM ?? 0} KM)`
          : `🏠 स्थायी घर: ${customerAddress} (${savedHomeLabel})${isOutOfCircle ? ' [आउट ऑफ सर्कल · ऑनलाइन ऑर्डर]' : ''}`;
      const finalLocation = activeCustomerCoords;

      const res = MallStore.createOrder({
        branchId: selectedBranchId,
        customer: {
          name: customerName,
          phone: customerPhone,
          address: finalAddress,
          location: finalLocation,
        },
        items: cartItemsList.map((item) => ({
          productId: item.product.productId,
          quantity: item.quantity,
        })),
        paymentMethod: codPayableAfterWallet === 0 ? 'Online' : 'COD',
        useReturnWallet,
        idempotencyKey: checkoutIdempotencyKeyRef.current,
        deviceGeoContext: {
          deviceLocation: liveCoords,
          gpsVerified: gpsStatus === 'verified',
        },
      });

      if (res.success && res.order) {
        checkoutIdempotencyKeyRef.current = generateOrderIdempotencyKey();
        setCart({});
        setIsCheckoutOpen(false);
        setPlacedOrderId(res.order.orderId); // Activates forward live scooter tracker only for this fresh order!
        const createdList = res.orders && res.orders.length > 0 ? res.orders : [res.order];
        if (res.duplicateBlocked) {
          setOrderSuccessMessage(
            `✅ आपका ऑर्डर ${res.order.orderId} पहले ही सफलतापूर्वक दर्ज हो चुका है (डुप्लीकेट ऑर्डर स्वतः रोका गया)।`
          );
        } else if (createdList.length > 1) {
          const totalWalletUsed = createdList.reduce(
            (sum, o) => sum + (o.pricing.returnWalletUsed || 0),
            0
          );
          const totalNetPay = createdList.reduce(
            (sum, o) => sum + (o.pricing.payableAfterWallet ?? o.pricing.totalAmount),
            0
          );
          const parcelSummary = createdList
            .map(
              (o, idx) =>
                `पार्सल ${idx + 1}: ${o.orderId} (OTP: ${o.riderWorkflow.deliveryOtp})`
            )
            .join(' | ');
          setOrderSuccessMessage(
            `✅ ऑर्डर कन्फर्म! आपके कार्ट के लिए ${createdList.length} अलग सीलबंद पार्सल व अलग-अलग बिल तैयार हुए हैं — ${parcelSummary}${
              totalWalletUsed > 0
                ? ` · रिटर्न वॉलेट से ₹${totalWalletUsed.toFixed(0)} कटे (शेष भुगतान: ₹${totalNetPay.toFixed(0)})`
                : ''
            }`
          );
        } else {
          const usedW = res.order.pricing.returnWalletUsed || 0;
          const netPay = res.order.pricing.payableAfterWallet ?? res.order.pricing.totalAmount;
          setOrderSuccessMessage(
            `ऑर्डर ${res.order.orderId} कन्फर्म! पार्सल #${res.order.riderWorkflow.parcelBarcode} · डिलीवरी OTP: ${res.order.riderWorkflow.deliveryOtp}${
              usedW > 0
                ? ` · रिटर्न वॉलेट से ₹${usedW.toFixed(0)} कटे (शेष भुगतान: ₹${netPay.toFixed(0)})`
                : ''
            }`
          );
        }
        setTimeout(() => setOrderSuccessMessage(null), 10000);
      } else {
        setOrderSuccessMessage(res.error || 'ऑर्डर करने में समस्या आई।');
        setTimeout(() => setOrderSuccessMessage(null), 6000);
      }
    } finally {
      isPlacingOrderRef.current = false;
      setIsPlacingOrder(false);
    }
  };

  const handleCustomerCancelOrder = (orderId: string) => {
    const res = MallStore.cancelOrderByCustomer(orderId);
    setConfirmCancelOrderId(null);
    if (res.success) {
      setOrderSuccessMessage(
        `✅ ऑर्डर ${orderId} कैंसल हो गया (क्रेडिट नोट: ${res.creditNoteNumber})।${
          (res.refundedToWallet || 0) > 0
            ? ` ₹${res.refundedToWallet} आपके रिटर्न वॉलेट में वापस जमा हो गए हैं!`
            : ''
        }`
      );
      setTimeout(() => setOrderSuccessMessage(null), 7000);
    } else {
      setOrderSuccessMessage(res.error || 'ऑर्डर कैंसल नहीं हो सका।');
      setTimeout(() => setOrderSuccessMessage(null), 6000);
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regAgreed) {
      setRegError('पंजीकरण पूरा करने के लिए नियम एवं गढ़ी कोर्ट (Gadhi Court) का कानूनी क्षेत्राधिकार स्वीकार करना आवश्यक है।');
      return;
    }
    if (!regAgeConfirmed) {
      setRegError('पंजीकरण के लिए 18+ आयु की पुष्टि या 18 वर्ष से कम होने पर अभिभावक की सहमति स्वीकार करना आवश्यक है।');
      return;
    }
    if (!regName.trim() || !regPhone.trim()) {
      setRegError('कृपया अपना नाम एवं 10 अंकों का मोबाइल नंबर भरें।');
      return;
    }
    const regZones = CITY_LOCAL_ZONES[regBranch] || CITY_LOCAL_ZONES.Banswara;
    const chosenHomeZone = regZones.find((z) => z.id === regHomeZoneId) || regZones[0];
    const resolvedHomeCoords = regHomeGpsCoords || {
      latitude: chosenHomeZone.lat,
      longitude: chosenHomeZone.lon,
    };
    const resolvedHomeTown = regHomeGpsCoords
      ? `${chosenHomeZone.label} (GPS पिन)`
      : chosenHomeZone.label;

    const res = MallStore.registerCustomer({
      name: regName.trim(),
      phone: regPhone.trim(),
      address: regAddress.trim() || `${chosenHomeZone.label}, ${regBranch}`,
      branchId: regBranch,
      homeLocation: resolvedHomeCoords,
      homeTown: resolvedHomeTown,
      termsAccepted: true,
    });
    if (res.success) {
      setCustomerName(regName.trim());
      setCustomerPhone(regPhone.trim());
      setCustomerAddress(regAddress.trim() || `${chosenHomeZone.label}, ${regBranch}`);
      setSelectedAddressMode('permanent');
      setIsRegisterModalOpen(false);
      setRegError(null);
      setOrderSuccessMessage(
        `आपका ग्राहक खाता व स्थायी घर की लोकेशन (${resolvedHomeTown}) सेव हो गई है! अब आप घर से दूर रहकर भी घर के पते पर 2 KM ताज़ा नाश्ता व 15 KM डिलीवरी मंगा सकते हैं।`
      );
      setTimeout(() => setOrderSuccessMessage(null), 7000);
    } else {
      setRegError(res.error || 'पंजीकरण विफल');
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-6 pb-28 md:pb-10 space-y-5 sm:space-y-8 overflow-x-clip">
      {/* Noon-Style Top Delivery Pin Location Bar (1-Tap Google Maps Pin Picker) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs px-3 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={() => openNoonLocationPicker('map', false)}
            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-xs sm:text-sm font-black text-slate-950 shrink-0">
                  {customerProfile.addressLabel || (isHindi ? 'घर' : 'Home')} -
                </span>
                <span className="text-xs sm:text-sm font-semibold text-slate-600 truncate">
                  {customerAddress || activeDeliveryLabel}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0 group-hover:text-emerald-700" />
              </div>
              <div className="text-[10.5px] font-semibold text-emerald-700 truncate">
                ⚡ {activeBranchObj.name.split(' ')[0]} · 30–50 {isHindi ? 'मिनट डिलीवरी' : 'Min Express'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openNoonLocationPicker('map', false)}
            className="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-[11px] shrink-0 cursor-pointer"
          >
            {isHindi ? '📍 पिन बदलें' : '📍 Change'}
          </button>
        </div>

        {isOutOfCircle && !dismissedTopFarBanner && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-[11.5px] text-slate-800">
            <button
              type="button"
              onClick={() => openNoonLocationPicker('map', false)}
              className="truncate font-semibold text-left flex-1 cursor-pointer"
            >
              {isHindi
                ? 'आप इस लोकेशन से दूर हैं (15 KM से बाहर) · मैप पिन अपडेट करें'
                : 'You seem far away from this location · Tap to update pin'}
            </button>
            <button
              type="button"
              onClick={() => setDismissedTopFarBanner(true)}
              aria-label="Dismiss location warning"
              className="p-0.5 text-slate-500 hover:text-slate-900 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Success Notification Alert */}
      {orderSuccessMessage && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 p-3.5 rounded-xl flex items-center justify-between gap-2 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <p className="text-xs sm:text-sm font-medium break-words">{orderSuccessMessage}</p>
          </div>
          <button
            onClick={() => setOrderSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold px-2 py-1 shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Clean Compact Storefront Header Bar + Centered Taller 24x7 Cartoon Scooter Track */}
      <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#FAF6EE] via-white to-emerald-50/70 border border-amber-400/60 shadow-2xs h-12">
            <img
              src={BRAND_LOGO_IMAGE}
              alt="Dashly Super Mall"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-contain p-0.5 bg-white border border-amber-400/75 shrink-0"
            />
            <div className="leading-tight pr-1 space-y-0.5">
              <div className="flex items-baseline gap-1 text-xs font-black tracking-tight">
                <span className="bg-gradient-to-r from-emerald-900 to-emerald-600 bg-clip-text text-transparent">
                  Dashly
                </span>
                <span className="bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 bg-clip-text text-transparent">
                  Super Mall
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold bg-gradient-to-r from-amber-200/80 to-emerald-100 text-emerald-950 border border-amber-400/60 leading-none">
                ⚡ 50 Minute Delivery · Door to Door
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCustomerMenu(true)}
            className="inline-flex items-center gap-2 px-3.5 h-12 rounded-full bg-white border border-slate-200/90 shadow-2xs text-xs text-slate-800 hover:bg-slate-50 transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="font-bold">
              {activeBranchObj.name.split(' ')[0]} {isHindi ? 'हब' : 'Hub'}
            </span>
            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              ⚡ 50m
            </span>
          </button>
        </div>

        {/* Centered Sunny Yellow 24x7 Cute Rider & Dashly Super Mall Box Scooter Capsule */}
        <div
          className="relative h-20 w-[250px] sm:w-[270px] mx-auto shrink-0 rounded-full bg-gradient-to-b from-[#FEF9C3] via-[#FEF08A] to-[#FDE047] border-2 border-amber-500 shadow-md overflow-hidden flex items-center select-none"
          title="Dashly Super Mall · 24×7 लाइव डिलीवरी स्कूटर"
        >
          {/* Warm Golden Mall Floor Strip with Soft Emerald Dashes */}
          <div className="absolute inset-x-0 bottom-0 h-4 bg-amber-400/80 border-t border-amber-300 overflow-hidden flex items-center">
            <div className="flex items-center gap-5 w-[200%] animate-mini-road-move">
              {Array.from({ length: 18 }).map((_, idx) => (
                <span key={idx} className="w-4 h-1 bg-emerald-700/45 rounded-full shrink-0" />
              ))}
            </div>
          </div>

          {/* Gentle Emerald & Golden Stars in Sunny Yellow Sky */}
          <span className="absolute top-2.5 left-6 text-[10px] text-emerald-600/80 animate-pulse">✦</span>
          <span className="absolute top-3 left-1/2 text-[9px] text-amber-600/80 animate-pulse">★</span>

          {/* Subtle 24x7 Live Badge pinned neatly on Top-Right */}
          <span className="absolute top-2 right-3.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 border border-amber-400 text-[9px] font-black text-emerald-900 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
            <span>24×7</span>
          </span>

          {/* Animated Cute Rider in 24K Gold Helmet Riding Emerald-Gold Scooter with 'Dashly Super Mall' Box */}
          <div className="absolute bottom-1.5 z-20 animate-mini-scooter-cruise pointer-events-none flex items-center">
            <div className="animate-mini-scooter-bob relative flex items-center">
              <span className="text-[11px] text-emerald-600 font-black -mr-1.5 animate-wind-puff">✦</span>
              <svg
                width="86"
                height="58"
                viewBox="0 0 88 58"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="drop-shadow-[0_2px_4px_rgba(146,64,14,0.26)]"
              >
                {/* Warm Glowing Headlight Cone */}
                <path d="M68 27 L86 19 L86 36 Z" fill="url(#yellowHeadlight)" opacity="0.6" />

                {/* Trailing Speed Sparkles */}
                <path d="M1 24 H6 M2 29 H7" stroke="#059669" strokeWidth="1.3" strokeLinecap="round" opacity="0.65" />

                {/* Rear Carrier Bracket */}
                <path d="M16 32 L18 35 H31" stroke="#064E3B" strokeWidth="1.6" strokeLinecap="round" />

                {/* Closed Royal Emerald & Gold Delivery Box with 'Dashly Super Mall' Label */}
                <rect x="6" y="13.5" width="27.5" height="19" rx="2.8" fill="url(#boxEmeraldGrad)" stroke="#064E3B" strokeWidth="1.3" />
                {/* 24K Gold Box Lid Band */}
                <rect x="6" y="13.5" width="27.5" height="4.2" rx="1.6" fill="url(#goldHelmetGrad)" stroke="#92400E" strokeWidth="0.9" />
                <text
                  x="19.8"
                  y="24.2"
                  textAnchor="middle"
                  fill="#FEF08A"
                  fontSize="5.4"
                  fontWeight="900"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  letterSpacing="-0.2"
                >
                  Dashly
                </text>
                <text
                  x="19.8"
                  y="29.8"
                  textAnchor="middle"
                  fill="#FCD34D"
                  fontSize="4.1"
                  fontWeight="800"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  letterSpacing="-0.1"
                >
                  Super Mall
                </text>

                {/* Cute Rider Legs & Golden Shoes */}
                <path d="M44 29 L48 38.5 L54.5 38.5" stroke="#065F46" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
                <ellipse cx="55.2" cy="40" rx="3.2" ry="1.8" fill="#F59E0B" stroke="#064E3B" strokeWidth="0.9" />

                {/* Cute Rider Emerald Delivery Jacket & Arm Holding Handlebar */}
                <path d="M39.5 20.5 C39.5 16.5 46.5 15.5 49 20.5 L50 30 L40.5 30 Z" fill="#10B981" stroke="#064E3B" strokeWidth="1.2" />
                <path d="M48 21.5 L60 23.5" stroke="#059669" strokeWidth="3.2" strokeLinecap="round" />
                <circle cx="60.5" cy="23.5" r="1.7" fill="#FDE68A" stroke="#064E3B" strokeWidth="0.9" />

                {/* Cute Rosy-Cheek Smiling Cartoon Face */}
                <circle cx="46" cy="12" r="6.6" fill="#FDE68A" stroke="#064E3B" strokeWidth="1.2" />
                {/* Glossy 24K Gold Retro Dome Helmet + Rim */}
                <path
                  d="M38.8 12.2 C38.8 5.8 43.5 3.2 48 3.9 C51.6 4.5 53.3 7.8 52.8 11.2 L45 11.5 L38.8 12.2 Z"
                  fill="url(#goldHelmetGrad)"
                  stroke="#92400E"
                  strokeWidth="1.15"
                />
                <path d="M46 10.6 H53" stroke="#FEF3C7" strokeWidth="1.4" strokeLinecap="round" />
                {/* Cheerful Eye, Rosy Blush & Cute Smile */}
                <circle cx="49.4" cy="12.2" r="1" fill="#064E3B" />
                <circle cx="47.6" cy="14.1" r="1.25" fill="#FB7185" opacity="0.6" />
                <path d="M48.2 14.9 Q49.9 16.2 51.4 14.6" stroke="#064E3B" strokeWidth="1.05" strokeLinecap="round" fill="none" />

                {/* Sleek Royal Emerald & 24K Gold Vespa Scooter Body */}
                {/* Seat */}
                <path d="M35 31 Q42 29 48.5 31 L46.5 34 L35 34 Z" fill="#064E3B" />
                {/* Main Emerald Scooter Chassis */}
                <path
                  d="M25 38.5 C25 32.5 36 31.5 40 35.5 L56 35.5 C59 32.5 61 26.5 59 22.5 L63 22.5 C66 27.5 66 34.5 64 40.5 L57 40.5 L43 40.5 L27 40.5 Z"
                  fill="#059669"
                  stroke="#064E3B"
                  strokeWidth="1.3"
                />
                {/* 24K Gold Front Shield & Rear Trim Accent */}
                <path d="M57 39.5 C59 33.5 64 31.5 69 37.5 C65 39.5 60 40.5 57 39.5 Z" fill="#FBBF24" stroke="#92400E" strokeWidth="1.1" />
                <path d="M28 36.5 C31 34.5 36 34.5 38 37.5" stroke="#FCD34D" strokeWidth="1.7" strokeLinecap="round" />

                {/* Rearview Mirror & Glowing Round Headlight */}
                <path d="M60 22.5 L58 17" stroke="#064E3B" strokeWidth="1.2" strokeLinecap="round" />
                <circle cx="58" cy="16.5" r="1.4" fill="#FDE68A" stroke="#064E3B" strokeWidth="0.9" />
                <circle cx="65" cy="26" r="3.1" fill="#FEF08A" stroke="#D97706" strokeWidth="1.2" />

                {/* Rear Spinning Emerald-Gold Wheel */}
                <g className="animate-mini-wheel-spin">
                  <circle cx="33" cy="43.5" r="5.8" fill="#064E3B" stroke="#FBBF24" strokeWidth="1.8" />
                  <circle cx="33" cy="43.5" r="2.1" fill="#FEF3C7" />
                  <line x1="33" y1="40" x2="33" y2="47" stroke="#FBBF24" strokeWidth="0.9" />
                </g>

                {/* Front Spinning Emerald-Gold Wheel */}
                <g className="animate-mini-wheel-spin">
                  <circle cx="62" cy="43.5" r="5.8" fill="#064E3B" stroke="#FBBF24" strokeWidth="1.8" />
                  <circle cx="62" cy="43.5" r="2.1" fill="#FEF3C7" />
                  <line x1="62" y1="40" x2="62" y2="47" stroke="#FBBF24" strokeWidth="0.9" />
                </g>

                <defs>
                  <linearGradient id="yellowHeadlight" x1="68" y1="27" x2="86" y2="27" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FEF08A" stopOpacity="0.95" />
                    <stop offset="1" stopColor="#FEF9C3" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="goldHelmetGrad" x1="38.8" y1="3.5" x2="52.8" y2="12" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FDE68A" />
                    <stop offset="0.55" stopColor="#F59E0B" />
                    <stop offset="1" stopColor="#B45309" />
                  </linearGradient>
                  <linearGradient id="boxEmeraldGrad" x1="6" y1="13.5" x2="33.5" y2="32.5" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#10B981" />
                    <stop offset="0.65" stopColor="#059669" />
                    <stop offset="1" stopColor="#064E3B" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCustomerMenu(true)}
          className="inline-flex items-center gap-2 px-4 h-12 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-all active:scale-95 shrink-0 ml-auto md:ml-0"
        >
          <UserIcon className="w-3.5 h-3.5 text-emerald-400" />
          <span>
            {customerProfile.isRegistered && customerProfile.termsAccepted
              ? customerProfile.name.split(' ')[0]
              : isHindi
              ? 'ग्राहक मेन्यू'
              : 'Account'}
          </span>
          <Menu className="w-3.5 h-3.5 text-slate-300" />
        </button>
      </div>

      {/* UNIFIED DELIVERY DESTINATION SWITCHER: Saved Home Address vs Real Verified Live GPS */}
      <div className="bg-white border-2 border-emerald-200 rounded-2xl p-3 sm:p-4 shadow-xs space-y-3">
        {/* Out-of-Circle (>15 KM Automatic Detection) Banner — India-wide Remote Order to Home (Online Payment Only) */}
        {isOutOfCircle && (
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start gap-2.5 text-indigo-950">
              <Globe className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div className="leading-snug">
                <strong>🌐 आउट ऑफ सर्कल (15 KM से बाहर)</strong> — आप भारत में कहीं से भी अपने{' '}
                <span className="font-black underline">🏠 स्थायी घर के पते</span> पर ऑर्डर कर सकते हैं (घर के 2 KM नाश्ता व 15 KM स्टोर खुले हैं)।{' '}
                <span className="font-bold text-rose-700">आउट ऑफ सर्कल ऑर्डर के लिए केवल ऑनलाइन (UPI) पेमेंट मान्य है (COD बंद)।</span>
              </div>
            </div>
            <button
              type="button"
              onClick={detectRealDeviceGps}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-100 border border-indigo-300 text-indigo-900 font-bold text-[11px] shrink-0 transition-colors cursor-pointer"
            >
              🔄 GPS दोबारा जाँचें
            </button>
          </div>
        )}

        {/* Unverified / Blocked GPS Notice — Prevents GPS-off COD Bypass while keeping Online Home orders open */}
        {isGpsUnverified && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start gap-2 text-slate-800">
              <MapPin className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
              <div className="leading-snug">
                {gpsStatus === 'detecting' ? (
                  <span>
                    <strong>📡 आपकी लाइव लोकेशन ऑटोमैटिक जाँची जा रही है...</strong> अभी डिलीवरी आपके{' '}
                    <strong>🏠 स्थायी घर के पते</strong> पर सेट है।
                  </span>
                ) : (
                  <span>
                    <strong>🔒 लाइव GPS असत्यापित है</strong> — आप अपने <strong>🏠 स्थायी घर के पते</strong> पर ऑनलाइन (UPI) पेमेंट से ऑर्डर कर सकते हैं। 15 KM के अंदर लाइव लोकेशन डिलीवरी या COD के लिए GPS ऑन करें।
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={detectRealDeviceGps}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shrink-0 transition-colors cursor-pointer"
            >
              📍 लाइव GPS सत्यापित करें
            </button>
          </div>
        )}

        {/* Smart "Away From Home" Alert Banner when Verified INSIDE 15 KM Circle and > 1 KM away from Saved Home */}
        {isAwayFromHomeInCircle && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start gap-2.5 text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="leading-snug">
                <strong>
                  📍 आप अभी अपने घर के पते से {distanceFromHomeKM} KM दूर हैं
                </strong>{' '}
                (15 KM सर्कल के अंदर)। अभी डिलीवरी{' '}
                <span className="font-black underline">
                  {selectedAddressMode === 'permanent'
                    ? '🏠 घर के स्थायी पते'
                    : '📍 अभी की लाइव लोकेशन'}
                </span>{' '}
                पर सेट है — 2 KM व 15 KM की दूरी उसी के अनुसार चेक हो रही है।
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {selectedAddressMode !== 'permanent' ? (
                <button
                  type="button"
                  onClick={() => setSelectedAddressMode('permanent')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors cursor-pointer"
                >
                  🏠 घर के पते पर बदलें (परिवार हेतु)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectedAddressMode('liveLocation')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] transition-colors cursor-pointer"
                >
                  📍 अभी की लाइव लोकेशन पर मंगाएं
                </button>
              )}
            </div>
          </div>
        )}

        {/* Primary 2-Way Toggle: Delivering To Home vs Delivering To Real Verified Live Location */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
            <button
              type="button"
              onClick={() => setSelectedAddressMode('permanent')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex-1 ${
                selectedAddressMode === 'permanent'
                  ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/20 text-emerald-950 shadow-2xs'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  selectedAddressMode === 'permanent'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                <Home className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-black">🏠 घर का स्थायी पता</span>
                  {selectedAddressMode === 'permanent' && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                      सक्रिय डिलीवरी
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 truncate">
                  {savedHomeLabel} · हब से {savedHomeDistToHubKM} KM
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={!isVerifiedInCircle}
              onClick={() => {
                if (isVerifiedInCircle) {
                  setSelectedAddressMode('liveLocation');
                }
              }}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition-all flex-1 ${
                !isVerifiedInCircle
                  ? 'bg-slate-50 border-slate-200 text-slate-500 opacity-75 cursor-not-allowed'
                  : selectedAddressMode === 'liveLocation'
                  ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-500/20 text-blue-950 shadow-2xs cursor-pointer'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  selectedAddressMode === 'liveLocation' && isVerifiedInCircle
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                <Navigation className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-black">📍 अभी की लाइव लोकेशन</span>
                  {selectedAddressMode === 'liveLocation' && isVerifiedInCircle && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-600 text-white">
                      सक्रिय डिलीवरी
                    </span>
                  )}
                  {isVerifiedInCircle && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                      ✅ 15 KM के अंदर
                    </span>
                  )}
                  {isOutOfCircle && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200">
                      आउट ऑफ सर्कल (&gt;15 KM)
                    </span>
                  )}
                  {isGpsUnverified && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                      GPS सत्यापन आवश्यक
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 truncate">
                  {isVerifiedInCircle && deviceDistToHubKM !== null
                    ? `${liveLocationAddress} · हब से ${deviceDistToHubKM} KM`
                    : effectiveLiveLabel}
                </p>
              </div>
            </button>
          </div>

          {/* Permanent Home Area Selector ONLY (NO manual live-location spoofing dropdown!) */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <label className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <span className="font-bold text-slate-600 shrink-0">🏠 घर का इलाका:</span>
              <select
                value={matchedHomeZone.id}
                onChange={(e) => {
                  const chosen = branchLocalZones.find((z) => z.id === e.target.value);
                  if (chosen) {
                    MallStore.updateCustomerProfile({
                      homeLocation: { latitude: chosen.lat, longitude: chosen.lon },
                      homeTown: chosen.label,
                    });
                  }
                }}
                className="bg-transparent font-bold text-emerald-900 focus:outline-none cursor-pointer max-w-[175px]"
                title="अपना स्थायी घर का इलाका सेट/बदलें"
              >
                {branchLocalZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Live Fresh Hot Snacks Bell Alert Banner (Strict 2 KM Geofence, Only in DailyNeeds - Not on Front Page) */}
      {(() => {
        // User rule: "डेली नीड्स में दिखना चाहिए। यहां नहीं, फ्रंट पेज पे नहीं।"
        if (selectedCategory !== 'DailyNeeds') return null;

        const alert = MallStore.getState().hotBatchAlert;
        if (!alert || alert.branchId !== selectedBranchId) return null;

        // 2 KM Geofence validation using real vendor/hub GPS coordinates
        const maxRadius = alert.maxRadiusKM || 2.0;
        const alertDistKM = alert.vendorLocation
          ? calculateDistanceKM(
              activeCustomerCoords.latitude,
              activeCustomerCoords.longitude,
              alert.vendorLocation.latitude,
              alert.vendorLocation.longitude
            )
          : customerDistanceKM;
        const isWithin2KM = alertDistKM <= maxRadius;

        // If customer is farther than 2 KM, hide the hot batch banner!
        if (!isWithin2KM) {
          return null;
        }

        return (
          <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white rounded-2xl p-4 sm:p-5 shadow-lg border border-amber-300 relative overflow-hidden animate-in slide-in-from-top duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 shadow-inner">
                  <Flame className="w-6 h-6 text-amber-100 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold bg-white text-orange-700 px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 shadow-xs">
                      <Bell className="w-3 h-3 animate-bounce" />
                      <span>कड़ाही से गरमा-गरम अभी निकला है!</span>
                    </span>
                    <span className="text-xs bg-black/20 text-white font-medium px-2 py-0.5 rounded-full flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-amber-200" />
                      <span>{isHindi ? '⚡ 30 मिनट ताज़ा सेल्फ़-डिलीवरी' : '⚡ 30 Min Fresh Self-Delivery'}</span>
                    </span>
                  </div>
                  <h4 className="text-base sm:text-lg font-black mt-1">
                    🔥 {alert.itemName}
                  </h4>
                  <p className="text-xs text-amber-100">
                    {isHindi
                      ? 'ताज़ा व खस्ता तैयार है! तुरंत ऑर्डर करें और 30 मिनट में गरमा-गरम सेल्फ़-डिलीवरी पाएं।'
                      : 'Freshly prepared! Order now for hot self-delivery within 30 minutes.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('HotSnacks');
                    const catSection = document.getElementById('catalog-section');
                    if (catSection) catSection.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-4 py-2 bg-white text-orange-700 font-bold text-xs rounded-xl hover:bg-amber-50 transition-colors shadow-md"
                >
                  अभी गरमा-गरम मंगाएं 🔥
                </button>
                <button
                  type="button"
                  onClick={() => MallStore.dismissHotBatch()}
                  className="p-2 text-white/80 hover:text-white rounded-xl hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Customer Registration & Gadhi Court Terms Acceptance Modal */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden my-6">
            <div className="bg-slate-900 text-white p-6 relative">
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(false)}
                className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
                aria-label="Close registration modal"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Dashly Customer Registration & Dispute Agreement</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black tracking-tight">
                ग्राहक पंजीकरण एवं नियम स्वीकृति
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                Dashly Super Mall में खरीददारी के लिए कृपया अपना विवरण दर्ज करें और नियम व कानूनी क्षेत्राधिकार स्वीकार करें।
              </p>
            </div>

            <form onSubmit={handleRegisterSubmit} className="p-6 space-y-4 text-xs">
              {/* 1-Tap Google Cloud Sync Banner so Customer ID & Orders sync live to Master Admin across devices */}
              <div
                className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  customerCloudSession.uid && customerCloudSession.emailVerified
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-sky-50 border-sky-200 text-sky-950'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <Cloud
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      customerCloudSession.uid && customerCloudSession.emailVerified
                        ? 'text-emerald-600'
                        : 'text-sky-600'
                    }`}
                  />
                  <div>
                    <div className="font-black text-xs">
                      {customerCloudSession.uid && customerCloudSession.emailVerified
                        ? `🟢 क्लाउड अकाउंट जुड़ा है (${customerCloudSession.email})`
                        : '☁️ रियल-टाइम ऑर्डर सिंक के लिए Google से जुड़ें'}
                    </div>
                    <p className="text-[11px] opacity-85 mt-0.5">
                      {customerCloudSession.uid && customerCloudSession.emailVerified
                        ? 'आपकी ID और सभी ऑर्डर सीधे Dashly सुपर मॉल के लाइव सर्वर पर सुरक्षित रहेंगे।'
                        : '1-टैप में Google जोड़ें ताकि आपका ऑर्डर तुरंत वेयरहाउस व डिलीवरी टीम को लाइव मिल जाए।'}
                    </p>
                  </div>
                </div>
                {!(customerCloudSession.uid && customerCloudSession.emailVerified) && (
                  <button
                    type="button"
                    onClick={() => void handleConnectGoogleForCloudSync()}
                    disabled={isConnectingGoogle}
                    className="px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-black text-[11px] shrink-0 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isConnectingGoogle ? 'जुड़ रहा है...' : 'Google से जोड़ें'}
                  </button>
                )}
              </div>

              {regError && (
                <div className="bg-rose-50 border border-rose-300 text-rose-900 p-3 rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span className="font-medium">{regError}</span>
                </div>
              )}

              {/* Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">पूरा नाम (Customer Name) *</label>
                  <input
                    type="text"
                    required
                    placeholder="उदा. अनन्य जोशी"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">मोबाइल नंबर (Mobile No.) *</label>
                  <input
                    type="tel"
                    required
                    placeholder="+91-98290-XXXXX"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-medium focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                  />
                </div>
              </div>

              {/* Branch Selection: Exactly the 3 branches! */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">आपकी शाखा (Select Official Branch) *</label>
                <div className="grid grid-cols-3 gap-2">
                  {BRANCHES.map((b) => (
                    <button
                      type="button"
                      key={b.id}
                      onClick={() => {
                        setRegBranch(b.id);
                        const nextZones = CITY_LOCAL_ZONES[b.id] || CITY_LOCAL_ZONES.Banswara;
                        setRegHomeZoneId(nextZones[0].id);
                        setRegHomeGpsCoords(null);
                        setRegGpsMessage(null);
                      }}
                      className={`py-2 px-2 rounded-xl border text-center font-bold text-xs transition-all ${
                        regBranch === b.id
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {b.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Permanent Home Area / GPS Pin (Used when ordering remotely for family at Home!) */}
              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-emerald-950 font-bold text-xs flex items-center gap-1.5">
                    <Home className="w-3.5 h-3.5 text-emerald-700" />
                    <span>🏠 घर का स्थायी इलाका (Home Location Pin) *</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && navigator.geolocation) {
                        navigator.geolocation.getCurrentPosition(
                          (pos) => {
                            const targetHub = BRANCHES.find((b) => b.id === regBranch) || BRANCHES[0];
                            const d = calculateDistanceKM(
                              pos.coords.latitude,
                              pos.coords.longitude,
                              targetHub.lat,
                              targetHub.lon
                            );
                            if (d <= 30) {
                              setRegHomeGpsCoords({
                                latitude: pos.coords.latitude,
                                longitude: pos.coords.longitude,
                              });
                              setRegGpsMessage(`✅ घर का सटीक GPS सेव हुआ (${Math.round(d * 10) / 10} KM)`);
                            } else {
                              setRegGpsMessage('⚠️ आपका वर्तमान GPS इस शहर से दूर है — नीचे से घर का इलाका चुनें।');
                            }
                          },
                          () => {
                            setRegGpsMessage('GPS अनुमति नहीं मिली — कृपया नीचे से अपने घर का इलाका चुनें।');
                          },
                          { timeout: 5000 }
                        );
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] transition-colors cursor-pointer"
                  >
                    📍 घर का लाइव GPS लें
                  </button>
                </div>
                <select
                  value={regHomeZoneId}
                  onChange={(e) => {
                    setRegHomeZoneId(e.target.value);
                    setRegHomeGpsCoords(null);
                    setRegGpsMessage(null);
                  }}
                  className="w-full px-3 py-2 bg-white border border-emerald-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none"
                >
                  {(CITY_LOCAL_ZONES[regBranch] || CITY_LOCAL_ZONES.Banswara).map((z) => (
                    <option key={z.id} value={z.id}>
                      🏠 {z.label}
                    </option>
                  ))}
                </select>
                {regGpsMessage ? (
                  <p className="text-[10.5px] font-bold text-emerald-800">{regGpsMessage}</p>
                ) : (
                  <p className="text-[10.5px] text-emerald-900/80 leading-snug">
                    यह पिन आपके घर पर सेव रहेगा — आप ऑफिस, ड्यूटी या बाहर (10–20 KM दूर) रहकर भी घर के पास वाले 2 KM नाश्ता व 15 KM स्टोर से ऑर्डर कर पाएंगे।
                  </p>
                )}
              </div>

              {/* Delivery Address */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">घर का पूरा पता (Full Permanent Home Address)</label>
                <textarea
                  rows={2}
                  placeholder="मकान नं, गली, मोहल्ला, लैंडमार्क..."
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                />
              </div>

              {/* MANDATORY GADHI COURT LEGAL AGREEMENT CLAUSE */}
              <div className="bg-slate-50 border-2 border-emerald-500/40 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-xs">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>कानूनी नियम एवं विवाद क्षेत्राधिकार समझौता (Terms of Dispute Resolution)</span>
                </div>
                <div className="text-[11px] text-slate-700 leading-relaxed bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                  <p className="font-bold text-slate-900">
                    विवाद निवारण एवं कोर्ट क्षेत्राधिकार नीति:
                  </p>
                  <p>
                    Dashly Super Mall में पंजीकरण करते समय ग्राहक यह स्वीकार करता है कि यदि भविष्य में किसी भी प्रकार का विवाद, लड़ाई-झगड़ा, उत्पाद या सेवा शिकायत, क्षतिपूर्ति अथवा कानूनी वाद (Litigation / Court Case) उत्पन्न होता है, तो उसका एकमात्र और अनन्य न्यायिक अधिकार क्षेत्र <strong>गढ़ी कोर्ट (Gadhi Court, District Banswara)</strong> का ही रहेगा। अन्य किसी भी न्यायालय का क्षेत्राधिकार मान्य नहीं होगा।
                  </p>
                </div>

                <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={regAgreed}
                    onChange={(e) => setRegAgreed(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 mt-0.5 shrink-0"
                  />
                  <span className="text-[11px] font-bold text-slate-800 leading-tight">
                    मैंने सभी नियम पढ़ लिए हैं तथा गढ़ी कोर्ट (Gadhi Court) के कानूनी क्षेत्राधिकार को पूर्णतः स्वीकार करता/करती हूँ।
                  </span>
                </label>

                <label className="flex items-start gap-2.5 pt-1 border-t border-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={regAgeConfirmed}
                    onChange={(e) => setRegAgeConfirmed(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 mt-0.5 shrink-0"
                  />
                  <span className="text-[11px] font-bold text-slate-800 leading-tight">
                    मैं पुष्टि करता/करती हूँ कि मेरी आयु <strong>18 वर्ष या अधिक</strong> है (अथवा 18 वर्ष से कम होने पर मैं अपने माता-पिता / अभिभावक की स्पष्ट सहमति से यह खाता बना रहा/रही हूँ — DPDP Act)।
                  </span>
                </label>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={!regAgreed || !regAgeConfirmed}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>सहमति दें एवं पंजीकरण पूरा करें (Accept & Register)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Point 1: Floating First-Time GPS Auto-Detect Prompt */}
      {showAutoDetectPrompt && (
        <div className="bg-slate-900 text-white p-4 sm:p-5 rounded-3xl shadow-2xl border-2 border-emerald-500/80 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-in slide-in-from-top duration-300">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-400/40 flex items-center justify-center shrink-0 mt-0.5">
              <MapPin className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-black text-white">
                  📍 क्या आप अभी इसी पते पर हैं? (Live GPS Detected)
                </h4>
                <span className="text-[10px] font-bold bg-emerald-500 text-slate-950 px-2 py-0.5 rounded-full">
                  ऑटोमैटिक पहचान
                </span>
              </div>
              <p className="text-xs text-slate-300 font-medium">
                {detectedAddress || 'विवेकानंद कॉलोनी, मुख्य बाजार, बांसवाड़ा'}
              </p>
              <p className="text-[11px] text-emerald-400">
                OK दबाने पर यह पता आपके खाते में स्थायी घर के पते (Permanent Address) के रूप में सुरक्षित हो जाएगा।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-end md:self-auto">
            <button
              type="button"
              onClick={() => {
                setCustomerAddress(detectedAddress);
                MallStore.updateCustomerProfile({
                  address: detectedAddress,
                  homeTown: detectedCity,
                  homeLocation: liveCoords || savedHomeCoords,
                });
                setShowAutoDetectPrompt(false);
              }}
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all active:scale-95"
            >
              ✓ हाँ, यही मेरा स्थायी घर का पता है (OK)
            </button>
            <button
              type="button"
              onClick={() => setShowAutoDetectPrompt(false)}
              className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition-colors"
            >
              बाद में बदलें
            </button>
          </div>
        </div>
      )}

      {/* Right-side drawer houses Active Location & Live GPS Refresh cleanly */}
      <section
        className="relative rounded-3xl overflow-hidden bg-slate-950 text-white shadow-xl border border-slate-800 select-none group"
        onMouseEnter={() => setIsBannerPaused(true)}
        onMouseLeave={() => setIsBannerPaused(false)}
        onTouchStart={() => setIsBannerPaused(true)}
        onTouchEnd={() => setIsBannerPaused(false)}
      >
        {(() => {
          const banner = promoBanners[activeBannerIdx] || promoBanners[0];
          return (
            <div className={`relative min-h-[360px] sm:min-h-[380px] bg-gradient-to-r ${banner.bgGradient} transition-all duration-700 ease-in-out`}>
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[360px] sm:min-h-[380px]">
                {/* Left Column: Banner Content */}
                <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between z-10 relative">
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-emerald-400 text-xs font-bold uppercase tracking-wider bg-black/40 px-3 py-1 rounded-full backdrop-blur-xs border border-emerald-500/30">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{isHindi ? banner.badgeHi : banner.badgeEn}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-300 text-xs font-bold bg-amber-500/20 border border-amber-400/40 px-2.5 py-1 rounded-full">
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        <span>{isHindi ? banner.deliveryTagHi : banner.deliveryTagEn}</span>
                      </span>
                    </div>

                    <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight text-white drop-shadow-sm">
                      {isHindi ? banner.titleHi : banner.titleEn}
                    </h2>

                    <p className="text-slate-300 text-xs sm:text-sm max-w-xl leading-relaxed">
                      {isHindi ? banner.descHi : banner.descEn}
                    </p>

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory(banner.categoryTarget);
                          const el = document.getElementById('catalog-section');
                          if (el) el.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-all inline-flex items-center gap-2 active:scale-95"
                      >
                        <span>{isHindi ? banner.ctaHi : banner.ctaEn}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Trust Indicators */}
                  <div className="grid grid-cols-3 gap-3 pt-4 mt-4 border-t border-white/10 text-xs">
                    <div>
                      <span className="text-emerald-400 font-bold block text-sm sm:text-base font-mono">
                        {deliveryCharge > 0 ? `₹${deliveryCharge}` : 'FREE'}
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        {deliveryCharge > 0
                          ? (isHindi ? 'डिलीवरी शुल्क' : 'Delivery Charge')
                          : (isHindi ? 'फ्री डिलीवरी' : 'Free Delivery')}
                      </span>
                    </div>
                    <div>
                      <span className="text-emerald-400 font-bold block text-sm sm:text-base font-mono">
                        {isHindi ? 'ओटीपी' : 'OTP'}
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        {isHindi ? 'सत्यापित हैंडओवर' : 'Verified Handover'}
                      </span>
                    </div>
                    <div>
                      <span className="text-emerald-400 font-bold block text-sm sm:text-base font-mono">
                        {isHindi ? '7-दिन' : '7-Day'}
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        {isHindi ? 'ग्राहक एस्क्रो सुरक्षा' : 'Customer Escrow'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Column: Image with gradient */}
                <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-full overflow-hidden">
                  <img
                    src={banner.image}
                    alt={banner.titleEn}
                    className="absolute inset-0 w-full h-full object-cover object-center transform transition-transform duration-700 hover:scale-105"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-slate-950 via-slate-950/40 to-transparent" />
                </div>
              </div>
            </div>
          );
        })()}

        {/* Carousel Navigation Arrow Controls */}
        <button
          type="button"
          onClick={() =>
            setActiveBannerIdx((prev) => (prev - 1 + promoBanners.length) % promoBanners.length)
          }
          className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/50 hover:bg-black/80 text-white backdrop-blur-xs flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 shadow-md"
          title="Previous Banner"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveBannerIdx((prev) => (prev + 1) % promoBanners.length)}
          className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/50 hover:bg-black/80 text-white backdrop-blur-xs flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 shadow-md"
          title="Next Banner"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Carousel Dot Indicators */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-black/40 px-3 py-1.5 rounded-full backdrop-blur-xs">
          {promoBanners.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveBannerIdx(idx)}
              className={`h-2 rounded-full transition-all ${
                activeBannerIdx === idx ? 'w-6 bg-emerald-400' : 'w-2 bg-white/40 hover:bg-white/80'
              }`}
              title={`Slide ${idx + 1}`}
            />
          ))}
        </div>
      </section>

      {/* Quick Visual Category Discovery Tiles (Horizontal Swipeable Row) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">
            {isHindi ? '⚡ त्वरित श्रेणियां व ऑफ़र (Quick Categories)' : '⚡ Quick Categories & Hot Offers'}
          </span>
          <span className="text-[11px] text-slate-400">
            {isHindi ? 'स्वाइप करें ➔' : 'Swipe ➔'}
          </span>
        </div>

        <div className="flex items-center gap-3 overflow-x-auto scrollbar-none pb-2 pt-1 snap-x">
          {QUICK_CATEGORY_TILES.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={() => {
                setSelectedCategory(tile.categoryKey);
                const el = document.getElementById('catalog-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`min-w-[130px] sm:min-w-[150px] p-3 rounded-2xl border transition-all text-left shadow-2xs hover:shadow-xs snap-start flex flex-col justify-between shrink-0 group ${tile.bgClass} ${tile.borderClass} ${
                selectedCategory === tile.categoryKey ? 'ring-2 ring-emerald-500 shadow-sm' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shadow-2xs ${tile.tagClass}`}>
                  {isHindi ? tile.offerHi : tile.offerEn}
                </span>
                <span className="text-xl group-hover:scale-110 transition-transform">
                  {tile.iconText}
                </span>
              </div>
              <div className="mt-3">
                <div className="font-bold text-xs text-slate-900 group-hover:text-emerald-800 transition-colors">
                  {isHindi ? tile.titleHi : tile.titleEn}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {isHindi ? 'एक्सप्लोर करें' : 'Explore'}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* FLASH ⚡ DEALS Section (Express Deals with Live Ticking Countdown Timer & Horizontal Swipe) */}
      <section className="space-y-3 bg-gradient-to-b from-rose-50/70 via-white to-white rounded-3xl p-4 sm:p-6 border border-rose-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Express Red/Yellow Badge */}
            <div className="bg-amber-400 text-slate-950 font-black text-xs sm:text-sm px-3 py-1 rounded-lg uppercase tracking-wider flex items-center gap-1.5 shadow-xs border border-amber-500">
              <Zap className="w-4 h-4 fill-slate-950 text-slate-950 animate-pulse" />
              <span>FLASH ⚡ DEALS</span>
            </div>

            {/* Live Ticking Countdown Timer */}
            <div className="flex items-center gap-1.5 bg-rose-600 text-white text-xs font-mono font-bold px-3 py-1 rounded-lg shadow-xs">
              <Timer className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '6s' }} />
              <span>⏳ {formatFlashTime(flashSecondsLeft)}</span>
            </div>

            <span className="text-xs text-rose-900 font-semibold hidden md:inline">
              {isHindi ? '⚡ 30 मिनट सुपरफ़ास्ट डिलीवरी' : '⚡ 30 Mins Express Dispatch'}
            </span>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {/* Desktop Carousel Arrow Buttons */}
            <button
              type="button"
              onClick={() => scrollContainer(flashCarouselRef, 'left')}
              className="w-7 h-7 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center shadow-xs"
              title="Slide Left"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollContainer(flashCarouselRef, 'right')}
              className="w-7 h-7 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center shadow-xs"
              title="Slide Right"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                const el = document.getElementById('catalog-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-xs font-bold text-rose-700 hover:text-rose-900 bg-white border border-rose-200 px-3 py-1 rounded-lg transition-colors shadow-2xs whitespace-nowrap"
            >
              {isHindi ? 'सभी डील्स देखें' : 'Shop all deals'}
            </button>
          </div>
        </div>

        {/* Horizontal Swipe Carousel of Deal Cards */}
        <div
          ref={flashCarouselRef}
          className="flex items-stretch gap-3.5 overflow-x-auto scrollbar-none pb-2 pt-1 snap-x snap-mandatory"
        >
          {customerVisibleProducts.slice(0, 8).map((prod, idx) => {
            const qtyInCart = cart[prod.productId] || 0;
            const totalStock = getProductTotalStock(prod);
            const isOutOfStock = totalStock <= 0;
            const origPrice = Math.round(prod.price * 1.45);
            const discPct = Math.round(((origPrice - prod.price) / origPrice) * 100);
            const isFav = wishlist[prod.productId];
            const distInfo = MallStore.getProductDistanceEligibility(
              prod,
              activeCustomerCoords,
              selectedBranchId
            );

            return (
              <div
                key={`flash-${prod.productId}`}
                className="min-w-[175px] sm:min-w-[205px] max-w-[205px] snap-start bg-white rounded-2xl border border-slate-200/90 hover:border-rose-300 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between shrink-0 group relative"
              >
                {/* Product Image Slot */}
                <div className="relative aspect-square bg-slate-50 overflow-hidden">
                  {/* Top-Left Best Seller / Out of Stock Badge */}
                  {isOutOfStock ? (
                    <span className="absolute top-2 left-2 z-10 text-[9px] font-bold bg-slate-900/85 text-amber-300 px-2 py-0.5 rounded-md shadow-xs">
                      {isHindi ? 'स्टॉक: 0 · जल्द उपलब्ध' : 'Stock: 0 · Coming Soon'}
                    </span>
                  ) : (
                    <span className="absolute top-2 left-2 z-10 text-[9px] font-bold bg-emerald-700 text-white px-2 py-0.5 rounded-md shadow-xs">
                      {idx % 2 === 0 ? 'Best Seller' : '⚡ Hot Deal'}
                    </span>
                  )}

                  {/* Top-Right Wishlist Heart Button */}
                  <button
                    type="button"
                    onClick={(e) => toggleWishlist(prod.productId, e)}
                    className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-slate-400 hover:text-rose-500 flex items-center justify-center shadow-xs transition-colors"
                    title={isFav ? 'Remove from wishlist' : 'Add to wishlist'}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                  </button>

                  <img
                    src={resolveProductImageUrl(prod.photoUrl, prod.categoryType, prod.productId)}
                    alt={prod.name}
                    className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${
                      isOutOfStock ? 'opacity-80' : ''
                    }`}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const fallback = resolveProductImageUrl('', prod.categoryType, prod.productId);
                      if (e.currentTarget.src !== fallback) {
                        e.currentTarget.src = fallback;
                      }
                    }}
                  />

                  {/* Floating Circular Plus Button in bottom-right corner of image */}
                  <button
                    type="button"
                    disabled={!distInfo.allowed || isOutOfStock}
                    onClick={() => {
                      if (distInfo.allowed && !isOutOfStock) handleAddToCart(prod.productId);
                    }}
                    className={`absolute bottom-2.5 right-2.5 z-10 w-8 h-8 rounded-full border shadow-md transition-all flex items-center justify-center font-bold ${
                      !distInfo.allowed || isOutOfStock
                        ? 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
                        : 'bg-white text-slate-900 border-slate-200/90 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 active:scale-90'
                    }`}
                    title={
                      isOutOfStock
                        ? isHindi
                          ? 'स्टॉक: 0 — जल्द उपलब्ध होगा'
                          : 'Out of stock — coming soon'
                        : !distInfo.allowed
                        ? distInfo.reason || `केवल ${distInfo.maxRadiusKM} KM दायरे में उपलब्ध`
                        : isHindi
                        ? 'कार्ट में जोड़ें'
                        : 'Add to cart'
                    }
                  >
                    {!distInfo.allowed || isOutOfStock ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    {qtyInCart > 0 && distInfo.allowed && !isOutOfStock && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-mono font-bold flex items-center justify-center shadow-xs">
                        {qtyInCart}
                      </span>
                    )}
                  </button>
                </div>

                {/* Card Info */}
                <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                      {prod.categoryType.replace(/([A-Z])/g, ' $1').trim()}
                    </div>
                    <h4 className="text-xs font-semibold text-slate-900 line-clamp-2 leading-snug h-8 mt-0.5">
                      {prod.name}
                    </h4>
                    {(() => {
                      const seller = getProductSellerMeta(prod);
                      return (
                        <div className="mt-1 flex items-center gap-1 flex-wrap text-[9.5px] text-slate-500">
                          <span className="truncate max-w-[130px] font-medium text-slate-600">
                            🏪 {seller.sellerName} ({seller.sellerCity})
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-600">🇮🇳 Made in {seller.origin}</span>
                          {seller.fssaiNumber && (
                            <span className="inline-flex items-center px-1 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[8.5px]">
                              ✅ FSSAI
                            </span>
                          )}
                        </div>
                      );
                    })()}
                    <div className="mt-1">
                      <span
                        className={`inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                          !distInfo.allowed
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : distInfo.isSmall2KmVendor
                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {!distInfo.allowed
                          ? `🔒 केवल ${distInfo.maxRadiusKM} KM में (${distInfo.distanceKM} KM दूर)`
                          : distInfo.isSmall2KmVendor
                          ? `📍 ${distInfo.distanceKM} KM · 2 KM ताज़ा ज़ोन`
                          : `📍 ${distInfo.distanceKM} KM · 15 KM डिलीवरी`}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1 border-t border-slate-100">
                    {/* Star Rating */}
                    <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600">
                      <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                      <span className="font-bold text-slate-800">4.5</span>
                      <span className="text-slate-400 text-[10px]">({320 + idx * 45})</span>
                    </div>

                    {/* Price with Strikethrough and Discount % */}
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-sm sm:text-base font-black font-mono text-slate-900">
                        ₹{prod.price.toFixed(0)}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 line-through">
                        ₹{origPrice}
                      </span>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded font-mono">
                        {discPct}%
                      </span>
                    </div>

                    {/* Delivery Badge (30-50m Express or 7-Day based on branch stock) */}
                    {(() => {
                      const tier = MallStore.checkProductDeliveryTier(prod, selectedBranchId);
                      const is7Day = tier.tier === 'Standard7Day';
                      return (
                        <div className="pt-1 flex items-center justify-between">
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider font-sans flex items-center gap-0.5 ${
                              is7Day
                                ? 'bg-indigo-100 text-indigo-950 border border-indigo-200'
                                : 'bg-amber-100 text-amber-950'
                            }`}
                          >
                            {is7Day ? (
                              <>
                                <Truck className="w-2.5 h-2.5 text-indigo-600" />
                                <span>🚚 7-दिन डिलीवरी</span>
                              </>
                            ) : (
                              <>
                                <Zap className="w-2.5 h-2.5 text-amber-600" />
                                <span>⚡ 30-50m express</span>
                              </>
                            )}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {prod.barcode}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* MEGA ⚡ DEALS Section (District Mega Deals with Curated High-Value Deals) */}
      <section className="space-y-3 bg-gradient-to-b from-purple-50/70 via-white to-white rounded-3xl p-4 sm:p-6 border border-purple-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Purple / Yellow Badge */}
            <div className="bg-purple-900 text-amber-300 font-black text-xs sm:text-sm px-3 py-1 rounded-lg uppercase tracking-wider flex items-center gap-1.5 shadow-xs">
              <Zap className="w-4 h-4 fill-amber-300 text-amber-300 animate-pulse" />
              <span>MEGA ⚡ DEALS</span>
            </div>

            <span className="text-xs text-purple-950 font-bold">
              {isHindi
                ? `सुपरमॉल एक्सक्लूसिव बचत ऑफ़र · ${activeBranchObj.name.split(' ')[0]} हब`
                : `Super Mall Savings · ${activeBranchObj.name.split(' ')[0]} Hub`}
            </span>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {/* Carousel navigation buttons */}
            <button
              type="button"
              onClick={() => scrollContainer(megaCarouselRef, 'left')}
              className="w-7 h-7 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center shadow-xs"
              title="Slide Left"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollContainer(megaCarouselRef, 'right')}
              className="w-7 h-7 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center shadow-xs"
              title="Slide Right"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                const el = document.getElementById('catalog-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-xs font-bold text-purple-800 hover:text-purple-950 bg-white border border-purple-200 px-3 py-1 rounded-lg transition-colors shadow-2xs whitespace-nowrap"
            >
              {isHindi ? 'डील्स देखें' : 'Shop deals'}
            </button>
          </div>
        </div>

        {/* Horizontal Swipe Carousel of Mega Deals */}
        <div
          ref={megaCarouselRef}
          className="flex items-stretch gap-3.5 overflow-x-auto scrollbar-none pb-2 pt-1 snap-x snap-mandatory"
        >
          {customerVisibleProducts
            .filter((p) => p.categoryType !== 'DailyNeeds')
            .concat(customerVisibleProducts)
            .slice(0, 8)
            .map((prod, idx) => {
              const qtyInCart = cart[prod.productId] || 0;
              const totalStock = getProductTotalStock(prod);
              const isOutOfStock = totalStock <= 0;
              const origPrice = Math.round(prod.price * 1.55);
              const discPct = Math.round(((origPrice - prod.price) / origPrice) * 100);
              const isFav = wishlist[prod.productId];
              const distInfo = MallStore.getProductDistanceEligibility(
                prod,
                activeCustomerCoords,
                selectedBranchId
              );

              return (
                <div
                  key={`mega-${prod.productId}-${idx}`}
                  className="min-w-[175px] sm:min-w-[205px] max-w-[205px] snap-start bg-white rounded-2xl border border-slate-200/90 hover:border-purple-300 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between shrink-0 group relative"
                >
                  {/* Product Image Slot */}
                  <div className="relative aspect-square bg-slate-50 overflow-hidden">
                    {/* Top-Left Category / Stock Badge */}
                    {isOutOfStock ? (
                      <span className="absolute top-2 left-2 z-10 text-[9px] font-bold bg-slate-900/85 text-amber-300 px-2 py-0.5 rounded-md shadow-xs">
                        {isHindi ? 'स्टॉक: 0 · जल्द उपलब्ध' : 'Stock: 0 · Coming Soon'}
                      </span>
                    ) : (
                      <span className="absolute top-2 left-2 z-10 text-[9px] font-bold bg-purple-800 text-white px-2 py-0.5 rounded-md shadow-xs">
                        {prod.categoryType.replace(/([A-Z])/g, ' $1').trim()}
                      </span>
                    )}

                    {/* Top-Right Wishlist Heart Button */}
                    <button
                      type="button"
                      onClick={(e) => toggleWishlist(prod.productId, e)}
                      className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-slate-400 hover:text-rose-500 flex items-center justify-center shadow-xs transition-colors"
                      title={isFav ? 'Remove from wishlist' : 'Add to wishlist'}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>

                    <img
                      src={resolveProductImageUrl(prod.photoUrl, prod.categoryType, prod.productId)}
                      alt={prod.name}
                      className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${
                        isOutOfStock ? 'opacity-80' : ''
                      }`}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const fallback = resolveProductImageUrl('', prod.categoryType, prod.productId);
                        if (e.currentTarget.src !== fallback) {
                          e.currentTarget.src = fallback;
                        }
                      }}
                    />

                    {/* Floating Circular Plus Button in bottom-right corner of image */}
                    <button
                      type="button"
                      disabled={!distInfo.allowed || isOutOfStock}
                      onClick={() => {
                        if (distInfo.allowed && !isOutOfStock) handleAddToCart(prod.productId);
                      }}
                      className={`absolute bottom-2.5 right-2.5 z-10 w-8 h-8 rounded-full border shadow-md transition-all flex items-center justify-center font-bold ${
                        !distInfo.allowed || isOutOfStock
                          ? 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
                          : 'bg-white text-slate-900 border-slate-200/90 hover:bg-purple-600 hover:text-white hover:border-purple-600 active:scale-90'
                      }`}
                      title={
                        isOutOfStock
                          ? isHindi
                            ? 'स्टॉक: 0 — जल्द उपलब्ध होगा'
                            : 'Out of stock — coming soon'
                          : !distInfo.allowed
                          ? distInfo.reason || `केवल ${distInfo.maxRadiusKM} KM दायरे में उपलब्ध`
                          : isHindi
                          ? 'कार्ट में जोड़ें'
                          : 'Add to cart'
                      }
                    >
                      {!distInfo.allowed || isOutOfStock ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      {qtyInCart > 0 && distInfo.allowed && !isOutOfStock && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-purple-600 text-white text-[9px] font-mono font-bold flex items-center justify-center shadow-xs">
                          {qtyInCart}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Card Info */}
                  <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                    <div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                        {isHindi ? 'सुपर मॉल स्पेशल' : 'Super Mall Special'}
                      </div>
                      <h4 className="text-xs font-semibold text-slate-900 line-clamp-2 leading-snug h-8 mt-0.5">
                        {prod.name}
                      </h4>
                      {(() => {
                        const seller = getProductSellerMeta(prod);
                        return (
                          <div className="mt-1 flex items-center gap-1 flex-wrap text-[9.5px] text-slate-500">
                            <span className="truncate max-w-[130px] font-medium text-slate-600">
                              🏪 {seller.sellerName} ({seller.sellerCity})
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-slate-600">🇮🇳 Made in {seller.origin}</span>
                            {seller.fssaiNumber && (
                              <span className="inline-flex items-center px-1 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[8.5px]">
                                ✅ FSSAI
                              </span>
                            )}
                          </div>
                        );
                      })()}
                      <div className="mt-1">
                        <span
                          className={`inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                            !distInfo.allowed
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : distInfo.isSmall2KmVendor
                              ? 'bg-amber-50 text-amber-900 border-amber-200'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {!distInfo.allowed
                            ? `🔒 केवल ${distInfo.maxRadiusKM} KM में (${distInfo.distanceKM} KM दूर)`
                            : distInfo.isSmall2KmVendor
                            ? `📍 ${distInfo.distanceKM} KM · 2 KM ताज़ा ज़ोन`
                            : `📍 ${distInfo.distanceKM} KM · 15 KM डिलीवरी`}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-slate-100">
                      {/* Star Rating */}
                      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        <span className="font-bold text-slate-800">4.7</span>
                        <span className="text-slate-400 text-[10px]">({450 + idx * 60})</span>
                      </div>

                      {/* Price with Strikethrough and Discount % */}
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-sm sm:text-base font-black font-mono text-slate-900">
                          ₹{prod.price.toFixed(0)}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 line-through">
                          ₹{origPrice}
                        </span>
                        <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-1.5 py-0.2 rounded font-mono">
                          {discPct}%
                        </span>
                      </div>

                      {/* Delivery Badge (30-50m Express or 7-Day + Optional Dashly Warehouse Delivery Fee) */}
                      {(() => {
                        const tier = MallStore.checkProductDeliveryTier(prod, selectedBranchId);
                        const is7Day = tier.tier === 'Standard7Day';
                        const itemFee = MallStore.getProductDeliveryFee(prod);
                        return (
                          <div className="pt-1 flex items-center justify-between gap-1 flex-wrap">
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider font-sans flex items-center gap-0.5 ${
                                is7Day
                                  ? 'bg-indigo-100 text-indigo-950 border border-indigo-200'
                                  : 'bg-purple-100 text-purple-900'
                              }`}
                            >
                              {is7Day ? (
                                <>
                                  <Truck className="w-2.5 h-2.5 text-indigo-600" />
                                  <span>🚚 7-दिन डिलीवरी</span>
                                </>
                              ) : (
                                <>
                                  <Zap className="w-2.5 h-2.5 text-purple-600" />
                                  <span>⚡ 30-50m express</span>
                                </>
                              )}
                            </span>
                            {itemFee > 0 ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 font-mono">
                                +₹{itemFee} डिलीवरी
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                🚚 फ्री डिलीवरी
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {/* Single Live Scooter Rider Section — Appears ONLY when an order is placed & stops automatically after Delivery */}
      {activeDeliveringOrder && (
        <section className="space-y-3 animate-in fade-in duration-200">
          <LiveScooterRiderTracker
            order={activeDeliveringOrder}
            selectedBranchId={selectedBranchId}
            customerName={customerName}
          />
        </section>
      )}

      {/* Catalog Search & Category Filter */}
      <section id="catalog-section" className="space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              {isHindi ? 'सुपर मॉल कैटलॉग एक्सप्लोर करें' : 'Explore Super Mall Catalog'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isHindi
                ? 'गुणवत्ता-सत्यापित कैटलॉग · स्पष्ट विक्रेता विवरण, 🇮🇳 Made in India व सख्त 2 KM / 15 KM डिलीवरी दायरा'
                : 'Quality-verified catalog · Transparent seller details, 🇮🇳 Made in India & 2 KM / 15 KM delivery radius'}
            </p>
          </div>

          {/* Search Bar & View Cart Action */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={
                  isHindi
                    ? 'सामान, बारकोड या दुकान का नाम खोजें...'
                    : 'Search items, barcodes, or search shop name...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-2xs"
              />
            </div>

            <button
              onClick={() => setDrawerOpen(true)}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-2xs whitespace-nowrap shrink-0"
              title={isHindi ? 'आपकी कार्ट में चुने गए सामान देखें' : 'View selected items in cart'}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{isHindi ? `कार्ट (${cartItemCount})` : `Cart (${cartItemCount})`}</span>
            </button>
          </div>
        </div>

        {/* Matched Shop Search Chip (Only shown when customer explicitly searches for a shop name) */}
        {matchedVendor && searchQuery.trim() && (
          <div className="p-3 bg-blue-50 border border-blue-200/80 rounded-2xl flex items-center justify-between text-xs text-blue-900 animate-in fade-in duration-200">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-blue-600 shrink-0" />
              <span>
                मशहूर दुकान <strong>"{matchedVendor.shopName}"</strong> के उत्पाद खोजे गए ({filteredProducts.length} सामान उपलब्ध)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-[11px] text-blue-700 hover:text-blue-900 font-bold hover:underline"
            >
              सर्च हटाएं (सामान्य कैटलॉग)
            </button>
          </div>
        )}

        {/* Compact 1-Line Delivery Radius Rule Strip (Main Destination Switcher is cleanly at top) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-700">
          <span className="font-bold text-slate-800">
            ⚡ छोटे नाश्ता वेंडर: 2 KM ताज़ा ज़ोन · 🚚 बड़े स्टोर व डैशली वेयरहाउस: 15 KM डिलीवरी
          </span>
          <span className="text-[10.5px] font-semibold text-emerald-800">
            सक्रिय पता: {selectedAddressMode === 'liveLocation' && isVerifiedInCircle ? '📍 लाइव लोकेशन' : '🏠 स्थायी घर'} ({activeDeliveryLabel})
          </span>
        </div>

        {/* Category Tabs (Segmented Buttons) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              onClick={() => setSelectedCategory(cat.key)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                selectedCategory === cat.key
                  ? 'bg-emerald-600 text-white shadow-xs font-semibold'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {isHindi ? cat.labelHi : cat.labelEn}
            </button>
          ))}
        </div>
      </section>

      {/* Products Grid (Lead with photo, unboxed metadata, NO vendor names visible!) */}
      <section>
        {/* Quick Re-Order Shelf (ONLY inside DailyNeeds category - User Rule) */}
        {selectedCategory === 'DailyNeeds' && pastDailyNeedsProducts.length > 0 && (
          <div className="mb-6 bg-emerald-50/70 border border-emerald-200/90 rounded-3xl p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                  🔄
                </div>
                <div>
                  <h3 className="font-extrabold text-emerald-950 text-sm">
                    {isHindi ? 'अक्सर मंगाया जाने वाला डेली सामान (पुनः मंगाएं)' : 'Quick Re-order Daily Essentials'}
                  </h3>
                  <p className="text-[11px] text-emerald-700">
                    {isHindi ? 'आपके पिछले ऑर्डर्स के आधार पर — बिना सर्च किए 1-क्लिक में मंगाएं' : 'Based on past orders — re-order in 1 click'}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full border border-emerald-200">
                ⚡ 30-50 Min Express
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              {pastDailyNeedsProducts.map((p) => {
                const qty = cart[p.productId] || 0;
                return (
                  <div
                    key={p.productId}
                    className="bg-white rounded-2xl p-3 border border-emerald-100/90 shadow-2xs flex flex-col justify-between gap-2.5 hover:shadow-xs transition-shadow"
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={resolveProductImageUrl(p.photoUrl, p.categoryType, p.productId)}
                        alt={p.name}
                        className="w-12 h-12 object-cover rounded-xl shrink-0 border border-slate-100"
                        onError={(e) => {
                          const fallback = resolveProductImageUrl('', p.categoryType, p.productId);
                          if (e.currentTarget.src !== fallback) {
                            e.currentTarget.src = fallback;
                          }
                        }}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 truncate" title={p.name}>
                          {p.name}
                        </div>
                        <div className="font-black text-xs text-emerald-800 mt-0.5">
                          ₹{p.price}
                        </div>
                      </div>
                    </div>
                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => handleAddToCart(p.productId)}
                        className="w-full py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] rounded-xl flex items-center justify-center gap-1 shadow-2xs transition-all cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>पुनः जोड़ें</span>
                      </button>
                    ) : (
                      <div className="flex items-center justify-between bg-emerald-50 rounded-xl p-1 border border-emerald-200">
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(p.productId, qty - 1)}
                          className="w-6 h-6 rounded-lg bg-white text-emerald-800 font-bold flex items-center justify-center text-xs shadow-2xs cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-mono font-bold text-xs text-emerald-950">{qty}</span>
                        <button
                          type="button"
                          onClick={() => handleAddToCart(p.productId)}
                          className="w-6 h-6 rounded-lg bg-emerald-700 text-white font-bold flex items-center justify-center text-xs shadow-2xs cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
            <p className="text-sm text-slate-500">No items match your selected filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredProducts.map((prod) => {
              const qtyInCart = cart[prod.productId] || 0;
              const totalStock = getProductTotalStock(prod);
              const isOutOfStock = totalStock <= 0;
              const distInfo = MallStore.getProductDistanceEligibility(
                prod,
                activeCustomerCoords,
                selectedBranchId
              );
              return (
                <div
                  key={prod.productId}
                  className={`bg-white rounded-2xl border overflow-hidden shadow-xs transition-shadow flex flex-col justify-between group ${
                    !distInfo.allowed || isOutOfStock
                      ? 'border-slate-200/90 opacity-95'
                      : 'border-slate-200/90 hover:shadow-md'
                  }`}
                >
                  {/* Product Image Slot */}
                  <div className="relative aspect-4/3 bg-slate-100 overflow-hidden">
                    <img
                      src={resolveProductImageUrl(prod.photoUrl, prod.categoryType, prod.productId)}
                      alt={prod.name}
                      className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${
                        isOutOfStock ? 'opacity-80' : ''
                      }`}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const fallback = resolveProductImageUrl('', prod.categoryType, prod.productId);
                        if (e.currentTarget.src !== fallback) {
                          e.currentTarget.src = fallback;
                        }
                      }}
                    />
                    {isOutOfStock && (
                      <div className="absolute top-2.5 left-2.5 bg-slate-900/85 backdrop-blur-xs text-amber-300 text-[10px] font-bold px-2.5 py-1 rounded-md shadow-xs">
                        {isHindi ? 'स्टॉक: 0 · जल्द उपलब्ध होगा' : 'Stock: 0 · Coming Soon'}
                      </div>
                    )}
                    <div className="absolute top-2.5 right-2.5 bg-black/60 backdrop-blur-xs text-white text-[10px] font-mono px-2 py-0.5 rounded">
                      {prod.barcode}
                    </div>
                    <div
                      className={`absolute bottom-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded shadow-xs backdrop-blur-xs max-w-[70%] truncate ${
                        !distInfo.allowed
                          ? 'bg-rose-600/90 text-white'
                          : distInfo.isSmall2KmVendor
                          ? 'bg-amber-500/95 text-white'
                          : 'bg-slate-900/80 text-white'
                      }`}
                    >
                      {!distInfo.allowed
                        ? `🔒 केवल ${distInfo.maxRadiusKM} KM में (${distInfo.distanceKM} KM दूर)`
                        : distInfo.isSmall2KmVendor
                        ? `📍 ${distInfo.distanceKM} KM · 2 KM ताज़ा ज़ोन`
                        : `📍 ${distInfo.distanceKM} KM · 15 KM दायरा`}
                    </div>

                    {/* Noon-Style 1-Tap Quick Add (+) / Stepper Overlay on Image Corner */}
                    {!isOutOfStock && distInfo.allowed && (
                      <div className="absolute bottom-2 right-2 z-10">
                        {qtyInCart === 0 ? (
                          <button
                            type="button"
                            onClick={() => handleAddToCart(prod.productId)}
                            aria-label="Add to cart"
                            className="w-9 h-9 rounded-full bg-white hover:bg-emerald-600 hover:text-white text-slate-900 border border-slate-200 shadow-md flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                          >
                            <Plus className="w-5 h-5 stroke-[2.5]" />
                          </button>
                        ) : (
                          <div className="flex items-center gap-1 bg-white border border-emerald-500 rounded-full px-1.5 py-1 shadow-md">
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(prod.productId, -1)}
                              aria-label="Decrease quantity"
                              className="w-6 h-6 rounded-full flex items-center justify-center text-slate-800 hover:bg-slate-100 cursor-pointer"
                            >
                              {qtyInCart === 1 ? (
                                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                              ) : (
                                <Minus className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <span className="font-mono text-xs font-black text-slate-950 min-w-[16px] text-center">
                              {qtyInCart}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(prod.productId, 1)}
                              disabled={qtyInCart >= totalStock}
                              aria-label="Increase quantity"
                              className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Product Content */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      {/* Quiet Unboxed Metadata with · separator & Delivery Badge */}
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium flex-wrap">
                        <span>{prod.categoryType.replace(/([A-Z])/g, ' $1').trim()}</span>
                        <span aria-hidden="true">·</span>
                        {(() => {
                          const tier = MallStore.checkProductDeliveryTier(prod, selectedBranchId);
                          const is7Day = tier.tier === 'Standard7Day';
                          const itemFee = MallStore.getProductDeliveryFee(prod);
                          return (
                            <>
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  is7Day
                                    ? 'bg-indigo-50 text-indigo-950 border border-indigo-200'
                                    : 'bg-amber-50 text-amber-950 border border-amber-200'
                                }`}
                              >
                                {is7Day ? (
                                  <>
                                    <Truck className="w-2.5 h-2.5 text-indigo-600" />
                                    <span>{isHindi ? '🚚 7-दिन डिलीवरी' : '🚚 7-Day Assured'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Zap className="w-2.5 h-2.5 text-amber-600" />
                                    <span>{isHindi ? '⚡ 30-50m एक्सप्रेस' : '⚡ 30-50m Express'}</span>
                                  </>
                                )}
                              </span>
                              {itemFee > 0 ? (
                                <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 font-mono">
                                  🚚 डिलीवरी ₹{itemFee}
                                </span>
                              ) : (
                                <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  🚚 फ्री डिलीवरी
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 mt-1 line-clamp-2 leading-snug">
                        {prod.name}
                      </h3>

                      {/* Consumer Protection (E-Commerce) Rules, 2020 — Seller, Origin & Optional FSSAI Badge */}
                      {(() => {
                        const seller = getProductSellerMeta(prod);
                        return (
                          <div className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[10.5px] text-slate-500">
                            <span className="font-semibold text-slate-700 truncate max-w-[165px]">
                              🏪 {seller.sellerName} · {seller.sellerCity}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-600">
                              🇮🇳 Made in {seller.origin}
                            </span>
                            {seller.fssaiNumber && (
                              <span
                                title={`FSSAI No: ${seller.fssaiNumber}`}
                                className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[9.5px]"
                              >
                                ✅ FSSAI Verified
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="text-base font-extrabold text-slate-900 font-mono">
                        ₹{prod.price.toFixed(2)}
                      </div>

                      {isOutOfStock ? (
                        <span className="px-2.5 py-1.5 text-[10.5px] font-bold text-slate-600 bg-slate-100 border border-slate-200 rounded-lg inline-flex items-center gap-1 whitespace-nowrap">
                          <span>{isHindi ? 'स्टॉक: 0' : 'Out of Stock'}</span>
                        </span>
                      ) : !distInfo.allowed ? (
                        <span
                          title={distInfo.reason}
                          className="px-2.5 py-1.5 text-[10.5px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Lock className="w-3 h-3" />
                          <span>{distInfo.maxRadiusKM} KM से बाहर</span>
                        </span>
                      ) : qtyInCart === 0 ? (
                        <button
                          onClick={() => handleAddToCart(prod.productId)}
                          disabled={totalStock <= 0}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 rounded-lg transition-colors shadow-2xs whitespace-nowrap inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isHindi ? 'जोड़ें' : 'Add'}</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl p-1 shadow-2xs">
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(prod.productId, -1)}
                            className="w-7 h-7 flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                            aria-label={qtyInCart === 1 ? 'Remove item' : 'Decrease quantity'}
                          >
                            {qtyInCart === 1 ? (
                              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                            ) : (
                              <Minus className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <span className="font-mono text-xs font-black text-slate-950 px-1">
                            {qtyInCart}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(prod.productId, 1)}
                            disabled={qtyInCart >= totalStock}
                            className="w-7 h-7 flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 rounded-lg cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Noon-Style Floating White Checkout Pill (Zero Mobile Cutoff) */}
      {cartItemCount > 0 && !isCheckoutOpen && !isDrawerOpen && !isLocationFlowOpen && (
        <div className="fixed bottom-16 md:bottom-4 left-3 right-3 max-w-md mx-auto z-30 animate-in slide-in-from-bottom duration-200">
          <div className="bg-white/98 backdrop-blur-md rounded-full p-1.5 pl-4 shadow-[0_10px_30px_rgba(15,23,42,0.18)] border border-slate-200 flex items-center justify-between gap-2 w-full max-w-full">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-black font-mono text-xs flex items-center justify-center shrink-0">
                {cartItemCount}
              </span>
              <div className="min-w-0">
                <div className="text-base font-black font-mono text-slate-950 leading-tight truncate">
                  ₹{grandTotal.toFixed(2)}
                </div>
                <div className="text-[11px] font-bold text-emerald-700 truncate">
                  {deliveryCharge === 0
                    ? isHindi
                      ? 'कार्ट देखें · फ्री डिलीवरी'
                      : 'View Cart · Free Delivery'
                    : isHindi
                    ? `कार्ट देखें · +₹${deliveryCharge} डिलीवरी`
                    : `View Cart · +₹${deliveryCharge} fee`}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleStartNoonCheckout}
              className="px-5 sm:px-6 min-h-[44px] py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-black text-sm rounded-full flex items-center gap-1.5 transition-all shadow-md shrink-0 whitespace-nowrap cursor-pointer"
            >
              <span>{isHindi ? 'Checkout' : 'Checkout'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Noon-Style Dedicated Cart View */}
      <CartDrawer
        isOpen={isDrawerOpen}
        onClose={() => setDrawerOpen(false)}
        cartItems={cartItemsList}
        deliveryCharge={deliveryCharge}
        branchName={selectedBranchId}
        deliveryAddressLabel={customerProfile.addressLabel || (isHindi ? 'घर' : 'Home')}
        deliveryAddressSummary={customerAddress || activeDeliveryLabel}
        isFarFromLocation={isOutOfCircle}
        onChangeLocation={() => {
          setDrawerOpen(false);
          openNoonLocationPicker('map', false);
        }}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={(prodId) => handleUpdateQty(prodId, -9999)}
        onClearCart={() => setCart({})}
        onProceedToCheckout={handleStartNoonCheckout}
      />

      {/* Zero-Cutoff Mobile-First Checkout Sheet */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-50 w-full max-w-full flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4 overflow-hidden animate-in fade-in duration-150">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-lg w-full max-h-[92dvh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-4 py-4 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="text-lg font-black tracking-tight truncate">
                  {isHindi ? 'ऑर्डर कन्फर्म करें (Checkout)' : 'Confirm Order'}
                </h3>
                <p className="text-[11px] text-slate-300 truncate">
                  Dashly Super Mall · {activeBranchObj.name.split(' ')[0]} · ⚡ 30-50 Min
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                aria-label="Close checkout"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-4 text-xs">
              {/* Pinned Delivery Address Summary Card with 1-Tap Google Maps Edit */}
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-black text-slate-900 text-xs flex items-center gap-1.5 flex-wrap">
                      <span>{customerProfile.addressLabel || (isHindi ? 'घर' : 'Home')}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-emerald-200 text-emerald-800">
                        {savedHomeLabel}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-slate-700 mt-0.5 break-words leading-snug">
                      {customerAddress || activeDeliveryLabel}
                    </p>
                    <p className="text-[10.5px] text-slate-500 mt-0.5 font-mono truncate">
                      {customerName} · {customerPhone}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsCheckoutOpen(false);
                    openNoonLocationPicker('map', true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-900 font-bold text-[11px] shrink-0 cursor-pointer"
                >
                  {isHindi ? '📍 बदलें' : 'Edit'}
                </button>
              </div>

              {/* Order items summary */}
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 bg-slate-50 rounded-xl p-3 border border-slate-200/60">
                {cartItemsList.map((item) => {
                  const itemTier = MallStore.checkProductDeliveryTier(item.product, selectedBranchId);
                  const is7Day = itemTier.tier === 'Standard7Day';
                  return (
                    <div key={item.product.productId} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate">{item.product.name}</div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-[11px] text-slate-500 font-mono">
                            ₹{item.product.price} × {item.quantity}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded inline-flex items-center gap-0.5 ${
                              is7Day
                                ? 'bg-indigo-100 text-indigo-950 border border-indigo-200'
                                : 'bg-amber-100 text-amber-950'
                            }`}
                          >
                            {is7Day ? '🚚 7-दिन डिलीवरी' : '⚡ 30-50 मिनट एक्सप्रेस'}
                          </span>
                        </div>
                      </div>
                      <div className="font-mono font-bold text-slate-900 shrink-0">
                        ₹{(item.product.price * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Smart Split Shipment Notice (Strictly NO vendor shop names exposed!) */}
              {(() => {
                const distinctSellerKeys = new Set(
                  cartItemsList.map((item) =>
                    item.product.isDashboardAdminProduct || item.product.vendorId === 'ADMIN_WAREHOUSE'
                      ? 'ADMIN_WAREHOUSE'
                      : item.product.vendorId || 'PARTNER_SELLER'
                  )
                );
                if (distinctSellerKeys.size <= 1) return null;
                return (
                  <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-950 animate-in fade-in duration-200">
                    <Package className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="font-bold text-amber-950">
                        📦 स्मार्ट स्प्लिट डिलीवरी ({distinctSellerKeys.size} अलग पार्सल · 1 ही पेमेंट)
                      </div>
                      <div className="text-[11px] text-amber-900 leading-relaxed">
                        आपके आइटम {distinctSellerKeys.size} अलग-अलग सीलबंद पार्सल में तेज़ डिलीवरी के लिए भेजे जाएंगे और हर पार्सल का अपना अलग GST बिल बनेगा। आपको भुगतान अभी एक ही बार करना है।
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 7-Day Assured Delivery Banner (Strict: No warehouse names visible!) */}
              {cartItemsList.some(
                (item) =>
                  MallStore.checkProductDeliveryTier(item.product, selectedBranchId).tier === 'Standard7Day'
              ) && (
                <div className="bg-indigo-50 border border-indigo-200/90 rounded-xl p-3 flex items-start gap-2.5 text-xs text-indigo-950 animate-in fade-in duration-200">
                  <Truck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-bold text-indigo-900">
                      🚚 7-दिन सुनिश्चित डिलीवरी (7-Day Assured Delivery)
                    </div>
                    <div className="text-[11px] text-indigo-800 leading-relaxed">
                      आपके कार्ट में 7-दिन डिलीवरी वाले विशेष उत्पाद शामिल हैं। ऑर्डर कन्फर्म होते ही यह उत्पाद 7 दिनों के भीतर सुरक्षित रूप से आपके पते पर पहुंचा दिए जाएंगे।
                    </div>
                  </div>
                </div>
              )}

              {/* Price Breakdown */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60 space-y-1.5 font-sans">
                <div className="flex justify-between text-slate-600">
                  <span>Items Subtotal:</span>
                  <span className="font-mono">₹{itemsSubtotal.toFixed(2)}</span>
                </div>
                {deliveryCharge > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>{isHindi ? 'डिलीवरी शुल्क (Delivery Charge):' : 'Delivery Charge:'}</span>
                    <span className="font-mono font-semibold text-amber-800">₹{deliveryCharge.toFixed(2)}</span>
                  </div>
                )}
                <div className="border-t border-slate-200 pt-1.5 flex justify-between font-bold text-slate-900 text-sm">
                  <span>Grand Total:</span>
                  <span className="font-mono text-emerald-600">₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>

              {/* Delivery Address Form with Point 1 Dual Address Selection */}
              <div className="space-y-3">
                <div className="font-semibold text-slate-800 uppercase tracking-wider text-[11px]">
                  ग्राहक विवरण व डिलीवरी पता (Select Delivery Address)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1 font-medium text-[11px]">पूरा नाम (Full Name)</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1 font-medium text-[11px]">मोबाइल नंबर (Delivery OTP)</label>
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-medium focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Unified 2 Address Options (Permanent Home vs Current Live Location) */}
                <div className="space-y-2 pt-1">
                  <label className="block text-slate-700 font-bold text-xs">
                    डिलीवरी कहाँ मंगाना चाहते हैं? (Select Delivery Destination):
                  </label>

                  {isOutOfCircle && (
                    <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-300 text-[11px] text-indigo-950 font-semibold">
                      🌐 <strong>आउट ऑफ सर्कल (15 KM से बाहर):</strong> आप भारत के किसी भी कोने से अपने <strong>🏠 स्थायी घर के पते</strong> पर डिलीवरी मंगा सकते हैं, लेकिन इसके लिए <strong>केवल ऑनलाइन (UPI) पेमेंट</strong> अनिवार्य है (COD बंद)।
                    </div>
                  )}

                  {isAwayFromHomeInCircle && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[11px] text-amber-950 font-semibold">
                      📍 आप अभी अपने घर से <strong>{distanceFromHomeKM} KM</strong> दूर (15 KM सर्कल के अंदर) हैं। परिवार/घर के लिए <strong>स्थायी घर का पता</strong> या अपने पास मंगाने हेतु <strong>वर्तमान लाइव लोकेशन</strong> चुन सकते हैं।
                    </div>
                  )}

                  {/* Option 1: Saved Permanent Home Address */}
                  <div
                    onClick={() => setSelectedAddressMode('permanent')}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                      selectedAddressMode === 'permanent'
                        ? 'border-emerald-600 bg-emerald-50/70 shadow-xs ring-1 ring-emerald-500/30'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div className={`w-4 h-4 rounded-full mt-0.5 border flex items-center justify-center shrink-0 ${
                          selectedAddressMode === 'permanent' ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300'
                        }`}>
                          {selectedAddressMode === 'permanent' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Home className="w-3.5 h-3.5 text-emerald-700" />
                            <span className="font-bold text-slate-900 text-xs">स्थायी घर का पता (Saved Home Address)</span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 bg-emerald-100 text-emerald-900 rounded">
                              {savedHomeLabel} · {savedHomeDistToHubKM} KM
                            </span>
                          </div>
                          <p className="text-slate-700 text-xs mt-1 leading-snug">
                            {customerAddress}
                          </p>
                          <p className="text-[10.5px] text-emerald-800 mt-1 font-medium">
                            ✅ आप भारत में कहीं भी हों, घर के 2 KM नाश्ता व 15 KM स्टोर यहीं डिलीवर होंगे।
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Option 2: Current Live Location (Only selectable when REAL GPS is verified inside 15 KM circle) */}
                  <div
                    onClick={() => {
                      if (isVerifiedInCircle) {
                        setSelectedAddressMode('liveLocation');
                      }
                    }}
                    className={`p-3.5 rounded-xl border transition-all ${
                      !isVerifiedInCircle
                        ? 'border-slate-200 bg-slate-50/80 opacity-65 cursor-not-allowed'
                        : selectedAddressMode === 'liveLocation'
                        ? 'border-blue-600 bg-blue-50/70 shadow-xs ring-1 ring-blue-500/30 cursor-pointer'
                        : 'border-slate-200 bg-white hover:bg-slate-50 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div className={`w-4 h-4 rounded-full mt-0.5 border flex items-center justify-center shrink-0 ${
                          selectedAddressMode === 'liveLocation' && isVerifiedInCircle ? 'border-blue-600 bg-blue-600' : 'border-slate-300'
                        }`}>
                          {selectedAddressMode === 'liveLocation' && isVerifiedInCircle && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Navigation className="w-3.5 h-3.5 text-blue-600" />
                            <span className="font-bold text-slate-900 text-xs">वर्तमान लाइव लोकेशन (Current Live Location)</span>
                            {isVerifiedInCircle && deviceDistToHubKM !== null ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full border border-emerald-200 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>15 KM के अंदर (दूरी: {deviceDistToHubKM} KM · 30-50 मिनट एक्सप्रेस)</span>
                              </span>
                            ) : isOutOfCircle ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-rose-100 text-rose-800 rounded-full border border-rose-200">
                                ⚠️ आउट ऑफ सर्कल (15 KM से बाहर)
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-200 text-slate-700 rounded-full">
                                🔒 GPS सत्यापन आवश्यक
                              </span>
                            )}
                          </div>
                          <p className="text-slate-700 text-xs mt-1 leading-snug font-mono">
                            📍 {effectiveLiveLabel}
                          </p>
                          {!isVerifiedInCircle && (
                            <p className="text-[11px] text-rose-600 font-semibold mt-1">
                              {isOutOfCircle
                                ? 'आप अभी 15 KM सेवा क्षेत्र से बाहर हैं। ऊपर वाला 🏠 स्थायी घर का पता चुनकर ऑनलाइन पेमेंट से घर पर ऑर्डर भेजें।'
                                : 'वर्तमान लोकेशन डिलीवरी और COD के लिए लाइव GPS सत्यापित करना आवश्यक है।'}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Live Cart Distance Compatibility Warning if selected destination makes any item out of 2 KM / 15 KM range */}
                  {(() => {
                    const blockedCartItems = cartItemsList
                      .map((ci) => ({
                        item: ci,
                        check: MallStore.getProductDistanceEligibility(
                          ci.product,
                          activeCustomerCoords,
                          selectedBranchId
                        ),
                      }))
                      .filter((x) => !x.check.allowed);

                    if (blockedCartItems.length === 0) return null;
                    return (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-900 space-y-1">
                        <div className="font-bold flex items-center gap-1.5">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>
                            चुने गए पते ({activeDeliveryLabel}) से {blockedCartItems.length} आइटम दूरी सीमा के बाहर हैं:
                          </span>
                        </div>
                        {blockedCartItems.map(({ item, check }) => (
                          <div key={item.product.productId} className="text-[11px] pl-5">
                            • <strong>{item.product.name}</strong> — दूरी {check.distanceKM} KM (सीमा: केवल {check.maxRadiusKM} KM)
                          </div>
                        ))}
                        {selectedAddressMode === 'liveLocation' && (
                          <button
                            type="button"
                            onClick={() => setSelectedAddressMode('permanent')}
                            className="mt-1 ml-5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            🏠 घर के स्थायी पते पर स्विच करें
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Return Wallet Redemption Box (रिटर्न वॉलेट उपयोग) */}
              {(customerProfile.returnWalletBalance || 0) > 0 && (() => {
                const walletBal = customerProfile.returnWalletBalance || 0;
                const appliedAmt = useReturnWallet ? Math.min(walletBal, grandTotal) : 0;
                const netPayable = Math.max(0, grandTotal - appliedAmt);
                return (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 space-y-2">
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={useReturnWallet}
                          onChange={(e) => setUseReturnWallet(e.target.checked)}
                          className="w-4 h-4 accent-emerald-600 rounded"
                        />
                        <div className="text-xs">
                          <div className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                            <Wallet className="w-3.5 h-3.5 text-emerald-700" />
                            <span>रिटर्न वॉलेट बैलेंस उपयोग करें</span>
                          </div>
                          <div className="text-[11px] text-emerald-800">
                            उपलब्ध बैलेंस: <strong className="font-mono">₹{walletBal.toFixed(2)}</strong>
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-black text-emerald-800 bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
                        {useReturnWallet ? `-₹${appliedAmt.toFixed(2)}` : '₹0'}
                      </span>
                    </label>
                    {useReturnWallet && (
                      <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-emerald-200 font-bold text-emerald-900">
                        <span>वॉलेट के बाद शेष भुगतान ({paymentMethod}):</span>
                        <span className="font-mono text-sm font-black">
                          ₹{netPayable.toFixed(2)} {netPayable === 0 && '(100% वॉलेट से)'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Payment Mode Selection with ₹500 New-Customer COD Cap & Anti-Fraud Auto-Block */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-semibold text-slate-800 uppercase tracking-wider text-[11px]">
                    Payment Method
                  </label>
                  {codEligibility.isNewCustomer && codEligibility.codAllowed && (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      नए ग्राहक COD सीमा: ₹500 तक
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={!isOnlineGatewayLive}
                    onClick={() => {
                      if (isOnlineGatewayLive) setPaymentMethod('Online');
                    }}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-100 text-slate-400 text-left cursor-not-allowed opacity-80 transition-all"
                  >
                    <div className="font-bold flex items-center justify-between gap-1">
                      <span>Online / UPI</span>
                      <span className="text-[9px] font-black text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded">
                        जल्द शुरू होगा
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-500 mt-0.5">
                      पेमेंट गेटवे जुड़ने के बाद चालू होगा
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={!codEligibility.codAllowed && codPayableAfterWallet > 0}
                    onClick={() => {
                      if (codEligibility.codAllowed || codPayableAfterWallet === 0) setPaymentMethod('COD');
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      !codEligibility.codAllowed && codPayableAfterWallet > 0
                        ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed opacity-75'
                        : paymentMethod === 'COD'
                        ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20 font-semibold'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between gap-1">
                      <span>Cash On Delivery</span>
                      {!codEligibility.codAllowed && codPayableAfterWallet > 0 ? (
                        <span className="text-[9px] font-black text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                          बंद
                        </span>
                      ) : (
                        <span className="text-[9px] font-black text-emerald-700 bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded">
                          चालू
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {codPayableAfterWallet === 0
                        ? '100% रिटर्न वॉलेट से भुगतान'
                        : !codEligibility.codAllowed
                        ? codEligibility.gpsUnverified
                          ? 'GPS सत्यापन आवश्यक'
                          : codEligibility.isOutOfCircle
                          ? '15 KM सीमा से बाहर'
                          : codEligibility.maxCodLimit === 500
                          ? 'नए ग्राहक सीमा ₹500 पार'
                          : 'COD उपलब्ध नहीं'
                        : codEligibility.isNewCustomer
                        ? 'नए ग्राहक: ₹500 तक उपलब्ध'
                        : 'डिलीवरी पर नकद भुगतान'}
                    </div>
                  </button>
                </div>

                <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-[11px] font-medium leading-relaxed">
                  💳 ऑनलाइन पेमेंट गेटवे (UPI / Card) जल्द जुड़ रहा है — तब तक केवल <strong>Cash On Delivery (COD)</strong> चालू है ताकि बिना असली पेमेंट कोई फर्जी ऑर्डर न बन सके।
                </div>

                {!codEligibility.codAllowed && codPayableAfterWallet > 0 && codEligibility.reason && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-[11px] font-semibold leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span>🔒 {codEligibility.reason}</span>
                    {codEligibility.gpsUnverified && (
                      <button
                        type="button"
                        onClick={detectRealDeviceGps}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10.5px] shrink-0 cursor-pointer"
                      >
                        📍 GPS सत्यापित करें
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Quality & Secure Delivery Note */}
              <div className="text-[11px] text-slate-400 text-center pb-2">
                100% सुरक्षित भुगतान एवं 30-50 मिनट एक्सप्रेस डिलीवरी · {activeBranchObj.name.split(' ')[0]} हब
              </div>
            </div>

            {/* Sticky Bottom Confirm Bar (Zero Mobile Cutoff) */}
            <div className="px-4 py-3 bg-white border-t border-slate-200 flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                className="px-4 min-h-[46px] py-2.5 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
              >
                {isHindi ? 'बंद करें' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isPlacingOrder || (codPayableAfterWallet > 0 && !codEligibility.codAllowed)}
                onClick={() => void handlePlaceOrder()}
                className="flex-1 min-w-0 min-h-[46px] py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-black rounded-xl transition-colors shadow-sm text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                {isPlacingOrder ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                    <span className="truncate">
                      {isHindi ? 'लाइव स्टॉक जांच व ऑर्डर कन्फर्म हो रहा है...' : 'Verifying live stock & placing order...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {codPayableAfterWallet === 0
                        ? 'Confirm Order (₹0 · वॉलेट से)'
                        : `Confirm COD Order (₹${codPayableAfterWallet.toFixed(2)})`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Active & Recent Orders Section */}
      <section id="customer-orders-section" className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Your Orders & Live Delivery Tracking
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Track parcel barcode progress, delivery OTP, and view official tax invoices
            </p>
          </div>
          <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg self-start sm:self-auto">
            {orders.length} Total Orders
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-sm">
            You have no orders yet. Add products to cart above to place your first order.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => {
              const isDelivered = ord.riderWorkflow.status === 'Delivered';
              const isDelivering = ord.riderWorkflow.status === 'Delivering';
              const isRejected = ord.riderWorkflow.status === 'QC_Rejected';
              const isCancelledOrReturned =
                ord.riderWorkflow.status === 'Cancelled' ||
                ord.riderWorkflow.status === 'Cancelled_NoResponse' ||
                ord.riderWorkflow.status === 'Returned' ||
                isRejected;
              const canCustomerCancel =
                ord.riderWorkflow.status === 'Pending' || ord.riderWorkflow.status === 'QC_Passed';

              return (
                <div
                  key={ord.orderId}
                  className="border border-slate-200/80 rounded-2xl p-5 hover:border-emerald-500/40 transition-colors bg-slate-50/50 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                        <ShoppingBag className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {ord.orderId}
                          </span>
                          {(ord.shipmentCount || 1) > 1 && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 border border-indigo-200">
                              📦 पार्सल {ord.shipmentIndex || 1}/{ord.shipmentCount}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isDelivered
                                ? 'bg-emerald-100 text-emerald-800'
                                : isDelivering
                                ? 'bg-amber-100 text-amber-800'
                                : isCancelledOrReturned
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {ord.riderWorkflow.status.replace('_', ' ')}
                          </span>
                          {ord.creditNote.isIssued && (
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                              CN: {ord.creditNote.creditNoteNumber}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                          <span>Branch: {ord.branchId}</span>
                          <span>·</span>
                          <span className="font-mono">
                            Parcel: {ord.riderWorkflow.parcelBarcode}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end self-end sm:self-auto">
                      <div className="text-right">
                        <div className="text-base font-extrabold font-mono text-slate-900">
                          ₹{(ord.pricing.payableAfterWallet ?? ord.pricing.totalAmount).toFixed(2)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ord.payment.method} ({ord.payment.codCollected ? 'Settled' : 'Pending'})
                          {(ord.pricing.returnWalletUsed || 0) > 0 && (
                            <span className="ml-1 text-emerald-700 font-bold">
                              · वॉलेट ₹{ord.pricing.returnWalletUsed}
                            </span>
                          )}
                        </div>
                      </div>

                      {canCustomerCancel && (
                        confirmCancelOrderId === ord.orderId ? (
                          <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-300 px-2 py-1 rounded-lg">
                            <span className="text-[10px] font-bold text-rose-900">पक्का कैंसल करें?</span>
                            <button
                              type="button"
                              onClick={() => handleCustomerCancelOrder(ord.orderId)}
                              className="px-2 py-1 text-[10px] font-black bg-rose-600 text-white rounded hover:bg-rose-700"
                            >
                              हाँ, कैंसल
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelOrderId(null)}
                              className="px-2 py-1 text-[10px] font-bold bg-white text-slate-700 border border-slate-200 rounded hover:bg-slate-100"
                            >
                              नहीं
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelOrderId(ord.orderId)}
                            className="px-3 py-1.5 text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors flex items-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>ऑर्डर कैंसल करें</span>
                          </button>
                        )
                      )}

                      {(isDelivered || ord.riderWorkflow.status === 'Escrow_Released') && (() => {
                        const dt = new Date(ord.riderWorkflow.deliveredAt || ord.createdAt).getTime();
                        const daysOld = (Date.now() - dt) / 86400000;
                        const existingSR = selfReturnRequests.find((sr) => sr.orderId === ord.orderId);
                        if (existingSR) {
                          return (
                            <button
                              type="button"
                              onClick={() => openSelfReturnModal(ord.orderId)}
                              className="px-3 py-1.5 text-xs font-bold text-amber-950 bg-amber-100 border border-amber-300 rounded-lg hover:bg-amber-200 transition-colors flex items-center gap-1.5 shadow-2xs"
                            >
                              <QrCode className="w-3.5 h-3.5 text-amber-800" />
                              <span>
                                {existingSR.status === 'PendingDropoff'
                                  ? 'सेल्फ-रिटर्न QR व PIN'
                                  : existingSR.status === 'Completed_Restocked'
                                  ? '✓ रिटर्न वॉलेट जमा'
                                  : 'रिटर्न स्टेटस देखें'}
                              </span>
                            </button>
                          );
                        }
                        if (daysOld <= 7) {
                          return (
                            <button
                              type="button"
                              onClick={() => openSelfReturnModal(ord.orderId)}
                              className="px-3 py-1.5 text-xs font-bold text-emerald-950 bg-emerald-100 border border-emerald-300 rounded-lg hover:bg-emerald-200 transition-colors flex items-center gap-1.5 shadow-2xs"
                            >
                              <StoreIcon className="w-3.5 h-3.5 text-emerald-700" />
                              <span>रिटर्न बाय सेल्फ</span>
                            </button>
                          );
                        }
                        return (
                          <span className="px-2.5 py-1 text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 rounded-lg">
                            🔒 7-दिन पूर्ण
                          </span>
                        );
                      })()}

                      <button
                        onClick={() => onViewInvoice(ord)}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors flex items-center gap-1.5 shadow-2xs"
                      >
                        <FileText className="w-3.5 h-3.5 text-slate-500" />
                        <span>{ord.creditNote.isIssued ? 'Credit Note' : 'Invoice'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Live Delivery Countdown Timer + SLA Badge (Starts immediately after order & payment completion) */}
                  {!isCancelledOrReturned && (
                    <div className="space-y-2.5">
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-950 border border-emerald-200/90 rounded-xl text-xs font-bold">
                        <Zap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{ord.deliverySpeedSummary || '⚡ 30-50 मिनट एक्सप्रेस डिलीवरी (सीलबंद पार्सल सुरक्षा)'}</span>
                      </div>

                      <DeliveryTimer
                        createdAt={ord.createdAt}
                        status={ord.riderWorkflow.status}
                        orderId={ord.orderId}
                        deliveredAt={ord.riderWorkflow.deliveredAt}
                      />
                    </div>
                  )}

                  {/* Duplicate per-order scooter strip removed — single live scooter runs only while active order is in progress */}

                  {/* Customer Delivery OTP Highlight Box */}
                  {!isDelivered && !isCancelledOrReturned && (
                    <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-amber-950">
                            Secure Handover Code (Delivery OTP)
                          </div>
                          <div className="text-[11px] text-amber-800">
                            Provide this 4-digit verification code to rider {ord.riderId || 'Vikram'} upon arrival.
                          </div>
                        </div>
                      </div>
                      <div className="self-start sm:self-auto font-mono text-xl font-black tracking-widest text-amber-900 bg-white border border-amber-300 px-4 py-1 rounded-lg shadow-2xs">
                        {ord.riderWorkflow.deliveryOtp}
                      </div>
                    </div>
                  )}

                  {/* Items list preview */}
                  <div className="text-xs text-slate-600 border-t border-slate-200/60 pt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-medium text-slate-700">Items Ordered:</span>
                    {ord.items.map((it, idx) => (
                      <span key={idx} className="font-mono text-[11px]">
                        {it.name} ×{it.quantity} (₹{it.price})
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* RIGHT-SIDE SLIDING CUSTOMER ACCOUNT & PREFERENCES MENU DRAWER         */}
      {/* (Matches uploaded card layout: Registration, Hub GPS, Addresses,      */}
      {/*  Manage Cards, Returns, Warranty, Language Toggle, Country, Settings) */}
      {/* ===================================================================== */}
      {showCustomerMenu && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setShowCustomerMenu(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#F3F4F6] max-w-sm w-full h-full shadow-2xl overflow-y-auto p-4 sm:p-5 space-y-3.5 relative animate-in slide-in-from-right duration-200"
          >
            {/* Top Drawer Header: Customer Identity, ID, City Hub + Close X */}
            <div className="bg-white rounded-2xl p-4 shadow-2xs space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={BRAND_LOGO_IMAGE}
                    alt="Dashly Super Mall"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-2xl object-contain p-0.5 bg-white border border-amber-400/75 shadow-2xs shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-slate-900 truncate">
                      {customerProfile.isRegistered && customerProfile.termsAccepted
                        ? customerProfile.name
                        : isHindi
                        ? 'नया ग्राहक पंजीकरण'
                        : 'Customer Registration'}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      ID: {customerProfile.isRegistered ? customerProfile.phone || 'CUST-BNS-01' : 'GUEST-USER'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCustomerMenu(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 shrink-0"
                  aria-label="Close Customer Menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Active Hub + 30-50m Express Badge + Registration Button */}
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-slate-900">
                    📍 {activeBranchObj.name.split(' ')[0]} शहर (वर्तमान हब)
                  </span>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                    ⚡ 30-50 मिनट एक्सप्रेस हब
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCustomerMenu(false);
                      setIsRegisterModalOpen(true);
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs transition-colors ${
                      customerProfile.isRegistered && customerProfile.termsAccepted
                        ? 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-100'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {customerProfile.isRegistered && customerProfile.termsAccepted
                      ? isHindi
                        ? 'रजिस्ट्रेशन व गढ़ी कोर्ट नियम देखें'
                        : 'View Registration & Terms'
                      : isHindi
                      ? 'अभी पंजीकरण करें'
                      : 'Register Now'}
                  </button>
                </div>
              </div>
            </div>

            {/* White Card 1: Addresses, Live GPS, Manage Cards, Returns, Warranty, Language, Country */}
            <div className="bg-white rounded-2xl shadow-2xs divide-y divide-slate-100 overflow-hidden text-sm">
              {/* Addresses */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedMenuItem(expandedMenuItem === 'addresses' ? null : 'addresses')
                  }
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3.5 text-slate-800">
                    <MapPin className="w-5 h-5 text-slate-500 shrink-0" />
                    <span className="font-medium">
                      {isHindi ? 'पते (Addresses)' : 'Addresses'}
                    </span>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      expandedMenuItem === 'addresses' ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {expandedMenuItem === 'addresses' && (
                  <div className="px-4 pb-3.5 pl-12 text-xs text-slate-600 space-y-2 bg-slate-50/70">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        स्थायी घर का पता
                      </span>
                      <span className="font-semibold text-slate-800">{customerAddress}</span>
                    </div>
                    <div>
                      गृह नगर: <strong>{customerProfile.homeTown || activeBranchObj.name.split(' ')[0]}</strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Refresh Live GPS (Connected directly to Automatic Anti-Spoof GPS Verification) */}
              <button
                type="button"
                onClick={() => {
                  setShowCustomerMenu(false);
                  detectRealDeviceGps();
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3.5 text-slate-800">
                  <Navigation className="w-5 h-5 text-blue-600 shrink-0" />
                  <div className="text-left">
                    <span className="font-medium block">
                      {isHindi ? 'लाइव GPS सत्यापित / रिफ्रेश करें' : 'Verify / Refresh Live GPS'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {isVerifiedInCircle
                        ? `✅ 15 KM सर्कल के अंदर सत्यापित (${deviceDistToHubKM ?? 0} KM)`
                        : isOutOfCircle
                        ? '🌐 आउट ऑफ सर्कल (>15 KM) · केवल ऑनलाइन पेमेंट'
                        : '🔒 अभी GPS असत्यापित — दोबारा जाँचें'}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {/* Manage Cards / UPI */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedMenuItem(expandedMenuItem === 'cards' ? null : 'cards')
                  }
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3.5 text-slate-800">
                    <CreditCard className="w-5 h-5 text-slate-500 shrink-0" />
                    <span className="font-medium">
                      {isHindi ? 'कार्ड व UPI प्रबंधन (Manage cards)' : 'Manage cards'}
                    </span>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      expandedMenuItem === 'cards' ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {expandedMenuItem === 'cards' && (
                  <div className="px-4 pb-3.5 pl-12 flex items-center gap-2 bg-slate-50/70">
                    {(['UPI', 'CARD', 'COD'] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPreferredPayMethod(method)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                          preferredPayMethod === method
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Returns */}
              <button
                type="button"
                onClick={() => {
                  setShowCustomerMenu(false);
                  const el = document.getElementById('customer-orders-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3.5 text-slate-800">
                  <RotateCcw className="w-5 h-5 text-slate-500 shrink-0" />
                  <span className="font-medium">
                    {isHindi ? 'रिटर्न व ऑर्डर (Returns)' : 'Returns'}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {/* Return By Self @ Warehouse Counter (10 AM - 4 PM, Return Wallet Only) */}
              <button
                type="button"
                onClick={() => openSelfReturnModal()}
                className="w-full px-4 py-3.5 flex items-center justify-between bg-emerald-50/60 hover:bg-emerald-100/70 transition-colors"
              >
                <div className="flex items-center gap-3.5 text-slate-900 min-w-0">
                  <StoreIcon className="w-5 h-5 text-emerald-700 shrink-0" />
                  <div className="text-left min-w-0">
                    <div className="font-bold flex items-center gap-1.5 flex-wrap">
                      <span>{isHindi ? 'रिटर्न बाय सेल्फ (10 AM – 4 PM)' : 'Return By Self (10 AM – 4 PM)'}</span>
                      {selfReturnRequests.filter((sr) => sr.status === 'PendingDropoff').length > 0 && (
                        <span className="px-1.5 py-0.5 text-[10px] font-black bg-amber-400 text-slate-950 rounded-full">
                          {selfReturnRequests.filter((sr) => sr.status === 'PendingDropoff').length} Pass
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-800 block truncate">
                      💰 रिटर्न वॉलेट बैलेंस: ₹{(customerProfile.returnWalletBalance || 0).toFixed(0)} · वेयरहाउस काउंटर
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-emerald-700 shrink-0" />
              </button>

              {/* Warranty Claims */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedMenuItem(expandedMenuItem === 'warranty' ? null : 'warranty')
                  }
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3.5 text-slate-800">
                    <Award className="w-5 h-5 text-slate-500 shrink-0" />
                    <span className="font-medium">
                      {isHindi ? 'वारंटी व क्वालिटी दावा (Warranty)' : 'Warranty claims'}
                    </span>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      expandedMenuItem === 'warranty' ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {expandedMenuItem === 'warranty' && (
                  <div className="px-4 pb-3.5 pl-12 text-[11px] text-slate-600 bg-slate-50/70">
                    7-दिन एस्क्रो सुरक्षा एवं क्वालिटी-चेक्ड उत्पादों पर आसान रिप्लेसमेंट उपलब्ध।
                  </div>
                )}
              </div>

              {/* Language Pill Switch (English | हिंदी) */}
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3.5 text-slate-800">
                  <Languages className="w-5 h-5 text-slate-500 shrink-0" />
                  <span className="font-medium">
                    {isHindi ? 'भाषा (Language)' : 'Language'}
                  </span>
                </div>
                <div className="bg-slate-100 p-1 rounded-full flex items-center text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    className={`px-3 py-1 rounded-full transition-all ${
                      language === 'en'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage('hi')}
                    className={`px-3 py-1 rounded-full transition-all ${
                      language === 'hi'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    हिंदी
                  </button>
                </div>
              </div>

              {/* Country */}
              <div className="px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3.5 text-slate-800">
                  <Globe className="w-5 h-5 text-slate-500 shrink-0" />
                  <span className="font-medium">
                    {isHindi ? 'देश व क्षेत्र (Country)' : 'Country'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900">
                    🇮🇳 भारत (IN)
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </div>
            </div>

            {/* White Card 2: Preferences & Notifications */}
            <div className="bg-white rounded-2xl shadow-2xs divide-y divide-slate-100 overflow-hidden text-sm">
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedMenuItem(expandedMenuItem === 'prefs' ? null : 'prefs')
                  }
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3.5 text-slate-800">
                    <SlidersHorizontal className="w-5 h-5 text-slate-500 shrink-0" />
                    <span className="font-medium">
                      {isHindi ? 'प्राथमिकताएं (Preferences)' : 'Preferences'}
                    </span>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      expandedMenuItem === 'prefs' ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {expandedMenuItem === 'prefs' && (
                  <div className="px-4 pb-3.5 pl-12 space-y-2 text-xs bg-slate-50/70">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>व्हाट्सएप ऑर्डर अपडेट्स</span>
                      <input
                        type="checkbox"
                        checked={whatsappAlertsEnabled}
                        onChange={(e) => setWhatsappAlertsEnabled(e.target.checked)}
                        className="rounded text-emerald-600"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>एक्सप्रेस 30-50m प्राथमिकता</span>
                      <input
                        type="checkbox"
                        checked={expressAlertsEnabled}
                        onChange={(e) => setExpressAlertsEnabled(e.target.checked)}
                        className="rounded text-emerald-600"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedMenuItem(expandedMenuItem === 'notifs' ? null : 'notifs')
                  }
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3.5 text-slate-800">
                    <Bell className="w-5 h-5 text-slate-500 shrink-0" />
                    <span className="font-medium">
                      {isHindi ? 'सूचनाएं (Notifications)' : 'Notifications'}
                    </span>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      expandedMenuItem === 'notifs' ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {expandedMenuItem === 'notifs' && (
                  <div className="px-4 pb-3.5 pl-12 text-[11px] text-slate-600 bg-slate-50/70">
                    {activeBranchObj.name.split(' ')[0]} हब से सभी ऑर्डर OTP व राइडर लोकेशन अलर्ट चालू हैं।
                  </div>
                )}
              </div>
            </div>

            {/* White Card 3: Account Security & Sign Out */}
            <div className="bg-white rounded-2xl shadow-2xs divide-y divide-slate-100 overflow-hidden text-sm">
              <button
                type="button"
                onClick={() => {
                  setShowCustomerMenu(false);
                  setIsRegisterModalOpen(true);
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3.5 text-slate-800">
                  <ShieldCheck className="w-5 h-5 text-slate-500 shrink-0" />
                  <div className="text-left">
                    <span className="font-medium block">
                      {isHindi ? 'खाता सुरक्षा (Account security)' : 'Account security'}
                    </span>
                    <span className="text-[10px] text-emerald-700 font-semibold">
                      गढ़ी कोर्ट (Gadhi Court, Banswara) सुरक्षा स्वीकृत
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {onOpenPrivacyPolicy && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomerMenu(false);
                    onOpenPrivacyPolicy();
                  }}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-emerald-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3.5 text-slate-800">
                    <Lock className="w-5 h-5 text-emerald-700 shrink-0" />
                    <div className="text-left">
                      <span className="font-medium block">
                        {isHindi
                          ? 'गोपनीयता नीति व खाता डिलीट (Privacy & Data)'
                          : 'Privacy Policy & Delete Data'}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Play Store Data Safety · खाता व डेटा हटाने का विकल्प
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setCart({});
                  setShowCustomerMenu(false);
                  setOrderSuccessMessage(
                    isHindi
                      ? 'कार्ट रीसेट हो गया। नए ऑर्डर या पंजीकरण हेतु मेन्यू से चुनें।'
                      : 'Session refreshed. Ready for your next order.'
                  );
                  setTimeout(() => setOrderSuccessMessage(null), 4000);
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-rose-50/60 transition-colors"
              >
                <div className="flex items-center gap-3.5 text-rose-600">
                  <LogOut className="w-5 h-5 shrink-0" />
                  <span className="font-semibold">
                    {isHindi ? 'साइन आउट / नया सत्र (Sign out)' : 'Sign out'}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>

            {/* Bottom Corner Yellow Info Pill */}
            <div className="flex justify-end pt-1 pb-4">
              <button
                type="button"
                onClick={() => {
                  setShowCustomerMenu(false);
                  setIsRegisterModalOpen(true);
                }}
                className="w-11 h-11 rounded-full bg-amber-300 hover:bg-amber-400 text-slate-900 shadow-lg flex items-center justify-center transition-transform active:scale-95"
                title={isHindi ? 'पंजीकरण व सहायता जानकारी' : 'Account & Legal Info'}
              >
                <Info className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SELF-RETURN @ WAREHOUSE COUNTER MODAL (10 AM – 4 PM | RETURN WALLET)   */}
      {/* ===================================================================== */}
      {isSelfReturnModalOpen && (() => {
        const counterLoc =
          WAREHOUSE_COUNTER_LOCATIONS[selectedBranchId] || WAREHOUSE_COUNTER_LOCATIONS.Banswara;
        const nowHour = new Date().getHours();
        const isCounterOpenNow = nowHour >= 10 && nowHour < 16;
        const deliveredOrdersList = orders.filter(
          (o) =>
            o.riderWorkflow.status === 'Delivered' ||
            o.riderWorkflow.status === 'Escrow_Released' ||
            o.riderWorkflow.status === 'Returned'
        );
        const currentSelectedOrder = orders.find((o) => o.orderId === selectedSelfReturnOrderId) || null;
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${counterLoc.lat},${counterLoc.lng}`;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
            onClick={() => setIsSelfReturnModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white max-w-2xl w-full rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
            >
              {/* Modal Top Bar */}
              <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
                    <StoreIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-black tracking-tight truncate">
                      रिटर्न बाय सेल्फ (वेयरहाउस काउंटर ड्रॉप-ऑफ)
                    </h3>
                    <p className="text-[11px] text-emerald-100 font-medium truncate">
                      7-दिन रिटर्न पॉलिसी · काउंटर समय: सुबह 10:00 AM से शाम 4:00 PM
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="px-3 py-1.5 rounded-xl bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-2xs">
                    <Wallet className="w-3.5 h-3.5" />
                    <span>वॉलेट: ₹{(customerProfile.returnWalletBalance || 0).toFixed(0)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSelfReturnModalOpen(false)}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white"
                    aria-label="Close Self-Return Modal"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                {/* 1. Warehouse Counter Address, Timing & Google Maps */}
                <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-black text-slate-900 text-sm flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>{isHindi ? counterLoc.nameHi : counterLoc.nameEn}</span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                        isCounterOpenNow
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : 'bg-amber-100 text-amber-950 border-amber-300'
                      }`}
                    >
                      {isCounterOpenNow
                        ? '🟢 काउंटर अभी खुला है (10 AM - 4 PM)'
                        : '🕒 काउंटर समय: 10:00 AM - 4:00 PM (पास पहले से बुक करें)'}
                    </span>
                  </div>

                  <p className="text-slate-700 font-medium leading-relaxed">
                    📍 {counterLoc.address}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-bold text-amber-900">
                      ⏰ रिटर्न काउंटर समय: {counterLoc.timing} (सुबह 10 से शाम 4)
                    </span>
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5 text-amber-300" />
                      <span>मैप पर रास्ता देखें</span>
                      <ExternalLink className="w-3 h-3 opacity-75" />
                    </a>
                  </div>
                </div>

                {/* 2. Single Locked Refund Banner (Return Wallet ONLY) */}
                <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-black text-emerald-950 text-xs">
                      💰 रिफंड माध्यम: केवल रिटर्न वॉलेट (Dashly Return Wallet — एकमात्र विकल्प)
                    </div>
                    <p className="text-[11px] text-emerald-800 leading-snug">
                      वेयरहाउस काउंटर पर सामान की 3-स्टेप क्वालिटी जांच व आपके 4-अंक PIN सत्यापन के तुरंत बाद 100% रिफंड राशि सीधे आपके रिटर्न वॉलेट में जमा हो जाएगी।
                    </p>
                  </div>
                </div>

                {/* Feedback Alert */}
                {selfReturnFeedback && (
                  <div
                    className={`p-3.5 rounded-2xl border font-bold text-xs flex items-start gap-2 ${
                      selfReturnFeedback.isError
                        ? 'bg-rose-50 border-rose-300 text-rose-900'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    }`}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{selfReturnFeedback.text}</span>
                  </div>
                )}

                {/* 3. Digital QR Pass & 4-Digit PIN Display (when a pass exists/selected) */}
                {displayedSelfReturnPass && (
                  <div className="p-4 rounded-2xl bg-slate-900 text-white border border-amber-400/40 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider font-bold text-amber-300 block">
                          डिजिटल सेल्फ-रिटर्न पास (काउंटर स्कैन हेतु)
                        </span>
                        <div className="text-base font-black font-mono text-white">
                          {displayedSelfReturnPass.selfReturnId}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                          displayedSelfReturnPass.status === 'PendingDropoff'
                            ? 'bg-amber-400 text-slate-950'
                            : displayedSelfReturnPass.status === 'Completed_Restocked'
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-rose-500 text-white'
                        }`}
                      >
                        {displayedSelfReturnPass.status === 'PendingDropoff'
                          ? '⏳ काउंटर ड्रॉप लंबित'
                          : displayedSelfReturnPass.status === 'Completed_Restocked'
                          ? '✅ QC पास · वॉलेट में जमा'
                          : '❌ QC अस्वीकृत'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                      <div className="sm:col-span-5 flex flex-col items-center bg-white rounded-2xl p-3 text-slate-900">
                        {selfReturnQrDataUrl ? (
                          <img
                            src={selfReturnQrDataUrl}
                            alt={`QR ${displayedSelfReturnPass.selfReturnId}`}
                            className="w-36 h-36 object-contain"
                          />
                        ) : (
                          <div className="w-36 h-36 flex items-center justify-center bg-slate-100 rounded-xl text-slate-400">
                            <QrCode className="w-12 h-12" />
                          </div>
                        )}
                        <div className="font-mono text-[11px] font-black text-slate-800 mt-1">
                          बारकोड: {displayedSelfReturnPass.itemBarcode}
                        </div>
                      </div>

                      <div className="sm:col-span-7 space-y-3">
                        <div>
                          <div className="text-sm font-black text-white">
                            {displayedSelfReturnPass.itemName} (×{displayedSelfReturnPass.quantity})
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            ऑर्डर: <span className="font-mono">{displayedSelfReturnPass.orderId}</span> · रिफंड:{' '}
                            <strong className="text-emerald-300">
                              ₹{displayedSelfReturnPass.refundAmount} → रिटर्न वॉलेट
                            </strong>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            कारण: {displayedSelfReturnPass.reason}
                          </div>
                        </div>

                        {displayedSelfReturnPass.status === 'PendingDropoff' && (
                          <div className="p-3 rounded-xl bg-amber-400/15 border border-amber-400/50 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-amber-200">
                                आपका 4-अंक गुप्त PIN:
                              </span>
                              <span className="font-mono text-2xl font-black tracking-[0.25em] bg-amber-300 text-slate-950 px-3 py-0.5 rounded-lg">
                                {displayedSelfReturnPass.secretPin}
                              </span>
                            </div>
                            <p className="text-[10px] text-amber-100 font-semibold">
                              ⚠️ सुरक्षा नियम: काउंटर स्टाफ द्वारा सामान की QC जांच पास होने के बाद ही यह PIN बताएं।
                            </p>
                          </div>
                        )}

                        {displayedSelfReturnPass.status === 'Completed_Restocked' && (
                          <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/50 space-y-1">
                            <div className="font-black text-emerald-300 text-xs">
                              🎉 रिफंड ₹{displayedSelfReturnPass.refundAmount} रिटर्न वॉलेट में जमा हो गया!
                            </div>
                            <div className="text-[11px] text-emerald-100 font-mono">
                              क्रेडिट नोट: {displayedSelfReturnPass.creditNoteNumber} · +1 स्टॉक दर्ज
                            </div>
                          </div>
                        )}

                        {displayedSelfReturnPass.status === 'QC_Rejected' && (
                          <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/50 space-y-1">
                            <div className="font-black text-rose-200 text-xs">
                              ❌ काउंटर पर अस्वीकृत
                            </div>
                            <div className="text-[11px] text-rose-100">
                              कारण: {displayedSelfReturnPass.rejectionReason}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. Select Delivered Order (7-Day Eligibility Check) & Book New Self-Return */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-slate-900 text-xs">
                      नया सेल्फ-रिटर्न पास बनाएं (केवल 7 दिनों के भीतर डिलीवर ऑर्डर)
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">
                      7-दिन नियम लागू
                    </span>
                  </div>

                  {deliveredOrdersList.length === 0 ? (
                    <div className="text-slate-500 py-3 text-center">
                      अभी कोई डिलीवर हो चुका ऑर्डर उपलब्ध नहीं है।
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                      {deliveredOrdersList.map((ord) => {
                        const dt = new Date(ord.riderWorkflow.deliveredAt || ord.createdAt).getTime();
                        const daysOld = Math.max(0, Math.floor((Date.now() - dt) / 86400000));
                        const isExpired = daysOld > 7;
                        const existing = selfReturnRequests.find((sr) => sr.orderId === ord.orderId);
                        const isSelected = selectedSelfReturnOrderId === ord.orderId;

                        return (
                          <button
                            key={ord.orderId}
                            type="button"
                            disabled={isExpired && !existing}
                            onClick={() => {
                              setSelectedSelfReturnOrderId(ord.orderId);
                              setSelectedSelfReturnBarcode(ord.items[0]?.barcode || '');
                              setActiveSelfReturnId(existing ? existing.selfReturnId : null);
                              setSelfReturnFeedback(null);
                            }}
                            className={`w-full p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20'
                                : isExpired && !existing
                                ? 'border-slate-200 bg-slate-100/70 opacity-60 cursor-not-allowed'
                                : 'border-slate-200 bg-white hover:border-emerald-400'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                                <span>{ord.orderId}</span>
                                <span className="text-[10px] font-sans font-bold text-slate-500">
                                  ({daysOld} दिन पहले डिलीवर)
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600 truncate mt-0.5">
                                {ord.items.map((it) => `${it.name} (${it.barcode})`).join(', ')}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="font-black text-slate-900">₹{ord.pricing.totalAmount}</div>
                              {existing ? (
                                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                                  {existing.selfReturnId}
                                </span>
                              ) : isExpired ? (
                                <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                                  🔒 7-दिन समाप्त
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                                  ✅ पात्र
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentSelectedOrder &&
                    !displayedSelfReturnPass &&
                    (Date.now() -
                      new Date(
                        currentSelectedOrder.riderWorkflow.deliveredAt || currentSelectedOrder.createdAt
                      ).getTime()) /
                      86400000 <=
                      7 && (
                      <div className="space-y-3 pt-2 border-t border-slate-200">
                        {currentSelectedOrder.items.length > 1 && (
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              वापस करने वाला आइटम चुनें:
                            </label>
                            <select
                              value={selectedSelfReturnBarcode}
                              onChange={(e) => setSelectedSelfReturnBarcode(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                            >
                              {currentSelectedOrder.items.map((it) => (
                                <option key={it.barcode} value={it.barcode}>
                                  {it.name} ({it.barcode}) — ₹{it.price * it.quantity}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            रिटर्न का कारण:
                          </label>
                          <select
                            value={selectedSelfReturnReason}
                            onChange={(e) => setSelectedSelfReturnReason(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                          >
                            <option value="सामान सही नहीं / साइज या रंग बदलना है">
                              सामान सही नहीं / साइज या रंग बदलना है
                            </option>
                            <option value="पैकेट क्षतिग्रस्त / डिफेक्टिव प्रोडक्ट">
                              पैकेट क्षतिग्रस्त / डिफेक्टिव प्रोडक्ट
                            </option>
                            <option value="गलत आइटम प्राप्त हुआ">गलत आइटम प्राप्त हुआ</option>
                            <option value="आवश्यकता नहीं रही (7-दिन सीलबंद रिटर्न)">
                              आवश्यकता नहीं रही (7-दिन सीलबंद रिटर्न)
                            </option>
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={handleCreateSelfReturnPass}
                          className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors"
                        >
                          <QrCode className="w-4 h-4 text-amber-300" />
                          <span>सेल्फ-रिटर्न QR पास व 4-अंक PIN जनरेट करें (रिफंड → रिटर्न वॉलेट)</span>
                        </button>
                      </div>
                    )}
                </div>

                {/* 5. Quick Switch Existing Self-Return Passes */}
                {selfReturnRequests.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <span className="text-[11px] font-bold text-slate-500">
                      आपके सभी सेल्फ-रिटर्न पास ({selfReturnRequests.length}):
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {selfReturnRequests.map((sr) => (
                        <button
                          key={sr.selfReturnId}
                          type="button"
                          onClick={() => {
                            setActiveSelfReturnId(sr.selfReturnId);
                            setSelectedSelfReturnOrderId(sr.orderId);
                            setSelectedSelfReturnBarcode(sr.itemBarcode);
                            setSelfReturnFeedback(null);
                          }}
                          className={`px-3 py-1.5 rounded-xl border font-mono text-[11px] font-bold transition-colors ${
                            displayedSelfReturnPass?.selfReturnId === sr.selfReturnId
                              ? 'bg-slate-900 text-amber-300 border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {sr.selfReturnId} ({sr.status === 'PendingDropoff' ? `PIN ${sr.secretPin}` : sr.status})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Noon-Style 2-Step Google Maps Location Pin & Address Details Flow */}
      <NoonLocationAddressFlow
        isOpen={isLocationFlowOpen}
        initialStep={locationFlowStep}
        selectedBranchId={selectedBranchId}
        customerProfile={customerProfile}
        isHindi={isHindi}
        onClose={() => {
          setIsLocationFlowOpen(false);
          setPendingCheckoutAfterLocation(false);
        }}
        onSaveAddress={handleSaveNoonAddress}
        onOpenPrivacyPolicy={onOpenPrivacyPolicy}
      />

      {/* Noon-Style Mobile Bottom Navigation Bar (Compact 56px, Mobile Only) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 h-14 px-1 grid grid-cols-4 items-center shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('All');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-slate-700 hover:text-emerald-700 py-1 cursor-pointer"
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-bold leading-none">
            {isHindi ? 'होम' : 'Home'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-slate-700 hover:text-emerald-700 py-1 cursor-pointer"
        >
          <LayoutGrid className="w-5 h-5" />
          <span className="text-[10px] font-bold leading-none">
            {isHindi ? 'कैटलॉग' : 'Categories'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            document
              .getElementById('customer-orders-section')
              ?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-slate-700 hover:text-emerald-700 py-1 relative cursor-pointer"
        >
          <Package className="w-5 h-5" />
          <span className="text-[10px] font-bold leading-none">
            {isHindi ? 'ऑर्डर्स' : 'Orders'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-emerald-700 py-1 relative cursor-pointer"
        >
          <div className="relative">
            <ShoppingCart className="w-5 h-5" />
            {cartItemCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-900 text-white font-mono text-[10px] font-black flex items-center justify-center">
                {cartItemCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-black leading-none">
            {isHindi ? 'कार्ट' : 'Cart'}
          </span>
        </button>
      </nav>
    </div>
  );
};
