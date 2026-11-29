import React, { useState } from 'react';
import {
  Store,
  Wallet,
  Barcode,
  PackagePlus,
  ArrowUpRight,
  Clock,
  Shield,
  CheckCircle,
  AlertTriangle,
  Building,
  Plus,
  Flame,
  Bell,
  Sparkles,
  Boxes,
  UserPlus,
  KeyRound,
  X,
  Printer,
  QrCode,
  FileSpreadsheet,
  FileText,
  Download,
  Calendar,
  MapPin,
  RotateCcw,
  Search,
  Package,
} from 'lucide-react';
import {
  User,
  Product,
  Order,
  ProductCategory,
  isOrderReturnedOrCancelled,
  WAREHOUSE_COUNTER_LOCATIONS,
} from '../types';
import { MallStore, isStoreClosedByTime, GROCERY_IMAGE } from '../services/store';
import { HotBatchBellModal } from './HotBatchBellModal';
import { WarehousePackingStation } from './WarehousePackingStation';
import { VendorAuthOnboardingModal } from './VendorAuthOnboardingModal';
import { ThermalParcelSticker } from './ThermalParcelSticker';
import { ProductBarcodeStickerModal } from './ProductBarcodeStickerModal';
import { extractShortCode, maskOrderNumber, maskParcelBarcode } from '../utils/parcelLabel';
import { useLanguage } from '../services/languageContext';

interface VendorPortalProps {
  users: User[];
  products: Product[];
  orders: Order[];
  onViewInvoice: (order: Order) => void;
}

