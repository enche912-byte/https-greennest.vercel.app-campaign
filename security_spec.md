# GreenNest Firestore Security Specification

## 1. Data Invariants
- Every document ID (`orderId`, `productId`, `adminUid`) must match `^[a-zA-Z0-9_-]+$` and be at most 128 characters.
- `orders/{orderId}` documents contain customer PII (`customerName`, `contact`, `address`); therefore `get`, `list`, `update`, and `delete` are strictly limited to verified admins (`isAdmin()`).
- Guests and storefront customers may `create` new `orders/{orderId}` records ONLY with initial `status == 'Confirmed'`, server timestamps (`createdAt == request.time && updatedAt == request.time`), no `adminNote` field, and bounded string/numeric types.
- `orders/{orderId}` updates are allowed ONLY for `isAdmin()`, cannot alter `createdAt`, `orderCode`, `type`, `customerName`, `contact`, `summary`, or `totalVnd`, and can only modify `['status', 'adminNote', 'updatedAt']` with `updatedAt == request.time`.
- `products/{productId}` contains non-PII catalog availability (`inStock`, `updatedAt`); readable publicly, writable only by `isAdmin()`.
- `admins/{adminUid}` requires `isVerifiedUser()` (with `email_verified == true`) and restricts listing/creating/updating/deleting to `isAdmin()` (preventing self-assigned admin privilege escalation).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated PII Read**: Guest calls `getDoc(doc(db, 'orders', 'GN-123456'))` -> `PERMISSION_DENIED`.
2. **Unauthenticated List Scraping**: Guest calls `getDocs(collection(db, 'orders'))` -> `PERMISSION_DENIED`.
3. **Non-Admin Verified User Read**: Authenticated user not in owner admin emails (`enche912@gmail.com`, `doanthuylinh16@gmail.com`) and with no `/admins/{uid}` doc reads `orders` -> `PERMISSION_DENIED`.
4. **Email Spoofing Attack**: User with owner admin email (`enche912@gmail.com` or `doanthuylinh16@gmail.com`) and `email_verified == false` attempts to list `orders` -> `PERMISSION_DENIED`.
5. **Status Shortcutting on Create**: Customer creates an order with `status: 'Delivered'` instead of `'Confirmed'` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Customer creates an order with extra `isPaid: true` or `adminNote: 'free'` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Customer creates an order with client-forged `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Customer writes to `orders/{1500_char_id}` or `orders/bad$id` -> `PERMISSION_DENIED`.
9. **Resource Exhaustion / 1MB String**: Customer submits `summary` or `notes` exceeding schema `maxLength` -> `PERMISSION_DENIED`.
10. **Negative Price / Type Poisoning**: Customer submits `totalVnd: -50000` or `totalVnd: "free"` -> `PERMISSION_DENIED`.
11. **Privilege Escalation**: Non-admin user writes `/admins/{theirUid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
12. **Customer Order Tampering**: Non-admin user updates `totalVnd` or `status` on an existing `orders/{orderId}` -> `PERMISSION_DENIED`.
