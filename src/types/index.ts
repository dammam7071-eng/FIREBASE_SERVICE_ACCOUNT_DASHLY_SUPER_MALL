export type UserRole =
  | 'MasterAdmin'
  | 'BranchManager'
  | 'BranchSupervisor'
  | 'CEO'
  | 'LargeVendorWeb'
  | 'SmallVendorApp'
  | 'RiderApp'
  | 'CustomerApp';

export type ProductCategory =
  | 'HotSnacks'
  | 'SweetsMithai'
  | 'DailyNeeds'
  | 'FestiveSeasonal'
  | 'ClothingApparel'
  | 'ToysGames'
  | 'BeautyCare'
  | 'GiftingDecor'
  | 'MobileAccessories'
  | 'GeneralCatalog';

export type OrderStatus =
  | 'Pending'
  | 'QC_Passed'
  | 'Scanned'
  | 'Delivering'
  | 'Delivered'
  | 'QC_Rejected'
  | 'Location_Out_Of_Range'
  | 'Cancelled_NoResponse'
  | 'Cancelled'
  | 'Returned'
  | 'Escrow_Released';

export interface LocationCoords {
  latitude: number;
  longitude: number;
}

export interface User {
  userId: string;
  name: string;
  shopName: string;
  phone: string;
  panNumber: string;
  role: UserRole;
  branchId: string;
  isGstRegistered: boolean;
  gstin: string;
  isSelfDeliveryEnabled: boolean;
  assignedVendorId: string;
  categoryType: ProductCategory;
  nextAutoBarcodeSeq: number;
  location: LocationCoords;
  closingTime: string; // e.g. "21:00"
  isClosed: boolean;
  isBlockedByAdmin: boolean;
  escrowHoldBalance: number;
  availableWalletBalance: number;
  totalTdsDeducted: number;
  totalTcsCollected: number;
  currentCodCashInHand: number;
  isOnline: boolean;
  scheduledShiftStart?: string; // e.g. "08:00"
  dutyCheckedInAt?: string; // ISO timestamp when scanned at supervisor terminal
  dutyExpiresAt?: string; // ISO timestamp = dutyCheckedInAt + 12 hours
  lastSupervisorTerminalId?: string; // e.g. "SUP-BANSWARA-COUNTER-01"
  bankAccountHolder?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfscCode?: string;
  enrolmentId?: string; // 15-char Unregistered E-Commerce Enrolment ID (www.gst.gov.in) for Non-GST intra-state sellers
  fssaiNumber?: string; // Optional 14-digit FSSAI Registration/License Number for food/grocery vendors
  deliveryRadiusKM?: number; // Strict delivery geofence: 2 KM for small/hot-snack vendors, 15 KM for large vendors
  shopAreaLabel?: string; // Neighborhood/Zone name (e.g. "खांदू कॉलोनी, बांसवाड़ा")
  taxDeclarationAccepted?: boolean; // Legal vendor tax liability self-declaration
  taxDeclarationAcceptedAt?: string;
  annualTurnoverBaseline?: number; // Optional FY cumulative sales baseline for ₹35L/₹40L GST threshold monitor
  riderPassword?: string; // Rider login password created by Branch Manager
  vehicleNumber?: string; // Bike / Scooter registration number (e.g. RJ-03-SC-4521)
  drivingLicenseNo?: string; // Rider Driving License number
  aadhaarLast4?: string; // Rider Aadhaar last 4 digits for KYC verification
  createdAt: string;
}

export interface RiderDutyCheckInRecord {
  recordId: string;
  riderId: string;
  riderName: string;
  branchId: string;
  supervisorId: string;
  supervisorName: string;
  shiftScheduledTime: string; // "08:00"
  actualCheckInTime: string; // ISO string
  checkInStatus: 'ON_TIME' | 'EARLY_WINDOW' | 'LATE_WINDOW' | 'REJECTED_WINDOW';
  expiresAt: string; // +12 hours
  isCurrentlyActive: boolean;
}

export interface Product {
  productId: string;
  vendorId: string;
  isDashboardAdminProduct: boolean;
  name: string;
  normalizedName: string;
  barcode: string;
  photoUrl: string;
  price: number;
  mrp?: number; // Printed Maximum Retail Price — selling price can never exceed MRP
  stockQuantity: number;
  branchStock?: Record<string, number>; // e.g. { 'Banswara': 10, 'Sagwara': 0, 'Dungarpur': 15 }
  categoryType: ProductCategory;
  isActiveSeasonal: boolean;
  isBlockedByAdmin: boolean;
  customDeliveryFee?: number; // Strictly for Dashly Warehouse items (0 or undefined = Free Delivery; Vendor items always 0)
  shelfRack?: string; // Warehouse Shelf/Rack Location Tag (e.g. "Rack B-3")
  countryOfOrigin?: string; // Consumer Protection (E-Commerce) Rules, 2020 — defaults to "India"
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  barcode: string;
  quantity: number;
  price: number;
  deliverySpeed?: 'Express30to50Min' | 'Standard7Day';
  fulfillFromBranchId?: string; // Internal: which warehouse has the stock
}

