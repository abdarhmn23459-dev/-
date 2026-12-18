import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Headphones,
  HelpCircle,
  Pencil,
  Phone,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { HELP_CATEGORY_LABELS } from '../data/helpKnowledgeBase';
import type {
  HelpArticle,
  HelpArticleCategory,
  SupportTicketStatus,
  SupportTicketType,
} from '../types/market';
import { fmtDate } from '../utils/format';

const TICKET_TYPE_META: Record<
  SupportTicketType,
  { label: string; badgeCls: string; icon: React.ComponentType<{ className?: string }> }
> = {
  complaint: {
    label: 'شكوى',
    badgeCls: 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/30',
    icon: AlertTriangle,
  },
  inquiry: {
    label: 'استعلام',
    badgeCls: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30',
    icon: HelpCircle,
  },
  support: {
    label: 'دعم فني',
    badgeCls: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
    icon: Headphones,
  },
};

const TICKET_STATUS_META: Record<SupportTicketStatus, { label: string; cls: string }> = {
  open: { label: 'جديد — قيد الانتظار', cls: 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30' },
  in_progress: { label: 'جاري المتابعة', cls: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30' },
  resolved: { label: 'تم الحل', cls: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30' },
};

export function AdminSupportTab({ onGoSettings }: { onGoSettings?: () => void }) {
  const {
    db,
    storeSettings,
    session,
    askConfirm,
    updateSupportTicket,
    deleteSupportTicket,
    saveHelpArticle,
    deleteHelpArticle,
    seedDefaultHelpArticles,
  } = useMarket();

  const [subTab, setSubTab] = useState<'tickets' | 'kb'>('tickets');

  // Ticket filters & drafts
  const [typeFilter, setTypeFilter] = useState<'all' | SupportTicketType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicketStatus>('all');
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});
  const [draftStatuses, setDraftStatuses] = useState<Record<string, SupportTicketStatus>>({});
  const [savingTicketId, setSavingTicketId] = useState<string | null>(null);

  // Knowledge base form
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [kbQuestion, setKbQuestion] = useState('');
  const [kbAnswer, setKbAnswer] = useState('');
  const [kbKeywords, setKbKeywords] = useState('');
  const [kbCategory, setKbCategory] = useState<HelpArticleCategory>('orders');
  const [kbActive, setKbActive] = useState(true);
  const [kbBusy, setKbBusy] = useState(false);
  const [seedingKb, setSeedingKb] = useState(false);

  const openTicketsCount = useMemo(
    () => db.supportTickets.filter((t) => t.status === 'open').length,
    [db.supportTickets]
  );

  const filteredTickets = useMemo(() => {
    return db.supportTickets.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      return true;
    });
  }, [db.supportTickets, statusFilter, typeFilter]);

  const sortedArticles = useMemo(() => {
    return [...db.helpArticles].sort((a, b) => a.category.localeCompare(b.category));
  }, [db.helpArticles]);

  const handleSaveTicket = async (ticketId: string) => {
    const ticket = db.supportTickets.find((t) => t.id === ticketId);
    if (!ticket) return;
    const status = draftStatuses[ticketId] ?? ticket.status;
    const adminReply = draftReplies[ticketId] ?? ticket.adminReply;
    setSavingTicketId(ticketId);
    try {
      await updateSupportTicket(ticketId, { status, adminReply });
    } finally {
      setSavingTicketId(null);
    }
  };

  const resetKbForm = () => {
    setEditingArticleId(null);
    setKbQuestion('');
    setKbAnswer('');
    setKbKeywords('');
    setKbCategory('orders');
    setKbActive(true);
  };

  const startEditArticle = (article: HelpArticle) => {
    setEditingArticleId(article.id);
    setKbQuestion(article.question);
    setKbAnswer(article.answer);
    setKbKeywords(article.keywords);
    setKbCategory(article.category);
    setKbActive(article.active);
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (kbBusy) return;
    setKbBusy(true);
    try {
      const res = await saveHelpArticle(
        {
          question: kbQuestion,
          answer: kbAnswer,
          keywords: kbKeywords,
          category: kbCategory,
          active: kbActive,
        },
        editingArticleId || undefined
      );
      if (res.ok) resetKbForm();
    } finally {
      setKbBusy(false);
    }
  };

  const handleToggleArticleActive = async (article: HelpArticle) => {
    await saveHelpArticle(
      {
        question: article.question,
        answer: article.answer,
        keywords: article.keywords,
        category: article.category,
        active: !article.active,
      },
      article.id
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Sub-tabs switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 p-1 bg-slate-100 dark:bg-[#131D31] dark:border dark:border-[#24324D] rounded-xl" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'tickets'}
            onClick={() => setSubTab('tickets')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
              subTab === 'tickets'
                ? 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Headphones className="w-4 h-4" />
            <span>
              الشكاوى والاستعلامات والدعم ({db.supportTickets.length})
              {openTicketsCount > 0 ? ` · ${openTicketsCount} جديد` : ''}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'kb'}
            onClick={() => setSubTab('kb')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
              subTab === 'kb'
                ? 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>قاعدة بيانات الروبوت ({db.helpArticles.length})</span>
          </button>
        </div>

        <div className="inline-flex items-center gap-2 text-xs bg-slate-900 dark:bg-[#131D31] dark:border dark:border-[#24324D] text-white px-3.5 py-2 rounded-xl">
          <Phone className="w-3.5 h-3.5 text-orange-400 shrink-0" />
          <span className="text-slate-300">رقم الدعم الفني الحالي:</span>
          <strong className="tabular-nums">{storeSettings.supportPhone || 'غير محدد'}</strong>
          {session.isOwner && onGoSettings && (
            <button
              type="button"
              onClick={onGoSettings}
              className="text-orange-300 hover:text-orange-200 underline font-bold mr-1"
            >
              تعديل
            </button>
          )}
        </div>
      </div>

      {/* SUB-TAB 1: TICKETS */}
      {subTab === 'tickets' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'complaint', label: 'شكاوى' },
                  { id: 'inquiry', label: 'استعلامات' },
                  { id: 'support', label: 'دعم فني' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTypeFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    typeFilter === f.id
                      ? 'bg-orange-600 text-white'
                      : 'bg-slate-100 dark:bg-[#19253D] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#24324D]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="mr-auto flex items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-bold">الحالة:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | SupportTicketStatus)}
                className="rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <option value="all">جميع الحالات</option>
                <option value="open">جديد — قيد الانتظار</option>
                <option value="in_progress">جاري المتابعة</option>
                <option value="resolved">تم الحل</option>
              </select>
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              لا توجد شكاوى أو استعلامات مطابقة للتصفية الحالية.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTickets.map((t) => {
                const tMeta = TICKET_TYPE_META[t.type];
                const TypeIcon = tMeta.icon;
                const sMeta = TICKET_STATUS_META[t.status];
                const currentStatus = draftStatuses[t.id] ?? t.status;
                const currentReply = draftReplies[t.id] ?? t.adminReply;
                const isSaving = savingTicketId === t.id;

                return (
                  <article
                    key={t.id}
                    className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${tMeta.badgeCls}`}
                          >
                            <TypeIcon className="w-3 h-3" />
                            {tMeta.label}
                          </span>
                          <strong className="text-sm sm:text-base text-slate-900 dark:text-slate-100">
                            {t.subject}
                          </strong>
                          {t.orderNo && (
                            <span className="text-[11px] font-bold bg-slate-100 dark:bg-[#19253D] text-slate-700 dark:text-slate-200 px-2 py-0.5 rounded-md tabular-nums">
                              طلب: {t.orderNo}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                          <span className="font-bold text-slate-800 dark:text-slate-100">{t.customerName || 'عميل'}</span>
                          {t.customerPhone && (
                            <a
                              href={`tel:${t.customerPhone}`}
                              className="inline-flex items-center gap-1 font-bold text-orange-700 dark:text-orange-400 hover:underline tabular-nums"
                            >
                              <Phone className="w-3 h-3" />
                              {t.customerPhone}
                            </a>
                          )}
                          {t.customerEmail && (
                            <span dir="ltr" className="text-slate-500 dark:text-slate-400">
                              {t.customerEmail}
                            </span>
                          )}
                          <span className="text-slate-400 tabular-nums">
                            {fmtDate(t.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${sMeta.cls}`}
                        >
                          {t.status === 'resolved' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {sMeta.label}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: 'حذف التذكرة',
                              message: `هل تريد حذف «${t.subject}» نهائياً؟`,
                              confirmLabel: 'حذف',
                              danger: true,
                              onConfirm: () => deleteSupportTicket(t.id),
                            })
                          }
                          aria-label="حذف التذكرة"
                          className="w-8 h-8 rounded-lg border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#0F1729] border border-slate-100 dark:border-[#24324D] rounded-xl p-3 leading-relaxed whitespace-pre-line">
                      {t.message}
                    </p>

                    <div className="grid sm:grid-cols-12 gap-2.5 items-end pt-1">
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          تحديث الحالة
                        </label>
                        <select
                          value={currentStatus}
                          onChange={(e) =>
                            setDraftStatuses((prev) => ({
                              ...prev,
                              [t.id]: e.target.value as SupportTicketStatus,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-bold"
                        >
                          <option value="open">جديد — قيد الانتظار</option>
                          <option value="in_progress">جاري المتابعة</option>
                          <option value="resolved">تم الحل</option>
                        </select>
                      </div>

                      <div className="sm:col-span-7">
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          رد الإدارة (يظهر للعميل)
                        </label>
                        <textarea
                          rows={2}
                          maxLength={600}
                          value={currentReply}
                          onChange={(e) =>
                            setDraftReplies((prev) => ({ ...prev, [t.id]: e.target.value }))
                          }
                          placeholder="اكتب الرد أو الإجراء المتخذ للعميل..."
                          className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3 py-2 text-xs focus:border-orange-600 focus:outline-none resize-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSaveTicket(t.id)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 disabled:opacity-60 text-white text-xs font-bold"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isSaving ? 'حفظ...' : 'حفظ الرد'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: HELPER ROBOT KNOWLEDGE BASE */}
      {subTab === 'kb' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Add/Edit Article Form */}
          <form
            onSubmit={handleSaveArticle}
            className="lg:col-span-5 bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                <Bot className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                <span>{editingArticleId ? 'تعديل معلومة في الروبوت' : 'إضافة معلومة لمساعد العملاء'}</span>
              </h3>
              {editingArticleId && (
                <button
                  type="button"
                  onClick={resetKbForm}
                  className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                >
                  إلغاء التعديل
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              أضف هنا المعلومات التي تساعد العملاء فقط (الطلبات، التوصيل، الدفع، التقييمات). إذا
              لم يجد الروبوت إجابة مطابقة يحوّل العميل تلقائياً لرقم الدعم الفني المسجل في قاعدة
              البيانات.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">السؤال</label>
              <input
                type="text"
                required
                maxLength={160}
                value={kbQuestion}
                onChange={(e) => setKbQuestion(e.target.value)}
                placeholder="مثال: إزاي أتابع حالة طلبي؟"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3 py-2 text-sm focus:border-orange-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الإجابة المساعدة</label>
              <textarea
                rows={4}
                required
                maxLength={1000}
                value={kbAnswer}
                onChange={(e) => setKbAnswer(e.target.value)}
                placeholder="اكتب خطوات الحل بوضوح للعميل..."
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3 py-2 text-sm focus:border-orange-600 focus:outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                كلمات مفتاحية للبحث (مفصولة بمسافة)
              </label>
              <input
                type="text"
                maxLength={300}
                value={kbKeywords}
                onChange={(e) => setKbKeywords(e.target.value)}
                placeholder="مثال: متابعة تتبع اوردر تاخير وصل فين"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3 py-2 text-sm focus:border-orange-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">التصنيف</label>
                <select
                  value={kbCategory}
                  onChange={(e) => setKbCategory(e.target.value as HelpArticleCategory)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-bold"
                >
                  {(Object.keys(HELP_CATEGORY_LABELS) as HelpArticleCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {HELP_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 pt-5 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={kbActive}
                  onChange={(e) => setKbActive(e.target.checked)}
                  className="w-4 h-4 accent-orange-600"
                />
                مفعّلة في الروبوت
              </label>
            </div>

            <button
              type="submit"
              disabled={kbBusy}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>
                {kbBusy
                  ? 'جاري الحفظ...'
                  : editingArticleId
                    ? 'حفظ التعديلات'
                    : 'إضافة لقاعدة البيانات'}
              </span>
            </button>
          </form>

          {/* Articles List */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100">
                المعلومات المسجلة ({sortedArticles.length})
              </h3>
              {sortedArticles.length === 0 && (
                <button
                  type="button"
                  disabled={seedingKb}
                  onClick={async () => {
                    setSeedingKb(true);
                    try {
                      await seedDefaultHelpArticles();
                    } finally {
                      setSeedingKb(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 disabled:opacity-60 text-white text-xs font-bold"
                >
                  <Sparkles className="w-3.5 h-3.5 text-orange-400 dark:text-white" />
                  <span>{seedingKb ? 'جاري الإضافة...' : 'إضافة الأسئلة الأساسية'}</span>
                </button>
              )}
            </div>

            {sortedArticles.length === 0 ? (
              <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl p-8 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 space-y-2">
                <p>قاعدة البيانات فارغة حالياً — يعمل الروبوت بالأسئلة الافتراضية المدمجة مؤقتاً.</p>
                <p>اضغط «إضافة الأسئلة الأساسية» لحفظها في قاعدة البيانات والتعديل عليها بحرية.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {sortedArticles.map((article) => (
                  <article
                    key={article.id}
                    className={`bg-white dark:bg-[#131D31] border rounded-2xl p-4 space-y-2 ${
                      article.active ? 'border-slate-200 dark:border-[#24324D]' : 'border-slate-200 dark:border-[#24324D] opacity-65'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-100 dark:border-orange-500/30">
                            {HELP_CATEGORY_LABELS[article.category]}
                          </span>
                          <strong className="text-sm text-slate-900 dark:text-slate-100">{article.question}</strong>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                          {article.answer}
                        </p>
                        {article.keywords && (
                          <div className="text-[10px] text-slate-400">
                            كلمات البحث: {article.keywords}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleArticleActive(article)}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
                            article.active
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                              : 'bg-slate-100 dark:bg-[#19253D] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#24324D]'
                          }`}
                        >
                          {article.active ? 'مفعّل' : 'متوقف'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditArticle(article)}
                          aria-label="تعديل"
                          className="w-8 h-8 rounded-lg border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19253D] flex items-center justify-center"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: 'حذف المعلومة',
                              message: `هل تريد حذف «${article.question}» من قاعدة بيانات الروبوت؟`,
                              confirmLabel: 'حذف',
                              danger: true,
                              onConfirm: () => deleteHelpArticle(article.id),
                            })
                          }
                          aria-label="حذف"
                          className="w-8 h-8 rounded-lg border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
