import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  ExternalLink,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Navigation,
  Phone,
  Radio,
  Star,
  Truck,
} from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { fmtCurrency, fmtDate, STATUS_LABELS, VEHICLES } from '../utils/format';
import {
  buildCourierArrivedWhatsAppMessage,
  buildDirectionsUrl,
  buildWhatsAppUrl,
  getOrderWhatsAppPhone,
  haversineMeters,
} from '../utils/whatsapp';
import { CourierNavigationModal, LiveOrderMap } from './LocationMap';
import { OrderMessagesPanel } from './OrderMessagesPanel';
import { OrderStepper } from './OrderStepper';
import { PaymentMethodBadge } from './PaymentLogos';

export function CourierView() {
  const {
    db,
    session,
    storeSettings,
    getCourier,
    signInWithGoogle,
    signOutUser,
    advanceOrderStatus,
    updateCourierLocation,
    markCourierArrivedAtDoor,
    setCourierStatus,
    notify,
  } = useMarket();

  const [busy, setBusy] = useState(false);
  const [adminSelectedCourierId, setAdminSelectedCourierId] = useState<string>('');
  const [liveOrderId, setLiveOrderId] = useState<string | null>(null);
  const [arrivingOrderId, setArrivingOrderId] = useState<string | null>(null);
  const [sendingGpsId, setSendingGpsId] = useState<string | null>(null);
  const [navModalOrderId, setNavModalOrderId] = useState<string | null>(null);
  const [openChatOrderId, setOpenChatOrderId] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastSentRef = useRef<{ lat: number; lng: number; ts: number } | null>(null);

  const effectiveCourierId = useMemo(() => {
    if (session.courierId) return session.courierId;
    if (session.isAdmin && db.couriers.length > 0) {
      if (adminSelectedCourierId && db.couriers.some((c) => c.id === adminSelectedCourierId)) {
        return adminSelectedCourierId;
      }
      return db.couriers[0].id;
    }
    return '';
  }, [adminSelectedCourierId, db.couriers, session.courierId, session.isAdmin]);

  const activeCourier = effectiveCourierId ? getCourier(effectiveCourierId) : undefined;

  const assignedOrders = useMemo(() => {
    if (!activeCourier) return [];
    return db.orders.filter(
      (o) =>
        o.courierId === activeCourier.id ||
        (session.isAdmin
          ? Boolean(activeCourier.uid) && o.courierUid === activeCourier.uid
          : o.courierUid === session.uid)
    );
  }, [activeCourier, db.orders, session.isAdmin, session.uid]);

  const activeQueue = assignedOrders.filter((o) => o.status >= 0 && o.status < 3);
  const completedHistory = assignedOrders.filter((o) => o.status === 3 || o.status === -1);

  // Stop live GPS watch cleanly on unmount or when order is no longer active
  useEffect(() => {
    if (!liveOrderId) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    const stillActive = activeQueue.some((o) => o.id === liveOrderId);
    if (!stillActive) {
      setLiveOrderId(null);
      return;
    }

    if (!navigator.geolocation) {
      notify('جهازك لا يدعم مشاركة الموقع المباشر (GPS)', 'err');
      setLiveOrderId(null);
      return;
    }

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const now = Date.now();
        const prev = lastSentRef.current;
        const movedEnough =
          !prev || haversineMeters({ lat: prev.lat, lng: prev.lng }, { lat, lng }) >= 15;
        const waitedEnough = !prev || now - prev.ts >= 12000;
        if (movedEnough && waitedEnough) {
          lastSentRef.current = { lat, lng, ts: now };
          void updateCourierLocation(liveOrderId, lat, lng);
        }
      },
      () => {
        notify('تعذر قراءة موقعك — تأكد من تفعيل GPS وصلاحية الموقع للمتصفح', 'err');
        setLiveOrderId(null);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 }
    );
    watchIdRef.current = id;

    return () => {
      navigator.geolocation.clearWatch(id);
      watchIdRef.current = null;
    };
  }, [activeQueue, liveOrderId, notify, updateCourierLocation]);

  const sendSingleLocation = (orderId: string) => {
    if (!navigator.geolocation) {
      notify('جهازك لا يدعم تحديد الموقع (GPS)', 'err');
      return;
    }
    setSendingGpsId(orderId);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const ok = await updateCourierLocation(
            orderId,
            pos.coords.latitude,
            pos.coords.longitude
          );
          if (ok) {
            lastSentRef.current = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              ts: Date.now(),
            };
            notify('تم إرسال موقعك الحالي للعميل بنجاح ✓', 'ok');
          }
        } finally {
          setSendingGpsId(null);
        }
      },
      () => {
        setSendingGpsId(null);
        notify('تعذر تحديد موقعك. تأكد من تفعيل GPS.', 'err');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  if (!session.authReady) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          جاري التحقق من الحساب...
        </div>
      </div>
    );
  }

  if (!session.uid) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-400 flex items-center justify-center">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
                بوابة مندوب التوصيل
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                سجّل دخولك بحساب Google المرتبط بملفك لمتابعة الطلبات وتحديث مراحل التسليم
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await signInWithGoogle();
              setBusy(false);
            }}
            className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>{busy ? 'جاري التحقق...' : 'تسجيل الدخول'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (!activeCourier) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center mx-auto">
            <Truck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
            {session.isAdmin && db.couriers.length === 0
              ? 'لا يوجد مناديب مسجلون بعد'
              : 'الحساب غير مربوط بملف مندوب نشط'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {session.isAdmin && db.couriers.length === 0
              ? 'أضف مندوباً أولاً من لوحة الإدارة ← تبويب «المناديب» لتظهر بوابته وطلباته هنا.'
              : 'لم يتم العثور على ملف توصيل نشط مرتبط بهذا الحساب حالياً.'}
          </p>
          {!session.isAdmin && (
            <div className="rounded-xl bg-slate-50 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 text-right space-y-1">
              <div>
                البريد الحالي:{' '}
                <strong dir="ltr" className="text-slate-900 dark:text-slate-100">
                  {session.email || '—'}
                </strong>
              </div>
              {!session.emailVerified && (
                <p className="text-amber-700 dark:text-amber-300 font-medium">
                  إذا سجّلت بالبريد وكلمة المرور بدون Google، فاطلب من الإدارة ربط حسابك مباشرة من
                  نموذج تعديل المندوب في لوحة التحكم، أو سجّل الدخول بنفس البريد عبر Google.
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {session.isAdmin && (
              <a
                href="#/admin"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold"
              >
                فتح لوحة الإدارة
              </a>
            )}
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19253D] text-xs font-bold"
            >
              <LogOut className="w-4 h-4" />
              تسجيل الخروج
            </button>
          </div>
        </div>
      </div>
    );
  }

  const v = VEHICLES[activeCourier.vehicle] || VEHICLES.moto;
  const rating =
    activeCourier.ratingCount > 0
      ? (activeCourier.ratingSum / activeCourier.ratingCount).toFixed(1)
      : null;

  const handleToggleAvailability = async () => {
    const next = activeCourier.status === 'available' ? 'busy' : 'available';
    const res = await setCourierStatus(activeCourier.id, next);
    if (!res.ok && res.message) {
      notify(res.message, 'err');
    } else {
      notify(next === 'available' ? 'حالتك الآن: متاح للطلبات' : 'حالتك الآن: مشغول');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3.5 sm:py-7 space-y-4 sm:space-y-6">
      {session.isAdmin && !session.courierId && (
        <div className="bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="text-xs font-bold text-sky-800 dark:text-sky-200">
            معاينة الإدارة لبوابة المندوب: تعرض حالياً ملف «{activeCourier.name}» وطلباته.
          </div>
          {db.couriers.length > 1 && (
            <select
              aria-label="اختيار المندوب"
              value={activeCourier.id}
              onChange={(e) => setAdminSelectedCourierId(e.target.value)}
              className="rounded-xl border border-sky-300 dark:border-sky-500/40 bg-white dark:bg-[#19253D] px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-slate-100"
            >
              {db.couriers.map((c) => {
                const count = db.orders.filter(
                  (o) =>
                    (o.courierId === c.id || (Boolean(c.uid) && o.courierUid === c.uid)) &&
                    o.status >= 0 &&
                    o.status < 3
                ).length;
                return (
                  <option key={c.id} value={c.id}>
                    {c.name} ({count} جارية)
                  </option>
                );
              })}
            </select>
          )}
        </div>
      )}

      <header className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-orange-50 dark:bg-orange-500/15 flex items-center justify-center text-xl sm:text-3xl shrink-0">
            {v.icon}
          </div>
          <div>
            <h1 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
              {activeCourier.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              <span>{v.name}</span>
              <span>·</span>
              <span>{activeCourier.phone || session.email}</span>
              {rating && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400 font-bold">
                    <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-amber-500 text-amber-500" />
                    {rating} ({activeCourier.ratingCount})
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleAvailability()}
            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold border transition-colors ${
              activeCourier.status === 'available'
                ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/25'
            }`}
          >
            {activeCourier.status === 'available' ? 'متاح لاستلام طلبات' : 'مشغول حالياً'}
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19253D] text-[11px] sm:text-xs font-bold"
          >
            <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            خروج
          </button>
        </div>
      </header>

      <section className="space-y-2.5 sm:space-y-3">
        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 font-display tabular-nums">
          الطلبات الجارية الموكلة إليك ({activeQueue.length})
        </h2>

        {activeQueue.length === 0 ? (
          <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-6 sm:p-10 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            لا توجد طلبات نشطة حالياً. ستظهر هنا فور تأكيد العملاء لطلبات جديدة.
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {activeQueue.map((order) => {
              const nextLabel = STATUS_LABELS[order.status + 1];
              return (
                <article
                  key={order.id}
                  className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 sm:p-5 space-y-3 sm:space-y-4"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <strong className="text-sm sm:text-base text-slate-900 dark:text-slate-100 tabular-nums">{order.no}</strong>
                      <span className="text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300">
                        {STATUS_LABELS[order.status]}
                      </span>
                    </div>
                    <time className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {fmtDate(order.createdAt)}
                    </time>
                  </div>

                  <OrderStepper order={order} />

                  <div className="grid sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F1729] rounded-xl p-2.5 sm:p-3.5 border border-slate-200 dark:border-[#24324D]">
                    <div className="flex items-start gap-2">
                      <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
                      <div className="space-y-1">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{order.customer}</div>
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={`tel:${order.phone}`}
                            className="text-[11px] sm:text-xs text-orange-700 dark:text-orange-400 font-bold tabular-nums hover:underline"
                          >
                            {order.phone}
                          </a>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                              order.phoneHasWhatsApp === false
                                ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                                : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                            }`}
                          >
                            {order.phoneHasWhatsApp === false ? 'اتصال فقط' : 'واتساب ✓'}
                          </span>
                        </div>
                        {order.phoneHasWhatsApp === false && order.whatsappPhone && (
                          <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold tabular-nums">
                            واتساب بديل: {order.whatsappPhone}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
                      <div>
                        <div className="text-slate-800 dark:text-slate-200">{order.address}</div>
                        {order.orderNote && (
                          <div className="text-[11px] sm:text-xs text-orange-700 dark:text-orange-400 font-medium mt-0.5">
                            ملاحظة: {order.orderNote}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Live GPS Location Sharing & inDrive-style Navigation */}
                  <div className="rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#0F1729] p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setNavModalOrderId(order.id);
                          if (liveOrderId !== order.id) {
                            lastSentRef.current = null;
                            setLiveOrderId(order.id);
                            sendSingleLocation(order.id);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition-colors"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>فتح شاشة الملاحة (الطرق الأسرع)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (liveOrderId === order.id) {
                            setLiveOrderId(null);
                            notify('تم إيقاف البث المباشر للموقع');
                          } else {
                            lastSentRef.current = null;
                            setLiveOrderId(order.id);
                            sendSingleLocation(order.id);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                          liveOrderId === order.id
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                            : 'bg-slate-900 dark:bg-orange-600 border-slate-900 dark:border-orange-600 text-white hover:bg-slate-800 dark:hover:bg-orange-700'
                        }`}
                      >
                        <Radio className={`w-3.5 h-3.5 ${liveOrderId === order.id ? 'animate-pulse' : ''}`} />
                        <span>
                          {liveOrderId === order.id
                            ? 'مشاركة موقعك نشطة (إيقاف)'
                            : 'مشاركة موقعي للعميل'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setOpenChatOrderId((prev) => (prev === order.id ? null : order.id))
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                          openChatOrderId === order.id
                            ? 'bg-orange-600 border-orange-600 text-white'
                            : 'bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-500/30 text-orange-800 dark:text-orange-300 hover:bg-orange-100 dark:hover:bg-orange-500/25'
                        }`}
                      >
                        <MessageSquareText className="w-3.5 h-3.5" />
                        <span>{openChatOrderId === order.id ? 'إخفاء الرسائل' : 'رسائل العميل'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={sendingGpsId === order.id}
                        onClick={() => sendSingleLocation(order.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#24324D] bg-slate-50 dark:bg-[#19253D] hover:bg-slate-100 dark:hover:bg-[#24324D] disabled:opacity-60 text-slate-800 dark:text-slate-100 text-xs font-bold"
                      >
                        <MapPin className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                        <span>{sendingGpsId === order.id ? 'جاري التحديد...' : 'تحديث موقعي الآن'}</span>
                      </button>

                      {order.customerLocation && (
                        <a
                          href={buildDirectionsUrl(order.customerLocation, order.courierLocation || null)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-orange-200 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/15 hover:bg-orange-100 dark:hover:bg-orange-500/25 text-orange-800 dark:text-orange-300 text-xs font-bold"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>خرائط جوجل</span>
                        </a>
                      )}
                    </div>
                    {(order.customerLocation || order.courierLocation) && (
                      <LiveOrderMap
                        order={order}
                        heightClass="h-56"
                        viewer="courier"
                        onOpenFullscreen={() => {
                          setNavModalOrderId(order.id);
                          if (liveOrderId !== order.id) {
                            lastSentRef.current = null;
                            setLiveOrderId(order.id);
                            sendSingleLocation(order.id);
                          }
                        }}
                      />
                    )}
                  </div>

                  {openChatOrderId === order.id && (
                    <OrderMessagesPanel
                      orderId={order.id}
                      viewerRole={session.isAdmin && !session.courierId ? 'admin' : 'courier'}
                      orderActive
                      compact
                    />
                  )}

                  <div className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span>
                          {item.icon} {item.name} × {item.qty} ({item.shopName})
                          {item.sizeLabel ? ` · ${item.sizeLabel}` : ''}
                        </span>
                        <span className="tabular-nums font-bold text-slate-900 dark:text-slate-100">
                          {fmtCurrency(item.unitPrice * item.qty)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between flex-wrap gap-2.5 sm:gap-3 pt-2.5 sm:pt-3 border-t border-dashed border-slate-200 dark:border-[#24324D]">
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                      <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                        {order.paymentMethod && order.paymentMethod !== 'cash' ? 'إجمالي الطلب:' : 'المطلوب تحصيله:'}
                      </span>
                      <strong className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                        {fmtCurrency(order.total)}
                      </strong>
                      <PaymentMethodBadge method={order.paymentMethod} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const waPhone = getOrderWhatsAppPhone(order);
                        const waArrivedUrl = waPhone
                          ? buildWhatsAppUrl(
                              waPhone,
                              buildCourierArrivedWhatsAppMessage(order, storeSettings.storeName)
                            )
                          : '';
                        return (
                          <>
                            <button
                              type="button"
                              disabled={arrivingOrderId === order.id}
                              onClick={async () => {
                                setArrivingOrderId(order.id);
                                try {
                                  await markCourierArrivedAtDoor(order.id);
                                } finally {
                                  setArrivingOrderId(null);
                                }
                              }}
                              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                                order.arrivedAtDoorAt
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                                  : 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/25'
                              }`}
                            >
                              <BellRing className="w-3.5 h-3.5" />
                              <span>
                                {order.arrivedAtDoorAt ? 'تم إشعار الوصول ✓' : 'أنا قدام الباب'}
                              </span>
                            </button>

                            {waArrivedUrl && (
                              <a
                                href={waArrivedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>واتساب: وصلت للباب</span>
                              </a>
                            )}
                          </>
                        );
                      })()}

                      <button
                        type="button"
                        onClick={() => void advanceOrderStatus(order.id)}
                        className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 text-white text-xs sm:text-sm font-bold transition-colors"
                      >
                        {order.status === 2 ? (
                          <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        ) : (
                          <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        )}
                        <span>تحديث إلى: {nextLabel}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {completedHistory.length > 0 && (
        <section className="space-y-2.5 sm:space-y-3">
          <h2 className="text-sm sm:text-base font-bold text-slate-700 dark:text-slate-200 tabular-nums">
            سجل التوصيلات السابقة ({completedHistory.length})
          </h2>
          <div className="space-y-2">
            {completedHistory.map((order) => (
              <div
                key={order.id}
                className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-xl p-3 sm:p-4 flex items-center justify-between flex-wrap gap-2.5 sm:gap-3 text-xs sm:text-sm"
              >
                <div className="text-slate-900 dark:text-slate-100">
                  <strong className="tabular-nums">{order.no}</strong> ·{' '}
                  <span>{order.customer}</span>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {fmtDate(order.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-3">
                  <span
                    className={`text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded-md ${
                      order.status === 3
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                    }`}
                  >
                    {STATUS_LABELS[order.status]}
                  </span>
                  <strong className="tabular-nums text-slate-900 dark:text-slate-100">{fmtCurrency(order.total)}</strong>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {(() => {
        const navOrder = navModalOrderId
          ? activeQueue.find((o) => o.id === navModalOrderId)
          : undefined;
        if (!navOrder) return null;
        return (
          <CourierNavigationModal
            order={navOrder}
            storeName={storeSettings.storeName}
            isLiveSharing={liveOrderId === navOrder.id}
            sendingGps={sendingGpsId === navOrder.id}
            arriving={arrivingOrderId === navOrder.id}
            onToggleLive={() => {
              if (liveOrderId === navOrder.id) {
                setLiveOrderId(null);
                notify('تم إيقاف البث المباشر للموقع');
              } else {
                lastSentRef.current = null;
                setLiveOrderId(navOrder.id);
                sendSingleLocation(navOrder.id);
              }
            }}
            onSendSingleGps={() => sendSingleLocation(navOrder.id)}
            onMarkArrived={async () => {
              setArrivingOrderId(navOrder.id);
              try {
                await markCourierArrivedAtDoor(navOrder.id);
              } finally {
                setArrivingOrderId(null);
              }
            }}
            onAdvanceStatus={() => void advanceOrderStatus(navOrder.id)}
            onClose={() => setNavModalOrderId(null)}
          />
        );
      })()}
    </div>
  );
}