export interface OrderCustomer {
  name: string;
  phone: string;
  address: string;
  location: LocationCoords;
}

export interface OrderPricing {
  itemTotal: number;
  deliveryCharge: number;
  totalAmount: number;
  vendorPayout: number;
  platformCommission: number;
  tcsAmount: number;
  tdsAmount: number;
  returnWalletUsed?: number;
  payableAfterWallet?: number;
}

export interface OrderRiderWorkflow {
  parcelBarcode: string;
  isScannedByRider: boolean;
  deliveryOtp: string;
  isOtpVerified: boolean;
  status: OrderStatus;
  deliveredAt?: string;
  rejectionReason?: string;
}

export interface OrderPayment {
  method: 'COD' | 'Online';
  codCollected: boolean;
  cashReceivedByManager: boolean;
}

export interface OrderInvoice {
  isGenerated: boolean;
  invoiceNumber: string;
  invoiceUrl: string;
  generatedAt?: string;
  branchGstin?: string;
  billingFirmName?: string;
  sellerType?: 'DASHLY_WAREHOUSE' | 'VENDOR';
  sellerShopName?: string;
  sellerGstin?: string;
  isSellerGstRegistered?: boolean;
}

export interface OrderCreditNote {
  isIssued: boolean;
  creditNoteNumber: string;
  reason: string;
  returnRoutedTo: string;
  issuedAt?: string;
  reversedCommission?: number;
  reversedTds?: number;
  reversedTcs?: number;
  reversedVendorPayout?: number;
  taxReversedAt?: string;
}

export function isOrderReturnedOrCancelled(order: Order): boolean {
  const status = order.riderWorkflow?.status;
  return (
    status === 'Returned' ||
    status === 'Cancelled' ||
    status === 'Cancelled_NoResponse' ||
    status === 'QC_Rejected' ||
    order.creditNote?.isIssued === true
  );
}

export interface Order {
  orderId: string;
  branchId: string;
  vendorId: string;
  isSelfDelivery: boolean;
  riderId: string;
  riderWorkflow: OrderRiderWorkflow;
  customer: OrderCustomer;
  items: OrderItem[];
  pricing: OrderPricing;
  payment: OrderPayment;
  invoice: OrderInvoice;
  creditNote: OrderCreditNote;
  legalJurisdiction: string; // Default: 'Gadhi Court (गाढ़ी कोर्ट)'
  createdAt: string;
  tableABin?: string; // 'A1' to 'A10'
  tableBBin?: string; // 'B1' to 'B10'
  routeClusterId?: string; // e.g. 'CLUSTER-B2-01'
  routeSequenceIndex?: number; // 1 for Order A, 2 for Order B, 3 for Order C
  isPackingComplete?: boolean;
  packedItemScans?: Record<string, number>; // productId -> scanned count
  hasInterHubTransfer?: boolean;
  deliverySpeedSummary?: string; // e.g. "⚡ 30-50 मिनट" or "🚚 7-दिन डिलीवरी"
  payoutBatchId?: string;
  payoutSettledAt?: string;
  parentOrderId?: string; // Shared Parent Order ID when cart splits across multiple sellers
  shipmentIndex?: number; // 1-based parcel index (e.g. 1 of 2)
  shipmentCount?: number; // Total split parcels from the same checkout
  sellerType?: 'DASHLY_WAREHOUSE' | 'VENDOR';
}

export interface RegisteredCustomerRecord {
  customerId: string; // Firestore ownerUid or normalized local customer ID
  name: string;
  phone: string;
  address: string;
  branchId: string; // 'Banswara' | 'Sagwara' | 'Dungarpur'
  homeTown?: string;
  returnWalletBalance: number;
  registeredAt: string;
  source: 'cloud' | 'local';
}

export interface RouteCluster {
  clusterId: string;
  branchId: string;
  tableBBin: string; // 'B1' to 'B10'
  routeAreaName: string; // e.g. 'Station Road & Civil Lines Route'
  orderIds: string[]; // 1 to 3 orders max!
  attachedReturnIds?: string[]; // Auto-attached nearby return pickups (up to 2) unlocked after deliveries complete
  returnCorridorRadiusKm?: number; // Default 3 KM around route stops
  assignedRiderId: string;
  status: 'Sorting' | 'ReadyAtBinB' | 'InTransit' | 'Delivered';
  createdAt: string;
}

