/**
 * Mohalla Mart Security Rules Adversarial Test Suite (Dirty Dozen Specification)
 * Verifies identity, ownership, payment verification, PII isolation, and state locks.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Privilege escalation via user role = admin',
    collection: 'users/attacker_uid',
    operation: 'create',
    payload: { uid: 'attacker_uid', displayName: 'Mallory', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Shadow field injection on vendor update',
    collection: 'vendors/vendor_1',
    operation: 'update',
    payload: { shopName: 'Legit Shop', isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Cross-tenant product creation under another vendor',
    collection: 'products/prod_spoof',
    operation: 'create',
    payload: { id: 'prod_spoof', vendorId: 'vendor_victim', vendorOwnerId: 'attacker_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Fake frontend payment mark without atomic payment doc & 64-char HMAC',
    collection: 'orders/order_1',
    operation: 'update',
    payload: { status: 'placed', paymentStatus: 'paid', paymentId: 'nonexistent', gatewaySignature: 'short' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Payment amount tampering below order totalAmount',
    collection: 'payments/pay_tamper',
    operation: 'create',
    payload: { id: 'pay_tamper', orderId: 'order_1', amount: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Unauthorized cross-customer order read',
    collection: 'orders/order_customer_a',
    operation: 'get',
    actor: 'customer_b',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Delivery partner hijacking unassigned/other delivery',
    collection: 'deliveries/del_partner_a',
    operation: 'update',
    actor: 'partner_b',
    payload: { status: 'delivered' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Terminal state reversal from delivered back to accepted',
    collection: 'orders/order_delivered',
    operation: 'update',
    actor: 'vendor_owner',
    payload: { status: 'accepted' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Path ID poisoning with oversized or invalid characters',
    collection: 'products/invalid id with spaces',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. PII scraping on /users/{userId}/private/contact',
    collection: 'users/customer_a/private/contact',
    operation: 'get',
    actor: 'customer_b',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Client timestamp forgery on order creation',
    collection: 'orders/order_backdate',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Review creation for non-delivered order',
    collection: 'reviews/rev_fake',
    operation: 'create',
    payload: { orderId: 'order_placed_not_delivered', rating: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '13. Vendor attempting to create or edit central master catalogue item',
    collection: 'catalogue/cat_spoof',
    operation: 'create',
    actor: 'vendor_owner',
    payload: { id: 'cat_spoof', slug: 'spoof-item', name: 'Spoof Item', isActive: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '14. Vendor creating vendorProduct for another vendor or inactive catalogue item',
    collection: 'vendorProducts/vp_spoof',
    operation: 'create',
    actor: 'vendor_b',
    payload: { id: 'vp_spoof', catalogueId: 'cat_inactive', vendorId: 'vendor_a', vendorOwnerId: 'vendor_b', price: 10, stock: 5, isAvailable: true },
    expected: 'PERMISSION_DENIED',
  },
];

