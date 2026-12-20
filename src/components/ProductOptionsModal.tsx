import React, { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import type { Product, ProductExtraOption, ProductSizeOption } from '../types/market';
import { fmtCurrency } from '../utils/format';
import { computeUnitPrice, getSizePrice } from '../utils/pricing';
import { ModalShell, SafeImage } from './ToastAndConfirm';

export function ProductOptionsModal({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const { addToCart, getShop, notify } = useMarket();
  const shop = getShop(product.shopId);

  const sizes = product.sizes || [];
  const extras = product.extras || [];
  const hasSizes = sizes.length > 0;

  // Multi-size quantities map: customers can pick e.g. 1 Large + 2 Small in one go
  const [sizeQuantities, setSizeQuantities] = useState<Record<string, number>>({});
  const [selectedExtraIds, setSelectedExtraIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(1);

  const selectedExtras: ProductExtraOption[] = useMemo(
    () => extras.filter((e) => selectedExtraIds.includes(e.id)),
    [extras, selectedExtraIds]
  );

  const extrasSum = useMemo(
    () => selectedExtras.reduce((sum, e) => sum + e.price, 0),
    [selectedExtras]
  );

  const selectedSizeEntries = useMemo(
    () =>
      sizes
        .map((sz) => ({ size: sz, qty: sizeQuantities[sz.id] || 0 }))
        .filter((entry) => entry.qty > 0),
    [sizeQuantities, sizes]
  );

  const totalSelectedQty = useMemo(
    () =>
      hasSizes
        ? selectedSizeEntries.reduce((sum, entry) => sum + entry.qty, 0)
        : qty,
    [hasSizes, qty, selectedSizeEntries]
  );

  const needsSizeSelection = hasSizes && selectedSizeEntries.length === 0;

  const grandTotal = useMemo(() => {
    if (hasSizes) {
      return selectedSizeEntries.reduce(
        (sum, entry) => sum + computeUnitPrice(product, entry.size, extrasSum) * entry.qty,
        0
      );
    }
    return computeUnitPrice(product, undefined, extrasSum) * qty;
  }, [extrasSum, hasSizes, product, qty, selectedSizeEntries]);

  const setSizeQty = (sizeId: string, nextQty: number) => {
    const clamped = Math.max(0, Math.min(99, nextQty));
    setSizeQuantities((prev) => {
      if (clamped === 0) {
        if (!(sizeId in prev)) return prev;
        const copy = { ...prev };
        delete copy[sizeId];
        return copy;
      }
      return { ...prev, [sizeId]: clamped };
    });
  };

  const toggleExtra = (id: string) => {
    setSelectedExtraIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    if (needsSizeSelection) return;

    if (hasSizes) {
      const multi = selectedSizeEntries.length > 1;
      selectedSizeEntries.forEach((entry) => {
        addToCart(product, {
          size: entry.size,
          extras: selectedExtras,
          note,
          qty: entry.qty,
          silent: multi,
        });
      });
      if (multi) {
        const summary = selectedSizeEntries
          .map((e) => `${e.size.label} ×${e.qty}`)
          .join('، ');
        notify(`أُضيف «${product.name}» (${summary}) إلى السلة`, 'ok');
      }
      onClose();
      return;
    }

    addToCart(product, {
      extras: selectedExtras,
      note,
      qty,
    });
    onClose();
  };

  return (
    <ModalShell
      title={product.name}
      onClose={onClose}
      footer={
        <>
          {hasSizes ? (
            <div className="flex flex-col justify-center min-w-0 flex-1 sm:flex-initial">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {totalSelectedQty > 0
                  ? `الإجمالي (${totalSelectedQty} قطعة · ${selectedSizeEntries.length} ${selectedSizeEntries.length === 1 ? 'حجم' : 'أحجام'})`
                  : 'لم يتم اختيار أي حجم بعد'}
              </span>
              {totalSelectedQty > 0 && (
                <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                  {fmtCurrency(grandTotal)}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-white dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] rounded-xl p-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="إنقاص الكمية"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#24324D]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(99, q + 1))}
                aria-label="زيادة الكمية"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#24324D]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            disabled={needsSizeSelection}
            className={`flex-1 sm:flex-initial px-6 py-2.5 rounded-xl text-sm font-bold transition-colors tabular-nums ${
              needsSizeSelection
                ? 'bg-slate-200 dark:bg-[#24324D] text-slate-500 dark:text-slate-400 cursor-not-allowed'
                : 'bg-orange-600 hover:bg-orange-700 text-white'
            }`}
          >
            {needsSizeSelection
              ? 'اختر حجماً واحداً على الأقل'
              : `إضافة للسلة · ${fmtCurrency(grandTotal)}`}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 dark:bg-[#19253D] shrink-0">
            <SafeImage
              src={product.image}
              alt={product.name}
              fallbackIcon={product.icon}
              className="w-full h-full object-cover"
              fallbackClassName="w-full h-full text-3xl"
            />
          </div>
          <div>
            {shop && <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{shop.name}</div>}
            <div className="text-sm text-slate-600 dark:text-slate-300 mt-1">{product.desc || 'منتج طازج'}</div>
            {!hasSizes && (
              <div className="text-sm font-bold text-orange-700 dark:text-orange-400 mt-1 tabular-nums">
                السعر: {fmtCurrency(product.price)}
              </div>
            )}
          </div>
        </div>

        {hasSizes && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                اختر الأحجام والكميات
              </h3>
              <span className="text-xs font-bold text-orange-700 dark:text-orange-400">
                يمكنك اختيار أكثر من حجم
              </span>
            </div>

            <div className="space-y-2">
              {sizes.map((sz) => {
                const szQty = sizeQuantities[sz.id] || 0;
                const active = szQty > 0;
                const szPrice = getSizePrice(sz);

                return (
                  <div
                    key={sz.id}
                    onClick={() => {
                      if (!active) setSizeQty(sz.id, 1);
                    }}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-colors ${
                      active
                        ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15'
                        : 'border-slate-200 dark:border-[#24324D] hover:bg-slate-50 dark:hover:bg-[#19253D] cursor-pointer'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-sm truncate ${
                          active
                            ? 'font-extrabold text-orange-950 dark:text-orange-200'
                            : 'font-bold text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {sz.label}
                      </div>
                      <div className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        {fmtCurrency(szPrice)}
                        {active && szQty > 1 && (
                          <span className="text-orange-700 dark:text-orange-300 mr-1.5">
                            · الإجمالي {fmtCurrency(szPrice * szQty)}
                          </span>
                        )}
                      </div>
                    </div>

                    {active ? (
                      <div
                        className="flex items-center gap-1.5 bg-white dark:bg-[#131D31] border border-orange-300 dark:border-orange-500/40 rounded-xl p-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSizeQty(sz.id, szQty - 1)}
                          aria-label={`إنقاص كمية ${sz.label}`}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#24324D]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-sm font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                          {szQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSizeQty(sz.id, szQty + 1)}
                          aria-label={`زيادة كمية ${sz.label}`}
                          className="w-7 h-7 rounded-lg flex items-center justify-center bg-orange-600 hover:bg-orange-700 text-white"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSizeQty(sz.id, 1);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-orange-500 hover:text-orange-700 dark:hover:text-orange-300 shrink-0 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        أضف
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {selectedSizeEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span>المحدد:</span>
                {selectedSizeEntries.map((entry) => (
                  <span
                    key={entry.size.id}
                    className="px-2 py-0.5 rounded-md bg-orange-100/80 dark:bg-orange-500/20 text-orange-800 dark:text-orange-300 tabular-nums"
                  >
                    {entry.size.label} ×{entry.qty}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {extras.length > 0 && (
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">إضافات اختيارية</h3>
              {hasSizes && totalSelectedQty > 1 && selectedExtras.length > 0 && (
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  تُحسب لكل قطعة ({totalSelectedQty})
                </span>
              )}
            </div>
            <div className="space-y-2">
              {extras.map((ex) => {
                const checked = selectedExtraIds.includes(ex.id);
                return (
                  <label
                    key={ex.id}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15'
                        : 'border-slate-200 dark:border-[#24324D] hover:bg-slate-50 dark:hover:bg-[#19253D]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleExtra(ex.id)}
                        className="w-4 h-4 accent-orange-600"
                      />
                      {ex.label}
                    </span>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                      {ex.price > 0 ? `+${fmtCurrency(ex.price)}` : 'مجاني'}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label htmlFor="itemNote" className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-1.5">
            ملاحظات على الصنف (اختياري)
          </label>
          <input
            id="itemNote"
            type="text"
            value={note}
            maxLength={120}
            onChange={(e) => setNote(e.target.value)}
            placeholder="مثال: بدون مخلل، تسوية زيادة، صوص منفصل..."
            className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:border-orange-600 focus:outline-none"
          />
        </div>
      </div>
    </ModalShell>
  );
}
