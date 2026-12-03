import React, { useMemo, useState } from 'react';
import {
  Search,
  Printer,
  Download,
  Plus,
  Minus,
  AlertTriangle,
  Package,
  Boxes,
  MapPin,
  Layers,
  IndianRupee,
  CheckCircle,
  Truck,
} from 'lucide-react';
import { Product, ProductCategory } from '../types';
import { extractProductShortNumber } from '../utils/code128Barcode';
import { ProductBarcodeStickerModal } from './ProductBarcodeStickerModal';
import {
  WarehouseStockTransferModal,
  WarehouseStockTransferPanel,
} from './WarehouseStockTransferPanel';

const HUB_CITIES = [
  { id: 'Banswara', labelHi: 'बांसवाड़ा', labelEn: 'Banswara' },
  { id: 'Sagwara', labelHi: 'सागवाड़ा', labelEn: 'Sagwara' },
  { id: 'Dungarpur', labelHi: 'डूंगरपुर', labelEn: 'Dungarpur' },
] as const;

const CATEGORY_META: Record<
  ProductCategory,
  { labelHi: string; icon: string }
> = {
  ClothingApparel: { labelHi: 'कपड़े / पैंट-शर्ट-जूते', icon: '👕' },
  BeautyCare: { labelHi: 'ब्यूटी व शैम्पू', icon: '🧴' },
  DailyNeeds: { labelHi: 'डेली नीड्स (दैनिक ज़रूरतें)', icon: '🛍️' },
  MobileAccessories: { labelHi: 'मोबाइल एक्सेसरीज़', icon: '📱' },
  ToysGames: { labelHi: 'खिलौने व गेम्स', icon: '🧸' },
  GiftingDecor: { labelHi: 'गिफ्ट व सजावट', icon: '🎁' },
  FestiveSeasonal: { labelHi: 'त्योहारी सामान', icon: '🪔' },
  HotSnacks: { labelHi: 'नाश्ता / स्नैक्स', icon: '🥟' },
  SweetsMithai: { labelHi: 'मिठाई', icon: '🍬' },
  GeneralCatalog: { labelHi: 'अन्य वेयरहाउस आइटम', icon: '📦' },
};

export function isDashlyOwnWarehouseProduct(product: Product): boolean {
  return product.isDashboardAdminProduct === true || product.vendorId === 'ADMIN_WAREHOUSE';
}

export function getBranchQty(product: Product, branchId: string): number {
  if (product.branchStock && typeof product.branchStock[branchId] === 'number') {
    return Math.max(0, product.branchStock[branchId]);
  }
  return Math.max(0, product.stockQuantity || 0);
}

interface DashlyWarehouseStockRegisterProps {
  mode: 'branch' | 'master_admin';
  products: Product[];
  branchId?: string; // Required for mode="branch"
  canEdit?: boolean; // True only in Warehouse Portal
  initialStockFilter?: 'ALL' | 'LOW' | 'OUT';
  onOpenAddProductModal?: () => void;
  onAdjustStock?: (productId: string, delta: number, reason: string) => void;
  onSaveShelfRack?: (productId: string, newRack: string) => void;
  onSaveDeliveryFee?: (productId: string, feeAmount: number) => void;
  actorName?: string;
  actorRole?: string;
  canReceiveTransfers?: boolean;
}

