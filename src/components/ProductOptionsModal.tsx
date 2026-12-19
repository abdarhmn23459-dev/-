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
  const { addToCart, getShop } = useMarket();
  const shop = getShop(product.shopId);

  const sizes = product.sizes || [];
  const extras = product.extras || [];
  const hasSizes = sizes.length > 0;

  const [selectedSizeId, setSelectedSizeId] = useState<string | undefined>(undefined);
  const [selectedExtraIds, setSelectedExtraIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(1);

  const selectedSize: ProductSizeOption | undefined = useMemo(
    () => sizes.find((s) => s.id === selectedSizeId),
    [sizes, selectedSizeId]
  );

  const selectedExtras: ProductExtraOption[] = useMemo(
    () => extras.filter((e) => selectedExtraIds.includes(e.id)),
    [extras, selectedExtraIds]
  );

  const needsSizeSelection = hasSizes && !selectedSize;

  const unitPrice = useMemo(() => {
    const extrasSum = selectedExtras.reduce((sum, e) => sum + e.price, 0);
    return computeUnitPrice(product, selectedSize, extrasSum);
  }, [product, selectedExtras, selectedSize]);

  const toggleExtra = (id: string) => {
    setSelectedExtraIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    if (needsSizeSelection) return;
    addToCart(product, {
      size: selectedSize,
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
          <div className="flex items-center gap-2 bg-white dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] rounded-xl p-1">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="إنقاص الكمية"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#24324D]"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center font-bold tabular-nums text-slate-900 dark:text-slate-100">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(99, q + 1))}
              aria-label="زيادة الكمية"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#24324D]"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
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
            {needsSizeSelection ? 'اختر الحجم أولاً' : `إضافة للسلة · ${fmtCurrency(unitPrice * qty)}`}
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
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">اختر الحجم</h3>
              {needsSizeSelection && (
                <span className="text-xs font-bold text-orange-700 dark:text-orange-400">مطلوب</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {sizes.map((sz) => {
                const active = sz.id === selectedSizeId;
                const szPrice = getSizePrice(sz);
                return (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => setSelectedSizeId(sz.id)}
                    aria-pressed={active}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                      active
                        ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15 text-orange-900 dark:text-orange-300 font-bold'
                        : 'border-slate-200 dark:border-[#24324D] hover:bg-slate-50 dark:hover:bg-[#19253D] text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="truncate">{sz.label}</span>
                    <span className="text-xs font-bold tabular-nums shrink-0">
                      {fmtCurrency(szPrice)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {extras.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">إضافات اختيارية</h3>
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
