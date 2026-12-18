import React from 'react';
import { Monitor, Moon, RotateCcw, Share2, Sliders, Sun, Volume2, VolumeX } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import type { CardHeightMode, ContainerWidthMode, FontScaleMode, ThemeMode } from '../types/market';
import { ModalShell } from './ToastAndConfirm';

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  desc: string;
  swatchCls: string;
  icon: 'sun' | 'moon' | 'warm' | 'system';
}> = [
  {
    id: 'light',
    label: 'أبيض',
    desc: 'فاتح عادي',
    swatchCls: 'bg-white border-slate-300',
    icon: 'sun',
  },
  {
    id: 'dark',
    label: 'ليلي',
    desc: 'كحلي مريح',
    swatchCls: 'bg-[#0B1220] border-[#2C3F63]',
    icon: 'moon',
  },
  {
    id: 'warm',
    label: 'دافئ',
    desc: 'مريح هادئ',
    swatchCls: 'bg-[#FDF3E1] border-[#E0CAA1]',
    icon: 'warm',
  },
  {
    id: 'system',
    label: 'تلقائي',
    desc: 'حسب الجهاز',
    swatchCls: 'bg-gradient-to-l from-white via-white to-[#0B1220] border-slate-400',
    icon: 'system',
  },
];

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const {
    preferences,
    resolvedTheme,
    updatePreferences,
    resetPreferences,
    testNotificationSound,
    shareApp,
    storeSettings,
  } = useMarket();

  return (
    <ModalShell
      title="إعدادات التطبيق والعرض والصوت"
      onClose={onClose}
      maxWidth="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={resetPreferences}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#223252] text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            استعادة الافتراضي
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold transition-colors"
          >
            تم
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* 0. Appearance / Theme Mode (Primary requested section) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {resolvedTheme === 'dark' ? (
                <Moon className="w-5 h-5 text-orange-500" />
              ) : (
                <Sun className="w-5 h-5 text-orange-600" />
              )}
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  مظهر الواجهة (ليلي / أبيض)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {preferences.themeMode === 'system'
                    ? `يتبع وضع الجهاز تلقائياً (الوضع الحالي: ${resolvedTheme === 'dark' ? 'ليلي' : 'أبيض'})`
                    : 'اختر الشكل المريح لعينيك — يُحفظ اختيارك تلقائياً على جهازك'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {THEME_OPTIONS.map((opt) => {
              const active = preferences.themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updatePreferences({ themeMode: opt.id })}
                  aria-pressed={active}
                  className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border text-center transition-all ${
                    active
                      ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300 ring-1 ring-orange-500/30'
                      : 'border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2E4A]'
                  }`}
                >
                  <span
                    className={`w-9 h-6 rounded-lg border shadow-sm flex items-center justify-center ${opt.swatchCls}`}
                    aria-hidden="true"
                  >
                    {opt.icon === 'sun' && <Sun className="w-3.5 h-3.5 text-amber-500" />}
                    {opt.icon === 'moon' && <Moon className="w-3.5 h-3.5 text-sky-300" />}
                    {opt.icon === 'warm' && <Sun className="w-3.5 h-3.5 text-orange-500" />}
                    {opt.icon === 'system' && (
                      <Monitor className="w-3.5 h-3.5 text-slate-600 drop-shadow-[0_0_2px_rgba(255,255,255,0.9)]" />
                    )}
                  </span>
                  <span className="text-xs font-extrabold leading-none">{opt.label}</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-none">
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 1. Sound Controls */}
        <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-[#24324D]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {preferences.soundEnabled ? (
                <Volume2 className="w-5 h-5 text-orange-600 dark:text-orange-400" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-400 dark:text-slate-500" />
              )}
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  التحكم بالصوت والتنبيهات
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  أصوات إضافة المنتجات، تأكيد الطلب، وتنبيهات الطلبات الجديدة
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={preferences.soundEnabled}
              onClick={() => updatePreferences({ soundEnabled: !preferences.soundEnabled })}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                preferences.soundEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 dark:bg-[#24324D] text-slate-700 dark:text-slate-300'
              }`}
            >
              {preferences.soundEnabled ? 'مفعّل' : 'مكتوم'}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#24324D] bg-slate-50 dark:bg-[#19253D] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
              <label htmlFor="soundVolumeSlider">مستوى الصوت</label>
              <span className="tabular-nums text-orange-700 dark:text-orange-400">
                {preferences.soundVolume}%
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                id="soundVolumeSlider"
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={!preferences.soundEnabled}
                value={preferences.soundVolume}
                onChange={(e) => updatePreferences({ soundVolume: Number(e.target.value) })}
                className="flex-1 accent-orange-600 disabled:opacity-40"
              />
              <button
                type="button"
                onClick={testNotificationSound}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-500 text-white text-xs font-bold whitespace-nowrap transition-colors"
              >
                تجربة الصوت
              </button>
            </div>
          </div>
        </section>

        {/* 2. Height, Width & Typography Controls */}
        <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-[#24324D]">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-orange-600 dark:text-orange-400" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                التحكم بالطول والعرض والخط
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                اضبط ارتفاع البطاقات وحجم النصوص واتساع الشاشة حسب راحتك
              </p>
            </div>
          </div>

          {/* Card Height */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              ارتفاع البطاقات والواجهة
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'short', label: 'قصير (مضغوط)' },
                  { id: 'medium', label: 'متوسط (قياسي)' },
                  { id: 'tall', label: 'طويل (واسع)' },
                ] as Array<{ id: CardHeightMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updatePreferences({ cardHeight: opt.id })}
                  className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors ${
                    preferences.cardHeight === opt.id
                      ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300'
                      : 'border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2E4A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font Scale & Container Width */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">حجم الخط</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'compact', label: 'صغير' },
                    { id: 'normal', label: 'متوسط' },
                    { id: 'large', label: 'كبير' },
                  ] as Array<{ id: FontScaleMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePreferences({ fontScale: opt.id })}
                    className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors ${
                      preferences.fontScale === opt.id
                        ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300'
                        : 'border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2E4A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">عرض الصفحة</div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'standard', label: 'قياسي' },
                    { id: 'wide', label: 'عريض' },
                  ] as Array<{ id: ContainerWidthMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePreferences({ containerWidth: opt.id })}
                    className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors ${
                      preferences.containerWidth === opt.id
                        ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300'
                        : 'border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2E4A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Viral Share */}
        <section className="pt-4 border-t border-slate-200 dark:border-[#24324D]">
          <div className="rounded-2xl bg-slate-900 dark:bg-[#0B1220] dark:border dark:border-[#24324D] text-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-extrabold">انشر {storeSettings.storeName}</div>
              <div className="text-xs text-slate-300 mt-0.5">
                شارك رابط المنصة مع أصدقائك وعملائك بضغطة واحدة
              </div>
            </div>
            <button
              type="button"
              onClick={() => void shareApp()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              مشاركة الآن
            </button>
          </div>
        </section>
      </div>
    </ModalShell>
  );
}
