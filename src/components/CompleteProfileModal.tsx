import React, { useState } from 'react';
import { MapPin, Phone, User } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import { ModalShell } from './ToastAndConfirm';

export function CompleteProfileModal({ onClose }: { onClose: () => void }) {
  const { customer, session, completeCustomerPhone } = useMarket();
  const [name, setName] = useState(customer.name || session.displayName || '');
  const [phone, setPhone] = useState(customer.phone || '');
  const [address, setAddress] = useState(customer.addresses[0]?.address || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      const res = await completeCustomerPhone({ name, phone, address });
      if (!res.ok) {
        setError(res.error || 'تعذر حفظ البيانات.');
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="استكمال بيانات العميل"
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          مرحباً بك! أضف رقم الموبايل لتأكيد طلباتك ومتابعتها بسهولة مع مناديب التوصيل.
        </p>

        <div>
          <label htmlFor="completeName" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
            الاسم الكامل *
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              id="completeName"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="الاسم الكامل"
              className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 pr-9 pl-3 py-2.5 text-sm focus:border-orange-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="completePhone" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
            رقم الموبايل (01XXXXXXXXX) *
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              id="completePhone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (error) setError('');
              }}
              placeholder="01012345678"
              className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 pr-9 pl-3 py-2.5 text-sm tabular-nums focus:border-orange-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="completeAddress" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
            العنوان (اختياري)
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            <textarea
              id="completeAddress"
              rows={2}
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                if (error) setError('');
              }}
              placeholder="الشارع، رقم العمارة، الشقة..."
              className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 pr-9 pl-3 py-2 text-sm focus:border-orange-600 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
          >
            {saving ? 'جاري الحفظ...' : 'حفظ ومتابعة التسوق'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19253D] text-xs font-bold"
          >
            لاحقاً
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
