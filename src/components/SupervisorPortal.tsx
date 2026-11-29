import React, { useState, useEffect } from 'react';
import {
  ClipboardList,
  Truck,
  UserCheck,
  Clock,
  MapPin,
  CheckCircle,
  AlertCircle,
  KeyRound,
  ShieldCheck,
  Send,
  Flame,
  ArrowRight,
  RefreshCw,
  Phone,
  Eye,
  Lock,
  QrCode,
  Banknote,
  Receipt,
  Printer,
  X,
  Search,
  UserPlus,
  Power,
  Ban,
  Bell,
  Car,
  Navigation,
  RotateCcw,
  PackageCheck,
  Sparkles,
  Barcode,
} from 'lucide-react';
import { User, Order, StaffUser, StaffRole, STAFF_ROLE_OPTIONS, SupervisorCashRecord } from '../types';
import { MallStore, calculateDistanceKM, BRANCHES } from '../services/store';
import { extractShortCode, maskOrderNumber, maskParcelBarcode } from '../utils/parcelLabel';
import { useLanguage } from '../services/languageContext';
import { SupervisorDutyTerminalModal } from './SupervisorDutyTerminalModal';
import { ReturnRadarSlaPanel } from './ReturnRadarSlaPanel';
import { RiderAppWallPosterModal } from './RiderAppWallPosterModal';

interface SupervisorPortalProps {
  users: User[];
  orders: Order[];
  selectedBranchId: string;
  currentStaffUser: StaffUser | null;
  onViewInvoice: (order: Order) => void;
  onOpenLoginModal: () => void;
}

