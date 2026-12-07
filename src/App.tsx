import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Copy, Check, X, ShieldCheck, Smartphone, Crown, Truck, Store, Lock, Camera, GraduationCap, Cookie } from 'lucide-react';
import { Navbar, UrlPortalScope } from './components/Navbar';
import { OfflineIndicator } from './components/PWAInstallButton';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { MallStore, BRANCHES, BRAND_LOGO_IMAGE, isSandboxPreviewHost } from './services/store';
import { FirebaseSyncService } from './services/firebaseSync';
import { PortalMode, Order, StaffUser } from './types';
import { LanguageProvider } from './services/languageContext';

const CustomerPortal = lazy(() =>
  import('./components/CustomerPortal').then((m) => ({ default: m.CustomerPortal }))
);
const VendorPortal = lazy(() =>
  import('./components/VendorPortal').then((m) => ({ default: m.VendorPortal }))
);
const RiderPortal = lazy(() =>
  import('./components/RiderPortal').then((m) => ({ default: m.RiderPortal }))
);
const BranchManagerPortal = lazy(() =>
  import('./components/BranchManagerPortal').then((m) => ({ default: m.BranchManagerPortal }))
);
const SupervisorPortal = lazy(() =>
  import('./components/SupervisorPortal').then((m) => ({ default: m.SupervisorPortal }))
);
const WarehousePortal = lazy(() =>
  import('./components/WarehousePortal').then((m) => ({ default: m.WarehousePortal }))
);
const MasterAdminPortal = lazy(() =>
  import('./components/MasterAdminPortal').then((m) => ({ default: m.MasterAdminPortal }))
);
const WarehouseAttendanceKiosk = lazy(() =>
  import('./components/WarehouseAttendanceKiosk').then((m) => ({
    default: m.WarehouseAttendanceKiosk,
  }))
);

const StaffLoginModal = lazy(() =>
  import('./components/StaffLoginModal').then((m) => ({ default: m.StaffLoginModal }))
);
const HelplineModal = lazy(() =>
  import('./components/HelplineModal').then((m) => ({ default: m.HelplineModal }))
);
const InvoiceModal = lazy(() =>
  import('./components/InvoiceModal').then((m) => ({ default: m.InvoiceModal }))
);
const WhatsAppDrawer = lazy(() =>
  import('./components/WhatsAppDrawer').then((m) => ({ default: m.WhatsAppDrawer }))
);
const PrivacyPolicyModal = lazy(() =>
  import('./components/PrivacyPolicyModal').then((m) => ({ default: m.PrivacyPolicyModal }))
);
const CareersApplyModal = lazy(() =>
  import('./components/CareersApplyModal').then((m) => ({ default: m.CareersApplyModal }))
);

function resolveInitialScopeAndMode(): { scope: UrlPortalScope; initialMode: PortalMode } {
  if (typeof window === 'undefined') {
    return { scope: 'all', initialMode: 'customer' };
  }
  const params = new URLSearchParams(window.location.search);
  const modeParam = (params.get('mode') || '').toLowerCase().trim();

  if (modeParam === 'customer') return { scope: 'customer', initialMode: 'customer' };
  if (modeParam === 'vendor') return { scope: 'vendor', initialMode: 'vendor' };
  if (modeParam === 'rider') return { scope: 'rider', initialMode: 'rider' };
  if (modeParam === 'attendance' || modeParam === 'kiosk') {
    return { scope: 'attendance', initialMode: 'attendance' };
  }
  if (modeParam === 'staff' || modeParam === 'admin') {
    return { scope: 'staff', initialMode: 'master_admin' };
  }

  const isSandboxOrLocal = isSandboxPreviewHost();
  const isStandalonePwa =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  if (!isSandboxOrLocal || isStandalonePwa) {
    return { scope: 'customer', initialMode: 'customer' };
  }

  return { scope: 'all', initialMode: 'customer' };
}

