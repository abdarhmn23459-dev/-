import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelRightClose,
  ShoppingBag,
} from 'lucide-react';
import { fmtCurrency } from '../utils/format';

const STORAGE_KEY = 'sari3_floating_cart_v2';

type DockSide = 'left' | 'right' | null;

interface StoredState {
  x: number;
  y: number;
  compact: boolean;
  docked: DockSide;
}

interface Pos {
  x: number;
  y: number;
}

function readStoredState(): StoredState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return {
        x: parsed.x,
        y: parsed.y,
        compact: typeof parsed.compact === 'boolean' ? parsed.compact : true,
        docked: parsed.docked === 'left' || parsed.docked === 'right' ? parsed.docked : null,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function saveStoredState(state: StoredState) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        x: Math.round(state.x),
        y: Math.round(state.y),
        compact: state.compact,
        docked: state.docked,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

function clampToViewport(x: number, y: number, width: number, height: number): Pos {
  const margin = 8;
  const maxX = Math.max(margin, window.innerWidth - width - margin);
  const maxY = Math.max(margin, window.innerHeight - height - margin);
  return {
    x: Math.min(Math.max(margin, x), maxX),
    y: Math.min(Math.max(margin, y), maxY),
  };
}

export function DraggableFloatingCart({
  count,
  subtotal,
  bump,
  onOpenCart,
}: {
  count: number;
  subtotal: number;
  bump: boolean;
  onOpenCart: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const posRef = useRef<Pos>({ x: 14, y: 14 });
  const suppressClickRef = useRef(false);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number | null;
    startPointerX: number;
    startPointerY: number;
    startPosX: number;
    startPosY: number;
  }>({
    active: false,
    moved: false,
    pointerId: null,
    startPointerX: 0,
    startPointerY: 0,
    startPosX: 0,
    startPosY: 0,
  });

  const [initialState] = useState<StoredState | null>(() => readStoredState());
  const [compact, setCompact] = useState<boolean>(initialState?.compact ?? true);
  const [docked, setDocked] = useState<DockSide>(initialState?.docked ?? null);
  const [isDragging, setIsDragging] = useState(false);
  const [dockPreview, setDockPreview] = useState<DockSide>(null);

  const persist = (nextPos: Pos, nextCompact: boolean, nextDocked: DockSide) => {
    saveStoredState({
      x: nextPos.x,
      y: nextPos.y,
      compact: nextCompact,
      docked: nextDocked,
    });
  };

  const applyTransform = (pos: Pos) => {
    const el = containerRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
  };

  useLayoutEffect(() => {
    if (docked) return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const saved = readStoredState();
    const isMobile = window.innerWidth < 640;
    const defaultX = isMobile ? 12 : 24;
    const defaultY = window.innerHeight - rect.height - (isMobile ? 16 : 24);
    const initial = clampToViewport(
      saved ? saved.x : posRef.current.x !== 14 ? posRef.current.x : defaultX,
      saved ? saved.y : posRef.current.y !== 14 ? posRef.current.y : defaultY,
      rect.width,
      rect.height
    );
    posRef.current = initial;
    applyTransform(initial);
  }, [compact, docked]);

  useEffect(() => {
    const handleResize = () => {
      if (docked) {
        posRef.current = {
          ...posRef.current,
          y: Math.min(Math.max(56, posRef.current.y), window.innerHeight - 80),
        };
        return;
      }
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const clamped = clampToViewport(
        posRef.current.x,
        posRef.current.y,
        rect.width,
        rect.height
      );
      posRef.current = clamped;
      applyTransform(clamped);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [docked]);

  const nearestSide = (x: number, width: number): 'left' | 'right' => {
    return x + width / 2 > window.innerWidth / 2 ? 'right' : 'left';
  };

  const handleDockToSide = (side?: 'left' | 'right') => {
    const el = containerRef.current;
    const width = el ? el.getBoundingClientRect().width : 58;
    const targetSide = side || nearestSide(posRef.current.x, width);
    setDocked(targetSide);
    setDockPreview(null);
    persist(posRef.current, compact, targetSide);
  };

  const handleUndock = () => {
    const side = docked || 'left';
    const isMobile = window.innerWidth < 640;
    const approxWidth = compact ? 58 : 178;
    const nextX =
      side === 'right'
        ? window.innerWidth - approxWidth - (isMobile ? 12 : 20)
        : isMobile
          ? 12
          : 20;
    const nextY = Math.min(Math.max(70, posRef.current.y), window.innerHeight - 96);
    const nextPos = { x: nextX, y: nextY };
    posRef.current = nextPos;
    setDocked(null);
    persist(nextPos, compact, null);
  };

  const handleToggleCompact = () => {
    const nextCompact = !compact;
    setCompact(nextCompact);
    persist(posRef.current, nextCompact, docked);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClickRef.current = false;
    dragRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      startPosX: posRef.current.x,
      startPosY: posRef.current.y,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startPointerX;
    const dy = e.clientY - drag.startPointerY;

    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      setIsDragging(true);
    }

    if (drag.moved) {
      const container = containerRef.current;
      const rect = container
        ? container.getBoundingClientRect()
        : e.currentTarget.getBoundingClientRect();
      const rawX = drag.startPosX + dx;
      const clamped = clampToViewport(rawX, drag.startPosY + dy, rect.width, rect.height);
      posRef.current = clamped;
      applyTransform(clamped);

      // Show edge dock hint when dragged right up to either side edge
      if (rawX <= -6) {
        setDockPreview('left');
      } else if (rawX + rect.width >= window.innerWidth + 6) {
        setDockPreview('right');
      } else {
        setDockPreview(null);
      }
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (drag.moved) {
      suppressClickRef.current = true;
      if (dockPreview) {
        handleDockToSide(dockPreview);
      } else {
        persist(posRef.current, compact, null);
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 120);
    }

    dragRef.current.active = false;
    dragRef.current.pointerId = null;
    setIsDragging(false);
    setDockPreview(null);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      return;
    }
    onOpenCart();
  };

  // DOCKED / HIDDEN TO SCREEN EDGE — slim peek tab to restore cart cleanly anytime
  if (docked) {
    const isRight = docked === 'right';
    const safeTop = Math.min(
      Math.max(88, initialState?.y ?? posRef.current.y),
      typeof window !== 'undefined' ? window.innerHeight - 96 : 500
    );
    const tabTop = posRef.current.y > 14 ? Math.min(Math.max(88, posRef.current.y), (typeof window !== 'undefined' ? window.innerHeight : 700) - 96) : safeTop;

    return (
      <button
        type="button"
        onClick={handleUndock}
        style={{ top: tabTop }}
        aria-label="إظهار سلة المشتريات"
        title="اضغط لإظهار السلة"
        className={`fixed z-30 ${
          isRight ? 'right-0 rounded-l-2xl border-r-0 pl-1.5 pr-1' : 'left-0 rounded-r-2xl border-l-0 pr-1.5 pl-1'
        } py-3 bg-slate-900/95 hover:bg-slate-900 text-white border border-white/15 shadow-lg backdrop-blur-md flex flex-col items-center gap-1 transition-all duration-200 hover:px-2.5`}
      >
        {isRight ? (
          <ChevronLeft className="w-3.5 h-3.5 text-orange-400" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-orange-400" />
        )}
        <ShoppingBag className="w-4 h-4 text-white" />
        {count > 0 && (
          <span className="tabular-nums bg-orange-500 text-white rounded-md px-1 text-[10px] font-extrabold leading-4 min-w-[18px] text-center">
            {count}
          </span>
        )}
      </button>
    );
  }

  const sideToHide =
    typeof window !== 'undefined' &&
    posRef.current.x + (compact ? 28 : 85) > window.innerWidth / 2
      ? 'right'
      : 'left';

  return (
    <div
      ref={containerRef}
      className={`fixed top-0 left-0 flex flex-col items-center gap-1 ${
        isDragging ? 'z-40' : 'z-20'
      }`}
    >
      {/* Subtle compact micro-controls: toggle square/rectangle & hide to edge */}
      <div
        className={`flex items-center gap-1 transition-opacity duration-200 ${
          isDragging ? 'opacity-0 pointer-events-none' : 'opacity-90 hover:opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={handleToggleCompact}
          aria-label={compact ? 'توسيع زر السلة' : 'تصغير السلة لمربع صغير'}
          title={compact ? 'توسيع لمستطيل' : 'تصغير لمربع صغير'}
          className="w-5 h-5 rounded-full bg-white/95 dark:bg-[#19253D] border border-slate-300 dark:border-[#2A3A58] text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-orange-500/20 hover:text-orange-700 dark:hover:text-orange-300 hover:border-orange-300 shadow-sm flex items-center justify-center transition-colors"
        >
          {compact ? <Maximize2 className="w-2.5 h-2.5" /> : <Minimize2 className="w-2.5 h-2.5" />}
        </button>
        <button
          type="button"
          onClick={() => handleDockToSide()}
          aria-label="إخفاء السلة في الجنب"
          title="إخفاء في الجنب"
          className="w-5 h-5 rounded-full bg-white/95 dark:bg-[#19253D] border border-slate-300 dark:border-[#2A3A58] text-slate-700 dark:text-slate-200 hover:bg-slate-900 dark:hover:bg-orange-600 hover:text-white hover:border-slate-900 dark:hover:border-orange-600 shadow-sm flex items-center justify-center transition-colors"
        >
          {sideToHide === 'right' ? (
            <PanelRightClose className="w-2.5 h-2.5" />
          ) : (
            <PanelLeftClose className="w-2.5 h-2.5" />
          )}
        </button>
      </div>

      {/* Main Draggable Cart Trigger */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClick={handleClick}
        aria-label="فتح سلة المشتريات (اسحب لتحريك الزر)"
        title="اضغط لفتح السلة أو اسحبها لأي مكان (أو للجنب لإخفائها)"
        className="group touch-none select-none cursor-grab active:cursor-grabbing rounded-2xl focus:outline-none"
      >
        {compact ? (
          /* COMPACT SMALL SQUARE MODE */
          <span
            className={`animate-cart-enter relative w-[52px] h-[52px] rounded-2xl bg-slate-900/95 backdrop-blur-md text-white border flex items-center justify-center transition-all duration-200 ${
              isDragging
                ? dockPreview
                  ? 'scale-105 bg-orange-600 border-amber-300 ring-2 ring-amber-300/60 shadow-[0_20px_42px_-8px_rgba(234,88,12,0.65)]'
                  : 'scale-105 bg-slate-900 border-orange-400/70 ring-2 ring-orange-400/40 shadow-[0_22px_48px_-8px_rgba(234,88,12,0.55)]'
                : 'border-white/15 hover:bg-slate-900 hover:-translate-y-0.5 active:scale-95 shadow-[0_12px_28px_-8px_rgba(15,23,42,0.55),0_4px_12px_-2px_rgba(234,88,12,0.3)]'
            }`}
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-inner shadow-white/25">
              <ShoppingBag
                className={`w-4 h-4 text-white transition-transform duration-300 group-hover:scale-110 ${
                  bump ? 'animate-cart-wiggle' : ''
                }`}
              />
            </span>
            <span
              key={count}
              className="animate-cart-pop absolute -top-1.5 -right-1.5 tabular-nums bg-orange-500 text-white rounded-lg px-1.5 py-0.5 text-[10px] font-extrabold min-w-[20px] text-center ring-2 ring-white dark:ring-[#131D31] shadow-sm"
            >
              {count}
            </span>
          </span>
        ) : (
          /* EXPANDED RECTANGLE MODE */
          <span
            className={`animate-cart-enter relative overflow-hidden inline-flex items-center gap-2 pl-2.5 pr-2.5 py-2 rounded-2xl bg-slate-900/95 backdrop-blur-md text-white border transition-all duration-200 ${
              isDragging
                ? dockPreview
                  ? 'scale-105 bg-orange-600 border-amber-300 ring-2 ring-amber-300/60 shadow-[0_20px_42px_-8px_rgba(234,88,12,0.65)]'
                  : 'scale-105 bg-slate-900 border-orange-400/70 ring-2 ring-orange-400/40 shadow-[0_22px_48px_-8px_rgba(234,88,12,0.55)]'
                : 'border-white/15 hover:bg-slate-900 hover:-translate-y-0.5 active:scale-[0.98] shadow-[0_14px_34px_-8px_rgba(15,23,42,0.55),0_4px_14px_-2px_rgba(234,88,12,0.3)]'
            }`}
          >
            <GripVertical className="w-3.5 h-3.5 text-slate-400/80 shrink-0 -ml-1" aria-hidden="true" />

            <span className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-inner shadow-white/25 shrink-0">
              <ShoppingBag
                className={`w-4 h-4 text-white transition-transform duration-300 group-hover:scale-110 ${
                  bump ? 'animate-cart-wiggle' : ''
                }`}
              />
              {count > 0 && (
                <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-400 ring-2 ring-slate-900" />
                </span>
              )}
            </span>

            <div className="relative text-right leading-tight">
              <div className="text-xs font-extrabold text-white tracking-tight">
                {count > 0 ? 'عرض السلة' : 'السلة'}
              </div>
              <div
                className={`text-[10px] font-bold tabular-nums mt-0.5 ${
                  count > 0 ? 'text-orange-300' : 'text-slate-400'
                }`}
              >
                {count > 0 ? fmtCurrency(subtotal) : 'فارغة حالياً'}
              </div>
            </div>

            <span
              key={count}
              className="animate-cart-pop relative tabular-nums bg-orange-500 text-white rounded-xl px-2 py-0.5 text-xs font-extrabold min-w-[26px] text-center shadow-sm shadow-orange-500/40"
            >
              {count}
            </span>
          </span>
        )}
      </button>
    </div>
  );
}