export const SupervisorPortal: React.FC<SupervisorPortalProps> = ({
  users,
  orders,
  selectedBranchId,
  currentStaffUser,
  onViewInvoice,
  onOpenLoginModal,
}) => {
  const { t, isHindi } = useLanguage();
  // Scoped strictly to supervisor's branch or selectedBranchId
  const effectiveBranch =
    currentStaffUser && currentStaffUser.role === 'BranchSupervisor'
      ? currentStaffUser.branchId
      : selectedBranchId;

  const storeState = MallStore.getState();
  const supervisorId = currentStaffUser?.userId || 'STAFF-BANS-SUP-01';

  const [activeTab, setActiveTab] = useState<'incoming' | 'fleet' | 'password' | 'qr_cash' | 'inter_hub' | 'returning_fleet' | 'returns'>('returning_fleet');
  const [selectedOrderForRider, setSelectedOrderForRider] = useState<Order | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [showDutyTerminalModal, setShowDutyTerminalModal] = useState(false);
  const [showRiderWallPosterModal, setShowRiderWallPosterModal] = useState(false);

  // Return Inward & Auto-Restock Barcode Scanner State (Point 3)
  const [returnBarcodeScanInput, setReturnBarcodeScanInput] = useState('');
  const [restockNotification, setRestockNotification] = useState<{
    itemName: string;
    itemBarcode: string;
    newStock: number;
    returnId: string;
  } | null>(null);

  // Live Returning Riders Fleet Board (Exact Replica of Dispatch Board with Countdown Timers)
  const [returningRiders, setReturningRiders] = useState([
    { id: 'RET-1', name: 'Sala Uddin', vehicleType: 'car', vehiclePlate: 'RJ-03-SB-4492 (TVS Jupiter Express)', status: 'Returning', etaSeconds: 462, alertState: 'blue_alert', currentArea: 'कॉलेज रोड ➔ मुख्य हब' },
    { id: 'RET-2', name: 'Raja Usman Ghaffar ...', vehicleType: 'car', vehiclePlate: 'RJ-03-SA-1102 (Hero Splendor)', status: 'Returning', etaSeconds: 544, alertState: 'blue_alert', currentArea: 'कस्टम चौराहा ➔ मुख्य हब' },
    { id: 'RET-3', name: 'Md Mamon', vehicleType: 'car', vehiclePlate: 'RJ-03-SC-9021 (Bajaj Pulsar)', status: 'Returning', etaSeconds: 559, alertState: 'blue_alert', currentArea: 'रातीतलाई ➔ मुख्य हब' },
    { id: 'RET-4', name: 'Md Mahadi Hassan', vehicleType: 'car', vehiclePlate: 'RJ-03-SB-3319 (Honda Activa)', status: 'Returning', etaSeconds: 615, alertState: 'blue_alert', currentArea: 'बाहुबली कॉलोनी ➔ मुख्य हब' },
    { id: 'RET-5', name: 'Nayem Islam', vehicleType: 'car', vehiclePlate: 'RJ-03-SB-5582 (TVS Jupiter)', status: 'Returning', etaSeconds: 633, alertState: 'green_normal', currentArea: 'खांदू कॉलोनी ➔ मुख्य हब' },
    { id: 'RET-6', name: 'Muhammad Umar', vehicleType: 'car', vehiclePlate: 'RJ-03-SA-7741 (Hero HF Deluxe)', status: 'Returning', etaSeconds: 729, alertState: 'green_normal', currentArea: 'नई आबादी ➔ मुख्य हब' },
    { id: 'RET-7', name: 'Umar Riaz Ahmed Ri...', vehicleType: 'car', vehiclePlate: 'RJ-03-SB-8820 (Suzuki Access)', status: 'Returning', etaSeconds: 741, alertState: 'green_normal', currentArea: 'हाउसिंग बोर्ड ➔ मुख्य हब' },
    { id: 'RET-8', name: 'Md Sumon Mia', vehicleType: 'car', vehiclePlate: 'RJ-03-SC-1149 (Honda Shine)', status: 'Returning', etaSeconds: 780, alertState: 'green_normal', currentArea: 'डायलाब रोड ➔ मुख्य हब' },
    { id: 'RET-9', name: 'Md Yasin', vehicleType: 'car', vehiclePlate: 'RJ-03-SA-6632 (TVS Ntorq)', status: 'Returning', etaSeconds: 780, alertState: 'green_normal', currentArea: 'प्रताप सर्किल ➔ मुख्य हब' },
    { id: 'RET-10', name: 'Nazrul Islam Nurul I...', vehicleType: 'car', vehiclePlate: 'RJ-03-SB-2248 (Hero Glamour)', status: 'Returning', etaSeconds: 783, alertState: 'green_normal', currentArea: 'मदारेश्वर रोड ➔ मुख्य हब' },
  ]);

  const [returningFilter, setReturningFilter] = useState<'ALL' | 'BLUE_ALERT' | 'NEAR_HUB'>('ALL');
  const [returningSearch, setReturningSearch] = useState('');

  // Live Timer Countdown Effect (1s interval second-by-second)
  useEffect(() => {
    const timer = setInterval(() => {
      setReturningRiders((prev) =>
        prev.map((r) => {
          const nextSec = r.etaSeconds > 0 ? r.etaSeconds - 1 : 0;
          return {
            ...r,
            etaSeconds: nextSec,
            alertState: nextSec <= 600 ? 'blue_alert' : r.alertState,
          };
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatHMS = (totalSeconds: number) => {
    const h = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
    const s = (totalSeconds % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const handleToggleBell = (id: string, name: string) => {
    setReturningRiders((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              alertState: r.alertState === 'blue_alert' ? 'green_normal' : 'blue_alert',
            }
          : r
      )
    );
    setFeedbackMsg(`🔔 [अलर्ट सिग्नल भेजा गया] राइडर ${name} को हब से 3 मिनट का सिग्नल भेजा गया। वेंडर से पार्सल पैक कराएं!`);
    setTimeout(() => setFeedbackMsg(null), 5000);
  };

  const handleAssignNextOrderToReturning = (riderName: string) => {
    if (pendingUnassignedOrders.length === 0) {
      alert('वर्तमान में कोई अन-असाइंड ऑर्डर लंबित नहीं है। जैसे ही नया ऑर्डर आएगा, राइडर को तुरंत सौंप दिया जाएगा।');
      return;
    }
    const orderToAssign = pendingUnassignedOrders[0];
    const rider = branchRiders[0] || users.find((u) => u.role === 'RiderApp');
    if (rider) {
      handleAssignRider(orderToAssign.orderId, rider.userId);
      setFeedbackMsg(`⚡ [अगला ऑर्डर अग्रिम कतारबद्ध] ऑर्डर #${orderToAssign.orderId} लौट रहे राइडर "${riderName}" को कतारबद्ध किया गया। हब पर पहुँचते ही पार्सल तुरंत हैंडओवर होगा!`);
      setTimeout(() => setFeedbackMsg(null), 6000);
    }
  };

  // Inter-Hub Transfers
  const outboundTransfers = (storeState.interHubTransfers || []).filter(
    (t) => t.sourceBranchId === effectiveBranch
  );
  const inboundTransfers = (storeState.interHubTransfers || []).filter(
    (t) => t.destinationBranchId === effectiveBranch
  );

  const handleReleaseTransfer = (transferId: string) => {
    const res = MallStore.releaseInterHubTransfer(
      transferId,
      currentStaffUser?.name || `${effectiveBranch} Supervisor`,
      'इंटर-हब डिलीवरी वैन में लोड किया गया'
    );
    if (res.success) {
      setFeedbackMsg(`सफलता! ट्रांसफर #${transferId} रिलीज कर दिया गया और वैन गंतव्य के लिए रवाना हो चुकी है।`);
      setTimeout(() => setFeedbackMsg(null), 6000);
    } else {
      alert(res.error || 'ट्रांसफर रिलीज में त्रुटि');
    }
  };

  const handleReceiveTransfer = (transferId: string) => {
    const res = MallStore.receiveInterHubTransfer(
      transferId,
      currentStaffUser?.name || `${effectiveBranch} Supervisor`,
      'गंतव्य हब पर प्राप्त और इनवार्ड स्कैन सत्यापित'
    );
    if (res.success) {
      setFeedbackMsg(`सफलता! ट्रांसफर #${transferId} इनवार्ड प्राप्त हुआ। ग्राहक ऑर्डर स्थानीय राइडर डिलीवरी हेतु तैयार है!`);
      setTimeout(() => setFeedbackMsg(null), 6000);
    } else {
      alert(res.error || 'ट्रांसफर प्राप्ति में त्रुटि');
    }
  };

  // QR Cash Collection & Vault Handover states
  const [selectedRiderForCash, setSelectedRiderForCash] = useState<User | null>(null);
  const [receivedCashInput, setReceivedCashInput] = useState<string>('');
  const [cashNoteInput, setCashNoteInput] = useState<string>('');
  const [vaultChallanInput, setVaultChallanInput] = useState<string>('');
  const [settlementReceipt, setSettlementReceipt] = useState<SupervisorCashRecord | null>(null);
  const [vaultSuccess, setVaultSuccess] = useState<{ amount: number; challanUtr: string } | null>(null);
  const [riderSearchQuery, setRiderSearchQuery] = useState('');

  // Rider Management States
  const [showAddRiderModal, setShowAddRiderModal] = useState(false);
  const [newRiderName, setNewRiderName] = useState('');
  const [newRiderPhone, setNewRiderPhone] = useState('');
  const [newRiderVehicle, setNewRiderVehicle] = useState('');

  // Branch Worker / Staff Registration States (Packing Boy, Guard, Picker, Loader, Custom Role)
  const [showAddWorkerModal, setShowAddWorkerModal] = useState(false);
  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerPhone, setNewWorkerPhone] = useState('');
  const [newWorkerRole, setNewWorkerRole] = useState<Exclude<StaffRole, 'MasterAdmin'>>('PackingBoy');
  const [newWorkerCustomRole, setNewWorkerCustomRole] = useState('');
  const [newWorkerShift, setNewWorkerShift] = useState('08:00 AM - 08:00 PM (Day)');

  // Self password change states
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Filter orders for this branch
  const branchOrders = orders.filter((o) => o.branchId === effectiveBranch);
  const pendingUnassignedOrders = branchOrders.filter(
    (o) => !o.riderId || o.riderWorkflow.status === 'Pending'
  );
  const activeDeliveryOrders = branchOrders.filter(
    (o) => o.riderWorkflow.status === 'QC_Passed' || o.riderWorkflow.status === 'Delivering'
  );
  const deliveredOrders = branchOrders.filter(
    (o) => o.riderWorkflow.status === 'Delivered' || o.riderWorkflow.status === 'Escrow_Released'
  );

  // Branch Riders Fleet
  const branchRiders = users.filter(
    (u) => u.role === 'RiderApp' && (u.branchId === effectiveBranch || !u.branchId)
  );

  // Branch coordinates
  const branchInfo = BRANCHES.find((b) => b.id === effectiveBranch) || BRANCHES[0];

  const handleAssignRider = (orderId: string, riderId: string) => {
    const res = MallStore.supervisorAssignRider(orderId, riderId);
    if (res.success) {
      const riderObj = users.find((u) => u.userId === riderId);
      setFeedbackMsg(
        `सफलता! ऑर्डर ${orderId} राइडर "${riderObj?.name || riderId}" को असाइन कर दिया गया। राइडर को अलर्ट भेजा गया!`
      );
      setSelectedOrderForRider(null);
      setTimeout(() => setFeedbackMsg(null), 5000);
    } else {
      alert(res.error || 'असाइनमेंट विफल');
    }
  };

  const supervisorCashBalance = MallStore.getSupervisorCashBalance(supervisorId);
  const branchSupervisorRecords = storeState.supervisorCashRecords.filter(
    (r) => r.branchId === effectiveBranch || effectiveBranch === 'Banswara'
  );

  const handleOpenCashCollection = (rider: User) => {
    setSelectedRiderForCash(rider);
    setReceivedCashInput(rider.currentCodCashInHand.toString());
    setCashNoteInput('');
  };

  const handleSettleQrCash = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRiderForCash) return;
    const amt = parseFloat(receivedCashInput);
    if (isNaN(amt) || amt <= 0) {
      alert('कृपया वैध प्राप्त राशि दर्ज करें।');
      return;
    }
    const res = MallStore.settleRiderCashViaQr({
      riderId: selectedRiderForCash.userId,
      supervisorUserId: supervisorId,
      branchId: effectiveBranch,
      receivedAmount: amt,
      notes: cashNoteInput.trim() || undefined,
    });
    if (res.success && res.record) {
      setSettlementReceipt(res.record);
      setFeedbackMsg(
        `✅ कैश प्राप्ति सफल! ₹${res.settledAmount} प्राप्त हुआ। राइडर के पास शेष: ₹${res.remainingBalance}। बैंक UTR: ${res.voucherUtr}`
      );
      setSelectedRiderForCash(null);
      setReceivedCashInput('');
      setCashNoteInput('');
      setTimeout(() => setFeedbackMsg(null), 7000);
    } else {
      alert(res.error || 'कैश सेटलमेंट विफल');
    }
  };

  const handleVaultHandover = () => {
    if (supervisorCashBalance <= 0) {
      alert('हैंडओवर हेतु बैग में कोई कैश उपलब्ध नहीं है।');
      return;
    }
    const res = MallStore.handoverSupervisorToBranchVault({
      supervisorUserId: supervisorId,
      managerUserId: 'MGR-BANS',
      branchId: effectiveBranch,
      challanRef: vaultChallanInput.trim() || undefined,
    });
    if (res.success && res.bankChallanUtr) {
      setVaultSuccess({ amount: res.amount, challanUtr: res.bankChallanUtr });
      setVaultChallanInput('');
      setFeedbackMsg(`🏦 कुल ₹${res.amount} मुख्य तिजोरी / बैंक चालान (${res.bankChallanUtr}) में सफलतापूर्वक जमा!`);
      setTimeout(() => setFeedbackMsg(null), 8000);
    } else {
      alert(res.error || 'हैंडओवर विफल');
    }
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 4) {
      setPasswordError('नया पासवर्ड कम से कम 4 अक्षरों का होना चाहिए।');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('दोनों पासवर्ड एक जैसे नहीं हैं!');
      return;
    }
    if (!currentStaffUser) {
      setPasswordError('पासवर्ड बदलने के लिए कृपया पहले सुपरवाइजर के रूप में लॉगिन करें।');
      return;
    }

    const res = MallStore.changeStaffPassword(currentStaffUser.userId, newPassword);
    if (res.success) {
      setPasswordSuccess('आपका पासवर्ड सफलतापूर्वक बदल दिया गया है!');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(null), 5000);
    } else {
      setPasswordError(res.error || 'पासवर्ड बदलने में त्रुटि हुई');
    }
  };

  const handleAddNewRider = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRiderName.trim() || !newRiderPhone.trim()) {
      alert('कृपया राइडर का नाम व मोबाइल नंबर दर्ज करें।');
      return;
    }
    const res = MallStore.addRider({
      name: newRiderName.trim(),
      phone: newRiderPhone.trim(),
      branchId: effectiveBranch,
    });
    if (res.success && res.rider) {
      setFeedbackMsg(`सफलता! नया राइडर "${res.rider.name}" (ID: ${res.rider.userId}) शाखा फ्लीट में जुड़ गया!`);
      setShowAddRiderModal(false);
      setNewRiderName('');
      setNewRiderPhone('');
      setNewRiderVehicle('');
      setTimeout(() => setFeedbackMsg(null), 5000);
    }
  };

  const handleAddBranchWorker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkerName.trim() || !newWorkerPhone.trim()) {
      alert('कृपया स्टाफ का पूरा नाम व मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (newWorkerRole === 'Custom' && !newWorkerCustomRole.trim()) {
      alert('कृपया नए कस्टम पद का नाम लिखें।');
      return;
    }
    const res = MallStore.masterAdminCreateStaff({
      name: newWorkerName.trim(),
      phone: newWorkerPhone.trim(),
      role: newWorkerRole,
      customRoleTitle: newWorkerRole === 'Custom' ? newWorkerCustomRole.trim() : undefined,
      requiresPortalLogin: false,
      shiftTiming: newWorkerShift,
      addedBy: currentStaffUser?.name || `सुपरवाइज़र (${effectiveBranch})`,
      branchId: effectiveBranch,
    });
    if (res.success && res.staff) {
      setFeedbackMsg(`✅ नया स्टाफ "${res.staff.name}" (${effectiveBranch} शाखा) सफलतापूर्वक पंजीकृत हो गया और मास्टर एडमिन लिस्ट में दर्ज हुआ!`);
      setShowAddWorkerModal(false);
      setNewWorkerName('');
      setNewWorkerPhone('');
      setNewWorkerCustomRole('');
      setTimeout(() => setFeedbackMsg(null), 6000);
    } else {
      alert(res.error || 'स्टाफ जोड़ने में त्रुटि');
    }
  };

  const handleToggleRiderDuty = (riderId: string) => {
    const res = MallStore.toggleRiderStatus(riderId);
    if (res.success) {
      setFeedbackMsg(`राइडर स्थिति अपडेट हुई: ${res.isOnline ? '🟢 ऑन ड्यूटी' : '⚪ ऑफलाइन'}`);
      setTimeout(() => setFeedbackMsg(null), 3000);
    } else {
      setFeedbackMsg(res.error || 'ड्यूटी ऑन केवल वेयरहाउस में QR स्कैन करके ही हो सकती है।');
      setTimeout(() => setFeedbackMsg(null), 6000);
    }
  };

  const handleBlockRider = (rider: User) => {
    const res = MallStore.blockRider(rider.userId);
    if (res.success) {
      setFeedbackMsg(
        res.isBlocked
          ? `राइडर "${rider.name}" को निष्क्रिय/ब्लॉक कर दिया गया है। अब इसे कोई नया ऑर्डर नहीं मिलेगा।`
          : `राइडर "${rider.name}" को पुनः सक्रिय कर दिया गया है।`
      );
      setTimeout(() => setFeedbackMsg(null), 4000);
    }
  };

  // Returns for effectiveBranch (Point 3)
  const branchReturns = storeState.returnOrders.filter(
    (r) => r.branchId === effectiveBranch || r.assignedRiderId
  );
  const pendingInwardReturns = branchReturns.filter((r) => r.status === 'PickedUp');
  const restockedReturns = branchReturns.filter((r) => r.status === 'DepositedAtHub');

  // SUPERVISOR RETURN PARCEL SCAN & AUTO-RESTOCK (Point 3)
  const handleSupervisorReturnScan = (barcodeOrId: string) => {
    const query = barcodeOrId.trim();
    if (!query) {
      alert('कृपया बारकोड या रिटर्न आईडी दर्ज करें।');
      return;
    }

    const targetReturn = branchReturns.find(
      (r) =>
        r.returnId.toLowerCase() === query.toLowerCase() ||
        r.itemBarcode.toLowerCase() === query.toLowerCase() ||
        r.originalOrderId.toLowerCase() === query.toLowerCase()
    );

    if (!targetReturn) {
      alert(`बारकोड या रिटर्न आईडी "${query}" का कोई रिटर्न पार्सल नहीं मिला। कृपया सही बारकोड स्कैन करें।`);
      return;
    }

    const res = MallStore.supervisorAcceptReturnAndRestock(
      targetReturn.returnId,
      supervisorId,
      effectiveBranch
    );

    if (res.success) {
      setRestockNotification({
        itemName: res.itemName || targetReturn.itemName,
        itemBarcode: res.itemBarcode || targetReturn.itemBarcode,
        newStock: res.newStock || 1,
        returnId: targetReturn.returnId,
      });
      setReturnBarcodeScanInput('');
      setFeedbackMsg(
        `✅ रिटर्न बारकोड [${targetReturn.itemBarcode}] स्कैन हुआ! सामान "${res.itemName}" तुरंत वेयरहाउस स्टॉक (+1) में दर्ज हो गया (नया स्टॉक: ${res.newStock} पीस)।`
      );
      setTimeout(() => setFeedbackMsg(null), 8000);
    } else {
      alert(res.error || 'रिटर्न इनवर्ड विफल');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Feedback banner */}
      {feedbackMsg && (
        <div className="bg-teal-900 text-white p-4 rounded-xl flex items-center justify-between shadow-lg border border-teal-700 animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-teal-400 shrink-0" />
            <p className="text-xs sm:text-sm font-semibold">{feedbackMsg}</p>
          </div>
          <button
            onClick={() => setFeedbackMsg(null)}
            className="text-teal-300 hover:text-white text-xs font-semibold px-2 py-1"
          >
            हटाएं
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-teal-900 via-slate-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-teal-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-400">
            <ClipboardList className="w-4 h-4" />
            <span>Branch Supervisor Field Terminal · Ground Dispatch</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <span>📋 सुपरवाइजर पोर्टल (Supervisor Dispatch Portal)</span>
          </h1>
          <p className="text-xs text-slate-300">
            शाखा कार्यक्षेत्र:{' '}
            <strong className="text-teal-300 font-bold">{effectiveBranch} Hub</strong> ·
            लॉगिन सुपरवाइजर:{' '}
            <strong>{currentStaffUser ? currentStaffUser.name : 'डेमो सुपरवाइजर'}</strong>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenLoginModal}
            className="px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <KeyRound className="w-4 h-4" />
            <span>स्टाफ स्विच / लॉगिन</span>
          </button>
        </div>
      </div>

      {/* Real-time Field Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div className="p-4 bg-white rounded-2xl border border-amber-200 shadow-2xs">
          <span className="text-[11px] font-bold text-amber-700 block uppercase tracking-wider">
            🚨 नए अन-असाइंड ऑर्डर
          </span>
          <div className="text-2xl font-black text-amber-900 mt-1">
            {pendingUnassignedOrders.length}
          </div>
          <span className="text-[10px] text-slate-500">तुरंत राइडर असाइन करें</span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-blue-200 shadow-2xs">
          <span className="text-[11px] font-bold text-blue-700 block uppercase tracking-wider">
            ⚡ रास्ते में (On Delivery)
          </span>
          <div className="text-2xl font-black text-blue-900 mt-1">
            {activeDeliveryOrders.length}
          </div>
          <span className="text-[10px] text-slate-500">
            {isHindi ? '30 मिनट टाइमर सक्रिय' : '30 Min SLA Active'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('returning_fleet')}
          className="p-4 bg-white rounded-2xl border border-rose-300 bg-rose-50/20 shadow-2xs hover:border-rose-400 hover:shadow-xs transition-all text-left"
        >
          <span className="text-[11px] font-bold text-rose-700 block uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
            <span>🚗 हब लौट रहे (Returning)</span>
          </span>
          <div className="text-2xl font-black text-rose-950 mt-1 flex items-baseline gap-1.5">
            <span>{returningRiders.length}</span>
            <span className="text-[11px] font-mono text-rose-600 font-bold">
              ({formatHMS(returningRiders[0]?.etaSeconds || 462)})
            </span>
          </div>
          <span className="text-[10px] text-rose-600 font-medium">लाइव फ्लीट बोर्ड देखें ➔</span>
        </button>

        {/* POINT 3: RETURN INWARD & AUTO-RESTOCK CARD */}
        <button
          type="button"
          onClick={() => setActiveTab('returns')}
          className="p-4 bg-white rounded-2xl border border-indigo-300 bg-indigo-50/20 shadow-2xs hover:border-indigo-400 hover:shadow-xs transition-all text-left"
        >
          <span className="text-[11px] font-bold text-indigo-700 block uppercase tracking-wider flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5 text-indigo-600" />
            <span>📦 रिटर्न जमा व स्टॉक (+1)</span>
          </span>
          <div className="text-2xl font-black text-indigo-950 mt-1 flex items-baseline gap-1.5">
            <span>{pendingInwardReturns.length}</span>
            <span className="text-[10px] font-mono text-indigo-700 font-bold">
              लंबित इनवर्ड
            </span>
          </div>
          <span className="text-[10px] text-indigo-600 font-medium">बारकोड स्कैन करें ➔</span>
        </button>

        <div className="p-4 bg-white rounded-2xl border border-teal-200 shadow-2xs">
          <span className="text-[11px] font-bold text-teal-700 block uppercase tracking-wider">
            🛵 एक्टिव राइडर्स (Fleet)
          </span>
          <div className="text-2xl font-black text-teal-900 mt-1">
            {branchRiders.filter((r) => r.isOnline).length} / {branchRiders.length}
          </div>
          <span className="text-[10px] text-slate-500">{effectiveBranch} शाखा में उपलब्ध</span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-emerald-200 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-700 block uppercase tracking-wider">
            ✅ आज पूर्ण डिलीवरी
          </span>
          <div className="text-2xl font-black text-emerald-900 mt-1">
            {deliveredOrders.length}
          </div>
          <span className="text-[10px] text-slate-500">ओटीपी सत्यापित</span>
        </div>
      </div>

      {/* Tabs */}
      {/* Supervisor Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs flex-wrap">
        <button
          onClick={() => setActiveTab('returns')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'returns'
              ? 'bg-indigo-700 text-white shadow-xs'
              : 'bg-indigo-50 border border-indigo-300 text-indigo-950 hover:bg-indigo-100'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `📦 रिटर्न बारकोड स्कैन व स्टॉक (+1 Restock) (${pendingInwardReturns.length})`
              : `📦 Return Barcode & Restock (${pendingInwardReturns.length})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('qr_cash')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'qr_cash'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100'
          }`}
        >
          <QrCode className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isHindi
              ? `राइडर QR कैश कलेक्शन (बैग: ₹${supervisorCashBalance.toFixed(2)})`
              : `Rider QR Cash Collection (Bag: ₹${supervisorCashBalance.toFixed(2)})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('incoming')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'incoming'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:text-slate-900'
          }`}
        >
          <Truck className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `नया ऑर्डर असाइनमेंट (${pendingUnassignedOrders.length})`
              : `Order Assignment (${pendingUnassignedOrders.length})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('returning_fleet')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'returning_fleet'
              ? 'bg-rose-700 text-white shadow-xs'
              : 'bg-rose-50 border border-rose-300 text-rose-950 hover:bg-rose-100'
          }`}
        >
          <Car className="w-3.5 h-3.5 text-rose-600" />
          <span>
            {isHindi
              ? `🚗 लौट रहे राइडर्स फ्लीट (${returningRiders.length})`
              : `🚗 Returning Fleet (${returningRiders.length})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('fleet')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'fleet'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:text-slate-900'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `राइडर फ्लीट मॉनिटर (+ नया) (${branchRiders.length})`
              : `Rider Fleet Monitor (+ Add) (${branchRiders.length})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('inter_hub')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'inter_hub'
              ? 'bg-indigo-700 text-white shadow-xs'
              : 'bg-indigo-50 border border-indigo-200 text-indigo-900 hover:bg-indigo-100'
          }`}
        >
          <Truck className="w-3.5 h-3.5" />
          <span>
            {isHindi
              ? `🚚 इंटर-हब वेयरहाउस ट्रांसफर (${outboundTransfers.filter((t) => t.status === 'PendingRelease').length + inboundTransfers.filter((t) => t.status === 'InTransit').length})`
              : `🚚 Inter-Hub Transfers (${outboundTransfers.filter((t) => t.status === 'PendingRelease').length + inboundTransfers.filter((t) => t.status === 'InTransit').length})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('password')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'password'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:text-slate-900'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{isHindi ? 'पासवर्ड बदलें' : 'Change Password'}</span>
        </button>
      </div>

      {/* TAB 1: Incoming Orders & 1-Click Nearest Rider Assign */}
      {activeTab === 'incoming' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <span>🚨 नए अन-असाइंड ऑर्डर ({effectiveBranch} शाखा)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  सुपरवाइजर नियम: ऑर्डर आते ही सबसे नज़दीकी राइडर को असाइन करें। वेंडर खुद पैक कर राइडर को देगा।
                </p>
              </div>
            </div>

            {pendingUnassignedOrders.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300">
                <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                <div className="text-xs font-bold text-slate-800">
                  सभी ऑर्डर्स को राइडर असाइन किए जा चुके हैं!
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  जैसे ही कोई ग्राहक नया ऑर्डर करेगा, वह तुरंत यहाँ लाइव दिखाई देगा।
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingUnassignedOrders.map((order) => {
                  const orderAgeMinutes = Math.floor(
                    (Date.now() - new Date(order.createdAt).getTime()) / 60000
                  );
                  const isNearSlaBreach = orderAgeMinutes >= 15;

                  return (
                    <div
                      key={order.orderId}
                      className={`p-4 rounded-2xl border transition-all ${
                        isNearSlaBreach
                          ? 'bg-red-50/70 border-red-300'
                          : 'bg-slate-50/80 border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-black text-slate-900">
                              ऑर्डर #{order.orderId}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-900 rounded-md">
                              अन-असाइंड (Waiting for Rider)
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 ${
                                isNearSlaBreach
                                  ? 'bg-red-200 text-red-900 animate-pulse'
                                  : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              <Clock className="w-3 h-3" />
                              <span>{orderAgeMinutes} मिनट पहले आया</span>
                            </span>
                          </div>

                          <div className="text-xs font-semibold text-slate-800">
                            ग्राहक: {order.customer.name} ({order.customer.phone}) · {order.customer.address}
                          </div>

                          <div className="text-xs text-slate-600">
                            सामान: {order.items.map((i) => `${i.name} (x${i.quantity})`).join(', ')} · कुल: ₹{order.pricing.totalAmount} ({order.payment.method})
                          </div>
                        </div>

                        {/* Assign to Nearest Rider Action */}
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSelectedOrderForRider(order)}
                            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>नज़दीकी राइडर असाइन करें 🛵</span>
                          </button>
                        </div>
                      </div>

                      {/* Expanded Rider Selector Modal / Dropdown */}
                      {selectedOrderForRider?.orderId === order.orderId && (
                        <div className="mt-4 pt-4 border-t border-slate-200 bg-white p-4 rounded-xl shadow-inner">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-bold text-slate-900">
                              {effectiveBranch} शाखा के उपलब्ध राइडर्स (निकटता अनुसार):
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedOrderForRider(null)}
                              className="text-xs text-slate-400 hover:text-slate-600 font-semibold"
                            >
                              रद्द करें
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                            {branchRiders.map((rider) => {
                              // Calculate distance from rider to order customer
                              const distKM = calculateDistanceKM(
                                rider.location.latitude,
                                rider.location.longitude,
                                order.customer.location.latitude,
                                order.customer.location.longitude
                              );

                              return (
                                <div
                                  key={rider.userId}
                                  className="p-3 border border-slate-200 rounded-xl bg-slate-50 flex flex-col justify-between gap-2"
                                >
                                  <div>
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-black text-slate-900">
                                        {rider.name}
                                      </span>
                                      <span className="text-[10px] font-bold text-teal-700 bg-teal-100 px-1.5 py-0.5 rounded">
                                        📍 {distKM || 0.8} KM दूर
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                      {rider.phone} · स्थिति: {rider.isOnline ? '🟢 ऑनलाइन' : '⚪ ऑफलाइन'}
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleAssignRider(order.orderId, rider.userId)}
                                    className="w-full py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold text-[11px] rounded-lg transition-colors flex items-center justify-center gap-1 shadow-2xs"
                                  >
                                    <span>असाइन करें (Assign Now)</span>
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Deliveries SLA Section */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-base font-extrabold text-slate-900 mb-3 flex items-center gap-2">
              <span>{isHindi ? '⚡ सक्रिय डिलीवरी व 30 मिनट काउंटडाउन' : '⚡ Active Deliveries & 30 Min Countdown'}</span>
            </h3>

            {activeDeliveryOrders.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                {isHindi ? 'वर्तमान में कोई सक्रिय ऑन-वे डिलीवरी नहीं है।' : 'No active on-way deliveries at present.'}
              </div>
            ) : (
              <div className="space-y-3">
                {activeDeliveryOrders.map((order) => {
                  const assignedRider = users.find((u) => u.userId === order.riderId);
                  return (
                    <div
                      key={order.orderId}
                      className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-black text-xs px-2.5 py-0.5 rounded-lg bg-amber-300 text-slate-950 border border-amber-400">
                            #{extractShortCode(order.riderWorkflow.parcelBarcode, order.orderId)}
                          </span>
                          <span className="font-extrabold text-slate-900">{maskOrderNumber(order.orderId)}</span>
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-900 font-bold rounded-md">
                            {order.riderWorkflow.status === 'Delivering'
                              ? 'रास्ते में (On Road)'
                              : 'राइडर को सौंपा गया'}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            पार्सल: {maskParcelBarcode(order.riderWorkflow.parcelBarcode)}
                          </span>
                        </div>
                        <div className="text-slate-700">
                          ग्राहक: <strong>{order.customer.name}</strong> ({order.customer.address})
                        </div>
                        <div className="text-teal-800 font-semibold flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-teal-600" />
                          <span>
                            राइडर:{' '}
                            <strong>{assignedRider ? assignedRider.name : order.riderId}</strong> ({assignedRider?.phone || ''})
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 block">SLA टाइमर</span>
                          <span className="font-mono font-bold text-amber-700">30m Target</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onViewInvoice(order)}
                          className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 font-bold rounded-lg hover:bg-slate-100 transition-colors"
                        >
                          इनवॉइस देखें
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Rider Fleet Monitor */}
      {activeTab === 'fleet' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Truck className="w-4 h-4 text-teal-600" />
                <span>{effectiveBranch} शाखा राइडर फ्लीट प्रबंधन</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                नई राइडर ID केवल ब्रांच मैनेजर द्वारा बनाई जाती है · सुपरवाइज़र दीवार के QR पोस्टर से ऐप डाउनलोड व दैनिक ड्यूटी चेक-इन करवाएं।
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => setShowRiderWallPosterModal(true)}
                className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl flex items-center gap-2 shadow-xs transition-all border border-amber-500 cursor-pointer"
                title="दीवार पर चिपकाने वाला राइडर ऐप डाउनलोड QR पोस्टर प्रिंट करें"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>🖨️ राइडर ऐप QR वॉल पोस्टर</span>
              </button>

              <button
                type="button"
                onClick={() => setShowDutyTerminalModal(true)}
                className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black text-xs rounded-xl flex items-center gap-2 shadow-xs transition-all border border-emerald-500 cursor-pointer"
                title="कंप्यूटर स्क्रीन का चेक-इन QR टर्मिनल खोलें"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>🏢 दैनिक ड्यूटी चेक-इन QR टर्मिनल</span>
                <span className="w-2 h-2 rounded-full bg-white animate-ping" />
              </button>

              <button
                type="button"
                onClick={() => setShowAddWorkerModal(true)}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ अन्य स्टाफ (पैकर / गार्ड / कस्टम)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {branchRiders.map((rider) => {
              const activeCount = orders.filter(
                (o) =>
                  o.riderId === rider.userId &&
                  (o.riderWorkflow.status === 'QC_Passed' || o.riderWorkflow.status === 'Delivering')
              ).length;

              return (
                <div
                  key={rider.userId}
                  className={`p-4 rounded-2xl border space-y-2 text-xs transition-all ${
                    rider.isBlockedByAdmin
                      ? 'bg-rose-50/70 border-rose-300 opacity-80'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-extrabold text-slate-900 text-sm">{rider.name}</span>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        {rider.userId} {rider.isBlockedByAdmin && '• (ब्लॉक/निष्क्रिय)'}
                      </span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        rider.isBlockedByAdmin
                          ? 'bg-rose-100 text-rose-800'
                          : rider.isOnline
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {rider.isBlockedByAdmin
                        ? '🔴 ब्लॉक'
                        : rider.isOnline
                        ? '🟢 ऑन ड्यूटी'
                        : '⚪ ऑफलाइन'}
                    </span>
                  </div>

                  <div className="text-slate-600 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{rider.phone}</span>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">सक्रिय डिलीवरी:</span>
                    <span className="font-bold text-teal-800">{activeCount} ऑर्डर्स</span>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">COD नकद हाथ में:</span>
                    <span className="font-bold text-amber-800 font-mono">
                      ₹{rider.currentCodCashInHand.toFixed(2)}
                    </span>
                  </div>

                  {/* Operational Controls: Online Toggle & Deactivate/Block */}
                  <div className="pt-2 border-t border-slate-200/80 flex gap-2">
                    <button
                      type="button"
                      disabled={rider.isBlockedByAdmin}
                      onClick={() => handleToggleRiderDuty(rider.userId)}
                      className={`flex-1 py-1.5 rounded-lg font-bold text-[10px] flex items-center justify-center gap-1 transition-colors ${
                        rider.isOnline
                          ? 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                      title="ड्यूटी ऑन/ऑफ करें"
                    >
                      <Power className="w-3 h-3" />
                      <span>{rider.isOnline ? 'ऑफलाइन करें' : 'ऑन ड्यूटी'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleBlockRider(rider)}
                      className={`px-2.5 py-1.5 rounded-lg font-bold text-[10px] flex items-center gap-1 transition-colors ${
                        rider.isBlockedByAdmin
                          ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300'
                          : 'bg-rose-100 hover:bg-rose-200 text-rose-900 border border-rose-200'
                      }`}
                      title={rider.isBlockedByAdmin ? 'पुनः चालू करें' : 'काम छोड़ दिया या फ्रॉड ➔ ब्लॉक करें'}
                    >
                      <Ban className="w-3 h-3" />
                      <span>{rider.isBlockedByAdmin ? 'सक्रिय करें' : 'हटाएं / ब्लॉक'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Branch Ground & Warehouse Staff Roster (Packing Boy, Picker, Guard, Loader, Custom Role) */}
          {(() => {
            const branchFieldWorkers = storeState.staffUsers.filter(
              (s) =>
                (s.branchId === effectiveBranch || s.branchId === 'ALL') &&
                s.role !== 'MasterAdmin' &&
                s.role !== 'BranchManager' &&
                s.role !== 'BranchSupervisor'
            );
            return (
              <div className="pt-4 mt-2 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-black text-slate-900">
                      👷 {effectiveBranch} शाखा ग्राउंड व वेयरहाउस स्टाफ ({branchFieldWorkers.length})
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      पैकिंग बॉय, ऑर्डर पिकर, लोडर, सिक्योरिटी गार्ड, सफाई कर्मी व अन्य कस्टम स्टाफ
                    </p>
                  </div>
                </div>
                {branchFieldWorkers.length === 0 ? (
                  <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-2xl text-center text-xs text-slate-500">
                    अभी इस शाखा में कोई अतिरिक्त ग्राउंड स्टाफ दर्ज नहीं है। ऊपर "+ अन्य स्टाफ" बटन से जोड़ें।
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {branchFieldWorkers.map((w) => {
                      const roleMeta = STAFF_ROLE_OPTIONS.find((r) => r.value === w.role);
                      const roleTitle =
                        w.role === 'Custom'
                          ? w.customRoleTitle || 'कस्टम स्टाफ'
                          : roleMeta?.labelHi.split('(')[0].trim() || w.role;
                      return (
                        <div
                          key={w.userId}
                          className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-slate-900 truncate">
                              {roleMeta?.emoji || '👤'} {w.name}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 font-bold text-[10px] shrink-0">
                              {roleTitle}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 font-mono">
                            📱 {w.phone} · {w.userId}
                          </div>
                          {w.shiftTiming && (
                            <div className="text-[10px] text-slate-500">🕒 {w.shiftTiming}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB: Live Returning Riders Dispatch Board (Exact UI Replica from User Screenshot) */}
      {activeTab === 'returning_fleet' && (
        <div className="space-y-6">
          {/* Header Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-600 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping"></span>
                  <span>लाइव फ्लीट डिस्पैच मॉनिटर · Live Fleet Dispatch</span>
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <Car className="w-5 h-5 text-rose-600" />
                  <span>हब लौट रहे राइडर्स का लाइव स्टेटस ({effectiveBranch} शाखा)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  डिलीवरी पूर्ण कर वेयरहाउस की तरफ आ रहे राइडर्स का लाइव काउंटडाउन। हब पहुँचते ही बिना 1 मिनट गंवाए अगला ऑर्डर सौंपें।
                </p>
              </div>

              {/* Controls and Search */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={returningSearch}
                    onChange={(e) => setReturningSearch(e.target.value)}
                    placeholder="राइडर या वाहन खोजें..."
                    className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/30 w-44 sm:w-56"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setFeedbackMsg('🔔 सभी लौट रहे राइडर्स को पिंग भेजा गया! वेंडर काउंटर पर अगले पार्सल तैयार रखें।');
                    setTimeout(() => setFeedbackMsg(null), 4000);
                  }}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-2xs"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>सभी को पिंग करें</span>
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100 text-xs">
              <button
                type="button"
                onClick={() => setReturningFilter('ALL')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  returningFilter === 'ALL'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                सभी लौट रहे ({returningRiders.length})
              </button>
              <button
                type="button"
                onClick={() => setReturningFilter('BLUE_ALERT')}
                className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1 ${
                  returningFilter === 'BLUE_ALERT'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-blue-50 text-blue-900 hover:bg-blue-100 border border-blue-200'
                }`}
              >
                <Bell className="w-3 h-3 text-blue-600 fill-blue-600" />
                <span>अलर्ट मोड / नज़दीक ({returningRiders.filter((r) => r.alertState === 'blue_alert').length})</span>
              </button>
              <button
                type="button"
                onClick={() => setReturningFilter('NEAR_HUB')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  returningFilter === 'NEAR_HUB'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
                }`}
              >
                &lt; 10 मिनट में हब आगमन ({returningRiders.filter((r) => r.etaSeconds <= 600).length})
              </button>
            </div>
          </div>

          {/* EXACT DISPATCH BOARD LIST (Framed in Red Box Just Like User Screenshot) */}
          <div className="border-2 border-red-500 rounded-2xl bg-white shadow-md p-2 sm:p-4 space-y-2">
            <div className="flex items-center justify-between pb-2 px-2 border-b border-slate-100 text-xs text-slate-500">
              <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                🚗 राइडर का नाम व स्थिति
              </span>
              <div className="flex items-center gap-8">
                <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                  ⏱️ हब वापसी समय (ETA)
                </span>
                <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px] pr-2">
                  🔔 सिग्नल
                </span>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {returningRiders
                .filter((r) => {
                  if (returningFilter === 'BLUE_ALERT') return r.alertState === 'blue_alert';
                  if (returningFilter === 'NEAR_HUB') return r.etaSeconds <= 600;
                  return true;
                })
                .filter((r) => {
                  if (!returningSearch.trim()) return true;
                  const q = returningSearch.toLowerCase().trim();
                  return r.name.toLowerCase().includes(q) || r.vehiclePlate.toLowerCase().includes(q);
                })
                .map((r) => (
                  <div
                    key={r.id}
                    className="py-3 px-2 flex items-center justify-between hover:bg-slate-50/80 transition-colors rounded-xl gap-2 sm:gap-4"
                  >
                    {/* Left: Car Icon + Driver Name + Returning Badge + Dash */}
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-100/90 flex items-center justify-center text-slate-600 shrink-0 border border-slate-200/60">
                        <Car className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-blue-600 hover:text-blue-800 text-xs sm:text-sm truncate cursor-pointer">
                            {r.name}
                          </span>
                          <span className="bg-[#FFF3E0] text-[#B45309] font-medium text-[11px] px-2.5 py-0.5 rounded-full border border-[#FFE0B2] shrink-0">
                            Returning
                          </span>
                          <span className="text-slate-400 font-mono hidden sm:inline">-</span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {r.vehiclePlate} · {r.currentArea}
                        </div>
                      </div>
                    </div>

                    {/* Right: Countdown Time + Bell Icon + 1-Click Next Order Queue */}
                    <div className="flex items-center gap-3 sm:gap-6 shrink-0">
                      {/* Next Order Quick Queue Button */}
                      {pendingUnassignedOrders.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleAssignNextOrderToReturning(r.name)}
                          className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-bold transition-colors"
                          title="इस राइडर के पहुँचते ही अगला ऑर्डर तुरंत थमाएं"
                        >
                          <ArrowRight className="w-3 h-3" />
                          <span>अगला ऑर्डर दें</span>
                        </button>
                      )}

                      {/* Live Timer Counter (HH:MM:SS) */}
                      <span className="font-mono text-xs sm:text-sm font-semibold text-slate-700 tracking-wider">
                        {formatHMS(r.etaSeconds)}
                      </span>

                      {/* Bell Icon: Blue for Alert, Green for Normal */}
                      <button
                        type="button"
                        onClick={() => handleToggleBell(r.id, r.name)}
                        className="p-1 hover:scale-110 active:scale-95 transition-transform"
                        title={
                          r.alertState === 'blue_alert'
                            ? 'नीली घंटी: राइडर हब के नज़दीक पहुँच रहा है!'
                            : 'हरी घंटी: राइडर सामान्य रूप से आ रहा है।'
                        }
                      >
                        {r.alertState === 'blue_alert' ? (
                          <Bell className="w-5 h-5 text-blue-600 fill-blue-500/20 animate-pulse" />
                        ) : (
                          <Bell className="w-5 h-5 text-emerald-600" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Operational Benefits Explainer */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="font-bold text-slate-900 block flex items-center gap-1.5">
                <span className="text-rose-600 font-extrabold text-sm">01.</span>
                <span>शून्य टर्नअराउंड समय (Zero Turnaround)</span>
              </span>
              <p className="text-slate-500 text-[11px] leading-relaxed">
                राइडर के हब पहुँचने से पहले ही सुपरवाइजर वेंडर से पार्सल पैक करवाकर रखता है, जिससे 30-50 मिनट डिलीवरी में 10-15 मिनट की बचत होती है।
              </p>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="font-bold text-slate-900 block flex items-center gap-1.5">
                <span className="text-blue-600 font-extrabold text-sm">02.</span>
                <span>नीली घंटी ऑटो-अलर्ट (Proximity Sensor)</span>
              </span>
              <p className="text-slate-500 text-[11px] leading-relaxed">
                जैसे ही टाइमर 10 मिनट से कम होता है, घंटी स्वतः नीली होकर बजने लगती है ताकि टीम गेट पर तैयार रहे।
              </p>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="font-bold text-slate-900 block flex items-center gap-1.5">
                <span className="text-emerald-600 font-extrabold text-sm">03.</span>
                <span>1-क्लिक अग्रिम असाइनमेंट</span>
              </span>
              <p className="text-slate-500 text-[11px] leading-relaxed">
                लौट रहे राइडर को रास्ते में ही अगला ऑर्डर असाइन किया जा सकता है, जिससे राइडर को हब पर रुकना नहीं पड़ता।
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB: Rider QR Cash Collection & Vault Handover */}
      {activeTab === 'qr_cash' && (
        <div className="space-y-6">
          {/* TOP SUMMARY & VAULT HANDOVER CARD */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 text-white rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>राइडर QR कैश कलेक्शन & कैशियर हैंडओवर कंसोल</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                  सुपरवाइज़र दैनिक कैश बैग (Daily Cash In-Hand)
                </h2>
                <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                  राइडर का QR कोड स्कैन करें, प्राप्त नकदी दर्ज करें। यदि राइडर के पास खुला नहीं है (उदा. ₹1000 में से ₹990 दिया), तो शेष ₹10 राइडर के ऐप में बकाया रहेगा और ₹990 आपके बैग में सुरक्षित जमा होगा।
                </p>
              </div>

              {/* Cash Bag Gauge & Vault Deposit */}
              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/10 min-w-[300px] space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Banknote className="w-4 h-4 text-emerald-400" />
                    <span>बैग में उपलब्ध कुल नकदी:</span>
                  </span>
                  <span className="font-mono text-emerald-300 font-bold">{effectiveBranch} Hub</span>
                </div>
                <div className="text-3xl font-black font-mono text-amber-300">
                  ₹{supervisorCashBalance.toFixed(2)}
                </div>

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <input
                    type="text"
                    placeholder="बैंक चालान सं. (उदा. CHALLAN-SBI-102)"
                    value={vaultChallanInput}
                    onChange={(e) => setVaultChallanInput(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-black/30 border border-white/20 text-xs text-white placeholder-slate-400 font-mono focus:outline-none focus:ring-1 focus:ring-amber-400"
                  />
                  <button
                    type="button"
                    onClick={handleVaultHandover}
                    disabled={supervisorCashBalance <= 0}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center justify-center gap-2"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>शाखा तिजोरी / बैंक चालान में जमा करें</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* MAIN INTERACTIVE QR SCANNER & COLLECTION SECTION */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT: Rider Selection & Camera Scanner Simulation */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-amber-600" />
                  <h3 className="font-extrabold text-slate-900 text-base">राइडर QR कोड स्कैनर</h3>
                </div>
                <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                  Dashly Rider Scan
                </span>
              </div>

              {/* Rider Search */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="राइडर नाम या ID से खोजें..."
                  value={riderSearchQuery}
                  onChange={(e) => setRiderSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              {/* Riders Fleet List for Quick Selection */}
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {branchRiders
                  .filter((r) => {
                    if (!riderSearchQuery.trim()) return true;
                    const q = riderSearchQuery.toLowerCase();
                    return r.name.toLowerCase().includes(q) || r.userId.toLowerCase().includes(q);
                  })
                  .map((rider) => {
                    const isSelected = selectedRiderForCash?.userId === rider.userId;
                    return (
                      <div
                        key={rider.userId}
                        onClick={() => handleOpenCashCollection(rider)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'bg-amber-50/80 border-amber-400 shadow-sm ring-2 ring-amber-400/20'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 p-1 flex items-center justify-center">
                            <img
                              src="/public/assets/aistudio/WhatsApp_Image_2026-11-08_at_4.42.44_PM_f9264fec.jpeg"
                              alt="QR"
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div>
                            <div className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                              <span>{rider.name}</span>
                              <span className="font-mono text-[10px] text-slate-500">({rider.userId})</span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              फोन: <span className="font-mono">{rider.phone}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-[10px] font-bold text-slate-500 uppercase">देय COD कैश</div>
                          <div
                            className={`font-mono font-black text-sm ${
                              rider.currentCodCashInHand > 0 ? 'text-rose-600' : 'text-emerald-600'
                            }`}
                          >
                            ₹{rider.currentCodCashInHand.toFixed(2)}
                          </div>
                          <span className="text-[10px] text-amber-700 font-bold underline mt-0.5 block">
                            {isSelected ? 'चयनित ✓' : 'स्कैन करें →'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* RIGHT: Settlement Calculator & Partial Cash Acceptance Form */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-5 shadow-xs">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">कैश रसीद व आंशिक सेटलमेंट (Settlement Engine)</h3>
                  <p className="text-xs text-slate-500">
                    राइडर से प्राप्त नकद दर्ज करें। शेष राशि राइडर के खाते में स्वतः बकाया रहेगी।
                  </p>
                </div>
                {selectedRiderForCash && (
                  <button
                    type="button"
                    onClick={() => setSelectedRiderForCash(null)}
                    className="text-xs text-slate-400 hover:text-slate-600"
                  >
                    हटाएं (Clear)
                  </button>
                )}
              </div>

              {selectedRiderForCash ? (
                <form onSubmit={handleSettleQrCash} className="space-y-4">
                  {/* Selected Rider Banner */}
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">राइडर विवरण</span>
                      <div className="text-base font-extrabold text-slate-900 mt-0.5">{selectedRiderForCash.name}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        ID: {selectedRiderForCash.userId} · Hub: {selectedRiderForCash.branchId}
                      </div>
                    </div>

                    <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-2 text-right">
                      <span className="text-[10px] font-bold text-rose-800 uppercase">हाथ में कुल देय राशि (Total Due)</span>
                      <div className="text-xl font-black font-mono text-rose-600">
                        ₹{selectedRiderForCash.currentCodCashInHand.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Input Received Amount */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700">
                      सुपरवाइज़र को प्राप्त नकदी (Received Cash Amount) ₹:
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-2.5 text-lg font-black font-mono text-slate-400">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        max={selectedRiderForCash.currentCodCashInHand}
                        required
                        value={receivedCashInput}
                        onChange={(e) => setReceivedCashInput(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 border-2 border-amber-300 rounded-2xl text-xl font-black font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-amber-50/30"
                        placeholder="उदा. 990"
                      />
                    </div>

                    {/* Quick Preset Buttons for Partial Settlement (like ₹1000 - ₹990 = ₹10 remaining) */}
                    <div className="flex flex-wrap gap-2 pt-1 text-xs">
                      <button
                        type="button"
                        onClick={() => setReceivedCashInput(selectedRiderForCash.currentCodCashInHand.toString())}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold font-mono transition-colors"
                      >
                        पूरा ₹{selectedRiderForCash.currentCodCashInHand}
                      </button>
                      {selectedRiderForCash.currentCodCashInHand >= 10 && (
                        <button
                          type="button"
                          onClick={() =>
                            setReceivedCashInput((selectedRiderForCash.currentCodCashInHand - 10).toString())
                          }
                          className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-xl font-bold font-mono transition-colors"
                        >
                          ₹{selectedRiderForCash.currentCodCashInHand - 10} (₹10 खुला छोड़ा)
                        </button>
                      )}
                      {selectedRiderForCash.currentCodCashInHand >= 20 && (
                        <button
                          type="button"
                          onClick={() =>
                            setReceivedCashInput((selectedRiderForCash.currentCodCashInHand - 20).toString())
                          }
                          className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-xl font-bold font-mono transition-colors"
                        >
                          ₹{selectedRiderForCash.currentCodCashInHand - 20} (₹20 खुला छोड़ा)
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live Calculation Card */}
                  {parseFloat(receivedCashInput) > 0 && (
                    <div className="bg-emerald-50/70 border-2 border-emerald-300 rounded-2xl p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-emerald-950 flex items-center gap-1.5">
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                          <span>लाइव सेटलमेंट हिसाब (Real-time Calculation):</span>
                        </span>
                        <span className="text-emerald-800 font-mono text-[11px]">Gadhi Court Audited</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="bg-white p-2.5 rounded-xl border border-emerald-200">
                          <span className="text-[10px] text-slate-500 uppercase font-bold block">
                            सुपरवाइज़र को प्राप्त (Received)
                          </span>
                          <span className="text-lg font-black font-mono text-emerald-700">
                            ₹{parseFloat(receivedCashInput || '0').toFixed(2)}
                          </span>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-amber-200">
                          <span className="text-[10px] text-slate-500 uppercase font-bold block">
                            राइडर के पास शेष (Rider Balance)
                          </span>
                          <span className="text-lg font-black font-mono text-amber-600">
                            ₹{Math.max(
                              0,
                              selectedRiderForCash.currentCodCashInHand - parseFloat(receivedCashInput || '0')
                            ).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <p className="text-[11px] text-emerald-900 font-medium">
                        ✓ यह शेष राशि राइडर के मोबाइल ऐप में बकाया दिखाई देगी तथा सुपरवाइजर व पूरे सिस्टम में तत्काल रिसीव अपडेट होगी।
                      </p>
                    </div>
                  )}

                  {/* Note */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      रसीद टिप्पणी (Optional Note / Reason):
                    </label>
                    <input
                      type="text"
                      placeholder="उदा. खुले पैसे न होने के कारण ₹10 शेष छोड़ा गया।"
                      value={cashNoteInput}
                      onChange={(e) => setCashNoteInput(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-2"
                  >
                    <Receipt className="w-4 h-4 text-amber-400" />
                    <span>कैश स्वीकार करें & डिजिटल बैंक वाउचर जारी करें</span>
                  </button>
                </form>
              ) : (
                <div className="p-12 text-center text-slate-400 space-y-3">
                  <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                    <QrCode className="w-8 h-8" />
                  </div>
                  <h4 className="font-bold text-slate-700 text-sm">कोई राइडर चयनित नहीं है</h4>
                  <p className="text-xs max-w-sm mx-auto">
                    कृपया बाएँ पैनल से राइडर का QR कोड स्कैन करें या सूची में से राइडर पर क्लिक करें ताकि नकदी दर्ज की जा सके।
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* TODAY'S SUPERVISOR CASH COLLECTION REGISTER (LOG) */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  <span>दैनिक QR कैश कलेक्शन रजिस्टर (Daily Collection Register)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  सुपरवाइज़र द्वारा प्राप्त प्रत्येक आंशिक एवं पूर्ण नकदी का डिजिटल ऑडिट रिकॉर्ड
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-xl">
                कुल प्रविष्टियां: {branchSupervisorRecords.length}
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
                  <tr>
                    <th className="py-3 px-4">रसीद सं.</th>
                    <th className="py-3 px-4">राइडर</th>
                    <th className="py-3 px-4">कुल देय (Due)</th>
                    <th className="py-3 px-4">प्राप्त राशि (Received)</th>
                    <th className="py-3 px-4">राइडर शेष (Balance)</th>
                    <th className="py-3 px-4">बैंक वाउचर UTR</th>
                    <th className="py-3 px-4">स्थिति</th>
                    <th className="py-3 px-4">समय</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {branchSupervisorRecords.map((rec) => {
                    const riderObj = users.find((u) => u.userId === rec.riderId);
                    return (
                      <tr key={rec.recordId} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">{rec.recordId}</td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-900">{riderObj?.name || rec.riderId}</span>
                          <span className="text-[10px] text-slate-400 block font-mono">{rec.riderId}</span>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">₹{rec.totalDueAmount.toFixed(2)}</td>
                        <td className="py-3 px-4 font-mono font-black text-emerald-700 text-sm">
                          ₹{rec.receivedAmount.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-amber-600">
                          ₹{rec.remainingRiderBalance.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 font-mono text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded text-[10px]">
                          {rec.voucherUtr}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              rec.status === 'IN_SUPERVISOR_BAG'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {rec.status === 'IN_SUPERVISOR_BAG' ? 'बैग में उपलब्ध' : 'तिजोरी में जमा'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-400 font-mono text-[10px] whitespace-nowrap">
                          {new Date(rec.timestamp).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Change Password */}
      {activeTab === 'password' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-lg space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-teal-600" />
              <span>सुपरवाइजर पासवर्ड बदलें (Change Supervisor Password)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              आप जब चाहें अपना व्यक्तिगत पासवर्ड सुरक्षित रूप से बदल सकते हैं।
            </p>
          </div>

          {passwordError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-900 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          {passwordSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                नया पासवर्ड (New Password)
              </label>
              <input
                type="password"
                required
                placeholder="नया पासवर्ड दर्ज करें (कम से कम 4 अक्षर)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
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
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-xl transition-colors shadow-2xs"
            >
              पासवर्ड अपडेट करें (Save New Password)
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: Inter-Hub Transfers Management */}
      {activeTab === 'inter_hub' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-indigo-600" />
                  <span>इंटर-हब वेयरहाउस ट्रांसफर प्रबंधन ({effectiveBranch} शाखा हब)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  जब किसी ग्राहक के जिले में स्थानीय स्टॉक नहीं होता, तो सिस्टम 7-दिन सुनिश्चित डिलीवरी के तहत स्वतः अन्य हब से स्टॉक रिलीज का आदेश भेजता है।
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="bg-amber-100 text-amber-950 font-bold px-2.5 py-1 rounded-lg">
                  रिलीज लंबित: {outboundTransfers.filter((t) => t.status === 'PendingRelease').length}
                </span>
                <span className="bg-indigo-100 text-indigo-950 font-bold px-2.5 py-1 rounded-lg">
                  आवक इनवार्ड: {inboundTransfers.filter((t) => t.status === 'InTransit').length}
                </span>
              </div>
            </div>
          </div>

          {/* Section A: Outbound (सामान इस हब से रिलीज करें) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <span>आउटबाउंड डिस्पैच ({effectiveBranch} से अन्य हब को भेजने वाले पार्सल)</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  दूसरे जिले के ग्राहकों के ऑर्डर पूरा करने के लिए यहाँ से सामान रिलीज कर वैन में लोड करें।
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-500">
                कुल: {outboundTransfers.length}
              </span>
            </div>

            {outboundTransfers.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                इस समय इस हब से किसी अन्य शाखा को कोई ट्रांसफर लंबित नहीं है।
              </div>
            ) : (
              <div className="space-y-3">
                {outboundTransfers.map((t) => (
                  <div
                    key={t.transferId}
                    className="p-4 rounded-xl border border-slate-200/90 bg-slate-50/50 hover:bg-slate-50 transition-colors space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-slate-900 bg-white border border-slate-200 px-2 py-0.5 rounded">
                          {t.transferId}
                        </span>
                        <span className="text-slate-500 font-mono">
                          ऑर्डर #{t.orderId}
                        </span>
                        <span className="bg-indigo-100 text-indigo-950 font-bold px-2 py-0.5 rounded text-[11px]">
                          गंतव्य: {t.destinationBranchId} हब
                        </span>
                      </div>

                      <div>
                        {t.status === 'PendingRelease' && (
                          <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-md text-[11px]">
                            <Clock className="w-3.5 h-3.5" />
                            <span>रिलीज लंबित (Pending Release)</span>
                          </span>
                        )}
                        {t.status === 'InTransit' && (
                          <span className="inline-flex items-center gap-1 font-bold text-blue-700 bg-blue-100 px-2.5 py-1 rounded-md text-[11px]">
                            <Truck className="w-3.5 h-3.5" />
                            <span>रास्ते में (In Transit वैन)</span>
                          </span>
                        )}
                        {t.status === 'ReceivedAtHub' && (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-md text-[11px]">
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>गंतव्य हब द्वारा प्राप्त (Received)</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Items table */}
                    <div className="bg-white rounded-lg p-2.5 border border-slate-200/80 text-xs space-y-1.5">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        भेजे जाने वाले उत्पाद:
                      </div>
                      {t.items.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between font-medium text-slate-700">
                          <span>{it.name || it.productName || 'सामान'}</span>
                          <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                            मात्रा: {it.quantity} इकाई
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-[11px] text-slate-400">
                        निर्मित समय: {new Date(t.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </span>

                      {t.status === 'PendingRelease' && (
                        <button
                          type="button"
                          onClick={() => handleReleaseTransfer(t.transferId)}
                          className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5 active:scale-95"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>सामान रिलीज करें व वैन में लोड करें</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section B: Inbound (अन्य हब से यहाँ आने वाले सामान) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
                  <span>इनबाउंड आवक (अन्य हब से {effectiveBranch} शाखा में आने वाले पार्सल)</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  वैन आते ही सामान को हब पर इनवार्ड स्कैन करें। इसके बाद यह स्थानीय डिलीवरी राइडर को आवंटित हो जाएगा।
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-500">
                कुल: {inboundTransfers.length}
              </span>
            </div>

            {inboundTransfers.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                अन्य किसी शाखा से इस हब पर कोई आवक लंबित नहीं है।
              </div>
            ) : (
              <div className="space-y-3">
                {inboundTransfers.map((t) => (
                  <div
                    key={t.transferId}
                    className="p-4 rounded-xl border border-slate-200/90 bg-slate-50/50 hover:bg-slate-50 transition-colors space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-slate-900 bg-white border border-slate-200 px-2 py-0.5 rounded">
                          {t.transferId}
                        </span>
                        <span className="text-slate-500 font-mono">
                          ऑर्डर #{t.orderId}
                        </span>
                        <span className="bg-amber-100 text-amber-950 font-bold px-2 py-0.5 rounded text-[11px]">
                          स्रोत: {t.sourceBranchId} हब
                        </span>
                      </div>

                      <div>
                        {t.status === 'PendingRelease' && (
                          <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-md text-[11px]">
                            <Clock className="w-3.5 h-3.5" />
                            <span>स्रोत शाखा से रिलीज की प्रतीक्षा में</span>
                          </span>
                        )}
                        {t.status === 'InTransit' && (
                          <span className="inline-flex items-center gap-1 font-bold text-blue-700 bg-blue-100 px-2.5 py-1 rounded-md text-[11px]">
                            <Truck className="w-3.5 h-3.5" />
                            <span>वैन रास्ते में है (In Transit)</span>
                          </span>
                        )}
                        {t.status === 'ReceivedAtHub' && (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-md text-[11px]">
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>इनवार्ड स्कैन पूर्ण · राइडर डिलीवरी हेतु तैयार</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Items table */}
                    <div className="bg-white rounded-lg p-2.5 border border-slate-200/80 text-xs space-y-1.5">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        आने वाले उत्पाद:
                      </div>
                      {t.items.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between font-medium text-slate-700">
                          <span>{it.name || it.productName || 'सामान'}</span>
                          <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                            मात्रा: {it.quantity} इकाई
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-[11px] text-slate-400">
                        निर्मित समय: {new Date(t.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </span>

                      {t.status === 'InTransit' && (
                        <button
                          type="button"
                          onClick={() => handleReceiveTransfer(t.transferId)}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5 active:scale-95"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>हब पर प्राप्त करें व इनवार्ड स्कैन करें</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: Return Parcel Inward & Automatic Stock Restock (Point 3) */}
      {activeTab === 'returns' && (
        <div className="space-y-6">
          {/* 24x7 Auto Route-Return Radar & 7-Day SLA Priority Dispatch + Self-Return Backup */}
          <ReturnRadarSlaPanel selectedBranchId={selectedBranchId} />

          {/* Header Card */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4" />
                  <span>पॉइंट 3: रिटर्न पार्सल इनवर्ड व इन्वेंट्री ऑटो-स्टॉक</span>
                </span>
                <h3 className="text-xl font-black text-slate-900 mt-1">
                  रिटर्न पार्सल बारकोड स्कैन व स्टॉक बहाली (+1 Restock)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  सुपरवाइज़र द्वारा बारकोड स्कैन करते ही सामान स्वतः वेयरहाउस स्टॉक में +1 दर्ज हो जाता है और ग्राहक को पावती व्हाट्सएप संदेश भेजा जाता है।
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-xl font-bold text-xs flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
                  <span>हब इनवर्ड लंबित: {pendingInwardReturns.length} पार्सल</span>
                </span>
                <span className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl font-bold text-xs flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>स्टॉक में दर्ज: {restockedReturns.length} पार्सल</span>
                </span>
              </div>
            </div>

            {/* LIVE BARCODE SCANNER BOX */}
            <div className="p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl text-white space-y-3 border border-indigo-500/30">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-indigo-300 flex items-center gap-2">
                  <Barcode className="w-4 h-4 text-amber-400" />
                  <span>हैंडहेल्ड लेज़र बारकोड गन / मैन्युअल स्कैनर इनपुट</span>
                </span>
                <span className="text-[10px] font-mono text-emerald-300 bg-emerald-900/60 border border-emerald-500/40 px-2.5 py-0.5 rounded-full">
                  ⚡ 1-Sec Instant Restock
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSupervisorReturnScan(returnBarcodeScanInput);
                }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={returnBarcodeScanInput}
                    onChange={(e) => setReturnBarcodeScanInput(e.target.value)}
                    placeholder="रिटर्न पार्सल का बारकोड स्कैन करें या डालें (उदा. BC-115 या RET-2026-001)..."
                    className="w-full pl-10 pr-4 py-3 bg-black/50 border border-indigo-400/50 rounded-xl text-white placeholder-slate-400 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-xl shadow-md shadow-indigo-600/30 flex items-center justify-center gap-2 shrink-0 transition-all cursor-pointer"
                >
                  <PackageCheck className="w-4 h-4 text-amber-300" />
                  <span>बारकोड स्कैन करें व स्टॉक में लें (+1 Restock)</span>
                </button>
              </form>

              {/* Quick Simulator Buttons for Pending Return Barcodes */}
              {pendingInwardReturns.length > 0 && (
                <div className="flex items-center gap-2 pt-2 border-t border-indigo-800/60 text-[11px] flex-wrap">
                  <span className="text-slate-400">तुरंत टेस्ट हेतु बारकोड पर क्लिक करें:</span>
                  {pendingInwardReturns.map((ret) => (
                    <button
                      key={ret.returnId}
                      type="button"
                      onClick={() => handleSupervisorReturnScan(ret.itemBarcode)}
                      className="px-2.5 py-1 bg-white/10 hover:bg-white/20 border border-indigo-400/40 rounded-lg font-mono text-amber-300 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>📷 {ret.itemBarcode}</span>
                      <span className="text-[10px] text-slate-300 font-sans">({ret.customerName.split(' ')[0]})</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Restock Success Feedback Card */}
            {restockNotification && (
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in zoom-in-95 duration-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <CheckCircle className="w-6 h-6" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-emerald-900">
                        🎉 बारकोड [{restockNotification.itemBarcode}] सफलतापूर्वक स्कैन व स्टॉक में दर्ज!
                      </span>
                      <span className="px-2 py-0.5 bg-emerald-200 text-emerald-900 text-[10px] font-bold rounded-full">
                        +1 Piece Restocked
                      </span>
                    </div>
                    <p className="text-xs text-emerald-800">
                      सामान: <strong>{restockNotification.itemName}</strong> · इन्वेंट्री में कुल स्टॉक: <strong>{restockNotification.newStock} पीस</strong>
                    </p>
                    <p className="text-[11px] text-emerald-700">
                      ✓ ग्राहक को ऑटोमैटिक व्हाट्सएप पावती संदेश भेजा गया।
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRestockNotification(null)}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl self-end sm:self-center cursor-pointer"
                >
                  ठीक है
                </button>
              </div>
            )}
          </div>

          {/* TWO LISTS: PENDING INWARD vs COMPLETED RESTOCKS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT: PENDING INWARD AT HUB */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-indigo-700" />
                  <h4 className="font-extrabold text-slate-900 text-sm">
                    हब में जमा होने वाले रिटर्न पार्सल ({pendingInwardReturns.length})
                  </h4>
                </div>
                <span className="text-[11px] font-bold text-slate-500">
                  सुपरवाइजर बारकोड स्कैन प्रतीक्षा
                </span>
              </div>

              {pendingInwardReturns.length === 0 ? (
                <div className="text-center py-10 text-slate-400 space-y-2">
                  <PackageCheck className="w-10 h-10 mx-auto text-slate-300" />
                  <p className="text-xs font-medium">शाखा में कोई भी रिटर्न पार्सल इनवर्ड हेतु लंबित नहीं है।</p>
                  <p className="text-[11px] text-slate-400">जैसे ही राइडर फील्ड से पार्सल पिकअप करेगा, वह यहाँ आ जाएगा।</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingInwardReturns.map((ret) => {
                    const retCluster = storeState.routeClusters.find((c) => c.clusterId === ret.clusterId);
                    const tripOrderCount = retCluster ? retCluster.orderIds.length : 1;
                    const dynamicLetter = tripOrderCount === 1 ? 'B' : tripOrderCount === 2 ? 'C' : 'D';
                    const assignedRiderObj = users.find((u) => u.userId === ret.assignedRiderId);

                    return (
                      <div
                        key={ret.returnId}
                        className="p-4 bg-indigo-50/40 border border-indigo-200/80 rounded-2xl space-y-3 transition-all hover:border-indigo-300"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 bg-indigo-600 text-white font-black text-xs rounded-lg shadow-2xs">
                              रिटर्न पार्सल {dynamicLetter}
                            </span>
                            <span className="font-mono font-bold text-xs text-slate-900">
                              {ret.returnId}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              (मूल: {ret.originalOrderId})
                            </span>
                          </div>
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-900 text-[10px] font-bold rounded-full">
                            रास्ते से हब लाया गया
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                              सामान व बारकोड:
                            </span>
                            <div className="font-extrabold text-slate-900 text-sm mt-0.5">
                              {ret.itemName}
                            </div>
                            <div className="font-mono font-black text-indigo-700 text-xs mt-0.5 flex items-center gap-1.5">
                              <Barcode className="w-3.5 h-3.5" />
                              <span>बारकोड: {ret.itemBarcode}</span>
                            </div>
                            <div className="text-[11px] text-rose-700 font-medium mt-1">
                              कारण: {ret.reason}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div>
                              <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                                ग्राहक विवरण:
                              </span>
                              <div className="font-bold text-slate-800">
                                {ret.customerName} ({ret.customerPhone})
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {ret.customerAddress}
                              </div>
                            </div>
                            <div className="pt-1">
                              <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                                पिकअप राइडर:
                              </span>
                              <div className="text-slate-800 font-medium text-[11px]">
                                {assignedRiderObj?.name || ret.assignedRiderId} (TVS Jupiter Express RJ-03-SB-4492)
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-indigo-100 flex flex-wrap items-center justify-between gap-3">
                          <span className="text-[11px] text-indigo-800 font-medium">
                            स्कैन करते ही इन्वेंट्री में +1 पीस स्वतः बढ़ जाएगा।
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSupervisorReturnScan(ret.itemBarcode)}
                            className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-black text-xs rounded-xl flex items-center gap-1.5 shadow-sm shadow-indigo-700/20 cursor-pointer"
                          >
                            <PackageCheck className="w-4 h-4 text-amber-300" />
                            <span>बारकोड स्कैन करें व तुरंत स्टॉक में लें (+1 Restock)</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT: COMPLETED / RESTOCKED IN INVENTORY */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <h4 className="font-extrabold text-slate-900 text-sm">
                    स्टॉक में दर्ज रिटर्न ({restockedReturns.length})
                  </h4>
                </div>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full">
                  इन्वेंट्री में वापसी
                </span>
              </div>

              {restockedReturns.length === 0 ? (
                <div className="text-center py-10 text-slate-400 space-y-2">
                  <CheckCircle className="w-10 h-10 mx-auto text-slate-300" />
                  <p className="text-xs font-medium">अब तक कोई पार्सल स्टॉक में जमा नहीं हुआ है।</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {restockedReturns.map((ret) => (
                    <div
                      key={ret.returnId}
                      className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-slate-900">{ret.returnId}</span>
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-900 font-bold text-[10px] rounded-full flex items-center gap-1">
                          <CheckCircle className="w-3 h-3 text-emerald-700" />
                          <span>स्टॉक में दर्ज (+1)</span>
                        </span>
                      </div>
                      <div className="font-black text-slate-900">{ret.itemName}</div>
                      <div className="flex items-center justify-between text-slate-500 font-mono text-[11px]">
                        <span>बारकोड: {ret.itemBarcode}</span>
                        <span>मूल ऑर्डर: {ret.originalOrderId}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-200">
                        <span>ग्राहक: {ret.customerName}</span>
                        <span className="text-emerald-700 font-bold">हब: {ret.branchId}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: Cash Settlement Digital Receipt with Bank UTR */}
      {settlementReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    डिजिटल कैश कलेक्शन रसीद (Cash Voucher)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    पारदर्शिता और बैंक-ऑडिट सत्यापित पावती
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettlementReceipt(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Receipt Body */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 font-mono text-xs">
              <div className="flex justify-between items-center text-slate-500 pb-2 border-b border-dashed border-slate-300">
                <span>रसीद आईडी / समय:</span>
                <span className="font-bold text-slate-800">
                  {settlementReceipt.recordId} · {new Date(settlementReceipt.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">राइडर आईडी व नाम:</span>
                  <span className="font-bold text-slate-900 font-sans">
                    {users.find((u) => u.userId === settlementReceipt.riderId)?.name || settlementReceipt.riderId} ({settlementReceipt.riderId})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">सुपरवाइज़र:</span>
                  <span className="font-bold text-slate-900">{settlementReceipt.supervisorUserId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">शाखा:</span>
                  <span className="font-bold text-slate-900">{settlementReceipt.branchId}</span>
                </div>
              </div>

              <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                <div className="flex justify-between text-slate-600">
                  <span>हैंडओवर पूर्व कुल देय (Due):</span>
                  <span>₹{settlementReceipt.totalDueAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-emerald-700 font-bold text-sm">
                  <span>सुपरवाइज़र द्वारा प्राप्त राशि:</span>
                  <span>₹{settlementReceipt.receivedAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-amber-600 font-bold border-t border-slate-100 pt-1.5">
                  <span>राइडर ऐप में बकाया शेष राशि:</span>
                  <span>₹{settlementReceipt.remainingRiderBalance.toFixed(2)}</span>
                </div>
              </div>

              <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-950 space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>इम्यूटेबल बैंक UTR वाउचर</span>
                </div>
                <div className="font-mono font-bold text-xs text-emerald-900 break-all select-all">
                  {settlementReceipt.voucherUtr}
                </div>
                <p className="text-[10px] text-emerald-700 font-sans">
                  यह राशि सुपरवाइज़र के भौतिक कैश बैग में जमा हो चुकी है और डबल-एंट्री लेजर में लॉक है।
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.print();
                  }
                }}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span>प्रिंट वाउचर</span>
              </button>
              <button
                type="button"
                onClick={() => setSettlementReceipt(null)}
                className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
              >
                पुष्टि व बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Vault Handover Success Confirmation */}
      {vaultSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-8 h-8" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-black text-slate-900">
                तिजोरी / बैंक चालान हैंडओवर पूर्ण!
              </h3>
              <p className="text-xs text-slate-500">
                सुपरवाइज़र बैग का समस्त कैश मुख्य तिजोरी/बैंक चालान में जमा कर दिया गया है।
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 font-mono text-xs space-y-2">
              <div className="flex justify-between items-center text-slate-600">
                <span>जमा कुल राशि:</span>
                <span className="font-black text-emerald-700 text-base font-mono">
                  ₹{vaultSuccess.amount.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-200">
                <span>बैंक चालान UTR:</span>
                <span className="font-bold text-emerald-900 text-[11px] break-all select-all">
                  {vaultSuccess.challanUtr}
                </span>
              </div>
              <div className="p-2 bg-white rounded-xl border border-slate-200 text-[11px] text-slate-500 font-sans">
                ✓ सुपरवाइज़र का चालू कैश बैग बैलेंस अब ₹0.00 है।<br />
                ✓ केंद्रीय कैशियर/बैंक रिपोर्ट में इस UTR के तहत क्रेडिट दर्ज हो गया है।
              </div>
            </div>

            <button
              type="button"
              onClick={() => setVaultSuccess(null)}
              className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-xs"
            >
              ठीक है (Done)
            </button>
          </div>
        </div>
      )}

      {/* MODAL 3: Add New Rider Form */}
      {showAddRiderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center font-bold">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    नया डिलीवरी बॉय (राइडर) जोड़ें
                  </h3>
                  <p className="text-[11px] text-slate-400">{effectiveBranch} शाखा फ्लीट</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddRiderModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddNewRider} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  राइडर का पूरा नाम (Full Name) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="उदा. राहुल शर्मा (Rahul Sharma)"
                  value={newRiderName}
                  onChange={(e) => setNewRiderName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  मोबाइल नंबर (Mobile / WhatsApp Number) *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="उदा. +91-98290-12345"
                  value={newRiderPhone}
                  onChange={(e) => setNewRiderPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  स्कूटर/बाइक नंबर (Vehicle Number - Optional)
                </label>
                <input
                  type="text"
                  placeholder="उदा. RJ-03-SB-4521"
                  value={newRiderVehicle}
                  onChange={(e) => setNewRiderVehicle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-600 focus:outline-none font-mono"
                />
              </div>

              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-[11px] text-teal-950 space-y-1">
                <div className="font-bold">✓ ऑटोमैटिक सेटअप:</div>
                <p>
                  जैसे ही आप सबमिट करेंगे, इसका अद्वितीय राइडर आईडी, पासवर्ड, और डैशली एक्सप्रेस QR कोड स्वतः तैयार हो जाएगा।
                </p>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddRiderModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-xl shadow-xs"
                >
                  राइडर सेव करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Add Warehouse / Ground Worker (Packing Boy, Guard, Picker, Loader, Custom Role) */}
      {showAddWorkerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    नया वेयरहाउस / ग्राउंड स्टाफ जोड़ें
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {effectiveBranch} शाखा · पैकिंग बॉय, गार्ड, पिकर, हेल्पर या कस्टम पद
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddWorkerModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddBranchWorker} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  पूरा नाम (Full Name) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="उदा. प्रदीप मीणा"
                  value={newWorkerName}
                  onChange={(e) => setNewWorkerName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  पद / कार्य चुनें (Staff Role) *
                </label>
                <select
                  value={newWorkerRole}
                  onChange={(e) => setNewWorkerRole(e.target.value as Exclude<StaffRole, 'MasterAdmin'>)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none cursor-pointer"
                >
                  {STAFF_ROLE_OPTIONS.filter((r) => r.supervisorCanAdd).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.emoji} {opt.labelHi}
                    </option>
                  ))}
                </select>
              </div>

              {newWorkerRole === 'Custom' && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                  <label className="block font-bold text-amber-950 mb-1">
                    ✏️ नया कस्टम पद / कार्य का नाम लिखें *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="उदा. नाइट चौकीदार, कूलिंग चेकर..."
                    value={newWorkerCustomRole}
                    onChange={(e) => setNewWorkerCustomRole(e.target.value)}
                    className="w-full px-3 py-2 border border-amber-300 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  मोबाइल नंबर (Mobile Number) *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="उदा. +91-98290-54321"
                  value={newWorkerPhone}
                  onChange={(e) => setNewWorkerPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ड्यूटी शिफ्ट (Duty Shift)
                </label>
                <select
                  value={newWorkerShift}
                  onChange={(e) => setNewWorkerShift(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none cursor-pointer"
                >
                  <option value="08:00 AM - 08:00 PM (Day)">☀️ सुबह शिफ्ट (08:00 AM - 08:00 PM)</option>
                  <option value="08:00 PM - 08:00 AM (Night)">🌙 नाइट शिफ्ट (08:00 PM - 08:00 AM)</option>
                  <option value="09:00 AM - 06:00 PM (Office)">🏢 ऑफिस समय (09:00 AM - 06:00 PM)</option>
                  <option value="Flexible / On-Call">🕒 फ्लेक्सिबल / आवश्यकता अनुसार</option>
                </select>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-950">
                ✓ यह स्टाफ <strong>{effectiveBranch}</strong> शाखा में दर्ज होगा और मास्टर एडमिन पोर्टल में भी तुरंत दिखाई देगा।
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddWorkerModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl shadow-xs"
                >
                  स्टाफ सेव करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Warehouse Supervisor Duty Check-In QR Terminal Modal */}
      <SupervisorDutyTerminalModal
        isOpen={showDutyTerminalModal}
        onClose={() => setShowDutyTerminalModal(false)}
        branchId={effectiveBranch}
        currentStaffUser={currentStaffUser}
      />

      {/* Printable Wall QR Poster for Rider App Download */}
      <RiderAppWallPosterModal
        isOpen={showRiderWallPosterModal}
        onClose={() => setShowRiderWallPosterModal(false)}
        branchId={effectiveBranch}
      />
    </div>
  );
};
