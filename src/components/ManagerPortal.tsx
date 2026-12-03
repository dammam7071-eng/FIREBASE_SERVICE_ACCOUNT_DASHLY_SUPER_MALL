import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Building2,
  TrendingUp,
  RotateCcw,
  Sliders,
  FileText,
  DollarSign,
  AlertCircle,
  Coins,
  FastForward,
  KeyRound,
  CheckCircle,
  Receipt,
  Printer,
  X,
  Lock,
  ShieldCheck,
  Search,
  Truck,
  Clock,
  Package,
  UserPlus,
  Bike,
  Copy,
  Check,
  Users,
  Eye,
  EyeOff,
  Unlock,
  Plus,
  Phone,
  Camera,
  Cloud,
  Mail,
  GraduationCap,
  IndianRupee,
} from 'lucide-react';
import {
  User,
  Product,
  Order,
  OrderStatus,
  StaffUser,
  StaffRole,
  STAFF_ROLE_OPTIONS,
  LedgerTransaction,
  LedgerTransactionType,
  CodHandoverRequest,
} from '../types';
import { MallStore, BRANCHES } from '../services/store';
import {
  FirebaseSyncService,
  CloudSessionState,
  isValidCloudStaffEmail,
} from '../services/firebaseSync';
import { DeliveryTimer } from './DeliveryTimer';
import {
  DashlyWarehouseStockRegister,
  isDashlyOwnWarehouseProduct,
  getBranchQty,
} from './DashlyWarehouseStockRegister';
import { extractShortCode, maskOrderNumber, maskParcelBarcode } from '../utils/parcelLabel';
import { isHashedCredential } from '../utils/security';
import { useLanguage } from '../services/languageContext';
import { ReturnRadarSlaPanel } from './ReturnRadarSlaPanel';
import { WarehouseAttendanceKiosk } from './WarehouseAttendanceKiosk';
import { CareersAdminPanel } from './CareersAdminPanel';
import { StaffPayrollPanel } from './StaffPayrollPanel';

interface ManagerPortalProps {
  users: User[];
  products: Product[];
  orders: Order[];
  selectedBranchId: string;
  currentStaffUser?: StaffUser | null;
  onViewInvoice: (order: Order) => void;
  onOpenLoginModal?: () => void;
}

