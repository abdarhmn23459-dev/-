import React from 'react';

type LogoSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<LogoSize, { box: string; radius: string; pad: string; shadow: string }> = {
  sm: {
    box: 'w-10 h-10',
    radius: 'rounded-xl',
    pad: 'p-1.5',
    shadow: 'shadow-md shadow-orange-600/25',
  },
  md: {
    box: 'w-16 h-16 sm:w-20 sm:h-20',
    radius: 'rounded-[20px] sm:rounded-[24px]',
    pad: 'p-2.5 sm:p-3',
    shadow: 'shadow-xl shadow-orange-600/30',
  },
  lg: {
    box: 'w-24 h-24 sm:w-28 sm:h-28',
    radius: 'rounded-[28px] sm:rounded-[32px]',
    pad: 'p-3.5 sm:p-4',
    shadow: 'shadow-2xl shadow-orange-600/35',
  },
  xl: {
    box: 'w-32 h-32 sm:w-36 sm:h-36',
    radius: 'rounded-[34px] sm:rounded-[38px]',
    pad: 'p-4 sm:p-5',
    shadow: 'shadow-2xl shadow-orange-600/40',
  },
};

export function BrandLogoFlash({
  size = 'xl',
  animated = 'flash',
  alt = 'سريع ماركت',
  className = '',
}: {
  size?: LogoSize;
  animated?: 'flash' | 'subtle';
  alt?: string;
  className?: string;
}) {
  const s = SIZE_CLASSES[size];
  const isFlash = animated === 'flash';

  return (
    <div
      className={`relative inline-flex items-center justify-center ${s.box} ${s.radius} ${s.shadow} overflow-hidden select-none bg-[#FC5B0A] bg-[linear-gradient(135deg,#FF7118_0%,#FC5B0A_52%,#E84B00_100%)] ${className}`}
    >
      {/* Subtle glossy top rim */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/25"
      />

      {/* High-speed wind/lightning streaks flying past the Vespa */}
      {isFlash && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className="animate-flash-streak [animation-delay:0s] [animation-duration:0.52s] absolute top-[22%] right-0 h-[2px] w-10 rounded-full bg-white/75" />
          <span className="animate-flash-streak [animation-delay:0.18s] [animation-duration:0.46s] absolute top-[44%] right-0 h-[2.5px] w-14 rounded-full bg-amber-200/80" />
          <span className="animate-flash-streak [animation-delay:0.32s] [animation-duration:0.58s] absolute top-[66%] right-0 h-[2px] w-12 rounded-full bg-white/70" />
          <span className="animate-flash-streak [animation-delay:0.11s] [animation-duration:0.5s] absolute top-[80%] right-0 h-[1.5px] w-9 rounded-full bg-amber-100/75" />
        </div>
      )}

      {/* Vespa mark + Flash afterimage trails */}
      <div className={`relative w-full h-full flex items-center justify-center ${s.pad}`}>
        {isFlash && (
          <>
            <img
              src="/vespa-mark.png"
              alt=""
              aria-hidden="true"
              className={`animate-vespa-ghost-2 pointer-events-none absolute inset-0 w-full h-full object-contain ${s.pad} opacity-0 [filter:sepia(1)_saturate(4)_hue-rotate(-8deg)_brightness(1.15)_blur(1.2px)]`}
              draggable={false}
            />
            <img
              src="/vespa-mark.png"
              alt=""
              aria-hidden="true"
              className={`animate-vespa-ghost-1 pointer-events-none absolute inset-0 w-full h-full object-contain ${s.pad} opacity-0 [filter:brightness(1.2)_blur(0.6px)]`}
              draggable={false}
            />
          </>
        )}
        <img
          src="/vespa-mark.png"
          alt={alt}
          className={`relative z-10 w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(124,45,18,0.28)] ${
            isFlash ? 'animate-vespa-flash' : 'animate-vespa-subtle'
          }`}
          draggable={false}
        />
      </div>

      {/* Diagonal lightning gleam */}
      <span
        aria-hidden="true"
        className="animate-flash-gleam pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
      />
    </div>
  );
}

export function SplashScreen({
  storeName,
  subtitle = 'جاري التحميل...',
  exiting = false,
  overlay = false,
}: {
  storeName: string;
  subtitle?: string;
  exiting?: boolean;
  overlay?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`${storeName} - ${subtitle}`}
      className={`${
        overlay ? 'fixed inset-0 z-[100]' : 'min-h-screen'
      } flex flex-col items-center justify-center p-6 bg-[var(--surface-canvas)] transition-colors duration-150 ${
        exiting ? 'animate-splash-exit pointer-events-none' : ''
      }`}
    >
      {/* Ambient radial orange aura */}
      <div className="relative flex flex-col items-center justify-center">
        <div
          aria-hidden="true"
          className="animate-splash-aura pointer-events-none absolute -inset-12 rounded-full blur-3xl bg-[radial-gradient(circle,rgba(252,91,10,0.36)_0%,rgba(251,146,60,0.14)_45%,rgba(252,91,10,0)_72%)]"
        />

        {/* Animated Flash Vespa Logo */}
        <BrandLogoFlash size="xl" animated="flash" alt={storeName} className="relative z-10" />

        {/* Store Name directly underneath */}
        <h1 className="animate-splash-wordmark relative z-10 mt-6 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 font-display text-center">
          {storeName}
        </h1>

        {/* Sleek speed-loading bar */}
        <div className="animate-splash-wordmark relative z-10 mt-5 w-40 h-1.5 rounded-full bg-slate-200/90 dark:bg-[#1E2B45] overflow-hidden">
          <div className="animate-splash-bar h-full w-1/2 rounded-full bg-[linear-gradient(90deg,#FB923C_0%,#FC5B0A_50%,#FDE047_100%)]" />
        </div>

        {/* Quiet status label */}
        <p className="animate-splash-wordmark relative z-10 mt-3 text-sm font-medium text-slate-500 dark:text-slate-400">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
