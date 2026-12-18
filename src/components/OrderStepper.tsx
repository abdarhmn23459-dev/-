import React from 'react';
import { Check, XCircle } from 'lucide-react';
import type { Order } from '../types/market';
import { fmtTime, STATUS_LABELS } from '../utils/format';

const STEPS = [0, 1, 2, 3] as const;

export function OrderStepper({ order }: { order: Order }) {
  if (order.status === -1) {
    return (
      <div className="my-3 flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 px-3.5 py-2.5 text-sm text-red-800 dark:text-red-300">
        <XCircle className="w-4 h-4 shrink-0" />
        <div>
          <span className="font-bold">تم إلغاء الطلب</span>
          {order.cancelReason && (
            <span className="text-red-700 dark:text-red-300"> — {order.cancelReason}</span>
          )}
          {order.cancelledAt && (
            <span className="text-xs text-red-600 dark:text-red-400 mr-2 tabular-nums">
              ({fmtTime(order.cancelledAt)})
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <ol className="grid grid-cols-4 gap-1 my-4" aria-label="حالة الطلب">
      {STEPS.map((idx) => {
        const done = idx < order.status || (order.status === 3 && idx === 3);
        const current = idx === order.status && order.status < 3;
        return (
          <li key={idx} className="relative text-center flex flex-col items-center">
            {idx > 0 && (
              <div
                className={`hidden sm:block absolute top-4 right-[-50%] w-full h-0.5 -z-0 ${
                  done || current ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-[#24324D]'
                }`}
              />
            )}
            <div
              className={`relative z-10 w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-extrabold mb-1.5 tabular-nums ${
                done
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : current
                    ? 'bg-white dark:bg-[#131D31] border-orange-600 text-orange-700 dark:text-orange-400'
                    : 'bg-white dark:bg-[#131D31] border-slate-200 dark:border-[#24324D] text-slate-400'
              }`}
            >
              {done ? <Check className="w-4 h-4" /> : idx + 1}
            </div>
            <span
              className={`text-[11px] sm:text-xs leading-tight ${
                done || current
                  ? 'text-slate-900 dark:text-slate-100 font-bold'
                  : 'text-slate-400 font-medium'
              }`}
            >
              {STATUS_LABELS[idx]}
            </span>
            {order.times?.[idx] && (
              <time className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                {fmtTime(order.times[idx])}
              </time>
            )}
          </li>
        );
      })}
    </ol>
  );
}