function isStaffPortalMode(mode: PortalMode): boolean {
  return (
    mode === 'master_admin' ||
    mode === 'branch_manager' ||
    mode === 'manager' ||
    mode === 'branch_supervisor' ||
    mode === 'warehouse'
  );
}

function hasStaffPortalAccess(staff: StaffUser | null, mode: PortalMode): boolean {
  if (!staff || staff.status !== 'active') return false;
  if (staff.role === 'MasterAdmin') return true;
  if (staff.role === 'GeneralManager') {
    return (
      mode === 'branch_manager' ||
      mode === 'manager' ||
      mode === 'branch_supervisor' ||
      mode === 'warehouse' ||
      mode === 'attendance'
    );
  }
  if (mode === 'branch_manager' || mode === 'manager') {
    return staff.role === 'BranchManager' || staff.role === 'CashierAccountant';
  }
  if (mode === 'branch_supervisor') {
    return staff.role === 'BranchManager' || staff.role === 'BranchSupervisor';
  }
  if (mode === 'warehouse') {
    return staff.role === 'BranchManager' || staff.role === 'WarehouseStaff';
  }
  return false;
}

const PORTAL_BG_CLASSES: Record<PortalMode, string> = {
  customer: 'bg-gradient-to-br from-[#D1FAE5]/70 via-[#ECFDF5] to-[#FEF3C7]/65',
  vendor: 'bg-gradient-to-br from-[#DBEAFE]/75 via-[#EFF6FF] to-[#E0E7FF]/70',
  rider: 'bg-gradient-to-br from-[#FEF3C7]/75 via-[#FFFBEB] to-[#FFEDD5]/70',
  master_admin: 'bg-gradient-to-br from-[#FFE4E6]/75 via-[#FFF1F2] to-[#FCE7F3]/70',
  branch_manager: 'bg-gradient-to-br from-[#E0E7FF]/80 via-[#EEF2FF] to-[#EDE9FE]/75',
  manager: 'bg-gradient-to-br from-[#E0E7FF]/80 via-[#EEF2FF] to-[#EDE9FE]/75',
  branch_supervisor: 'bg-gradient-to-br from-[#CCFBF1]/75 via-[#F0FDFA] to-[#CFFAFE]/70',
  warehouse: 'bg-gradient-to-br from-[#E2E8CE]/60 via-[#F4F7ED] to-[#FEF9C3]/55',
  attendance: 'bg-gradient-to-br from-slate-100 via-emerald-50/40 to-slate-100',
};

