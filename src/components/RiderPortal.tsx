import React, { useState, useEffect } from 'react';
import {
  Bike,
  Navigation,
  Barcode,
  KeyRound,
  CheckCircle,
  AlertOctagon,
  ArrowRight,
  ShieldCheck,
  Phone,
  Banknote,
  MapPin,
  MessageSquare,
  Lock,
  Unlock,
  Package,
  Layers,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Boxes,
  Home,
  Check,
  Zap,
  QrCode,
  Receipt,
  X,
  Calendar,
  Bell,
  Clock,
  Menu,
  Power,
  UserCheck,
  ClipboardList,
  Timer,
  Award,
  Filter,
  History,
  CheckCircle2,
  TrendingUp,
  Camera,
  Scan,
  ExternalLink,
  Compass,
  Building2,
  AlertTriangle,
  LogOut,
  Eye,
  EyeOff,
} from 'lucide-react';
import { User, Order, RouteCluster, ReturnPickupOrder, CodHandoverRequest } from '../types';
import {
  MallStore,
  calculateDistanceKM,
  isSandboxPreviewHost,
  formatLockoutDurationHi,
} from '../services/store';
import { DeliveryTimer } from './DeliveryTimer';
import { extractShortCode, maskOrderNumber, maskParcelBarcode } from '../utils/parcelLabel';
import { useLanguage } from '../services/languageContext';

interface RiderPortalProps {
  users: User[];
  orders: Order[];
  selectedBranchId: string;
  onOpenHelpline: () => void;
  onViewInvoice: (order: Order) => void;
}

