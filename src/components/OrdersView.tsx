import React, { useMemo, useState } from 'react';
import { ArrowRight, LogIn, LogOut, MapPin, Navigation, Receipt, RotateCcw, Star, XCircle } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { fmtCurrency, fmtDate, STATUS_LABELS } from '../utils/format';
import { formatDistanceArabic, haversineMeters } from '../utils/whatsapp';
import { LiveOrderMap } from './LocationMap';
import { OrderStepper } from './OrderStepper';
import { PaymentMethodBadge } from './PaymentLogos';

export function OrdersView({
  onTrackOrder,
  onOpenCart,
  onGoBack,
}: {
  onTrackOrder: (orderId: string) => void;
  onOpenCart: () => void;
  onGoBack?: () => void;
}) {
  const { db, session, signInWithGoogle, signOutUser, cancelOrder, reorderFromOrder, askConfirm } =
    useMarket();
  const [filter, setFilter] = useState<'all' | 'active' | 'done' | 'cancelled'>('all');

  const myOrders = useMemo(() => {
    if (!session.uid) return [];
    if (session.isAdmin) return db.orders;
    return db.orders.filter((o) => o.customerId === session.uid);
  }, [db.orders, session.isAdmin, session.uid]);

  const filtered = useMemo(() => {
    return myOrders.filter((o) => {
      if (filter === 'active') return o.status >= 0 && o.status < 3;
      if (filter === 'done') return o.status === 3;
      if (filter === 'cancelled') return o.status === -1;
      return true;
    });
  }, [myOrders, filter]);

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3.5 sm:py-7 space-y-3.5 sm:space-y-6">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <nav className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <a href="#/" className="text-orange-700 dark:text-orange-400 font-bold hover:underline">
            الرئيسية
          </a>
          <span>/</span>
          <span>طلباتي</span>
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

      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5 sm:w-7 sm:h-7" />
          </div>
          <div>
            <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display">سجل الطلبات</h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              تابع طلباتك الحالية والمنفذة وأعد الطلب بضغطة واحدة
            </p>
          </div>
        </div>

        {session.uid && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 font-medium">
              {session.displayName || session.email}
            </span>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19253D] text-[11px] sm:text-xs font-bold"
            >
              <LogOut className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              خروج
            </button>
          </div>
        )}
      </header>

      {!session.authReady ? (
        <div className="rounded-2xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] p-8 sm:p-12 text-center text-slate-500 dark:text-slate-400 text-xs sm:text-sm">
          جاري التحقق من الحساب...
        </div>
      ) : !session.uid ? (
        <div className="rounded-2xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] p-6 sm:p-12 text-center space-y-3 sm:space-y-4">
          <p className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-slate-100">سجّل الدخول لعرض طلباتك</p>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            تُحفظ طلباتك وعناوينك بأمان في حسابك لمتابعتها من أي جهاز في أي وقت.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 text-white text-xs sm:text-sm font-bold"
          >
            <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            تسجيل الدخول
          </button>
        </div>
      ) : (
        <>
          {myOrders.length > 0 && (
            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-[#131D31] dark:border dark:border-[#24324D] rounded-xl w-fit">
              {[
                { id: 'all', label: 'الكل' },
                { id: 'active', label: 'الجارية' },
                { id: 'done', label: 'المكتملة' },
                { id: 'cancelled', label: 'الملغاة' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id as typeof filter)}
                  className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors ${
                    filter === tab.id
                      ? 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] p-8 sm:p-12 text-center text-slate-500 dark:text-slate-400">
              <p className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 mb-1">لا توجد طلبات في هذا القسم</p>
              <p className="text-xs sm:text-sm mb-3 sm:mb-4">ستظهر طلباتك هنا بعد إتمام عملية الشراء.</p>
              <a
                href="#/"
                className="inline-block px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-orange-600 text-white text-xs sm:text-sm font-bold"
              >
                تصفح المحلات
              </a>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {filtered.map((order) => {
                const shopNames = Array.from(new Set(order.items.map((i) => i.shopName))).join('، ');
                const itemsCount = order.items.reduce((sum, i) => sum + i.qty, 0);

                return (
                  <article
                    key={order.id}
                    className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 sm:p-5 space-y-2.5 sm:space-y-3"
                  >
                    <header className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <strong className="text-sm sm:text-base text-slate-900 dark:text-slate-100 tabular-nums">{order.no}</strong>
                        <span
                          className={`text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded-md ${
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
                      <time className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {fmtDate(order.createdAt)}
                      </time>
                    </header>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                      {shopNames} · {itemsCount} عنصر
                    </p>

                    <OrderStepper order={order} />

                    {order.status >= 0 && order.status < 3 && (order.courierLocation || order.customerLocation) && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                            {order.courierLocation ? (
                              <>
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                <span>
                                  المندوب ({order.courierName}) يشارك موقعه الآن
                                  {order.customerLocation &&
                                    ` · يبعد ${formatDistanceArabic(
                                      haversineMeters(order.courierLocation, order.customerLocation)
                                    )}`}
                                </span>
                              </>
                            ) : (
                              <>
                                <MapPin className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                                <span>تم حفظ موقع التوصيل — بانتظار تحرك المندوب</span>
                              </>
                            )}
                          </span>
                        </div>
                        <LiveOrderMap order={order} heightClass="h-44" viewer="customer" />
                      </div>
                    )}

                    <footer className="flex items-center justify-between flex-wrap gap-2 sm:gap-3 pt-2.5 sm:pt-3 border-t border-dashed border-slate-200 dark:border-[#24324D]">
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        <strong className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                          {fmtCurrency(order.total)}
                        </strong>
                        <PaymentMethodBadge method={order.paymentMethod} />
                      </div>

                      <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                        {order.status === 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: 'إلغاء الطلب',
                                message: `هل أنت متأكد من إلغاء الطلب ${order.no}؟`,
                                confirmLabel: 'نعم، إلغاء',
                                onConfirm: () => void cancelOrder(order.id),
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/15 text-[11px] sm:text-xs font-bold"
                          >
                            <XCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                            إلغاء
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            reorderFromOrder(order.id);
                            onOpenCart();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19253D] text-[11px] sm:text-xs font-bold"
                        >
                          <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          إعادة الطلب
                        </button>

                        <button
                          type="button"
                          onClick={() => onTrackOrder(order.id)}
                          className={`inline-flex items-center gap-1 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-colors ${
                            order.status === 3 && !order.reviewed
                              ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-sm'
                              : 'bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 text-white'
                          }`}
                        >
                          {order.status === 3 && !order.reviewed ? (
                            <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-white text-white" />
                          ) : order.status >= 0 && order.status < 3 ? (
                            <Navigation className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          ) : null}
                          <span>
                            {order.status === 3 && !order.reviewed
                              ? 'قيّم الطلب'
                              : order.status >= 0 && order.status < 3
                                ? 'التتبع والتفاصيل'
                                : 'التفاصيل والمتابعة'}
                          </span>
                        </button>
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