export interface ReturnPickupOrder {
  returnId: string;
  branchId: string;
  originalOrderId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerLocation: LocationCoords;
  itemName: string;
  itemBarcode: string;
  reason: string;
  status: 'Pending' | 'AssignedToRider' | 'PickedUp' | 'DepositedAtHub';
  assignedRiderId: string;
  clusterId?: string;
  matchedDistanceKm?: number; // Distance in KM from nearest delivery stop on the attached route
  matchedRouteArea?: string;
  isPriorityStandalone?: boolean; // Day 6-7 emergency direct pickup dispatched to a free rider
  sourceSelfReturnId?: string; // Set when converted from an un-dropped Self-Return into Rider Radar
  returnWindowDeadlineAt?: string; // 7-day SLA expiry ISO timestamp
  isLockedUntilDeliveriesComplete: boolean;
  createdAt: string;
}

export interface ReturnSlaInfo {
  ageDays: number;
  hoursRemaining: number;
  slaLevel: 'GREEN_ROUTE_MATCH' | 'YELLOW_DAY5_ALERT' | 'RED_DAY6_EMERGENCY';
  badgeText: string;
  isUrgent: boolean;
}

export interface RiderTripState {
  activeClusterId: string | null;
  isTripStarted: boolean;
  currentStopIndex: number; // 0: Order A, 1: Order B, 2: Order C, 3: Return D
  unlockedReturnId: string | null;
}

export interface SystemSetting {
  configKey: string;
  branchId: string;
  manualDeliveryCharge: number;
  maxCodCashLimitPerRider: number;
  customerCareNumber: string;
  riderSupportNumber: string;
  vendorHelplineNumber: string;
  billingFirmName?: string;
  gstin?: string;
  tradeLicenseNo?: string;
}

export interface WhatsAppNotification {
  id: string;
  phone: string;
  recipientName: string;
  message: string;
  category: 'ORDER_PLACED' | 'OTP_ALERT' | 'DELIVERED' | 'ESCROW_RELEASE' | 'COD_LIMIT' | 'INTER_HUB_TRANSFER';
  timestamp: string;
}

export interface CustomerProfile {
  isRegistered: boolean;
  name: string;
  phone: string;
  address: string;
  addressLabel?: 'Home' | 'Work' | 'Other';
  houseFloor?: string;
  directions?: string;
  selectedBranchId: string;
  homeTown?: string;
  homeLocation?: LocationCoords;
  currentLiveAddress?: string;
  currentLiveCoords?: LocationCoords;
  termsAccepted: boolean;
  termsAcceptedAt?: string;
  jurisdictionAccepted: string; // 'Gadhi Court (गाढ़ी कोर्ट)'
  returnWalletBalance?: number;
}

export type StaffRole =
  | 'MasterAdmin'
  | 'GeneralManager'
  | 'BranchManager'
  | 'BranchSupervisor'
  | 'WarehouseStaff'
  | 'OrderPicker'
  | 'PackingBoy'
  | 'LoaderHelper'
  | 'QcReturnStaff'
  | 'SecurityGuard'
  | 'Housekeeping'
  | 'CashierAccountant'
  | 'CustomerSupport'
  | 'InterHubDriver'
  | 'Custom';

