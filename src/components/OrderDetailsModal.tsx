import React, { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Copy,
  Crosshair,
  MapPin,
  MessageCircle,
  RotateCcw,
  Star,
  XCircle,
} from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import type { DeliveryTimeStatus, GeoPoint } from '../types/market';
import { fmtCurrency, fmtDate, STATUS_LABELS, VEHICLES } from '../utils/format';
import {
  buildOrderPlacedWhatsAppMessage,
  buildWhatsAppUrl,
  getOrderWhatsAppPhone,
} from '../utils/whatsapp';
import { DeliveryLocationPicker, LiveOrderMap } from './LocationMap';
import { OrderMessagesPanel } from './OrderMessagesPanel';
import { OrderStepper } from './OrderStepper';
import { PaymentMethodBadge } from './PaymentLogos';
import { ModalShell } from './ToastAndConfirm';

export function OrderDetailsModal({
  orderId,
  fresh = false,
  onClose,
  onOpenCart,
}: {
  orderId: string;
  fresh?: boolean;
  onClose: () => void;
  onOpenCart: () => void;
}) {
  const {
    getOrder,
    storeSettings,
    cancelOrder,
    reorderFromOrder,
    submitReview,
    updateOrderCustomerLocation,
    notify,
    askConfirm,
  } = useMarket();
  const order = getOrder(orderId);

  const [shopRating, setShopRating] = useState(5);
  const [courierRating, setCourierRating] = useState(5);
  const [deliveryTimeStatus, setDeliveryTimeStatus] = useState<DeliveryTimeStatus>('on_time');
  const [delayDetails, setDelayDetails] = useState('');
  const [complaint, setComplaint] = useState('');
  const [showComplaint, setShowComplaint] = useState(false);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [showPinEditor, setShowPinEditor] = useState(false);
  const [draftPin, setDraftPin] = useState<GeoPoint | null>(null);
  const [savingPin, setSavingPin] = useState(false);
  const [quickLocating, setQuickLocating] = useState(false);

  if (!order) return null;

  const vehicle = VEHICLES[order.courierVehicle] || VEHICLES.moto;
  const isActive = order.status >= 0 && order.status < 3;
  const canCancel = order.status === 0;
  const canReview = order.status === 3 && !order.reviewed;
  const waTargetPhone = getOrderWhatsAppPhone(order);
  const waOrderMessage = buildOrderPlacedWhatsAppMessage(order, storeSettings.storeName);
  const waOrderUrl = waTargetPhone ? buildWhatsAppUrl(waTargetPhone, waOrderMessage) : '';

  const copyOrderMessage = async () => {
    try {
      await navigator.clipboard.writeText(waOrderMessage);
      notify('تم نسخ رسالة تفاصيل الطلب ✓', 'ok');
    } catch {
      notify('تعذر النسخ تلقائياً', 'err');
    }
  };

  const handleSaveCustomerPin = async () => {
    if (!draftPin) return;
    setSavingPin(true);
    try {
      const ok = await updateOrderCustomerLocation(order.id, draftPin);
      if (ok) {
        setShowPinEditor(false);
      }
    } finally {
      setSavingPin(false);
    }
  };

  const handleQuickSendLocation = () => {
    if (!navigator.geolocation) {
      setDraftPin(order.customerLocation || null);
      setShowPinEditor(true);
      notify('المتصفح لا يدعم GPS — حدد موقعك على الخريطة يدوياً.', 'err');
      return;
    }
    setQuickLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const next: GeoPoint = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          };
          const ok = await updateOrderCustomerLocation(order.id, next);
          if (ok) {
            setShowPinEditor(false);
            notify('تم إرسال موقعك الحالي للمندوب بنجاح ✓', 'ok');
          }
        } finally {
          setQuickLocating(false);
        }
      },
      () => {
        setQuickLocating(false);
        setDraftPin(order.customerLocation || null);
        setShowPinEditor(true);
        notify('تعذر تحديد موقعك تلقائياً — اضغط على الخريطة لتحديد الدبوس.', 'err');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 }
    );
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingReview) return;
    setSubmittingReview(true);
    try {
      await submitReview({
        orderId: order.id,
        shopRating,
        courierRating,
        comment,
        deliveryTimeStatus,
        delayDetails: deliveryTimeStatus === 'late' ? delayDetails : '',
        complaint: showComplaint ? complaint : '',
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <ModalShell
      title={fresh ? 'تم تأكيد طلبك' : `متابعة الطلب ${order.no}`}
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={
        <>
          <div className="flex items-center gap-2">
            <a
              href="#/orders"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#24324D] text-xs font-bold"
            >
              سجل الطلبات
            </a>
            <button
              type="button"
              onClick={() => {
                reorderFromOrder(order.id);
                onClose();
                onOpenCart();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 text-white text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              إعادة الطلب
            </button>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            تم الطلب {fmtDate(order.createdAt)}
          </span>
        </>
      }
    >
      <div className="space-y-4">
        {fresh && (
          <div className="text-center py-2">
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-2">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">شكراً لك يا {order.customer}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
              رقم طلبك <strong>{order.no}</strong> — سيتواصل معك المندوب على {order.phone}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between flex-wrap gap-2">
          <strong className="text-base text-slate-900 dark:text-slate-100 tabular-nums">{order.no}</strong>
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-md ${
              order.status === 3
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : order.status === -1
                  ? 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                  : 'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300'
            }`}
          >
            {STATUS_LABELS[order.status]}
          </span>
        </div>

        {/* Arrived at Door Real-Time Alert */}
        {isActive && order.arrivedAtDoorAt && (
          <div className="rounded-2xl bg-emerald-600 text-white p-4 flex items-center gap-3 shadow-md">
            <span className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 animate-bounce" />
            </span>
            <div>
              <div className="font-extrabold text-sm sm:text-base">
                المندوب ({order.courierName}) وصل أمام الباب الآن!
              </div>
              <div className="text-xs text-emerald-100 mt-0.5">
                من فضلك استلم طلبك الآن. لو محتاج تتواصل مع المندوب راسله أو انتظر مكالمته.
              </div>
            </div>
          </div>
        )}

        {/* WhatsApp Order Confirmation & Receipt Card */}
        {(fresh || isActive) && (
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <div className="text-xs sm:text-sm font-extrabold text-emerald-950 dark:text-emerald-200">
                  رسالة تفاصيل الطلب على واتساب
                </div>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                  order.phoneHasWhatsApp === false
                    ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                    : 'bg-white dark:bg-[#19253D] text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                }`}
              >
                {order.phoneHasWhatsApp === false
                  ? order.whatsappPhone
                    ? `واتساب بديل: ${order.whatsappPhone}`
                    : 'الرقم الأساسي: اتصال فقط'
                  : `واتساب: ${order.phone}`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {waOrderUrl && (
                <a
                  href={waOrderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>إرسال الفاتورة على واتساب</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => void copyOrderMessage()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#19253D] border border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-100/60 dark:hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ رسالة الطلب</span>
              </button>
            </div>
          </div>
        )}

        <OrderStepper order={order} />

        {/* Live Order Tracking Map */}
        {isActive && (
          <div className="rounded-2xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#0F1729] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                <span>تتبع مسار طلبك مباشرة على الخريطة</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={quickLocating}
                  onClick={handleQuickSendLocation}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-bold transition-colors"
                >
                  <Crosshair className={`w-3 h-3 ${quickLocating ? 'animate-spin' : ''}`} />
                  <span>
                    {quickLocating
                      ? 'جاري التحديد...'
                      : order.customerLocation
                        ? 'تحديث موقعي'
                        : 'إرسال موقعي الآن'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftPin(order.customerLocation || null);
                    setShowPinEditor((v) => !v);
                  }}
                  className="text-[11px] font-bold text-orange-700 dark:text-orange-400 hover:underline px-1.5"
                >
                  {showPinEditor ? 'إغلاق التعديل' : 'تعديل على الخريطة'}
                </button>
              </div>
            </div>

            {showPinEditor ? (
              <div className="space-y-2">
                <DeliveryLocationPicker
                  value={draftPin}
                  onChange={setDraftPin}
                  heightClass="h-52"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!draftPin || savingPin}
                    onClick={() => void handleSaveCustomerPin()}
                    className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-bold"
                  >
                    {savingPin ? 'جاري الحفظ...' : 'حفظ موقع التوصيل'}
                  </button>
                </div>
              </div>
            ) : (
              <LiveOrderMap order={order} heightClass="h-64" viewer="customer" />
            )}
          </div>
        )}

        {/* Quick Messages between Customer and Courier */}
        {isActive && (
          <OrderMessagesPanel
            orderId={order.id}
            viewerRole="customer"
            orderActive={isActive}
          />
        )}

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] p-3 text-sm">
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">مندوب التوصيل</div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              {vehicle.icon} {order.courierName}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{vehicle.name}</div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] p-3 text-sm">
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">عنوان التوصيل</div>
            <div className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {order.customer} · {order.phone}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{order.address}</div>
            {order.orderNote && (
              <div className="text-xs text-orange-700 dark:text-orange-400 mt-1">ملاحظة: {order.orderNote}</div>
            )}
          </div>
        </div>

        <div className="border border-slate-200 dark:border-[#24324D] rounded-xl overflow-hidden divide-y divide-slate-200 dark:divide-[#24324D] text-sm">
          {order.items.map((item, idx) => (
            <div key={idx} className="flex items-start justify-between gap-3 px-4 py-2.5 bg-white dark:bg-[#131D31]">
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">
                  {item.icon} {item.name} × <span className="tabular-nums">{item.qty}</span>{' '}
                  <span className="text-xs text-slate-500 dark:text-slate-400">({item.shopName})</span>
                </div>
                {(item.sizeLabel || item.extraLabels.length > 0) && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {[item.sizeLabel, ...item.extraLabels].filter(Boolean).join(' · ')}
                  </div>
                )}
                {item.note && (
                  <div className="text-xs text-orange-700 dark:text-orange-400 mt-0.5">ملاحظة: {item.note}</div>
                )}
              </div>
              <strong className="tabular-nums shrink-0 text-slate-900 dark:text-slate-100">
                {fmtCurrency(item.unitPrice * item.qty)}
              </strong>
            </div>
          ))}
          <div className="flex justify-between px-4 py-2 text-slate-600 dark:text-slate-300 bg-white dark:bg-[#131D31]">
            <span>إجمالي المنتجات</span>
            <span className="tabular-nums">{fmtCurrency(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between px-4 py-2 text-emerald-700 dark:text-emerald-400 font-bold bg-white dark:bg-[#131D31]">
              <span>الخصم ({order.couponCode})</span>
              <span className="tabular-nums">− {fmtCurrency(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between px-4 py-2 text-slate-600 dark:text-slate-300 bg-white dark:bg-[#131D31]">
            <span>رسوم التوصيل</span>
            <span className="tabular-nums">
              {order.delivery > 0 ? fmtCurrency(order.delivery) : 'مجاناً'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 dark:bg-[#0F1729] font-extrabold text-slate-900 dark:text-slate-100 flex-wrap">
            <div className="flex items-center gap-2">
              <span>الإجمالي</span>
              <PaymentMethodBadge method={order.paymentMethod} />
            </div>
            <span className="tabular-nums">{fmtCurrency(order.total)}</span>
          </div>
        </div>

        {order.status >= 0 && order.status < 3 && (
          <div className="flex items-center justify-between flex-wrap gap-2 rounded-xl bg-slate-50 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] p-3 text-xs text-slate-600 dark:text-slate-300">
            <span>تتحدث مراحل الطلب تلقائياً فور تحديثها من المندوب أو الإدارة.</span>
            {canCancel && (
              <button
                type="button"
                onClick={() =>
                  askConfirm({
                    title: 'إلغاء الطلب',
                    message: `هل تريد إلغاء الطلب ${order.no}؟`,
                    confirmLabel: 'نعم، إلغاء الطلب',
                    onConfirm: () => void cancelOrder(order.id),
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-500/30 bg-white dark:bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/20 font-bold"
              >
                <XCircle className="w-3.5 h-3.5" />
                إلغاء الطلب
              </button>
            )}
          </div>
        )}

        {canReview && (
          <form
            onSubmit={handleReviewSubmit}
            className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/10 p-4 space-y-3"
          >
            <div>
              <h4 className="font-extrabold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                <span>قيّم تجربتك بعد استلام الطلب</span>
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                سيظهر تقييمك وتعليقك موثقاً على صفحة المحل لمساعدة باقي العملاء.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">تقييم المحل والجودة</div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setShopRating(n)}
                      aria-label={`تقييم المحل ${n} نجوم`}
                      className="p-1 rounded-lg hover:bg-amber-100/70 dark:hover:bg-amber-500/20 transition-transform active:scale-95"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          n <= shopRating ? 'fill-amber-500 text-amber-500' : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">تقييم المندوب</div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCourierRating(n)}
                      aria-label={`تقييم المندوب ${n} نجوم`}
                      className="p-1 rounded-lg hover:bg-amber-100/70 dark:hover:bg-amber-500/20 transition-transform active:scale-95"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          n <= courierRating ? 'fill-amber-500 text-amber-500' : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>مدة التوصيل: هل وصل الطلب في الموعد؟</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'early', label: 'وصل بدري' },
                  { id: 'on_time', label: 'في الموعد' },
                  { id: 'late', label: 'تأخر' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDeliveryTimeStatus(opt.id as DeliveryTimeStatus)}
                    className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors ${
                      deliveryTimeStatus === opt.id
                        ? opt.id === 'late'
                          ? 'bg-red-50 dark:bg-red-500/15 border-red-400 dark:border-red-500/50 text-red-700 dark:text-red-300'
                          : 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                        : 'bg-white dark:bg-[#19253D] border-slate-200 dark:border-[#24324D] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#24324D]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {deliveryTimeStatus === 'late' && (
                <input
                  type="text"
                  value={delayDetails}
                  maxLength={200}
                  onChange={(e) => setDelayDetails(e.target.value)}
                  placeholder="اكتب مدة التأخير أو سببه (مثال: تأخر حوالي 20 دقيقة)..."
                  className="w-full rounded-xl border border-red-200 dark:border-red-500/40 bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2 text-xs sm:text-sm focus:border-red-500 focus:outline-none"
                />
              )}
            </div>

            <div>
              <textarea
                value={comment}
                rows={2}
                maxLength={300}
                onChange={(e) => setComment(e.target.value)}
                placeholder="اكتب رأيك في جودة الطلب والمحل (سيظهر على صفحة المحل)..."
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2 text-sm focus:border-orange-600 focus:outline-none resize-none"
              />
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                {comment.length} / 300
              </div>
            </div>

            <div className="pt-1 border-t border-amber-200/70 dark:border-amber-500/20 space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showComplaint}
                  onChange={(e) => setShowComplaint(e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
                <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                <span>عندي شكوى بخصوص الطلب (تصل للإدارة فقط وتُسجل في قسم الشكاوى)</span>
              </label>
              {showComplaint && (
                <textarea
                  value={complaint}
                  rows={2}
                  maxLength={300}
                  onChange={(e) => setComplaint(e.target.value)}
                  placeholder="اكتب تفاصيل الشكوى ليتواصل معك فريق الدعم والإدارة..."
                  className="w-full rounded-xl border border-red-200 dark:border-red-500/40 bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none resize-none"
                />
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="submit"
                disabled={submittingReview}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold"
              >
                <Star className="w-3.5 h-3.5 fill-white text-white" />
                <span>{submittingReview ? 'جاري الإرسال...' : 'إرسال التقييم'}</span>
              </button>
            </div>
          </form>
        )}

        {order.status === 3 && order.reviewed && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-3.5 py-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
            شكراً لك! تم تقييم هذا الطلب ونُشر تقييم المحل على صفحته.
          </div>
        )}
      </div>
    </ModalShell>
  );
}