export const RiderPortal: React.FC<RiderPortalProps> = ({
  users,
  orders,
  selectedBranchId,
  onOpenHelpline,
  onViewInvoice,
}) => {
  const { t, isHindi, toggleLanguage } = useLanguage();
  const storeState = MallStore.getState();

  // Rider App Login Session (Manager creates Rider ID + Password; Rider logs in after scanning Wall QR)
  const RIDER_SESSION_KEY = 'dashly_rider_session_id';
  const [loggedInRiderId, setLoggedInRiderId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(RIDER_SESSION_KEY);
    } catch {
      return null;
    }
  });
  const [loginIdInput, setLoginIdInput] = useState('');
  const [loginPassInput, setLoginPassInput] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const blockedSessionRider = loggedInRiderId
    ? users.find((u) => u.userId === loggedInRiderId && u.role === 'RiderApp' && u.isBlockedByAdmin) || null
    : null;
  const authenticatedRider = loggedInRiderId
    ? users.find((u) => u.userId === loggedInRiderId && u.role === 'RiderApp' && !u.isBlockedByAdmin) || null
    : null;

  // Always resolve a fallback rider object while computing hooks below so React Hook order never changes
  const fallbackUnloggedRider: User = {
    userId: 'UNLOGGED-RIDER',
    name: 'Dashly Rider',
    shopName: '',
    phone: '',
    panNumber: '',
    role: 'RiderApp',
    branchId: selectedBranchId || 'Banswara',
    isGstRegistered: false,
    gstin: '',
    isSelfDeliveryEnabled: false,
    assignedVendorId: '',
    categoryType: 'GeneralCatalog',
    nextAutoBarcodeSeq: 1,
    location: { latitude: 23.8824, longitude: 74.435 },
    closingTime: '22:00',
    isClosed: false,
    isBlockedByAdmin: false,
    escrowHoldBalance: 0,
    availableWalletBalance: 0,
    totalTdsDeducted: 0,
    totalTcsCollected: 0,
    currentCodCashInHand: 0,
    isOnline: false,
    createdAt: new Date(0).toISOString(),
  };
  const activeRider =
    authenticatedRider ||
    users.find((u) => u.userId === 'RID-001') ||
    users.find((u) => u.role === 'RiderApp') ||
    fallbackUnloggedRider;
  const branchConfig = MallStore.getBranchSetting(activeRider.branchId || selectedBranchId);
  const tripState = MallStore.getRiderTripState(activeRider.userId);

  const [riderLockStatus, setRiderLockStatus] = useState(() =>
    MallStore.getAuthLockoutStatus('rider')
  );

  useEffect(() => {
    if (authenticatedRider) return;
    setRiderLockStatus(MallStore.getAuthLockoutStatus('rider'));
    const timer = window.setInterval(() => {
      const next = MallStore.getAuthLockoutStatus('rider');
      setRiderLockStatus(next);
      if (!next.isLocked) {
        setLoginError((prev) => (prev && prev.includes('सुरक्षा लॉक सक्रिय') ? null : prev));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [authenticatedRider]);

  const handleRiderLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = MallStore.authenticateRider(loginIdInput, loginPassInput);
    setRiderLockStatus(MallStore.getAuthLockoutStatus('rider'));
    if (!res.success || !res.rider) {
      setLoginError(res.error || 'लॉगिन असफल रहा। कृपया सही Rider ID व पासवर्ड डालें।');
      return;
    }
    try {
      localStorage.setItem(RIDER_SESSION_KEY, res.rider.userId);
    } catch {
      // Ignore storage quota errors
    }
    setLoggedInRiderId(res.rider.userId);
    setLoginPassInput('');
    setLoginError(null);
  };

  const handleRiderLogout = () => {
    try {
      localStorage.removeItem(RIDER_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    setLoggedInRiderId(null);
    setLoginIdInput('');
    setLoginPassInput('');
    setLoginError(null);
    setShowMenuDrawer(false);
  };

  // States
  const [selectedBinB, setSelectedBinB] = useState<string>('B2');
  const [pickupScannedBarcodes, setPickupScannedBarcodes] = useState<Record<string, boolean>>({});
  const [doorstepBarcodeInput, setDoorstepBarcodeInput] = useState('');
  const [doorstepScanned, setDoorstepScanned] = useState<Record<string, boolean>>({});
  const [otpInput, setOtpInput] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [feedbackType, setFeedbackType] = useState<'success' | 'error'>('success');
  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [currentHandover, setCurrentHandover] = useState<CodHandoverRequest | null>(null);
  const [selectedStopOrderId, setSelectedStopOrderId] = useState<string | null>(null);

  // USER SPEC: Camera & Laser Scanner States (Supervisor Check-in, Table B, Barcode)
  const [showCheckInScanner, setShowCheckInScanner] = useState(false);
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [scannerMode, setScannerMode] = useState<'supervisor_checkin' | 'tableB_qr' | 'parcel_barcode'>('supervisor_checkin');
  const [activeScanTargetOrder, setActiveScanTargetOrder] = useState<Order | null>(null);
  const [tableBAssignment, setTableBAssignment] = useState<{
    bin: string;
    routeArea: string;
    clusterId: string;
    parcelCount: number;
  } | null>(null);

  // Web Audio Synth for Scanner Chime / Beep (Muted permanently per user preference)
  const playScannerBeep = (type: 'beep' | 'success' | 'alert' = 'beep') => {
    void type;
    return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (type === 'beep') {
        osc.frequency.setValueAtTime(1800, ctx.currentTime);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
        osc.start();
        osc.stop(ctx.currentTime + 0.12);
      } else if (type === 'success') {
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(1320, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } else if (type === 'alert') {
        osc.frequency.setValueAtTime(320, ctx.currentTime);
        osc.frequency.setValueAtTime(220, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      }
    } catch {
      // Audio context unsupported or blocked
    }
  };

  // Dashly Express Rider UI & Workflow states
  const [isOnline, setIsOnline] = useState(activeRider.isOnline ?? true);
  const [remainingDutyLabel, setRemainingDutyLabel] = useState<string>('12h 00m');
  const [showMenuProfileDetails, setShowMenuProfileDetails] = useState(false);
  const [showMenuCashOptions, setShowMenuCashOptions] = useState(false);

  // Periodic & exact 12-hour auto check-out check + countdown updater
  useEffect(() => {
    const syncAndCheckExpiry = () => {
      const { expiredCount } = MallStore.autoExpireRiderDuties();
      const latestRider = MallStore.getState().users.find((u) => u.userId === activeRider.userId);
      const currentOnline = latestRider ? Boolean(latestRider.isOnline) : false;

      if (expiredCount > 0 || (isOnline && !currentOnline && !latestRider?.dutyExpiresAt)) {
        setIsOnline(false);
        if (expiredCount > 0) {
          setActionFeedback('⚠️ चेक-इन के 12 घंटे पूरे होने पर आपकी ड्यूटी ऑटोमैटिक ऑफ हो गई है।');
          setFeedbackType('error');
        }
      } else {
        setIsOnline(currentOnline);
      }

      if (currentOnline) {
        const expIso = latestRider?.dutyExpiresAt;
        const checkedIso = latestRider?.dutyCheckedInAt;
        const expiryMs = expIso
          ? new Date(expIso).getTime()
          : checkedIso
          ? new Date(checkedIso).getTime() + 12 * 60 * 60 * 1000
          : Date.now() + 12 * 60 * 60 * 1000;
        const diffMs = Math.max(0, expiryMs - Date.now());
        if (diffMs === 0) {
          MallStore.autoExpireRiderDuties();
          setIsOnline(false);
          setRemainingDutyLabel('00h 00m');
        } else {
          const hrs = Math.floor(diffMs / 3600000);
          const mins = Math.floor((diffMs % 3600000) / 60000);
          setRemainingDutyLabel(`${hrs}h ${String(mins).padStart(2, '0')}m`);
        }
      }
    };

    syncAndCheckExpiry();
    const timer = setInterval(syncAndCheckExpiry, 5000);
    return () => clearInterval(timer);
  }, [activeRider.userId, isOnline]);

  // Handle Supervisor Check-in QR scan (Strict ±30 min window & 12h expiry)
  const handleScanSupervisorDutyQr = (simulatedMinutes?: number) => {
    const res = MallStore.checkInRiderAtSupervisorTerminal({
      riderId: activeRider.userId,
      terminalBranchId: selectedBranchId,
      supervisorId: 'STAFF-BANS-SUP-01',
      supervisorName: 'गोपाल जोशी (सुपरवाइज़र)',
      simulatedCurrentMinutes: simulatedMinutes,
    });

    if (res.success) {
      setIsOnline(true);
      setShowCheckInScanner(false);
      setShowCameraScanner(false);
      playScannerBeep('success');
      setActionFeedback(
        `🎉 चेक-इन स्वीकृत! आपकी 12 घंटे की शिफ्ट शुरू हुई। (समय: ${res.actualTimeFormatted || '08:05 AM'} · 12 घंटे बाद ऑटो चेक-आउट)`
      );
      setFeedbackType('success');
    } else {
      playScannerBeep('alert');
      setActionFeedback(res.error || 'ड्यूटी चेक-इन अस्वीकृत');
      setFeedbackType('error');
    }
    setTimeout(() => setActionFeedback(null), 8000);
  };
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showMenuDrawer, setShowMenuDrawer] = useState(false);
  const [codCollectOrder, setCodCollectOrder] = useState<Order | null>(null);
  // Delivery History & Duty Hours (Feature 2 - strictly orders, right-time performance, working hours, NO earnings / ₹)
  const [riderViewMode, setRiderViewMode] = useState<'live_trip' | 'order_history'>('live_trip');
  const [historyDateFilter, setHistoryDateFilter] = useState<'TODAY' | 'YESTERDAY' | 'LAST_15' | 'CYCLE_20_TO_20' | 'ALL'>('TODAY');

  // Billing cycle: 20th to 20th (User Rule: "20 तारीख से 20 तारीख उसका काउंटिंग होगा")
  const billingCycleInfo = React.useMemo(() => {
    const now = new Date();
    const day = now.getDate();
    let startMonth = now.getMonth();
    let startYear = now.getFullYear();
    let endMonth = now.getMonth();
    let endYear = now.getFullYear();

    if (day >= 20) {
      endMonth = (startMonth + 1) % 12;
      if (endMonth === 0) endYear = startYear + 1;
    } else {
      startMonth = (startMonth - 1 + 12) % 12;
      if (startMonth === 11) startYear = now.getFullYear() - 1;
    }

    const startDate = new Date(startYear, startMonth, 20, 0, 0, 0);
    const endDate = new Date(endYear, endMonth, 20, 23, 59, 59);

    const monthNamesHi = ['जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
    const label = `20 ${monthNamesHi[startMonth]} से 20 ${monthNamesHi[endMonth]}`;

    return { startDate, endDate, label };
  }, []);

  // Comprehensive historical delivery log for active rider
  const allHistoricalDeliveries = React.useMemo(() => {
    const now = Date.now();
    const DAY = 86400000;
    const MIN = 60000;

    // Dynamically include any orders from store that were delivered by RID-001 or this rider
    const deliveredFromStore = orders
      .filter((o) => (o.riderId === activeRider.userId || o.riderWorkflow.isOtpVerified) && o.riderWorkflow.status === 'Delivered')
      .map((o) => ({
        id: `HIST-${o.orderId}`,
        orderId: o.orderId,
        barcode: o.riderWorkflow.parcelBarcode || o.orderId,
        customerName: o.customer.name,
        area: o.customer.address.split(',')[1]?.trim() || o.customer.address.slice(0, 25),
        timestamp: o.riderWorkflow.deliveredAt || o.createdAt,
        rideDurationMinutes: 19,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      }));

    // Seeded historical delivery entries
    const seededLog = [
      // Today (4 deliveries)
      {
        id: 'HIST-TD-01',
        orderId: 'ORD-1730000091',
        barcode: 'PHB8921004703S',
        customerName: 'सुनील व्यास (Sunil Vyas)',
        area: 'Custom Colony, Banswara',
        timestamp: new Date(now - 35 * MIN).toISOString(),
        rideDurationMinutes: 18,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-TD-02',
        orderId: 'ORD-1730000092',
        barcode: 'PHB4420119283S',
        customerName: 'पूजा पाटीदार (Pooja Patidar)',
        area: 'Nai Abadi, Banswara',
        timestamp: new Date(now - 110 * MIN).toISOString(),
        rideDurationMinutes: 24,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-TD-03',
        orderId: 'RET-1730000010',
        barcode: 'RET-PCK-0019',
        customerName: 'नवीन जोशी (Naveen Joshi)',
        area: 'Rathore Colony, Banswara',
        timestamp: new Date(now - 190 * MIN).toISOString(),
        rideDurationMinutes: 21,
        isRightTime: true,
        type: 'RETURN_PICKUP' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-TD-04',
        orderId: 'ORD-1730000094',
        barcode: 'PHB9901234412S',
        customerName: 'दिलीप शर्मा (Dilip Sharma)',
        area: 'Mohan Colony, Banswara',
        timestamp: new Date(now - 280 * MIN).toISOString(),
        rideDurationMinutes: 34,
        isRightTime: false, // >30m
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },

      // Yesterday (5 deliveries)
      {
        id: 'HIST-YD-01',
        orderId: 'ORD-1730000081',
        barcode: 'PHB2290114421S',
        customerName: 'रोहित मेहता (Rohit Mehta)',
        area: 'Civil Lines, Banswara',
        timestamp: new Date(now - 1 * DAY - 120 * MIN).toISOString(),
        rideDurationMinutes: 16,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-YD-02',
        orderId: 'ORD-1730000082',
        barcode: 'PHB7721009943S',
        customerName: 'किरण वैष्णव (Kiran Vaishnav)',
        area: 'Housing Board, Banswara',
        timestamp: new Date(now - 1 * DAY - 210 * MIN).toISOString(),
        rideDurationMinutes: 22,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-YD-03',
        orderId: 'ORD-1730000083',
        barcode: 'PHB6612998812S',
        customerName: 'चेतन पंचाल (Chetan Panchal)',
        area: 'Khandu Colony, Banswara',
        timestamp: new Date(now - 1 * DAY - 310 * MIN).toISOString(),
        rideDurationMinutes: 25,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-YD-04',
        orderId: 'RET-1730000008',
        barcode: 'RET-PCK-0017',
        customerName: 'अमित त्रिवेदी (Amit Trivedi)',
        area: 'College Road, Banswara',
        timestamp: new Date(now - 1 * DAY - 410 * MIN).toISOString(),
        rideDurationMinutes: 19,
        isRightTime: true,
        type: 'RETURN_PICKUP' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-YD-05',
        orderId: 'ORD-1730000085',
        barcode: 'PHB1129003388S',
        customerName: 'सुरेश डामोर (Suresh Damor)',
        area: 'Ratlam Road, Banswara',
        timestamp: new Date(now - 1 * DAY - 490 * MIN).toISOString(),
        rideDurationMinutes: 28,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },

      // Past 3 to 15 Days
      {
        id: 'HIST-P15-01',
        orderId: 'ORD-1730000071',
        barcode: 'PHB3321990021S',
        customerName: 'भरत जैन (Bharat Jain)',
        area: 'Custom Colony, Banswara',
        timestamp: new Date(now - 3 * DAY).toISOString(),
        rideDurationMinutes: 20,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-P15-02',
        orderId: 'ORD-1730000072',
        barcode: 'PHB5512009943S',
        customerName: 'महेन्द्र खराड़ी (Mahendra Kharadi)',
        area: 'Nai Abadi, Banswara',
        timestamp: new Date(now - 5 * DAY).toISOString(),
        rideDurationMinutes: 23,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-P15-03',
        orderId: 'ORD-1730000073',
        barcode: 'PHB9900112233S',
        customerName: 'पंकज कलाल (Pankaj Kalal)',
        area: 'Mohan Colony, Banswara',
        timestamp: new Date(now - 7 * DAY).toISOString(),
        rideDurationMinutes: 26,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-P15-04',
        orderId: 'RET-1730000005',
        barcode: 'RET-PCK-0012',
        customerName: 'राजकुमारी सोलंकी (Rajkumari Solanki)',
        area: 'Civil Lines, Banswara',
        timestamp: new Date(now - 10 * DAY).toISOString(),
        rideDurationMinutes: 17,
        isRightTime: true,
        type: 'RETURN_PICKUP' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-P15-05',
        orderId: 'ORD-1730000075',
        barcode: 'PHB4412993344S',
        customerName: 'जिग्नेश नागर (Jignesh Nagar)',
        area: 'Housing Board, Banswara',
        timestamp: new Date(now - 13 * DAY).toISOString(),
        rideDurationMinutes: 22,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },

      // Past 16 to 25 Days (inside or around 20-to-20 billing cycle)
      {
        id: 'HIST-CYC-01',
        orderId: 'ORD-1730000061',
        barcode: 'PHB8899112244S',
        customerName: 'विक्रम गरासिया (Vikram Garasiya)',
        area: 'Khandu Colony, Banswara',
        timestamp: new Date(now - 17 * DAY).toISOString(),
        rideDurationMinutes: 21,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-CYC-02',
        orderId: 'ORD-1730000062',
        barcode: 'PHB3344556677S',
        customerName: 'कमलेश मीणा (Kamlesh Meena)',
        area: 'Rathore Colony, Banswara',
        timestamp: new Date(now - 19 * DAY).toISOString(),
        rideDurationMinutes: 25,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-CYC-03',
        orderId: 'ORD-1730000063',
        barcode: 'PHB1122334455S',
        customerName: 'नरेश पाटीदार (Naresh Patidar)',
        area: 'College Road, Banswara',
        timestamp: new Date(now - 22 * DAY).toISOString(),
        rideDurationMinutes: 19,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-CYC-04',
        orderId: 'RET-1730000003',
        barcode: 'RET-PCK-0008',
        customerName: 'संजय भाटिया (Sanjay Bhatia)',
        area: 'Mohan Colony, Banswara',
        timestamp: new Date(now - 25 * DAY).toISOString(),
        rideDurationMinutes: 18,
        isRightTime: true,
        type: 'RETURN_PICKUP' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-CYC-05',
        orderId: 'ORD-1730000065',
        barcode: 'PHB6677889900S',
        customerName: 'गोविंद यादव (Govind Yadav)',
        area: 'Ratlam Road, Banswara',
        timestamp: new Date(now - 29 * DAY).toISOString(),
        rideDurationMinutes: 33,
        isRightTime: false,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
      {
        id: 'HIST-CYC-06',
        orderId: 'ORD-1730000066',
        barcode: 'PHB9988776655S',
        customerName: 'मनीष चौबीसा (Manish Chaubisa)',
        area: 'Civil Lines, Banswara',
        timestamp: new Date(now - 34 * DAY).toISOString(),
        rideDurationMinutes: 20,
        isRightTime: true,
        type: 'DELIVERY' as const,
        isOtpVerified: true,
      },
    ];

    // Deduplicate by orderId
    const seen = new Set<string>();
    const combined = [...deliveredFromStore, ...seededLog].filter((item) => {
      if (seen.has(item.orderId)) return false;
      seen.add(item.orderId);
      return true;
    });

    return combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [orders, activeRider.userId]);

  // Filtered deliveries according to selected tab
  const filteredHistoricalDeliveries = React.useMemo(() => {
    const now = new Date();
    const todayStr = now.toDateString();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();

    return allHistoricalDeliveries.filter((item) => {
      const itemDate = new Date(item.timestamp);
      if (historyDateFilter === 'TODAY') {
        return itemDate.toDateString() === todayStr;
      }
      if (historyDateFilter === 'YESTERDAY') {
        return itemDate.toDateString() === yesterdayStr;
      }
      if (historyDateFilter === 'LAST_15') {
        const diffMs = now.getTime() - itemDate.getTime();
        const diffDays = diffMs / (1000 * 60 * 60 * 24);
        return diffDays >= 0 && diffDays <= 15;
      }
      if (historyDateFilter === 'CYCLE_20_TO_20') {
        return itemDate >= billingCycleInfo.startDate && itemDate <= billingCycleInfo.endDate;
      }
      return true; // ALL
    });
  }, [allHistoricalDeliveries, historyDateFilter, billingCycleInfo]);

  // Metrics calculation (NO rupees / ₹ - strictly order counts, right-time %, and riding/duty hours)
  const historyMetrics = React.useMemo(() => {
    const totalCount = filteredHistoricalDeliveries.length;
    const rightTimeCount = filteredHistoricalDeliveries.filter((i) => i.isRightTime).length;
    const onTimePercent = totalCount > 0 ? Math.round((rightTimeCount / totalCount) * 100) : 0;
    const totalMinutes = filteredHistoricalDeliveries.reduce((acc, curr) => acc + curr.rideDurationMinutes, 0);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const returnsCount = filteredHistoricalDeliveries.filter((i) => i.type === 'RETURN_PICKUP').length;

    return {
      totalCount,
      rightTimeCount,
      onTimePercent,
      hours,
      mins,
      returnsCount,
    };
  }, [filteredHistoricalDeliveries]);

  // COD Limit
  const codLimit = branchConfig.maxCodCashLimitPerRider || 1000;
  const isCodLimitExceeded = activeRider.currentCodCashInHand >= codLimit;

  // Active Cluster & Cluster Orders (Up to 3 orders max: A, B, C)
  const currentCluster =
    storeState.routeClusters.find((c) => c.clusterId === tripState.activeClusterId) ||
    storeState.routeClusters.find((c) => c.tableBBin === selectedBinB) ||
    storeState.routeClusters[0];

  const clusterOrders: Order[] = currentCluster
    ? currentCluster.orderIds
        .map((id) => orders.find((o) => o.orderId === id))
        .filter((o): o is Order => Boolean(o))
        .sort((a, b) => (a.routeSequenceIndex || 1) - (b.routeSequenceIndex || 1))
    : [];

  // Dynamic Return Parcel Letter based on number of delivery orders (Point 3)
  // 1 delivery order -> Return Parcel B
  // 2 delivery orders -> Return Parcel C
  // 3 delivery orders -> Return Parcel D
  const deliveryCount = clusterOrders.length;
  const returnLetter = deliveryCount === 1 ? 'B' : deliveryCount === 2 ? 'C' : 'D';

  // Auto-attached route returns for this cluster (up to 2, unlocked after deliveries complete)
  const clusterAttachedReturns: ReturnPickupOrder[] = storeState.returnOrders.filter(
    (r) =>
      r.status !== 'DepositedAtHub' &&
      ((currentCluster &&
        (r.clusterId === currentCluster.clusterId ||
          currentCluster.attachedReturnIds?.includes(r.returnId))) ||
        (r.assignedRiderId === activeRider.userId && r.isPriorityStandalone))
  );
  const standalonePriorityReturns: ReturnPickupOrder[] = storeState.returnOrders.filter(
    (r) =>
      r.assignedRiderId === activeRider.userId &&
      r.isPriorityStandalone &&
      r.status === 'AssignedToRider'
  );
  const activeReturn = clusterAttachedReturns[0];

  // In-transit deliveries remaining
  const remainingDeliveries = clusterOrders.filter(
    (o) => o.riderWorkflow.status !== 'Delivered'
  );

  // Active current delivery stop
  const currentOrder = remainingDeliveries[0] || null;
  const isAllDeliveriesComplete = clusterOrders.length > 0 && remainingDeliveries.length === 0;

  // Is current order Order C (last delivery order in cluster)?
  const isOrderC = currentOrder && currentOrder.routeSequenceIndex === clusterOrders.length;

  // Handle Table B Kiosk QR Code Scan (User Requirement 2)
  const handleScanTableBQr = (bin: string) => {
    const formattedBin = bin.toUpperCase();
    setSelectedBinB(formattedBin);
    const targetCluster =
      storeState.routeClusters.find((c) => c.tableBBin.toUpperCase() === formattedBin) ||
      storeState.routeClusters[0];
    const pCount = targetCluster ? targetCluster.orderIds.length : 3;
    const rArea = targetCluster?.routeAreaName || 'कॉलेज रोड व सिविल लाइन्स रूट';

    setTableBAssignment({
      bin: formattedBin,
      routeArea: rArea,
      clusterId: targetCluster?.clusterId || `CLU-${formattedBin}`,
      parcelCount: pCount,
    });

    // Reset pickup barcodes to empty for fresh 1-by-1 verification
    setPickupScannedBarcodes({});
    setShowCameraScanner(false);
    playScannerBeep('success');
    setActionFeedback(
      `🎯 टेबल-B असाइनमेंट प्राप्त: बॉक्स ${formattedBin} में आपके ${pCount} पार्सल रखे हैं! कृपया बॉक्स ${formattedBin} पर जाएं और 1-बाय-1 स्कैन करें।`
    );
    setFeedbackType('success');
    setTimeout(() => setActionFeedback(null), 6000);
  };

  // Handle Hub Table B Pickup Verification (1-by-1 parcel scan)
  const handleVerifyPickupBarcode = (parcelBarcode: string) => {
    setPickupScannedBarcodes((prev) => ({
      ...prev,
      [parcelBarcode]: true,
    }));
    playScannerBeep('beep');
    setActionFeedback(`✅ पार्सल ${parcelBarcode} डिलीवरी बैग में लोड हुआ!`);
    setFeedbackType('success');
    setTimeout(() => setActionFeedback(null), 3000);
  };

  // Start Trip
  const handleStartTrip = () => {
    if (!currentCluster) return;
    MallStore.riderConfirmPickupCluster(currentCluster.clusterId, activeRider.userId);
    MallStore.riderStartTrip(activeRider.userId);
    setActionFeedback('ट्रिप शुरू हो चुकी है! स्टॉप 1 (ऑर्डर A) की ओर प्रस्थान करें।');
    setFeedbackType('success');
    setTimeout(() => setActionFeedback(null), 4000);
  };

  // Doorstep Barcode Scan
  const handleDoorstepScan = (order: Order, barcodeValue?: string) => {
    const val = barcodeValue || doorstepBarcodeInput;
    if (!val.trim()) {
      setActionFeedback('कृपया पार्सल पर लगा बारकोड स्कैन करें।');
      setFeedbackType('error');
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }
    const res = MallStore.riderScanMasterBarcodeAtDoor(order.orderId, val.trim());
    if (res.success) {
      setDoorstepScanned((prev) => ({ ...prev, [order.orderId]: true }));
      setDoorstepBarcodeInput('');
      setActionFeedback(`✅ सही पार्सल! ग्राहक ${res.customerName} का संपर्क अनलॉक हुआ।`);
      setFeedbackType('success');
      setTimeout(() => setActionFeedback(null), 4000);
    } else {
      setActionFeedback(res.error || 'बारकोड मेल नहीं खाता!');
      setFeedbackType('error');
    }
  };

  // Delivery OTP Verification
  const handleVerifyOtp = (order: Order) => {
    if (!otpInput.trim()) {
      alert('कृपया ग्राहक से 4-अंकों का डिलीवरी ओटीपी पूछें।');
      return;
    }
    const res = MallStore.riderVerifyDeliveryOtp(order.orderId, activeRider.userId, otpInput.trim());
    if (res.success) {
      setOtpInput('');
      setSelectedStopOrderId(null);
      playScannerBeep('success');
      if (res.isTripComplete) {
        setActionFeedback(`ऑर्डर डिलीवर हुआ! सभी ग्राहक डिलीवरी पूरी हुईं — अब रिटर्न पिकअप अनलॉक है।`);
      } else {
        setActionFeedback(`ऑर्डर डिलीवर हुआ! अगला स्टॉप अनलॉक हो गया है।`);
      }
      setFeedbackType('success');
      setTimeout(() => setActionFeedback(null), 5000);
    } else {
      setActionFeedback(res.error || 'गलत ओटीपी!');
      setFeedbackType('error');
    }
  };

  // Dashly Express Swipe to Deliver handler
  const handleInitiateSwipeDeliver = (order: Order) => {
    if (order.payment.method === 'COD') {
      // Open Dashly COD Collection Screen
      setCodCollectOrder(order);
    } else {
      // Paid Online: require valid order OTP (never fall back to hardcoded demo OTP)
      const otp = order.riderWorkflow.deliveryOtp;
      if (!otp || otp.length < 4) {
        setActionFeedback('इस ऑर्डर का मान्य डिलीवरी OTP उपलब्ध नहीं है। कृपया सुपरवाइज़र से संपर्क करें।');
        setFeedbackType('error');
        return;
      }
      handleVerifyOtpDirect(order, otp);
    }
  };

  const handleVerifyOtpDirect = (order: Order, otpToUse: string) => {
    const res = MallStore.riderVerifyDeliveryOtp(order.orderId, activeRider.userId, otpToUse);
    if (res.success) {
      setCodCollectOrder(null);
      setOtpInput('');
      setSelectedStopOrderId(null);
      playScannerBeep('success');
      if (res.isTripComplete) {
        setActionFeedback(`ऑर्डर डिलीवर हुआ! सभी ग्राहक डिलीवरी पूरी हुईं — अब रिटर्न पिकअप अनलॉक है।`);
      } else {
        setActionFeedback(`ऑर्डर डिलीवर हुआ! अगला स्टॉप अनलॉक हो गया है।`);
      }
      setFeedbackType('success');
      setTimeout(() => setActionFeedback(null), 5000);
    } else {
      setActionFeedback(res.error || 'सत्यापन विफल!');
      setFeedbackType('error');
    }
  };

  // Complete Return Pickup
  const handleCompleteReturn = (returnId: string) => {
    const res = MallStore.riderCompleteReturnPickup(returnId);
    if (res.success) {
      setActionFeedback(`✅ रिटर्न पार्सल ${returnLetter} पिकअप संपन्न! अब वेयरहाउस/हब पर सुपरवाइजर को जमा कराएं ताकि बारकोड स्कैन होकर तुरंत स्टॉक में दर्ज हो सके।`);
      setFeedbackType('success');
      setTimeout(() => setActionFeedback(null), 5000);
    }
  };

  // Cash Handover with Anti-Fraud Two-Way Handshake
  const handleInitiateCashHandover = () => {
    const res = MallStore.initiateRiderCodHandover(activeRider.userId);
    if (res.success && res.handover) {
      setCurrentHandover(res.handover);
      setShowHandoverModal(true);
      setActionFeedback(`सुरक्षा पिन [${res.handover.handoverOtp}] तैयार है। इसे शाखा प्रबंधक को बताएं।`);
      setFeedbackType('success');
    } else {
      setActionFeedback(res.error || 'हैंडओवर प्रक्रिया शुरू नहीं हो सकी।');
      setFeedbackType('error');
    }
  };

  const scannedPickupCount = clusterOrders.filter(
    (ord) => pickupScannedBarcodes[ord.riderWorkflow.parcelBarcode]
  ).length;
  const allPickupScanned =
    clusterOrders.length > 0 && scannedPickupCount === clusterOrders.length;

  const activeDetailOrder = selectedStopOrderId
    ? clusterOrders.find((o) => o.orderId === selectedStopOrderId) || null
    : null;
  const isDetailOrderC =
    activeDetailOrder && activeDetailOrder.routeSequenceIndex === clusterOrders.length;

  const branchHubName =
    (activeRider.branchId || selectedBranchId) === 'SAGWARA'
      ? 'सगवाड़ा हब'
      : (activeRider.branchId || selectedBranchId) === 'DUNGARPUR'
      ? 'डूंगरपुर हब'
      : 'बांसवाड़ा';

  const showSandboxPreviewHint = isSandboxPreviewHost();

  // RIDER LOGIN GATE — Opens after scanning Supervisor Wall QR Poster
  if (!authenticatedRider) {
    return (
      <div className="min-h-[84vh] flex items-center justify-center px-4 py-8 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
          {/* Top Brand Banner */}
          <div className="bg-slate-900 text-white px-6 pt-7 pb-6 text-center relative overflow-hidden">
            <button
              type="button"
              data-no-translate="true"
              onClick={toggleLanguage}
              className="absolute top-4 right-4 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-amber-300 text-xs font-black transition-colors cursor-pointer"
              title={isHindi ? 'Switch to English' : 'हिंदी में बदलें'}
            >
              {isHindi ? 'ENG' : 'हिंदी'}
            </button>
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg mb-3">
              <Bike className="w-9 h-9" />
            </div>
            <h1 className="text-2xl font-black tracking-tight">DASHLY RIDER APP</h1>
            <p className="text-xs font-semibold text-amber-300 mt-1">
              डैशली सुपर मॉल · राइडर डिलीवरी पार्टनर लॉगिन
            </p>
          </div>

          <form onSubmit={handleRiderLogin} className="p-6 space-y-4">
            {blockedSessionRider && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>
                  आपकी राइडर ID ({blockedSessionRider.userId}) ब्रांच मैनेजर द्वारा ब्लॉक कर दी गई है। कृपया मैनेजर से संपर्क करें।
                </span>
              </div>
            )}

            {riderLockStatus.isLocked && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-black">🔒 राइडर लॉगिन 5 मिनट के लिए लॉक है</div>
                  <div>
                    लगातार 5 गलत प्रयासों के कारण सुरक्षा लॉक सक्रिय है। कृपया{' '}
                    <strong className="font-mono text-rose-700">
                      {formatLockoutDurationHi(riderLockStatus.remainingSeconds)}
                    </strong>{' '}
                    बाद पुनः प्रयास करें।
                  </div>
                </div>
              </div>
            )}

            {loginError && !riderLockStatus.isLocked && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                राइडर आईडी (Rider ID) या मोबाइल नंबर
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={loginIdInput}
                  onChange={(e) => setLoginIdInput(e.target.value)}
                  placeholder="जैसे: RID-001 या 98290..."
                  autoComplete="username"
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 outline-none text-sm font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                पासवर्ड (Password)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showLoginPass ? 'text' : 'password'}
                  value={loginPassInput}
                  onChange={(e) => setLoginPassInput(e.target.value)}
                  placeholder="मैनेजर द्वारा दिया गया पासवर्ड डालें"
                  autoComplete="current-password"
                  required
                  className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 outline-none text-sm font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  aria-label={showLoginPass ? 'पासवर्ड छुपाएं' : 'पासवर्ड देखें'}
                >
                  {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!riderLockStatus.isLocked && riderLockStatus.failedAttempts > 0 && (
              <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 flex items-center justify-between">
                <span>5 गलत प्रयासों पर 5 मिनट ऑटो-लॉक</span>
                <span className="font-black">बचे प्रयास: {riderLockStatus.remainingAttempts}/5</span>
              </div>
            )}

            <button
              type="submit"
              disabled={riderLockStatus.isLocked}
              className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 disabled:cursor-not-allowed active:scale-[0.99] text-amber-400 disabled:text-white font-black text-sm tracking-wide shadow-lg transition-all flex items-center justify-center gap-2"
            >
              {riderLockStatus.isLocked ? (
                <>
                  <Clock className="w-5 h-5" />
                  <span>लॉगिन लॉक · {formatLockoutDurationHi(riderLockStatus.remainingSeconds)} शेष</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5" />
                  <span>राइडर ऐप लॉगिन करें</span>
                </>
              )}
            </button>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1.5 leading-relaxed">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>नए राइडर कैसे जुड़ें?</span>
              </div>
              <p>
                1. अपना आधार, लाइसेंस व बाइक नंबर <strong>ब्रांच मैनेजर</strong> को दें — वे आपकी <strong>Rider ID</strong> व <strong>पासवर्ड</strong> बनाएंगे।
              </p>
              <p>
                2. लॉगिन के बाद रोज़ ड्यूटी शुरू करने के लिए <strong>सुपरवाइज़र का QR कोड</strong> स्कैन करें।
              </p>
            </div>

            {showSandboxPreviewHint && (
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>प्रीव्यू टेस्टिंग लॉगिन:</span>
                <button
                  type="button"
                  onClick={() => {
                    setLoginIdInput('RID-001');
                    setLoginPassInput('rider123');
                    setLoginError(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold transition-colors"
                >
                  RID-001 भरें
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        riderViewMode === 'live_trip'
          ? 'max-w-lg mx-auto px-0 sm:px-4 py-0 sm:py-4 animate-in fade-in duration-200'
          : 'max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8 animate-in fade-in duration-200'
      }
    >
      {riderViewMode === 'live_trip' ? (
        <div className="relative bg-[#ECEBE4] sm:rounded-[2rem] overflow-hidden shadow-2xl border border-slate-200 min-h-[82vh] flex flex-col justify-between">
          {/* LIVE DISTRICT HUB MAP CANVAS */}
          <div className="relative flex-1 min-h-[300px] sm:min-h-[340px] w-full overflow-hidden select-none bg-[#EAE8DF]">
            {/* Map SVG Street & District Grid (Banswara / Sagwara / Dungarpur) */}
            <svg
              viewBox="0 0 400 360"
              className="absolute inset-0 w-full h-full object-cover"
              preserveAspectRatio="xMidYMid slice"
            >
              {/* Soft green parks & lake water accent */}
              <path
                d="M250,0 L400,0 L400,115 Q340,95 305,65 Q265,35 250,0 Z"
                fill="#B8D9DC"
              />
              <rect x="30" y="35" width="95" height="65" rx="14" fill="#DCE8CF" opacity="0.7" />
              <rect x="275" y="185" width="110" height="80" rx="18" fill="#DCE8CF" opacity="0.65" />

              {/* Secondary City Roads */}
              <g stroke="#FFFFFF" strokeWidth="4" fill="none" strokeLinecap="round">
                <path d="M0,120 L400,145" />
                <path d="M0,210 L400,245" />
                <path d="M90,0 L70,360" />
                <path d="M210,0 L195,360" />
                <path d="M320,80 L300,360" />
                <path d="M20,65 Q140,80 265,120" strokeWidth="2.5" />
                <path d="M125,270 Q210,235 360,295" strokeWidth="2.5" />
              </g>

              {/* Main Highway / Ring Road */}
              <path
                d="M0,170 Q150,155 245,195 T400,220"
                stroke="#F7D98A"
                strokeWidth="7"
                fill="none"
              />
              <path
                d="M150,0 Q165,140 135,360"
                stroke="#FFFFFF"
                strokeWidth="7"
                fill="none"
              />

              {/* Route Polyline when Trip Active */}
              {isOnline && tripState.isTripStarted && (
                <path
                  d="M205,155 L140,215 L62,258 L275,270"
                  stroke="#1D4ED8"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              )}

              {/* Highway Shields */}
              <g fontSize="9" fontFamily="monospace" fontWeight="700">
                <rect x="50" y="108" width="24" height="15" rx="4" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
                <text x="62" y="119" textAnchor="middle" fill="#475569">56</text>

                <rect x="165" y="232" width="28" height="15" rx="4" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
                <text x="179" y="243" textAnchor="middle" fill="#475569">32</text>
              </g>

              {/* District Localities */}
              <g fontSize="11" fill="#475569" fontWeight="600">
                <text x="115" y="75">Custom Colony</text>
                <text x="278" y="135">Nai Abadi</text>
                <text x="108" y="285">Mohan Colony</text>
                <text x="265" y="290">College Road</text>
              </g>
              <text x="245" y="160" fontSize="22" fontWeight="800" fill="#0F172A" letterSpacing="-0.5">
                {branchHubName}
              </text>
            </svg>

            {/* Floating Top-Left Hamburger Menu & Notification Bell */}
            <div className="absolute top-4 left-4 z-20 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setShowMenuDrawer(true)}
                className="w-11 h-11 rounded-full bg-white hover:bg-slate-50 shadow-lg border border-slate-200/80 flex items-center justify-center text-slate-900 transition-transform active:scale-95"
                aria-label="Menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setShowNotificationsModal(true)}
                className="relative w-11 h-11 rounded-full bg-white hover:bg-slate-50 shadow-lg border border-slate-200/80 flex items-center justify-center text-slate-900 transition-transform active:scale-95"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#0B57D0] text-white text-[10px] font-black flex items-center justify-center shadow-sm">
                  1
                </span>
              </button>
            </div>

            {/* Rider Live Blue GPS Dot */}
            <div
              className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
              style={{ left: '51%', top: '44%' }}
            >
              <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center animate-pulse">
                <div className="w-5 h-5 rounded-full bg-white shadow-md flex items-center justify-center">
                  <div className="w-3.5 h-3.5 rounded-full bg-[#0B57D0]" />
                </div>
              </div>
            </div>

            {/* Delivery Map Pins (A, B, C) when Trip Active */}
            {isOnline &&
              tripState.isTripStarted &&
              clusterOrders.map((ord, idx) => {
                const pinPositions = [
                  { left: '35%', top: '60%' },
                  { left: '16%', top: '72%' },
                  { left: '68%', top: '75%' },
                ];
                const pos = pinPositions[idx] || { left: '50%', top: '65%' };
                const letter = ['A', 'B', 'C'][idx] || String(idx + 1);
                const isDone = ord.riderWorkflow.status === 'Delivered';
                const isCurrent = currentOrder?.orderId === ord.orderId;

                return (
                  <button
                    key={ord.orderId}
                    type="button"
                    onClick={() => {
                      if (!isDone && isCurrent) setSelectedStopOrderId(ord.orderId);
                    }}
                    className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 font-black text-xs flex items-center justify-center shadow-lg transition-all ${
                      isDone
                        ? 'bg-emerald-600 border-white text-white'
                        : isCurrent
                        ? 'bg-white border-[#0B57D0] text-[#0B57D0] ring-4 ring-blue-500/25 scale-110'
                        : 'bg-white border-slate-500 text-slate-700'
                    }`}
                    style={pos}
                    title={`स्टॉप ${letter}: ${ord.customer.name}`}
                  >
                    {isDone ? <Check className="w-4 h-4" /> : letter}
                  </button>
                );
              })}

            {/* Toast Notification Overlay (e.g. "ऑर्डर डिलीवर हुआ!") */}
            {actionFeedback && (
              <div
                className={`absolute top-4 right-4 left-20 z-20 px-4 py-2.5 rounded-2xl shadow-xl border flex items-center justify-between gap-2 text-xs font-bold animate-in fade-in slide-in-from-top-2 ${
                  feedbackType === 'success'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                    : 'bg-rose-50 border-rose-400 text-rose-950'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {feedbackType === 'success' ? (
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span className="truncate">{actionFeedback}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActionFeedback(null)}
                  className="text-slate-500 hover:text-slate-800 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* COD LIMIT ALERT STRIP (Only when exceeded) */}
          {isCodLimitExceeded && (
            <div className="mx-3 mb-2 bg-rose-50 border border-rose-300 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm z-20">
              <div className="text-[11px] font-bold text-rose-900">
                ⚠️ COD कैश सीमा पार: <span className="font-mono">₹{activeRider.currentCodCashInHand}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="px-2.5 py-1 bg-slate-900 text-amber-400 font-black text-[10px] rounded-lg shrink-0"
              >
                QR से जमा करें
              </button>
            </div>
          )}

          {/* SLIDING WHITE BOTTOM SHEET */}
          <div className="relative z-20 bg-white rounded-t-[1.75rem] shadow-[0_-10px_35px_rgba(15,23,42,0.12)] px-5 pt-3 pb-6 space-y-4">
            {/* Sheet Drag Handle */}
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-1" />

            {/* ================================================================= */}
            {/* STATE 1: OFF-DUTY — CHECK-IN SCREEN (Matches Image 1)            */}
            {/* ================================================================= */}
            {!isOnline ? (
              <div className="py-2 space-y-4 text-center">
                <div className="space-y-1">
                  <h2 className="text-xl font-black text-slate-900 leading-snug">
                    वेयरहाउस में चेक-इन करें
                  </h2>
                  <p className="text-sm text-slate-500 font-medium">
                    ड्यूटी शुरू करने के लिए सुपरवाइज़र QR कोड स्कैन करें
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowCheckInScanner(true);
                    playScannerBeep('beep');
                  }}
                  className="w-full py-3.5 px-5 bg-[#0A3B86] hover:bg-[#08306e] text-white font-black text-sm rounded-xl shadow-lg flex items-center justify-center gap-3 transition-all active:scale-[0.99]"
                >
                  <QrCode className="w-5 h-5" />
                  <span>वेयरहाउस QR स्कैन करें</span>
                </button>
              </div>
            ) : !tripState.isTripStarted && !tableBAssignment && scannedPickupCount === 0 ? (
              /* ================================================================= */
              /* STATE 2: ONLINE — READY PICK-UP QUEUE (Matches Image 5)          */
              /* ================================================================= */
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-black text-slate-900">
                    ऑर्डर पिक-अप क्यू
                  </h2>
                  <select
                    value={selectedBinB}
                    onChange={(e) => setSelectedBinB(e.target.value)}
                    className="px-2.5 py-1 text-xs font-mono font-black border border-slate-200 rounded-lg bg-slate-50 text-slate-700"
                    title="टेबल-B बॉक्स चुनें"
                  >
                    {['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10'].map((b) => (
                      <option key={b} value={b}>
                        बॉक्स {b}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Standalone Priority Return Pickup (Day 6-7 SLA Emergency) */}
                {standalonePriorityReturns.length > 0 && (
                  <div className="space-y-2.5">
                    {standalonePriorityReturns.map((ret) => (
                      <div
                        key={ret.returnId}
                        className="border-2 border-rose-500 bg-rose-50/70 rounded-2xl p-3.5 space-y-2.5 text-xs shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-rose-900">
                            🚨 प्रायोरिटी रिटर्न पिकअप ({ret.returnId})
                          </span>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-600 text-white">
                            तुरंत अनलॉक (7-दिन SLA)
                          </span>
                        </div>
                        <div className="font-bold text-slate-900">
                          {ret.customerName} · {ret.itemName}
                        </div>
                        <p className="text-slate-600">{ret.customerAddress}</p>
                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={`tel:${ret.customerPhone}`}
                            className="py-2 bg-emerald-600 text-white font-bold rounded-xl flex items-center justify-center gap-1.5"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>कॉल करें</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCompleteReturn(ret.returnId)}
                            className="py-2 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>पिकअप पूर्ण करें</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Green-bordered Ready Card */}
                <div className="border-2 border-emerald-600/80 rounded-2xl p-3.5 bg-white flex items-center justify-between gap-3">
                  <div className="w-14 h-14 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-black text-2xl shrink-0 shadow-sm">
                    {selectedBinB}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-black text-slate-900 text-base">
                      पिक-अप हेतु तैयार ({clusterOrders.length} पार्सल)
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                      टेबल-B QR या पार्सल स्कैन करके डिलीवरी बैग में लोड करें
                    </p>
                    {clusterAttachedReturns.length > 0 && (
                      <span className="inline-block mt-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                        🔄 +{clusterAttachedReturns.length} रूट रिटर्न (डिलीवरी के अंत में ऑटो अनलॉक)
                      </span>
                    )}
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                    <Bike className="w-6 h-6" />
                  </div>
                </div>

                {/* Blue Swipe-Style CTA Button */}
                <button
                  type="button"
                  onClick={() => {
                    setScannerMode('tableB_qr');
                    setShowCameraScanner(true);
                    playScannerBeep('beep');
                  }}
                  className="w-full bg-[#0A4DA2] hover:bg-[#08408a] text-white font-black text-sm rounded-xl overflow-hidden flex items-center shadow-lg transition-all active:scale-[0.99] group"
                >
                  <div className="bg-[#06326E] py-4 px-4 flex items-center justify-center">
                    <ChevronRight className="w-5 h-5 text-white group-hover:translate-x-1 transition-transform" />
                  </div>
                  <div className="flex-1 py-3.5 px-4 text-center">
                    स्लाइड करें: ऑर्डर पिक-अप शुरू करें
                  </div>
                </button>
              </div>
            ) : !tripState.isTripStarted ? (
              /* ================================================================= */
              /* STATE 3: PICKED-UP ORDERS LIST BEFORE TRIP START (Images 2, 3, 6)*/
              /* ================================================================= */
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-black text-slate-900">
                    पिक-अप किए गए ऑर्डर
                  </h2>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg">
                    {scannedPickupCount}/{clusterOrders.length} स्कैन
                  </span>
                </div>

                <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-0.5">
                  {clusterOrders.map((ord) => {
                    const isScanned = Boolean(pickupScannedBarcodes[ord.riderWorkflow.parcelBarcode]);
                    const shortCode = extractShortCode(ord.riderWorkflow.parcelBarcode, ord.orderId);

                    return (
                      <div
                        key={ord.orderId}
                        className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-mono font-bold text-sm text-slate-900 truncate">
                            {maskParcelBarcode(ord.riderWorkflow.parcelBarcode)}{' '}
                            <span className="font-black text-slate-950">#{shortCode}</span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-bold shrink-0 ${
                              isScanned ? 'text-emerald-700' : 'text-amber-600'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isScanned ? 'bg-emerald-500' : 'bg-amber-400'
                              }`}
                            />
                            {isScanned ? 'Scanned' : 'स्कैन बाकी'}
                          </span>
                        </div>

                        <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-700">
                            <Home className="w-3.5 h-3.5 shrink-0" />
                            <span>ग्राहक पता · {ord.customer.name}</span>
                          </div>
                          <p className="text-xs text-slate-700 leading-snug">
                            {ord.customer.address}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono">
                            {ord.payment.method === 'COD'
                              ? `COD ₹${ord.pricing.totalAmount}`
                              : 'ऑनलाइन भुगतान'}
                          </span>

                          {!isScanned ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveScanTargetOrder(ord);
                                  setScannerMode('parcel_barcode');
                                  setShowCameraScanner(true);
                                  playScannerBeep('beep');
                                }}
                                className="px-3 py-1.5 bg-[#0A4DA2] text-white font-bold text-xs rounded-lg flex items-center gap-1"
                              >
                                <Camera className="w-3.5 h-3.5" />
                                <span>स्कैन करें</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleVerifyPickupBarcode(ord.riderWorkflow.parcelBarcode)
                                }
                                className="px-2.5 py-1.5 bg-amber-100 text-amber-900 font-black text-xs rounded-lg"
                                title="त्वरित सत्यापन"
                              >
                                ✓
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-black text-emerald-700 flex items-center gap-1">
                              <CheckCircle className="w-3.5 h-3.5" />
                              बैग में लोड
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Action: Scan Remaining OR Slide to Start */}
                {!allPickupScanned ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveScanTargetOrder(null);
                        setScannerMode('parcel_barcode');
                        setShowCameraScanner(true);
                        playScannerBeep('beep');
                      }}
                      className="w-full bg-[#0A4DA2] hover:bg-[#08408a] text-white font-black text-sm rounded-xl overflow-hidden flex items-center shadow-lg transition-all"
                    >
                      <div className="bg-[#06326E] py-4 px-4 flex items-center justify-center">
                        <Camera className="w-5 h-5 text-white" />
                      </div>
                      <div className="flex-1 py-3.5 px-4 text-center">
                        बाकी पार्सल स्कैन करें ({scannedPickupCount}/{clusterOrders.length})
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        clusterOrders.forEach((o) =>
                          handleVerifyPickupBarcode(o.riderWorkflow.parcelBarcode)
                        )
                      }
                      className="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800"
                    >
                      ⚡ सभी {clusterOrders.length} पार्सल 1-क्लिक में स्कैन करें
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playScannerBeep('success');
                      handleStartTrip();
                    }}
                    className="w-full bg-[#0A4DA2] hover:bg-[#08408a] text-white font-black text-sm rounded-xl overflow-hidden flex items-center shadow-lg transition-all active:scale-[0.99] group"
                  >
                    <div className="bg-[#06326E] py-4 px-4 flex items-center justify-center">
                      <ChevronRight className="w-5 h-5 text-white group-hover:translate-x-1 transition-transform" />
                    </div>
                    <div className="flex-1 py-3.5 px-4 text-center">
                      स्लाइड करें: डिलीवरी शुरू करें
                    </div>
                  </button>
                )}
              </div>
            ) : activeDetailOrder ? (
              /* ================================================================= */
              /* STATE 5: SELECTED ORDER DETAILS VIEW (Images 8, 10, 11, 13, 14)   */
              /* ================================================================= */
              <div className="space-y-4 animate-in fade-in duration-150">
                {/* Back Header */}
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setSelectedStopOrderId(null)}
                    className="flex items-center gap-2 text-slate-900 font-black text-lg hover:text-blue-700"
                  >
                    <ChevronLeft className="w-5 h-5" />
                    <span>ऑर्डर विवरण</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onViewInvoice(activeDetailOrder)}
                    className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold"
                  >
                    बिल / इनवॉयस
                  </button>
                </div>

                {/* Parcel & Payment Summary Card */}
                <div className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full border-2 border-[#0B57D0] text-[#0B57D0] font-black text-xs flex items-center justify-center shrink-0">
                        {['A', 'B', 'C'][(activeDetailOrder.routeSequenceIndex || 1) - 1] || 'A'}
                      </div>
                      <span className="font-mono text-sm font-bold text-slate-900 truncate">
                        {maskParcelBarcode(activeDetailOrder.riderWorkflow.parcelBarcode)}{' '}
                        <span className="font-black text-base">
                          #{extractShortCode(activeDetailOrder.riderWorkflow.parcelBarcode, activeDetailOrder.orderId)}
                        </span>
                      </span>
                    </div>

                    {isDetailOrderC && (
                      <span className="text-[10px] font-black bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full shrink-0">
                        अंतिम स्टॉप
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-500 font-mono">
                    ऑर्डर: {maskOrderNumber(activeDetailOrder.orderId)}
                  </div>

                  {/* Payment Box */}
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-bold text-slate-500">
                        भुगतान विवरण
                      </div>
                      <div className="text-xs font-bold text-slate-800 mt-0.5">
                        {activeDetailOrder.payment.method === 'COD'
                          ? 'केवल नकद राशि कलेक्ट करें'
                          : 'ऑनलाइन भुगतान प्राप्त'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-black font-mono text-slate-950">
                        {activeDetailOrder.payment.method === 'COD'
                          ? `₹${activeDetailOrder.pricing.totalAmount.toFixed(2)}`
                          : '₹0'}
                      </div>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded ${
                          activeDetailOrder.payment.method === 'COD'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {activeDetailOrder.payment.method === 'COD' ? 'COD' : 'Prepaid'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Customer Info & Navigation Card */}
                <div className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-white">
                  <div>
                    <div className="font-black text-slate-900 text-sm">
                      {activeDetailOrder.customer.name}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {activeDetailOrder.customer.address}
                    </p>
                  </div>

                  {/* Green Direction Button */}
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                      activeDetailOrder.customer.address + ', ' + selectedBranchId
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 bg-[#15803D] hover:bg-[#166534] text-white font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>Google Maps नेविगेशन (Direction)</span>
                  </a>

                  {/* Doorstep Parcel Scan (Before Call/WhatsApp for A/B) */}
                  {!doorstepScanned[activeDetailOrder.orderId] && (
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-blue-950">
                        <span>दरवाजे पर पार्सल स्कैन सत्यापन:</span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveScanTargetOrder(activeDetailOrder);
                            setScannerMode('parcel_barcode');
                            setShowCameraScanner(true);
                            playScannerBeep('beep');
                          }}
                          className="px-2.5 py-1 bg-[#0A4DA2] text-white rounded-lg font-black text-[10px] flex items-center gap-1"
                        >
                          <Camera className="w-3 h-3" />
                          <span>कैमरा स्कैन</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          placeholder="बारकोड / 3-अंक कोड..."
                          value={doorstepBarcodeInput}
                          onChange={(e) => setDoorstepBarcodeInput(e.target.value)}
                          onKeyDown={(e) =>
                            e.key === 'Enter' && handleDoorstepScan(activeDetailOrder)
                          }
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono font-bold border border-blue-200 rounded-lg bg-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleDoorstepScan(
                              activeDetailOrder,
                              extractShortCode(
                                activeDetailOrder.riderWorkflow.parcelBarcode,
                                activeDetailOrder.orderId
                              )
                            )
                          }
                          className="px-2.5 py-1.5 bg-amber-400 text-slate-950 font-black text-xs rounded-lg shrink-0"
                        >
                          ✓ #{extractShortCode(activeDetailOrder.riderWorkflow.parcelBarcode, activeDetailOrder.orderId)}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Call & WhatsApp Buttons (Order C immediate OR after doorstep scan) */}
                  {(isDetailOrderC || doorstepScanned[activeDetailOrder.orderId]) && (
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <a
                        href={`tel:${activeDetailOrder.customer.phone}`}
                        className="py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5"
                      >
                        <Phone className="w-4 h-4 text-emerald-600" />
                        <span>कॉल करें</span>
                      </a>
                      <a
                        href={`https://wa.me/${activeDetailOrder.customer.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                          `नमस्ते ${activeDetailOrder.customer.name} ji! मैं Dashly सुपर मॉल राइडर ${activeRider.name} आपका ऑर्डर ${activeDetailOrder.orderId} लेकर पहुंच रहा हूं।`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5"
                      >
                        <MessageSquare className="w-4 h-4 text-emerald-700" />
                        <span>व्हाट्सएप</span>
                      </a>
                    </div>
                  )}
                </div>

                {/* Compact OTP Verification Input (optional quick path) */}
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
                  <input
                    type="text"
                    maxLength={4}
                    placeholder={
                      isSandboxPreviewHost()
                        ? `डिलीवरी OTP (प्रीव्यू: ${activeDetailOrder.riderWorkflow.deliveryOtp})`
                        : 'ग्राहक से 4-अंकों का डिलीवरी OTP दर्ज करें'
                    }
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleVerifyOtp(activeDetailOrder)}
                    className="flex-1 min-w-0 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => handleVerifyOtp(activeDetailOrder)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-lg shrink-0"
                  >
                    OTP पुष्टि
                  </button>
                </div>

                {/* Bottom Blue Swipe Bar */}
                {activeDetailOrder.riderWorkflow.status !== 'Delivered' && (
                  <button
                    type="button"
                    onClick={() => handleInitiateSwipeDeliver(activeDetailOrder)}
                    className="w-full bg-[#0A4DA2] hover:bg-[#08408a] text-white font-black text-sm rounded-xl overflow-hidden flex items-center shadow-lg transition-all active:scale-[0.99] group"
                  >
                    <div className="bg-[#06326E] py-4 px-4 flex items-center justify-center">
                      <ChevronRight className="w-5 h-5 text-white group-hover:translate-x-1 transition-transform" />
                    </div>
                    <div className="flex-1 py-3.5 px-4 text-center">
                      {activeDetailOrder.payment.method === 'COD'
                        ? `स्वाइप: ₹${activeDetailOrder.pricing.totalAmount} कैश लें व डिलीवर करें`
                        : 'स्वाइप करके डिलीवर मार्क करें'}
                    </div>
                  </button>
                )}
              </div>
            ) : (
              /* ================================================================= */
              /* STATE 4: ACTIVE SEQUENTIAL QUEUE (A) -> (B) -> (C) + RETURN       */
              /* ================================================================= */
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-black text-slate-900">
                    डिलीवरी हेतु शेष ऑर्डर
                  </h2>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 bg-blue-50 text-blue-800 rounded-lg">
                    {remainingDeliveries.length} शेष
                  </span>
                </div>

                <div className="space-y-3 max-h-[46vh] overflow-y-auto pr-0.5">
                  {/* 1. Active Next Stop Highlighted Card (Green Header "अगला स्टॉप") */}
                  {currentOrder && (
                    <div
                      onClick={() => setSelectedStopOrderId(currentOrder.orderId)}
                      className="rounded-2xl border-2 border-[#15803D] bg-white overflow-hidden shadow-md cursor-pointer transition-transform active:scale-[0.99]"
                    >
                      <div className="bg-[#15803D] text-white px-3.5 py-2 text-xs font-black flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>अगला स्टॉप (Next Stop)</span>
                        </div>
                        <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded font-mono">
                          विवरण खोलें ➔
                        </span>
                      </div>

                      <div className="p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-full border-2 border-[#0B57D0] text-[#0B57D0] font-black text-xs flex items-center justify-center shrink-0">
                              {['A', 'B', 'C'][(currentOrder.routeSequenceIndex || 1) - 1] || 'A'}
                            </div>
                            <span className="font-mono font-bold text-sm text-slate-900 truncate">
                              {maskParcelBarcode(currentOrder.riderWorkflow.parcelBarcode)}{' '}
                              <span className="font-black">
                                #{extractShortCode(currentOrder.riderWorkflow.parcelBarcode, currentOrder.orderId)}
                              </span>
                            </span>
                          </div>
                          <span className="text-xs font-bold text-slate-600 shrink-0">
                            Delivering
                          </span>
                        </div>

                        <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-700">
                            <Home className="w-3.5 h-3.5 shrink-0" />
                            <span>ग्राहक पता · {currentOrder.customer.name}</span>
                          </div>
                          <p className="text-xs text-slate-700 leading-snug">
                            {currentOrder.customer.address}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2. Upcoming Queued Orders (Locked/Collapsed until Next Stop) */}
                  {remainingDeliveries.slice(1).map((ord) => {
                    const letter = ['A', 'B', 'C'][(ord.routeSequenceIndex || 1) - 1] || String(ord.routeSequenceIndex || 2);
                    const shortCode = extractShortCode(ord.riderWorkflow.parcelBarcode, ord.orderId);

                    return (
                      <div
                        key={ord.orderId}
                        className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 flex items-center justify-between gap-2 opacity-90"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-full border border-slate-400 text-slate-700 font-black text-xs flex items-center justify-center shrink-0">
                            {letter}
                          </div>
                          <span className="font-mono font-bold text-sm text-slate-800 truncate">
                            {maskParcelBarcode(ord.riderWorkflow.parcelBarcode)} #{shortCode}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-slate-500 shrink-0">
                          Delivering
                        </span>
                      </div>
                    );
                  })}

                  {/* 3. Completed Orders (Moved below with Delivered checkmark) */}
                  {clusterOrders
                    .filter((ord) => ord.riderWorkflow.status === 'Delivered')
                    .map((ord) => {
                      const letter = ['A', 'B', 'C'][(ord.routeSequenceIndex || 1) - 1] || String(ord.routeSequenceIndex || 1);
                      const shortCode = extractShortCode(ord.riderWorkflow.parcelBarcode, ord.orderId);

                      return (
                        <div
                          key={ord.orderId}
                          className="rounded-2xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded-full bg-emerald-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                              <Check className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-xs text-slate-700 truncate">
                                ({letter}) {maskParcelBarcode(ord.riderWorkflow.parcelBarcode)} #{shortCode}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {ord.customer.name}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-black text-emerald-700 shrink-0">
                            ✓ Delivered
                          </span>
                        </div>
                      );
                    })}

                  {/* 4. On-the-Way Auto-Attached Return Pickups (Up to 2 — Unlocks ONLY after all deliveries complete!) */}
                  {clusterAttachedReturns.map((retItem, rIdx) => {
                    const isUnlocked =
                      isAllDeliveriesComplete ||
                      retItem.isPriorityStandalone ||
                      !retItem.isLockedUntilDeliveriesComplete;
                    const stopTag =
                      rIdx === 0
                        ? returnLetter
                        : String.fromCharCode(returnLetter.charCodeAt(0) + rIdx);
                    const slaInfo = MallStore.getReturnSlaInfo(
                      retItem.createdAt,
                      retItem.returnWindowDeadlineAt
                    );

                    return (
                      <div
                        key={retItem.returnId}
                        className={`rounded-2xl border-2 overflow-hidden transition-all ${
                          isUnlocked
                            ? 'border-indigo-500 bg-white shadow-md'
                            : 'border-slate-200 bg-slate-50 opacity-85'
                        }`}
                      >
                        <div
                          className={`px-3.5 py-2 text-xs font-black flex items-center justify-between gap-2 ${
                            isUnlocked
                              ? retItem.isPriorityStandalone
                                ? 'bg-rose-600 text-white'
                                : 'bg-indigo-600 text-white'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            {isUnlocked ? (
                              <Unlock className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span className="truncate">
                              रिटर्न पार्सल {stopTag} ({retItem.returnId})
                            </span>
                          </div>
                          <span className="text-[10px] shrink-0">
                            {retItem.status === 'PickedUp'
                              ? '✓ Picked Up'
                              : isUnlocked
                              ? 'अनलॉक'
                              : 'डिलीवरी तक लॉक'}
                          </span>
                        </div>

                        {!isUnlocked && (
                          <div className="px-3.5 py-2 text-[11px] text-slate-600 flex items-center justify-between gap-2">
                            <span className="truncate">
                              📍 {retItem.customerName}
                              {typeof retItem.matchedDistanceKm === 'number'
                                ? ` · रूट से ${retItem.matchedDistanceKm} KM`
                                : ''}
                            </span>
                            <span className="text-[10px] font-bold text-indigo-700 shrink-0">
                              बैग खाली होने पर खुलेगा
                            </span>
                          </div>
                        )}

                        {isUnlocked && (
                          <div className="p-3.5 space-y-3 text-xs">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {typeof retItem.matchedDistanceKm === 'number' && (
                                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                                    📍 डिलीवरी रूट से {retItem.matchedDistanceKm} KM
                                  </span>
                                )}
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                  {slaInfo.badgeText}
                                </span>
                              </div>
                              <div className="font-black text-slate-900">
                                {retItem.customerName} · {retItem.itemName}
                              </div>
                              <p className="text-slate-600 mt-0.5">{retItem.customerAddress}</p>
                              <div className="font-mono text-indigo-700 font-bold mt-1">
                                बारकोड: {retItem.itemBarcode}
                              </div>
                            </div>

                            {retItem.status !== 'PickedUp' ? (
                              <div className="space-y-2">
                                <div className="grid grid-cols-2 gap-2">
                                  <a
                                    href={`tel:${retItem.customerPhone}`}
                                    className="py-2 bg-emerald-600 text-white font-bold rounded-xl flex items-center justify-center gap-1.5"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                    <span>कॉल करें</span>
                                  </a>
                                  <a
                                    href={`https://wa.me/${retItem.customerPhone.replace(/[^0-9]/g, '')}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="py-2 bg-emerald-700 text-white font-bold rounded-xl flex items-center justify-center gap-1.5"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span>व्हाट्सएप</span>
                                  </a>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleCompleteReturn(retItem.returnId)}
                                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                                >
                                  <CheckCircle className="w-4 h-4" />
                                  <span>रिटर्न पार्सल पिक-अप पूर्ण करें</span>
                                </button>
                              </div>
                            ) : (
                              /* Return to Warehouse Card after Return Picked Up */
                              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center space-y-2">
                                <div className="font-black text-slate-900 text-sm">
                                  वेयरहाउस वापसी (Return to Warehouse)
                                </div>
                                <p className="text-[11px] text-slate-600">
                                  रिटर्न पार्सल <strong>{retItem.itemBarcode}</strong> और एकत्रित COD कैश सुपरवाइज़र के पास जमा कराएं।
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
    /* ORDER HISTORY & DUTY HOURS VIEW (FEATURE 2: NO RUPEES / NO EARNINGS - ONLY ORDERS, RIGHT-TIME %, AND DUTY HOURS) */
        <div className="space-y-6">
          {/* Back to Live Delivery Button */}
          <div className="flex items-center justify-between bg-amber-500/10 border border-amber-300/80 p-3.5 sm:p-4 rounded-2xl">
            <div className="flex items-center gap-2 text-xs font-black text-amber-950">
              <ClipboardList className="w-4 h-4 text-amber-600" />
              <span>डिलीवरी लॉग & कार्य घंटे देख रहे हैं</span>
            </div>
            <button
              type="button"
              onClick={() => setRiderViewMode('live_trip')}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <span>← वापस सक्रिय डिलीवरी ट्रिप पर जाएं</span>
            </button>
          </div>

          {/* Header & Filter Bar */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600">
                  <ClipboardList className="w-4 h-4" />
                  <span>{isHindi ? 'राइडर डिलीवरी लॉग व कार्य समय' : 'Rider Delivery Log & Duty Hours'}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
                  {isHindi ? 'डिलीवरी सारांश व ऑन-टाइम रिपोर्ट' : 'Delivery Summary & On-Time Performance'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isHindi
                    ? 'आपके द्वारा पूर्ण किए गए ऑर्डर्स, राइट-टाइम डिलीवरी एवं कुल राइडिंग/ड्यूटी घंटे'
                    : 'Verified completed deliveries, on-time rate, and duty riding hours'}
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto bg-slate-100 px-3 py-2 rounded-2xl border border-slate-200 text-xs text-slate-600 font-bold">
                <Calendar className="w-4 h-4 text-slate-500" />
                <span>{billingCycleInfo.label}</span>
              </div>
            </div>

            {/* Date Range Filter Selector (User Specified Periods) */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                <span>{isHindi ? 'समय अवधि चुनें (Select Time Period):' : 'Select Time Period:'}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'TODAY', labelHi: 'आज (Today)', labelEn: 'Today' },
                  { key: 'YESTERDAY', labelHi: 'कल (Yesterday)', labelEn: 'Yesterday' },
                  { key: 'LAST_15', labelHi: 'पिछले 15 दिन', labelEn: 'Last 15 Days' },
                  {
                    key: 'CYCLE_20_TO_20',
                    labelHi: `📅 20 से 20 तारीख साइकिल (${billingCycleInfo.label})`,
                    labelEn: `Cycle 20th-20th (${billingCycleInfo.label})`,
                  },
                  { key: 'ALL', labelHi: 'सभी रिकॉर्ड (All Time)', labelEn: 'All Time' },
                ].map((tab) => {
                  const isActive = historyDateFilter === tab.key;
                  let count = 0;
                  const now = new Date();
                  const todayStr = now.toDateString();
                  const yesterday = new Date(now);
                  yesterday.setDate(now.getDate() - 1);
                  const yesterdayStr = yesterday.toDateString();

                  if (tab.key === 'TODAY') {
                    count = allHistoricalDeliveries.filter((i) => new Date(i.timestamp).toDateString() === todayStr).length;
                  } else if (tab.key === 'YESTERDAY') {
                    count = allHistoricalDeliveries.filter((i) => new Date(i.timestamp).toDateString() === yesterdayStr).length;
                  } else if (tab.key === 'LAST_15') {
                    count = allHistoricalDeliveries.filter((i) => (now.getTime() - new Date(i.timestamp).getTime()) / (1000 * 60 * 60 * 24) <= 15).length;
                  } else if (tab.key === 'CYCLE_20_TO_20') {
                    count = allHistoricalDeliveries.filter((i) => {
                      const t = new Date(i.timestamp);
                      return t >= billingCycleInfo.startDate && t <= billingCycleInfo.endDate;
                    }).length;
                  } else {
                    count = allHistoricalDeliveries.length;
                  }

                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setHistoryDateFilter(tab.key as any)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border ${
                        isActive
                          ? 'bg-slate-900 text-amber-400 border-slate-900 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>{isHindi ? tab.labelHi : tab.labelEn}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-black ${
                          isActive
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Official Payout & Settlement Notice (Explaining Master Admin & Branch Manager Rule) */}
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/90 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-black text-amber-950 text-sm">
                    {isHindi
                      ? '📌 पेआउट व इंसेंटिव चक्र सूचना (20 तारीख से 20 तारीख नियम)'
                      : 'Payout & Settlement Notice (20th to 20th Cycle)'}
                  </h4>
                  <p className="text-xs text-amber-900 leading-relaxed max-w-3xl">
                    {isHindi
                      ? '20 तारीख से 20 तारीख की बिलिंग साइकिल में पूरे किए गए ऑर्डर्स का पेआउट 25 तारीख से 5 तारीख के बीच मास्टर एडमिन, ब्रांच मैनेजर और ब्रांच एडमिन द्वारा तय करके सीधे आपके बैंक खाते में जमा किया जाता है। पारदर्शिता के लिए राइडर टर्मिनल में केवल आपके द्वारा पूरे किए गए ऑर्डर, राइट-टाइम डिलीवरी एवं ड्यूटी घंटे दर्ज हैं (यहाँ कोई नकद राशि प्रदर्शित नहीं की जाती)।'
                      : 'Payout for orders completed in the 20th-to-20th cycle is finalized between the 25th-5th of each month by the Master Admin and Branch Manager directly to your bank account. Strictly delivery counts, on-time performance, and duty hours are tracked here.'}
                  </p>
                </div>
              </div>
              <div className="self-end sm:self-center shrink-0 bg-white/90 border border-amber-300 px-3 py-1.5 rounded-xl text-center">
                <span className="text-[10px] text-amber-800 font-bold block uppercase">पेआउट अवधि</span>
                <span className="text-xs font-black font-mono text-slate-900">25 से 5 तारीख</span>
              </div>
            </div>

            {/* Key Performance Indicators (KPIs - Strictly Orders & Hours, Zero Rupees) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Completed Deliveries */}
              <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
                  <span>{isHindi ? 'कुल पूर्ण डिलीवरी' : 'Total Deliveries'}</span>
                  <CheckCircle2 className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-2xl sm:text-3xl font-black font-mono text-slate-900">
                  {historyMetrics.totalCount} <span className="text-xs font-normal text-slate-500">ऑर्डर</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {isHindi ? 'सत्यापित सफल डिलीवरी' : 'Verified delivered orders'}
                </p>
              </div>

              {/* Card 2: Right-Time Delivery Rate */}
              <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-emerald-800 font-bold">
                  <span>{isHindi ? 'राइट टाइम (<30m)' : 'On-Time (<30m)'}</span>
                  <Zap className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-900">
                  {historyMetrics.onTimePercent}%
                </div>
                <p className="text-[11px] text-emerald-700">
                  {historyMetrics.rightTimeCount} / {historyMetrics.totalCount} {isHindi ? 'समय पर पूरे हुए' : 'on-time'}
                </p>
              </div>

              {/* Card 3: Total Duty & Riding Hours */}
              <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-amber-900 font-bold">
                  <span>{isHindi ? 'ड्यूटी व राइड समय' : 'Duty & Ride Time'}</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl sm:text-3xl font-black font-mono text-amber-950">
                  {historyMetrics.hours}h {historyMetrics.mins}m
                </div>
                <p className="text-[11px] text-amber-800">
                  {isHindi ? 'सक्रिय ऑन-रोड डिलीवरी समय' : 'Active road delivery time'}
                </p>
              </div>

              {/* Card 4: Return Parcels Handled */}
              <div className="bg-indigo-50/60 border border-indigo-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-indigo-900 font-bold">
                  <span>{isHindi ? 'रिटर्न पार्सल पिकअप' : 'Return Pickups'}</span>
                  <RotateCcw className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-2xl sm:text-3xl font-black font-mono text-indigo-950">
                  {historyMetrics.returnsCount} <span className="text-xs font-normal text-slate-500">पार्सल</span>
                </div>
                <p className="text-[11px] text-indigo-800">
                  {isHindi ? 'हब पर सुरक्षित जमा' : 'Secured at dark store hub'}
                </p>
              </div>
            </div>
          </div>

          {/* Orders Log Table / List */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  {isHindi ? 'विस्तृत डिलीवरी रिकॉर्ड (Order Delivery Ledger)' : 'Order Delivery Ledger'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isHindi
                    ? `चुनी गई अवधि में कुल ${filteredHistoricalDeliveries.length} रिकॉर्ड्स प्रदर्शित हैं`
                    : `Showing ${filteredHistoricalDeliveries.length} records for selected period`}
                </p>
              </div>

              <span className="text-xs font-mono font-bold px-3 py-1 bg-slate-100 text-slate-700 rounded-xl border border-slate-200">
                {activeRider.branchId} Central Hub
              </span>
            </div>

            {filteredHistoricalDeliveries.length === 0 ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <ClipboardList className="w-10 h-10 mx-auto text-slate-300" />
                <p className="text-sm font-bold text-slate-600">
                  {isHindi ? 'इस समय अवधि में कोई डिलीवरी रिकॉर्ड नहीं मिला।' : 'No delivery records in this period.'}
                </p>
                <p className="text-xs text-slate-400">
                  {isHindi ? 'अन्य फ़िल्टर टैब चुनकर पिछले रिकॉर्ड देखें।' : 'Select another filter tab to view past logs.'}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop View Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                        <th className="py-3 px-3">समय व दिनांक</th>
                        <th className="py-3 px-3">ऑर्डर व बारकोड</th>
                        <th className="py-3 px-3">ग्राहक व क्षेत्र</th>
                        <th className="py-3 px-3">राइड समय</th>
                        <th className="py-3 px-3">राइट-टाइम स्थिति</th>
                        <th className="py-3 px-3">प्रकार</th>
                        <th className="py-3 px-3 text-right">सत्यापन</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredHistoricalDeliveries.map((item) => {
                        const dateObj = new Date(item.timestamp);
                        const timeStr = dateObj.toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                        const dateStr = dateObj.toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                        });

                        return (
                          <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-3.5 px-3">
                              <div className="font-bold text-slate-900">{timeStr}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{dateStr}</div>
                            </td>
                            <td className="py-3.5 px-3 font-mono">
                              <span className="font-bold text-slate-800 block">{item.orderId}</span>
                              <span className="text-[10px] text-slate-400">{item.barcode}</span>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="font-bold text-slate-900">{item.customerName}</div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>{item.area}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 font-mono font-bold text-slate-700">
                              <div className="flex items-center gap-1.5">
                                <Timer className="w-3.5 h-3.5 text-slate-400" />
                                <span>{item.rideDurationMinutes} मिनट</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              {item.isRightTime ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>राइट टाइम (&lt;30m)</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200">
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  <span>विलंबित (&gt;30m)</span>
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-3">
                              {item.type === 'RETURN_PICKUP' ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-200">
                                  <RotateCcw className="w-3 h-3" />
                                  <span>रिटर्न पिकअप</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg">
                                  <Package className="w-3 h-3 text-slate-500" />
                                  <span>डिलीवरी</span>
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-3 text-right">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 font-mono">
                                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                <span>OTP Verified ✓</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile View Cards */}
                <div className="md:hidden space-y-3">
                  {filteredHistoricalDeliveries.map((item) => {
                    const dateObj = new Date(item.timestamp);
                    const timeStr = dateObj.toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const dateStr = dateObj.toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                    });

                    return (
                      <div
                        key={item.id}
                        className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-xs text-slate-900 font-mono">{item.orderId}</span>
                            {item.type === 'RETURN_PICKUP' ? (
                              <span className="text-[9px] font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                                रिटर्न पिकअप
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                                पार्सल
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {dateStr} · {timeStr}
                          </span>
                        </div>

                        <div className="text-xs space-y-0.5">
                          <div className="font-bold text-slate-800">{item.customerName}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{item.area}</span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-700">
                            <Timer className="w-3.5 h-3.5 text-slate-400" />
                            <span>{item.rideDurationMinutes}m राइड</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {item.isRightTime ? (
                              <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                ✓ राइट टाइम (&lt;30m)
                              </span>
                            ) : (
                              <span className="text-[10px] font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                                ⏱️ विलंबित
                              </span>
                            )}
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                              OTP ✓
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TWO-WAY COD CASH HANDOVER MODAL */}
      {showHandoverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white p-6 relative">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>एंटी-फ्रॉड टू-वे हैंडशेक सुरक्षा</span>
              </div>
              <h3 className="text-lg font-black mt-1">शाखा प्रबंधक को कैश हैंडओवर</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                फर्जी अमाउंट रोकथाम: केवल 4-अंकीय PIN सत्यापन से ही कैश ट्रांसफर होगा।
              </p>
            </div>

            <div className="p-6 space-y-5 text-slate-800">
              {/* Handover Amount & Status */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase">जमा होने वाली शुद्ध राशि</span>
                  <div className="text-2xl font-black font-mono text-slate-900 mt-0.5">
                    ₹{(currentHandover?.amount || activeRider.currentCodCashInHand).toFixed(2)}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                    {currentHandover?.status === 'COMPLETED' ? 'सत्यापित' : 'प्रबंधक सत्यापन लंबित'}
                  </span>
                  <div className="text-[11px] text-slate-500 font-mono mt-1">
                    {currentHandover?.handoverId || 'HO-NEW'}
                  </div>
                </div>
              </div>

              {/* 4-Digit Handover PIN Card */}
              <div className="bg-amber-50/80 border-2 border-amber-300 rounded-2xl p-5 text-center space-y-2">
                <span className="text-xs font-bold text-amber-950 uppercase tracking-wider">
                  शाखा प्रबंधक को यह 4-अंकीय सुरक्षा PIN बताएं:
                </span>
                <div className="text-4xl font-black font-mono tracking-widest text-slate-900 py-2 bg-white rounded-xl border border-amber-200 shadow-inner">
                  {currentHandover?.handoverOtp || '----'}
                </div>
                <p className="text-[11px] text-amber-900 leading-relaxed font-medium">
                  जब शाखा प्रबंधक अपनी स्क्रीन पर यह PIN दर्ज करेंगे, तभी कैश सुरक्षित तिजोरी में जमा होगा और बैंक UTR जनरेट होगा।
                </p>
              </div>

              {/* Status Note */}
              <div className="text-[11px] text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                <div>• शाखा तिजोरी: <strong>{activeRider.branchId} Hub Safe Vault</strong></div>
                <div>• बैंक UTR लॉक: <strong>{currentHandover?.bankUtr === 'PENDING_VERIFICATION' ? 'OTP सत्यापन के बाद जनरेट होगा' : currentHandover?.bankUtr}</strong></div>
                <div>• कानूनी क्षेत्राधिकार: <strong>गाढ़ी कोर्ट (Gadhi Court, Banswara)</strong></div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowHandoverModal(false)}
                  className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs"
                >
                  समझ गया / विंडो बंद करें
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DYNAMIC CASH DEPOSIT QR CODE MODAL (DASHLY EXPRESS) */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-900 flex items-center justify-center font-black">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black">कैश डिपॉजिट QR कोड</h3>
                  <p className="text-[11px] text-slate-400">सुपरवाइजर द्वारा स्कैन करने हेतु</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-slate-800">
              {/* QR Code Frame with Dashly Express Border */}
              <div className="bg-white p-4 rounded-2xl border-2 border-slate-900 shadow-md flex flex-col items-center justify-center text-center space-y-2">
                <div className="relative p-2 bg-white rounded-xl border border-slate-200">
                  <img
                    src="/public/assets/aistudio/WhatsApp_Image_2026-11-08_at_4.42.44_PM_f9264fec.jpeg"
                    alt="Dashly Express QR"
                    className="w-48 h-48 object-contain rounded-lg"
                  />
                  <div className="absolute inset-x-2 bottom-3 bg-slate-900/90 text-amber-400 text-[10px] font-mono font-bold py-1 px-2 rounded backdrop-blur-xs">
                    {activeRider.userId} · ₹{activeRider.currentCodCashInHand.toFixed(2)}
                  </div>
                </div>

                <div className="space-y-0.5 pt-1">
                  <div className="text-sm font-black text-slate-900">{activeRider.name}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    हब: {activeRider.branchId} · फोन: {activeRider.phone}
                  </div>
                </div>
              </div>

              {/* Due Balance Display */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-amber-900 uppercase">हाथ में कुल देय कैश (Due COD)</span>
                  <div className="text-2xl font-black font-mono text-amber-600 mt-0.5">
                    ₹{activeRider.currentCodCashInHand.toFixed(2)}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                    स्कैन हेतु सक्रिय
                  </span>
                  <div className="text-[10px] text-slate-500 mt-1 font-mono">
                    सीमा: ₹{codLimit}
                  </div>
                </div>
              </div>

              {/* Partial Settlement Guide */}
              <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3 text-[11px] text-blue-950 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>खुले पैसे की छूट (Partial Cash Settlement):</span>
                </div>
                <p className="text-blue-900 leading-relaxed">
                  यदि आपके पास पूरा खुला पैसा नहीं है (उदा. ₹1000 में से ₹990 दिया), तो सुपरवाइजर ₹990 स्कैन कर दर्ज करेगा। शेष ₹10 आपके ऐप में सुरक्षित शेष रहेगा और अगले ट्रिप में जुड़ेगा।
                </p>
              </div>

              {/* Recent Settlements Log */}
              {storeState.supervisorCashRecords.filter((r) => r.riderId === activeRider.userId).length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">हालिया रसीदें (Recent Settlements)</span>
                  <div className="max-h-28 overflow-y-auto space-y-1.5 text-xs">
                    {storeState.supervisorCashRecords
                      .filter((r) => r.riderId === activeRider.userId)
                      .slice(0, 3)
                      .map((rec) => (
                        <div
                          key={rec.recordId}
                          className="p-2 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between text-[11px]"
                        >
                          <div>
                            <span className="font-bold text-slate-900">जमा: ₹{rec.receivedAmount}</span>
                            <span className="text-slate-500 ml-2">बकाया: ₹{rec.remainingRiderBalance}</span>
                          </div>
                          <span className="font-mono text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                            {rec.voucherUtr}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DASHLY EXPRESS MODAL 1: Cash On Delivery Collection Screen (INR double-entry) */}
      {codCollectOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-900 flex items-center justify-center font-black">
                  <Banknote className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black">कैश ऑन डिलीवरी (Cash on Delivery)</h3>
                  <p className="text-[11px] text-slate-400">ग्राहक से नकद भुगतान संग्रह</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCodCollectOrder(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-slate-800">
              <div className="text-center space-y-1">
                <p className="text-xs font-bold text-slate-500">
                  कृपया ग्राहक से ठीक यह राशि नकद प्राप्त करें:
                </p>
                {/* Big Amount Display */}
                <div className="py-4 px-6 bg-slate-50 border border-slate-200 rounded-2xl">
                  <span className="text-xs font-bold text-slate-400 block font-mono">देय शुद्ध राशि (Total Amount)</span>
                  <div className="text-4xl font-black font-mono text-slate-900 mt-1">
                    ₹{codCollectOrder.pricing.totalAmount.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-950 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>ऑर्डर संदर्भ: {codCollectOrder.orderId}</span>
                </div>
                <p className="text-amber-900">
                  ग्राहक: <strong>{codCollectOrder.customer.name}</strong> · केवल नकद स्वीकार्य है। कैश प्राप्त करने के पश्चात ही नीचे स्वाइप करें।
                </p>
              </div>

              {/* Dashly Express Swipe Confirmation Bar */}
              <button
                type="button"
                onClick={() => {
                  const realOtp = codCollectOrder.riderWorkflow.deliveryOtp;
                  if (!realOtp || realOtp.length < 4) {
                    setActionFeedback('मान्य डिलीवरी OTP उपलब्ध नहीं है। कृपया सुपरवाइज़र से सत्यापन करें।');
                    setFeedbackType('error');
                    return;
                  }
                  handleVerifyOtpDirect(codCollectOrder, realOtp);
                }}
                className="w-full py-4 bg-gradient-to-r from-blue-700 via-indigo-600 to-blue-800 hover:from-blue-800 hover:to-indigo-700 text-white font-black text-sm rounded-2xl flex items-center justify-between px-5 shadow-lg shadow-blue-500/25 transition-all transform active:scale-[0.99] group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center group-hover:translate-x-2 transition-transform">
                    <ChevronRight className="w-5 h-5 text-white" />
                  </div>
                  <span>स्वाइप करके कैश व डिलीवरी कन्फर्म करें ➔</span>
                </div>
                <span className="text-xs bg-white/20 px-2.5 py-1 rounded-lg font-mono">
                  ₹{codCollectOrder.pricing.totalAmount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCodCollectOrder(null)}
                className="w-full py-2 text-center text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                रद्द करें / वापस जाएं
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DASHLY EXPRESS MODAL 2: Shift Schedule */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-black">Shift Schedule (शिफ्ट रोस्टर)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-slate-800">
              {/* 4 Shifts Assigned Banner (matching screenshot) */}
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-sm text-blue-950 flex items-center gap-1.5">
                    <span>4 Shifts Assigned</span>
                    <CheckCircle className="w-4 h-4 text-emerald-600 inline" />
                  </span>
                  <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">
                    सक्रिय
                  </span>
                </div>
                <p className="text-[11px] text-blue-800">
                  The following shifts have been added to your schedule for Banswara Hub:
                </p>
              </div>

              {/* Weekly Shift Day Cards */}
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {[
                  { date: '19/10 Monday', time: '3:00 PM - 11:00 PM', status: 'Active' },
                  { date: '20/10 Tuesday', time: '3:00 PM - 11:00 PM', status: 'Active' },
                  { date: '21/10 Wednesday', time: '3:00 PM - 11:00 PM', status: 'Active' },
                  { date: '22/10 Thursday', time: '3:00 PM - 11:00 PM', status: 'Active' },
                  { date: '23/10 Friday', time: 'Day Off (साप्ताहिक अवकाश)', status: 'Off' },
                  { date: '24/10 Saturday', time: '3:00 PM - 11:00 PM', status: 'Active' },
                  { date: '25/10 Sunday', time: '3:00 PM - 11:00 PM', status: 'Active' },
                ].map((s, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-xl border flex items-center justify-between text-xs transition-colors ${
                      s.status === 'Off'
                        ? 'bg-slate-50 border-slate-200 text-slate-400'
                        : 'bg-white border-slate-200 text-slate-800 hover:border-blue-300'
                    }`}
                  >
                    <span className="font-bold">{s.date}</span>
                    <span className={`font-mono font-bold ${s.status === 'Off' ? 'text-rose-500' : 'text-blue-700'}`}>
                      {s.time}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs"
              >
                पूर्ण / बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DASHLY EXPRESS MODAL 3: Notifications */}
      {showNotificationsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-black">Notifications (अलर्ट व सूचनाएं)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNotificationsModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-3 text-xs">
              <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-2xl space-y-1">
                <div className="flex items-center justify-between font-bold text-blue-950">
                  <span>4 Shifts Assigned ✓</span>
                  <span className="text-[10px] text-blue-600">आज, 12:01 PM</span>
                </div>
                <p className="text-blue-800 leading-relaxed text-[11px]">
                  आपकी आगामी 4 डिलीवरी शिफ्ट्स बांसवाड़ा सेंट्रल हब (DMMMS02) में निर्धारित कर दी गई हैं।
                </p>
              </div>

              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-1">
                <div className="flex items-center justify-between font-bold text-emerald-950">
                  <span>सुपरवाइज़र QR कैश सेटलमेंट सक्रिय</span>
                  <span className="text-[10px] text-emerald-600">आज, 11:30 AM</span>
                </div>
                <p className="text-emerald-800 leading-relaxed text-[11px]">
                  खुले पैसे की छूट नीति सक्रिय है। यदि आपके पास ₹1000 में से ₹990 है, तो सुपरवाइज़र ₹990 स्वीकार करेगा और ₹10 आपके ऐप में सुरक्षित शेष रहेगा।
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span>हेलमेट व सुरक्षा दिशानिर्देश</span>
                  <span className="text-[10px] text-slate-400">कल</span>
                </div>
                <p className="text-slate-600 leading-relaxed text-[11px]">
                  डिलीवरी के समय सदैव हेलमेट पहनें और स्पीड लिमिट 40 KM/H का पालन करें।
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowNotificationsModal(false)}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs mt-2"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DASHLY EXPRESS MODAL 4: Clean Minimalist Rider Menu (Matching Screenshot + 12h Auto-Off & COD Deposit) */}
      {showMenuDrawer && (
        <div className="fixed inset-0 z-50 flex justify-start bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white max-w-sm w-full h-full shadow-2xl px-6 py-5 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-left duration-200">
            <div className="space-y-6">
              {/* Top Close X Button + Direct Language Toggle */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMenuDrawer(false)}
                    className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors"
                    aria-label="Close Menu"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-no-translate="true"
                    onClick={toggleLanguage}
                    className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 font-black text-xs cursor-pointer transition-colors"
                    title={isHindi ? 'Switch to English' : 'हिंदी में बदलें'}
                  >
                    {isHindi ? 'Switch to English (ENG)' : 'हिंदी में बदलें (हिंदी)'}
                  </button>
                </div>
                <h2 className="text-3xl font-normal text-slate-900 mt-4 tracking-tight">Menu</h2>
                <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-black text-slate-900 truncate">{activeRider.name}</div>
                    <div className="text-[11px] font-mono font-bold text-slate-600">
                      ID: {activeRider.userId}
                      {activeRider.vehicleNumber ? ` · ${activeRider.vehicleNumber}` : ''}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-black shrink-0">
                    {activeRider.branchId}
                  </span>
                </div>
              </div>

              {/* MY STATUS Section (Black bar + Green checkmark toggle) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    MY STATUS
                  </span>
                  {isOnline && (
                    <span className="text-[11px] font-mono font-semibold text-emerald-700">
                      ऑटो-ऑफ: {remainingDutyLabel} शेष
                    </span>
                  )}
                </div>

                <div className="bg-black text-white px-4 py-3.5 rounded-sm flex items-center justify-between">
                  <div>
                    <div className="text-base font-bold leading-tight">
                      {isOnline ? 'Online' : 'Offline'}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {isOnline
                        ? `चेक-इन से 12 घंटे बाद ऑटो-ऑफ (${remainingDutyLabel})`
                        : 'ड्यूटी शुरू करने हेतु QR चेक-इन करें'}
                    </div>
                  </div>

                  {/* Interactive Toggle Pill */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!isOnline) {
                        setShowMenuDrawer(false);
                        setShowCheckInScanner(true);
                        playScannerBeep('beep');
                      } else {
                        MallStore.toggleRiderStatus(activeRider.userId);
                        setIsOnline(false);
                        setActionFeedback('⚪ आप ऑफ-ड्यूटी (Offline) हो चुके हैं।');
                        setFeedbackType('success');
                        setTimeout(() => setActionFeedback(null), 4000);
                      }
                    }}
                    className={`relative w-14 h-7 rounded-full transition-colors p-0.5 flex items-center ${
                      isOnline ? 'bg-[#108A28] justify-end' : 'bg-slate-600 justify-start'
                    }`}
                    title={isOnline ? 'ऑफ-ड्यूटी करें' : 'QR चेक-इन से ऑन करें'}
                  >
                    <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shadow-sm">
                      {isOnline ? (
                        <Check className="w-3.5 h-3.5 text-[#108A28] stroke-[3]" />
                      ) : (
                        <X className="w-3 h-3 text-slate-500" />
                      )}
                    </span>
                  </button>
                </div>
              </div>

              {/* More Section — Clean Flat List with Hairline Dividers */}
              <div className="space-y-1">
                <span className="text-sm font-normal text-slate-600 block pb-1">
                  More
                </span>

                <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                  {/* 1. Rider Profile Row */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowMenuProfileDetails((prev) => !prev)}
                      className="w-full py-4 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <UserCheck className="w-5 h-5 text-slate-800 shrink-0" />
                        <span className="text-base font-normal text-slate-900 truncate">
                          {activeRider.name}
                        </span>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          showMenuProfileDetails ? 'rotate-90' : ''
                        }`}
                      />
                    </button>
                    {showMenuProfileDetails && (
                      <div className="pb-3 pl-9 pr-2 text-xs text-slate-600 space-y-1">
                        <div>ID: <strong className="font-mono text-slate-800">{activeRider.userId}</strong> · हब: <strong>{activeRider.branchId}</strong></div>
                        <div>फोन: <strong className="font-mono text-slate-800">{activeRider.phone}</strong> · शिफ्ट: <strong>{activeRider.scheduledShiftStart || '08:00'}</strong></div>
                      </div>
                    )}
                  </div>

                  {/* 2. Notifications Row */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenuDrawer(false);
                      setShowNotificationsModal(true);
                    }}
                    className="w-full py-4 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="relative shrink-0">
                        <Bell className="w-5 h-5 text-slate-800" />
                        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#0B57D0]" />
                      </div>
                      <div>
                        <div className="text-base font-normal text-slate-900 leading-tight">
                          Notifications
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Announcements and Alerts
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="px-3 py-0.5 rounded-full bg-[#0B57D0] text-white text-xs font-bold">
                        1
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>

                  {/* 3. Shift Schedule Row */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenuDrawer(false);
                      setShowScheduleModal(true);
                    }}
                    className="w-full py-4 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <Calendar className="w-5 h-5 text-slate-800 shrink-0" />
                      <div>
                        <div className="text-base font-normal text-slate-900 leading-tight">
                          Shift Schedule
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Upcoming and Past shifts
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  {/* 4. Delivery History Row */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenuDrawer(false);
                      setHistoryDateFilter('TODAY');
                      setRiderViewMode('order_history');
                    }}
                    className="w-full py-4 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <History className="w-5 h-5 text-slate-800 shrink-0" />
                      <div>
                        <div className="text-base font-normal text-slate-900 leading-tight">
                          Delivery History
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Delivery History in the last 24 hours
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  {/* 5. Delivery Summary Row */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenuDrawer(false);
                      setHistoryDateFilter('CYCLE_20_TO_20');
                      setRiderViewMode('order_history');
                    }}
                    className="w-full py-4 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <ClipboardList className="w-5 h-5 text-slate-800 shrink-0" />
                      <div>
                        <div className="text-base font-normal text-slate-900 leading-tight">
                          Delivery Summary
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Delivery Summary of day/month
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  {/* 6. COD Cash Deposit (QR & 2-Way OTP) */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowMenuCashOptions((prev) => !prev)}
                      className="w-full py-4 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <QrCode className="w-5 h-5 text-slate-800 shrink-0" />
                        <div>
                          <div className="text-base font-normal text-slate-900 leading-tight">
                            COD कैश जमा (QR व OTP)
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            हाथ में नकद: ₹{activeRider.currentCodCashInHand.toFixed(0)} · सीमा ₹{codLimit}
                          </div>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          showMenuCashOptions ? 'rotate-90' : ''
                        }`}
                      />
                    </button>

                    {showMenuCashOptions && (
                      <div className="pb-3 pl-9 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowMenuDrawer(false);
                            setShowQrModal(true);
                          }}
                          className="flex-1 py-2 px-3 bg-slate-900 text-amber-400 font-bold text-xs rounded-lg"
                        >
                          QR कोड से जमा
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowMenuDrawer(false);
                            handleInitiateCashHandover();
                          }}
                          className="flex-1 py-2 px-3 bg-slate-100 text-slate-800 font-bold text-xs rounded-lg border border-slate-200"
                        >
                          2-Way OTP
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 space-y-3 border-t border-slate-200 mt-4">
              <button
                type="button"
                onClick={handleRiderLogout}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>लॉगआउट (Logout)</span>
              </button>
              <div className="text-center text-[10px] text-slate-400">
                DASHLY SUPER MALL · {activeRider.branchId} हब · गाढ़ी कोर्ट, बांसवाड़ा
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* USER SPEC: CAMERA & LASER SCANNER MODAL (Table-B & Barcode) */}
      {/* ======================================================== */}
      {/* ======================================================== */}
      {/* USER SPEC: SINGLE-SCREEN PARCEL SCANNER (Table-B & Barcode) */}
      {/* (NO 3 tabs — strictly single unified dispatch scanner)    */}
      {/* ======================================================== */}
      {showCameraScanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/90 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border-2 border-amber-400 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col max-h-[94vh]">
            {/* Modal Header */}
            <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center font-black shadow-md">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">
                    {scannerMode === 'parcel_barcode'
                      ? '📦 पार्सल बारकोड लेज़र स्कैनर'
                      : '📷 टेबल-B स्क्रीन QR स्कैनर'}
                  </h4>
                  <p className="text-[11px] text-amber-300">
                    {scannerMode === 'parcel_barcode'
                      ? 'पार्सल स्टीकर या 3-अंकों के कोड पर कैमरा रखें'
                      : 'टेबल-B के टैबलेट पर लगे QR कोड पर कैमरा रखें'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCameraScanner(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Viewfinder Screen (SINGLE UNIFIED SCREEN - NO 3 TABS) */}
            <div className="relative p-6 bg-black flex-1 flex flex-col items-center justify-center min-h-[280px] overflow-hidden select-none">
              <div className="absolute inset-0 bg-gradient-to-b from-slate-950 via-slate-900 to-black opacity-85" />
              <div
                className="absolute inset-0 opacity-15"
                style={{
                  backgroundImage: 'radial-gradient(circle, #f59e0b 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              />

              {/* Viewfinder Target Frame */}
              <div className="relative w-64 h-64 border-2 border-amber-400/70 rounded-3xl overflow-hidden flex items-center justify-center shadow-2xl bg-slate-950/40">
                <div className="absolute top-2 left-2 w-7 h-7 border-t-4 border-l-4 border-amber-400 rounded-tl-xl" />
                <div className="absolute top-2 right-2 w-7 h-7 border-t-4 border-r-4 border-amber-400 rounded-tr-xl" />
                <div className="absolute bottom-2 left-2 w-7 h-7 border-b-4 border-l-4 border-amber-400 rounded-bl-xl" />
                <div className="absolute bottom-2 right-2 w-7 h-7 border-b-4 border-r-4 border-amber-400 rounded-br-xl" />

                {/* Animated Red Laser Scan Line */}
                <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_18px_#ef4444] animate-bounce" />

                {/* Center Target Info */}
                <div className="text-center p-4 z-10">
                  {scannerMode === 'parcel_barcode' ? (
                    <>
                      <Barcode className="w-16 h-16 text-emerald-400/80 mx-auto animate-pulse" />
                      <div className="text-[11px] font-black text-emerald-200 mt-2.5 bg-slate-900/90 px-3 py-1 rounded-xl border border-emerald-400/40">
                        पार्सल स्टीकर बारकोड को बीच में लाएं
                      </div>
                    </>
                  ) : (
                    <>
                      <QrCode className="w-16 h-16 text-amber-400/80 mx-auto animate-pulse" />
                      <div className="text-[11px] font-black text-amber-200 mt-2.5 bg-slate-900/90 px-3 py-1 rounded-xl border border-amber-400/40">
                        टेबल-B के टैबलेट QR को बीच में लाएं
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Laser Status Line */}
              <div className="mt-4 flex items-center gap-2 text-xs text-amber-400 font-mono bg-slate-950/80 px-3 py-1 rounded-full border border-amber-400/30">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                <span>📷 लेज़र कैमरा सक्रिय (AI Auto-Scan On)</span>
              </div>
            </div>

            {/* Quick Action Simulation Controls */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 space-y-3">
              {scannerMode === 'tableB_qr' ? (
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>⚡ टेबल-B QR स्कैन सिमुलेशन:</span>
                    <span className="text-amber-400">अनुशंसा: B-2</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {['B2', 'B1', 'B3', 'B4'].map((binKey) => (
                      <button
                        key={binKey}
                        type="button"
                        onClick={() => handleScanTableBQr(binKey)}
                        className={`py-2.5 px-3 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-1.5 ${
                          binKey === 'B2'
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 ring-2 ring-amber-300 shadow-md scale-105'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>बॉक्स {binKey}</span>
                      </button>
                    ))}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-2 text-center">
                    💡 जैसे ही आप टेबल-B के टैबलेट पर लगे QR को स्कैन करेंगे, स्क्रीन स्वतः पार्सल बारकोड स्कैनर पर चली जाएगी।
                  </div>
                </div>
              ) : (
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-2">
                    ⚡ त्वरित पार्सल बारकोड स्कैन:
                  </div>
                  {activeScanTargetOrder ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (tripState.isTripStarted) {
                          handleDoorstepScan(activeScanTargetOrder);
                        } else {
                          handleVerifyPickupBarcode(activeScanTargetOrder.riderWorkflow.parcelBarcode);
                        }
                        setShowCameraScanner(false);
                      }}
                      className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-md flex items-center justify-center gap-2"
                    >
                      <Barcode className="w-4 h-4" />
                      <span>
                        लक्ष्य पार्सल स्कैन करें: {activeScanTargetOrder.riderWorkflow.parcelBarcode} (#{extractShortCode(activeScanTargetOrder.riderWorkflow.parcelBarcode, activeScanTargetOrder.orderId)})
                      </span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {clusterOrders.map((ord, i) => {
                        const isLoaded = pickupScannedBarcodes[ord.riderWorkflow.parcelBarcode];
                        return (
                          <button
                            key={ord.orderId}
                            type="button"
                            onClick={() => {
                              if (tripState.isTripStarted) {
                                handleDoorstepScan(ord);
                              } else {
                                handleVerifyPickupBarcode(ord.riderWorkflow.parcelBarcode);
                              }
                              setShowCameraScanner(false);
                            }}
                            className={`p-2.5 rounded-xl text-left text-xs font-mono border transition-all ${
                              isLoaded
                                ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                            }`}
                          >
                            <span className="font-black text-amber-400 block">
                              ऑर्डर {['A', 'B', 'C'][i] || i + 1}
                            </span>
                            <span className="text-[11px] text-slate-200 font-bold truncate block">
                              #{extractShortCode(ord.riderWorkflow.parcelBarcode, ord.orderId)}
                            </span>
                            <span className="text-[9px] text-slate-400 block mt-0.5">
                              {isLoaded ? '✓ लोड' : 'स्कैन करें'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SEPARATE DEDICATED SUPERVISOR DUTY CHECK-IN SCANNER MODAL */}
      {/* ======================================================== */}
      {showCheckInScanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/90 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border-2 border-emerald-400 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col max-h-[94vh]">
            {/* Modal Header */}
            <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-400 to-teal-500 text-slate-950 flex items-center justify-center font-black shadow-md">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">
                    🏢 सुपरवाइज़र ड्यूटी चेक-इन (Check In)
                  </h4>
                  <p className="text-[11px] text-emerald-300">
                    वेयरहाउस सुपरवाइज़र के कंप्यूटर/टैब पर लगा ड्यूटी QR स्कैन करें
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckInScanner(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Viewfinder Screen */}
            <div className="relative p-6 bg-black flex-1 flex flex-col items-center justify-center min-h-[280px] overflow-hidden select-none">
              <div className="absolute inset-0 bg-gradient-to-b from-slate-950 via-slate-900 to-black opacity-85" />
              <div
                className="absolute inset-0 opacity-15"
                style={{
                  backgroundImage: 'radial-gradient(circle, #10b981 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              />

              <div className="relative w-64 h-64 border-2 border-emerald-400/70 rounded-3xl overflow-hidden flex items-center justify-center shadow-2xl bg-slate-950/40">
                <div className="absolute top-2 left-2 w-7 h-7 border-t-4 border-l-4 border-emerald-400 rounded-tl-xl" />
                <div className="absolute top-2 right-2 w-7 h-7 border-t-4 border-r-4 border-emerald-400 rounded-tr-xl" />
                <div className="absolute bottom-2 left-2 w-7 h-7 border-b-4 border-l-4 border-emerald-400 rounded-bl-xl" />
                <div className="absolute bottom-2 right-2 w-7 h-7 border-b-4 border-r-4 border-emerald-400 rounded-br-xl" />
                <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_18px_#10b981] animate-bounce" />

                <div className="text-center p-4 z-10">
                  <Building2 className="w-16 h-16 text-emerald-400/80 mx-auto animate-pulse" />
                  <div className="text-[11px] font-black text-emerald-200 mt-2.5 bg-slate-900/90 px-3 py-1 rounded-xl border border-emerald-400/40">
                    सुपरवाइज़र ड्यूटी QR को बीच में लाएं
                  </div>
                  <div className="text-[9px] text-slate-400 mt-1">
                    शिफ्ट: {activeRider.scheduledShiftStart || '08:00 AM'} (±30 मिनट वैध)
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 text-xs text-emerald-400 font-mono bg-slate-950/80 px-3 py-1 rounded-full border border-emerald-400/30">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                <span>📷 लेज़र कैमरा सक्रिय (सुपरवाइज़र QR चेक-इन)</span>
              </div>
            </div>

            {/* Simulation controls */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 space-y-3">
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-2 flex items-center justify-between">
                <span>🏢 चेक-इन टेस्ट सिमुलेशन (±30m नियम):</span>
                <span className="text-emerald-400">शिफ्ट: {activeRider.scheduledShiftStart || '08:00 AM'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleScanSupervisorDutyQr(8 * 60 + 5)}
                  className="py-2.5 px-3 rounded-xl font-black text-xs transition-all bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md flex flex-col items-center justify-center gap-1 text-center"
                >
                  <span className="flex items-center gap-1 font-black">
                    <CheckCircle2 className="w-3.5 h-3.5" /> 08:05 AM
                  </span>
                  <span className="text-[10px] font-bold opacity-90">✅ ऑन-टाइम (स्वीकृत)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleScanSupervisorDutyQr(7 * 60 + 15)}
                  className="py-2.5 px-3 rounded-xl font-black text-xs transition-all bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-700 shadow-xs flex flex-col items-center justify-center gap-1 text-center"
                >
                  <span className="flex items-center gap-1 font-black">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400" /> 07:15 AM
                  </span>
                  <span className="text-[10px] font-bold text-rose-400">❌ 45m जल्दी (अस्वीकृत)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleScanSupervisorDutyQr(8 * 60 + 45)}
                  className="py-2.5 px-3 rounded-xl font-black text-xs transition-all bg-amber-950/80 hover:bg-amber-900 text-amber-300 border border-amber-700 shadow-xs flex flex-col items-center justify-center gap-1 text-center"
                >
                  <span className="flex items-center gap-1 font-black">
                    <Clock className="w-3.5 h-3.5 text-amber-400" /> 08:45 AM
                  </span>
                  <span className="text-[10px] font-bold text-amber-400">❌ 45m देर (अस्वीकृत)</span>
                </button>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => handleScanSupervisorDutyQr()}
                  className="text-[11px] text-emerald-400 hover:text-emerald-300 font-bold underline flex items-center gap-1"
                >
                  <span>⏱️ लाइव वर्तमान समय से QR स्कैन करें</span>
                </button>
                <span className="text-[10px] text-slate-400">
                  नियम: केवल 07:30 AM से 08:30 AM तक ही ड्यूटी ऑन होगी
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
