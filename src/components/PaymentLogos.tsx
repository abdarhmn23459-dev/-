import React from 'react';
import { Banknote } from 'lucide-react';
import type { PaymentMethod } from '../types/market';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'الدفع نقداً عند الاستلام',
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستاباي (InstaPay)',
};

export function VodafoneCashMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="20" fill="#E60000" />
      <path
        d="M21.4 9.5C14.7 9.5 9.8 14.3 9.8 20.6C9.8 26.2 14.1 30.5 19.8 30.5C25.3 30.5 29.6 26.5 29.6 21C29.6 17.5 27.5 14.7 24.4 13.7C23.5 13.4 22.8 13.2 22.6 12.4C22.4 11.4 23.1 10.3 24.6 9.8C23.6 9.6 22.5 9.5 21.4 9.5Z"
        fill="#FFFFFF"
      />
      <circle cx="19.6" cy="21.4" r="5.1" fill="#E60000" />
    </svg>
  );
}

export function InstaPayMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="instapayBgGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5B2D90" />
          <stop offset="55%" stopColor="#7C2D8E" />
          <stop offset="100%" stopColor="#00A99D" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="40" height="40" rx="11" fill="url(#instapayBgGrad)" />
      {/* Forward double-chevron speed mark */}
      <path
        d="M11.5 13L18.5 20L11.5 27"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20.5 13L27.5 20L20.5 27"
        stroke="#5EEAD4"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VodafoneCashLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <VodafoneCashMark className={compact ? 'w-5 h-5 shrink-0' : 'w-8 h-8 shrink-0'} />
      <span className="leading-tight text-right">
        <span
          className={`block font-extrabold text-[#B91C1C] dark:text-red-300 ${
            compact ? 'text-[11px]' : 'text-sm'
          }`}
        >
          فودافون كاش
        </span>
        {!compact && (
          <span
            dir="ltr"
            className="block text-[10px] font-bold tracking-wide text-slate-500 dark:text-slate-400 uppercase"
          >
            Vodafone Cash
          </span>
        )}
      </span>
    </span>
  );
}

export function InstaPayLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <InstaPayMark className={compact ? 'w-5 h-5 shrink-0' : 'w-8 h-8 shrink-0'} />
      <span className="leading-tight text-right">
        <span
          className={`block font-extrabold text-[#5B2D90] dark:text-purple-300 ${
            compact ? 'text-[11px]' : 'text-sm'
          }`}
        >
          إنستاباي
        </span>
        {!compact && (
          <span
            dir="ltr"
            className="block text-[10px] font-extrabold tracking-wide text-[#008C82] dark:text-teal-300"
          >
            INSTAPAY
          </span>
        )}
      </span>
    </span>
  );
}

export function CashPaymentMark({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shrink-0 ${
        compact ? 'w-5 h-5 rounded-md' : 'w-8 h-8'
      }`}
    >
      <Banknote className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
    </span>
  );
}

export function PaymentMethodBadge({ method }: { method?: PaymentMethod }) {
  const active: PaymentMethod = method || 'cash';
  if (active === 'vodafone_cash') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50/70 dark:bg-red-500/15 px-2 py-1">
        <VodafoneCashLogo compact />
      </span>
    );
  }
  if (active === 'instapay') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 dark:border-purple-500/30 bg-purple-50/70 dark:bg-purple-500/15 px-2 py-1">
        <InstaPayLogo compact />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
      <CashPaymentMark compact />
      <span>عند الاستلام</span>
    </span>
  );
}
