export type UserRole = 'customer' | 'vendor' | 'delivery';

export type OrderStatus =
  | 'pending_payment'
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'delivered'
  | 'rejected'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'paid' | 'failed' | 'refunded';

export type DeliveryStatus =
  | 'assigned'
  | 'accepted'
  | 'picked_up'
  | 'out_for_delivery'
  | 'delivered';

export interface UserProfile {
  uid: string;
  name?: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  role: UserRole;
  neighborhood?: string;
  lat?: number;
  lng?: number;
  isAvailableForDelivery?: boolean;
  vehicleType?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  savedAddress?: string;
  savedLat?: number;
  savedLng?: number;
  updatedAt?: unknown;
}

export interface VendorShop {
  id: string;
  ownerId: string;
  shopName: string;
  category: string;
  description?: string;
  address: string;
  neighborhood: string;
  lat: number;
  lng: number;
  imageUrl?: string;
  isOpen: boolean;
  deliveryRadiusKm?: number;
  ratingAvg?: number;
  reviewCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  vendorId: string;
  vendorOwnerId: string;
  vendorName: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  unit: string;
  stock: number;
  imageUrl?: string;
  isAvailable: boolean;
  ratingAvg?: number;
  reviewCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  vendorId: string;
  vendorOwnerId: string;
  vendorName: string;
  name: string;
  price: number;
  unit: string;
  quantity: number;
  imageUrl?: string;
}

export interface Cart {
  userId: string;
  items: CartItem[];
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  unit: string;
  quantity: number;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  vendorId: string;
  vendorOwnerId: string;
  vendorName: string;
  deliveryPartnerId?: string;
  deliveryPartnerName?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  deliveryAddress: string;
  deliveryLat?: number;
  deliveryLng?: number;
  customerPhone?: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentId?: string;
  gatewaySignature?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Delivery {
  id: string;
  orderId: string;
  vendorId: string;
  vendorOwnerId: string;
  vendorName: string;
  vendorAddress: string;
  vendorLat?: number;
  vendorLng?: number;
  customerId: string;
  customerName: string;
  customerAddress: string;
  customerLat?: number;
  customerLng?: number;
  customerPhone?: string;
  deliveryPartnerId: string;
  deliveryPartnerName?: string;
  status: DeliveryStatus;
  payoutAmount: number;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  customerId: string;
  vendorId: string;
  amount: number;
  currency: string;
  method: string;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  gatewaySignature: string;
  status: 'verified' | 'failed' | 'refunded';
  createdAt?: unknown;
}

export interface Review {
  id: string;
  orderId: string;
  vendorId: string;
  productId?: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'delivery' | 'payment' | 'system';
  relatedId?: string;
  isRead: boolean;
  createdAt?: unknown;
}

// Validation limits synchronized with firebase-blueprint.json
export const FIELD_LIMITS = {
  DISPLAY_NAME_MAX: 100,
  NEIGHBORHOOD_MAX: 120,
  ADDRESS_MAX: 300,
  SHOP_NAME_MAX: 100,
  SHOP_DESC_MAX: 1000,
  PRODUCT_NAME_MAX: 120,
  PRODUCT_DESC_MAX: 1500,
  UNIT_MAX: 30,
  CATEGORY_MAX: 60,
  REVIEW_COMMENT_MAX: 600,
  IMAGE_DATA_URL_MAX: 190000,
} as const;

export const MARKET_CATEGORIES = [
  'Groceries & Produce',
  'Bakery & Dairy',
  'Spices & Pantry',
  'Snacks & Beverages',
  'Household & Care',
] as const;
