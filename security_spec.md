# Security Specification — Sari3 Market Firestore Rules

## 1. Data Invariants
1. **Identity Integrity**: A `UserProfile` at `/users/{uid}` must have `uid == request.auth.uid`. An `Order` or `Review` must have `customerId == request.auth.uid`.
2. **No Self-Assigned Roles**: Users cannot grant themselves `admin` or `courier` privileges by modifying `/users/{uid}`. Admins live in `/admins/{uid}` (plus verified bootstrap email `abdarhmn23459@gmail.com`), and couriers are linked only via `/courierInvites/{email}` created by an admin.
3. **Catalog Referential Integrity**: Every `Product` requires an existing `Shop` at `/shops/{shopId}`. Every `Order` requires an existing `available` `Courier` at `/couriers/{courierId}` and atomically transitions that courier to `busy` (when `status == 0`).
4. **Strict Server Timestamps**: `createdAt` and `updatedAt` must equal `request.time`.
5. **Terminal State Locking**: Once an `Order` reaches `3` (delivered) or `-1` (cancelled), non-admins cannot revert status; customers can only set `reviewed: true` once when `status == 3` and atomically create `/reviews/{orderId}`.
6. **PII Isolation**: Customer phone/address inside `/orders/{orderId}` and `/users/{uid}` are readable only by the owner, assigned courier (for orders), or admin. Courier phone/email PII is isolated in `/couriers/{courierId}/private/contact`. Coupon enumeration (`list`) is restricted to admins only.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Order**: Authenticated user `u1` attempts `create` on `/orders/o1` with `customerId: "u2"`.
2. **Unverified Email Spoofing**: Attacker signs in with `email: "abdarhmn23459@gmail.com"` and `email_verified: false` to write `/shops/s1`.
3. **Shadow Update Ghost Field**: Customer `u1` updates `/users/u1` adding `{ role: "admin" }` or `{ isAdmin: true }`.
4. **State Shortcutting on Order**: Customer `u1` creates `/orders/o2` with `status: 3` (already delivered) instead of `0`.
5. **Customer Self-Advance Status**: Customer `u1` updates `/orders/o1` from `status: 0` to `status: 2`.
6. **Terminal State Tampering**: Courier updates an already-delivered order (`status: 3`) back to `status: 1`.
7. **PII Blanket Read on Orders**: Signed-in user `u2` calls `get` or `list` on `/orders` without `customerId == u2` or `courierUid == u2`.
8. **Courier PII Scraping**: Signed-in customer `u1` calls `get` on `/couriers/c1/private/contact`.
9. **Coupon Enumeration**: Signed-in customer `u1` calls `list` on `/coupons`.
10. **ID Poisoning**: Admin or user attempts write to `/orders/${"a".repeat(200)}` or `/shops/invalid$id`.
11. **Client-Forged Timestamp**: User creates `/orders/o3` with backdated `createdAt: Timestamp(2020-01-01)`.
12. **Fake Review Without Delivered Order**: Customer creates `/reviews/o1` while `/orders/o1` has `status: 1` (not delivered).
