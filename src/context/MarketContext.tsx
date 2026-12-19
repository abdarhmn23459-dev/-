import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_HELP_ARTICLES } from '../data/helpKnowledgeBase';
import { createSeedDatabase } from '../data/seed';
import {
  auth,
  db as firestoreDb,
  facebookProvider,
  googleProvider,
  handleFirestoreError,
  OperationType,
  timestampToIso,
} from '../firebase';
import type {
  AccountStatus,
  AdminMember,
  AgentApplication,
  AppNotification,
  AppPreferences,
  AuthSession,
  CartLine,
  CategoryId,
  Coupon,
  Courier,
  CourierStatus,
  CustomerProfile,
  DeliveryTimeStatus,
  GeoPoint,
  HelpArticle,
  HelpArticleCategory,
  MarketDB,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductExtraOption,
  ProductSizeOption,
  RegisteredCustomer,
  ResolvedThemeMode,
  Review,
  SavedAddress,
  Shop,
  StaffInvite,
  StoreSettings,
  SupportTicket,
  SupportTicketStatus,
  SupportTicketType,
  VehicleType,
} from '../types/market';
import {
  buildCartLineKey,
  FREE_DELIVERY_FROM,
  normDigits,
  STATUS_LABELS,
  uid,
  validEgyptianPhone,
} from '../utils/format';
import {
  computeUnitPrice,
  getMinSizePrice,
  getSizePrice,
  hasProductSizes,
  normalizeSizeOption,
} from '../utils/pricing';
import { playSound } from '../utils/sound';

const KEY_CART = 'sari3_cart_v3';
const KEY_PREFS = 'sari3_prefs_v1';
const BOOTSTRAP_ADMIN_EMAIL = 'abdarhmn23459@gmail.com';
const PHONE_SYNTHETIC_DOMAIN = 'phone.sari3market.app';

function normalizeEgyptPhone(raw: string): string {
  let d = normDigits(raw.replace(/[\s\-+()]/g, ''));
  if (d.startsWith('00201') && d.length === 14) {
    d = d.slice(3);
  } else if (d.startsWith('201') && d.length === 12) {
    d = d.slice(1);
  } else if (/^1[0125]\d{8}$/.test(d)) {
    d = '0' + d;
  }
  return d;
}

function resolveLoginEmail(rawIdentifier: string): { email: string; phone: string; isPhone: boolean } {
  const trimmed = rawIdentifier.trim();
  if (!trimmed) return { email: '', phone: '', isPhone: false };
  if (trimmed.includes('@')) {
    const email = trimmed.toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? { email, phone: '', isPhone: false }
      : { email: '', phone: '', isPhone: false };
  }
  const phone = normalizeEgyptPhone(trimmed);
  if (validEgyptianPhone(phone)) {
    return { email: `phone_${phone}@${PHONE_SYNTHETIC_DOMAIN}`, phone, isPhone: true };
  }
  return { email: '', phone: '', isPhone: false };
}

function mapAuthErrorMessage(err: unknown, flow: 'login' | 'signup' | 'google' | 'facebook'): string {
  const code = (err as { code?: string })?.code || '';
  const msg = (err as { message?: string })?.message || '';
  if (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/admin-restricted-operation' ||
    code === 'auth/configuration-not-found' ||
    msg.includes('operation-not-allowed')
  ) {
    if (flow === 'facebook') {
      return 'تسجيل الدخول عبر Facebook يتطلب تفعيل موفر Facebook وربط App ID في Firebase Console (Authentication → Sign-in method). يمكنك الدخول عبر Google أو البريد حالياً.';
    }
    return 'تسجيل الدخول بالبريد وكلمة المرور غير مفعل بعد في Firebase Console (Authentication → Sign-in method → Email/Password). يرجى تفعيله أو المتابعة عبر Google.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'هذا البريد الإلكتروني أو رقم الموبايل مسجل بالفعل. يمكنك تسجيل الدخول مباشرة.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-email'
  ) {
    return 'بيانات الدخول غير صحيحة. تأكد من البريد الإلكتروني أو رقم الموبايل وكلمة المرور.';
  }
  if (code === 'auth/weak-password') {
    return 'كلمة المرور ضعيفة جداً، يجب أن لا تقل عن 6 أحرف.';
  }
  if (code === 'auth/too-many-requests') {
    return 'محاولات دخول متكررة، انتظر دقيقة ثم أعد المحاولة.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
  }
  if (code === 'auth/popup-blocked') {
    return 'المتصفح منع فتح نافذة تسجيل الدخول. يرجى السماح بالنوافذ المنبثقة (Popups) لهذا الموقع ثم المحاولة مرة أخرى.';
  }
  if (code === 'auth/network-request-failed') {
    return 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت ثم أعد المحاولة.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'هذا البريد مسجل بطريقة دخول أخرى (مثل Google). استخدم الطريقة التي سجلت بها سابقاً.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'هذا النطاق غير مصرح به في إعدادات Firebase Authentication.';
  }
  if (flow === 'facebook') {
    return 'تعذر إتمام الدخول عبر Facebook حالياً. تحقق من إعدادات الموفر أو استخدم Google / البريد.';
  }
  if (flow === 'google') {
    return 'تعذر إتمام تسجيل الدخول عبر Google. حاول مرة أخرى.';
  }
  return 'تعذر إتمام العملية. تحقق من البيانات وحاول مرة أخرى.';
}

const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'سريع ماركت',
  tagline: 'توصيل سريع إلى باب بيتك',
  announcement: '',
  supportPhone: '',
  freeDeliveryFrom: FREE_DELIVERY_FROM,
  acceptingOrders: true,
};

const DEFAULT_PREFS: AppPreferences = {
  soundEnabled: true,
  soundVolume: 75,
  fontScale: 'normal',
  cardHeight: 'medium',
  containerWidth: 'standard',
  themeMode: 'light',
};

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'default' | 'ok' | 'err';
}

export interface CartShopGroup {
  shop: Shop;
  lines: Array<{
    line: CartLine;
    product: Product;
    unitPrice: number;
    lineTotal: number;
  }>;
  subtotal: number;
}

export interface CartSummary {
  groups: CartShopGroup[];
  subtotal: number;
  count: number;
  delivery: number;
  total: number;
  freeDelivery: boolean;
}

export interface ConfirmDialogState {
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

interface MarketContextValue {
  db: MarketDB;
  catalogLoaded: boolean;
  hasSeeded: boolean;
  storeSettings: StoreSettings;
  preferences: AppPreferences;
  resolvedTheme: ResolvedThemeMode;
  staffInvites: StaffInvite[];
  adminMembers: AdminMember[];
  ownerEmail: string;
  cart: CartLine[];
  cartSummary: CartSummary;
  customer: CustomerProfile;
  session: AuthSession;
  myAgentApplication: AgentApplication | null;
  agentApplications: AgentApplication[];
  registeredCustomers: RegisteredCustomer[];
  toasts: ToastMessage[];
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  markNotificationsRead: () => void;
  clearNotifications: () => void;
  confirmState: ConfirmDialogState | null;
  notify: (text: string, tone?: 'default' | 'ok' | 'err') => void;
  askConfirm: (opts: ConfirmDialogState) => void;
  closeConfirm: () => void;
  favoriteShopIds: string[];
  favoriteProductIds: string[];
  toggleFavoriteShop: (shopId: string) => void;
  toggleFavoriteProduct: (productId: string) => void;
  isFavoriteShop: (shopId: string) => boolean;
  isFavoriteProduct: (productId: string) => boolean;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  toggleDarkMode: () => void;
  resetPreferences: () => void;
  testNotificationSound: () => void;
  shareApp: (opts?: { title?: string; text?: string; hash?: string }) => Promise<void>;

  // Lookups
  getShop: (id: string) => Shop | undefined;
  getProduct: (id: string) => Product | undefined;
  getCourier: (id: string) => Courier | undefined;
  getOrder: (id: string) => Order | undefined;
  shopProducts: (shopId: string) => Product[];
  productTotalInCart: (pid: string) => number;
  validateCartForCheckout: () => string;
  verifyCouponCode: (
    code: string,
    subtotal: number
  ) => Promise<{ valid: boolean; discount: number; coupon?: Coupon; message: string }>;

  // Cart actions (local browser cart for guest + signed-in convenience)
  addToCart: (
    product: Product,
    options?: {
      size?: ProductSizeOption;
      extras?: ProductExtraOption[];
      note?: string;
      qty?: number;
    }
  ) => void;
  changeCartQty: (lineKey: string, delta: number) => void;
  removeCartLine: (lineKey: string) => void;
  clearCart: () => void;

