# Dashly Super Mall — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Master Admin Authority**: Only verified `dammam7071@gmail.com` (`email_verified == true`) or verified `/admins/{uid}` records can modify branch configs, catalog products, or perform admin overrides across Banswara, Sagwara, and Dungarpur.
2. **PII Strict Isolation**: Customer profiles (`/customer_profiles/{userId}`), Orders (`/orders/{orderId}`), and Self-Returns (`/self_returns/{returnId}`) contain phone numbers and delivery addresses and MUST NEVER be readable or listable by other customers.
3. **Owner Identity Integrity**: Document creation MUST enforce `incoming().ownerUid == request.auth.uid`, and `ownerUid` + `createdAt` MUST remain immutable across all updates.
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update MUST equal `request.time`.
5. **Relational Integrity**: Self-Return requests (`/self_returns/{returnId}`) MUST reference an existing parent order in `/orders/{orderId}` belonging to the same owner (or Master Admin).
6. **Terminal State Lock**: Once an order reaches `Delivered`, `Cancelled`, `Returned`, or `Escrow_Released`, non-admin clients cannot alter it.
7. **Zero-Trust Validation & Bounds**: All IDs match `^[a-zA-Z0-9_\-]+$`, all strings enforce `.size() <= maxLength`, `items` array is capped at `<= 50`, and strict `keys().hasAll(...)` / `keys().hasOnly(...)` rejects shadow/ghost fields.

## 2. "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: User with `email: "dammam7071@gmail.com"` and `email_verified: false` tries to update `/products/PROD-101`.
2. **Customer Cross-Account PII Read**: Authenticated User B tries `get(/customer_profiles/UserA)` or `get(/orders/ORD-UserA)`.
3. **Blanket List Query Scraping**: User B runs `list(/orders)` without filtering to `ownerUid == request.auth.uid`.
4. **Shadow Field Injection on Create**: Customer creates `/orders/ORD-999` adding an extra ghost field `isAdminApproved: true`.
5. **Owner Identity Spoofing**: User B creates `/orders/ORD-999` setting `ownerUid: "UserA"`.
6. **Price / Commission Tampering Update**: Customer updates their `Pending` order trying to change `totalAmount: 1` (bypassing `affectedKeys().hasOnly(['status', 'creditNoteNumber', 'creditNoteReason', 'updatedAt'])`).
7. **Backdated Timestamp Spoofing**: Customer submits `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Path ID Poisoning (Denial of Wallet)**: Attacker writes document at `/orders/${'x'.repeat(200)}` or with illegal characters `../admin`.
9. **String Overflow (Denial of Wallet)**: Customer puts 5,000-char string inside `customerAddress` (> `maxLength: 300`).
10. **Unbounded Array Bomb**: Customer submits 200 elements in `order.items` (> 50 cap).
11. **Post-Delivery State Tampering**: Customer attempts to revert a `Delivered` order back to `Pending` or `Cancelled`.
12. **Orphaned Self-Return Injection**: Customer creates `/self_returns/SR-FAKE` pointing to a non-existent `orderId: "ORD-DOES-NOT-EXIST"`.
