import React, { useState } from 'react';
import { ArrowLeft, Search, Share2 } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { CATEGORIES, HERO_IMAGE } from '../data/seed';
import { ShopCard } from './ShopAndProductCards';
import { SafeImage } from './ToastAndConfirm';

export function HomeView() {
  const { db, session, storeSettings, preferences, shareApp } = useMarket();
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
          <div className="lg:col-span-7 space-y-2 sm:space-y-4">
            <div className="text-[11px] sm:text-sm font-bold text-orange-400">
              {storeSettings.tagline || 'توصيل سريع إلى باب بيتك'}
            </div>
            <h1 className="text-lg sm:text-4xl lg:text-5xl font-extrabold leading-tight font-display">
              اطلب من محلاتك المفضلة <span className="text-orange-400">في دقائق</span>
            </h1>
            <p className="text-slate-200 text-[11px] sm:text-base lg:text-lg max-w-xl leading-snug sm:leading-relaxed">
              مطاعم، شيبسي ومقرمشات، مواد غذائية وحلويات من محلات متعاقدة معنا، تصلك مع أقرب مندوب متاح وبمتابعة حية.
            </p>

            <form onSubmit={handleHeroSearch} className="flex gap-1.5 sm:gap-2 max-w-xl" role="search">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن وجبة أو محل أو منتج..."
                  aria-label="بحث في المتاجر والمنتجات"
                  className="w-full rounded-xl bg-white text-slate-900 pr-8 sm:pr-10 pl-3 py-2 sm:py-3 text-xs sm:text-base focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 sm:px-6 py-2 sm:py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs sm:text-base transition-colors whitespace-nowrap"
              >
                بحث
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5 sm:gap-2 pt-0.5">
              {CATEGORIES.map((c) => (
                <a
                  key={c.id}
                  href={`#/cat/${c.id}`}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-white/95 text-slate-900 hover:bg-orange-50 hover:text-orange-700 text-[11px] sm:text-sm font-bold transition-colors"
                >
                  <span>{c.icon}</span>
                  <span>{c.name}</span>
                </a>
              ))}
              <button
                type="button"
                onClick={() => void shareApp()}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-orange-600/90 hover:bg-orange-600 text-white text-[11px] sm:text-sm font-bold transition-colors"
              >
                <Share2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>مشاركة المنصة</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className={`${containerCls} mx-auto px-3 sm:px-6 space-y-6 sm:space-y-12 py-4 sm:py-10`}>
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
