/**
 * Phase 0 TDD Security Matrix Verification Script / Specification
 * Verifies that all Dirty Dozen attack vectors map cleanly to PERMISSION_DENIED
 * under firestore.rules invariants.
 */

export interface DirtyDozenCheck {
  id: number;
  name: string;
  collection: string;
  expectedResult: 'PERMISSION_DENIED';
  enforcingRule: string;
}

export const DIRTY_DOZEN_SECURITY_MATRIX: DirtyDozenCheck[] = [
  {
    id: 1,
    name: 'Unverified Admin Email Spoof',
    collection: 'products',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'request.auth.token.email_verified == true in isAdmin() and isVerified()',
  },
  {
    id: 2,
    name: 'Cross-Account PII Read',
    collection: 'customer_profiles',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'isOwner(userId) || isAdmin() strictly blocks foreign reads',
  },
  {
    id: 3,
    name: 'Blanket List Scraping on Orders',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'allow list checks resource.data.ownerUid == request.auth.uid || isAdmin()',
  },
  {
    id: 4,
    name: 'Shadow Ghost Field Injection',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'data.keys().hasAll(...) && data.keys().hasOnly(...) in isValidOrder()',
  },
  {
    id: 5,
    name: 'Owner Identity Spoofing on Create',
    collection: 'customer_profiles',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'incoming().ownerUid == request.auth.uid && isOwner(userId)',
  },
  {
    id: 6,
    name: 'Financial Total Tampering Update',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'affectedKeys().hasOnly([status, creditNoteNumber, creditNoteReason, updatedAt])',
  },
  {
    id: 7,
    name: 'Client-Forged Timestamp Injection',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 8,
    name: 'Path ID Poisoning',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'isValidId(orderId) matches ^[a-zA-Z0-9_\\-]+$ and <= 128 chars',
  },
  {
    id: 9,
    name: 'Address String Overflow',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'data.customerAddress.size() <= 300',
  },
  {
    id: 10,
    name: 'Unbounded Items Array Bomb',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'data.items is list && data.items.size() >= 1 && data.items.size() <= 50',
  },
  {
    id: 11,
    name: 'Terminal State Modification After Delivery',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'existing().status == Pending required for customer cancel action',
  },
  {
    id: 12,
    name: 'Orphaned Self-Return Injection',
    collection: 'self_returns',
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'exists(/databases/$(database)/documents/orders/$(incoming().orderId))',
  },
];