export const DashlyWarehouseStockRegister: React.FC<DashlyWarehouseStockRegisterProps> = ({
  mode,
  products,
  branchId = 'Banswara',
  canEdit = false,
  initialStockFilter = 'ALL',
  onOpenAddProductModal,
  onAdjustStock,
  onSaveShelfRack,
  onSaveDeliveryFee,
  actorName = 'Dashly Staff',
  actorRole = 'WarehouseStaff',
  canReceiveTransfers = true,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'ALL'>('ALL');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW' | 'OUT'>(initialStockFilter);
  const [selectedCity, setSelectedCity] = useState<'ALL' | 'Banswara' | 'Sagwara' | 'Dungarpur'>(
    'ALL'
  );

  // Sync external initialStockFilter updates (e.g. clicking Low Stock KPI card in WarehousePortal)
  React.useEffect(() => {
    setStockFilter(initialStockFilter);
  }, [initialStockFilter]);

  // Inline rack & delivery fee editing (Warehouse staff only)
  const [editingRackProdId, setEditingRackProdId] = useState<string | null>(null);
  const [editingRackValue, setEditingRackValue] = useState('');
  const [editingDeliveryProdId, setEditingDeliveryProdId] = useState<string | null>(null);
  const [editingDeliveryFeeValue, setEditingDeliveryFeeValue] = useState('0');

  // Sticker modal state (works for Warehouse, Branch Manager & Master Admin)
  const [stickerModalProduct, setStickerModalProduct] = useState<{
    product: Product;
    rackTag: string;
  } | null>(null);

  const [exportToast, setExportToast] = useState<string | null>(null);
  const [transferModalState, setTransferModalState] = useState<{
    open: boolean;
    productId?: string;
  }>({ open: false });

  // STRICT FILTER: Only Dashly Own Warehouse products (ZERO vendor stock)
  const dashlyProducts = useMemo(
    () => products.filter(isDashlyOwnWarehouseProduct),
    [products]
  );

  // Enrich rows with exact per-branch and active-scope stock numbers
  const enrichedRows = useMemo(() => {
    return dashlyProducts.map((p, idx) => {
      const banswaraQty = getBranchQty(p, 'Banswara');
      const sagwaraQty = getBranchQty(p, 'Sagwara');
      const dungarpurQty = getBranchQty(p, 'Dungarpur');
      const allCitiesTotal = banswaraQty + sagwaraQty + dungarpurQty;

      const activeQty =
        mode === 'branch'
          ? getBranchQty(p, branchId)
          : selectedCity === 'ALL'
          ? allCitiesTotal
          : getBranchQty(p, selectedCity);

      const shelfLetter = ['A', 'B', 'C', 'D'][idx % 4];
      const shelfNum = (idx % 6) + 1;
      const rackTag = p.shelfRack || `Rack ${shelfLetter}-${shelfNum}`;
      const shortNum = extractProductShortNumber(p.barcode);

      // Low / out alert checks:
      // In master_admin + ALL cities mode, flag if ANY hub is low (<5) or zero (0)
      const isZeroInScope =
        mode === 'master_admin' && selectedCity === 'ALL'
          ? banswaraQty === 0 || sagwaraQty === 0 || dungarpurQty === 0
          : activeQty === 0;

      const isLowInScope =
        mode === 'master_admin' && selectedCity === 'ALL'
          ? (banswaraQty > 0 && banswaraQty < 5) ||
            (sagwaraQty > 0 && sagwaraQty < 5) ||
            (dungarpurQty > 0 && dungarpurQty < 5)
          : activeQty > 0 && activeQty < 5;

      return {
        product: p,
        banswaraQty,
        sagwaraQty,
        dungarpurQty,
        allCitiesTotal,
        activeQty,
        activeValue: activeQty * p.price,
        rackTag,
        shortNum,
        isZeroInScope,
        isLowInScope,
      };
    });
  }, [dashlyProducts, mode, branchId, selectedCity]);

  // City-level totals for Master Admin city filter pills
  const cityPieceTotals = useMemo(() => {
    const totals = {
      ALL: 0,
      Banswara: 0,
      Sagwara: 0,
      Dungarpur: 0,
    };
    enrichedRows.forEach((r) => {
      totals.Banswara += r.banswaraQty;
      totals.Sagwara += r.sagwaraQty;
      totals.Dungarpur += r.dungarpurQty;
      totals.ALL += r.allCitiesTotal;
    });
    return totals;
  }, [enrichedRows]);

  // Category chips with live piece counts
  const categoryStats = useMemo(() => {
    const map = new Map<ProductCategory, { skuCount: number; pieces: number }>();
    enrichedRows.forEach((r) => {
      const cat = r.product.categoryType;
      const prev = map.get(cat) || { skuCount: 0, pieces: 0 };
      map.set(cat, {
        skuCount: prev.skuCount + 1,
        pieces: prev.pieces + r.activeQty,
      });
    });
    return Array.from(map.entries()).sort((a, b) => b[1].pieces - a[1].pieces);
  }, [enrichedRows]);

  // Top summary KPIs
  const summary = useMemo(() => {
    const totalSkus = enrichedRows.length;
    const totalPieces = enrichedRows.reduce((s, r) => s + r.activeQty, 0);
    const totalValuation = enrichedRows.reduce((s, r) => s + r.activeValue, 0);
    const lowCount = enrichedRows.filter((r) => r.isLowInScope).length;
    const zeroCount = enrichedRows.filter((r) => r.isZeroInScope).length;
    return { totalSkus, totalPieces, totalValuation, lowCount, zeroCount };
  }, [enrichedRows]);

  // Final filtered rows
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedRows.filter((r) => {
      if (selectedCategory !== 'ALL' && r.product.categoryType !== selectedCategory) {
        return false;
      }
      if (stockFilter === 'LOW' && !r.isLowInScope) return false;
      if (stockFilter === 'OUT' && !r.isZeroInScope) return false;
      if (q) {
        const hay = `${r.product.name} ${r.product.barcode} #${r.shortNum} ${r.shortNum} ${r.rackTag} ${r.product.productId} ${CATEGORY_META[r.product.categoryType]?.labelHi || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedRows, selectedCategory, stockFilter, searchQuery]);

  // 1-Click CSV / Excel Export (UTF-8 BOM so Hindi renders cleanly in Excel)
  const handleDownloadCsv = () => {
    const escapeCsv = (val: string | number) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers =
      mode === 'master_admin'
        ? [
            'SKU ID',
            'Product Name',
            'Category',
            'Box Short #',
            'Barcode',
            'Shelf / Rack',
            'Banswara Stock (Pcs)',
            'Sagwara Stock (Pcs)',
            'Dungarpur Stock (Pcs)',
            'Total Stock (Pcs)',
            'MRP (INR)',
            'Total Stock Value (INR)',
          ]
        : [
            'SKU ID',
            'Product Name',
            'Category',
            'Box Short #',
            'Barcode',
            'Shelf / Rack',
            `${branchId} Stock (Pcs)`,
            'MRP (INR)',
            'Stock Value (INR)',
            'Delivery Policy',
          ];

    const dataRows = filteredRows.map((r) => {
      const catLabel = CATEGORY_META[r.product.categoryType]?.labelHi || r.product.categoryType;
      if (mode === 'master_admin') {
        return [
          r.product.productId,
          r.product.name,
          catLabel,
          `#${r.shortNum}`,
          r.product.barcode,
          r.rackTag,
          r.banswaraQty,
          r.sagwaraQty,
          r.dungarpurQty,
          r.activeQty,
          r.product.price,
          r.activeValue,
        ];
      }
      const delivLabel =
        (r.product.customDeliveryFee || 0) > 0
          ? `Rs ${r.product.customDeliveryFee}`
          : 'Free (Rs 0)';
      return [
        r.product.productId,
        r.product.name,
        catLabel,
        `#${r.shortNum}`,
        r.product.barcode,
        r.rackTag,
        r.activeQty,
        r.product.price,
        r.activeValue,
        delivLabel,
      ];
    });

    const csvContent =
      '\uFEFF' +
      [headers, ...dataRows].map((row) => row.map(escapeCsv).join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateSlug = new Date().toISOString().slice(0, 10);
    const scopeSlug = mode === 'master_admin' ? `All_Warehouses_${selectedCity}` : branchId;
    link.href = url;
    link.download = `Dashly_Warehouse_Stock_${scopeSlug}_${dateSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportToast(`✅ Excel / CSV स्टॉक शीट डाउनलोड हो गई (${filteredRows.length} आइटम)।`);
    setTimeout(() => setExportToast(null), 4000);
  };

  const handlePrintAuditSheet = () => {
    window.print();
  };

  const scopeTitle =
    mode === 'master_admin'
      ? selectedCity === 'ALL'
        ? 'तीनों वेयरहाउस का लाइव स्टॉक रजिस्टर (बांसवाड़ा · सागवाड़ा · डूंगरपुर)'
        : `${HUB_CITIES.find((c) => c.id === selectedCity)?.labelHi || selectedCity} वेयरहाउस लाइव स्टॉक`
      : `${HUB_CITIES.find((c) => c.id === branchId)?.labelHi || branchId} वेयरहाउस लाइव स्टॉक रजिस्टर (वन-बाय-वन)`;

  return (
    <div className="space-y-5">
      {/* Isolated Print Styling for Clean Audit Sheet */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #dashly-stock-audit-print-sheet,
          #dashly-stock-audit-print-sheet * {
            visibility: visible !important;
          }
          #dashly-stock-audit-print-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            padding: 12px !important;
          }
          .no-print-stock { display: none !important; }
        }
      `}</style>

      {exportToast && (
        <div className="no-print-stock bg-emerald-900 text-white px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between shadow-md">
          <span className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{exportToast}</span>
          </span>
          <button
            type="button"
            onClick={() => setExportToast(null)}
            className="text-emerald-200 hover:text-white text-xs"
          >
            बंद करें
          </button>
        </div>
      )}

      <div
        id="dashly-stock-audit-print-sheet"
        className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5"
      >
        {/* Header Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1 bg-emerald-100 text-emerald-950 font-black text-[11px] rounded-full border border-emerald-300 inline-flex items-center gap-1.5">
                <Boxes className="w-3.5 h-3.5 text-emerald-700" />
                <span>🏭 केवल Dashly वेयरहाउस स्टॉक (वेंडर स्टॉक अलग है)</span>
              </span>
              {mode === 'branch' && (
                <span className="px-2.5 py-1 bg-cyan-50 text-cyan-900 font-bold text-[11px] rounded-full border border-cyan-200 inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  <span>{branchId} हब</span>
                </span>
              )}
            </div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              {scopeTitle}
            </h3>
            <p className="text-xs text-slate-500">
              हर एक आइटम (पैंट, शर्ट, जूते, शैम्पू, पाउडर, डेली नीड्स आदि) की लाइव गिनती, बॉक्स नंबर (#), बारकोड, रैक लोकेशन व स्टॉक वैल्यू।
            </p>
          </div>

          {/* Primary Action Buttons */}
          <div className="no-print-stock flex items-center gap-2 flex-wrap">
            {canEdit && onOpenAddProductModal && (
              <button
                type="button"
                onClick={onOpenAddProductModal}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ नया Dashly स्टॉक जोड़ें</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setTransferModalState({ open: true })}
              className="px-3.5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              title="बांसवाड़ा / सागवाड़ा / डूंगरपुर के बीच स्टॉक शिफ्ट करें"
            >
              <Truck className="w-3.5 h-3.5 text-amber-300" />
              <span>🚚 दूसरे वेयरहाउस में शिफ्ट</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              title="Excel / CSV फाइल डाउनलोड करें"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>📥 Excel / CSV डाउनलोड</span>
            </button>
            <button
              type="button"
              onClick={handlePrintAuditSheet}
              className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-950 font-bold text-xs rounded-xl border border-indigo-200 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="स्टॉक ऑडिट शीट प्रिंट करें"
            >
              <Printer className="w-3.5 h-3.5 text-indigo-700" />
              <span>🖨️ ऑडिट शीट प्रिंट</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <Package className="w-3.5 h-3.5 text-cyan-700" />
              <span>कुल Dashly आइटम (SKU)</span>
            </span>
            <div className="text-2xl font-black text-slate-900 mt-1 font-mono">
              {summary.totalSkus}
            </div>
            <span className="text-[10px] text-slate-500">केवल Dashly वेयरहाउस</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-cyan-50/60 border border-cyan-200">
            <span className="text-[11px] font-bold text-cyan-900 uppercase tracking-wider flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-cyan-700" />
              <span>कुल उपलब्ध पीस</span>
            </span>
            <div className="text-2xl font-black text-cyan-950 mt-1 font-mono">
              {summary.totalPieces.toLocaleString('en-IN')}{' '}
              <span className="text-xs font-bold text-cyan-700">पीस</span>
            </div>
            <span className="text-[10px] text-cyan-800">
              {mode === 'master_admin'
                ? selectedCity === 'ALL'
                  ? 'तीनों वेयरहाउस का कुल स्टॉक'
                  : `${selectedCity} वेयरहाउस में उपलब्ध`
                : `${branchId} वेयरहाउस में उपलब्ध`}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200">
            <span className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1">
              <IndianRupee className="w-3.5 h-3.5 text-emerald-700" />
              <span>कुल स्टॉक वैल्यू (MRP)</span>
            </span>
            <div className="text-2xl font-black text-emerald-950 mt-1 font-mono">
              ₹{summary.totalValuation.toLocaleString('en-IN')}
            </div>
            <span className="text-[10px] text-emerald-800">लाइव वेयरहाउस इन्वेंट्री मूल्य</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
            <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
              <span>रीऑर्डर अलर्ट</span>
            </span>
            <div className="text-2xl font-black text-amber-950 mt-1 font-mono flex items-baseline gap-2">
              <span>{summary.lowCount} कम</span>
              <span className="text-sm font-black text-rose-700">· {summary.zeroCount} शून्य</span>
            </div>
            <span className="text-[10px] text-amber-800">5 से कम पीस या खत्म स्टॉक</span>
          </div>
        </div>

        {/* Master Admin City Filter Bar (ALL 3 Warehouses) */}
        {mode === 'master_admin' && (
          <div className="no-print-stock flex items-center gap-2 flex-wrap p-2.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
            <span className="text-[11px] font-black text-slate-600 px-2 uppercase tracking-wider">
              📍 वेयरहाउस चुनें:
            </span>
            <button
              type="button"
              onClick={() => setSelectedCity('ALL')}
              className={`px-3.5 py-1.5 rounded-xl font-black transition-all cursor-pointer ${
                selectedCity === 'ALL'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              🌐 सभी 3 वेयरहाउस ({cityPieceTotals.ALL} पीस)
            </button>
            {HUB_CITIES.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => setSelectedCity(city.id)}
                className={`px-3.5 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                  selectedCity === city.id
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50'
                }`}
              >
                📍 {city.labelHi} ({cityPieceTotals[city.id]} पीस)
              </button>
            ))}
          </div>
        )}

        {/* Category Filter Chips with Live Piece Count */}
        <div className="no-print-stock space-y-2">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            कैटेगरी के हिसाब से स्टॉक देखें (लाइव पीस गिनती):
          </div>
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`px-3.5 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                selectedCategory === 'ALL'
                  ? 'bg-cyan-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              📦 सभी कैटेगरी ({summary.totalSkus} आइटम · {summary.totalPieces} पीस)
            </button>
            {categoryStats.map(([cat, info]) => {
              const meta = CATEGORY_META[cat] || { labelHi: cat, icon: '📦' };
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    selectedCategory === cat
                      ? 'bg-cyan-900 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-cyan-50 hover:border-cyan-300'
                  }`}
                >
                  <span>{meta.icon}</span>
                  <span>{meta.labelHi}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-black ${
                      selectedCategory === cat
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {info.pieces} पीस
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Stock Alert Filter Controls */}
        <div className="no-print-stock flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="पैंट, शर्ट, शैम्पू, बारकोड, बॉक्स # या रैक खोजें..."
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <button
              type="button"
              onClick={() => setStockFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                stockFilter === 'ALL'
                  ? 'bg-cyan-800 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              सभी ({summary.totalSkus})
            </button>
            <button
              type="button"
              onClick={() => setStockFilter('LOW')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                stockFilter === 'LOW'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              ⚠️ कम स्टॉक &lt;5 ({summary.lowCount})
            </button>
            <button
              type="button"
              onClick={() => setStockFilter('OUT')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                stockFilter === 'OUT'
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-50 text-rose-900 border border-rose-200 hover:bg-rose-100'
              }`}
            >
              🔴 शून्य स्टॉक ({summary.zeroCount})
            </button>
          </div>
        </div>

        {/* One-by-One Stock Register Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200 text-[11px]">
              <tr>
                <th className="py-3 px-4"># / उत्पाद का नाम व कैटेगरी</th>
                <th className="py-3 px-4">बॉक्स # व बारकोड</th>
                <th className="py-3 px-4">रैक / शेल्फ</th>
                {mode === 'master_admin' ? (
                  <>
                    <th
                      className={`py-3 px-3 text-center ${
                        selectedCity === 'Banswara' ? 'bg-emerald-50 text-emerald-900' : ''
                      }`}
                    >
                      बांसवाड़ा
                    </th>
                    <th
                      className={`py-3 px-3 text-center ${
                        selectedCity === 'Sagwara' ? 'bg-emerald-50 text-emerald-900' : ''
                      }`}
                    >
                      सागवाड़ा
                    </th>
                    <th
                      className={`py-3 px-3 text-center ${
                        selectedCity === 'Dungarpur' ? 'bg-emerald-50 text-emerald-900' : ''
                      }`}
                    >
                      डूंगरपुर
                    </th>
                    <th className="py-3 px-3 text-center bg-slate-100/80 text-slate-900">
                      कुल पीस
                    </th>
                  </>
                ) : (
                  <th className="py-3 px-4 text-center">{branchId} स्टॉक (पीस)</th>
                )}
                <th className="py-3 px-4">MRP (₹)</th>
                <th className="py-3 px-4">स्टॉक वैल्यू</th>
                {mode === 'branch' && canEdit && (
                  <>
                    <th className="no-print-stock py-3 px-4">डिलीवरी शुल्क</th>
                    <th className="no-print-stock py-3 px-4 text-right">त्वरित ऑडिट (+/-)</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={mode === 'master_admin' ? 9 : canEdit ? 8 : 6}
                    className="py-10 px-4 text-center text-slate-500 font-semibold"
                  >
                    इस फ़िल्टर में कोई Dashly वेयरहाउस आइटम नहीं मिला। खोज बदलें या नया Dashly प्रोडक्ट जोड़ें।
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, rowIdx) => {
                  const p = row.product;
                  const catMeta = CATEGORY_META[p.categoryType] || {
                    labelHi: p.categoryType,
                    icon: '📦',
                  };

                  const renderQtyPill = (qty: number) => (
                    <span
                      className={`px-2.5 py-1 rounded-full font-mono font-black text-xs inline-block ${
                        qty === 0
                          ? 'bg-rose-100 text-rose-800 border border-rose-200'
                          : qty < 5
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                      }`}
                    >
                      {qty} पीस
                    </span>
                  );

                  return (
                    <tr key={p.productId} className="hover:bg-slate-50/80 transition-colors">
                      {/* Product Name + Category + SKU */}
                      <td className="py-3 px-4">
                        <div className="flex items-start gap-2">
                          <span className="text-[11px] font-mono font-bold text-slate-400 mt-0.5">
                            {rowIdx + 1}.
                          </span>
                          <div>
                            <div className="font-extrabold text-slate-900 text-xs sm:text-sm">
                              {p.name}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-bold text-[10px] rounded-md border border-slate-200">
                                {catMeta.icon} {catMeta.labelHi}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {p.productId}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Box Short # + Barcode + Print Sticker */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-1.5 py-0.5 bg-amber-200 border border-slate-900 text-slate-950 font-mono font-black rounded text-[11px]">
                            #{row.shortNum}
                          </span>
                          <span className="font-mono font-bold text-indigo-700 text-[11px]">
                            {p.barcode}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setStickerModalProduct({ product: p, rackTag: row.rackTag })
                            }
                            title="बॉक्स / पीस के लिए स्कैनेबल बारकोड स्टीकर प्रिंट करें"
                            className="no-print-stock px-2 py-0.5 bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-[10px] rounded-md inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" />
                            <span>स्टीकर</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setTransferModalState({ open: true, productId: p.productId })
                            }
                            title="इस आइटम का स्टॉक दूसरे वेयरहाउस में शिफ्ट करें"
                            className="no-print-stock px-2 py-0.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 font-bold text-[10px] rounded-md inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Truck className="w-3 h-3 text-indigo-700" />
                            <span>शिफ्ट</span>
                          </button>
                        </div>
                      </td>

                      {/* Shelf Rack Tag */}
                      <td className="py-3 px-4">
                        {canEdit && onSaveShelfRack && editingRackProdId === p.productId ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={editingRackValue}
                              onChange={(e) => setEditingRackValue(e.target.value)}
                              className="w-24 px-2 py-1 border border-cyan-400 rounded-lg font-mono font-bold text-[11px]"
                              placeholder="Rack A-1"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onSaveShelfRack(p.productId, editingRackValue);
                                setEditingRackProdId(null);
                              }}
                              className="px-2 py-1 bg-emerald-700 text-white font-bold rounded-lg text-[10px] cursor-pointer"
                            >
                              सेव
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span className="px-2.5 py-1 bg-slate-100 text-slate-800 font-mono font-bold rounded-lg border border-slate-200 text-[11px]">
                              {row.rackTag}
                            </span>
                            {canEdit && onSaveShelfRack && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRackProdId(p.productId);
                                  setEditingRackValue(row.rackTag);
                                }}
                                className="no-print-stock text-[10px] font-bold text-cyan-800 hover:underline cursor-pointer"
                              >
                                बदलें
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Stock Columns */}
                      {mode === 'master_admin' ? (
                        <>
                          <td
                            className={`py-3 px-3 text-center ${
                              selectedCity === 'Banswara' ? 'bg-emerald-50/50' : ''
                            }`}
                          >
                            {renderQtyPill(row.banswaraQty)}
                          </td>
                          <td
                            className={`py-3 px-3 text-center ${
                              selectedCity === 'Sagwara' ? 'bg-emerald-50/50' : ''
                            }`}
                          >
                            {renderQtyPill(row.sagwaraQty)}
                          </td>
                          <td
                            className={`py-3 px-3 text-center ${
                              selectedCity === 'Dungarpur' ? 'bg-emerald-50/50' : ''
                            }`}
                          >
                            {renderQtyPill(row.dungarpurQty)}
                          </td>
                          <td className="py-3 px-3 text-center bg-slate-50/80 font-mono font-black text-slate-900">
                            {row.activeQty} पीस
                          </td>
                        </>
                      ) : (
                        <td className="py-3 px-4 text-center">{renderQtyPill(row.activeQty)}</td>
                      )}

                      {/* MRP */}
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        ₹{p.price.toLocaleString('en-IN')}
                      </td>

                      {/* Row Stock Valuation */}
                      <td className="py-3 px-4 font-mono font-black text-emerald-800">
                        ₹{row.activeValue.toLocaleString('en-IN')}
                      </td>

                      {/* Warehouse-Only Delivery Fee & Quick Audit Controls */}
                      {mode === 'branch' && canEdit && (
                        <>
                          <td className="no-print-stock py-3 px-4">
                            {onSaveDeliveryFee && editingDeliveryProdId === p.productId ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  max="5000"
                                  value={editingDeliveryFeeValue}
                                  onChange={(e) => setEditingDeliveryFeeValue(e.target.value)}
                                  className="w-16 px-2 py-1 border border-cyan-400 rounded-lg font-mono font-bold text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSaveDeliveryFee(
                                      p.productId,
                                      Number(editingDeliveryFeeValue) || 0
                                    );
                                    setEditingDeliveryProdId(null);
                                  }}
                                  className="px-2 py-1 bg-emerald-700 text-white font-bold rounded-lg text-[10px] cursor-pointer"
                                >
                                  सेव
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSaveDeliveryFee(p.productId, 0);
                                    setEditingDeliveryProdId(null);
                                  }}
                                  className="px-2 py-1 bg-slate-100 text-slate-700 font-bold rounded-lg text-[10px] cursor-pointer"
                                >
                                  फ्री
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {(p.customDeliveryFee || 0) > 0 ? (
                                  <span className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded-md text-[10px] font-bold font-mono">
                                    🚚 ₹{p.customDeliveryFee}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md text-[10px] font-bold">
                                    🚚 फ्री (₹0)
                                  </span>
                                )}
                                {onSaveDeliveryFee && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingDeliveryProdId(p.productId);
                                      setEditingDeliveryFeeValue(String(p.customDeliveryFee || 0));
                                    }}
                                    className="text-[10px] font-bold text-cyan-800 hover:underline cursor-pointer"
                                  >
                                    बदलें
                                  </button>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="no-print-stock py-3 px-4 text-right">
                            {onAdjustStock && (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAdjustStock(p.productId, -1, 'Damage/Discard')
                                  }
                                  disabled={row.activeQty <= 0}
                                  title="1 पीस घटाएं"
                                  className="w-7 h-7 bg-rose-50 hover:bg-rose-100 disabled:opacity-30 text-rose-700 rounded-lg flex items-center justify-center font-bold border border-rose-200 transition-colors cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAdjustStock(p.productId, 1, 'Physical Audit Count')
                                  }
                                  title="1 पीस बढ़ाएं"
                                  className="w-7 h-7 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg flex items-center justify-center font-bold border border-emerald-200 transition-colors cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAdjustStock(p.productId, 5, 'Quick Restock +5')
                                  }
                                  title="+5 पीस जोड़ें"
                                  className="px-2 py-1 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 rounded-lg text-[10px] font-bold border border-cyan-200 transition-colors cursor-pointer"
                                >
                                  +5 Pcs
                                </button>
                              </div>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Totals */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 text-[11px] text-slate-500 border-t border-slate-100">
          <div>
            दिखाए गए आइटम: <strong className="text-slate-900">{filteredRows.length}</strong> /{' '}
            {summary.totalSkus} (केवल Dashly वेयरहाउस स्टॉक · वेंडर स्टॉक शून्य)
          </div>
          <div className="font-mono font-bold text-slate-800">
            फ़िल्टर स्टॉक कुल:{' '}
            {filteredRows.reduce((s, r) => s + r.activeQty, 0).toLocaleString('en-IN')} पीस · ₹
            {filteredRows.reduce((s, r) => s + r.activeValue, 0).toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Inter-Warehouse Stock Transfer Challan & In-Transit Register */}
      <div className="no-print-stock">
        <WarehouseStockTransferPanel
          mode={mode}
          branchId={branchId}
          dashlyProducts={dashlyProducts}
          actorName={actorName}
          actorRole={actorRole}
          canReceive={canReceiveTransfers}
          onOpenNewTransferModal={(pid) =>
            setTransferModalState({ open: true, productId: pid })
          }
        />
      </div>

      {/* Inter-Warehouse Bulk Stock Transfer Creation Modal */}
      <WarehouseStockTransferModal
        isOpen={transferModalState.open}
        onClose={() => setTransferModalState({ open: false })}
        dashlyProducts={dashlyProducts}
        mode={mode}
        branchId={branchId}
        initialProductId={transferModalState.productId}
        actorName={actorName}
        actorRole={actorRole}
        onSuccess={(_trf, msg) => {
          setExportToast(msg);
          setTimeout(() => setExportToast(null), 7000);
        }}
      />

      {/* Scannable Box/Item Barcode Sticker Print Modal */}
      <ProductBarcodeStickerModal
        product={stickerModalProduct?.product || null}
        rackTag={stickerModalProduct?.rackTag}
        onClose={() => setStickerModalProduct(null)}
      />
    </div>
  );
};