  // Auth (Email/Phone + Password, Google, Facebook hook)
  signInWithCredentials: (
    identifier: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; code?: string }>;
  registerCustomer: (data: {
    name: string;
    phone: string;
    email?: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; code?: string }>;
  completeCustomerPhone: (data: {
    name: string;
    phone: string;
    email?: string;
    address?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  registerAgentApplication: (data: {
    name: string;
    phone: string;
    area: string;
    vehicle: VehicleType;
    email?: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; code?: string }>;
  resubmitAgentApplication: (data: {
    name: string;
    phone: string;
    area: string;
    vehicle: VehicleType;
    email?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string; code?: string }>;
  signInWithFacebook: () => Promise<{ ok: boolean; error?: string; code?: string }>;
  signOutUser: () => Promise<void>;

  // Admin Agent Applications review
  approveAgentApplication: (
    appUid: string,
    reviewNote?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  rejectAgentApplication: (
    appUid: string,
    reviewNote?: string
  ) => Promise<{ ok: boolean; error?: string }>;

  // Customer & Orders
  saveCustomerProfile: (
    name: string,
    phone: string,
    newAddress?: { label: string; address: string; lat?: number; lng?: number }
  ) => Promise<void>;
  removeSavedAddress: (addrId: string) => Promise<void>;
  placeOrder: (payload: {
    name: string;
    phone: string;
    phoneHasWhatsApp?: boolean;
    whatsappPhone?: string;
    address: string;
    customerLocation?: GeoPoint | null;
    saveAddressLabel?: string;
    orderNote?: string;
    paymentMethod?: PaymentMethod;
    couponCode?: string;
    courierId: string;
  }) => Promise<{ ok: boolean; order?: Order; errors?: Record<string, string> }>;
  updateOrderCustomerLocation: (orderId: string, loc: GeoPoint) => Promise<boolean>;
  updateCourierLocation: (orderId: string, lat: number, lng: number) => Promise<boolean>;
  markCourierArrivedAtDoor: (orderId: string) => Promise<boolean>;
  sendOrderMessage: (orderId: string, text: string) => Promise<boolean>;
  cancelOrder: (orderId: string, reason?: string) => Promise<boolean>;
  reorderFromOrder: (orderId: string) => void;
  submitReview: (payload: {
    orderId: string;
    shopRating: number;
    courierRating: number;
    comment: string;
    deliveryTimeStatus?: DeliveryTimeStatus;
    delayDetails?: string;
    complaint?: string;
  }) => Promise<boolean>;

  // Support Tickets (Complaints, Inquiries, Technical Support) & Help Robot KB
  submitSupportTicket: (payload: {
    type: SupportTicketType;
    orderNo?: string;
    phone?: string;
    subject: string;
    message: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateSupportTicket: (
    ticketId: string,
    patch: { status: SupportTicketStatus; adminReply: string }
  ) => Promise<boolean>;
  deleteSupportTicket: (ticketId: string) => Promise<void>;
  saveHelpArticle: (
    data: Omit<HelpArticle, 'id' | 'updatedAt'>,
    editId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteHelpArticle: (articleId: string) => Promise<void>;
  seedDefaultHelpArticles: () => Promise<void>;

  // Courier & Admin operations
  advanceOrderStatus: (orderId: string) => Promise<boolean>;
  reassignOrderCourier: (orderId: string, courierId: string) => Promise<boolean>;
  setCourierStatus: (
    courierId: string,
    status: CourierStatus
  ) => Promise<{ ok: boolean; message?: string }>;

  // Admin CRUD
  saveShop: (
    data: Omit<Shop, 'id' | 'ratingSum' | 'ratingCount'>,
    editId?: string,
    items?: Array<{ id?: string } & Omit<Product, 'id' | 'shopId'>>,
    removedProductIds?: string[]
  ) => Promise<void>;
  toggleShopOpen: (shopId: string) => Promise<void>;
  deleteShop: (shopId: string) => Promise<{ ok: boolean; message?: string }>;

  saveProduct: (data: Omit<Product, 'id'>, editId?: string) => Promise<void>;
  updateProductPrice: (productId: string, price: number) => Promise<boolean>;
  toggleProductAvailable: (productId: string) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;

  saveCourier: (
    data: {
      name: string;
      phone: string;
      email?: string;
      vehicle: Courier['vehicle'];
      status: CourierStatus;
      uid?: string;
    },
    editId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  syncCourierOrders: (courierId: string) => Promise<{ ok: boolean; count: number; error?: string }>;
  deleteCourier: (courierId: string) => Promise<{ ok: boolean; message?: string }>;

  saveCoupon: (data: Omit<Coupon, 'id'>, editId?: string) => Promise<{ ok: boolean; error?: string }>;
  toggleCouponActive: (couponId: string) => Promise<void>;
  deleteCoupon: (couponId: string) => Promise<void>;

  clearOrderHistory: () => Promise<void>;
  seedInitialCatalog: () => Promise<void>;

  // Owner-only global settings & staff access
  saveStoreSettings: (data: Omit<StoreSettings, 'updatedAt'>) => Promise<{ ok: boolean; error?: string }>;
  saveStaffInvite: (data: { email: string; name: string }) => Promise<{ ok: boolean; error?: string }>;
  toggleStaffActive: (email: string) => Promise<void>;
  removeStaffMember: (email: string) => Promise<void>;
}

const MarketContext = createContext<MarketContextValue | null>(null);

function loadInitialCart(): CartLine[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY_CART) || 'null');
    if (Array.isArray(raw)) {
      return raw.filter((l) => l && typeof l.pid === 'string' && l.qty > 0);
    }
  } catch {
    // Ignore storage issues
  }
  return [];
}

function saveCartLocal(cart: CartLine[]): void {
  try {
    window.localStorage.setItem(KEY_CART, JSON.stringify(cart));
  } catch {
    // Ignore quota issues
  }
}

function loadInitialPrefs(): AppPreferences {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY_PREFS) || 'null') as Partial<AppPreferences> | null;
    if (raw && typeof raw === 'object') {
      return {
        soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_PREFS.soundEnabled,
        soundVolume:
          typeof raw.soundVolume === 'number'
            ? Math.min(100, Math.max(0, raw.soundVolume))
            : DEFAULT_PREFS.soundVolume,
        fontScale:
          raw.fontScale === 'compact' || raw.fontScale === 'normal' || raw.fontScale === 'large'
            ? raw.fontScale
            : DEFAULT_PREFS.fontScale,
        cardHeight:
          raw.cardHeight === 'short' || raw.cardHeight === 'medium' || raw.cardHeight === 'tall'
            ? raw.cardHeight
            : DEFAULT_PREFS.cardHeight,
        containerWidth:
          raw.containerWidth === 'standard' || raw.containerWidth === 'wide'
            ? raw.containerWidth
            : DEFAULT_PREFS.containerWidth,
        themeMode:
          raw.themeMode === 'light' ||
          raw.themeMode === 'warm' ||
          raw.themeMode === 'dark' ||
          raw.themeMode === 'system'
            ? raw.themeMode
            : (raw.themeMode as unknown) === 'contrast'
              ? 'dark'
              : DEFAULT_PREFS.themeMode,
      };
    }
  } catch {
    // Ignore storage issues
  }
  return DEFAULT_PREFS;
}

function savePrefsLocal(prefs: AppPreferences): void {
  try {
    window.localStorage.setItem(KEY_PREFS, JSON.stringify(prefs));
  } catch {
    // Ignore quota issues
  }
}

function mapOrderDoc(docId: string, d: Record<string, unknown>): Order {
  const timesRaw = Array.isArray(d.times) ? d.times : [null, null, null, null];
  const times: Order['times'] = [
    timesRaw[0] ? String(timesRaw[0]) : null,
    timesRaw[1] ? String(timesRaw[1]) : null,
    timesRaw[2] ? String(timesRaw[2]) : null,
    timesRaw[3] ? String(timesRaw[3]) : null,
  ];
  const rawPay = d.paymentMethod;
  const paymentMethod: PaymentMethod =
    rawPay === 'vodafone_cash' || rawPay === 'instapay' || rawPay === 'cash' ? rawPay : 'cash';
  const rawCustLoc = d.customerLocation as { lat?: unknown; lng?: unknown } | undefined;
  const customerLocation: GeoPoint | undefined =
    rawCustLoc && typeof rawCustLoc.lat === 'number' && typeof rawCustLoc.lng === 'number'
      ? { lat: rawCustLoc.lat, lng: rawCustLoc.lng }
      : undefined;
  const rawCourLoc = d.courierLocation as { lat?: unknown; lng?: unknown; updatedAt?: unknown } | undefined;
  const courierLocation: Order['courierLocation'] =
    rawCourLoc && typeof rawCourLoc.lat === 'number' && typeof rawCourLoc.lng === 'number'
      ? {
          lat: rawCourLoc.lat,
          lng: rawCourLoc.lng,
          updatedAt: typeof rawCourLoc.updatedAt === 'string' ? rawCourLoc.updatedAt : '',
        }
      : undefined;
  return {
    id: docId,
    no: String(d.no || ''),
    customerId: String(d.customerId || ''),
    customer: String(d.customer || ''),
    phone: String(d.phone || ''),
    phoneHasWhatsApp: typeof d.phoneHasWhatsApp === 'boolean' ? d.phoneHasWhatsApp : true,
    whatsappPhone: typeof d.whatsappPhone === 'string' && d.whatsappPhone ? d.whatsappPhone : undefined,
    address: String(d.address || ''),
    customerLocation,
    courierLocation,
    arrivedAtDoorAt: d.arrivedAtDoorAt ? timestampToIso(d.arrivedAtDoorAt) : null,
    orderNote: typeof d.orderNote === 'string' && d.orderNote ? d.orderNote : undefined,
    paymentMethod,
    courierId: String(d.courierId || ''),
    courierUid: String(d.courierUid || ''),
    courierName: String(d.courierName || ''),
    courierVehicle: (d.courierVehicle as Order['courierVehicle']) || 'moto',
    items: Array.isArray(d.items) ? (d.items as OrderItem[]) : [],
    subtotal: Number(d.subtotal || 0),
    discount: Number(d.discount || 0),
    couponCode: typeof d.couponCode === 'string' && d.couponCode ? d.couponCode : undefined,
    delivery: Number(d.delivery || 0),
    total: Number(d.total || 0),
    status: (typeof d.status === 'number' ? d.status : 0) as OrderStatus,
    cancelReason: typeof d.cancelReason === 'string' && d.cancelReason ? d.cancelReason : undefined,
    createdAt: timestampToIso(d.createdAt) || new Date().toISOString(),
    updatedAt: timestampToIso(d.updatedAt) || undefined,
    times,
    cancelledAt: d.cancelledAt ? timestampToIso(d.cancelledAt) : null,
    reviewed: Boolean(d.reviewed),
  };
}

export function MarketProvider({ children }: { children: React.ReactNode }) {
  const [shops, setShops] = useState<Shop[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [publicCouriers, setPublicCouriers] = useState<Courier[]>([]);
  const [privateCourierContacts, setPrivateCourierContacts] = useState<
    Record<string, { phone: string; email: string }>
  >({});
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [courierOrders, setCourierOrders] = useState<Order[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [helpArticles, setHelpArticles] = useState<HelpArticle[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadInitialPrefs());
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);
  const [adminMembers, setAdminMembers] = useState<AdminMember[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [hasSeeded, setHasSeeded] = useState(true);

  const [cart, setCart] = useState<CartLine[]>(() => loadInitialCart());
  const [customer, setCustomer] = useState<CustomerProfile>({
    id: '',
    name: '',
    phone: '',
    email: '',
    addresses: [],
  });
  const [myAgentApplication, setMyAgentApplication] = useState<AgentApplication | null>(null);
  const [agentApplications, setAgentApplications] = useState<AgentApplication[]>([]);
  const [registeredCustomers, setRegisteredCustomers] = useState<RegisteredCustomer[]>([]);
  const [session, setSession] = useState<AuthSession>({
    authReady: false,
    uid: null,
    email: null,
    displayName: null,
    emailVerified: false,
    isOwner: false,
    isAdmin: false,
    courierId: null,
    role: 'guest',
    accountStatus: 'approved',
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [favoriteShopIds, setFavoriteShopIds] = useState<string[]>([]);
  const [favoriteProductIds, setFavoriteProductIds] = useState<string[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);
  const prevActiveOrderCountRef = useRef<number | null>(null);
  const prevOrderSnapshotsRef = useRef<Map<string, { status: OrderStatus; arrived: boolean }> | null>(null);
  const prevNotifUidRef = useRef<string | null>(null);
  const registrationModeRef = useRef<'customer' | 'agent' | null>(null);

  const notify = useCallback((text: string, tone: 'default' | 'ok' | 'err' = 'default') => {
    const id = uid('t_');
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const askConfirm = useCallback((opts: ConfirmDialogState) => {
    setConfirmState(opts);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmState(null);
  }, []);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFS);
    notify('تمت استعادة إعدادات العرض والصوت الافتراضية');
  }, [notify]);

  const testNotificationSound = useCallback(() => {
    playSound('alert', preferences.soundVolume, true);
  }, [preferences.soundVolume]);

  const shareApp = useCallback(
    async (opts?: { title?: string; text?: string; hash?: string }) => {
      const targetUrl = opts?.hash
        ? `${window.location.origin}${window.location.pathname}${opts.hash}`
        : `${window.location.origin}${window.location.pathname}`;
      const title = opts?.title || storeSettings.storeName;
      const text = opts?.text || storeSettings.tagline || 'اطلب الآن توصيل سريع من سريع ماركت!';

      try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          await navigator.share({ title, text, url: targetUrl });
          return;
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }

      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(`${title} — ${targetUrl}`);
          notify('تم نسخ رابط المشاركة للحافظة', 'ok');
          return;
        }
      } catch {
        // Fallback below
      }
      notify(`انسخ الرابط للمشاركة: ${targetUrl}`);
    },
    [notify, storeSettings.storeName, storeSettings.tagline]
  );

  // Persist local guest/signed-in shopping cart
  useEffect(() => {
    saveCartLocal(cart);
  }, [cart]);

  // Track system color scheme so themeMode === 'system' updates immediately
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: ResolvedThemeMode =
    preferences.themeMode === 'system'
      ? systemPrefersDark
        ? 'dark'
        : 'light'
      : preferences.themeMode === 'dark'
        ? 'dark'
        : preferences.themeMode === 'warm'
          ? 'warm'
          : 'light';

  const toggleDarkMode = useCallback(() => {
    setPreferences((prev) => {
      const currentIsDark =
        prev.themeMode === 'dark' ||
        (prev.themeMode === 'system' && systemPrefersDark);
      return { ...prev, themeMode: currentIsDark ? 'light' : 'dark' };
    });
  }, [systemPrefersDark]);

  // Persist & apply local app preferences
  useEffect(() => {
    savePrefsLocal(preferences);
    const rootSize =
      preferences.fontScale === 'compact'
        ? '14.5px'
        : preferences.fontScale === 'large'
          ? '18px'
          : '16px';
    document.documentElement.style.fontSize = rootSize;
  }, [preferences]);

  // Sync resolved theme classes and color-scheme on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.classList.toggle('warm', resolvedTheme === 'warm');
    root.setAttribute('data-theme', resolvedTheme);
    root.style.colorScheme = resolvedTheme === 'dark' ? 'dark' : 'light';
  }, [resolvedTheme]);

  useEffect(() => {
    document.title = `${storeSettings.storeName} | طلبات التوصيل من المحلات والمطاعم`;
  }, [storeSettings.storeName]);

  // 1. Auth Readiness Gate & Role Discovery (Owner/Admin, Customer, Pending/Approved/Rejected Agent)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user: User | null) => {
      if (!user) {
        setSession({
          authReady: true,
          uid: null,
          email: null,
          displayName: null,
          emailVerified: false,
          isOwner: false,
          isAdmin: false,
          courierId: null,
          role: 'guest',
          accountStatus: 'approved',
        });
        setCustomer({ id: '', name: '', phone: '', email: '', addresses: [] });
        setMyAgentApplication(null);
        setAgentApplications([]);
        setRegisteredCustomers([]);
        setCustomerOrders([]);
        setCourierOrders([]);
        setAdminOrders([]);
        setCoupons([]);
        setSupportTickets([]);
        setHelpArticles([]);
        setStaffInvites([]);
        setAdminMembers([]);
        setPrivateCourierContacts({});
        prevActiveOrderCountRef.current = null;
        return;
      }

      const rawEmail = (user.email || '').toLowerCase();
      const email = rawEmail.endsWith(`@${PHONE_SYNTHETIC_DOMAIN}`) ? '' : rawEmail;
      const verified = Boolean(user.emailVerified);
      const isOwner = verified && rawEmail === BOOTSTRAP_ADMIN_EMAIL;
      let isAdmin = isOwner;

      if (!isOwner && verified && rawEmail) {
        let staffActive: boolean | null = null;
        try {
          const staffInviteSnap = await getDoc(doc(firestoreDb, 'staffInvites', rawEmail));
          if (staffInviteSnap.exists()) {
            staffActive = Boolean((staffInviteSnap.data() as { active?: boolean }).active);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `staffInvites/${rawEmail}`);
        }

        if (staffActive === true) {
          try {
            const adminRef = doc(firestoreDb, 'admins', user.uid);
            const adminSnap = await getDoc(adminRef);
            if (!adminSnap.exists()) {
              await setDoc(adminRef, {
                uid: user.uid,
                email: rawEmail,
                createdAt: serverTimestamp(),
              });
            }
            isAdmin = true;
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `admins/${user.uid}`);
          }
        } else if (staffActive === null) {
          try {
            const adminSnap = await getDoc(doc(firestoreDb, 'admins', user.uid));
            if (adminSnap.exists()) isAdmin = true;
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `admins/${user.uid}`);
          }
        }
      }

      // Discover or claim courier linkage via verified email invite
      let courierId: string | null = null;
      if (verified && rawEmail) {
        try {
          const inviteSnap = await getDoc(doc(firestoreDb, 'courierInvites', rawEmail));
          if (inviteSnap.exists()) {
            const inviteData = inviteSnap.data() as { courierId?: string };
            if (inviteData.courierId) {
              const courierRef = doc(firestoreDb, 'couriers', inviteData.courierId);
              const courierSnap = await getDoc(courierRef);
              if (courierSnap.exists()) {
                const cData = courierSnap.data() as { uid?: string };
                if (!cData.uid) {
                  await updateDoc(courierRef, { uid: user.uid });
                  courierId = courierSnap.id;
                } else if (cData.uid === user.uid) {
                  courierId = courierSnap.id;
                }
              }
            }
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `courierInvites/${rawEmail}`);
        }
      }

      // Read user profile & agent application if not mid-registration
      let userDocData: Partial<CustomerProfile> | null = null;
      let appDocData: Partial<AgentApplication> | null = null;

      if (registrationModeRef.current === null) {
        try {
          const [uSnap, aSnap] = await Promise.all([
            getDoc(doc(firestoreDb, 'users', user.uid)),
            getDoc(doc(firestoreDb, 'agent_applications', user.uid)),
          ]);
          if (uSnap.exists()) {
            userDocData = uSnap.data() as Partial<CustomerProfile>;
          }
          if (aSnap.exists()) {
            const rawApp = aSnap.data() as Record<string, unknown>;
            appDocData = {
              id: aSnap.id,
              uid: String(rawApp.uid || aSnap.id),
              name: String(rawApp.name || ''),
              phone: String(rawApp.phone || ''),
              email: String(rawApp.email || ''),
              area: String(rawApp.area || ''),
              vehicle: (rawApp.vehicle as VehicleType) || 'moto',
              status: (rawApp.status as AccountStatus) || 'pending',
              courierId: String(rawApp.courierId || ''),
              reviewNote: typeof rawApp.reviewNote === 'string' ? rawApp.reviewNote : undefined,
              createdAt: timestampToIso(rawApp.createdAt) || new Date().toISOString(),
              updatedAt: timestampToIso(rawApp.updatedAt) || undefined,
            };
          } else if (!isAdmin && !courierId && !uSnap.exists()) {
            // Auto-provision Google / Facebook / returning customer profile cleanly
            const derivedPhone = rawEmail.startsWith('phone_')
              ? rawEmail.slice(6, rawEmail.indexOf('@'))
              : '';
            const safePhone = validEgyptianPhone(derivedPhone) ? derivedPhone : '';
            try {
              await setDoc(doc(firestoreDb, 'users', user.uid), {
                uid: user.uid,
                name: (user.displayName || 'عميل').slice(0, 100),
                phone: safePhone,
                email,
                role: 'customer',
                status: 'approved',
                courierId: '',
                addresses: [],
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              userDocData = {
                id: user.uid,
                name: user.displayName || 'عميل',
                phone: safePhone,
                email,
                role: 'customer',
                status: 'approved',
                courierId: '',
                addresses: [],
              };
            } catch (writeErr) {
              handleFirestoreError(writeErr, OperationType.CREATE, `users/${user.uid}`);
            }
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }
      }

      if (appDocData && appDocData.id) {
        setMyAgentApplication(appDocData as AgentApplication);
      } else {
        setMyAgentApplication(null);
      }

      const claimedInviteCourierId = courierId;
      let role: AuthSession['role'] = 'customer';
      let accountStatus: AccountStatus = 'approved';

      if (isAdmin) {
        role = 'admin';
        accountStatus = 'approved';
      } else if (registrationModeRef.current === 'agent') {
        role = 'agent';
        accountStatus = 'pending';
      } else if (claimedInviteCourierId) {
        // Verified courier invite claim always takes precedence over stale pending/rejected app docs
        role = 'agent';
        accountStatus = 'approved';
        courierId = claimedInviteCourierId;
      } else if (userDocData?.role === 'agent' || appDocData) {
        role = 'agent';
        accountStatus = (appDocData?.status || userDocData?.status || 'pending') as AccountStatus;
        courierId = appDocData?.courierId || userDocData?.courierId || null;
      }

      setSession({
        authReady: true,
        uid: user.uid,
        email: email || rawEmail || null,
        displayName: user.displayName || userDocData?.name || null,
        emailVerified: verified,
        isOwner,
        isAdmin,
        courierId,
        role,
        accountStatus,
      });

      setCustomer((prev) => ({
        ...prev,
        id: user.uid,
        email: userDocData?.email || email || prev.email,
        phone: userDocData?.phone || prev.phone,
        name: userDocData?.name || prev.name || user.displayName || '',
        role: userDocData?.role || role,
        status: userDocData?.status || accountStatus,
        courierId: userDocData?.courierId || courierId || '',
        addresses: Array.isArray(userDocData?.addresses) ? userDocData.addresses : prev.addresses,
      }));
    });

    return unsubscribe;
  }, []);

  // Also detect courier linkage if courier collection loads after auth or admin links an account
  useEffect(() => {
    if (!session.authReady || !session.uid) return;
    const matched = publicCouriers.find((c) => c.uid === session.uid);
    if (!matched) return;
    const needsRolePromote =
      !session.isAdmin && (session.role !== 'agent' || session.accountStatus !== 'approved');
    if (session.courierId !== matched.id || needsRolePromote) {
      setSession((prev) => ({
        ...prev,
        courierId: matched.id,
        role: prev.isAdmin ? 'admin' : 'agent',
        accountStatus: 'approved',
      }));
    }
  }, [
    publicCouriers,
    session.accountStatus,
    session.authReady,
    session.courierId,
    session.isAdmin,
    session.role,
    session.uid,
  ]);

  // 2. Store Settings + Authenticated Catalog Subscriptions (Bounded with limit)
  useEffect(() => {
    const unsubStoreSettings = onSnapshot(
      doc(firestoreDb, 'settings', 'store'),
      (snap) => {
        if (!snap.exists()) {
          setStoreSettings(DEFAULT_STORE_SETTINGS);
          return;
        }
        const raw = snap.data() as Record<string, unknown>;
        setStoreSettings({
          storeName: String(raw.storeName || DEFAULT_STORE_SETTINGS.storeName),
          tagline: String(raw.tagline ?? DEFAULT_STORE_SETTINGS.tagline),
          announcement: String(raw.announcement || ''),
          supportPhone: String(raw.supportPhone || ''),
          freeDeliveryFrom:
            typeof raw.freeDeliveryFrom === 'number'
              ? raw.freeDeliveryFrom
              : DEFAULT_STORE_SETTINGS.freeDeliveryFrom,
          acceptingOrders:
            typeof raw.acceptingOrders === 'boolean' ? raw.acceptingOrders : true,
          updatedAt: timestampToIso(raw.updatedAt) || undefined,
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/store')
    );
    return unsubStoreSettings;
  }, []);

  useEffect(() => {
    if (!session.authReady || !session.uid) {
      setShops([]);
      setProducts([]);
      setPublicCouriers([]);
      setReviews([]);
      setCatalogLoaded(false);
      return;
    }

    let shopsLoaded = false;
    let productsLoaded = false;
    let couriersLoaded = false;

    const markReady = () => {
      if (shopsLoaded && productsLoaded && couriersLoaded) {
        setCatalogLoaded(true);
      }
    };

    const unsubShops = onSnapshot(
      query(collection(firestoreDb, 'shops'), limit(100)),
      (snap) => {
        setShops(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Shop, 'id'>) }))
        );
        shopsLoaded = true;
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'shops')
    );

    const unsubProducts = onSnapshot(
      query(collection(firestoreDb, 'products'), limit(300)),
      (snap) => {
        setProducts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
        );
        productsLoaded = true;
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'products')
    );

