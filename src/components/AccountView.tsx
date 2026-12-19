import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ClipboardList,
  Crosshair,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Plus,
  Settings,
  Share2,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { reverseGeocodeArabic } from '../utils/routing';

export function AccountView({
  onOpenSettings,
  onGoBack,
}: {
  onOpenSettings: () => void;
  onGoBack?: () => void;
}) {
  const {
    db,
    customer,
    session,
    preferences,
    completeCustomerPhone,
    saveCustomerProfile,
    removeSavedAddress,
    shareApp,
    signOutUser,
    notify,
  } = useMarket();

  const [name, setName] = useState(customer.name || session.displayName || '');
  const [phone, setPhone] = useState(customer.phone || '');
  const [email, setEmail] = useState(customer.email || '');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [addrLabel, setAddrLabel] = useState('المنزل');
  const [addrValue, setAddrValue] = useState('');
  const [addrCoords, setAddrCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingAddr, setLocatingAddr] = useState(false);
  const [addrErr, setAddrErr] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  useEffect(() => {
    setName(customer.name || session.displayName || '');
    setPhone(customer.phone || '');
    setEmail(customer.email || '');
  }, [customer.email, customer.name, customer.phone, session.displayName]);

  const containerCls =
    preferences.containerWidth === 'wide' ? 'max-w-[1440px]' : 'max-w-5xl';

  const myOrdersCount = db.orders.filter((o) => o.customerId === session.uid).length;
  const avatarChar = (name || session.displayName || 'ع').trim().charAt(0) || 'ع';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setProfileErr('');
    setSavingProfile(true);
    try {
      const res = await completeCustomerPhone({ name, phone, email });
      if (!res.ok) {
        setProfileErr(res.error || 'تعذر حفظ بيانات الحساب.');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLocateForAddress = () => {
    if (!navigator.geolocation) {
      notify('المتصفح لا يدعم تحديد الموقع تلقائياً.', 'err');
      return;
    }
    setLocatingAddr(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setAddrCoords({ lat, lng });
        try {
          const resolved = await reverseGeocodeArabic({ lat, lng });
          if (resolved) {
            setAddrValue((prev) => (prev.trim().length < 8 ? resolved : prev));
            setAddrErr('');
            notify('تم تحديد موقعك وعنوانك بنجاح', 'ok');
          } else {
            notify('تم التقاط موقعك على الخريطة بنجاح', 'ok');
          }
        } finally {
          setLocatingAddr(false);
        }
      },
      () => {
        setLocatingAddr(false);
        notify('تعذر تحديد موقعك. تأكد من السماح بالوصول للموقع.', 'err');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 }
    );
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingAddr) return;
    const cleanAddr = addrValue.trim();
    if (cleanAddr.length < 8) {
      setAddrErr('أدخل العنوان بالتفصيل (8 أحرف على الأقل).');
      return;
    }
    setAddrErr('');
    setSavingAddr(true);
    try {
      await saveCustomerProfile(name || customer.name || 'عميل', phone || customer.phone, {
        label: addrLabel.trim() || 'عنوان محفوظ',
        address: cleanAddr,
        ...(addrCoords ? { lat: addrCoords.lat, lng: addrCoords.lng } : {}),
      });
      setAddrValue('');
      setAddrCoords(null);
      notify('تم حفظ العنوان في حسابك بنجاح', 'ok');
    } finally {
      setSavingAddr(false);
    }
  };

  return (
    <div className={`${containerCls} mx-auto px-3 sm:px-6 py-3 sm:py-7 space-y-3 sm:space-y-6`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <nav className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <a href="#/" className="text-orange-700 dark:text-orange-400 font-bold hover:underline">
            الرئيسية
          </a>
          <span>/</span>
          <span>حسابي</span>
        </nav>
        {onGoBack && (
          <button
            type="button"
            onClick={onGoBack}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] hover:bg-slate-100 dark:hover:bg-[#19253D] text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>رجوع للخلف</span>
          </button>
        )}
      </div>

      {/* App-style Profile Header */}
      <section className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 sm:p-6 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl bg-orange-600 text-white flex items-center justify-center text-lg sm:text-2xl font-extrabold font-display shrink-0">
            {avatarChar}
          </div>
          <div className="space-y-0.5 sm:space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
                {customer.name || session.displayName || 'حسابي'}
              </h1>
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-md">
                <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                حساب مسجل
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <span>{customer.phone || 'أضف رقم الموبايل بالأسفل'}</span>
              {customer.email && <span dir="ltr">{customer.email}</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="rounded-xl bg-slate-50 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] px-3 py-1.5 sm:px-4 sm:py-2.5 text-center">
            <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">{myOrdersCount}</div>
            <div className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400">الطلبات</div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] px-3 py-1.5 sm:px-4 sm:py-2.5 text-center">
            <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
              {customer.addresses.length}
            </div>
            <div className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400">العناوين</div>
          </div>
        </div>
      </section>

      <div className="grid lg:grid-cols-12 gap-3.5 sm:gap-6 items-start">
        {/* Left/Main column: Personal Info + Addresses */}
        <div className="lg:col-span-8 space-y-3.5 sm:space-y-6">
          {/* Edit Account Info */}
          <section className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 sm:p-6 space-y-3 sm:space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 font-display">بيانات الحساب</h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                جميع بياناتك محفوظة في حسابك وتُستخدم تلقائياً عند الطلب والتوصيل.
              </p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-2.5 sm:space-y-3.5" noValidate>
              <div className="grid sm:grid-cols-2 gap-2.5 sm:gap-3.5">
                <div>
                  <label htmlFor="accName" className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    الاسم الكامل *
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="accName"
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (profileErr) setProfileErr('');
                      }}
                      placeholder="الاسم الكامل"
                      className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 pr-9 pl-3 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-orange-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="accPhone" className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    رقم الموبايل (01XXXXXXXXX) *
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="accPhone"
                      type="tel"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (profileErr) setProfileErr('');
                      }}
                      placeholder="01012345678"
                      className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 pr-9 pl-3 py-2 sm:py-2.5 text-xs sm:text-sm tabular-nums focus:border-orange-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="accEmail" className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  البريد الإلكتروني (اختياري)
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="accEmail"
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (profileErr) setProfileErr('');
                    }}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 pr-9 pl-3 py-2 sm:py-2.5 text-xs sm:text-sm text-right focus:border-orange-600 focus:outline-none"
                  />
                </div>
              </div>

              {profileErr && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-300"
                >
                  {profileErr}
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors"
              >
                {savingProfile ? 'جاري الحفظ...' : 'حفظ بيانات الحساب'}
              </button>
            </form>
          </section>

          {/* Saved Delivery Addresses */}
          <section className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 sm:p-6 space-y-3 sm:space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 font-display">
                عناوين التوصيل المحفوظة
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                أضف عناوينك المفضلة لاختيارها بضغطة واحدة عند الطلب.
              </p>
            </div>

            {customer.addresses.length === 0 ? (
              <div className="rounded-xl bg-slate-50 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] p-3 sm:p-4 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                لا توجد عناوين محفوظة بعد. أضف عنوانك الأول من النموذج بالأسفل.
              </div>
            ) : (
              <div className="space-y-2">
                {customer.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="rounded-xl border border-slate-200 dark:border-[#24324D] bg-slate-50/70 dark:bg-[#0F1729] p-2.5 sm:p-3.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-600 dark:text-orange-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100">
                            {addr.label}
                          </div>
                          {typeof addr.lat === 'number' && typeof addr.lng === 'number' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                              موقع محدد على الخريطة
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-words">
                          {addr.address}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeSavedAddress(addr.id)}
                      aria-label={`حذف عنوان ${addr.label}`}
                      className="p-1.5 sm:p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddAddress} className="pt-2.5 sm:pt-3 border-t border-slate-100 dark:border-[#24324D] space-y-2.5 sm:space-y-3">
              <div className="grid sm:grid-cols-3 gap-2 sm:gap-2.5">
                <div>
                  <label htmlFor="newAddrLabel" className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    التسمية
                  </label>
                  <select
                    id="newAddrLabel"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm"
                  >
                    <option value="المنزل">المنزل</option>
                    <option value="العمل">العمل</option>
                    <option value="عنوان آخر">عنوان آخر</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="newAddrVal" className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    تفاصيل العنوان *
                  </label>
                  <input
                    id="newAddrVal"
                    type="text"
                    value={addrValue}
                    onChange={(e) => {
                      setAddrValue(e.target.value);
                      if (addrErr) setAddrErr('');
                    }}
                    placeholder="المدينة، الشارع، رقم العمارة، الدور..."
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm focus:border-orange-600 focus:outline-none"
                  />
                </div>
              </div>
              {addrErr && <p className="text-xs font-bold text-red-600 dark:text-red-400">{addrErr}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={savingAddr}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 disabled:opacity-60 text-white text-xs font-bold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{savingAddr ? 'جاري الإضافة...' : 'إضافة عنوان جديد'}</span>
                </button>
                <button
                  type="button"
                  disabled={locatingAddr}
                  onClick={handleLocateForAddress}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition-colors"
                >
                  <Crosshair className={`w-3.5 h-3.5 ${locatingAddr ? 'animate-spin' : ''}`} />
                  <span>
                    {locatingAddr
                      ? 'جاري تحديد موقعك...'
                      : addrCoords
                        ? 'تم حفظ موقعك ✓'
                        : 'استخدم موقعي الحالي'}
                  </span>
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Right column: App-style Quick Shortcuts */}
        <aside className="lg:col-span-4 space-y-2.5 sm:space-y-3">
          <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3 sm:p-4 space-y-1">
            <div className="text-[11px] sm:text-xs font-extrabold text-slate-500 dark:text-slate-400 px-2 pb-1">خيارات الحساب</div>

            <a
              href="#/orders"
              className="flex items-center justify-between px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-[#19253D] text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <ClipboardList className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-600 dark:text-orange-400" />
                <span>سجل طلباتي</span>
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{myOrdersCount}</span>
            </a>

            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full flex items-center justify-between px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-[#19253D] text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 transition-colors text-right"
            >
              <span className="inline-flex items-center gap-2">
                <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-600 dark:text-slate-400" />
                <span>إعدادات المظهر والصوت</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => void shareApp()}
              className="w-full flex items-center justify-between px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-[#19253D] text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 transition-colors text-right"
            >
              <span className="inline-flex items-center gap-2">
                <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 dark:text-emerald-400" />
                <span>مشاركة التطبيق</span>
              </span>
            </button>

            <div className="pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-[#24324D]">
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="w-full flex items-center gap-2 px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-500/15 text-xs sm:text-sm font-bold text-red-700 dark:text-red-400 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
