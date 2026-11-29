import React from 'react';
import { Phone, MessageSquare, MapPin, ShoppingBag, KeyRound, Crown, Globe, Lock, Link2 } from 'lucide-react';
import { PortalMode, DASHLY_UI_THEMES, StaffUser } from '../types';
import { BRANCHES, BRAND_LOGO_IMAGE } from '../services/store';
import { useLanguage } from '../services/languageContext';
import { PWAInstallButton } from './PWAInstallButton';
import { CloudSyncButton } from './CloudSyncButton';

export type UrlPortalScope = 'all' | 'customer' | 'vendor' | 'rider' | 'staff' | 'attendance';

interface NavbarProps {
  currentMode: PortalMode;
  onSelectMode: (mode: PortalMode) => void;
  portalScope?: UrlPortalScope;
  onOpenShareLinks?: () => void;
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
  onOpenHelpline: () => void;
  onOpenWhatsApp: () => void;
  unreadAlertsCount: number;
  cartCount?: number;
  onOpenCart?: () => void;
  currentStaffUser?: StaffUser | null;
  onOpenStaffLogin?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentMode,
  onSelectMode,
  portalScope = 'all',
  onOpenShareLinks,
  selectedBranchId,
  onSelectBranch,
  onOpenHelpline,
  onOpenWhatsApp,
  unreadAlertsCount,
  cartCount = 0,
  onOpenCart,
  currentStaffUser,
  onOpenStaffLogin,
}) => {
  const activeTheme = DASHLY_UI_THEMES[currentMode] || DASHLY_UI_THEMES.customer;
  const { language, toggleLanguage, t } = useLanguage();
  const isSinglePortalLocked =
    portalScope === 'customer' ||
    portalScope === 'vendor' ||
    portalScope === 'rider' ||
    portalScope === 'attendance';
  const showAllCustomerControls = portalScope === 'all';
  const showStaffControls = portalScope === 'all' || portalScope === 'staff';

  return (
    <header className="sticky top-0 z-40 w-full max-w-full overflow-x-clip bg-white border-b border-slate-200 shadow-xs">
      {/* Top 3-Zone Bar */}
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 h-14 sm:h-16 min-w-0">
        {/* Zone 1: Brand Logo & Stylish Dual-Tone Gold/Emerald Wordmark */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
          <img
            src={BRAND_LOGO_IMAGE}
            alt="Dashly Super Mall Logo"
            referrerPolicy="no-referrer"
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl object-contain p-0.5 bg-white border border-amber-400/80 shadow-sm shrink-0"
          />
          <div className="flex flex-col gap-0.5 sm:gap-1 min-w-0">
            <div className="flex items-baseline gap-1 sm:gap-1.5 leading-none min-w-0">
              <span className="text-base sm:text-xl font-black tracking-tight bg-gradient-to-r from-emerald-900 via-emerald-700 to-emerald-600 bg-clip-text text-transparent drop-shadow-[0_1px_1px_rgba(6,95,70,0.12)] whitespace-nowrap">
                Dashly
              </span>
              <span className="text-base sm:text-xl font-black tracking-tight bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 bg-clip-text text-transparent drop-shadow-[0_1px_1px_rgba(180,83,9,0.2)] truncate">
                Super Mall
              </span>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 self-start px-2.5 py-0.5 rounded-full text-[9.5px] font-extrabold tracking-wide bg-gradient-to-r from-amber-200/90 via-yellow-100 to-emerald-100 text-emerald-950 border border-amber-400/75 shadow-2xs whitespace-nowrap leading-none">
              ⚡ {language === 'hi' ? '50 Minute Delivery · डोर टू डोर' : '50 Minute Delivery · Door to Door'}
            </span>
            <span className="sm:hidden inline-flex items-center gap-0.5 self-start text-[9px] font-extrabold text-emerald-800 whitespace-nowrap leading-none">
              ⚡ 50 Min Express
            </span>
          </div>
        </div>

        {/* Zone 2: Portal Navigation (Filtered cleanly by portalScope so public customers never see staff/vendor controls) */}
        {!isSinglePortalLocked && (
          <nav className="hidden lg:flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl border border-slate-200/60 overflow-x-auto">
            {showAllCustomerControls && (
              <>
                <button
                  onClick={() => onSelectMode('customer')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    currentMode === 'customer'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {t('nav.customer', 'ग्राहक ऐप', 'Customer App')}
                </button>
                <button
                  onClick={() => onSelectMode('vendor')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    currentMode === 'vendor'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {t('nav.vendor', 'वेंडर पोर्टल', 'Vendor Panel')}
                </button>
                <button
                  onClick={() => onSelectMode('rider')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    currentMode === 'rider'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {t('nav.rider', 'राइडर ऐप', 'Rider App')}
                </button>
              </>
            )}
            <button
              onClick={() => onSelectMode('master_admin')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1 ${
                currentMode === 'master_admin'
                  ? 'bg-red-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('nav.admin', 'मास्टर एडमिन', 'Master Admin')}</span>
            </button>
            <button
              onClick={() => onSelectMode('branch_manager')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1 ${
                currentMode === 'branch_manager' || currentMode === 'manager'
                  ? 'bg-indigo-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <span>👔 {t('nav.manager', 'प्रबंधक', 'Manager')}</span>
            </button>
            <button
              onClick={() => onSelectMode('branch_supervisor')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1 ${
                currentMode === 'branch_supervisor'
                  ? 'bg-teal-800 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <span>📋 {t('nav.supervisor', 'सुपरवाइज़र', 'Supervisor')}</span>
            </button>
            <button
              onClick={() => onSelectMode('warehouse')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1 ${
                currentMode === 'warehouse'
                  ? 'bg-cyan-800 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <span>📦 {t('nav.warehouse', 'वेयरहाउस', 'Warehouse')}</span>
            </button>
          </nav>
        )}

        {/* Zone 3: Branch Selector & Primary Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Strict Rule: ONLY Master Admin can switch branch hubs! All other portals (vendor, rider, manager, supervisor, warehouse) are locked to their authorized branch */}
          {currentMode === 'master_admin' ? (
            <div className="flex items-center gap-1.5 bg-red-950 border border-red-800 rounded-xl px-2.5 py-1.5 text-xs text-amber-300 shadow-sm">
              <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <select
                value={selectedBranchId}
                onChange={(e) => onSelectBranch(e.target.value)}
                className="bg-transparent text-amber-300 font-bold focus:outline-none cursor-pointer text-xs"
                title={language === 'hi' ? 'मास्टर एडमिन हब स्विच' : 'Master Admin Hub Switch'}
              >
                {BRANCHES.map((b) => (
                  <option key={b.id} value={b.id} className="bg-slate-900 text-white">
                    {language === 'hi'
                      ? b.id === 'Sagwara'
                        ? 'सागवाड़ा हब'
                        : b.id === 'Dungarpur'
                        ? 'डूंगरपुर हब'
                        : 'बांसवाड़ा हब'
                      : `${b.id} Hub`}
                  </option>
                ))}
              </select>
            </div>
          ) : currentMode === 'customer' ? (
            <div className="hidden sm:flex items-center gap-1.5 bg-emerald-50 border border-emerald-200/90 rounded-xl px-3 py-1.5 text-xs text-emerald-950 shadow-2xs">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <div className="flex items-center gap-1">
                <span className="font-black text-slate-900">
                  {language === 'hi'
                    ? selectedBranchId === 'Sagwara'
                      ? 'सागवाड़ा'
                      : selectedBranchId === 'Dungarpur'
                      ? 'डूंगरपुर'
                      : 'बांसवाड़ा'
                    : selectedBranchId}
                </span>
                <span className="text-[10px] text-emerald-800 font-semibold">
                  {language === 'hi' ? '(सक्रिय हब)' : '(Active Hub)'}
                </span>
              </div>
            </div>
          ) : (
            /* Staff & Portal Locked Hub Badge (Strictly Locked - Only Master Admin can switch) */
            <div
              className="flex items-center gap-1.5 bg-slate-100 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 select-none shadow-2xs"
              title={
                language === 'hi'
                  ? 'हब बदलने का अधिकार केवल मास्टर एडमिन के पास है'
                  : 'Only Master Admin can switch branch hubs'
              }
            >
              <Lock className="w-3 h-3 text-slate-500 shrink-0" />
              <span className="text-[10px] text-slate-500 font-bold">
                {language === 'hi' ? 'अधिकृत हब:' : 'Authorized Hub:'}
              </span>
              <span className="font-black text-slate-900">
                {language === 'hi'
                  ? selectedBranchId === 'Sagwara'
                    ? 'सागवाड़ा'
                    : selectedBranchId === 'Dungarpur'
                    ? 'डूंगरपुर'
                    : 'बांसवाड़ा'
                  : selectedBranchId}
              </span>
            </div>
          )}

          {/* Global Language Toggle (English ⇄ हिंदी) */}
          <button
            type="button"
            data-no-translate="true"
            onClick={toggleLanguage}
            className="px-2.5 py-1.5 text-xs font-black rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 flex items-center gap-1.5 transition-all shadow-2xs whitespace-nowrap cursor-pointer select-none"
            title={language === 'hi' ? 'Switch to English' : 'हिंदी में बदलें'}
          >
            <Globe className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="font-bold">
              {language === 'hi' ? 'ENG' : 'हिंदी'}
            </span>
          </button>

          {/* Live Cloud Sync (Google Auth) */}
          <CloudSyncButton compact />

          {/* PWA Mobile Install Button */}
          <PWAInstallButton />

          {/* Quick Share Links Modal Button (Visible ONLY in Admin/Staff/Preview scope) */}
          {showStaffControls && onOpenShareLinks && (
            <button
              type="button"
              onClick={onOpenShareLinks}
              className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 flex items-center gap-1.5 transition-colors shadow-2xs whitespace-nowrap cursor-pointer"
              title="Customer, Vendor, Rider व Staff के अलग लिंक कॉपी करें"
            >
              <Link2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span className="hidden xl:inline">{language === 'hi' ? 'लिंक' : 'Links'}</span>
            </button>
          )}

          {/* Staff Login / Active Badge (Hidden in Customer-only / Vendor-only / Rider-only scope) */}
          {showStaffControls && onOpenStaffLogin && (
            <button
              onClick={onOpenStaffLogin}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1.5 transition-colors shadow-2xs whitespace-nowrap ${
                currentStaffUser
                  ? 'bg-slate-900 text-white border-slate-800 hover:bg-slate-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              title="Staff Access & Login Portal"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">
                {currentStaffUser ? currentStaffUser.name.split('(')[0] : t('nav.staffLogin', 'स्टाफ लॉगिन', 'Staff Login')}
              </span>
            </button>
          )}

          {/* Cart Drawer Trigger (Hidden on mobile customer screens where Noon bottom bar shows Cart) */}
          {currentMode === 'customer' && onOpenCart && (
            <button
              onClick={onOpenCart}
              className="hidden md:flex px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors items-center gap-1.5 shadow-2xs whitespace-nowrap"
              title="View Shopping Cart"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{t('nav.cart', 'कार्ट', 'Cart')}</span>
              {cartCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-white text-emerald-800 text-[10px] font-black flex items-center justify-center font-mono">
                  {cartCount}
                </span>
              )}
            </button>
          )}

          {/* Helpline Modal Trigger */}
          <button
            onClick={onOpenHelpline}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs whitespace-nowrap"
            title="Branch Helpline Numbers"
          >
            <Phone className="w-3.5 h-3.5 text-slate-500" />
            <span>{t('nav.support', 'सहायता', 'Support')}</span>
          </button>

          {/* WhatsApp Logs Trigger (Hidden on public customer storefront) */}
          {portalScope !== 'customer' && (
            <button
              onClick={onOpenWhatsApp}
              className="p-1.5 sm:px-2.5 sm:py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap relative"
              title="Live WhatsApp Automated Notifications Feed"
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Logs</span>
              {unreadAlertsCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadAlertsCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Sub-Navigation Bar (Hidden when locked to single Customer/Vendor/Rider URL) */}
      {!isSinglePortalLocked && (
        <div className="lg:hidden bg-slate-100 border-t border-slate-200">
          <div className="flex overflow-x-auto px-4 py-2 gap-2 text-xs scrollbar-none">
            {showAllCustomerControls && (
              <>
                <button
                  onClick={() => onSelectMode('customer')}
                  className={`px-3 py-1 font-semibold rounded-lg shrink-0 ${
                    currentMode === 'customer'
                      ? 'bg-emerald-600 text-white shadow-xs font-bold'
                      : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {t('nav.customer', 'ग्राहक', 'Customer')}
                </button>
                <button
                  onClick={() => onSelectMode('vendor')}
                  className={`px-3 py-1 font-semibold rounded-lg shrink-0 ${
                    currentMode === 'vendor'
                      ? 'bg-blue-600 text-white shadow-xs font-bold'
                      : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {t('nav.vendor', 'वेंडर', 'Vendor')}
                </button>
                <button
                  onClick={() => onSelectMode('rider')}
                  className={`px-3 py-1 font-semibold rounded-lg shrink-0 ${
                    currentMode === 'rider'
                      ? 'bg-amber-600 text-white shadow-xs font-bold'
                      : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {t('nav.rider', 'राइडर', 'Rider')}
                </button>
              </>
            )}
            <button
              onClick={() => onSelectMode('master_admin')}
              className={`px-3 py-1 font-bold rounded-lg shrink-0 ${
                currentMode === 'master_admin'
                  ? 'bg-red-900 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {t('nav.admin', 'एडमिन', 'Admin')}
            </button>
            <button
              onClick={() => onSelectMode('branch_manager')}
              className={`px-3 py-1 font-bold rounded-lg shrink-0 ${
                currentMode === 'branch_manager' || currentMode === 'manager'
                  ? 'bg-indigo-900 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              👔 {t('nav.manager', 'प्रबंधक', 'Manager')}
            </button>
            <button
              onClick={() => onSelectMode('branch_supervisor')}
              className={`px-3 py-1 font-bold rounded-lg shrink-0 ${
                currentMode === 'branch_supervisor'
                  ? 'bg-teal-800 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              📋 {t('nav.supervisor', 'सुपरवाइज़र', 'Supervisor')}
            </button>
            <button
              onClick={() => onSelectMode('warehouse')}
              className={`px-3 py-1 font-bold rounded-lg shrink-0 ${
                currentMode === 'warehouse'
                  ? 'bg-cyan-800 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              📦 {t('nav.warehouse', 'वेयरहाउस', 'Warehouse')}
            </button>
          </div>
        </div>
      )}

      {/* Target Spec Notice Bar */}
      <div className="bg-slate-900 text-slate-300 px-4 py-1.5 text-xs flex items-center justify-between">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: activeTheme.primaryColor }}
            />
            <span className="font-semibold text-white whitespace-nowrap">{activeTheme.themeName}:</span>
            <span className="text-slate-300 hidden sm:inline truncate">{activeTheme.target}</span>
            <span className="text-slate-300 sm:hidden truncate max-w-[200px]">
              {activeTheme.target}
            </span>
          </div>
          <div className="text-slate-400 text-[11px] font-medium hidden sm:block shrink-0">
            {language === 'hi'
              ? 'सेवा क्षेत्र: बांसवाड़ा · सागवाड़ा · डूंगरपुर'
              : 'Delivery Hubs: Banswara · Sagwara · Dungarpur'}
          </div>
        </div>
      </div>
    </header>
  );
};
