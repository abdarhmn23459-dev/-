import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCircle2, Info, Trash2, AlertTriangle } from 'lucide-react';
import { useMarket } from '../context/MarketContext';

function fmtTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function NotificationsBell({
  onSelectOrder,
}: {
  onSelectOrder?: (orderId: string) => void;
}) {
  const {
    notifications,
    unreadNotificationsCount,
    markNotificationsRead,
    clearNotifications,
  } = useMarket();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleToggle = () => {
    setOpen((v) => {
      const next = !v;
      if (next && unreadNotificationsCount > 0) {
        markNotificationsRead();
      }
      return next;
    });
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="الإشعارات"
        aria-expanded={open}
        title="إشعارات الطلبات"
        className="relative w-10 h-10 rounded-xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#223252] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 shrink-0"
      >
        <Bell className={`w-4 h-4 ${unreadNotificationsCount > 0 ? 'animate-pulse text-orange-600 dark:text-orange-400' : ''}`} />
        {unreadNotificationsCount > 0 && (
          <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-sm">
            {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="مركز الإشعارات"
          className="animate-modal-pop absolute left-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] shadow-2xl overflow-hidden z-50"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-[#24324D] bg-slate-50 dark:bg-[#0F1729]">
            <strong className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
              إشعارات الطلبات
            </strong>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={clearNotifications}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح الكل</span>
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-[#24324D]">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                لا توجد إشعارات جديدة حالياً. ستصلك هنا تحديثات حالة طلباتك فور حدوثها.
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    if (onSelectOrder) {
                      onSelectOrder(item.orderId);
                    } else {
                      window.location.hash = '#/orders';
                    }
                  }}
                  className="w-full text-right px-4 py-3 hover:bg-slate-50 dark:hover:bg-[#19253D] transition-colors flex items-start gap-2.5"
                >
                  <span
                    className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      item.tone === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : item.tone === 'alert'
                          ? 'bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400'
                          : 'bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400'
                    }`}
                  >
                    {item.tone === 'success' ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : item.tone === 'alert' ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : (
                      <Info className="w-4 h-4" />
                    )}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                      {item.body}
                    </div>
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 tabular-nums">
                      {fmtTime(item.createdAt)}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