export const STAFF_ROLE_OPTIONS: {
  value: Exclude<StaffRole, 'MasterAdmin'>;
  labelHi: string;
  labelEn: string;
  emoji: string;
  defaultRequiresLogin: boolean;
  supervisorCanAdd: boolean;
}[] = [
  { value: 'GeneralManager', labelHi: 'जनरल मैनेजर (General Manager · सभी 3 शाखाएं)', labelEn: 'General Manager (All 3 Hubs)', emoji: '🏅', defaultRequiresLogin: true, supervisorCanAdd: false },
  { value: 'BranchManager', labelHi: 'ब्रांच मैनेजर (Branch Manager)', labelEn: 'Branch Manager', emoji: '👔', defaultRequiresLogin: true, supervisorCanAdd: false },
  { value: 'BranchSupervisor', labelHi: 'ब्रांच सुपरवाइजर (Supervisor)', labelEn: 'Branch Supervisor', emoji: '📋', defaultRequiresLogin: true, supervisorCanAdd: false },
  { value: 'WarehouseStaff', labelHi: 'वेयरहाउस इनचार्ज (Warehouse Incharge)', labelEn: 'Warehouse Incharge', emoji: '📦', defaultRequiresLogin: true, supervisorCanAdd: false },
  { value: 'CashierAccountant', labelHi: 'कैशियर / अकाउंटेंट (Cashier & Accounts)', labelEn: 'Cashier / Accountant', emoji: '💰', defaultRequiresLogin: true, supervisorCanAdd: false },
  { value: 'CustomerSupport', labelHi: 'कस्टमर सपोर्ट / कॉल ऑपरेटर (Tele-Caller)', labelEn: 'Customer Support', emoji: '🎧', defaultRequiresLogin: true, supervisorCanAdd: true },
  { value: 'OrderPicker', labelHi: 'ऑर्डर पिकर (Order Picker)', labelEn: 'Order Picker', emoji: '🧺', defaultRequiresLogin: false, supervisorCanAdd: true },
  { value: 'PackingBoy', labelHi: 'पैकिंग बॉय / पैकर (Packing Boy)', labelEn: 'Packing Boy', emoji: '🛍️', defaultRequiresLogin: false, supervisorCanAdd: true },
  { value: 'LoaderHelper', labelHi: 'लोडर / हेल्पर (Loader & Helper)', labelEn: 'Loader / Helper', emoji: '💪', defaultRequiresLogin: false, supervisorCanAdd: true },
  { value: 'QcReturnStaff', labelHi: 'QC व रिटर्न चेकर (Quality & Return)', labelEn: 'QC / Return Checker', emoji: '🔍', defaultRequiresLogin: false, supervisorCanAdd: true },
  { value: 'SecurityGuard', labelHi: 'सिक्योरिटी गार्ड / चौकीदार (Security Guard)', labelEn: 'Security Guard', emoji: '🛡️', defaultRequiresLogin: false, supervisorCanAdd: true },
  { value: 'Housekeeping', labelHi: 'सफाई व मेंटेनेंस (Housekeeping / Cleaner)', labelEn: 'Housekeeping', emoji: '🧹', defaultRequiresLogin: false, supervisorCanAdd: true },
  { value: 'InterHubDriver', labelHi: 'इंटर-हब वैन ड्राइवर (Inter-Hub Van Driver)', labelEn: 'Inter-Hub Driver', emoji: '🚐', defaultRequiresLogin: false, supervisorCanAdd: true },
  { value: 'Custom', labelHi: 'अन्य / नया पद खुद लिखें (Custom Role)', labelEn: 'Custom Role', emoji: '✏️', defaultRequiresLogin: false, supervisorCanAdd: true },
];

export interface StaffUser {
  userId: string;
  name: string;
  email: string;
  password: string;
  role: StaffRole;
  customRoleTitle?: string;
  requiresPortalLogin?: boolean;
  shiftTiming?: string;
  addedBy?: string;
  branchId: string; // 'Banswara' | 'Sagwara' | 'Dungarpur' | 'ALL'
  phone: string;
  status: 'active' | 'blocked';
  monthlyBasicSalary?: number; // Default monthly basic salary in INR for automatic payroll sheet generation
  createdAt: string;
}

export type PortalMode =
  | 'customer'
  | 'vendor'
  | 'rider'
  | 'manager'
  | 'branch_manager'
  | 'branch_supervisor'
  | 'warehouse'
  | 'attendance'
  | 'master_admin';

export interface ThemeConfig {
  themeName: string;
  primaryColor: string;
  target: string;
}

export const DASHLY_UI_THEMES: Record<PortalMode, ThemeConfig> = {
  customer: {
    themeName: 'Emerald Fresh',
    primaryColor: '#10B981',
    target: 'Daily Needs & General Catalog (No Vendor Names Visible)',
  },
  vendor: {
    themeName: 'Royal Blue Business',
    primaryColor: '#2563EB',
    target: 'Small & Large Vendors with Wallet Requests',
  },
  rider: {
    themeName: 'Amber Speed',
    primaryColor: '#F59E0B',
    target: 'Delivery & Navigation',
  },
  manager: {
    themeName: 'Slate Operations',
    primaryColor: '#1E293B',
    target: 'Branch Manager & Cash Vault',
  },
  branch_manager: {
    themeName: 'Indigo Branch Vault',
    primaryColor: '#4338CA',
    target: 'Branch Manager: Local Cash Vault, Rider COD & SLA Monitor',
  },
  branch_supervisor: {
    themeName: 'Teal Field Dispatch',
    primaryColor: '#0D9488',
    target: 'Branch Supervisor: Nearest Rider Dispatch & 30m Ground Operations',
  },
  warehouse: {
    themeName: 'Cyan Logistics',
    primaryColor: '#0891B2',
    target: 'Dark Store Bins, Inventory Inward, Table A & B Sorting',
  },
  attendance: {
    themeName: 'Emerald Biometric Kiosk',
    primaryColor: '#059669',
    target: 'Warehouse Gate Live Face-Photo Attendance Terminal',
  },
  master_admin: {
    themeName: 'Crimson Supreme Command',
    primaryColor: '#991B1B',
    target: 'Master Admin: Multi-Branch Control, Global GMV & Staff Password Management',
  },
};

