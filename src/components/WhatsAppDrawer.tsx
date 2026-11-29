import React from 'react';
import { X, MessageSquare, CheckCheck, Clock, ShieldAlert, Sparkles } from 'lucide-react';
import { WhatsAppNotification } from '../types';

interface WhatsAppDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: WhatsAppNotification[];
}

export const WhatsAppDrawer: React.FC<WhatsAppDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
        {/* Top Header */}
        <div className="bg-[#075E54] text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-300 border border-emerald-400/30">
              <MessageSquare className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-bold text-base">WhatsApp Automated Alerts</h3>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <p className="text-xs text-emerald-100/80">
                Live Backend Notification Feed ({notifications.length})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-white/70 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#E5DDD5]/30">
          {notifications.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              No notifications triggered yet. Place an order or update delivery to trigger alerts.
            </div>
          ) : (
            notifications.map((item) => {
              const isOtp = item.category === 'OTP_ALERT';
              const isDelivered = item.category === 'DELIVERED';
              const isCod = item.category === 'COD_LIMIT';
              const isEscrow = item.category === 'ESCROW_RELEASE';

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl p-3.5 shadow-xs border border-slate-200/70 text-xs space-y-2 relative"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      {isCod ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                      ) : isEscrow ? (
                        <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                      ) : (
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      <span>{item.recipientName}</span>
                      <span className="text-[11px] font-mono text-slate-400 font-normal">
                        ({item.phone})
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <p className="text-slate-700 leading-relaxed font-sans bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    {item.message}
                  </p>

                  <div className="flex items-center justify-between pt-1 text-[10px]">
                    <span
                      className={`font-semibold px-2 py-0.5 rounded-full ${
                        isOtp
                          ? 'bg-amber-100 text-amber-800'
                          : isDelivered
                          ? 'bg-emerald-100 text-emerald-800'
                          : isCod
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {item.category.replace('_', ' ')}
                    </span>
                    <span className="flex items-center gap-1 text-emerald-600 font-medium">
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Sent via Backend</span>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
