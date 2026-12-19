export type CategoryId = 'food' | 'snacks' | 'grocery' | 'sweets';

export interface Category {
  id: CategoryId;
  name: string;
  icon: string;
  tint: string;
  desc: string;
  image: string;
}

export interface Shop {
  id: string;
  name: string;
  cat: CategoryId;
  desc: string;
  eta: number;
  fee: number;
  icon: string;
  image?: string;
  coverImage?: string;
  open: boolean;
  ratingSum: number;
  ratingCount: number;
}

export interface ProductSizeOption {
  id: string;
  label: string;
  price?: number;
  /** Legacy field retained for compatibility; treated directly as standalone price. */
  priceDelta?: number;
}

export interface ProductExtraOption {
  id: string;
  label: string;
  price: number;
}

export interface Product {
  id: string;
  shopId: string;
  name: string;
  price: number;
  sub: string;
  desc: string;
  icon: string;
  image: string;
  available: boolean;
  sizes?: ProductSizeOption[];
  extras?: ProductExtraOption[];
}

export type VehicleType = 'moto' | 'car' | 'bike';
export type CourierStatus = 'available' | 'busy';

export interface Courier {
  id: string;
  name: string;
  vehicle: VehicleType;
  status: CourierStatus;
  uid: string;
  ratingSum: number;
  ratingCount: number;
  // Hydrated only for Admin or the owning Courier from /couriers/{id}/private/contact
  phone?: string;
  email?: string;
}

export interface CartLine {
  lineKey: string;
  pid: string;
  qty: number;
  sizeId?: string;
  sizeLabel?: string;
  sizeDelta: number;
  extraIds: string[];
  extraLabels: string[];
  extrasTotal: number;
  note?: string;
}

export interface OrderItem {
  pid: string;
  name: string;
  icon: string;
  basePrice: number;
  unitPrice: number;
  qty: number;
  shopId: string;
  shopName: string;
  sizeLabel?: string;
  extraLabels: string[];
  note?: string;
}

export type OrderStatus = 0 | 1 | 2 | 3 | -1; // -1 = cancelled
export type PaymentMethod = 'cash' | 'vodafone_cash' | 'instapay';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface CourierLiveLocation extends GeoPoint {
  updatedAt: string;
}

export interface Order {
  id: string;
  no: string;
  customerId: string;
  customer: string;
  phone: string;
  phoneHasWhatsApp?: boolean;
  whatsappPhone?: string;
  address: string;
  customerLocation?: GeoPoint;
  courierLocation?: CourierLiveLocation;
  arrivedAtDoorAt?: string | null;
  orderNote?: string;
  paymentMethod?: PaymentMethod;
  courierId: string;
  courierUid: string;
  courierName: string;
  courierVehicle: VehicleType;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  delivery: number;
  total: number;
  status: OrderStatus;
  cancelReason?: string;
  createdAt: string;
  updatedAt?: string;
  times: [string | null, string | null, string | null, string | null];
  cancelledAt?: string | null;
  reviewed: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minSubtotal: number;
  active: boolean;
}

export type DeliveryTimeStatus = 'early' | 'on_time' | 'late';

export interface Review {
  id: string;
  orderId: string;
  orderNo: string;
  customerId: string;
  customerName: string;
  shopIds: string[];
  courierId: string;
  shopRating: number;
  courierRating: number;
  comment: string;
  deliveryTimeStatus?: DeliveryTimeStatus;
  delayDetails?: string;
  complaint?: string;
  createdAt: string;
}

export type SupportTicketType = 'complaint' | 'inquiry' | 'support';
export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportTicket {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  type: SupportTicketType;
  orderNo: string;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminReply: string;
  createdAt: string;
  updatedAt?: string;
}

export type HelpArticleCategory =
  | 'orders'
  | 'delivery'
  | 'payment'
  | 'rating'
  | 'account'
  | 'general';

export interface HelpArticle {
  id: string;
  question: string;
  answer: string;
  keywords: string;
  category: HelpArticleCategory;
  active: boolean;
  updatedAt?: string;
}

export type UserRole = 'guest' | 'customer' | 'agent' | 'admin';
export type AccountStatus = 'approved' | 'pending' | 'rejected';

export interface SavedAddress {
  id: string;
  label: string;
  address: string;
  lat?: number;
  lng?: number;
}

export interface OrderMessage {
  id: string;
  orderId: string;
  senderUid: string;
  senderName: string;
  senderRole: 'customer' | 'courier' | 'admin';
  text: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  orderId: string;
  orderNo: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  tone: 'info' | 'success' | 'alert';
}

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  role?: Exclude<UserRole, 'guest'>;
  status?: AccountStatus;
  courierId?: string;
  addresses: SavedAddress[];
}

export interface RegisteredCustomer {
  uid: string;
  name: string;
  phone: string;
  email: string;
  role: Exclude<UserRole, 'guest'>;
  status: AccountStatus;
  addresses: SavedAddress[];
  createdAt: string;
  updatedAt?: string;
}

export interface AgentApplication {
  id: string;
  uid: string;
  name: string;
  phone: string;
  email: string;
  area: string;
  vehicle: VehicleType;
  status: AccountStatus;
  courierId: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface MarketDB {
  shops: Shop[];
  products: Product[];
  couriers: Courier[];
  orders: Order[];
  coupons: Coupon[];
  reviews: Review[];
  supportTickets: SupportTicket[];
  helpArticles: HelpArticle[];
}

export interface AuthSession {
  authReady: boolean;
  uid: string | null;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  courierId: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
}

export interface StaffInvite {
  email: string;
  name: string;
  role: 'manager';
  active: boolean;
  addedBy: string;
  createdAt: string;
}

export interface AdminMember {
  uid: string;
  email: string;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  announcement: string;
  supportPhone: string;
  freeDeliveryFrom: number;
  acceptingOrders: boolean;
  updatedAt?: string;
}

export type FontScaleMode = 'compact' | 'normal' | 'large';
export type CardHeightMode = 'short' | 'medium' | 'tall';
export type ContainerWidthMode = 'standard' | 'wide';
export type ThemeMode = 'light' | 'warm' | 'dark' | 'system';
export type ResolvedThemeMode = 'light' | 'warm' | 'dark';

export interface AppPreferences {
  soundEnabled: boolean;
  soundVolume: number;
  fontScale: FontScaleMode;
  cardHeight: CardHeightMode;
  containerWidth: ContainerWidthMode;
  themeMode: ThemeMode;
}

export type AppRoute =
  | { name: 'home' }
  | { name: 'cat'; arg: CategoryId }
  | { name: 'search'; arg: string }
  | { name: 'shop'; arg: string }
  | { name: 'orders' }
  | { name: 'account' }
  | { name: 'support' }
  | { name: 'courier' }
  | { name: 'admin' }
  | { name: 'not-found' };
