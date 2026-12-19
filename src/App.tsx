import React, { useEffect, useRef, useState } from 'react';
import { AccountView } from './components/AccountView';
import { AdminView } from './components/AdminView';
import { AgentReviewView } from './components/AgentReviewView';
import { AuthView } from './components/AuthView';
import { BrowseView, ShopView } from './components/BrowseAndShopViews';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { CompleteProfileModal } from './components/CompleteProfileModal';
import { CourierView } from './components/CourierView';
import { DraggableFloatingCart } from './components/DraggableFloatingCart';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OrderDetailsModal } from './components/OrderDetailsModal';
import { OrdersView } from './components/OrdersView';
import { ProductOptionsModal } from './components/ProductOptionsModal';
import { SettingsModal } from './components/SettingsModal';
import { SplashScreen } from './components/SplashScreen';
import { SupportBotWidget } from './components/SupportBotWidget';
import { SupportView } from './components/SupportView';
import { ConfirmModal, ToastContainer } from './components/ToastAndConfirm';
import { isValidCategoryId, MarketProvider, useMarket } from './context/MarketContext';
import { FIREBASE_CONSOLE_UPGRADE_URL, isQuotaExceededError } from './firebase';
import type { AppRoute, Product } from './types/market';

function parseHashRoute(): AppRoute {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });
  const head = parts[0] || '';
  const arg = parts.slice(1).join('/');

  if (head === '' || head === 'home') return { name: 'home' };
  if (head === 'cat' && isValidCategoryId(arg)) return { name: 'cat', arg };
  if (head === 'search') return { name: 'search', arg };
  if (head === 'shop' && arg) return { name: 'shop', arg };
  if (head === 'orders') return { name: 'orders' };
  if (head === 'support') return { name: 'support' };
  if (head === 'account') return { name: 'account' };
  if (head === 'courier') return { name: 'courier' };
  if (head === 'admin') return { name: 'admin' };
  return { name: 'not-found' };
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMessage: string; isQuota: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '', isQuota: false };
  }

  static getDerivedStateFromError(error: Error): {
    hasError: boolean;
    errorMessage: string;
    isQuota: boolean;
  } {
    let parsedMsg = error?.message || '';
    try {
      const parsed = JSON.parse(parsedMsg) as { error?: string; operationType?: string };
      if (parsed && parsed.error) {
        parsedMsg = parsed.error;
      }
    } catch {
      // Plain error message
    }
    return {
      hasError: true,
      errorMessage: parsedMsg,
      isQuota: isQuotaExceededError(parsedMsg),
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-[#0B1220] text-center">
          <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-8 max-w-md space-y-4">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              {this.state.isQuota ? 'تم تجاوز الحد اليومي لقاعدة البيانات' : 'حدث خطأ غير متوقع'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {this.state.isQuota
                ? 'تم الوصول إلى حد الاستخدام المجاني اليومي لـ Firestore، وسيُعاد تفعيل الحصة تلقائياً غداً أو يمكنك الترقية.'
                : 'تعذر إتمام العملية المطلوبة. يرجى إعادة تحميل الصفحة والمحاولة مرة أخرى.'}
            </p>
            {this.state.isQuota && (
              <a
                href={FIREBASE_CONSOLE_UPGRADE_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-block text-xs font-bold text-orange-700 underline"
              >
                عرض تفاصيل الحصة في لوحة Firebase
              </a>
            )}
            <div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-bold"
              >
                إعادة التحميل
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function MarketShell() {
  const { session, customer, preferences, resolvedTheme, storeSettings, shareApp, cartSummary } =
    useMarket();
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [cartOpen, setCartOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [phonePromptDismissed, setPhonePromptDismissed] = useState(false);
  const [customizingProduct, setCustomizingProduct] = useState<Product | null>(null);
  const [trackingModal, setTrackingModal] = useState<{ orderId: string; fresh: boolean } | null>(
    null
  );
  const [isScrolled, setIsScrolled] = useState(false);
  const [cartBump, setCartBump] = useState(false);
  const [minSplashDone, setMinSplashDone] = useState(false);
  const [splashExiting, setSplashExiting] = useState(false);
  const [splashMounted, setSplashMounted] = useState(true);
  const prevUidRef = useRef<string | null>(null);
  const prevCartCountRef = useRef<number>(cartSummary.count);
  const backStackRef = useRef<string[]>([]);
  const currentHashRef = useRef<string>(window.location.hash || '#/');
  const goingBackRef = useRef<boolean>(false);

  // Brief opening intro so the Flash Vespa logo animation plays smoothly on app launch
  useEffect(() => {
    const t = window.setTimeout(() => setMinSplashDone(true), 1450);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (session.authReady && minSplashDone) {
      setSplashExiting(true);
    }
  }, [session.authReady, minSplashDone]);

  useEffect(() => {
    if (!splashExiting) return;
    const t = window.setTimeout(() => setSplashMounted(false), 360);
    return () => window.clearTimeout(t);
  }, [splashExiting]);

  useEffect(() => {
    if (cartSummary.count !== prevCartCountRef.current) {
      prevCartCountRef.current = cartSummary.count;
      setCartBump(true);
      const t = window.setTimeout(() => setCartBump(false), 500);
      return () => window.clearTimeout(t);
    }
  }, [cartSummary.count]);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 64);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Sync route on hashchange and close any open overlays cleanly on browser Back/Forward
  useEffect(() => {
    const handleHashChange = () => {
      const nextHash = window.location.hash || '#/';
      if (!goingBackRef.current && nextHash !== currentHashRef.current) {
        backStackRef.current.push(currentHashRef.current);
        if (backStackRef.current.length > 30) {
          backStackRef.current.shift();
        }
      }
      goingBackRef.current = false;
      currentHashRef.current = nextHash;

      setRoute(parseHashRoute());
      setCartOpen(false);
      setSettingsOpen(false);
      setCheckoutOpen(false);
      setCustomizingProduct(null);
      setTrackingModal(null);
      setIsScrolled(false);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Strict Role-Based Auto-Redirect & Admin Route Blocking
  useEffect(() => {
    if (!session.authReady) return;

    if (!session.uid) {
      prevUidRef.current = null;
      setPhonePromptDismissed(false);
      if (route.name === 'admin' || route.name === 'courier') {
        window.location.hash = '#/';
      }
      return;
    }

    const justLoggedIn = prevUidRef.current !== session.uid;
    if (justLoggedIn) {
      setPhonePromptDismissed(false);
    }
    prevUidRef.current = session.uid;

    if (session.isAdmin) {
      if (justLoggedIn && route.name !== 'admin') {
        window.location.hash = '#/admin';
      }
      return;
    }

    // Block any non-admin from /admin
    if (route.name === 'admin') {
      window.location.hash =
        session.role === 'agent' && session.accountStatus === 'approved' ? '#/courier' : '#/';
      return;
    }

    // Pending / Rejected agents remain on review gate
    if (session.role === 'agent' && session.accountStatus !== 'approved') {
      if (route.name !== 'home') {
        window.location.hash = '#/';
      }
      return;
    }

    // Approved agents are routed strictly to Courier Portal
    if (session.role === 'agent' && session.accountStatus === 'approved') {
      if (route.name !== 'courier') {
        window.location.hash = '#/courier';
      }
      return;
    }

    // Customers cannot enter Courier Portal
    if (route.name === 'courier') {
      window.location.hash = '#/';
    }
  }, [route.name, session.accountStatus, session.authReady, session.isAdmin, session.role, session.uid]);

  // Escape key handling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (customizingProduct) setCustomizingProduct(null);
      else if (checkoutOpen) setCheckoutOpen(false);
      else if (trackingModal) setTrackingModal(null);
      else if (settingsOpen) setSettingsOpen(false);
      else if (cartOpen) setCartOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cartOpen, checkoutOpen, customizingProduct, settingsOpen, trackingModal]);

  const shellBgCls =
    resolvedTheme === 'dark'
      ? 'bg-[#0B1220] text-slate-100'
      : resolvedTheme === 'warm'
        ? 'bg-[#FDF8EF] text-slate-900'
        : 'bg-slate-50 text-slate-900';
  const containerCls =
    preferences.containerWidth === 'wide' ? 'max-w-[1440px]' : 'max-w-7xl';

  const splashOverlay = splashMounted ? (
    <SplashScreen
      overlay
      exiting={splashExiting}
      storeName={storeSettings.storeName}
      subtitle={!session.authReady ? 'جاري تجهيز الحساب...' : 'جاري التحميل...'}
    />
  ) : null;

  // 1. Auth Loading Gate
  if (!session.authReady) {
    return (
      <SplashScreen
        storeName={storeSettings.storeName}
        subtitle="جاري تجهيز الحساب..."
      />
    );
  }

  // 2. Public Login-First Gate (inDrive style)
  if (!session.uid) {
    return (
      <>
        <AuthView onOpenSettings={() => setSettingsOpen(true)} />
        {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
        <ConfirmModal />
        <ToastContainer />
        {splashOverlay}
      </>
    );
  }

  // 3. Pending / Rejected Agent Onboarding Gate (Blocks orders & store)
  if (session.role === 'agent' && session.accountStatus !== 'approved') {
    return (
      <>
        <AgentReviewView />
        <ConfirmModal />
        <ToastContainer />
        {splashOverlay}
      </>
    );
  }

  const effectiveRoute: AppRoute =
    route.name === 'admin' && !session.isAdmin
      ? session.role === 'agent'
        ? { name: 'courier' }
        : { name: 'home' }
      : route.name === 'courier' && session.role !== 'agent' && !session.isAdmin
        ? { name: 'home' }
        : route;

  const canUseFloatingCart =
    session.role !== 'agent' &&
    effectiveRoute.name !== 'admin' &&
    effectiveRoute.name !== 'courier';
  const showFloatingCart = canUseFloatingCart && isScrolled;

  const handleGoBack = () => {
    const prevHash = backStackRef.current.pop();
    if (prevHash && prevHash !== (window.location.hash || '#/')) {
      goingBackRef.current = true;
      window.location.hash = prevHash;
      return;
    }
    const fallback = session.isAdmin ? '#/admin' : session.role === 'agent' ? '#/courier' : '#/';
    goingBackRef.current = true;
    window.location.hash = fallback;
  };

  return (
    <div className={`min-h-screen flex flex-col ${shellBgCls}`}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:right-2 focus:z-50 focus:bg-orange-600 focus:text-white focus:px-4 focus:py-2 focus:rounded-lg"
      >
        تخطي إلى المحتوى
      </a>

      <Header
        route={effectiveRoute}
        onOpenCart={() => setCartOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onSelectOrder={(orderId) => setTrackingModal({ orderId, fresh: false })}
        hideCartButton={showFloatingCart}
      />

      <main id="main-content" className="flex-1 animate-view-enter" key={effectiveRoute.name === 'cat' || effectiveRoute.name === 'search' || effectiveRoute.name === 'shop' ? `${effectiveRoute.name}-${effectiveRoute.arg}` : effectiveRoute.name}>
        {effectiveRoute.name === 'home' && (
          <HomeView
            onCustomizeProduct={setCustomizingProduct}
            onOpenCart={() => setCartOpen(true)}
          />
        )}
        {effectiveRoute.name === 'cat' && (
          <BrowseView
            key={`cat-${effectiveRoute.arg}`}
            catId={effectiveRoute.arg}
            onCustomizeProduct={setCustomizingProduct}
            onGoBack={handleGoBack}
          />
        )}
        {effectiveRoute.name === 'search' && (
          <BrowseView
            key={`search-${effectiveRoute.arg}`}
            initialQuery={effectiveRoute.arg}
            onCustomizeProduct={setCustomizingProduct}
            onGoBack={handleGoBack}
          />
        )}
        {effectiveRoute.name === 'shop' && (
          <ShopView
            key={`shop-${effectiveRoute.arg}`}
            shopId={effectiveRoute.arg}
            onCustomizeProduct={setCustomizingProduct}
            onGoBack={handleGoBack}
          />
        )}
        {effectiveRoute.name === 'orders' && (
          <OrdersView
            onTrackOrder={(orderId) => setTrackingModal({ orderId, fresh: false })}
            onOpenCart={() => setCartOpen(true)}
            onGoBack={handleGoBack}
          />
        )}
        {effectiveRoute.name === 'support' && <SupportView onGoBack={handleGoBack} />}
        {effectiveRoute.name === 'account' && (
          <AccountView onOpenSettings={() => setSettingsOpen(true)} onGoBack={handleGoBack} />
        )}
        {effectiveRoute.name === 'courier' && <CourierView />}
        {effectiveRoute.name === 'admin' && session.isAdmin && (
          <AdminView
            onTrackOrder={(orderId) => setTrackingModal({ orderId, fresh: false })}
          />
        )}
        {effectiveRoute.name === 'not-found' && (
          <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              الصفحة غير موجودة
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              الرابط الذي طلبته غير صحيح.
            </p>
            <a
              href={session.isAdmin ? '#/admin' : session.role === 'agent' ? '#/courier' : '#/'}
              className="inline-block px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-bold"
            >
              العودة للرئيسية
            </a>
          </div>
        )}
      </main>

      <footer className="mt-6 sm:mt-12 bg-white dark:bg-[#101829] border-t border-slate-200 dark:border-[#22304A] pt-4 pb-24 sm:py-6 text-xs sm:text-sm text-slate-600 dark:text-slate-300 transition-colors duration-150">
        <div className={`${containerCls} mx-auto px-3 sm:px-6 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4`}>
          <div>
            <strong className="text-slate-900 dark:text-slate-100">{storeSettings.storeName}</strong> —{' '}
            {storeSettings.tagline || 'تسوّق وتوصيل من المحلات والمطاعم المتعاقدة إلى باب بيتك.'}
            {storeSettings.supportPhone && (
              <span className="mr-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                · الدعم الفني: {storeSettings.supportPhone}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hover:text-slate-900 dark:hover:text-white font-bold"
            >
              إعدادات الصوت والعرض
            </button>
            <button
              type="button"
              onClick={() => void shareApp()}
              className="text-orange-700 dark:text-orange-400 hover:text-orange-800 dark:hover:text-orange-300 font-bold"
            >
              مشاركة المنصة
            </button>
            {(session.role === 'customer' || session.isAdmin) && (
              <>
                <a href="#/orders" className="hover:text-slate-900 dark:hover:text-white">
                  طلباتي
                </a>
                <a href="#/support" className="hover:text-slate-900 dark:hover:text-white">
                  الدعم والشكاوى
                </a>
                <a href="#/account" className="hover:text-slate-900 dark:hover:text-white">
                  حسابي
                </a>
              </>
            )}
            {(session.role === 'agent' || session.isAdmin) && (
              <a href="#/courier" className="hover:text-slate-900 dark:hover:text-white">
                بوابة المندوب
              </a>
            )}
            {session.isAdmin && (
              <a href="#/admin" className="hover:text-slate-900 dark:hover:text-white">
                الإدارة
              </a>
            )}
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      {/* Draggable floating cart button (يمكن تحريكه يميناً ويساراً وأعلى وأسفل بالماوس أو اللمس) */}
      {showFloatingCart &&
        !cartOpen &&
        !checkoutOpen &&
        !customizingProduct &&
        !trackingModal &&
        !settingsOpen && (
          <DraggableFloatingCart
            count={cartSummary.count}
            subtotal={cartSummary.subtotal}
            bump={cartBump}
            onOpenCart={() => setCartOpen(true)}
          />
        )}

      {/* Draggable animated customer helper robot widget — available across all views */}
      {!cartOpen &&
        !checkoutOpen &&
        !customizingProduct &&
        !trackingModal &&
        !settingsOpen && (
          <SupportBotWidget
            onTrackOrder={(orderId) => setTrackingModal({ orderId, fresh: false })}
          />
        )}

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}

      {customizingProduct && (
        <ProductOptionsModal
          product={customizingProduct}
          onClose={() => setCustomizingProduct(null)}
        />
      )}

      {checkoutOpen && (
        <CheckoutModal
          onClose={() => setCheckoutOpen(false)}
          onOrderPlaced={(order) => {
            setCheckoutOpen(false);
            setTrackingModal({ orderId: order.id, fresh: true });
          }}
        />
      )}

      {trackingModal && (
        <OrderDetailsModal
          orderId={trackingModal.orderId}
          fresh={trackingModal.fresh}
          onClose={() => setTrackingModal(null)}
          onOpenCart={() => setCartOpen(true)}
        />
      )}

      {!phonePromptDismissed &&
        session.authReady &&
        session.uid &&
        !session.isAdmin &&
        session.role === 'customer' &&
        customer.id === session.uid &&
        !customer.phone && (
          <CompleteProfileModal onClose={() => setPhonePromptDismissed(true)} />
        )}

      <MobileBottomNav route={effectiveRoute} onOpenCart={() => setCartOpen(true)} />
      <ConfirmModal />
      <ToastContainer />
      {splashOverlay}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MarketProvider>
        <MarketShell />
      </MarketProvider>
    </ErrorBoundary>
  );
}