export const VendorPortal: React.FC<VendorPortalProps> = ({
  users,
  products,
  orders,
  onViewInvoice,
}) => {
  const { t, isHindi } = useLanguage();
  // All registered vendors (Large & Small)
  const allVendors = users.filter((u) => u.role === 'LargeVendorWeb' || u.role === 'SmallVendorApp');
  const [selectedVendorId, setSelectedVendorId] = useState<string>(allVendors[0]?.userId || 'VEN-LARGE-01');
  const activeVendor = allVendors.find((u) => u.userId === selectedVendorId) || allVendors[0] || null;
  const [stickerModalProduct, setStickerModalProduct] = useState<Product | null>(null);

  const [activeTab, setActiveTab] = useState<'warehouse' | 'stock' | 'store' | 'tax_ca'>('warehouse');
  const [stockSearch, setStockSearch] = useState<string>('');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'IN_STOCK' | 'LOW' | 'OUT'>('ALL');

  // Vendor CA Tax & Commission Statement Filters
  const [taxDatePreset, setTaxDatePreset] = useState<'ALL' | 'THIS_MONTH' | 'LAST_MONTH' | 'CUSTOM'>('ALL');
  const [taxFromDate, setTaxFromDate] = useState<string>('');
  const [taxToDate, setTaxToDate] = useState<string>('');

  // New vs Existing Vendor Modal States
  const [isVendorAuthOpen, setIsVendorAuthOpen] = useState(false);
  const [vendorAuthTab, setVendorAuthTab] = useState<'new' | 'existing'>('new');

  // Modals & Forms
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>('1000');
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isHotBellOpen, setIsHotBellOpen] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [newProductMrp, setNewProductMrp] = useState<number>(249);
  const [newProductPrice, setNewProductPrice] = useState<number>(199);
  const [newProductStock, setNewProductStock] = useState<number>(30);
  const [newProductCategory, setNewProductCategory] = useState<ProductCategory>('DailyNeeds');
  const [addProductError, setAddProductError] = useState<string | null>(null);
  const [isGstUpgradeOpen, setIsGstUpgradeOpen] = useState(false);
  const [gstUpgradeInput, setGstUpgradeInput] = useState('');
  const [gstUpgradeError, setGstUpgradeError] = useState<string | null>(null);
  const [isFssaiEditOpen, setIsFssaiEditOpen] = useState(false);
  const [fssaiInput, setFssaiInput] = useState('');
  const [fssaiError, setFssaiError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedStickerOrder, setSelectedStickerOrder] = useState<Order | null>(null);

  if (!activeVendor) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 mx-auto flex items-center justify-center">
            <Store className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-slate-900">
              {isHindi ? 'डैशली सुपर मॉल — वेंडर पार्टनर पोर्टल' : 'Dashly Super Mall — Vendor Partner Portal'}
            </h1>
            <p className="text-sm text-slate-600 max-w-lg mx-auto">
              {isHindi
                ? 'अभी कोई वेंडर दुकान पंजीकृत नहीं है (फ्रेश 0-0 शुरुआत)। अपनी पहली दुकान जोड़ें और बांसवाड़ा, सागवाड़ा या डूंगरपुर में लाइव बिक्री शुरू करें।'
                : 'No vendor store is registered yet (fresh 0-0 launch). Register your first store to start selling live across Banswara, Sagwara, or Dungarpur.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setVendorAuthTab('new');
                setIsVendorAuthOpen(true);
              }}
              className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>{isHindi ? 'नई दुकान रजिस्टर करें' : 'Register New Store'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setVendorAuthTab('existing');
                setIsVendorAuthOpen(true);
              }}
              className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm inline-flex items-center gap-2"
            >
              <Store className="w-4 h-4" />
              <span>{isHindi ? 'वेंडर लॉगिन' : 'Vendor Login'}</span>
            </button>
          </div>
        </div>
        <VendorAuthOnboardingModal
          isOpen={isVendorAuthOpen}
          onClose={() => setIsVendorAuthOpen(false)}
          allVendors={allVendors}
          defaultTab={vendorAuthTab}
          onSelectVendor={(vId) => {
            setSelectedVendorId(vId);
            setStatusMessage('दुकान सफलतापूर्वक सक्रिय हुई!');
            setTimeout(() => setStatusMessage(null), 5000);
          }}
        />
      </div>
    );
  }

  // Lock #4A: Annual Turnover Compliance Status (₹35L Warning / ₹40L GSTIN Mandatory Lock)
  const turnoverStatus = MallStore.getVendorAnnualTurnoverStatus(activeVendor.userId);

  // Time-based closing check
  const isTimeClosed = isStoreClosedByTime(activeVendor.closingTime);
  const isCurrentlyOpen = !activeVendor.isClosed && !isTimeClosed && !activeVendor.isBlockedByAdmin;

  // Filter vendor's products & orders
  const vendorProducts = products.filter((p) => p.vendorId === activeVendor.userId);
  const vendorOrders = orders.filter((o) => o.vendorId === activeVendor.userId);

  // Live Vendor Stock Register Analytics (Sold vs Remaining, Low Stock <= 5, Out of Stock = 0, Total Stock Value)
  const soldQtyByProduct = vendorOrders.reduce<Record<string, number>>((acc, ord) => {
    if (isOrderReturnedOrCancelled(ord)) return acc;
    ord.items.forEach((it) => {
      acc[it.productId] = (acc[it.productId] || 0) + (it.quantity || 0);
    });
    return acc;
  }, {});

  const totalStockUnits = vendorProducts.reduce((sum, p) => sum + Math.max(0, p.stockQuantity || 0), 0);
  const totalSoldUnits = vendorProducts.reduce((sum, p) => sum + (soldQtyByProduct[p.productId] || 0), 0);
  const totalStockValue = vendorProducts.reduce(
    (sum, p) => sum + Math.max(0, p.stockQuantity || 0) * (p.price || 0),
    0
  );
  const outOfStockCount = vendorProducts.filter((p) => (p.stockQuantity || 0) <= 0).length;
  const lowStockCount = vendorProducts.filter((p) => (p.stockQuantity || 0) > 0 && (p.stockQuantity || 0) <= 5).length;
  const inStockCount = vendorProducts.filter((p) => (p.stockQuantity || 0) > 5).length;

  const filteredStockProducts = vendorProducts.filter((p) => {
    const qty = p.stockQuantity || 0;
    if (stockFilter === 'OUT' && qty > 0) return false;
    if (stockFilter === 'LOW' && (qty <= 0 || qty > 5)) return false;
    if (stockFilter === 'IN_STOCK' && qty <= 5) return false;
    if (stockSearch.trim()) {
      const q = stockSearch.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.productId.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleToggleOpenClose = () => {
    MallStore.toggleStoreStatus(activeVendor.userId);
  };

  const handleUpdateClosingTime = (time: string) => {
    MallStore.updateStoreClosingTime(activeVendor.userId, time);
  };

  const handleWithdrawal = () => {
    const amt = parseFloat(withdrawAmount);
    const res = MallStore.requestVendorWithdrawal(activeVendor.userId, amt);
    if (res.success) {
      setIsWithdrawOpen(false);
      setStatusMessage(`₹${amt} आपके बैंक खाते में ट्रांसफ़र हुआ! बैंक IMPS UTR: ${res.bankUtr || 'UTR-IMPS-SETTLED'} (गाढ़ी कोर्ट क्षेत्राधिकार)`);
      setTimeout(() => setStatusMessage(null), 6000);
    } else {
      setStatusMessage(`⚠️ ${res.error || 'बैंक निकासी असफल रही।'}`);
      setTimeout(() => setStatusMessage(null), 6000);
    }
  };

  const handleGstUpgrade = (e: React.FormEvent) => {
    e.preventDefault();
    setGstUpgradeError(null);
    const res = MallStore.upgradeVendorToGst(activeVendor.userId, gstUpgradeInput);
    if (res.success) {
      const cleanGstin = gstUpgradeInput.trim().toUpperCase();
      setIsGstUpgradeOpen(false);
      setGstUpgradeInput('');
      setStatusMessage(`✅ बधाई! आपका खाता GST पंजीकृत (GSTIN: ${cleanGstin}) में अपग्रेड हो गया है।`);
      setTimeout(() => setStatusMessage(null), 6000);
    } else {
      setGstUpgradeError(res.error || 'कृपया 15-अंकीय मान्य GSTIN दर्ज करें।');
    }
  };

  const handleFssaiSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFssaiError(null);
    const res = MallStore.updateVendorFssai(activeVendor.userId, fssaiInput);
    if (res.success) {
      const clean = fssaiInput.replace(/\D/g, '').trim();
      setIsFssaiEditOpen(false);
      setStatusMessage(
        clean
          ? `✅ FSSAI नंबर (${clean}) सफलतापूर्वक सेव हुआ! अब आपके प्रोडक्ट कार्ड पर "✅ FSSAI" बैज दिखेगा।`
          : 'FSSAI नंबर हटाया गया।'
      );
      setTimeout(() => setStatusMessage(null), 5000);
    } else {
      setFssaiError(res.error || 'कृपया 14 अंकों का मान्य FSSAI नंबर दर्ज करें।');
    }
  };

  const handleAddProduct = () => {
    setAddProductError(null);
    if (turnoverStatus.warningLevel === 'BLOCKED_40L') {
      setAddProductError(
        'आपकी सालाना Non-GST बिक्री ₹40,00,000 पार कर चुकी है। नई लिस्टिंग के लिए पहले ऊपर "GSTIN अपग्रेड करें" पर अपना 15-अंकीय GSTIN दर्ज करें।'
      );
      return;
    }
    if (!newProductName.trim()) {
      setAddProductError('कृपया प्रोडक्ट का नाम दर्ज करें।');
      return;
    }
    const prohibitedCheck = MallStore.checkProhibitedProductName(newProductName);
    if (!prohibitedCheck.allowed) {
      setAddProductError(
        prohibitedCheck.error ||
          'कानूनी रोक: यह उत्पाद डैशली सुपर मॉल पर लिस्ट नहीं किया जा सकता।'
      );
      return;
    }
    if (newProductMrp <= 0 || newProductPrice <= 0) {
      setAddProductError('कृपया मान्य छपी हुई MRP और बिक्री कीमत (₹1 या अधिक) दर्ज करें।');
      return;
    }
    if (newProductPrice > newProductMrp) {
      setAddProductError(
        `MRP सुरक्षा लॉक: बिक्री कीमत (₹${newProductPrice}) छपी हुई MRP (₹${newProductMrp}) से ज़्यादा नहीं हो सकती!`
      );
      return;
    }
    const newProd = MallStore.addProduct({
      vendorId: activeVendor.userId,
      name: newProductName.trim(),
      price: newProductPrice,
      mrp: newProductMrp,
      stockQuantity: newProductStock,
      categoryType: newProductCategory,
      photoUrl: GROCERY_IMAGE,
    });
    setIsAddProductOpen(false);
    setNewProductName('');
    setAddProductError(null);
    setStatusMessage(
      `✅ प्रोडक्ट "${newProd.name}" जोड़ा गया! (बिक्री: ₹${newProd.price} · MRP: ₹${newProd.mrp || newProd.price} · Barcode: ${newProd.barcode})`
    );
    setTimeout(() => setStatusMessage(null), 5000);
  };

  // Filtered Orders & Totals for Vendor Commission / TDS / TCS / CA Statement
  const storeState = MallStore.getState();
  const branchGstCfg = MallStore.getBranchSetting(activeVendor.branchId);

  const filteredTaxOrders = React.useMemo(() => {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime();

    return vendorOrders.filter((ord) => {
      const ordTime = new Date(ord.createdAt).getTime();
      if (taxDatePreset === 'THIS_MONTH') {
        return ordTime >= thisMonthStart;
      }
      if (taxDatePreset === 'LAST_MONTH') {
        return ordTime >= lastMonthStart && ordTime <= lastMonthEnd;
      }
      if (taxDatePreset === 'CUSTOM') {
        if (taxFromDate) {
          const fromMs = new Date(`${taxFromDate}T00:00:00`).getTime();
          if (ordTime < fromMs) return false;
        }
        if (taxToDate) {
          const toMs = new Date(`${taxToDate}T23:59:59`).getTime();
          if (ordTime > toMs) return false;
        }
      }
      return true;
    });
  }, [vendorOrders, taxDatePreset, taxFromDate, taxToDate]);

  const taxSummary = React.useMemo(() => {
    return filteredTaxOrders.reduce(
      (acc, ord) => {
        const isRet = isOrderReturnedOrCancelled(ord);
        acc.grossSales += ord.pricing.itemTotal;
        if (isRet) {
          acc.creditNoteReturnsTotal += ord.pricing.itemTotal;
          acc.creditNoteCount += 1;
        } else {
          acc.netTaxableSales += ord.pricing.itemTotal;
          acc.totalCommission += ord.pricing.platformCommission;
          acc.totalTds += ord.pricing.tdsAmount;
          acc.totalTcs += ord.pricing.tcsAmount;
          acc.totalNetPayout += ord.pricing.vendorPayout;
        }
        return acc;
      },
      {
        grossSales: 0,
        creditNoteReturnsTotal: 0,
        creditNoteCount: 0,
        netTaxableSales: 0,
        totalCommission: 0,
        totalTds: 0,
        totalTcs: 0,
        totalNetPayout: 0,
      }
    );
  }, [filteredTaxOrders]);

  const vendorLedgerEntries = React.useMemo(() => {
    return (storeState.ledgerTransactions || []).filter((lt) => lt.vendorId === activeVendor.userId);
  }, [storeState.ledgerTransactions, activeVendor.userId]);

  const handleDownloadCaCsv = () => {
    const esc = (v: string | number) => {
      const s = String(v ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const headerMeta = [
      ['Dashly Super Mall — Vendor CA Tax & GST/TDS/TCS Statement (With Credit Note Return Reversals)'],
      ['Shop Name', activeVendor.shopName, 'Vendor Name', activeVendor.name],
      ['Vendor GSTIN', activeVendor.gstin || 'Non-GST', 'Vendor PAN', activeVendor.panNumber || 'N/A'],
      ['City Hub', activeVendor.branchId, 'Hub GSTIN', branchGstCfg.gstin || 'Non-GST'],
      ['Return Policy', 'Commission = INR 0, TDS = INR 0, TCS = INR 0 reversed on Returned/Credit Note orders'],
      ['Exported At', new Date().toLocaleString('en-IN'), 'Period Filter', taxDatePreset],
      ['Gross Billed Sales (INR)', taxSummary.grossSales.toFixed(2), 'Less: Credit Note / Returns (INR)', taxSummary.creditNoteReturnsTotal.toFixed(2), 'Net Taxable Sales (INR)', taxSummary.netTaxableSales.toFixed(2)],
      [],
    ];
    const columns = [
      'Date',
      'Order ID',
      'Invoice Number',
      'Status',
      'Gross Billed (INR)',
      'Credit Note Return Deduction (INR)',
      'Net Taxable Sales (INR)',
      'Platform Commission (INR)',
      'TDS Sec 194-O 1% (INR)',
      'TCS GST Sec 52 1% (INR)',
      'Net Vendor Payout (INR)',
      'Credit Note Number',
    ];
    const rows = filteredTaxOrders.map((ord) => {
      const isRet = isOrderReturnedOrCancelled(ord);
      return [
        new Date(ord.createdAt).toLocaleDateString('en-IN'),
        ord.orderId,
        ord.invoice.invoiceNumber || `INV-${ord.orderId}`,
        ord.riderWorkflow.status,
        ord.pricing.itemTotal.toFixed(2),
        isRet ? `-${ord.pricing.itemTotal.toFixed(2)}` : '0.00',
        isRet ? '0.00' : ord.pricing.itemTotal.toFixed(2),
        isRet ? '0.00' : ord.pricing.platformCommission.toFixed(2),
        isRet ? '0.00' : ord.pricing.tdsAmount.toFixed(2),
        isRet ? '0.00' : ord.pricing.tcsAmount.toFixed(2),
        isRet ? '0.00' : ord.pricing.vendorPayout.toFixed(2),
        ord.creditNote.isIssued ? ord.creditNote.creditNoteNumber : '-',
      ];
    });
    const totalsRow = [
      'NET TOTAL',
      `${filteredTaxOrders.length} Orders (${taxSummary.creditNoteCount} Returns)`,
      '',
      '',
      taxSummary.grossSales.toFixed(2),
      `-${taxSummary.creditNoteReturnsTotal.toFixed(2)}`,
      taxSummary.netTaxableSales.toFixed(2),
      taxSummary.totalCommission.toFixed(2),
      taxSummary.totalTds.toFixed(2),
      taxSummary.totalTcs.toFixed(2),
      taxSummary.totalNetPayout.toFixed(2),
      '',
    ];

    const csvLines = [...headerMeta, columns, ...rows, totalsRow]
      .map((row) => row.map(esc).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csvLines}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Dashly_CA_GST_Statement_${activeVendor.userId}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMessage('✅ CA के लिए पूरा GST / TCS / TDS व कमीशन स्टेटमेंट (CSV/Excel) डाउनलोड हो गया!');
    setTimeout(() => setStatusMessage(null), 5000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Status banner */}
      {statusMessage && (
        <div className="bg-blue-50 border border-blue-300 text-blue-950 p-4 rounded-xl flex items-center justify-between shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-blue-600 shrink-0" />
            <p className="text-sm font-medium">{statusMessage}</p>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-blue-700 hover:text-blue-900 text-xs font-semibold px-2 py-1"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Vendor Profile Switcher & Header */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-600">
            <Building className="w-4 h-4" />
            <span>Merchant & Vendor Terminal</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            {activeVendor.shopName}
          </h1>
          <p className="text-xs text-slate-500">
            Proprietor: <span className="font-semibold text-slate-700">{activeVendor.name}</span> ·
            Phone: <span className="font-mono">{activeVendor.phone}</span> · Branch:{' '}
            <span className="font-semibold">{activeVendor.branchId}</span>
          </p>
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <span
              className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border ${
                (activeVendor.deliveryRadiusKM ?? (activeVendor.role === 'SmallVendorApp' ? 2 : 15)) <= 2
                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                  : 'bg-blue-50 text-blue-800 border-blue-200'
              }`}
            >
              📍 डिलीवरी दायरा: {activeVendor.deliveryRadiusKM ?? (activeVendor.role === 'SmallVendorApp' ? 2 : 15)} KM
            </span>
            {activeVendor.fssaiNumber ? (
              <span className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono">
                ✅ FSSAI: {activeVendor.fssaiNumber}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('store');
                  setFssaiInput(activeVendor.fssaiNumber || '');
                  setIsFssaiEditOpen(true);
                }}
                className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 cursor-pointer transition-colors"
              >
                + FSSAI जोड़ें (वैकल्पिक · ₹100/वर्ष)
              </button>
            )}
          </div>
        </div>

        {/* Vendor Selector & Fresh Batch Trigger */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={() => setIsHotBellOpen(true)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 transition-all animate-pulse"
          >
            <Flame className="w-4 h-4 text-amber-200" />
            <span>🔥 गरमा-गरम घंटी बजाएं</span>
          </button>

          {/* Vendor Selector Dropdown (Lists All Registered Vendors) & Onboarding Trigger */}
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={selectedVendorId}
              onChange={(e) => setSelectedVendorId(e.target.value)}
              className="px-3 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer max-w-[240px] truncate"
              title="सक्रिय वेंडर / दुकान चुनें"
            >
              {allVendors.map((v) => (
                <option key={v.userId} value={v.userId}>
                  {v.shopName} ({v.branchId} · {v.isGstRegistered ? 'GST' : 'Non-GST'})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setVendorAuthTab('new');
                setIsVendorAuthOpen(true);
              }}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-sm whitespace-nowrap"
              title="आधार व पैन से नई दुकान ऑनबोर्ड करें (ऑटो-जीएसटी)"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ नया वेंडर (आधार / GST ऑटो)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setVendorAuthTab('existing');
                setIsVendorAuthOpen(true);
              }}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-sm whitespace-nowrap"
              title="पुराना वेंडर लॉगिन"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>वेंडर लॉगिन</span>
            </button>
          </div>
        </div>
      </div>

      {/* LOCK #4A: Non-GST Compliance & ₹40L Annual Turnover Monitor */}
      {!activeVendor.isGstRegistered && (
        <div
          className={`rounded-2xl border p-4 sm:p-5 space-y-3 print:hidden ${
            turnoverStatus.warningLevel === 'BLOCKED_40L'
              ? 'bg-rose-50 border-rose-300 text-rose-950'
              : turnoverStatus.warningLevel === 'WARNING_35L'
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Shield
                  className={`w-4 h-4 shrink-0 ${
                    turnoverStatus.warningLevel === 'BLOCKED_40L'
                      ? 'text-rose-600'
                      : turnoverStatus.warningLevel === 'WARNING_35L'
                      ? 'text-amber-600'
                      : 'text-indigo-600'
                  }`}
                />
                <span className="text-xs font-black uppercase tracking-wider">
                  Non-GST वार्षिक टर्नओवर व सुरक्षा लॉक (सीमा ₹40 लाख)
                </span>
                <span className="text-[10px] font-mono font-bold bg-white/90 border border-slate-200 px-2 py-0.5 rounded">
                  PAN: {activeVendor.panNumber || 'N/A'}
                </span>
                <span className="text-[10px] font-mono font-bold bg-white/90 border border-slate-200 px-2 py-0.5 rounded">
                  Enrolment ID: {activeVendor.enrolmentId || 'अपडेट पेंडिंग'}
                </span>
              </div>
              <p className="text-[11px] opacity-90">
                {turnoverStatus.warningLevel === 'BLOCKED_40L' ? (
                  <strong className="text-rose-800">
                    🔒 ₹40 लाख सीमा पूर्ण: सरकारी नियम के अनुसार नई प्रोडक्ट लिस्टिंग लॉक है। बिक्री जारी रखने के लिए अपना 15-अंकीय GSTIN अपग्रेड करें।
                  </strong>
                ) : turnoverStatus.warningLevel === 'WARNING_35L' ? (
                  <strong className="text-amber-900">
                    ⚠️ चेतावनी: आपकी सालाना बिक्री ₹35 लाख पार कर चुकी है (₹{turnoverStatus.remainingBefore40L.toLocaleString('en-IN')} शेष)। ₹40 लाख से पहले GSTIN अपग्रेड कर लें।
                  </strong>
                ) : (
                  <span>
                    मौजूदा वित्त वर्ष बिक्री:{' '}
                    <strong className="font-mono">
                      ₹{turnoverStatus.annualTurnover.toLocaleString('en-IN')}
                    </strong>{' '}
                    / ₹40,00,000 ({turnoverStatus.percentOf40L}%) · 7-दिन रिटर्न अवधि के बाद मैनुअल बैंक भुगतान लागू
                  </span>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsGstUpgradeOpen((prev) => !prev);
                setGstUpgradeError(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-colors shadow-xs ${
                turnoverStatus.warningLevel === 'BLOCKED_40L'
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {isGstUpgradeOpen ? 'बंद करें' : 'GSTIN अपग्रेड करें'}
            </button>
          </div>

          {/* Turnover Progress Bar */}
          <div className="space-y-1">
            <div className="w-full h-2 bg-white/90 rounded-full overflow-hidden border border-slate-200/80">
              <div
                className={`h-full transition-all duration-300 ${
                  turnoverStatus.warningLevel === 'BLOCKED_40L'
                    ? 'bg-rose-600'
                    : turnoverStatus.warningLevel === 'WARNING_35L'
                    ? 'bg-amber-500'
                    : 'bg-indigo-600'
                }`}
                style={{ width: `${Math.max(2, turnoverStatus.percentOf40L)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-semibold opacity-75">
              <span>₹0</span>
              <span>₹35 लाख (अलर्ट)</span>
              <span>₹40 लाख (GSTIN अनिवार्य लॉक)</span>
            </div>
          </div>

          {/* Inline GSTIN Upgrade Form */}
          {isGstUpgradeOpen && (
            <form
              onSubmit={handleGstUpgrade}
              className="pt-2 border-t border-slate-200/70 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <input
                type="text"
                maxLength={15}
                placeholder="15-अंकीय GSTIN दर्ज करें (उदा. 08AABCU9603R1ZM)"
                value={gstUpgradeInput}
                onChange={(e) =>
                  setGstUpgradeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs whitespace-nowrap"
              >
                सत्यापित व अपग्रेड करें
              </button>
              {gstUpgradeError && (
                <div className="sm:w-full text-[11px] font-bold text-rose-700">
                  ❌ {gstUpgradeError}
                </div>
              )}
            </form>
          )}
        </div>
      )}

      {/* Primary Tab Switcher */}
      <div className="flex border-b border-slate-200 gap-2 flex-wrap print:hidden">
        <button
          onClick={() => setActiveTab('warehouse')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'warehouse'
              ? 'border-blue-600 text-blue-700 bg-blue-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Boxes className="w-4 h-4" />
          <span>
            {isHindi ? '📦 पैकिंग टेबल A-B' : '📦 Packing Table A-B'}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('stock')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'stock'
              ? 'border-indigo-600 text-indigo-800 bg-indigo-50/60 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Package className="w-4 h-4 text-indigo-600" />
          <span>{isHindi ? '📋 मेरा स्टॉक (Stock)' : '📋 My Stock Register'}</span>
          {outOfStockCount > 0 ? (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
              {outOfStockCount} खत्म
            </span>
          ) : lowStockCount > 0 ? (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
              {lowStockCount} कम
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
              {vendorProducts.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('store')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'store'
              ? 'border-blue-600 text-blue-700 bg-blue-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Store className="w-4 h-4" />
          <span>
            {isHindi
              ? '🏬 दुकान, ऑर्डर व वॉलेट लेजर'
              : '🏬 Store, Orders & Wallet Ledger'}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('tax_ca')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'tax_ca'
              ? 'border-emerald-600 text-emerald-800 bg-emerald-50/60 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
          <span>
            {isHindi
              ? '📊 कमीशन, TDS, TCS व CA GST स्टेटमेंट'
              : '📊 Commission, TDS, TCS & CA Statement'}
          </span>
        </button>
      </div>

      {activeTab === 'warehouse' ? (
        <WarehousePackingStation
          orders={orders}
          selectedBranchId={activeVendor.branchId}
          onViewInvoice={onViewInvoice}
        />
      ) : activeTab === 'stock' ? (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* 4 Summary KPI Cards: Total Stock, Total Sold, Low Stock Alert, Out of Stock + Stock Value */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setStockFilter('ALL')}
              className={`p-4 sm:p-5 rounded-2xl border text-left transition-all cursor-pointer ${
                stockFilter === 'ALL'
                  ? 'bg-indigo-50/80 border-indigo-400 ring-2 ring-indigo-500/15'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="text-[11px] font-bold text-slate-500">📦 कुल स्टॉक (Stock In-Hand)</div>
              <div className="text-2xl font-black text-slate-900 font-mono mt-1">
                {totalStockUnits} <span className="text-xs font-sans font-bold text-slate-500">पीस</span>
              </div>
              <div className="text-[11px] text-indigo-700 font-semibold mt-1">
                कुल {vendorProducts.length} आइटम · मूल्य ₹{totalStockValue.toLocaleString('en-IN')}
              </div>
            </button>

            <div className="p-4 sm:p-5 rounded-2xl border border-emerald-200 bg-emerald-50/50 text-left">
              <div className="text-[11px] font-bold text-emerald-800">✅ कुल बिका माल (Total Sold)</div>
              <div className="text-2xl font-black text-emerald-950 font-mono mt-1">
                {totalSoldUnits} <span className="text-xs font-sans font-bold text-emerald-700">पीस</span>
              </div>
              <div className="text-[11px] text-emerald-800 font-semibold mt-1">
                रिटर्न/कैंसल छोड़कर शुद्ध बिक्री
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStockFilter('LOW')}
              className={`p-4 sm:p-5 rounded-2xl border text-left transition-all cursor-pointer ${
                stockFilter === 'LOW'
                  ? 'bg-amber-100/80 border-amber-500 ring-2 ring-amber-500/20'
                  : 'bg-amber-50/60 border-amber-200 hover:bg-amber-100/60'
              }`}
            >
              <div className="text-[11px] font-bold text-amber-900">⚠️ कम स्टॉक अलर्ट (1–5 पीस)</div>
              <div className="text-2xl font-black text-amber-950 font-mono mt-1">
                {lowStockCount} <span className="text-xs font-sans font-bold text-amber-800">आइटम</span>
              </div>
              <div className="text-[11px] text-amber-800 font-semibold mt-1">
                क्लिक करके कम स्टॉक आइटम देखें
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStockFilter('OUT')}
              className={`p-4 sm:p-5 rounded-2xl border text-left transition-all cursor-pointer ${
                stockFilter === 'OUT'
                  ? 'bg-rose-100/80 border-rose-500 ring-2 ring-rose-500/20'
                  : 'bg-rose-50/60 border-rose-200 hover:bg-rose-100/60'
              }`}
            >
              <div className="text-[11px] font-bold text-rose-900">❌ स्टॉक खत्म (0 पीस)</div>
              <div className="text-2xl font-black text-rose-950 font-mono mt-1">
                {outOfStockCount} <span className="text-xs font-sans font-bold text-rose-800">आइटम</span>
              </div>
              <div className="text-[11px] text-rose-800 font-semibold mt-1">
                तुरंत नया स्टॉक भरें
              </div>
            </button>
          </div>

          {/* Dedicated Vendor Stock Register Card */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-7 space-y-5 shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-indigo-700">
                  <Barcode className="w-4 h-4" />
                  <span>मेरा स्टॉक रजिस्टर (Live Stock &amp; Barcode Register)</span>
                </div>
                <h2 className="text-xl font-black tracking-tight text-slate-900 mt-1">
                  कितना स्टॉक पड़ा है, कितना बिका और क्या खत्म हुआ
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  अगला ऑटो-बारकोड नंबर:{' '}
                  <span className="font-mono font-bold text-blue-600">
                    BC-{activeVendor.nextAutoBarcodeSeq}
                  </span>{' '}
                  · किसी भी सामान के सामने सीधे <strong>+1 / +10</strong> दबाकर या संख्या लिखकर स्टॉक तुरंत अपडेट करें।
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsAddProductOpen(true)}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-xs self-start lg:self-auto cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>+ नया सामान जोड़ें (Auto Barcode)</span>
              </button>
            </div>

            {/* Search & Quick Filter Bar */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={stockSearch}
                  onChange={(e) => setStockSearch(e.target.value)}
                  placeholder="सामान का नाम या बारकोड खोजें..."
                  className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                {[
                  { key: 'ALL' as const, label: `सभी (${vendorProducts.length})` },
                  { key: 'IN_STOCK' as const, label: `✅ पर्याप्त (${inStockCount})` },
                  { key: 'LOW' as const, label: `⚠️ कम स्टॉक (${lowStockCount})` },
                  { key: 'OUT' as const, label: `❌ खत्म (${outOfStockCount})` },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStockFilter(f.key)}
                    className={`px-3 py-1.5 rounded-xl font-bold text-[11px] border transition-colors cursor-pointer ${
                      stockFilter === f.key
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Stock Register Table */}
            <div className="border border-slate-200 rounded-2xl overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[720px]">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">सामान व बारकोड</th>
                    <th className="py-3 px-4">बिक्री मूल्य</th>
                    <th className="py-3 px-4 text-center">कितना बिका (Sold)</th>
                    <th className="py-3 px-4">कितना बचा (Stock In-Hand)</th>
                    <th className="py-3 px-4">स्थिति (Status)</th>
                    <th className="py-3 px-4 text-right">स्टॉक मूल्य</th>
                    <th className="py-3 px-4 text-right">स्टीकर</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStockProducts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 px-4 text-center text-slate-400 font-semibold">
                        इस फ़िल्टर में कोई सामान नहीं मिला।
                      </td>
                    </tr>
                  ) : (
                    filteredStockProducts.map((p) => {
                      const qty = Math.max(0, p.stockQuantity || 0);
                      const sold = soldQtyByProduct[p.productId] || 0;
                      const isOut = qty === 0;
                      const isLow = qty > 0 && qty <= 5;
                      return (
                        <tr
                          key={p.productId}
                          className={
                            isOut
                              ? 'bg-rose-50/40 hover:bg-rose-50/70'
                              : isLow
                              ? 'bg-amber-50/40 hover:bg-amber-50/70'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{p.name}</div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono text-[10.5px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                                {p.barcode}
                              </span>
                              <span className="text-[10.5px] text-slate-400">
                                {p.categoryType.replace(/([A-Z])/g, ' $1').trim()}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            ₹{p.price.toFixed(0)}
                            {p.mrp && p.mrp > p.price && (
                              <span className="block text-[10px] text-slate-400 line-through">
                                MRP ₹{p.mrp.toFixed(0)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 font-mono font-black text-emerald-800">
                              {sold} पीस
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  MallStore.updateProductStock(p.productId, Math.max(0, qty - 1))
                                }
                                className="w-6 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 font-black text-slate-700 cursor-pointer"
                                title="1 पीस घटाएं"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min="0"
                                value={qty}
                                onChange={(e) =>
                                  MallStore.updateProductStock(
                                    p.productId,
                                    Math.max(0, parseInt(e.target.value, 10) || 0)
                                  )
                                }
                                className="w-16 px-2 py-1 text-center text-xs font-mono font-black border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => MallStore.updateProductStock(p.productId, qty + 1)}
                                className="w-6 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 font-black text-slate-700 cursor-pointer"
                                title="1 पीस बढ़ाएं"
                              >
                                +
                              </button>
                              <button
                                type="button"
                                onClick={() => MallStore.updateProductStock(p.productId, qty + 10)}
                                className="px-2 h-7 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 font-mono font-bold text-[10.5px] text-indigo-800 cursor-pointer"
                                title="10 पीस नया स्टॉक जोड़ें"
                              >
                                +10
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {isOut ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10.5px] font-black bg-rose-100 text-rose-800 border border-rose-300">
                                ❌ स्टॉक खत्म
                              </span>
                            ) : isLow ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10.5px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                                ⚠️ कम स्टॉक
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                ✅ उपलब्ध (Live)
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-800">
                            ₹{(p.price * qty).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setStickerModalProduct(p)}
                              className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-[10px] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" />
                              <span>स्टीकर</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : activeTab === 'tax_ca' ? (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Vendor CA Tax Header & Export Toolbar */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-700">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Vendor Tax Passbook & CA Filing Statement</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
                  कमीशन, TDS (1%), TCS (1%) व GST हिसाब — CA एक्सपोर्ट सेंटर
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  फर्म: <strong>{activeVendor.shopName}</strong> · वेंडर GSTIN:{' '}
                  <span className="font-mono font-bold text-slate-800">
                    {activeVendor.gstin || 'Non-GST'}
                  </span>{' '}
                  · PAN:{' '}
                  <span className="font-mono font-bold text-slate-800">
                    {activeVendor.panNumber || 'N/A'}
                  </span>{' '}
                  · हब GSTIN ({activeVendor.branchId}):{' '}
                  <span className="font-mono font-bold text-emerald-800">
                    {branchGstCfg.gstin || 'Non-GST'}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 print:hidden">
                <button
                  type="button"
                  onClick={handleDownloadCaCsv}
                  className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs rounded-xl shadow-sm flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 text-amber-300" />
                  <span>📥 Excel / CSV डाउनलोड (CA के लिए)</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-amber-300" />
                  <span>🖨️ प्रिंट / PDF स्टेटमेंट</span>
                </button>
              </div>
            </div>

            {/* Date Filter Bar */}
            <div className="flex flex-wrap items-center gap-2 text-xs bg-slate-50 p-3.5 rounded-2xl border border-slate-200 print:hidden">
              <span className="font-bold text-slate-700 flex items-center gap-1.5 mr-1">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span>अवधि चुनें:</span>
              </span>
              {(
                [
                  { id: 'ALL', label: 'सभी ऑर्डर (All)' },
                  { id: 'THIS_MONTH', label: 'यह महीना (This Month)' },
                  { id: 'LAST_MONTH', label: 'पिछला महीना (Last Month)' },
                  { id: 'CUSTOM', label: 'कस्टम तारीख (Custom Dates)' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setTaxDatePreset(preset.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold border transition-colors cursor-pointer ${
                    taxDatePreset === preset.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}

              {taxDatePreset === 'CUSTOM' && (
                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  <input
                    type="date"
                    value={taxFromDate}
                    onChange={(e) => setTaxFromDate(e.target.value)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                  />
                  <span className="text-slate-400 font-bold">से</span>
                  <input
                    type="date"
                    value={taxToDate}
                    onChange={(e) => setTaxToDate(e.target.value)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                  />
                </div>
              )}
            </div>

            {/* 5 Tax & Deduction Summary Cards (Net after Credit Note Returns) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">
                  नेट कर-योग्य बिक्री ({filteredTaxOrders.length - taxSummary.creditNoteCount} वैध ऑर्डर)
                </span>
                <div className="text-xl font-black font-mono text-slate-900 mt-1">
                  ₹{taxSummary.netTaxableSales.toFixed(2)}
                </div>
                {taxSummary.creditNoteCount > 0 && (
                  <span className="text-[10px] text-rose-700 font-semibold block mt-0.5">
                    ग्रॉस ₹{taxSummary.grossSales.toFixed(0)} − रिटर्न CN ₹{taxSummary.creditNoteReturnsTotal.toFixed(0)}
                  </span>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200">
                <span className="text-[10px] font-bold uppercase text-blue-800 block">
                  नेट कमीशन ({activeVendor.isGstRegistered ? '10%' : '5%'})
                </span>
                <div className="text-xl font-black font-mono text-blue-900 mt-1">
                  ₹{taxSummary.totalCommission.toFixed(2)}
                </div>
                <span className="text-[10px] text-blue-700 block mt-0.5">रिटर्न पर ₹0 रिवर्स</span>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                <span className="text-[10px] font-bold uppercase text-amber-800 block">
                  नेट TDS (Sec 194-O · 1%)
                </span>
                <div className="text-xl font-black font-mono text-amber-950 mt-1">
                  ₹{taxSummary.totalTds.toFixed(2)}
                </div>
                <span className="text-[10px] text-amber-800 block mt-0.5">क्रेडिट नोट ऑटो-रिवर्स</span>
              </div>

              <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200">
                <span className="text-[10px] font-bold uppercase text-purple-800 block">
                  नेट TCS (GST Sec 52 · 1%)
                </span>
                <div className="text-xl font-black font-mono text-purple-950 mt-1">
                  ₹{taxSummary.totalTcs.toFixed(2)}
                </div>
                <span className="text-[10px] text-purple-800 block mt-0.5">GSTR-8 नेट सेल पर</span>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300">
                <span className="text-[10px] font-bold uppercase text-emerald-800 block">
                  नेट वेंडर पेआउट (Net Payable)
                </span>
                <div className="text-xl font-black font-mono text-emerald-900 mt-1">
                  ₹{taxSummary.totalNetPayout.toFixed(2)}
                </div>
              </div>
            </div>

            {taxSummary.creditNoteCount > 0 && (
              <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
                <span>
                  🔄 <strong>{taxSummary.creditNoteCount} रिटर्न/कैंसल क्रेडिट नोट (₹{taxSummary.creditNoteReturnsTotal.toFixed(2)})</strong>: इन पर Dashly कमीशन <strong>₹0</strong> कर दिया गया है तथा TDS व TCS ऑटो-रिवर्स हो गए हैं। CA को GSTR-1 (CDNR/Credit Note) में आसानी रहेगी।
                </span>
              </div>
            )}

            {/* Order-by-Order Tax Passbook Table */}
            <div className="border border-slate-200 rounded-2xl overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase">
                  <tr>
                    <th className="py-3 px-3">दिनांक</th>
                    <th className="py-3 px-3">ऑर्डर / इनवॉइस / CN</th>
                    <th className="py-3 px-3">स्थिति</th>
                    <th className="py-3 px-3 text-right">ग्रॉस / नेट बिक्री</th>
                    <th className="py-3 px-3 text-right">कमीशन</th>
                    <th className="py-3 px-3 text-right">TDS (1%)</th>
                    <th className="py-3 px-3 text-right">TCS (1%)</th>
                    <th className="py-3 px-3 text-right">नेट पेआउट</th>
                    <th className="py-3 px-3 text-right print:hidden">इनवॉइस</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTaxOrders.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-400">
                        चुनी गई अवधि में कोई ऑर्डर नहीं मिला।
                      </td>
                    </tr>
                  ) : (
                    filteredTaxOrders.map((ord) => {
                      const isRet = isOrderReturnedOrCancelled(ord);
                      return (
                      <tr key={ord.orderId} className={isRet ? 'bg-rose-50/40' : 'hover:bg-slate-50/70'}>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                          {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-mono font-bold text-slate-900">{ord.orderId}</div>
                          <div className="font-mono text-[10px] text-slate-500">
                            {ord.invoice.invoiceNumber || `INV-${ord.orderId}`}
                            {ord.creditNote.isIssued ? ` · CN: ${ord.creditNote.creditNoteNumber}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${isRet ? 'bg-rose-100 text-rose-800 border-rose-200' : 'bg-slate-100 text-slate-800 border-slate-200'}`}>
                            {ord.riderWorkflow.status.replace('_', ' ')}
                          </span>
                          {isRet && (
                            <div className="text-[10px] text-rose-700 font-bold mt-0.5">
                              रिटर्न: कमीशन ₹0 · टैक्स रिवर्स
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900">
                          {isRet ? (
                            <div>
                              <span className="line-through text-slate-400 text-[10px]">₹{ord.pricing.itemTotal.toFixed(2)}</span>
                              <div className="text-rose-700 font-bold">₹0.00 (CN)</div>
                            </div>
                          ) : (
                            `₹${ord.pricing.itemTotal.toFixed(2)}`
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-blue-700">
                          {isRet ? '₹0.00' : `-₹${ord.pricing.platformCommission.toFixed(2)}`}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-amber-800">
                          {isRet ? '₹0.00' : `-₹${ord.pricing.tdsAmount.toFixed(2)}`}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-purple-800">
                          {isRet ? '₹0.00' : `-₹${ord.pricing.tcsAmount.toFixed(2)}`}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-black text-emerald-700">
                          {isRet ? '₹0.00' : `₹${ord.pricing.vendorPayout.toFixed(2)}`}
                        </td>
                        <td className="py-3 px-3 text-right print:hidden">
                          <button
                            type="button"
                            onClick={() => onViewInvoice(ord)}
                            className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <FileText className="w-3 h-3 text-slate-500" />
                            <span>बिल</span>
                          </button>
                        </td>
                      </tr>
                    );
                    })
                  )}
                </tbody>
                {filteredTaxOrders.length > 0 && (
                  <tfoot className="bg-slate-900 text-white font-mono font-black">
                    <tr>
                      <td colSpan={3} className="py-3 px-3 text-xs">
                        नेट योग (Credit Note घटाने के बाद)
                      </td>
                      <td className="py-3 px-3 text-right">₹{taxSummary.netTaxableSales.toFixed(2)}</td>
                      <td className="py-3 px-3 text-right text-blue-300">
                        -₹{taxSummary.totalCommission.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right text-amber-300">
                        -₹{taxSummary.totalTds.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right text-purple-300">
                        -₹{taxSummary.totalTcs.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-300">
                        ₹{taxSummary.totalNetPayout.toFixed(2)}
                      </td>
                      <td className="print:hidden" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Vendor Ledger History (Escrow + Bank Payout UTRs) */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-3">
            <h3 className="text-base font-black text-slate-900">
              बैंक सेटलमेंट व एस्क्रो लेजर (Double-Entry UTR Passbook · {vendorLedgerEntries.length})
            </h3>
            {vendorLedgerEntries.length === 0 ? (
              <p className="text-xs text-slate-400">अभी कोई बैंक सेटलमेंट / एस्क्रो एंट्री दर्ज नहीं है।</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1 text-xs">
                {vendorLedgerEntries.map((lt) => (
                  <div
                    key={lt.txnId}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-mono font-bold text-slate-900">
                        {lt.txnId} · UTR: {lt.bankUtr}
                      </div>
                      <div className="text-[11px] text-slate-600">{lt.notes}</div>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <div className="font-mono font-black text-emerald-700">₹{lt.amount.toFixed(2)}</div>
                      <div className="text-[10px] text-slate-500">
                        {new Date(lt.timestamp).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Store Status & Operational Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Store Open/Closed Toggle */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Store className="w-5 h-5 text-blue-600" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Store Operating Status
              </span>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                isCurrentlyOpen
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {isCurrentlyOpen ? 'Accepting Orders' : 'Store Closed'}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <div>
              <div className="text-sm font-bold text-slate-900">
                {activeVendor.isClosed ? 'Manual Hold: Closed' : 'Manual Switch: Active'}
              </div>
              <div className="text-[11px] text-slate-500">
                Toggle instant visibility in catalog
              </div>
            </div>
            <button
              onClick={handleToggleOpenClose}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors shadow-2xs ${
                activeVendor.isClosed
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-800 text-white hover:bg-slate-900'
              }`}
            >
              {activeVendor.isClosed ? 'Open Store' : 'Close Store'}
            </button>
          </div>
        </div>

        {/* Store Closing Time Setter */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-600" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Auto-Closing Schedule
              </span>
            </div>
            {isTimeClosed && (
              <span className="text-[11px] font-bold text-rose-600 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                <span>Past Closing</span>
              </span>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <div>
              <div className="text-xs text-slate-500">Scheduled Cutoff Time:</div>
              <div className="text-sm font-bold font-mono text-slate-900">
                {activeVendor.closingTime} HRS
              </div>
            </div>
            <input
              type="time"
              value={activeVendor.closingTime}
              onChange={(e) => handleUpdateClosingTime(e.target.value)}
              className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
            />
          </div>
        </div>

        {/* Tax & GST Status Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-blue-600" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Tax & Commission Rate
            </span>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">GST / Enrolment:</span>
              <span className="font-semibold text-slate-900 font-mono text-right">
                {activeVendor.isGstRegistered
                  ? `GST (${activeVendor.gstin})`
                  : activeVendor.enrolmentId
                  ? `Enrolment (${activeVendor.enrolmentId})`
                  : 'Non-GST'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">डिलीवरी दायरा:</span>
              <span className="font-bold text-slate-900">
                {activeVendor.deliveryRadiusKM ?? (activeVendor.role === 'SmallVendorApp' ? 2 : 15)} KM (
                {(activeVendor.deliveryRadiusKM ?? (activeVendor.role === 'SmallVendorApp' ? 2 : 15)) <= 2
                  ? 'लोकल ताज़ा ज़ोन'
                  : 'सिटी-वाइड'}
                )
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">कमीशन · TCS / TDS:</span>
              <span className="font-mono text-slate-700">
                <strong className="text-blue-600">{activeVendor.isGstRegistered ? '10%' : '5%'}</strong> · TCS:{' '}
                {activeVendor.isGstRegistered ? '1%' : '0%'} · TDS: 1%
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <span className="text-slate-600">FSSAI (वैकल्पिक):</span>
              <div className="flex items-center gap-1.5">
                {activeVendor.fssaiNumber ? (
                  <span className="font-mono font-bold text-emerald-700">✅ {activeVendor.fssaiNumber}</span>
                ) : (
                  <span className="text-slate-400">दर्ज नहीं</span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setFssaiInput(activeVendor.fssaiNumber || '');
                    setFssaiError(null);
                    setIsFssaiEditOpen((prev) => !prev);
                  }}
                  className="text-[10.5px] font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  {isFssaiEditOpen ? 'बंद करें' : activeVendor.fssaiNumber ? 'बदलें' : 'जोड़ें'}
                </button>
              </div>
            </div>

            {isFssaiEditOpen && (
              <form onSubmit={handleFssaiSave} className="pt-2 space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    maxLength={14}
                    value={fssaiInput}
                    onChange={(e) => setFssaiInput(e.target.value.replace(/\D/g, '').slice(0, 14))}
                    placeholder="14 अंकों का FSSAI नंबर"
                    className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                  >
                    सेव करें
                  </button>
                </div>
                {fssaiError && <p className="text-[10.5px] font-bold text-rose-600">❌ {fssaiError}</p>}
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Financial Ledger & 7-Day Escrow Balances */}
      <div className="bg-linear-to-br from-slate-900 to-slate-800 text-white rounded-3xl p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-700/80 pb-6">
          <div>
            <div className="flex items-center gap-2 text-blue-400 text-xs font-semibold uppercase tracking-wider">
              <Wallet className="w-4 h-4" />
              <span>Vendor Financial Vault & Escrow</span>
            </div>
            <h2 className="text-2xl font-black tracking-tight mt-1">
              Wallet & Escrow Balance Overview
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              ऑर्डर डिलीवरी के बाद भुगतान 7-दिन एस्क्रो होल्ड में सुरक्षित रहता है, जिसके बाद एडमिन सत्यापन व मैनुअल बैंक पेआउट किया जाता है
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('tax_ca')}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-colors shadow-sm cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-amber-300" />
              <span>CA टैक्स स्टेटमेंट / डाउनलोड</span>
            </button>
            <button
              onClick={() => setIsWithdrawOpen(true)}
              disabled={activeVendor.availableWalletBalance <= 0}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-colors shadow-sm"
            >
              <span>Request Bank Payout</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 Financial Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-6">
          {/* Available Wallet Balance */}
          <div className="bg-slate-800/80 border border-slate-700/70 p-5 rounded-2xl">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">
              Available Wallet Balance
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400 mt-2">
              ₹{activeVendor.availableWalletBalance.toFixed(2)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Ready for immediate NEFT/IMPS bank transfer
            </p>
          </div>

          {/* 7-Day Escrow Hold Balance */}
          <div className="bg-slate-800/80 border border-slate-700/70 p-5 rounded-2xl">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">
              7-Day Escrow Hold Balance
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono text-amber-400 mt-2">
              ₹{activeVendor.escrowHoldBalance.toFixed(2)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Locked against customer return / dispute window
            </p>
          </div>

          {/* Total TDS Deducted */}
          <div className="bg-slate-800/80 border border-slate-700/70 p-5 rounded-2xl">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">
              Total TDS Deducted (1%)
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono text-slate-200 mt-2">
              ₹{activeVendor.totalTdsDeducted.toFixed(2)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 font-mono">
              Deposited under PAN {activeVendor.panNumber}
            </p>
          </div>

          {/* Total TCS Collected */}
          <div className="bg-slate-800/80 border border-slate-700/70 p-5 rounded-2xl">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">
              Total TCS Collected (1%)
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono text-slate-200 mt-2">
              ₹{activeVendor.totalTcsCollected.toFixed(2)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              GST Section 52 E-Commerce Collection
            </p>
          </div>
        </div>
      </div>

      {/* Compact Shortcut Bar to Dedicated Stock Register Tab (Zero Table Duplication) */}
      <div className="bg-indigo-50/70 rounded-2xl border border-indigo-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-indigo-950">
              📋 मेरा स्टॉक रजिस्टर ({vendorProducts.length} आइटम · {totalStockUnits} पीस उपलब्ध)
            </h3>
            <p className="text-xs text-indigo-900/80 mt-0.5">
              बिका माल: <strong>{totalSoldUnits} पीस</strong> · कम स्टॉक: <strong>{lowStockCount}</strong> · खत्म स्टॉक:{' '}
              <strong className={outOfStockCount > 0 ? 'text-rose-700' : ''}>{outOfStockCount}</strong> · कुल मूल्य:{' '}
              <strong className="font-mono">₹{totalStockValue.toLocaleString('en-IN')}</strong>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            पूरा स्टॉक रजिस्टर खोलें ➔
          </button>
          <button
            type="button"
            onClick={() => setIsAddProductOpen(true)}
            className="px-3.5 py-2 bg-white hover:bg-indigo-100 text-indigo-900 border border-indigo-300 font-bold text-xs rounded-xl flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>नया सामान</span>
          </button>
        </div>
      </div>

      {/* OK #2 (2B): Vendor Return Box — Self-Collection at Dashly Warehouse */}
      {(() => {
        const allVendorHandovers = (MallStore.getState().vendorReturnHandovers || []).filter(
          (h) => h.vendorId === activeVendor.userId
        );
        const readyHandovers = allVendorHandovers.filter((h) => h.status === 'ReadyAtWarehouse');
        const collectedHandovers = allVendorHandovers.filter((h) => h.status === 'CollectedByVendor');
        const whInfo =
          WAREHOUSE_COUNTER_LOCATIONS[activeVendor.branchId] ||
          WAREHOUSE_COUNTER_LOCATIONS.Banswara;

        return (
          <div className="bg-white rounded-3xl border-2 border-amber-300/80 p-6 sm:p-8 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-100 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-800">
                  <RotateCcw className="w-4 h-4 text-amber-600" />
                  <span>वेयरहाउस वेंडर रिटर्न बॉक्स (विकल्प 2B · सेल्फ-कलेक्शन)</span>
                </div>
                <h2 className="text-xl font-black tracking-tight text-slate-900 mt-1">
                  Dashly वेयरहाउस में जमा आपके रिटर्न पार्सल
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  ग्राहक का रिटर्न सीधे Dashly वेयरहाउस में QC पास होकर आपके बिन में रखा जाता है। नीचे दिया <strong>4-अंक का कलेक्शन OTP</strong> दिखाकर वेयरहाउस से अपना माल कलेक्ट करें।
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 font-black text-xs">
                  📦 कलेक्ट करने हेतु तैयार: {readyHandovers.length}
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 font-bold text-xs">
                  ✓ कलेक्ट हो चुके: {collectedHandovers.length}
                </span>
              </div>
            </div>

            {/* Warehouse Address Strip */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900">कलेक्शन वेयरहाउस पता ({activeVendor.branchId}): </span>
                  <span className="text-slate-600">{whInfo.address}</span>
                </div>
              </div>
              <span className="font-mono font-bold text-[11px] bg-white px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 shrink-0">
                ⏰ {whInfo.timing}
              </span>
            </div>

            {readyHandovers.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-xs bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">
                वर्तमान में वेयरहाउस के वेंडर रिटर्न बॉक्स में आपका कोई लंबित रिटर्न आइटम नहीं है।
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {readyHandovers.map((hb) => (
                  <div
                    key={hb.handoverId}
                    className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 via-white to-orange-50/40 border-2 border-amber-300 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-amber-200/70 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 bg-slate-900 text-amber-300 font-mono font-black rounded-lg">
                          {hb.binSlot}
                        </span>
                        <span className="font-mono font-bold text-slate-800">{hb.handoverId}</span>
                      </div>
                      <span className="px-2 py-0.5 bg-amber-200 text-amber-950 font-black text-[10px] rounded-full">
                        वेयरहाउस में तैयार
                      </span>
                    </div>

                    <div>
                      <div className="font-black text-slate-900 text-sm">
                        {hb.itemName} (×{hb.quantity})
                      </div>
                      <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                        बारकोड: <strong>{hb.itemBarcode}</strong> · ऑर्डर: {hb.originalOrderId}
                      </div>
                      <div className="text-[11px] text-rose-700 font-medium mt-1">
                        कारण: {hb.reason}
                      </div>
                    </div>

                    {/* Prominent 4-Digit Collection OTP Box */}
                    <div className="p-3 bg-slate-900 text-white rounded-xl flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          वेयरहाउस कलेक्शन OTP (स्टाफ को बताएं)
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">
                          बिन {hb.binSlot} से माल लेते समय यह कोड दिखाएं
                        </div>
                      </div>
                      <div className="px-3.5 py-1.5 bg-amber-400 text-slate-950 font-mono font-black text-xl tracking-widest rounded-xl shadow-xs">
                        {hb.collectionOtp}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {collectedHandovers.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="text-xs font-extrabold text-slate-700">
                  हाल ही में कलेक्ट किए गए रिटर्न ({collectedHandovers.length}):
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  {collectedHandovers.slice(0, 4).map((hb) => (
                    <div
                      key={hb.handoverId}
                      className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {hb.itemName} (×{hb.quantity})
                        </div>
                        <div className="text-[10px] font-mono text-slate-600">
                          {hb.handoverId} · बारकोड: {hb.itemBarcode} · प्राप्तकर्ता: {hb.collectedByName || activeVendor.name}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 bg-emerald-200 text-emerald-950 font-black text-[10px] rounded-full shrink-0">
                        ✓ कलेक्टेड
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}



      {/* Vendor Orders & Fulfillment */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Orders Handled by Your Store
            </h2>
            <p className="text-xs text-slate-500">
              Attach parcel barcode stickers before handover to riders
            </p>
          </div>
          <span className="text-xs font-mono font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-lg">
            {vendorOrders.length} Orders
          </span>
        </div>

        {vendorOrders.length === 0 ? (
          <div className="text-center py-8 text-slate-400 text-sm">
            No orders assigned to your store yet.
          </div>
        ) : (
          <div className="space-y-3">
            {vendorOrders.map((ord) => {
              const shortCode = extractShortCode(ord.riderWorkflow.parcelBarcode, ord.orderId);
              const maskedOrder = maskOrderNumber(ord.orderId);
              const maskedParcel = maskParcelBarcode(ord.riderWorkflow.parcelBarcode);

              return (
                <div
                  key={ord.orderId}
                  className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs transition-all"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Prominent Bold 3-4 Digit Short Code (as requested by user) */}
                      <span className="font-mono font-black text-sm px-2.5 py-1 rounded-xl bg-amber-300 text-slate-950 border border-amber-400 shadow-xs flex items-center gap-1.5">
                        <span className="text-[10px] text-amber-950 font-bold uppercase tracking-wider">पार्सल कोड:</span>
                        <span className="text-base font-black tracking-tight">{shortCode}</span>
                      </span>

                      {/* Masked Order ID (front digits masked for privacy) */}
                      <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
                        {maskedOrder}
                      </span>

                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                        {ord.riderWorkflow.status.replace('_', ' ')}
                      </span>

                      {ord.deliverySpeedSummary && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                          {ord.deliverySpeedSummary}
                        </span>
                      )}
                    </div>

                    <div className="text-slate-500 flex flex-wrap items-center gap-2 pt-0.5">
                      <span>ग्राहक: {ord.customer.name}</span>
                      <span>·</span>
                      <span className="font-mono text-slate-600 font-semibold flex items-center gap-1">
                        पार्सल: <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-800">{maskedParcel}</code>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 self-end sm:self-auto">
                    <div className="text-right">
                      <div className="font-mono font-bold text-slate-900 text-sm">
                        Net Payout: ₹{ord.pricing.vendorPayout.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Commission: ₹{ord.pricing.platformCommission.toFixed(2)}
                      </div>
                    </div>

                    {/* Print Parcel Thermal Sticker Button matching photo */}
                    <button
                      type="button"
                      onClick={() => setSelectedStickerOrder(ord)}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all transform active:scale-95"
                    >
                      <Printer className="w-3.5 h-3.5 text-amber-400" />
                      <span>पार्सल स्टीकर प्रिंट</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onViewInvoice(ord)}
                      className="px-3 py-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 font-medium text-slate-700 transition-colors"
                    >
                      View Invoice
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

      {/* Withdrawal Modal */}
      {isWithdrawOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white p-6">
              <h3 className="text-lg font-bold">Request Bank Withdrawal</h3>
              <p className="text-xs text-slate-400 mt-1">
                Transfer matured funds to registered bank account
              </p>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">Available for Withdrawal</label>
                <div className="text-xl font-black font-mono text-emerald-600">
                  ₹{activeVendor.availableWalletBalance.toFixed(2)}
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Withdrawal Amount (₹)</label>
                <input
                  type="number"
                  min="100"
                  max={activeVendor.availableWalletBalance}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                />
              </div>
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-slate-700 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span>बैंक: {activeVendor.bankName || 'बैंक विवरण अपडेट नहीं'}</span>
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    PAN Verified: {activeVendor.panNumber || 'ABCDE1234F'}
                  </span>
                </div>
                <div>
                  खाता सं.:{' '}
                  {activeVendor.bankAccountNumber
                    ? `•••• ${activeVendor.bankAccountNumber.slice(-4)}`
                    : 'मास्टर एडमिन से अपडेट कराएं'}{' '}
                  · IFSC: {activeVendor.bankIfscCode || 'PENDING'}
                </div>
                <div>
                  लाभार्थी नाम: {activeVendor.bankAccountHolder || activeVendor.name} ({activeVendor.shopName})
                </div>
                <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-200">
                  🔒 एंटी-फ्रॉड UTR लॉक: 7-दिन रिटर्न अवधि पूर्ण होने पर मास्टर एडमिन के Bulk पेआउट बैच या IMPS से सीधा बैंक भुगतान। क्षेत्राधिकार: <strong>गाढ़ी कोर्ट</strong>।
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsWithdrawOpen(false)}
                  className="w-1/2 py-2 border border-slate-300 rounded-lg font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleWithdrawal}
                  className="w-1/2 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
                >
                  Confirm Payout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {isAddProductOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white p-6">
              <h3 className="text-lg font-bold">Add Item to Store Catalog</h3>
              <p className="text-xs text-slate-400 mt-1">
                Auto-assigned next barcode sequence: BC-{activeVendor.nextAutoBarcodeSeq}
              </p>
            </div>
            <div className="p-6 space-y-4 text-xs">
              {turnoverStatus.warningLevel === 'BLOCKED_40L' && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    ₹40 लाख Non-GST सीमा पूर्ण: नई प्रोडक्ट लिस्टिंग लॉक है। कृपया पहले ऊपर &ldquo;GSTIN अपग्रेड करें&rdquo; से अपना GSTIN जोड़ें।
                  </span>
                </div>
              )}

              {addProductError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{addProductError}</span>
                </div>
              )}

              <div>
                <label className="block text-slate-600 font-bold mb-1">प्रोडक्ट का नाम (Product Title) *</label>
                <input
                  type="text"
                  placeholder="e.g. Banswara Pure Basmati Rice 5kg"
                  value={newProductName}
                  onChange={(e) => {
                    setNewProductName(e.target.value);
                    if (addProductError) setAddProductError(null);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                />
              </div>

              {/* LOCK #4B: Printed MRP Cap + Selling Price + Initial Stock */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">छपी हुई MRP (₹) *</label>
                  <input
                    type="number"
                    min={1}
                    value={newProductMrp}
                    onChange={(e) => {
                      setNewProductMrp(parseFloat(e.target.value) || 0);
                      if (addProductError) setAddProductError(null);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">बिक्री कीमत (₹) *</label>
                  <input
                    type="number"
                    min={1}
                    value={newProductPrice}
                    onChange={(e) => {
                      setNewProductPrice(parseFloat(e.target.value) || 0);
                      if (addProductError) setAddProductError(null);
                    }}
                    className={`w-full px-3 py-2 border rounded-lg font-mono focus:ring-2 focus:outline-none ${
                      newProductMrp > 0 && newProductPrice > newProductMrp
                        ? 'border-rose-400 bg-rose-50 text-rose-900 focus:ring-rose-500/20'
                        : 'border-slate-300 focus:ring-blue-500/20'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">प्रारंभिक स्टॉक</label>
                  <input
                    type="number"
                    min={0}
                    value={newProductStock}
                    onChange={(e) => setNewProductStock(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                  />
                </div>
              </div>

              {/* Live MRP Cap Validation & Commission Preview */}
              {newProductMrp > 0 && newProductPrice > newProductMrp ? (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-[11px] font-bold">
                  ❌ सुरक्षा लॉक #4: बिक्री कीमत (₹{newProductPrice}) छपी हुई MRP (₹{newProductMrp}) से ज़्यादा नहीं हो सकती!
                </div>
              ) : (
                newProductPrice > 0 && (
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 text-[11px] space-y-0.5">
                    <div className="font-bold">
                      💰 कमीशन नियम: सीधा बिक्री कीमत ₹{newProductPrice} पर 10% कमीशन (₹
                      {(Math.round(newProductPrice * 0.1 * 100) / 100).toFixed(2)}) · अनुमानित वेंडर राशि: ₹
                      {(Math.round(newProductPrice * 0.9 * 100) / 100).toFixed(2)}
                    </div>
                    <div className="text-[10px] text-blue-800">
                      वेंडर के खरीद भाव से कोई लेना-देना नहीं · हर सेल का पैसा 7-दिन रिटर्न अवधि के बाद मैनुअल बैंक खाते में जाएगा।
                    </div>
                  </div>
                )
              )}

              <div>
                <label className="block text-slate-600 font-bold mb-1">Category</label>
                <select
                  value={newProductCategory}
                  onChange={(e) => setNewProductCategory(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                >
                  <option value="HotSnacks">🔥 Hot Snacks (समोसा, कचौरी, पोहा)</option>
                  <option value="SweetsMithai">🍯 Sweets & Mithai (मिठाई)</option>
                  <option value="MobileAccessories">📱 Mobile & Accessories (मोबाइल एक्सेसरीज़)</option>
                  <option value="DailyNeeds">Daily Needs (दैनिक ज़रूरतें)</option>
                  <option value="FestiveSeasonal">Festive & Seasonal (त्योहार व सीज़नल)</option>
                  <option value="BeautyCare">Beauty & Personal Care (सौंदर्य)</option>
                  <option value="ClothingApparel">Clothing & Apparel (कपड़े व परिधान)</option>
                  <option value="ToysGames">Toys & Games (खिलौने व खेल)</option>
                  <option value="GiftingDecor">Gifting & Decor (उपहार व सज्जा)</option>
                  <option value="GeneralCatalog">General Catalog (सामान्य कैटलॉग)</option>
                </select>
              </div>

              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-semibold">
                🚚 ग्राहक डिलीवरी नीति: सभी वेंडर उत्पादों पर डिलीवरी हमेशा फ्री (₹0) रहती है।
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddProductOpen(false);
                    setAddProductError(null);
                  }}
                  className="w-1/2 py-2 border border-slate-300 rounded-lg font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    turnoverStatus.warningLevel === 'BLOCKED_40L' ||
                    newProductPrice <= 0 ||
                    newProductMrp <= 0 ||
                    newProductPrice > newProductMrp
                  }
                  onClick={handleAddProduct}
                  className="w-1/2 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-lg font-bold"
                >
                  Save & Publish
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New vs Existing Vendor Smart Auth & Onboarding Modal */}
      <VendorAuthOnboardingModal
        isOpen={isVendorAuthOpen}
        onClose={() => setIsVendorAuthOpen(false)}
        allVendors={allVendors}
        defaultTab={vendorAuthTab}
        onSelectVendor={(vId) => {
          setSelectedVendorId(vId);
          setStatusMessage('दुकान सफलतापूर्वक सक्रिय हुई!');
          setTimeout(() => setStatusMessage(null), 5000);
        }}
      />

      {/* Fresh Hot Snacks Bell Alert Modal */}
      <HotBatchBellModal
        isOpen={isHotBellOpen}
        onClose={() => setIsHotBellOpen(false)}
        branchId={activeVendor.branchId}
        vendorShopName={activeVendor.shopName}
        vendorLocation={activeVendor.location}
      />

      {/* Product Barcode Sticker Print Modal (Global across all tabs) */}
      <ProductBarcodeStickerModal
        product={stickerModalProduct}
        onClose={() => setStickerModalProduct(null)}
      />

      {/* Thermal Parcel Label Print Modal (Exact photo layout) */}
      {selectedStickerOrder && (
        <ThermalParcelSticker
          order={selectedStickerOrder}
          onClose={() => setSelectedStickerOrder(null)}
        />
      )}
    </div>
  );
};
