import React, { useEffect, useRef, useState } from 'react';
import { MessageSquareText, Send } from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useMarket } from '../context/MarketContext';
import { db as firestoreDb, timestampToIso } from '../firebase';
import type { OrderMessage } from '../types/market';

const CUSTOMER_QUICK_REPLIES = [
  'وصلت فين يا كابتن؟',
  'اتصل عليا لما توصل',
  'لا ترن الجرس من فضلك',
  'شكراً جزيلاً ليك!',
];

const COURIER_QUICK_REPLIES = [
  'استلمت طلبك وفي الطريق إليك',
  'وصلت أمام العمارة',
  'ممكن تنزل تستلم الطلب؟',
  'أعتذر عن التأخير، دقائق وأكون عندك',
];

function fmtShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function OrderMessagesPanel({
  orderId,
  viewerRole,
  orderActive,
  compact = false,
}: {
  orderId: string;
  viewerRole: 'customer' | 'courier' | 'admin';
  orderActive: boolean;
  compact?: boolean;
}) {
  const { session, sendOrderMessage } = useMarket();
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loadErr, setLoadErr] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!session.uid || !orderId) return;
    setLoadErr('');
    const q = query(
      collection(firestoreDb, 'orders', orderId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: OrderMessage[] = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          const roleRaw = raw.senderRole;
          const senderRole: OrderMessage['senderRole'] =
            roleRaw === 'courier' || roleRaw === 'admin' ? roleRaw : 'customer';
          return {
            id: d.id,
            orderId: String(raw.orderId || orderId),
            senderUid: String(raw.senderUid || ''),
            senderName: String(raw.senderName || ''),
            senderRole,
            text: String(raw.text || ''),
            createdAt: timestampToIso(raw.createdAt) || new Date().toISOString(),
          };
        });
        setMessages(rows);
      },
      () => {
        setLoadErr('تعذر تحميل الرسائل الآن. حاول مرة أخرى بعد لحظات.');
      }
    );
    return () => unsub();
  }, [orderId, session.uid]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSend = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || sending || !orderActive) return;
    setSending(true);
    try {
      const ok = await sendOrderMessage(orderId, clean);
      if (ok && textToSend === draft) {
        setDraft('');
      }
    } finally {
      setSending(false);
    }
  };

  const quickReplies = viewerRole === 'courier' ? COURIER_QUICK_REPLIES : CUSTOMER_QUICK_REPLIES;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#0F1729] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100">
          <span className="w-7 h-7 rounded-lg bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center">
            <MessageSquareText className="w-4 h-4" />
          </span>
          <span>رسائل سريعة حول الطلب</span>
        </div>
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
          {messages.length > 0 ? `${messages.length} رسالة` : 'محادثة مباشرة'}
        </span>
      </div>

      <div
        ref={listRef}
        className={`${compact ? 'max-h-40' : 'max-h-52'} overflow-y-auto rounded-xl bg-slate-50 dark:bg-[#131D31] border border-slate-200/80 dark:border-[#24324D] p-2.5 space-y-2`}
      >
        {loadErr ? (
          <div className="text-center text-xs text-red-600 dark:text-red-400 py-3 font-bold">
            {loadErr}
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center text-xs text-slate-500 dark:text-slate-400 py-4 leading-relaxed">
            لا توجد رسائل بعد. اختر رسالة سريعة بالأسفل أو اكتب ملاحظتك للمتابعة مباشرة.
          </div>
        ) : (
          messages.map((msg) => {
            const mine = msg.senderUid === session.uid;
            const roleLabel =
              msg.senderRole === 'courier'
                ? 'المندوب'
                : msg.senderRole === 'admin'
                  ? 'الإدارة'
                  : 'العميل';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${mine ? 'items-start' : 'items-end'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs sm:text-sm leading-snug shadow-sm ${
                    mine
                      ? 'bg-orange-600 text-white rounded-br-sm'
                      : 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-[#2A3A58] rounded-bl-sm'
                  }`}
                >
                  <div
                    className={`text-[10px] font-bold mb-0.5 ${
                      mine ? 'text-orange-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {mine ? 'أنت' : `${msg.senderName} · ${roleLabel}`}
                  </div>
                  <div className="break-words">{msg.text}</div>
                  <div
                    className={`text-[10px] mt-1 tabular-nums ${
                      mine ? 'text-orange-100/90' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {fmtShortTime(msg.createdAt)}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {orderActive && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {quickReplies.map((reply) => (
              <button
                key={reply}
                type="button"
                disabled={sending}
                onClick={() => void handleSend(reply)}
                className="px-2.5 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-500/15 hover:bg-orange-100 dark:hover:bg-orange-500/25 border border-orange-200 dark:border-orange-500/30 text-orange-800 dark:text-orange-300 text-[11px] font-bold transition-colors disabled:opacity-50"
              >
                {reply}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend(draft);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={draft}
              maxLength={300}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="اكتب رسالة سريعة..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3 py-2 text-xs sm:text-sm focus:border-orange-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              aria-label="إرسال الرسالة"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-500 disabled:opacity-50 text-white text-xs font-bold transition-colors shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>إرسال</span>
            </button>
          </form>
        </>
      )}
    </div>
  );
}
