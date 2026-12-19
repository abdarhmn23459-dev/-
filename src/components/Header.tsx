import React, { useEffect, useRef, useState } from 'react';
import { LogOut, Menu, Moon, Settings, Share2, ShoppingBag, Sun, User, X } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import type { AppRoute } from '../types/market';
import { NotificationsBell } from './NotificationsBell';

export function Header({
  route,
  onOpenCart,
  onOpenSettings,
  onSelectOrder,
  hideCartButton = false,
}: {
  route: AppRoute;
  onOpenCart: () => void;
  onOpenSettings: () => void;
  onSelectOrder?: (orderId: string) => void;
  hideCartButton?: boolean;
}) {
  const {
    cartSummary,
    storeSettings,
    preferences,
    resolvedTheme,
    toggleDarkMode,
    session,
    customer,
    shareApp,
    signOutUser,
  } = useMarket();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartBump, setCartBump] = useState(false);
  const prevCartCountRef = useRef<number>(cartSummary.count);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (cartSummary.count !== prevCartCountRef.current) {
      prevCartCountRef.current = cartSummary.count;
      setCartBump(true);
      const t = window.setTimeout(() => setCartBump(false), 500);
      return () => window.clearTimeout(t);
    }
  }, [cartSummary.count]);

  const containerCls =
    preferences.containerWidth === 'wide' ? 'max-w-[1440px]' : 'max-w-7xl';

  const primaryNavItems: Array<{ label: string; href: string; active: boolean }> =
    session.isAdmin
      ? [
          { label: 'الإدارة', href: '#/admin', active: route.name === 'admin' },
          { label: 'الرئيسية', href: '#/', active: route.name === 'home' },
          {
            label: 'المتاجر',
            href: '#/search/',
            active: route.name === 'cat' || route.name === 'search' || route.name === 'shop',
          },
          { label: 'المندوب', href: '#/courier', active: route.name === 'courier' },
        ]
      : session.role === 'agent'
        ? [{ label: 'بوابة المندوب', href: '#/courier', active: route.name === 'courier' }]
        : [
            { label: 'الرئيسية', href: '#/', active: route.name === 'home' },
            {
              label: 'المتاجر',
              href: '#/search/',
              active: route.name === 'cat' || route.name === 'search' || route.name === 'shop',
            },
            { label: 'طلباتي', href: '#/orders', active: route.name === 'orders' },
            { label: 'الدعم', href: '#/support', active: route.name === 'support' },
          ];

  const drawerNavItems: Array<{ label: string; href: string; active: boolean }> =
    session.isAdmin
      ? [
          { label: 'الإدارة', href: '#/admin', active: route.name === 'admin' },
          { label: 'الرئيسية', href: '#/', active: route.name === 'home' },
          {
            label: 'المتاجر والأقسام',
            href: '#/search/',
            active: route.name === 'cat' || route.name === 'search' || route.name === 'shop',
          },
          { label: 'طلباتي', href: '#/orders', active: route.name === 'orders' },
          { label: 'الدعم والشكاوى', href: '#/support', active: route.name === 'support' },
          { label: 'بوابة المندوب', href: '#/courier', active: route.name === 'courier' },
        ]
      : session.role === 'agent'
        ? [{ label: 'بوابة المندوب', href: '#/courier', active: route.name === 'courier' }]
        : [
            { label: 'الرئيسية', href: '#/', active: route.name === 'home' },
            {
              label: 'المتاجر والأقسام',
              href: '#/search/',
              active: route.name === 'cat' || route.name === 'search' || route.name === 'shop',
            },
            { label: 'طلباتي', href: '#/orders', active: route.name === 'orders' },
            { label: 'الدعم والشكاوى', href: '#/support', active: route.name === 'support' },
          ];

  const brandHref =
    session.isAdmin ? '#/admin' : session.role === 'agent' ? '#/courier' : '#/';

  return (
    <header
      className={`relative ${mobileMenuOpen ? 'z-50' : 'z-30'} bg-white dark:bg-[#101829] border-b border-slate-200 dark:border-[#22304A] transition-colors duration-150`}
    >
      {!storeSettings.acceptingOrders && (
        <div className="bg-red-700 text-white text-xs font-bold text-center py-1.5 px-4">
          تم إيقاف استقبال الطلبات مؤقتاً — سنعود قريباً
        </div>
      )}
      {storeSettings.acceptingOrders && storeSettings.announcement && (
        <div className="bg-slate-900 dark:bg-[#0B1220] dark:border-b dark:border-[#22304A] text-white text-xs font-bold text-center py-1.5 px-4">
          {storeSettings.announcement}
        </div>
      )}

      <div
        className={`animate-header-enter ${containerCls} mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-5`}
      >
        {/* Zone 1: Brand logo + full readable wordmark */}
        <a
          href={brandHref}
          className="group inline-flex items-center gap-2 sm:gap-2.5 text-base sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 font-display transition-colors hover:text-orange-700 dark:hover:text-orange-400"
        >
          <img
            src="/favicon.ico"
            alt={storeSettings.storeName}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover shrink-0 shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3"
          />
          <span>{storeSettings.storeName}</span>
        </a>

        {/* Zone 2: Clean, spacious essential nav links (secondary links live inside the 3-line menu) */}
        <nav
          className="hidden md:flex flex-1 min-w-0 items-center justify-center gap-4 lg:gap-7"
          aria-label="التنقل الرئيسي"
        >
          {primaryNavItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`relative text-sm font-medium whitespace-nowrap shrink-0 py-1.5 transition-colors after:content-[''] after:absolute after:bottom-0 after:right-0 after:h-0.5 after:rounded-full after:bg-orange-600 after:transition-all after:duration-300 ${
                item.active
                  ? 'text-orange-600 dark:text-orange-400 font-bold after:w-full'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white after:w-0 hover:after:w-full'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Cart button + Three-line menu button (Account, Settings, Sign Out live inside the menu) */}
        <div className="flex items-center gap-2 shrink-0">
          {session.role !== 'agent' && !hideCartButton && (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label="سلة المشتريات"
              className="group relative overflow-hidden inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 hover:-translate-y-0.5 active:scale-[0.97] hover:shadow-md hover:shadow-orange-600/25 text-white text-sm font-bold transition-all duration-200 whitespace-nowrap shrink-0"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700"
              />
              <ShoppingBag
                className={`relative w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${
                  cartBump ? 'animate-cart-wiggle' : ''
                }`}
              />
              <span className="relative">السلة</span>
              <span
                key={cartSummary.count}
                className="animate-cart-pop relative tabular-nums bg-white text-orange-700 rounded-md px-1.5 py-0.5 text-xs font-extrabold min-w-[22px] text-center"
              >
                {cartSummary.count}
              </span>
            </button>
          )}

          {session.uid && <NotificationsBell onSelectOrder={onSelectOrder} />}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="القائمة"
            aria-expanded={mobileMenuOpen}
            title="القائمة والحساب والإعدادات"
            className="w-10 h-10 rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#223252] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Three-line Side Drawer — holds Account, Settings, Share, Nav links & Sign Out */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="القائمة الجانبية"
        >
          <div
            className="animate-backdrop-fade fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="animate-drawer-in-left relative z-10 w-72 max-w-[85vw] h-[100dvh] bg-white dark:bg-[#101829] border-r border-slate-200 dark:border-[#22304A] shadow-2xl flex flex-col justify-between overflow-y-auto">
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#22304A]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/favicon.ico"
                    alt={storeSettings.storeName}
                    className="w-9 h-9 rounded-xl object-cover shrink-0 shadow-sm"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100 font-display truncate">
                      {customer.name || session.displayName || storeSettings.storeName}
                    </div>
                    {session.uid && (
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {customer.phone || session.email}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#24324D] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#19253D] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1" aria-label="قائمة التنقل">
                {drawerNavItems.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between text-sm font-bold px-3.5 py-2.5 rounded-xl transition-colors ${
                      item.active
                        ? 'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/15'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19253D]'
                    }`}
                  >
                    <span>{item.label}</span>
                  </a>
                ))}
              </nav>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-[#22304A] space-y-2 bg-slate-50 dark:bg-[#0B1220]">
              {session.role !== 'agent' && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenCart();
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4" />
                    <span>سلة المشتريات</span>
                  </span>
                  <span className="tabular-nums bg-white text-orange-700 rounded-md px-2 py-0.5 text-xs font-extrabold">
                    {cartSummary.count}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleDarkMode}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] text-slate-800 dark:text-slate-100 text-sm font-bold hover:bg-slate-100 dark:hover:bg-[#223252] transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  {resolvedTheme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-indigo-600" />
                  )}
                  <span>{resolvedTheme === 'dark' ? 'التبديل للوضع الأبيض' : 'التبديل للوضع الليلي'}</span>
                </span>
              </button>

              {session.uid && session.role !== 'agent' && (
                <a
                  href="#/account"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] text-slate-800 dark:text-slate-100 text-sm font-bold hover:bg-slate-100 dark:hover:bg-[#223252] transition-colors"
                >
                  <User className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  <span>صفحة الحساب</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSettings();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] text-slate-800 dark:text-slate-100 text-sm font-bold hover:bg-slate-100 dark:hover:bg-[#223252] transition-colors"
              >
                <Settings className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <span>الإعدادات (المظهر والصوت والعرض)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void shareApp();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] text-slate-800 dark:text-slate-100 text-sm font-bold hover:bg-slate-100 dark:hover:bg-[#223252] transition-colors"
              >
                <Share2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>مشاركة التطبيق</span>
              </button>

              {session.uid && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void signOutUser();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#19253D] border border-red-200 dark:border-red-500/40 text-red-700 dark:text-red-400 text-sm font-bold hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </header>
  );
}