    const unsubCouriers = onSnapshot(
      query(collection(firestoreDb, 'couriers'), limit(100)),
      (snap) => {
        setPublicCouriers(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Courier, 'id'>) }))
        );
        couriersLoaded = true;
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'couriers')
    );

    const unsubReviews = onSnapshot(
      query(collection(firestoreDb, 'reviews'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setReviews(
          snap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            const dt = raw.deliveryTimeStatus;
            const deliveryTimeStatus: DeliveryTimeStatus | undefined =
              dt === 'early' || dt === 'on_time' || dt === 'late' ? dt : undefined;
            return {
              id: d.id,
              orderId: String(raw.orderId || d.id),
              orderNo: String(raw.orderNo || ''),
              customerId: String(raw.customerId || ''),
              customerName: String(raw.customerName || ''),
              shopIds: Array.isArray(raw.shopIds) ? (raw.shopIds as string[]) : [],
              courierId: String(raw.courierId || ''),
              shopRating: Number(raw.shopRating || 5),
              courierRating: Number(raw.courierRating || 5),
              comment: String(raw.comment || ''),
              deliveryTimeStatus,
              delayDetails:
                typeof raw.delayDetails === 'string' && raw.delayDetails
                  ? raw.delayDetails
                  : undefined,
              complaint:
                typeof raw.complaint === 'string' && raw.complaint
                  ? raw.complaint
                  : undefined,
              createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
    );

    const unsubHelpArticles = onSnapshot(
      query(collection(firestoreDb, 'help_articles'), limit(100)),
      (snap) => {
        setHelpArticles(
          snap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            const cat = String(raw.category || 'general');
            const category: HelpArticleCategory =
              cat === 'orders' ||
              cat === 'delivery' ||
              cat === 'payment' ||
              cat === 'rating' ||
              cat === 'account' ||
              cat === 'general'
                ? cat
                : 'general';
            return {
              id: d.id,
              question: String(raw.question || ''),
              answer: String(raw.answer || ''),
              keywords: String(raw.keywords || ''),
              category,
              active: Boolean(raw.active),
              updatedAt: timestampToIso(raw.updatedAt) || undefined,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'help_articles')
    );

    return () => {
      unsubShops();
      unsubProducts();
      unsubCouriers();
      unsubReviews();
      unsubHelpArticles();
    };
  }, [session.authReady, session.uid]);

  // 3. Authenticated User Profile & Agent Application Live Sync
  useEffect(() => {
    const uidVal = session.uid;
    if (!session.authReady || !uidVal) return;

    const path = `users/${uidVal}`;
    const unsubProfile = onSnapshot(
      doc(firestoreDb, 'users', uidVal),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data() as Partial<CustomerProfile>;
        setCustomer({
          id: uidVal,
          name: d.name || session.displayName || '',
          phone: d.phone || '',
          email: d.email || '',
          role: d.role,
          status: d.status,
          courierId: d.courierId,
          addresses: Array.isArray(d.addresses) ? d.addresses : [],
        });

        setSession((prev) => {
          if (prev.isAdmin || prev.uid !== uidVal) return prev;
          const nextRole = d.role === 'agent' ? 'agent' : prev.courierId && d.status !== 'rejected' ? 'agent' : 'customer';
          const nextStatus = (d.status || prev.accountStatus) as AccountStatus;
          const nextCourierId =
            d.status === 'rejected'
              ? null
              : d.courierId
                ? d.courierId
                : d.role === 'agent'
                  ? null
                  : prev.courierId || null;
          if (
            prev.role === nextRole &&
            prev.accountStatus === nextStatus &&
            prev.courierId === nextCourierId
          ) {
            return prev;
          }
          return {
            ...prev,
            role: nextRole,
            accountStatus: nextStatus,
            courierId: nextCourierId,
          };
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, path)
    );

    const appPath = `agent_applications/${uidVal}`;
    const unsubAgentApp = onSnapshot(
      doc(firestoreDb, 'agent_applications', uidVal),
      (snap) => {
        if (!snap.exists()) {
          setMyAgentApplication(null);
          return;
        }
        const raw = snap.data() as Record<string, unknown>;
        const mapped: AgentApplication = {
          id: snap.id,
          uid: String(raw.uid || snap.id),
          name: String(raw.name || ''),
          phone: String(raw.phone || ''),
          email: String(raw.email || ''),
          area: String(raw.area || ''),
          vehicle: (raw.vehicle as VehicleType) || 'moto',
          status: (raw.status as AccountStatus) || 'pending',
          courierId: String(raw.courierId || ''),
          reviewNote: typeof raw.reviewNote === 'string' ? raw.reviewNote : undefined,
          createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
          updatedAt: timestampToIso(raw.updatedAt) || undefined,
        };
        setMyAgentApplication(mapped);
        setSession((prev) => {
          if (prev.isAdmin || prev.uid !== uidVal) return prev;
          const nextCourierId =
            mapped.status === 'rejected' ? null : mapped.courierId || null;
          if (
            prev.role === 'agent' &&
            prev.accountStatus === mapped.status &&
            prev.courierId === nextCourierId
          ) {
            return prev;
          }
          return {
            ...prev,
            role: 'agent',
            accountStatus: mapped.status,
            courierId: nextCourierId,
          };
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, appPath)
    );

    return () => {
      unsubProfile();
      unsubAgentApp();
    };
  }, [session.authReady, session.displayName, session.uid]);

  // 4. Role-Scoped Orders Subscriptions (Customer / Courier / Admin)
  useEffect(() => {
    const uidVal = session.uid;
    if (!session.authReady || !uidVal) return;

    const mapTicket = (d: { id: string; data: () => unknown }): SupportTicket => {
      const raw = d.data() as Record<string, unknown>;
      const tType = String(raw.type || 'inquiry');
      const type: SupportTicketType =
        tType === 'complaint' || tType === 'inquiry' || tType === 'support' ? tType : 'inquiry';
      const st = String(raw.status || 'open');
      const status: SupportTicketStatus =
        st === 'open' || st === 'in_progress' || st === 'resolved' ? st : 'open';
      return {
        id: d.id,
        customerId: String(raw.customerId || ''),
        customerName: String(raw.customerName || ''),
        customerPhone: String(raw.customerPhone || ''),
        customerEmail: String(raw.customerEmail || ''),
        type,
        orderNo: String(raw.orderNo || ''),
        subject: String(raw.subject || ''),
        message: String(raw.message || ''),
        status,
        adminReply: String(raw.adminReply || ''),
        createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
        updatedAt: timestampToIso(raw.updatedAt) || undefined,
      };
    };

    if (session.isAdmin) {
      const unsubAdminOrders = onSnapshot(
        query(collection(firestoreDb, 'orders'), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => {
          setAdminOrders(
            snap.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
      );
      const unsubAdminTickets = onSnapshot(
        query(collection(firestoreDb, 'support_tickets'), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => {
          setSupportTickets(snap.docs.map(mapTicket));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'support_tickets')
      );
      return () => {
        unsubAdminOrders();
        unsubAdminTickets();
      };
    }

    const unsubCustomerOrders = onSnapshot(
      query(collection(firestoreDb, 'orders'), where('customerId', '==', uidVal), limit(100)),
      (snap) => {
        setCustomerOrders(
          snap.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubCustomerTickets = onSnapshot(
      query(collection(firestoreDb, 'support_tickets'), where('customerId', '==', uidVal), limit(100)),
      (snap) => {
        const rows = snap.docs
          .map(mapTicket)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setSupportTickets(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'support_tickets')
    );

    let unsubCourierOrders: (() => void) | undefined;
    if (session.courierId) {
      unsubCourierOrders = onSnapshot(
        query(collection(firestoreDb, 'orders'), where('courierUid', '==', uidVal), limit(100)),
        (snap) => {
          setCourierOrders(
            snap.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
      );
    }

    return () => {
      unsubCustomerOrders();
      unsubCustomerTickets();
      unsubCourierOrders?.();
    };
  }, [session.authReady, session.courierId, session.isAdmin, session.uid]);

  // 5. Admin-Only Subscriptions (Coupons, Agent Applications & Seed Sentinel)
  useEffect(() => {
    if (!session.authReady || !session.uid || !session.isAdmin) return;

    const unsubCoupons = onSnapshot(
      query(collection(firestoreDb, 'coupons'), limit(100)),
      (snap) => {
        setCoupons(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Coupon, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'coupons')
    );

    const unsubAgentApps = onSnapshot(
      query(collection(firestoreDb, 'agent_applications'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setAgentApplications(
          snap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              uid: String(raw.uid || d.id),
              name: String(raw.name || ''),
              phone: String(raw.phone || ''),
              email: String(raw.email || ''),
              area: String(raw.area || ''),
              vehicle: (raw.vehicle as VehicleType) || 'moto',
              status: (raw.status as AccountStatus) || 'pending',
              courierId: String(raw.courierId || ''),
              reviewNote: typeof raw.reviewNote === 'string' ? raw.reviewNote : undefined,
              createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
              updatedAt: timestampToIso(raw.updatedAt) || undefined,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'agent_applications')
    );

    const unsubUsers = onSnapshot(
      query(collection(firestoreDb, 'users'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setRegisteredCustomers(
          snap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              uid: String(raw.uid || d.id),
              name: String(raw.name || ''),
              phone: String(raw.phone || ''),
              email: String(raw.email || ''),
              role: (raw.role as RegisteredCustomer['role']) || 'customer',
              status: (raw.status as AccountStatus) || 'approved',
              addresses: Array.isArray(raw.addresses) ? (raw.addresses as SavedAddress[]) : [],
              createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
              updatedAt: timestampToIso(raw.updatedAt) || undefined,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    getDoc(doc(firestoreDb, 'meta', 'seed'))
      .then((snap) => setHasSeeded(snap.exists()))
      .catch((err) => handleFirestoreError(err, OperationType.GET, 'meta/seed'));

    return () => {
      unsubCoupons();
      unsubAgentApps();
      unsubUsers();
    };
  }, [session.authReady, session.isAdmin, session.uid]);

  // 5b. Owner-Only Subscriptions (Staff Invites & Admin Members)
  useEffect(() => {
    if (!session.authReady || !session.uid || !session.isOwner) return;

    const unsubStaffInvites = onSnapshot(
      query(collection(firestoreDb, 'staffInvites'), limit(100)),
      (snap) => {
        setStaffInvites(
          snap.docs
            .map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                email: String(raw.email || d.id),
                name: String(raw.name || ''),
                role: 'manager' as const,
                active: Boolean(raw.active),
                addedBy: String(raw.addedBy || ''),
                createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
              };
            })
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'staffInvites')
    );

    const unsubAdmins = onSnapshot(
      query(collection(firestoreDb, 'admins'), limit(100)),
      (snap) => {
        setAdminMembers(
          snap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              uid: String(raw.uid || d.id),
              email: String(raw.email || ''),
              createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'admins')
    );

    return () => {
      unsubStaffInvites();
      unsubAdmins();
    };
  }, [session.authReady, session.isOwner, session.uid]);

  // Hydrate private courier contacts cleanly only for Admin (all couriers) or logged-in Courier (verified own contact)
  useEffect(() => {
    if (!session.authReady || !session.uid) {
      setPrivateCourierContacts({});
      return;
    }
    if (!session.isAdmin && !session.courierId) {
      setPrivateCourierContacts({});
      return;
    }

    const targets = session.isAdmin
      ? publicCouriers.map((c) => c.id)
      : session.courierId &&
          publicCouriers.some((c) => c.id === session.courierId && c.uid === session.uid)
        ? [session.courierId]
        : [];

    if (targets.length === 0) {
      setPrivateCourierContacts({});
      return;
    }

    let cancelled = false;
    Promise.all(
      targets.map(async (cid) => {
        const path = `couriers/${cid}/private/contact`;
        try {
          const snap = await getDoc(doc(firestoreDb, 'couriers', cid, 'private', 'contact'));
          if (snap.exists()) {
            const d = snap.data() as { phone?: string; email?: string };
            return [cid, { phone: d.phone || '', email: d.email || '' }] as const;
          }
        } catch (err) {
          const code =
            err && typeof err === 'object' && 'code' in err
              ? String((err as { code?: unknown }).code || '')
              : '';
          if (!session.isAdmin && (code === 'permission-denied' || code === 'not-found')) {
            console.warn(`Skipped private courier contact read for ${path} (${code})`);
            return null;
          }
          handleFirestoreError(err, OperationType.GET, path);
        }
        return null;
      })
    ).then((entries) => {
      if (cancelled) return;
      const map: Record<string, { phone: string; email: string }> = {};
      for (const entry of entries) {
        if (entry) map[entry[0]] = entry[1];
      }
      setPrivateCourierContacts(map);
    });

    return () => {
      cancelled = true;
    };
  }, [publicCouriers, session.authReady, session.courierId, session.isAdmin, session.uid]);

  // Clean orphaned cart lines when catalog loads/changes
  useEffect(() => {
    if (!catalogLoaded) return;
    setCart((prev) => {
      const filtered = prev.filter((line) => {
        const p = products.find((pr) => pr.id === line.pid);
        return Boolean(p && shops.some((sh) => sh.id === p.shopId));
      });
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [catalogLoaded, products, shops]);

  const couriers: Courier[] = useMemo(() => {
    return publicCouriers.map((c) => {
      const priv = privateCourierContacts[c.id];
      return priv ? { ...c, phone: priv.phone, email: priv.email } : c;
    });
  }, [privateCourierContacts, publicCouriers]);

  const orders: Order[] = useMemo(() => {
    if (session.isAdmin) return adminOrders;
    const merged = new Map<string, Order>();
    for (const o of customerOrders) merged.set(o.id, o);
    for (const o of courierOrders) merged.set(o.id, o);
    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [adminOrders, courierOrders, customerOrders, session.isAdmin]);

  // Load per-user Favorites from localStorage
  useEffect(() => {
    if (!session.uid) {
      setFavoriteShopIds([]);
      setFavoriteProductIds([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`sari3_favorites_${session.uid}`);
      if (!raw) {
        setFavoriteShopIds([]);
        setFavoriteProductIds([]);
        return;
      }
      const parsed = JSON.parse(raw) as { shops?: unknown; products?: unknown };
      setFavoriteShopIds(
        Array.isArray(parsed.shops) ? parsed.shops.filter((x): x is string => typeof x === 'string') : []
      );
      setFavoriteProductIds(
        Array.isArray(parsed.products)
          ? parsed.products.filter((x): x is string => typeof x === 'string')
          : []
      );
    } catch {
      setFavoriteShopIds([]);
      setFavoriteProductIds([]);
    }
  }, [session.uid]);

  const persistFavorites = useCallback(
    (nextShops: string[], nextProducts: string[]) => {
      if (!session.uid) return;
      try {
        localStorage.setItem(
          `sari3_favorites_${session.uid}`,
          JSON.stringify({ shops: nextShops, products: nextProducts })
        );
      } catch {
        // Ignore storage quota errors
      }
    },
    [session.uid]
  );

  const toggleFavoriteShop = useCallback(
    (shopId: string) => {
      setFavoriteShopIds((prev) => {
        const exists = prev.includes(shopId);
        const next = exists ? prev.filter((id) => id !== shopId) : [shopId, ...prev];
        persistFavorites(next, favoriteProductIds);
        notify(exists ? 'تمت الإزالة من المفضلة' : 'تمت إضافة المحل إلى المفضلة', exists ? 'default' : 'ok');
        return next;
      });
    },
    [favoriteProductIds, notify, persistFavorites]
  );

  const toggleFavoriteProduct = useCallback(
    (productId: string) => {
      setFavoriteProductIds((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [productId, ...prev];
        persistFavorites(favoriteShopIds, next);
        notify(exists ? 'تمت الإزالة من المفضلة' : 'تمت إضافة المنتج إلى المفضلة', exists ? 'default' : 'ok');
        return next;
      });
    },
    [favoriteShopIds, notify, persistFavorites]
  );

  const isFavoriteShop = useCallback(
    (shopId: string) => favoriteShopIds.includes(shopId),
    [favoriteShopIds]
  );

  const isFavoriteProduct = useCallback(
    (productId: string) => favoriteProductIds.includes(productId),
    [favoriteProductIds]
  );

  const pushNotification = useCallback(
    (item: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => {
      setNotifications((prev) => [
        {
          ...item,
          id: uid('ntf_'),
          createdAt: new Date().toISOString(),
          read: false,
        },
        ...prev,
      ].slice(0, 25));
    },
    []
  );

  const markNotificationsRead = useCallback(() => {
    setNotifications((prev) => (prev.some((n) => !n.read) ? prev.map((n) => ({ ...n, read: true })) : prev));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Live incoming order audio alert for Admin / Courier + Instant in-app notifications for status changes
  useEffect(() => {
    if (!session.authReady || !session.uid) {
      prevOrderSnapshotsRef.current = null;
      prevActiveOrderCountRef.current = null;
      prevNotifUidRef.current = null;
      setNotifications([]);
      return;
    }

    if (prevNotifUidRef.current !== session.uid) {
      prevNotifUidRef.current = session.uid;
      prevOrderSnapshotsRef.current = null;
      prevActiveOrderCountRef.current = null;
      setNotifications([]);
    }

    if (session.isAdmin || session.courierId) {
      const activeCount = orders.filter((o) => o.status >= 0 && o.status < 3).length;
      if (prevActiveOrderCountRef.current !== null && activeCount > prevActiveOrderCountRef.current) {
        playSound('alert', preferences.soundVolume, preferences.soundEnabled);
        const newest = orders.find((o) => o.status === 0);
        if (newest) {
          pushNotification({
            orderId: newest.id,
            orderNo: newest.no,
            title: 'طلب جديد وارد',
            body: `${newest.customer} — ${newest.address}`,
            tone: 'alert',
          });
        }
      }
      prevActiveOrderCountRef.current = activeCount;
    }

    const prevMap = prevOrderSnapshotsRef.current;
    const nextMap = new Map<string, { status: OrderStatus; arrived: boolean }>();
    for (const o of orders) {
      nextMap.set(o.id, { status: o.status, arrived: Boolean(o.arrivedAtDoorAt) });
      if (!prevMap) continue;
      const before = prevMap.get(o.id);
      if (!before) continue;
      const isMyCustomerOrder = o.customerId === session.uid;
      if (!isMyCustomerOrder && !session.isAdmin) continue;

      if (before.status !== o.status) {
        const label = STATUS_LABELS[o.status] || 'تم التحديث';
        const tone: AppNotification['tone'] =
          o.status === 3 ? 'success' : o.status === -1 ? 'alert' : 'info';
        pushNotification({
          orderId: o.id,
          orderNo: o.no,
          title: `تحديث الطلب ${o.no}`,
          body: `الحالة الآن: ${label}`,
          tone,
        });
        if (isMyCustomerOrder) {
          notify(`تحديث الطلب ${o.no}: ${label}`, o.status === -1 ? 'err' : 'ok');
          playSound(o.status === 3 ? 'success' : 'order', preferences.soundVolume, preferences.soundEnabled);
        }
      } else if (!before.arrived && Boolean(o.arrivedAtDoorAt)) {
        pushNotification({
          orderId: o.id,
          orderNo: o.no,
          title: `المندوب وصل أمام الباب!`,
          body: `المندوب ${o.courierName} بانتظارك لاستلام الطلب ${o.no}`,
          tone: 'success',
        });
        if (isMyCustomerOrder) {
          notify(`المندوب ${o.courierName} وصل أمام الباب الآن!`, 'ok');
          playSound('alert', preferences.soundVolume, preferences.soundEnabled);
        }
      }
    }
    prevOrderSnapshotsRef.current = nextMap;
  }, [
    notify,
    orders,
    preferences.soundEnabled,
    preferences.soundVolume,
    pushNotification,
    session.authReady,
    session.courierId,
    session.isAdmin,
    session.uid,
  ]);

  const marketDb: MarketDB = useMemo(
    () => ({
      shops,
      products,
      couriers,
      orders,
      coupons,
      reviews,
      supportTickets,
      helpArticles,
    }),
    [coupons, couriers, helpArticles, orders, products, reviews, shops, supportTickets]
  );

  const getShop = useCallback((id: string) => shops.find((s) => s.id === id), [shops]);
  const getProduct = useCallback((id: string) => products.find((p) => p.id === id), [products]);
  const getCourier = useCallback((id: string) => couriers.find((c) => c.id === id), [couriers]);
  const getOrder = useCallback((id: string) => orders.find((o) => o.id === id), [orders]);
  const shopProducts = useCallback(
    (shopId: string) => products.filter((p) => p.shopId === shopId),
    [products]
  );

  const productTotalInCart = useCallback(
    (pid: string) => cart.filter((l) => l.pid === pid).reduce((sum, l) => sum + l.qty, 0),
    [cart]
  );

  const cartSummary: CartSummary = useMemo(() => {
    const map = new Map<string, CartShopGroup>();
    const groups: CartShopGroup[] = [];
    let subtotal = 0;
    let count = 0;

    for (const line of cart) {
      const product = products.find((p) => p.id === line.pid);
      if (!product) continue;
      const shop = shops.find((s) => s.id === product.shopId);
      if (!shop) continue;

      const unitPrice = hasProductSizes(product)
        ? (() => {
            const liveSize =
              (line.sizeId && product.sizes!.find((s) => s.id === line.sizeId)) ||
              (line.sizeLabel && product.sizes!.find((s) => s.label === line.sizeLabel)) ||
              undefined;
            if (liveSize) return computeUnitPrice(product, liveSize, line.extrasTotal || 0);
            const fallbackStandalone = Math.max(0, Number(line.sizeDelta) || 0);
            return Math.max(0, fallbackStandalone + (line.extrasTotal || 0));
          })()
        : computeUnitPrice(product, undefined, line.extrasTotal || 0);
      const lineTotal = unitPrice * line.qty;

      let group = map.get(shop.id);
      if (!group) {
        group = { shop, lines: [], subtotal: 0 };
        map.set(shop.id, group);
        groups.push(group);
      }
      group.lines.push({ line, product, unitPrice, lineTotal });
      group.subtotal += lineTotal;
      subtotal += lineTotal;
      count += line.qty;
    }

    const threshold = Number(storeSettings.freeDeliveryFrom || 0);
    const freeDelivery = groups.length > 0 && threshold > 0 && subtotal >= threshold;
    const delivery = freeDelivery
      ? 0
      : groups.reduce((acc, g) => acc + Number(g.shop.fee || 0), 0);

    return {
      groups,
      subtotal,
      count,
      delivery,
      total: subtotal + delivery,
      freeDelivery,
    };
  }, [cart, products, shops, storeSettings.freeDeliveryFrom]);

  const validateCartForCheckout = useCallback(() => {
    for (const g of cartSummary.groups) {
      if (!g.shop.open) {
        return `المحل «${g.shop.name}» مغلق حالياً، احذف منتجاته من السلة.`;
      }
      for (const item of g.lines) {
        if (!item.product.available) {
          return `المنتج «${item.product.name}» غير متوفر حالياً، احذفه من السلة.`;
        }
      }
    }
    return '';
  }, [cartSummary.groups]);

  const verifyCouponCode = useCallback(
    async (rawCode: string, subtotal: number) => {
      const code = rawCode.trim().toUpperCase();
      if (!code) return { valid: false, discount: 0, message: '' };
      if (!/^[A-Z0-9_-]{3,20}$/.test(code)) {
        return { valid: false, discount: 0, message: 'صيغة كود الخصم غير صحيحة.' };
      }
      if (!session.uid) {
        return {
          valid: false,
          discount: 0,
          message: 'يرجى تسجيل الدخول للتحقق من كوبون الخصم.',
        };
      }

      try {
        const snap = await getDoc(doc(firestoreDb, 'coupons', code));
        if (!snap.exists()) {
          return { valid: false, discount: 0, message: 'كود الخصم غير صالح أو غير موجود.' };
        }
        const coupon = { id: snap.id, ...(snap.data() as Omit<Coupon, 'id'>) };
        if (!coupon.active) {
          return { valid: false, discount: 0, message: 'كود الخصم غير مفعل حالياً.' };
        }
        if (subtotal < coupon.minSubtotal) {
          return {
            valid: false,
            discount: 0,
            message: `الحد الأدنى لتطبيق هذا الكوبون هو ${coupon.minSubtotal} ج.م.`,
          };
        }
        const rawDiscount =
          coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
        const discount = Math.min(subtotal, Math.max(0, rawDiscount));
        return {
          valid: true,
          discount,
          coupon,
          message: `تم تطبيق خصم ${discount} ج.م (${coupon.code})`,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `coupons/${code}`);
      }
    },
    [session.uid]
  );

  // Cart Actions
  const addToCart = useCallback(
    (
      product: Product,
      options?: {
        size?: ProductSizeOption;
        extras?: ProductExtraOption[];
        note?: string;
        qty?: number;
      }
    ) => {
      const shop = shops.find((s) => s.id === product.shopId);
      if (!shop || !shop.open) {
        notify('هذا المحل مغلق حالياً', 'err');
        return;
      }
      if (!product.available) {
        notify('هذا المنتج غير متوفر حالياً', 'err');
        return;
      }

      const size = options?.size;
      if (hasProductSizes(product) && !size) {
        notify('يرجى اختيار الحجم المطلوب أولاً', 'err');
        return;
      }
      const extras = options?.extras || [];
      const note = (options?.note || '').trim().slice(0, 180);
      const addQty = Math.max(1, options?.qty || 1);
      const lineKey = buildCartLineKey(
        product.id,
        size?.id,
        extras.map((e) => e.id),
        note
      );

      setCart((prev) => {
        const existing = prev.find((l) => l.lineKey === lineKey);
        if (existing) {
          return prev.map((l) =>
            l.lineKey === lineKey ? { ...l, qty: Math.min(99, l.qty + addQty) } : l
          );
        }
        return [
          ...prev,
          {
            lineKey,
            pid: product.id,
            qty: addQty,
            sizeId: size?.id,
            sizeLabel: size?.label,
            sizeDelta: size ? getSizePrice(size) : 0,
            extraIds: extras.map((e) => e.id),
            extraLabels: extras.map((e) => e.label),
            extrasTotal: extras.reduce((s, e) => s + e.price, 0),
            note: note || undefined,
          },
        ];
      });
      notify(`أُضيف «${product.name}» إلى السلة`, 'ok');
      playSound('cart', preferences.soundVolume, preferences.soundEnabled);
    },
    [notify, preferences.soundEnabled, preferences.soundVolume, shops]
  );

  const changeCartQty = useCallback((lineKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.lineKey === lineKey ? { ...l, qty: Math.min(99, l.qty + delta) } : l))
        .filter((l) => l.qty > 0)
    );
  }, []);

  const removeCartLine = useCallback((lineKey: string) => {
    setCart((prev) => prev.filter((l) => l.lineKey !== lineKey));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  // Auth Actions
  const signInWithCredentials = useCallback(
    async (identifier: string, password: string) => {
      const resolved = resolveLoginEmail(identifier);
      if (!resolved.email) {
        const msg = 'أدخل بريداً إلكترونياً أو رقم موبايل مصرياً صحيحاً.';
        notify(msg, 'err');
        return { ok: false, error: msg };
      }
      if (!password || password.length < 6) {
        const msg = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
        notify(msg, 'err');
        return { ok: false, error: msg };
      }
      try {
        await signInWithEmailAndPassword(auth, resolved.email, password);
        notify('تم تسجيل الدخول بنجاح', 'ok');
        return { ok: true };
      } catch (err) {
        const msg = mapAuthErrorMessage(err, 'login');
        notify(msg, 'err');
        return { ok: false, error: msg, code: (err as { code?: string })?.code };
      }
    },
    [notify]
  );

  const registerCustomer = useCallback(
    async (data: { name: string; phone: string; email?: string; password: string }) => {
      const cleanName = data.name.trim().slice(0, 100);
      const cleanPhone = normalizeEgyptPhone(data.phone);
      const rawInputEmail = (data.email || '').trim().toLowerCase().slice(0, 160);
      const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawInputEmail);
      const cleanEmail = isEmailValid ? rawInputEmail : '';

      if (cleanName.length < 2) {
        return { ok: false, error: 'أدخل الاسم الكامل (حرفين على الأقل).' };
      }
      if (!validEgyptianPhone(cleanPhone)) {
        return { ok: false, error: 'أدخل رقم موبايل مصري صحيح مثل 01012345678.' };
      }
      if (!data.password || data.password.length < 6) {
        return { ok: false, error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' };
      }

      const authEmail = cleanEmail || `phone_${cleanPhone}@${PHONE_SYNTHETIC_DOMAIN}`;
      registrationModeRef.current = 'customer';
      try {
        const cred = await createUserWithEmailAndPassword(auth, authEmail, data.password);
        await updateProfile(cred.user, { displayName: cleanName });
        await setDoc(doc(firestoreDb, 'users', cred.user.uid), {
          uid: cred.user.uid,
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          role: 'customer',
          status: 'approved',
          courierId: '',
          addresses: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setCustomer({
          id: cred.user.uid,
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          role: 'customer',
          status: 'approved',
          courierId: '',
          addresses: [],
        });
        notify('تم إنشاء حسابك بنجاح، أهلاً بك في سريع ماركت!', 'ok');
        return { ok: true };
      } catch (err) {
        const msg = mapAuthErrorMessage(err, 'signup');
        notify(msg, 'err');
        return { ok: false, error: msg, code: (err as { code?: string })?.code };
      } finally {
        registrationModeRef.current = null;
      }
    },
    [notify]
  );

  const completeCustomerPhone = useCallback(
    async (data: { name: string; phone: string; email?: string; address?: string }) => {
      if (!session.uid) return { ok: false, error: 'يجب تسجيل الدخول أولاً.' };
      const cleanName = data.name.trim().slice(0, 100);
      const cleanPhone = normalizeEgyptPhone(data.phone);
      const cleanAddr = (data.address || '').trim().slice(0, 400);

      if (cleanName.length < 2) {
        return { ok: false, error: 'أدخل الاسم الكامل (حرفين على الأقل).' };
      }
      if (!validEgyptianPhone(cleanPhone)) {
        return { ok: false, error: 'أدخل رقم موبايل مصري صحيح مثل 01012345678.' };
      }
      if (cleanAddr && cleanAddr.length < 8) {
        return { ok: false, error: 'أدخل العنوان بالتفصيل (8 أحرف على الأقل) أو اتركه فارغاً.' };
      }

      const rawSessionEmail = (
        data.email !== undefined ? data.email : session.email || customer.email || ''
      )
        .trim()
        .toLowerCase();
      const cleanEmail =
        rawSessionEmail &&
        !rawSessionEmail.endsWith(`@${PHONE_SYNTHETIC_DOMAIN}`) &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawSessionEmail)
          ? rawSessionEmail.slice(0, 160)
          : '';

      let nextAddresses = [...customer.addresses];
      if (cleanAddr && !nextAddresses.some((a) => a.address.trim() === cleanAddr)) {
        nextAddresses = [{ id: uid('addr_'), label: 'العنوان الرئيسي', address: cleanAddr }, ...nextAddresses].slice(0, 6);
      }

      const userRef = doc(firestoreDb, 'users', session.uid);
      try {
        const existingSnap = await getDoc(userRef);
        if (existingSnap.exists()) {
          await updateDoc(userRef, {
            name: cleanName,
            phone: cleanPhone,
            email: cleanEmail,
            addresses: nextAddresses,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(userRef, {
            uid: session.uid,
            name: cleanName,
            phone: cleanPhone,
            email: cleanEmail,
            role: 'customer',
            status: 'approved',
            courierId: '',
            addresses: nextAddresses,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setCustomer((prev) => ({
          ...prev,
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          addresses: nextAddresses,
        }));
        notify('تم حفظ بياناتك بنجاح ✓', 'ok');
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${session.uid}`);
      }
    },
    [customer.addresses, customer.email, notify, session.email, session.uid]
  );

  const registerAgentApplication = useCallback(
    async (data: {
      name: string;
      phone: string;
      area: string;
      vehicle: VehicleType;
      email?: string;
      password: string;
    }) => {
      const cleanName = data.name.trim().slice(0, 100);
      const cleanPhone = normalizeEgyptPhone(data.phone);
      const cleanArea = data.area.trim().slice(0, 150);
      const cleanEmail = (data.email || '').trim().toLowerCase().slice(0, 160);

      if (cleanName.length < 3) {
        return { ok: false, error: 'أدخل الاسم الكامل (3 أحرف على الأقل).' };
      }
      if (!validEgyptianPhone(cleanPhone)) {
        return { ok: false, error: 'أدخل رقم موبايل مصري صحيح مثل 01012345678.' };
      }
      if (cleanArea.length < 2) {
        return { ok: false, error: 'أدخل منطقة أو نطاق العمل.' };
      }
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: 'صيغة البريد الإلكتروني غير صحيحة.' };
      }
      if (!data.password || data.password.length < 6) {
        return { ok: false, error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' };
      }

      const authEmail = cleanEmail || `phone_${cleanPhone}@${PHONE_SYNTHETIC_DOMAIN}`;
      registrationModeRef.current = 'agent';
      try {
        const cred = await createUserWithEmailAndPassword(auth, authEmail, data.password);
        await updateProfile(cred.user, { displayName: cleanName });

        const batch = writeBatch(firestoreDb);
        batch.set(doc(firestoreDb, 'users', cred.user.uid), {
          uid: cred.user.uid,
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          role: 'agent',
          status: 'pending',
          courierId: '',
          addresses: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(firestoreDb, 'agent_applications', cred.user.uid), {
          uid: cred.user.uid,
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          area: cleanArea,
          vehicle: data.vehicle,
          status: 'pending',
          courierId: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();

        setSession((prev) => ({
          ...prev,
          uid: cred.user.uid,
          displayName: cleanName,
          role: 'agent',
          accountStatus: 'pending',
          courierId: null,
        }));
        notify('تم استلام طلب الانضمام كمندوب بنجاح وهو قيد المراجعة', 'ok');
        return { ok: true };
      } catch (err) {
        const msg = mapAuthErrorMessage(err, 'signup');
        notify(msg, 'err');
        return { ok: false, error: msg, code: (err as { code?: string })?.code };
      } finally {
        registrationModeRef.current = null;
      }
    },
    [notify]
  );

  const resubmitAgentApplication = useCallback(
    async (data: {
      name: string;
      phone: string;
      area: string;
      vehicle: VehicleType;
      email?: string;
    }) => {
      if (!session.uid) return { ok: false, error: 'يجب تسجيل الدخول أولاً.' };
      const cleanName = data.name.trim().slice(0, 100);
      const cleanPhone = normalizeEgyptPhone(data.phone);
      const cleanArea = data.area.trim().slice(0, 150);
      const cleanEmail = (data.email || '').trim().toLowerCase().slice(0, 160);

      if (cleanName.length < 3) return { ok: false, error: 'أدخل الاسم الكامل.' };
      if (!validEgyptianPhone(cleanPhone)) return { ok: false, error: 'رقم الموبايل غير صحيح.' };
      if (cleanArea.length < 2) return { ok: false, error: 'أدخل منطقة العمل.' };

      try {
        const batch = writeBatch(firestoreDb);
        batch.update(doc(firestoreDb, 'agent_applications', session.uid), {
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          area: cleanArea,
          vehicle: data.vehicle,
          status: 'pending',
          courierId: '',
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(firestoreDb, 'users', session.uid), {
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          status: 'pending',
          courierId: '',
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        notify('تم إعادة إرسال طلبك للمراجعة بنجاح', 'ok');
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `agent_applications/${session.uid}`);
      }
    },
    [notify, session.uid]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('تم تسجيل الدخول بنجاح', 'ok');
      return { ok: true };
    } catch (err) {
      const msg = mapAuthErrorMessage(err, 'google');
      notify(msg, 'err');
      return { ok: false, error: msg, code: (err as { code?: string })?.code };
    }
  }, [notify]);

  const signInWithFacebook = useCallback(async () => {
    try {
      await signInWithPopup(auth, facebookProvider);
      notify('تم تسجيل الدخول عبر Facebook بنجاح', 'ok');
      return { ok: true };
    } catch (err) {
      const msg = mapAuthErrorMessage(err, 'facebook');
      notify(msg, 'err');
      return { ok: false, error: msg, code: (err as { code?: string })?.code };
    }
  }, [notify]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    notify('تم تسجيل الخروج بنجاح');
  }, [notify]);

  // Customer Profile
  const saveCustomerProfile = useCallback(
    async (
      name: string,
      phone: string,
      newAddress?: { label: string; address: string; lat?: number; lng?: number }
    ) => {
      if (!session.uid) return;
      const path = `users/${session.uid}`;
      const userRef = doc(firestoreDb, 'users', session.uid);

      let addresses = [...customer.addresses];
      if (newAddress && newAddress.address.trim()) {
        const cleanAddr = newAddress.address.trim().slice(0, 400);
        const hasCoords =
          typeof newAddress.lat === 'number' &&
          typeof newAddress.lng === 'number' &&
          Number.isFinite(newAddress.lat) &&
          Number.isFinite(newAddress.lng);
        const existingIdx = addresses.findIndex((a) => a.address.trim() === cleanAddr);
        if (existingIdx >= 0) {
          if (hasCoords) {
            addresses[existingIdx] = {
              ...addresses[existingIdx],
              lat: Number(newAddress.lat!.toFixed(6)),
              lng: Number(newAddress.lng!.toFixed(6)),
            };
          }
        } else {
          const entry: SavedAddress = {
            id: uid('addr_'),
            label: (newAddress.label.trim() || 'عنوان محفوظ').slice(0, 60),
            address: cleanAddr,
            ...(hasCoords
              ? {
                  lat: Number(newAddress.lat!.toFixed(6)),
                  lng: Number(newAddress.lng!.toFixed(6)),
                }
              : {}),
          };
          addresses = [entry, ...addresses].slice(0, 6);
        }
      }

      const cleanName = (name.trim() || session.displayName || 'عميل').slice(0, 100);
      const cleanPhone = validEgyptianPhone(phone) ? phone : '';
      const rawSessionEmail = (session.email || customer.email || '').toLowerCase();
      const cleanEmail = rawSessionEmail.endsWith(`@${PHONE_SYNTHETIC_DOMAIN}`)
        ? ''
        : rawSessionEmail.slice(0, 160);

      try {
        const existingSnap = await getDoc(userRef);
        if (existingSnap.exists()) {
          await updateDoc(userRef, {
            name: cleanName,
            phone: cleanPhone,
            email: cleanEmail,
            addresses,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(userRef, {
            uid: session.uid,
            name: cleanName,
            phone: cleanPhone,
            email: cleanEmail,
            role: session.isAdmin ? 'admin' : session.role === 'agent' ? 'agent' : 'customer',
            status: session.accountStatus || 'approved',
            courierId: session.courierId || '',
            addresses,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [
      customer.addresses,
      customer.email,
      session.accountStatus,
      session.courierId,
      session.displayName,
      session.email,
      session.isAdmin,
      session.role,
      session.uid,
    ]
  );

  const removeSavedAddress = useCallback(
    async (addrId: string) => {
      if (!session.uid) return;
      const path = `users/${session.uid}`;
      const nextAddresses = customer.addresses.filter((a) => a.id !== addrId);
      try {
        await updateDoc(doc(firestoreDb, 'users', session.uid), {
          addresses: nextAddresses,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [customer.addresses, session.uid]
  );

  // Place Order (Atomic Batch: /orders/{id} + /couriers/{cid} busy)
  const placeOrder = useCallback(
    async (payload: {
      name: string;
      phone: string;
      phoneHasWhatsApp?: boolean;
      whatsappPhone?: string;
      address: string;
      customerLocation?: GeoPoint | null;
      saveAddressLabel?: string;
      orderNote?: string;
      paymentMethod?: PaymentMethod;
      couponCode?: string;
      courierId: string;
    }) => {
      if (!storeSettings.acceptingOrders) {
        notify('تم إيقاف استقبال الطلبات مؤقتاً من قبل الإدارة', 'err');
        return { ok: false };
      }
      if (!session.uid) {
        notify('يرجى تسجيل الدخول لإتمام الطلب', 'err');
        return { ok: false };
      }
      if (!cartSummary.count) {
        notify('السلة فارغة', 'err');
        return { ok: false };
      }
      const cartProblem = validateCartForCheckout();
      if (cartProblem) {
        notify(cartProblem, 'err');
        return { ok: false };
      }

      const name = payload.name.trim().slice(0, 100);
      const phone = normDigits(payload.phone.replace(/[\s-]/g, ''));
      const phoneHasWhatsApp = payload.phoneHasWhatsApp !== false;
      const altWaPhone = payload.whatsappPhone
        ? normDigits(payload.whatsappPhone.replace(/[\s-]/g, ''))
        : '';
      const address = payload.address.trim().slice(0, 400);
      const errors: Record<string, string> = {};

      if (name.length < 3) errors.name = 'من فضلك أدخل اسماً صحيحاً (3 أحرف على الأقل).';
      if (!validEgyptianPhone(phone)) errors.phone = 'أدخل رقم موبايل مصري صحيح مثل 01012345678.';
      if (!phoneHasWhatsApp && altWaPhone && !validEgyptianPhone(altWaPhone)) {
        errors.whatsappPhone = 'رقم الواتساب البديل غير صحيح (01XXXXXXXXX).';
      }
      if (address.length < 8) errors.address = 'اكتب العنوان بالتفصيل (8 أحرف على الأقل).';

      const courier = couriers.find((c) => c.id === payload.courierId);
      if (!courier || courier.status !== 'available') {
        errors.courier = 'اختر مندوب دليفري متاحاً لإتمام الطلب.';
      }

      if (Object.keys(errors).length > 0 || !courier) {
        return { ok: false, errors };
      }

      let discount = 0;
      let appliedCode: string | undefined;
      if (payload.couponCode?.trim()) {
        const res = await verifyCouponCode(payload.couponCode, cartSummary.subtotal);
        if (!res.valid) {
          return { ok: false, errors: { coupon: res.message } };
        }
        discount = res.discount;
        appliedCode = res.coupon?.code;
      }

      const nowIso = new Date().toISOString();
      const items: OrderItem[] = [];
      for (const g of cartSummary.groups) {
        for (const item of g.lines) {
          const entry: OrderItem = {
            pid: item.product.id,
            name: item.product.name,
            icon: item.product.icon,
            basePrice: item.line.sizeLabel
              ? Math.max(0, Number(item.line.sizeDelta) || item.unitPrice)
              : item.product.price,
            unitPrice: item.unitPrice,
            qty: item.line.qty,
            shopId: g.shop.id,
            shopName: g.shop.name,
            extraLabels: item.line.extraLabels,
          };
          if (item.line.sizeLabel) entry.sizeLabel = item.line.sizeLabel;
          if (item.line.note) entry.note = item.line.note;
          items.push(entry);
        }
      }

      const orderId = uid('o_');
      const orderNo = `SM-${String(Date.now()).slice(-6)}`;
      const finalTotal = Math.max(0, cartSummary.subtotal - discount + cartSummary.delivery);
      const cleanNote = payload.orderNote?.trim().slice(0, 200);
      const paymentMethod: PaymentMethod =
        payload.paymentMethod === 'vodafone_cash' || payload.paymentMethod === 'instapay'
          ? payload.paymentMethod
          : 'cash';

      const firestoreOrderData: Record<string, unknown> = {
        no: orderNo,
        customerId: session.uid,
        customer: name,
        phone,
        phoneHasWhatsApp,
        address,
        paymentMethod,
        courierId: courier.id,
        courierUid: courier.uid || '',
        courierName: courier.name,
        courierVehicle: courier.vehicle,
        items,
        subtotal: cartSummary.subtotal,
        discount,
        delivery: cartSummary.delivery,
        total: finalTotal,
        status: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        times: [nowIso, null, null, null],
        reviewed: false,
      };
      if (!phoneHasWhatsApp && altWaPhone) firestoreOrderData.whatsappPhone = altWaPhone;
      if (
        payload.customerLocation &&
        Number.isFinite(payload.customerLocation.lat) &&
        Number.isFinite(payload.customerLocation.lng)
      ) {
        firestoreOrderData.customerLocation = {
          lat: Number(payload.customerLocation.lat.toFixed(6)),
          lng: Number(payload.customerLocation.lng.toFixed(6)),
        };
      }
      if (cleanNote) firestoreOrderData.orderNote = cleanNote;
      if (appliedCode) firestoreOrderData.couponCode = appliedCode;

      try {
        const batch = writeBatch(firestoreDb);
        batch.set(doc(firestoreDb, 'orders', orderId), firestoreOrderData);
        batch.update(doc(firestoreDb, 'couriers', courier.id), { status: 'busy' });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }

      await saveCustomerProfile(
        name,
        phone,
        payload.saveAddressLabel !== undefined
          ? {
              label: payload.saveAddressLabel,
              address,
              lat: payload.customerLocation?.lat,
              lng: payload.customerLocation?.lng,
            }
          : undefined
      );

      setCart([]);
      notify(`تم تأكيد الطلب ${orderNo} بنجاح`, 'ok');
      playSound('order', preferences.soundVolume, preferences.soundEnabled);

      const createdOrder: Order = {
        id: orderId,
        no: orderNo,
        customerId: session.uid,
        customer: name,
        phone,
        phoneHasWhatsApp,
        whatsappPhone: !phoneHasWhatsApp && altWaPhone ? altWaPhone : undefined,
        address,
        customerLocation:
          payload.customerLocation &&
          Number.isFinite(payload.customerLocation.lat) &&
          Number.isFinite(payload.customerLocation.lng)
            ? {
                lat: Number(payload.customerLocation.lat.toFixed(6)),
                lng: Number(payload.customerLocation.lng.toFixed(6)),
              }
            : undefined,
        orderNote: cleanNote,
        paymentMethod,
        courierId: courier.id,
        courierUid: courier.uid || '',
        courierName: courier.name,
        courierVehicle: courier.vehicle,
        items,
        subtotal: cartSummary.subtotal,
        discount,
        couponCode: appliedCode,
        delivery: cartSummary.delivery,
        total: finalTotal,
        status: 0,
        createdAt: nowIso,
        times: [nowIso, null, null, null],
        reviewed: false,
      };

      return { ok: true, order: createdOrder };
    },
    [
      cartSummary,
      couriers,
      notify,
      preferences.soundEnabled,
      preferences.soundVolume,
      saveCustomerProfile,
      session.uid,
      storeSettings.acceptingOrders,
      validateCartForCheckout,
      verifyCouponCode,
    ]
  );

  const cancelOrder = useCallback(
    async (orderId: string, reason = 'تم الإلغاء بناءً على طلب العميل') => {
      const order = orders.find((o) => o.id === orderId);
      if (!order) return false;
      if (order.status === 3 || order.status === -1) {
        notify('لا يمكن إلغاء هذا الطلب في مرحلته الحالية', 'err');
        return false;
      }
      if (!session.isAdmin && order.status !== 0) {
        notify('لا يمكن إلغاء الطلب بعد بدء التحضير', 'err');
        return false;
      }

      try {
        const batch = writeBatch(firestoreDb);
        batch.update(doc(firestoreDb, 'orders', orderId), {
          status: -1,
          cancelReason: reason.slice(0, 200),
          cancelledAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (session.isAdmin) {
          const stillBusy = orders.some(
            (o) =>
              o.id !== orderId &&
              o.courierId === order.courierId &&
              o.status >= 0 &&
              o.status < 3
          );
          if (!stillBusy) {
            batch.update(doc(firestoreDb, 'couriers', order.courierId), { status: 'available' });
          }
        }

        await batch.commit();
        notify(`تم إلغاء الطلب ${order.no}`, 'ok');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [notify, orders, session.isAdmin]
  );

  const reorderFromOrder = useCallback(
    (orderId: string) => {
      const order = orders.find((o) => o.id === orderId);
      if (!order) return;

      let addedCount = 0;
      let skippedCount = 0;

      setCart((prev) => {
        const next = [...prev];
        for (const item of order.items) {
          const prod = products.find((p) => p.id === item.pid);
          const shop = prod ? shops.find((s) => s.id === prod.shopId) : undefined;
          if (!prod || !prod.available || !shop || !shop.open) {
            skippedCount++;
            continue;
          }
          const matchedSize = hasProductSizes(prod)
            ? item.sizeLabel
              ? prod.sizes!.find((sz) => sz.label === item.sizeLabel)
              : undefined
            : undefined;
          if (hasProductSizes(prod) && !matchedSize) {
            skippedCount++;
            continue;
          }
          const matchedExtras = (item.extraLabels || [])
            .map((lbl) => prod.extras?.find((ex) => ex.label === lbl))
            .filter((x): x is ProductExtraOption => Boolean(x));

          const lineKey = buildCartLineKey(
            prod.id,
            matchedSize?.id,
            matchedExtras.map((e) => e.id),
            item.note || ''
          );

          const existing = next.find((l) => l.lineKey === lineKey);
          if (existing) {
            existing.qty = Math.min(99, existing.qty + item.qty);
          } else {
            next.push({
              lineKey,
              pid: prod.id,
              qty: item.qty,
              sizeId: matchedSize?.id,
              sizeLabel: matchedSize?.label,
              sizeDelta: matchedSize ? getSizePrice(matchedSize) : 0,
              extraIds: matchedExtras.map((e) => e.id),
              extraLabels: matchedExtras.map((e) => e.label),
              extrasTotal: matchedExtras.reduce((s, e) => s + e.price, 0),
              note: item.note,
            });
          }
          addedCount++;
        }
        return next;
      });

      if (addedCount > 0 && skippedCount === 0) {
        notify('تمت إعادة إضافة منتجات الطلب إلى السلة', 'ok');
      } else if (addedCount > 0 && skippedCount > 0) {
        notify(`أُضيفت ${addedCount} أصناف، وتُخطي ${skippedCount} غير متوفر أو مغلق`, 'default');
      } else {
        notify('جميع أصناف هذا الطلب غير متوفرة أو المحل مغلق حالياً', 'err');
      }
    },
    [notify, orders, products, shops]
  );

  const submitReview = useCallback(
    async (payload: {
      orderId: string;
      shopRating: number;
      courierRating: number;
      comment: string;
      deliveryTimeStatus?: DeliveryTimeStatus;
      delayDetails?: string;
      complaint?: string;
    }) => {
      const uidVal = session.uid;
      if (!uidVal) return false;
      const order = orders.find((o) => o.id === payload.orderId);
      if (!order || order.status !== 3 || order.reviewed) return false;

      const shopIds = Array.from(new Set(order.items.map((i) => i.shopId)));
      const shopRating = Math.min(5, Math.max(1, Math.round(payload.shopRating)));
      const courierRating = Math.min(5, Math.max(1, Math.round(payload.courierRating)));
      const cleanDelay = (payload.delayDetails || '').trim().slice(0, 200);
      const cleanComplaint = (payload.complaint || '').trim().slice(0, 300);

      try {
        const batch = writeBatch(firestoreDb);

        const reviewData: Record<string, unknown> = {
          orderId: order.id,
          orderNo: order.no,
          customerId: uidVal,
          customerName: order.customer,
          shopIds,
          courierId: order.courierId,
          shopRating,
          courierRating,
          comment: payload.comment.trim().slice(0, 300),
          createdAt: serverTimestamp(),
        };
        if (
          payload.deliveryTimeStatus === 'early' ||
          payload.deliveryTimeStatus === 'on_time' ||
          payload.deliveryTimeStatus === 'late'
        ) {
          reviewData.deliveryTimeStatus = payload.deliveryTimeStatus;
        }
        if (cleanDelay) {
          reviewData.delayDetails = cleanDelay;
        }
        if (cleanComplaint) {
          reviewData.complaint = cleanComplaint;
        }

        batch.set(doc(firestoreDb, 'reviews', order.id), reviewData);

        batch.update(doc(firestoreDb, 'orders', order.id), {
          reviewed: true,
          updatedAt: serverTimestamp(),
        });

        for (const sid of shopIds) {
          const shop = shops.find((s) => s.id === sid);
          if (shop) {
            batch.update(doc(firestoreDb, 'shops', sid), {
              ratingSum: (shop.ratingSum || 0) + shopRating,
              ratingCount: (shop.ratingCount || 0) + 1,
            });
          }
        }

        const courier = couriers.find((c) => c.id === order.courierId);
        if (courier) {
          batch.update(doc(firestoreDb, 'couriers', courier.id), {
            ratingSum: (courier.ratingSum || 0) + courierRating,
            ratingCount: (courier.ratingCount || 0) + 1,
          });
        }

        // Automatically escalate private review complaint as an open Support Ticket
        if (cleanComplaint) {
          const safePhone = validEgyptianPhone(normalizeEgyptPhone(order.phone || customer.phone || ''))
            ? normalizeEgyptPhone(order.phone || customer.phone || '')
            : '';
          const ticketId = uid('tk_');
          const ticketMessage =
            cleanComplaint.length >= 5 ? cleanComplaint : `شكوى بخصوص الطلب: ${cleanComplaint}`;
          batch.set(doc(firestoreDb, 'support_tickets', ticketId), {
            customerId: uidVal,
            customerName: (order.customer || customer.name || session.displayName || 'عميل').trim().slice(0, 100),
            customerPhone: safePhone,
            customerEmail: (customer.email || session.email || '').trim().toLowerCase().slice(0, 160),
            type: 'complaint',
            orderNo: (order.no || '').slice(0, 32),
            subject: `شكوى بخصوص الطلب ${order.no}`.slice(0, 120),
            message: ticketMessage.slice(0, 1000),
            status: 'open',
            adminReply: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        notify(
          cleanComplaint
            ? 'تم تسجيل تقييمك وإرسال الشكوى للإدارة بنجاح'
            : 'شكراً لك! تم تسجيل تقييمك بنجاح',
          'ok'
        );
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `reviews/${order.id}`);
      }
    },
    [couriers, customer.email, customer.name, customer.phone, notify, orders, session.displayName, session.email, session.uid, shops]
  );

  // Support Tickets (Complaints, Inquiries, Technical Support)
  const submitSupportTicket = useCallback(
    async (payload: {
      type: SupportTicketType;
      orderNo?: string;
      phone?: string;
      subject: string;
      message: string;
    }) => {
      const uidVal = session.uid;
      if (!uidVal) {
        return { ok: false, error: 'يجب تسجيل الدخول أولاً.' };
      }
      const cleanSubject = payload.subject.trim().slice(0, 120);
      const cleanMessage = payload.message.trim().slice(0, 1000);
      const rawPhone = (payload.phone || customer.phone || '').trim();
      const normPhone = rawPhone ? normalizeEgyptPhone(rawPhone) : '';

      if (cleanSubject.length < 2) {
        notify('اكتب موضوعاً واضحاً لا يقل عن حرفين', 'err');
        return { ok: false, error: 'اكتب موضوعاً واضحاً لا يقل عن حرفين.' };
      }
      if (cleanMessage.length < 5) {
        notify('اكتب تفاصيل الرسالة (5 أحرف على الأقل)', 'err');
        return { ok: false, error: 'اكتب تفاصيل الرسالة (5 أحرف على الأقل).' };
      }
      if (normPhone && !validEgyptianPhone(normPhone)) {
        notify('رقم الهاتف غير صحيح (01XXXXXXXXX)', 'err');
        return { ok: false, error: 'رقم الهاتف غير صحيح (01XXXXXXXXX).' };
      }

      const ticketId = uid('tk_');
      try {
        await setDoc(doc(firestoreDb, 'support_tickets', ticketId), {
          customerId: uidVal,
          customerName: (customer.name || session.displayName || 'عميل').trim().slice(0, 100),
          customerPhone: normPhone,
          customerEmail: (customer.email || session.email || '').trim().toLowerCase().slice(0, 160),
          type: payload.type,
          orderNo: (payload.orderNo || '').trim().slice(0, 32),
          subject: cleanSubject,
          message: cleanMessage,
          status: 'open',
          adminReply: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(
          payload.type === 'complaint'
            ? 'تم تسجيل الشكوى وإرسالها للإدارة بنجاح ✓'
            : payload.type === 'support'
              ? 'تم إرسال طلب الدعم الفني بنجاح ✓'
              : 'تم إرسال الاستعلام بنجاح ✓',
          'ok'
        );
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `support_tickets/${ticketId}`);
      }
    },
    [customer.email, customer.name, customer.phone, notify, session.displayName, session.email, session.uid]
  );

  const updateSupportTicket = useCallback(
    async (ticketId: string, patch: { status: SupportTicketStatus; adminReply: string }) => {
      if (!session.isAdmin) return false;
      const target = supportTickets.find((t) => t.id === ticketId);
      if (!target) return false;
      try {
        await updateDoc(doc(firestoreDb, 'support_tickets', ticketId), {
          status: patch.status,
          adminReply: patch.adminReply.trim().slice(0, 600),
          updatedAt: serverTimestamp(),
        });
        notify('تم تحديث حالة التذكرة وحفظ الرد ✓', 'ok');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `support_tickets/${ticketId}`);
      }
    },
    [notify, session.isAdmin, supportTickets]
  );

  const deleteSupportTicket = useCallback(
    async (ticketId: string) => {
      if (!session.isAdmin) return;
      try {
        await deleteDoc(doc(firestoreDb, 'support_tickets', ticketId));
        notify('تم حذف التذكرة');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `support_tickets/${ticketId}`);
      }
    },
    [notify, session.isAdmin]
  );

  // Customer Helper Robot Knowledge Base CRUD (Admin-only writes)
  const saveHelpArticle = useCallback(
    async (data: Omit<HelpArticle, 'id' | 'updatedAt'>, editId?: string) => {
      if (!session.isAdmin) return { ok: false, error: 'غير مصرح.' };
      const cleanQ = data.question.trim().slice(0, 160);
      const cleanA = data.answer.trim().slice(0, 1000);
      const cleanK = data.keywords.trim().slice(0, 300);

      if (cleanQ.length < 3) {
        notify('اكتب السؤال بشكل واضح (3 أحرف على الأقل)', 'err');
        return { ok: false, error: 'السؤال قصير جداً.' };
      }
      if (cleanA.length < 5) {
        notify('اكتب الإجابة بشكل واضح (5 أحرف على الأقل)', 'err');
        return { ok: false, error: 'الإجابة قصيرة جداً.' };
      }

      const docId = editId || uid('ha_');
      try {
        await setDoc(doc(firestoreDb, 'help_articles', docId), {
          question: cleanQ,
          answer: cleanA,
          keywords: cleanK,
          category: data.category,
          active: Boolean(data.active),
          updatedAt: serverTimestamp(),
        });
        notify(editId ? 'تم تحديث معلومة المساعد ✓' : 'تمت إضافة المعلومة لقاعدة بيانات الروبوت ✓', 'ok');
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `help_articles/${docId}`);
      }
    },
    [notify, session.isAdmin]
  );

  const deleteHelpArticle = useCallback(
    async (articleId: string) => {
      if (!session.isAdmin) return;
      try {
        await deleteDoc(doc(firestoreDb, 'help_articles', articleId));
        notify('تم حذف المعلومة من قاعدة المساعدة');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `help_articles/${articleId}`);
      }
    },
    [notify, session.isAdmin]
  );

  const seedDefaultHelpArticles = useCallback(async () => {
    if (!session.isAdmin) return;
    try {
      const batch = writeBatch(firestoreDb);
      DEFAULT_HELP_ARTICLES.forEach((article, idx) => {
        const ref = doc(firestoreDb, 'help_articles', `faq_${idx + 1}`);
        batch.set(ref, {
          question: article.question.slice(0, 160),
          answer: article.answer.slice(0, 1000),
          keywords: article.keywords.slice(0, 300),
          category: article.category,
          active: article.active,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      notify(`تمت إضافة ${DEFAULT_HELP_ARTICLES.length} معلومات أساسية لقاعدة بيانات الروبوت ✓`, 'ok');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'help_articles');
    }
  }, [notify, session.isAdmin]);

  // Customer / Courier Live GPS Location & Arrival Alert
  const updateOrderCustomerLocation = useCallback(
    async (orderId: string, loc: GeoPoint) => {
      const uidVal = session.uid;
      if (!uidVal) return false;
      const order = orders.find((o) => o.id === orderId);
      if (!order || order.status < 0 || order.status >= 3) return false;
      try {
        await updateDoc(doc(firestoreDb, 'orders', orderId), {
          customerLocation: {
            lat: Number(loc.lat.toFixed(6)),
            lng: Number(loc.lng.toFixed(6)),
          },
          updatedAt: serverTimestamp(),
        });
        notify('تم تحديث موقع التوصيل على الخريطة بنجاح ✓', 'ok');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [notify, orders, session.uid]
  );

  const updateCourierLocation = useCallback(
    async (orderId: string, lat: number, lng: number) => {
      const uidVal = session.uid;
      if (!uidVal) return false;
      const order = orders.find((o) => o.id === orderId);
      if (!order || order.status < 0 || order.status >= 3) return false;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
      try {
        await updateDoc(doc(firestoreDb, 'orders', orderId), {
          courierLocation: {
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
            updatedAt: new Date().toISOString(),
          },
          updatedAt: serverTimestamp(),
        });
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [orders, session.uid]
  );

  const markCourierArrivedAtDoor = useCallback(
    async (orderId: string) => {
      const uidVal = session.uid;
      if (!uidVal) return false;
      const order = orders.find((o) => o.id === orderId);
      if (!order || order.status < 0 || order.status >= 3) return false;
      try {
        await updateDoc(doc(firestoreDb, 'orders', orderId), {
          arrivedAtDoorAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(`تم إرسال تنبيه «المندوب أمام الباب» للطلب ${order.no} ✓`, 'ok');
        playSound('success', preferences.soundVolume, preferences.soundEnabled);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [notify, orders, preferences.soundEnabled, preferences.soundVolume, session.uid]
  );

  const sendOrderMessage = useCallback(
    async (orderId: string, text: string) => {
      const uidVal = session.uid;
      if (!uidVal) return false;
      const cleanText = text.trim().slice(0, 300);
      if (!cleanText) return false;
      const order = orders.find((o) => o.id === orderId);
      if (!order || order.status < 0 || order.status >= 3) {
        notify('لا يمكن إرسال رسالة بعد انتهاء أو إلغاء الطلب', 'err');
        return false;
      }

      const senderRole: 'customer' | 'courier' | 'admin' = session.isAdmin
        ? 'admin'
        : order.courierUid === uidVal
          ? 'courier'
          : 'customer';
      const senderName = (
        senderRole === 'courier'
          ? order.courierName || session.displayName || 'المندوب'
          : senderRole === 'admin'
            ? session.displayName || 'الإدارة'
            : customer.name || session.displayName || order.customer || 'العميل'
      ).slice(0, 100);

      const messageId = uid('msg_');
      const path = `orders/${orderId}/messages/${messageId}`;
      try {
        await setDoc(doc(firestoreDb, 'orders', orderId, 'messages', messageId), {
          orderId,
          senderUid: uidVal,
          senderName,
          senderRole,
          text: cleanText,
          createdAt: serverTimestamp(),
        });
        playSound('cart', preferences.soundVolume, preferences.soundEnabled);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
        return false;
      }
    },
    [
      customer.name,
      notify,
      orders,
      preferences.soundEnabled,
      preferences.soundVolume,
      session.displayName,
      session.isAdmin,
      session.uid,
    ]
  );

  // Courier & Admin Order Lifecycle
  const advanceOrderStatus = useCallback(
    async (orderId: string) => {
      const order = orders.find((o) => o.id === orderId);
      if (!order || order.status < 0 || order.status >= 3) return false;
      const nextStatus = (order.status + 1) as 0 | 1 | 2 | 3;
      const nowIso = new Date().toISOString();
      const times = [...order.times] as Order['times'];
      times[nextStatus] = nowIso;

      const stillBusy = orders.some(
        (o) =>
          o.id !== orderId &&
          o.courierId === order.courierId &&
          o.status >= 0 &&
          o.status < 3
      );

      try {
        const batch = writeBatch(firestoreDb);
        batch.update(doc(firestoreDb, 'orders', orderId), {
          status: nextStatus,
          times,
          updatedAt: serverTimestamp(),
        });

        if (nextStatus === 3 && !stillBusy) {
          const c = couriers.find((x) => x.id === order.courierId);
          if (c && (session.isAdmin || c.uid === session.uid)) {
            batch.update(doc(firestoreDb, 'couriers', order.courierId), { status: 'available' });
          }
        }

        await batch.commit();
        notify(
          nextStatus === 3
            ? `تم توصيل الطلب ${order.no} بنجاح ✓`
            : `${order.no}: ${STATUS_LABELS[nextStatus]}`,
          'ok'
        );
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [couriers, notify, orders, session.isAdmin, session.uid]
  );

  const reassignOrderCourier = useCallback(
    async (orderId: string, newCourierId: string) => {
      if (!session.isAdmin) return false;
      const order = orders.find((o) => o.id === orderId);
      const nextCourier = couriers.find((c) => c.id === newCourierId);
      if (!order || !nextCourier || order.status < 0 || order.status >= 3) return false;

      const oldCourierId = order.courierId;
      const oldStillBusy = orders.some(
        (o) =>
          o.id !== orderId &&
          o.courierId === oldCourierId &&
          o.status >= 0 &&
          o.status < 3
      );

      try {
        const batch = writeBatch(firestoreDb);
        batch.update(doc(firestoreDb, 'orders', orderId), {
          courierId: nextCourier.id,
          courierUid: nextCourier.uid || '',
          courierName: nextCourier.name,
          courierVehicle: nextCourier.vehicle,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(firestoreDb, 'couriers', nextCourier.id), { status: 'busy' });
        if (oldCourierId !== nextCourier.id && !oldStillBusy) {
          batch.update(doc(firestoreDb, 'couriers', oldCourierId), { status: 'available' });
        }
        await batch.commit();
        notify(`تم تعيين المندوب «${nextCourier.name}» للطلب ${order.no}`, 'ok');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [couriers, notify, orders, session.isAdmin]
  );

  const setCourierStatus = useCallback(
    async (courierId: string, status: CourierStatus) => {
      const hasActive = orders.some(
        (o) => o.courierId === courierId && o.status >= 0 && o.status < 3
      );
      if (status === 'available' && hasActive) {
        return {
          ok: false,
          message: 'لا يمكن تحويل المندوب إلى «متاح» ولديه طلبات جارية لم تُسلم بعد.',
        };
      }
      try {
        await updateDoc(doc(firestoreDb, 'couriers', courierId), { status });
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `couriers/${courierId}`);
      }
    },
    [orders]
  );

  // Admin Shop CRUD
  const saveShop = useCallback(
    async (
      data: Omit<Shop, 'id' | 'ratingSum' | 'ratingCount'>,
      editId?: string,
      items?: Array<{ id?: string } & Omit<Product, 'id' | 'shopId'>>,
      removedProductIds?: string[]
    ) => {
      if (!session.isAdmin) return;
      const targetId = editId || uid('s_');
      const existingShop = editId ? shops.find((s) => s.id === editId) : undefined;
      const shopPayload: Record<string, unknown> = {
        name: data.name.trim().slice(0, 100),
        cat: data.cat,
        desc: data.desc.trim().slice(0, 400),
        eta: Math.min(180, Math.max(5, Number(data.eta) || 30)),
        fee: Math.min(500, Math.max(0, Number(data.fee) || 0)),
        icon: (data.icon || '🏪').slice(0, 16),
        open: Boolean(data.open),
        ratingSum: existingShop?.ratingSum ?? 0,
        ratingCount: existingShop?.ratingCount ?? 0,
      };
      const rawImg = data.image?.trim() || '';
      const rawCover = data.coverImage?.trim() || '';
      if (rawImg.length > 350000) {
        notify('صورة المحل أكبر من الحد المسموح. يرجى إعادة رفعها عبر الزر المخصص.', 'err');
        return;
      }
      if (rawCover.length > 520000) {
        notify('صورة الغلاف أكبر من الحد المسموح. يرجى إعادة رفعها عبر الزر المخصص.', 'err');
        return;
      }
      const cleanImg = rawImg;
      const cleanCover = rawCover;
      if (cleanImg) shopPayload.image = cleanImg;
      if (cleanCover) shopPayload.coverImage = cleanCover;

      try {
        const batch = writeBatch(firestoreDb);
        batch.set(doc(firestoreDb, 'shops', targetId), shopPayload);

        if (removedProductIds?.length) {
          for (const remId of removedProductIds) {
            if (remId) {
              batch.delete(doc(firestoreDb, 'products', remId));
            }
          }
        }

        let savedItemsCount = 0;
        if (items?.length) {
          for (const item of items) {
            const cleanName = item.name.trim().slice(0, 120);
            if (!cleanName) continue;
            const prodId = item.id || uid('p_');
            const rawItemImg = (item.image || '').trim();
            if (rawItemImg.length > 520000) {
              notify(`صورة الصنف «${cleanName}» أكبر من الحد المسموح.`, 'err');
              return;
            }
            const normalizedSizes =
              item.sizes && item.sizes.length > 0
                ? item.sizes.slice(0, 10).map(normalizeSizeOption)
                : [];
            const effectivePrice =
              normalizedSizes.length > 0
                ? getMinSizePrice(normalizedSizes)
                : Math.min(100000, Math.max(0, Number(item.price) || 0));
            const prodPayload: Record<string, unknown> = {
              shopId: targetId,
              name: cleanName,
              price: effectivePrice,
              sub: (item.sub.trim() || 'عام').slice(0, 60),
              desc: item.desc.trim().slice(0, 400),
              icon: (item.icon || '🍔').slice(0, 16),
              image: rawItemImg,
              available: Boolean(item.available),
            };
            if (normalizedSizes.length > 0) {
              prodPayload.sizes = normalizedSizes;
            }
            if (item.extras && item.extras.length > 0) {
              prodPayload.extras = item.extras.slice(0, 15);
            }
            batch.set(doc(firestoreDb, 'products', prodId), prodPayload);
            savedItemsCount += 1;
          }
        }

        await batch.commit();
        if (editId) {
          notify('تم تعديل بيانات المحل والأصناف بنجاح', 'ok');
        } else if (savedItemsCount > 0) {
          notify(`تمت إضافة المحل و${savedItemsCount} صنف بنجاح`, 'ok');
        } else {
          notify('تمت إضافة المحل بنجاح', 'ok');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `shops/${targetId}`);
      }
    },
    [notify, session.isAdmin, shops]
  );

  const toggleShopOpen = useCallback(
    async (shopId: string) => {
      if (!session.isAdmin) return;
      const target = shops.find((s) => s.id === shopId);
      if (!target) return;
      try {
        await updateDoc(doc(firestoreDb, 'shops', shopId), { open: !target.open });
        notify(target.open ? 'تم إغلاق المحل' : 'تم فتح المحل');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `shops/${shopId}`);
      }
    },
    [notify, session.isAdmin, shops]
  );

  const deleteShop = useCallback(
    async (shopId: string) => {
      if (!session.isAdmin) return { ok: false, message: 'غير مصرح.' };
      const hasActive = orders.some(
        (o) => o.status >= 0 && o.status < 3 && o.items.some((i) => i.shopId === shopId)
      );
      if (hasActive) {
        return { ok: false, message: 'لا يمكن حذف المحل لوجود طلبات جارية تحتوي على منتجاته.' };
      }
      try {
        const batch = writeBatch(firestoreDb);
        for (const p of products.filter((pr) => pr.shopId === shopId)) {
          batch.delete(doc(firestoreDb, 'products', p.id));
        }
        batch.delete(doc(firestoreDb, 'shops', shopId));
        await batch.commit();
        notify('تم حذف المحل ومنتجاته');
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `shops/${shopId}`);
      }
    },
    [notify, orders, products, session.isAdmin]
  );

  // Admin Product CRUD
  const saveProduct = useCallback(
    async (data: Omit<Product, 'id'>, editId?: string) => {
      if (!session.isAdmin) return;
      const targetId = editId || uid('p_');
      const rawImg = data.image.trim();
      if (rawImg.length > 520000) {
        notify('صورة المنتج أكبر من الحد المسموح. يرجى إعادة رفعها عبر الزر المخصص.', 'err');
        return;
      }
      const normalizedSizes =
        data.sizes && data.sizes.length > 0
          ? data.sizes.slice(0, 10).map(normalizeSizeOption)
          : [];
      const effectivePrice =
        normalizedSizes.length > 0
          ? getMinSizePrice(normalizedSizes)
          : Math.min(100000, Math.max(0, Number(data.price) || 0));
      const payload: Record<string, unknown> = {
        shopId: data.shopId,
        name: data.name.trim().slice(0, 120),
        price: effectivePrice,
        sub: (data.sub.trim() || 'عام').slice(0, 60),
        desc: data.desc.trim().slice(0, 400),
        icon: data.icon || '🍔',
        image: rawImg,
        available: Boolean(data.available),
      };
      if (normalizedSizes.length > 0) {
        payload.sizes = normalizedSizes;
      }
      if (data.extras && data.extras.length > 0) {
        payload.extras = data.extras.slice(0, 15);
      }

      try {
        await setDoc(doc(firestoreDb, 'products', targetId), payload);
        notify(editId ? 'تم تعديل المنتج' : 'تمت إضافة المنتج', 'ok');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${targetId}`);
      }
    },
    [notify, session.isAdmin]
  );

  const updateProductPrice = useCallback(
    async (productId: string, price: number) => {
      if (!session.isAdmin || !(price >= 0)) return false;
      try {
        await updateDoc(doc(firestoreDb, 'products', productId), { price });
        notify('تم تحديث السعر', 'ok');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
      }
    },
    [notify, session.isAdmin]
  );

  const toggleProductAvailable = useCallback(
    async (productId: string) => {
      if (!session.isAdmin) return;
      const target = products.find((p) => p.id === productId);
      if (!target) return;
      try {
        await updateDoc(doc(firestoreDb, 'products', productId), { available: !target.available });
        notify(target.available ? 'المنتج غير متوفر الآن' : 'المنتج متوفر الآن');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
      }
    },
    [notify, products, session.isAdmin]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!session.isAdmin) return;
      try {
        await deleteDoc(doc(firestoreDb, 'products', productId));
        notify('تم حذف المنتج');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
      }
    },
    [notify, session.isAdmin]
  );

  // Admin Courier CRUD + Private PII Contact + Invite + Optional Direct UID Link
  const saveCourier = useCallback(
    async (
      data: {
        name: string;
        phone: string;
        email?: string;
        vehicle: Courier['vehicle'];
        status: CourierStatus;
        uid?: string;
      },
      editId?: string
    ) => {
      if (!session.isAdmin) return { ok: false, error: 'غير مصرح.' };
      const phone = normDigits(data.phone.replace(/[\s-]/g, ''));
      const cleanName = data.name.trim().slice(0, 100);
      const cleanEmail = (data.email || '').trim().toLowerCase().slice(0, 160);

      if (cleanName.length < 3) {
        return { ok: false, error: 'أدخل اسماً صحيحاً (3 أحرف على الأقل).' };
      }
      if (!validEgyptianPhone(phone)) {
        return { ok: false, error: 'أدخل رقم موبايل مصري صحيح مثل 01012345678.' };
      }
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: 'صيغة البريد الإلكتروني غير صحيحة.' };
      }

      const duplicatePhone = couriers.find((c) => c.phone === phone && c.id !== editId);
      if (duplicatePhone) {
        return { ok: false, error: 'رقم الهاتف مسجل لمندوب آخر بالفعل.' };
      }

      const targetId = editId || uid('c_');
      const existing = editId ? couriers.find((c) => c.id === editId) : undefined;
      const oldEmail = existing?.email?.toLowerCase() || '';
      const oldUid = existing?.uid || '';
      const nextUid = data.uid !== undefined ? data.uid.trim() : oldUid;

      try {
        const batch = writeBatch(firestoreDb);

        batch.set(doc(firestoreDb, 'couriers', targetId), {
          name: cleanName,
          vehicle: data.vehicle,
          status: data.status,
          uid: nextUid,
          ratingSum: existing?.ratingSum ?? 0,
          ratingCount: existing?.ratingCount ?? 0,
        });

        batch.set(doc(firestoreDb, 'couriers', targetId, 'private', 'contact'), {
          phone,
          email: cleanEmail,
        });

        if (oldEmail && oldEmail !== cleanEmail) {
          batch.delete(doc(firestoreDb, 'courierInvites', oldEmail));
        }
        if (cleanEmail) {
          batch.set(doc(firestoreDb, 'courierInvites', cleanEmail), {
            email: cleanEmail,
            courierId: targetId,
          });
        }

        // Unlink previous user if Admin switched or cleared the linked account
        if (oldUid && oldUid !== nextUid) {
          const [oldUserSnap, oldAppSnap] = await Promise.all([
            getDoc(doc(firestoreDb, 'users', oldUid)),
            getDoc(doc(firestoreDb, 'agent_applications', oldUid)),
          ]);
          if (oldUserSnap.exists()) {
            const oldUser = oldUserSnap.data() as { courierId?: string; role?: string };
            if (oldUser.courierId === targetId) {
              batch.update(doc(firestoreDb, 'users', oldUid), {
                courierId: '',
                ...(oldUser.role === 'agent' ? { status: 'rejected' } : {}),
                updatedAt: serverTimestamp(),
              });
            }
          }
          if (oldAppSnap.exists()) {
            const oldApp = oldAppSnap.data() as { courierId?: string };
            if (oldApp.courierId === targetId) {
              batch.update(doc(firestoreDb, 'agent_applications', oldUid), {
                courierId: '',
                status: 'rejected',
                updatedAt: serverTimestamp(),
              });
            }
          }
        }

        // Link the selected user account directly (works for Email/Password, Phone, and Google accounts)
        if (nextUid) {
          const [nextUserSnap, nextAppSnap] = await Promise.all([
            getDoc(doc(firestoreDb, 'users', nextUid)),
            getDoc(doc(firestoreDb, 'agent_applications', nextUid)),
          ]);
          if (nextUserSnap.exists()) {
            const nextUser = nextUserSnap.data() as { role?: string };
            if (nextUser.role !== 'admin') {
              batch.update(doc(firestoreDb, 'users', nextUid), {
                role: 'agent',
                status: 'approved',
                courierId: targetId,
                updatedAt: serverTimestamp(),
              });
            }
          }
          if (nextAppSnap.exists()) {
            batch.update(doc(firestoreDb, 'agent_applications', nextUid), {
              status: 'approved',
              courierId: targetId,
              updatedAt: serverTimestamp(),
            });
          }
        }

        // Sync any existing orders assigned to this courier so their courierUid matches
        const ordersToSync = orders.filter(
          (o) =>
            o.courierId === targetId &&
            (o.courierUid !== nextUid ||
              o.courierName !== cleanName ||
              o.courierVehicle !== data.vehicle)
        );
        for (const o of ordersToSync.slice(0, 200)) {
          batch.update(doc(firestoreDb, 'orders', o.id), {
            courierUid: nextUid,
            courierName: cleanName,
            courierVehicle: data.vehicle,
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        setPrivateCourierContacts((prev) => ({
          ...prev,
          [targetId]: { phone, email: cleanEmail },
        }));
        notify(
          editId
            ? ordersToSync.length > 0
              ? `تم تعديل بيانات المندوب ومزامنة ${ordersToSync.length} طلب`
              : 'تم تعديل بيانات المندوب'
            : 'تمت إضافة المندوب',
          'ok'
        );
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `couriers/${targetId}`);
      }
    },
    [couriers, notify, orders, session.isAdmin]
  );

  const syncCourierOrders = useCallback(
    async (courierId: string) => {
      if (!session.isAdmin) return { ok: false, count: 0, error: 'غير مصرح.' };
      const target = couriers.find((c) => c.id === courierId);
      if (!target) return { ok: false, count: 0, error: 'لم يتم العثور على المندوب.' };
      if (!target.uid) {
        return {
          ok: false,
          count: 0,
          error: 'اربط حساب المندوب أولاً (دخول Google أو من نموذج تعديل المندوب).',
        };
      }
      const mismatched = orders.filter(
        (o) => o.courierId === target.id && o.courierUid !== target.uid
      );
      if (mismatched.length === 0) {
        notify('جميع طلبات المندوب متزامنة بالفعل ✓', 'ok');
        return { ok: true, count: 0 };
      }
      try {
        const batch = writeBatch(firestoreDb);
        for (const o of mismatched.slice(0, 300)) {
          batch.update(doc(firestoreDb, 'orders', o.id), {
            courierUid: target.uid,
            courierName: target.name,
            courierVehicle: target.vehicle,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        notify(`تمت مزامنة ${mismatched.length} طلب لحساب المندوب «${target.name}» ✓`, 'ok');
        return { ok: true, count: mismatched.length };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'orders');
      }
    },
    [couriers, notify, orders, session.isAdmin]
  );

  const deleteCourier = useCallback(
    async (courierId: string) => {
      if (!session.isAdmin) return { ok: false, message: 'غير مصرح.' };
      const hasActive = orders.some(
        (o) => o.courierId === courierId && o.status >= 0 && o.status < 3
      );
      if (hasActive) {
        return {
          ok: false,
          message: 'لا يمكن حذف المندوب لأن لديه طلبات جارية. أعد تعيين الطلبات لمندوب آخر أولاً.',
        };
      }
      const existing = couriers.find((c) => c.id === courierId);
      try {
        const batch = writeBatch(firestoreDb);
        if (existing?.email) {
          batch.delete(doc(firestoreDb, 'courierInvites', existing.email.toLowerCase()));
        }
        if (existing?.uid) {
          const [linkedUserSnap, linkedAppSnap] = await Promise.all([
            getDoc(doc(firestoreDb, 'users', existing.uid)),
            getDoc(doc(firestoreDb, 'agent_applications', existing.uid)),
          ]);
          if (linkedUserSnap.exists()) {
            const uData = linkedUserSnap.data() as { courierId?: string; role?: string };
            if (uData.courierId === courierId) {
              batch.update(doc(firestoreDb, 'users', existing.uid), {
                courierId: '',
                ...(uData.role === 'agent' ? { status: 'rejected' } : {}),
                updatedAt: serverTimestamp(),
              });
            }
          }
          if (linkedAppSnap.exists()) {
            const aData = linkedAppSnap.data() as { courierId?: string };
            if (aData.courierId === courierId) {
              batch.update(doc(firestoreDb, 'agent_applications', existing.uid), {
                courierId: '',
                status: 'rejected',
                reviewNote: 'تم حذف ملف المندوب من لوحة الإدارة',
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
        batch.delete(doc(firestoreDb, 'couriers', courierId, 'private', 'contact'));
        batch.delete(doc(firestoreDb, 'couriers', courierId));
        await batch.commit();
        setPrivateCourierContacts((prev) => {
          if (!(courierId in prev)) return prev;
          const next = { ...prev };
          delete next[courierId];
          return next;
        });
        notify('تم حذف المندوب');
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `couriers/${courierId}`);
      }
    },
    [couriers, notify, orders, session.isAdmin]
  );

  // Admin Coupons
  const saveCoupon = useCallback(
    async (data: Omit<Coupon, 'id'>, editId?: string) => {
      if (!session.isAdmin) return { ok: false, error: 'غير مصرح.' };
      const code = data.code.trim().toUpperCase();
      if (!/^[A-Z0-9_-]{3,20}$/.test(code)) {
        return { ok: false, error: 'الكود يجب أن يتكون من 3–20 حرفاً أو رقماً باللغة الإنجليزية.' };
      }
      if (!(data.value > 0)) {
        return { ok: false, error: 'قيمة الخصم يجب أن تكون أكبر من صفر.' };
      }
      if (data.type === 'percent' && data.value > 90) {
        return { ok: false, error: 'الخصم بالنسبة المئوية لا يتجاوز 90%.' };
      }
      const duplicate = coupons.find((c) => c.code.toUpperCase() === code && c.id !== editId);
      if (duplicate) {
        return { ok: false, error: 'هذا الكود موجود بالفعل.' };
      }

      try {
        const batch = writeBatch(firestoreDb);
        if (editId && editId !== code) {
          batch.delete(doc(firestoreDb, 'coupons', editId));
        }
        batch.set(doc(firestoreDb, 'coupons', code), {
          code,
          type: data.type,
          value: Number(data.value),
          minSubtotal: Math.max(0, Number(data.minSubtotal) || 0),
          active: Boolean(data.active),
        });
        await batch.commit();
        notify(editId ? 'تم تعديل الكوبون' : 'تمت إضافة كوبون الخصم', 'ok');
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `coupons/${code}`);
      }
    },
    [coupons, notify, session.isAdmin]
  );

  const toggleCouponActive = useCallback(
    async (couponId: string) => {
      if (!session.isAdmin) return;
      const target = coupons.find((c) => c.id === couponId);
      if (!target) return;
      try {
        await updateDoc(doc(firestoreDb, 'coupons', couponId), { active: !target.active });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `coupons/${couponId}`);
      }
    },
    [coupons, session.isAdmin]
  );

  const deleteCoupon = useCallback(
    async (couponId: string) => {
      if (!session.isAdmin) return;
      try {
        await deleteDoc(doc(firestoreDb, 'coupons', couponId));
        notify('تم حذف الكوبون');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `coupons/${couponId}`);
      }
    },
    [notify, session.isAdmin]
  );

  const clearOrderHistory = useCallback(async () => {
    if (!session.isOwner) {
      notify('هذه الصلاحية محصورة بالمالك الرئيسي فقط', 'err');
      return;
    }
    try {
      const batch = writeBatch(firestoreDb);
      for (const o of orders) {
        batch.delete(doc(firestoreDb, 'orders', o.id));
      }
      for (const c of couriers) {
        if (c.status !== 'available') {
          batch.update(doc(firestoreDb, 'couriers', c.id), { status: 'available' });
        }
      }
      await batch.commit();
      notify('تم حذف سجل الطلبات');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'orders');
    }
  }, [couriers, notify, orders, session.isOwner]);

  // Explicit Owner-only one-time catalog seeding (never runs automatically on mount)
  const seedInitialCatalog = useCallback(async () => {
    if (!session.isOwner || !session.uid) return;
    const seed = createSeedDatabase();

    try {
      const sentinelSnap = await getDoc(doc(firestoreDb, 'meta', 'seed'));
      if (sentinelSnap.exists() && shops.length > 0) {
        notify('تمت تهيئة الكتالوج الافتراضي مسبقاً', 'default');
        setHasSeeded(true);
        return;
      }

      // Batch 1: Shops + Couriers + Private Contacts + Coupons
      const batch1 = writeBatch(firestoreDb);
      for (const s of seed.shops) {
        batch1.set(doc(firestoreDb, 'shops', s.id), {
          name: s.name,
          cat: s.cat,
          desc: s.desc,
          eta: s.eta,
          fee: s.fee,
          icon: s.icon,
          open: s.open,
          ratingSum: s.ratingSum,
          ratingCount: s.ratingCount,
        });
      }
      for (const b of seed.courierBundles) {
        batch1.set(doc(firestoreDb, 'couriers', b.courier.id), {
          name: b.courier.name,
          vehicle: b.courier.vehicle,
          status: b.courier.status,
          uid: '',
          ratingSum: b.courier.ratingSum,
          ratingCount: b.courier.ratingCount,
        });
        batch1.set(doc(firestoreDb, 'couriers', b.courier.id, 'private', 'contact'), {
          phone: b.privateContact.phone,
          email: b.privateContact.email,
        });
      }
      for (const cp of seed.coupons) {
        batch1.set(doc(firestoreDb, 'coupons', cp.code), {
          code: cp.code,
          type: cp.type,
          value: cp.value,
          minSubtotal: cp.minSubtotal,
          active: cp.active,
        });
      }
      await batch1.commit();

      // Batch 2: Products + Seed Sentinel
      const batch2 = writeBatch(firestoreDb);
      for (const p of seed.products) {
        const prodDoc: Record<string, unknown> = {
          shopId: p.shopId,
          name: p.name,
          price: p.price,
          sub: p.sub,
          desc: p.desc,
          icon: p.icon,
          image: p.image,
          available: p.available,
        };
        if (p.sizes && p.sizes.length > 0) prodDoc.sizes = p.sizes;
        if (p.extras && p.extras.length > 0) prodDoc.extras = p.extras;
        batch2.set(doc(firestoreDb, 'products', p.id), prodDoc);
      }
      batch2.set(doc(firestoreDb, 'meta', 'seed'), {
        seededAt: serverTimestamp(),
        seededBy: session.uid,
      });
      await batch2.commit();

      setHasSeeded(true);
      notify('تمت تهيئة المتاجر والمنتجات الافتراضية في قاعدة البيانات السحابية بنجاح', 'ok');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'meta/seed');
    }
  }, [notify, session.isOwner, session.uid, shops.length]);

  // Owner-only Global Store Settings
  const saveStoreSettings = useCallback(
    async (data: Omit<StoreSettings, 'updatedAt'>) => {
      if (!session.isOwner) return { ok: false, error: 'غير مصرح.' };
      const cleanName = data.storeName.trim().slice(0, 80);
      if (cleanName.length < 2) {
        return { ok: false, error: 'اسم المنصة يجب أن يكون حرفين على الأقل.' };
      }
      const rawPhone = normDigits((data.supportPhone || '').replace(/[\s-]/g, ''));
      if (rawPhone && !validEgyptianPhone(rawPhone)) {
        return { ok: false, error: 'أدخل رقم دعم فني مصري صحيح أو اتركه فارغاً.' };
      }
      const threshold = Math.min(10000, Math.max(0, Number(data.freeDeliveryFrom) || 0));

      try {
        await setDoc(doc(firestoreDb, 'settings', 'store'), {
          storeName: cleanName,
          tagline: data.tagline.trim().slice(0, 180),
          announcement: data.announcement.trim().slice(0, 200),
          supportPhone: rawPhone,
          freeDeliveryFrom: threshold,
          acceptingOrders: Boolean(data.acceptingOrders),
          updatedAt: serverTimestamp(),
        });
        notify('تم حفظ الإعدادات العامة للمنصة بنجاح', 'ok');
        playSound('success', preferences.soundVolume, preferences.soundEnabled);
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'settings/store');
      }
    },
    [notify, preferences.soundEnabled, preferences.soundVolume, session.isOwner]
  );

  // Owner-only Staff Invites & Revocation
  const saveStaffInvite = useCallback(
    async (data: { email: string; name: string }) => {
      if (!session.isOwner || !session.email) return { ok: false, error: 'غير مصرح.' };
      const email = data.email.trim().toLowerCase().slice(0, 160);
      const name = data.name.trim().slice(0, 100);
      if (name.length < 2) {
        return { ok: false, error: 'أدخل اسم الموظف (حرفين على الأقل).' };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, error: 'أدخل بريد Google إلكتروني صحيح.' };
      }
      if (email === BOOTSTRAP_ADMIN_EMAIL) {
        return { ok: false, error: 'هذا البريد هو المالك الرئيسي للمنصة بالفعل.' };
      }

      const existing = staffInvites.find((s) => s.email.toLowerCase() === email);
      try {
        if (existing) {
          await updateDoc(doc(firestoreDb, 'staffInvites', email), {
            name,
            active: true,
          });
          notify(`تم تحديث صلاحية «${name}»`, 'ok');
        } else {
          await setDoc(doc(firestoreDb, 'staffInvites', email), {
            email,
            name,
            role: 'manager',
            active: true,
            addedBy: session.email.toLowerCase(),
            createdAt: serverTimestamp(),
          });
          notify(`تمت إضافة «${name}» لفريق الإدارة بنجاح`, 'ok');
        }
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `staffInvites/${email}`);
      }
    },
    [notify, session.email, session.isOwner, staffInvites]
  );

  const toggleStaffActive = useCallback(
    async (email: string) => {
      if (!session.isOwner) return;
      const target = staffInvites.find((s) => s.email === email);
      if (!target) return;
      try {
        await updateDoc(doc(firestoreDb, 'staffInvites', email), {
          active: !target.active,
        });
        notify(
          target.active
            ? `تم إيقاف صلاحية ${target.name} فوراً`
            : `تم تفعيل صلاحية ${target.name}`,
          target.active ? 'default' : 'ok'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `staffInvites/${email}`);
      }
    },
    [notify, session.isOwner, staffInvites]
  );

  const removeStaffMember = useCallback(
    async (email: string) => {
      if (!session.isOwner) return;
      try {
        const batch = writeBatch(firestoreDb);
        batch.delete(doc(firestoreDb, 'staffInvites', email));
        const linkedAdmin = adminMembers.find((a) => a.email.toLowerCase() === email.toLowerCase());
        if (linkedAdmin) {
          batch.delete(doc(firestoreDb, 'admins', linkedAdmin.uid));
        }
        await batch.commit();
        notify('تم سحب صلاحية الموظف وحذفه من الفريق');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `staffInvites/${email}`);
      }
    },
    [adminMembers, notify, session.isOwner]
  );

  // Admin Agent Application Approval / Rejection
  const approveAgentApplication = useCallback(
    async (appUid: string, reviewNote?: string) => {
      if (!session.isAdmin) return { ok: false, error: 'غير مصرح.' };
      const target = agentApplications.find((a) => a.uid === appUid);
      if (!target) return { ok: false, error: 'لم يتم العثور على طلب المندوب.' };
      if (target.status === 'approved' && target.courierId) {
        return { ok: true };
      }

      const cId = target.courierId || uid('c_');
      const cleanName = target.name.trim().slice(0, 100);
      const cleanPhone = normalizeEgyptPhone(target.phone);
      const cleanEmail = (target.email || '').trim().toLowerCase().slice(0, 160);

      if (cleanName.length < 2) {
        const msg = 'اسم المندوب قصير جداً ولا يمكن تفعيله.';
        notify(msg, 'err');
        return { ok: false, error: msg };
      }
      if (!validEgyptianPhone(cleanPhone)) {
        const msg = 'رقم موبايل المندوب غير صحيح ولا يمكن تفعيل الحساب.';
        notify(msg, 'err');
        return { ok: false, error: msg };
      }

      try {
        const userSnap = await getDoc(doc(firestoreDb, 'users', appUid));
        const batch = writeBatch(firestoreDb);

        batch.set(doc(firestoreDb, 'couriers', cId), {
          name: target.name.trim().slice(0, 100),
          vehicle: target.vehicle,
          status: 'available',
          uid: appUid,
          ratingSum: 0,
          ratingCount: 0,
        });
        batch.set(doc(firestoreDb, 'couriers', cId, 'private', 'contact'), {
          phone: cleanPhone,
          email: cleanEmail,
        });
        batch.update(doc(firestoreDb, 'agent_applications', appUid), {
          status: 'approved',
          courierId: cId,
          reviewNote: (reviewNote || 'تم قبول الطلب وتفعيل حساب المندوب').trim().slice(0, 300),
          updatedAt: serverTimestamp(),
        });
        if (userSnap.exists()) {
          batch.update(doc(firestoreDb, 'users', appUid), {
            role: 'agent',
            status: 'approved',
            courierId: cId,
            updatedAt: serverTimestamp(),
          });
        }
        // Sync any pre-assigned orders for this courierId to the approved agent's UID
        const ordersToSync = orders.filter((o) => o.courierId === cId && o.courierUid !== appUid);
        for (const o of ordersToSync.slice(0, 200)) {
          batch.update(doc(firestoreDb, 'orders', o.id), {
            courierUid: appUid,
            courierName: cleanName,
            courierVehicle: target.vehicle,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        setPrivateCourierContacts((prev) => ({
          ...prev,
          [cId]: { phone: cleanPhone, email: cleanEmail },
        }));
        notify(`تم قبول وتفعيل المندوب «${target.name}» بنجاح ✓`, 'ok');
        playSound('success', preferences.soundVolume, preferences.soundEnabled);
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `agent_applications/${appUid}`);
      }
    },
    [
      agentApplications,
      notify,
      orders,
      preferences.soundEnabled,
      preferences.soundVolume,
      session.isAdmin,
    ]
  );

  const rejectAgentApplication = useCallback(
    async (appUid: string, reviewNote?: string) => {
      if (!session.isAdmin) return { ok: false, error: 'غير مصرح.' };
      const target = agentApplications.find((a) => a.uid === appUid);
      if (!target) return { ok: false, error: 'لم يتم العثور على طلب المندوب.' };

      try {
        const userSnap = await getDoc(doc(firestoreDb, 'users', appUid));
        const batch = writeBatch(firestoreDb);

        batch.update(doc(firestoreDb, 'agent_applications', appUid), {
          status: 'rejected',
          courierId: '',
          reviewNote: (reviewNote || 'نعتذر، لم يتم قبول الطلب في الوقت الحالي').trim().slice(0, 300),
          updatedAt: serverTimestamp(),
        });
        if (userSnap.exists()) {
          batch.update(doc(firestoreDb, 'users', appUid), {
            role: 'agent',
            status: 'rejected',
            courierId: '',
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        notify(`تم رفض طلب «${target.name}»`);
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `agent_applications/${appUid}`);
      }
    },
    [agentApplications, notify, session.isAdmin]
  );

  return (
    <MarketContext.Provider
      value={{
        db: marketDb,
        catalogLoaded,
        hasSeeded,
        storeSettings,
        preferences,
        resolvedTheme,
        staffInvites,
        adminMembers,
        ownerEmail: BOOTSTRAP_ADMIN_EMAIL,
        cart,
        cartSummary,
        customer,
        session,
        myAgentApplication,
        agentApplications,
        registeredCustomers,
        toasts,
        notifications,
        unreadNotificationsCount,
        markNotificationsRead,
        clearNotifications,
        confirmState,
        notify,
        askConfirm,
        closeConfirm,
        favoriteShopIds,
        favoriteProductIds,
        toggleFavoriteShop,
        toggleFavoriteProduct,
        isFavoriteShop,
        isFavoriteProduct,
        updatePreferences,
        toggleDarkMode,
        resetPreferences,
        testNotificationSound,
        shareApp,
        getShop,
        getProduct,
        getCourier,
        getOrder,
        shopProducts,
        productTotalInCart,
        validateCartForCheckout,
        verifyCouponCode,
        addToCart,
        changeCartQty,
        removeCartLine,
        clearCart,
        signInWithCredentials,
        registerCustomer,
        completeCustomerPhone,
        registerAgentApplication,
        resubmitAgentApplication,
        signInWithGoogle,
        signInWithFacebook,
        signOutUser,
        approveAgentApplication,
        rejectAgentApplication,
        saveCustomerProfile,
        removeSavedAddress,
        placeOrder,
        updateOrderCustomerLocation,
        updateCourierLocation,
        markCourierArrivedAtDoor,
        sendOrderMessage,
        cancelOrder,
        reorderFromOrder,
        submitReview,
        submitSupportTicket,
        updateSupportTicket,
        deleteSupportTicket,
        saveHelpArticle,
        deleteHelpArticle,
        seedDefaultHelpArticles,
        advanceOrderStatus,
        reassignOrderCourier,
        setCourierStatus,
        saveShop,
        toggleShopOpen,
        deleteShop,
        saveProduct,
        updateProductPrice,
        toggleProductAvailable,
        deleteProduct,
        saveCourier,
        syncCourierOrders,
        deleteCourier,
        saveCoupon,
        toggleCouponActive,
        deleteCoupon,
        clearOrderHistory,
        seedInitialCatalog,
        saveStoreSettings,
        saveStaffInvite,
        toggleStaffActive,
        removeStaffMember,
      }}
    >
      {children}
    </MarketContext.Provider>
  );
}

export function useMarket(): MarketContextValue {
  const ctx = useContext(MarketContext);
  if (!ctx) {
    throw new Error('useMarket must be used inside MarketProvider');
  }
  return ctx;
}

export function isValidCategoryId(v: string): v is CategoryId {
  return v === 'food' || v === 'snacks' || v === 'grocery' || v === 'sweets';
}
