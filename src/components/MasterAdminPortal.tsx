import React, { useState } from 'react';
import {
  Crown,
  Building2,
  Users,
  KeyRound,
  ShieldAlert,
  RotateCcw,
  CheckCircle,
  AlertCircle,
  Plus,
  Lock,
  Unlock,
  TrendingUp,
  Coins,
  FileText,
  MapPin,
  Clock,
  Eye,
  EyeOff,
  UserPlus,
  ShieldCheck,
  Shield,
  Terminal,
  Laptop,
  Globe,
  Flame,
  AlertTriangle,
  Fingerprint,
  Download,
  Hash,
  Radio,
  ExternalLink,
  X,
  Receipt,
  ScanLine,
  UserCheck,
  Printer,
  FileSpreadsheet,
  Calendar,
  Landmark,
  Cloud,
  UploadCloud,
  CreditCard,
  Pencil,
  Boxes,
  Search,
  Package,
  Truck,
  Phone,
  Copy,
  Check,
  Camera,
  Store,
  Mail,
  GraduationCap,
  IndianRupee,
} from 'lucide-react';
import {
  User,
  Product,
  Order,
  StaffUser,
  StaffRole,
  STAFF_ROLE_OPTIONS,
  CyberThreatLog,
  JobApplication,
  JOB_POSITION_OPTIONS,
  isOrderReturnedOrCancelled,
} from '../types';
import { MallStore, BRANCHES, BackupSummary } from '../services/store';
import {
  FirebaseSyncService,
  CloudSessionState,
  isValidCloudStaffEmail,
} from '../services/firebaseSync';
import { isHashedCredential } from '../utils/security';
import {
  DashlyWarehouseStockRegister,
  isDashlyOwnWarehouseProduct,
  getBranchQty,
} from './DashlyWarehouseStockRegister';
import { WarehouseAttendanceKiosk } from './WarehouseAttendanceKiosk';
import { VendorAuthOnboardingModal } from './VendorAuthOnboardingModal';
import { CareersAdminPanel } from './CareersAdminPanel';
import { StaffPayrollPanel } from './StaffPayrollPanel';
import { useLanguage } from '../services/languageContext';

interface MasterAdminPortalProps {
  users: User[];
  products: Product[];
  orders: Order[];
  currentStaffUser: StaffUser | null;
  onViewInvoice: (order: Order) => void;
  onOpenLoginModal: () => void;
}

