# Security Specification — Fiber Shop Sistema (Firestore Rules TDD)

## 1. Data Invariants
1. **Verified Identity Isolation**: Only authenticated Google users with `request.auth.token.email_verified == true` may read or write any business collection (`users`, `sellers`, `sales`, `goals`, `sellerGoals`, `payouts`).
2. **Strict Ownership**: Every document in `sellers`, `sales`, `goals`, `sellerGoals`, and `payouts` MUST contain `ownerId == request.auth.uid`, immutable after creation. List queries MUST evaluate `resource.data.ownerId == request.auth.uid` on the rule side.
3. **Referential Integrity**: A `sale`, `sellerGoal`, or `payout` cannot be created unless the referenced `sellerId` exists in `/sellers/{sellerId}` and belongs to `request.auth.uid`.
4. **Financial & Commission Integrity**: `commissionRate` MUST be `0.05`, `quantity >= 1`, `unitPrice > 0`, `grossTotal > 0`, `discountAmount >= 0 && discountAmount <= grossTotal`, `finalTotal >= 0`, `commissionAmount >= 0`.
5. **Server Timestamps & Immutability**: `createdAt` and `updatedAt` MUST equal `request.time` on creation; `createdAt` and `ownerId` MUST remain unchanged on updates while `updatedAt == request.time`.
6. **Strict Field Allowlisting**: Every entity enforces `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on action-based updates to reject shadow fields.

## 2. "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/list** on `/sales` without `request.auth`.
2. **Unverified email write** (`email_verified: false`) creating a seller in `/sellers/{id}`.
3. **Cross-tenant owner spoofing** creating a sale with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
4. **Cross-tenant list scraping** querying `/sales` without `where('ownerId', '==', auth.uid)`.
5. **Shadow field injection** creating a seller with `{ ownerId, name, status, isAdmin: true, createdAt, updatedAt }`.
6. **ID Poisoning** writing `/sellers/` with a 200-character document ID or invalid characters (`../hack`).
7. **Orphaned Sale** creating a sale with `sellerId: "nonexistent_seller"` or a `sellerId` owned by another user.
8. **Commission Rate Tampering** creating or updating a sale with `commissionRate: 0.50` instead of `0.05`.
9. **Negative Price / Quantity Attack** creating a sale with `quantity: 0` or `finalTotal: -500`.
10. **Client Timestamp Forgery** creating a sale with a forged past `createdAt` instead of `request.time`.
11. **Immutable Field Mutation** updating a sale to alter `ownerId` or `createdAt`.
12. **PII Leak** reading `/users/{otherUserId}` while authenticated as a different user.
