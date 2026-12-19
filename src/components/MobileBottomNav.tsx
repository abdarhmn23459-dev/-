import React from 'react';
import { Home, Receipt, ShoppingBag, Store, User } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import type { AppRoute } from '../types/market';

export function MobileBottomNav({
  route,
  onOpenCart,
}: {
  route: AppRoute;
  onOpenCart: () => void;
}) {
  const { db, session, cartSummary } = useMarket();

  if (session.role === 'agent' || route.name === 'admin' || route.name === 'courier') {
    return null;
  }

  const activeOrdersCount = session.uid
    ? db.orders.filter(
        (o) =>
          (session.isAdmin || o.customerId === session.uid) &&
          o.status >= 0 &&
          o.status < 3
      ).length
    : 0;

  const isBrowse = route.name === 'cat' || route.name === 'search' || route.name === 'shop';

  return (
    <nav
      aria-label="التنقل السريع للموبايل"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#101829]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#22304A] shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.12)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16 px-1">
        <a
          href="#/"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
            route.name === 'home'
              ? 'text-orange-600 dark:text-orange-400'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Home className={`w-5 h-5 ${route.name === 'home' ? 'scale-105' : ''} transition-transform`} />
          <span>الرئيسية</span>
        </a>

        <a
          href="#/search/"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
            isBrowse
              ? 'text-orange-600 dark:text-orange-400'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Store className={`w-5 h-5 ${isBrowse ? 'scale-105' : ''} transition-transform`} />
          <span>المتاجر</span>
        </a>

        <button
          type="button"
          onClick={onOpenCart}
          className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-orange-600 dark:text-orange-400"
          aria-label="سلة المشتريات"
        >
          <span className="relative -mt-4 w-12 h-12 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white shadow-lg shadow-orange-600/35 flex items-center justify-center ring-4 ring-white dark:ring-[#101829] active:scale-95 transition-transform">
            <ShoppingBag className="w-5 h-5" />
            {cartSummary.count > 0 && (
              <span className="absolute -top-1 -left-1 min-w-[20px] h-5 px-1 rounded-full bg-slate-900 text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                {cartSummary.count}
              </span>
            )}
          </span>
          <span className="leading-none mt-0.5">السلة</span>
        </button>

        <a
          href="#/orders"
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
            route.name === 'orders'
              ? 'text-orange-600 dark:text-orange-400'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <span className="relative">
            <Receipt className={`w-5 h-5 ${route.name === 'orders' ? 'scale-105' : ''} transition-transform`} />
            {activeOrdersCount > 0 && (
              <span className="absolute -top-1 -left-2 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                {activeOrdersCount}
              </span>
            )}
          </span>
          <span>طلباتي</span>
        </a>

        <a
          href="#/account"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
            route.name === 'account'
              ? 'text-orange-600 dark:text-orange-400'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <User className={`w-5 h-5 ${route.name === 'account' ? 'scale-105' : ''} transition-transform`} />
          <span>حسابي</span>
        </a>
      </div>
    </nav>
  );
}
