import React, { useMemo, useState } from 'react';
import { ArrowRight, Clock, Heart, Search, Share2, Star, Truck } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { CATEGORIES, categoryById } from '../data/seed';
import type { CategoryId, Product } from '../types/market';
import { fmtCurrency, fmtDate } from '../utils/format';
import { ProductCard, ShopCard } from './ShopAndProductCards';
import { SafeImage } from './ToastAndConfirm';

export function BrowseView({
  catId,
  initialQuery = '',
  onCustomizeProduct,
  onGoBack,
}: {
  catId?: CategoryId;
  initialQuery?: string;
  onCustomizeProduct: (p: Product) => void;
  onGoBack?: () => void;
}) {
  const { db, getShop, preferences } = useMarket();
  const [query, setQuery] = useState(initialQuery);
  const [selectedCat, setSelectedCat] = useState<'all' | CategoryId>(catId || 'all');
  const [sortBy, setSortBy] = useState<'eta' | 'fee' | 'rating' | 'name'>('eta');
  const [openOnly, setOpenOnly] = useState(false);

  const containerCls =
    preferences.containerWidth === 'wide' ? 'max-w-[1440px]' : 'max-w-7xl';

  const activeCategory = catId ? categoryById(catId) : undefined;
  const effectiveCat = catId || selectedCat;

  const filteredShops = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = db.shops.filter((s) => {
      if (effectiveCat !== 'all' && s.cat !== effectiveCat) return false;
      if (openOnly && !s.open) return false;
      if (!q) return true;
      return `${s.name} ${s.desc}`.toLowerCase().includes(q);
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'fee') return a.fee - b.fee;
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'ar');
      if (sortBy === 'rating') {
        const ra = a.ratingCount > 0 ? a.ratingSum / a.ratingCount : 0;
        const rb = b.ratingCount > 0 ? b.ratingSum / b.ratingCount : 0;
        return rb - ra;
      }
      return a.eta - b.eta;
    });
  }, [db.shops, effectiveCat, openOnly, query, sortBy]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return db.products.filter((p) => {
      const s = getShop(p.shopId);
      if (!s) return false;
      if (effectiveCat !== 'all' && s.cat !== effectiveCat) return false;
      if (openOnly && !s.open) return false;
      return `${p.name} ${p.desc} ${p.sub}`.toLowerCase().includes(q);
    });
  }, [db.products, effectiveCat, getShop, openOnly, query]);

  return (
    <div className={`${containerCls} mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-4 sm:space-y-6`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <nav className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5" aria-label="مسار التنقل">
          <a href="#/" className="text-orange-700 dark:text-orange-400 font-bold hover:underline">
            الرئيسية
          </a>
          <span>/</span>
          <span>{activeCategory ? activeCategory.name : 'تصفح المتاجر والبحث'}</span>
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

      <header className="flex items-center gap-3 sm:gap-4">
        <div
          className="w-11 h-11 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl flex items-center justify-center text-xl sm:text-3xl shrink-0"
          style={{ backgroundColor: activeCategory?.tint || '#f1f5f9' }}
        >
          {activeCategory ? activeCategory.icon : '🔎'}
        </div>
        <div>
          <h1 className="text-lg sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
            {activeCategory ? activeCategory.name : 'تصفح المتاجر والمنتجات'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            {activeCategory ? activeCategory.desc : 'ابحث في جميع المحلات والمنتجات المتعاقدة'}
          </p>
        </div>
      </header>

      {!catId && (
        <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-[#131D31] dark:border dark:border-[#24324D] rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              selectedCat === 'all'
                ? 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            الكل
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCat(c.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                selectedCat === c.id
                  ? 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {c.icon} {c.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن محل أو منتج..."
            aria-label="بحث"
            className="w-full rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 pr-10 pl-4 py-2.5 text-sm focus:border-orange-600 focus:outline-none"
          />
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label="الترتيب"
          className="rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] text-slate-900 dark:text-slate-100 px-3.5 py-2.5 text-sm font-medium focus:border-orange-600 focus:outline-none"
        >
          <option value="eta">الأسرع توصيلاً</option>
          <option value="fee">الأقل رسوم توصيل</option>
          <option value="rating">الأعلى تقييماً</option>
          <option value="name">حسب الاسم</option>
        </select>

        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={openOnly}
            onChange={(e) => setOpenOnly(e.target.checked)}
            className="w-4 h-4 accent-orange-600"
          />
          المفتوح الآن فقط
        </label>
      </div>

      {filteredProducts.length > 0 && (
        <section className="space-y-2.5 sm:space-y-3">
          <h2 className="text-sm sm:text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            المنتجات المطابقة ({filteredProducts.length})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {filteredProducts.map((p) => (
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

      {filteredShops.length > 0 ? (
        <section className="space-y-2.5 sm:space-y-3">
          <h2 className="text-sm sm:text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            المحلات ({filteredShops.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
            {filteredShops.map((s) => (
              <ShopCard key={s.id} shop={s} />
            ))}
          </div>
        </section>
      ) : (
        filteredProducts.length === 0 && (
          <div className="rounded-2xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] p-12 text-center text-slate-500 dark:text-slate-400">
            <p className="font-bold text-slate-900 dark:text-slate-100 mb-1">لا توجد نتائج مطابقة</p>
            <p className="text-sm">جرّب كلمة بحث أخرى أو ألغِ التصفية.</p>
          </div>
        )
      )}
    </div>
  );
}

export function ShopView({
  shopId,
  onCustomizeProduct,
  onGoBack,
}: {
  shopId: string;
  onCustomizeProduct: (p: Product) => void;
  onGoBack?: () => void;
}) {
  const { db, getShop, shopProducts, preferences, shareApp, session, isFavoriteShop, toggleFavoriteShop } = useMarket();
  const [query, setQuery] = useState('');
  const [selectedSub, setSelectedSub] = useState('all');
  const containerCls =
    preferences.containerWidth === 'wide' ? 'max-w-[1440px]' : 'max-w-7xl';

  const shop = getShop(shopId);
  if (!shop) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-lg font-bold text-slate-900 dark:text-slate-100">هذا المحل غير موجود أو تم حذفه.</p>
        <a
          href="#/"
          className="inline-block px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-bold"
        >
          العودة للرئيسية
        </a>
      </div>
    );
  }

  const cat = categoryById(shop.cat);
  const allProducts = shopProducts(shop.id);
  const subs = Array.from(new Set(allProducts.map((p) => p.sub || 'عام')));
  const shopReviews = db.reviews
    .filter((r) => r.shopIds.includes(shop.id))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const avgRating = shop.ratingCount > 0 ? (shop.ratingSum / shop.ratingCount).toFixed(1) : null;
  const hasUnreviewedDeliveredOrder = Boolean(
    session.uid &&
      db.orders.some(
        (o) =>
          o.customerId === session.uid &&
          o.status === 3 &&
          !o.reviewed &&
          o.items.some((i) => i.shopId === shop.id)
      )
  );

  const filteredProducts = allProducts.filter((p) => {
    if (selectedSub !== 'all' && (p.sub || 'عام') !== selectedSub) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${p.name} ${p.desc} ${p.sub}`.toLowerCase().includes(q);
  });

  return (
    <div className={`${containerCls} mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-4 sm:space-y-6`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <nav className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5" aria-label="مسار التنقل">
          <a href="#/" className="text-orange-700 dark:text-orange-400 font-bold hover:underline">
            الرئيسية
          </a>
          <span>/</span>
          {cat && (
            <>
              <a href={`#/cat/${cat.id}`} className="text-orange-700 dark:text-orange-400 font-bold hover:underline">
                {cat.name}
              </a>
              <span>/</span>
            </>
          )}
          <span>{shop.name}</span>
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

      <header className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-xl sm:rounded-2xl overflow-hidden">
        {shop.coverImage && (
          <div className="relative h-28 sm:h-56 bg-slate-100 dark:bg-[#19253D] overflow-hidden border-b border-slate-200 dark:border-[#24324D]">
            <SafeImage
              src={shop.coverImage}
              alt={`غلاف ${shop.name}`}
              fallbackIcon={shop.icon}
              className="w-full h-full object-cover"
              fallbackClassName="w-full h-full text-4xl sm:text-5xl"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
          </div>
        )}

        <div className="p-3 sm:p-5 flex flex-wrap items-center gap-3 sm:gap-5">
          <div
            className={`w-14 h-14 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl overflow-hidden flex items-center justify-center text-2xl sm:text-4xl shrink-0 border border-slate-100 dark:border-[#24324D] ${
              shop.coverImage ? '-mt-8 sm:-mt-12 relative z-10 ring-2 sm:ring-4 ring-white dark:ring-[#131D31] shadow-md' : ''
            }`}
            style={{ backgroundColor: cat?.tint || '#f1f5f9' }}
          >
            <SafeImage
              src={shop.image}
              alt={shop.name}
              fallbackIcon={shop.icon}
              className="w-full h-full object-cover"
              fallbackClassName="w-full h-full text-2xl sm:text-4xl"
            />
          </div>
          <div className="flex-1 min-w-[180px]">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display">{shop.name}</h1>
              <span
                className={`text-[11px] sm:text-xs font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md ${
                  shop.open
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                }`}
              >
                {shop.open ? 'مفتوح الآن' : 'مغلق حالياً'}
              </span>
              {avgRating ? (
                <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-extrabold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  {avgRating} / 5 ({shop.ratingCount} {shop.ratingCount === 1 ? 'تقييم' : 'تقييمات'})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-slate-100 dark:bg-[#19253D] text-slate-500 dark:text-slate-400">
                  <Star className="w-3.5 h-3.5 text-slate-400" />
                  جديد
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 sm:mt-1">{shop.desc}</p>
            <div className="flex items-center flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-2 sm:mt-3 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                {shop.eta} د
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Truck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                {shop.fee > 0 ? fmtCurrency(shop.fee) : 'توصيل مجاني'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => toggleFavoriteShop(shop.id)}
              aria-pressed={isFavoriteShop(shop.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl border text-[11px] sm:text-xs font-bold transition-colors ${
                isFavoriteShop(shop.id)
                  ? 'border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  : 'border-slate-200 dark:border-[#24324D] bg-slate-50 dark:bg-[#19253D] hover:bg-slate-100 dark:hover:bg-[#24324D] text-slate-700 dark:text-slate-200'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavoriteShop(shop.id) ? 'fill-rose-500 text-rose-500' : ''}`} />
              <span>{isFavoriteShop(shop.id) ? 'في المفضلة' : 'مفضلة'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void shareApp({
                  title: shop.name,
                  text: `اطلب من ${shop.name} عبر سريع ماركت`,
                  hash: `#/shop/${shop.id}`,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#24324D] bg-slate-50 dark:bg-[#19253D] hover:bg-slate-100 dark:hover:bg-[#24324D] text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-bold shrink-0"
            >
              <Share2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              مشاركة المحل
            </button>
          </div>
        </div>
      </header>

      {!shop.open && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300">
          هذا المحل مغلق حالياً، لا يمكن إضافة منتجاته إلى السلة.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`ابحث في منتجات ${shop.name}...`}
            className="w-full rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 pr-9 pl-3 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-orange-600 focus:outline-none"
          />
        </div>
      </div>

      {subs.length > 1 && (
        <div className="flex flex-wrap gap-1 sm:gap-1.5 p-1 bg-slate-100 dark:bg-[#131D31] dark:border dark:border-[#24324D] rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setSelectedSub('all')}
            className={`px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors ${
              selectedSub === 'all'
                ? 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            الكل
          </button>
          {subs.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSelectedSub(sub)}
              className={`px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors ${
                selectedSub === sub
                  ? 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      )}

      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {filteredProducts.map((p) => (
            <ProductCard key={p.id} product={p} onCustomize={onCustomizeProduct} />
          ))}
        </div>
      ) : (
        <div className="rounded-xl sm:rounded-2xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] p-8 sm:p-12 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          لا توجد منتجات مطابقة في هذا المحل.
        </div>
      )}

      <section className="pt-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
            <span>تقييمات الطلبات الموثقة ({shopReviews.length})</span>
          </h2>
          {avgRating && (
            <span className="inline-flex items-center gap-1 text-sm font-extrabold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-3 py-1 rounded-xl tabular-nums">
              <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
              {avgRating} / 5 ({shop.ratingCount})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
          <span>
            التقييمات تُضاف فقط من عملاء استلموا طلباتهم فعلياً من هذا المحل بعد توصيل الطلب.
          </span>
          {hasUnreviewedDeliveredOrder && (
            <a
              href="#/orders"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shrink-0"
            >
              <Star className="w-3.5 h-3.5 fill-white text-white" />
              <span>لديك طلب مستلم — قيّمه الآن</span>
            </a>
          )}
        </div>

        {shopReviews.length > 0 ? (
          <div className="grid md:grid-cols-2 gap-3">
            {shopReviews.slice(0, 12).map((rev) => (
              <div key={rev.id} className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2 min-w-0">
                    <strong className="text-slate-900 dark:text-slate-100 text-sm truncate">{rev.customerName}</strong>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                      طلب موثق
                    </span>
                  </div>
                  <span className="tabular-nums shrink-0">{fmtDate(rev.createdAt)}</span>
                </div>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-3.5 h-3.5 ${
                        n <= rev.shopRating ? 'fill-amber-500 text-amber-500' : 'text-slate-200 dark:text-slate-700'
                      }`}
                    />
                  ))}
                </div>
                {rev.comment && <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{rev.comment}</p>}
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-8 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            لا توجد تقييمات لهذا المحل بعد. تظهر التقييمات تلقائياً بعد استلام العملاء لطلباتهم وتقييمها.
          </div>
        )}
      </section>
    </div>
  );
}
