import React, { useState } from 'react';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  MapPin,
  ChevronDown,
  Truck,
  Zap,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { Product } from '../types';
import { useLanguage } from '../services/languageContext';
import { MallStore, resolveProductImageUrl } from '../services/store';

export interface CartItem {
  product: Product;
  quantity: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  deliveryCharge: number;
  branchName: string;
  deliveryAddressLabel?: string;
  deliveryAddressSummary?: string;
  isFarFromLocation?: boolean;
  onChangeLocation?: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cartItems,
  deliveryCharge,
  branchName,
  deliveryAddressLabel = 'Home',
  deliveryAddressSummary,
  isFarFromLocation = false,
  onChangeLocation,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onProceedToCheckout,
}) => {
  const { isHindi } = useLanguage();
  const [dismissedFarAlert, setDismissedFarAlert] = useState(false);

  if (!isOpen) return null;

  const totalItemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const itemsSubtotal = cartItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const totalSavings = cartItems.reduce((sum, item) => {
    const mrp = item.product.mrp && item.product.mrp > item.product.price
      ? item.product.mrp
      : item.product.price;
    return sum + Math.max(0, (mrp - item.product.price) * item.quantity);
  }, 0);
  const grandTotal = itemsSubtotal > 0 ? itemsSubtotal + deliveryCharge : 0;

  return (
    <div className="fixed inset-0 z-50 w-full max-w-full overflow-hidden bg-slate-950/55 backdrop-blur-xs flex justify-end animate-in fade-in duration-150">
      <div className="w-full max-w-full sm:max-w-md bg-slate-50 h-dvh shadow-2xl flex flex-col border-l border-slate-200 overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Noon-Style Top Location Header */}
        <div className="bg-white px-3.5 pt-3.5 pb-3 border-b border-slate-200 shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <button
              type="button"
              onClick={onChangeLocation}
              className="flex items-center gap-2 min-w-0 flex-1 text-left py-1 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <MapPin className="w-4 h-4 text-slate-900 shrink-0" />
              <div className="min-w-0 flex-1 flex items-center gap-1">
                <span className="font-black text-sm text-slate-900 shrink-0">
                  {deliveryAddressLabel} -
                </span>
                <span className="text-xs font-semibold text-slate-600 truncate">
                  {deliveryAddressSummary || `${branchName} Hub`}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
              </div>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Close Cart"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Noon-Style Dismissible "Far Away" Pill */}
          {isFarFromLocation && !dismissedFarAlert && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-xs text-slate-800">
              <button
                type="button"
                onClick={onChangeLocation}
                className="truncate font-semibold text-left flex-1 cursor-pointer"
              >
                {isHindi
                  ? 'आप इस लोकेशन से दूर हैं (15 KM से बाहर) · बदलें'
                  : 'You seem far away from this location'}
              </button>
              <button
                type="button"
                onClick={() => setDismissedFarAlert(true)}
                className="p-0.5 text-slate-500 hover:text-slate-900 shrink-0 cursor-pointer"
                aria-label="Dismiss location notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Cart Content */}
        {cartItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4 bg-white">
            <div className="w-20 h-20 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <ShoppingBag className="w-10 h-10 stroke-[1.5]" />
            </div>
            <div className="space-y-1">
              <h4 className="font-black text-base text-slate-900">
                {isHindi ? 'आपकी कार्ट अभी खाली है' : 'Your Cart is Empty'}
              </h4>
              <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                {isHindi
                  ? 'प्रोडक्ट कार्ड पर + दबाएँ और तुरंत कार्ट में जोड़ें।'
                  : 'Tap + on any product card to add it to your cart instantly.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-full transition-colors shadow-sm cursor-pointer"
            >
              {isHindi ? 'शॉपिंग शुरू करें' : 'Start Shopping'}
            </button>
          </div>
        ) : (
          <>
            {/* Scrollable Noon-Style Cart Item Cards */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3 space-y-3 pb-28">
              <div className="flex items-center justify-between px-1 text-xs text-slate-600">
                <span className="font-bold">
                  {isHindi
                    ? `आपकी कार्ट (${totalItemCount} सामान)`
                    : `Cart (${totalItemCount} items)`}
                </span>
                <button
                  type="button"
                  onClick={onClearCart}
                  className="text-rose-600 hover:text-rose-700 font-bold text-[11px] cursor-pointer"
                >
                  {isHindi ? 'सब हटाएँ' : 'Clear all'}
                </button>
              </div>

              {cartItems.map((item) => {
                const mrp =
                  item.product.mrp && item.product.mrp > item.product.price
                    ? item.product.mrp
                    : null;
                const discountPct = mrp
                  ? Math.round(((mrp - item.product.price) / mrp) * 100)
                  : 0;
                const tier = MallStore.checkProductDeliveryTier(item.product, branchName);
                const itemFee = MallStore.getProductDeliveryFee(item.product);
                const maxStock =
                  item.product.branchStock && Object.keys(item.product.branchStock).length > 0
                    ? Object.values(item.product.branchStock).reduce(
                        (s, q) => s + Math.max(0, Number(q) || 0),
                        0
                      )
                    : Math.max(0, Number(item.product.stockQuantity) || 0);

                return (
                  <div
                    key={item.product.productId}
                    className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-2xs flex items-start gap-3 w-full max-w-full overflow-hidden"
                  >
                    {/* Left Column: Product Thumbnail + Noon-style [🗑️ 1 +] Stepper right below */}
                    <div className="w-[96px] shrink-0 flex flex-col items-center gap-2">
                      <div className="relative w-24 h-24 rounded-xl bg-slate-100 overflow-hidden border border-slate-200/80">
                        <img
                          src={resolveProductImageUrl(
                            item.product.photoUrl,
                            item.product.categoryType,
                            item.product.productId
                          )}
                          alt={item.product.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const fallback = resolveProductImageUrl(
                              '',
                              item.product.categoryType,
                              item.product.productId
                            );
                            if (e.currentTarget.src !== fallback) {
                              e.currentTarget.src = fallback;
                            }
                          }}
                        />
                        <span className="absolute top-1.5 left-1.5 w-5 h-5 rounded-md bg-slate-900 text-white flex items-center justify-center shadow-xs">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      </div>

                      {/* Noon-Style Quantity Stepper [🗑️ 1 +] */}
                      <div className="w-full flex items-center justify-between bg-white border border-slate-300 rounded-xl px-1.5 py-1 shadow-2xs">
                        <button
                          type="button"
                          onClick={() =>
                            item.quantity <= 1
                              ? onRemoveItem(item.product.productId)
                              : onUpdateQty(item.product.productId, -1)
                          }
                          className="w-6 h-6 flex items-center justify-center text-slate-700 hover:text-rose-600 rounded-md cursor-pointer"
                          aria-label={item.quantity <= 1 ? 'Remove item' : 'Decrease quantity'}
                        >
                          {item.quantity <= 1 ? (
                            <Trash2 className="w-3.5 h-3.5" />
                          ) : (
                            <Minus className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span className="font-mono font-black text-xs text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.product.productId, 1)}
                          disabled={maxStock > 0 && item.quantity >= maxStock}
                          className="w-6 h-6 flex items-center justify-center text-slate-800 hover:text-emerald-700 disabled:opacity-35 rounded-md cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Right Column: Title, Price, MRP, Discount, Delivery SLA */}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <h4 className="font-bold text-[13px] text-slate-900 leading-snug line-clamp-2">
                        {item.product.name}
                      </h4>

                      {/* Price Row */}
                      <div className="flex items-baseline flex-wrap gap-1.5">
                        <span className="text-base font-black font-mono text-slate-950">
                          ₹{(item.product.price * item.quantity).toFixed(2)}
                        </span>
                        {mrp && (
                          <span className="text-xs font-mono text-slate-400 line-through">
                            ₹{(mrp * item.quantity).toFixed(0)}
                          </span>
                        )}
                        {discountPct > 0 && (
                          <span className="text-[11px] font-black text-emerald-700">
                            {discountPct}% OFF
                          </span>
                        )}
                      </div>

                      {item.quantity > 1 && (
                        <div className="text-[11px] text-slate-500 font-mono">
                          ₹{item.product.price} × {item.quantity}
                        </div>
                      )}

                      {/* Noon-Style Express ETA Chip */}
                      <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md ${
                            tier.tier === 'Standard7Day'
                              ? 'bg-indigo-50 text-indigo-900 border border-indigo-200'
                              : 'bg-amber-50 text-amber-950 border border-amber-200'
                          }`}
                        >
                          {tier.tier === 'Standard7Day' ? (
                            <>
                              <Truck className="w-3 h-3 text-indigo-600 shrink-0" />
                              <span>{isHindi ? '7-दिन सुनिश्चित डिलीवरी' : '7-Day Assured'}</span>
                            </>
                          ) : (
                            <>
                              <Zap className="w-3 h-3 text-amber-600 shrink-0" />
                              <span>{isHindi ? '30-50 मिनट एक्सप्रेस' : '30-50 Min Express'}</span>
                            </>
                          )}
                        </span>

                        {itemFee === 0 ? (
                          <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {isHindi ? 'फ्री डिलीवरी' : 'Free Delivery'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            +₹{itemFee} {isHindi ? 'डिलीवरी' : 'delivery'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 text-[10.5px] text-slate-500 pt-0.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">
                          {isHindi ? 'सीलबंद पार्सल · OTP सुरक्षा' : 'Sealed parcel · OTP verified'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Compact Bill Breakdown Card */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>{isHindi ? `सामान का मूल्य (${totalItemCount})` : `Subtotal (${totalItemCount})`}</span>
                  <span className="font-mono font-semibold text-slate-900">₹{itemsSubtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>{isHindi ? 'डिलीवरी शुल्क' : 'Delivery Fee'}</span>
                  <span className={`font-mono font-bold ${deliveryCharge === 0 ? 'text-emerald-700' : 'text-slate-900'}`}>
                    {deliveryCharge === 0 ? (isHindi ? 'फ्री' : 'FREE') : `₹${deliveryCharge.toFixed(2)}`}
                  </span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between font-black text-sm text-slate-950">
                  <span>{isHindi ? 'कुल देय राशि' : 'Total'}</span>
                  <span className="font-mono">₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Noon-Style Floating White Rounded-Full Checkout Pill */}
            <div className="bg-white/95 backdrop-blur-sm border-t border-slate-200 px-3 py-3 shrink-0">
              <div className="bg-white rounded-full border border-slate-200 shadow-lg p-1.5 pl-4 flex items-center justify-between gap-2 w-full max-w-full">
                <div className="min-w-0">
                  <div className="text-base font-black font-mono text-slate-950 leading-tight truncate">
                    ₹{grandTotal.toFixed(2)}
                  </div>
                  <div className="text-[11px] font-bold text-emerald-700 truncate">
                    {totalSavings > 0
                      ? isHindi
                        ? `₹${totalSavings.toFixed(0)} की बचत!`
                        : `₹${totalSavings.toFixed(0)} saved!`
                      : deliveryCharge === 0
                      ? isHindi
                        ? 'फ्री डिलीवरी लागू'
                        : 'Free Delivery'
                      : `${totalItemCount} ${isHindi ? 'सामान' : 'items'}`}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onProceedToCheckout}
                  className="px-6 min-h-[44px] py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-black text-sm rounded-full shadow-md transition-all shrink-0 cursor-pointer"
                >
                  {isHindi ? 'Checkout' : 'Checkout'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