export interface HotBatchAlert {
  id: string;
  itemName: string;
  branchId: string;
  vendorShopName: string;
  vendorLocation: LocationCoords;
  maxRadiusKM: number; // Strictly 2.0 KM for fresh hot snacks & self-delivery
  timestamp: string;
  expiresAt: string;
}

export type LedgerTransactionType =
  | 'ORDER_ESCROW_HOLD'
  | 'ESCROW_RELEASE'
  | 'PAYOUT_WITHDRAWAL'
  | 'COD_CASH_HANDOVER'
  | 'COMMISSION_COLLECTION'
  | 'TCS_TDS_REMITTANCE';

export interface LedgerTransaction {
  txnId: string;
  bankUtr: string; // 12-digit Bank UTR / Payment Gateway Webhook ID (Anti-fake entry lock)
  orderId?: string;
  vendorId?: string;
  riderId?: string;
  type: LedgerTransactionType;
  amount: number;
  debitAccount: string;
  creditAccount: string;
  status: 'VERIFIED_SETTLED' | 'IN_ESCROW' | 'PENDING_HANDSHAKE';
  handshakeOtpVerified?: boolean;
  notes: string;
  timestamp: string;
}

export interface VendorPayoutSettlementBatchItem {
  vendorId: string;
  shopName: string;
  ownerName: string;
  branchId: string;
  panNumber: string;
  gstin: string;
  bankAccountHolder: string;
  bankName: string;
  bankAccountNumber: string;
  bankIfscCode: string;
  amountPaid: number;
  maturedOrderCount: number;
  maturedOrderIds: string[];
}

export interface VendorPayoutSettlementBatch {
  batchId: string;
  bankUtrRef: string;
  settledAt: string;
  totalAmount: number;
  vendorCount: number;
  settledBy: string;
  notes?: string;
  items: VendorPayoutSettlementBatchItem[];
}

export interface CodHandoverRequest {
  handoverId: string;
  riderId: string;
  branchId: string;
  amount: number;
  handoverOtp: string; // 4-digit code generated for two-way manager-rider verification
  status: 'PENDING_OTP' | 'COMPLETED' | 'REJECTED';
  bankUtr: string;
  createdAt: string;
  completedAt?: string;
}

export interface SupervisorCashRecord {
  recordId: string;
  riderId: string;
  supervisorUserId: string;
  branchId: string;
  totalDueAmount: number;
  receivedAmount: number;
  remainingRiderBalance: number;
  voucherUtr: string;
  status: 'IN_SUPERVISOR_BAG' | 'TRANSFERRED_TO_VAULT';
  timestamp: string;
}

export interface InterHubTransferItem {
  productId: string;
  name: string;
  productName?: string;
  barcode: string;
  quantity: number;
}

export interface InterHubTransfer {
  transferId: string;
  orderId: string;
  sourceBranchId: string; // Origin warehouse where stock exists (e.g. 'Sagwara')
  destinationBranchId: string; // Destination warehouse for customer delivery (e.g. 'Banswara')
  items: InterHubTransferItem[];
  status: 'PendingRelease' | 'InTransit' | 'ReceivedAtHub' | 'DispatchedToRider';
  releaseManifestCode: string; // e.g. "TRF-MAN-8821"
  releasedBy?: string;
  releasedAt?: string;
  receivedBy?: string;
  receivedAt?: string;
  notes?: string;
  createdAt: string;
}

export type ThreatType =
  | 'FAKE_ID_ATTEMPT'
  | 'DDOS_HANG_ATTACK'
  | 'CLONE_APP_DETECTION'
  | 'GEO_SPOOFING'
  | 'BRUTE_FORCE_OTP';

export type ThreatSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM';

export type ThreatStatus = 'BLOCKED' | 'FLAGGED' | 'INVESTIGATING' | 'DISMISSED';

export interface CyberThreatLog {
  threatId: string;
  threatType: ThreatType;
  severity: ThreatSeverity;
  status: ThreatStatus;
  targetDomain: string;
  sourceIp: string;
  isp: string;
  deviceModel: string;
  os: string;
  deviceFingerprint: string;
  location: {
    city: string;
    state: string;
    lat: number;
    lng: number;
    towerArea: string;
  };
  suspiciousAction: string;
  attemptedIdentities: string[];
  detectedAt: string;
  blockedAt?: string;
  evidenceReportGenerated: boolean;
  legalNoticeNumber?: string;
  blockedDevice?: boolean;
}

