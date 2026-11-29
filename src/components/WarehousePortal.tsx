import React, { useState } from 'react';
import {
  Boxes,
  Barcode,
  Package,
  Layers,
  RotateCcw,
  PackageCheck,
  PackagePlus,
  Search,
  CheckCircle,
  AlertTriangle,
  Clock,
  Truck,
  Plus,
  Minus,
  KeyRound,
  ShieldCheck,
  Sparkles,
  QrCode,
  Printer,
  X,
  RefreshCw,
  SlidersHorizontal,
  ScanLine,
  FileText,
  Receipt,
  Building2,
  CreditCard,
  Volume2,
  UserCheck,
  History,
  ArrowUpRight,
  Monitor,
  Wallet,
  Store as StoreIcon,
  XCircle,
  Camera,
} from 'lucide-react';
import {
  User,
  Order,
  Product,
  ProductCategory,
  StaffUser,
  ReturnPickupOrder,
  SupplierBuyerAccount,
  ProcurementInvoice,
  ProcurementInwardItem,
  SelfReturnRequest,
  VendorReturnHandover,
} from '../types';
import { MallStore, BRANCHES } from '../services/store';
import { WarehousePackingStation } from './WarehousePackingStation';
import { TableBDispatchKiosk } from './TableBDispatchKiosk';
import { ProductBarcodeStickerModal } from './ProductBarcodeStickerModal';
import {
  DashlyWarehouseStockRegister,
  isDashlyOwnWarehouseProduct,
} from './DashlyWarehouseStockRegister';
import { WarehouseStockTransferPanel } from './WarehouseStockTransferPanel';
import { WarehouseAttendanceKiosk } from './WarehouseAttendanceKiosk';
import { extractProductShortNumber } from '../utils/code128Barcode';
import { useLanguage } from '../services/languageContext';

interface WarehousePortalProps {
  users: User[];
  products: Product[];
  orders: Order[];
  selectedBranchId: string;
  currentStaffUser: StaffUser | null;
  onViewInvoice?: (order: Order) => void;
  onOpenLoginModal: () => void;
}

