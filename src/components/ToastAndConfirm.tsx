import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useMarket } from '../context/MarketContext';

export function SafeImage({
  src,
  alt,
  fallbackIcon,
  className = '',
  fallbackClassName = '',
}: {
  src?: string;
  alt: string;
  fallbackIcon: string;
  className?: string;
  fallbackClassName?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-100 dark:bg-[#19253D] text-slate-700 dark:text-slate-200 select-none ${fallbackClassName}`}
        aria-label={alt}
      >
        <span>{fallbackIcon}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function ToastContainer() {
  const { toasts } = useMarket();
  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 items-center pointer-events-none max-w-[92vw]"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium shadow-lg text-white ${
            t.tone === 'ok'
              ? 'bg-emerald-700'
              : t.tone === 'err'
                ? 'bg-red-700'
                : 'bg-slate-900'
          }`}
        >
          {t.tone === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : t.tone === 'err' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <Info className="w-4 h-4 shrink-0" />
          )}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

export function ConfirmModal() {
  const { confirmState, closeConfirm } = useMarket();
  if (!confirmState) return null;

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeConfirm();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="animate-modal-pop bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl w-full max-w-md shadow-xl p-6 text-center"
      >
        <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" />
        </div>
        {confirmState.title && (
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">
            {confirmState.title}
          </h3>
        )}
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
          {confirmState.message}
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              const fn = confirmState.onConfirm;
              closeConfirm();
              fn();
            }}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-colors ${
              confirmState.danger !== false
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-orange-600 hover:bg-orange-700'
            }`}
          >
            {confirmState.confirmLabel || 'تأكيد'}
          </button>
          <button
            type="button"
            onClick={closeConfirm}
            className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#19253D] hover:bg-slate-200 dark:hover:bg-[#223252] transition-colors"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}

export function ModalShell({
  title,
  onClose,
  maxWidth = 'max-w-xl',
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`animate-modal-pop bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl w-full ${maxWidth} my-auto shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#24324D]">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#19253D] hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 max-h-[75vh] overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#24324D] bg-slate-50 dark:bg-[#0F1729] flex items-center justify-between gap-3 flex-wrap">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
