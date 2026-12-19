import React from 'react';
import { Clock, Heart, Plus, SlidersHorizontal, Star, Truck } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { categoryById } from '../data/seed';
import type { Product, Shop } from '../types/market';
import { fmtCurrency } from '../utils/format';
import { getProductDisplayPrice } from '../utils/pricing';
import { SafeImage } from './ToastAndConfirm';

export function ShopCard({ shop }: { shop: Shop }) {
  const { shopProducts, preferences, isFavoriteShop, toggleFavoriteShop } = useMarket();
  const cat = categoryById(shop.cat);
  const count = shopProducts(shop.id).length;
  const fav = isFavoriteShop(shop.id);
  const avgRating = shop.ratingCount > 0 ? (shop.ratingSum / shop.ratingCount).toFixed(1) : null;
  const cardPad =
    preferences.cardHeight === 'short'
      ? 'p-2.5 sm:p-3.5'
      : preferences.cardHeight === 'tall'
        ? 'p-3.5 sm:p-5 sm:min-h-[148px]'
        : 'p-3 sm:p-4';

  return (
    <div
      className={`card-lift group relative bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-xl sm:rounded-2xl overflow-hidden transition-all duration-200 hover:border-orange-300 dark:hover:border-orange-500/50 hover:shadow-lg ${
        !shop.open ? 'opacity-80' : ''
      }`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleFavoriteShop(shop.id);
        }}
        aria-label={fav ? `إزالة ${shop.name} من المفضلة` : `إضافة ${shop.name} إلى المفضلة`}
        aria-pressed={fav}
        className={`absolute top-2.5 left-2.5 z-20 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border shadow-sm transition-all duration-200 active:scale-90 ${
          fav
            ? 'bg-rose-500 border-rose-400 text-white animate-heart-pop'
            : 'bg-white/90 dark:bg-[#0F1729]/85 border-slate-200/80 dark:border-[#2A3A58] text-slate-600 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400'
        }`}
      >
        <Heart className={`w-4 h-4 ${fav ? 'fill-white' : ''}`} />
      </button>

      <a href={`#/shop/${shop.id}`} className="block">
      {shop.coverImage && (
        <div className="relative h-20 sm:h-32 bg-slate-100 dark:bg-[#19253D] overflow-hidden border-b border-slate-100 dark:border-[#24324D]">
          <SafeImage
            src={shop.coverImage}
            alt={`غلاف ${shop.name}`}
            fallbackIcon={shop.icon}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            fallbackClassName="w-full h-full text-3xl sm:text-4xl"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        </div>
      )}

      <div className={cardPad}>
        <div className="flex items-start gap-2.5 sm:gap-4">
          <div
            className={`w-11 h-11 sm:w-16 sm:h-16 rounded-xl overflow-hidden flex items-center justify-center text-xl sm:text-3xl shrink-0 border border-slate-100 dark:border-[#24324D] ${
              shop.coverImage ? '-mt-6 sm:-mt-8 relative z-10 ring-2 ring-white dark:ring-[#131D31] shadow-sm' : ''
            }`}
            style={{ backgroundColor: cat?.tint || '#f1f5f9' }}
          >
            <SafeImage
              src={shop.image}
              alt={shop.name}
              fallbackIcon={shop.icon}
              className="w-full h-full object-cover"
              fallbackClassName="w-full h-full text-xl sm:text-3xl"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 truncate group-hover:text-orange-700 dark:group-hover:text-orange-400 transition-colors">
                  {shop.name}
                </h3>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  {avgRating ? (
                    <span className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-extrabold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-1.5 py-0.5 rounded-md tabular-nums">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      <span>{avgRating}</span>
                      <span className="text-amber-700/80 dark:text-amber-300/80 font-semibold">
                        ({shop.ratingCount})
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-[#19253D] px-1.5 py-0.5 rounded-md">
                      <Star className="w-3 h-3 text-slate-400" />
                      <span>جديد</span>
                    </span>
                  )}
                </div>
              </div>
              <span
                className={`text-[11px] sm:text-xs font-bold shrink-0 ${
                  shop.open
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {shop.open ? 'مفتوح' : 'مغلق'}
              </span>
            </div>

            <p className="text-[11px] sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-1 sm:line-clamp-2 mt-1 leading-snug sm:leading-relaxed">
              {shop.desc}
            </p>

            <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-1.5 sm:mt-2.5 tabular-nums">
              <span className="inline-flex items-center gap-0.5 sm:gap-1">
                <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                {shop.eta} د
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 sm:gap-1">
                <Truck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                {shop.fee > 0 ? fmtCurrency(shop.fee) : 'مجاني'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{count} منتج</span>
            </div>
          </div>
        </div>
      </div>
    </a>
    </div>
  );
}

export function ProductCard({
  product,
  showShop = false,
  onCustomize,
}: {
  product: Product;
  showShop?: boolean;
  onCustomize: (product: Product) => void;
}) {
  const { getShop, addToCart, productTotalInCart, preferences, isFavoriteProduct, toggleFavoriteProduct } = useMarket();
  const shop = getShop(product.shopId);
  if (!shop) return null;

  const fav = isFavoriteProduct(product.id);
  const totalQty = productTotalInCart(product.id);
  const hasOptions = Boolean(
    (product.sizes && product.sizes.length > 0) || (product.extras && product.extras.length > 0)
  );
  const displayPrice = getProductDisplayPrice(product);
  const canOrder = shop.open && product.available;
  const aspectCls =
    preferences.cardHeight === 'short'
      ? 'aspect-[16/9] sm:aspect-[16/10]'
      : preferences.cardHeight === 'tall'
        ? 'aspect-[4/3] sm:aspect-square'
        : 'aspect-[16/10] sm:aspect-[4/3]';
  const bodyPadCls =
    preferences.cardHeight === 'short'
      ? 'p-2.5 sm:p-3'
      : preferences.cardHeight === 'tall'
        ? 'p-3 sm:p-5'
        : 'p-2.5 sm:p-4';

  return (
    <article
      className={`card-lift group bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-xl sm:rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:border-orange-300 dark:hover:border-orange-500/50 hover:shadow-lg ${
        !canOrder ? 'opacity-80' : ''
      }`}
    >
      <div className={`relative ${aspectCls} bg-slate-100 dark:bg-[#19253D] overflow-hidden`}>
        <SafeImage
          src={product.image}
          alt={product.name}
          fallbackIcon={product.icon}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          fallbackClassName="w-full h-full text-3xl sm:text-5xl"
        />
        <button
          type="button"
          onClick={() => toggleFavoriteProduct(product.id)}
          aria-label={fav ? `إزالة ${product.name} من المفضلة` : `إضافة ${product.name} إلى المفضلة`}
          aria-pressed={fav}
          className={`absolute top-2 left-2 z-10 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border shadow-sm transition-all duration-200 active:scale-90 ${
            fav
              ? 'bg-rose-500 border-rose-400 text-white animate-heart-pop'
              : 'bg-white/90 dark:bg-[#0F1729]/85 border-slate-200/80 dark:border-[#2A3A58] text-slate-600 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-white' : ''}`} />
        </button>
        {!product.available && (
          <span className="absolute top-2 right-2 bg-slate-900 text-white text-[10px] sm:text-xs font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md">
            غير متوفر
          </span>
        )}
        {totalQty > 0 && canOrder && (
          <span className="absolute bottom-2 left-2 bg-orange-600 text-white text-[10px] sm:text-xs font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md shadow-sm tabular-nums">
            في السلة: {totalQty}
          </span>
        )}
      </div>

      <div className={`${bodyPadCls} flex flex-col flex-1`}>
        {showShop && (
          <a
            href={`#/shop/${shop.id}`}
            className="text-[10px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-orange-700 dark:hover:text-orange-400 mb-0.5 truncate"
          >
            {shop.name}
          </a>
        )}
        <div className="text-[10px] sm:text-xs text-slate-400 mb-0.5">{product.sub || 'عام'}</div>
        <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-base leading-snug line-clamp-1 sm:line-clamp-none">
          {product.name}
        </h4>
        {product.desc && (
          <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1 line-clamp-1 sm:line-clamp-2 leading-snug sm:leading-relaxed">
            {product.desc}
          </p>
        )}

        <div className="mt-auto pt-2 sm:pt-4 flex items-center justify-between gap-1.5 sm:gap-2">
          <strong className="text-xs sm:text-base font-extrabold text-slate-900 dark:text-slate-100 tabular-nums leading-tight">
            {displayPrice.isStartingFrom ? (
              <span className="inline-flex flex-col sm:flex-row sm:items-baseline sm:gap-1">
                <span className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
                  يبدأ من
                </span>
                <span>{fmtCurrency(displayPrice.price)}</span>
              </span>
            ) : (
              fmtCurrency(displayPrice.price)
            )}
          </strong>

          {!shop.open ? (
            <button
              type="button"
              disabled
              className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-slate-100 dark:bg-[#19253D] text-slate-500 dark:text-slate-400 text-[10px] sm:text-xs font-bold"
            >
              مغلق
            </button>
          ) : !product.available ? (
            <button
              type="button"
              disabled
              className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-slate-100 dark:bg-[#19253D] text-slate-500 dark:text-slate-400 text-[10px] sm:text-xs font-bold"
            >
              نفذ
            </button>
          ) : (
            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={() => onCustomize(product)}
                title="تخصيص الخيارات والملاحظات"
                aria-label={`تخصيص ${product.name}`}
                className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#19253D] hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              <button
                type="button"
                onClick={() => (hasOptions ? onCustomize(product) : addToCart(product))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>{hasOptions ? 'اختر' : 'أضف'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