export const ManagerPortal: React.FC<ManagerPortalProps> = ({
  users,
  products,
  orders,
  selectedBranchId,
  currentStaffUser,
  onViewInvoice,
  onOpenLoginModal,
}) => {
  const { t, isHindi } = useLanguage();
  // Scoped to manager's branch
  const effectiveBranch =
    currentStaffUser && currentStaffUser.role === 'BranchManager'
      ? currentStaffUser.branchId
      : selectedBranchId;

  const branchConfig = MallStore.getBranchSetting(effectiveBranch);

  // States
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [activeTab, setActiveTab] = useState<
    | 'financials'
    | 'warehouse_stock'
    | 'orders'
    | 'riders'
    | 'staff_team'
    | 'attendance'
    | 'payroll'
    | 'careers_hr'
    | 'settings'
    | 'moderation'
    | 'password'
    | 'audit_ledger'
    | 'inter_hub'
  >('financials');
  const [cronFeedback, setCronFeedback] = useState<string | null>(null);
  const [cloudSession, setCloudSession] = useState<CloudSessionState>(() =>
    FirebaseSyncService.getSession()
  );

  useEffect(() => {
    return FirebaseSyncService.subscribeSession(setCloudSession);
  }, []);

  const isGlobalManagerActor =
    currentStaffUser?.role === 'GeneralManager' || currentStaffUser?.role === 'MasterAdmin';

  // Branch Staff Creation & Management State
  const MANAGER_CREATABLE_ROLES = STAFF_ROLE_OPTIONS.filter(
    (opt) => opt.value !== 'GeneralManager' && (isGlobalManagerActor || opt.value !== 'BranchManager')
  );
  const [branchStaffName, setBranchStaffName] = useState('');
  const [branchStaffPhone, setBranchStaffPhone] = useState('');
  const [branchStaffEmail, setBranchStaffEmail] = useState('');
  const [branchStaffRole, setBranchStaffRole] =
    useState<Exclude<StaffRole, 'MasterAdmin' | 'GeneralManager'>>('BranchSupervisor');
  const [branchStaffCustomRole, setBranchStaffCustomRole] = useState('');
  const [branchStaffShift, setBranchStaffShift] = useState('08:00 AM - 08:00 PM (Day)');
  const [branchStaffRequiresLogin, setBranchStaffRequiresLogin] = useState(true);
  const [branchStaffPassword, setBranchStaffPassword] = useState('');
  const [branchStaffError, setBranchStaffError] = useState<string | null>(null);
  const [showBranchStaffPassMap, setShowBranchStaffPassMap] = useState<Record<string, boolean>>({});
  const [copiedBranchStaffId, setCopiedBranchStaffId] = useState<string | null>(null);
  const [branchResetTarget, setBranchResetTarget] = useState<StaffUser | null>(null);
  const [branchResetNewPass, setBranchResetNewPass] = useState('');
  const [branchEmailTarget, setBranchEmailTarget] = useState<StaffUser | null>(null);
  const [branchEmailInput, setBranchEmailInput] = useState('');

  const branchStaffMembers = MallStore.getState().staffUsers.filter(
    (s) => s.branchId === effectiveBranch && s.role !== 'MasterAdmin'
  );

  const handleCreateBranchStaff = (e: React.FormEvent) => {
    e.preventDefault();
    setBranchStaffError(null);
    const digits10 = branchStaffPhone.replace(/\D/g, '').slice(-10);
    if (!branchStaffName.trim() || digits10.length !== 10) {
      setBranchStaffError('कृपया स्टाफ का पूरा नाम और सही 10 अंकों का मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (branchStaffRole === 'Custom' && !branchStaffCustomRole.trim()) {
      setBranchStaffError('कृपया नए कस्टम पद का नाम लिखें।');
      return;
    }
    if (branchStaffRequiresLogin && branchStaffPassword.trim().length < 6) {
      setBranchStaffError('कृपया कम से कम 6 अक्षरों का मज़बूत पासवर्ड सेट करें।');
      return;
    }

    const oneTimePlainPass = branchStaffPassword.trim();
    const res = MallStore.masterAdminCreateStaff({
      name: branchStaffName.trim(),
      email: branchStaffRequiresLogin ? branchStaffEmail.trim() : '',
      phone: digits10,
      password: branchStaffRequiresLogin ? oneTimePlainPass : '',
      role: branchStaffRole,
      customRoleTitle: branchStaffRole === 'Custom' ? branchStaffCustomRole.trim() : undefined,
      requiresPortalLogin: branchStaffRequiresLogin,
      shiftTiming: branchStaffShift,
      addedBy: currentStaffUser?.name || `ब्रांच मैनेजर (${effectiveBranch})`,
      createdByRole:
        currentStaffUser?.role === 'GeneralManager'
          ? 'GeneralManager'
          : currentStaffUser?.role === 'MasterAdmin'
          ? 'MasterAdmin'
          : 'BranchManager',
      branchId: effectiveBranch,
    });

    if (res.success && res.staff) {
      setCronFeedback(
        branchStaffRequiresLogin
          ? `✅ नया स्टाफ "${res.staff.name}" (${effectiveBranch}) बन गया! लॉगिन मोबाइल ID: ${res.staff.phone} · पासवर्ड (एक बार नोट करें): ${oneTimePlainPass}`
          : `✅ नया ड्यूटी स्टाफ "${res.staff.name}" (${effectiveBranch}) सफलतापूर्वक जुड़ गया!`
      );
      setBranchStaffName('');
      setBranchStaffPhone('');
      setBranchStaffEmail('');
      setBranchStaffPassword('');
      setBranchStaffCustomRole('');
      setTimeout(() => setCronFeedback(null), 7000);
    } else {
      setBranchStaffError(res.error || 'स्टाफ ID बनाने में त्रुटि हुई।');
    }
  };

  const handleBranchStaffSaveCloudEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchEmailTarget) return;
    setBranchStaffError(null);
    const res = MallStore.updateStaffCloudEmail(
      branchEmailTarget.userId,
      branchEmailInput,
      currentStaffUser
        ? { role: currentStaffUser.role, branchId: effectiveBranch }
        : { role: 'BranchManager', branchId: effectiveBranch }
    );
    if (res.success && res.staff) {
      setCronFeedback(
        `☁️ ${res.staff.name} का क्लाउड Gmail (${res.staff.email}) जुड़ गया! अब वे किसी भी मोबाइल या लैपटॉप से Google लॉगिन करके लाइव अपडेट कर पाएंगे।`
      );
      setBranchEmailTarget(null);
      setBranchEmailInput('');
      setTimeout(() => setCronFeedback(null), 6000);
    } else {
      setBranchStaffError(res.error || 'Gmail जोड़ने में त्रुटि हुई।');
    }
  };

  const handleBranchStaffResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchResetTarget) return;
    const res = MallStore.branchManagerResetStaffPassword(
      branchResetTarget.userId,
      branchResetNewPass,
      effectiveBranch
    );
    if (res.success) {
      setCronFeedback(`✅ ${branchResetTarget.name} का नया पासवर्ड अपडेट हो गया!`);
      setBranchResetTarget(null);
      setBranchResetNewPass('');
      setTimeout(() => setCronFeedback(null), 5000);
    } else {
      setBranchStaffError(res.error || 'पासवर्ड बदलने में त्रुटि हुई।');
    }
  };

  const handleBranchStaffToggleStatus = (staff: StaffUser) => {
    const res = MallStore.branchManagerToggleStaffStatus(staff.userId, effectiveBranch);
    if (res.success) {
      setCronFeedback(`✅ ${staff.name} की खाता स्थिति अपडेट कर दी गई।`);
      setTimeout(() => setCronFeedback(null), 4000);
    } else {
      setBranchStaffError(res.error || 'स्थिति बदलने में त्रुटि हुई।');
    }
  };

  // Branch Dashly Own Warehouse Stock summary (STRICTLY Dashly own stock, ZERO vendor stock)
  const dashlyBranchProducts = products.filter(isDashlyOwnWarehouseProduct);
  const dashlyBranchTotalPieces = dashlyBranchProducts.reduce(
    (sum, p) => sum + getBranchQty(p, effectiveBranch),
    0
  );

  // Cash receipt modal state
  const [receiptModal, setReceiptModal] = useState<{
    receiptNo: string;
    riderName: string;
    riderId: string;
    amount: number;
    branchId: string;
    managerName: string;
    date: string;
  } | null>(null);

  // Self password change state
  const [managerNewPass, setManagerNewPass] = useState('');
  const [managerConfirmPass, setManagerConfirmPass] = useState('');
  const [passError, setPassError] = useState<string | null>(null);
  const [passSuccess, setPassSuccess] = useState<string | null>(null);

  // Manager-only Rider Onboarding (ID + Password + KYC) & Password Reset state
  const [newRiderName, setNewRiderName] = useState('');
  const [newRiderPhone, setNewRiderPhone] = useState('');
  const [newRiderVehicle, setNewRiderVehicle] = useState('');
  const [newRiderDL, setNewRiderDL] = useState('');
  const [newRiderAadhaar4, setNewRiderAadhaar4] = useState('');
  const [newRiderPassword, setNewRiderPassword] = useState('');
  const [riderFormFeedback, setRiderFormFeedback] = useState<{
    type: 'success' | 'error';
    msg: string;
  } | null>(null);
  const [createdRiderCreds, setCreatedRiderCreds] = useState<{
    userId: string;
    name: string;
    phone: string;
    password: string;
    branchId: string;
  } | null>(null);
  const [copiedRiderCreds, setCopiedRiderCreds] = useState(false);
  const [resetPassRiderId, setResetPassRiderId] = useState<string | null>(null);
  const [resetPassValue, setResetPassValue] = useState('');

  const handleManagerCreateRider = (e: React.FormEvent) => {
    e.preventDefault();
    const res = MallStore.addRider({
      name: newRiderName,
      phone: newRiderPhone,
      branchId: effectiveBranch,
      password: newRiderPassword,
      vehicleNumber: newRiderVehicle,
      drivingLicenseNo: newRiderDL,
      aadhaarLast4: newRiderAadhaar4,
    });
    if (res.success && res.rider) {
      setCreatedRiderCreds({
        userId: res.rider.userId,
        name: res.rider.name,
        phone: res.rider.phone,
        password: newRiderPassword.trim(),
        branchId: res.rider.branchId,
      });
      setRiderFormFeedback({
        type: 'success',
        msg: `✅ नया राइडर "${res.rider.name}" (ID: ${res.rider.userId}) बन गया! अब राइडर सुपरवाइज़र की दीवार का QR स्कैन करके ऐप डाउनलोड व लॉगिन कर सकता है।`,
      });
      setNewRiderName('');
      setNewRiderPhone('');
      setNewRiderVehicle('');
      setNewRiderDL('');
      setNewRiderAadhaar4('');
      setNewRiderPassword('');
    } else {
      setRiderFormFeedback({
        type: 'error',
        msg: res.error || 'राइडर आईडी बनाने में त्रुटि।',
      });
    }
  };

  const handleManagerResetRiderPass = (riderId: string) => {
    const res = MallStore.resetRiderPassword(riderId, resetPassValue);
    if (res.success) {
      setRiderFormFeedback({
        type: 'success',
        msg: `🔑 राइडर ${riderId} का नया पासवर्ड सेव हो गया!`,
      });
      setResetPassRiderId(null);
      setResetPassValue('');
      setTimeout(() => setRiderFormFeedback(null), 5000);
    } else {
      setRiderFormFeedback({
        type: 'error',
        msg: res.error || 'पासवर्ड अपडेट नहीं हो सका।',
      });
    }
  };

  const handleManagerToggleRiderBlock = (riderId: string, riderName: string) => {
    const res = MallStore.toggleRiderBlock(riderId);
    if (res.success) {
      setRiderFormFeedback({
        type: 'success',
        msg: res.isBlocked
          ? `🔒 राइडर "${riderName}" (${riderId}) को ब्लॉक कर दिया गया है।`
          : `✅ राइडर "${riderName}" (${riderId}) को अनब्लॉक कर दिया गया है।`,
      });
      setTimeout(() => setRiderFormFeedback(null), 5000);
    }
  };

  // Store state for immutable ledger and two-way handovers
  const storeState = MallStore.getState();
  const [handoverOtpInputs, setHandoverOtpInputs] = useState<Record<string, string>>({});
  const [ledgerFilter, setLedgerFilter] = useState<'ALL' | LedgerTransactionType>('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');

  // Editable Branch Settings state
  const [deliveryChargeInput, setDeliveryChargeInput] = useState(branchConfig.manualDeliveryCharge);
  const [codLimitInput, setCodLimitInput] = useState(branchConfig.maxCodCashLimitPerRider);
  const [careNumberInput, setCareNumberInput] = useState(branchConfig.customerCareNumber);
  const [riderNumberInput, setRiderNumberInput] = useState(branchConfig.riderSupportNumber);
  const [vendorNumberInput, setVendorNumberInput] = useState(branchConfig.vendorHelplineNumber);

  // Filter orders by branch
  const branchOrders = orders.filter(
    (o) => o.branchId === effectiveBranch || effectiveBranch === 'Banswara'
  );
  const displayedOrders =
    statusFilter === 'ALL'
      ? branchOrders
      : branchOrders.filter((o) => o.riderWorkflow.status === statusFilter);

  // Branch manager details
  const branchManagerUser =
    (currentStaffUser && currentStaffUser.role === 'BranchManager' ? currentStaffUser : null) ||
    MallStore.getState().staffUsers.find(
      (s) => s.role === 'BranchManager' && s.branchId === effectiveBranch
    );

  // Financial aggregates
  const totalGMV = branchOrders.reduce((sum, o) => sum + o.pricing.totalAmount, 0);
  const totalCommission = branchOrders.reduce((sum, o) => sum + o.pricing.platformCommission, 0);
  const totalTcs = branchOrders.reduce((sum, o) => sum + o.pricing.tcsAmount, 0);
  const totalTds = branchOrders.reduce((sum, o) => sum + o.pricing.tdsAmount, 0);
  const totalEscrowHeld = users
    .filter((u) => u.branchId === selectedBranchId || selectedBranchId === 'Banswara')
    .reduce((sum, u) => sum + u.escrowHoldBalance, 0);
  const totalCodInHand = users
    .filter((u) => u.role === 'RiderApp')
    .reduce((sum, u) => sum + u.currentCodCashInHand, 0);

  // Handlers
  const handleRunEscrowCron = () => {
    const result = MallStore.moveExpiredEscrowToVendorWallet();
    setCronFeedback(
      `Escrow Maturation Cron Finished: ${result.movedCount} matured orders processed. ₹${result.releasedTotal} released from escrow hold to available vendor wallets.`
    );
    setTimeout(() => setCronFeedback(null), 8000);
  };

  const handleFastForwardEscrow = (orderId: string) => {
    MallStore.fastForwardOrderEscrow(orderId);
    setCronFeedback(`Order ${orderId} delivered timestamp shifted to 8 days ago. Ready for escrow cron!`);
    setTimeout(() => setCronFeedback(null), 5000);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    MallStore.updateBranchSetting(effectiveBranch, {
      manualDeliveryCharge: Number(deliveryChargeInput),
      maxCodCashLimitPerRider: Number(codLimitInput),
      customerCareNumber: careNumberInput,
      riderSupportNumber: riderNumberInput,
      vendorHelplineNumber: vendorNumberInput,
    });
    setCronFeedback('Branch operational settings & helpline numbers updated successfully!');
    setTimeout(() => setCronFeedback(null), 4000);
  };

  const handleReconcileRiderCash = (riderId: string) => {
    const res = MallStore.riderDepositCash(riderId);
    if (res.success) {
      const riderObj = users.find((u) => u.userId === riderId);
      const receipt = {
        receiptNo: res.bankUtr || `COD-REC-${Date.now().toString().slice(-6)}`,
        riderName: riderObj?.name || riderId,
        riderId,
        amount: res.depositedAmount,
        branchId: effectiveBranch,
        managerName: branchManagerUser?.name || 'शाखा प्रबंधक',
        date: new Date().toLocaleString('en-IN'),
      };
      setReceiptModal(receipt);
      setCronFeedback(
        `Reconciled and acknowledged ₹${res.depositedAmount} cash received from rider ${riderId}. Bank UTR #${receipt.receiptNo} recorded in ledger.`
      );
      setTimeout(() => setCronFeedback(null), 5000);
    }
  };

  const handleVerifyHandover = (handoverId: string) => {
    const otp = handoverOtpInputs[handoverId] || '';
    if (!otp.trim()) {
      setCronFeedback('कृपया राइडर की स्क्रीन पर दिख रहा 4-अंकीय सुरक्षा PIN दर्ज करें।');
      setTimeout(() => setCronFeedback(null), 4000);
      return;
    }
    const res = MallStore.verifyAndAcceptCodHandover(
      handoverId,
      branchManagerUser?.userId || 'MGR-BANS',
      otp
    );
    if (res.success && res.bankUtr) {
      const hObj = storeState.codHandovers.find((h) => h.handoverId === handoverId);
      const riderObj = users.find((u) => u.userId === hObj?.riderId);
      const receipt = {
        receiptNo: res.bankUtr,
        riderName: riderObj?.name || hObj?.riderId || 'Rider',
        riderId: hObj?.riderId || '',
        amount: res.amount || 0,
        branchId: effectiveBranch,
        managerName: branchManagerUser?.name || 'शाखा प्रबंधक',
        date: new Date().toLocaleString('en-IN'),
      };
      setReceiptModal(receipt);
      setHandoverOtpInputs((prev) => ({ ...prev, [handoverId]: '' }));
      setCronFeedback(`✅ 2-वे OTP सत्यापित! ₹${res.amount} तिजोरी में जमा। बैंक UTR: ${res.bankUtr}`);
      setTimeout(() => setCronFeedback(null), 6000);
    } else {
      setCronFeedback(`❌ ${res.error || 'सत्यापन विफल! फर्जी कैश एंट्री ब्लॉक की गई।'}`);
      setTimeout(() => setCronFeedback(null), 5000);
    }
  };

  const handleRequestRiderHandover = (riderId: string) => {
    const res = MallStore.initiateRiderCodHandover(riderId);
    if (res.success && res.handover) {
      setCronFeedback(`हैंडओवर पिन [${res.handover.handoverOtp}] राइडर के फोन पर भेजा गया। राइडर से पूछकर यहाँ दर्ज करें।`);
      setTimeout(() => setCronFeedback(null), 6000);
    } else {
      setCronFeedback(res.error || 'हैंडओवर अनुरोध विफल');
      setTimeout(() => setCronFeedback(null), 4000);
    }
  };

  const handleChangeManagerPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(null);
    if (managerNewPass.length < 4) {
      setPassError('नया पासवर्ड कम से कम 4 अक्षरों का होना चाहिए।');
      return;
    }
    if (managerNewPass !== managerConfirmPass) {
      setPassError('दोनों पासवर्ड एक जैसे नहीं हैं!');
      return;
    }
    const staffId = branchManagerUser?.userId || currentStaffUser?.userId;
    if (!staffId) {
      setPassError('स्टाफ खाता नहीं मिला');
      return;
    }
    const res = MallStore.changeStaffPassword(staffId, managerNewPass);
    if (res.success) {
      setPassSuccess('आपका मैनेजर पासवर्ड सफलतापूर्वक बदल दिया गया है!');
      setManagerNewPass('');
      setManagerConfirmPass('');
      setTimeout(() => setPassSuccess(null), 5000);
    } else {
      setPassError(res.error || 'त्रुटि हुई');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Feedback banner */}
      {cronFeedback && (
        <div className="bg-slate-900 text-white p-4 rounded-xl flex items-center justify-between shadow-lg border border-slate-700 animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <Coins className="w-5 h-5 text-emerald-400 shrink-0" />
            <p className="text-xs sm:text-sm font-medium">{cronFeedback}</p>
          </div>
          <button
            onClick={() => setCronFeedback(null)}
            className="text-slate-400 hover:text-white text-xs font-semibold px-2 py-1"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header and Branch Controller */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Building2 className="w-4 h-4" />
            <span>
              {currentStaffUser?.role === 'GeneralManager'
                ? `General Manager Terminal · ${effectiveBranch} Hub (All 3 Hubs)`
                : `Branch Manager Terminal · ${effectiveBranch} Hub`}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {currentStaffUser?.role === 'GeneralManager'
              ? '🏅 जनरल मैनेजर पोर्टल (General Manager Portal)'
              : 'ब्रांच मैनेजर पोर्टल (Branch Manager Portal)'}
          </h1>
          <p className="text-xs text-slate-400">
            प्रबंधक: <strong className="text-white">{currentStaffUser?.name || (branchManagerUser ? branchManagerUser.name : 'ब्रांच मैनेजर')}</strong> · क्षेत्र: <strong className="text-emerald-400">{effectiveBranch}</strong> · कानूनी क्षेत्राधिकार: गाढ़ी कोर्ट (Gadhi Court)
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 flex-wrap">
          {cloudSession.isAuthorizedCloudStaff ? (
            <div className="px-3 py-2 rounded-xl bg-emerald-900/70 border border-emerald-500/60 text-emerald-200 text-xs font-bold flex items-center gap-1.5">
              <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>🟢 लाइव क्लाउड सिंक चालू ({cloudSession.email})</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={async () => {
                const r = await FirebaseSyncService.signInWithGooglePopup();
                if (r.success) {
                  const access = await FirebaseSyncService.resolveActiveCloudStaffAccess();
                  if (access) {
                    setCronFeedback(`☁️ मल्टी-डिवाइस क्लाउड सिंक चालू हो गया (${access.email})! अब हर स्टॉक/ऑर्डर अपडेट तुरंत लाइव सिंक होगा।`);
                  } else {
                    setCronFeedback('⚠️ यह Gmail अभी स्टाफ खाते से लिंक नहीं है — कृपया मास्टर एडमिन से अपना Gmail लिंक करवाएं।');
                  }
                  setTimeout(() => setCronFeedback(null), 6000);
                }
              }}
              className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <Cloud className="w-4 h-4" />
              <span>☁️ Google क्लाउड सिंक चालू करें</span>
            </button>
          )}
          {onOpenLoginModal && (
            <button
              type="button"
              onClick={onOpenLoginModal}
              className="px-3.5 py-2.5 bg-indigo-700 hover:bg-indigo-600 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <KeyRound className="w-4 h-4 text-amber-300" />
              <span>स्टाफ स्विच / लॉगिन</span>
            </button>
          )}
          <button
            onClick={handleRunEscrowCron}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-colors shadow-sm"
            title="Execute 7-Day Escrow Maturation Cron"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Run Escrow Release Cron</span>
          </button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <button
          onClick={() => setActiveTab('financials')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'financials'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
          }`}
        >
          {isHindi ? 'वित्तीय लेज़र (Financials)' : 'Financial Ledger'}
        </button>
        <button
          onClick={() => setActiveTab('warehouse_stock')}
          className={`px-4 py-2 font-black rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'warehouse_stock'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-emerald-50 border border-emerald-300 text-emerald-950 hover:bg-emerald-100'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `📦 ब्रांच वेयरहाउस स्टॉक (${dashlyBranchProducts.length} आइटम · ${dashlyBranchTotalPieces} पीस)`
              : `📦 Branch Warehouse Stock (${dashlyBranchProducts.length} SKU · ${dashlyBranchTotalPieces} Pcs)`}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'orders'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
          }`}
        >
          {isHindi
            ? `मास्टर ऑर्डर्स व 30m SLA (${branchOrders.length})`
            : `Master Orders & SLA (${branchOrders.length})`}
        </button>
        <button
          onClick={() => setActiveTab('riders')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'riders'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
          }`}
        >
          {isHindi ? 'राइडर COD कैश तिजोरी (Cash Vault)' : 'Rider Cash Vault & Receipts'}
        </button>
        <button
          onClick={() => setActiveTab('staff_team')}
          className={`px-4 py-2 font-black rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'staff_team'
              ? 'bg-indigo-800 text-white shadow-xs'
              : 'bg-indigo-50 border border-indigo-300 text-indigo-950 hover:bg-indigo-100'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `👥 ब्रांच स्टाफ ID व पासवर्ड (${branchStaffMembers.length})`
              : `👥 Branch Staff IDs & Passwords (${branchStaffMembers.length})`}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'settings'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
          }`}
        >
          {isHindi ? 'शाखा सेटिंग्स (Settings)' : 'Branch Settings & SLA'}
        </button>
        <button
          onClick={() => setActiveTab('moderation')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'moderation'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
          }`}
        >
          {isHindi ? 'वेंडर नियंत्रण (Moderation)' : 'Vendor Catalog Moderation'}
        </button>
        <button
          onClick={() => setActiveTab('audit_ledger')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'audit_ledger'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
          }`}
        >
          {isHindi ? 'ऑडिट लेजर व गढ़ी कोर्ट' : 'Audit Ledger & Court Jurisdiction'}
        </button>
        <button
          onClick={() => setActiveTab('inter_hub')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            activeTab === 'inter_hub'
              ? 'bg-indigo-700 text-white shadow-xs'
              : 'bg-indigo-50 border border-indigo-200 text-indigo-950 hover:bg-indigo-100'
          }`}
        >
          <Truck className="w-3.5 h-3.5" />
          <span>{isHindi ? '🚚 इंटर-हब ट्रांसफर व 7-Day SLA' : '🚚 Inter-Hub Transfers & 7-Day SLA'}</span>
        </button>
        <button
          onClick={() => setActiveTab('attendance')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            activeTab === 'attendance'
              ? 'bg-slate-900 text-emerald-300 shadow-xs border border-emerald-500/40'
              : 'bg-teal-50 border border-teal-200 text-teal-900 hover:bg-teal-100'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>{isHindi ? '📸 फेस अटेंडेंस' : '📸 Face Attendance'}</span>
        </button>
        <button
          onClick={() => setActiveTab('payroll')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'payroll'
              ? 'bg-emerald-800 text-white shadow-xs border border-emerald-900'
              : 'bg-emerald-50 border border-emerald-300 text-emerald-950 hover:bg-emerald-100'
          }`}
        >
          <IndianRupee className="w-3.5 h-3.5" />
          <span>{isHindi ? 'सैलरी व पेरोल' : 'Salary & Payroll'}</span>
        </button>
        <button
          onClick={() => setActiveTab('careers_hr')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'careers_hr'
              ? 'bg-amber-500 text-slate-950 shadow-xs border border-amber-600'
              : 'bg-amber-50 border border-amber-300 text-amber-950 hover:bg-amber-100'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          <span>{isHindi ? '🎓 भर्ती व इंटर्नशिप' : '🎓 Jobs & Internships'}</span>
        </button>
        <button
          onClick={() => setActiveTab('password')}
          className={`px-4 py-2 font-bold rounded-xl transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'password'
              ? 'bg-indigo-700 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
          }`}
        >
          {isHindi ? 'पासवर्ड बदलें' : 'Change Password'}
        </button>
      </div>

      {/* TAB: BRANCH LIVE FACE ATTENDANCE REGISTER & KIOSK */}
      {activeTab === 'attendance' && (
        <WarehouseAttendanceKiosk
          staffUsers={MallStore.getState().staffUsers}
          riders={users.filter((u) => u.role === 'RiderApp')}
          attendanceLogs={MallStore.getState().staffAttendanceLogs || []}
          defaultBranchId={effectiveBranch}
          lockBranch={true}
          defaultView="register"
        />
      )}

      {/* TAB: BRANCH / GLOBAL STAFF SALARY & PAYROLL SLIPS */}
      {activeTab === 'payroll' && (
        <StaffPayrollPanel
          staffUsers={MallStore.getState().staffUsers}
          riders={users.filter((u) => u.role === 'RiderApp')}
          attendanceLogs={MallStore.getState().staffAttendanceLogs || []}
          payrollRecords={MallStore.getState().payrollRecords || []}
          branchScope={isGlobalManagerActor ? 'ALL' : effectiveBranch}
          canEdit={isGlobalManagerActor}
          isMasterAdmin={currentStaffUser?.role === 'MasterAdmin'}
          actorName={currentStaffUser?.name || 'General Manager'}
        />
      )}

      {/* TAB: BRANCH / GLOBAL CAREERS & INTERNSHIP APPLICATIONS */}
      {activeTab === 'careers_hr' && (
        <CareersAdminPanel
          applications={MallStore.getState().jobApplications || []}
          branchScope={
            currentStaffUser?.role === 'GeneralManager' ||
            currentStaffUser?.role === 'MasterAdmin'
              ? 'ALL'
              : effectiveBranch
          }
        />
      )}

      {/* TAB 1: Financial Control Center */}
      {activeTab === 'financials' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* GMV */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Gross Merchandise Value (GMV)
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-slate-900">
                ₹{totalGMV.toFixed(2)}
              </div>
              <p className="text-[11px] text-slate-500">
                Total customer order volume through {selectedBranchId}
              </p>
            </div>

            {/* Platform Commissions */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Platform Commission Earned
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-600">
                ₹{totalCommission.toFixed(2)}
              </div>
              <p className="text-[11px] text-slate-500">
                10% Large GST vendors + 5% Small vendors
              </p>
            </div>

            {/* Escrow Hold Balances */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Active Escrow Locked (7 Days)
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-amber-600">
                ₹{totalEscrowHeld.toFixed(2)}
              </div>
              <p className="text-[11px] text-slate-500">
                Held until delivered orders mature past 7 days
              </p>
            </div>

            {/* Total TCS Collected */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total TCS Collected (1% GST)
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-blue-600">
                ₹{totalTcs.toFixed(2)}
              </div>
              <p className="text-[11px] text-slate-500">
                Sec. 52 E-Commerce TCS for GST department deposit
              </p>
            </div>

            {/* Total TDS Deducted */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total TDS Deducted (1% PAN)
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-slate-700">
                ₹{totalTds.toFixed(2)}
              </div>
              <p className="text-[11px] text-slate-500">
                Sec. 194O TDS withheld on merchant settlements
              </p>
            </div>

            {/* COD Cash in Transit */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                COD Cash in Transit (Riders)
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-rose-600">
                ₹{totalCodInHand.toFixed(2)}
              </div>
              <p className="text-[11px] text-slate-500">
                Unreconciled cash in riders&apos; possession
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Master Orders Management */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          {/* 24x7 Auto Route-Return Radar & 7-Day SLA Safety Net */}
          <ReturnRadarSlaPanel selectedBranchId={selectedBranchId} />

          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                Master Order Dispatch & Fulfillment Table
              </h2>
              <p className="text-xs text-slate-500">
                Filter by order lifecycle status · Jurisdiction: Gadhi Court
              </p>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
              {(['ALL', 'Pending', 'QC_Passed', 'Delivering', 'Delivered', 'Escrow_Released', 'QC_Rejected'] as (OrderStatus | 'ALL')[]).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Order & Parcel</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Status & OTP</th>
                  <th className="py-3 px-4">Amount & Mode</th>
                  <th className="py-3 px-4">Vendor Payout</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedOrders.map((ord) => (
                  <tr key={ord.orderId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-black text-xs px-2 py-0.5 rounded-lg bg-amber-300 text-slate-950 border border-amber-400">
                          #{extractShortCode(ord.riderWorkflow.parcelBarcode, ord.orderId)}
                        </span>
                        <span className="font-mono font-bold text-slate-900">{maskOrderNumber(ord.orderId)}</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 font-medium mt-0.5">
                        {maskParcelBarcode(ord.riderWorkflow.parcelBarcode)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{ord.customer.name}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                        {ord.customer.address}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-200 text-xs">
                          {ord.riderWorkflow.status.replace('_', ' ')}
                        </span>
                        <DeliveryTimer
                          createdAt={ord.createdAt}
                          status={ord.riderWorkflow.status}
                          orderId={ord.orderId}
                          deliveredAt={ord.riderWorkflow.deliveredAt}
                          compact={true}
                        />
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-1">
                        OTP: {ord.riderWorkflow.deliveryOtp}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-slate-900">
                        ₹{ord.pricing.totalAmount.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {ord.payment.method} ({ord.payment.codCollected ? 'Collected' : 'Pending'})
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-blue-700">
                      ₹{ord.pricing.vendorPayout.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {ord.riderWorkflow.status === 'Delivered' && (
                        <button
                          onClick={() => handleFastForwardEscrow(ord.orderId)}
                          className="px-2 py-1 text-[11px] font-medium bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 rounded inline-flex items-center gap-1"
                          title="Simulate 8 days passed since delivery"
                        >
                          <FastForward className="w-3 h-3 text-amber-600" />
                          <span>Simulate 7D+</span>
                        </button>
                      )}
                      <button
                        onClick={() => onViewInvoice(ord)}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded transition-colors"
                      >
                        Invoice
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}

      {/* TAB 3: Rider COD Settlement with 2-Way Handshake Anti-Fraud */}
      {activeTab === 'riders' && (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <ShieldCheck className="w-4 h-4" />
                <span>एंटी-फ्रॉड टू-वे हैंडशेक तिजोरी (Two-Way Cash Vault)</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
                राइडर COD कैश भौतिक सत्यापन एवं रसीद प्रणाली
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                अधिकतम कैश सीमा: ₹{branchConfig.maxCodCashLimitPerRider} प्रति राइडर · फर्जी एंट्री रोकथाम: केवल 4-अंकीय OTP सत्यापन से ही तिजोरी में राशि दर्ज होगी।
              </p>
            </div>
            <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-950 text-xs font-semibold flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
              <span>बैंक UTR लॉक्ड</span>
            </div>
          </div>

          {/* ACTIVE PENDING OTP HANDOVERS */}
          {storeState.codHandovers.filter(
            (h) => h.status === 'PENDING_OTP' && (h.branchId === effectiveBranch || effectiveBranch === 'Banswara')
          ).length > 0 && (
            <div className="bg-amber-50/80 border-2 border-amber-300 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-amber-950 font-bold text-sm">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>लंबित कैश हैंडओवर सत्यापन (Pending 2-Way Handshake OTP)</span>
              </div>
              <p className="text-xs text-amber-900">
                राइडर आपके पास कैश लेकर पहुंच चुका है। राइडर के मोबाइल में दिख रहा 4-अंकीय सुरक्षा PIN पूछकर दर्ज करें:
              </p>

              <div className="space-y-3 pt-1">
                {storeState.codHandovers
                  .filter((h) => h.status === 'PENDING_OTP' && (h.branchId === effectiveBranch || effectiveBranch === 'Banswara'))
                  .map((handover) => {
                    const rider = users.find((u) => u.userId === handover.riderId);
                    return (
                      <div
                        key={handover.handoverId}
                        className="bg-white p-4 rounded-xl border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">{rider?.name || handover.riderId}</span>
                            <span className="text-xs font-mono text-slate-500">({handover.riderId})</span>
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-amber-100 text-amber-900">
                              {handover.handoverId}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-1">
                            हस्तगत कैश: <span className="font-mono font-bold text-slate-900 text-base">₹{handover.amount.toFixed(2)}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <input
                            type="text"
                            maxLength={4}
                            placeholder="4-अंकीय PIN"
                            value={handoverOtpInputs[handover.handoverId] || ''}
                            onChange={(e) =>
                              setHandoverOtpInputs({
                                ...handoverOtpInputs,
                                [handover.handoverId]: e.target.value.replace(/\D/g, '').slice(0, 4),
                              })
                            }
                            className="w-32 px-3 py-2 border-2 border-amber-300 rounded-xl font-mono font-black text-center text-base tracking-widest focus:ring-2 focus:ring-amber-500 focus:outline-none bg-amber-50/50"
                          />
                          <button
                            type="button"
                            onClick={() => handleVerifyHandover(handover.handoverId)}
                            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <ShieldCheck className="w-4 h-4" />
                            <span>सत्यापित करें & तिजोरी में जमा</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* MANAGER-ONLY NEW RIDER ONBOARDING (CREATE RIDER ID + PASSWORD) */}
          <div className="bg-gradient-to-br from-indigo-50 via-white to-amber-50/40 rounded-2xl border-2 border-indigo-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-100 pb-3">
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4" />
                  <span>केवल ब्रांच मैनेजर अधिकार · {effectiveBranch} हब</span>
                </div>
                <h3 className="text-base font-black text-slate-900 mt-0.5">
                  🏍️ नया राइडर जोड़ें (Rider ID व पासवर्ड बनाएं)
                </h3>
                <p className="text-xs text-slate-600">
                  मैनेजर यहाँ राइडर का डेटा डालकर ID व पासवर्ड बनाएगा — फिर राइडर सुपरवाइज़र के पास लगा दीवार का QR स्कैन करके ऐप डाउनलोड व लॉगिन कर लेगा।
                </p>
              </div>
            </div>

            {riderFormFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
                  riderFormFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
              >
                <span>{riderFormFeedback.msg}</span>
                <button
                  type="button"
                  onClick={() => setRiderFormFeedback(null)}
                  className="text-[11px] underline shrink-0"
                >
                  बंद करें
                </button>
              </div>
            )}

            {createdRiderCreds && (
              <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 space-y-2.5 text-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-black text-emerald-950 text-sm">
                    🎉 राइडर लॉगिन कार्ड तैयार ({createdRiderCreds.name})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const txt = `Dashly Super Mall Rider Login\nनाम: ${createdRiderCreds.name}\nRider ID: ${createdRiderCreds.userId}\nPassword: ${createdRiderCreds.password}\nApp Link: https://dashlysupermall.com/?mode=rider`;
                        if (navigator.clipboard) {
                          void navigator.clipboard.writeText(txt);
                          setCopiedRiderCreds(true);
                          setTimeout(() => setCopiedRiderCreds(false), 2500);
                        }
                      }}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      {copiedRiderCreds ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedRiderCreds ? 'कॉपी हुआ' : 'ID/पासवर्ड कॉपी'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreatedRiderCreds(null)}
                      className="text-slate-500 hover:text-slate-800 p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono">
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-200">
                    <div className="text-[10px] text-slate-500 font-sans">Rider ID</div>
                    <div className="text-sm font-black text-indigo-900">{createdRiderCreds.userId}</div>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-200">
                    <div className="text-[10px] text-slate-500 font-sans">Login Password</div>
                    <div className="text-sm font-black text-emerald-800">{createdRiderCreds.password}</div>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-200">
                    <div className="text-[10px] text-slate-500 font-sans">ब्रांच / मोबाइल</div>
                    <div className="text-xs font-bold text-slate-800 truncate">
                      {createdRiderCreds.branchId} · {createdRiderCreds.phone}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleManagerCreateRider} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">राइडर का पूरा नाम *</label>
                <input
                  type="text"
                  required
                  value={newRiderName}
                  onChange={(e) => setNewRiderName(e.target.value)}
                  placeholder="उदा. मुकेश डामोर"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">मोबाइल नंबर *</label>
                <input
                  type="tel"
                  required
                  value={newRiderPhone}
                  onChange={(e) => setNewRiderPhone(e.target.value)}
                  placeholder="+91-98290-XXXXX"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">बाइक / वाहन नंबर</label>
                <input
                  type="text"
                  value={newRiderVehicle}
                  onChange={(e) => setNewRiderVehicle(e.target.value)}
                  placeholder="उदा. RJ-03-SC-4521"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ड्राइविंग लाइसेंस नंबर</label>
                <input
                  type="text"
                  value={newRiderDL}
                  onChange={(e) => setNewRiderDL(e.target.value)}
                  placeholder="उदा. RJ03-20230012345"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">आधार अंतिम 4 अंक</label>
                <input
                  type="text"
                  maxLength={4}
                  value={newRiderAadhaar4}
                  onChange={(e) => setNewRiderAadhaar4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="उदा. 4821"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">लॉगिन पासवर्ड * (कम से कम 4 अंक)</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    value={newRiderPassword}
                    onChange={(e) => setNewRiderPassword(e.target.value)}
                    placeholder="उदा. 4521 या rider123"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setNewRiderPassword(String(Math.floor(100000 + Math.random() * 900000)))}
                    className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl font-bold text-[11px] text-slate-700 shrink-0 cursor-pointer"
                    title="ऑटो 6-अंकीय पासवर्ड बनाएं"
                  >
                    ऑटो PIN
                  </button>
                </div>
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white font-black text-xs rounded-xl flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
                >
                  <Bike className="w-4 h-4" />
                  <span>नया राइडर सेव करें व ID बनाएं</span>
                </button>
              </div>
            </form>
          </div>

          {/* RIDERS LIST */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              हब राइडर्स, लॉगिन नियंत्रण एवं वर्तमान हाथ में कैश (Riders ID & COD Status)
            </h3>
            {users
              .filter((u) => u.role === 'RiderApp')
              .map((rider) => (
                <div
                  key={rider.userId}
                  className={`p-5 rounded-2xl border space-y-3 ${
                    rider.isBlockedByAdmin
                      ? 'border-rose-300 bg-rose-50/50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900 text-base">{rider.name}</span>
                        <span className="text-xs font-mono font-black px-2 py-0.5 rounded bg-indigo-100 text-indigo-900">
                          {rider.userId}
                        </span>
                        {rider.isBlockedByAdmin && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                            🔒 ब्लॉक
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 flex items-center gap-2 flex-wrap">
                        <span>
                          Phone: <span className="font-mono font-semibold">{rider.phone}</span>
                        </span>
                        <span>· Branch: <strong>{rider.branchId}</strong></span>
                        {rider.vehicleNumber && (
                          <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">
                            🏍️ {rider.vehicleNumber}
                          </span>
                        )}
                        {rider.drivingLicenseNo && (
                          <span className="font-mono text-[11px] text-slate-500">
                            DL: {rider.drivingLicenseNo}
                          </span>
                        )}
                        {rider.aadhaarLast4 && (
                          <span className="font-mono text-[11px] text-slate-500">
                            आधार: ••••{rider.aadhaarLast4}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 pt-1 flex-wrap text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            if (resetPassRiderId === rider.userId) {
                              setResetPassRiderId(null);
                              setResetPassValue('');
                            } else {
                              setResetPassRiderId(rider.userId);
                              setResetPassValue(rider.riderPassword || 'rider123');
                            }
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-indigo-50 border border-slate-300 text-indigo-800 font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>पासवर्ड बदलें</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleManagerToggleRiderBlock(rider.userId, rider.name)}
                          className={`px-2.5 py-1 font-bold rounded-lg border cursor-pointer ${
                            rider.isBlockedByAdmin
                              ? 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'
                              : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          {rider.isBlockedByAdmin ? 'Unblock करें' : 'Block करें'}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 self-end sm:self-auto">
                      <div className="text-right">
                        <div className="text-xs text-slate-500">हाथ में कैश:</div>
                        <div className="text-xl font-black font-mono text-slate-900">
                          ₹{rider.currentCodCashInHand.toFixed(2)}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleRequestRiderHandover(rider.userId)}
                          disabled={rider.currentCodCashInHand <= 0}
                          className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs rounded-xl transition-colors shadow-2xs flex items-center gap-1.5"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>हैंडओवर PIN मांगें</span>
                        </button>
                        <button
                          onClick={() => handleReconcileRiderCash(rider.userId)}
                          disabled={rider.currentCodCashInHand <= 0}
                          className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs rounded-xl transition-colors shadow-2xs"
                        >
                          स्वीकृत करें
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Inline Password Reset Bar */}
                  {resetPassRiderId === rider.userId && (
                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-slate-700">नया पासवर्ड ({rider.userId}):</span>
                      <input
                        type="text"
                        value={resetPassValue}
                        onChange={(e) => setResetPassValue(e.target.value)}
                        placeholder="नया पासवर्ड दर्ज करें"
                        className="px-3 py-1.5 rounded-lg border border-indigo-300 bg-white font-mono text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleManagerResetRiderPass(rider.userId)}
                        className="px-3 py-1.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-lg cursor-pointer"
                      >
                        सेव करें
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetPassRiderId(null);
                          setResetPassValue('');
                        }}
                        className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg cursor-pointer"
                      >
                        रद्द करें
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB: Immutable Double-Entry Audit Ledger (Anti-Fake Amount Safeguard) */}
      {activeTab === 'audit_ledger' && (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <ShieldCheck className="w-4 h-4" />
                <span>अपरिवर्तनीय वित्तीय ऑडिट लेजर (Double-Entry Immutable Audit Ledger)</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
                शून्य फर्जी प्रविष्टि सुरक्षा प्रणाली (Anti-Fake Amount Lock)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                प्रत्येक क्रेडिट/डेबिट प्रविष्टि 12-अंकीय बैंक UTR / नोडल गेटवे वेबहुक ID से बंधी है। बिना वास्तविक लेन-देन के कोई भी बैलेंस जोड़ना पूर्णतः असंभव है।
              </p>
            </div>
            <div className="px-3.5 py-2 bg-slate-900 text-white rounded-2xl text-xs font-mono">
              कानूनी क्षेत्राधिकार: <span className="text-amber-400 font-bold">गाढ़ी कोर्ट (Gadhi Court)</span>
            </div>
          </div>

          {/* ANTI-FRAUD SPECIFICATION CARDS */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <span className="font-bold text-slate-500 uppercase text-[10px]">1. बैंक UTR लॉकिंग</span>
              <div className="text-lg font-black text-emerald-600 font-mono">100% Verified</div>
              <p className="text-slate-600 text-[11px]">
                हर निकासी (Withdrawal), एस्क्रो रिलीज़ और COD हैंडओवर के लिए वास्तविक UTR अनिवार्य।
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <span className="font-bold text-slate-500 uppercase text-[10px]">2. टू-वे पिन हैंडशेक</span>
              <div className="text-lg font-black text-blue-600 font-mono">2-Way Verified</div>
              <p className="text-slate-600 text-[11px]">
                राइडर और हब मैनेजर के बीच भौतिक कैश जमा केवल 4-अंकीय OTP सत्यापन से ही स्वीकृत होता है।
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <span className="font-bold text-slate-500 uppercase text-[10px]">3. सेल्फ-ऑर्डर धोखाधड़ी रोक</span>
              <div className="text-lg font-black text-amber-600 font-mono">Anti Self-Order</div>
              <p className="text-slate-600 text-[11px]">
                वेंडर अपनी ही दुकान पर फर्जी ऑर्डर देकर GMV या एस्क्रो राशि की हेराफेरी नहीं कर सकता।
              </p>
            </div>
          </div>

          {/* FILTER & SEARCH BAR */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="बैंक UTR, ऑर्डर ID या वेंडर/राइडर द्वारा खोजें..."
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
              {(['ALL', 'ORDER_ESCROW_HOLD', 'ESCROW_RELEASE', 'PAYOUT_WITHDRAWAL', 'COD_CASH_HANDOVER'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setLedgerFilter(cat)}
                  className={`px-3 py-2 rounded-xl font-bold whitespace-nowrap transition-colors ${
                    ledgerFilter === cat
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat === 'ALL' ? 'सभी रिकॉर्ड्स' : cat.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* LEDGER TRANSACTIONS TABLE */}
          <div className="overflow-x-auto border border-slate-200 rounded-2xl shadow-xs">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-bold">लेन-देन ID</th>
                  <th className="py-3 px-4 font-bold">बैंक UTR / Webhook ID</th>
                  <th className="py-3 px-4 font-bold">प्रकार (Type)</th>
                  <th className="py-3 px-4 font-bold">राशि (₹)</th>
                  <th className="py-3 px-4 font-bold">डेबिट ➔ क्रेडिट खाता</th>
                  <th className="py-3 px-4 font-bold">स्थिति & 2-Way Lock</th>
                  <th className="py-3 px-4 font-bold">समय</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {storeState.ledgerTransactions
                  .filter((txn) => {
                    if (ledgerFilter !== 'ALL' && txn.type !== ledgerFilter) return false;
                    if (ledgerSearch.trim()) {
                      const q = ledgerSearch.toLowerCase();
                      const match =
                        txn.txnId.toLowerCase().includes(q) ||
                        txn.bankUtr.toLowerCase().includes(q) ||
                        (txn.orderId && txn.orderId.toLowerCase().includes(q)) ||
                        (txn.vendorId && txn.vendorId.toLowerCase().includes(q)) ||
                        (txn.notes && txn.notes.toLowerCase().includes(q));
                      if (!match) return false;
                    }
                    return true;
                  })
                  .map((txn) => (
                    <tr key={txn.txnId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {txn.txnId}
                        {txn.orderId && (
                          <div className="text-[10px] text-slate-400 font-normal">Order: {txn.orderId}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                          {txn.bankUtr}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            txn.type === 'ORDER_ESCROW_HOLD'
                              ? 'bg-amber-100 text-amber-900'
                              : txn.type === 'ESCROW_RELEASE'
                              ? 'bg-blue-100 text-blue-900'
                              : txn.type === 'PAYOUT_WITHDRAWAL'
                              ? 'bg-purple-100 text-purple-900'
                              : 'bg-emerald-100 text-emerald-900'
                          }`}
                        >
                          {txn.type.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-black text-slate-900 text-sm">
                        ₹{txn.amount.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-[11px]">
                        <div className="text-slate-600 truncate max-w-[200px]" title={txn.debitAccount}>
                          Dr: {txn.debitAccount}
                        </div>
                        <div className="text-slate-900 font-semibold truncate max-w-[200px]" title={txn.creditAccount}>
                          Cr: {txn.creditAccount}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="font-bold text-emerald-700 text-[11px]">
                            {txn.status === 'VERIFIED_SETTLED' ? 'सत्यापित सेटल' : 'एस्क्रो सुरक्षित'}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-medium">OTP लॉक सक्रिय</span>
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-500 font-mono whitespace-nowrap">
                        {new Date(txn.timestamp).toLocaleString('en-IN', {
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
      )}

      {/* TAB 4: Branch Configuration & Helpline Settings */}
      {activeTab === 'settings' && (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Branch Parameters & Support Helplines
            </h2>
            <p className="text-xs text-slate-500">
              Configuring Branch: <span className="font-semibold text-slate-800">{selectedBranchId}</span>
            </p>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4 max-w-xl text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Manual Delivery Fee (₹)
                </label>
                <input
                  type="number"
                  value={deliveryChargeInput}
                  onChange={(e) => setDeliveryChargeInput(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-slate-500/20 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Rider Max COD Limit (₹)
                </label>
                <input
                  type="number"
                  value={codLimitInput}
                  onChange={(e) => setCodLimitInput(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-slate-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Customer Care Helpline Number
              </label>
              <input
                type="text"
                value={careNumberInput}
                onChange={(e) => setCareNumberInput(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-slate-500/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Rider Support Helpline Number
              </label>
              <input
                type="text"
                value={riderNumberInput}
                onChange={(e) => setRiderNumberInput(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-slate-500/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Vendor Merchant Desk Helpline
              </label>
              <input
                type="text"
                value={vendorNumberInput}
                onChange={(e) => setVendorNumberInput(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-slate-500/20 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors shadow-sm"
            >
              Save Branch Parameters
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: Vendor & Product Moderation */}
      {activeTab === 'moderation' && (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Vendor & Product Admin Moderation
            </h2>
            <p className="text-xs text-slate-500">
              Enforce compliance, block malicious stores or unverified inventory
            </p>
          </div>

          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-3">Branch Vendors Oversight</h3>
              <div className="space-y-3">
                {users
                  .filter((u) => u.role === 'LargeVendorWeb' || u.role === 'SmallVendorApp')
                  .map((vendor) => {
                    const turnover = MallStore.getVendorAnnualTurnoverStatus(vendor.userId);
                    const radiusKm =
                      vendor.deliveryRadiusKM ?? (vendor.role === 'SmallVendorApp' ? 2 : 15);
                    return (
                      <div
                        key={vendor.userId}
                        className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900">{vendor.shopName}</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                radiusKm <= 2
                                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                                  : 'bg-blue-50 text-blue-800 border-blue-200'
                              }`}
                            >
                              📍 {radiusKm} KM दायरा
                            </span>
                            {vendor.fssaiNumber && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono">
                                ✅ FSSAI: {vendor.fssaiNumber}
                              </span>
                            )}
                            {!vendor.isGstRegistered && turnover.warningLevel === 'BLOCKED_40L' && (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                                🔒 ₹40L पार · GSTIN लॉक
                              </span>
                            )}
                            {!vendor.isGstRegistered && turnover.warningLevel === 'WARNING_35L' && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                                ⚠️ ₹35L+ टर्नओवर चेतावनी
                              </span>
                            )}
                          </div>
                          <div className="text-slate-600">
                            {vendor.name} ·{' '}
                            {vendor.isGstRegistered
                              ? `GSTIN: ${vendor.gstin || 'Registered'}`
                              : `Non-GST Enrolment: ${vendor.enrolmentId || 'लंबित'}`}{' '}
                            · PAN: <span className="font-mono">{vendor.panNumber || 'NA'}</span> ·
                            बिक्री: <strong className="font-mono">₹{Math.round(turnover.annualTurnover).toLocaleString('en-IN')}</strong>
                          </div>
                        </div>
                        <button
                          onClick={() => MallStore.toggleVendorBlock(vendor.userId)}
                          className={`px-3 py-1.5 font-bold rounded-lg shrink-0 self-start sm:self-center cursor-pointer ${
                            vendor.isBlockedByAdmin
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                          }`}
                        >
                          {vendor.isBlockedByAdmin ? 'Unblock Vendor' : 'Block Vendor'}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-3">Product Catalog Moderation</h3>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {products.map((p) => (
                  <div key={p.productId} className="p-3 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-slate-400 font-mono text-[11px]">
                        Barcode: {p.barcode} · Price: ₹{p.price}
                      </div>
                    </div>
                    <button
                      onClick={() => MallStore.toggleProductBlock(p.productId)}
                      className={`px-3 py-1 font-semibold rounded ${
                        p.isBlockedByAdmin
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                      }`}
                    >
                      {p.isBlockedByAdmin ? 'Restore Item' : 'Suspend Item'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Self Password Change */}
      {activeTab === 'password' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-lg space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-600" />
              <span>ब्रांच मैनेजर पासवर्ड बदलें ({effectiveBranch} शाखा)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              प्रबंधक: {branchManagerUser ? branchManagerUser.name : 'राजेश शर्मा'} · आप जब चाहें अपना व्यक्तिगत पासवर्ड सुरक्षित रूप से बदल सकते हैं।
            </p>
          </div>

          {passError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-900 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{passError}</span>
            </div>
          )}

          {passSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{passSuccess}</span>
            </div>
          )}

          <form onSubmit={handleChangeManagerPassword} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                नया पासवर्ड (New Password)
              </label>
              <input
                type="password"
                required
                placeholder="नया पासवर्ड दर्ज करें (कम से कम 4 अक्षर)"
                value={managerNewPass}
                onChange={(e) => setManagerNewPass(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                नए पासवर्ड की पुष्टि (Confirm New Password)
              </label>
              <input
                type="password"
                required
                placeholder="पासवर्ड दोबारा दर्ज करें"
                value={managerConfirmPass}
                onChange={(e) => setManagerConfirmPass(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl transition-colors shadow-2xs"
            >
              पासवर्ड सुरक्षित करें (Update Password)
            </button>
          </form>
        </div>
      )}

      {/* TAB 6: Inter-Hub Transfers & 3-Hub Stock Routing Overview */}
      {activeTab === 'inter_hub' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-indigo-600" />
                  <span>इंटर-हब स्टॉक रूटिंग एवं 7-दिन डिलीवरी मॉनिटर ({effectiveBranch} Hub)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  यदि किसी ग्राहक के गृह जिले में स्टॉक अनुपलब्ध हो, तो सिस्टम 7-दिन डिलीवरी के अंतर्गत निकटतम हब से इन्वेंटरी स्वतः आवंटित कर ट्रांसफर आदेश जारी करता है।
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-lg">
                3-हब इंटरकनेक्टेड नेटवर्क
              </span>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                कुल इंटर-हब ट्रांसफर्स
              </span>
              <div className="text-2xl font-black font-mono text-slate-900">
                {(storeState.interHubTransfers || []).length}
              </div>
              <span className="text-[11px] text-slate-500">नेटवर्क व्यापी मूवमेंट्स</span>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-amber-200 bg-amber-50/40 shadow-2xs space-y-1">
              <span className="text-amber-800 font-bold uppercase tracking-wider text-[10px]">
                आउटबाउंड रिलीज लंबित ({effectiveBranch})
              </span>
              <div className="text-2xl font-black font-mono text-amber-900">
                {(storeState.interHubTransfers || []).filter(
                  (t) => t.sourceBranchId === effectiveBranch && t.status === 'PendingRelease'
                ).length}
              </div>
              <span className="text-[11px] text-amber-700">सुपरवाइजर द्वारा वैन में लोड बाकी</span>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-blue-200 bg-blue-50/40 shadow-2xs space-y-1">
              <span className="text-blue-800 font-bold uppercase tracking-wider text-[10px]">
                आवक वैन रास्ते में (In Transit)
              </span>
              <div className="text-2xl font-black font-mono text-blue-900">
                {(storeState.interHubTransfers || []).filter(
                  (t) => t.destinationBranchId === effectiveBranch && t.status === 'InTransit'
                ).length}
              </div>
              <span className="text-[11px] text-blue-700">{effectiveBranch} हब पर आवक प्रतीक्षित</span>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-emerald-200 bg-emerald-50/40 shadow-2xs space-y-1">
              <span className="text-emerald-800 font-bold uppercase tracking-wider text-[10px]">
                सफलतापूर्वक प्राप्त (Inward Verified)
              </span>
              <div className="text-2xl font-black font-mono text-emerald-900">
                {(storeState.interHubTransfers || []).filter(
                  (t) => t.destinationBranchId === effectiveBranch && t.status === 'ReceivedAtHub'
                ).length}
              </div>
              <span className="text-[11px] text-emerald-700">राइडर डिलीवरी हेतु तैयार</span>
            </div>
          </div>

          {/* Table 1: 3-Hub Multi-Branch Stock Matrix */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <Package className="w-4 h-4 text-emerald-600" />
                  <span>3-हब इन्वेंटरी मैट्रिक्स (District Inventory Distribution)</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  प्रत्येक उत्पाद का वास्तविक स्टॉक: बांसवाड़ा, सागवाड़ा एवं डूंगरपुर वेयरहाउस।
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-500">
                {products.length} कुल उत्पाद
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold">
                    <th className="py-2.5 px-3">उत्पाद का नाम</th>
                    <th className="py-2.5 px-3">बारकोड</th>
                    <th className="py-2.5 px-3 text-center bg-slate-50/70">बांसवाड़ा स्टॉक</th>
                    <th className="py-2.5 px-3 text-center bg-slate-50/70">सागवाड़ा स्टॉक</th>
                    <th className="py-2.5 px-3 text-center bg-slate-50/70">डूंगरपुर स्टॉक</th>
                    <th className="py-2.5 px-3 text-right">कुल जिला स्टॉक</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {products.map((p) => {
                    const bStock = p.branchStock?.Banswara ?? Math.floor(p.stockQuantity * 0.4);
                    const sStock = p.branchStock?.Sagwara ?? Math.floor(p.stockQuantity * 0.35);
                    const dStock = p.branchStock?.Dungarpur ?? Math.floor(p.stockQuantity * 0.25);
                    const total = bStock + sStock + dStock;

                    return (
                      <tr key={p.productId} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          {p.name}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">
                          {p.barcode}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              bStock > 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {bStock} {bStock === 0 ? '(7-दिन)' : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              sStock > 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {sStock} {sStock === 0 ? '(7-दिन)' : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              dStock > 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {dStock} {dStock === 0 ? '(7-दिन)' : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {total}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 2: Inter-Hub Movement Records */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <Truck className="w-4 h-4 text-indigo-600" />
                  <span>हाल के इंटर-हब ट्रांसफर रिकॉर्ड (Inter-Hub Movement Log)</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  आधिकारिक मैनिफेस्ट, वैन रवानगी व इनवार्ड पावती।
                </p>
              </div>
            </div>

            {(storeState.interHubTransfers || []).length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                कोई सक्रिय ट्रांसफर रिकॉर्ड मौजूद नहीं है।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-bold">
                      <th className="py-2.5 px-3">ट्रांसफर ID</th>
                      <th className="py-2.5 px-3">ऑर्डर संदर्भ</th>
                      <th className="py-2.5 px-3">मार्ग (Route)</th>
                      <th className="py-2.5 px-3">सामान विवरण</th>
                      <th className="py-2.5 px-3">स्थिति (Status)</th>
                      <th className="py-2.5 px-3 text-right">दिनांक व समय</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sans">
                    {(storeState.interHubTransfers || []).map((t) => (
                      <tr key={t.transferId} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                          {t.transferId}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          #{t.orderId}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-800">
                          <span className="font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded">
                            {t.sourceBranchId}
                          </span>{' '}
                          →{' '}
                          <span className="font-bold text-indigo-800 bg-indigo-50 px-1.5 py-0.5 rounded">
                            {t.destinationBranchId}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {t.items.map((it) => `${it.name || it.productName || 'सामान'} (x${it.quantity})`).join(', ')}
                        </td>
                        <td className="py-2.5 px-3">
                          {t.status === 'PendingRelease' && (
                            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-900">
                              रिलीज लंबित
                            </span>
                          )}
                          {t.status === 'InTransit' && (
                            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-blue-900">
                              वैन रास्ते में
                            </span>
                          )}
                          {t.status === 'ReceivedAtHub' && (
                            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-900">
                              इनवार्ड पूर्ण
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-400 font-mono text-[11px]">
                          {new Date(t.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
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
            )}
          </div>
        </div>
      )}

      {/* TAB: Branch Dashly Own Warehouse Stock (One-by-One, Scoped Strictly to Manager's Branch, Zero Vendor Stock) */}
      {activeTab === 'warehouse_stock' && (
        <DashlyWarehouseStockRegister
          mode="branch"
          products={products}
          branchId={effectiveBranch}
          canEdit={false}
          actorName={branchManagerUser?.name || currentStaffUser?.name || 'शाखा प्रबंधक'}
          actorRole="BranchManager"
          canReceiveTransfers={false}
        />
      )}

      {/* TAB: Branch Staff ID & Password Management (Manager creates Supervisor, Warehouse, Cashier & all other branch staff) */}
      {activeTab === 'staff_team' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Create Staff Form */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-indigo-200 p-5 shadow-xs space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-indigo-600" />
                  <span>नया ब्रांच स्टाफ ID व पासवर्ड बनाएं ({effectiveBranch})</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  ब्रांच मैनेजर अपनी शाखा के सुपरवाइजर, वेयरहाउस इंचार्ज, कैशियर, पैकिंग बॉय, गार्ड व अन्य स्टाफ की 10 अंकों के मोबाइल नंबर से ID और अपनी मर्ज़ी का पासवर्ड बना सकते हैं। (मैनेजर की ID केवल मास्टर एडमिन बना सकते हैं।)
                </p>
              </div>

              {branchStaffError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-900 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{branchStaffError}</span>
                </div>
              )}

              <form onSubmit={handleCreateBranchStaff} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">स्टाफ का पूरा नाम *</label>
                  <input
                    type="text"
                    required
                    placeholder="जैसे: मुकेश डामोर"
                    value={branchStaffName}
                    onChange={(e) => setBranchStaffName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-700"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">पद / रोल *</label>
                    <select
                      value={branchStaffRole}
                      onChange={(e) => {
                        const selected = e.target.value as Exclude<StaffRole, 'MasterAdmin' | 'GeneralManager'>;
                        setBranchStaffRole(selected);
                        const meta = MANAGER_CREATABLE_ROLES.find((r) => r.value === selected);
                        if (meta) setBranchStaffRequiresLogin(meta.defaultRequiresLogin);
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-700 cursor-pointer"
                    >
                      {MANAGER_CREATABLE_ROLES.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.emoji} {opt.labelHi}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ड्यूटी शिफ्ट</label>
                    <select
                      value={branchStaffShift}
                      onChange={(e) => setBranchStaffShift(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-700 cursor-pointer"
                    >
                      <option value="08:00 AM - 08:00 PM (Day)">☀️ सुबह शिफ्ट (8AM - 8PM)</option>
                      <option value="08:00 PM - 08:00 AM (Night)">🌙 नाइट शिफ्ट (8PM - 8AM)</option>
                      <option value="09:00 AM - 06:00 PM (Office)">🏢 ऑफिस समय (9AM - 6PM)</option>
                      <option value="Flexible / On-Call">🕒 फ्लेक्सिबल</option>
                    </select>
                  </div>
                </div>

                {branchStaffRole === 'Custom' && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                    <label className="block font-bold text-amber-950 mb-1">कस्टम पद का नाम *</label>
                    <input
                      type="text"
                      required
                      placeholder="जैसे: नाइट गार्ड, हेल्पर..."
                      value={branchStaffCustomRole}
                      onChange={(e) => setBranchStaffCustomRole(e.target.value)}
                      className="w-full px-3 py-2 border border-amber-300 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-bold text-emerald-900 mb-1">
                    📱 10 अंकों का मोबाइल नंबर (यही लॉगिन ID होगी) *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={14}
                    placeholder="जैसे: 9829011005"
                    value={branchStaffPhone}
                    onChange={(e) => setBranchStaffPhone(e.target.value.replace(/[^\d+\-\s]/g, ''))}
                    className="w-full px-3 py-2 border-2 border-emerald-300 bg-emerald-50/40 rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <label className="flex items-center justify-between cursor-pointer select-none">
                    <div>
                      <span className="font-bold text-slate-900 block">
                        🔐 पोर्टल लॉगिन (मोबाइल नंबर + पासवर्ड) देना है?
                      </span>
                      <span className="text-[10px] text-slate-500">
                        सुपरवाइजर व वेयरहाउस के लिए चालू रखें।
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={branchStaffRequiresLogin}
                      onChange={(e) => setBranchStaffRequiresLogin(e.target.checked)}
                      className="w-4 h-4 accent-indigo-700 cursor-pointer shrink-0 ml-2"
                    />
                  </label>
                </div>

                {branchStaffRequiresLogin && (
                  <div className="p-3.5 bg-indigo-50/60 border border-indigo-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-bold text-indigo-950">
                        🔑 अपनी मर्ज़ी का पासवर्ड (खुद तय करें या स्टाफ से पूछकर रखें) *
                      </label>
                      <button
                        type="button"
                        onClick={() => setBranchStaffPassword(String(Math.floor(100000 + Math.random() * 900000)))}
                        className="px-2 py-0.5 rounded-lg bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-300 text-[10px] font-bold cursor-pointer shrink-0"
                      >
                        ⚡ रैंडम पासवर्ड
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="कोई भी पासवर्ड लिखें (कम से कम 6 अक्षर, जैसे: mukesh123)"
                      value={branchStaffPassword}
                      onChange={(e) => setBranchStaffPassword(e.target.value)}
                      className="w-full px-3 py-2 border border-indigo-300 bg-white rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-700"
                    />
                    <div className="pt-1">
                      <label className="block font-bold text-emerald-950 mb-1 text-[11px]">
                        ☁️ Google / Gmail ID (किसी भी मोबाइल या लैपटॉप से लाइव सिंक के लिए)
                      </label>
                      <input
                        type="email"
                        placeholder="जैसे: supervisor.name@gmail.com"
                        value={branchStaffEmail}
                        onChange={(e) => setBranchStaffEmail(e.target.value)}
                        className="w-full px-3 py-1.5 border border-emerald-300 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-700"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 bg-indigo-900 hover:bg-indigo-800 text-white font-extrabold rounded-xl transition-colors shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-emerald-400" />
                  <span>{effectiveBranch} शाखा का स्टाफ ID बनाएं</span>
                </button>
              </form>
            </div>

            {/* Branch Staff Directory Table */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {effectiveBranch} शाखा स्टाफ लॉगिन सूची ({branchStaffMembers.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    स्टाफ का मोबाइल नंबर ही लॉगिन ID है — 1 क्लिक में कॉपी करके WhatsApp पर भेजें या पासवर्ड बदलें।
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="px-4 py-3 font-bold">नाम व पद</th>
                      <th className="px-4 py-3 font-bold">लॉगिन ID (मोबाइल)</th>
                      <th className="px-4 py-3 font-bold">पासवर्ड</th>
                      <th className="px-4 py-3 font-bold">स्थिति</th>
                      <th className="px-4 py-3 font-bold text-right">एक्शन</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {branchStaffMembers.map((staff) => {
                      const roleMeta = STAFF_ROLE_OPTIONS.find((r) => r.value === staff.role);
                      const roleLabel =
                        staff.role === 'Custom'
                          ? staff.customRoleTitle || 'अन्य स्टाफ'
                          : roleMeta?.labelHi.split('(')[0].trim() || staff.role;
                      const loginPhone10 = staff.phone.replace(/\D/g, '').slice(-10) || staff.phone;
                      const hasLogin = staff.requiresPortalLogin !== false && staff.password !== 'NO_LOGIN';
                      const canManageThisStaff =
                        isGlobalManagerActor ||
                        (staff.role !== 'BranchManager' && staff.role !== 'GeneralManager');
                      const isPassVisible = showBranchStaffPassMap[staff.userId] || false;

                      return (
                        <tr key={staff.userId} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900 flex items-center gap-1.5">
                              <span>{roleMeta?.emoji || '👤'}</span>
                              <span>{staff.name}</span>
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              <span className="font-semibold text-indigo-700">{roleLabel}</span>
                              {staff.addedBy ? ` · द्वारा: ${staff.addedBy}` : ''}
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 font-mono font-extrabold">
                                <Phone className="w-3 h-3 text-emerald-600" />
                                <span>{loginPhone10}</span>
                              </span>
                              {hasLogin &&
                                (isValidCloudStaffEmail(staff.email) ? (
                                  <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-bold">
                                    <Cloud className="w-3 h-3 text-emerald-600 shrink-0" />
                                    <span className="truncate max-w-[160px]" title={staff.email}>
                                      {staff.email}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="text-[10px] text-amber-700 font-semibold">
                                    ⚠️ क्लाउड Gmail नहीं जुड़ा
                                  </div>
                                ))}
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            {hasLogin ? (
                              isHashedCredential(staff.password) ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold">
                                  <Lock className="w-3 h-3 text-emerald-600" />
                                  एन्क्रिप्टेड
                                </span>
                              ) : staff.password === 'PASSWORD_RESET_REQUIRED' ? (
                                <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                                  रीसेट आवश्यक
                                </span>
                              ) : (
                                <div className="flex items-center gap-1.5 font-mono">
                                  <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-800">
                                    {isPassVisible ? staff.password : '••••••'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setShowBranchStaffPassMap((prev) => ({
                                        ...prev,
                                        [staff.userId]: !prev[staff.userId],
                                      }))
                                    }
                                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                                    title={isPassVisible ? 'पासवर्ड छुपाएं' : 'पासवर्ड देखें'}
                                  >
                                    {isPassVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              )
                            ) : (
                              <span className="text-[10px] text-slate-400 font-semibold">बिना लॉगिन</span>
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
                              {staff.status === 'active' ? 'सक्रिय' : 'ब्लॉक'}
                            </span>
                          </td>

                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {hasLogin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const origin =
                                      typeof window !== 'undefined'
                                        ? window.location.origin
                                        : 'https://www.dashlysupermall.com';
                                    const msg = `Dashly Super Mall लॉगिन विवरण\nनाम: ${staff.name}\nपद: ${roleLabel} (${effectiveBranch})\nलॉगिन मोबाइल ID: ${loginPhone10}\nपासवर्ड: (ब्रांच मैनेजर द्वारा दिया गया गोपनीय पासवर्ड)\nपोर्टल लिंक: ${origin}/?mode=staff`;
                                    navigator.clipboard?.writeText(msg);
                                    setCopiedBranchStaffId(staff.userId);
                                    setTimeout(() => setCopiedBranchStaffId(null), 2000);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                                  title="लॉगिन ID व पोर्टल लिंक कॉपी करें"
                                >
                                  {copiedBranchStaffId === staff.userId ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-600" />
                                      <span>कॉपी हुआ</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3 text-emerald-700" />
                                      <span>कॉपी</span>
                                    </>
                                  )}
                                </button>
                              )}

                              {canManageThisStaff && hasLogin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBranchEmailTarget(staff);
                                    setBranchEmailInput(
                                      isValidCloudStaffEmail(staff.email) ? staff.email : ''
                                    );
                                    setBranchStaffError(null);
                                  }}
                                  className={`px-2 py-1 rounded-lg border font-bold text-[10px] flex items-center gap-1 cursor-pointer ${
                                    isValidCloudStaffEmail(staff.email)
                                      ? 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200'
                                      : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700'
                                  }`}
                                  title="किसी भी मोबाइल/लैपटॉप से लाइव अपडेट हेतु Gmail लिंक करें"
                                >
                                  <Mail className="w-3 h-3" />
                                  <span>{isValidCloudStaffEmail(staff.email) ? 'Gmail' : 'Gmail लिंक'}</span>
                                </button>
                              )}

                              {canManageThisStaff && hasLogin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBranchResetTarget(staff);
                                    setBranchResetNewPass('');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                                  title="पासवर्ड बदलें"
                                >
                                  <KeyRound className="w-3 h-3" />
                                  <span>पासवर्ड</span>
                                </button>
                              )}

                              {canManageThisStaff && (
                                <button
                                  type="button"
                                  onClick={() => handleBranchStaffToggleStatus(staff)}
                                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                    staff.status === 'active'
                                      ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                                      : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                  }`}
                                  title={staff.status === 'active' ? 'ब्लॉक करें' : 'सक्रिय करें'}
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
          </div>

          {/* Branch Staff Gmail Cloud Link Modal */}
          {branchEmailTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
              <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-sm text-emerald-950 flex items-center gap-1.5">
                    <Cloud className="w-4 h-4 text-emerald-600" />
                    <span>☁️ क्लाउड Gmail लिंक: {branchEmailTarget.name}</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setBranchEmailTarget(null)}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <form onSubmit={handleBranchStaffSaveCloudEmail} className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      स्टाफ का Google / Gmail पता *
                    </label>
                    <input
                      type="email"
                      required
                      autoFocus
                      placeholder="जैसे: staff.name@gmail.com"
                      value={branchEmailInput}
                      onChange={(e) => setBranchEmailInput(e.target.value)}
                      className="w-full px-3 py-2 border-2 border-emerald-300 rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      जुड़ते ही स्टाफ किसी भी मोबाइल या लैपटॉप पर "Google से क्लाउड लॉगिन" करके लाइव अपडेट कर सकेंगे।
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setBranchEmailTarget(null)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                    >
                      रद्द करें
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer"
                    >
                      ☁️ Gmail सेव करें
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Branch Manager Staff Password Reset Modal */}
          {branchResetTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
              <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-amber-600" />
                    <span>पासवर्ड बदलें: {branchResetTarget.name}</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setBranchResetTarget(null)}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <form onSubmit={handleBranchStaffResetPassword} className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">नया पासवर्ड (अपनी मर्ज़ी से) *</label>
                    <input
                      type="text"
                      required
                      minLength={6}
                      placeholder="नया पासवर्ड लिखें (कम से कम 6 अक्षर)"
                      value={branchResetNewPass}
                      onChange={(e) => setBranchResetNewPass(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-700"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setBranchResetTarget(null)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                    >
                      रद्द करें
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-indigo-800 hover:bg-indigo-900 text-white font-bold"
                    >
                      नया पासवर्ड सेव करें
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Digital Signed Cash Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-400" />
                <span className="font-extrabold text-sm">
                  आधिकारिक COD नकद प्राप्ति रसीद (Cash Receipt)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-1">
                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
                  स्वीकृत नकद जमा (Cash Handover Verified)
                </span>
                <div className="text-3xl font-black text-emerald-950 font-mono">
                  ₹{receiptModal.amount.toFixed(2)}
                </div>
                <span className="text-[10px] text-slate-500">
                  रसीद संख्या: <strong>{receiptModal.receiptNo}</strong>
                </span>
              </div>

              <div className="space-y-2 border-t border-b border-slate-100 py-3 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500">राइडर का नाम:</span>
                  <span className="font-bold text-slate-900">{receiptModal.riderName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">राइडर आईडी:</span>
                  <span className="font-mono text-slate-800">{receiptModal.riderId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">प्राप्तकर्ता शाखा:</span>
                  <span className="font-bold text-slate-900">{receiptModal.branchId} Hub</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">शाखा प्रबंधक हस्ताक्षर:</span>
                  <span className="font-bold text-indigo-900">
                    {receiptModal.managerName} (हस्ताक्षरित)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">दिनांक एवं समय:</span>
                  <span className="font-mono text-slate-800">{receiptModal.date}</span>
                </div>
              </div>

              <div className="text-[10px] text-slate-400 text-center leading-relaxed">
                यह रसीद डैशली सुपर मॉल (Dashly Super Mall) के केंद्रीय वित्तीय सर्वर पर विधिवत दर्ज हो चुकी है। राइडर के कैश लेज़र से राशि सफलतापूर्वक शून्य कर दी गई है।
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setReceiptModal(null)}
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition-colors shadow-2xs"
                >
                  रसीद बंद करें (Dismiss)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