export const WarehousePortal: React.FC<WarehousePortalProps> = ({
  users,
  products,
  orders,
  selectedBranchId,
  currentStaffUser,
  onViewInvoice,
  onOpenLoginModal,
}) => {
  const { isHindi } = useLanguage();
  const storeState = MallStore.getState();

  // Scoped strictly to warehouse staff branch or selectedBranchId
  const effectiveBranch =
    currentStaffUser && currentStaffUser.role === 'WarehouseStaff'
      ? currentStaffUser.branchId
      : selectedBranchId;

  const warehouseStaffId = currentStaffUser?.userId || 'WH-BANSWARA';
  const warehouseStaffName = currentStaffUser?.name || `वेयरहाउस इनचार्ज (${effectiveBranch})`;
  const warehouseStaffRole = currentStaffUser?.role || 'WarehouseStaff';

  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<
    'bins' | 'returns' | 'vendor_inward' | 'procurement' | 'inventory' | 'transfers' | 'attendance'
  >('bins');

  // Table-B Kiosk Modal
  const [showTableBKioskModal, setShowTableBKioskModal] = useState(false);

  // Search & Filter state for Inventory
  const [inventorySearch, setInventorySearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [stockStatusFilter, setStockStatusFilter] = useState<'ALL' | 'LOW' | 'OUT'>('ALL');

  // Return Inward state
  const [returnBarcodeScanInput, setReturnBarcodeScanInput] = useState('');
  const [restockNotification, setRestockNotification] = useState<{
    itemName: string;
    itemBarcode: string;
    newStock: number;
    returnId: string;
  } | null>(null);

  // Customer Self-Return Counter Desk State (10 AM - 4 PM | Return Wallet Only)
  const [returnsSubMode, setReturnsSubMode] = useState<
    'self_counter' | 'rider_returns' | 'vendor_return_box'
  >('self_counter');
  const [vrbOtpInputs, setVrbOtpInputs] = useState<Record<string, string>>({});
  const [vrbCollectorInputs, setVrbCollectorInputs] = useState<Record<string, string>>({});
  const [vrbBanner, setVrbBanner] = useState<{ text: string; isError?: boolean } | null>(null);
  const [selfReturnScanInput, setSelfReturnScanInput] = useState('');
  const [selectedSelfReturnId, setSelectedSelfReturnId] = useState<string>('');
  const [qcProductMatched, setQcProductMatched] = useState(false);
  const [qcSealAndTagIntact, setQcSealAndTagIntact] = useState(false);
  const [qcQuantityComplete, setQcQuantityComplete] = useState(false);
  const [selfCustomerPinInput, setSelfCustomerPinInput] = useState('');
  const [selfRejectReasonInput, setSelfRejectReasonInput] = useState('');
  const [showSelfRejectForm, setShowSelfRejectForm] = useState(false);
  const [selfCounterBanner, setSelfCounterBanner] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  // Vendor Inward state
  const [inwardProductId, setInwardProductId] = useState<string>(products[0]?.productId || '');
  const [inwardQuantity, setInwardQuantity] = useState<number>(10);
  const [inwardVendorName, setInwardVendorName] = useState<string>('Local Mewar Supplies');
  const [inwardChallanRef, setInwardChallanRef] = useState<string>('');
  const [inwardFeedback, setInwardFeedback] = useState<string | null>(null);

  // Global feedback message
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Dashly Warehouse Own Product Listing, Branded/Local Barcode & Delivery Fee Control
  const [showDashlyListingModal, setShowDashlyListingModal] = useState(false);
  const [dashlyProdName, setDashlyProdName] = useState('');
  const [dashlyProdPrice, setDashlyProdPrice] = useState<string>('');
  const [dashlyProdStock, setDashlyProdStock] = useState<string>('20');
  const [dashlyProdCategory, setDashlyProdCategory] = useState<ProductCategory>('DailyNeeds');
  const [dashlyDeliveryMode, setDashlyDeliveryMode] = useState<'free' | 'paid'>('free');
  const [dashlyDeliveryFeeInput, setDashlyDeliveryFeeInput] = useState<string>('30');
  const [dashlyBarcodeMode, setDashlyBarcodeMode] = useState<'branded' | 'local'>('local');
  const [dashlyScannedBarcode, setDashlyScannedBarcode] = useState<string>('');
  const [dashlyShelfRack, setDashlyShelfRack] = useState<string>('Rack A-1');
  const [dashlyOpenStickerOnSave, setDashlyOpenStickerOnSave] = useState<boolean>(true);
  const [editingDeliveryProdId, setEditingDeliveryProdId] = useState<string | null>(null);
  const [editingDeliveryFeeValue, setEditingDeliveryFeeValue] = useState<string>('0');
  const [editingRackProdId, setEditingRackProdId] = useState<string | null>(null);
  const [editingRackValue, setEditingRackValue] = useState<string>('');
  const [stickerModalProduct, setStickerModalProduct] = useState<{
    product: Product;
    rackTag: string;
  } | null>(null);

  // Direct Bulk Procurement & Buyer/Supplier Ledger state (Point 1, 2, 3, 4)
  const branchSuppliers = (storeState.suppliers || []).filter(
    (s) => s.branchId === effectiveBranch || s.branchId === 'ALL'
  );
  const branchInvoices = (storeState.procurementInvoices || []).filter(
    (inv) => inv.branchId === effectiveBranch
  );

  const [procurementView, setProcurementView] = useState<'inward' | 'invoices' | 'suppliers'>('inward');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(
    branchSuppliers[0]?.supplierId || 'SUP-BANSWARA-01'
  );
  const [invoiceNumber, setInvoiceNumber] = useState<string>(
    `PUR-${effectiveBranch.substring(0, 3).toUpperCase()}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [invoiceDate, setInvoiceDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [inwardItems, setInwardItems] = useState<ProcurementInwardItem[]>([]);
  const [barcodeGunInput, setBarcodeGunInput] = useState<string>('');
  const [barcodeScanFeedback, setBarcodeScanFeedback] = useState<{
    text: string;
    isSuccess: boolean;
  } | null>(null);

  // Manual item addition within inward batch
  const [manualBarcode, setManualBarcode] = useState<string>('');
  const [manualItemName, setManualItemName] = useState<string>('');
  const [manualCategory, setManualCategory] = useState<string>('Groceries & Staples');
  const [manualPurchasePrice, setManualPurchasePrice] = useState<number>(50);
  const [manualQuantity, setManualQuantity] = useState<number>(10);
  const [manualUnit, setManualUnit] = useState<string>('Pcs');

  // Payment fields
  const [procurementPaidAmount, setProcurementPaidAmount] = useState<number>(0);
  const [procurementPaymentMethod, setProcurementPaymentMethod] = useState<
    'RTGS_NEFT' | 'CHEQUE' | 'CASH' | 'CREDIT_PENDING'
  >('RTGS_NEFT');
  const [procurementBankRef, setProcurementBankRef] = useState<string>('');
  const [procurementNotes, setProcurementNotes] = useState<string>('');

  // Modals for supplier registration and payment
  const [showAddSupplierModal, setShowAddSupplierModal] = useState<boolean>(false);
  const [newSupName, setNewSupName] = useState<string>('');
  const [newSupFirm, setNewSupFirm] = useState<string>('');
  const [newSupPhone, setNewSupPhone] = useState<string>('');
  const [newSupGst, setNewSupGst] = useState<string>('');
  const [newSupAddress, setNewSupAddress] = useState<string>('');

  const [showPayModal, setShowPayModal] = useState<boolean>(false);
  const [payModalSupplier, setPayModalSupplier] = useState<SupplierBuyerAccount | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<'RTGS_NEFT' | 'CHEQUE' | 'CASH'>('RTGS_NEFT');
  const [payRef, setPayRef] = useState<string>('');

  const playLaserBeep = () => {
    return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1400, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1900, ctx.currentTime + 0.07);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch {
      // Audio fallback safe
    }
  };

  const handleBarcodeGunScanSubmit = (scannedCode: string) => {
    const code = scannedCode.trim();
    if (!code) return;

    const currentSupplier = (storeState.suppliers || []).find((s) => s.supplierId === selectedSupplierId);
    const priorItem = currentSupplier?.itemsSupplied?.find(
      (i) => i.barcode === code || i.name.toLowerCase() === code.toLowerCase()
    );

    const matchedProduct = products.find(
      (p) => p.barcode === code || p.productId === code || p.name.toLowerCase().includes(code.toLowerCase())
    );

    const resolvedBarcode = priorItem?.barcode || matchedProduct?.barcode || code;
    const resolvedName = priorItem?.name || matchedProduct?.name || `बारकोड वस्तु (${code})`;
    const resolvedCategory = matchedProduct?.categoryType || 'General';
    const resolvedPrice = priorItem?.lastPurchasePrice || (matchedProduct ? Math.round(matchedProduct.price * 0.75) : 100);
    const resolvedUnit = priorItem?.unit || 'Pcs';

    setInwardItems((prev) => {
      const existingIdx = prev.findIndex(
        (it) => it.barcode === resolvedBarcode || it.name.toLowerCase() === resolvedName.toLowerCase()
      );
      if (existingIdx >= 0) {
        const copy = [...prev];
        const existing = copy[existingIdx];
        const newQty = existing.quantity + 1;
        copy[existingIdx] = {
          ...existing,
          quantity: newQty,
          totalAmount: newQty * existing.purchaseCost,
        };
        return copy;
      } else {
        return [
          ...prev,
          {
            barcode: resolvedBarcode,
            name: resolvedName,
            category: resolvedCategory,
            quantity: 1,
            unit: resolvedUnit,
            purchaseCost: resolvedPrice,
            mrp: Math.round(resolvedPrice * 1.25),
            totalAmount: resolvedPrice * 1,
            previouslySupplied: Boolean(priorItem),
          },
        ];
      }
    });

    playLaserBeep();
    setBarcodeScanFeedback({
      text: `⚡ लेज़र बारकोड स्कैन सफल: "${resolvedName}" (+1 मात्रा जुड़ी, खरीद भाव: ₹${resolvedPrice})`,
      isSuccess: true,
    });
    setBarcodeGunInput('');
  };

  const handleQuickAddSupplierItem = (item: {
    barcode: string;
    name: string;
    lastPurchasePrice: number;
    unit: string;
    defaultCategory?: string;
  }) => {
    setInwardItems((prev) => {
      const existingIdx = prev.findIndex((it) => it.barcode === item.barcode);
      if (existingIdx >= 0) {
        const copy = [...prev];
        const existing = copy[existingIdx];
        const newQty = existing.quantity + 1;
        copy[existingIdx] = {
          ...existing,
          quantity: newQty,
          totalAmount: newQty * existing.purchaseCost,
        };
        return copy;
      }
      return [
        ...prev,
        {
          barcode: item.barcode,
          name: item.name,
          category: item.defaultCategory || 'Groceries & Staples',
          quantity: 10,
          unit: item.unit,
          purchaseCost: item.lastPurchasePrice,
          mrp: Math.round(item.lastPurchasePrice * 1.25),
          totalAmount: item.lastPurchasePrice * 10,
          previouslySupplied: true,
        },
      ];
    });
    playLaserBeep();
    setBarcodeScanFeedback({
      text: `⚡ मेमोरी ऑटो-फिल: "${item.name}" ₹${item.lastPurchasePrice}/${item.unit} इनवर्ड लिस्ट में जोड़ा गया।`,
      isSuccess: true,
    });
  };

  const handleAddManualItem = () => {
    if (!manualItemName.trim() || manualPurchasePrice <= 0 || manualQuantity <= 0) {
      alert('कृपया सही सामान का नाम, खरीद भाव और मात्रा भरें।');
      return;
    }
    const genBarcode = manualBarcode.trim() || `890${Math.floor(1000000000 + Math.random() * 9000000000)}`;
    setInwardItems((prev) => [
      ...prev,
      {
        barcode: genBarcode,
        name: manualItemName.trim(),
        category: manualCategory,
        quantity: manualQuantity,
        unit: manualUnit,
        purchaseCost: manualPurchasePrice,
        mrp: Math.round(manualPurchasePrice * 1.25),
        totalAmount: manualQuantity * manualPurchasePrice,
        previouslySupplied: false,
      },
    ]);
    playLaserBeep();
    setManualItemName('');
    setManualBarcode('');
    setBarcodeScanFeedback({
      text: `✅ नया सामान जोड़ा गया: "${manualItemName}" (${manualQuantity} ${manualUnit})`,
      isSuccess: true,
    });
  };

  const handleCommitProcurementInward = () => {
    if (!selectedSupplierId) {
      alert('कृपया बायर/सप्लायर का चयन करें।');
      return;
    }
    if (inwardItems.length === 0) {
      alert('कृपया कम से कम 1 सामान बारकोड गन या सूची से जोड़ें।');
      return;
    }

    const currentSupplier = storeState.suppliers.find((s) => s.supplierId === selectedSupplierId);
    if (!currentSupplier) return;

    const totalBill = inwardItems.reduce((sum, it) => sum + it.totalAmount, 0);

    const res = MallStore.recordProcurementInward({
      branchId: effectiveBranch,
      supplierId: selectedSupplierId,
      invoiceNumber: invoiceNumber.trim() || `INV-${Date.now()}`,
      items: inwardItems,
      paidAmount: Number(procurementPaidAmount) || 0,
      paymentMethod: procurementPaymentMethod,
      bankUtr: procurementBankRef.trim() || undefined,
      notes: procurementNotes.trim() || undefined,
      staffId: warehouseStaffId,
      staffName: warehouseStaffName,
      staffRole: warehouseStaffRole,
    });

    if (res.success && res.procurement) {
      setFeedbackMsg(
        `✅ थोक खरीद बिल ${res.procurement.invoiceNumber} सफलतापूर्वक इनवर्ड हुआ! कुल ₹${totalBill} | स्टाफ सील: ${warehouseStaffName} (${warehouseStaffId})`
      );
      // Reset form
      setInwardItems([]);
      setProcurementPaidAmount(0);
      setProcurementBankRef('');
      setProcurementNotes('');
      setInvoiceNumber(
        `PUR-${effectiveBranch.substring(0, 3).toUpperCase()}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
      );
      setProcurementView('invoices');
    } else {
      alert(res.error || 'इनवर्ड दर्ज करने में त्रुटि हुई।');
    }
  };

  // Filter orders and returns for effectiveBranch
  const branchOrders = orders.filter((o) => o.branchId === effectiveBranch);
  const branchReturns = storeState.returnOrders.filter(
    (r) => r.branchId === effectiveBranch || r.assignedRiderId
  );
  const pendingInwardReturns = branchReturns.filter((r) => r.status === 'PickedUp');
  const restockedReturns = branchReturns.filter((r) => r.status === 'DepositedAtHub');

  // Customer Self-Return Requests scoped to effectiveBranch
  const branchSelfReturns = (storeState.selfReturnRequests || []).filter(
    (sr) => sr.branchId === effectiveBranch
  );
  const pendingSelfReturns = branchSelfReturns.filter((sr) => sr.status === 'PendingDropoff');
  const processedSelfReturns = branchSelfReturns.filter((sr) => sr.status !== 'PendingDropoff');
  const activeSelfReturn: SelfReturnRequest | null =
    (selectedSelfReturnId
      ? branchSelfReturns.find((sr) => sr.selfReturnId === selectedSelfReturnId)
      : null) ||
    pendingSelfReturns[0] ||
    null;

  // OK #2 (2B): Vendor Return Box handovers scoped to effectiveBranch
  const branchVendorReturnBox: VendorReturnHandover[] = (
    storeState.vendorReturnHandovers || []
  ).filter((h) => h.branchId === effectiveBranch);
  const pendingVendorReturnBox = branchVendorReturnBox.filter(
    (h) => h.status === 'ReadyAtWarehouse'
  );
  const collectedVendorReturnBox = branchVendorReturnBox.filter(
    (h) => h.status === 'CollectedByVendor'
  );

  // Inter-Hub Transfers
  const outboundTransfers = (storeState.interHubTransfers || []).filter(
    (t) => t.sourceBranchId === effectiveBranch
  );
  const inboundTransfers = (storeState.interHubTransfers || []).filter(
    (t) => t.destinationBranchId === effectiveBranch
  );

  // Metrics calculation — STRICTLY Dashly Own Warehouse Stock ONLY (Zero vendor stock)
  const branchProducts = products
    .filter(isDashlyOwnWarehouseProduct)
    .map((p) => ({
      ...p,
      localStock: p.branchStock ? p.branchStock[effectiveBranch] ?? 0 : p.stockQuantity,
    }));

  const totalLocalUnits = branchProducts.reduce((sum, p) => sum + p.localStock, 0);
  const lowStockCount = branchProducts.filter((p) => p.localStock > 0 && p.localStock < 5).length;
  const outOfStockCount = branchProducts.filter((p) => p.localStock === 0).length;
  const pendingBinOrdersCount = branchOrders.filter(
    (o) => o.riderWorkflow.status === 'Pending' || o.riderWorkflow.status === 'Scanned' || Boolean(o.tableABin)
  ).length;

  // Handle Supervisor/Warehouse Return Scanning & Restock
  const handleWarehouseReturnScan = (barcodeOrId: string) => {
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
      alert(`बारकोड या रिटर्न आईडी "${query}" का कोई पार्सल नहीं मिला। कृपया सही बारकोड स्कैन करें।`);
      return;
    }

    const res = MallStore.supervisorAcceptReturnAndRestock(
      targetReturn.returnId,
      warehouseStaffId,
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
        `✅ रिटर्न बारकोड [${targetReturn.itemBarcode}] स्कैन हुआ! सामान "${res.itemName}" तुरंत वेयरहाउस स्टॉक में +1 दर्ज हो गया (नया स्टॉक: ${res.newStock} पीस)।`
      );
      setTimeout(() => setFeedbackMsg(null), 8000);
    } else {
      alert(res.error || 'रिटर्न इनवर्ड विफल');
    }
  };

  // Self-Return Counter Handlers (Scan -> 3 QC Checks -> 4-Digit PIN -> Return Wallet + Restock)
  const resetSelfCounterInspection = (targetId: string) => {
    setSelectedSelfReturnId(targetId);
    setQcProductMatched(false);
    setQcSealAndTagIntact(false);
    setQcQuantityComplete(false);
    setSelfCustomerPinInput('');
    setSelfRejectReasonInput('');
    setShowSelfRejectForm(false);
    setSelfCounterBanner(null);
  };

  const handleScanSelfReturnInput = (rawInput: string) => {
    let query = rawInput.trim();
    if (!query) {
      setSelfCounterBanner({
        text: 'कृपया ग्राहक का SRET टोकन, QR कोड या आइटम बारकोड स्कैन/दर्ज करें।',
        isError: true,
      });
      return;
    }
    // Support JSON payload pasted directly from a 2D QR scanner
    if (query.startsWith('{')) {
      try {
        const parsed = JSON.parse(query);
        if (parsed && typeof parsed.selfReturnId === 'string') {
          query = parsed.selfReturnId;
        }
      } catch {
        // Ignore parse failure and fall back to string matching
      }
    }

    const qLower = query.toLowerCase();
    const matched = branchSelfReturns.find(
      (sr) =>
        sr.selfReturnId.toLowerCase() === qLower ||
        sr.itemBarcode.toLowerCase() === qLower ||
        sr.orderId.toLowerCase() === qLower
    );

    if (!matched) {
      setSelfCounterBanner({
        text: `टोकन / बारकोड "${query}" इस शाखा (${effectiveBranch}) के सेल्फ-रिटर्न रिकॉर्ड में नहीं मिला।`,
        isError: true,
      });
      return;
    }

    resetSelfCounterInspection(matched.selfReturnId);
    setSelfReturnScanInput('');
    setSelfCounterBanner({
      text: `📷 पास लोड हुआ: ${matched.selfReturnId} (${matched.itemName}) — अब 3 QC चेक टिक करें और ग्राहक से 4-अंक PIN पूछकर दर्ज करें।`,
    });
  };

  const handleApproveSelfReturnCounter = () => {
    if (!activeSelfReturn) return;
    const res = MallStore.verifyAndCompleteSelfReturn({
      selfReturnId: activeSelfReturn.selfReturnId,
      enteredPin: selfCustomerPinInput,
      qcChecklist: {
        productMatched: qcProductMatched,
        sealAndTagIntact: qcSealAndTagIntact,
        quantityComplete: qcQuantityComplete,
      },
      staffId: warehouseStaffId,
      staffName: warehouseStaffName,
    });

    if (res.success) {
      const msg = `✅ सेल्फ-रिटर्न ${activeSelfReturn.selfReturnId} पूर्ण! स्टॉक +${activeSelfReturn.quantity} (नया स्टॉक: ${res.newStock ?? '-'}) | क्रेडिट नोट: ${res.creditNoteNumber} | ₹${activeSelfReturn.refundAmount} ग्राहक के रिटर्न वॉलेट में जमा (नया वॉलेट बैलेंस: ₹${res.newWalletBalance})।`;
      setSelfCounterBanner({ text: msg });
      setFeedbackMsg(msg);
      setQcProductMatched(false);
      setQcSealAndTagIntact(false);
      setQcQuantityComplete(false);
      setSelfCustomerPinInput('');
      setTimeout(() => setFeedbackMsg(null), 8000);
    } else {
      setSelfCounterBanner({
        text: res.error || 'सेल्फ-रिटर्न सत्यापन विफल रहा।',
        isError: true,
      });
    }
  };

  const handleRejectSelfReturnCounter = () => {
    if (!activeSelfReturn) return;
    const res = MallStore.rejectSelfReturnAtCounter({
      selfReturnId: activeSelfReturn.selfReturnId,
      rejectionReason:
        selfRejectReasonInput.trim() || 'काउंटर QC जांच असफल (सीलबंद नहीं / इस्तेमाल किया हुआ)',
      staffId: warehouseStaffId,
      staffName: warehouseStaffName,
    });
    if (res.success) {
      setSelfCounterBanner({
        text: `❌ सेल्फ-रिटर्न ${activeSelfReturn.selfReturnId} QC Reject दर्ज किया गया। ग्राहक को व्हाट्सएप सूचना भेज दी गई।`,
        isError: true,
      });
      setShowSelfRejectForm(false);
      setSelfRejectReasonInput('');
    } else {
      setSelfCounterBanner({
        text: res.error || 'QC Reject दर्ज करने में त्रुटि।',
        isError: true,
      });
    }
  };

  // Handle Stock Adjustment
  const handleAdjustStock = (productId: string, delta: number, reason: string) => {
    const res = MallStore.adjustBranchStock(productId, effectiveBranch, delta, reason);
    if (res.success) {
      setFeedbackMsg(
        `स्टॉक अपडेट: ${delta > 0 ? `+${delta}` : delta} पीस (${reason})। वर्तमान लोकल स्टॉक: ${res.newBranchStock} पीस।`
      );
      setTimeout(() => setFeedbackMsg(null), 4000);
    }
  };

  // Handle Dashly Warehouse Product Listing Submit (Branded Scan-to-Save OR Local Auto-Barcode + Shelf Rack)
  const handleDashlyAddProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = dashlyProdName.trim();
    const parsedPrice = parseFloat(dashlyProdPrice);
    const parsedStock = parseInt(dashlyProdStock, 10) || 0;
    const fee =
      dashlyDeliveryMode === 'paid'
        ? Math.max(0, Math.round(parseFloat(dashlyDeliveryFeeInput) || 0))
        : 0;
    const scannedCode = dashlyBarcodeMode === 'branded' ? dashlyScannedBarcode.trim() : '';

    if (!cleanName || isNaN(parsedPrice) || parsedPrice <= 0) {
      setFeedbackMsg('कृपया उत्पाद का सही नाम और कीमत (₹) दर्ज करें।');
      setTimeout(() => setFeedbackMsg(null), 4000);
      return;
    }

    if (dashlyBarcodeMode === 'branded' && !scannedCode) {
      setFeedbackMsg('कृपया ब्रांडेड पैकेट पर छपा बारकोड स्कैन करें या दर्ज करें (या "लोकल माल" चुनें)।');
      setTimeout(() => setFeedbackMsg(null), 5000);
      return;
    }

    const cleanRack = dashlyShelfRack.trim() || 'Rack A-1';
    const created = MallStore.addProduct({
      vendorId: 'ADMIN_WAREHOUSE',
      isDashboardAdminProduct: true,
      name: cleanName,
      price: parsedPrice,
      stockQuantity: parsedStock,
      categoryType: dashlyProdCategory,
      customDeliveryFee: fee,
      branchId: effectiveBranch,
      barcode: scannedCode || undefined,
      shelfRack: cleanRack,
    });

    setShowDashlyListingModal(false);
    setDashlyProdName('');
    setDashlyProdPrice('');
    setDashlyProdStock('20');
    setDashlyDeliveryMode('free');
    setDashlyDeliveryFeeInput('30');
    setDashlyScannedBarcode('');
    setDashlyShelfRack('Rack A-1');
    setFeedbackMsg(
      `✅ Dashly वेयरहाउस प्रोडक्ट "${created.name}" (${created.barcode} · बॉक्स नं. #${extractProductShortNumber(created.barcode)} · ${cleanRack}) सिस्टम में सेव हो गया · ${
        fee > 0 ? `डिलीवरी चार्ज: ₹${fee}` : '🚚 डिलीवरी बिल्कुल फ्री (₹0)'
      }`
    );
    setTimeout(() => setFeedbackMsg(null), 8000);

    if (dashlyOpenStickerOnSave) {
      setStickerModalProduct({ product: created, rackTag: cleanRack });
    }
  };

  // Handle Vendor Return Box Handover Verification (OK #2 - 2B)
  const handleVerifyVendorReturnBox = (handoverId: string) => {
    const code = (vrbOtpInputs[handoverId] || '').trim();
    if (!code) {
      setVrbBanner({
        text: 'कृपया वेंडर का 4-अंक का कलेक्शन OTP दर्ज करें या आइटम बारकोड स्कैन करें।',
        isError: true,
      });
      return;
    }
    const res = MallStore.completeVendorReturnCollection({
      handoverId,
      enteredOtpOrBarcode: code,
      collectorName: vrbCollectorInputs[handoverId],
      staffName: warehouseStaffName,
    });
    if (res.success && res.handover) {
      setVrbBanner({
        text: `✅ हैंडओवर पूर्ण! ${res.handover.handoverId} (${res.handover.itemName}) बिन ${res.handover.binSlot} से वेंडर "${res.handover.vendorShopName}" को सुरक्षित सौंप दिया गया।`,
        isError: false,
      });
      setVrbOtpInputs((prev) => ({ ...prev, [handoverId]: '' }));
    } else {
      setVrbBanner({
        text: res.error || 'कलेक्शन सत्यापन विफल।',
        isError: true,
      });
    }
  };

  const handleSaveShelfRack = (productId: string, rackVal: string) => {
    const res = MallStore.updateProductShelfRack(productId, rackVal);
    setEditingRackProdId(null);
    if (res.success) {
      setFeedbackMsg(`✅ शेल्फ / रैक लोकेशन "${res.shelfRack}" अपडेट हो गई।`);
      setTimeout(() => setFeedbackMsg(null), 4000);
    }
  };

  // Handle Inline Dashly Product Delivery Fee Save
  const handleSaveProductDeliveryFee = (productId: string, feeAmount: number) => {
    const res = MallStore.updateProductDeliveryFee(productId, feeAmount);
    setEditingDeliveryProdId(null);
    if (res.success) {
      setFeedbackMsg(
        res.fee && res.fee > 0
          ? `✅ Dashly प्रोडक्ट पर डिलीवरी शुल्क ₹${res.fee} अपडेट किया गया।`
          : '✅ Dashly प्रोडक्ट पर डिलीवरी अब बिल्कुल फ्री (₹0) है।'
      );
    } else {
      setFeedbackMsg(res.error || 'डिलीवरी शुल्क अपडेट नहीं हो सका।');
    }
    setTimeout(() => setFeedbackMsg(null), 5000);
  };

  // Handle Vendor Inward
  const handleVendorInwardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inwardProductId || inwardQuantity <= 0) {
      alert('कृपया मान्य उत्पाद और मात्रा चुनें।');
      return;
    }
    const res = MallStore.inwardVendorStock({
      productId: inwardProductId,
      branchId: effectiveBranch,
      quantity: inwardQuantity,
      vendorName: inwardVendorName,
      invoiceRef: inwardChallanRef,
    });
    if (res.success) {
      const prod = products.find((p) => p.productId === inwardProductId);
      setInwardFeedback(
        `🎉 वेंडर इनवर्ड सफल! "${prod?.name}" के +${inwardQuantity} पीस स्टॉक में जुड़ गए। नया शाखा स्टॉक: ${res.newBranchStock} पीस।`
      );
      setInwardChallanRef('');
      setTimeout(() => setInwardFeedback(null), 6000);
    }
  };

  // Handle Inter-Hub Receive
  const handleReceiveTransfer = (transferId: string) => {
    const res = MallStore.receiveInterHubTransfer(transferId, warehouseStaffId);
    if (res.success) {
      setFeedbackMsg(`सफलता! इंटर-हब ट्रांसफर ${transferId} हब पर प्राप्त और स्टॉक में इनवार्ड हुआ।`);
      setTimeout(() => setFeedbackMsg(null), 5000);
    }
  };

  // Handle Inter-Hub Release
  const handleReleaseTransfer = (transferId: string) => {
    const res = MallStore.releaseInterHubTransfer(transferId, warehouseStaffId);
    if (res.success) {
      setFeedbackMsg(`सफलता! इंटर-हब ट्रांसफर ${transferId} गंतव्य शाखा हेतु रवाना किया गया।`);
      setTimeout(() => setFeedbackMsg(null), 5000);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Feedback banner */}
      {feedbackMsg && (
        <div className="bg-cyan-900 text-white p-4 rounded-xl flex items-center justify-between shadow-lg border border-cyan-700 animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-cyan-400 shrink-0" />
            <p className="text-xs sm:text-sm font-semibold">{feedbackMsg}</p>
          </div>
          <button
            onClick={() => setFeedbackMsg(null)}
            className="text-cyan-300 hover:text-white text-xs font-bold px-2 py-1"
          >
            बंद करें
          </button>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1 bg-cyan-100 text-cyan-950 font-black text-xs rounded-full uppercase tracking-wider flex items-center gap-1.5 border border-cyan-300">
              <Boxes className="w-3.5 h-3.5 text-cyan-800" />
              <span>DASHLY डार्क स्टोर ऑपरेशन्स</span>
            </span>
            <span className="px-3 py-1 bg-slate-100 text-slate-800 font-bold text-xs rounded-full border border-slate-200">
              📍 {effectiveBranch} वेयरहाउस हब
            </span>
            <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-800 text-[11px] font-bold rounded-lg border border-emerald-200">
              🟢 इन्वेंट्री ऑनलाइन
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-2 flex items-center gap-2">
            <span>डार्क स्टोर वेयरहाउस व इन्वेंट्री पोर्टल</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            टेबल-A से टेबल-B (Bin B1-B10) क्लस्टर सॉर्टिंग, रिटर्न पार्सल री-स्टॉकिंग, वेंडर इनवर्ड (GRN) और शेल्फ इन्वेंट्री ऑडिट का स्वतंत्र नियंत्रण।
          </p>
        </div>

        {/* Warehouse Incharge Profile & Login Switcher */}
        <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-cyan-800 text-white flex items-center justify-center font-bold text-lg">
            📦
          </div>
          <div>
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
              लॉगिन वेयरहाउस इनचार्ज:
            </div>
            <div className="text-xs font-black text-slate-900">
              {currentStaffUser?.name || 'कमलेश पाटीदार (Banswara)'}
            </div>
            <div className="text-[10px] text-cyan-700 font-mono">
              ID: {warehouseStaffId} · {effectiveBranch} हब
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenLoginModal}
            className="ml-2 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition-colors shadow-2xs"
          >
            स्विच लॉगिन
          </button>
        </div>
      </div>

      {/* KPI Metrics Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <button
          type="button"
          onClick={() => {
            setActiveTab('inventory');
            setStockStatusFilter('ALL');
          }}
          className="p-4 bg-white rounded-2xl border border-cyan-200 shadow-2xs hover:border-cyan-400 hover:shadow-xs transition-all text-left cursor-pointer"
        >
          <span className="text-[11px] font-bold text-cyan-800 block uppercase tracking-wider">
            📦 कुल Dashly SKU
          </span>
          <div className="text-2xl font-black text-cyan-950 mt-1">
            {branchProducts.length}
          </div>
          <span className="text-[10px] text-cyan-700 font-semibold">वन-बाय-वन स्टॉक देखें ➔</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('inventory');
            setStockStatusFilter('ALL');
          }}
          className="p-4 bg-white rounded-2xl border border-emerald-200 bg-emerald-50/20 shadow-2xs hover:border-emerald-400 hover:shadow-xs transition-all text-left cursor-pointer"
        >
          <span className="text-[11px] font-bold text-emerald-800 block uppercase tracking-wider">
            📊 कुल वेयरहाउस स्टॉक
          </span>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {totalLocalUnits} <span className="text-xs font-normal text-slate-500">पीस</span>
          </div>
          <span className="text-[10px] text-emerald-700 font-semibold">{effectiveBranch} · लाइव सूची खोलें ➔</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('inventory');
            setStockStatusFilter('LOW');
          }}
          className="p-4 bg-white rounded-2xl border border-amber-300 bg-amber-50/20 shadow-2xs hover:border-amber-400 hover:shadow-xs transition-all text-left"
        >
          <span className="text-[11px] font-bold text-amber-800 block uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>कम स्टॉक अलर्ट (&lt; 5)</span>
          </span>
          <div className="text-2xl font-black text-amber-950 mt-1">
            {lowStockCount} <span className="text-xs font-normal text-amber-700">SKU</span>
          </div>
          <span className="text-[10px] text-amber-700 font-medium">स्टॉक रीऑर्डर करें ➔</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('bins')}
          className="p-4 bg-white rounded-2xl border border-indigo-200 shadow-2xs hover:border-indigo-400 hover:shadow-xs transition-all text-left"
        >
          <span className="text-[11px] font-bold text-indigo-700 block uppercase tracking-wider">
            🏷️ टेबल-A / B सॉर्टिंग
          </span>
          <div className="text-2xl font-black text-indigo-950 mt-1">
            {pendingBinOrdersCount} <span className="text-xs font-normal text-indigo-700">ऑर्डर</span>
          </div>
          <span className="text-[10px] text-indigo-600 font-medium">पैकिंग स्टेशन खोलें ➔</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('returns')}
          className="p-4 bg-white rounded-2xl border border-rose-300 bg-rose-50/20 shadow-2xs hover:border-rose-400 hover:shadow-xs transition-all text-left"
        >
          <span className="text-[11px] font-bold text-rose-800 block uppercase tracking-wider flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
            <span>रिटर्न इनवर्ड (+1)</span>
          </span>
          <div className="text-2xl font-black text-rose-950 mt-1">
            {pendingInwardReturns.length} <span className="text-xs font-normal text-rose-700">पार्सल</span>
          </div>
          <span className="text-[10px] text-rose-600 font-medium">बारकोड स्कैन करें ➔</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs flex-wrap">
        <button
          onClick={() => setActiveTab('bins')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'bins'
              ? 'bg-cyan-800 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Boxes className="w-3.5 h-3.5" />
          <span>🏷️ टेबल-A व B बिन पैकिंग (Packing Station)</span>
        </button>

        <button
          onClick={() => setActiveTab('returns')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'returns'
              ? 'bg-cyan-800 text-white shadow-xs'
              : 'bg-rose-50 border border-rose-200 text-rose-950 hover:bg-rose-100'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
          <span>
            🔄 रिटर्न व सेल्फ काउंटर (+1) ({pendingInwardReturns.length + pendingSelfReturns.length})
          </span>
        </button>

        <button
          onClick={() => setActiveTab('vendor_inward')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'vendor_inward'
              ? 'bg-cyan-800 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <PackagePlus className="w-3.5 h-3.5 text-emerald-600" />
          <span>📥 वेंडर माल आवक (GRN Inward)</span>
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
          <span>📋 थोक बायर खाता व बारकोड इनवर्ड ({branchSuppliers.length})</span>
          {branchSuppliers.reduce((s, sup) => s + sup.outstandingBalance, 0) > 0 && (
            <span className="px-1.5 py-0.5 bg-amber-200 text-amber-950 font-black text-[10px] rounded-full">
              बकाया: ₹{branchSuppliers.reduce((s, sup) => s + sup.outstandingBalance, 0).toLocaleString('en-IN')}
            </span>
          )}
        </button>

        <button
          onClick={() => {
            setActiveTab('inventory');
            setStockStatusFilter('ALL');
          }}
          className={`px-4 py-2 font-black rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'inventory'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-emerald-50 border border-emerald-300 text-emerald-950 hover:bg-emerald-100'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>
            📦 वेयरहाउस लाइव स्टॉक ({branchProducts.length} आइटम · {totalLocalUnits} पीस)
          </span>
        </button>

        <button
          onClick={() => setActiveTab('transfers')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'transfers'
              ? 'bg-cyan-800 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Truck className="w-3.5 h-3.5 text-indigo-600" />
          <span>
            🚚 इंटर-हब ट्रांसफर ({outboundTransfers.filter((t) => t.status === 'PendingRelease').length + inboundTransfers.filter((t) => t.status === 'InTransit').length + (storeState.warehouseStockTransfers || []).filter((t) => t.status === 'InTransit' && (t.destinationBranchId === effectiveBranch || t.sourceBranchId === effectiveBranch)).length})
          </span>
        </button>

        <button
          onClick={() => setActiveTab('attendance')}
          className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'attendance'
              ? 'bg-slate-900 text-emerald-300 shadow-xs border border-emerald-500/40'
              : 'bg-teal-50 border border-teal-200 text-teal-900 hover:bg-teal-100'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>📸 फेस अटेंडेंस ({(storeState.staffAttendanceLogs || []).length})</span>
        </button>

        <button
          type="button"
          onClick={() => setShowTableBKioskModal(true)}
          className="ml-auto px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black text-xs rounded-xl shadow-xs flex items-center gap-2 border border-emerald-500 transition-all hover:scale-105"
          title="टेबल-B (B1 से B10) अलग स्क्रीन / टैबलेट पर खोलें"
        >
          <Monitor className="w-3.5 h-3.5" />
          <span>🖥️ टेबल-B डिस्प्ले (टैबलेट स्क्रीन)</span>
          <span className="w-2 h-2 rounded-full bg-white animate-ping" />
        </button>
      </div>

      {/* TAB: LIVE FACE ATTENDANCE KIOSK & REGISTER */}
      {activeTab === 'attendance' && (
        <WarehouseAttendanceKiosk
          staffUsers={storeState.staffUsers}
          riders={users.filter((u) => u.role === 'RiderApp')}
          attendanceLogs={storeState.staffAttendanceLogs || []}
          defaultBranchId={effectiveBranch}
          lockBranch={currentStaffUser?.role === 'WarehouseStaff'}
          defaultView="kiosk"
        />
      )}

      {/* TAB 1: BINS & PACKING STATION */}
      {activeTab === 'bins' && (
        <div className="space-y-4">
          <WarehousePackingStation
            orders={orders}
            selectedBranchId={effectiveBranch}
            onViewInvoice={onViewInvoice}
          />
        </div>
      )}

      {/* TAB 2: RETURN INWARD & CUSTOMER SELF-RETURN COUNTER (Point 3 + Self-Return) */}
      {activeTab === 'returns' && (
        <div className="space-y-6">
          {/* Sub-Tab Toggle: Customer Self-Return Counter vs Rider Return Inward */}
          <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs">
            <button
              type="button"
              onClick={() => setReturnsSubMode('self_counter')}
              className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer ${
                returnsSubMode === 'self_counter'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-950 border border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              <StoreIcon className="w-4 h-4" />
              <span>🏬 ग्राहक सेल्फ-रिटर्न काउंटर (10 AM – 4 PM) ({pendingSelfReturns.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setReturnsSubMode('rider_returns')}
              className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer ${
                returnsSubMode === 'rider_returns'
                  ? 'bg-rose-800 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-950 border border-rose-200 hover:bg-rose-100'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>🛵 राइडर रिटर्न पार्सल इनवर्ड ({pendingInwardReturns.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setReturnsSubMode('vendor_return_box')}
              className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer ${
                returnsSubMode === 'vendor_return_box'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-950 border border-amber-300 hover:bg-amber-100'
              }`}
            >
              <Boxes className="w-4 h-4" />
              <span>🏪 वेंडर रिटर्न बॉक्स (2B) ({pendingVendorReturnBox.length})</span>
            </button>

            <span className="ml-auto text-[11px] font-bold text-slate-600 px-3 py-1 bg-slate-100 rounded-xl">
              ⏰ काउंटर समय: सुबह 10:00 AM - शाम 4:00 PM
            </span>
          </div>

          {/* SUB-MODE A: CUSTOMER SELF-RETURN COUNTER DESK */}
          {returnsSubMode === 'self_counter' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                      <StoreIcon className="w-4 h-4" />
                      <span>वेयरहाउस ग्राहक सेल्फ-रिटर्न काउंटर डेस्क ({effectiveBranch})</span>
                    </span>
                    <h3 className="text-xl font-black text-slate-900 mt-1">
                      QR / बारकोड स्कैन → 3-चेक QC → ग्राहक 4-अंक PIN → रिटर्न वॉलेट व +1 स्टॉक
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      ग्राहक द्वारा काउंटर (10:00 AM - 4:00 PM) पर लाए गए सामान की जांच करें। रिफंड केवल रिटर्न वॉलेट में जाएगा।
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-3 py-1.5 bg-amber-50 border border-amber-300 text-amber-950 rounded-xl font-bold text-xs flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-700" />
                      <span>काउंटर प्रतीक्षा: {pendingSelfReturns.length}</span>
                    </span>
                    <span className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl font-bold text-xs flex items-center gap-1.5">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                      <span>निपटान: {processedSelfReturns.length}</span>
                    </span>
                  </div>
                </div>

                {/* Live Self-Return Scanner Box */}
                <div className="p-5 bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-2xl text-white space-y-3 border border-emerald-500/30">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-300 flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-amber-300" />
                      <span>सेल्फ-रिटर्न QR पास / आइटम बारकोड स्कैनर</span>
                    </span>
                    <span className="text-[10px] font-mono text-amber-300 bg-amber-900/50 border border-amber-400/40 px-2.5 py-0.5 rounded-full">
                      💰 Return Wallet Only · Instant Restock
                    </span>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleScanSelfReturnInput(selfReturnScanInput);
                    }}
                    className="flex flex-col sm:flex-row gap-3"
                  >
                    <div className="relative flex-1">
                      <ScanLine className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={selfReturnScanInput}
                        onChange={(e) => setSelfReturnScanInput(e.target.value)}
                        placeholder="ग्राहक का SRET पास (जैसे SRET-2026-101) या बारकोड (BC-103) स्कैन करें..."
                        className="w-full pl-10 pr-4 py-3 bg-black/50 border border-emerald-400/50 rounded-xl text-white placeholder-slate-400 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-400"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-md flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                    >
                      <QrCode className="w-4 h-4 text-amber-300" />
                      <span>पास लोड करें</span>
                    </button>
                  </form>

                  {/* Quick Test Chips for Pending Customer Drop-offs */}
                  {pendingSelfReturns.length > 0 && (
                    <div className="flex items-center gap-2 pt-2 border-t border-emerald-800/60 text-[11px] flex-wrap">
                      <span className="text-slate-300">काउंटर पर लंबित पास (क्लिक कर के चुनें):</span>
                      {pendingSelfReturns.map((sr) => (
                        <button
                          key={sr.selfReturnId}
                          type="button"
                          onClick={() => resetSelfCounterInspection(sr.selfReturnId)}
                          className={`px-2.5 py-1 rounded-lg font-mono border flex items-center gap-1.5 transition-colors cursor-pointer ${
                            activeSelfReturn?.selfReturnId === sr.selfReturnId
                              ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                              : 'bg-white/10 hover:bg-white/20 border-emerald-400/40 text-amber-200'
                          }`}
                        >
                          <span>📷 {sr.selfReturnId}</span>
                          <span className="text-[10px] opacity-85">({sr.itemBarcode})</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {selfCounterBanner && (
                  <div
                    className={`p-4 rounded-2xl border text-xs font-bold flex items-start justify-between gap-3 ${
                      selfCounterBanner.isError
                        ? 'bg-rose-50 border-rose-300 text-rose-900'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    }`}
                  >
                    <span>{selfCounterBanner.text}</span>
                    <button
                      type="button"
                      onClick={() => setSelfCounterBanner(null)}
                      className="text-slate-500 hover:text-slate-800 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Counter QC & PIN Verification Workbench + Audit Log */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* LEFT: ACTIVE SELF-RETURN QC & PIN VERIFICATION */}
                <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <h4 className="font-extrabold text-slate-900 text-sm">
                        काउंटर QC जांच व ग्राहक PIN सत्यापन
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500">
                      स्टाफ: {warehouseStaffName}
                    </span>
                  </div>

                  {!activeSelfReturn ? (
                    <div className="text-center py-10 text-slate-400 space-y-2">
                      <StoreIcon className="w-10 h-10 mx-auto text-slate-300" />
                      <p className="text-xs font-medium">
                        {effectiveBranch} काउंटर पर कोई सक्रिय सेल्फ-रिटर्न पास प्रतीक्षारत नहीं है।
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 text-xs">
                      {/* Customer & Item Summary */}
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="font-mono font-black text-emerald-800 text-sm">
                            {activeSelfReturn.selfReturnId}
                          </div>
                          <div className="font-black text-slate-900 text-sm mt-1">
                            {activeSelfReturn.itemName} (×{activeSelfReturn.quantity})
                          </div>
                          <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                            बारकोड: <strong>{activeSelfReturn.itemBarcode}</strong> · ऑर्डर: {activeSelfReturn.orderId}
                          </div>
                          <div className="text-[11px] text-rose-700 font-semibold mt-1">
                            कारण: {activeSelfReturn.reason}
                          </div>
                        </div>

                        <div className="space-y-1 sm:text-right">
                          <div className="text-[10px] font-bold uppercase text-slate-400">
                            ग्राहक विवरण
                          </div>
                          <div className="font-bold text-slate-900">
                            {activeSelfReturn.customerName}
                          </div>
                          <div className="text-[11px] text-slate-600 font-mono">
                            {activeSelfReturn.customerPhone}
                          </div>
                          <div className="pt-1 font-black text-base text-emerald-700">
                            रिफंड राशि: ₹{activeSelfReturn.refundAmount}
                          </div>
                        </div>
                      </div>

                      {activeSelfReturn.status === 'PendingDropoff' ? (
                        <>
                          {/* 3 Mandatory QC Checkboxes */}
                          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                            <div className="font-black text-amber-950 text-xs">
                              चरण 1: काउंटर पर 3 अनिवार्य क्वालिटी चेक (QC Verification)
                            </div>

                            <label className="flex items-center gap-2.5 cursor-pointer bg-white p-2.5 rounded-xl border border-amber-200/80">
                              <input
                                type="checkbox"
                                checked={qcProductMatched}
                                onChange={(e) => setQcProductMatched(e.target.checked)}
                                className="w-4 h-4 rounded text-emerald-700"
                              />
                              <span className="font-bold text-slate-800">
                                1. असली प्रोडक्ट व बारकोड ({activeSelfReturn.itemBarcode}) मेल खाता है (नकली/बदला नहीं)
                              </span>
                            </label>

                            <label className="flex items-center gap-2.5 cursor-pointer bg-white p-2.5 rounded-xl border border-amber-200/80">
                              <input
                                type="checkbox"
                                checked={qcSealAndTagIntact}
                                onChange={(e) => setQcSealAndTagIntact(e.target.checked)}
                                className="w-4 h-4 rounded text-emerald-700"
                              />
                              <span className="font-bold text-slate-800">
                                2. टैग / सील सुरक्षित है और प्रोडक्ट इस्तेमाल या टूटा हुआ नहीं है
                              </span>
                            </label>

                            <label className="flex items-center gap-2.5 cursor-pointer bg-white p-2.5 rounded-xl border border-amber-200/80">
                              <input
                                type="checkbox"
                                checked={qcQuantityComplete}
                                onChange={(e) => setQcQuantityComplete(e.target.checked)}
                                className="w-4 h-4 rounded text-emerald-700"
                              />
                              <span className="font-bold text-slate-800">
                                3. पूरी मात्रा (×{activeSelfReturn.quantity}) व सभी एक्सेसरीज मौजूद हैं
                              </span>
                            </label>
                          </div>

                          {/* Single Locked Refund Medium Display (ONLY Return Wallet) */}
                          <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 flex items-center gap-3">
                            <Wallet className="w-5 h-5 text-emerald-700 shrink-0" />
                            <div>
                              <div className="font-black text-emerald-950 text-xs">
                                💰 रिफंड माध्यम (लॉक्ड): केवल रिटर्न वॉलेट (Return Wallet Only — कोई अन्य विकल्प नहीं)
                              </div>
                              <div className="text-[11px] text-emerald-800">
                                अप्रूव करते ही पूरा ₹{activeSelfReturn.refundAmount} सीधे ग्राहक के Dashly रिटर्न वॉलेट में जुड़ जाएगा।
                              </div>
                            </div>
                          </div>

                          {/* Step 2: 4-Digit Customer Secret PIN */}
                          <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <div className="font-black text-amber-300 text-xs flex items-center gap-1.5">
                                  <KeyRound className="w-4 h-4" />
                                  <span>चरण 2: ग्राहक का 4-अंक गुप्त PIN दर्ज करें</span>
                                </div>
                                <p className="text-[11px] text-slate-300 mt-0.5">
                                  केवल QC पास होने पर ही ग्राहक से उनके ऐप का 4-अंक PIN पूछें।
                                </p>
                              </div>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={4}
                                value={selfCustomerPinInput}
                                onChange={(e) =>
                                  setSelfCustomerPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                                }
                                placeholder="4-अंक PIN"
                                className="w-36 px-3 py-2.5 rounded-xl bg-white text-slate-950 font-mono text-lg font-black tracking-[0.25em] text-center focus:outline-none focus:ring-2 focus:ring-amber-400"
                              />
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 pt-1">
                              <button
                                type="button"
                                onClick={handleApproveSelfReturnCounter}
                                className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer"
                              >
                                <PackageCheck className="w-4 h-4 text-amber-300" />
                                <span>
                                  ✓ रिटर्न वॉलेट व स्टॉक (+{activeSelfReturn.quantity}) अप्रूव करें
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setShowSelfRejectForm((prev) => !prev)}
                                className="py-3 px-4 bg-rose-700 hover:bg-rose-600 text-white font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                              >
                                <XCircle className="w-4 h-4" />
                                <span>✗ QC Reject</span>
                              </button>
                            </div>

                            {showSelfRejectForm && (
                              <div className="pt-2 border-t border-white/15 space-y-2">
                                <input
                                  type="text"
                                  value={selfRejectReasonInput}
                                  onChange={(e) => setSelfRejectReasonInput(e.target.value)}
                                  placeholder="QC अस्वीकृति का कारण लिखें (जैसे: सील खुली / इस्तेमाल किया हुआ)..."
                                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-rose-400/50 text-white placeholder-slate-400 text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={handleRejectSelfReturnCounter}
                                  className="w-full py-2 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl cursor-pointer"
                                >
                                  अस्वीकृति कन्फर्म करें (रिफंड व री-स्टॉक रोकें)
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 font-bold text-slate-700">
                          यह पास पहले ही प्रोसेस हो चुका है ({activeSelfReturn.status})
                          {activeSelfReturn.creditNoteNumber ? ` · क्रेडिट नोट: ${activeSelfReturn.creditNoteNumber}` : ''}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* RIGHT: PROCESSED SELF-RETURN AUDIT LOG */}
                <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-emerald-700" />
                      <h4 className="font-extrabold text-slate-900 text-sm">
                        सेल्फ-रिटर्न ऑडिट लॉग ({processedSelfReturns.length})
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full">
                      वॉलेट + क्रेडिट नोट लॉक
                    </span>
                  </div>

                  {processedSelfReturns.length === 0 ? (
                    <div className="text-center py-10 text-slate-400 space-y-2">
                      <CheckCircle className="w-10 h-10 mx-auto text-slate-300" />
                      <p className="text-xs font-medium">
                        अभी तक कोई सेल्फ-रिटर्न काउंटर पर पूर्ण या अस्वीकृत नहीं हुआ है।
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                      {processedSelfReturns.map((sr) => (
                        <div
                          key={sr.selfReturnId}
                          className={`p-3.5 rounded-2xl border space-y-1.5 text-xs ${
                            sr.status === 'Completed_Restocked'
                              ? 'bg-emerald-50/70 border-emerald-200'
                              : 'bg-rose-50/70 border-rose-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-slate-900">{sr.selfReturnId}</span>
                            <span
                              className={`px-2 py-0.5 font-bold text-[10px] rounded-full ${
                                sr.status === 'Completed_Restocked'
                                  ? 'bg-emerald-200 text-emerald-950'
                                  : 'bg-rose-200 text-rose-950'
                              }`}
                            >
                              {sr.status === 'Completed_Restocked'
                                ? `✓ वॉलेट ₹${sr.refundAmount} (+${sr.quantity})`
                                : '✗ QC Rejected'}
                            </span>
                          </div>
                          <div className="font-black text-slate-900">{sr.itemName}</div>
                          <div className="font-mono text-[11px] text-slate-600 flex items-center justify-between">
                            <span>बारकोड: {sr.itemBarcode}</span>
                            <span>{sr.creditNoteNumber || sr.orderId}</span>
                          </div>
                          {sr.rejectionReason && (
                            <div className="text-[11px] text-rose-800 font-semibold">
                              अस्वीकृति कारण: {sr.rejectionReason}
                            </div>
                          )}
                          <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-200/80 flex items-center justify-between">
                            <span>ग्राहक: {sr.customerName}</span>
                            <span>स्टाफ: {sr.verifiedByStaffName || effectiveBranch}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SUB-MODE B: RIDER RETURN INWARD DESK (EXISTING Point 3) */}
          {returnsSubMode === 'rider_returns' && (
          <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4" />
                  <span>पॉइंट 3: वेयरहाउस रिटर्न इनवर्ड डेस्क</span>
                </span>
                <h3 className="text-xl font-black text-slate-900 mt-1">
                  रिटर्न पार्सल बारकोड स्कैन व इन्वेंट्री ऑटो-स्टॉक (+1 Restock)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  राइडर द्वारा लाए गए रिटर्न पार्सल का बारकोड स्कैन करें। सिस्टम में सामान तुरंत वेयरहाउस स्टॉक (+1) में दर्ज हो जाएगा।
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-950 rounded-xl font-bold text-xs flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  <span>हब इनवर्ड लंबित: {pendingInwardReturns.length} पार्सल</span>
                </span>
                <span className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl font-bold text-xs flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>स्टॉक में दर्ज: {restockedReturns.length} पार्सल</span>
                </span>
              </div>
            </div>

            {/* LIVE BARCODE SCANNER BOX */}
            <div className="p-5 bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 rounded-2xl text-white space-y-3 border border-rose-500/30">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-rose-300 flex items-center gap-2">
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
                  handleWarehouseReturnScan(returnBarcodeScanInput);
                }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={returnBarcodeScanInput}
                    onChange={(e) => setReturnBarcodeScanInput(e.target.value)}
                    placeholder="रिटर्न पार्सल का बारकोड स्कैन करें या नंबर डालें (उदा. BC-115 या RET-2026-001)..."
                    className="w-full pl-10 pr-4 py-3 bg-black/50 border border-rose-400/50 rounded-xl text-white placeholder-slate-400 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-rose-400"
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 bg-rose-700 hover:bg-rose-600 text-white font-black text-xs rounded-xl shadow-md shadow-rose-700/30 flex items-center justify-center gap-2 shrink-0 transition-all cursor-pointer"
                >
                  <PackageCheck className="w-4 h-4 text-amber-300" />
                  <span>बारकोड स्कैन करें व स्टॉक में लें (+1 Restock)</span>
                </button>
              </form>

              {/* Quick Simulator Buttons for Pending Return Barcodes */}
              {pendingInwardReturns.length > 0 && (
                <div className="flex items-center gap-2 pt-2 border-t border-rose-800/60 text-[11px] flex-wrap">
                  <span className="text-slate-400">त्वरित टेस्ट हेतु बारकोड पर क्लिक करें:</span>
                  {pendingInwardReturns.map((ret) => (
                    <button
                      key={ret.returnId}
                      type="button"
                      onClick={() => handleWarehouseReturnScan(ret.itemBarcode)}
                      className="px-2.5 py-1 bg-white/10 hover:bg-white/20 border border-rose-400/40 rounded-lg font-mono text-amber-300 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>📷 {ret.itemBarcode}</span>
                      <span className="text-[10px] text-slate-300 font-sans">
                        ({ret.customerName.split(' ')[0]})
                      </span>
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
                      सामान: <strong>{restockNotification.itemName}</strong> · इन्वेंट्री में कुल स्टॉक:{' '}
                      <strong>{restockNotification.newStock} पीस</strong>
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
            {/* LEFT: PENDING INWARD */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-rose-700" />
                  <h4 className="font-extrabold text-slate-900 text-sm">
                    हब में जमा होने वाले रिटर्न पार्सल ({pendingInwardReturns.length})
                  </h4>
                </div>
                <span className="text-[11px] font-bold text-slate-500">
                  बारकोड स्कैन प्रतीक्षा
                </span>
              </div>

              {pendingInwardReturns.length === 0 ? (
                <div className="text-center py-10 text-slate-400 space-y-2">
                  <PackageCheck className="w-10 h-10 mx-auto text-slate-300" />
                  <p className="text-xs font-medium">शाखा में कोई भी रिटर्न पार्सल इनवर्ड हेतु लंबित नहीं है।</p>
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
                        className="p-4 bg-rose-50/40 border border-rose-200/80 rounded-2xl space-y-3 transition-all hover:border-rose-300"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 bg-rose-700 text-white font-black text-xs rounded-lg shadow-2xs">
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
                            <div className="font-mono font-black text-rose-700 text-xs mt-0.5 flex items-center gap-1.5">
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

                        <div className="pt-2 border-t border-rose-100 flex flex-wrap items-center justify-between gap-3">
                          <span className="text-[11px] text-rose-900 font-medium">
                            स्कैन करते ही इन्वेंट्री में +1 पीस स्वतः बढ़ जाएगा।
                          </span>
                          <button
                            type="button"
                            onClick={() => handleWarehouseReturnScan(ret.itemBarcode)}
                            className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white font-black text-xs rounded-xl flex items-center gap-1.5 shadow-sm shadow-rose-700/20 cursor-pointer"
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
                  इन्वेंट्री में री-स्टॉक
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

          {/* SUB-MODE C: VENDOR RETURN BOX (OK #2 - 2B SELF-COLLECTION HANDOVER DESK) */}
          {returnsSubMode === 'vendor_return_box' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-amber-200 p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-black uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                      <Boxes className="w-4 h-4 text-amber-600" />
                      <span>विकल्प 2B: वेयरहाउस वेंडर रिटर्न बॉक्स ({effectiveBranch})</span>
                    </span>
                    <h3 className="text-xl font-black text-slate-900 mt-1">
                      वेंडर के रिटर्न आइटम — 4-अंक OTP / बारकोड सत्यापन द्वारा हैंडओवर
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      ग्राहक वेंडर से कभी नहीं मिलता — ग्राहक द्वारा लौटाया गया वेंडर का सामान यहाँ बिन (VR-BIN) में सुरक्षित रहता है। वेंडर खुद वेयरहाउस आकर अपना 4-अंक का OTP बताकर या बारकोड स्कैन कर माल कलेक्ट करता है।
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-3 py-1.5 bg-amber-100 border border-amber-300 text-amber-950 rounded-xl font-black text-xs">
                      📦 कलेक्ट लंबित: {pendingVendorReturnBox.length}
                    </span>
                    <span className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl font-bold text-xs">
                      ✓ सौंपे गए: {collectedVendorReturnBox.length}
                    </span>
                  </div>
                </div>

                {vrbBanner && (
                  <div
                    className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 ${
                      vrbBanner.isError
                        ? 'bg-rose-50 border-rose-300 text-rose-900'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    }`}
                  >
                    <span>{vrbBanner.text}</span>
                    <button
                      type="button"
                      onClick={() => setVrbBanner(null)}
                      className="text-slate-500 hover:text-slate-800 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* LEFT: PENDING VENDOR COLLECTION */}
                <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-amber-700" />
                      <span>वेंडर कलेक्शन हेतु तैयार बिन ({pendingVendorReturnBox.length})</span>
                    </h4>
                    <span className="text-[11px] font-bold text-slate-500">
                      OTP / बारकोड हैंडओवर लॉक
                    </span>
                  </div>

                  {pendingVendorReturnBox.length === 0 ? (
                    <div className="text-center py-10 text-slate-400 space-y-2">
                      <Boxes className="w-10 h-10 mx-auto text-slate-300" />
                      <p className="text-xs font-medium">
                        {effectiveBranch} वेंडर रिटर्न बॉक्स में कोई लंबित पार्सल नहीं है।
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {pendingVendorReturnBox.map((hb) => (
                        <div
                          key={hb.handoverId}
                          className="p-4 rounded-2xl bg-amber-50/60 border border-amber-300 space-y-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 pb-2">
                            <div className="flex items-center gap-2">
                              <span className="px-2.5 py-0.5 bg-slate-900 text-amber-300 font-mono font-black rounded-lg">
                                {hb.binSlot}
                              </span>
                              <span className="font-mono font-bold text-slate-900">
                                {hb.handoverId}
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-white border border-amber-300 text-amber-900 rounded-full">
                                {hb.sourceType === 'SelfReturnCounter'
                                  ? 'ग्राहक सेल्फ-रिटर्न'
                                  : 'राइडर रिटर्न'}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono text-slate-500">
                              ऑर्डर: {hb.originalOrderId}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <div className="text-[10px] font-bold uppercase text-slate-400">
                                वेंडर / दुकान का नाम
                              </div>
                              <div className="font-black text-slate-900 text-sm">
                                🏪 {hb.vendorShopName}
                              </div>
                              <div className="font-mono text-[11px] text-slate-600">
                                {hb.vendorPhone}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold uppercase text-slate-400">
                                रिटर्न आइटम व बारकोड
                              </div>
                              <div className="font-extrabold text-slate-900">
                                {hb.itemName} (×{hb.quantity})
                              </div>
                              <div className="font-mono font-bold text-indigo-700 text-[11px]">
                                बारकोड: {hb.itemBarcode}
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-amber-200 grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              value={vrbCollectorInputs[hb.handoverId] || ''}
                              onChange={(e) =>
                                setVrbCollectorInputs((prev) => ({
                                  ...prev,
                                  [hb.handoverId]: e.target.value,
                                }))
                              }
                              placeholder="लेने वाले का नाम (वैकल्पिक)"
                              className="sm:col-span-4 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                            />
                            <input
                              type="text"
                              value={vrbOtpInputs[hb.handoverId] || ''}
                              onChange={(e) =>
                                setVrbOtpInputs((prev) => ({
                                  ...prev,
                                  [hb.handoverId]: e.target.value,
                                }))
                              }
                              placeholder={`वेंडर का 4-अंक OTP या बारकोड (${hb.itemBarcode})`}
                              className="sm:col-span-5 px-3 py-2 bg-white border-2 border-amber-400 rounded-xl font-mono font-bold text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                            />
                            <button
                              type="button"
                              onClick={() => handleVerifyVendorReturnBox(hb.handoverId)}
                              className="sm:col-span-3 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-black rounded-xl text-xs shadow-2xs cursor-pointer"
                            >
                              ✓ सौंपें (Handover)
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* RIGHT: COLLECTED HISTORY */}
                <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      <span>वेंडर द्वारा कलेक्ट किए गए रिटर्न ({collectedVendorReturnBox.length})</span>
                    </h4>
                  </div>

                  {collectedVendorReturnBox.length === 0 ? (
                    <div className="text-center py-10 text-slate-400 text-xs">
                      अभी तक कोई वेंडर रिटर्न हैंडओवर पूरा नहीं हुआ है।
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                      {collectedVendorReturnBox.map((hb) => (
                        <div
                          key={hb.handoverId}
                          className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-slate-900">
                              {hb.handoverId} ({hb.binSlot})
                            </span>
                            <span className="px-2 py-0.5 bg-emerald-200 text-emerald-950 font-black text-[10px] rounded-full">
                              ✓ कलेक्टेड
                            </span>
                          </div>
                          <div className="font-black text-slate-900">
                            {hb.itemName} (×{hb.quantity})
                          </div>
                          <div className="text-[11px] text-slate-600">
                            वेंडर: <strong>{hb.vendorShopName}</strong> · प्राप्तकर्ता:{' '}
                            <strong>{hb.collectedByName}</strong>
                          </div>
                          <div className="text-[10px] text-slate-500 pt-1 border-t border-emerald-200/80 flex items-center justify-between">
                            <span>स्टाफ: {hb.verifiedByStaffName}</span>
                            <span>
                              {hb.collectedAt
                                ? new Date(hb.collectedAt).toLocaleString('en-IN')
                                : ''}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VENDOR INWARD (GRN) */}
      {activeTab === 'vendor_inward' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <span className="text-xs font-black uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                <PackagePlus className="w-4 h-4" />
                <span>Goods Receipt Note (GRN) - वेंडर माल आवक</span>
              </span>
              <h3 className="text-xl font-black text-slate-900 mt-1">
                सप्लायर / वेंडर से नया माल इनवर्ड करें (+Stock Quantity)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                जब भी स्थानीय किसान, सप्लायर या वेंडर से नया माल वेयरहाउस पर आता है, यहाँ से बारकोड सत्यापन कर स्टॉक में जोड़ें।
              </p>
            </div>

            {inwardFeedback && (
              <div className="p-4 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-2xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{inwardFeedback}</span>
              </div>
            )}

            <form
              onSubmit={handleVendorInwardSubmit}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs pt-2"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  उत्पाद चुनें (Select SKU)
                </label>
                <select
                  value={inwardProductId}
                  onChange={(e) => setInwardProductId(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl bg-white font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                >
                  {products.map((p) => (
                    <option key={p.productId} value={p.productId}>
                      {p.name} ({p.barcode}) - वर्तमान स्टॉक: {p.branchStock?.[effectiveBranch] || 0}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  प्राप्त मात्रा (Quantity in Pieces)
                </label>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  value={inwardQuantity}
                  onChange={(e) => setInwardQuantity(parseInt(e.target.value) || 0)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  सप्लायर / वेंडर का नाम
                </label>
                <input
                  type="text"
                  value={inwardVendorName}
                  onChange={(e) => setInwardVendorName(e.target.value)}
                  placeholder="उदा. मेवाड़ किसान मंडी"
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  चालान / बिल संदर्भ (Challan Ref)
                </label>
                <input
                  type="text"
                  value={inwardChallanRef}
                  onChange={(e) => setInwardChallanRef(e.target.value)}
                  placeholder="उदा. CHN-2026-991"
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 font-mono"
                />
              </div>

              <div className="md:col-span-2 lg:col-span-4 pt-2">
                <button
                  type="submit"
                  className="px-6 py-3 bg-cyan-800 hover:bg-cyan-700 text-white font-black rounded-xl shadow-md shadow-cyan-800/20 flex items-center gap-2 cursor-pointer transition-all"
                >
                  <PackagePlus className="w-4 h-4 text-emerald-300" />
                  <span>माल इनवर्ड करें व वेयरहाउस स्टॉक बढ़ाएं (+Add Stock)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: LIVE DASHLY WAREHOUSE STOCK REGISTER (ZERO VENDOR STOCK) */}
      {activeTab === 'inventory' && (
        <DashlyWarehouseStockRegister
          mode="branch"
          products={products}
          branchId={effectiveBranch}
          canEdit={true}
          initialStockFilter={stockStatusFilter}
          onOpenAddProductModal={() => setShowDashlyListingModal(true)}
          onAdjustStock={handleAdjustStock}
          onSaveShelfRack={handleSaveShelfRack}
          onSaveDeliveryFee={handleSaveProductDeliveryFee}
          actorName={warehouseStaffName}
          actorRole={warehouseStaffRole}
          canReceiveTransfers={true}
        />
      )}

      {/* TAB 5: INTER-HUB TRANSFERS */}
      {activeTab === 'transfers' && (
        <div className="space-y-6">
          <WarehouseStockTransferPanel
            mode="branch"
            branchId={effectiveBranch}
            dashlyProducts={products.filter(isDashlyOwnWarehouseProduct)}
            actorName={warehouseStaffName}
            actorRole={warehouseStaffRole}
            canReceive={true}
            onOpenNewTransferModal={() => setActiveTab('inventory')}
          />

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <Truck className="w-5 h-5 text-indigo-600" />
                <span>इंटर-हब वेयरहाउस ट्रांसफर प्रबंधन ({effectiveBranch} शाखा हब)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                शाखाओं के बीच माल की आवक व निकासी का प्रबंधन। 7-दिन सुनिश्चित डिलीवरी के तहत स्वतः अन्य हब से स्टॉक रिलीज का आदेश।
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* Outbound Transfers */}
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="font-extrabold text-slate-900 text-xs">
                    निकासी ट्रांसफर (Outbound from {effectiveBranch})
                  </span>
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-900 font-bold text-[10px] rounded-full">
                    लंबित: {outboundTransfers.filter((t) => t.status === 'PendingRelease').length}
                  </span>
                </div>

                {outboundTransfers.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">कोई निकासी ट्रांसफर नहीं</p>
                ) : (
                  outboundTransfers.map((t) => (
                    <div
                      key={t.transferId}
                      className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-slate-900">{t.transferId}</span>
                        <span className="text-[10px] font-bold text-slate-500">
                          गंतव्य: <strong>{t.destinationBranchId}</strong>
                        </span>
                      </div>
                      <div className="font-bold text-slate-800">
                        {t.items.map((i) => `${i.productName} (${i.quantity} Pcs)`).join(', ')}
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                        <span className="text-[11px] font-bold text-amber-800">
                          स्थिति: {t.status}
                        </span>
                        {t.status === 'PendingRelease' && (
                          <button
                            type="button"
                            onClick={() => handleReleaseTransfer(t.transferId)}
                            className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] rounded-lg shadow-2xs"
                          >
                            स्टॉक रिलीज करें
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Inbound Transfers */}
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="font-extrabold text-slate-900 text-xs">
                    आवक ट्रांसफर (Inbound to {effectiveBranch})
                  </span>
                  <span className="px-2 py-0.5 bg-indigo-100 text-indigo-900 font-bold text-[10px] rounded-full">
                    रास्ते में: {inboundTransfers.filter((t) => t.status === 'InTransit').length}
                  </span>
                </div>

                {inboundTransfers.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">कोई आवक ट्रांसफर नहीं</p>
                ) : (
                  inboundTransfers.map((t) => (
                    <div
                      key={t.transferId}
                      className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-slate-900">{t.transferId}</span>
                        <span className="text-[10px] font-bold text-slate-500">
                          स्रोत: <strong>{t.sourceBranchId}</strong>
                        </span>
                      </div>
                      <div className="font-bold text-slate-800">
                        {t.items.map((i) => `${i.productName} (${i.quantity} Pcs)`).join(', ')}
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                        <span className="text-[11px] font-bold text-indigo-800">
                          स्थिति: {t.status}
                        </span>
                        {t.status === 'InTransit' && (
                          <button
                            type="button"
                            onClick={() => handleReceiveTransfer(t.transferId)}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-lg shadow-2xs"
                          >
                            हब पर प्राप्त करें (+Restock)
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* TAB: DIRECT BULK PROCUREMENT & SUPPLIER LEDGER (Points 1, 2, 3, 4) */}
      {activeTab === 'procurement' && (
        <div className="space-y-4">
          {/* Top Control Bar & Sub-Tabs */}
          <div className="p-4 bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 text-white rounded-3xl shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 bg-black/25 text-amber-100 font-mono text-[11px] font-bold rounded-lg border border-white/20">
                    🏢 {effectiveBranch} थोक खरीद व सप्लायर खाता
                  </span>
                  <span className="px-2 py-0.5 bg-white text-amber-900 font-extrabold text-[10px] rounded-full">
                    केवल वेयरहाउस (वेंडर नहीं)
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black mt-1 tracking-tight flex items-center gap-2">
                  <span>थोक बायर हिसाब-किताब व बारकोड आवक</span>
                </h3>
                <p className="text-xs text-amber-100/90 max-w-2xl leading-relaxed mt-0.5">
                  सीधी थोक खरीद (खरीद भाव, बिल व उधार लेजर), लेज़र बारकोड गन ऑटो-डिटेक्ट, मेमोरी रेट्स और अनिवार्य स्टाफ डिजिटल मुहर।
                </p>
              </div>

              {/* Sub-view switches */}
              <div className="flex items-center gap-1.5 bg-black/20 p-1.5 rounded-2xl border border-white/10 shrink-0">
                <button
                  type="button"
                  onClick={() => setProcurementView('inward')}
                  className={`px-3 py-1.5 font-black text-xs rounded-xl transition-all flex items-center gap-1.5 ${
                    procurementView === 'inward'
                      ? 'bg-white text-amber-950 shadow-xs'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  <span>🔫 बारकोड गन इनवर्ड</span>
                </button>

                <button
                  type="button"
                  onClick={() => setProcurementView('invoices')}
                  className={`px-3 py-1.5 font-black text-xs rounded-xl transition-all flex items-center gap-1.5 ${
                    procurementView === 'invoices'
                      ? 'bg-white text-amber-950 shadow-xs'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>📑 आवक बिल ({branchInvoices.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setProcurementView('suppliers')}
                  className={`px-3 py-1.5 font-black text-xs rounded-xl transition-all flex items-center gap-1.5 ${
                    procurementView === 'suppliers'
                      ? 'bg-white text-amber-950 shadow-xs'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>👥 सप्लायर खाता ({branchSuppliers.length})</span>
                </button>
              </div>
            </div>

            {/* Point 4: Mandatory Staff Identity & Legal Audit Banner */}
            <div className="p-3 bg-black/25 rounded-2xl border border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center font-black">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] text-amber-200 font-bold uppercase tracking-wider">
                    🛡️ अनिवार्य स्टाफ ऑडिट सील (Staff Signature Stamp):
                  </div>
                  <div className="font-extrabold text-white text-xs">
                    {warehouseStaffName} <span className="font-mono text-amber-200">({warehouseStaffId})</span> · पद: {warehouseStaffRole}
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-amber-100 flex items-center gap-2 font-medium">
                <span className="px-2 py-0.5 bg-white/10 rounded-md font-mono">
                  हब: {effectiveBranch}
                </span>
                <span>⚖️ न्यायिक क्षेत्र: गाढ़ी कोर्ट, बांसवाड़ा | डिजिटल गैर-अस्वीकरण (Non-Repudiation) सक्रिय</span>
              </div>
            </div>
          </div>

          {/* SUB-VIEW 1: INWARD FORM WITH LASER BARCODE SCANNER */}
          {procurementView === 'inward' && (
            <div className="space-y-4">
              {/* Scan feedback alert */}
              {barcodeScanFeedback && (
                <div
                  className={`p-3 rounded-2xl border flex items-center justify-between text-xs font-bold transition-all ${
                    barcodeScanFeedback.isSuccess
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base">🔫</span>
                    <span>{barcodeScanFeedback.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBarcodeScanFeedback(null)}
                    className="p-1 hover:bg-black/5 rounded-md text-slate-500"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Step 1: Supplier & Invoice Header */}
              <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-amber-600" />
                    <span className="font-extrabold text-slate-900 text-sm">
                      1. थोक सप्लायर/बायर व बिल विवरण
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddSupplierModal(true)}
                    className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs rounded-xl border border-amber-300 transition-colors flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ नया सप्लायर/फर्म जोड़ें</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      सप्लायर/फर्म चुनें:
                    </label>
                    <select
                      value={selectedSupplierId}
                      onChange={(e) => setSelectedSupplierId(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      {branchSuppliers.map((sup) => (
                        <option key={sup.supplierId} value={sup.supplierId}>
                          {sup.firmName} ({sup.name}) · बकाया: ₹{sup.outstandingBalance}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      सप्लायर बिल / चालान क्रमांक:
                    </label>
                    <input
                      type="text"
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                      placeholder="उदा. INV-2026-904"
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      बिल दिनांक:
                    </label>
                    <input
                      type="date"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                {/* Selected Supplier Info & Smart Memory Items */}
                {(() => {
                  const currentSup = branchSuppliers.find((s) => s.supplierId === selectedSupplierId);
                  if (!currentSup) return null;
                  return (
                    <div className="p-3 bg-amber-50/60 rounded-2xl border border-amber-200 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-amber-950 text-sm">
                            {currentSup.firmName}
                          </span>
                          <span className="text-slate-500">| संपर्क: {currentSup.name} ({currentSup.phone})</span>
                          {currentSup.gstin && (
                            <span className="px-2 py-0.5 bg-white border border-amber-200 text-amber-800 rounded font-mono text-[10px]">
                              GST: {currentSup.gstin}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-600">कुल बकाया/उधार:</span>
                          <span
                            className={`font-black text-sm px-2.5 py-0.5 rounded-lg border ${
                              currentSup.outstandingBalance > 0
                                ? 'bg-rose-100 text-rose-950 border-rose-300'
                                : 'bg-emerald-100 text-emerald-950 border-emerald-300'
                            }`}
                          >
                            ₹{currentSup.outstandingBalance.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>

                      {/* Smart Memory: Previously supplied items */}
                      {currentSup.itemsSupplied && currentSup.itemsSupplied.length > 0 && (
                        <div className="pt-2 border-t border-amber-200/60">
                          <div className="text-[11px] font-black text-amber-900 mb-1.5 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                            <span>पूर्व खरीद मेमोरी (1-क्लिक में जोड़ें - खरीद भाव ऑटो-सेट):</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {currentSup.itemsSupplied.map((pi) => (
                              <button
                                key={pi.barcode}
                                type="button"
                                onClick={() => handleQuickAddSupplierItem(pi)}
                                className="px-2.5 py-1 bg-white hover:bg-amber-100 border border-amber-300 text-slate-800 font-bold text-[11px] rounded-lg transition-all shadow-2xs flex items-center gap-1.5 hover:scale-102"
                              >
                                <span className="font-mono text-[10px] text-amber-700">[{pi.barcode.slice(-4)}]</span>
                                <span>{pi.name}</span>
                                <span className="text-emerald-700 font-black">₹{pi.lastPurchasePrice}/{pi.unit}</span>
                                <Plus className="w-3 h-3 text-amber-700" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Step 2: Laser Barcode Scanner Gun Quick Entry (Point 2) */}
              <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <ScanLine className="w-4 h-4 text-emerald-600" />
                    <span className="font-extrabold text-slate-900 text-sm">
                      2. लेज़र बारकोड स्कैनर गन / त्वरित बारकोड इनपुट
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={playLaserBeep}
                      className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold rounded-lg border border-slate-300 flex items-center gap-1"
                      title="ध्वनि टेस्ट करें"
                    >
                      <Volume2 className="w-3 h-3 text-cyan-700" />
                      <span>बीप टेस्ट</span>
                    </button>
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold rounded-full">
                      गन तैयार (Enter पर ऑटो-ऐड)
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={barcodeGunInput}
                      onChange={(e) => setBarcodeGunInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleBarcodeGunScanSubmit(barcodeGunInput);
                        }
                      }}
                      placeholder="🔫 बारकोड गन से पैकेट स्कैन करें या बारकोड लिखकर Enter दबाएं..."
                      className="w-full pl-10 pr-24 py-3 bg-amber-50/40 border-2 border-amber-400 focus:border-amber-600 rounded-2xl font-mono text-sm font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:outline-none shadow-2xs"
                      autoFocus
                    />
                    <ScanLine className="w-5 h-5 text-amber-600 absolute left-3 top-3.5" />
                    <button
                      type="button"
                      onClick={() => handleBarcodeGunScanSubmit(barcodeGunInput)}
                      className="absolute right-2 top-2 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition-all shadow-2xs"
                    >
                      स्कैन / जोड़ें
                    </button>
                  </div>
                </div>

                {/* Fallback: Manual addition row if barcode not yet generated */}
                <div className="pt-2 border-t border-slate-100">
                  <details className="text-xs group">
                    <summary className="cursor-pointer font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 select-none">
                      <span>➕ यदि बारकोड नहीं है तो हाथ से सामान जोड़ें (मैनुअल एंट्री)</span>
                    </summary>
                    <div className="mt-2.5 p-3 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-2 sm:grid-cols-6 gap-2">
                      <div className="col-span-2">
                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                          सामान का नाम:
                        </label>
                        <input
                          type="text"
                          value={manualItemName}
                          onChange={(e) => setManualItemName(e.target.value)}
                          placeholder="उदा. ताजा टमाटर क्रेट"
                          className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                          खरीद भाव (₹):
                        </label>
                        <input
                          type="number"
                          value={manualPurchasePrice}
                          onChange={(e) => setManualPurchasePrice(Number(e.target.value))}
                          className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                          मात्रा (Qty):
                        </label>
                        <input
                          type="number"
                          value={manualQuantity}
                          onChange={(e) => setManualQuantity(Number(e.target.value))}
                          className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                          इकाई (Unit):
                        </label>
                        <select
                          value={manualUnit}
                          onChange={(e) => setManualUnit(e.target.value)}
                          className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs font-bold"
                        >
                          <option value="Pcs">Pcs (पीस)</option>
                          <option value="Kg">Kg (किलो)</option>
                          <option value="Litre">Litre (लीटर)</option>
                          <option value="Box">Box (पेटी)</option>
                          <option value="Packet">Packet (पैकेट)</option>
                        </select>
                      </div>
                      <div className="flex items-end">
                        <button
                          type="button"
                          onClick={handleAddManualItem}
                          className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-colors shadow-2xs"
                        >
                          जोड़ें
                        </button>
                      </div>
                    </div>
                  </details>
                </div>
              </div>

              {/* Step 3: Current Inward Batch Items Table */}
              <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-cyan-700" />
                    <span className="font-extrabold text-slate-900 text-sm">
                      3. आवक माल सूची ({inwardItems.length} SKU)
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-600">
                    कुल मात्रा: {inwardItems.reduce((s, it) => s + it.quantity, 0)} यूनिट्स
                  </span>
                </div>

                {inwardItems.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200">
                    <ScanLine className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-xs text-slate-600">
                      कोई सामान इनवर्ड सूची में नहीं है।
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      ऊपर लेज़र स्कैनर गन से बारकोड स्कैन करें या सप्लायर की पूर्व खरीद मेमोरी में से चुनें।
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 text-[11px] font-bold">
                          <th className="pb-2">बारकोड</th>
                          <th className="pb-2">सामान का नाम</th>
                          <th className="pb-2">श्रेणी</th>
                          <th className="pb-2">मात्रा</th>
                          <th className="pb-2">इकाई</th>
                          <th className="pb-2">खरीद भाव (₹)</th>
                          <th className="pb-2 text-right">कुल लागत (₹)</th>
                          <th className="pb-2 text-center">हटाएं</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {inwardItems.map((item, idx) => (
                          <tr key={`${item.barcode}-${idx}`} className="hover:bg-slate-50">
                            <td className="py-2.5 font-mono text-[11px] font-bold text-cyan-800">
                              {item.barcode}
                            </td>
                            <td className="py-2.5 font-extrabold text-slate-900">
                              <div className="flex items-center gap-1.5">
                                <span>{item.name}</span>
                                {item.previouslySupplied && (
                                  <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 text-[9px] font-bold rounded">
                                    मेमोरी रेट
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 text-slate-600 text-[11px]">
                              {item.category || 'General'}
                            </td>
                            <td className="py-2.5">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInwardItems((prev) => {
                                      const copy = [...prev];
                                      if (copy[idx].quantity > 1) {
                                        copy[idx].quantity -= 1;
                                        copy[idx].totalAmount = copy[idx].quantity * copy[idx].purchaseCost;
                                      }
                                      return copy;
                                    });
                                  }}
                                  className="w-5 h-5 bg-slate-100 hover:bg-slate-200 rounded flex items-center justify-center font-bold"
                                >
                                  -
                                </button>
                                <span className="font-mono font-black text-slate-900 w-6 text-center">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInwardItems((prev) => {
                                      const copy = [...prev];
                                      copy[idx].quantity += 1;
                                      copy[idx].totalAmount = copy[idx].quantity * copy[idx].purchaseCost;
                                      return copy;
                                    });
                                  }}
                                  className="w-5 h-5 bg-slate-100 hover:bg-slate-200 rounded flex items-center justify-center font-bold"
                                >
                                  +
                                </button>
                              </div>
                            </td>
                            <td className="py-2.5 text-slate-600 font-medium">
                              {item.unit}
                            </td>
                            <td className="py-2.5">
                              <div className="flex items-center gap-1">
                                <span>₹</span>
                                <input
                                  type="number"
                                  value={item.purchaseCost}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setInwardItems((prev) => {
                                      const copy = [...prev];
                                      copy[idx].purchaseCost = val;
                                      copy[idx].totalAmount = copy[idx].quantity * val;
                                      return copy;
                                    });
                                  }}
                                  className="w-20 p-1 bg-slate-50 border border-slate-300 rounded font-bold text-xs"
                                />
                              </div>
                            </td>
                            <td className="py-2.5 font-black text-slate-900 text-right">
                              ₹{item.totalAmount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setInwardItems((prev) => prev.filter((_, i) => i !== idx));
                                }}
                                className="text-rose-500 hover:text-rose-700 p-1"
                              >
                                <X className="w-4 h-4 mx-auto" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Step 4: Financial Settlement & Inward Commit */}
              <div className="p-5 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white rounded-3xl shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-amber-400" />
                    <span className="font-extrabold text-sm text-white">
                      4. बिल भुगतान व खाता बही समायोजन
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-slate-400 block">कुल खरीद बिल राशि</span>
                    <span className="text-2xl font-black text-amber-400">
                      ₹{inwardItems.reduce((s, it) => s + it.totalAmount, 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      भुगतान का तरीका:
                    </label>
                    <select
                      value={procurementPaymentMethod}
                      onChange={(e) =>
                        setProcurementPaymentMethod(
                          e.target.value as 'RTGS_NEFT' | 'CHEQUE' | 'CASH' | 'CREDIT_PENDING'
                        )
                      }
                      className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="RTGS_NEFT">RTGS / NEFT (बैंक ट्रांसफर)</option>
                      <option value="CHEQUE">चेक (Cheque)</option>
                      <option value="CASH">कैश (Cash)</option>
                      <option value="CREDIT_PENDING">उधार (पूरा बकाया)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      अभी चुकाई गई राशि (Paid ₹):
                    </label>
                    <input
                      type="number"
                      value={procurementPaidAmount}
                      onChange={(e) => setProcurementPaidAmount(Number(e.target.value))}
                      className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      UTR / चेक संदर्भ (Reference #):
                    </label>
                    <input
                      type="text"
                      value={procurementBankRef}
                      onChange={(e) => setProcurementBankRef(e.target.value)}
                      placeholder="उदा. UTR-SBI-8921"
                      className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div className="p-2.5 bg-slate-800/80 rounded-xl border border-slate-700/80">
                    <span className="text-[10px] text-slate-400 block font-bold">
                      सप्लायर बहीखाते में बकाया (उधार):
                    </span>
                    <span className="text-xl font-black text-rose-400 mt-1 block">
                      ₹{Math.max(
                        0,
                        inwardItems.reduce((s, it) => s + it.totalAmount, 0) - (Number(procurementPaidAmount) || 0)
                      ).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/10">
                  <div className="text-xs text-slate-300 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>
                      स्टाफ सील: <strong>{warehouseStaffName}</strong> (ID: {warehouseStaffId}) · {effectiveBranch} वेयरहाउस
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleCommitProcurementInward}
                    disabled={inwardItems.length === 0}
                    className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 disabled:opacity-50 text-white font-black text-sm rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>माल वेयरहाउस स्टॉक में इनवर्ड करें व लेजर अपडेट करें</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SUB-VIEW 2: PROCUREMENT INVOICES HISTORY */}
          {procurementView === 'invoices' && (
            <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h4 className="font-extrabold text-slate-900 text-sm">
                    थोक खरीद बिल व आवक रसीदें ({branchInvoices.length})
                  </h4>
                  <p className="text-xs text-slate-500">
                    {effectiveBranch} वेयरहाउस द्वारा सीधे थोक में खरीदे गए सभी माल के प्रमाणित बिल।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProcurementView('inward')}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition-colors shadow-2xs flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ नया बिल इनवर्ड करें</span>
                </button>
              </div>

              {branchInvoices.length === 0 ? (
                <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-2xl">
                  कोई थोक खरीद बिल दर्ज नहीं है।
                </div>
              ) : (
                <div className="space-y-3">
                  {branchInvoices.map((inv) => (
                    <div
                      key={inv.procurementId}
                      className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-amber-950 text-sm">
                            {inv.invoiceNumber}
                          </span>
                          <span className="text-slate-500">· {inv.invoiceDate || (inv.enteredAt ? inv.enteredAt.split('T')[0] : '2026-04-11')}</span>
                          <span className="px-2 py-0.5 bg-cyan-100 text-cyan-900 rounded font-bold text-[10px]">
                            हब: {inv.branchId}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-slate-900">
                            सप्लायर: <strong>{inv.supplierFirm}</strong>
                          </span>
                          <span className="text-slate-500">({inv.supplierName})</span>
                        </div>
                      </div>

                      {/* Items row */}
                      <div className="space-y-1.5 bg-white p-3 rounded-xl border border-slate-200">
                        <div className="text-[11px] font-bold text-slate-600 mb-1">
                          आवक सामान विवरण ({inv.items.length} SKU):
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {inv.items.map((it, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between p-1.5 bg-slate-50 rounded-lg text-[11px]"
                            >
                              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                <span className="font-mono text-cyan-700">[{it.barcode.slice(-4)}]</span>
                                <span>{it.name}</span>
                                <span className="text-slate-500">x{it.quantity} {it.unit}</span>
                              </div>
                              <span className="font-mono font-bold text-slate-900">
                                ₹{it.totalAmount.toLocaleString('en-IN')} (₹{it.purchaseCost}/{it.unit})
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Financials & Staff Seal */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200">
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-700">
                            कुल बिल: <strong>₹{inv.totalBillAmount.toLocaleString('en-IN')}</strong>
                          </span>
                          <span className="font-bold text-emerald-700">
                            चुकाया: ₹{inv.paidAmount.toLocaleString('en-IN')} ({inv.paymentMethod})
                          </span>
                          {inv.outstandingBalance > 0 && (
                            <span className="font-black text-rose-700 px-2 py-0.5 bg-rose-100 rounded">
                              बकाया (उधार): ₹{inv.outstandingBalance.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>

                        {/* Point 4: Non-repudiation Staff Seal */}
                        <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-100/70 border border-amber-300 rounded-xl text-[11px] font-bold text-amber-950">
                          <UserCheck className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                          <span>
                            ऑडिट सील: <strong>{inv.enteredByStaffName}</strong> (ID: {inv.enteredByStaffId} · {inv.enteredByStaffRole})
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-VIEW 3: SUPPLIERS LEDGER */}
          {procurementView === 'suppliers' && (
            <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h4 className="font-extrabold text-slate-900 text-sm">
                    थोक बायर / सप्लायर खाता बही ({branchSuppliers.length})
                  </h4>
                  <p className="text-xs text-slate-500">
                    हर सप्लायर का कुल माल आवक, चुकाया गया भुगतान और शेष उधारी हिसाब-किताब।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddSupplierModal(true)}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition-colors shadow-2xs flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ नया सप्लायर खाता खोलें</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {branchSuppliers.map((sup) => (
                  <div
                    key={sup.supplierId}
                    className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-[10px] font-bold font-mono text-cyan-800">
                          {sup.supplierId} · {sup.branchId} हब
                        </div>
                        <h5 className="font-black text-slate-900 text-base mt-0.5">
                          {sup.firmName}
                        </h5>
                        <p className="text-slate-600">
                          संपर्क: {sup.name} · 📞 {sup.phone}
                        </p>
                        {sup.gstin && (
                          <span className="inline-block mt-1 px-2 py-0.5 bg-white border border-slate-300 rounded font-mono text-[10px] text-slate-700">
                            GST: {sup.gstin}
                          </span>
                        )}
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] font-bold text-slate-500 block">
                          शेष बकाया (उधार):
                        </span>
                        <span
                          className={`text-xl font-black block mt-0.5 ${
                            sup.outstandingBalance > 0 ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          ₹{sup.outstandingBalance.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 text-center">
                      <div className="p-2 bg-white rounded-xl border border-slate-200">
                        <span className="text-[10px] text-slate-400 block font-bold">कुल खरीदा गया</span>
                        <span className="font-black text-slate-900">
                          ₹{sup.totalPurchaseAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-2 bg-white rounded-xl border border-slate-200">
                        <span className="text-[10px] text-slate-400 block font-bold">कुल चुकाया गया</span>
                        <span className="font-black text-emerald-700">
                          ₹{sup.totalPaidAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    {/* Previously supplied memory items */}
                    {sup.itemsSupplied && sup.itemsSupplied.length > 0 && (
                      <div className="pt-2 border-t border-slate-200">
                        <span className="text-[10px] font-black text-slate-700 block mb-1">
                          🧠 नियमित सप्लाई आइटम (स्मार्ट रेट्स):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {sup.itemsSupplied.map((pi) => (
                            <span
                              key={pi.barcode}
                              className="px-2 py-0.5 bg-white border border-slate-200 text-slate-700 font-bold text-[10px] rounded"
                            >
                              {pi.name}: ₹{pi.lastPurchasePrice}/{pi.unit}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">
                        पंजीकरण: {sup.createdAt}
                      </span>
                      {sup.outstandingBalance > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayModalSupplier(sup);
                            setPayAmount(sup.outstandingBalance);
                            setShowPayModal(true);
                          }}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors flex items-center gap-1"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>रुपये भुगतान करें (RTGS)</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MODAL 1: ADD NEW SUPPLIER */}
          {showAddSupplierModal && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h4 className="font-black text-slate-900 text-base flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-amber-600" />
                    <span>नया थोक सप्लायर खाता जोड़ें</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowAddSupplierModal(false)}
                    className="p-1 hover:bg-slate-100 rounded-lg text-slate-500"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">फर्म / व्यापार का नाम *</label>
                    <input
                      type="text"
                      value={newSupFirm}
                      onChange={(e) => setNewSupFirm(e.target.value)}
                      placeholder="उदा. पाटीदार ग्रेन एंड ऑइल मर्चेंट"
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">मालिक / संपर्क व्यक्ति *</label>
                    <input
                      type="text"
                      value={newSupName}
                      onChange={(e) => setNewSupName(e.target.value)}
                      placeholder="उदा. दिनेश पाटीदार"
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">मोबाइल नंबर *</label>
                      <input
                        type="tel"
                        value={newSupPhone}
                        onChange={(e) => setNewSupPhone(e.target.value)}
                        placeholder="9829012345"
                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">GSTIN (वैकल्पिक)</label>
                      <input
                        type="text"
                        value={newSupGst}
                        onChange={(e) => setNewSupGst(e.target.value)}
                        placeholder="08AAAAA0000A1Z5"
                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">वेयरहाउस हब आवंटन</label>
                    <div className="p-2.5 bg-slate-100 rounded-xl font-bold text-slate-800">
                      📍 {effectiveBranch} वेयरहाउस
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">पता / मंडी स्थान</label>
                    <input
                      type="text"
                      value={newSupAddress}
                      onChange={(e) => setNewSupAddress(e.target.value)}
                      placeholder="उदा. कृषि उपज मंडी, बांसवाड़ा"
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowAddSupplierModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
                  >
                    रद्द करें
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSupFirm.trim() || !newSupName.trim() || !newSupPhone.trim()) {
                        alert('कृपया फर्म का नाम, व्यक्ति का नाम और मोबाइल नंबर भरें।');
                        return;
                      }
                      const res = MallStore.addOrUpdateSupplier({
                        name: newSupName.trim(),
                        firmName: newSupFirm.trim(),
                        phone: newSupPhone.trim(),
                        gstin: newSupGst.trim() || '08AABCS9999F1Z1',
                        city: newSupAddress.trim() || `${effectiveBranch} मंडी`,
                        branchId: effectiveBranch,
                      });
                      if (res.success && res.supplier) {
                        setSelectedSupplierId(res.supplier.supplierId);
                        setShowAddSupplierModal(false);
                        setNewSupFirm('');
                        setNewSupName('');
                        setNewSupPhone('');
                        setNewSupGst('');
                        setNewSupAddress('');
                        setFeedbackMsg(`सप्लायर "${res.supplier.firmName}" सफलतापूर्वक पंजीकृत हुआ!`);
                      }
                    }}
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs"
                  >
                    सप्लायर खाता बनाएं
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* MODAL 2: RECORD PAYMENT AGAINST OUTSTANDING LEDGER */}
          {showPayModal && payModalSupplier && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h4 className="font-black text-slate-900 text-base flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-emerald-600" />
                    <span>सप्लायर को बकाया भुगतान दर्ज करें</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowPayModal(false)}
                    className="p-1 hover:bg-slate-100 rounded-lg text-slate-500"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-xs">
                  <div className="font-black text-amber-950 text-sm">
                    {payModalSupplier.firmName}
                  </div>
                  <div className="text-slate-600">
                    संपर्क: {payModalSupplier.name} ({payModalSupplier.phone})
                  </div>
                  <div className="mt-1 font-bold text-rose-700">
                    वर्तमान कुल बकाया: ₹{payModalSupplier.outstandingBalance.toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">भुगतान राशि (₹) *</label>
                    <input
                      type="number"
                      value={payAmount}
                      onChange={(e) => setPayAmount(Number(e.target.value))}
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-black text-slate-900 text-base"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">भुगतान माध्यम</label>
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as 'RTGS_NEFT' | 'CHEQUE' | 'CASH')}
                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                      >
                        <option value="RTGS_NEFT">RTGS / NEFT (बैंक ट्रांसफर)</option>
                        <option value="CHEQUE">चेक (Cheque)</option>
                        <option value="CASH">कैश (Cash)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">UTR / चेक नंबर</label>
                      <input
                        type="text"
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder="उदा. UTR-8921"
                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="p-2 bg-slate-100 rounded-xl text-[11px] text-slate-600 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
                    <span>भुगतान ऑपरेटर: {warehouseStaffName} ({warehouseStaffId})</span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowPayModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
                  >
                    रद्द करें
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (payAmount <= 0) {
                        alert('कृपया वैध भुगतान राशि भरें।');
                        return;
                      }
                      const res = MallStore.recordSupplierPayment({
                        supplierId: payModalSupplier.supplierId,
                        amount: payAmount,
                        paymentMethod: payMethod,
                        bankUtr: payRef.trim() || `UTR-${Date.now().toString().slice(-6)}`,
                        staffId: warehouseStaffId,
                        staffName: warehouseStaffName,
                        notes: `हब ऑपरेटर ${warehouseStaffName} द्वारा भुगतान`,
                      });
                      if (res.success) {
                        setShowPayModal(false);
                        setFeedbackMsg(
                          `सप्लायर ${payModalSupplier.firmName} को ₹${payAmount} का भुगतान दर्ज हुआ!`
                        );
                      }
                    }}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs"
                  >
                    भुगतान दर्ज करें
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Dashly Warehouse Own Product Listing Modal (Branded Scan vs Local Auto Barcode + Rack + Delivery Option) */}
      {showDashlyListingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-6">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">
                  Dashly वेयरहाउस प्रोडक्ट व बारकोड लिस्टिंग
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  शाखा: {effectiveBranch} वेयरहाउस (ब्रांडेड स्कैन या लोकल ऑटो बारकोड)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDashlyListingModal(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleDashlyAddProductSubmit} className="p-5 space-y-4 text-xs">
              {/* OK #3: Branded Scan-to-Save vs Local Auto-Barcode Mode */}
              <div className="space-y-2">
                <label className="block font-black text-slate-800">
                  1. बारकोड का प्रकार चुनें (Branded vs Local Item):
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDashlyBarcodeMode('branded')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      dashlyBarcodeMode === 'branded'
                        ? 'bg-indigo-50 border-indigo-600 ring-1 ring-indigo-500/30 text-indigo-950'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-black">🏷️ ब्रांडेड माल</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      कंपनी का छपा बारकोड गन से स्कैन करें
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDashlyBarcodeMode('local')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      dashlyBarcodeMode === 'local'
                        ? 'bg-amber-50 border-amber-600 ring-1 ring-amber-500/30 text-amber-950'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-black">⚡ लोकल / बिना बारकोड</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Dashly ऑटो नया बारकोड व नंबर बनाएगा
                    </div>
                  </button>
                </div>

                {dashlyBarcodeMode === 'branded' ? (
                  <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-1.5">
                    <label className="block font-bold text-indigo-950">
                      🔫 कंपनी बारकोड स्कैन करें (USB/Bluetooth गन से स्कैन करें या टाइप करें):
                    </label>
                    <input
                      type="text"
                      value={dashlyScannedBarcode}
                      onChange={(e) => setDashlyScannedBarcode(e.target.value)}
                      placeholder="उदा. 8901030841045 (पैकेट पर छपा बारकोड स्कैन करें)"
                      className="w-full px-3 py-2 bg-white border-2 border-indigo-400 rounded-xl font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                      required
                    />
                    <p className="text-[10px] text-indigo-800">
                      सिस्टम यही बारकोड सेव करेगा और बॉक्स पर चिपकाने के लिए बड़ा शॉर्ट नंबर (जैसे #1045) + बारकोड स्टीकर प्रिंट करेगा।
                    </p>
                  </div>
                ) : (
                  <div className="p-2.5 bg-amber-50/80 border border-amber-200 rounded-xl text-[11px] text-amber-950">
                    ⚡ सेव करते ही सिस्टम अपने आप एक यूनिक <strong>Dashly बारकोड (DSH-XXXX)</strong> व <strong>बड़ा बॉक्स नंबर</strong> बनाकर सेव कर देगा — फिर आप तुरंत बॉक्स व पीस के स्टीकर प्रिंट कर सकते हैं!
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">प्रोडक्ट का नाम (Product Name)</label>
                <input
                  type="text"
                  required
                  value={dashlyProdName}
                  onChange={(e) => setDashlyProdName(e.target.value)}
                  placeholder="उदा. Local Cotton Formal Pant (Size 32) या Dove Shampoo 650ml"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">कीमत / MRP (₹)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={dashlyProdPrice}
                    onChange={(e) => setDashlyProdPrice(e.target.value)}
                    placeholder="499"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">स्टॉक ({effectiveBranch})</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={dashlyProdStock}
                    onChange={(e) => setDashlyProdStock(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">रैक / बॉक्स लोकेशन</label>
                  <input
                    type="text"
                    value={dashlyShelfRack}
                    onChange={(e) => setDashlyShelfRack(e.target.value)}
                    placeholder="Rack B-3"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">कैटेगरी (Category)</label>
                <select
                  value={dashlyProdCategory}
                  onChange={(e) => setDashlyProdCategory(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="DailyNeeds">Daily Needs (दैनिक ज़रूरतें)</option>
                  <option value="GeneralCatalog">General Catalog (सामान्य कैटलॉग)</option>
                  <option value="MobileAccessories">Mobile & Accessories</option>
                  <option value="ClothingApparel">Clothing & Apparel</option>
                  <option value="BeautyCare">Beauty & Personal Care</option>
                  <option value="ToysGames">Toys & Games</option>
                  <option value="GiftingDecor">Gifting & Decor</option>
                  <option value="FestiveSeasonal">Festive & Seasonal</option>
                  <option value="SweetsMithai">Sweets & Mithai</option>
                  <option value="HotSnacks">Hot Snacks</option>
                </select>
              </div>

              {/* Delivery Charge Option during Dashly Warehouse Listing */}
              <div className="space-y-2 pt-1">
                <label className="block font-black text-slate-800">
                  डिलीवरी शुल्क विकल्प (Dashly Warehouse Delivery):
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                    dashlyDeliveryMode === 'free'
                      ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-500/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="dashlyDeliveryMode"
                    checked={dashlyDeliveryMode === 'free'}
                    onChange={() => setDashlyDeliveryMode('free')}
                    className="mt-0.5 accent-emerald-600"
                  />
                  <div>
                    <div className="font-bold text-emerald-950">🟢 डिलीवरी फ्री (₹0 — अभी डिफ़ॉल्ट व बेस्ट)</div>
                    <div className="text-[11px] text-emerald-800">
                      ग्राहक के बिल में कोई डिलीवरी चार्ज नहीं लिखा जाएगा।
                    </div>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                    dashlyDeliveryMode === 'paid'
                      ? 'border-amber-600 bg-amber-50 ring-1 ring-amber-500/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="dashlyDeliveryMode"
                    checked={dashlyDeliveryMode === 'paid'}
                    onChange={() => setDashlyDeliveryMode('paid')}
                    className="mt-0.5 accent-amber-600"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="font-bold text-amber-950">🚚 इस प्रोडक्ट पर डिलीवरी चार्ज लगेगा</div>
                    {dashlyDeliveryMode === 'paid' && (
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-700">डिलीवरी राशि (₹):</span>
                        <input
                          type="number"
                          min="1"
                          max="5000"
                          value={dashlyDeliveryFeeInput}
                          onChange={(e) => setDashlyDeliveryFeeInput(e.target.value)}
                          className="w-24 px-2.5 py-1.5 border border-amber-400 rounded-lg font-mono font-bold bg-white"
                        />
                      </div>
                    )}
                  </div>
                </label>
              </div>

              {/* Auto-open Sticker Print Modal Toggle */}
              <label className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={dashlyOpenStickerOnSave}
                  onChange={(e) => setDashlyOpenStickerOnSave(e.target.checked)}
                  className="w-4 h-4 accent-slate-900"
                />
                <span className="font-bold text-slate-800">
                  🖨️ सेव होते ही बॉक्स / पीस बारकोड स्टीकर प्रिंट विंडो खोलें
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowDashlyListingModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-xs cursor-pointer"
                >
                  सेव करें व पब्लिश करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Multi-Copy Real Code-128 Product Barcode Sticker Print Modal (OK #3) */}
      <ProductBarcodeStickerModal
        product={stickerModalProduct?.product || null}
        rackTag={stickerModalProduct?.rackTag}
        onClose={() => setStickerModalProduct(null)}
      />

      {/* Table-B Dedicated Tablet/Screen Kiosk Modal */}
      {showTableBKioskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-6xl max-h-[96vh] overflow-y-auto rounded-3xl shadow-2xl border border-slate-800">
            <TableBDispatchKiosk
              selectedBranchId={effectiveBranch}
              onClose={() => setShowTableBKioskModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