export interface SupplierSuppliedItem {
  barcode: string;
  name: string;
  lastPurchasePrice: number;
  hsnCode?: string;
  defaultCategory?: ProductCategory;
  unit: string;
}

export interface SupplierBuyerAccount {
  supplierId: string;
  name: string;
  firmName: string;
  gstin: string;
  phone: string;
  city: string;
  branchId: string;
  totalPurchaseAmount: number;
  totalPaidAmount: number;
  outstandingBalance: number;
  itemsSupplied: SupplierSuppliedItem[];
  createdAt: string;
}

export interface ProcurementInwardItem {
  barcode: string;
  name: string;
  quantity: number;
  purchaseCost: number;
  mrp: number;
  totalAmount: number;
  unit: string;
  category?: string;
  previouslySupplied?: boolean;
}

export interface ProcurementInvoice {
  procurementId: string;
  invoiceNumber: string;
  invoiceDate?: string;
  supplierId: string;
  supplierName: string;
  supplierFirm: string;
  branchId: string;
  items: ProcurementInwardItem[];
  totalBillAmount: number;
  paidAmount: number;
  paymentMethod: 'RTGS_NEFT' | 'CHEQUE' | 'CASH' | 'CREDIT_PENDING';
  bankUtr: string;
  outstandingBalance: number;
  enteredByStaffId: string;
  enteredByStaffName: string;
  enteredByStaffRole: string;
  enteredAt: string;
  notes?: string;
}

export type SelfReturnStatus = 'PendingDropoff' | 'Completed_Restocked' | 'QC_Rejected' | 'Expired';

export interface SelfReturnRequest {
  selfReturnId: string; // e.g. 'SRET-2026-101'
  orderId: string;
  branchId: string;
  warehouseAddress: string;
  customerName: string;
  customerPhone: string;
  itemName: string;
  itemBarcode: string;
  quantity: number;
  refundAmount: number;
  paymentMethod: 'COD' | 'Online';
  reason: string;
  secretPin: string; // 4-digit Customer PIN verified at Warehouse Counter
  counterWindow: string; // Strictly '10:00 AM - 4:00 PM'
  status: SelfReturnStatus;
  qcChecklist?: {
    productMatched: boolean;
    sealAndTagIntact: boolean;
    quantityComplete: boolean;
  };
  refundTarget: 'ReturnWallet'; // Strictly ONLY Return Wallet (रिटर्न वॉलेट)
  creditNoteNumber?: string;
  verifiedByStaffId?: string;
  verifiedByStaffName?: string;
  rejectionReason?: string;
  createdAt: string;
  completedAt?: string;
}

export type VendorReturnHandoverStatus = 'ReadyAtWarehouse' | 'CollectedByVendor';

export interface VendorReturnHandover {
  handoverId: string; // e.g. 'VRB-2026-101'
  vendorId: string;
  vendorShopName: string;
  vendorPhone: string;
  branchId: string;
  originalOrderId: string;
  sourceReturnId: string; // SelfReturnId or Rider ReturnId
  sourceType: 'SelfReturnCounter' | 'RiderReturnPickup';
  itemName: string;
  itemBarcode: string;
  quantity: number;
  reason: string;
  binSlot: string; // e.g. 'VR-BIN-01'
  collectionOtp: string; // 4-digit OTP verified at Warehouse Vendor Return Box
  status: VendorReturnHandoverStatus;
  collectedByName?: string;
  verifiedByStaffName?: string;
  createdAt: string;
  collectedAt?: string;
}

export type WarehouseStockTransferStatus =
  | 'InTransit'
  | 'Received'
  | 'ReceivedWithShortage'
  | 'Cancelled';

export interface WarehouseStockTransfer {
  challanId: string; // e.g. 'STO-2026-101'
  productId: string;
  productName: string;
  barcode: string;
  unitPrice: number;
  sourceBranchId: string; // e.g. 'Banswara'
  destinationBranchId: string; // e.g. 'Sagwara'
  dispatchedQty: number; // Deducted immediately from sourceBranchId
  receivedQty?: number; // Added immediately to destinationBranchId on receive
  shortageQty?: number; // dispatchedQty - receivedQty if short/damaged
  shortageReason?: string;
  receivingPin: string; // 4-digit PIN verified at destination warehouse
  destinationShelfRack?: string;
  vehicleOrCourier?: string;
  notes?: string;
  status: WarehouseStockTransferStatus;
  dispatchedByName: string;
  dispatchedByRole: string;
  dispatchedAt: string;
  receivedByName?: string;
  receivedAt?: string;
  cancelledByName?: string;
  cancelledAt?: string;
}

