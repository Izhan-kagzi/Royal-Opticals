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
  role: UserRole;
  emailVerified: boolean;
  addresses: Address[];
  loyaltyPoints: number;
  referralCode: string;
  permissions?: ManagerPermissions;
  savedTryOns: SavedTryOn[];
  recentlyViewed: string[];
  wishlist: string[];
  active: boolean;
  createdAt: string;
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
}

export interface LensPackage {
  id: string;
  name: string;
  category: string;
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
  orderStatus: OrderStatus;
  timeline: { status: OrderStatus; note: string; timestamp: string }[];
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
  status: 'approved' | 'pending' | 'rejected';
  createdAt: string;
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

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface CatalogMeta {
  brands: string[];
  shapes: string[];
  materials: string[];
  sizes: string[];
  colors: string[];
  lensTypes: string[];
  lensPackages: LensPackage[];
  banners: Banner[];
  flashSales: {
    id: string;
    title: string;
    description: string;
    discountPercent: number;
    productIds: string[];
    endsAt: string;
  }[];
  publicCoupons: {
    code: string;
    title: string;
    description: string;
    minOrder: number;
  }[];
}

export type AppRoute =
  | 'home'
  | 'catalog'
  | 'product'
  | 'try-on'
  | 'face-analysis'
  | 'cart'
  | 'wishlist'
  | 'compare'
  | 'checkout'
  | 'account'
  | 'admin'
  | 'manager'
  | 'services'
  | 'not-found';

export interface CatalogFilterState {
  q?: string;
  category?: string;
  gender?: string;
  brand?: string;
  shape?: string;
  material?: string;
  size?: string;
  faceShape?: string;
  collection?: string;
  sort?: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface StylistMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  recommendations?: { productId: string; reason: string; product: Product }[];
  followUpQuestions?: string[];
}

export interface FaceAnalysisResponse {
  faceShape: FaceShape;
  confidenceNote: string;
  proportions: {
    foreheadWidth: string;
    cheekboneWidth: string;
    jawlineWidth: string;
    faceLength: string;
    widthToLengthRatio: string;
  };
  explanation: string;
  recommendedStyles: string[];
  stylesToAvoid: string[];
  recommendedProducts: Product[];
  disclaimer: string;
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
