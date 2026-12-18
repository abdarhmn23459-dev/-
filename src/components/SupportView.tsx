import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  Headphones,
  HelpCircle,
  Phone,
  Send,
} from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import type { SupportTicketStatus, SupportTicketType } from '../types/market';
import { fmtDate } from '../utils/format';

const TYPE_META: Record<
  SupportTicketType,
  {
    label: string;
    title: string;
    desc: string;
    placeholderSubject: string;
    placeholderMessage: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCls: string;
  }
> = {
  complaint: {
    label: 'شكاوى',
    title: 'تقديم شكوى',
    desc: 'لو واجهت أي مشكلة في طلبك أو تأخير في التوصيل أو تعامل غير مناسب، سجّل شكواك هنا وهتصل للإدارة فوراً.',
    placeholderSubject: 'مثال: تأخر الطلب أو نقص في الأصناف',
    placeholderMessage: 'اكتب تفاصيل الشكوى كاملة لمساعدتنا في حلها بسرعة...',
    icon: AlertTriangle,
    badgeCls: 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/30',
  },
  inquiry: {
    label: 'استعلامات',
    title: 'إرسال استعلام أو سؤال',
    desc: 'عندك استفسار عن الطلبات أو التوصيل أو المحلات المتاحة؟ اكتب سؤالك وهيرد عليك فريقنا.',
    placeholderSubject: 'مثال: هل التوصيل متاح لمنطقة معينة؟',
    placeholderMessage: 'اكتب سؤالك أو استفسارك بوضوح...',
    icon: HelpCircle,
    badgeCls: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30',
  },
  support: {
    label: 'الدعم الفني',
    title: 'التواصل مع الدعم الفني',
    desc: 'تواصل مباشرة عبر رقم الدعم الفني أو افتح تذكرة دعم لحل أي مشكلة تقنية في التطبيق أو حسابك.',
    placeholderSubject: 'مثال: مشكلة في الحساب أو الدفع',
    placeholderMessage: 'اشرح المشكلة الفنية التي واجهتك...',
    icon: Headphones,
    badgeCls: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
  },
};

