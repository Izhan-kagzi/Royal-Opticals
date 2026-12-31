export type UserRole = 'customer' | 'manager' | 'admin';

export interface ManagerPermissions {
  manageProducts: boolean;
  manageOrders: boolean;
  manageInventory: boolean;
  viewCustomers: boolean;
  manageSupport: boolean;
  viewAnalytics: boolean;
}

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

export interface SavedTryOn {
  id: string;
  productId: string;
  productName: string;
  colorName: string;
  colorHex: string;
  imageDataUrl: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  avatarUrl?: string;
  emailVerified: boolean;
  addresses: Address[];
  loyaltyPoints: number;
  referralCode: string;
  referredBy?: string;
  permissions?: ManagerPermissions;
  savedTryOns: SavedTryOn[];
  recentlyViewed: string[];
  wishlist: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductColorVariant {
  name: string;
  hex: string;
  lensTint?: string;
  stock: number;
  image?: string;
}

export type ProductCategory =
  | 'eyeglasses'
  | 'sunglasses'
  | 'computer-glasses'
  | 'contact-lenses'
  | 'kids-eyewear'
  | 'accessories';

export type FrameShape =
  | 'Rectangle'
  | 'Round'
  | 'Square'
  | 'Cat Eye'
  | 'Aviator'
  | 'Wayfarer'
  | 'Rimless'
  | 'Half Rim'
  | 'Geometric'
  | 'N/A';

export type FaceShape = 'Round' | 'Oval' | 'Square' | 'Heart' | 'Diamond' | 'Oblong';

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: ProductCategory;
  subCategory: string;
  gender: 'Men' | 'Women' | 'Unisex' | 'Kids';
  description: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  rating: number;
  reviewCount: number;
  soldCount: number;
  stock: number;
  sku: string;
  frameShape: FrameShape;
  frameMaterial: string;
  rimType: 'Full Rim' | 'Half Rim' | 'Rimless' | 'Contact Lens' | 'Accessory';
  size: 'Small' | 'Medium' | 'Large' | 'Wide' | 'Universal';
  frameWidthMm: number;
  lensWidthMm: number;
  bridgeWidthMm: number;
  templeLengthMm: number;
  weightGrams: number;
  suitableFaceShapes: FaceShape[];
  lensCompatibility: string[];
  colors: ProductColorVariant[];
  images: string[];
  primaryImage: string;
  collections: string[];
  featured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  tryOnSupported: boolean;
  warrantyMonths: number;
  createdAt: string;
  updatedAt: string;
}

export interface LensPackage {
  id: string;
  name: string;
  category: 'frame-only' | 'single-vision' | 'bifocal' | 'progressive' | 'zero-power' | 'sun-lens' | 'contact-pack';
  description: string;
  price: number;
  coatings: string[];
  recommendedFor: string;
}

export interface CartItem {
  id: string;
  productId: string;
  quantity: number;
  colorName: string;
  colorHex: string;
  lensPackageId?: string;
  lensPackageName?: string;
  lensPrice: number;
  prescriptionId?: string;
  prescriptionSummary?: string;
}

export interface PrescriptionEye {
  sph: string;
  cyl: string;
  axis: string;
  add?: string;
  pd?: string;
}

export interface Prescription {
  id: string;
  userId: string;
  label: string;
  type: 'Single Vision' | 'Bifocal' | 'Progressive' | 'Computer / Zero Power';
  patientName: string;
  od: PrescriptionEye;
  os: PrescriptionEye;
  pdTotal: string;
  dualPd: boolean;
  notes?: string;
  fileName?: string;
  fileMimeType?: string;
  storedFileName?: string;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'Order Placed'
  | 'Payment Confirmed'
  | 'Processing'
  | 'Lens Customization'
  | 'Quality Check'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned'
  | 'Refunded';

export interface OrderTimelineEvent {
  status: OrderStatus;
  note: string;
  timestamp: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  brand: string;
  primaryImage: string;
  colorName: string;
  colorHex: string;
  quantity: number;
  unitPrice: number;
  lensPackageName?: string;
  lensPrice: number;
  prescriptionId?: string;
  prescriptionLabel?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: Address;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  loyaltyDiscount: number;
  loyaltyPointsUsed: number;
  loyaltyPointsEarned: number;
  shippingFee: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: 'razorpay' | 'upi' | 'card' | 'netbanking' | 'wallet' | 'cod';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  paymentRef?: string;
  paymentSignature?: string;
  orderStatus: OrderStatus;
  timeline: OrderTimelineEvent[];
  returnReason?: string;
  estimatedDelivery: string;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  helpfulCount: number;
  helpfulBy: string[];
  status: 'approved' | 'pending' | 'rejected';
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  description: string;
  type: 'percent' | 'flat';
  value: number;
  minOrder: number;
  maxDiscount?: number;
  active: boolean;
  expiresAt: string;
  usageCount: number;
}

export interface StoreLocation {
  id: string;
  name: string;
  city: string;
  state: string;
  address: string;
  pincode: string;
  phone: string;
  hours: string;
  services: string[];
  lat: number;
  lng: number;
}

export interface Appointment {
  id: string;
  userId?: string | null;
  storeId: string;
  storeName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  date: string;
  timeSlot: string;
  service: 'Comprehensive Eye Test' | 'Contact Lens Fitting' | 'Frame Styling Consultation';
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  notes?: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId?: string | null;
  name: string;
  email: string;
  subject: string;
  message: string;
  category: 'Order' | 'Prescription' | 'Warranty' | 'Virtual Try-On' | 'General';
  status: 'Open' | 'In Progress' | 'Resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetFilter: string;
  image: string;
  theme: 'light' | 'dark';
  active: boolean;
}

export interface GiftCard {
  id: string;
  code: string;
  amount: number;
  balance: number;
  recipientEmail: string;
  recipientName: string;
  senderName: string;
  message?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface FlashSale {
  id: string;
  title: string;
  description: string;
  discountPercent: number;
  productIds: string[];
  endsAt: string;
  active: boolean;
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: UserRole;
  action: string;
  category: 'auth' | 'products' | 'orders' | 'inventory' | 'support' | 'permissions' | 'coupons' | 'reviews';
  details: string;
  ip?: string;
  timestamp: string;
}

export interface AuthSession {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: UserRole;
  loginAt: string;
  logoutAt?: string;
  durationSeconds?: number;
  ip?: string;
  userAgent?: string;
  status: 'Active' | 'Logged Out';
}

export interface RoyalDatabase {
  users: User[];
  products: Product[];
  lensPackages: LensPackage[];
  carts: Record<string, CartItem[]>;
  prescriptions: Prescription[];
  orders: Order[];
  reviews: Review[];
  coupons: Coupon[];
  stores: StoreLocation[];
  appointments: Appointment[];
  supportTickets: SupportTicket[];
  newsletter: { email: string; subscribedAt: string }[];
  banners: Banner[];
  giftCards: GiftCard[];
  notifications: NotificationItem[];
  flashSales: FlashSale[];
  passwordResets: { email: string; token: string; expiresAt: string }[];
  activityLogs: ActivityLog[];
  authSessions: AuthSession[];
}
