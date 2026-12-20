import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Crown,
  Database,
  Download,
  FileSpreadsheet,
  Headphones,
  Image as ImageIcon,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Phone,
  Plus,
  Search,
  Settings,
  Share2,
  ShieldAlert,
  Star,
  Store,
  Tag,
  Trash2,
  Truck,
  Upload,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { AdminSupportTab } from './AdminSupportTab';
import { CustomerDataProcessorModal } from './CustomerDataProcessorModal';
import { buildLiveCustomerExportRows } from '../utils/customerDataEngine';
import { PAYMENT_METHOD_LABELS, PaymentMethodBadge } from './PaymentLogos';
import { CATEGORIES, categoryById, PRODUCT_ICONS } from '../data/seed';
import type {
  CategoryId,
  Coupon,
  Courier,
  CourierStatus,
  DeliveryTimeStatus,
  Product,
  ProductExtraOption,
  ProductSizeOption,
  Shop,
  VehicleType,
} from '../types/market';
import {
  compressImageFile,
  COURIER_STATUS_LABELS,
  exportCustomersToCsv,
  exportCustomersToExcel,
  exportOrdersToCsv,
  exportOrdersToExcel,
  fmtCurrency,
  fmtDate,
  STATUS_LABELS,
  uid,
  VEHICLES,
} from '../utils/format';
import {
  getMinSizePrice,
  getSizePrice,
  hasProductSizes,
  normalizeSizeOption,
} from '../utils/pricing';
import { SafeImage } from './ToastAndConfirm';

type AdminTab =
  | 'analytics'
  | 'orders'
  | 'customers'
  | 'agents'
  | 'support'
  | 'shops'
  | 'products'
  | 'couriers'
  | 'staff'
  | 'settings';