const STATUS_META: Record<SupportTicketStatus, { label: string; cls: string }> = {
  open: { label: 'جديد — قيد الانتظار', cls: 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30' },
  in_progress: { label: 'جاري المتابعة', cls: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30' },
  resolved: { label: 'تم الحل', cls: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30' },
};

export function SupportView({
  initialTab = 'complaint',
  onGoBack,
}: {
  initialTab?: SupportTicketType;
  onGoBack?: () => void;
}) {
  const { db, customer, storeSettings, session, submitSupportTicket, notify } = useMarket();
  const [activeTab, setActiveTab] = useState<SupportTicketType>(initialTab);
  const [orderNo, setOrderNo] = useState('');
  const [phone, setPhone] = useState(customer.phone || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const meta = TYPE_META[activeTab];
  const ActiveIcon = meta.icon;

  const myOrders = useMemo(
    () =>
      session.uid
        ? db.orders
            .filter((o) => o.customerId === session.uid)
            .slice(0, 12)
        : [],
    [db.orders, session.uid]
  );

  const myTickets = useMemo(
    () =>
      session.uid
        ? db.supportTickets.filter((t) => session.isAdmin || t.customerId === session.uid)
        : [],
    [db.supportTickets, session.isAdmin, session.uid]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const res = await submitSupportTicket({
        type: activeTab,
        orderNo: orderNo.trim(),
        phone: phone.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
      if (res.ok) {
        setOrderNo('');
        setSubject('');
        setMessage('');
      }
    } finally {
      setBusy(false);
    }
  };

  const copySupportPhone = async () => {
    if (!storeSettings.supportPhone) return;
    try {
      await navigator.clipboard.writeText(storeSettings.supportPhone);
      notify('تم نسخ رقم الدعم الفني بنجاح', 'ok');
    } catch {
      notify('تعذر نسخ الرقم، يمكنك الاتصال مباشرة', 'err');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <nav className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <a href="#/" className="text-orange-700 dark:text-orange-400 font-bold hover:underline">
            الرئيسية
          </a>
          <span>/</span>
          <span>الشكاوى والاستعلامات والدعم الفني</span>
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

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <Headphones className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div>
            <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-display">
              مركز الشكاوى والاستعلامات والدعم الفني
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              نحن هنا لمساعدتك — أرسل شكوى أو استعلام أو تواصل مباشرة مع فريق الدعم.
            </p>
          </div>
        </div>
      </header>

      {/* Support Phone Banner */}
      <div className="bg-slate-900 dark:bg-[#131D31] dark:border dark:border-[#24324D] text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs text-slate-300 font-bold inline-flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-orange-400" />
            <span>رقم الدعم الفني المباشر</span>
          </div>
          {storeSettings.supportPhone ? (
            <div className="text-xl sm:text-2xl font-extrabold tabular-nums tracking-wide">
              {storeSettings.supportPhone}
            </div>
          ) : (
            <div className="text-sm text-slate-300">
              لم يُحدد رقم هاتف دعم بعد — يمكنك إرسال تذكرة من النموذج بالأسفل وسيرد عليك الفريق.
            </div>
          )}
        </div>
        {storeSettings.supportPhone && (
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`tel:${storeSettings.supportPhone}`}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-bold"
            >
              <Phone className="w-4 h-4" />
              <span>اتصال مباشر</span>
            </a>
            <button
              type="button"
              onClick={() => void copySupportPhone()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold"
            >
              <Copy className="w-4 h-4" />
              <span>نسخ</span>
            </button>
          </div>
        )}
      </div>

      {/* 3 Tabs: Complaints / Inquiries / Support */}
      <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-100 dark:bg-[#131D31] dark:border dark:border-[#24324D] rounded-2xl" role="tablist">
        {(['complaint', 'inquiry', 'support'] as SupportTicketType[]).map((t) => {
          const item = TYPE_META[t];
          const Icon = item.icon;
          const active = activeTab === t;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 sm:px-4 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                active
                  ? 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Submit Ticket Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-4 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.badgeCls}`}>
            <ActiveIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-base text-slate-900 dark:text-slate-100">{meta.title}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{meta.desc}</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              رقم الطلب المرتبط (اختياري)
            </label>
            {myOrders.length > 0 ? (
              <select
                value={orderNo}
                onChange={(e) => setOrderNo(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 px-3 py-2.5 text-sm focus:border-orange-600 focus:outline-none"
              >
                <option value="">— بدون ربط بطلب معين —</option>
                {myOrders.map((o) => (
                  <option key={o.id} value={o.no}>
                    {o.no} — {fmtDate(o.createdAt)}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={orderNo}
                maxLength={32}
                onChange={(e) => setOrderNo(e.target.value)}
                placeholder="مثال: ORD-1234"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:border-orange-600 focus:outline-none"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              رقم هاتف للتواصل معك
            </label>
            <input
              type="tel"
              value={phone}
              maxLength={20}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-sm tabular-nums focus:border-orange-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الموضوع</label>
          <input
            type="text"
            required
            maxLength={120}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={meta.placeholderSubject}
            className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:border-orange-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">التفاصيل</label>
          <textarea
            required
            rows={4}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={meta.placeholderMessage}
            className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:border-orange-600 focus:outline-none resize-none"
          />
          <div className="flex items-center justify-between gap-2 mt-2">
            <span className="text-[11px] text-slate-400 tabular-nums">{message.length} / 1000</span>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-bold"
            >
              <Send className="w-4 h-4" />
              <span>{busy ? 'جاري الإرسال...' : 'إرسال الآن'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Previous Tickets */}
      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100">
          رسائلي وطلبات الدعم السابقة ({myTickets.length})
        </h2>
        {myTickets.length === 0 ? (
          <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-8 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            لا توجد شكاوى أو استعلامات مسجلة حتى الآن.
          </div>
        ) : (
          <div className="space-y-3">
            {myTickets.map((t) => {
              const tMeta = TYPE_META[t.type];
              const sMeta = STATUS_META[t.status];
              return (
                <article
                  key={t.id}
                  className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${tMeta.badgeCls}`}>
                        {tMeta.label}
                      </span>
                      <strong className="text-sm text-slate-900 dark:text-slate-100">{t.subject}</strong>
                      {t.orderNo && (
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                          ({t.orderNo})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border inline-flex items-center gap-1 ${sMeta.cls}`}>
                        {t.status === 'resolved' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {sMeta.label}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {fmtDate(t.createdAt)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {t.message}
                  </p>
                  {t.adminReply && (
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 p-3 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
                      <strong className="block text-emerald-800 dark:text-emerald-300 mb-0.5">رد الإدارة والدعم الفني:</strong>
                      <p className="whitespace-pre-line">{t.adminReply}</p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
