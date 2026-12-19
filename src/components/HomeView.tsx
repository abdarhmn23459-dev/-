import React, { useMemo, useState } from 'react';
import { ArrowLeft, Flame, Heart, MapPin, Navigation, RotateCcw, Search, Share2, Store, Zap } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { CATEGORIES, HERO_IMAGE } from '../data/seed';
import type { Product } from '../types/market';
import { fmtCurrency, fmtDate } from '../utils/format';
import { ProductCard, ShopCard } from './ShopAndProductCards';
import { SafeImage } from './ToastAndConfirm';

export function HomeView({
  onCustomizeProduct,
  onOpenCart,
}: {
  onCustomizeProduct?: (product: Product) => void;
  onOpenCart?: () => void;
}) {
  const {
    db,
    session,
    storeSettings,
    preferences,
    shareApp,
    favoriteShopIds,
    favoriteProductIds,
    reorderFromOrder,
  } = useMarket();
  const [searchQuery, setSearchQuery] = useState('');

  const containerCls =
    preferences.containerWidth === 'wide' ? 'max-w-[1440px]' : 'max-w-7xl';
  const heroPaddingCls =
    preferences.cardHeight === 'short'
      ? 'py-3.5 sm:py-9'
      : preferences.cardHeight === 'tall'
        ? 'py-6 sm:py-20'
        : 'py-4 sm:py-14';
  const catCardAspectCls =
    preferences.cardHeight === 'short'
      ? 'aspect-[16/9] sm:aspect-[16/10]'
      : preferences.cardHeight === 'tall'
        ? 'aspect-[4/3] sm:aspect-square'
        : 'aspect-[16/10] sm:aspect-[4/3]';

  const featuredShops = db.shops
    .filter((s) => s.open)
    .sort((a, b) => a.eta - b.eta)
    .slice(0, 6);

  const recentOrders = useMemo(() => {
    if (!session.uid || session.role === 'agent') return [];
    return db.orders
      .filter((o) => o.customerId === session.uid && o.items.length > 0 && o.status !== -1)
      .slice(0, 3);
  }, [db.orders, session.role, session.uid]);

  const favoriteShops = useMemo(
    () => db.shops.filter((s) => favoriteShopIds.includes(s.id)).slice(0, 6),
    [db.shops, favoriteShopIds]
  );

  const favoriteProducts = useMemo(
    () => db.products.filter((p) => favoriteProductIds.includes(p.id)).slice(0, 4),
    [db.products, favoriteProductIds]
  );

  const popularProducts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of db.orders) {
      if (o.status === -1) continue;
      for (const item of o.items) {
        counts.set(item.pid, (counts.get(item.pid) || 0) + item.qty);
      }
    }
    return db.products
      .filter((p) => p.available && db.shops.some((s) => s.id === p.shopId && s.open))
      .sort((a, b) => {
        const diff = (counts.get(b.id) || 0) - (counts.get(a.id) || 0);
        if (diff !== 0) return diff;
        const sa = db.shops.find((s) => s.id === a.shopId);
        const sb = db.shops.find((s) => s.id === b.shopId);
        const ra = sa && sa.ratingCount > 0 ? sa.ratingSum / sa.ratingCount : 0;
        const rb = sb && sb.ratingCount > 0 ? sb.ratingSum / sb.ratingCount : 0;
        return rb - ra;
      })
      .slice(0, 4);
  }, [db.orders, db.products, db.shops]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    window.location.hash = q ? `#/search/${encodeURIComponent(q)}` : '#/search/';
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative bg-slate-900 text-white overflow-hidden">
        <div className="absolute inset-0">
          <SafeImage
            src={HERO_IMAGE}
            alt="تشكيلة طعام ومشتريات سريع ماركت"
            fallbackIcon="🛵"
            className="w-full h-full object-cover opacity-45"
            fallbackClassName="w-full h-full bg-slate-800 text-5xl"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-slate-950/90 via-slate-950/65 to-slate-950/35" />
        </div>

        <div className={`relative ${containerCls} mx-auto px-3 sm:px-6 ${heroPaddingCls} grid lg:grid-cols-12 gap-3.5 sm:gap-8 items-center`}>
          {/* Ambient drifting glow orbs & twinkling sparkles */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -top-12 right-8 w-52 h-52 sm:w-72 sm:h-72 rounded-full bg-orange-500/30 blur-3xl animate-hero-glow-a" />
            <div className="absolute -bottom-16 left-10 w-48 h-48 sm:w-80 sm:h-80 rounded-full bg-amber-400/20 blur-3xl animate-hero-glow-b" />
            <span
              className="hidden sm:block absolute top-10 right-[42%] w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.9)] animate-hero-sparkle"
              style={{ animationDelay: '0.2s' }}
            />
            <span
              className="hidden sm:block absolute bottom-12 right-[36%] w-1.5 h-1.5 rounded-full bg-orange-300 shadow-[0_0_10px_rgba(253,186,116,0.9)] animate-hero-sparkle"
              style={{ animationDelay: '1.1s' }}
            />
            <span
              className="hidden sm:block absolute top-16 left-[12%] w-2.5 h-2.5 rounded-full bg-white/80 shadow-[0_0_14px_rgba(255,255,255,0.85)] animate-hero-sparkle"
              style={{ animationDelay: '1.8s' }}
            />
          </div>

          <div className="relative z-10 lg:col-span-7 space-y-2.5 sm:space-y-4">
            <div className="animate-hero-fade-up" style={{ animationDelay: '0.04s' }}>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-orange-500/15 border border-orange-400/30 backdrop-blur-sm text-[11px] sm:text-sm font-bold text-orange-300 animate-hero-badge-bob">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-400" />
                </span>
                <span>{storeSettings.tagline || 'توصيل سريع إلى باب بيتك'}</span>
              </div>
            </div>

            <h1
              className="text-lg sm:text-4xl lg:text-5xl font-extrabold leading-tight font-display animate-hero-fade-up"
              style={{ animationDelay: '0.14s' }}
            >
              اطلب من محلاتك المفضلة{' '}
              <span className="relative inline-block">
                <span className="animate-hero-shimmer-text">في دقائق</span>
                <span
                  aria-hidden="true"
                  className="block h-1 sm:h-1.5 w-full rounded-full bg-gradient-to-l from-orange-500 via-amber-400 to-orange-300/60 mt-0.5 animate-hero-underline"
                />
              </span>
            </h1>

            <p
              className="text-slate-200 text-[11px] sm:text-base lg:text-lg max-w-xl leading-snug sm:leading-relaxed animate-hero-fade-up"
              style={{ animationDelay: '0.26s' }}
            >
              مطاعم، شيبسي ومقرمشات، مواد غذائية وحلويات من محلات متعاقدة معنا، تصلك مع أقرب مندوب متاح وبمتابعة حية.
            </p>

            <form
              onSubmit={handleHeroSearch}
              className="flex gap-1.5 sm:gap-2 max-w-xl rounded-2xl animate-hero-fade-up"
              style={{ animationDelay: '0.36s' }}
              role="search"
            >
              <div className="group relative flex-1 rounded-xl transition-transform duration-300 focus-within:scale-[1.01] animate-hero-search-glow">
                <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 group-focus-within:text-orange-500 group-focus-within:scale-110 transition-all duration-300 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن وجبة أو محل أو منتج..."
                  aria-label="بحث في المتاجر والمنتجات"
                  className="w-full rounded-xl bg-white text-slate-900 pr-8 sm:pr-10 pl-3 py-2 sm:py-3 text-xs sm:text-base shadow-lg focus:outline-none focus:ring-2 focus:ring-orange-400/70 transition-shadow duration-300"
                />
              </div>
              <button
                type="submit"
                className="hero-sheen-btn px-3.5 sm:px-6 py-2 sm:py-3 rounded-xl bg-gradient-to-l from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white font-bold text-xs sm:text-base shadow-lg shadow-orange-600/35 hover:shadow-orange-500/50 transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 whitespace-nowrap"
              >
                بحث
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5 sm:gap-2 pt-0.5">
              {CATEGORIES.map((c, idx) => (
                <a
                  key={c.id}
                  href={`#/cat/${c.id}`}
                  style={{ animationDelay: `${0.46 + idx * 0.08}s` }}
                  className="group animate-hero-chip-pop inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-white/95 text-slate-900 hover:bg-orange-50 hover:text-orange-700 text-[11px] sm:text-sm font-bold shadow-md hover:shadow-lg hover:shadow-orange-500/20 transition-all duration-300 hover:-translate-y-1 active:scale-95"
                >
                  <span className="inline-block transition-transform duration-300 group-hover:scale-125 group-hover:-rotate-12">
                    {c.icon}
                  </span>
                  <span>{c.name}</span>
                </a>
              ))}
              <button
                type="button"
                onClick={() => void shareApp()}
                style={{ animationDelay: `${0.46 + CATEGORIES.length * 0.08}s` }}
                className="hero-sheen-btn group animate-hero-chip-pop inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-orange-600/95 hover:bg-orange-500 text-white text-[11px] sm:text-sm font-bold shadow-md shadow-orange-600/30 hover:shadow-lg hover:shadow-orange-500/40 transition-all duration-300 hover:-translate-y-1 active:scale-95"
              >
                <Share2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />
                <span>مشاركة المنصة</span>
              </button>
            </div>
          </div>

          {/* Animated floating delivery showcase (desktop) */}
          <div
            aria-hidden="true"
            className="hidden lg:flex relative z-10 lg:col-span-5 items-center justify-center min-h-[300px] select-none"
          >
            {/* Dashed curved delivery route SVG */}
            <svg
              viewBox="0 0 360 280"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
              fill="none"
            >
              <path
                d="M55 68 C 125 22, 235 28, 302 88"
                stroke="rgba(251,146,60,0.65)"
                strokeWidth="2.5"
                strokeDasharray="8 8"
                strokeLinecap="round"
                className="animate-hero-route-dash"
              />
              <path
                d="M62 214 C 138 258, 240 245, 304 188"
                stroke="rgba(253,224,71,0.5)"
                strokeWidth="2"
                strokeDasharray="7 9"
                strokeLinecap="round"
                className="animate-hero-route-dash"
                style={{ animationDirection: 'reverse' }}
              />
            </svg>

            {/* Concentric expanding GPS pulse rings */}
            <div className="relative flex items-center justify-center">
              <div className="absolute w-44 h-44 rounded-full border border-orange-400/45 animate-hero-ring" />
              <div
                className="absolute w-44 h-44 rounded-full border border-amber-300/35 animate-hero-ring"
                style={{ animationDelay: '1.4s' }}
              />

              {/* Orbiting food emojis */}
              <div className="absolute w-64 h-64 rounded-full border border-dashed border-white/15 animate-hero-orbit">
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-lg shadow-lg animate-hero-orbit-counter">
                  🍔
                </div>
                <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-lg shadow-lg animate-hero-orbit-counter">
                  🥤
                </div>
                <div className="absolute top-1/2 -right-4 -translate-y-1/2 w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-lg shadow-lg animate-hero-orbit-counter">
                  🍕
                </div>
                <div className="absolute top-1/2 -left-4 -translate-y-1/2 w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-lg shadow-lg animate-hero-orbit-counter">
                  🍰
                </div>
              </div>

              {/* Central delivery badge */}
              <div className="relative animate-hero-card-in" style={{ animationDelay: '0.25s' }}>
                <div className="w-32 h-32 rounded-3xl bg-gradient-to-br from-orange-500 via-orange-600 to-amber-500 shadow-[0_20px_50px_-10px_rgba(249,115,22,0.65)] border border-white/30 flex flex-col items-center justify-center animate-hero-scooter">
                  <span className="text-5xl drop-shadow-md">🛵</span>
                  <span className="text-[11px] font-extrabold text-white/95 mt-1 tracking-wide">
                    سريع ماركت
                  </span>
                </div>
              </div>
            </div>

            {/* Floating glass card 1: Top right */}
            <div
              className="absolute top-1 right-0 animate-hero-card-in"
              style={{ animationDelay: '0.4s' }}
            >
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-xl animate-hero-float">
                <div className="w-9 h-9 rounded-xl bg-orange-500/25 text-orange-300 flex items-center justify-center">
                  <Zap className="w-4.5 h-4.5" />
                </div>
                <div className="text-right">
                  <div className="text-xs font-extrabold text-white">توصيل سريع</div>
                  <div className="text-[10px] text-slate-300">مع أقرب مندوب متاح</div>
                </div>
              </div>
            </div>

            {/* Floating glass card 2: Bottom left */}
            <div
              className="absolute bottom-2 left-0 animate-hero-card-in"
              style={{ animationDelay: '0.55s' }}
            >
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-xl animate-hero-float-alt">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/25 text-emerald-300 flex items-center justify-center">
                  <Navigation className="w-4.5 h-4.5" />
                </div>
                <div className="text-right">
                  <div className="text-xs font-extrabold text-white">تتبع مباشر على الخريطة</div>
                  <div className="text-[10px] text-slate-300">الطرق الأسرع والمختصرة</div>
                </div>
              </div>
            </div>

            {/* Floating glass card 3: Top left */}
            <div
              className="absolute top-6 left-2 animate-hero-card-in"
              style={{ animationDelay: '0.7s' }}
            >
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 shadow-lg animate-hero-float-slow">
                <Store className="w-4 h-4 text-amber-300" />
                <span className="text-[11px] font-bold text-white">محلاتك المفضلة</span>
              </div>
            </div>

            {/* Floating pin badge: Bottom right */}
            <div
              className="absolute bottom-8 right-3 animate-hero-card-in"
              style={{ animationDelay: '0.82s' }}
            >
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 shadow-lg animate-hero-float">
                <MapPin className="w-3.5 h-3.5 text-orange-300" />
                <span className="text-[11px] font-bold text-white">لباب بيتك</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className={`${containerCls} mx-auto px-3 sm:px-6 space-y-6 sm:space-y-12 py-4 sm:py-10`}>
        {/* Quick Reorder Strip (for returning customers) */}
        {recentOrders.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600 dark:text-orange-400" />
                  <span>أعد طلبك بضغطة واحدة</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  آخر طلباتك جاهزة للإضافة إلى السلة فوراً
                </p>
              </div>
              <a
                href="#/orders"
                className="text-xs sm:text-sm font-bold text-orange-700 dark:text-orange-400 hover:underline whitespace-nowrap"
              >
                كل طلباتي ←
              </a>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
              {recentOrders.map((order) => {
                const shopNames = Array.from(new Set(order.items.map((i) => i.shopName))).join('، ');
                return (
                  <div
                    key={order.id}
                    className="card-lift bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
                        {shopNames}
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                        {order.items.map((i) => i.name).join(' · ')}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                        {fmtCurrency(order.total)} · {fmtDate(order.createdAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        reorderFromOrder(order.id);
                        onOpenCart?.();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold shrink-0 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>أعد</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Categories */}
        <section>
          <div className="flex items-end justify-between gap-3 mb-3 sm:mb-5">
            <div>
              <h2 className="text-base sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
                تسوّق حسب القسم
              </h2>
              <p className="text-[11px] sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                اختر القسم لتشاهد المحلات المتعاقدة ومنتجاتها
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {CATEGORIES.map((c) => {
              const count = db.shops.filter((s) => s.cat === c.id).length;
              return (
                <a
                  key={c.id}
                  href={`#/cat/${c.id}`}
                  className={`group relative rounded-xl sm:rounded-2xl overflow-hidden ${catCardAspectCls} bg-slate-900 flex flex-col justify-end p-2.5 sm:p-5 text-white transition-transform hover:-translate-y-0.5`}
                >
                  <SafeImage
                    src={c.image}
                    alt={c.name}
                    fallbackIcon={c.icon}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    fallbackClassName="absolute inset-0 w-full h-full text-3xl sm:text-5xl bg-slate-800"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />
                  <div className="relative z-10">
                    <div className="text-xs sm:text-lg font-extrabold font-display leading-tight">
                      {c.icon} {c.name}
                    </div>
                    <p className="text-[10px] sm:text-xs text-slate-200 mt-0.5 sm:mt-1 line-clamp-1 sm:line-clamp-2">
                      {c.desc}
                    </p>
                    <div className="mt-1 sm:mt-2 inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold text-orange-300 tabular-nums">
                      <span>{count} محل متاح</span>
                      <ArrowLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </section>

        {/* Daily Offers & Best Sellers */}
        {popularProducts.length > 0 && onCustomizeProduct && (
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display flex items-center gap-2">
                  <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600 dark:text-orange-400" />
                  <span>العروض اليومية والأكثر طلباً</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  مختارات جاهزة للطلب الآن من أفضل المحلات المفتوحة
                </p>
              </div>
              <a
                href="#/search/"
                className="text-xs sm:text-sm font-bold text-orange-700 dark:text-orange-400 hover:underline whitespace-nowrap"
              >
                تصفح المزيد ←
              </a>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {popularProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  showShop
                  onCustomize={onCustomizeProduct}
                />
              ))}
            </div>
          </section>
        )}

        {/* Customer Favorites Shelf */}
        {(favoriteShops.length > 0 || favoriteProducts.length > 0) && (
          <section className="space-y-4">
            <div>
              <h2 className="text-base sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display flex items-center gap-2">
                <Heart className="w-4 h-4 sm:w-5 sm:h-5 fill-rose-500 text-rose-500" />
                <span>المفضلة لديك</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                محلاتك ومنتجاتك المحفوظة للوصول السريع
              </p>
            </div>
            {favoriteShops.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
                {favoriteShops.map((shop) => (
                  <ShopCard key={shop.id} shop={shop} />
                ))}
              </div>
            )}
            {favoriteProducts.length > 0 && onCustomizeProduct && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {favoriteProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    showShop
                    onCustomize={onCustomizeProduct}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Fastest Open Shops */}
        <section>
          <div className="flex items-end justify-between gap-3 mb-3 sm:mb-5">
            <div>
              <h2 className="text-base sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
                الأسرع توصيلاً
              </h2>
              <p className="text-[11px] sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                محلات مفتوحة الآن بأقل مدة توصيل
              </p>
            </div>
            <a
              href="#/search/"
              className="text-xs sm:text-sm font-bold text-orange-700 dark:text-orange-400 hover:text-orange-800 dark:hover:text-orange-300 whitespace-nowrap"
            >
              عرض الكل ←
            </a>
          </div>

          {featuredShops.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
              {featuredShops.map((shop) => (
                <ShopCard key={shop.id} shop={shop} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl sm:rounded-2xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] p-6 sm:p-10 text-center text-slate-500 dark:text-slate-400 space-y-2.5">
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                {db.shops.length === 0
                  ? 'لم يتم إضافة متاجر بعد في المنصة.'
                  : 'لا توجد محلات مفتوحة حالياً.'}
              </p>
              {db.shops.length === 0 && session.isAdmin && (
                <a
                  href="#/admin"
                  className="inline-block px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold"
                >
                  تهيئة المتاجر من لوحة الإدارة
                </a>
              )}
            </div>
          )}
        </section>

        {/* How it works */}
        <section>
          <h2 className="text-base sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display mb-3 sm:mb-5">
            كيف تعمل المنصة؟
          </h2>
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {[
              {
                n: '1',
                title: 'اختر المحل والمنتجات',
                desc: 'تصفح الأقسام، خصص الحجم والإضافات، وأضف ما تريد إلى السلة.',
              },
              {
                n: '2',
                title: 'أكّد الطلب والمندوب',
                desc: 'أدخل عنوانك، طبّق كود الخصم، واختر المندوب وطريقة الدفع.',
              },
              {
                n: '3',
                title: 'تابع طلبك لحد الباب',
                desc: 'تتبع حالة الطلب لحظياً وقيّم الخدمة بعد التوصيل.',
              },
            ].map((step) => (
              <div
                key={step.n}
                className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-xl sm:rounded-2xl p-2.5 sm:p-6 text-center"
              >
                <div className="w-7 h-7 sm:w-11 sm:h-11 rounded-full bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-400 font-extrabold text-xs sm:text-lg flex items-center justify-center mx-auto mb-1.5 sm:mb-3 tabular-nums">
                  {step.n}
                </div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-[11px] sm:text-base mb-0.5 sm:mb-1 leading-tight">
                  {step.title}
                </h3>
                <p className="text-[10px] sm:text-sm text-slate-600 dark:text-slate-300 leading-snug sm:leading-relaxed line-clamp-3 sm:line-clamp-none">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
