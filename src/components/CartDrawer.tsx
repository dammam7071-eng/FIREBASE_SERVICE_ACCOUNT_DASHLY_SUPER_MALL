import React from 'react';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Truck,
  Zap,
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
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onProceedToCheckout,
}) => {
  const { isHindi } = useLanguage();
  if (!isOpen) return null;

  const totalItemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const itemsSubtotal = cartItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const grandTotal = itemsSubtotal > 0 ? itemsSubtotal + deliveryCharge : 0;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/50 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-250">
        {/* Top Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-400/30 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base tracking-tight text-white">
                  {isHindi ? 'आपकी शॉपिंग कार्ट' : 'Shopping Cart'}
                </h3>
                <span className="bg-emerald-500 text-slate-950 font-black text-xs px-2 py-0.5 rounded-full font-mono">
                  {totalItemCount}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isHindi ? 'शाखा:' : 'Hub:'}{' '}
                <span className="text-slate-200 font-semibold">{branchName} Hub</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg transition-colors hover:bg-slate-800"
            aria-label="Close Cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area */}
        {cartItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              <ShoppingBag className="w-10 h-10 stroke-[1.5]" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-base text-slate-800">
                {isHindi ? 'आपकी कार्ट अभी खाली है' : 'Your Cart is Empty'}
              </h4>
              <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                {isHindi
                  ? 'दैनिक आवश्यकताएँ, फल-सब्जियाँ अथवा सामान्य कैटलॉग से अपनी पसंद के उत्पाद जोड़ें।'
                  : 'Add fresh grocery, snacks, or general catalog essentials to your cart.'}
              </p>
            </div>
            <button
              onClick={onClose}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-colors shadow-xs"
            >
              {isHindi ? 'उत्पाद देखें और जोड़ें' : 'Browse Catalog'}
            </button>
          </div>
        ) : (
          <>
            {/* Scrollable Items List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 divide-y divide-slate-100">
              <div className="flex items-center justify-between pb-1 text-xs text-slate-500">
                <span>चुने गए सामान ({cartItems.length} प्रकार):</span>
                <button
                  onClick={onClearCart}
                  className="text-rose-600 hover:text-rose-700 font-medium underline text-[11px]"
                >
                  पूरी कार्ट खाली करें
                </button>
              </div>

              {cartItems.map((item) => {
                const itemTotal = item.product.price * item.quantity;
                return (
                  <div
                    key={item.product.productId}
                    className="pt-3 flex items-start gap-3 text-xs"
                  >
                    {/* Item Thumbnail */}
                    <div className="w-16 h-16 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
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
                    </div>

                    {/* Details & Controls */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-slate-900 leading-snug line-clamp-2">
                          {item.product.name}
                        </div>
                        <button
                          onClick={() => onRemoveItem(item.product.productId)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                          title="हटाएँ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                        <span>₹{item.product.price} प्रति इकाई</span>
                        <span>·</span>
                        <span className="text-slate-400">Barcode: {item.product.barcode}</span>
                      </div>

                      {/* Delivery SLA Indicator (Strict: No warehouse names visible!) */}
                      {(() => {
                        const tier = MallStore.checkProductDeliveryTier(item.product, branchName);
                        return (
                          <div className="pt-0.5">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                tier.tier === 'Standard7Day'
                                  ? 'bg-indigo-50 text-indigo-950 border border-indigo-200'
                                  : 'bg-amber-50 text-amber-950 border border-amber-200'
                              }`}
                            >
                              {tier.tier === 'Standard7Day' ? (
                                <>
                                  <Truck className="w-3 h-3 text-indigo-600" />
                                  <span>{isHindi ? '🚚 7-दिन सुनिश्चित डिलीवरी' : '🚚 7-Day Assured Delivery'}</span>
                                </>
                              ) : (
                                <>
                                  <Zap className="w-3 h-3 text-amber-600" />
                                  <span>{isHindi ? '⚡ 30-50 मिनट एक्सप्रेस' : '⚡ 30-50 Min Express'}</span>
                                </>
                              )}
                            </span>
                          </div>
                        );
                      })()}

                      {/* Stepper & Line Total */}
                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-1.5 bg-slate-100 rounded-lg p-1 border border-slate-200">
                          <button
                            onClick={() => onUpdateQty(item.product.productId, -1)}
                            className="w-6 h-6 flex items-center justify-center bg-white hover:bg-slate-200 text-slate-700 rounded transition-colors shadow-2xs"
                            title="मात्रा घटाएँ"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center font-bold font-mono text-slate-900 text-xs">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => onUpdateQty(item.product.productId, 1)}
                            disabled={item.quantity >= item.product.stockQuantity}
                            className="w-6 h-6 flex items-center justify-center bg-white hover:bg-slate-200 text-slate-700 rounded transition-colors shadow-2xs disabled:opacity-40"
                            title="मात्रा बढ़ाएँ"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="font-bold font-mono text-slate-900 text-sm">
                          ₹{itemTotal.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Checkout & Bill Summary Footer */}
            <div className="p-5 bg-slate-50 border-t border-slate-200 space-y-4">
              {/* Delivery info tag */}
              <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/80 p-2.5 rounded-xl">
                <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="leading-tight">
                  {deliveryCharge === 0
                    ? (isHindi
                        ? `सीलबंद पार्सल एवं फ्री डिलीवरी · ${branchName} हब`
                        : `Sealed Parcel & Free Delivery · ${branchName} Hub`)
                    : (isHindi
                        ? `सीलबंद पार्सल एवं एक्सप्रेस डिलीवरी · ${branchName} हब`
                        : `Sealed Express Parcel Delivery · ${branchName} Hub`)}
                </span>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>
                    {isHindi
                      ? `सामानों का कुल मूल्य (${totalItemCount} आइटम):`
                      : `Items Subtotal (${totalItemCount} items):`}
                  </span>
                  <span className="font-mono font-medium">₹{itemsSubtotal.toFixed(2)}</span>
                </div>
                {deliveryCharge > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>{isHindi ? 'डिलीवरी शुल्क:' : 'Delivery Charge:'}</span>
                    <span className="font-mono font-medium">₹{deliveryCharge.toFixed(2)}</span>
                  </div>
                )}
                <div className="border-t border-slate-300 pt-2 flex justify-between font-black text-slate-900 text-base">
                  <span>{isHindi ? 'कुल देय राशि:' : 'Total Payable:'}</span>
                  <span className="font-mono text-emerald-700">₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2">
                <button
                  onClick={onProceedToCheckout}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2"
                >
                  <span>{isHindi ? 'ऑर्डर पूरा करें ➔' : 'Proceed to Checkout ➔'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={onClose}
                  className="w-full py-2 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-xl border border-slate-300 transition-colors"
                >
                  {isHindi ? 'खरीददारी जारी रखें' : 'Continue Shopping'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
