import React from 'react';
import { Minus, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { fmtCurrency } from '../utils/format';
import { InstaPayLogo, VodafoneCashLogo } from './PaymentLogos';
import { SafeImage } from './ToastAndConfirm';

export function CartDrawer({
  open,
  onClose,
  onCheckout,
}: {
  open: boolean;
  onClose: () => void;
  onCheckout: () => void;
}) {
  const {
    cartSummary,
    storeSettings,
    changeCartQty,
    removeCartLine,
    clearCart,
    askConfirm,
    validateCartForCheckout,
    notify,
  } = useMarket();

  if (!open) return null;

  const threshold = Number(storeSettings.freeDeliveryFrom || 0);
  const leftForFree = Math.max(0, threshold - cartSummary.subtotal);
  const progressPct = threshold > 0 ? Math.min(100, (cartSummary.subtotal / threshold) * 100) : 0;

  const handleCheckoutClick = () => {
    const issue = validateCartForCheckout();
    if (issue) {
      notify(issue, 'err');
      return;
    }
    onCheckout();
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/45 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="سلة المشتريات"
        className="relative z-10 w-full max-w-md bg-white dark:bg-[#101829] h-full shadow-2xl flex flex-col border-r border-slate-200 dark:border-[#22304A]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#22304A]">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">سلة المشتريات</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق السلة"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#19253D] hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!cartSummary.count ? (
            <div className="text-center py-16 px-4 text-slate-500 dark:text-slate-400">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#19253D] flex items-center justify-center mb-3 text-slate-400">
                <ShoppingCart className="w-7 h-7" />
              </div>
              <p className="font-bold text-slate-900 dark:text-slate-100 mb-1">السلة فارغة</p>
              <p className="text-sm">أضف منتجات من المحلات لتظهر هنا.</p>
            </div>
          ) : (
            cartSummary.groups.map((group) => (
              <section
                key={group.shop.id}
                className="border border-slate-200 dark:border-[#24324D] rounded-2xl overflow-hidden bg-white dark:bg-[#131D31]"
              >
                <header className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50 dark:bg-[#0F1729] border-b border-slate-200 dark:border-[#24324D]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl overflow-hidden bg-white dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] flex items-center justify-center shrink-0">
                      <SafeImage
                        src={group.shop.image}
                        alt={group.shop.name}
                        fallbackIcon={group.shop.icon}
                        className="w-full h-full object-cover"
                        fallbackClassName="w-full h-full text-xl"
                      />
                    </div>
                    <div className="min-w-0">
                      <a
                        href={`#/shop/${group.shop.id}`}
                        onClick={onClose}
                        className="font-bold text-sm text-slate-900 dark:text-slate-100 hover:text-orange-700 dark:hover:text-orange-400 truncate block"
                      >
                        {group.shop.name}
                      </a>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {group.shop.eta} دقيقة ·{' '}
                        {group.shop.fee > 0 ? fmtCurrency(group.shop.fee) : 'توصيل مجاني'}
                      </div>
                    </div>
                  </div>
                  <span className="font-extrabold text-sm text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                    {fmtCurrency(group.subtotal)}
                  </span>
                </header>

                <div className="divide-y divide-slate-100 dark:divide-[#24324D]">
                  {group.lines.map(({ line, product, unitPrice, lineTotal }) => (
                    <div key={line.lineKey} className="p-3.5 flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#19253D] flex items-center justify-center text-xl shrink-0">
                        {product.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-slate-100 leading-snug">
                          {product.name}
                        </div>
                        {(line.sizeLabel || line.extraLabels.length > 0) && (
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {[line.sizeLabel, ...line.extraLabels].filter(Boolean).join(' · ')}
                          </div>
                        )}
                        {line.note && (
                          <div className="text-xs text-orange-700 dark:text-orange-400 mt-0.5">
                            ملاحظة: {line.note}
                          </div>
                        )}
                        {!product.available && (
                          <div className="text-xs font-bold text-red-700 dark:text-red-400 mt-1">
                            غير متوفر حالياً — يرجى حذفه
                          </div>
                        )}
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                          {fmtCurrency(unitPrice)} × {line.qty} ={' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {fmtCurrency(lineTotal)}
                          </strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="inline-flex items-center bg-orange-50 dark:bg-orange-500/15 rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={() => changeCartQty(line.lineKey, -1)}
                            aria-label="إنقاص الكمية"
                            className="w-7 h-7 rounded-md bg-white dark:bg-[#19253D] text-orange-700 dark:text-orange-300 flex items-center justify-center hover:bg-orange-600 hover:text-white transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                            {line.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeCartQty(line.lineKey, 1)}
                            aria-label="زيادة الكمية"
                            className="w-7 h-7 rounded-md bg-white dark:bg-[#19253D] text-orange-700 dark:text-orange-300 flex items-center justify-center hover:bg-orange-600 hover:text-white transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeCartLine(line.lineKey)}
                          aria-label={`حذف ${product.name}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {!group.shop.open && (
                  <div className="bg-amber-50 dark:bg-amber-500/15 border-t border-amber-200 dark:border-amber-500/30 px-4 py-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                    هذا المحل مغلق حالياً، احذف منتجاته لإتمام الطلب.
                  </div>
                )}
              </section>
            ))
          )}
        </div>

        <div className="border-t border-slate-200 dark:border-[#22304A] p-4 bg-white dark:bg-[#101829]">
          {!cartSummary.count ? (
            <a
              href="#/"
              onClick={onClose}
              className="block w-full text-center py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm transition-colors"
            >
              ابدأ التسوق
            </a>
          ) : (
            <div className="space-y-3">
              {threshold > 0 && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-3.5 py-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  {cartSummary.freeDelivery ? (
                    <span>حصلت على توصيل مجاني لهذا الطلب.</span>
                  ) : (
                    <>
                      <span className="tabular-nums">
                        أضف منتجات بقيمة {fmtCurrency(leftForFree)} للحصول على توصيل مجاني
                      </span>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-emerald-200 dark:bg-emerald-950 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 dark:bg-emerald-400 rounded-full transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>إجمالي المنتجات</span>
                  <span className="tabular-nums">{fmtCurrency(cartSummary.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>
                    رسوم التوصيل ({cartSummary.groups.length}{' '}
                    {cartSummary.groups.length > 1 ? 'محلات' : 'محل'})
                  </span>
                  <span
                    className={`tabular-nums ${
                      cartSummary.freeDelivery
                        ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                        : ''
                    }`}
                  >
                    {cartSummary.freeDelivery ? 'مجاناً' : fmtCurrency(cartSummary.delivery)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-slate-900 dark:text-slate-100 pt-2 border-t border-dashed border-slate-200 dark:border-[#2A3A58]">
                  <span>الإجمالي</span>
                  <span className="tabular-nums">{fmtCurrency(cartSummary.total)}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCheckoutClick}
                  className="flex-1 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm transition-colors"
                >
                  إتمام الطلب
                </button>
                <button
                  type="button"
                  onClick={() =>
                    askConfirm({
                      title: 'تفريغ السلة',
                      message: 'هل تريد حذف جميع المنتجات من السلة؟',
                      confirmLabel: 'نعم، تفريغ',
                      onConfirm: clearCart,
                    })
                  }
                  className="px-4 py-3 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19253D] font-bold text-sm transition-colors"
                >
                  تفريغ
                </button>
              </div>

              <div className="flex items-center justify-center gap-3 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>ندعم الدفع:</span>
                <VodafoneCashLogo compact />
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <InstaPayLogo compact />
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span className="font-bold text-slate-700 dark:text-slate-200">عند الاستلام</span>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