export const WAREHOUSE_COUNTER_LOCATIONS: Record<
  string,
  { nameHi: string; nameEn: string; address: string; timing: string; lat: number; lng: number }
> = {
  Banswara: {
    nameHi: 'बांसवाड़ा वेयरहाउस — सेल्फ-रिटर्न काउंटर',
    nameEn: 'Banswara Warehouse — Self-Return Counter',
    address: 'Dashly Super Mall Central Warehouse, Gadhi Road, Near Industrial Area, Banswara (RJ)',
    timing: '10:00 AM - 4:00 PM',
    lat: 23.8824,
    lng: 74.435,
  },
  Sagwara: {
    nameHi: 'सागवाड़ा वेयरहाउस — सेल्फ-रिटर्न काउंटर',
    nameEn: 'Sagwara Warehouse — Self-Return Counter',
    address: 'Dashly Super Mall Hub Warehouse, Near Clock Tower, Main Road, Sagwara (RJ)',
    timing: '10:00 AM - 4:00 PM',
    lat: 23.6738,
    lng: 74.0247,
  },
  Dungarpur: {
    nameHi: 'डूंगरपुर वेयरहाउस — सेल्फ-रिटर्न काउंटर',
    nameEn: 'Dungarpur Warehouse — Self-Return Counter',
    address: 'Dashly Super Mall Hub Warehouse, Shastri Colony Main Road, Dungarpur (RJ)',
    timing: '10:00 AM - 4:00 PM',
    lat: 23.8427,
    lng: 73.7147,
  },
};

export interface StaffAttendanceRecord {
  attendanceId: string; // e.g. 'ATT-2026-11-29-STAFF101'
  staffUserId: string;
  staffName: string;
  staffPhone: string;
  staffRole: string;
  branchId: string; // 'Banswara' | 'Sagwara' | 'Dungarpur'
  dateStr: string; // 'YYYY-MM-DD'
  checkInTime: string; // ISO timestamp
  checkInPhotoDataUrl?: string; // Compressed front-camera JPEG snapshot
  checkOutTime?: string; // ISO timestamp
  checkOutPhotoDataUrl?: string; // Compressed front-camera JPEG snapshot
  totalHoursWorked?: number;
  isLate: boolean;
  status: 'Present_OnDuty' | 'Checked_Out';
}

export type JobApplicationType = 'FullTimeJob' | 'Internship';

export type JobPositionRole =
  | 'GeneralManager'
  | 'BranchManager'
  | 'BranchSupervisor'
  | 'WarehouseStaff'
  | 'CashierAccountant'
  | 'CustomerSupport'
  | 'PackingBoy'
  | 'DeliveryRider'
  | 'OperationsIntern'
  | 'MarketingSalesIntern'
  | 'AccountsFinanceIntern'
  | 'ITTechIntern';

export type InternshipDuration = 'None' | '3_Months' | '6_Months' | '12_Months';

export type JobApplicationStatus =
  | 'New'
  | 'Interview_Scheduled'
  | 'Selected'
  | 'Joined'
  | 'Completed_Certified'
  | 'Rejected';

export interface JobApplication {
  applicationId: string; // e.g. 'APP-2026-4821'
  ownerUid: string; // Applicant Firebase Auth UID (or local fallback ID)
  applicationType: JobApplicationType;
  positionRole: JobPositionRole;
  internshipDuration: InternshipDuration;
  branchId: string; // 'Banswara' | 'Sagwara' | 'Dungarpur' | 'ALL'
  applicantName: string;
  phone: string;
  email?: string;
  cityAddress: string;
  education: string;
  experienceSummary?: string;
  expectedSalaryOrStipend?: string;
  status: JobApplicationStatus;
  interviewNote?: string;
  certificateNumber?: string; // e.g. 'CERT-DASHLY-2026-1042'
  startDate?: string; // 'YYYY-MM-DD'
  endDate?: string; // 'YYYY-MM-DD'
  createdAt: string;
  updatedAt?: string;
}

