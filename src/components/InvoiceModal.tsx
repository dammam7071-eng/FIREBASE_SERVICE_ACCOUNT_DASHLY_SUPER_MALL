import React from 'react';
import { X, Printer, ShieldCheck, AlertCircle } from 'lucide-react';
import { Order } from '../types';
import { MallStore } from '../services/store';

interface InvoiceModalProps {
  order: Order | null;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ order, onClose }) => {
  if (!order) return null;
  const storeState = MallStore.getState();
  const branchCfg = MallStore.getBranchSetting(order.branchId);
  const operatorFirmName = branchCfg.billingFirmName || order.invoice.billingFirmName || 'DASHLY SUPER MALL';
  const operatorGstin = (branchCfg.gstin ?? order.invoice.branchGstin ?? '').trim();
  const activeTradeLic = branchCfg.tradeLicenseNo || '12221034000189';

  const isVendorOrder =
    order.sellerType === 'VENDOR' ||
    order.invoice.sellerType === 'VENDOR' ||
    (order.vendorId && order.vendorId !== 'ADMIN_WAREHOUSE');
  const linkedVendor = isVendorOrder
    ? storeState.users.find((u) => u.userId === order.vendorId)
    : undefined;

  const sellerFirmName = isVendorOrder
    ? order.invoice.sellerShopName || linkedVendor?.shopName || linkedVendor?.name || 'Registered Marketplace Seller'
    : operatorFirmName;
  const sellerGstin = isVendorOrder
    ? (order.invoice.sellerGstin ?? (linkedVendor?.isGstRegistered ? linkedVendor.gstin : '') ?? '').trim()
    : operatorGstin;
  const isSellerGst = isVendorOrder
    ? Boolean(order.invoice.isSellerGstRegistered ?? (linkedVendor?.isGstRegistered && sellerGstin))
    : Boolean(operatorGstin);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
        {/* Top Control Bar */}
        <div className="bg-slate-900 text-white px-6 py-3 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">
              {isVendorOrder
                ? isSellerGst
                  ? 'Marketplace Seller GST Tax Invoice'
                  : 'Marketplace Bill of Supply (Non-GST Seller)'
                : 'Dashly Warehouse Retail Tax Invoice'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-lg inline-flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Invoice</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Invoice Body */}
        <div className="p-8 space-y-6 text-slate-800 bg-white">
          {/* Header */}
          <div className="border-b border-slate-200 pb-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-0.5">
              <div className={`text-xs font-bold uppercase tracking-widest ${order.creditNote.isIssued ? 'text-rose-700' : 'text-emerald-600'}`}>
                {order.creditNote.isIssued
                  ? 'Official GST Tax Credit Note & Reversal'
                  : isVendorOrder && !isSellerGst
                  ? 'Bill of Supply (Non-GST Registered Seller)'
                  : 'Official GST Tax Invoice'}
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 pt-1">
                {isVendorOrder ? 'Sold By (Marketplace Seller):' : 'Sold & Fulfilled By:'}
              </div>
              <h1 className="text-2xl font-black tracking-tight text-slate-900">
                {sellerFirmName.toUpperCase()}
              </h1>
              <p className="text-xs text-slate-500">
                Hub: {order.branchId} · Rajasthan
              </p>
              <p className="text-xs font-mono font-bold text-slate-800">
                {sellerGstin
                  ? `Seller GSTIN: ${sellerGstin}`
                  : isVendorOrder
                  ? 'Non-GST / Composition Seller (Bill of Supply)'
                  : 'Composition / Non-GST Branch Billing'}
              </p>
              {isVendorOrder ? (
                <p className="text-[11px] text-slate-600 pt-1">
                  E-Commerce Operator (Sec 52):{' '}
                  <strong className="text-slate-900">{operatorFirmName}</strong>
                  {operatorGstin ? ` · ECO GSTIN: ${operatorGstin}` : ''}
                </p>
              ) : (
                <p className="text-xs text-slate-500">
                  FSSAI Lic. / Trade Reg.: {activeTradeLic}
                </p>
              )}
            </div>
            <div className="text-left sm:text-right">
              <div className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-1 rounded inline-block">
                {order.invoice.invoiceNumber || `INV-${order.orderId}`}
              </div>
              {(order.shipmentCount || 1) > 1 && (
                <div className="mt-1">
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-200">
                    Shipment {order.shipmentIndex || 1} of {order.shipmentCount}
                    {order.parentOrderId ? ` · Parent ${order.parentOrderId}` : ''}
                  </span>
                </div>
              )}
              <div className="text-xs text-slate-500 mt-1">
                Order ID: <span className="font-mono font-medium">{order.orderId}</span>
              </div>
              <div className="text-xs text-slate-500">
                Date: {new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
              </div>
              <div className="mt-2 text-xs font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded inline-block">
                Parcel: {order.riderWorkflow.parcelBarcode}
              </div>
            </div>
          </div>

          {/* Customer & Delivery Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-xs">
            <div>
              <div className="font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Delivered To (Customer)
              </div>
              <div className="font-bold text-slate-900 text-sm">{order.customer.name}</div>
              <div className="text-slate-600 mt-0.5">{order.customer.address}</div>
              <div className="text-slate-600 font-mono mt-0.5">Ph: {order.customer.phone}</div>
            </div>
            <div>
              <div className="font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Delivery & Payment Method
              </div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-900">
                  Payment: <span className="font-bold">{order.payment.method}</span>
                </span>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    order.payment.method === 'Online' || order.payment.codCollected
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {order.payment.method === 'Online'
                    ? 'Paid Online'
                    : order.payment.codCollected
                    ? 'COD Collected'
                    : 'COD Pending'}
                </span>
              </div>
              <div className="text-slate-600 mt-1">
                Status: <span className="font-semibold">{order.riderWorkflow.status.replace('_', ' ')}</span>
              </div>
              <div className="text-slate-600 mt-0.5 font-mono">
                Rider ID: {order.riderId || 'Assigned Branch Rider'}
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200 uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">Item Description</th>
                  <th className="py-2.5 px-3 text-center">Barcode</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-medium text-slate-900">{item.name}</td>
                    <td className="py-2.5 px-3 text-center font-mono text-slate-500">{item.barcode}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{item.quantity}</td>
                    <td className="py-2.5 px-3 text-right font-mono">₹{item.price.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                      ₹{(item.price * item.quantity).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pricing Summary */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-2">
            <div className="text-xs text-slate-500 space-y-1 max-w-sm">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Dashly Official Retail Invoice</span>
              </div>
              <p>Thank you for shopping local with Dashly Super Mall.</p>
              <p className="font-medium text-slate-700">
                Legal Jurisdiction: Gadhi Court (गाढ़ी कोर्ट).
              </p>
            </div>

            <div className="w-full sm:w-64 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2.5">
              <div className="flex justify-between text-slate-600">
                <span>Items Subtotal:</span>
                <span className="font-mono font-medium text-slate-900">₹{order.pricing.itemTotal.toFixed(2)}</span>
              </div>
              {order.pricing.deliveryCharge > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Charge:</span>
                  <span className="font-mono font-medium text-slate-900">₹{order.pricing.deliveryCharge.toFixed(2)}</span>
                </div>
              )}
              {(order.pricing.returnWalletUsed || 0) > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Return Wallet Used:</span>
                  <span className="font-mono">-₹{(order.pricing.returnWalletUsed || 0).toFixed(2)}</span>
                </div>
              )}
              <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-slate-900 text-sm">
                <span>{(order.pricing.returnWalletUsed || 0) > 0 ? 'Net Cash/Online Payable:' : 'Total Amount:'}</span>
                <span className="font-mono text-emerald-700 text-base">
                  ₹{(order.pricing.payableAfterWallet ?? order.pricing.totalAmount).toFixed(2)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 pt-0.5 flex justify-between">
                <span>Payment Mode:</span>
                <span className="font-semibold text-slate-800">{order.payment.method}</span>
              </div>
            </div>
          </div>

          {/* Credit Note if issued */}
          {order.creditNote.isIssued && (
            <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 text-xs text-rose-900 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-200 pb-2">
                <div className="flex items-center gap-2 font-black text-rose-900 text-sm">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  <span>GST Credit Note (Sec 34): {order.creditNote.creditNoteNumber}</span>
                </div>
                <span className="px-2 py-0.5 bg-white border border-rose-300 rounded font-mono text-[10px] font-bold text-rose-800">
                  Against Invoice: {order.invoice.invoiceNumber || `INV-${order.orderId}`}
                </span>
              </div>
              <p><strong>Reason:</strong> {order.creditNote.reason}</p>
              <p><strong>Routing / Refund Mode:</strong> {order.creditNote.returnRoutedTo}</p>
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] bg-white/80 p-2 rounded-lg border border-rose-200 font-mono">
                <div>Commission: <strong>₹0.00</strong> <span className="text-slate-400">(Reversed)</span></div>
                <div>TDS 194-O: <strong>₹0.00</strong> <span className="text-slate-400">(Reversed)</span></div>
                <div>TCS Sec 52: <strong>₹0.00</strong> <span className="text-slate-400">(Reversed)</span></div>
              </div>
              <p className="text-[11px] text-rose-700">
                Issued At: {new Date(order.creditNote.issuedAt || order.createdAt).toLocaleString('en-IN')}
              </p>
            </div>
          )}

          {/* Legal Jurisdiction Stamp */}
          <div className="pt-4 border-t border-slate-200 text-center">
            <div className="inline-block bg-slate-100 text-slate-800 font-bold px-4 py-1.5 rounded-lg text-xs tracking-wide border border-slate-300">
              Jurisdiction: {order.legalJurisdiction || 'Gadhi Court (गाढ़ी कोर्ट)'}
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              This is a computer-generated tax invoice valid under Rajasthan State E-Commerce Retail Regulations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
