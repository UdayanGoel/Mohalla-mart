# Mohalla Mart — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **User Identity & Immutable Role Isolation**: A user document `/users/{userId}` can only be created or updated by `request.auth.uid == userId` with a verified email (`request.auth.token.email_verified == true`). Roles are strictly restricted to `['customer', 'vendor', 'delivery']` at registration and are immutable after creation (non-admins cannot change their `role`).
2. **PII Isolation**: Sensitive fields (`email`, `phone`, `savedAddress`, `savedLat`, `savedLng`) are stored in `/users/{userId}/private/contact` and can only be read or written by the owning user.
3. **Strict Role-Based Resource & Dashboard Isolation**: Only registered `vendor` accounts can create/mutate `/vendors` or `/products` or dispatch deliveries; only registered `customer` accounts can mutate `/carts`, place `/orders`, create `/payments`, or post `/reviews`; only registered `delivery` accounts can be assigned and advance `/deliveries`.
4. **Cart Privacy**: `/carts/{userId}` is strictly private to `request.auth.uid == userId` and bounded to at most 50 items.
5. **Order & Payment Integrity**: Orders start at `status == 'pending_payment'` and `paymentStatus == 'unpaid'`. Moving an order to `placed` / `paid` requires an atomic `existsAfter` `/payments/{paymentId}` document with a 64-character backend HMAC `gatewaySignature` and matching `amount == totalAmount`.
6. **Delivery Partner Scoping**: Deliveries can only be created by the order's `vendorOwnerId` targeting a registered `delivery` user, and can only be read or updated by the assigned `deliveryPartnerId`, the `vendorOwnerId`, or the `customerId`.
7. **Terminal State Locking**: Once an order or delivery reaches a terminal state (`delivered`, `rejected`, `cancelled`), further state transitions are blocked.
8. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on creation/mutation and `createdAt` is immutable.

9. **Centralized Master Catalogue Integrity**: `/catalogue/{catalogueId}` can only be created, edited, published, deactivated, or deleted by verified Mohalla Mart administrators (`isAdmin()`). Customers and vendors can only list active (`isActive == true`) catalogue items.
10. **Vendor Inventory & Price Isolation**: `/vendorProducts/{offerId}` must reference an active `/catalogue/{catalogueId}` and a `/vendors/{vendorId}` owned by `request.auth.uid`. Vendors can only manage their own shop's offers and cannot modify master catalogue definitions. Customers can only decrement `stock` atomically during verified checkout (`stock < existing.stock`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation**: Creating `/users/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Updating `/vendors/{vendorId}` with an extra `isVerified: true` field -> `PERMISSION_DENIED`.
3. **Cross-Tenant Product Spoofing**: Creating `/vendorProducts/{id}` referencing another vendor's `vendorId` -> `PERMISSION_DENIED`.
4. **Vendor Mutating Master Catalogue**: Vendor attempting `create` or `update` on `/catalogue/{catalogueId}` -> `PERMISSION_DENIED`.
5. **Orphan / Deactivated Catalogue Listing**: Vendor creating `/vendorProducts/{id}` for a nonexistent or deactivated `catalogueId` -> `PERMISSION_DENIED`.
6. **Fake Payment Bypass**: Updating `/orders/{orderId}` to `paymentStatus: "paid"` without an atomic `/payments/{paymentId}` and 64-char `gatewaySignature` -> `PERMISSION_DENIED`.
7. **Amount Tampering**: Creating `/payments/{paymentId}` with `amount: 1` when order `totalAmount` is `450` -> `PERMISSION_DENIED`.
8. **Unauthorized Order Read**: Customer B reading Customer A's `/orders/{orderId}` -> `PERMISSION_DENIED`.
9. **Delivery Hijacking**: Delivery Partner B updating Delivery Partner A's `/deliveries/{deliveryId}` -> `PERMISSION_DENIED`.
10. **Terminal State Reversal**: Vendor changing a `delivered` order back to `accepted` -> `PERMISSION_DENIED`.
11. **PII Scraping**: Signed-in User B attempting `get` or `list` on `/users/userA/private/contact` -> `PERMISSION_DENIED`.
12. **Unverified Review Spam**: Creating `/reviews/{reviewId}` for an undelivered order or mismatched vendor -> `PERMISSION_DENIED`.