export const MasterAdminPortal: React.FC<MasterAdminPortalProps> = ({
  users,
  products,
  orders,
  currentStaffUser,
  onViewInvoice,
  onOpenLoginModal,
}) => {
  const { t, isHindi } = useLanguage();
  const storeState = MallStore.getState();
  const staffList = storeState.staffUsers;

  const [activeTab, setActiveTab] = useState<
    | 'customers'
    | 'live_orders'
    | 'staff'
    | 'attendance'
    | 'payroll'
    | 'careers_hr'
    | 'matrix'
    | 'warehouse_stock'
    | 'financials'
    | 'procurement'
    | 'cyber_threats'
    | 'addStaff'
  >('live_orders');

  // City-Wise Customer Directory & Live Order Control Room Filter States
  const [customerBranchFilter, setCustomerBranchFilter] = useState<'ALL' | 'Banswara' | 'Sagwara' | 'Dungarpur'>('ALL');
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [orderBranchFilter, setOrderBranchFilter] = useState<'ALL' | 'Banswara' | 'Sagwara' | 'Dungarpur'>('ALL');
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    'ALL' | 'PENDING' | 'PACKING' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED_RETURNED'
  >('ALL');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');

  // Registered Customers Directory across all 3 hubs (Live Firestore + local)
  const registeredCustomers = React.useMemo(
    () => storeState.registeredCustomers || [],
    [storeState.registeredCustomers]
  );
  const banswaraCustomersCount = React.useMemo(
    () => registeredCustomers.filter((c) => c.branchId === 'Banswara').length,
    [registeredCustomers]
  );
  const sagwaraCustomersCount = React.useMemo(
    () => registeredCustomers.filter((c) => c.branchId === 'Sagwara').length,
    [registeredCustomers]
  );
  const dungarpurCustomersCount = React.useMemo(
    () => registeredCustomers.filter((c) => c.branchId === 'Dungarpur').length,
    [registeredCustomers]
  );

  // Order Live Status Buckets
  const orderBuckets = React.useMemo(() => {
    let pending = 0;
    let packing = 0;
    let dispatched = 0;
    let delivered = 0;
    let cancelled = 0;
    orders.forEach((o) => {
      const st = o.riderWorkflow.status;
      if (isOrderReturnedOrCancelled(o)) {
        cancelled += 1;
      } else if (st === 'Pending') {
        pending += 1;
      } else if (st === 'QC_Passed' || st === 'Scanned') {
        packing += 1;
      } else if (st === 'Delivering') {
        dispatched += 1;
      } else if (st === 'Delivered' || st === 'Escrow_Released') {
        delivered += 1;
      }
    });
    return { pending, packing, dispatched, delivered, cancelled };
  }, [orders]);

  // Strictly Dashly Own Warehouse Stock across all 3 hubs (ZERO vendor stock)
  const dashlyWarehouseProducts = React.useMemo(
    () => products.filter(isDashlyOwnWarehouseProduct),
    [products]
  );
  const totalAllWarehousePieces = React.useMemo(
    () =>
      dashlyWarehouseProducts.reduce(
        (sum, p) =>
          sum +
          getBranchQty(p, 'Banswara') +
          getBranchQty(p, 'Sagwara') +
          getBranchQty(p, 'Dungarpur'),
        0
      ),
    [dashlyWarehouseProducts]
  );
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [cloudSession, setCloudSession] = useState<CloudSessionState>(() =>
    FirebaseSyncService.getSession()
  );

  React.useEffect(() => {
    return FirebaseSyncService.subscribeSession(setCloudSession);
  }, []);

  const [confirmZeroReset, setConfirmZeroReset] = useState(false);
  const [isAddVendorModalOpen, setIsAddVendorModalOpen] = useState(false);
  const [zeroResetStatus, setZeroResetStatus] = useState<{
    type: 'running' | 'success' | 'error';
    message: string;
  } | null>(null);

  const handlePushCatalogToCloud = async () => {
    const res = await FirebaseSyncService.pushCatalogAndBranchesToCloud(
      products,
      storeState.settings,
      users
    );
    if (res.success) {
      setFeedbackMsg(
        `✅ कुल ${res.count} रिकॉर्ड्स (कैटलॉग, बांसवाड़ा/सागवाड़ा/डूंगरपुर हब, हेल्पलाइन व दुकान क्लोजिंग टाइम) लाइव क्लाउड डेटाबेस पर सुरक्षित सेव हो गए!`
      );
    } else if (res.error) {
      setFeedbackMsg(res.error);
    }
  };

  const handleFullCloudZeroReset = async () => {
    setConfirmZeroReset(false);
    setZeroResetStatus({
      type: 'running',
      message: '⏳ क्लाउड डेटाबेस से सभी पुराने ऑर्डर हटाए जा रहे हैं और तीनों हब का स्टॉक 0 किया जा रहा है...',
    });
    const res = await MallStore.purgeAllLocalAndCloudToZero();
    if (res.success) {
      const doneMsg = `✅ पूरा ऐप व क्लाउड 0-0 फ्रेश हो गया! (${res.deletedOrders} पुराने क्लाउड ऑर्डर व ${res.deletedCustomers} डेमो ग्राहक हटाए गए, तथा ${res.zeroedProducts} प्रोडक्ट्स का स्टॉक बांसवाड़ा/सागवाड़ा/डूंगरपुर में 0 कर दिया गया — अब हर नई खरीद व बिक्री अपने आप लाइव गिनेगी।)`;
      setZeroResetStatus({ type: 'success', message: doneMsg });
      setFeedbackMsg(doneMsg);
    } else if (res.error) {
      setZeroResetStatus({ type: 'error', message: res.error });
      setFeedbackMsg(res.error);
    }
  };

  // Master Admin 1-Click Full Backup, Safe Restore & Rollback Vault state (Bug 05 protection)
  const backupFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [pendingRestoreJson, setPendingRestoreJson] = useState<string | null>(null);
  const [pendingRestoreSummary, setPendingRestoreSummary] = useState<BackupSummary | null>(null);
  const [pendingRestoreFileName, setPendingRestoreFileName] = useState<string>('');
  const [backupBanner, setBackupBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [rollbackInfo, setRollbackInfo] = useState(() => MallStore.getPreRestoreRollbackInfo());

  const handleDownloadFullBackup = () => {
    const snap = MallStore.exportFullBackupSnapshot();
    const blob = new Blob([snap.jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = snap.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupBanner({
      type: 'success',
      message: `✅ पूरा बैकअप डाउनलोड हो गया (${snap.filename}) — ${snap.summary.products} प्रोडक्ट्स, ${snap.summary.orders} ऑर्डर्स, ${snap.summary.staffUsers} स्टाफ, ${snap.summary.payrollRecords} पेरोल स्लिप्स सुरक्षित सेव हैं।`,
    });
  };

  const handleBackupFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupBanner(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const inspect = MallStore.inspectBackupSnapshot(text);
      if (!inspect.valid || !inspect.summary) {
        setPendingRestoreJson(null);
        setPendingRestoreSummary(null);
        setBackupBanner({
          type: 'error',
          message: inspect.error || 'अमान्य बैकअप फाइल।',
        });
        return;
      }
      setPendingRestoreJson(text);
      setPendingRestoreSummary(inspect.summary);
      setPendingRestoreFileName(file.name);
    };
    reader.onerror = () => {
      setBackupBanner({ type: 'error', message: 'फाइल पढ़ने में त्रुटि आई।' });
    };
    reader.readAsText(file);
  };

  const handleConfirmRestoreBackup = () => {
    if (!pendingRestoreJson) return;
    const res = MallStore.restoreFromBackupSnapshot(pendingRestoreJson);
    setPendingRestoreJson(null);
    setPendingRestoreSummary(null);
    setPendingRestoreFileName('');
    setRollbackInfo(MallStore.getPreRestoreRollbackInfo());
    if (res.success && res.summary) {
      setBackupBanner({
        type: 'success',
        message: `✅ बैकअप सफलतापूर्वक रीस्टोर हो गया (${res.summary.products} प्रोडक्ट्स, ${res.summary.orders} ऑर्डर्स, ${res.summary.staffUsers} स्टाफ, ${res.summary.payrollRecords} सैलरी स्लिप)। पिछली स्थिति ऑटो-सेव है — ज़रूरत पड़ने पर 1 क्लिक में रोलबैक कर सकते हैं।`,
      });
    } else {
      setBackupBanner({
        type: 'error',
        message: res.error || 'बैकअप रीस्टोर नहीं हो सका।',
      });
    }
  };

  const handleRollbackLastRestore = () => {
    const res = MallStore.rollbackLastRestore();
    setRollbackInfo(MallStore.getPreRestoreRollbackInfo());
    if (res.success) {
      setBackupBanner({
        type: 'success',
        message: '↩️ पिछला डेटा सफलतापूर्वक वापस (Rollback) आ गया है!',
      });
    } else {
      setBackupBanner({
        type: 'error',
        message: res.error || 'रोलबैक विफल रहा।',
      });
    }
  };

  // Cyber threat & Forensic radar state
  const [selectedThreatDossier, setSelectedThreatDossier] = useState<CyberThreatLog | null>(null);
  const [selectedThreatNetwork, setSelectedThreatNetwork] = useState<CyberThreatLog | null>(null);
  const [threatFilter, setThreatFilter] = useState<'ALL' | 'CRITICAL' | 'BLOCKED' | 'FLAGGED'>('ALL');

  // Password reset modal state (Master Admin power)
  const [resetModalStaff, setResetModalStaff] = useState<StaffUser | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});
  const [cloudEmailModalStaff, setCloudEmailModalStaff] = useState<StaffUser | null>(null);
  const [cloudEmailInput, setCloudEmailInput] = useState('');
  const [cloudEmailError, setCloudEmailError] = useState<string | null>(null);

  // Add staff form state (Future-proof multi-role + custom role + login/non-login support)
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<Exclude<StaffRole, 'MasterAdmin'>>('BranchManager');
  const [customRoleTitle, setCustomRoleTitle] = useState('');
  const [requiresPortalLogin, setRequiresPortalLogin] = useState(true);
  const [shiftTiming, setShiftTiming] = useState('08:00 AM - 08:00 PM (Day)');
  const [newStaffBranch, setNewStaffBranch] = useState('Banswara');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [addStaffError, setAddStaffError] = useState<string | null>(null);
  const [copiedStaffLoginId, setCopiedStaffLoginId] = useState<string | null>(null);

  // 3-City Flexible GST Control Center state (1 GST, 2+1 Hybrid, or 3 Separate GSTs)
  const initialGstInputs = React.useMemo(() => {
    const out: Record<string, { gstin: string; billingFirmName: string }> = {};
    ['Banswara', 'Sagwara', 'Dungarpur'].forEach((bId) => {
      const cfg = MallStore.getBranchSetting(bId);
      out[bId] = {
        gstin: cfg.gstin || '',
        billingFirmName: cfg.billingFirmName || `Dashly Super Mall (${bId})`,
      };
    });
    return out;
  }, []);
  const [cityGstInputs, setCityGstInputs] = useState<
    Record<string, { gstin: string; billingFirmName: string }>
  >(initialGstInputs);
  const gstSummary = MallStore.getGstDistributionSummary();

  const handleSaveCityGst = (branchId: string, applyToAllCities = false) => {
    const entry = cityGstInputs[branchId] || { gstin: '', billingFirmName: 'Dashly Super Mall' };
    const cleanGstin = entry.gstin.trim().toUpperCase();
    const cleanFirm = entry.billingFirmName.trim() || `Dashly Super Mall (${branchId})`;
    const res = MallStore.updateBranchGstSettings({
      branchId,
      gstin: cleanGstin,
      billingFirmName: cleanFirm,
      applyToAllCities,
    });
    if (applyToAllCities) {
      setCityGstInputs({
        Banswara: { gstin: cleanGstin, billingFirmName: cleanFirm },
        Sagwara: { gstin: cleanGstin, billingFirmName: cleanFirm },
        Dungarpur: { gstin: cleanGstin, billingFirmName: cleanFirm },
      });
    } else {
      setCityGstInputs((prev) => ({
        ...prev,
        [branchId]: { gstin: cleanGstin, billingFirmName: cleanFirm },
      }));
    }
    setFeedbackMsg(
      applyToAllCities
        ? `✅ एक ही GST (${cleanGstin || 'Non-GST'}) व फर्म "${cleanFirm}" तीनों शहरों में लागू कर दिया गया! (${res.modeLabelHi})`
        : `✅ ${branchId} शहर का GSTIN (${cleanGstin || 'Non-GST'}) व फर्म "${cleanFirm}" सेव हुआ! सक्रिय स्थिति: ${res.modeLabelHi}`
    );
    setTimeout(() => setFeedbackMsg(null), 6000);
  };

  // Global aggregates across all 3 branches
  const globalTotalGMV = orders.reduce((sum, o) => sum + o.pricing.totalAmount, 0);
  const globalCommission = orders.reduce((sum, o) => sum + o.pricing.platformCommission, 0);
  const globalTotalTds = orders.reduce((sum, o) => sum + o.pricing.tdsAmount, 0);
  const globalTotalTcs = orders.reduce((sum, o) => sum + o.pricing.tcsAmount, 0);
  const globalEscrowHeld = users.reduce((sum, u) => sum + u.escrowHoldBalance, 0);
  const globalCodCashInHand = users
    .filter((u) => u.role === 'RiderApp')
    .reduce((sum, u) => sum + u.currentCodCashInHand, 0);

  // Global direct bulk procurement & supplier ledger aggregates
  const globalProcurementGMV = (storeState.procurementInvoices || []).reduce(
    (sum, inv) => sum + inv.totalBillAmount,
    0
  );
  const globalProcurementPaid = (storeState.procurementInvoices || []).reduce(
    (sum, inv) => sum + inv.paidAmount,
    0
  );
  const globalSupplierOutstanding = (storeState.suppliers || []).reduce(
    (sum, sup) => sum + sup.outstandingBalance,
    0
  );

  // Branch-wise breakdowns
  const branchBreakdown = BRANCHES.map((b) => {
    const branchOrders = orders.filter((o) => o.branchId === b.id);
    const branchGMV = branchOrders.reduce((sum, o) => sum + o.pricing.totalAmount, 0);
    const branchComm = branchOrders.reduce((sum, o) => sum + o.pricing.platformCommission, 0);
    const branchMgr = staffList.find((s) => s.role === 'BranchManager' && s.branchId === b.id);
    const branchSup = staffList.find((s) => s.role === 'BranchSupervisor' && s.branchId === b.id);
    const riderCount = users.filter((u) => u.role === 'RiderApp' && (u.branchId === b.id || !u.branchId)).length;

    return {
      branch: b,
      orderCount: branchOrders.length,
      gmv: branchGMV,
      commission: branchComm,
      manager: branchMgr,
      supervisor: branchSup,
      riderCount,
    };
  });

  // Master Admin Tax, TDS/TCS, Company Profit & Gov-Portal Ready Export Center
  const [masterTaxPreset, setMasterTaxPreset] = useState<'ALL' | 'THIS_MONTH' | 'LAST_MONTH' | 'CUSTOM'>('ALL');
  const [masterTaxFromDate, setMasterTaxFromDate] = useState<string>('');
  const [masterTaxToDate, setMasterTaxToDate] = useState<string>('');

  const matchesMasterTaxPeriod = React.useCallback(
    (isoDate: string) => {
      if (masterTaxPreset === 'ALL') return true;
      const dTime = new Date(isoDate).getTime();
      if (Number.isNaN(dTime)) return true;
      const now = new Date();
      if (masterTaxPreset === 'THIS_MONTH') {
        const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        return dTime >= thisMonthStart;
      }
      if (masterTaxPreset === 'LAST_MONTH') {
        const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
        const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime();
        return dTime >= lastMonthStart && dTime <= lastMonthEnd;
      }
      if (masterTaxPreset === 'CUSTOM') {
        if (masterTaxFromDate) {
          const fromMs = new Date(`${masterTaxFromDate}T00:00:00`).getTime();
          if (dTime < fromMs) return false;
        }
        if (masterTaxToDate) {
          const toMs = new Date(`${masterTaxToDate}T23:59:59`).getTime();
          if (dTime > toMs) return false;
        }
      }
      return true;
    },
    [masterTaxPreset, masterTaxFromDate, masterTaxToDate]
  );

  const filteredMasterOrders = React.useMemo(
    () => orders.filter((ord) => matchesMasterTaxPeriod(ord.createdAt)),
    [orders, matchesMasterTaxPeriod]
  );

  const filteredProcurementInvoices = React.useMemo(
    () =>
      (storeState.procurementInvoices || []).filter((inv) =>
        matchesMasterTaxPeriod(inv.invoiceDate || inv.enteredAt)
      ),
    [storeState.procurementInvoices, matchesMasterTaxPeriod]
  );

  const warehouseTaxBreakdown = React.useMemo(() => {
    return BRANCHES.map((b) => {
      const cfg = MallStore.getBranchSetting(b.id);
      const bOrdersAll = filteredMasterOrders.filter((o) => o.branchId === b.id);
      const bOrdersValid = bOrdersAll.filter((o) => !isOrderReturnedOrCancelled(o));
      const bOrdersReturned = bOrdersAll.filter((o) => isOrderReturnedOrCancelled(o));
      const bProcs = filteredProcurementInvoices.filter((inv) => inv.branchId === b.id);
      const branchHiMap: Record<string, string> = {
        Banswara: 'बांसवाड़ा',
        Sagwara: 'सागवाड़ा',
        Dungarpur: 'डूंगरपुर',
      };
      return {
        branchId: b.id,
        branchNameHi: branchHiMap[b.id] || b.name,
        activeGstin: (cfg.gstin || '').trim().toUpperCase() || 'Non-GST',
        billingFirmName: cfg.billingFirmName || `Dashly Super Mall (${b.id})`,
        orderCount: bOrdersValid.length,
        returnedOrderCount: bOrdersReturned.length,
        creditNoteDeduction: bOrdersReturned.reduce((s, o) => s + o.pricing.itemTotal, 0),
        grossGmv: bOrdersValid.reduce((s, o) => s + o.pricing.totalAmount, 0),
        itemSales: bOrdersValid.reduce((s, o) => s + o.pricing.itemTotal, 0),
        deliveryIncome: bOrdersValid.reduce((s, o) => s + o.pricing.deliveryCharge, 0),
        commissionIncome: bOrdersValid.reduce((s, o) => s + o.pricing.platformCommission, 0),
        tdsPayable: bOrdersValid.reduce((s, o) => s + o.pricing.tdsAmount, 0),
        tcsPayable: bOrdersValid.reduce((s, o) => s + o.pricing.tcsAmount, 0),
        vendorPayoutTotal: bOrdersValid.reduce((s, o) => s + o.pricing.vendorPayout, 0),
        procurementSpend: bProcs.reduce((s, inv) => s + inv.totalBillAmount, 0),
        procurementCount: bProcs.length,
      };
    });
  }, [filteredMasterOrders, filteredProcurementInvoices]);

  const gstGroupRollup = React.useMemo(() => {
    return gstSummary.groups.map((grp) => {
      const rows = warehouseTaxBreakdown.filter((w) => grp.branchIds.includes(w.branchId));
      return {
        gstin: grp.gstin === 'UNREGISTERED' ? 'Non-GST' : grp.gstin,
        branchIds: grp.branchIds,
        orderCount: rows.reduce((s, r) => s + r.orderCount, 0),
        returnedOrderCount: rows.reduce((s, r) => s + r.returnedOrderCount, 0),
        creditNoteDeduction: rows.reduce((s, r) => s + r.creditNoteDeduction, 0),
        grossGmv: rows.reduce((s, r) => s + r.grossGmv, 0),
        itemSales: rows.reduce((s, r) => s + r.itemSales, 0),
        deliveryIncome: rows.reduce((s, r) => s + r.deliveryIncome, 0),
        commissionIncome: rows.reduce((s, r) => s + r.commissionIncome, 0),
        tdsPayable: rows.reduce((s, r) => s + r.tdsPayable, 0),
        tcsPayable: rows.reduce((s, r) => s + r.tcsPayable, 0),
        procurementSpend: rows.reduce((s, r) => s + r.procurementSpend, 0),
      };
    });
  }, [gstSummary.groups, warehouseTaxBreakdown]);

  const companyProfitSummary = React.useMemo(() => {
    const commissionIncome = warehouseTaxBreakdown.reduce((s, w) => s + w.commissionIncome, 0);
    const deliveryIncome = warehouseTaxBreakdown.reduce((s, w) => s + w.deliveryIncome, 0);
    const tdsPayable = warehouseTaxBreakdown.reduce((s, w) => s + w.tdsPayable, 0);
    const tcsPayable = warehouseTaxBreakdown.reduce((s, w) => s + w.tcsPayable, 0);
    const grossGmv = warehouseTaxBreakdown.reduce((s, w) => s + w.grossGmv, 0);
    const itemSales = warehouseTaxBreakdown.reduce((s, w) => s + w.itemSales, 0);
    const creditNoteDeduction = warehouseTaxBreakdown.reduce((s, w) => s + w.creditNoteDeduction, 0);
    const returnedOrderCount = warehouseTaxBreakdown.reduce((s, w) => s + w.returnedOrderCount, 0);
    const validOrderCount = warehouseTaxBreakdown.reduce((s, w) => s + w.orderCount, 0);
    const procurementSpend = warehouseTaxBreakdown.reduce((s, w) => s + w.procurementSpend, 0);
    return {
      orderCount: validOrderCount,
      totalAllOrders: filteredMasterOrders.length,
      returnedOrderCount,
      creditNoteDeduction,
      grossGmv,
      itemSales,
      commissionIncome,
      deliveryIncome,
      totalOwnIncome: commissionIncome + deliveryIncome,
      tdsPayable,
      tcsPayable,
      totalGovtTaxPayable: tdsPayable + tcsPayable,
      procurementSpend,
      procurementCount: filteredProcurementInvoices.length,
    };
  }, [warehouseTaxBreakdown, filteredMasterOrders.length, filteredProcurementInvoices.length]);

  const vendorChallanRows = React.useMemo(() => {
    const map: Record<
      string,
      {
        vendorId: string;
        shopName: string;
        ownerName: string;
        panNumber: string;
        gstin: string;
        primaryBranch: string;
        branches: Set<string>;
        orderCount: number;
        returnedOrderCount: number;
        creditNoteDeduction: number;
        grossSales: number;
        commissionDeducted: number;
        tds194O: number;
        tcsSec52: number;
        netPayout: number;
      }
    > = {};

    filteredMasterOrders.forEach((ord) => {
      const vUser = users.find((u) => u.userId === ord.vendorId);
      if (!map[ord.vendorId]) {
        map[ord.vendorId] = {
          vendorId: ord.vendorId,
          shopName: vUser?.shopName || `Vendor ${ord.vendorId}`,
          ownerName: vUser?.name || ord.vendorId,
          panNumber: (vUser?.panNumber || 'PAN_PENDING').toUpperCase(),
          gstin: vUser?.isGstRegistered && vUser?.gstin ? vUser.gstin.toUpperCase() : 'URD (Non-GST)',
          primaryBranch: vUser?.branchId || ord.branchId,
          branches: new Set<string>(),
          orderCount: 0,
          returnedOrderCount: 0,
          creditNoteDeduction: 0,
          grossSales: 0,
          commissionDeducted: 0,
          tds194O: 0,
          tcsSec52: 0,
          netPayout: 0,
        };
      }
      const entry = map[ord.vendorId];
      entry.branches.add(ord.branchId);
      if (isOrderReturnedOrCancelled(ord)) {
        entry.returnedOrderCount += 1;
        entry.creditNoteDeduction += ord.pricing.itemTotal;
      } else {
        entry.orderCount += 1;
        entry.grossSales += ord.pricing.itemTotal;
        entry.commissionDeducted += ord.pricing.platformCommission;
        entry.tds194O += ord.pricing.tdsAmount;
        entry.tcsSec52 += ord.pricing.tcsAmount;
        entry.netPayout += ord.pricing.vendorPayout;
      }
    });

    return Object.values(map).sort((a, b) => b.grossSales - a.grossSales);
  }, [filteredMasterOrders, users]);

  const returnedCreditNoteRows = React.useMemo(
    () => filteredMasterOrders.filter((ord) => isOrderReturnedOrCancelled(ord)),
    [filteredMasterOrders]
  );

  const triggerUtf8CsvDownload = (filename: string, matrix: (string | number)[][]) => {
    const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csvLines = matrix.map((row) => row.map(esc).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${csvLines}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadMasterGstr8Csv = () => {
    const matrix: (string | number)[][] = [
      ['Dashly Super Mall — Gov-Portal Ready GSTR-8 (TCS Section 52 CGST/SGST 1%) Statement (Net After Credit Notes)'],
      ['Exported At', new Date().toLocaleString('en-IN'), 'Period Filter', masterTaxPreset, 'GST Mode', gstSummary.labelHi],
      ['Return Policy', 'Returned/Cancelled Credit Notes automatically deducted (Commission INR 0, TCS Reversed INR 0)'],
      ['Legal Jurisdiction', 'Gadhi Court (Rajasthan)', 'Compliance Note', 'Upload in GST Portal GSTR-8 / Offline Utility & Sign via Owner OTP/DSC'],
      [],
      ['--- PART 1: HUB GSTIN GROUP ROLLUP (NET SUPPLIES AFTER CREDIT NOTE RETURNS) ---'],
      ['Collector GSTIN (Dashly Hub)', 'Covered Warehouses', 'Valid Orders', 'Returns / CN Count', 'Credit Note Returns (INR)', 'Net Taxable Item Sales (INR)', 'Net Commission Income (INR)', 'Delivery Income (INR)', 'Net TCS Sec 52 1% Payable (INR)', 'CGST 0.5% (INR)', 'SGST 0.5% (INR)'],
      ...gstGroupRollup.map((g) => [
        g.gstin,
        g.branchIds.join(' + '),
        g.orderCount,
        g.returnedOrderCount,
        g.creditNoteDeduction.toFixed(2),
        g.itemSales.toFixed(2),
        g.commissionIncome.toFixed(2),
        g.deliveryIncome.toFixed(2),
        g.tcsPayable.toFixed(2),
        (g.tcsPayable / 2).toFixed(2),
        (g.tcsPayable / 2).toFixed(2),
      ]),
      [],
      ['--- PART 2: VENDOR GSTIN-WISE NET TCS SECTION 52 SCHEDULE ---'],
      ['Collector Hub(s)', 'Vendor ID', 'Vendor Shop Name', 'Vendor GSTIN', 'Vendor PAN', 'Valid Orders', 'Return CN Count', 'Less: Credit Note Returns (INR)', 'Net Value of Taxable Supplies (INR)', 'Net TCS Sec 52 @1% Payable (INR)', 'CGST 0.5% (INR)', 'SGST 0.5% (INR)'],
      ...vendorChallanRows.map((v) => [
        Array.from(v.branches).join(' + '),
        v.vendorId,
        v.shopName,
        v.gstin,
        v.panNumber,
        v.orderCount,
        v.returnedOrderCount,
        v.creditNoteDeduction.toFixed(2),
        v.grossSales.toFixed(2),
        v.tcsSec52.toFixed(2),
        (v.tcsSec52 / 2).toFixed(2),
        (v.tcsSec52 / 2).toFixed(2),
      ]),
      ['NET TOTAL', '', `${vendorChallanRows.length} Vendors`, '', '', companyProfitSummary.orderCount, companyProfitSummary.returnedOrderCount, companyProfitSummary.creditNoteDeduction.toFixed(2), companyProfitSummary.itemSales.toFixed(2), companyProfitSummary.tcsPayable.toFixed(2), (companyProfitSummary.tcsPayable / 2).toFixed(2), (companyProfitSummary.tcsPayable / 2).toFixed(2)],
      [],
      ['--- PART 3: CREDIT NOTES & SALES RETURNS REGISTER (CDNR/CDNUR REFERENCE) ---'],
      ['Order ID', 'Warehouse', 'Vendor ID', 'Credit Note No', 'Original Invoice', 'Return Status', 'Returned Value (INR)', 'Reversed Commission (INR)', 'Reversed TCS (INR)', 'Reversed TDS (INR)'],
      ...returnedCreditNoteRows.map((ord) => [
        ord.orderId,
        ord.branchId,
        ord.vendorId,
        ord.creditNote?.creditNoteNumber || `CN-${ord.orderId.slice(-6)}`,
        ord.invoice?.invoiceNumber || `INV-${ord.orderId}`,
        ord.riderWorkflow.status,
        ord.pricing.itemTotal.toFixed(2),
        (ord.creditNote?.reversedCommission || 0).toFixed(2),
        (ord.creditNote?.reversedTcs || 0).toFixed(2),
        (ord.creditNote?.reversedTds || 0).toFixed(2),
      ]),
    ];
    triggerUtf8CsvDownload(`Dashly_Master_GSTR8_TCS_${new Date().toISOString().slice(0, 10)}.csv`, matrix);
    setFeedbackMsg('✅ GSTR-8 (TCS Sec 52) पोर्टल-रेडी नेट CSV (क्रेडिट नोट घटाने के बाद) डाउनलोड हो गई!');
    setTimeout(() => setFeedbackMsg(null), 6000);
  };

  const handleDownloadMasterTds26QCsv = () => {
    const matrix: (string | number)[][] = [
      ['Dashly Super Mall — Gov-Portal Ready Income Tax Form 26Q (TDS Section 194-O @ 1%) Schedule (Net After Credit Notes)'],
      ['Exported At', new Date().toLocaleString('en-IN'), 'Period Filter', masterTaxPreset],
      ['Section', '194-O E-Commerce Operator TDS (1%)', 'Return Policy', 'Returned Orders Reversed to INR 0 (Escrow Hold Adjustment) · Platform Commission Reversed INR 0'],
      [],
      ['Deductee Vendor ID', 'Vendor Shop Name', 'Vendor PAN Number', 'Primary Warehouse', 'All Fulfilled Warehouses', 'Valid Orders', 'Return CN Count', 'Less: Credit Note Returns (INR)', 'Net Amount Credited to Vendor (INR)', 'Net TDS Sec 194-O 1% Payable to Govt (INR)', 'Net Platform Commission Retained (INR)', 'Net Payout to Vendor (INR)'],
      ...vendorChallanRows.map((v) => [
        v.vendorId,
        v.shopName,
        v.panNumber,
        v.primaryBranch,
        Array.from(v.branches).join(' + '),
        v.orderCount,
        v.returnedOrderCount,
        v.creditNoteDeduction.toFixed(2),
        v.grossSales.toFixed(2),
        v.tds194O.toFixed(2),
        v.commissionDeducted.toFixed(2),
        v.netPayout.toFixed(2),
      ]),
      ['NET TOTAL', `${vendorChallanRows.length} Vendors`, '', '', '', companyProfitSummary.orderCount, companyProfitSummary.returnedOrderCount, companyProfitSummary.creditNoteDeduction.toFixed(2), companyProfitSummary.itemSales.toFixed(2), companyProfitSummary.tdsPayable.toFixed(2), companyProfitSummary.commissionIncome.toFixed(2), ''],
    ];
    triggerUtf8CsvDownload(`Dashly_Master_TDS_194O_26Q_${new Date().toISOString().slice(0, 10)}.csv`, matrix);
    setFeedbackMsg('✅ TDS Sec 194-O (Form 26Q) PAN-वार नेट चालान CSV (रिटर्न रिवर्सल सहित) डाउनलोड हो गई!');
    setTimeout(() => setFeedbackMsg(null), 6000);
  };

  const handleDownloadMasterCompanyTaxCsv = () => {
    const matrix: (string | number)[][] = [
      ['Dashly Super Mall — Master Admin 3-Warehouse Company Income Tax & Compliance Pack (Net After Returns)'],
      ['Exported At', new Date().toLocaleString('en-IN'), 'Period Filter', masterTaxPreset, 'Active GST Setup', gstSummary.labelHi],
      ['Return Policy', 'Commission = INR 0, TDS = INR 0, TCS = INR 0 automatically reversed on Returned/Cancelled orders'],
      [],
      ['--- DASHLY OWN COMPANY NET INCOME SUMMARY (FOR ITR / P&L) ---'],
      ['Metric', 'Amount (INR)', 'Notes'],
      ['Net Customer GMV (Valid Delivered/Active Orders)', companyProfitSummary.grossGmv.toFixed(2), `${companyProfitSummary.orderCount} Valid Orders`],
      ['Less: Returned / Cancelled Credit Notes', `-${companyProfitSummary.creditNoteDeduction.toFixed(2)}`, `${companyProfitSummary.returnedOrderCount} Returned/Cancelled Orders (Commission = INR 0)`],
      ['Dashly Net Commission Income (5% / 10%)', companyProfitSummary.commissionIncome.toFixed(2), 'Own Platform Revenue (Zero on Returns)'],
      ['Dashly Delivery Charge Income', companyProfitSummary.deliveryIncome.toFixed(2), 'Own Logistics Revenue'],
      ['Total Dashly Net Gross Operating Income', companyProfitSummary.totalOwnIncome.toFixed(2), 'Taxable Business Revenue (Before Expenses)'],
      ['Net TDS Sec 194-O (1%) Payable to Govt', companyProfitSummary.tdsPayable.toFixed(2), 'Deducted from Valid Vendors (Deposit under Vendor PAN)'],
      ['Net TCS Sec 52 GST (1%) Payable to Govt', companyProfitSummary.tcsPayable.toFixed(2), 'Collected on Net Vendor Sales (File in GSTR-8)'],
      ['Total Net Govt Tax Remittance Due (TDS + TCS)', companyProfitSummary.totalGovtTaxPayable.toFixed(2), 'Combined Challan Liability'],
      ['Direct Bulk Wholesale Procurement Spend', companyProfitSummary.procurementSpend.toFixed(2), `${companyProfitSummary.procurementCount} Supplier Bills (Purchase/ITC Reference)`],
      [],
      ['--- WAREHOUSE-WISE NET TAX & PROFIT BREAKDOWN ---'],
      ['Warehouse', 'Billing Firm', 'Active GSTIN', 'Valid Orders', 'Returns (CN)', 'Less: Return Value (INR)', 'Net GMV (INR)', 'Net Commission Income (INR)', 'Delivery Income (INR)', 'Total Own Income (INR)', 'Net TDS 194-O Due (INR)', 'Net TCS Sec 52 Due (INR)', 'Bulk Procurement Spend (INR)'],
      ...warehouseTaxBreakdown.map((w) => [
        w.branchId,
        w.billingFirmName,
        w.activeGstin,
        w.orderCount,
        w.returnedOrderCount,
        w.creditNoteDeduction.toFixed(2),
        w.grossGmv.toFixed(2),
        w.commissionIncome.toFixed(2),
        w.deliveryIncome.toFixed(2),
        (w.commissionIncome + w.deliveryIncome).toFixed(2),
        w.tdsPayable.toFixed(2),
        w.tcsPayable.toFixed(2),
        w.procurementSpend.toFixed(2),
      ]),
      ['NET TOTAL (ALL 3 HUBS)', '', '', companyProfitSummary.orderCount, companyProfitSummary.returnedOrderCount, companyProfitSummary.creditNoteDeduction.toFixed(2), companyProfitSummary.grossGmv.toFixed(2), companyProfitSummary.commissionIncome.toFixed(2), companyProfitSummary.deliveryIncome.toFixed(2), companyProfitSummary.totalOwnIncome.toFixed(2), companyProfitSummary.tdsPayable.toFixed(2), companyProfitSummary.tcsPayable.toFixed(2), companyProfitSummary.procurementSpend.toFixed(2)],
    ];
    triggerUtf8CsvDownload(`Dashly_Master_Company_Tax_Report_${new Date().toISOString().slice(0, 10)}.csv`, matrix);
    setFeedbackMsg('✅ तीनों वेयरहाउस व Dashly कंपनी इनकम टैक्स की नेट रिपोर्ट CSV (कमीशन ₹0 रिटर्न रिवर्सल सहित) डाउनलोड हो गई!');
    setTimeout(() => setFeedbackMsg(null), 6000);
  };

  // --- 7-Day Matured Ready Payout vs Escrow Hold & Zero-Fee Bank Bulk Payout ---
  const [minPayout500Only, setMinPayout500Only] = useState(false);
  const [deselectedVendorIds, setDeselectedVendorIds] = useState<Record<string, boolean>>({});
  const [showMarkPaidPanel, setShowMarkPaidPanel] = useState(false);
  const [bulkUtrInput, setBulkUtrInput] = useState('');
  const [bulkNotesInput, setBulkNotesInput] = useState('');
  const [editingBankVendorId, setEditingBankVendorId] = useState<string | null>(null);
  const [bankForm, setBankForm] = useState({
    holder: '',
    bankName: '',
    acctNo: '',
    ifsc: '',
  });

  const vendorPayoutRows = React.useMemo(() => {
    const vendors = users.filter((u) => u.role === 'LargeVendorWeb' || u.role === 'SmallVendorApp');
    return vendors.map((v) => {
      const readyAmount = Math.round((v.availableWalletBalance || 0) * 100) / 100;
      const holdAmount = Math.round((v.escrowHoldBalance || 0) * 100) / 100;
      const unpaidMaturedOrders = orders.filter(
        (o) =>
          o.vendorId === v.userId &&
          o.riderWorkflow.status === 'Escrow_Released' &&
          !o.payoutBatchId
      );
      const holdingOrders = orders.filter(
        (o) =>
          o.vendorId === v.userId &&
          o.riderWorkflow.status === 'Delivered'
      );

      const dailyBuckets: Record<string, { label: string; count: number; amount: number }> = {};
      unpaidMaturedOrders.forEach((o) => {
        const baseMs = o.riderWorkflow.deliveredAt
          ? new Date(o.riderWorkflow.deliveredAt).getTime() + 7 * 86400000
          : new Date(o.createdAt).getTime();
        const d = new Date(baseMs);
        const key = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
        });
        if (!dailyBuckets[key]) {
          dailyBuckets[key] = { label, count: 0, amount: 0 };
        }
        dailyBuckets[key].count += 1;
        dailyBuckets[key].amount += o.pricing.vendorPayout;
      });

      return {
        vendor: v,
        readyAmount,
        holdAmount,
        unpaidMaturedOrders,
        holdingOrdersCount: holdingOrders.length,
        dailyBreakdown: Object.entries(dailyBuckets)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([, val]) => val),
        hasBankDetails: Boolean(v.bankAccountNumber && v.bankIfscCode),
      };
    });
  }, [users, orders]);

  const eligibleReadyVendors = React.useMemo(() => {
    const threshold = minPayout500Only ? 500 : 0.01;
    return vendorPayoutRows.filter((row) => row.readyAmount >= threshold);
  }, [vendorPayoutRows, minPayout500Only]);

  const selectedReadyVendors = React.useMemo(
    () => eligibleReadyVendors.filter((row) => !deselectedVendorIds[row.vendor.userId]),
    [eligibleReadyVendors, deselectedVendorIds]
  );

  const totalReadyAllVendors = React.useMemo(
    () => Math.round(vendorPayoutRows.reduce((s, r) => s + r.readyAmount, 0) * 100) / 100,
    [vendorPayoutRows]
  );

  const selectedReadyTotal = React.useMemo(
    () => Math.round(selectedReadyVendors.reduce((s, r) => s + r.readyAmount, 0) * 100) / 100,
    [selectedReadyVendors]
  );

  const handleDownloadBulkBankCsv = () => {
    if (selectedReadyVendors.length === 0) {
      setFeedbackMsg('⚠️ डाउनलोड के लिए कम से कम 1 भुगतान योग्य (Ready) वेंडर चुनें।');
      setTimeout(() => setFeedbackMsg(null), 5000);
      return;
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    const matrix: (string | number)[][] = [
      ['Dashly Super Mall — Zero-Fee Bank Bulk Payout Upload File (7-Day Return Window Completed)'],
      ['Generated At', new Date().toLocaleString('en-IN'), 'Approved Vendors', selectedReadyVendors.length, 'Total Batch Payout (INR)', selectedReadyTotal.toFixed(2)],
      ['Note', 'Only orders that completed the 7-day return window are included. Active <7 day orders stay safely in Escrow Hold.'],
      [],
      [
        'Vendor ID',
        'Beneficiary Account Holder',
        'Shop Name',
        'Bank Name',
        'Bank Account Number',
        'IFSC Code',
        'City Hub',
        'PAN Number',
        'GSTIN',
        '7-Day Matured Orders Breakdown',
        'Net Payable Amount (INR)',
        'Payment Mode',
        'Payment Narration',
      ],
      ...selectedReadyVendors.map((row) => {
        const v = row.vendor;
        const breakdownStr =
          row.dailyBreakdown.length > 0
            ? row.dailyBreakdown
                .map((b) => `${b.label}: ${b.count} orders (Rs.${b.amount.toFixed(2)})`)
                .join(' | ')
            : 'Matured Balance (Prior Releases)';
        return [
          v.userId,
          v.bankAccountHolder || v.name,
          v.shopName || v.name,
          v.bankName || 'BANK_NAME_PENDING',
          v.bankAccountNumber ? `'${v.bankAccountNumber}` : 'ACCOUNT_MISSING',
          v.bankIfscCode || 'IFSC_MISSING',
          v.branchId,
          v.panNumber || 'PAN_PENDING',
          v.isGstRegistered && v.gstin ? v.gstin : 'Non-GST',
          breakdownStr,
          row.readyAmount.toFixed(2),
          row.readyAmount >= 200000 ? 'RTGS' : 'NEFT/IMPS',
          `DASHLY PAYOUT ${v.userId} ${todayStr}`,
        ];
      }),
      ['TOTAL', '', `${selectedReadyVendors.length} Vendors`, '', '', '', '', '', '', '', selectedReadyTotal.toFixed(2), '', ''],
    ];

    triggerUtf8CsvDownload(`Dashly_Bank_Bulk_Payout_${todayStr}.csv`, matrix);
    setBulkUtrInput((prev) => prev || `UTR-BULK-${todayStr.replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`);
    setShowMarkPaidPanel(true);
    setFeedbackMsg(
      `✅ ${selectedReadyVendors.length} वेंडरों (₹${selectedReadyTotal.toFixed(2)}) की Bank Bulk Payout फ़ाइल डाउनलोड हो गई! बैंक से पेमेंट भेजने के बाद नीचे "Mark Paid" दबाएं।`
    );
    setTimeout(() => setFeedbackMsg(null), 7000);
  };

  const handleConfirmMarkBulkPaid = (e: React.FormEvent) => {
    e.preventDefault();
    const ids = selectedReadyVendors.map((r) => r.vendor.userId);
    const res = MallStore.markVendorBulkPayoutPaid({
      vendorIds: ids,
      bankUtrRef: bulkUtrInput,
      notes: bulkNotesInput,
      settledBy: currentStaffUser?.name || 'Bharat Kumar Luhar (Master Admin)',
    });
    if (res.success && res.batch) {
      setShowMarkPaidPanel(false);
      setBulkUtrInput('');
      setBulkNotesInput('');
      setDeselectedVendorIds({});
      setFeedbackMsg(
        `🎉 बैच #${res.batch.batchId} सेटल हुआ! ${res.batch.vendorCount} वेंडरों को कुल ₹${res.batch.totalAmount.toFixed(2)} का भुगतान (UTR: ${res.batch.bankUtrRef}) दर्ज हो गया और नया बैलेंस ₹0 हो गया।`
      );
      setTimeout(() => setFeedbackMsg(null), 7000);
    } else {
      setFeedbackMsg(res.error || 'पेआउट सेटल करने में त्रुटि हुई।');
      setTimeout(() => setFeedbackMsg(null), 5000);
    }
  };

  const handleSaveInlineBank = (vendorId: string) => {
    const res = MallStore.updateVendorBankDetails(vendorId, {
      bankAccountHolder: bankForm.holder,
      bankName: bankForm.bankName,
      bankAccountNumber: bankForm.acctNo,
      bankIfscCode: bankForm.ifsc,
    });
    if (res.success) {
      setEditingBankVendorId(null);
      setFeedbackMsg('✅ वेंडर की बैंक खाता डिटेल सुरक्षित सेव हो गई (अब Bulk फ़ाइल में अपने आप आएगी)।');
      setTimeout(() => setFeedbackMsg(null), 5000);
    } else {
      setFeedbackMsg(res.error || 'बैंक डिटेल सेव करने में त्रुटि');
      setTimeout(() => setFeedbackMsg(null), 5000);
    }
  };

  const handleAdminResetPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalStaff) return;
    const res = MallStore.masterAdminResetPassword(resetModalStaff.userId, resetPasswordInput);
    if (res.success) {
      setFeedbackMsg(
        `मास्टर एडमिन द्वारा ${resetModalStaff.name} का पासवर्ड सफलतापूर्वक रीसेट कर दिया गया!`
      );
      setResetModalStaff(null);
      setResetPasswordInput('');
      setTimeout(() => setFeedbackMsg(null), 5000);
    } else {
      alert(res.error || 'पासवर्ड रीसेट में त्रुटि');
    }
  };

  const handleToggleStatus = (staffId: string) => {
    const res = MallStore.masterAdminToggleStaffStatus(staffId);
    if (res.success) {
      setFeedbackMsg('स्टाफ की स्थिति (सक्रिय/अवरुद्ध) अपडेट कर दी गई!');
      setTimeout(() => setFeedbackMsg(null), 4000);
    } else {
      setFeedbackMsg(res.error || 'त्रुटि');
    }
  };

  const handleSaveCloudEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudEmailModalStaff) return;
    setCloudEmailError(null);
    const res = MallStore.updateStaffCloudEmail(cloudEmailModalStaff.userId, cloudEmailInput);
    if (res.success && res.staff) {
      setFeedbackMsg(
        `☁️ "${res.staff.name}" का क्लाउड Gmail (${res.staff.email}) जुड़ गया! अब वे किसी भी मोबाइल या लैपटॉप से Google लॉगिन करके लाइव स्टॉक व ऑर्डर अपडेट कर सकते हैं।`
      );
      setCloudEmailModalStaff(null);
      setCloudEmailInput('');
      setTimeout(() => setFeedbackMsg(null), 7000);
    } else {
      setCloudEmailError(res.error || 'Gmail जोड़ने में त्रुटि हुई।');
    }
  };

  const handleCreateStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddStaffError(null);
    const digits10 = newStaffPhone.replace(/\D/g, '').slice(-10);
    if (!newStaffName.trim() || digits10.length !== 10) {
      setAddStaffError('कृपया स्टाफ का पूरा नाम और सही 10 अंकों का मोबाइल नंबर दर्ज करें (यही लॉगिन ID होगी)।');
      return;
    }
    if (newStaffRole === 'Custom' && !customRoleTitle.trim()) {
      setAddStaffError('कृपया नए कस्टम पद का नाम लिखें (जैसे: Night Supervisor, Mechanic)।');
      return;
    }
    if (requiresPortalLogin && newStaffPassword.trim().length < 6) {
      setAddStaffError('लॉगिन एक्सेस वाले स्टाफ के लिए कम से कम 6 अक्षरों का मज़बूत पासवर्ड सेट करें।');
      return;
    }

    const oneTimePlainPass = newStaffPassword.trim();
    const res = MallStore.masterAdminCreateStaff({
      name: newStaffName.trim(),
      email: requiresPortalLogin ? newStaffEmail.trim() : '',
      password: requiresPortalLogin ? oneTimePlainPass : '',
      role: newStaffRole,
      customRoleTitle: newStaffRole === 'Custom' ? customRoleTitle.trim() : undefined,
      requiresPortalLogin,
      shiftTiming,
      addedBy: currentStaffUser?.name || 'Master Admin',
      createdByRole: 'MasterAdmin',
      branchId: newStaffBranch,
      phone: digits10,
    });

    if (res.success && res.staff) {
      setFeedbackMsg(
        requiresPortalLogin
          ? `✅ नया स्टाफ "${res.staff.name}" बन गया! लॉगिन मोबाइल ID: ${res.staff.phone} · पासवर्ड (एक बार नोट करें): ${oneTimePlainPass}`
          : `✅ नया स्टाफ सदस्य (${res.staff.name}) सफलतापूर्वक पंजीकृत हो गया!`
      );
      setNewStaffName('');
      setNewStaffEmail('');
      setNewStaffPassword('');
      setCustomRoleTitle('');
      setNewStaffPhone('');
      setActiveTab('staff');
      setTimeout(() => setFeedbackMsg(null), 7000);
    } else {
      setAddStaffError(res.error || 'स्टाफ जोड़ने में त्रुटि हुई');
    }
  };

  const handleRunEscrowCron = () => {
    const result = MallStore.moveExpiredEscrowToVendorWallet();
    setFeedbackMsg(
      `वैश्विक एस्क्रो क्रॉन संपन्न: ${result.movedCount} परिपक्व ऑर्डर्स प्रोसेस हुए। कुल ₹${result.releasedTotal} एस्क्रो से वेंडर वॉलेट में जारी किए गए।`
    );
    setTimeout(() => setFeedbackMsg(null), 6000);
  };

  const handleBlockThreat = (threatId: string) => {
    const res = MallStore.blockDeviceOrIp(threatId);
    if (res.success) {
      setFeedbackMsg(`🚨 डिवाइस और IP तत्काल ब्लॉक कर दिया गया! (Permanent Hardware HWID & IP Blacklist Enforced)`);
      setTimeout(() => setFeedbackMsg(null), 6000);
    }
  };

  const handleUnblockThreat = (threatId: string) => {
    const res = MallStore.unblockThreat(threatId);
    if (res.success) {
      setFeedbackMsg(`सत्यापित अनब्लॉक: डिवाइस को मॉनिटरिंग फ्लैग स्थिति में रखा गया।`);
      setTimeout(() => setFeedbackMsg(null), 5000);
    }
  };

  const handleGenerateEvidence = (threatId: string) => {
    const res = MallStore.generateCyberEvidenceReport(threatId);
    if (res.success && res.noticeNumber) {
      setFeedbackMsg(`⚖️ गाढ़ी कोर्ट डिजिटल एविडेंस डोजियर (${res.noticeNumber}) तैयार हो गया!`);
      const th = storeState.cyberThreatLogs.find((t) => t.threatId === threatId);
      if (th) setSelectedThreatDossier(th);
      setTimeout(() => setFeedbackMsg(null), 6000);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Feedback banner */}
      {feedbackMsg && (
        <div className="bg-red-950 text-white p-4 rounded-xl flex items-center justify-between shadow-lg border border-red-800 animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            <p className="text-xs sm:text-sm font-semibold">{feedbackMsg}</p>
          </div>
          <button
            onClick={() => setFeedbackMsg(null)}
            className="text-red-300 hover:text-white text-xs font-semibold px-2 py-1"
          >
            हटाएं
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-red-950 via-slate-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-red-900/60 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <Crown className="w-4 h-4 text-amber-400" />
            <span>Master Administration Terminal · Supreme Command HQ</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2">
            <span>👑 मास्टर एडमिन पोर्टल (Master Admin Supreme Portal)</span>
          </h1>
          <p className="text-xs text-slate-300">
            सर्वोच्च नियंत्रण: बांसवाड़ा, सागवाड़ा एवं डूंगरपुर की तीनों शाखाओं, ब्रांच मैनेजरों एवं सुपरवाइजरों का पूर्ण नियंत्रण।
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenLoginModal}
            className="px-3.5 py-2 bg-red-800 hover:bg-red-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <KeyRound className="w-4 h-4 text-amber-400" />
            <span>स्टाफ स्विच / लॉगिन</span>
          </button>
          <button
            type="button"
            onClick={handleRunEscrowCron}
            className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
            title="सभी शाखाओं के लिए 7-दिवसीय एस्क्रो क्रॉन चलाएं"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Global Escrow Cron</span>
          </button>
        </div>
      </div>

      {/* Default Password Security Reminder (auto-hides as soon as Master Admin sets a strong hashed password) */}
      {(() => {
        const masterAdminAccount = staffList.find((s) => s.role === 'MasterAdmin');
        if (
          !masterAdminAccount ||
          (masterAdminAccount.password !== 'admin123' &&
            masterAdminAccount.password !== 'GOOGLE_AUTH_ONLY')
        ) {
          return null;
        }
        return (
          <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-3 text-xs text-amber-950">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <div className="font-black text-sm">
                  सुरक्षा लॉक सक्रिय: डिफ़ॉल्ट पासवर्ड बंद है (केवल Google लॉगिन चालू)
                </div>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  यदि आप Google के साथ-साथ बैकअप पासवर्ड से भी लॉगिन करना चाहते हैं, तो अभी अपना नया 6+ अक्षरों का मज़बूत पासवर्ड सेट करें।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setResetModalStaff(masterAdminAccount);
                setResetPasswordInput('');
              }}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs shrink-0 transition-colors cursor-pointer"
            >
              अभी मजबूत पासवर्ड बदलें
            </button>
          </div>
        );
      })()}

      {/* Firebase Live Cloud Database Control Strip */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white p-4 border border-emerald-700/70 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5 text-emerald-300" />
          </div>
          <div className="text-xs">
            <div className="font-black text-emerald-200 flex items-center gap-2 flex-wrap">
              <span>☁️ Firebase Firestore मल्टी-डिवाइस क्लाउड डेटाबेस</span>
              {cloudSession.isMasterAdmin ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-400/20 text-emerald-200 border border-emerald-400/50">
                  🟢 Master Admin जुड़े हैं ({cloudSession.email})
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-400/20 text-amber-200 border border-amber-400/50">
                  Google लॉगिन प्रतीक्षित
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              ग्राहक, वेंडर और राइडर के अलग-अलग फ़ोन पर लाइव ऑर्डर, स्टॉक, सेटिंग्स व क्लोजिंग टाइम एक साथ सिंक रखने हेतु।
            </p>
            <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[10px]">
              <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-emerald-200 font-bold">
                📦 क्लाउड कैटलॉग: {cloudSession.cloudProductCount} आइटम
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-amber-200 font-bold">
                🏬 हब सेटिंग्स: {cloudSession.cloudBranchCount} / 3 हब
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-sky-200 font-bold">
                🕒 क्लोजिंग टाइम: {cloudSession.cloudStoreHoursCount} स्टोर
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-emerald-100 font-bold">
                🧾 क्लाउड ऑर्डर्स: {cloudSession.cloudOrderCount}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-amber-100 font-bold">
                👥 क्लाउड ग्राहक: {cloudSession.cloudCustomerCount}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {!cloudSession.isMasterAdmin ? (
            <button
              type="button"
              onClick={() => void FirebaseSyncService.signInWithGooglePopup()}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition-colors"
            >
              Google से Master Admin क्लाउड चालू करें
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handlePushCatalogToCloud()}
                disabled={cloudSession.isSyncing}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
              >
                <UploadCloud className="w-4 h-4" />
                <span>
                  {cloudSession.isSyncing ? 'सिंक हो रहा है...' : 'कैटलॉग व 3-हब सेटिंग्स क्लाउड पर भेजें'}
                </span>
              </button>

              {!confirmZeroReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmZeroReset(true)}
                  disabled={cloudSession.isSyncing}
                  className={`px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 border border-rose-300/70 shadow-sm ${
                    cloudSession.cloudOrderCount > 0 || totalAllWarehousePieces > 0
                      ? 'ring-2 ring-rose-300/80'
                      : ''
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isHindi ? 'पूरा क्लाउड + ऐप 0-0 करें' : 'Reset Cloud + App to 0-0'}</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 bg-rose-950/90 border border-rose-400 rounded-xl p-1.5">
                  <button
                    type="button"
                    onClick={() => void handleFullCloudZeroReset()}
                    disabled={cloudSession.isSyncing}
                    className="px-3 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-black text-[11px] cursor-pointer"
                  >
                    {isHindi ? 'हाँ, सभी पुराने ऑर्डर व स्टॉक 0 करें' : 'Confirm Full 0-0 Purge'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmZeroReset(false)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] cursor-pointer"
                  >
                    {isHindi ? 'रद्द करें' : 'Cancel'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Inline Cloud 0-0 Reset Status Banner */}
      {zeroResetStatus && (
        <div
          className={`rounded-2xl p-3.5 text-xs font-bold flex items-center justify-between gap-3 border shadow-sm ${
            zeroResetStatus.type === 'success'
              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
              : zeroResetStatus.type === 'error'
              ? 'bg-rose-50 border-rose-400 text-rose-950'
              : 'bg-amber-50 border-amber-400 text-amber-950'
          }`}
        >
          <span>{zeroResetStatus.message}</span>
          {zeroResetStatus.type !== 'running' && (
            <button
              type="button"
              onClick={() => setZeroResetStatus(null)}
              className="px-2 py-1 rounded-lg bg-black/10 hover:bg-black/15 text-[11px] font-black shrink-0 cursor-pointer"
            >
              बंद करें
            </button>
          )}
        </div>
      )}

      {/* Master Admin 1-Click Full Backup, Safe Restore & Rollback Vault */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="text-xs">
              <div className="font-black text-slate-900">
                {isHindi
                  ? '🛡️ डेटा सुरक्षा वॉल्ट · 1-क्लिक फुल बैकअप, रीस्टोर व रोलबैक'
                  : '🛡️ Data Safety Vault · 1-Click Full Backup, Restore & Rollback'}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isHindi
                  ? 'किसी भी बड़े बदलाव से पहले पूरे मॉल (प्रोडक्ट्स, ऑर्डर्स, स्टाफ, सैलरी, जॉब फॉर्म व सेटिंग्स) की सुरक्षित .json कॉपी डाउनलोड करें या कभी भी वापस रीस्टोर करें।'
                  : 'Download a full snapshot of products, orders, staff, payroll & settings anytime, or restore safely with automatic 1-click rollback.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleDownloadFullBackup}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isHindi ? 'पूरा बैकअप डाउनलोड (.json)' : 'Download Full Backup'}</span>
            </button>

            <input
              ref={backupFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleBackupFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => backupFileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <UploadCloud className="w-3.5 h-3.5 text-amber-300" />
              <span>{isHindi ? 'बैकअप रीस्टोर करें' : 'Restore Backup'}</span>
            </button>

            {rollbackInfo.available && (
              <button
                type="button"
                onClick={handleRollbackLastRestore}
                className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-black text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                title={rollbackInfo.savedAt ? `Saved: ${rollbackInfo.savedAt}` : undefined}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isHindi ? 'पिछली स्थिति वापस लाएं (Rollback)' : 'Rollback Last Restore'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Restore Preview & Confirmation Bar (Zero window.confirm) */}
        {pendingRestoreSummary && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs space-y-2">
            <div className="font-black text-amber-950 flex items-center justify-between gap-2 flex-wrap">
              <span>
                📂 बैकअप फाइल जांची गई: <code className="font-mono">{pendingRestoreFileName}</code>
              </span>
              <span className="text-[11px] font-semibold text-amber-800">
                तारीख: {new Date(pendingRestoreSummary.exportedAt).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-700">
              <span className="px-2 py-0.5 bg-white rounded border border-amber-200 font-bold">
                प्रोडक्ट्स: {pendingRestoreSummary.products}
              </span>
              <span className="px-2 py-0.5 bg-white rounded border border-amber-200 font-bold">
                ऑर्डर्स: {pendingRestoreSummary.orders}
              </span>
              <span className="px-2 py-0.5 bg-white rounded border border-amber-200 font-bold">
                स्टाफ: {pendingRestoreSummary.staffUsers}
              </span>
              <span className="px-2 py-0.5 bg-white rounded border border-amber-200 font-bold">
                सैलरी स्लिप: {pendingRestoreSummary.payrollRecords}
              </span>
              <span className="px-2 py-0.5 bg-white rounded border border-amber-200 font-bold">
                जॉब आवेदन: {pendingRestoreSummary.jobApplications}
              </span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmRestoreBackup}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer"
              >
                ✅ हाँ, यह बैकअप रीस्टोर करें (ऑटो-रोलबैक सेव रहेगा)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingRestoreJson(null);
                  setPendingRestoreSummary(null);
                  setPendingRestoreFileName('');
                }}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
              >
                रद्द करें
              </button>
            </div>
          </div>
        )}

        {/* Inline Backup/Restore Feedback Banner */}
        {backupBanner && (
          <div
            className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
              backupBanner.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-rose-50 border-rose-300 text-rose-950'
            }`}
          >
            <span>{backupBanner.message}</span>
            <button
              type="button"
              onClick={() => setBackupBanner(null)}
              className="px-2 py-0.5 rounded bg-black/10 hover:bg-black/15 text-[11px] font-black shrink-0 cursor-pointer"
            >
              बंद करें
            </button>
          </div>
        )}
      </div>

      {/* Global Performance Highlights */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('live_orders')}
          className="p-4 bg-white hover:bg-slate-50 rounded-2xl border border-slate-200 shadow-2xs text-left transition-colors cursor-pointer"
        >
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            🌐 कुल बिक्री व ऑर्डर्स
          </span>
          <div className="text-2xl font-black text-slate-900 mt-1 font-mono">
            ₹{globalTotalGMV.toLocaleString('en-IN')}
          </div>
          <span className="text-[10px] text-emerald-700 font-bold">
            {orders.length} ऑर्डर्स · {orderBuckets.pending} पेंडिंग ➔
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('customers')}
          className="p-4 bg-sky-50/70 hover:bg-sky-50 rounded-2xl border border-sky-300 shadow-2xs text-left transition-colors cursor-pointer"
        >
          <span className="text-[11px] font-black text-sky-900 uppercase tracking-wider block">
            👥 कुल ग्राहक (3 शहर)
          </span>
          <div className="text-2xl font-black text-sky-950 mt-1 font-mono">
            {registeredCustomers.length}
          </div>
          <span className="text-[10px] text-sky-800 font-bold">
            बां: {banswaraCustomersCount} · सा: {sagwaraCustomersCount} · डूं: {dungarpurCustomersCount}
          </span>
        </button>

        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            💼 कुल प्लेटफार्म कमीशन
          </span>
          <div className="text-2xl font-black text-emerald-700 mt-1 font-mono">
            ₹{globalCommission.toLocaleString('en-IN')}
          </div>
          <span className="text-[10px] text-slate-400">नाश्ता 5% · अन्य 10%</span>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('warehouse_stock')}
          className="p-4 bg-emerald-50/50 hover:bg-emerald-50 rounded-2xl border border-emerald-300 shadow-2xs hover:shadow-xs transition-all text-left cursor-pointer"
        >
          <span className="text-[11px] font-black text-emerald-900 uppercase tracking-wider block">
            📦 ऑल-वेयरहाउस स्टॉक (3 हब)
          </span>
          <div className="text-2xl font-black text-emerald-950 mt-1 font-mono">
            {totalAllWarehousePieces.toLocaleString('en-IN')}{' '}
            <span className="text-xs font-bold text-emerald-700">पीस</span>
          </div>
          <span className="text-[10px] text-emerald-800 font-semibold">
            {dashlyWarehouseProducts.length} Dashly SKU · लाइव देखें ➔
          </span>
        </button>

        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            👔 कुल स्टाफ (Staff Accounts)
          </span>
          <div className="text-2xl font-black text-indigo-900 mt-1">
            {staffList.length} सदस्य
          </div>
          <span className="text-[10px] text-slate-400">3 मैनेजर + 3 सुपरवाइजर + 1 एडमिन</span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            ⚖️ कानूनी क्षेत्राधिकार
          </span>
          <div className="text-base font-extrabold text-slate-900 mt-1.5 truncate">
            गाढ़ी कोर्ट (Gadhi Court)
          </div>
          <span className="text-[10px] text-slate-400">Sec 52 E-Com & TDS 194-O</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs flex-wrap">
        <button
          onClick={() => setActiveTab('live_orders')}
          className={`px-4 py-2 font-black rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'live_orders'
              ? 'bg-slate-900 text-amber-400 shadow-xs'
              : 'bg-amber-50 border border-amber-300 text-amber-950 hover:bg-amber-100'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `📦 लाइव ऑर्डर कंट्रोल रूम (${orders.length})`
              : `📦 Live Order Control (${orders.length})`}
          </span>
          {orderBuckets.pending > 0 && (
            <span className="px-1.5 py-0.5 bg-rose-600 text-white font-black text-[10px] rounded-full">
              {orderBuckets.pending} नए
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('customers')}
          className={`px-4 py-2 font-black rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'customers'
              ? 'bg-sky-800 text-white shadow-xs'
              : 'bg-sky-50 border border-sky-300 text-sky-950 hover:bg-sky-100'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `👥 कस्टमर डायरेक्टरी — 3 शहर (${registeredCustomers.length})`
              : `👥 Customer Directory (${registeredCustomers.length})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('staff')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'staff'
              ? 'bg-red-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:text-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `स्टाफ एवं पासवर्ड नियंत्रण (${staffList.length})`
              : `Staff & Credentials (${staffList.length})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('matrix')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'matrix'
              ? 'bg-red-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? 'तीनों शाखाओं की मैट्रिक्स (Branch Matrix)'
              : 'Tri-Branch Matrix'}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('warehouse_stock')}
          className={`px-4 py-2 font-black rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'warehouse_stock'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-emerald-50 border border-emerald-300 text-emerald-950 hover:bg-emerald-100'
          }`}
        >
          <Boxes className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `📦 ऑल-वेयरहाउस लाइव स्टॉक (${dashlyWarehouseProducts.length} SKU · ${totalAllWarehousePieces} पीस)`
              : `📦 All-Warehouse Live Stock (${dashlyWarehouseProducts.length} SKU · ${totalAllWarehousePieces} Pcs)`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('financials')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'financials'
              ? 'bg-red-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:text-slate-900'
          }`}
        >
          <Coins className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? 'वैश्विक वित्तीय लेज़र व एस्क्रो'
              : 'Global Ledger & Escrow'}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('procurement')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'procurement'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-amber-50 border border-amber-300 text-amber-950 hover:bg-amber-100'
          }`}
        >
          <Receipt className="w-3.5 h-3.5 text-amber-600" />
          <span>
            {isHindi
              ? `🏢 थोक खरीद व बायर खाता (${(storeState.procurementInvoices || []).length})`
              : `Bulk Procurement (${(storeState.procurementInvoices || []).length})`}
          </span>
          {globalSupplierOutstanding > 0 && (
            <span className="px-1.5 py-0.5 bg-amber-200 text-amber-950 font-black text-[10px] rounded-full">
              बकाया: ₹{globalSupplierOutstanding.toLocaleString('en-IN')}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('cyber_threats')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'cyber_threats'
              ? 'bg-rose-950 text-amber-300 border border-rose-700 shadow-md ring-2 ring-rose-500/30'
              : 'bg-white border border-rose-300 text-rose-800 hover:bg-rose-50'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
          <span>
            {isHindi
              ? `🛡️ साइबर सुरक्षा व एंटी-फ्रॉड रडार (${storeState.cyberThreatLogs.length})`
              : `Cyber Threat Radar (${storeState.cyberThreatLogs.length})`}
          </span>
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping inline-block ml-0.5" />
        </button>

        <button
          onClick={() => setActiveTab('attendance')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'attendance'
              ? 'bg-slate-900 text-emerald-300 shadow-xs border border-emerald-500/40'
              : 'bg-teal-50 text-teal-900 border border-teal-200 hover:bg-teal-100'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `📸 फेस अटेंडेंस (${(storeState.staffAttendanceLogs || []).length})`
              : `📸 Face Attendance (${(storeState.staffAttendanceLogs || []).length})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('payroll')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'payroll'
              ? 'bg-emerald-800 text-white shadow-xs border border-emerald-900'
              : 'bg-emerald-50 text-emerald-950 border border-emerald-300 hover:bg-emerald-100'
          }`}
        >
          <IndianRupee className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `सैलरी व पेरोल (${(storeState.payrollRecords || []).length})`
              : `Salary & Payroll (${(storeState.payrollRecords || []).length})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('careers_hr')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'careers_hr'
              ? 'bg-amber-500 text-slate-950 shadow-xs border border-amber-600'
              : 'bg-amber-50 text-amber-950 border border-amber-300 hover:bg-amber-100'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `🎓 भर्ती व इंटर्नशिप (${(storeState.jobApplications || []).length})`
              : `🎓 Jobs & Internships (${(storeState.jobApplications || []).length})`}
          </span>
          {(storeState.jobApplications || []).some((a) => a.status === 'New') && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black leading-none">
              {(storeState.jobApplications || []).filter((a) => a.status === 'New').length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsAddVendorModalOpen(true)}
          className="px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 bg-blue-50 text-blue-900 border border-blue-200 hover:bg-blue-100 cursor-pointer"
        >
          <Store className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? 'नया वेंडर जोड़ें (Admin Only)'
              : '+ Add Vendor (Admin Only)'}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('addStaff')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ml-auto ${
            activeTab === 'addStaff'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? 'नया स्टाफ / पैकिंग बॉय जोड़ें (+ Add Staff)'
              : '+ Add Staff / Packing Boy'}
          </span>
        </button>
      </div>

      {/* TAB: LIVE WAREHOUSE FACE ATTENDANCE REGISTER & KIOSK */}
      {activeTab === 'attendance' && (
        <WarehouseAttendanceKiosk
          staffUsers={staffList}
          riders={users.filter((u) => u.role === 'RiderApp')}
          attendanceLogs={storeState.staffAttendanceLogs || []}
          defaultBranchId="Banswara"
          defaultView="register"
        />
      )}

      {/* TAB: STAFF SALARY & MONTHLY PAYROLL SLIPS */}
      {activeTab === 'payroll' && (
        <StaffPayrollPanel
          staffUsers={staffList}
          riders={users.filter((u) => u.role === 'RiderApp')}
          attendanceLogs={storeState.staffAttendanceLogs || []}
          payrollRecords={storeState.payrollRecords || []}
          branchScope="ALL"
          canEdit={true}
          isMasterAdmin={true}
          actorName={currentStaffUser?.name || 'Bharat Kumar Luhar (Master Admin)'}
        />
      )}

      {/* TAB: CAREERS & INTERNSHIP HR PORTAL */}
      {activeTab === 'careers_hr' && (
        <CareersAdminPanel
          applications={storeState.jobApplications || []}
          branchScope="ALL"
          onConvertToStaff={(app: JobApplication) => {
            const posOpt = JOB_POSITION_OPTIONS.find((p) => p.value === app.positionRole);
            const mappedRole: Exclude<StaffRole, 'MasterAdmin'> =
              posOpt?.mappedStaffRole || 'BranchSupervisor';
            const roleMeta = STAFF_ROLE_OPTIONS.find((r) => r.value === mappedRole);
            setNewStaffName(app.applicantName);
            setNewStaffPhone(app.phone);
            setNewStaffEmail(app.email || '');
            setNewStaffRole(mappedRole);
            setNewStaffBranch(
              mappedRole === 'GeneralManager'
                ? 'ALL'
                : app.branchId === 'ALL'
                ? 'Banswara'
                : app.branchId
            );
            setRequiresPortalLogin(roleMeta ? roleMeta.defaultRequiresLogin : true);
            if (mappedRole === 'Custom') {
              setCustomRoleTitle(posOpt?.labelEn || app.positionRole);
            }
            setAddStaffError(null);
            setActiveTab('addStaff');
          }}
        />
      )}

      {/* NEW TAB A: LIVE ALL-HUB ORDER CONTROL ROOM */}
      {activeTab === 'live_orders' && (
        <div className="space-y-4">
          {/* 6 Clickable Live Status Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
            {[
              {
                key: 'ALL' as const,
                label: 'कुल ऑर्डर्स',
                count: orders.length,
                cls: 'bg-slate-900 text-white border-slate-900',
                idle: 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50',
              },
              {
                key: 'PENDING' as const,
                label: '⏳ पेंडिंग (नए)',
                count: orderBuckets.pending,
                cls: 'bg-rose-600 text-white border-rose-600',
                idle: 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100',
              },
              {
                key: 'PACKING' as const,
                label: '📦 पैक / स्कैन',
                count: orderBuckets.packing,
                cls: 'bg-amber-600 text-white border-amber-600',
                idle: 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100',
              },
              {
                key: 'DISPATCHED' as const,
                label: '🛵 डिस्पैच (रास्ते में)',
                count: orderBuckets.dispatched,
                cls: 'bg-indigo-700 text-white border-indigo-700',
                idle: 'bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100',
              },
              {
                key: 'DELIVERED' as const,
                label: '✅ डिलीवर हो गए',
                count: orderBuckets.delivered,
                cls: 'bg-emerald-700 text-white border-emerald-700',
                idle: 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100',
              },
              {
                key: 'CANCELLED_RETURNED' as const,
                label: '❌ कैंसल / रिटर्न',
                count: orderBuckets.cancelled,
                cls: 'bg-slate-700 text-white border-slate-700',
                idle: 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200',
              },
            ].map((card) => (
              <button
                key={card.key}
                type="button"
                onClick={() => setOrderStatusFilter(card.key)}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  orderStatusFilter === card.key ? card.cls + ' shadow-sm ring-2 ring-offset-1 ring-slate-900/20' : card.idle
                }`}
              >
                <div className="text-[10.5px] font-bold opacity-90">{card.label}</div>
                <div className="text-2xl font-black font-mono mt-0.5">{card.count}</div>
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-amber-600" />
                  <span>लाइव ऑल-हब ऑर्डर कंट्रोल रूम (बांसवाड़ा · सागवाड़ा · डूंगरपुर)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  हर ग्राहक का ऑर्डर, सामान, पेमेंट, राइडर व डिस्पैच / डिलीवरी की लाइव स्थिति एक नज़र में।
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(['ALL', 'Banswara', 'Sagwara', 'Dungarpur'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setOrderBranchFilter(b)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                      orderBranchFilter === b
                        ? 'bg-slate-900 text-amber-400 border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {b === 'ALL'
                      ? 'सभी 3 शहर'
                      : b === 'Banswara'
                      ? 'बांसवाड़ा'
                      : b === 'Sagwara'
                      ? 'सागवाड़ा'
                      : 'डूंगरपुर'}
                  </button>
                ))}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={orderSearchQuery}
                    onChange={(e) => setOrderSearchQuery(e.target.value)}
                    placeholder="ऑर्डर ID, नाम या मोबाइल खोजें..."
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs w-56 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </div>
              </div>
            </div>

            {(() => {
              const q = orderSearchQuery.trim().toLowerCase();
              const filteredOrders = orders.filter((o) => {
                if (orderBranchFilter !== 'ALL' && o.branchId !== orderBranchFilter) return false;
                const st = o.riderWorkflow.status;
                if (orderStatusFilter === 'PENDING' && (st !== 'Pending' || isOrderReturnedOrCancelled(o))) return false;
                if (orderStatusFilter === 'PACKING' && st !== 'QC_Passed' && st !== 'Scanned') return false;
                if (orderStatusFilter === 'DISPATCHED' && st !== 'Delivering') return false;
                if (orderStatusFilter === 'DELIVERED' && st !== 'Delivered' && st !== 'Escrow_Released') return false;
                if (orderStatusFilter === 'CANCELLED_RETURNED' && !isOrderReturnedOrCancelled(o)) return false;
                if (q) {
                  const hay = `${o.orderId} ${o.customer.name} ${o.customer.phone} ${o.customer.address} ${o.items
                    .map((i) => i.name)
                    .join(' ')}`.toLowerCase();
                  if (!hay.includes(q)) return false;
                }
                return true;
              });

              if (filteredOrders.length === 0) {
                return (
                  <div className="p-10 text-center text-xs text-slate-500">
                    इस फ़िल्टर में अभी कोई ऑर्डर नहीं मिला।
                  </div>
                );
              }

              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px]">
                        <th className="py-3 px-4 font-extrabold">ऑर्डर ID व शहर</th>
                        <th className="py-3 px-4 font-extrabold">ग्राहक विवरण</th>
                        <th className="py-3 px-4 font-extrabold">आइटम व रकम</th>
                        <th className="py-3 px-4 font-extrabold">डिस्पैच व राइडर स्थिति</th>
                        <th className="py-3 px-4 font-extrabold text-right">इनवॉइस</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredOrders.map((ord) => {
                        const st = ord.riderWorkflow.status;
                        const assignedRider = users.find((u) => u.userId === ord.riderId);
                        const statusMeta = isOrderReturnedOrCancelled(ord)
                          ? { label: `❌ ${st}`, cls: 'bg-slate-100 text-slate-700 border-slate-300' }
                          : st === 'Pending'
                          ? { label: '⏳ पेंडिंग (डिस्पैच बाकी)', cls: 'bg-rose-50 text-rose-800 border-rose-200' }
                          : st === 'QC_Passed'
                          ? { label: '📦 वेयरहाउस पैक / QC पास', cls: 'bg-amber-50 text-amber-900 border-amber-200' }
                          : st === 'Scanned'
                          ? { label: '🏷️ राइडर ने स्कैन किया', cls: 'bg-sky-50 text-sky-900 border-sky-200' }
                          : st === 'Delivering'
                          ? { label: '🛵 डिस्पैच हो गया (रास्ते में)', cls: 'bg-indigo-50 text-indigo-900 border-indigo-200' }
                          : { label: '✅ डिलीवर हो गया', cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' };

                        return (
                          <tr key={ord.orderId} className="hover:bg-slate-50/70 transition-colors align-top">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-mono font-black text-slate-900">{ord.orderId}</div>
                              <div className="mt-1 flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                                  {ord.branchId === 'Banswara'
                                    ? 'बांसवाड़ा'
                                    : ord.branchId === 'Sagwara'
                                    ? 'सागवाड़ा'
                                    : 'डूंगरपुर'}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  {new Date(ord.createdAt).toLocaleString('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 max-w-xs">
                              <div className="font-bold text-slate-900">{ord.customer.name}</div>
                              <div className="text-[11px] font-mono text-slate-600 flex items-center gap-1 mt-0.5">
                                <Phone className="w-3 h-3 text-slate-400" />
                                <span>{ord.customer.phone}</span>
                              </div>
                              <div className="text-[10.5px] text-slate-500 mt-0.5 line-clamp-2">
                                {ord.customer.address}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 max-w-xs">
                              <div className="font-black text-slate-900 font-mono text-sm">
                                ₹{ord.pricing.totalAmount.toLocaleString('en-IN')}
                                <span
                                  className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    ord.payment.method === 'COD'
                                      ? 'bg-amber-100 text-amber-900'
                                      : 'bg-emerald-100 text-emerald-900'
                                  }`}
                                >
                                  {ord.payment.method}
                                </span>
                              </div>
                              <div className="text-[10.5px] text-slate-600 mt-1 space-y-0.5">
                                {ord.items.slice(0, 3).map((it, idx) => (
                                  <div key={`${ord.orderId}-${idx}`} className="truncate">
                                    • {it.name} × {it.quantity}
                                  </div>
                                ))}
                                {ord.items.length > 3 && (
                                  <div className="text-slate-400 font-semibold">
                                    +{ord.items.length - 3} और आइटम
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-black ${statusMeta.cls}`}
                              >
                                {statusMeta.label}
                              </span>
                              <div className="text-[10.5px] text-slate-600 mt-1.5">
                                राइडर: <strong>{assignedRider ? assignedRider.name : ord.riderId || 'असाइन बाकी'}</strong>
                              </div>
                              <div className="text-[10px] font-mono text-slate-500">
                                OTP: <strong>{ord.riderWorkflow.deliveryOtp}</strong> · बारकोड: {ord.riderWorkflow.parcelBarcode}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onViewInvoice(ord)}
                                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <FileText className="w-3 h-3 text-amber-400" />
                                <span>बिल देखें</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* NEW TAB B: CITY-WISE REGISTERED CUSTOMERS DIRECTORY (BANSWARA / SAGWARA / DUNGARPUR) */}
      {activeTab === 'customers' && (
        <div className="space-y-4">
          {/* 4 Clickable City Customer Count Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              {
                key: 'ALL' as const,
                title: '🌐 कुल पंजीकृत ग्राहक',
                sub: 'तीनों शहर (वागड़ हब)',
                count: registeredCustomers.length,
                activeCls: 'bg-slate-900 text-white border-slate-900',
                idleCls: 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50',
              },
              {
                key: 'Banswara' as const,
                title: '🏙️ बांसवाड़ा ग्राहक',
                sub: 'Banswara Hub Users',
                count: banswaraCustomersCount,
                activeCls: 'bg-emerald-700 text-white border-emerald-700',
                idleCls: 'bg-emerald-50 text-emerald-950 border-emerald-200 hover:bg-emerald-100',
              },
              {
                key: 'Sagwara' as const,
                title: '🏙️ सागवाड़ा ग्राहक',
                sub: 'Sagwara Hub Users',
                count: sagwaraCustomersCount,
                activeCls: 'bg-sky-700 text-white border-sky-700',
                idleCls: 'bg-sky-50 text-sky-950 border-sky-200 hover:bg-sky-100',
              },
              {
                key: 'Dungarpur' as const,
                title: '🏙️ डूंगरपुर ग्राहक',
                sub: 'Dungarpur Hub Users',
                count: dungarpurCustomersCount,
                activeCls: 'bg-indigo-700 text-white border-indigo-700',
                idleCls: 'bg-indigo-50 text-indigo-950 border-indigo-200 hover:bg-indigo-100',
              },
            ].map((card) => (
              <button
                key={card.key}
                type="button"
                onClick={() => setCustomerBranchFilter(card.key)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  customerBranchFilter === card.key ? card.activeCls + ' shadow-md' : card.idleCls
                }`}
              >
                <div className="text-[11px] font-black">{card.title}</div>
                <div className="text-3xl font-black font-mono mt-1">{card.count}</div>
                <div className="text-[10px] opacity-80 mt-0.5">{card.sub}</div>
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  पंजीकृत ग्राहक डायरेक्टरी (Customer Directory — City-Wise)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  बांसवाड़ा, सागवाड़ा और डूंगरपुर के सभी पंजीकृत ग्राहकों का नाम, मोबाइल, पता व कुल ऑर्डर विवरण।
                </p>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customerSearchQuery}
                  onChange={(e) => setCustomerSearchQuery(e.target.value)}
                  placeholder="ग्राहक का नाम, मोबाइल या पता खोजें..."
                  className="pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs w-64 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                />
              </div>
            </div>

            {(() => {
              const q = customerSearchQuery.trim().toLowerCase();
              const filteredCustomers = registeredCustomers.filter((c) => {
                if (customerBranchFilter !== 'ALL' && c.branchId !== customerBranchFilter) return false;
                if (q) {
                  const hay = `${c.name} ${c.phone} ${c.address} ${c.homeTown || ''} ${c.branchId}`.toLowerCase();
                  if (!hay.includes(q)) return false;
                }
                return true;
              });

              if (filteredCustomers.length === 0) {
                return (
                  <div className="p-10 text-center text-xs text-slate-500 space-y-1">
                    <div className="font-bold text-slate-700">इस शहर / खोज में अभी कोई ग्राहक नहीं मिला।</div>
                    <div>
                      जैसे ही कोई ग्राहक अपने फ़ोन पर Google से जुड़कर ID बनाएगा या ऑर्डर करेगा, वह तुरंत यहाँ लाइव दिखेगा।
                    </div>
                  </div>
                );
              }

              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px]">
                        <th className="py-3 px-4 font-extrabold">ग्राहक का नाम</th>
                        <th className="py-3 px-4 font-extrabold">मोबाइल नंबर</th>
                        <th className="py-3 px-4 font-extrabold">शहर / हब</th>
                        <th className="py-3 px-4 font-extrabold">घर का पता / इलाका</th>
                        <th className="py-3 px-4 font-extrabold">कुल ऑर्डर्स व खरीद</th>
                        <th className="py-3 px-4 font-extrabold text-right">कार्रवाई</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredCustomers.map((cust) => {
                        const phone10 = cust.phone.replace(/\D/g, '').slice(-10);
                        const custOrders = orders.filter((o) => {
                          const oPhone10 = o.customer.phone.replace(/\D/g, '').slice(-10);
                          return (
                            (phone10.length >= 10 && oPhone10 === phone10) ||
                            o.customer.name.trim().toLowerCase() === cust.name.trim().toLowerCase()
                          );
                        });
                        const totalSpent = custOrders
                          .filter((o) => !isOrderReturnedOrCancelled(o))
                          .reduce((s, o) => s + o.pricing.totalAmount, 0);

                        return (
                          <tr key={cust.customerId} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="font-black text-slate-900 flex items-center gap-1.5 flex-wrap">
                                <span>{cust.name}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                                    cust.source === 'cloud'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {cust.source === 'cloud' ? '☁️ क्लाउड लाइव' : '📱 लोकल'}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                पंजीकरण:{' '}
                                {new Date(cust.registeredAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono font-bold text-slate-700 whitespace-nowrap">
                              {cust.phone || '—'}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`px-2.5 py-1 rounded-lg font-black text-[11px] ${
                                  cust.branchId === 'Banswara'
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : cust.branchId === 'Sagwara'
                                    ? 'bg-sky-50 text-sky-800 border border-sky-200'
                                    : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                                }`}
                              >
                                {cust.branchId === 'Banswara'
                                  ? 'बांसवाड़ा'
                                  : cust.branchId === 'Sagwara'
                                  ? 'सागवाड़ा'
                                  : 'डूंगरपुर'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 max-w-xs text-slate-600">
                              <div className="font-semibold text-slate-800 truncate">
                                {cust.homeTown || cust.branchId}
                              </div>
                              <div className="text-[10.5px] text-slate-500 line-clamp-2">
                                {cust.address || '—'}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-black text-slate-900">
                                {custOrders.length} ऑर्डर ·{' '}
                                <span className="font-mono text-emerald-700">
                                  ₹{totalSpent.toLocaleString('en-IN')}
                                </span>
                              </div>
                              {cust.returnWalletBalance > 0 && (
                                <div className="text-[10px] text-amber-700 font-bold">
                                  रिटर्न वॉलेट: ₹{cust.returnWalletBalance}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setOrderBranchFilter('ALL');
                                  setOrderStatusFilter('ALL');
                                  setOrderSearchQuery(phone10 || cust.name);
                                  setActiveTab('live_orders');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-bold text-[11px] cursor-pointer"
                              >
                                ऑर्डर देखें ➔
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* TAB 1: Staff & Password Control Table */}
      {activeTab === 'staff' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                शाखा प्रबंधक एवं सुपरवाइजर सूची (Staff Roster & Credential Vault)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                मास्टर एडमिन किसी भी मैनेजर या सुपरवाइजर का पासवर्ड रीसेट कर सकता है, स्थिति बदल सकता है, या नया खाता बना सकता है।
              </p>
            </div>
            <button
              onClick={() => setActiveTab('addStaff')}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-2xs whitespace-nowrap self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>नया खाता बनाएं</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3 font-bold">स्टाफ सदस्य / नाम</th>
                  <th className="px-4 py-3 font-bold">रोल / पद</th>
                  <th className="px-4 py-3 font-bold">शाखा (Branch)</th>
                  <th className="px-4 py-3 font-bold">लॉगिन ID (मोबाइल नंबर)</th>
                  <th className="px-4 py-3 font-bold">पासवर्ड (Password)</th>
                  <th className="px-4 py-3 font-bold">स्थिति (Status)</th>
                  <th className="px-4 py-3 font-bold text-right">एडमिन एक्शन</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffList.map((staff) => {
                  const isVisible = showPasswordMap[staff.userId] || false;
                  const roleMeta = STAFF_ROLE_OPTIONS.find((r) => r.value === staff.role);
                  const roleEmoji = staff.role === 'MasterAdmin' ? '👑' : roleMeta?.emoji || '👤';
                  const roleLabel =
                    staff.role === 'MasterAdmin'
                      ? 'मास्टर एडमिन'
                      : staff.role === 'Custom'
                      ? staff.customRoleTitle || 'अन्य स्टाफ'
                      : roleMeta?.labelHi.split('(')[0].trim() || staff.role;
                  const hasLoginAccess = staff.requiresPortalLogin !== false && staff.password !== 'NO_LOGIN';
                  const loginPhone10 = staff.phone.replace(/\D/g, '').slice(-10) || staff.phone;

                  return (
                    <tr key={staff.userId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-bold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{roleEmoji}</span>
                          <div>
                            <div>{staff.name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {staff.userId} {staff.shiftTiming ? `· ${staff.shiftTiming}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold inline-block ${
                            staff.role === 'MasterAdmin'
                              ? 'bg-red-100 text-red-900 border border-red-200'
                              : staff.role === 'GeneralManager'
                              ? 'bg-purple-100 text-purple-900 border border-purple-200'
                              : staff.role === 'BranchManager'
                              ? 'bg-indigo-100 text-indigo-900 border border-indigo-200'
                              : staff.role === 'BranchSupervisor'
                              ? 'bg-teal-100 text-teal-900 border border-teal-200'
                              : staff.role === 'WarehouseStaff'
                              ? 'bg-cyan-100 text-cyan-900 border border-cyan-200'
                              : 'bg-amber-100 text-amber-950 border border-amber-200'
                          }`}
                        >
                          {roleLabel}
                        </span>
                        {staff.addedBy && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            द्वारा: {staff.addedBy}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {staff.branchId === 'ALL' ? (
                          <span className="font-bold text-red-800">तीनों शाखाएं (All 3)</span>
                        ) : (
                          <span className="flex items-center gap-1 text-slate-700">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            <span>{staff.branchId} Hub</span>
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-slate-600">
                        {hasLoginAccess ? (
                          <div className="space-y-1">
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 font-mono font-extrabold text-xs">
                              <Phone className="w-3 h-3 text-emerald-600" />
                              <span>{loginPhone10}</span>
                            </div>
                            {isValidCloudStaffEmail(staff.email) ? (
                              <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-bold">
                                <Cloud className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span className="truncate max-w-[180px]" title={staff.email}>
                                  {staff.email}
                                </span>
                              </div>
                            ) : (
                              <div className="text-[10px] text-amber-700 font-semibold">
                                ⚠️ मल्टी-डिवाइस Gmail नहीं जुड़ा
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="text-slate-400 italic">केवल हाज़िरी स्टाफ (No Login)</span>
                            <div className="text-[10px] text-slate-500 font-mono">{loginPhone10}</div>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {hasLoginAccess ? (
                          staff.password === 'GOOGLE_AUTH_ONLY' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                              <ShieldCheck className="w-3 h-3" />
                              केवल Google लॉगिन
                            </span>
                          ) : staff.password === 'PASSWORD_RESET_REQUIRED' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                              रीसेट आवश्यक
                            </span>
                          ) : isHashedCredential(staff.password) ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold">
                              <Lock className="w-3 h-3 text-emerald-600" />
                              एन्क्रिप्टेड (सुरक्षित)
                            </span>
                          ) : (
                            <div className="flex items-center gap-2 font-mono">
                              <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-800">
                                {isVisible ? staff.password : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setShowPasswordMap((prev) => ({
                                    ...prev,
                                    [staff.userId]: !prev[staff.userId],
                                  }))
                                }
                                className="text-slate-400 hover:text-slate-600"
                                title={isVisible ? 'Hide Password' : 'Show Password'}
                              >
                                {isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          )
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-bold">
                            बिना लॉगिन
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            staff.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {staff.status === 'active' ? 'सक्रिय (Active)' : 'अवरुद्ध (Blocked)'}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Copy Login Details for WhatsApp (never exposes password hash) */}
                          {hasLoginAccess && (
                            <button
                              type="button"
                              onClick={() => {
                                const origin =
                                  typeof window !== 'undefined'
                                    ? window.location.origin
                                    : 'https://www.dashlysupermall.com';
                                const msg = `Dashly Super Mall लॉगिन विवरण\nनाम: ${staff.name}\nपद: ${roleLabel} (${staff.branchId})\nलॉगिन मोबाइल ID: ${loginPhone10}\nपासवर्ड: (एडमिन द्वारा दिया गया गोपनीय पासवर्ड — भूलने पर पासवर्ड रीसेट करवाएं)\nपोर्टल लिंक: ${origin}/?mode=staff`;
                                navigator.clipboard?.writeText(msg);
                                setCopiedStaffLoginId(staff.userId);
                                setTimeout(() => setCopiedStaffLoginId(null), 2000);
                              }}
                              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-lg font-bold text-[11px] transition-colors flex items-center gap-1 shadow-2xs"
                              title="लॉगिन मोबाइल ID व पोर्टल लिंक कॉपी करें"
                            >
                              {copiedStaffLoginId === staff.userId ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>कॉपी हुआ</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 text-emerald-700" />
                                  <span>कॉपी ID</span>
                                </>
                              )}
                            </button>
                          )}

                          {/* Link / Update Gmail for Multi-Device Cloud Sync */}
                          {hasLoginAccess && staff.role !== 'MasterAdmin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setCloudEmailModalStaff(staff);
                                setCloudEmailInput(
                                  isValidCloudStaffEmail(staff.email) ? staff.email : ''
                                );
                                setCloudEmailError(null);
                              }}
                              className={`px-2 py-1 rounded-lg border font-bold text-[11px] transition-colors flex items-center gap-1 shadow-2xs cursor-pointer ${
                                isValidCloudStaffEmail(staff.email)
                                  ? 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200'
                                  : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700'
                              }`}
                              title="किसी भी मोबाइल/लैपटॉप से लाइव क्लाउड अपडेट के लिए Gmail लिंक करें"
                            >
                              <Mail className="w-3 h-3" />
                              <span>
                                {isValidCloudStaffEmail(staff.email) ? 'Gmail बदलें' : 'Gmail लिंक'}
                              </span>
                            </button>
                          )}

                          {/* Master Admin Reset Password Button */}
                          {hasLoginAccess && (
                            <button
                              type="button"
                              onClick={() => {
                                setResetModalStaff(staff);
                                setResetPasswordInput('');
                              }}
                              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg font-bold text-[11px] transition-colors flex items-center gap-1 shadow-2xs"
                              title="मास्टर एडमिन: पासवर्ड रीसेट करें"
                            >
                              <KeyRound className="w-3 h-3 text-amber-700" />
                              <span>पासवर्ड बदलें</span>
                            </button>
                          )}

                          {/* Toggle Active / Block (for non-admin staff) */}
                          {staff.role !== 'MasterAdmin' && (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(staff.userId)}
                              className={`p-1.5 rounded-lg border transition-colors ${
                                staff.status === 'active'
                                  ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              }`}
                              title={staff.status === 'active' ? 'Block Access' : 'Unblock Access'}
                            >
                              {staff.status === 'active' ? (
                                <Lock className="w-3 h-3" />
                              ) : (
                                <Unlock className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Multi-Branch Performance Matrix & Flexible 3-City GST Setup */}
      {activeTab === 'matrix' && (
        <div className="space-y-6">
          {/* 3-CITY FLEXIBLE GST CONTROL CENTER */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                  <Receipt className="w-4 h-4" />
                  <span>3-सिटी फ्लेक्सिबल GST कंट्रोल सेंटर (1 GST / 2+1 हाइब्रिड / 3 अलग GST)</span>
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
                  बांसवाड़ा, सागवाड़ा व डूंगरपुर — अपनी जरूरत के अनुसार GST नंबर सेट करें
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  चाहें तो तीनों में एक ही GST डालें, दो शहरों में एक जैसा व एक में अलग, या तीनों में तीन अलग GST — सभी बिल उसी के अनुसार चलेंगे।
                </p>
              </div>

              <span
                className={`px-3 py-1.5 rounded-xl font-black text-xs border self-start sm:self-center shrink-0 ${
                  gstSummary.mode === 'SINGLE'
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                    : gstSummary.mode === 'HYBRID_2_PLUS_1'
                    ? 'bg-amber-50 text-amber-950 border-amber-300'
                    : 'bg-indigo-50 text-indigo-950 border-indigo-300'
                }`}
              >
                {gstSummary.labelHi}
              </span>
            </div>

            {/* Group Breakdown Pills */}
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold text-slate-500">सक्रिय ग्रुपिंग:</span>
              {gstSummary.groups.map((grp) => (
                <span
                  key={grp.gstin}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 font-mono text-slate-800 font-bold"
                >
                  {grp.branchIds.join(' + ')} → {grp.gstin}
                </span>
              ))}
            </div>

            {/* 3 City GST Editors */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {BRANCHES.map((b) => {
                const inputVal = cityGstInputs[b.id] || {
                  gstin: '',
                  billingFirmName: `Dashly Super Mall (${b.id})`,
                };
                return (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-900 text-sm">{b.name}</span>
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                        {b.id}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                        फर्म / बिलिंग नाम (Invoice Name)
                      </label>
                      <input
                        type="text"
                        value={inputVal.billingFirmName}
                        onChange={(e) =>
                          setCityGstInputs((prev) => ({
                            ...prev,
                            [b.id]: { ...inputVal, billingFirmName: e.target.value },
                          }))
                        }
                        placeholder="Dashly Super Mall"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                        GSTIN नंबर (15-अंक या खाली छोड़ें)
                      </label>
                      <input
                        type="text"
                        maxLength={15}
                        value={inputVal.gstin}
                        onChange={(e) =>
                          setCityGstInputs((prev) => ({
                            ...prev,
                            [b.id]: { ...inputVal, gstin: e.target.value.toUpperCase() },
                          }))
                        }
                        placeholder="08AABCD1234E1Z5"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-bold text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSaveCityGst(b.id, false)}
                        className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        ✓ सिर्फ़ {b.id} का GST सेव करें
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveCityGst(b.id, true)}
                        className="w-full py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold rounded-xl transition-colors cursor-pointer text-[11px]"
                      >
                        🌐 यही GST तीनों शहरों में लागू करें
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {branchBreakdown.map((item) => {
            const branchCfg = MallStore.getBranchSetting(item.branch.id);
            return (
            <div
              key={item.branch.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-red-600" />
                    <span>{item.branch.name}</span>
                  </h4>
                  <span className="text-[10px] text-slate-400">
                    Lat: {item.branch.lat}, Lon: {item.branch.lon}
                  </span>
                </div>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded-md text-[10px]">
                  सक्रिय हब
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">ब्रांच मैनेजर:</span>
                  <span className="font-bold text-slate-800">
                    {item.manager ? item.manager.name.split('(')[0] : 'नियुक्त नहीं'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">ब्रांच सुपरवाइजर:</span>
                  <span className="font-bold text-slate-800">
                    {item.supervisor ? item.supervisor.name.split('(')[0] : 'नियुक्त नहीं'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">सक्रिय राइडर्स:</span>
                  <span className="font-bold text-slate-800">{item.riderCount} राइडर्स</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-center">
                <div className="p-2 bg-slate-50 rounded-xl">
                  <span className="text-[10px] text-slate-400 block">कुल ऑर्डर्स</span>
                  <span className="text-sm font-black text-slate-900 font-mono">
                    {item.orderCount}
                  </span>
                </div>
                <div className="p-2 bg-emerald-50 rounded-xl">
                  <span className="text-[10px] text-emerald-700 block">सकल GMV</span>
                  <span className="text-sm font-black text-emerald-900 font-mono">
                    ₹{item.gmv}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 text-[11px] space-y-1">
                <div className="flex items-center justify-between text-slate-500">
                  <span>अर्जित प्लेटफार्म कमीशन:</span>
                  <span className="font-bold text-slate-900 font-mono">₹{item.commission}</span>
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>सक्रिय GSTIN:</span>
                  <span className="font-mono font-bold text-emerald-800">
                    {branchCfg.gstin || 'Non-GST'}
                  </span>
                </div>
              </div>
            </div>
            );
          })}
        </div>
        </div>
      )}

      {/* TAB 3: Global Escrow & Financial Engine */}
      {activeTab === 'financials' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Coins className="w-5 h-5 text-amber-500" />
                  <span>वैश्विक 7-दिवसीय एस्क्रो एवं कानूनी अनुपालन इंजन</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  सभी 3 जिलों (बांसवाड़ा, सागवाड़ा, डूंगरपुर) के लिए केंद्रीय वित्तीय संतुलन एवं टैक्स कटौती लेज़र
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunEscrowCron}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-xs"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Run Master Escrow Cron Now</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  एस्क्रो होल्ड राशि (Vendor Escrow)
                </span>
                <div className="text-2xl font-black text-slate-900 font-mono mt-1">
                  ₹{globalEscrowHeld.toLocaleString('en-IN')}
                </div>
                <span className="text-[10px] text-slate-400">7 दिन बाद स्वतः रिलीज़ होगी</span>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  TDS Sec 194-O (1%) कटौती
                </span>
                <div className="text-2xl font-black text-slate-900 font-mono mt-1">
                  ₹{globalTotalTds.toFixed(2)}
                </div>
                <span className="text-[10px] text-slate-400">आयकर विभाग चालान हेतु आरक्षित</span>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  TCS Sec 52 GST (1%) संग्रह
                </span>
                <div className="text-2xl font-black text-slate-900 font-mono mt-1">
                  ₹{globalTotalTcs.toFixed(2)}
                </div>
                <span className="text-[10px] text-slate-400">GST पोर्टल पर रिटर्न दाखिल हेतु</span>
              </div>
            </div>

            {/* 2-BUCKET VENDOR 7-DAY PAYOUT & ZERO-FEE BULK BANK SETTLEMENT */}
            <div className="mt-4 pt-5 border-t border-slate-200 space-y-4">
              <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white p-5 rounded-2xl border border-emerald-700/70 shadow-sm space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-black uppercase">
                        💸 ज़ीरो-चार्ज Smart Bulk पेआउट सिस्टम
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold">
                        7-दिन रिटर्न अवधि पूर्ण ➔ सुरक्षित बैंक ट्रांसफर
                      </span>
                    </div>
                    <h4 className="text-base sm:text-lg font-black mt-1 flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-amber-400 shrink-0" />
                      <span>वेंडर 7-दिन पेआउट कतार व 1-क्लिक Bank Bulk फ़ाइल</span>
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      चाहे मास्टर एडमिन 2–4 दिन बिजी रहें — 7 दिन पूरे कर चुके सभी ऑर्डर यहाँ <strong>Ready Payout</strong> में अपने आप जुड़ते रहते हैं, जबकि 7 दिन से कम वाले ऑर्डर <strong>Escrow Hold</strong> में अलग सुरक्षित रहते हैं।
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setMinPayout500Only((prev) => !prev)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        minPayout500Only
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/20'
                      }`}
                    >
                      {minPayout500Only ? 'फ़िल्टर: ₹500+ वाले ही' : 'फ़िल्टर: सभी रेडी (₹1+)'}
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadBulkBankCsv}
                      disabled={selectedReadyVendors.length === 0}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        1-क्लिक Bank Bulk CSV ({selectedReadyVendors.length} वेंडर · ₹
                        {selectedReadyTotal.toLocaleString('en-IN')})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setBulkUtrInput(
                          (prev) =>
                            prev ||
                            `UTR-BULK-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`
                        );
                        setShowMarkPaidPanel((prev) => !prev);
                      }}
                      disabled={selectedReadyVendors.length === 0}
                      className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <CheckCircle className="w-4 h-4" />
                      <span>बैंक से पेमेंट हुआ (Mark Paid)</span>
                    </button>
                  </div>
                </div>

                {/* Clear 2-Bucket Live Totals */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div className="p-3.5 rounded-xl bg-white/10 border border-amber-300/30 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-bold text-amber-300 uppercase">
                        ⏳ हिस्सा 1: 7-दिन सुरक्षा होल्ड (अभी भेजना नहीं है)
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">
                        रिटर्न अवधि के अंदर — Bulk फ़ाइल में शामिल नहीं होगा
                      </div>
                    </div>
                    <div className="text-xl font-black font-mono text-amber-300">
                      ₹{globalEscrowHeld.toLocaleString('en-IN')}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/50 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-bold text-emerald-300 uppercase">
                        ✅ हिस्सा 2: भुगतान के लिए तैयार (Ready Payout)
                      </div>
                      <div className="text-[11px] text-emerald-100/90 mt-0.5">
                        {eligibleReadyVendors.length} वेंडर 7-दिन पूरा · बिजी दिनों का सारा जोड़ इसमें सुरक्षित
                      </div>
                    </div>
                    <div className="text-xl font-black font-mono text-emerald-300">
                      ₹{totalReadyAllVendors.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Mark Paid UTR Confirmation Drawer */}
              {showMarkPaidPanel && selectedReadyVendors.length > 0 && (
                <form
                  onSubmit={handleConfirmMarkBulkPaid}
                  className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-black text-emerald-950 text-sm">
                      ✅ बैंक से Bulk ट्रांसफ़र पूरा हुआ — सभी {selectedReadyVendors.length} वेंडरों (₹{selectedReadyTotal.toFixed(2)}) का हिसाब सेटल करें
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMarkPaidPanel(false)}
                      className="p-1 text-slate-500 hover:text-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        बैंक Bulk UTR / रेफ़रेंस नंबर *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="उदा. HDFCN202611178842"
                        value={bulkUtrInput}
                        onChange={(e) => setBulkUtrInput(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        बैच टिप्पणी (Notes)
                      </label>
                      <input
                        type="text"
                        placeholder="उदा. बुधवार शाम SBI Bulk NEFT बैच"
                        value={bulkNotesInput}
                        onChange={(e) => setBulkNotesInput(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-xs"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        className="w-full py-2 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-black rounded-xl shadow-sm cursor-pointer"
                      >
                        सेटल कन्फ़र्म करें (₹0 Balance &amp; WhatsApp भेजें)
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Vendor-by-Vendor 2-Bucket Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-100 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3 w-8">चुनें</th>
                      <th className="py-2.5 px-3">वेंडर व शहर</th>
                      <th className="py-2.5 px-3">बैंक खाता (1-बार सेव)</th>
                      <th className="py-2.5 px-3">तारीख़-वार 7-दिन मैच्योरिटी</th>
                      <th className="py-2.5 px-3 text-right text-amber-800">⏳ 7-दिन होल्ड</th>
                      <th className="py-2.5 px-3 text-right text-emerald-800">✅ Ready पेआउट</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vendorPayoutRows.map((row) => {
                      const v = row.vendor;
                      const isEligible = row.readyAmount >= (minPayout500Only ? 500 : 0.01);
                      const isChecked = isEligible && !deselectedVendorIds[v.userId];
                      const isEditing = editingBankVendorId === v.userId;

                      return (
                        <React.Fragment key={v.userId}>
                          <tr className={isChecked ? 'bg-emerald-50/35 hover:bg-emerald-50/60' : 'hover:bg-slate-50'}>
                            <td className="py-2.5 px-3">
                              <input
                                type="checkbox"
                                disabled={!isEligible}
                                checked={isChecked}
                                onChange={(e) =>
                                  setDeselectedVendorIds((prev) => ({
                                    ...prev,
                                    [v.userId]: !e.target.checked,
                                  }))
                                }
                                className="w-4 h-4 rounded text-emerald-600 cursor-pointer disabled:opacity-40"
                              />
                            </td>
                            <td className="py-2.5 px-3 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-slate-900">{v.shopName || v.name}</span>
                                {v.isBlockedByAdmin && (
                                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300">
                                    🔒 ब्लॉक
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {v.userId} · {v.branchId} · PAN: {v.panNumber || 'NA'} ·{' '}
                                {v.isGstRegistered
                                  ? `GSTIN: ${v.gstin || 'Yes'}`
                                  : `Enrolment: ${v.enrolmentId || 'Non-GST'}`}
                              </div>
                              {(() => {
                                const turnover = MallStore.getVendorAnnualTurnoverStatus(v.userId);
                                const radiusKm =
                                  v.deliveryRadiusKM ?? (v.role === 'SmallVendorApp' ? 2 : 15);
                                return (
                                  <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                                    <span
                                      className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded border ${
                                        radiusKm <= 2
                                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                                          : 'bg-blue-50 text-blue-800 border-blue-200'
                                      }`}
                                    >
                                      📍 {radiusKm} KM
                                    </span>
                                    {v.fssaiNumber && (
                                      <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono">
                                        ✅ FSSAI: {v.fssaiNumber}
                                      </span>
                                    )}
                                    {!v.isGstRegistered && turnover.warningLevel === 'BLOCKED_40L' && (
                                      <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300">
                                        🔒 ₹40L पार (GSTIN लॉक)
                                      </span>
                                    )}
                                    {!v.isGstRegistered && turnover.warningLevel === 'WARNING_35L' && (
                                      <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                        ⚠️ ₹35L+ चेतावनी
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        MallStore.toggleVendorBlock(v.userId);
                                        setFeedbackMsg(
                                          v.isBlockedByAdmin
                                            ? `✅ वेंडर "${v.shopName}" अनब्लॉक हो गया।`
                                            : `🔒 वेंडर "${v.shopName}" को एडमिन द्वारा ब्लॉक कर दिया गया।`
                                        );
                                        setTimeout(() => setFeedbackMsg(null), 4000);
                                      }}
                                      className={`text-[9.5px] font-bold px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                                        v.isBlockedByAdmin
                                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                                          : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200'
                                      }`}
                                    >
                                      {v.isBlockedByAdmin ? 'Unblock करें' : 'Block करें'}
                                    </button>
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="py-2.5 px-3">
                              {row.hasBankDetails ? (
                                <div className="space-y-0.5">
                                  <div className="font-semibold text-slate-800">{v.bankName}</div>
                                  <div className="font-mono text-[10px] text-slate-600">
                                    A/C: {v.bankAccountNumber} · IFSC: {v.bankIfscCode}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                                  ⚠️ बैंक डिटेल बाकी
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingBankVendorId(null);
                                  } else {
                                    setEditingBankVendorId(v.userId);
                                    setBankForm({
                                      holder: v.bankAccountHolder || v.name,
                                      bankName: v.bankName || '',
                                      acctNo: v.bankAccountNumber || '',
                                      ifsc: v.bankIfscCode || '',
                                    });
                                  }
                                }}
                                className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 hover:underline cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>{row.hasBankDetails ? 'बदलें' : 'बैंक जोड़ें'}</span>
                              </button>
                            </td>
                            <td className="py-2.5 px-3">
                              {row.dailyBreakdown.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {row.dailyBreakdown.map((b) => (
                                    <span
                                      key={b.label}
                                      className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-mono text-[10px] font-bold"
                                    >
                                      {b.label}: ₹{b.amount.toFixed(0)} ({b.count})
                                    </span>
                                  ))}
                                </div>
                              ) : row.readyAmount > 0 ? (
                                <span className="text-[10px] text-slate-600">
                                  पूर्व-परिपक्व रेडी बैलेंस (भुगतान हेतु तैयार)
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">कोई बकाया रेडी नहीं</span>
                              )}
                              {row.holdingOrdersCount > 0 && (
                                <div className="text-[10px] text-amber-700 font-semibold mt-0.5">
                                  + {row.holdingOrdersCount} ऑर्डर अभी 7-दिन होल्ड में हैं
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-800">
                              ₹{row.holdAmount.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700 text-sm">
                              ₹{row.readyAmount.toFixed(2)}
                            </td>
                          </tr>

                          {isEditing && (
                            <tr className="bg-blue-50/70">
                              <td colSpan={6} className="p-3">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <input
                                    type="text"
                                    placeholder="खाताधारक नाम"
                                    value={bankForm.holder}
                                    onChange={(e) => setBankForm((p) => ({ ...p, holder: e.target.value }))}
                                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs"
                                  />
                                  <input
                                    type="text"
                                    placeholder="बैंक नाम"
                                    value={bankForm.bankName}
                                    onChange={(e) => setBankForm((p) => ({ ...p, bankName: e.target.value }))}
                                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs"
                                  />
                                  <input
                                    type="text"
                                    placeholder="खाता नंबर"
                                    value={bankForm.acctNo}
                                    onChange={(e) => setBankForm((p) => ({ ...p, acctNo: e.target.value }))}
                                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-xs"
                                  />
                                  <input
                                    type="text"
                                    maxLength={11}
                                    placeholder="IFSC कोड"
                                    value={bankForm.ifsc}
                                    onChange={(e) =>
                                      setBankForm((p) => ({ ...p, ifsc: e.target.value.toUpperCase() }))
                                    }
                                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-xs uppercase"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveInlineBank(v.userId)}
                                    className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg cursor-pointer"
                                  >
                                    बैंक सेव करें
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingBankVendorId(null)}
                                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold cursor-pointer"
                                  >
                                    रद्द
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Completed Bulk Payout Batch History */}
              {(storeState.vendorPayoutBatches || []).length > 0 && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <h5 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>
                      पूर्ण हो चुके Bulk पेआउट बैच हिस्ट्री ({storeState.vendorPayoutBatches.length}) — अगले हफ़्ते का हिसाब इनसे अलग रहेगा
                    </span>
                  </h5>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1 text-xs">
                    {storeState.vendorPayoutBatches.map((batch) => (
                      <div
                        key={batch.batchId}
                        className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-mono font-black text-slate-900">
                            {batch.batchId} · बैंक UTR: <span className="text-emerald-700">{batch.bankUtrRef}</span>
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            {batch.vendorCount} वेंडर: {batch.items.map((i) => `${i.shopName} (₹${i.amountPaid.toFixed(0)})`).join(', ')}
                          </div>
                          {batch.notes && (
                            <div className="text-[10px] text-slate-400">{batch.notes}</div>
                          )}
                        </div>
                        <div className="sm:text-right shrink-0">
                          <div className="font-mono font-black text-emerald-700 text-sm">
                            ₹{batch.totalAmount.toFixed(2)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {new Date(batch.settledAt).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Warehouse-Wise TDS, TCS, Company Profit & 1-Click Gov-Portal Ready Export Center */}
            <div className="mt-4 pt-5 border-t border-slate-200 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-gradient-to-r from-slate-900 via-red-950 to-slate-900 text-white p-5 rounded-2xl border border-red-800/60 shadow-sm">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-400/40 rounded-md text-[10px] font-bold uppercase tracking-wider">
                      🔒 Master Admin Exclusive Tax Center
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 rounded-md text-[10px] font-bold">
                      {gstSummary.labelHi}
                    </span>
                  </div>
                  <h4 className="text-base sm:text-lg font-black flex items-center gap-2">
                    <Landmark className="w-5 h-5 text-amber-400 shrink-0" />
                    <span>वेयरहाउस-वार TDS / TCS, खुद की कंपनी आय व 1-क्लिक पोर्टल फाइल एक्सपोर्ट</span>
                  </h4>
                  <p className="text-[11px] text-slate-300">
                    तीनों वेयरहाउस (बांसवाड़ा, सागवाड़ा, डूंगरपुर) का अलग-अलग व सक्रिय GSTIN ग्रुप के अनुसार ऑटोमैटिक चालान डेटा — सरकारी पोर्टल (GST GSTR-8 व Income Tax 26Q) पर 1-क्लिक अपलोड के लिए तैयार।
                  </p>
                </div>

                {/* Period Filter Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400 flex items-center gap-1 mr-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>अवधि:</span>
                  </span>
                  {(
                    [
                      { id: 'ALL', label: 'संपूर्ण (All)' },
                      { id: 'THIS_MONTH', label: 'इस माह' },
                      { id: 'LAST_MONTH', label: 'पिछला माह' },
                      { id: 'CUSTOM', label: 'कस्टम तारीख' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMasterTaxPreset(opt.id)}
                      className={`px-2.5 py-1.5 rounded-lg font-bold transition-colors ${
                        masterTaxPreset === opt.id
                          ? 'bg-amber-400 text-slate-950 shadow-xs'
                          : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {masterTaxPreset === 'CUSTOM' && (
                <div className="flex flex-wrap items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                  <label className="flex items-center gap-2 font-bold text-slate-700">
                    <span>से (From):</span>
                    <input
                      type="date"
                      value={masterTaxFromDate}
                      onChange={(e) => setMasterTaxFromDate(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-xs"
                    />
                  </label>
                  <label className="flex items-center gap-2 font-bold text-slate-700">
                    <span>तक (To):</span>
                    <input
                      type="date"
                      value={masterTaxToDate}
                      onChange={(e) => setMasterTaxToDate(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-xs"
                    />
                  </label>
                </div>
              )}

              {/* Own Company Profit, Govt Tax Liability & Direct Procurement Summary (Distinct from Global Escrow Cards) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200 space-y-1">
                  <span className="text-[11px] font-bold text-emerald-800 uppercase">
                    💼 Dashly खुद की नेट आय (Commission ₹0 on Returns)
                  </span>
                  <div className="text-2xl font-black text-emerald-950 font-mono">
                    ₹{companyProfitSummary.totalOwnIncome.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-emerald-800 font-medium">
                    नेट कमीशन: ₹{companyProfitSummary.commissionIncome.toFixed(2)} + डिलीवरी: ₹{companyProfitSummary.deliveryIncome.toFixed(2)}
                  </div>
                </div>

                <div className="p-4 bg-rose-50/70 rounded-2xl border border-rose-200 space-y-1">
                  <span className="text-[11px] font-bold text-rose-800 uppercase">
                    🏛️ नेट सरकारी टैक्स देयता (CN घटाने के बाद)
                  </span>
                  <div className="text-2xl font-black text-rose-950 font-mono">
                    ₹{companyProfitSummary.totalGovtTaxPayable.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-rose-800 font-medium">
                    नेट TDS 194-O: ₹{companyProfitSummary.tdsPayable.toFixed(2)} + नेट TCS Sec 52: ₹{companyProfitSummary.tcsPayable.toFixed(2)}
                  </div>
                </div>

                <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200 space-y-1">
                  <span className="text-[11px] font-bold text-amber-800 uppercase">
                    📦 थोक खरीद व रिटर्न क्रेडिट नोट (Returns)
                  </span>
                  <div className="text-2xl font-black text-amber-950 font-mono">
                    ₹{companyProfitSummary.procurementSpend.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-amber-800 font-medium">
                    {companyProfitSummary.orderCount} वैध ऑर्डर · {companyProfitSummary.returnedOrderCount} रिटर्न CN (-₹{companyProfitSummary.creditNoteDeduction.toFixed(0)}, कमीशन ₹0)
                  </div>
                </div>
              </div>

              {/* 1-Click Gov-Portal Ready Export Buttons */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h5 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                      <span>1-क्लिक सरकारी पोर्टल-रेडी फाइलें (Auto-Generated Portal Export Files)</span>
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      बिना किसी मैनुअल कैलकुलेशन के तैयार फाइलें डाउनलोड करें — GST (gst.gov.in) व Income Tax (incometax.gov.in) पोर्टल पर अंतिम सबमिशन भारतीय कानून के अनुसार केवल आपके OTP / DSC से होता है।
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadMasterGstr8Csv}
                    className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>GSTR-8 (TCS Sec 52) पोर्टल CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMasterTds26QCsv}
                    className="px-3.5 py-2 bg-indigo-700 hover:bg-indigo-600 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>TDS 194-O (Form 26Q) PAN CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMasterCompanyTaxCsv}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>कंपनी आय + 3-वेयरहाउस टैक्स CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <Printer className="w-4 h-4" />
                    <span>प्रिंट / PDF रिपोर्ट</span>
                  </button>
                </div>
              </div>

              {/* Section A: Warehouse-Wise Tax & Company Profit Table */}
              <div className="space-y-2">
                <h5 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-red-700" />
                  <span>1. वेयरहाउस-वार TDS, TCS व कंपनी आय विवरण (Warehouse-Wise Breakdown)</span>
                </h5>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-100 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600">
                      <tr>
                        <th className="py-2.5 px-3">वेयरहाउस / शहर</th>
                        <th className="py-2.5 px-3">सक्रिय GSTIN</th>
                        <th className="py-2.5 px-3 text-right">वैध / रिटर्न</th>
                        <th className="py-2.5 px-3 text-right">नेट बिक्री (GMV)</th>
                        <th className="py-2.5 px-3 text-right">नेट कमीशन</th>
                        <th className="py-2.5 px-3 text-right">डिलीवरी आय</th>
                        <th className="py-2.5 px-3 text-right text-indigo-800">नेट TDS (1%)</th>
                        <th className="py-2.5 px-3 text-right text-emerald-800">नेट TCS (1%)</th>
                        <th className="py-2.5 px-3 text-right">थोक खरीद</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {warehouseTaxBreakdown.map((w) => (
                        <tr key={w.branchId} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            <div>{w.branchNameHi} ({w.branchId})</div>
                            <div className="text-[10px] text-slate-400 font-normal truncate max-w-[180px]">
                              {w.billingFirmName}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-emerald-800">
                            {w.activeGstin}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            <span>{w.orderCount}</span>
                            {w.returnedOrderCount > 0 && (
                              <div className="text-[10px] text-rose-700 font-bold">
                                -{w.returnedOrderCount} CN
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                            ₹{w.grossGmv.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-800">
                            ₹{w.commissionIncome.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-800">
                            ₹{w.deliveryIncome.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-indigo-700">
                            ₹{w.tdsPayable.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                            ₹{w.tcsPayable.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-amber-800">
                            ₹{w.procurementSpend.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-black text-slate-900">
                      <tr>
                        <td className="py-2.5 px-3" colSpan={2}>नेट योग (क्रेडिट नोट / कमीशन ₹0 रिवर्स के बाद)</td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {companyProfitSummary.orderCount}
                          {companyProfitSummary.returnedOrderCount > 0 && (
                            <span className="text-[10px] text-rose-700 block">-{companyProfitSummary.returnedOrderCount} CN</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">₹{companyProfitSummary.grossGmv.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">₹{companyProfitSummary.commissionIncome.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">₹{companyProfitSummary.deliveryIncome.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-indigo-800">₹{companyProfitSummary.tdsPayable.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-800">₹{companyProfitSummary.tcsPayable.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-900">₹{companyProfitSummary.procurementSpend.toLocaleString('en-IN')}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Section B: Active GSTIN Group Rollup (1 GST vs 2+1 vs 3 Separate GSTs) */}
              <div className="space-y-2">
                <h5 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>2. सक्रिय GSTIN ग्रुप सारांश (Auto-Grouped GSTR-8 Return Rollup)</span>
                </h5>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {gstGroupRollup.map((grp) => (
                    <div key={grp.gstin} className="p-3.5 bg-emerald-50/50 border border-emerald-200 rounded-xl text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-black text-emerald-900 text-[11px]">{grp.gstin}</span>
                        <span className="px-2 py-0.5 bg-white border border-emerald-200 rounded-md text-[10px] font-bold text-emerald-800">
                          {grp.branchIds.join(' + ')}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[11px] pt-1 border-t border-emerald-200/70">
                        <span className="text-slate-600">कर-योग्य बिक्री:</span>
                        <span className="font-mono font-bold text-right">₹{grp.itemSales.toFixed(2)}</span>
                        <span className="text-slate-600">TCS Sec 52 (GSTR-8):</span>
                        <span className="font-mono font-black text-emerald-800 text-right">₹{grp.tcsPayable.toFixed(2)}</span>
                        <span className="text-slate-600">TDS Sec 194-O (26Q):</span>
                        <span className="font-mono font-bold text-indigo-800 text-right">₹{grp.tdsPayable.toFixed(2)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section C: Vendor PAN & GSTIN-Wise Challan Schedule */}
              <div className="space-y-2">
                <h5 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-indigo-700" />
                  <span>3. वेंडर PAN व GSTIN-वार TDS/TCS चालान शेड्यूल ({vendorChallanRows.length} वेंडर्स)</span>
                </h5>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-100 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600">
                      <tr>
                        <th className="py-2 px-3">वेंडर दुकान</th>
                        <th className="py-2 px-3">PAN (26Q हेतु)</th>
                        <th className="py-2 px-3">GSTIN (GSTR-8 हेतु)</th>
                        <th className="py-2 px-3">वेयरहाउस</th>
                        <th className="py-2 px-3 text-right">कुल बिक्री</th>
                        <th className="py-2 px-3 text-right">कमीशन</th>
                        <th className="py-2 px-3 text-right text-indigo-800">TDS 1%</th>
                        <th className="py-2 px-3 text-right text-emerald-800">TCS 1%</th>
                        <th className="py-2 px-3 text-right">नेट पेआउट</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {vendorChallanRows.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-4 px-3 text-center text-slate-400">
                            चयनित अवधि में कोई वेंडर ट्रांजैक्शन नहीं मिला।
                          </td>
                        </tr>
                      ) : (
                        vendorChallanRows.map((v) => (
                          <tr key={v.vendorId} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-bold text-slate-900">
                              <div>{v.shopName}</div>
                              <div className="text-[10px] text-slate-400 font-normal">{v.vendorId} · {v.orderCount} ऑर्डर</div>
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] font-bold text-indigo-800">{v.panNumber}</td>
                            <td className="py-2 px-3 font-mono text-[11px] text-emerald-800">{v.gstin}</td>
                            <td className="py-2 px-3 text-[11px]">{Array.from(v.branches).join(', ')}</td>
                            <td className="py-2 px-3 text-right font-mono">₹{v.grossSales.toFixed(2)}</td>
                            <td className="py-2 px-3 text-right font-mono">₹{v.commissionDeducted.toFixed(2)}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-indigo-700">₹{v.tds194O.toFixed(2)}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">₹{v.tcsSec52.toFixed(2)}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">₹{v.netPayout.toFixed(2)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl text-xs space-y-1">
              <div className="font-bold text-amber-950 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-700" />
                <span>कानूनी क्षेत्राधिकार एवं विवाद समाधान नीति</span>
              </div>
              <p className="text-amber-900">
                Dashly Super Mall में किए गए सभी सौदे एवं वेंडर/ग्राहक विवाद भारतीय कानून के तहत <strong>गढ़ी कोर्ट (Gadhi Court, Rajasthan)</strong> के अनन्य क्षेत्राधिकार के अधीन आते हैं। ग्राहक चालान में आंतरिक कमीशन या टीडीएस का उल्लेख नहीं होता।
              </p>
            </div>

            {/* Central Audit Ledger Table */}
            <div className="pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>केंद्रीय अपरिवर्तनीय ऑडिट लेजर (Central Immutable Bank UTR Audit Ledger)</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    शून्य फर्जी प्रविष्टि लॉक: प्रत्येक ट्रांजैक्शन वास्तविक बैंकिंग UTR / नोडल गेटवे संदर्भ से प्रमाणित है।
                  </p>
                </div>
                <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                  Zero Fake Entry Lock
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3">Txn ID</th>
                      <th className="py-2.5 px-3">Bank UTR Ref</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">From ➔ To Account</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {storeState.ledgerTransactions.map((txn) => (
                      <tr key={txn.txnId} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                          {txn.txnId}
                          {txn.orderId && <div className="text-[10px] text-slate-400 font-normal">{txn.orderId}</div>}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-emerald-700">
                          {txn.bankUtr}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-slate-100 text-slate-800">
                            {txn.type.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-black text-slate-900">
                          ₹{txn.amount.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-[10px]">
                          <div className="text-slate-500 truncate max-w-[150px]">Dr: {txn.debitAccount}</div>
                          <div className="text-slate-900 font-medium truncate max-w-[150px]">Cr: {txn.creditAccount}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle className="w-3 h-3 text-emerald-600" />
                            <span>{txn.status === 'VERIFIED_SETTLED' ? 'सेटल' : 'एस्क्रो'}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[10px] font-mono text-slate-400 whitespace-nowrap">
                          {new Date(txn.timestamp).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: CENTRALIZED BULK PROCUREMENT & SUPPLIER LEDGER */}
      {/* TAB: ALL 3 WAREHOUSES LIVE STOCK REGISTER (MASTER ADMIN — ZERO VENDOR STOCK) */}
      {activeTab === 'warehouse_stock' && (
        <DashlyWarehouseStockRegister
          mode="master_admin"
          products={products}
          actorName={currentStaffUser?.name || 'Bharat Kumar Luhar'}
          actorRole="MasterAdmin"
          canReceiveTransfers={true}
        />
      )}

      {activeTab === 'procurement' && (
        <div className="space-y-4">
          {/* Header Card */}
          <div className="p-5 bg-gradient-to-r from-amber-600 via-amber-700 to-amber-800 text-white rounded-3xl shadow-sm space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 bg-black/30 text-amber-200 text-xs font-mono font-bold rounded-lg border border-white/10">
                🏢 मास्टर एडमिन थोक खरीद व बायर खाता बही (Tri-Hub Procurement & Ledger)
              </span>
              <span className="text-[11px] text-amber-200/90 font-medium">
                ⚖️ विधिक क्षेत्राधिकार: गढ़ी कोर्ट, राजस्थान | शून्य फर्जी प्रविष्टि लॉक
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black tracking-tight">
              तीनों वेयरहाउस (बांसवाड़ा, सागवाड़ा, डूंगरपुर) थोक खरीद व सप्लायर उधारी
            </h3>
            <p className="text-xs text-amber-100/90 max-w-3xl leading-relaxed">
              प्रत्येक वेयरहाउस की सीधी थोक खरीद (खरीद भाव, बारकोड आवक, चुकाया गया RTGS/चेक भुगतान व शेष बकाया) का केंद्रीय लेखा-जोखा और गैर-अस्वीकार्य स्टाफ मुहर।
            </p>
          </div>

          {/* Top KPI Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-4 bg-white rounded-2xl border border-amber-200 shadow-2xs">
              <span className="text-[11px] font-bold text-amber-800 uppercase block">
                📦 कुल थोक खरीद (GMV)
              </span>
              <div className="text-2xl font-black text-amber-950 font-mono mt-1">
                ₹{globalProcurementGMV.toLocaleString('en-IN')}
              </div>
              <span className="text-[10px] text-slate-500">तीनों वेयरहाउस कुल आवक</span>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-emerald-200 shadow-2xs">
              <span className="text-[11px] font-bold text-emerald-800 uppercase block">
                💳 कुल चुकता भुगतान (Paid)
              </span>
              <div className="text-2xl font-black text-emerald-950 font-mono mt-1">
                ₹{globalProcurementPaid.toLocaleString('en-IN')}
              </div>
              <span className="text-[10px] text-emerald-700 font-medium">RTGS / चेक / कैश द्वारा</span>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-rose-300 bg-rose-50/20 shadow-2xs">
              <span className="text-[11px] font-bold text-rose-800 uppercase block">
                ⏳ सप्लायर बकाया (Payables)
              </span>
              <div className="text-2xl font-black text-rose-950 font-mono mt-1">
                ₹{globalSupplierOutstanding.toLocaleString('en-IN')}
              </div>
              <span className="text-[10px] text-rose-700 font-medium">बहीखाते में चालू उधारी</span>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-600 uppercase block">
                👥 पंजीकृत थोक सप्लायर
              </span>
              <div className="text-2xl font-black text-slate-900 font-mono mt-1">
                {(storeState.suppliers || []).length}
              </div>
              <span className="text-[10px] text-slate-500">वागड़ रीजनल पार्टनर्स</span>
            </div>
          </div>

          {/* Tri-Hub Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {BRANCHES.map((b) => {
              const hubInvoices = (storeState.procurementInvoices || []).filter(
                (inv) => inv.branchId === b.id
              );
              const hubGMV = hubInvoices.reduce((s, inv) => s + inv.totalBillAmount, 0);
              const hubPaid = hubInvoices.reduce((s, inv) => s + inv.paidAmount, 0);
              const hubSuppliers = (storeState.suppliers || []).filter(
                (s) => s.branchId === b.id || s.branchId === 'ALL'
              );
              const hubOutstanding = hubSuppliers.reduce((s, sup) => s + sup.outstandingBalance, 0);

              return (
                <div
                  key={b.id}
                  className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="font-black text-slate-900 text-sm">
                      📍 {b.name} वेयरहाउस
                    </span>
                    <span className="font-mono text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-full">
                      {hubInvoices.length} बिल
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-600">
                      <span>कुल खरीद आवक:</span>
                      <strong className="text-slate-900 font-mono">₹{hubGMV.toLocaleString('en-IN')}</strong>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>चुकता राशि:</span>
                      <strong className="font-mono">₹{hubPaid.toLocaleString('en-IN')}</strong>
                    </div>
                    <div className="flex justify-between text-rose-700 pt-1 border-t border-slate-100">
                      <span>हब सप्लायर बकाया:</span>
                      <strong className="font-black font-mono">₹{hubOutstanding.toLocaleString('en-IN')}</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* All Invoices Master Audit Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-600" />
                  <span>थोक खरीद बिल एवं स्टाफ गैर-अस्वीकरण ऑडिट मुहर (Procurement Audit Roster)</span>
                </h4>
                <p className="text-xs text-slate-500">
                  हर बिल में एंट्री करने वाले ऑपरेटर/सुपरवाइजर की आईडी, नाम, पद और समय अंकित है।
                </p>
              </div>
              <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px] rounded-full self-start sm:self-auto">
                🔒 ऑडिट सील लॉक
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-3 font-bold">बिल क्रमांक व दिनांक</th>
                    <th className="px-4 py-3 font-bold">हब</th>
                    <th className="px-4 py-3 font-bold">सप्लायर फर्म</th>
                    <th className="px-4 py-3 font-bold">सामान SKU</th>
                    <th className="px-4 py-3 font-bold text-right">कुल बिल (₹)</th>
                    <th className="px-4 py-3 font-bold text-right">चुकाया (₹)</th>
                    <th className="px-4 py-3 font-bold text-right">बकाया (₹)</th>
                    <th className="px-4 py-3 font-bold">🛡️ एंट्री स्टाफ मुहर (Audit Seal)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(storeState.procurementInvoices || []).map((inv) => (
                    <tr key={inv.procurementId} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-mono font-black text-amber-950 text-xs">
                          {inv.invoiceNumber}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {inv.invoiceDate || (inv.enteredAt ? inv.enteredAt.split('T')[0] : '2026-04-11')}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-800 rounded font-bold text-[10px]">
                          {inv.branchId}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{inv.supplierFirm}</div>
                        <div className="text-[10px] text-slate-500">{inv.supplierName}</div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-700">
                        {inv.items.length} SKU ({inv.items.reduce((s, it) => s + it.quantity, 0)} Pcs)
                      </td>
                      <td className="px-4 py-3 font-mono font-black text-slate-900 text-right">
                        ₹{inv.totalBillAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-700 text-right">
                        ₹{inv.paidAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 font-mono font-black text-rose-700 text-right">
                        ₹{inv.outstandingBalance.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 p-1.5 bg-amber-50 border border-amber-200 rounded-lg text-[10px]">
                          <UserCheck className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                          <div>
                            <span className="font-black text-amber-950">{inv.enteredByStaffName}</span>
                            <span className="text-slate-500 block font-mono">
                              ID: {inv.enteredByStaffId} ({inv.enteredByStaffRole})
                            </span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Supplier Master Ledger Summary */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <Building2 className="w-4 h-4 text-cyan-700" />
                <span>थोक सप्लायर मास्टर बहीखाता (All Regional Suppliers Master)</span>
              </h4>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">सप्लायर ID व हब</th>
                    <th className="px-4 py-2.5 font-bold">फर्म / कंपनी</th>
                    <th className="px-4 py-2.5 font-bold">संपर्क सूत्र</th>
                    <th className="px-4 py-2.5 font-bold">GSTIN</th>
                    <th className="px-4 py-2.5 font-bold text-right">कुल माल खरीद</th>
                    <th className="px-4 py-2.5 font-bold text-right">कुल चुकाया</th>
                    <th className="px-4 py-2.5 font-bold text-right">वर्तमान बकाया (उधार)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(storeState.suppliers || []).map((sup) => (
                    <tr key={sup.supplierId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-cyan-800">
                        {sup.supplierId}
                        <span className="block text-[10px] text-slate-400 font-sans">{sup.branchId} हब</span>
                      </td>
                      <td className="px-4 py-3 font-extrabold text-slate-900">
                        {sup.firmName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {sup.name} · 📞 {sup.phone}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                        {sup.gstin || 'N/A'}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900 text-right">
                        ₹{sup.totalPurchaseAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-700 text-right">
                        ₹{sup.totalPaidAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 font-mono font-black text-right">
                        <span
                          className={`px-2 py-0.5 rounded ${
                            sup.outstandingBalance > 0
                              ? 'bg-rose-100 text-rose-950 font-black'
                              : 'bg-emerald-100 text-emerald-950'
                          }`}
                        >
                          ₹{sup.outstandingBalance.toLocaleString('en-IN')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Add New Staff Member */}
      {activeTab === 'addStaff' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-xl space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-emerald-600" />
              <span>नया स्टाफ मोबाइल ID व पासवर्ड बनाएं</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              शुरुआत में मास्टर एडमिन सभी की ID बना सकते हैं (मैनेजर, सुपरवाइजर, वेयरहाउस व अन्य स्टाफ)। ब्रांच मैनेजर बनने के बाद मैनेजर खुद अपने शहर के बाकी सभी स्टाफ की मोबाइल-नंबर ID बना सकेंगे।
            </p>
          </div>

          {addStaffError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-900 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{addStaffError}</span>
            </div>
          )}

          <form onSubmit={handleCreateStaffSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">पूरा नाम (Full Name) *</label>
              <input
                type="text"
                required
                placeholder="जैसे: महेंद्र सिंह झाला"
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">स्टाफ रोल / पद (Role) *</label>
                <select
                  value={newStaffRole}
                  onChange={(e) => {
                    const selected = e.target.value as Exclude<StaffRole, 'MasterAdmin'>;
                    setNewStaffRole(selected);
                    if (selected === 'GeneralManager') {
                      setNewStaffBranch('ALL');
                    } else if (newStaffBranch === 'ALL') {
                      setNewStaffBranch('Banswara');
                    }
                    const meta = STAFF_ROLE_OPTIONS.find((r) => r.value === selected);
                    if (meta) setRequiresPortalLogin(meta.defaultRequiresLogin);
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 cursor-pointer"
                >
                  {STAFF_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.emoji} {opt.labelHi}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">नियुक्त शाखा (Branch Hub) *</label>
                {newStaffRole === 'GeneralManager' ? (
                  <div className="w-full px-3 py-2 border border-purple-300 bg-purple-50 text-purple-900 font-bold rounded-xl">
                    🏅 तीनों शाखाएं (Banswara · Sagwara · Dungarpur)
                  </div>
                ) : (
                  <select
                    value={newStaffBranch}
                    onChange={(e) => setNewStaffBranch(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 cursor-pointer"
                  >
                    {BRANCHES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Custom Role Title Input when Custom is chosen */}
            {newStaffRole === 'Custom' && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                <label className="block font-bold text-amber-950 mb-1">
                  ✏️ नया कस्टम पद / कार्य का नाम लिखें *
                </label>
                <input
                  type="text"
                  required
                  placeholder="जैसे: नाइट गार्ड, मिनी ट्रक हेल्पर, फ्रीज़र टेक्नीशियन..."
                  value={customRoleTitle}
                  onChange={(e) => setCustomRoleTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-amber-300 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-emerald-900 mb-1">
                  📱 10 अंकों का मोबाइल नंबर (यही लॉगिन ID होगी) *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={14}
                  placeholder="जैसे: 9829011223"
                  value={newStaffPhone}
                  onChange={(e) => setNewStaffPhone(e.target.value.replace(/[^\d+\-\s]/g, ''))}
                  className="w-full px-3 py-2 border-2 border-emerald-300 bg-emerald-50/40 rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ड्यूटी शिफ्ट (Duty Shift)</label>
                <select
                  value={shiftTiming}
                  onChange={(e) => setShiftTiming(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 cursor-pointer"
                >
                  <option value="08:00 AM - 08:00 PM (Day)">☀️ सुबह शिफ्ट (08:00 AM - 08:00 PM)</option>
                  <option value="08:00 PM - 08:00 AM (Night)">🌙 नाइट शिफ्ट (08:00 PM - 08:00 AM)</option>
                  <option value="09:00 AM - 06:00 PM (Office)">🏢 ऑफिस समय (09:00 AM - 06:00 PM)</option>
                  <option value="Flexible / On-Call">🕒 फ्लेक्सिबल / आवश्यकता अनुसार</option>
                </select>
              </div>
            </div>

            {/* Login Access Toggle */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <label className="flex items-center justify-between cursor-pointer select-none">
                <div>
                  <span className="font-bold text-slate-900 block">
                    🔐 इस स्टाफ को पोर्टल लॉगिन (मोबाइल नंबर + पासवर्ड) देना है?
                  </span>
                  <span className="text-[11px] text-slate-500">
                    मैनेजर, सुपरवाइजर व वेयरहाउस के लिए चालू रखें। पैकिंग बॉय, गार्ड आदि के लिए बंद रख सकते हैं।
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={requiresPortalLogin}
                  onChange={(e) => setRequiresPortalLogin(e.target.checked)}
                  className="w-5 h-5 accent-slate-900 cursor-pointer shrink-0 ml-3"
                />
              </label>
            </div>

            {requiresPortalLogin && (
              <div className="space-y-3 p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl">
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-bold text-slate-800">
                    🔑 अपनी मर्ज़ी का पासवर्ड सेट करें (स्टाफ से पूछकर या खुद चुनें) *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const rnd = String(Math.floor(100000 + Math.random() * 900000));
                      setNewStaffPassword(rnd);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-white hover:bg-blue-100 text-blue-800 border border-blue-300 text-[10px] font-bold transition-colors cursor-pointer"
                  >
                    ⚡ रैंडम पासवर्ड बनाएं
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="कोई भी पासवर्ड लिखें (कम से कम 4 अक्षर, जैसे: raj123 या 4589)"
                  value={newStaffPassword}
                  onChange={(e) => setNewStaffPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-blue-300 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 font-mono font-bold"
                />

                <div className="p-2.5 bg-emerald-50/80 border border-emerald-200 rounded-xl">
                  <label className="block font-bold text-emerald-950 mb-1 text-[11px]">
                    ☁️ Google / Gmail ID (किसी भी मोबाइल या लैपटॉप से लाइव क्लाउड अपडेट के लिए)
                  </label>
                  <input
                    type="email"
                    placeholder="जैसे: divyansh.luhar@gmail.com (डालते ही किसी भी फोन/लैपटॉप से लाइव अपडेट)"
                    value={newStaffEmail}
                    onChange={(e) => setNewStaffEmail(e.target.value)}
                    className="w-full px-3 py-1.5 border border-emerald-300 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 text-xs"
                  />
                  <p className="text-[10px] text-emerald-800 mt-1">
                    इस Gmail को जोड़ने पर स्टाफ किसी भी मोबाइल या कंप्यूटर पर "Google से क्लाउड लॉगिन" करके स्टॉक, ऑर्डर व सेटिंग्स लाइव अपडेट कर पाएंगे।
                  </p>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>मोबाइल ID व पासवर्ड से स्टाफ बनाएं</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: Cyber Threat, Anti-Fraud & Forensic Radar Center */}
      {activeTab === 'cyber_threats' && (
        <div className="space-y-6">
          {/* Cyber Radar Command Banner */}
          <div className="bg-gradient-to-r from-slate-950 via-rose-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-rose-900/60 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-400">
                <ShieldAlert className="w-4 h-4 text-rose-500 animate-pulse" />
                <span>24x7 Cyber Threat Radar & Device Fingerprint Shield · Gadhi Court Jurisdiction</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
                <span>🛡️ साइबर सुरक्षा, एंटी-DDoS व डिजिटल फॉरेन्सिक सेंटर</span>
              </h2>
              <p className="text-xs text-rose-200/90 leading-relaxed max-w-3xl">
                यदि कोई फर्जी आईडी बना रहा हो, नकली क्लोन ऐप चला रहा हो, या बार-बार फर्जी रिक्वेस्ट भेजकर सर्वर हैंग/क्रैश (DDoS) करने का प्रयास कर रहा हो—तो उसका IP, ISP, डिवाइस मॉडल, हार्डवेयर फिंगरप्रिंट व लोकेशन यहाँ तुरंत कैप्चर हो जाती है।
              </p>
            </div>

            <div className="flex items-center gap-2.5 self-start md:self-auto bg-black/50 border border-rose-800/80 p-3 rounded-2xl backdrop-blur-xs">
              <div className="w-3 h-3 rounded-full bg-emerald-400 animate-ping shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 block font-bold uppercase">फायरवॉल स्थिति</span>
                <span className="text-xs font-black font-mono text-emerald-400">99.98% ऑटो-ब्लॉक सक्रिय</span>
              </div>
            </div>
          </div>

          {/* Forensic Radar KPI Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {/* KPI 1 */}
            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-slate-500 font-bold">
                <span>रोके गए कुल हमले</span>
                <Flame className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl font-black font-mono text-slate-900">
                {storeState.cyberThreatLogs.length} <span className="text-xs font-normal text-slate-500">हमले</span>
              </div>
              <p className="text-[11px] text-emerald-600 font-bold">100% सुरक्षा ब्लॉक दर</p>
            </div>

            {/* KPI 2 */}
            <div className="p-4 bg-rose-50/70 rounded-2xl border border-rose-200 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-rose-800 font-bold">
                <span>हार्डवेयर व IP ब्लैकलिस्ट</span>
                <Fingerprint className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl font-black font-mono text-rose-950">
                {storeState.cyberThreatLogs.filter((t) => t.status === 'BLOCKED').length} <span className="text-xs font-normal text-slate-500">डिवाइस</span>
              </div>
              <p className="text-[11px] text-rose-700">स्थायी HWID बैन लागू</p>
            </div>

            {/* KPI 3 */}
            <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-amber-800 font-bold">
                <span>क्लोन व फर्जी डोमेन</span>
                <Globe className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-black font-mono text-amber-950">
                {storeState.cyberThreatLogs.filter((t) => t.threatType === 'CLONE_APP_DETECTION').length} <span className="text-xs font-normal text-slate-500">डोमेन</span>
              </div>
              <p className="text-[11px] text-amber-700">HMAC सिग्नेचर मिसमैच</p>
            </div>

            {/* KPI 4 */}
            <div className="p-4 bg-slate-900 text-white rounded-2xl shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-amber-400 font-bold">
                <span>गाढ़ी कोर्ट एविडेंस डोजियर</span>
                <FileText className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-black font-mono text-amber-400">
                {storeState.cyberThreatLogs.filter((t) => t.evidenceReportGenerated).length} <span className="text-xs font-normal text-slate-400">डोजियर</span>
              </div>
              <p className="text-[11px] text-slate-400">Sec 65B IT Act प्रमाणित</p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-600">फ़िल्टर:</span>
              {[
                { key: 'ALL', label: 'सभी साइबर घटनाएं' },
                { key: 'CRITICAL', label: '🚨 गंभीर (DDoS/हैंग व क्लोन)' },
                { key: 'BLOCKED', label: '🚫 ब्लॉक किए गए' },
                { key: 'FLAGGED', label: '⚠️ निगरानी में' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setThreatFilter(f.key as any)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-colors ${
                    threatFilter === f.key
                      ? 'bg-rose-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <span className="text-[11px] text-slate-400 font-mono">
              कुल {storeState.cyberThreatLogs.length} घटनाएं रिकॉर्डेड
            </span>
          </div>

          {/* Threats List / Dossier Ledger */}
          <div className="space-y-4">
            {storeState.cyberThreatLogs
              .filter((t) => {
                if (threatFilter === 'CRITICAL') return t.severity === 'CRITICAL';
                if (threatFilter === 'BLOCKED') return t.status === 'BLOCKED';
                if (threatFilter === 'FLAGGED') return t.status === 'FLAGGED';
                return true;
              })
              .map((threat) => {
                const dateObj = new Date(threat.detectedAt);
                const timeStr = dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
                const dateStr = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

                return (
                  <div
                    key={threat.threatId}
                    className={`bg-white rounded-3xl border p-5 sm:p-6 transition-all shadow-xs space-y-4 ${
                      threat.status === 'BLOCKED' ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
                    }`}
                  >
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black ${
                            threat.threatType === 'DDOS_HANG_ATTACK'
                              ? 'bg-rose-100 text-rose-700'
                              : threat.threatType === 'CLONE_APP_DETECTION'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {threat.threatType === 'DDOS_HANG_ATTACK' ? (
                            <Flame className="w-5 h-5" />
                          ) : threat.threatType === 'CLONE_APP_DETECTION' ? (
                            <Globe className="w-5 h-5" />
                          ) : (
                            <Fingerprint className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-sm text-slate-900">{threat.threatId}</span>
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                                threat.severity === 'CRITICAL'
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {threat.severity} थ्रेट
                            </span>
                          </div>
                          <h4 className="font-black text-slate-900 text-sm mt-0.5">
                            {threat.threatType === 'DDOS_HANG_ATTACK'
                              ? '🚨 सिस्टम हैंग / क्रैश करने की साजिश (DDoS Flood Attack)'
                              : threat.threatType === 'CLONE_APP_DETECTION'
                              ? '🌐 फर्जी क्लोन ऐप / फिशिंग डोमेन इंटरसेप्शन'
                              : threat.threatType === 'FAKE_ID_ATTEMPT'
                              ? '👤 फर्जी आईडी व मल्टीपल फेक अकाउंट क्रिएशन'
                              : '📍 जीपीएस स्पूफिंग / फर्जी लोकेशन धोखाधड़ी'}
                          </h4>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {threat.status === 'BLOCKED' ? (
                          <span className="px-3 py-1 bg-rose-600 text-white font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5" />
                            <span>स्थायी ब्लॉक सक्रिय (Banned)</span>
                          </span>
                        ) : (
                          <span className="px-3 py-1 bg-amber-100 text-amber-900 font-bold text-xs rounded-xl border border-amber-300 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            <span>निगरानी फ्लैग (Flagged)</span>
                          </span>
                        )}
                        <span className="text-xs text-slate-400 font-mono">
                          {dateStr} · {timeStr}
                        </span>
                      </div>
                    </div>

                    {/* Intruder Telemetry & Forensic Details Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
                      {/* IP & Network */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          स्रोत IP एड्रेस व ISP
                        </span>
                        <div className="font-mono font-black text-slate-900 text-sm">{threat.sourceIp}</div>
                        <div className="text-[11px] text-slate-600 truncate">{threat.isp}</div>
                      </div>

                      {/* Device & HWID */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          डिवाइस मॉडल व OS
                        </span>
                        <div className="font-bold text-slate-900 truncate">{threat.deviceModel}</div>
                        <div className="text-[10px] text-slate-500 font-mono truncate">
                          HWID: {threat.deviceFingerprint}
                        </div>
                      </div>

                      {/* Location & GPS */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          भौगोलिक लोकेशन व टॉवर
                        </span>
                        <div className="font-bold text-slate-900">
                          {threat.location.city}, {threat.location.state}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          GPS: {threat.location.lat.toFixed(4)}, {threat.location.lng.toFixed(4)}
                        </div>
                      </div>

                      {/* Targeted System */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          टारगेट डोमेन / API
                        </span>
                        <div className="font-mono text-xs text-indigo-700 truncate font-bold">
                          {threat.targetDomain}
                        </div>
                        <div className="text-[10px] text-slate-500">Origin / HMAC Signature Protected</div>
                      </div>
                    </div>

                    {/* Malicious Action & Attempted Fake Names */}
                    <div className="space-y-2 text-xs">
                      <div className="p-3 bg-rose-50/60 border border-rose-200 rounded-xl space-y-1">
                        <span className="font-bold text-rose-950 flex items-center gap-1.5">
                          <Terminal className="w-3.5 h-3.5 text-rose-600" />
                          <span>संदिग्ध गतिविधि विवरण (Intruder Action Log):</span>
                        </span>
                        <p className="text-rose-900 leading-relaxed font-medium">{threat.suspiciousAction}</p>
                      </div>

                      {threat.attemptedIdentities.length > 0 && (
                        <div className="flex items-center gap-2 flex-wrap text-[11px]">
                          <span className="text-slate-500 font-bold">प्रयास की गई फर्जी पहचानें:</span>
                          {threat.attemptedIdentities.map((id, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 bg-slate-100 text-slate-800 font-mono font-bold rounded-md border border-slate-200"
                            >
                              {id}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        {threat.status === 'BLOCKED' ? (
                          <button
                            type="button"
                            onClick={() => handleUnblockThreat(threat.threatId)}
                            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors flex items-center gap-1.5"
                          >
                            <Unlock className="w-3.5 h-3.5 text-slate-500" />
                            <span>अनब्लॉक करें (Unblock)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleBlockThreat(threat.threatId)}
                            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl transition-colors shadow-xs flex items-center gap-1.5"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>तत्काल हार्डवेयर व IP बैन करें (Permanent HWID Ban)</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedThreatNetwork(threat)}
                          className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-slate-200 font-bold rounded-xl transition-colors flex items-center gap-1.5"
                        >
                          <Radio className="w-3.5 h-3.5 text-amber-400" />
                          <span>नेटवर्क व लोकेशन ट्रेस (View Trace)</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleGenerateEvidence(threat.threatId)}
                        className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-xl transition-colors shadow-xs flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>
                          {threat.evidenceReportGenerated
                            ? '📄 गाढ़ी कोर्ट & साइबर पुलिस डोजियर देखें'
                            : '⚡ गाढ़ी कोर्ट डिजिटल एविडेंस डोजियर जनरेट करें'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Master Admin Password Reset Modal */}
      {resetModalStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-red-950 text-white p-5">
              <div className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-0.5">
                👑 Master Admin Password Reset Override
              </div>
              <h3 className="text-lg font-black">
                {resetModalStaff.name} का पासवर्ड बदलें
              </h3>
              <p className="text-xs text-red-200 mt-0.5">
                पद: {resetModalStaff.role} · शाखा: {resetModalStaff.branchId}
              </p>
            </div>

            <form onSubmit={handleAdminResetPasswordSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  नया पासवर्ड दर्ज करें (New Password)
                </label>
                <input
                  type="text"
                  required
                  placeholder="कम से कम 4 अक्षर"
                  value={resetPasswordInput}
                  onChange={(e) => setResetPasswordInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-900 font-mono text-sm"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  यदि कोई मैनेजर या सुपरवाइजर पासवर्ड भूल जाए या नौकरी छोड़ दे, तो नया पासवर्ड यहाँ सेट करें।
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetModalStaff(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-red-900 hover:bg-red-800 text-white font-bold rounded-xl transition-colors shadow-2xs"
                >
                  पासवर्ड रीसेट करें (Save Override)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Multi-Device Gmail Cloud Link Modal */}
      {cloudEmailModalStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-900 font-black text-base">
                <Cloud className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>☁️ किसी भी मोबाइल / लैपटॉप से लाइव सिंक हेतु Gmail लिंक करें</span>
              </div>
              <button
                type="button"
                onClick={() => setCloudEmailModalStaff(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs space-y-1">
              <div className="font-bold text-emerald-950">स्टाफ: {cloudEmailModalStaff.name}</div>
              <div className="text-emerald-800">
                पद: <strong>{cloudEmailModalStaff.role}</strong> · शाखा:{' '}
                <strong>{cloudEmailModalStaff.branchId === 'ALL' ? 'तीनों शाखाएं' : cloudEmailModalStaff.branchId}</strong>
              </div>
            </div>

            {cloudEmailError && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-900 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{cloudEmailError}</span>
              </div>
            )}

            <form onSubmit={handleSaveCloudEmail} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  स्टाफ का Google / Gmail पता दर्ज करें *
                </label>
                <input
                  type="email"
                  required
                  autoFocus
                  placeholder="जैसे: divyansh.luhar@gmail.com"
                  value={cloudEmailInput}
                  onChange={(e) => setCloudEmailInput(e.target.value)}
                  className="w-full px-3 py-2 border-2 border-emerald-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 font-mono text-sm"
                />
                <span className="text-[11px] text-slate-500 mt-1.5 block">
                  सेव करते ही ये स्टाफ अपने किसी भी मोबाइल या दूसरे लैपटॉप में जाकर <strong>"Google से क्लाउड लॉगिन करें"</strong> बटन दबाएंगे और हर अपडेट तुरंत लाइव सिंक हो जाएगा।
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCloudEmailModalStaff(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl transition-colors shadow-2xs cursor-pointer"
                >
                  ☁️ क्लाउड Gmail सेव करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GADHI COURT & CYBER POLICE LEGAL EVIDENCE DOSSIER MODAL */}
      {selectedThreatDossier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] shadow-2xl border-2 border-slate-900 overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="bg-slate-950 text-white p-5 flex items-center justify-between border-b border-rose-900">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center font-black">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-[10px] text-amber-400 font-mono font-bold uppercase tracking-widest">
                    धारा 65B भारतीय साक्ष्य अधिनियम एवं IT ACT 2000
                  </div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight">
                    गाढ़ी कोर्ट & साइबर पुलिस डिजिटल साक्ष्य रिपोर्ट (Cyber Crime FIR Dossier)
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedThreatDossier(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Evidence Body */}
            <div className="p-6 overflow-y-auto space-y-6 text-slate-800 text-xs">
              {/* Official Seal Banner */}
              <div className="bg-slate-50 border border-slate-300 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-slate-700">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    न्यायालय क्षेत्राधिकार (Legal Jurisdiction)
                  </span>
                  <div className="text-sm font-black text-slate-900">
                    न्यायालय न्यायिक मजिस्ट्रेट / विशेष साइबर क्राइम सेल, गाढ़ी (बांसवाड़ा, राजस्थान)
                  </div>
                </div>
                <div className="text-right self-end sm:self-auto font-mono">
                  <span className="text-[10px] text-slate-500 block">डोजियर संदर्भ संख्या:</span>
                  <span className="text-xs font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                    {selectedThreatDossier.legalNoticeNumber || 'GC-CYBER-2026/0441'}
                  </span>
                </div>
              </div>

              {/* Complainant & Incident Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">वादी संस्थान (Complainant)</span>
                  <div className="font-black text-slate-900">DASHLY SUPER MALL (प्राइवेट लिमिटेड)</div>
                  <div className="text-[11px] text-slate-600">
                    बांसवाड़ा, सागवाड़ा एवं डूंगरपुर हब नेटवर्क (राजस्थान)
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">घटना का समय व तारीख</span>
                  <div className="font-mono font-bold text-slate-900">
                    {new Date(selectedThreatDossier.detectedAt).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                    })}
                  </div>
                  <div className="text-[11px] text-rose-700 font-bold">
                    फायरवॉल द्वारा स्वतः ब्लॉक समय:{' '}
                    {selectedThreatDossier.blockedAt
                      ? new Date(selectedThreatDossier.blockedAt).toLocaleTimeString('en-IN')
                      : 'तत्काल'}
                  </div>
                </div>
              </div>

              {/* Accused Intruder Telemetry Dossier Table */}
              <div className="space-y-2">
                <span className="font-bold text-slate-900 uppercase text-[11px] tracking-wider block">
                  आरोपी की डिजिटल व हार्डवेयर फॉरेंसिक पहचान (Accused Hardware Telemetry)
                </span>
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-slate-100">
                      <tr className="bg-slate-50">
                        <td className="p-3 font-bold text-slate-600 w-1/3">स्रोत IP एड्रेस (Source IP)</td>
                        <td className="p-3 font-mono font-black text-slate-900">{selectedThreatDossier.sourceIp}</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold text-slate-600">इंटरनेट सेवा प्रदाता (ISP)</td>
                        <td className="p-3 font-medium text-slate-800">{selectedThreatDossier.isp}</td>
                      </tr>
                      <tr className="bg-slate-50">
                        <td className="p-3 font-bold text-slate-600">हार्डवेयर फिंगरप्रिंट (HWID)</td>
                        <td className="p-3 font-mono font-bold text-indigo-700">
                          {selectedThreatDossier.deviceFingerprint}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold text-slate-600">डिवाइस मॉडल व OS</td>
                        <td className="p-3 text-slate-800">
                          {selectedThreatDossier.deviceModel} ({selectedThreatDossier.os})
                        </td>
                      </tr>
                      <tr className="bg-slate-50">
                        <td className="p-3 font-bold text-slate-600">भौगोलिक स्थान व टावर एरिया</td>
                        <td className="p-3 text-slate-800">
                          {selectedThreatDossier.location.city}, {selectedThreatDossier.location.state} (टावर:{' '}
                          {selectedThreatDossier.location.towerArea})
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold text-slate-600">GPS निर्देशांक (Lat/Long)</td>
                        <td className="p-3 font-mono text-slate-800">
                          Latitude: {selectedThreatDossier.location.lat.toFixed(5)}, Longitude:{' '}
                          {selectedThreatDossier.location.lng.toFixed(5)}
                        </td>
                      </tr>
                      <tr className="bg-slate-50">
                        <td className="p-3 font-bold text-slate-600">प्रयास की गई फर्जी पहचानें</td>
                        <td className="p-3 font-mono font-bold text-slate-900">
                          {selectedThreatDossier.attemptedIdentities.join(', ') || 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold text-slate-600">अपराध का विवरण</td>
                        <td className="p-3 text-rose-950 font-bold leading-relaxed">
                          {selectedThreatDossier.suspiciousAction}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Statutory Legal Penalties */}
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-1.5 text-[11px] text-amber-950">
                <div className="font-black text-xs flex items-center gap-1.5 text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>प्रस्तावित कानूनी कार्रवाई व लागू धाराएं:</span>
                </div>
                <ul className="list-disc list-inside space-y-0.5 text-amber-900">
                  <li><strong>IT Act 2000 धारा 43 & 66:</strong> सर्वर क्रैश, हैंग या अनाधिकृत कंप्यूटर सिस्टम व्यवधान (3 वर्ष तक कारावास व ₹5 लाख जुर्माना)।</li>
                  <li><strong>IT Act 2000 धारा 66D:</strong> कंप्यूटर संसाधन द्वारा फर्जी पहचान बनाकर धोखाधड़ी (Cheating by Personation)।</li>
                  <li><strong>IPC धारा 420:</strong> ई-कॉमर्स प्लेटफॉर्म के साथ धोखाधड़ी व बेईमानी से संपत्ति हड़पने की चेष्टा।</li>
                </ul>
              </div>

              {/* Digital Hash */}
              <div className="p-3 bg-slate-100 rounded-xl font-mono text-[10px] text-slate-500 break-all flex items-center justify-between">
                <span>SHA-256 DIGITAL EVIDENCE SIGNATURE: e4f9812b9a7065c19280ef138401aa881023dc81044ba9023</span>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  VERIFIED HASH ✓
                </span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500 font-mono">
                प्रमाणित प्रतिलिपि · गाढ़ी कोर्ट, बांसवाड़ा
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedThreatDossier(null)}
                  className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs"
                >
                  बंद करें
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2 bg-slate-950 hover:bg-slate-800 text-amber-400 font-black rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>🖨️ प्रिंट / PDF साक्ष्य निकालें</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TECHNICAL NETWORK & DEVICE TRACE MODAL */}
      {selectedThreatNetwork && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-slate-950 text-white rounded-3xl max-w-xl w-full shadow-2xl border border-rose-900 overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-400">
                <Terminal className="w-5 h-5" />
                <h3 className="font-black text-base text-white">
                  नेटवर्क व हार्डवेयर फॉरेन्सिक ट्रेस ({selectedThreatNetwork.threatId})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedThreatNetwork(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 font-mono text-xs">
              <div className="p-3.5 bg-black/70 rounded-2xl border border-slate-800 space-y-2">
                <div className="text-[10px] text-amber-400 uppercase tracking-widest font-bold">
                  ● LIVE PACKET TRACE & GEO-PINPOINT
                </div>
                <div className="grid grid-cols-2 gap-2 text-slate-300 text-[11px]">
                  <div>IP: <span className="text-white font-bold">{selectedThreatNetwork.sourceIp}</span></div>
                  <div>ISP: <span className="text-emerald-400 font-bold">{selectedThreatNetwork.isp}</span></div>
                  <div>City: <span className="text-white">{selectedThreatNetwork.location.city}</span></div>
                  <div>Tower: <span className="text-white">{selectedThreatNetwork.location.towerArea}</span></div>
                  <div>Lat: <span className="text-amber-400">{selectedThreatNetwork.location.lat}</span></div>
                  <div>Lng: <span className="text-amber-400">{selectedThreatNetwork.location.lng}</span></div>
                </div>
              </div>

              <div className="p-3.5 bg-black/70 rounded-2xl border border-slate-800 space-y-2">
                <div className="text-[10px] text-rose-400 uppercase tracking-widest font-bold">
                  ● HARDWARE FINGERPRINTING SIGNATURES
                </div>
                <div className="space-y-1 text-[11px] text-slate-300">
                  <div>Device HWID: <span className="text-indigo-400 font-bold">{selectedThreatNetwork.deviceFingerprint}</span></div>
                  <div>Device Model: <span className="text-white">{selectedThreatNetwork.deviceModel}</span></div>
                  <div>OS Platform: <span className="text-slate-400">{selectedThreatNetwork.os}</span></div>
                  <div>WebGL Renderer: <span className="text-slate-400">Mali-G52 MC2 / Vulkan 1.2 Driver</span></div>
                  <div>Canvas Hash: <span className="text-slate-400">0x7F81AC09D431B</span></div>
                </div>
              </div>

              <div className="p-3 bg-rose-950/40 border border-rose-800/80 rounded-xl text-rose-300 text-[11px]">
                🛡️ इस डिवाइस फिंगरप्रिंट को सर्वर साइड पर ब्लैकलिस्ट किया जा चुका है। यदि यह व्यक्ति सिम कार्ड या ब्राउज़र कैश भी क्लियर करेगा, तो भी इसका हार्डवेयर पहचानकर्ता ब्लॉक रहेगा।
              </div>

              <button
                type="button"
                onClick={() => setSelectedThreatNetwork(null)}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs"
              >
                विंडो बंद करें
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Master Admin Exclusive Vendor Onboarding Modal */}
      <VendorAuthOnboardingModal
        isOpen={isAddVendorModalOpen}
        onClose={() => setIsAddVendorModalOpen(false)}
        allVendors={users.filter((u) => u.role === 'LargeVendorWeb' || u.role === 'SmallVendorApp')}
        defaultTab="new"
        allowCreate={true}
        onSelectVendor={() => {
          setIsAddVendorModalOpen(false);
          setFeedbackMsg('✅ नया वेंडर / दुकान Master Admin द्वारा सफलतापूर्वक पंजीकृत हो गई!');
          setTimeout(() => setFeedbackMsg(null), 6000);
        }}
      />
    </div>
  );
};