export const JOB_POSITION_OPTIONS: {
  value: JobPositionRole;
  type: JobApplicationType;
  labelHi: string;
  labelEn: string;
  emoji: string;
  mappedStaffRole?: Exclude<StaffRole, 'MasterAdmin'>;
}[] = [
  { value: 'GeneralManager', type: 'FullTimeJob', labelHi: 'जनरल मैनेजर (सभी 3 शाखाएं)', labelEn: 'General Manager', emoji: '🏅', mappedStaffRole: 'GeneralManager' },
  { value: 'BranchManager', type: 'FullTimeJob', labelHi: 'ब्रांच मैनेजर (Branch Manager)', labelEn: 'Branch Manager', emoji: '👔', mappedStaffRole: 'BranchManager' },
  { value: 'BranchSupervisor', type: 'FullTimeJob', labelHi: 'ब्रांच सुपरवाइजर (Supervisor)', labelEn: 'Branch Supervisor', emoji: '📋', mappedStaffRole: 'BranchSupervisor' },
  { value: 'WarehouseStaff', type: 'FullTimeJob', labelHi: 'वेयरहाउस इनचार्ज / स्टोर स्टाफ', labelEn: 'Warehouse Staff', emoji: '📦', mappedStaffRole: 'WarehouseStaff' },
  { value: 'CashierAccountant', type: 'FullTimeJob', labelHi: 'कैशियर / अकाउंटेंट', labelEn: 'Cashier / Accountant', emoji: '💰', mappedStaffRole: 'CashierAccountant' },
  { value: 'CustomerSupport', type: 'FullTimeJob', labelHi: 'कस्टमर सपोर्ट / कॉल ऑपरेटर', labelEn: 'Customer Support', emoji: '🎧', mappedStaffRole: 'CustomerSupport' },
  { value: 'PackingBoy', type: 'FullTimeJob', labelHi: 'पैकिंग बॉय / ऑर्डर पिकर', labelEn: 'Packing Boy / Picker', emoji: '🛍️', mappedStaffRole: 'PackingBoy' },
  { value: 'DeliveryRider', type: 'FullTimeJob', labelHi: 'डिलीवरी राइडर / बाइकर', labelEn: 'Delivery Rider', emoji: '🛵', mappedStaffRole: 'Custom' },
  { value: 'OperationsIntern', type: 'Internship', labelHi: 'रिटेल व वेयरहाउस ऑपरेशंस इंटर्न', labelEn: 'Retail & Warehouse Operations Intern', emoji: '🎓', mappedStaffRole: 'WarehouseStaff' },
  { value: 'MarketingSalesIntern', type: 'Internship', labelHi: 'मार्केटिंग, सेल्स व लोकल ग्रोथ इंटर्न', labelEn: 'Marketing & Sales Intern', emoji: '📣', mappedStaffRole: 'CustomerSupport' },
  { value: 'AccountsFinanceIntern', type: 'Internship', labelHi: 'अकाउंट्स, GST बिलिंग व फाइनेंस इंटर्न', labelEn: 'Accounts & Finance Intern', emoji: '📊', mappedStaffRole: 'CashierAccountant' },
  { value: 'ITTechIntern', type: 'Internship', labelHi: 'IT, ई-कॉमर्स व ऐप ऑपरेशंस इंटर्न', labelEn: 'IT & E-Commerce Operations Intern', emoji: '💻', mappedStaffRole: 'CustomerSupport' },
];

export const INTERNSHIP_DURATION_OPTIONS: {
  value: Exclude<InternshipDuration, 'None'>;
  months: number;
  labelHi: string;
  labelEn: string;
  highlightHi: string;
}[] = [
  { value: '3_Months', months: 3, labelHi: '3 महीने की इंटर्नशिप', labelEn: '3 Months Internship', highlightHi: 'बेसिक रिटेल व स्टोर ट्रेनिंग + सर्टिफिकेट' },
  { value: '6_Months', months: 6, labelHi: '6 महीने की इंटर्नशिप', labelEn: '6 Months Internship', highlightHi: 'लाइव हब मैनेजमेंट, बिलिंग व टीम ट्रेनिंग' },
  { value: '12_Months', months: 12, labelHi: '1 साल (12 महीने) की इंटर्नशिप', labelEn: '1 Year (12 Months) Internship', highlightHi: 'मैनेजमेंट ट्रेनी प्रोग्राम + फुल-टाइम नौकरी का मौका' },
];

export type PayrollPaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER';

export type PayrollStatus = 'Draft' | 'Paid';

export interface StaffPayrollRecord {
  payrollId: string; // e.g. 'PAY_2026_12_STAFF_101'
  monthKey: string; // 'YYYY-MM'
  slipNumber: string; // e.g. 'SAL-202612-101'
  staffUserId: string;
  staffName: string;
  staffPhone: string;
  staffRole: string;
  branchId: string; // 'Banswara' | 'Sagwara' | 'Dungarpur' | 'ALL'
  monthlyBasicSalary: number;
  totalDaysInMonth: number;
  paidOffDays: number;
  presentDays: number;
  lateDays: number;
  totalHoursWorked: number;
  payableDays: number;
  earnedBasic: number;
  overtimeBonus: number;
  advanceDeduction: number;
  lateOtherDeduction: number;
  netPayableSalary: number;
  status: PayrollStatus;
  paymentMethod?: PayrollPaymentMethod;
  paymentReference?: string;
  paidAt?: string;
  paidBy?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}


