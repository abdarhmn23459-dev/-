import React, { useEffect, useState } from 'react';
import { Clock, LogOut, Moon, RefreshCw, Sun, Truck, XCircle } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import type { VehicleType } from '../types/market';
import { fmtDate, VEHICLES } from '../utils/format';

export function AgentReviewView() {
  const {
    session,
    customer,
    myAgentApplication,
    storeSettings,
    resolvedTheme,
    toggleDarkMode,
    resubmitAgentApplication,
    signOutUser,
  } = useMarket();

  const isRejected = session.accountStatus === 'rejected' || myAgentApplication?.status === 'rejected';

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(myAgentApplication?.name || customer.name || session.displayName || '');
  const [phone, setPhone] = useState(myAgentApplication?.phone || customer.phone || '');
  const [area, setArea] = useState(myAgentApplication?.area || '');
  const [vehicle, setVehicle] = useState<VehicleType>(myAgentApplication?.vehicle || 'moto');
  const [email, setEmail] = useState(myAgentApplication?.email || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!myAgentApplication) return;
    setName(myAgentApplication.name);
    setPhone(myAgentApplication.phone);
    setArea(myAgentApplication.area);
    setVehicle(myAgentApplication.vehicle);
    setEmail(myAgentApplication.email);
  }, [myAgentApplication]);

  const vehicleInfo = VEHICLES[myAgentApplication?.vehicle || vehicle] || VEHICLES.moto;

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const res = await resubmitAgentApplication({ name, phone, area, vehicle, email });
      if (!res.ok && res.error) {
        setError(res.error);
        return;
      }
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f0f2f5] dark:bg-[#0B1220] flex items-center justify-center px-4 py-10 transition-colors duration-150">
      <div className="max-w-lg w-full bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                isRejected
                  ? 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-400'
                  : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400'
              }`}
            >
              {isRejected ? <XCircle className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
                {isRejected ? 'لم يتم قبول الطلب حالياً' : 'طلبك قيد المراجعة'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {storeSettings.storeName} · بوابة انضمام المناديب
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={resolvedTheme === 'dark' ? 'التبديل إلى الوضع الأبيض' : 'التبديل إلى الوضع الليلي'}
              className="w-8 h-8 rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] text-slate-700 dark:text-amber-300 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-[#223252]"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19253D]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 text-sm leading-relaxed ${
            isRejected
              ? 'bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/30 text-red-900 dark:text-red-200'
              : 'bg-amber-50/70 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-950 dark:text-amber-200'
          }`}
        >
          {isRejected ? (
            <>
              <div className="font-bold">نعتذر، لم تتم الموافقة على طلب الانضمام كمندوب توصيل.</div>
              {myAgentApplication?.reviewNote && (
                <div className="text-xs mt-1.5 text-red-800 dark:text-red-300">
                  ملاحظة المراجعة: {myAgentApplication.reviewNote}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="font-bold">
                طلب الانضمام قيد المراجعة — سيتواصل معك فريقنا قريباً لتحديد موعد المقابلة واستكمال التفعيل.
              </div>
              <div className="text-xs text-amber-800 dark:text-amber-300 mt-1.5">
                لن تتمكن من استقبال الطلبات قبل اعتماد حسابك وتفعيله رسمياً.
              </div>
            </>
          )}
        </div>

        {!editing ? (
          <div className="rounded-xl bg-slate-50 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] p-4 space-y-3 text-sm">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
              <Truck className="w-4 h-4 text-orange-600 dark:text-orange-400" />
              <span>بيانات الطلب المسجلة</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">الاسم</div>
                <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {myAgentApplication?.name || customer.name || session.displayName || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">رقم الموبايل</div>
                <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                  {myAgentApplication?.phone || customer.phone || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">منطقة العمل</div>
                <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {myAgentApplication?.area || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">وسيلة التوصيل</div>
                <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {vehicleInfo.icon} {vehicleInfo.name}
                </div>
              </div>
              {myAgentApplication?.createdAt && (
                <div className="col-span-2">
                  <div className="text-slate-500 dark:text-slate-400">تاريخ التقديم</div>
                  <div className="font-bold text-slate-700 dark:text-slate-300 mt-0.5 tabular-nums">
                    {fmtDate(myAgentApplication.createdAt)}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleResubmit} className="space-y-3 bg-slate-50 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] rounded-xl p-4">
            <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
              تحديث وإعادة إرسال الطلب
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                الاسم الكامل
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  رقم الموبايل
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  منطقة العمل
                </label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  وسيلة التوصيل
                </label>
                <select
                  value={vehicle}
                  onChange={(e) => setVehicle(e.target.value as VehicleType)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
                >
                  <option value="moto">دراجة نارية</option>
                  <option value="car">سيارة</option>
                  <option value="bike">دراجة هوائية</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  البريد (اختياري)
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
                />
              </div>
            </div>
            {error && <p className="text-xs font-bold text-red-600 dark:text-red-400">{error}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs font-bold"
              >
                {busy ? 'جاري الإرسال...' : 'إعادة إرسال للمراجعة'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                إلغاء
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {isRejected && !editing ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>تعديل وإعادة تقديم الطلب</span>
            </button>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              يتم تحديث حالة طلبك تلقائياً فور المراجعة.
            </span>
          )}

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#19253D] text-xs font-bold"
          >
            تسجيل الدخول بحساب آخر
          </button>
        </div>
      </div>
    </div>
  );
}