export default function App() {
  const [{ scope: portalScope, initialMode }] = useState(() => resolveInitialScopeAndMode());
  const [storeState, setStoreState] = useState(() => MallStore.getState());
  const [currentMode, setCurrentMode] = useState<PortalMode>(initialMode);
  const [isHelplineOpen, setIsHelplineOpen] = useState(false);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [isStaffLoginOpen, setIsStaffLoginOpen] = useState(false);
  const [isShareLinksOpen, setIsShareLinksOpen] = useState(false);
  const [isPrivacyPolicyOpen, setIsPrivacyPolicyOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const m = (new URLSearchParams(window.location.search).get('mode') || '').toLowerCase().trim();
    return m === 'privacy' || m === 'privacy-policy' || m === 'delete-account';
  });
  const [isCookiePrefsOpen, setIsCookiePrefsOpen] = useState(false);
  const [isCareersModalOpen, setIsCareersModalOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const m = (new URLSearchParams(window.location.search).get('mode') || '').toLowerCase().trim();
    return m === 'careers' || m === 'jobs' || m === 'internship';
  });
  const [cloudSession, setCloudSession] = useState(() => FirebaseSyncService.getSession());
  const [copiedLinkKey, setCopiedLinkKey] = useState<string | null>(null);
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<Order | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [isMapsQuotaExceeded, setIsMapsQuotaExceeded] = useState(false);

  // Listen for Google Maps Platform Demo Key quota exhaustion events
  useEffect(() => {
    const onQuotaExceeded = () => setIsMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, []);

  // Subscribe to central store updates & Firebase cloud session
  useEffect(() => {
    const unsubscribeStore = MallStore.subscribe(() => {
      setStoreState({ ...MallStore.getState() });
    });
    const unsubscribeCloud = FirebaseSyncService.subscribeSession((sess) => {
      setCloudSession(sess);
    });
    return () => {
      unsubscribeStore();
      unsubscribeCloud();
    };
  }, []);

  // Periodic Escrow Maturation Check (Simulates 1-hour cron interval in background)
  useEffect(() => {
    const interval = setInterval(() => {
      MallStore.moveExpiredEscrowToVendorWallet();
    }, 60000); // Check every minute in demo mode
    return () => clearInterval(interval);
  }, []);

  // SEO robots & canonical URL sync: index public customer storefront, noindex internal portals
  useEffect(() => {
    const isPrivatePortal =
      portalScope === 'staff' ||
      portalScope === 'rider' ||
      portalScope === 'vendor' ||
      portalScope === 'attendance' ||
      currentMode !== 'customer';

    const robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (robotsMeta) {
      robotsMeta.content = isPrivatePortal
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large';
    }

    const canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const ogUrlMeta = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!isPrivatePortal && typeof window !== 'undefined') {
      const cleanUrl =
        window.location.hostname.includes('dashlysupermall.com')
          ? 'https://www.dashlysupermall.com/'
          : `${window.location.origin}${window.location.pathname}`;
      if (canonicalLink) canonicalLink.href = cleanUrl;
      if (ogUrlMeta) ogUrlMeta.content = cleanUrl;
    }
  }, [portalScope, currentMode]);

  const branchSetting = MallStore.getBranchSetting(storeState.selectedBranchId);
  const activeBranchObj =
    BRANCHES.find((b) => b.id === storeState.selectedBranchId) || BRANCHES[0];

  const handleStaffLoginSuccess = (_staff: StaffUser, targetPortal: PortalMode) => {
    setCurrentMode(targetPortal);
  };

  const requiresLiveStaffAuth =
    !isSandboxPreviewHost() &&
    isStaffPortalMode(currentMode) &&
    !hasStaffPortalAccess(storeState.currentStaffUser, currentMode);

  return (
    <LanguageProvider>
      <div
        className={`min-h-screen w-full max-w-full overflow-x-clip flex flex-col text-slate-900 transition-colors duration-300 ${
          PORTAL_BG_CLASSES[currentMode] || PORTAL_BG_CLASSES.customer
        }`}
      >
        {isMapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm flex items-center justify-center gap-3">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
            <button
              type="button"
              onClick={() => setIsMapsQuotaExceeded(false)}
              aria-label="Dismiss notice"
              className="p-1 rounded hover:bg-amber-200/60 text-amber-900 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {/* 3-Zone Top Navigation Bar */}
      <Navbar
        currentMode={currentMode}
        onSelectMode={setCurrentMode}
        portalScope={portalScope}
        onOpenShareLinks={() => setIsShareLinksOpen(true)}
        selectedBranchId={storeState.selectedBranchId}
        onSelectBranch={(branchId) => MallStore.setBranch(branchId)}
        onOpenHelpline={() => setIsHelplineOpen(true)}
        onOpenWhatsApp={() => setIsWhatsAppOpen(true)}
        unreadAlertsCount={storeState.notifications.length}
        cartCount={cartCount}
        onOpenCart={() => setIsCartDrawerOpen(true)}
        currentStaffUser={storeState.currentStaffUser}
        onOpenStaffLogin={() => setIsStaffLoginOpen(true)}
        onOpenCareers={() => setIsCareersModalOpen(true)}
      />

      {/* Main Portal View Routing with Lazy Code Splitting */}
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-900 border-2 border-amber-400 flex items-center justify-center shadow-lg animate-pulse mb-3">
                <img
                  src={BRAND_LOGO_IMAGE}
                  alt="Dashly"
                  className="w-8 h-8 object-contain"
                />
              </div>
              <div className="text-sm font-black text-emerald-950">
                Dashly सुपर मॉल लोड हो रहा है...
              </div>
              <div className="text-[11px] text-emerald-700 mt-0.5">
                50 Minute Express Delivery · बांसवाड़ा, सागवाड़ा, डूंगरपुर
              </div>
            </div>
          }
        >
        {currentMode === 'customer' && (
          <CustomerPortal
            users={storeState.users}
            products={storeState.products}
            orders={storeState.orders}
            selectedBranchId={storeState.selectedBranchId}
            customerProfile={storeState.customerProfile}
            isCartDrawerOpen={isCartDrawerOpen}
            setIsCartDrawerOpen={setIsCartDrawerOpen}
            onCartCountChange={setCartCount}
            onViewInvoice={(order) => setSelectedInvoiceOrder(order)}
            onOpenPrivacyPolicy={() => setIsPrivacyPolicyOpen(true)}
          />
        )}

        {currentMode === 'vendor' && (
          <VendorPortal
            users={storeState.users}
            products={storeState.products}
            orders={storeState.orders}
            onViewInvoice={(order) => setSelectedInvoiceOrder(order)}
          />
        )}

        {currentMode === 'rider' && (
          <RiderPortal
            users={storeState.users}
            orders={storeState.orders}
            selectedBranchId={storeState.selectedBranchId}
            onOpenHelpline={() => setIsHelplineOpen(true)}
            onViewInvoice={(order) => setSelectedInvoiceOrder(order)}
          />
        )}

        {requiresLiveStaffAuth && (
          <div className="min-h-[72vh] flex items-center justify-center px-4 py-12">
            <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-center">
              <div className="bg-slate-900 text-white px-6 py-7">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg mb-3">
                  <Lock className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-black tracking-tight">
                  Dashly सुरक्षित स्टाफ / एडमिन गेट
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  बिना अधिकृत लॉगिन के एडमिन, मैनेजर, सुपरवाइज़र या वेयरहाउस डेटा नहीं खुल सकता।
                </p>
              </div>
              <div className="p-6 space-y-4">
                {storeState.currentStaffUser && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                    आपका वर्तमान खाता ({storeState.currentStaffUser.role}) इस पोर्टल के लिए अधिकृत नहीं है। कृपया सही रोल से लॉगिन करें।
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setIsStaffLoginOpen(true)}
                  className="w-full py-3.5 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-sm shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-5 h-5" />
                  <span>सुरक्षित लॉगिन करें (Staff / Master Admin)</span>
                </button>
                <p className="text-[11px] text-slate-500">
                  Firebase सर्वर-साइड सुरक्षा नियम व 5-प्रयास ऑटो-लॉक सक्रिय।
                </p>
              </div>
            </div>
          </div>
        )}

        {!requiresLiveStaffAuth && currentMode === 'master_admin' && (
          <MasterAdminPortal
            users={storeState.users}
            products={storeState.products}
            orders={storeState.orders}
            currentStaffUser={storeState.currentStaffUser}
            onViewInvoice={(order) => setSelectedInvoiceOrder(order)}
            onOpenLoginModal={() => setIsStaffLoginOpen(true)}
          />
        )}

        {!requiresLiveStaffAuth && (currentMode === 'branch_manager' || currentMode === 'manager') && (
          <BranchManagerPortal
            users={storeState.users}
            products={storeState.products}
            orders={storeState.orders}
            selectedBranchId={storeState.selectedBranchId}
            currentStaffUser={storeState.currentStaffUser}
            onViewInvoice={(order) => setSelectedInvoiceOrder(order)}
            onOpenLoginModal={() => setIsStaffLoginOpen(true)}
          />
        )}

        {!requiresLiveStaffAuth && currentMode === 'branch_supervisor' && (
          <SupervisorPortal
            users={storeState.users}
            orders={storeState.orders}
            selectedBranchId={storeState.selectedBranchId}
            currentStaffUser={storeState.currentStaffUser}
            onViewInvoice={(order) => setSelectedInvoiceOrder(order)}
            onOpenLoginModal={() => setIsStaffLoginOpen(true)}
          />
        )}

        {!requiresLiveStaffAuth && currentMode === 'warehouse' && (
          <WarehousePortal
            users={storeState.users}
            products={storeState.products}
            orders={storeState.orders}
            selectedBranchId={storeState.selectedBranchId}
            currentStaffUser={storeState.currentStaffUser}
            onViewInvoice={(order) => setSelectedInvoiceOrder(order)}
            onOpenLoginModal={() => setIsStaffLoginOpen(true)}
          />
        )}

        {currentMode === 'attendance' && (
          <WarehouseAttendanceKiosk
            staffUsers={storeState.staffUsers}
            riders={storeState.users.filter((u) => u.role === 'RiderApp')}
            attendanceLogs={storeState.staffAttendanceLogs || []}
            defaultBranchId={
              (typeof window !== 'undefined' &&
                new URLSearchParams(window.location.search).get('branch')) ||
              storeState.selectedBranchId
            }
            defaultView="kiosk"
            isStandaloneScreen={true}
          />
        )}
        </Suspense>
      </main>

      {/* Clean Regional Footer (Lucky Gold & Royal Emerald Theme) */}
      <footer className="bg-gradient-to-r from-[#042f24] via-[#064e3b] to-[#042f24] text-amber-100/90 text-xs py-8 border-t-2 border-amber-400/80 mt-12 shadow-inner">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 justify-center sm:justify-start">
            <img
              src={BRAND_LOGO_IMAGE}
              alt="Dashly Super Mall"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-contain p-0.5 bg-white border-2 border-amber-400/90 shadow-md shrink-0"
            />
            <div className="text-center sm:text-left space-y-1">
              <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-start">
                <span className="text-sm font-black tracking-tight">
                  <span className="text-white">Dashly </span>
                  <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 bg-clip-text text-transparent">
                    Super Mall
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400/20 text-amber-200 border border-amber-300/60">
                  ⚡ 50 Minute Delivery · Door to Door
                </span>
              </div>
              <div className="text-[11px] text-emerald-100/90">
                Central Supermarket & Hypermarket Dispatch Operations ·{' '}
                <span className="font-bold text-amber-300">बांसवाड़ा, सागवाड़ा, डूंगरपुर</span>
              </div>
            </div>
          </div>

          <div className="text-center sm:text-right space-y-1.5">
            <div className="text-[11px] text-emerald-100 flex items-center justify-center sm:justify-end gap-1.5 flex-wrap">
              <span>अधिकृत शाखाएँ:</span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 font-bold text-amber-200">
                बांसवाड़ा · सागवाड़ा · डूंगरपुर
              </span>
            </div>
            <div className="text-[10px] text-amber-200/85">
              शिकायत अधिकारी (Grievance Officer):{' '}
              <span className="font-bold text-white">Bharat Kumar Luhar</span> · ईमेल:{' '}
              <span className="font-mono font-bold text-amber-200">dammam7071@gmail.com</span> · हेल्पलाइन:{' '}
              <span className="font-mono font-bold text-amber-200">{branchSetting.customerCareNumber}</span>
            </div>
            <div className="text-[10px] text-amber-200/75">
              DPDP Act 2023 · Consumer Protection E-Commerce Rules 2020 · कानूनी क्षेत्राधिकार:{' '}
              <span className="font-semibold text-amber-200">गढ़ी / बांसवाड़ा कोर्ट (Rajasthan)</span>
            </div>
            <div className="pt-1 flex items-center justify-center sm:justify-end gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsCareersModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-emerald-950 text-[11px] font-black shadow-sm transition-colors cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5 text-emerald-950" />
                <span>🎓 नौकरी व इंटर्नशिप (3/6/12 माह) अप्लाई करें</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPrivacyPolicyOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3 h-3 text-amber-300" />
                <span>शिपिंग · रिटर्न · शिकायत व नियम</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPrivacyPolicyOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold transition-colors cursor-pointer"
              >
                <Lock className="w-3 h-3 text-amber-300" />
                <span>Privacy Policy &amp; Delete Data</span>
              </button>
              <button
                type="button"
                onClick={() => setIsCookiePrefsOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold transition-colors cursor-pointer"
              >
                <Cookie className="w-3 h-3 text-amber-300" />
                <span>कुकीज़ व सहमति (Cookies)</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Lazy-Loaded Modals & Overlays */}
      <Suspense fallback={null}>
        {isStaffLoginOpen && (
          <StaffLoginModal
            isOpen={isStaffLoginOpen}
            onClose={() => setIsStaffLoginOpen(false)}
            currentStaffUser={storeState.currentStaffUser}
            onLoginSuccess={handleStaffLoginSuccess}
          />
        )}

        {isHelplineOpen && (
          <HelplineModal
            isOpen={isHelplineOpen}
            onClose={() => setIsHelplineOpen(false)}
            branchSetting={branchSetting}
            branchName={activeBranchObj.name}
          />
        )}

        {selectedInvoiceOrder && (
          <InvoiceModal
            order={selectedInvoiceOrder}
            onClose={() => setSelectedInvoiceOrder(null)}
          />
        )}

        {isWhatsAppOpen && (
          <WhatsAppDrawer
            isOpen={isWhatsAppOpen}
            onClose={() => setIsWhatsAppOpen(false)}
            notifications={storeState.notifications}
          />
        )}

        {isPrivacyPolicyOpen && (
          <PrivacyPolicyModal
            isOpen={isPrivacyPolicyOpen}
            onClose={() => setIsPrivacyPolicyOpen(false)}
            branchSetting={branchSetting}
            customerProfile={storeState.customerProfile}
            onOpenCookieSettings={() => {
              setIsPrivacyPolicyOpen(false);
              setIsCookiePrefsOpen(true);
            }}
          />
        )}

        {isCareersModalOpen && (
          <CareersApplyModal
            isOpen={isCareersModalOpen}
            onClose={() => setIsCareersModalOpen(false)}
            defaultBranchId={storeState.selectedBranchId}
            jobApplications={storeState.jobApplications || []}
            cloudSession={cloudSession}
          />
        )}
      </Suspense>

      <CookieConsentBanner
        forceOpen={isCookiePrefsOpen}
        onCloseForceOpen={() => setIsCookiePrefsOpen(false)}
        onOpenPrivacyPolicy={() => {
          setIsCookiePrefsOpen(false);
          setIsPrivacyPolicyOpen(true);
        }}
      />

        {/* Isolated Portal Links Modal (Only visible in Staff/Admin/Preview scope) */}
        {isShareLinksOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white border-2 border-amber-300 shadow-2xl overflow-hidden">
              <div className="bg-gradient-to-r from-emerald-900 to-emerald-700 px-5 py-4 text-white flex items-center justify-between">
                <div>
                  <h3 className="text-base font-black">🔗 अलग-अलग सुरक्षित ऐप लिंक (WhatsApp &amp; Play Store)</h3>
                  <p className="text-[11px] text-emerald-100 mt-0.5">
                    जिसे जो लिंक भेजेंगे, उसके फ़ोन में सिर्फ़ वही ऐप खुलेगा और इंस्टॉल होगा!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsShareLinksOpen(false)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                {[
                  {
                    key: 'customer',
                    title: '🛍️ कस्टमर ऐप (ग्राहकों व Play Store के लिए)',
                    desc: 'इसमें एडमिन/वेंडर/राइडर बटन छुपे रहेंगे — सिर्फ कस्टमर स्टोर दिखेगा।',
                    suffix: '?mode=customer',
                    icon: <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />,
                    boxCls: 'bg-emerald-50 border-emerald-200',
                  },
                  {
                    key: 'vendor',
                    title: '🏪 वेंडर पोर्टल (दुकानदारों को WhatsApp पर भेजें)',
                    desc: 'सिर्फ वेंडर का कैटलॉग, स्टॉक व वॉलेट पोर्टल खुलेगा।',
                    suffix: '?mode=vendor',
                    icon: <Store className="w-4 h-4 text-blue-600 shrink-0" />,
                    boxCls: 'bg-blue-50 border-blue-200',
                  },
                  {
                    key: 'rider',
                    title: '🛵 राइडर ऐप (डिलीवरी बॉय को WhatsApp पर भेजें)',
                    desc: 'सिर्फ राइडर ड्यूटी, ट्रिप, OTP व कैश हैंडओवर खुलेगा।',
                    suffix: '?mode=rider',
                    icon: <Truck className="w-4 h-4 text-amber-600 shrink-0" />,
                    boxCls: 'bg-amber-50 border-amber-200',
                  },
                  {
                    key: 'staff',
                    title: '👑 मास्टर एडमिन व स्टाफ लिंक (सिर्फ आपके लिए)',
                    desc: 'मास्टर एडमिन, मैनेजर, सुपरवाइज़र और वेयरहाउस (पासवर्ड से)।',
                    suffix: '?mode=staff',
                    icon: <Crown className="w-4 h-4 text-rose-600 shrink-0" />,
                    boxCls: 'bg-rose-50 border-rose-200',
                  },
                  {
                    key: 'attendance',
                    title: '📸 वेयरहाउस गेट फेस-अटेंडेंस स्क्रीन (टैबलेट कियोस्क)',
                    desc: 'दीवार पर लगे टैबलेट के लिए — लाइव फेस फोटो के साथ स्टाफ व राइडर की हाज़िरी।',
                    suffix: '?mode=attendance',
                    icon: <Camera className="w-4 h-4 text-teal-700 shrink-0" />,
                    boxCls: 'bg-teal-50 border-teal-200',
                  },
                  {
                    key: 'careers',
                    title: '🎓 नौकरी व इंटर्नशिप (3/6/12 माह) अप्लाई लिंक',
                    desc: 'कॉलेज छात्रों व नौकरी के उम्मीदवारों को WhatsApp पर भेजें — सीधे आवेदन फॉर्म खुलेगा।',
                    suffix: '?mode=careers',
                    icon: <GraduationCap className="w-4 h-4 text-amber-700 shrink-0" />,
                    boxCls: 'bg-amber-50 border-amber-300',
                  },
                ].map((item) => {
                  const baseOrigin =
                    typeof window !== 'undefined' ? window.location.origin : 'https://www.dashlysupermall.com';
                  const fullUrl = `${baseOrigin}/${item.suffix}`;
                  const isCopied = copiedLinkKey === item.key;
                  return (
                    <div key={item.key} className={`p-3 rounded-xl border ${item.boxCls} space-y-1.5`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-black text-slate-900">
                          {item.icon}
                          <span>{item.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(fullUrl);
                            setCopiedLinkKey(item.key);
                            setTimeout(() => setCopiedLinkKey(null), 2000);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                        >
                          {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{isCopied ? 'कॉपी हुआ!' : 'Copy लिंक'}</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-600">{item.desc}</p>
                      <div className="font-mono text-[10px] bg-white/80 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-800 break-all">
                        {fullUrl}
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    नोट: आपकी मुख्य वेबसाइट <strong>www.dashlysupermall.com</strong> पर लाइव करने के बाद यही <code className="font-mono font-bold">?mode=customer</code>, <code className="font-mono font-bold">?mode=vendor</code>, <code className="font-mono font-bold">?mode=rider</code> व <code className="font-mono font-bold">?mode=staff</code> लिंक सीधे अलग-अलग पोर्टल खोलेंगे।
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        <OfflineIndicator />
      </div>
    </LanguageProvider>
  );
}