export function AdminView({ onTrackOrder }: { onTrackOrder: (orderId: string) => void }) {
  const {
    db,
    hasSeeded,
    session,
    storeSettings,
    preferences,
    staffInvites,
    adminMembers,
    agentApplications,
    registeredCustomers,
    ownerEmail,
    signInWithGoogle,
    signOutUser,
    notify,
    askConfirm,
    shareApp,
    getShop,
    shopProducts,
    advanceOrderStatus,
    reassignOrderCourier,
    cancelOrder,
    saveShop,
    toggleShopOpen,
    deleteShop,
    saveProduct,
    updateProductPrice,
    toggleProductAvailable,
    deleteProduct,
    saveCourier,
    syncCourierOrders,
    setCourierStatus,
    deleteCourier,
    saveCoupon,
    toggleCouponActive,
    deleteCoupon,
    approveAgentApplication,
    rejectAgentApplication,
    clearOrderHistory,
    seedInitialCatalog,
    saveStoreSettings,
    saveStaffInvite,
    toggleStaffActive,
    removeStaffMember,
  } = useMarket();

  const [authBusy, setAuthBusy] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [tab, setTab] = useState<AdminTab>('analytics');
  const [agentAppFilter, setAgentAppFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [agentReviewBusyId, setAgentReviewBusyId] = useState<string | null>(null);

  // Orders & Customers filters
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'active' | 'done' | 'cancelled'>('all');
  const [custSearch, setCustSearch] = useState('');
  const [custRoleFilter, setCustRoleFilter] = useState<'customer' | 'agent' | 'all'>('customer');
  const [dataProcessorOpen, setDataProcessorOpen] = useState(false);

  // Shop form state
  interface ShopItemDraft {
    draftKey: string;
    id?: string;
    name: string;
    price: string;
    sub: string;
    desc: string;
    icon: string;
    image: string;
    available: boolean;
    sizes: ProductSizeOption[];
    extras: ProductExtraOption[];
    showOptions?: boolean;
  }
  const createBlankShopItem = (): ShopItemDraft => ({
    draftKey: uid('si_'),
    name: '',
    price: '',
    sub: '',
    desc: '',
    icon: '🍔',
    image: '',
    available: true,
    sizes: [],
    extras: [],
    showOptions: false,
  });

  const [editShopId, setEditShopId] = useState<string | null>(null);
  const [sName, setSName] = useState('');
  const [sCat, setSCat] = useState<CategoryId>('food');
  const [sDesc, setSDesc] = useState('');
  const [sEta, setSEta] = useState(30);
  const [sFee, setSFee] = useState(15);
  const [sIcon, setSIcon] = useState('🏪');
  const [sImage, setSImage] = useState('');
  const [sCoverImage, setSCoverImage] = useState('');
  const [sOpen, setSOpen] = useState(true);
  const [sItems, setSItems] = useState<ShopItemDraft[]>(() => [createBlankShopItem()]);
  const [removedShopProdIds, setRemovedShopProdIds] = useState<string[]>([]);
  const [uploadingShopImg, setUploadingShopImg] = useState(false);
  const [uploadingShopCover, setUploadingShopCover] = useState(false);
  const [uploadingShopItemKey, setUploadingShopItemKey] = useState<string | null>(null);
  const [savingShop, setSavingShop] = useState(false);

  // Product form state
  const [prodShopFilter, setProdShopFilter] = useState('all');
  const [editProdId, setEditProdId] = useState<string | null>(null);
  const [pShopId, setPShopId] = useState(db.shops[0]?.id || '');
  const [pName, setPName] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pSub, setPSub] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pIcon, setPIcon] = useState('🍔');
  const [pImage, setPImage] = useState('');
  const [pAvail, setPAvail] = useState(true);
  const [pSizes, setPSizes] = useState<ProductSizeOption[]>([]);
  const [pExtras, setPExtras] = useState<ProductExtraOption[]>([]);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Courier form state
  const [editCourierId, setEditCourierId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cUid, setCUid] = useState('');
  const [cVehicle, setCVehicle] = useState<VehicleType>('moto');
  const [cStatus, setCStatus] = useState<CourierStatus>('available');
  const [cError, setCError] = useState('');

  // Coupon form state
  const [editCouponId, setEditCouponId] = useState<string | null>(null);
  const [cpCode, setCpCode] = useState('');
  const [cpType, setCpType] = useState<'percent' | 'fixed'>('percent');
  const [cpValue, setCpValue] = useState('10');
  const [cpMin, setCpMin] = useState('100');
  const [cpActive, setCpActive] = useState(true);
  const [cpError, setCpError] = useState('');

  // Owner-only Staff Invite form
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffError, setStaffError] = useState('');
  const [staffBusy, setStaffBusy] = useState(false);

  // Owner-only Global Store Settings form
  const [stStoreName, setStStoreName] = useState(storeSettings.storeName);
  const [stTagline, setStTagline] = useState(storeSettings.tagline);
  const [stAnnouncement, setStAnnouncement] = useState(storeSettings.announcement);
  const [stSupportPhone, setStSupportPhone] = useState(storeSettings.supportPhone);
  const [stFreeFrom, setStFreeFrom] = useState(String(storeSettings.freeDeliveryFrom));
  const [stAccepting, setStAccepting] = useState(storeSettings.acceptingOrders);
  const [stError, setStError] = useState('');
  const [stSaving, setStSaving] = useState(false);

  useEffect(() => {
    setStStoreName(storeSettings.storeName);
    setStTagline(storeSettings.tagline);
    setStAnnouncement(storeSettings.announcement);
    setStSupportPhone(storeSettings.supportPhone);
    setStFreeFrom(String(storeSettings.freeDeliveryFrom));
    setStAccepting(storeSettings.acceptingOrders);
  }, [storeSettings]);

  const containerCls =
    preferences.containerWidth === 'wide' ? 'max-w-[1440px]' : 'max-w-7xl';

  // Analytics calculations
  const analytics = useMemo(() => {
    const validOrders = db.orders.filter((o) => o.status !== -1);
    const deliveredOrders = db.orders.filter((o) => o.status === 3);
    const activeOrders = db.orders.filter((o) => o.status >= 0 && o.status < 3);
    const cancelledOrders = db.orders.filter((o) => o.status === -1);
    const revenue = validOrders.reduce((s, o) => s + o.total, 0);
    const avgOrder = validOrders.length > 0 ? Math.round(revenue / validOrders.length) : 0;

    const shopStats = new Map<string, { name: string; count: number; revenue: number }>();
    const prodStats = new Map<string, { name: string; qty: number; revenue: number }>();

    for (const o of validOrders) {
      const seenShops = new Set<string>();
      for (const item of o.items) {
        if (!seenShops.has(item.shopId)) {
          seenShops.add(item.shopId);
          const cur = shopStats.get(item.shopId) || { name: item.shopName, count: 0, revenue: 0 };
          cur.count += 1;
          shopStats.set(item.shopId, cur);
        }
        const shopRow = shopStats.get(item.shopId)!;
        shopRow.revenue += item.unitPrice * item.qty;

        const pCur = prodStats.get(item.pid) || { name: item.name, qty: 0, revenue: 0 };
        pCur.qty += item.qty;
        pCur.revenue += item.unitPrice * item.qty;
        prodStats.set(item.pid, pCur);
      }
    }

    return {
      revenue,
      totalOrders: db.orders.length,
      activeCount: activeOrders.length,
      deliveredCount: deliveredOrders.length,
      cancelledCount: cancelledOrders.length,
      avgOrder,
      topShops: Array.from(shopStats.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5),
      topProducts: Array.from(prodStats.values()).sort((a, b) => b.qty - a.qty).slice(0, 5),
    };
  }, [db.orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return db.orders.filter((o) => {
      if (orderStatusFilter === 'active' && (o.status < 0 || o.status >= 3)) return false;
      if (orderStatusFilter === 'done' && o.status !== 3) return false;
      if (orderStatusFilter === 'cancelled' && o.status !== -1) return false;
      if (!q) return true;
      return `${o.no} ${o.customer} ${o.phone} ${o.courierName}`.toLowerCase().includes(q);
    });
  }, [db.orders, orderSearch, orderStatusFilter]);

  const filteredAdminProducts = useMemo(() => {
    return db.products.filter((p) => prodShopFilter === 'all' || p.shopId === prodShopFilter);
  }, [db.products, prodShopFilter]);

  const pendingAgentAppsCount = useMemo(
    () => agentApplications.filter((a) => a.status === 'pending').length,
    [agentApplications]
  );

  const openSupportTicketsCount = useMemo(
    () => db.supportTickets.filter((t) => t.status === 'open').length,
    [db.supportTickets]
  );

  const filteredAgentApps = useMemo(() => {
    return agentApplications.filter((a) => agentAppFilter === 'all' || a.status === agentAppFilter);
  }, [agentAppFilter, agentApplications]);

  const customerUsers = useMemo(
    () => registeredCustomers.filter((u) => u.role === 'customer'),
    [registeredCustomers]
  );

  const customerDataByUid = useMemo(() => {
    const shopNameMap = new Map<string, string>();
    for (const s of db.shops) shopNameMap.set(s.id, s.name);

    const map = new Map<
      string,
      {
        ordersCount: number;
        deliveredCount: number;
        totalSpent: number;
        paymentMethods: string[];
        orderNotes: string[];
        lastOrderAt: string;
        itemCounts: Map<string, number>;
        itemLabels: Map<string, string>;
        mostOrderedItem: string;
        reviews: Array<{
          id: string;
          shopName: string;
          rating: number;
          comment: string;
          deliveryTimeStatus?: DeliveryTimeStatus;
          delayDetails?: string;
          complaint?: string;
          source: 'direct' | 'order';
          date: string;
        }>;
      }
    >();

    const ensure = (uidVal: string) => {
      let entry = map.get(uidVal);
      if (!entry) {
        entry = {
          ordersCount: 0,
          deliveredCount: 0,
          totalSpent: 0,
          paymentMethods: [],
          orderNotes: [],
          lastOrderAt: '',
          itemCounts: new Map(),
          itemLabels: new Map(),
          mostOrderedItem: '',
          reviews: [],
        };
        map.set(uidVal, entry);
      }
      return entry;
    };

    for (const o of db.orders) {
      if (!o.customerId) continue;
      const entry = ensure(o.customerId);
      entry.ordersCount += 1;
      if (o.status === 3) entry.deliveredCount += 1;
      if (o.status !== -1) {
        entry.totalSpent += Number(o.total || 0);
        for (const item of o.items || []) {
          const label = (item.name || '').trim();
          if (!label) continue;
          const key = label.toLowerCase();
          const qty = Number(item.qty);
          const weight = Number.isFinite(qty) && qty > 0 ? qty : 1;
          entry.itemCounts.set(key, (entry.itemCounts.get(key) || 0) + weight);
          if (!entry.itemLabels.has(key)) entry.itemLabels.set(key, label);
        }
      }
      const payLabel = PAYMENT_METHOD_LABELS[o.paymentMethod || 'cash'];
      if (payLabel && !entry.paymentMethods.includes(payLabel)) {
        entry.paymentMethods.push(payLabel);
      }
      if (o.orderNote && o.orderNote.trim()) {
        entry.orderNotes.push(`${o.no}: ${o.orderNote.trim()}`);
      }
      if (o.cancelReason && o.cancelReason.trim()) {
        entry.orderNotes.push(`${o.no} (سبب الإلغاء): ${o.cancelReason.trim()}`);
      }
      if (
        !entry.lastOrderAt ||
        new Date(o.createdAt).getTime() > new Date(entry.lastOrderAt).getTime()
      ) {
        entry.lastOrderAt = o.createdAt;
      }
    }

    for (const r of db.reviews) {
      if (!r.customerId) continue;
      const entry = ensure(r.customerId);
      const names = r.shopIds
        .map((sid) => shopNameMap.get(sid) || '')
        .filter(Boolean)
        .join('، ');
      entry.reviews.push({
        id: `o_${r.id}`,
        shopName: names || 'طلب موثق',
        rating: r.shopRating,
        comment: r.comment || '',
        deliveryTimeStatus: r.deliveryTimeStatus,
        delayDetails: r.delayDetails,
        complaint: r.complaint,
        source: 'order',
        date: r.createdAt,
      });
    }

    for (const entry of map.values()) {
      entry.reviews.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      let topKey = '';
      let topQty = 0;
      for (const [k, qty] of entry.itemCounts.entries()) {
        if (qty > topQty) {
          topQty = qty;
          topKey = k;
        }
      }
      entry.mostOrderedItem = topKey ? entry.itemLabels.get(topKey) || '' : '';
    }

    return map;
  }, [db.orders, db.reviews, db.shops]);

  const roleFilteredUsers = useMemo(() => {
    if (custRoleFilter === 'all') return registeredCustomers;
    return registeredCustomers.filter((u) => u.role === custRoleFilter);
  }, [custRoleFilter, registeredCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase();
    if (!q) return roleFilteredUsers;
    return roleFilteredUsers.filter((c) => {
      const stats = customerDataByUid.get(c.uid);
      const addrText = c.addresses.map((a) => `${a.label} ${a.address}`).join(' ');
      const notesText = stats?.orderNotes.join(' ') || '';
      const revText =
        stats?.reviews.map((r) => `${r.shopName} ${r.comment}`).join(' ') || '';
      const payText = stats?.paymentMethods.join(' ') || '';
      return `${c.name} ${c.phone} ${c.email} ${addrText} ${notesText} ${revText} ${payText}`
        .toLowerCase()
        .includes(q);
    });
  }, [custSearch, customerDataByUid, roleFilteredUsers]);

  if (!session.authReady) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          جاري التحقق من صلاحيات الإدارة...
        </div>
      </div>
    );
  }

  if (!session.uid) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 dark:bg-orange-600 text-white flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
                دخول لوحة الإدارة
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                سجّل الدخول بحساب Google المصرّح له بإدارة المنصة
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={async () => {
              setAuthBusy(true);
              await signInWithGoogle();
              setAuthBusy(false);
            }}
            className="w-full py-3 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>{authBusy ? 'جاري التحقق...' : 'تسجيل الدخول عبر Google'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (!session.isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
            صلاحيات غير كافية
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            الحساب المسجل حالياً{' '}
            <strong dir="ltr" className="text-slate-900 dark:text-slate-100">
              {session.email}
            </strong>{' '}
            ليس لديه صلاحية الدخول إلى لوحة الإدارة.
          </p>
          <div className="flex justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2D4A] text-xs font-bold"
            >
              <LogOut className="w-4 h-4" />
              تبديل الحساب
            </button>
            <a
              href="#/"
              className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-orange-600 text-white text-xs font-bold"
            >
              العودة للمتجر
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Shop handlers
  const loadShopForm = (shop?: Shop) => {
    setRemovedShopProdIds([]);
    if (shop) {
      setEditShopId(shop.id);
      setSName(shop.name);
      setSCat(shop.cat);
      setSDesc(shop.desc);
      setSEta(shop.eta);
      setSFee(shop.fee);
      setSIcon(shop.icon);
      setSImage(shop.image || '');
      setSCoverImage(shop.coverImage || '');
      setSOpen(shop.open);
      const existingProds = shopProducts(shop.id);
      setSItems(
        existingProds.map((p) => {
          const sized = hasProductSizes(p);
          return {
            draftKey: p.id,
            id: p.id,
            name: p.name,
            price: sized ? '' : String(p.price),
            sub: p.sub || '',
            desc: p.desc || '',
            icon: p.icon || '🍔',
            image: p.image || '',
            available: p.available,
            sizes: p.sizes
              ? p.sizes.map((sz) => {
                  const val = getSizePrice(sz);
                  return { id: sz.id, label: sz.label, price: val, priceDelta: val };
                })
              : [],
            extras: p.extras ? [...p.extras] : [],
            showOptions: false,
          };
        })
      );
    } else {
      setEditShopId(null);
      setSName('');
      setSCat('food');
      setSDesc('');
      setSEta(30);
      setSFee(15);
      setSIcon('🏪');
      setSImage('');
      setSCoverImage('');
      setSOpen(true);
      setSItems([createBlankShopItem()]);
    }
  };

  const handleShopImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'image' | 'cover'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (kind === 'cover') setUploadingShopCover(true);
    else setUploadingShopImg(true);
    try {
      const compressed =
        kind === 'cover'
          ? await compressImageFile(file, 1600, 480000)
          : await compressImageFile(file, 1080, 320000);
      if (kind === 'cover') setSCoverImage(compressed);
      else setSImage(compressed);
      notify(kind === 'cover' ? 'تم تجهيز صورة الغلاف بجودة عالية' : 'تم تجهيز صورة المحل بجودة عالية', 'ok');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر رفع الصورة', 'err');
    } finally {
      if (kind === 'cover') setUploadingShopCover(false);
      else setUploadingShopImg(false);
      e.target.value = '';
    }
  };

  const handleShopItemImageUpload = async (
    draftKey: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingShopItemKey(draftKey);
    try {
      const compressed = await compressImageFile(file, 1200, 480000);
      setSItems((prev) =>
        prev.map((it) => (it.draftKey === draftKey ? { ...it, image: compressed } : it))
      );
      notify('تم تجهيز صورة الصنف بجودة عالية', 'ok');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر رفع الصورة', 'err');
    } finally {
      setUploadingShopItemKey(null);
      e.target.value = '';
    }
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingShop) return;
    if (!sName.trim()) {
      notify('اسم المحل مطلوب', 'err');
      return;
    }
    if (sEta < 5 || sEta > 180) {
      notify('مدة التوصيل من 5 إلى 180 دقيقة', 'err');
      return;
    }
    if (sFee < 0 || sFee > 500) {
      notify('رسوم التوصيل من 0 إلى 500 ج.م', 'err');
      return;
    }
    const imgPattern = /^(https?:\/\/|data:image\/|\/src\/assets\/)/i;
    const cleanShopImg = sImage.trim();
    const cleanShopCover = sCoverImage.trim();
    if (cleanShopImg && !imgPattern.test(cleanShopImg)) {
      notify('رابط صورة المحل غير صالح', 'err');
      return;
    }
    if (cleanShopCover && !imgPattern.test(cleanShopCover)) {
      notify('رابط صورة الغلاف غير صالح', 'err');
      return;
    }

    const parsedItems: Array<{ id?: string } & Omit<Product, 'id' | 'shopId'>> = [];
    for (let i = 0; i < sItems.length; i++) {
      const item = sItems[i];
      const itemName = item.name.trim();
      const hasAnyValue =
        Boolean(itemName) ||
        Boolean(item.price.trim()) ||
        Boolean(item.sub.trim()) ||
        Boolean(item.desc.trim()) ||
        Boolean(item.image.trim()) ||
        item.sizes.length > 0;

      if (!hasAnyValue && !item.id) continue;
      if (!itemName) {
        notify(`أدخل اسم الصنف رقم ${i + 1} أو احذف الصف الفارغ`, 'err');
        return;
      }
      const cleanSizes = item.sizes.filter((s) => s.label.trim());
      if (item.sizes.length > 0 && cleanSizes.length === 0) {
        notify(`أدخل اسم حجم واحد على الأقل للصنف «${itemName}» أو احذف صف الحجم`, 'err');
        return;
      }
      for (const sz of cleanSizes) {
        if (typeof sz.price !== 'number' || !Number.isFinite(sz.price) || sz.price < 0) {
          notify(`أدخل سعراً صحيحاً للحجم «${sz.label.trim()}» في «${itemName}»`, 'err');
          return;
        }
      }
      const normalizedSizes = cleanSizes.map(normalizeSizeOption);
      const priceNum =
        normalizedSizes.length > 0 ? getMinSizePrice(normalizedSizes) : parseFloat(item.price);
      if (normalizedSizes.length === 0 && !(priceNum >= 0)) {
        notify(`أدخل سعراً صحيحاً للصنف «${itemName}»`, 'err');
        return;
      }
      const itemImg = item.image.trim();
      if (itemImg && !imgPattern.test(itemImg)) {
        notify(`رابط صورة الصنف «${itemName}» غير صالح`, 'err');
        return;
      }
      const cleanExtras = item.extras.filter((x) => x.label.trim());
      parsedItems.push({
        id: item.id,
        name: itemName,
        price: priceNum,
        sub: item.sub.trim() || 'عام',
        desc: item.desc.trim(),
        icon: item.icon || '🍔',
        image: itemImg,
        available: item.available,
        sizes: normalizedSizes.length > 0 ? normalizedSizes : undefined,
        extras: cleanExtras.length > 0 ? cleanExtras : undefined,
      });
    }

    setSavingShop(true);
    try {
      await saveShop(
        {
          name: sName.trim(),
          cat: sCat,
          desc: sDesc.trim(),
          eta: Number(sEta),
          fee: Number(sFee),
          icon: sIcon,
          image: cleanShopImg || undefined,
          coverImage: cleanShopCover || undefined,
          open: sOpen,
        },
        editShopId || undefined,
        parsedItems,
        removedShopProdIds
      );
      loadShopForm();
    } finally {
      setSavingShop(false);
    }
  };

  // Product handlers
  const loadProductForm = (prod?: Product) => {
    if (prod) {
      const sized = hasProductSizes(prod);
      setEditProdId(prod.id);
      setPShopId(prod.shopId);
      setPName(prod.name);
      setPPrice(sized ? '' : String(prod.price));
      setPSub(prod.sub);
      setPDesc(prod.desc);
      setPIcon(prod.icon);
      setPImage(prod.image || '');
      setPAvail(prod.available);
      setPSizes(
        prod.sizes
          ? prod.sizes.map((sz) => {
              const val = getSizePrice(sz);
              return { id: sz.id, label: sz.label, price: val, priceDelta: val };
            })
          : []
      );
      setPExtras(prod.extras ? [...prod.extras] : []);
    } else {
      setEditProdId(null);
      setPShopId(prodShopFilter !== 'all' ? prodShopFilter : db.shops[0]?.id || '');
      setPName('');
      setPPrice('');
      setPSub('');
      setPDesc('');
      setPIcon('🍔');
      setPImage('');
      setPAvail(true);
      setPSizes([]);
      setPExtras([]);
    }
  };

  const handleProductFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const compressed = await compressImageFile(file, 1200, 480000);
      setPImage(compressed);
      notify('تم تجهيز الصورة بجودة عالية بنجاح', 'ok');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر رفع الصورة', 'err');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const targetShopId = pShopId || db.shops[0]?.id;
    if (!targetShopId || !getShop(targetShopId)) {
      notify('اختر محلاً صحيحاً', 'err');
      return;
    }
    if (!pName.trim()) {
      notify('اسم المنتج مطلوب', 'err');
      return;
    }
    const cleanSizes = pSizes.filter((s) => s.label.trim());
    if (pSizes.length > 0 && cleanSizes.length === 0) {
      notify('أدخل اسم حجم واحد على الأقل أو احذف صف الحجم الفارغ', 'err');
      return;
    }
    for (const sz of cleanSizes) {
      if (typeof sz.price !== 'number' || !Number.isFinite(sz.price) || sz.price < 0) {
        notify(`أدخل سعراً صحيحاً للحجم «${sz.label.trim()}»`, 'err');
        return;
      }
    }
    const normalizedSizes = cleanSizes.map(normalizeSizeOption);
    const priceNum =
      normalizedSizes.length > 0 ? getMinSizePrice(normalizedSizes) : parseFloat(pPrice);
    if (normalizedSizes.length === 0 && !(priceNum >= 0)) {
      notify('أدخل سعراً صحيحاً', 'err');
      return;
    }
    const cleanImg = pImage.trim();
    if (cleanImg && !/^(https?:\/\/|data:image\/|\/src\/assets\/)/i.test(cleanImg)) {
      notify('رابط الصورة غير صالح', 'err');
      return;
    }

    const cleanExtras = pExtras.filter((x) => x.label.trim());

    saveProduct(
      {
        shopId: targetShopId,
        name: pName.trim(),
        price: priceNum,
        sub: pSub.trim() || 'عام',
        desc: pDesc.trim(),
        icon: pIcon,
        image: cleanImg,
        available: pAvail,
        sizes: normalizedSizes.length > 0 ? normalizedSizes : undefined,
        extras: cleanExtras.length > 0 ? cleanExtras : undefined,
      },
      editProdId || undefined
    );
    loadProductForm();
  };

  // Courier handlers
  const loadCourierForm = (c?: Courier) => {
    setCError('');
    if (c) {
      setEditCourierId(c.id);
      setCName(c.name);
      setCPhone(c.phone || '');
      setCEmail(c.email || '');
      setCUid(c.uid || '');
      setCVehicle(c.vehicle);
      setCStatus(c.status);
    } else {
      setEditCourierId(null);
      setCName('');
      setCPhone('');
      setCEmail('');
      setCUid('');
      setCVehicle('moto');
      setCStatus('available');
    }
  };

  const handleSaveCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    setCError('');
    const res = await saveCourier(
      { name: cName, phone: cPhone, email: cEmail, vehicle: cVehicle, status: cStatus, uid: cUid },
      editCourierId || undefined
    );
    if (!res.ok && res.error) {
      setCError(res.error);
      return;
    }
    loadCourierForm();
  };

  // Coupon handlers
  const loadCouponForm = (cp?: Coupon) => {
    setCpError('');
    if (cp) {
      setEditCouponId(cp.id);
      setCpCode(cp.code);
      setCpType(cp.type);
      setCpValue(String(cp.value));
      setCpMin(String(cp.minSubtotal));
      setCpActive(cp.active);
    } else {
      setEditCouponId(null);
      setCpCode('');
      setCpType('percent');
      setCpValue('10');
      setCpMin('100');
      setCpActive(true);
    }
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCpError('');
    const res = await saveCoupon(
      {
        code: cpCode,
        type: cpType,
        value: Number(cpValue),
        minSubtotal: Math.max(0, Number(cpMin) || 0),
        active: cpActive,
      },
      editCouponId || undefined
    );
    if (!res.ok && res.error) {
      setCpError(res.error);
      return;
    }
    loadCouponForm();
  };

  const handleSaveStaffInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (staffBusy) return;
    setStaffError('');
    setStaffBusy(true);
    try {
      const res = await saveStaffInvite({ name: staffName, email: staffEmail });
      if (!res.ok && res.error) {
        setStaffError(res.error);
        return;
      }
      setStaffName('');
      setStaffEmail('');
    } finally {
      setStaffBusy(false);
    }
  };

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stSaving) return;
    setStError('');
    setStSaving(true);
    try {
      const res = await saveStoreSettings({
        storeName: stStoreName,
        tagline: stTagline,
        announcement: stAnnouncement,
        supportPhone: stSupportPhone,
        freeDeliveryFrom: Math.max(0, Number(stFreeFrom) || 0),
        acceptingOrders: stAccepting,
      });
      if (!res.ok && res.error) {
        setStError(res.error);
      }
    } finally {
      setStSaving(false);
    }
  };

  return (
    <div className={`${containerCls} mx-auto px-3 sm:px-6 py-3.5 sm:py-7 space-y-4 sm:space-y-6`}>
      <header className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="space-y-0.5 sm:space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
              لوحة إدارة {storeSettings.storeName}
            </h1>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] sm:text-xs font-bold ${
                session.isOwner
                  ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200'
                  : 'bg-slate-200 dark:bg-[#24324D] text-slate-800 dark:text-slate-100'
              }`}
            >
              {session.isOwner ? (
                <>
                  <Crown className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  المالك الرئيسي
                </>
              ) : (
                'مدير فريق العمل'
              )}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            مسجل بـ <span dir="ltr" className="font-bold text-slate-700 dark:text-slate-200">{session.email}</span> · إدارة المتاجر، المنتجات، الطلبات، المناديب والكوبونات
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => void shareApp()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2D4A] text-[11px] sm:text-xs font-bold"
          >
            <Share2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            مشاركة المنصة
          </button>

          {session.isOwner && (!hasSeeded || db.shops.length === 0) && (
            <button
              type="button"
              disabled={seeding}
              onClick={() =>
                askConfirm({
                  title: 'تهيئة المتاجر والبيانات الافتراضية',
                  message:
                    'سيتم إضافة المتاجر الافتراضية (11 متجراً) ومنتجاتها والمناديب وكوبونات البداية إلى قاعدة البيانات السحابية. هل تريد المتابعة؟',
                  confirmLabel: 'نعم، تهيئة الكتالوج',
                  danger: false,
                  onConfirm: async () => {
                    setSeeding(true);
                    try {
                      await seedInitialCatalog();
                    } finally {
                      setSeeding(false);
                    }
                  },
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs font-bold"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'جاري التهيئة...' : 'تهيئة الكتالوج الافتراضي'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2D4A] text-[11px] sm:text-xs font-bold"
          >
            <LogOut className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            خروج الإدارة
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 sm:gap-1.5 p-1 bg-slate-100 dark:bg-[#19253D] rounded-xl w-full sm:w-fit" role="tablist">
        {[
          { id: 'analytics', label: 'الإحصائيات', icon: BarChart3 },
          { id: 'orders', label: `الطلبات (${db.orders.length})`, icon: Download },
          { id: 'customers', label: `العملاء (${customerUsers.length})`, icon: Users },
          {
            id: 'agents',
            label:
              pendingAgentAppsCount > 0
                ? `طلبات المناديب (${pendingAgentAppsCount})`
                : `طلبات المناديب (${agentApplications.length})`,
            icon: ClipboardCheck,
            highlight: pendingAgentAppsCount > 0,
          },
          {
            id: 'support',
            label:
              openSupportTicketsCount > 0
                ? `الدعم والشكاوى (${openSupportTicketsCount})`
                : `الدعم والشكاوى (${db.supportTickets.length})`,
            icon: Headphones,
            highlight: openSupportTicketsCount > 0,
          },
          { id: 'shops', label: `المحلات (${db.shops.length})`, icon: Store },
          { id: 'products', label: `المنتجات (${db.products.length})`, icon: Tag },
          { id: 'couriers', label: 'المناديب والكوبونات', icon: Truck },
          ...(session.isOwner
            ? [
                { id: 'staff', label: `فريق العمل (${staffInvites.length})`, icon: Users },
                { id: 'settings', label: 'الإعدادات العامة', icon: Settings },
              ]
            : []),
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id as AdminTab)}
              className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-lg text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#131D31] text-slate-900 dark:text-slate-100 shadow-sm'
                  : (t as { highlight?: boolean }).highlight
                    ? 'text-orange-700 dark:text-orange-300 hover:text-orange-800 dark:hover:text-orange-200'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-4 sm:space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3 sm:p-5">
              <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">إجمالي المبيعات</div>
              <div className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                {fmtCurrency(analytics.revenue)}
              </div>
            </div>
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3 sm:p-5">
              <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">الطلبات الجارية</div>
              <div className="text-lg sm:text-2xl font-extrabold text-orange-700 dark:text-orange-300 mt-1 tabular-nums">
                {analytics.activeCount}
              </div>
            </div>
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3 sm:p-5">
              <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">الطلبات المكتملة</div>
              <div className="text-lg sm:text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
                {analytics.deliveredCount}
              </div>
            </div>
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3 sm:p-5">
              <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">متوسط قيمة الطلب</div>
              <div className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                {fmtCurrency(analytics.avgOrder)}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4 sm:gap-6">
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 sm:p-5">
              <h2 className="font-bold text-base text-slate-900 dark:text-slate-100 mb-4">أعلى المحلات مبيعاً</h2>
              {analytics.topShops.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">لا توجد طلبات مسجلة بعد.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#24324D] text-sm">
                  {analytics.topShops.map((row, idx) => (
                    <div key={idx} className="py-2.5 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-slate-100">{row.name}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 mr-2 tabular-nums">
                          ({row.count} طلب)
                        </span>
                      </div>
                      <strong className="tabular-nums text-slate-900 dark:text-slate-100">
                        {fmtCurrency(row.revenue)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-5">
              <h2 className="font-bold text-base text-slate-900 dark:text-slate-100 mb-4">أكثر المنتجات طلباً</h2>
              {analytics.topProducts.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">لا توجد مبيعات منتجات مسجلة بعد.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#24324D] text-sm">
                  {analytics.topProducts.map((row, idx) => (
                    <div key={idx} className="py-2.5 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-slate-100">{row.name}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 mr-2 tabular-nums">
                          (الكمية: {row.qty})
                        </span>
                      </div>
                      <strong className="tabular-nums text-slate-900 dark:text-slate-100">
                        {fmtCurrency(row.revenue)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 justify-between">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="بحث برقم الطلب، العميل، الهاتف..."
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] pr-9 pl-3 py-2 text-sm focus:border-orange-600 focus:outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value as typeof orderStatusFilter)}
                className="rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              >
                <option value="all">كل الحالات</option>
                <option value="active">الطلبات الجارية</option>
                <option value="done">المكتملة</option>
                <option value="cancelled">الملغاة</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const list = filteredOrders.length ? filteredOrders : db.orders;
                  if (!list.length) {
                    notify('لا توجد طلبات لتصديرها', 'err');
                    return;
                  }
                  exportOrdersToExcel(list, PAYMENT_METHOD_LABELS);
                  notify('تم تصدير الطلبات إلى Excel (.xlsx) بأعمدة منفصلة (ورقتان: الطلبات + تفاصيل الأصناف)', 'ok');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <FileSpreadsheet className="w-4 h-4" />
                تصدير Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => {
                  const list = filteredOrders.length ? filteredOrders : db.orders;
                  if (!list.length) {
                    notify('لا توجد طلبات لتصديرها', 'err');
                    return;
                  }
                  exportOrdersToCsv(list, PAYMENT_METHOD_LABELS);
                  notify('تم تصدير الطلبات لملف CSV بأعمدة منفصلة', 'ok');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-800 dark:text-slate-100 text-xs font-bold hover:bg-slate-50 dark:hover:bg-[#1E2C48]"
              >
                <Download className="w-4 h-4" />
                CSV
              </button>
              {session.isOwner && db.orders.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    askConfirm({
                      title: 'حذف سجل الطلبات',
                      message: 'سيتم حذف سجل الطلبات بالكامل وإتاحة جميع المناديب. هل أنت متأكد؟',
                      confirmLabel: 'نعم، حذف السجل',
                      onConfirm: clearOrderHistory,
                    })
                  }
                  className="px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/15 text-xs font-bold"
                >
                  مسح السجل
                </button>
              )}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-10 text-center text-slate-500 dark:text-slate-400">
              لا توجد طلبات مطابقة.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <strong className="tabular-nums text-slate-900 dark:text-slate-100">{order.no}</strong>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                          order.status === 3
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : order.status === -1
                              ? 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                              : 'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300'
                        }`}
                      >
                        {STATUS_LABELS[order.status]}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {fmtDate(order.createdAt)}
                      </span>
                    </div>
                    <div className="text-sm text-slate-700 dark:text-slate-200 tabular-nums flex items-center gap-2 flex-wrap">
                      <span>
                        {order.customer} ({order.phone}) · <strong>{fmtCurrency(order.total)}</strong>
                      </span>
                      <PaymentMethodBadge method={order.paymentMethod} />
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      المندوب الحالي: {order.courierName}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.status >= 0 && order.status < 3 && (
                      <>
                        <select
                          aria-label={`تغيير مندوب الطلب ${order.no}`}
                          value={order.courierId}
                          onChange={(e) => reassignOrderCourier(order.id, e.target.value)}
                          className="rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        >
                          {db.couriers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({COURIER_STATUS_LABELS[c.status]})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => advanceOrderStatus(order.id)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          المرحلة التالية ←
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: 'إلغاء الطلب إدارياً',
                              message: `إلغاء الطلب ${order.no} وتحرير المندوب؟`,
                              confirmLabel: 'إلغاء الطلب',
                              onConfirm: () => {
                                void cancelOrder(order.id, 'تم الإلغاء من قبل الإدارة');
                              },
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/15 text-xs font-bold"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          إلغاء
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onTrackOrder(order.id)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2D4A] text-xs font-bold"
                    >
                      التفاصيل
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: CUSTOMERS */}
      {tab === 'customers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 font-display">
                سجل بيانات العملاء الشامل
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                جميع البيانات في 11 عموداً منفصلاً: الاسم، الهاتف، البريد، العنوان، الطلبات، المشتريات، الدفع، الملاحظات، التقييمات، تاريخ التسجيل، والأوردر الأكثر طلباً.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[230px]">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={custSearch}
                  onChange={(e) => setCustSearch(e.target.value)}
                  placeholder="بحث بالاسم، الهاتف، البريد، العنوان، الملاحظات أو التقييم..."
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] pr-9 pl-3 py-2 text-sm focus:border-orange-600 focus:outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>
              <button
                type="button"
                onClick={() => setDataProcessorOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-orange-600 dark:hover:bg-orange-700 text-white text-xs font-bold"
              >
                <FileSpreadsheet className="w-4 h-4" />
                معالجة Excel / CSV / نص
              </button>
              <button
                type="button"
                onClick={() => {
                  const list = filteredCustomers.length ? filteredCustomers : roleFilteredUsers;
                  if (!list.length) {
                    notify('لا توجد بيانات مسجلة لتصديرها بعد', 'err');
                    return;
                  }
                  const roleLabelMap: Record<string, string> = {
                    customer: 'عميل',
                    agent: 'مندوب',
                    admin: 'مشرف',
                  };
                  exportCustomersToExcel(
                    list.map((c) => {
                      const stats = customerDataByUid.get(c.uid);
                      return {
                        name: c.name,
                        roleLabel: roleLabelMap[c.role] || c.role,
                        phone: c.phone,
                        email: c.email,
                        addresses: c.addresses,
                        ordersCount: stats?.ordersCount || 0,
                        deliveredCount: stats?.deliveredCount || 0,
                        totalSpent: stats?.totalSpent || 0,
                        paymentMethods: stats?.paymentMethods || [],
                        orderNotes: stats?.orderNotes || [],
                        reviewsSummary:
                          stats?.reviews.map(
                            (r) =>
                              `${r.shopName} (${r.rating}/5)${r.comment ? `: ${r.comment}` : ''}`
                          ) || [],
                        lastOrderAt: stats?.lastOrderAt || undefined,
                        createdAt: c.createdAt,
                        mostOrderedItem: stats?.mostOrderedItem || '',
                      };
                    })
                  );
                  notify('تم تصدير ملف Excel (.xlsx) بـ 11 عموداً منفصلاً بنجاح', 'ok');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <FileSpreadsheet className="w-4 h-4" />
                تصدير Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => {
                  const list = filteredCustomers.length ? filteredCustomers : roleFilteredUsers;
                  if (!list.length) {
                    notify('لا توجد بيانات مسجلة لتصديرها بعد', 'err');
                    return;
                  }
                  const roleLabelMap: Record<string, string> = {
                    customer: 'عميل',
                    agent: 'مندوب',
                    admin: 'مشرف',
                  };
                  exportCustomersToCsv(
                    list.map((c) => {
                      const stats = customerDataByUid.get(c.uid);
                      return {
                        name: c.name,
                        roleLabel: roleLabelMap[c.role] || c.role,
                        phone: c.phone,
                        email: c.email,
                        addresses: c.addresses,
                        ordersCount: stats?.ordersCount || 0,
                        deliveredCount: stats?.deliveredCount || 0,
                        totalSpent: stats?.totalSpent || 0,
                        paymentMethods: stats?.paymentMethods || [],
                        orderNotes: stats?.orderNotes || [],
                        reviewsSummary:
                          stats?.reviews.map(
                            (r) =>
                              `${r.shopName} (${r.rating}/5)${r.comment ? `: ${r.comment}` : ''}`
                          ) || [],
                        lastOrderAt: stats?.lastOrderAt || undefined,
                        createdAt: c.createdAt,
                        mostOrderedItem: stats?.mostOrderedItem || '',
                      };
                    })
                  );
                  notify('تم تصدير ملف CSV (11 عموداً)', 'ok');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-800 dark:text-slate-100 text-xs font-bold hover:bg-slate-50 dark:hover:bg-[#1E2C48]"
              >
                <Download className="w-4 h-4" />
                CSV
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-[#19253D] rounded-xl w-fit">
              {[
                { id: 'customer', label: `العملاء (${customerUsers.length})` },
                {
                  id: 'agent',
                  label: `المناديب (${registeredCustomers.filter((u) => u.role === 'agent').length})`,
                },
                { id: 'all', label: `الكل (${registeredCustomers.length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCustRoleFilter(f.id as typeof custRoleFilter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    custRoleFilter === f.id
                      ? 'bg-white dark:bg-[#131D31] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
              <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200">
                المعروض: {filteredCustomers.length}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                إجمالي التقييمات: {db.reviews.length}
              </span>
            </div>
          </div>

          {filteredCustomers.length === 0 ? (
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-10 text-center text-slate-500 dark:text-slate-400 text-sm">
              {roleFilteredUsers.length === 0
                ? 'لا يوجد مسجلون في هذا القسم حتى الآن. بمجرد تسجيل أي مستخدم ستظهر بياناته هنا لحظياً.'
                : 'لا توجد نتائج مطابقة للبحث.'}
            </div>
          ) : (
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs sm:text-sm border-collapse min-w-[1320px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#0F1729] border-b border-slate-200 dark:border-[#24324D] text-xs font-extrabold text-slate-700 dark:text-slate-200">
                      <th className="py-3 px-3.5 whitespace-nowrap">اسم العميل</th>
                      <th className="py-3 px-3.5 whitespace-nowrap">رقم الهاتف</th>
                      <th className="py-3 px-3.5 whitespace-nowrap">البريد الإلكتروني</th>
                      <th className="py-3 px-3.5 min-w-[190px]">العنوان المحفوظ</th>
                      <th className="py-3 px-3.5 whitespace-nowrap">عدد الطلبات</th>
                      <th className="py-3 px-3.5 whitespace-nowrap">إجمالي المشتريات</th>
                      <th className="py-3 px-3.5 whitespace-nowrap">طريقة الدفع</th>
                      <th className="py-3 px-3.5 min-w-[170px]">ملاحظات الطلبات</th>
                      <th className="py-3 px-3.5 min-w-[210px]">التقييمات / التعليقات</th>
                      <th className="py-3 px-3.5 whitespace-nowrap">تاريخ التسجيل</th>
                      <th className="py-3 px-3.5 whitespace-nowrap">الأوردر الأكثر طلباً</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#24324D]">
                    {filteredCustomers.map((c) => {
                      const stats = customerDataByUid.get(c.uid);
                      const ordersCount = stats?.ordersCount || 0;
                      const deliveredCount = stats?.deliveredCount || 0;
                      const totalSpent = stats?.totalSpent || 0;
                      const paymentMethods = stats?.paymentMethods || [];
                      const orderNotes = stats?.orderNotes || [];
                      const custReviews = stats?.reviews || [];
                      const mostOrderedItem = stats?.mostOrderedItem || '';
                      return (
                        <tr key={c.uid} className="hover:bg-slate-50/70 dark:hover:bg-[#19253D]/60 align-top">
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <div className="font-extrabold text-slate-900 dark:text-slate-100">{c.name || 'غير متوفر'}</div>
                            {custRoleFilter === 'all' && (
                              <span
                                className={`inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                  c.role === 'admin'
                                    ? 'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300'
                                    : c.role === 'agent'
                                      ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                      : 'bg-slate-100 dark:bg-[#19253D] text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {c.role === 'admin'
                                  ? 'مشرف'
                                  : c.role === 'agent'
                                    ? 'مندوب'
                                    : 'عميل'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            {c.phone ? (
                              <a
                                href={`tel:${c.phone}`}
                                className="inline-flex items-center gap-1 font-bold text-orange-700 dark:text-orange-300 hover:underline tabular-nums text-xs"
                              >
                                <Phone className="w-3.5 h-3.5 shrink-0" />
                                <span>{c.phone}</span>
                              </a>
                            ) : (
                              <span className="text-xs text-slate-400">غير متوفر</span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap text-xs">
                            <span dir="ltr" className={c.email ? 'text-slate-600 dark:text-slate-300' : 'text-slate-400'}>
                              {c.email || 'غير متوفر'}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-xs text-slate-700 dark:text-slate-200 space-y-1 max-w-[240px]">
                            {c.addresses.length > 0 ? (
                              c.addresses.map((a) => (
                                <div key={a.id} className="leading-snug">
                                  <span className="font-bold text-slate-900 dark:text-slate-100">{a.label}: </span>
                                  <span>{a.address}</span>
                                </div>
                              ))
                            ) : (
                              <span className="text-slate-400">غير متوفر</span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap tabular-nums text-xs">
                            <div className="font-extrabold text-slate-900 dark:text-slate-100">
                              {ordersCount > 0 ? `${ordersCount} طلب` : 'غير متوفر'}
                            </div>
                            {deliveredCount > 0 && (
                              <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                                {deliveredCount} مكتمل
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap tabular-nums text-xs font-extrabold text-slate-900 dark:text-slate-100">
                            {totalSpent > 0 ? fmtCurrency(totalSpent) : <span className="font-normal text-slate-400">غير متوفر</span>}
                          </td>
                          <td className="py-3 px-3.5 text-xs">
                            {paymentMethods.length > 0 ? (
                              <div className="flex flex-col gap-1">
                                {paymentMethods.map((pm) => (
                                  <span
                                    key={pm}
                                    className="inline-block w-fit px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#19253D] text-slate-700 dark:text-slate-200 font-bold text-[11px] whitespace-nowrap"
                                  >
                                    {pm}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-400">غير متوفر</span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-xs text-slate-700 dark:text-slate-200 space-y-1 max-w-[220px]">
                            {orderNotes.length > 0 ? (
                              orderNotes.slice(0, 3).map((note, idx) => (
                                <div key={idx} className="leading-snug bg-slate-50 dark:bg-[#0F1729] rounded-lg px-2 py-1 border border-slate-100 dark:border-[#1E2B45]">
                                  {note}
                                </div>
                              ))
                            ) : (
                              <span className="text-slate-400">غير متوفر</span>
                            )}
                            {orderNotes.length > 3 && (
                              <div className="text-[10px] text-slate-400">
                                +{orderNotes.length - 3} ملاحظة أخرى
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-xs text-slate-700 dark:text-slate-200 space-y-1.5 max-w-[260px]">
                            {custReviews.length > 0 ? (
                              custReviews.slice(0, 3).map((rev) => (
                                <div
                                  key={rev.id}
                                  className="rounded-lg bg-amber-50/60 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/25 px-2 py-1.5 space-y-0.5"
                                >
                                  <div className="flex items-center justify-between gap-1.5">
                                    <strong className="text-slate-900 dark:text-slate-100 truncate text-[11px]">
                                      {rev.shopName}
                                    </strong>
                                    <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300 font-bold shrink-0 tabular-nums text-[11px]">
                                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                      {rev.rating}
                                    </span>
                                  </div>
                                  {rev.deliveryTimeStatus && (
                                    <div className="text-[10px] font-bold">
                                      <span
                                        className={
                                          rev.deliveryTimeStatus === 'late'
                                            ? 'text-red-700 dark:text-red-300'
                                            : rev.deliveryTimeStatus === 'early'
                                              ? 'text-emerald-700 dark:text-emerald-300'
                                              : 'text-sky-700 dark:text-sky-300'
                                        }
                                      >
                                        {rev.deliveryTimeStatus === 'early'
                                          ? 'وصل قبل الموعد'
                                          : rev.deliveryTimeStatus === 'on_time'
                                            ? 'وصل في الموعد'
                                            : 'تأخر في التوصيل'}
                                      </span>
                                      {rev.delayDetails && (
                                        <span className="text-slate-600 dark:text-slate-300 font-normal">
                                          {' '}— {rev.delayDetails}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  {rev.comment && (
                                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug line-clamp-2">
                                      {rev.comment}
                                    </p>
                                  )}
                                  {rev.complaint && (
                                    <p className="text-[10px] font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-500/15 border border-red-100 dark:border-red-500/25 rounded px-1.5 py-0.5 leading-snug">
                                      شكوى: {rev.complaint}
                                    </p>
                                  )}
                                </div>
                              ))
                            ) : (
                              <span className="text-slate-400">غير متوفر</span>
                            )}
                            {custReviews.length > 3 && (
                              <div className="text-[10px] text-slate-400">
                                +{custReviews.length - 3} تقييم آخر
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                            <div>{c.createdAt ? fmtDate(c.createdAt) : 'غير متوفر'}</div>
                            {stats?.lastOrderAt && (
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                آخر طلب: {fmtDate(stats.lastOrderAt)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap text-xs">
                            {mostOrderedItem ? (
                              <span className="inline-block px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-500/15 border border-orange-100 dark:border-orange-500/25 text-orange-800 dark:text-orange-300 font-bold">
                                {mostOrderedItem}
                              </span>
                            ) : (
                              <span className="text-slate-400">غير متوفر</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SHOPS */}
      {tab === 'shops' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-2.5">
            {db.shops.map((shop) => {
              const cat = categoryById(shop.cat);
              return (
                <div
                  key={shop.id}
                  className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-100 dark:bg-[#19253D] flex items-center justify-center text-2xl shrink-0">
                      <SafeImage
                        src={shop.image}
                        alt={shop.name}
                        fallbackIcon={shop.icon}
                        className="w-full h-full object-cover"
                        fallbackClassName="w-full h-full text-2xl"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                        <span className="truncate">{shop.name}</span>
                        {shop.coverImage && (
                          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-1.5 py-0.5 rounded shrink-0">
                            غلاف
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {cat?.name} · {shop.eta} د ·{' '}
                        {shop.fee > 0 ? fmtCurrency(shop.fee) : 'مجاني'} ·{' '}
                        {shopProducts(shop.id).length} منتج
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleShopOpen(shop.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        shop.open
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                          : 'bg-slate-100 dark:bg-[#19253D] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {shop.open ? 'مفتوح' : 'مغلق'}
                    </button>
                    <button
                      type="button"
                      onClick={() => loadShopForm(shop)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324D] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2D4A]"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        askConfirm({
                          title: 'حذف المحل',
                          message: `حذف المحل «${shop.name}» وجميع منتجاته؟`,
                          confirmLabel: 'نعم، حذف',
                          onConfirm: async () => {
                            const res = await deleteShop(shop.id);
                            if (!res.ok && res.message) notify(res.message, 'err');
                            if (editShopId === shop.id) loadShopForm();
                          },
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-500/30 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/15"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="lg:col-span-7 bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100">
                {editShopId ? 'تعديل المحل والأصناف' : 'إضافة محل جديد بأصنافه'}
              </h3>
              {editShopId && (
                <button
                  type="button"
                  onClick={() => loadShopForm()}
                  className="text-xs font-bold text-orange-700 dark:text-orange-300 hover:underline"
                >
                  + محل جديد
                </button>
              )}
            </div>

            <form onSubmit={handleSaveShop} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">اسم المحل *</label>
                  <input
                    type="text"
                    value={sName}
                    onChange={(e) => setSName(e.target.value)}
                    placeholder="مثال: مطعم البركة"
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">القسم *</label>
                  <select
                    value={sCat}
                    onChange={(e) => setSCat(e.target.value as CategoryId)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] px-3 py-2 text-sm bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الوصف</label>
                <textarea
                  rows={2}
                  value={sDesc}
                  onChange={(e) => setSDesc(e.target.value)}
                  placeholder="وصف مختصر لما يقدمه المحل..."
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    مدة التوصيل (دقيقة)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={sEta}
                    onChange={(e) => setSEta(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    رسوم التوصيل (ج.م)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    step={0.5}
                    value={sFee}
                    onChange={(e) => setSFee(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
              </div>

              {/* Shop Photo & Cover Image */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-2 rounded-xl border border-slate-200 dark:border-[#24324D] p-3 bg-slate-50 dark:bg-[#0F1729]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                      صورة المحل (بدل الأيقونة)
                    </span>
                    {sImage && (
                      <button
                        type="button"
                        onClick={() => setSImage('')}
                        className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline"
                      >
                        إزالة
                      </button>
                    )}
                  </div>
                  {sImage && (
                    <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31]">
                      <SafeImage
                        src={sImage}
                        alt="معاينة صورة المحل"
                        fallbackIcon={sIcon}
                        className="w-full h-full object-cover"
                        fallbackClassName="w-full h-full text-2xl"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] hover:border-orange-400 dark:hover:border-orange-500/70 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingShopImg ? 'جاري تجهيز الصورة...' : 'رفع صورة'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleShopImageUpload(e, 'image')}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={sImage}
                      onChange={(e) => setSImage(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 dark:border-[#24324D] p-3 bg-slate-50 dark:bg-[#0F1729]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                      صورة غلاف للمحل
                    </span>
                    {sCoverImage && (
                      <button
                        type="button"
                        onClick={() => setSCoverImage('')}
                        className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline"
                      >
                        إزالة
                      </button>
                    )}
                  </div>
                  {sCoverImage && (
                    <div className="w-full aspect-[16/6] rounded-xl overflow-hidden border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31]">
                      <SafeImage
                        src={sCoverImage}
                        alt="معاينة غلاف المحل"
                        fallbackIcon={sIcon}
                        className="w-full h-full object-cover"
                        fallbackClassName="w-full h-full text-2xl"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] hover:border-orange-400 dark:hover:border-orange-500/70 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingShopCover ? 'جاري تجهيز الصورة...' : 'رفع غلاف'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleShopImageUpload(e, 'cover')}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={sCoverImage}
                      onChange={(e) => setSCoverImage(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  الأيقونة البديلة (تظهر إذا لم ترفع صورة للمحل)
                </div>
                <div className="grid grid-cols-8 sm:grid-cols-12 gap-1">
                  {PRODUCT_ICONS.slice(0, 24).map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setSIcon(ic)}
                      className={`h-8 rounded-lg border text-base flex items-center justify-center ${
                        sIcon === ic ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15' : 'border-slate-200 dark:border-[#24324D]'
                      }`}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>

              {/* Shop Menu Items Builder */}
              <div className="border-t border-slate-200 dark:border-[#24324D] pt-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                      الأصناف التي يقدمها المحل ({sItems.length})
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      أضف منتجات وأصناف المحل بأسعارها وصورها وخياراتها مباشرة من هنا.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSItems((prev) => [...prev, createBlankShopItem()])}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 text-white text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    إضافة صنف
                  </button>
                </div>

                {sItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#2A3A58] p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    لا توجد أصناف مضافة حالياً. اضغط «إضافة صنف» لإدخال منتجات المحل.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[460px] overflow-y-auto pl-1">
                    {sItems.map((item, idx) => (
                      <div
                        key={item.draftKey}
                        className="rounded-xl border border-slate-200 dark:border-[#24324D] bg-slate-50/70 dark:bg-[#0F1729]/80 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
                            صنف #{idx + 1}
                          </span>
                          <div className="flex items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.available}
                                onChange={(e) =>
                                  setSItems((prev) =>
                                    prev.map((x) =>
                                      x.draftKey === item.draftKey
                                        ? { ...x, available: e.target.checked }
                                        : x
                                    )
                                  )
                                }
                                className="w-3.5 h-3.5 accent-orange-600"
                              />
                              متوفر
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                if (item.id) {
                                  setRemovedShopProdIds((prev) => [...prev, item.id!]);
                                }
                                setSItems((prev) =>
                                  prev.filter((x) => x.draftKey !== item.draftKey)
                                );
                              }}
                              aria-label={`حذف صنف ${idx + 1}`}
                              className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 px-2 py-1 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              حذف
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            placeholder="اسم الصنف * (مثال: بيتزا مارجريتا)"
                            value={item.name}
                            onChange={(e) =>
                              setSItems((prev) =>
                                prev.map((x) =>
                                  x.draftKey === item.draftKey ? { ...x, name: e.target.value } : x
                                )
                              )
                            }
                            className="sm:col-span-5 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                          />
                          {item.sizes.length === 0 ? (
                            <input
                              type="number"
                              min={0}
                              step={0.5}
                              placeholder="السعر (ج.م) *"
                              value={item.price}
                              onChange={(e) =>
                                setSItems((prev) =>
                                  prev.map((x) =>
                                    x.draftKey === item.draftKey ? { ...x, price: e.target.value } : x
                                  )
                                )
                              }
                              className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                            />
                          ) : (
                            <div className="sm:col-span-3 rounded-lg border border-dashed border-orange-300 dark:border-orange-500/40 bg-orange-50/70 dark:bg-orange-500/10 px-2 py-1.5 text-[10px] font-bold text-orange-800 dark:text-orange-300 flex items-center justify-center text-center">
                              السعر من الأحجام
                            </div>
                          )}
                          <input
                            type="text"
                            placeholder="القسم الفرعي (مشويات...)"
                            value={item.sub}
                            onChange={(e) =>
                              setSItems((prev) =>
                                prev.map((x) =>
                                  x.draftKey === item.draftKey ? { ...x, sub: e.target.value } : x
                                )
                              )
                            }
                            className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                          />
                        </div>

                        <input
                          type="text"
                          placeholder="وصف الصنف والمكونات (اختياري)"
                          value={item.desc}
                          onChange={(e) =>
                            setSItems((prev) =>
                              prev.map((x) =>
                                x.draftKey === item.draftKey ? { ...x, desc: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />

                        <div className="flex flex-wrap items-center gap-2">
                          {item.image && (
                            <div className="w-9 h-9 rounded-lg overflow-hidden border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] shrink-0">
                              <SafeImage
                                src={item.image}
                                alt={item.name || 'صورة الصنف'}
                                fallbackIcon={item.icon}
                                className="w-full h-full object-cover"
                                fallbackClassName="w-full h-full text-sm"
                              />
                            </div>
                          )}
                          <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] hover:border-orange-400 dark:hover:border-orange-500/70 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                            <Upload className="w-3 h-3" />
                            <span>
                              {uploadingShopItemKey === item.draftKey ? 'جاري تجهيز الصورة...' : 'صورة الصنف'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => void handleShopItemImageUpload(item.draftKey, e)}
                              className="hidden"
                            />
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            placeholder="رابط صورة الصنف (اختياري)"
                            value={item.image}
                            onChange={(e) =>
                              setSItems((prev) =>
                                prev.map((x) =>
                                  x.draftKey === item.draftKey ? { ...x, image: e.target.value } : x
                                )
                              )
                            }
                            className="flex-1 min-w-[140px] rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                          />
                          {item.image && (
                            <button
                              type="button"
                              onClick={() =>
                                setSItems((prev) =>
                                  prev.map((x) =>
                                    x.draftKey === item.draftKey ? { ...x, image: '' } : x
                                  )
                                )
                              }
                              className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline"
                            >
                              إزالة
                            </button>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-1 overflow-x-auto">
                            {PRODUCT_ICONS.slice(0, 8).map((ic) => (
                              <button
                                key={ic}
                                type="button"
                                onClick={() =>
                                  setSItems((prev) =>
                                    prev.map((x) =>
                                      x.draftKey === item.draftKey ? { ...x, icon: ic } : x
                                    )
                                  )
                                }
                                className={`w-6 h-6 rounded border text-xs flex items-center justify-center shrink-0 ${
                                  item.icon === ic
                                    ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15'
                                    : 'border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31]'
                                }`}
                              >
                                {ic}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setSItems((prev) =>
                                prev.map((x) =>
                                  x.draftKey === item.draftKey
                                    ? { ...x, showOptions: !x.showOptions }
                                    : x
                                )
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 dark:text-orange-300 hover:underline shrink-0"
                          >
                            {item.showOptions ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                            <span>
                              الأحجام والإضافات ({item.sizes.length + item.extras.length})
                            </span>
                          </button>
                        </div>

                        {item.showOptions && (
                          <div className="pt-2 border-t border-slate-200 dark:border-[#24324D] space-y-2.5">
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">الأحجام</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSItems((prev) =>
                                      prev.map((x) =>
                                        x.draftKey === item.draftKey
                                          ? {
                                              ...x,
                                              sizes: [
                                                ...x.sizes,
                                                { id: uid('sz_'), label: '', price: undefined },
                                              ],
                                              showOptions: true,
                                            }
                                          : x
                                      )
                                    )
                                  }
                                  className="inline-flex items-center gap-0.5 text-[11px] font-bold text-orange-700 dark:text-orange-300"
                                >
                                  <Plus className="w-3 h-3" />
                                  حجم
                                </button>
                              </div>
                              {item.sizes.map((sz, sIdx) => (
                                <div key={sz.id} className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    placeholder="مثال: وسط، كبير"
                                    value={sz.label}
                                    onChange={(e) =>
                                      setSItems((prev) =>
                                        prev.map((x) =>
                                          x.draftKey === item.draftKey
                                            ? {
                                                ...x,
                                                sizes: x.sizes.map((s, si) =>
                                                  si === sIdx ? { ...s, label: e.target.value } : s
                                                ),
                                              }
                                            : x
                                        )
                                      )
                                    }
                                    className="flex-1 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2 py-1 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                                  />
                                  <input
                                    type="number"
                                    min={0}
                                    step={0.5}
                                    placeholder="السعر (ج.م)"
                                    value={
                                      typeof sz.price === 'number'
                                        ? sz.price
                                        : typeof sz.priceDelta === 'number'
                                          ? sz.priceDelta
                                          : ''
                                    }
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      const parsed = raw === '' ? undefined : Math.max(0, Number(raw));
                                      setSItems((prev) =>
                                        prev.map((x) =>
                                          x.draftKey === item.draftKey
                                            ? {
                                                ...x,
                                                sizes: x.sizes.map((s, si) =>
                                                  si === sIdx
                                                    ? { ...s, price: parsed, priceDelta: parsed }
                                                    : s
                                                ),
                                              }
                                            : x
                                        )
                                      );
                                    }}
                                    className="w-24 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2 py-1 text-xs tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSItems((prev) =>
                                        prev.map((x) =>
                                          x.draftKey === item.draftKey
                                            ? {
                                                ...x,
                                                sizes: x.sizes.filter((_, si) => si !== sIdx),
                                              }
                                            : x
                                        )
                                      )
                                    }
                                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 p-1"
                                    aria-label="حذف الحجم"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">الإضافات</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSItems((prev) =>
                                      prev.map((x) =>
                                        x.draftKey === item.draftKey
                                          ? {
                                              ...x,
                                              extras: [
                                                ...x.extras,
                                                { id: uid('ex_'), label: '', price: 10 },
                                              ],
                                            }
                                          : x
                                      )
                                    )
                                  }
                                  className="inline-flex items-center gap-0.5 text-[11px] font-bold text-orange-700 dark:text-orange-300"
                                >
                                  <Plus className="w-3 h-3" />
                                  إضافة
                                </button>
                              </div>
                              {item.extras.map((ex, eIdx) => (
                                <div key={ex.id} className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    placeholder="مثال: جبنة زيادة"
                                    value={ex.label}
                                    onChange={(e) =>
                                      setSItems((prev) =>
                                        prev.map((x) =>
                                          x.draftKey === item.draftKey
                                            ? {
                                                ...x,
                                                extras: x.extras.map((exx, ei) =>
                                                  ei === eIdx
                                                    ? { ...exx, label: e.target.value }
                                                    : exx
                                                ),
                                              }
                                            : x
                                        )
                                      )
                                    }
                                    className="flex-1 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2 py-1 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                                  />
                                  <input
                                    type="number"
                                    min={0}
                                    placeholder="السعر"
                                    value={ex.price}
                                    onChange={(e) =>
                                      setSItems((prev) =>
                                        prev.map((x) =>
                                          x.draftKey === item.draftKey
                                            ? {
                                                ...x,
                                                extras: x.extras.map((exx, ei) =>
                                                  ei === eIdx
                                                    ? {
                                                        ...exx,
                                                        price: Math.max(0, Number(e.target.value) || 0),
                                                      }
                                                    : exx
                                                ),
                                              }
                                            : x
                                        )
                                      )
                                    }
                                    className="w-20 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2 py-1 text-xs tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSItems((prev) =>
                                        prev.map((x) =>
                                          x.draftKey === item.draftKey
                                            ? {
                                                ...x,
                                                extras: x.extras.filter((_, ei) => ei !== eIdx),
                                              }
                                            : x
                                        )
                                      )
                                    }
                                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 p-1"
                                    aria-label="حذف الإضافة"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sOpen}
                  onChange={(e) => setSOpen(e.target.checked)}
                  className="w-4 h-4 accent-orange-600"
                />
                المحل مفتوح
              </label>

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingShop}
                  className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-bold"
                >
                  {savingShop
                    ? 'جاري الحفظ...'
                    : editShopId
                      ? 'حفظ تعديلات المحل والأصناف'
                      : 'إضافة المحل والأصناف'}
                </button>
                {editShopId && (
                  <button
                    type="button"
                    onClick={() => loadShopForm()}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 text-sm font-bold"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* TAB 4: PRODUCTS */}
      {tab === 'products' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div>
              <label htmlFor="admProdShopFilter" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                تصفية حسب المحل
              </label>
              <select
                id="admProdShopFilter"
                value={prodShopFilter}
                onChange={(e) => setProdShopFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              >
                <option value="all">كل المحلات</option>
                {db.shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.icon} {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5">
              {filteredAdminProducts.map((prod) => {
                const shop = getShop(prod.shopId);
                return (
                  <div
                    key={prod.id}
                    className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {/* Fixed 44x44px safe fallback container */}
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-slate-100 dark:bg-[#19253D] shrink-0">
                        <SafeImage
                          src={prod.image}
                          alt={prod.name}
                          fallbackIcon={prod.icon}
                          className="w-full h-full object-cover"
                          fallbackClassName="w-full h-full text-xl"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">{prod.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {shop?.name || '—'} · {prod.sub || 'عام'}
                          {(prod.sizes?.length || prod.extras?.length) ? ' · خيارات متعددة' : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {hasProductSizes(prod) ? (
                        <button
                          type="button"
                          onClick={() => loadProductForm(prod)}
                          title="اضغط لتعديل أسعار الأحجام"
                          className="px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-500/30 text-[11px] font-bold text-orange-800 dark:text-orange-300 tabular-nums hover:bg-orange-100 dark:hover:bg-orange-500/25 transition-colors"
                        >
                          يبدأ من {fmtCurrency(getMinSizePrice(prod.sizes))} · {prod.sizes!.length} أحجام
                        </button>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          defaultValue={prod.price}
                          aria-label={`سعر ${prod.name}`}
                          onBlur={(e) => {
                            const v = parseFloat(e.target.value);
                            if (isNaN(v) || v < 0) {
                              e.target.value = String(prod.price);
                              notify('أدخل سعراً صحيحاً', 'err');
                              return;
                            }
                            if (v !== prod.price) {
                              if (v === 0) {
                                askConfirm({
                                  title: 'تأكيد السعر المجاني',
                                  message: `هل تريد فعلاً جعل سعر «${prod.name}» يساوي 0 ج.م؟`,
                                  confirmLabel: 'تأكيد السعر 0',
                                  danger: false,
                                  onConfirm: () => {
                                    void updateProductPrice(prod.id, 0);
                                  },
                                });
                                e.target.value = String(prod.price);
                              } else {
                                updateProductPrice(prod.id, v);
                              }
                            }
                          }}
                          className="w-20 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2 py-1 text-center text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => toggleProductAvailable(prod.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                          prod.available
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                            : 'bg-slate-100 dark:bg-[#19253D] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {prod.available ? 'متوفر' : 'نفذ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => loadProductForm(prod)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324D] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2D4A]"
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: 'حذف المنتج',
                            message: `حذف المنتج «${prod.name}»؟`,
                            confirmLabel: 'نعم، حذف',
                            onConfirm: () => {
                              deleteProduct(prod.id);
                              if (editProdId === prod.id) loadProductForm();
                            },
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-500/30 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/15"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <aside className="lg:col-span-5 bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-5 sticky top-20">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100 mb-4">
              {editProdId ? 'تعديل المنتج' : 'إضافة منتج جديد'}
            </h3>
            {db.shops.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">أضف محلاً أولاً من تبويب المحلات.</p>
            ) : (
              <form onSubmit={handleSaveProduct} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">المحل *</label>
                  <select
                    value={pShopId}
                    onChange={(e) => setPShopId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] px-3 py-2 text-sm bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  >
                    {db.shops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.icon} {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">اسم المنتج *</label>
                  <input
                    type="text"
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>

                <div className={pSizes.length > 0 ? '' : 'grid grid-cols-2 gap-3'}>
                  {pSizes.length === 0 && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">السعر (ج.م) *</label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={pPrice}
                        onChange={(e) => setPPrice(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">التصنيف الفرعي</label>
                    <input
                      type="text"
                      value={pSub}
                      onChange={(e) => setPSub(e.target.value)}
                      placeholder="مشروبات، برجر..."
                      className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">وصف مختصر</label>
                  <textarea
                    rows={2}
                    value={pDesc}
                    onChange={(e) => setPDesc(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>

                {/* Image upload from device + URL */}
                <div className="space-y-2 rounded-xl border border-slate-200 dark:border-[#24324D] p-3 bg-slate-50 dark:bg-[#0F1729]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">صورة المنتج (من الجهاز أو رابط)</span>
                    {pImage && (
                      <button
                        type="button"
                        onClick={() => setPImage('')}
                        className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline"
                      >
                        إزالة الصورة
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] hover:border-orange-400 dark:hover:border-orange-500/70 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingImg ? 'جاري تجهيز الصورة...' : 'رفع من الجهاز'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProductFileUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={pImage}
                      onChange={(e) => setPImage(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>

                {/* Sizes Builder */}
                <div className="space-y-2 rounded-xl border border-slate-200 dark:border-[#24324D] p-3 bg-slate-50/70 dark:bg-[#0F1729]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      الأحجام والأسعار (اختياري)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPSizes((prev) => [...prev, { id: uid('sz_'), label: '', price: undefined }])
                      }
                      className="inline-flex items-center gap-1 text-xs font-bold text-orange-700 dark:text-orange-300"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      إضافة حجم
                    </button>
                  </div>
                  {pSizes.length > 0 && (
                    <p className="text-[11px] text-orange-800 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/10 border border-orange-200/80 dark:border-orange-500/25 rounded-lg px-2.5 py-1.5 leading-snug">
                      أدخل السعر النهائي لكل حجم مباشرة؛ يُخفى السعر المنفرد تلقائياً ويظهر للعميل «يبدأ من أقل سعر».
                    </p>
                  )}
                  {pSizes.map((sz, idx) => (
                    <div key={sz.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="مثال: وسط، كبير"
                        value={sz.label}
                        onChange={(e) =>
                          setPSizes((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                          )
                        }
                        className="flex-1 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        placeholder="السعر (ج.م)"
                        value={
                          typeof sz.price === 'number'
                            ? sz.price
                            : typeof sz.priceDelta === 'number'
                              ? sz.priceDelta
                              : ''
                        }
                        onChange={(e) => {
                          const raw = e.target.value;
                          const parsed = raw === '' ? undefined : Math.max(0, Number(raw));
                          setPSizes((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, price: parsed, priceDelta: parsed } : x
                            )
                          );
                        }}
                        className="w-24 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2 py-1.5 text-xs tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                      <button
                        type="button"
                        onClick={() => setPSizes((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 p-1"
                        aria-label="حذف الحجم"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Extras Builder */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">الإضافات (اختياري)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPExtras((prev) => [...prev, { id: uid('ex_'), label: '', price: 10 }])
                      }
                      className="inline-flex items-center gap-1 text-xs font-bold text-orange-700 dark:text-orange-300"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      إضافة خيار
                    </button>
                  </div>
                  {pExtras.map((ex, idx) => (
                    <div key={ex.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="مثال: جبنة زيادة"
                        value={ex.label}
                        onChange={(e) =>
                          setPExtras((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                          )
                        }
                        className="flex-1 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="السعر"
                        value={ex.price}
                        onChange={(e) =>
                          setPExtras((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, price: Math.max(0, Number(e.target.value) || 0) } : x
                            )
                          )
                        }
                        className="w-20 rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2 py-1.5 text-xs tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                      <button
                        type="button"
                        onClick={() => setPExtras((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 p-1"
                        aria-label="حذف الإضافة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">الأيقونة البديلة</div>
                  <div className="grid grid-cols-8 gap-1">
                    {PRODUCT_ICONS.slice(0, 24).map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setPIcon(ic)}
                        className={`h-8 rounded-lg border text-base flex items-center justify-center ${
                          pIcon === ic ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15' : 'border-slate-200 dark:border-[#24324D]'
                        }`}
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pAvail}
                    onChange={(e) => setPAvail(e.target.checked)}
                    className="w-4 h-4 accent-orange-600"
                  />
                  المنتج متوفر
                </label>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold"
                  >
                    {editProdId ? 'حفظ التعديلات' : 'إضافة المنتج'}
                  </button>
                  {editProdId && (
                    <button
                      type="button"
                      onClick={() => loadProductForm()}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 text-sm font-bold"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </form>
            )}
          </aside>
        </div>
      )}

      {/* TAB 5: COURIERS & COUPONS */}
      {tab === 'couriers' && (
        <div className="space-y-10">
          {/* Couriers section */}
          <section className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-2.5">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 font-display">مناديب التوصيل</h2>
              {db.couriers.map((c) => {
                const v = VEHICLES[c.vehicle] || VEHICLES.moto;
                const linkedAccount = c.uid
                  ? registeredCustomers.find((u) => u.uid === c.uid)
                  : undefined;
                const unsyncedCount = c.uid
                  ? db.orders.filter((o) => o.courierId === c.id && o.courierUid !== c.uid).length
                  : 0;
                const assignedCount = db.orders.filter((o) => o.courierId === c.id).length;
                return (
                  <div
                    key={c.id}
                    className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-[#19253D] flex items-center justify-center text-2xl">
                        {v.icon}
                      </span>
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                          <span>{c.name}</span>
                          {c.uid ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                              مربوط بحساب{linkedAccount ? `: ${linkedAccount.name}` : ' ✓'}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                              بانتظار ربط الحساب
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {v.name} · {c.phone || '—'}
                          {c.email ? ` · ${c.email}` : ''}
                          {` · ${assignedCount} طلب`}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {unsyncedCount > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await syncCourierOrders(c.id);
                            if (!res.ok && res.error) notify(res.error, 'err');
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30"
                        >
                          مزامنة {unsyncedCount} طلب
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const next = c.status === 'available' ? 'busy' : 'available';
                          const res = await setCourierStatus(c.id, next);
                          if (!res.ok && res.message) notify(res.message, 'err');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                          c.status === 'available'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                            : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30'
                        }`}
                      >
                        {COURIER_STATUS_LABELS[c.status]}
                      </button>
                      <button
                        type="button"
                        onClick={() => loadCourierForm(c)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324D] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2D4A]"
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: 'حذف المندوب',
                            message: `هل تريد حذف المندوب «${c.name}»؟`,
                            confirmLabel: 'نعم، حذف',
                            onConfirm: async () => {
                              const res = await deleteCourier(c.id);
                              if (!res.ok && res.message) notify(res.message, 'err');
                              if (editCourierId === c.id) loadCourierForm();
                            },
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-500/30 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/15"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <aside className="lg:col-span-5 bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-5">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100 mb-4">
                {editCourierId ? 'تعديل المندوب' : 'إضافة مندوب جديد'}
              </h3>
              <form onSubmit={handleSaveCourier} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الاسم *</label>
                  <input
                    type="text"
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">رقم الهاتف *</label>
                  <input
                    type="tel"
                    placeholder="01XXXXXXXXX"
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    البريد الإلكتروني لحساب Google{' '}
                    <span className="font-normal text-slate-400">(للربط التلقائي عند الدخول بـ Google)</span>
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    placeholder="courier@gmail.com"
                    value={cEmail}
                    onChange={(e) => setCEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    ربط مباشر بحساب مسجل{' '}
                    <span className="font-normal text-slate-400">(للدخول بالبريد/الهاتف بدون Google)</span>
                  </label>
                  <select
                    value={cUid}
                    onChange={(e) => setCUid(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] px-3 py-2 text-sm bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100"
                  >
                    <option value="">— بدون ربط مباشر (تلقائي عبر Google) —</option>
                    {registeredCustomers
                      .filter((u) => u.role !== 'admin')
                      .map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.name} — {u.phone || u.email || u.uid.slice(0, 8)}
                          {u.role === 'agent' ? ' (مندوب)' : ''}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الوسيلة</label>
                    <select
                      value={cVehicle}
                      onChange={(e) => setCVehicle(e.target.value as VehicleType)}
                      className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] px-3 py-2 text-sm bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    >
                      {Object.entries(VEHICLES).map(([k, val]) => (
                        <option key={k} value={k}>
                          {val.icon} {val.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الحالة</label>
                    <select
                      value={cStatus}
                      onChange={(e) => setCStatus(e.target.value as CourierStatus)}
                      className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] px-3 py-2 text-sm bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    >
                      <option value="available">متاح</option>
                      <option value="busy">مشغول</option>
                    </select>
                  </div>
                </div>
                {cError && <p className="text-xs font-bold text-red-600 dark:text-red-400">{cError}</p>}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold"
                  >
                    {editCourierId ? 'حفظ التعديلات' : 'إضافة المندوب'}
                  </button>
                  {editCourierId && (
                    <button
                      type="button"
                      onClick={() => loadCourierForm()}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 text-sm font-bold"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </form>
            </aside>
          </section>

          {/* Coupons section */}
          <section className="grid lg:grid-cols-12 gap-6 items-start pt-6 border-t border-slate-200 dark:border-[#24324D]">
            <div className="lg:col-span-7 space-y-2.5">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 font-display">كوبونات الخصم</h2>
              {db.coupons.map((cp) => (
                <div
                  key={cp.id}
                  className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-extrabold text-sm text-slate-900 dark:text-slate-100 tracking-wide">
                      {cp.code}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      خصم {cp.type === 'percent' ? `${cp.value}%` : fmtCurrency(cp.value)} · حد
                      أدنى {fmtCurrency(cp.minSubtotal)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleCouponActive(cp.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        cp.active
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                          : 'bg-slate-100 dark:bg-[#19253D] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {cp.active ? 'مفعل' : 'معطل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => loadCouponForm(cp)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324D] text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCoupon(cp.id)}
                      className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-500/30 text-xs font-bold text-red-700 dark:text-red-300"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <aside className="lg:col-span-5 bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-5">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100 mb-4">
                {editCouponId ? 'تعديل الكوبون' : 'إضافة كوبون خصم'}
              </h3>
              <form onSubmit={handleSaveCoupon} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الكود *</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={cpCode}
                    onChange={(e) => setCpCode(e.target.value.toUpperCase())}
                    placeholder="SAVE20"
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">النوع</label>
                    <select
                      value={cpType}
                      onChange={(e) => setCpType(e.target.value as 'percent' | 'fixed')}
                      className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] px-2.5 py-2 text-xs bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    >
                      <option value="percent">نسبة %</option>
                      <option value="fixed">مبلغ ثابت</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">القيمة</label>
                    <input
                      type="number"
                      min={1}
                      value={cpValue}
                      onChange={(e) => setCpValue(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-2 text-xs tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الحد الأدنى</label>
                    <input
                      type="number"
                      min={0}
                      value={cpMin}
                      onChange={(e) => setCpMin(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-2 text-xs tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cpActive}
                    onChange={(e) => setCpActive(e.target.checked)}
                    className="w-4 h-4 accent-orange-600"
                  />
                  الكوبون مفعل
                </label>
                {cpError && <p className="text-xs font-bold text-red-600 dark:text-red-400">{cpError}</p>}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold"
                  >
                    {editCouponId ? 'حفظ التعديلات' : 'إضافة الكوبون'}
                  </button>
                  {editCouponId && (
                    <button
                      type="button"
                      onClick={() => loadCouponForm()}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 text-sm font-bold"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </form>
            </aside>
          </section>
        </div>
      )}

      {/* TAB: AGENT APPLICATIONS */}
      {tab === 'agents' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 font-display">
                طلبات الانضمام كمندوب توصيل
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                راجع بيانات المتقدمين، تواصل معهم لتحديد موعد المقابلة، ثم وافق لتفعيل حساب المندوب فوراً.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-[#19253D] rounded-xl">
              {[
                { id: 'pending', label: `قيد المراجعة (${pendingAgentAppsCount})` },
                {
                  id: 'approved',
                  label: `مقبول (${agentApplications.filter((a) => a.status === 'approved').length})`,
                },
                {
                  id: 'rejected',
                  label: `مرفوض (${agentApplications.filter((a) => a.status === 'rejected').length})`,
                },
                { id: 'all', label: `الكل (${agentApplications.length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAgentAppFilter(f.id as typeof agentAppFilter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    agentAppFilter === f.id
                      ? 'bg-white dark:bg-[#131D31] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredAgentApps.length === 0 ? (
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-10 text-center text-slate-500 dark:text-slate-400 text-sm">
              لا توجد طلبات مناديب في هذا القسم حالياً.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredAgentApps.map((app) => {
                const v = VEHICLES[app.vehicle] || VEHICLES.moto;
                const busy = agentReviewBusyId === app.uid;
                return (
                  <div
                    key={app.uid}
                    className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-[#19253D] flex items-center justify-center text-2xl shrink-0">
                          {v.icon}
                        </div>
                        <div>
                          <div className="font-extrabold text-base text-slate-900 dark:text-slate-100">{app.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {v.name} · {fmtDate(app.createdAt)}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-md ${
                          app.status === 'approved'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : app.status === 'rejected'
                              ? 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                              : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {app.status === 'approved'
                          ? 'مقبول ومفعل'
                          : app.status === 'rejected'
                            ? 'مرفوض'
                            : 'قيد المراجعة'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs bg-slate-50 dark:bg-[#0F1729] rounded-xl p-3 border border-slate-200 dark:border-[#24324D]">
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                        <a
                          href={`tel:${app.phone}`}
                          className="font-bold text-orange-700 dark:text-orange-300 hover:underline tabular-nums"
                        >
                          {app.phone}
                        </a>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{app.area}</span>
                      </div>
                      {app.email && (
                        <div dir="ltr" className="col-span-2 text-slate-600 dark:text-slate-300 truncate text-right">
                          {app.email}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {app.status !== 'approved' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setAgentReviewBusyId(app.uid);
                            try {
                              await approveAgentApplication(app.uid);
                            } finally {
                              setAgentReviewBusyId(null);
                            }
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{busy ? 'جاري التفعيل...' : 'قبول وتفعيل كمندوب'}</span>
                        </button>
                      )}

                      {app.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            askConfirm({
                              title: 'رفض طلب المندوب',
                              message: `هل تريد رفض طلب انضمام «${app.name}»؟`,
                              confirmLabel: 'نعم، رفض الطلب',
                              onConfirm: async () => {
                                setAgentReviewBusyId(app.uid);
                                try {
                                  await rejectAgentApplication(app.uid);
                                } finally {
                                  setAgentReviewBusyId(null);
                                }
                              },
                            })
                          }
                          className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/15 disabled:opacity-60 text-xs font-bold"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>رفض</span>
                        </button>
                      )}

                      <a
                        href={`tel:${app.phone}`}
                        className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2D4A] text-xs font-bold"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>اتصال</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: STAFF TEAM (OWNER ONLY) */}
      {tab === 'staff' && session.isOwner && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-extrabold text-sm text-slate-900 dark:text-slate-100">
                    المالك الرئيسي للمنصة (Super Admin)
                  </div>
                  <div dir="ltr" className="text-xs text-amber-900 dark:text-amber-200 font-bold">
                    {ownerEmail}
                  </div>
                </div>
              </div>
              <span className="text-xs font-bold text-amber-900 dark:text-amber-200 bg-white/80 dark:bg-[#19253D]/90 px-3 py-1 rounded-lg border border-amber-200 dark:border-amber-500/30">
                تحكم كامل حصري
              </span>
            </div>

            {staffInvites.length === 0 ? (
              <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-8 text-center text-slate-500 dark:text-slate-400 text-sm">
                لم تقم بإضافة أي موظفين أو مديرين مساعدين بعد. أضف حساب Google لأي عامل من النموذج المجاور ليعمل معك بصلاحية محكومة منك بالكامل.
              </div>
            ) : (
              staffInvites.map((staff) => {
                const activated = adminMembers.some(
                  (a) => a.email.toLowerCase() === staff.email.toLowerCase()
                );
                return (
                  <div
                    key={staff.email}
                    className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-sm text-slate-900 dark:text-slate-100">{staff.name}</strong>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                            staff.active
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {staff.active ? 'مفعل' : 'موقوف'}
                        </span>
                        {activated && (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            مسجل الدخول
                          </span>
                        )}
                      </div>
                      <div dir="ltr" className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {staff.email}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void toggleStaffActive(staff.email)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                          staff.active
                            ? 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/25'
                            : 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
                        }`}
                      >
                        {staff.active ? 'إيقاف مؤقت' : 'تفعيل'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: 'سحب صلاحية الموظف',
                            message: `حذف «${staff.name}» (${staff.email}) وسحب صلاحية دخوله للإدارة فوراً؟`,
                            confirmLabel: 'نعم، سحب الصلاحية',
                            onConfirm: () => {
                              void removeStaffMember(staff.email);
                            },
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-500/30 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/15"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <aside className="lg:col-span-5 bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-5 sticky top-20 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-orange-600 dark:text-orange-400" />
              <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100">
                إضافة موظف أو شريك للإدارة
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              أدخل اسم الموظف وبريد Google الخاص به. سيتمكن من إدارة المتاجر والمنتجات والطلبات بمجرد تسجيل الدخول، بينما تظل صلاحية إدارة الفريق والإعدادات العامة محصورة في حسابك وحدك.
            </p>
            <form onSubmit={handleSaveStaffInvite} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">اسم الموظف *</label>
                <input
                  type="text"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="مثال: أحمد محمد"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  بريد Google الإلكتروني *
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="worker@gmail.com"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>
              {staffError && <p className="text-xs font-bold text-red-600 dark:text-red-400">{staffError}</p>}
              <button
                type="submit"
                disabled={staffBusy}
                className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {staffBusy ? 'جاري الإضافة...' : 'منح صلاحية الإدارة'}
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* TAB 7: GLOBAL STORE SETTINGS (OWNER ONLY) */}
      {tab === 'settings' && session.isOwner && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveStoreSettings}
            className="lg:col-span-8 bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-6 space-y-4"
          >
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 font-display">
                الإعدادات العامة للمنصة
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                تُطبق هذه الإعدادات مباشرة على جميع المستخدمين والعملاء عبر السحابة
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  اسم المنصة / المتجر *
                </label>
                <input
                  type="text"
                  value={stStoreName}
                  onChange={(e) => setStStoreName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  حد التوصيل المجاني (ج.م · 0 لتعطيله)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={stFreeFrom}
                  onChange={(e) => setStFreeFrom(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                الوصف / الشعار التعريفي
              </label>
              <input
                type="text"
                value={stTagline}
                onChange={(e) => setStTagline(e.target.value)}
                placeholder="توصيل سريع إلى باب بيتك · الدفع عند الاستلام"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                شريط الإعلان العلوي للزوار (اختياري)
              </label>
              <input
                type="text"
                maxLength={200}
                value={stAnnouncement}
                onChange={(e) => setStAnnouncement(e.target.value)}
                placeholder="مثال: خصم 15% اليوم بكود SARI310 على جميع الطلبات!"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  رقم هاتف الدعم الفني (اختياري)
                </label>
                <input
                  type="tel"
                  value={stSupportPhone}
                  onChange={(e) => setStSupportPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <label className="flex items-center gap-2.5 pt-4 text-sm font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={stAccepting}
                  onChange={(e) => setStAccepting(e.target.checked)}
                  className="w-4 h-4 accent-orange-600"
                />
                استقبال الطلبات مفتوح الآن
              </label>
            </div>

            {stError && <p className="text-xs font-bold text-red-600 dark:text-red-400">{stError}</p>}

            <div className="pt-2">
              <button
                type="submit"
                disabled={stSaving}
                className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {stSaving ? 'جاري الحفظ...' : 'حفظ الإعدادات العامة'}
              </button>
            </div>
          </form>

          <aside className="lg:col-span-4 bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-6 space-y-4">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100">توسيع الانتشار</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              شارك رابط متجرك المباشر عبر واتساب أو فيسبوك أو تيك توك لجذب العملاء الجدد بسرعة.
            </p>
            <button
              type="button"
              onClick={() => void shareApp()}
              className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4" />
              مشاركة رابط المتجر الآن
            </button>
          </aside>
        </div>
      )}

      {/* TAB: SUPPORT, COMPLAINTS, INQUIRIES & ROBOT KNOWLEDGE BASE */}
      {tab === 'support' && (
        <AdminSupportTab
          onGoSettings={session.isOwner ? () => setTab('settings') : undefined}
        />
      )}

      <CustomerDataProcessorModal
        open={dataProcessorOpen}
        onClose={() => setDataProcessorOpen(false)}
        liveCustomersCount={(filteredCustomers.length ? filteredCustomers : roleFilteredUsers).length}
        onLoadLiveCustomers={() =>
          buildLiveCustomerExportRows(
            filteredCustomers.length ? filteredCustomers : roleFilteredUsers,
            db.orders,
            db.reviews,
            db.shops,
            PAYMENT_METHOD_LABELS
          )
        }
        notify={notify}
      />
    </div>
  );
}
