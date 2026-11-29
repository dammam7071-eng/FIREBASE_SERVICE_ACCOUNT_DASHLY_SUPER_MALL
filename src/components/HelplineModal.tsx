import React from 'react';
import { Phone, Shield, X, MapPin } from 'lucide-react';
import { SystemSetting } from '../types';

interface HelplineModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchSetting: SystemSetting;
  branchName: string;
}

export const HelplineModal: React.FC<HelplineModalProps> = ({
  isOpen,
  onClose,
  branchSetting,
  branchName,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-lg transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold tracking-wider uppercase mb-1">
            <Shield className="w-4 h-4" />
            <span>Official Branch Support</span>
          </div>
          <h3 className="text-xl font-bold tracking-tight">Helpline Assistance</h3>
          <div className="flex items-center gap-1.5 text-xs text-slate-300 mt-1">
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            <span>Branch: {branchName} (Rajasthan)</span>
          </div>
        </div>

        {/* Helpline List */}
        <div className="p-6 space-y-4">
          {/* Customer Care */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-emerald-500/40 transition-colors">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Customer Care & Orders
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-base font-bold text-slate-900">
                {branchSetting.customerCareNumber}
              </span>
              <a
                href={`tel:${branchSetting.customerCareNumber}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors shadow-sm"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call Care</span>
              </a>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              For order status, delivery tracking, and returns assistance.
            </p>
          </div>

          {/* Rider Support */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-amber-500/40 transition-colors">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Rider Dispatch & Navigation
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-base font-bold text-slate-900">
                {branchSetting.riderSupportNumber}
              </span>
              <a
                href={`tel:${branchSetting.riderSupportNumber}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors shadow-sm"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call Dispatch</span>
              </a>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              For route coordination, customer contact issues, and COD deposits.
            </p>
          </div>

          {/* Vendor Helpline */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-blue-500/40 transition-colors">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Vendor & Merchant Desk
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-base font-bold text-slate-900">
                {branchSetting.vendorHelplineNumber}
              </span>
              <a
                href={`tel:${branchSetting.vendorHelplineNumber}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call Merchant Desk</span>
              </a>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              For inventory onboarding, barcode synchronization, and escrow releases.
            </p>
          </div>

          {/* Regional Hubs Notice */}
          <div className="pt-2 text-center border-t border-slate-100">
            <p className="text-[11px] text-slate-400">
              अधिकृत सेवा केंद्र: बांसवाड़ा · सागवाड़ा · डूंगरपुर (राजस्थान)
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
