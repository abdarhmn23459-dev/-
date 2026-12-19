import React, { useEffect, useMemo, useState } from 'react';
import { Crosshair, LogIn, MapPin, MessageCircle, Star, Tag, Trash2 } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import type { Coupon, GeoPoint, Order, PaymentMethod } from '../types/market';
import { fmtCurrency, VEHICLES } from '../utils/format';
import { requestCurrentLocation } from '../utils/geolocation';
import { reverseGeocodeArabic } from '../utils/routing';
import { DeliveryLocationPicker } from './LocationMap';
import {
  CashPaymentMark,
  InstaPayLogo,
  PaymentMethodBadge,
  VodafoneCashLogo,
} from './PaymentLogos';
import { ModalShell } from './ToastAndConfirm';

export function CheckoutModal({
  onClose,
  onOrderPlaced,
}: {
  onClose: () => void;
  onOrderPlaced: (order: Order) => void;
}) {
  const {
    db,
    cartSummary,
    customer,
    session,
    storeSettings,
    signInWithGoogle,
    verifyCouponCode,
    placeOrder,
    removeSavedAddress,
    notify,
  } = useMarket();

  const availableCouriers = useMemo(
    () => db.couriers.filter((c) => c.status === 'available'),
    [db.couriers]
  );

  const [name, setName] = useState(customer.name || session.displayName || '');
  const [phoneMode, setPhoneMode] = useState<'account' | 'other'>(
    customer.phone ? 'account' : 'other'
  );
  const [altPhone, setAltPhone] = useState('');
  const [saveAltPhoneToProfile, setSaveAltPhoneToProfile] = useState(false);
  const [phoneHasWhatsApp, setPhoneHasWhatsApp] = useState(true);
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [address, setAddress] = useState(customer.addresses[0]?.address || '');
  const [customerLocation, setCustomerLocation] = useState<GeoPoint | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [quickLocating, setQuickLocating] = useState(false);
  const [saveAddress, setSaveAddress] = useState(true);
  const [addressLabel, setAddressLabel] = useState('المنزل');
  const [orderNote, setOrderNote] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discount: number;
    coupon?: Coupon;
    message: string;
  } | null>(null);
  const [courierId, setCourierId] = useState(availableCouriers[0]?.id || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  // Track whether the user explicitly chose a phone mode after profile loads
  const phoneModeInitRef = React.useRef(Boolean(customer.phone));
  useEffect(() => {
    if (!phoneModeInitRef.current && customer.phone) {
      phoneModeInitRef.current = true;
      setPhoneMode('account');
    }
  }, [customer.phone]);

  // Sync loaded profile fields once after sign-in if inputs are still empty
  useEffect(() => {
    if (!name && (customer.name || session.displayName)) {
      setName(customer.name || session.displayName || '');
    }
    if (!address && customer.addresses[0]?.address) {
      setAddress(customer.addresses[0].address);
      if (
        typeof customer.addresses[0].lat === 'number' &&
        typeof customer.addresses[0].lng === 'number'
      ) {
        setCustomerLocation({ lat: customer.addresses[0].lat, lng: customer.addresses[0].lng });
      }
    }
  }, [address, customer.addresses, customer.name, name, session.displayName]);

  const effectivePhone =
    phoneMode === 'account' && customer.phone ? customer.phone : altPhone;

  const handleOneTapGps = async () => {
    setQuickLocating(true);
    try {
      const res = await requestCurrentLocation();
      if (!res.ok) {
        setShowMapPicker(true);
        notify(res.message, 'err');
        return;
      }
      setCustomerLocation(res.coords);
      setShowMapPicker(true);
      const resolvedAddr = await reverseGeocodeArabic(res.coords);
      if (resolvedAddr) {
        setAddress((prev) => (prev.trim().length < 8 ? resolvedAddr : prev));
        notify('تم تحديد موقعك وعنوانك تلقائياً ✓', 'ok');
      } else {
        notify(
          res.usedFallback
            ? 'تم تحديد موقعك عبر الشبكة — يمكنك تحريك الدبوس لدقة أعلى'
            : 'تم تحديد موقعك على الخريطة بنجاح ✓',
          'ok'
        );
      }
    } finally {
      setQuickLocating(false);
    }
  };

  useEffect(() => {
    if (!courierId && availableCouriers[0]?.id) {
      setCourierId(availableCouriers[0].id);
    }
  }, [availableCouriers, courierId]);

  const finalTotal = Math.max(
    0,
    cartSummary.subtotal - (appliedCoupon ? appliedCoupon.discount : 0) + cartSummary.delivery
  );

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) {
      setAppliedCoupon(null);
      setErrors((prev) => ({ ...prev, coupon: '' }));
      return;
    }
    setCheckingCoupon(true);
    try {
      const res = await verifyCouponCode(clean, cartSummary.subtotal);
      if (!res.valid) {
        setAppliedCoupon(null);
        setErrors((prev) => ({ ...prev, coupon: res.message }));
      } else {
        setAppliedCoupon({
          code: clean,
          discount: res.discount,
          coupon: res.coupon,
          message: res.message,
        });
        setErrors((prev) => ({ ...prev, coupon: '' }));
      }
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await placeOrder({
        name,
        phone: effectivePhone,
        phoneHasWhatsApp,
        whatsappPhone: phoneHasWhatsApp ? '' : whatsappPhone,
        address,
        customerLocation,
        saveAddressLabel: saveAddress ? addressLabel : undefined,
        updateProfilePhone:
          phoneMode === 'account' || !customer.phone ? true : saveAltPhoneToProfile,
        orderNote,
        paymentMethod,
        couponCode: appliedCoupon?.code,
        courierId,
      });
      if (!res.ok) {
        if (res.errors) setErrors(res.errors);
        return;
      }
      if (res.order) {
        onOrderPlaced(res.order);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="إتمام الطلب"
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={
        <>
          <PaymentMethodBadge method={paymentMethod} />
          <button
            type="submit"
            form="checkoutForm"
            disabled={!storeSettings.acceptingOrders || !session.uid || !availableCouriers.length || submitting}
            className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold text-sm transition-colors tabular-nums"
          >
            {submitting ? 'جاري التأكيد...' : `تأكيد الطلب · ${fmtCurrency(finalTotal)}`}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {!storeSettings.acceptingOrders && (
          <div className="rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 p-4 text-sm text-red-800 dark:text-red-300 font-bold">
            تم إيقاف استقبال الطلبات مؤقتاً من قبل الإدارة. يمكنك الاحتفاظ بسلتك لحين استئناف العمل.
          </div>
        )}
        {!session.uid && (
          <div className="rounded-xl bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-500/30 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-orange-950 dark:text-orange-200">
              <div className="font-extrabold">سجّل الدخول لإتمام طلبك</div>
              <div className="text-xs text-orange-800 dark:text-orange-300/90 mt-0.5">
                لحفظ عناوينك وتأكيد الطلب ومتابعة التوصيل لحظياً.
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 text-white text-xs font-bold whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              تسجيل الدخول
            </button>
          </div>
        )}

        <form id="checkoutForm" onSubmit={handleSubmit} className="space-y-5" noValidate>
          {/* Summary */}
          <div className="rounded-xl bg-slate-50 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] p-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>إجمالي المنتجات ({cartSummary.count} عنصر)</span>
              <span className="tabular-nums">{fmtCurrency(cartSummary.subtotal)}</span>
            </div>
            {appliedCoupon && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-bold">
                <span>خصم الكوبون ({appliedCoupon.code})</span>
                <span className="tabular-nums">− {fmtCurrency(appliedCoupon.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>رسوم التوصيل</span>
              <span
                className={`tabular-nums ${cartSummary.freeDelivery ? 'text-emerald-700 dark:text-emerald-400 font-bold' : ''}`}
              >
                {cartSummary.freeDelivery ? 'مجاناً' : fmtCurrency(cartSummary.delivery)}
              </span>
            </div>
            <div className="flex justify-between font-extrabold text-slate-900 dark:text-slate-100 text-base pt-2 border-t border-dashed border-slate-300 dark:border-[#2A3A58]">
              <span>الإجمالي النهائي</span>
              <span className="tabular-nums">{fmtCurrency(finalTotal)}</span>
            </div>
          </div>

          {/* Customer Info */}
          <div className="space-y-3.5">
            <div>
              <label htmlFor="chkName" className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                الاسم الكامل <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <input
                id="chkName"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:border-orange-600 focus:outline-none"
              />
              {errors.name && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.name}</p>}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="chkPhone"
                  className="block text-sm font-bold text-slate-900 dark:text-slate-100"
                >
                  رقم الموبايل لهذا الطلب <span className="text-red-600 dark:text-red-400">*</span>
                </label>
                {customer.phone && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    يمكنك اختيار رقم مختلف عن رقم حسابك
                  </span>
                )}
              </div>

              {customer.phone && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneMode('account');
                      setErrors((prev) => ({ ...prev, phone: '' }));
                    }}
                    aria-pressed={phoneMode === 'account'}
                    className={`rounded-xl border px-3.5 py-2.5 text-right transition-colors ${
                      phoneMode === 'account'
                        ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15 text-orange-950 dark:text-orange-200'
                        : 'border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2D4A]'
                    }`}
                  >
                    <div className="text-xs font-extrabold">رقمي المسجل في الحساب</div>
                    <div className="text-xs tabular-nums opacity-85 mt-0.5">{customer.phone}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneMode('other');
                      setErrors((prev) => ({ ...prev, phone: '' }));
                    }}
                    aria-pressed={phoneMode === 'other'}
                    className={`rounded-xl border px-3.5 py-2.5 text-right transition-colors ${
                      phoneMode === 'other'
                        ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15 text-orange-950 dark:text-orange-200'
                        : 'border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2D4A]'
                    }`}
                  >
                    <div className="text-xs font-extrabold">رقم آخر لهذا الطلب</div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      مثال: رقم شخص آخر أو خط ثانٍ
                    </div>
                  </button>
                </div>
              )}

              {(phoneMode === 'other' || !customer.phone) && (
                <div className="space-y-2">
                  <input
                    id="chkPhone"
                    type="tel"
                    inputMode="tel"
                    placeholder="01XXXXXXXXX"
                    value={altPhone}
                    onChange={(e) => setAltPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:border-orange-600 focus:outline-none tabular-nums"
                  />
                  {customer.phone && (
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveAltPhoneToProfile}
                        onChange={(e) => setSaveAltPhoneToProfile(e.target.checked)}
                        className="w-4 h-4 accent-orange-600"
                      />
                      <span>تحديث رقم حسابي الأساسي بهذا الرقم أيضاً</span>
                    </label>
                  )}
                  {customer.phone && !saveAltPhoneToProfile && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      سيتواصل المندوب على هذا الرقم في هذا الطلب فقط ولن يتغير رقم حسابك.
                    </p>
                  )}
                </div>
              )}
              {errors.phone && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.phone}</p>}
            </div>
          </div>

          {/* WhatsApp Verification Confirmation */}
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/10 p-3 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
              <input
                type="checkbox"
                checked={phoneHasWhatsApp}
                onChange={(e) => setPhoneHasWhatsApp(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-emerald-600 shrink-0"
              />
              <MessageCircle className="w-4 h-4 mt-0.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                هذا الرقم شغال واتساب لاستلام رسالة الطلب وتنبيه وصول المندوب أمام الباب
              </span>
            </label>
            {!phoneHasWhatsApp && (
              <div className="space-y-2 pt-1 pr-6">
                <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                  لا مشكلة — سيتواصل معك المندوب بالاتصال الهاتفي العادي على رقمك ({effectivePhone || 'المحدد'}).
                </p>
                <div>
                  <label htmlFor="chkAltWa" className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                    رقم واتساب بديل لإشعارات الطلب (اختياري)
                  </label>
                  <input
                    id="chkAltWa"
                    type="tel"
                    inputMode="tel"
                    placeholder="01XXXXXXXXX"
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    className="w-full sm:max-w-xs rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none tabular-nums"
                  />
                  {errors.whatsappPhone && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.whatsappPhone}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Saved Addresses */}
          {customer.addresses.length > 0 && (
            <div>
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">عناوينك المحفوظة</div>
              <div className="flex flex-wrap gap-2">
                {customer.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs ${
                      address === addr.address
                        ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15 text-orange-900 dark:text-orange-300 font-bold'
                        : 'border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setAddress(addr.address);
                        if (typeof addr.lat === 'number' && typeof addr.lng === 'number') {
                          setCustomerLocation({ lat: addr.lat, lng: addr.lng });
                          notify(`تم اختيار «${addr.label}» وتحديد موقعه على الخريطة`, 'ok');
                        }
                      }}
                      className="inline-flex items-center gap-1"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{addr.label}</span>
                      {typeof addr.lat === 'number' && typeof addr.lng === 'number' && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                          title="موقع محفوظ على الخريطة"
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeSavedAddress(addr.id)}
                      aria-label={`حذف عنوان ${addr.label}`}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Address */}
          <div>
            <label htmlFor="chkAddress" className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
              العنوان بالتفصيل <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <textarea
              id="chkAddress"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="المحافظة - المنطقة - الشارع - رقم العمارة والدور والشقة"
              className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:border-orange-600 focus:outline-none"
            />
            {errors.address && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.address}</p>}

            <div className="mt-2 flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                  className="w-4 h-4 accent-orange-600"
                />
                حفظ العنوان للطلبات القادمة
              </label>
              {saveAddress && (
                <input
                  type="text"
                  value={addressLabel}
                  onChange={(e) => setAddressLabel(e.target.value)}
                  placeholder="اسم العنوان (مثال: المنزل، العمل)"
                  className="rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-2.5 py-1 text-xs focus:border-orange-600 focus:outline-none"
                />
              )}
            </div>
          </div>

          {/* Delivery GPS Location Picker */}
          <div className="rounded-xl border border-slate-200 dark:border-[#24324D] bg-slate-50/70 dark:bg-[#0F1729] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-400 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    موقع التوصيل على الخريطة
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    يساعد المندوب في الوصول إليك أسرع ويتيح لك متابعة خط سيره مباشرة
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={quickLocating}
                  onClick={handleOneTapGps}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold transition-colors"
                >
                  <Crosshair className={`w-3.5 h-3.5 ${quickLocating ? 'animate-spin' : ''}`} />
                  <span>{quickLocating ? 'جاري التحديد...' : 'موقعي الآن'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowMapPicker((v) => !v)}
                  className="px-3 py-1.5 rounded-xl border border-orange-300 dark:border-orange-500/40 bg-white dark:bg-[#19253D] hover:bg-orange-50 dark:hover:bg-orange-500/15 text-orange-700 dark:text-orange-300 text-xs font-bold transition-colors"
                >
                  {showMapPicker
                    ? 'إخفاء الخريطة'
                    : customerLocation
                      ? 'تعديل الموقع'
                      : 'الخريطة'}
                </button>
              </div>
            </div>
            {customerLocation && !showMapPicker && (
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-lg px-3 py-1.5 inline-block">
                ✓ تم تحديد موقع التوصيل بدقة على الخريطة
              </div>
            )}
            {showMapPicker && (
              <DeliveryLocationPicker
                value={customerLocation}
                onChange={setCustomerLocation}
                onAddressResolved={(resolvedAddr) => {
                  setAddress((prev) => (prev.trim().length < 8 ? resolvedAddr : prev));
                }}
                heightClass="h-52"
              />
            )}
          </div>

          {/* Order Note */}
          <div>
            <label htmlFor="chkNote" className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
              ملاحظات الطلب والتوصيل (اختياري)
            </label>
            <input
              id="chkNote"
              type="text"
              maxLength={180}
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="مثال: اتصل قبل الوصول بـ 5 دقائق، لا ترن الجرس..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:border-orange-600 focus:outline-none"
            />
          </div>

          {/* Promo Code */}
          <div>
            <label htmlFor="chkCoupon" className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
              كوبون الخصم (اختياري)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  id="chkCoupon"
                  type="text"
                  dir="ltr"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="SARI310"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 pr-9 pl-3 py-2.5 text-sm uppercase focus:border-orange-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={checkingCoupon}
                onClick={() => void handleApplyCoupon()}
                className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-bold transition-colors whitespace-nowrap"
              >
                {checkingCoupon ? 'جاري التحقق...' : 'تطبيق'}
              </button>
            </div>
            {errors.coupon && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.coupon}</p>}
            {appliedCoupon && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-bold mt-1">{appliedCoupon.message}</p>
            )}
          </div>

          {/* Courier Selection */}
          <div>
            <div className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
              مندوب التوصيل <span className="text-red-600 dark:text-red-400">*</span>
            </div>
            {availableCouriers.length === 0 ? (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 p-3.5 text-sm text-amber-800 dark:text-amber-300 font-medium">
                لا يوجد مناديب متاحون حالياً. يرجى المحاولة بعد قليل أو إضافة مناديب من الإدارة.
              </div>
            ) : (
              <div className="space-y-2">
                {db.couriers.map((c) => {
                  const v = VEHICLES[c.vehicle] || VEHICLES.moto;
                  const ok = c.status === 'available';
                  const rating = c.ratingCount > 0 ? (c.ratingSum / c.ratingCount).toFixed(1) : null;
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                        !ok
                          ? 'opacity-50 bg-slate-50 dark:bg-[#0F1729] border-slate-200 dark:border-[#24324D] cursor-not-allowed'
                          : courierId === c.id
                            ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15 cursor-pointer'
                            : 'border-slate-200 dark:border-[#24324D] hover:border-orange-300 dark:hover:border-orange-500/50 bg-white dark:bg-[#19253D] cursor-pointer'
                      }`}
                    >
                      <input
                        type="radio"
                        name="courier"
                        value={c.id}
                        disabled={!ok}
                        checked={courierId === c.id}
                        onChange={() => setCourierId(c.id)}
                        className="w-4 h-4 accent-orange-600"
                      />
                      <span className="text-2xl">{v.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{c.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 tabular-nums">
                          <span>{v.name}</span>
                          {rating && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400 font-bold">
                                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                {rating}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {ok ? 'متاح' : 'مشغول'}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            {errors.courier && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.courier}</p>}
          </div>

          {/* Payment Method */}
          <div>
            <div className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
              طريقة الدفع <span className="text-red-600 dark:text-red-400">*</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label
                className={`flex items-center gap-2.5 p-3 rounded-xl border transition-colors cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-500/15'
                    : 'border-slate-200 dark:border-[#24324D] hover:border-emerald-300 bg-white dark:bg-[#19253D]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="cash"
                  checked={paymentMethod === 'cash'}
                  onChange={() => setPaymentMethod('cash')}
                  className="w-4 h-4 accent-emerald-600 shrink-0"
                />
                <CashPaymentMark />
                <div className="min-w-0 leading-tight">
                  <div className="font-extrabold text-sm text-slate-900 dark:text-slate-100">عند الاستلام</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">الدفع نقداً</div>
                </div>
              </label>

              <label
                className={`flex items-center gap-2.5 p-3 rounded-xl border transition-colors cursor-pointer ${
                  paymentMethod === 'vodafone_cash'
                    ? 'border-red-600 bg-red-50/70 dark:bg-red-500/15'
                    : 'border-slate-200 dark:border-[#24324D] hover:border-red-300 bg-white dark:bg-[#19253D]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="vodafone_cash"
                  checked={paymentMethod === 'vodafone_cash'}
                  onChange={() => setPaymentMethod('vodafone_cash')}
                  className="w-4 h-4 accent-red-600 shrink-0"
                />
                <span className="inline-flex items-center rounded-lg dark:bg-white/95 dark:px-1.5 dark:py-0.5">
                  <VodafoneCashLogo />
                </span>
              </label>

              <label
                className={`flex items-center gap-2.5 p-3 rounded-xl border transition-colors cursor-pointer ${
                  paymentMethod === 'instapay'
                    ? 'border-[#5B2D90] dark:border-purple-400 bg-purple-50/70 dark:bg-purple-500/15'
                    : 'border-slate-200 dark:border-[#24324D] hover:border-purple-300 bg-white dark:bg-[#19253D]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="instapay"
                  checked={paymentMethod === 'instapay'}
                  onChange={() => setPaymentMethod('instapay')}
                  className="w-4 h-4 accent-[#5B2D90] shrink-0"
                />
                <span className="inline-flex items-center rounded-lg dark:bg-white/95 dark:px-1.5 dark:py-0.5">
                  <InstaPayLogo />
                </span>
              </label>
            </div>

            {paymentMethod === 'vodafone_cash' && (
              <div className="mt-2.5 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50/60 dark:bg-red-500/15 px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap text-xs text-red-900 dark:text-red-200">
                <span className="inline-flex items-center rounded-md dark:bg-white/95 dark:px-1.5 dark:py-0.5">
                  <VodafoneCashLogo compact />
                </span>
                <span className="font-medium tabular-nums">
                  {storeSettings.supportPhone
                    ? `سيتم التحويل على محفظة فودافون كاش (${storeSettings.supportPhone}) وتأكيده عند التواصل.`
                    : 'سيتم إرسال رقم محفظة فودافون كاش لتأكيد التحويل فور استلام الطلب.'}
                </span>
              </div>
            )}

            {paymentMethod === 'instapay' && (
              <div className="mt-2.5 rounded-xl border border-purple-200 dark:border-purple-500/30 bg-purple-50/60 dark:bg-purple-500/15 px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap text-xs text-purple-950 dark:text-purple-200">
                <span className="inline-flex items-center rounded-md dark:bg-white/95 dark:px-1.5 dark:py-0.5">
                  <InstaPayLogo compact />
                </span>
                <span className="font-medium tabular-nums">
                  {storeSettings.supportPhone
                    ? `سيتم إتمام التحويل عبر إنستاباي على الرقم (${storeSettings.supportPhone}) وتأكيده فور الطلب.`
                    : 'سيتم إرسال بيانات حساب إنستاباي لتأكيد التحويل فور استلام الطلب.'}
                </span>
              </div>
            )}
          </div>
        </form>
      </div>
    </ModalShell>
  );
}
