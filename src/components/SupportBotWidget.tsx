import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  BellRing,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Headphones,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  PackageSearch,
  PanelLeftClose,
  PanelRightClose,
  Phone,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import {
  buildCatalogFoodReply,
  buildEscalationFallbackText,
  buildSmallTalkReply,
  buildSuggestionReply,
  type BotCatalogReply,
} from '../data/foodSynonyms';
import { findBestHelpArticle } from '../data/helpKnowledgeBase';
import type { Order } from '../types/market';
import { fmtCurrency, fmtTime, normDigits, STATUS_LABELS, VEHICLES } from '../utils/format';
import { formatDistanceArabic, haversineMeters } from '../utils/whatsapp';

const STORAGE_KEY = 'sari3_support_bot_v2';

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

interface BotMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  escalate?: boolean;
  orderId?: string;
  catalogItems?: BotCatalogReply['items'];
  quickLinks?: BotCatalogReply['links'];
}

interface SupportBotWidgetProps {
  onTrackOrder?: (orderId: string) => void;
}

const QUICK_TOPICS = [
  'إيه الحلو عندكم؟',
  'طلبي وصل فين؟',
  'إزاي أعمل طلب؟',
  'طرق الدفع',
  'تحديد موقعي والخريطة',
];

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
  const margin = 10;
  const maxX = Math.max(margin, window.innerWidth - width - margin);
  const maxY = Math.max(margin, window.innerHeight - height - margin);
  return {
    x: Math.min(Math.max(margin, x), maxX),
    y: Math.min(Math.max(margin, y), maxY),
  };
}

/**
 * Modern articulated SVG robot head with animated head tilt,
 * moving eyes, natural blinking, and glowing antenna beacon.
 */
function RobotMascot({
  size = 40,
  excited = false,
  className = '',
}: {
  size?: number;
  excited?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const shellId = `botShell_${uid}`;
  const visorId = `botVisor_${uid}`;
  const accentId = `botAccent_${uid}`;
  const eyeId = `botEye_${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={shellId} x1="12" y1="14" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={visorId} x1="16" y1="22" x2="48" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id={accentId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <radialGradient id={eyeId} cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor={excited ? '#FDBA74' : '#67E8F9'} />
          <stop offset="100%" stopColor={excited ? '#EA580C' : '#06B6D4'} />
        </radialGradient>
      </defs>

      {/* Subtle shadow under floating head */}
      <ellipse cx="32" cy="57" rx="14" ry="3.2" fill="rgba(15,23,42,0.22)" />

      {/* Animated Head Group */}
      <g className="animate-bot-head">
        {/* Antenna stem */}
        <path d="M32 16V9" stroke="#64748B" strokeWidth="3" strokeLinecap="round" />
        {/* Glowing antenna beacon */}
        <g className="animate-bot-antenna">
          <circle
            cx="32"
            cy="7.5"
            r="5"
            fill={excited ? 'rgba(249,115,22,0.35)' : 'rgba(6,182,212,0.32)'}
          />
          <circle cx="32" cy="7.5" r="3" fill={excited ? '#F97316' : '#22D3EE'} />
          <circle cx="31" cy="6.6" r="1" fill="#FFFFFF" opacity="0.9" />
        </g>

        {/* Left & Right Ear Pods */}
        <rect x="6.5" y="29" width="6.5" height="13" rx="3.2" fill={`url(#${accentId})`} />
        <rect x="51" y="29" width="6.5" height="13" rx="3.2" fill={`url(#${accentId})`} />
        <circle cx="9.7" cy="35.5" r="1.4" fill="#FFEDD5" opacity="0.9" />
        <circle cx="54.3" cy="35.5" r="1.4" fill="#FFEDD5" opacity="0.9" />

        {/* Outer Glossy Head Shell */}
        <rect
          x="11"
          y="16"
          width="42"
          height="35"
          rx="15"
          fill={`url(#${shellId})`}
          stroke="#94A3B8"
          strokeWidth="1.2"
        />
        {/* Top specular highlight */}
        <path
          d="M21 19.5H43"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.85"
        />

        {/* Dark Curved Visor Screen */}
        <rect
          x="15.5"
          y="22.5"
          width="33"
          height="21.5"
          rx="10"
          fill={`url(#${visorId})`}
          stroke={excited ? '#F97316' : '#334155'}
          strokeWidth="1.3"
        />

        {/* Subtle visor glass sheen */}
        <path
          d="M20 26.2C23.5 24.4 31 24.2 38.5 25.3"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Animated Eyes Group (shifts gaze + blinks naturally) */}
        <g className="animate-bot-eyes">
          {/* Left Eye */}
          <g className="animate-bot-blink">
            <rect x="21" y="28.5" width="7.2" height="8.2" rx="3.6" fill={`url(#${eyeId})`} />
            <circle cx="23.4" cy="31" r="1.35" fill="#FFFFFF" opacity="0.95" />
          </g>

          {/* Right Eye */}
          <g className="animate-bot-blink">
            <rect x="35.8" y="28.5" width="7.2" height="8.2" rx="3.6" fill={`url(#${eyeId})`} />
            <circle cx="38.2" cy="31" r="1.35" fill="#FFFFFF" opacity="0.95" />
          </g>

          {/* Rosy glowing cheeks */}
          <ellipse cx="19.5" cy="38.2" rx="2.2" ry="1.1" fill="#FB923C" opacity="0.45" />
          <ellipse cx="44.5" cy="38.2" rx="2.2" ry="1.1" fill="#FB923C" opacity="0.45" />

          {/* Cute subtle smile */}
          <path
            d={excited ? 'M28 38.5C30 41.2 34 41.2 36 38.5' : 'M28.8 39C30.6 40.7 33.4 40.7 35.2 39'}
            stroke={excited ? '#FDBA74' : '#67E8F9'}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </g>

        {/* Chin accent pill */}
        <rect x="27" y="47.3" width="10" height="2" rx="1" fill="#EA580C" opacity="0.8" />
      </g>
    </svg>
  );
}

export function SupportBotWidget({ onTrackOrder }: SupportBotWidgetProps) {
  const { db, storeSettings, session, customer } = useMarket();
  const [initialState] = useState<StoredState | null>(() => readStoredState());
  const [compact, setCompact] = useState<boolean>(initialState?.compact ?? true);
  const [docked, setDocked] = useState<DockSide>(initialState?.docked ?? null);
  const [open, setOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dockPreview, setDockPreview] = useState<DockSide>(null);
  const [dragTilt, setDragTilt] = useState(0);
  const [anchorPos, setAnchorPos] = useState<Pos>({ x: 16, y: 16 });
  const [btnSize, setBtnSize] = useState<{ w: number; h: number }>({ w: 56, h: 76 });
  const [input, setInput] = useState('');
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupOrderNo, setLookupOrderNo] = useState('');
  const [lookupName, setLookupName] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [messages, setMessages] = useState<BotMessage[]>([]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const posRef = useRef<Pos>({ x: 16, y: 16 });
  const hasPlacedRef = useRef(false);
  const suppressClickRef = useRef(false);
  const endRef = useRef<HTMLDivElement | null>(null);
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
    const defaultX = window.innerWidth - rect.width - (isMobile ? 12 : 24);
    const defaultY = window.innerHeight - rect.height - (isMobile ? 16 : 24);
    const targetX = hasPlacedRef.current ? posRef.current.x : saved ? saved.x : defaultX;
    const targetY = hasPlacedRef.current ? posRef.current.y : saved ? saved.y : defaultY;
    const initial = clampToViewport(targetX, targetY, rect.width, rect.height);
    hasPlacedRef.current = true;
    posRef.current = initial;
    setAnchorPos(initial);
    setBtnSize({ w: rect.width, h: rect.height });
    applyTransform(initial);
  }, [compact, docked]);

  useEffect(() => {
    const handleResize = () => {
      if (docked) {
        posRef.current = {
          ...posRef.current,
          y: Math.min(Math.max(88, posRef.current.y), window.innerHeight - 96),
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
      setAnchorPos(clamped);
      setBtnSize({ w: rect.width, h: rect.height });
      applyTransform(clamped);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [docked]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, lookupOpen]);

  const nearestSide = (x: number, width: number): 'left' | 'right' => {
    return x + width / 2 > window.innerWidth / 2 ? 'right' : 'left';
  };

  const handleDockToSide = (side?: 'left' | 'right') => {
    const el = containerRef.current;
    const width = el ? el.getBoundingClientRect().width : 58;
    const targetSide = side || nearestSide(posRef.current.x, width);
    setOpen(false);
    setDocked(targetSide);
    setDockPreview(null);
    persist(posRef.current, compact, targetSide);
  };

  const handleUndock = () => {
    const side = docked || 'right';
    const isMobile = window.innerWidth < 640;
    const approxWidth = compact ? 58 : 178;
    const nextX =
      side === 'right'
        ? window.innerWidth - approxWidth - (isMobile ? 12 : 20)
        : isMobile
          ? 12
          : 20;
    const nextY = Math.min(Math.max(80, posRef.current.y), window.innerHeight - 104);
    const nextPos = { x: nextX, y: nextY };
    hasPlacedRef.current = true;
    posRef.current = nextPos;
    setAnchorPos(nextPos);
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
      // Ignore unsupported pointer capture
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
      const deltaX = clamped.x - posRef.current.x;
      setDragTilt(Math.max(-14, Math.min(14, deltaX * 1.4)));
      posRef.current = clamped;
      setAnchorPos(clamped);
      setBtnSize({ w: rect.width, h: rect.height });
      applyTransform(clamped);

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
    setDragTilt(0);
    setDockPreview(null);
  };

  const handleLauncherClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      return;
    }
    setOpen((v) => !v);
  };

  const openLookupForm = (prefillOrderNo = '') => {
    setLookupError('');
    if (prefillOrderNo) {
      setLookupOrderNo(prefillOrderNo.toUpperCase());
    }
    if (!lookupName && customer.name) {
      setLookupName(customer.name);
    }
    if (!lookupPhone && customer.phone) {
      setLookupPhone(customer.phone);
    }
    setLookupOpen(true);
  };

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');

    const rawNo = normDigits(lookupOrderNo).trim().toUpperCase().replace(/\s+/g, '');
    if (!rawNo) {
      setLookupError('رقم الفاتورة مطلوب (أهم خانة) للاستعلام عن طلبك.');
      return;
    }

    const rawName = lookupName.trim();
    const rawPhoneDigits = normDigits(lookupPhone).replace(/\D/g, '');
    const userSummary = [
      `استعلام عن طلب: ${rawNo}`,
      rawName ? `الاسم: ${rawName}` : '',
      rawPhoneDigits ? `الهاتف: ${rawPhoneDigits}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    const userMsg: BotMessage = {
      id: `u_inq_${Date.now()}`,
      sender: 'user',
      text: userSummary,
    };

    if (!session.uid) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b_auth_${Date.now()}`,
          sender: 'bot',
          text: 'لحماية خصوصية طلباتك، برجاء تسجيل الدخول أولاً حتى أتمكن من عرض حالة طلبك وموقعه المباشر.',
        },
      ]);
      setLookupOpen(false);
      return;
    }

    const normalizedQueryNo = rawNo.replace(/^#/, '');
    const queryDigitsOnly = normalizedQueryNo.replace(/\D/g, '');

    const matchedOrder = db.orders.find((order) => {
      const orderNoNorm = normDigits(order.no).trim().toUpperCase().replace(/\s+/g, '');
      const orderNoDigits = orderNoNorm.replace(/\D/g, '');
      const orderNoMatches =
        orderNoNorm === normalizedQueryNo ||
        orderNoNorm === `SM-${normalizedQueryNo}` ||
        (queryDigitsOnly.length >= 4 &&
          (orderNoNorm.endsWith(`-${queryDigitsOnly}`) || orderNoDigits === queryDigitsOnly));

      if (!orderNoMatches) return false;

      if (rawPhoneDigits) {
        const orderPhoneDigits = normDigits(order.phone).replace(/\D/g, '');
        const orderWaDigits = normDigits(order.whatsappPhone || '').replace(/\D/g, '');
        if (orderPhoneDigits !== rawPhoneDigits && orderWaDigits !== rawPhoneDigits) {
          return false;
        }
      }

      if (rawName) {
        const customerLower = order.customer.trim().toLowerCase();
        const inputLower = rawName.toLowerCase();
        if (!customerLower.includes(inputLower) && !inputLower.includes(customerLower)) {
          return false;
        }
      }

      return true;
    });

    if (matchedOrder) {
      const statusText = STATUS_LABELS[matchedOrder.status] ?? 'قيد المتابعة';
      const isArrived = Boolean(
        matchedOrder.arrivedAtDoorAt && matchedOrder.status >= 0 && matchedOrder.status < 3
      );
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b_ord_${Date.now()}`,
          sender: 'bot',
          text: isArrived
            ? `أخبار ممتازة! المندوب وصل أمام الباب الآن بطلبك رقم ${matchedOrder.no}.`
            : `لقيت طلبك رقم ${matchedOrder.no}! حالته الحالية: ${statusText}.`,
          orderId: matchedOrder.id,
        },
      ]);
      setLookupOpen(false);
      setLookupOrderNo('');
    } else {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b_nord_${Date.now()}`,
          sender: 'bot',
          text: buildEscalationFallbackText(storeSettings.supportPhone, 'no_order'),
          escalate: true,
        },
      ]);
      setLookupOpen(false);
    }
  };

  const replyForQuery = (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;

    const uidSuffix = () => `${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const userMsg: BotMessage = {
      id: `u_${uidSuffix()}`,
      sender: 'user',
      text: clean,
    };

    const invoiceMatch = normDigits(clean).toUpperCase().match(/\bSM-?\d{3,}\b/);
    const explicitInvoiceLookup =
      Boolean(invoiceMatch) ||
      /(استعلام|استعلم|استفسار\s*عن\s*طلب|رقم\s*الفاتور|رقم\s*الطلب)/i.test(clean);
    const wantsOrderStatus =
      explicitInvoiceLookup ||
      /(طلبي|الطلب|اوردري|الأوردري?|الاوردير)\s*(فين|وصل|راح|ات[أا]خر|قرب|لسه|بتاعي)|وصل\s*فين|فين\s*(الاوردر|الأوردر|الطلب|اوردري|طلبي|الاكل|الأكل)|تتبع\s*(ال)?(طلب|اوردر|أوردر)|حالة\s*(ال)?(طلب|اوردر|أوردر)|قرب\s*ولا\s*لسه|هيجي\s*امتي|هيجي\s*إمتى|المندوب\s*(فين|جه|وصل)/i.test(
        clean
      );

    // 1. Order Status / Invoice Lookup (instant live card for logged-in customer when general!)
    if (wantsOrderStatus) {
      if (!explicitInvoiceLookup && session.uid) {
        const userOrders = db.orders
          .filter((o) => !o.customerId || o.customerId === session.uid)
          .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
        const activeOrder = userOrders.find((o) => o.status >= 0 && o.status < 3) || userOrders[0];

        if (activeOrder) {
          const isArrived = Boolean(
            activeOrder.arrivedAtDoorAt && activeOrder.status >= 0 && activeOrder.status < 3
          );
          const statusText = STATUS_LABELS[activeOrder.status] ?? 'قيد المتابعة';
          setMessages((prev) => [
            ...prev,
            userMsg,
            {
              id: `b_${uidSuffix()}`,
              sender: 'bot',
              text: isArrived
                ? `المندوب وصل عند الباب بطلبك رقم ${activeOrder.no}.`
                : `آخر طلب عندك رقم ${activeOrder.no} — حالته دلوقتي: «${statusText}». ولو بتسأل عن فاتورة تانية اضغط «استعلام عن طلب».`,
              orderId: activeOrder.id,
            },
          ]);
          setInput('');
          return;
        }
      }

      const botMsg: BotMessage = {
        id: `b_${uidSuffix()}`,
        sender: 'bot',
        text: 'من عينيا! اكتب رقم الفاتورة (أهم خانة) مع الاسم ورقم التليفون في الخانات اللي ظهرتلك تحت، وهقولك طلبك وصل فين حالاً.',
      };
      setMessages((prev) => [...prev, userMsg, botMsg]);
      setInput('');
      openLookupForm(invoiceMatch ? invoiceMatch[0] : '');
      return;
    }

    // 2. Polite Egyptian Small Talk, Greetings, Identity, Gratitude, and Frustration Empathy
    const smallTalk = buildSmallTalkReply(clean, storeSettings.storeName, storeSettings.supportPhone);
    if (smallTalk) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b_${uidSuffix()}`,
          sender: 'bot',
          text: smallTalk.text,
          escalate: smallTalk.escalate,
        },
      ]);
      setInput('');
      return;
    }

    // 3. Explicit Human Support / Call Request
    const wantsHuman =
      /(دعم فني|خدمه عملا|خدمة عملاء|رقم الدعم|اتصل بالدعم|مكالمه|مشكله كبيره|مساعده بشريه|اكلم حد|عايز حد يكلمني|عاوز حد يكلمني|اكلم موظف|موظف|الاداره|الإدارة|رقم الشكاوي|رقم الشكاوى|واتساب الدعم|تواصل مع الدعم)/i.test(
        clean
      );
    if (wantsHuman) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b_${uidSuffix()}`,
          sender: 'bot',
          text: buildEscalationFallbackText(storeSettings.supportPhone, 'human'),
          escalate: true,
        },
      ]);
      setInput('');
      return;
    }

    // 4. Egyptian Cravings, Recommendations, Cheapest, Top-Rated, Menu / Browse
    const suggestionReply = buildSuggestionReply(clean, db.products, db.shops);
    if (suggestionReply) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b_${uidSuffix()}`,
          sender: 'bot',
          text: suggestionReply.text,
          catalogItems: suggestionReply.items,
          quickLinks: suggestionReply.links,
        },
      ]);
      setInput('');
      return;
    }

    const isHowToOrPolicy =
      /(ازاي|إزاي|كيف|ليه|طرق|طريقه|طريقة|دفع|كاش|فودافون|انستاباي|فكه|فكة|الغاء|الغي|كنسل|تعديل|تقييم|اقيم|شكوي|شكوى|مشكله|ناقص|غلط|بارد|تاخير|تاخر|متاخر|كوبون|خصم|برومو|رسوم|مجاني|موقع|لوكيشن|خريطه|قمر صناعي|مفضله|اعاده طلب|رقم تاني|تليفون تاني|موبايل تاني|حساب|ليلي|دارك|اعدادات|شغل|وظيفه|باسورد|معلق|بيهنج|استرجاع|هديه|هدية|نضيف|حلال|بتوصلوا|وقت التوصيل|المندوب مش بيرد)/i.test(
        clean
      );

    // 5. Live Catalog & World-Food Synonym Search (prioritized unless clearly a how-to/policy question)
    if (!isHowToOrPolicy) {
      const catalogReply = buildCatalogFoodReply(clean, db.products, db.shops);
      if (catalogReply) {
        setMessages((prev) => [
          ...prev,
          userMsg,
          {
            id: `b_${uidSuffix()}`,
            sender: 'bot',
            text: catalogReply.text,
            catalogItems: catalogReply.items,
            quickLinks: catalogReply.links,
          },
        ]);
        setInput('');
        return;
      }
    }

    // 6. FAQ / Help Knowledge Base (Admin DB + 28 Egyptian Articles + Fuzzy Matching)
    const matched = findBestHelpArticle(clean, db.helpArticles, 2.8);
    if (matched) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b_${uidSuffix()}`,
          sender: 'bot',
          text: `${matched.answer}`,
        },
      ]);
      setInput('');
      return;
    }

    // 7. Secondary relaxed fallback (catalog overlap OR lower-threshold FAQ match)
    const fallbackCatalog = buildCatalogFoodReply(clean, db.products, db.shops);
    if (fallbackCatalog) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b_${uidSuffix()}`,
          sender: 'bot',
          text: fallbackCatalog.text,
          catalogItems: fallbackCatalog.items,
          quickLinks: fallbackCatalog.links,
        },
      ]);
      setInput('');
      return;
    }

    const relaxedFaq = findBestHelpArticle(clean, db.helpArticles, 2.0);
    if (relaxedFaq) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b_${uidSuffix()}`,
          sender: 'bot',
          text: `${relaxedFaq.answer}\n\nولو مش ده قصدك بالظبط، اكتبلي تفاصيل أكتر أو تواصل مع الدعم الفني من تحت.`,
          escalate: true,
        },
      ]);
      setInput('');
      return;
    }

    // 8. Final Last Resort: Always politely share the real Support Phone number!
    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: `b_${uidSuffix()}`,
        sender: 'bot',
        text: buildEscalationFallbackText(storeSettings.supportPhone, 'unmatched'),
        escalate: true,
      },
    ]);
    setInput('');
  };

  const triggerEscalation = () => {
    setMessages((prev) => [
      ...prev,
      {
        id: `u_esc_${Date.now()}`,
        sender: 'user',
        text: 'المشكلة لسه ما اتحلتش، عايز الدعم الفني',
      },
      {
        id: `b_esc_${Date.now()}`,
        sender: 'bot',
        text: buildEscalationFallbackText(storeSettings.supportPhone, 'human'),
        escalate: true,
      },
    ]);
  };

  const renderOrderStatusCard = (order: Order) => {
    const isCancelled = order.status === -1;
    const isDelivered = order.status === 3;
    const isArrived = Boolean(order.arrivedAtDoorAt && order.status >= 0 && order.status < 3);
    const vehicle = VEHICLES[order.courierVehicle] || VEHICLES.moto;
    const liveDistance =
      order.courierLocation && order.customerLocation
        ? formatDistanceArabic(haversineMeters(order.courierLocation, order.customerLocation))
        : '';

    const statusColorCls = isCancelled
      ? 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/30'
      : isArrived
        ? 'bg-emerald-100 dark:bg-emerald-500/25 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/40'
        : isDelivered
          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
          : order.status === 2
            ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30'
            : 'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/30';

    return (
      <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-[#24324D] space-y-2">
        {isArrived && (
          <div className="flex items-center gap-1.5 rounded-xl bg-emerald-600 text-white px-2.5 py-1.5 text-[11px] font-bold animate-pulse">
            <BellRing className="w-3.5 h-3.5 shrink-0" />
            <span>المندوب وصل أمام الباب الآن!</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
            #{order.no}
          </span>
          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusColorCls}`}>
            {STATUS_LABELS[order.status] ?? 'قيد المتابعة'}
          </span>
        </div>

        {!isCancelled && (
          <div className="grid grid-cols-4 gap-1" aria-label="مراحل الطلب">
            {[0, 1, 2, 3].map((step) => (
              <span
                key={step}
                className={`h-1.5 rounded-full ${
                  order.status >= step ? 'bg-orange-500' : 'bg-slate-200 dark:bg-[#2A3A58]'
                }`}
              />
            ))}
          </div>
        )}

        <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span>المندوب:</span>
            <span className="font-bold text-slate-800 dark:text-slate-100">
              {order.courierName} · {vehicle.name}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>الإجمالي:</span>
            <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {fmtCurrency(order.total)}
            </span>
          </div>
          {liveDistance && !isDelivered && !isCancelled && (
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 rounded-lg px-2 py-1">
              <Navigation className="w-3 h-3 shrink-0" />
              <span>المسافة التقريبية للمندوب: {liveDistance}</span>
            </div>
          )}
          {!liveDistance && order.courierLocation && !isDelivered && !isCancelled && (
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 rounded-lg px-2 py-1">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>
                موقع المندوب المباشر نشط (آخر تحديث {fmtTime(order.courierLocation.updatedAt)})
              </span>
            </div>
          )}
        </div>

        {onTrackOrder ? (
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onTrackOrder(order.id);
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-orange-400" />
            <span>فتح الخريطة والتتبع المباشر</span>
          </button>
        ) : (
          <a
            href="#/orders"
            onClick={() => setOpen(false)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-orange-400" />
            <span>عرض طلباتي</span>
          </a>
        )}
      </div>
    );
  };

  const quickItems =
    db.helpArticles.filter((a) => a.active).length > 0
      ? db.helpArticles.filter((a) => a.active).slice(0, 5).map((a) => a.question)
      : QUICK_TOPICS.slice(0, 5);

  // DOCKED / HIDDEN TO SCREEN EDGE — slim modern peek tab with animated mini robot head
  if (docked) {
    const isRight = docked === 'right';
    const tabTop =
      posRef.current.y > 16
        ? Math.min(
            Math.max(120, posRef.current.y),
            (typeof window !== 'undefined' ? window.innerHeight : 700) - 96
          )
        : typeof window !== 'undefined'
          ? Math.max(160, window.innerHeight - 160)
          : 440;

    return (
      <button
        type="button"
        onClick={handleUndock}
        style={{ top: tabTop }}
        aria-label="إظهار مساعد العملاء"
        title="اضغط لإظهار مساعد العملاء الذكي"
        className={`fixed z-40 ${
          isRight
            ? 'right-0 rounded-l-2xl border-r-0 pl-1.5 pr-1'
            : 'left-0 rounded-r-2xl border-l-0 pr-1.5 pl-1'
        } py-2.5 bg-slate-900/95 hover:bg-slate-900 text-white border border-white/15 shadow-lg backdrop-blur-md flex flex-col items-center gap-1 transition-all duration-200 hover:px-2.5`}
      >
        {isRight ? (
          <ChevronLeft className="w-3.5 h-3.5 text-cyan-300" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-cyan-300" />
        )}
        <RobotMascot size={24} />
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
      </button>
    );
  }

  // Smart viewport-aware positioning for the chat dialog relative to the dragged robot
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const panelWidth = Math.min(356, vw - 24);
  const panelMaxHeight = Math.min(470, vh - 108);
  const preferredLeft =
    anchorPos.x + btnSize.w / 2 > vw / 2
      ? anchorPos.x + btnSize.w - panelWidth
      : anchorPos.x;
  const clampedPanelLeft = Math.min(Math.max(12, preferredLeft), Math.max(12, vw - panelWidth - 12));
  const openAbove = anchorPos.y > vh * 0.45;
  const panelStyle: React.CSSProperties = openAbove
    ? {
        left: clampedPanelLeft,
        bottom: Math.max(12, vh - anchorPos.y + 10),
        width: panelWidth,
        maxHeight: Math.min(panelMaxHeight, Math.max(280, anchorPos.y - 24)),
      }
    : {
        left: clampedPanelLeft,
        top: Math.max(12, anchorPos.y + btnSize.h + 10),
        width: panelWidth,
        maxHeight: Math.min(panelMaxHeight, Math.max(280, vh - (anchorPos.y + btnSize.h) - 24)),
      };

  const sideToHide = anchorPos.x + btnSize.w / 2 > vw / 2 ? 'right' : 'left';

  return (
    <div dir="rtl">
      {/* Modern Glassmorphic Chat Panel */}
      {open && (
        <div
          role="dialog"
          aria-label="مساعد سريع ماركت"
          style={panelStyle}
          className="animate-bot-panel-in fixed z-40 flex flex-col overflow-hidden rounded-3xl bg-white/95 dark:bg-[#131D31]/95 backdrop-blur-xl border border-slate-200/90 dark:border-[#24324D] shadow-[0_24px_64px_-12px_rgba(15,23,42,0.38),0_0_0_1px_rgba(255,255,255,0.6)_inset] dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.65)]"
        >
          {/* Futuristic Header */}
          <div className="relative bg-gradient-to-l from-slate-950 via-slate-900 to-slate-800 dark:from-[#0B1220] dark:via-[#111A2E] dark:to-[#19253D] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0 overflow-hidden border-b border-transparent dark:border-[#24324D]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-8 -left-8 w-28 h-28 rounded-full bg-orange-500/20 blur-2xl"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 right-6 w-24 h-24 rounded-full bg-cyan-400/20 blur-2xl"
            />
            <div className="relative flex items-center gap-2.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-slate-800/80 ring-1 ring-white/15 flex items-center justify-center shrink-0">
                <RobotMascot size={38} excited />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold truncate font-display">
                    مساعد {storeSettings.storeName}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] shrink-0" />
                </div>
                <div className="text-[11px] text-slate-300 truncate inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-orange-400 shrink-0" />
                  <span>اسأل عن أي حاجة</span>
                </div>
              </div>
            </div>
            <div className="relative flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleCompact}
                aria-label={compact ? 'توسيع أيقونة المساعد' : 'تصغير أيقونة المساعد لمربع'}
                title={compact ? 'توسيع لمستطيل' : 'تصغير لمربع'}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
              >
                {compact ? (
                  <Maximize2 className="w-3.5 h-3.5" />
                ) : (
                  <Minimize2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleDockToSide()}
                aria-label="إخفاء المساعد في الجنب"
                title="إخفاء في الجنب"
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
              >
                {sideToHide === 'right' ? (
                  <PanelRightClose className="w-3.5 h-3.5" />
                ) : (
                  <PanelLeftClose className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق المساعد"
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-gradient-to-b from-slate-50 to-white dark:from-[#0B1220] dark:to-[#101829]">
            {messages.length === 0 && !lookupOpen && (
              <div className="flex flex-col items-center justify-center text-center pt-5 pb-3 px-2 space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-slate-900/5 dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] flex items-center justify-center">
                  <RobotMascot size={42} excited />
                </div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100 font-display">
                  أقدر أساعدك في إيه؟
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  اكتب سؤالك أو اختار من الأسئلة بالأسفل
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex items-end gap-2 ${
                  m.sender === 'user' ? 'justify-start' : 'justify-end'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-gradient-to-br from-orange-500 to-orange-600 text-white rounded-br-sm shadow-sm shadow-orange-600/20'
                      : 'bg-white dark:bg-[#19253D] border border-slate-200/90 dark:border-[#24324D] text-slate-800 dark:text-slate-100 rounded-bl-sm shadow-sm'
                  }`}
                >
                  <p className="whitespace-pre-line">{m.text}</p>
                  {m.catalogItems && m.catalogItems.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[#24324D] space-y-1.5">
                      {m.catalogItems.map((item) => (
                        <a
                          key={item.productId}
                          href={`#/shop/${item.shopId}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-slate-50 dark:bg-[#0F1729] hover:border-orange-400 dark:hover:border-orange-500/50 px-2.5 py-2 transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-base shrink-0">{item.icon}</span>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-slate-900 dark:text-slate-100 truncate">
                                {item.name}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                {item.shopName}
                                {!item.shopOpen ? ' · مغلق الآن' : !item.available ? ' · نفذ' : ''}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10.5px] font-extrabold text-orange-700 dark:text-orange-400 shrink-0 tabular-nums">
                            {item.priceLabel}
                          </span>
                        </a>
                      ))}
                    </div>
                  )}
                  {m.quickLinks && m.quickLinks.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[#24324D] flex flex-wrap gap-1.5">
                      {m.quickLinks.map((lnk) => (
                        <a
                          key={lnk.href + lnk.label}
                          href={lnk.href}
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-500/30 text-[10.5px] font-bold text-orange-800 dark:text-orange-300 hover:bg-orange-100 dark:hover:bg-orange-500/25 transition-colors"
                        >
                          {lnk.label}
                        </a>
                      ))}
                    </div>
                  )}
                  {m.orderId && (() => {
                    const found = db.orders.find((o) => o.id === m.orderId);
                    return found ? renderOrderStatusCard(found) : null;
                  })()}
                  {m.escalate && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-[#24324D] flex flex-col gap-1.5">
                      {storeSettings.supportPhone && (
                        <a
                          href={`tel:${storeSettings.supportPhone}`}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold tabular-nums transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال بالدعم: {storeSettings.supportPhone}</span>
                        </a>
                      )}
                      {session.uid && (
                        <a
                          href="#/support"
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 text-white text-[11px] font-bold transition-colors"
                        >
                          <Headphones className="w-3.5 h-3.5" />
                          <span>فتح الشكاوى والدعم الفني</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
                {m.sender === 'bot' && (
                  <div className="w-7 h-7 rounded-xl bg-slate-900/5 dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] flex items-center justify-center shrink-0">
                    <RobotMascot size={24} />
                  </div>
                )}
              </div>
            ))}

            {/* Inline Smart Order Lookup Form */}
            {lookupOpen && (
              <form
                onSubmit={handleLookupSubmit}
                className="rounded-2xl bg-white dark:bg-[#19253D] border border-orange-200 dark:border-orange-500/35 shadow-sm p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    <PackageSearch className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                    <span>استعلام عن مكان طلبك</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLookupOpen(false);
                      setLookupError('');
                    }}
                    aria-label="إغلاق نموذج الاستعلام"
                    className="w-6 h-6 rounded-lg hover:bg-slate-100 dark:hover:bg-[#24324D] text-slate-500 dark:text-slate-300 flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="flex items-center justify-between text-[11px] font-bold text-slate-800 dark:text-slate-200">
                    <span>رقم الفاتورة *</span>
                    <span className="text-[10px] font-bold text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/15 px-1.5 py-0.5 rounded">
                      الأهم / مطلوب
                    </span>
                  </label>
                  <input
                    type="text"
                    value={lookupOrderNo}
                    onChange={(e) => setLookupOrderNo(e.target.value)}
                    placeholder="مثال: SM-123456"
                    dir="ltr"
                    className="w-full rounded-xl border border-orange-300 dark:border-orange-500/40 bg-orange-50/30 dark:bg-[#0F1729] px-3 py-2 text-xs font-bold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#131D31] focus:border-orange-500 focus:outline-none tabular-nums"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300">
                      الاسم (للتأكيد)
                    </label>
                    <input
                      type="text"
                      value={lookupName}
                      onChange={(e) => setLookupName(e.target.value)}
                      placeholder="اسم العميل"
                      className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-slate-50 dark:bg-[#0F1729] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-2.5 py-1.5 text-[11px] focus:bg-white dark:focus:bg-[#131D31] focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300">
                      رقم التليفون
                    </label>
                    <input
                      type="tel"
                      value={lookupPhone}
                      onChange={(e) => setLookupPhone(e.target.value)}
                      placeholder="01xxxxxxxxx"
                      dir="ltr"
                      className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-slate-50 dark:bg-[#0F1729] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-2.5 py-1.5 text-[11px] focus:bg-white dark:focus:bg-[#131D31] focus:border-orange-500 focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                {lookupError && (
                  <p className="text-[11px] font-bold text-red-600 dark:text-red-400">{lookupError}</p>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-l from-orange-600 to-orange-500 hover:from-orange-700 hover:to-orange-600 text-white text-xs font-bold py-2 transition-colors"
                >
                  <PackageSearch className="w-3.5 h-3.5" />
                  <span>اعرف طلبي وصل فين</span>
                </button>
              </form>
            )}

            {/* Quick FAQ Suggestions */}
            <div className="pt-1.5 space-y-1.5">
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 px-1">إجراءات وأسئلة سريعة:</div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => openLookupForm()}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white shadow-sm transition-colors"
                >
                  <PackageSearch className="w-3.5 h-3.5" />
                  <span>استعلام عن طلب</span>
                </button>
                {quickItems.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => replyForQuery(q)}
                    className="text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 hover:border-orange-400 hover:bg-orange-50/50 dark:hover:bg-orange-500/15 hover:text-orange-700 dark:hover:text-orange-300 transition-all text-right"
                  >
                    {q}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={triggerEscalation}
                  className="text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/25 transition-colors"
                >
                  رقم الدعم الفني
                </button>
              </div>
            </div>
            <div ref={endRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              replyForQuery(input);
            }}
            className="p-2.5 bg-white dark:bg-[#131D31] border-t border-slate-200/80 dark:border-[#24324D] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="اكتب سؤالك..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-slate-50 dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-xs focus:bg-white dark:focus:bg-[#0F1729] focus:border-orange-500 focus:outline-none transition-colors"
            />
            <button
              type="submit"
              aria-label="إرسال"
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 active:scale-95 text-white flex items-center justify-center shrink-0 shadow-sm shadow-orange-600/30 transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Draggable Container with Micro-Controls + Compact Square / Expanded Pill Launcher */}
      <div
        ref={containerRef}
        className={`fixed top-0 left-0 flex flex-col items-center gap-1 ${
          isDragging ? 'z-50' : 'z-40'
        }`}
      >
        {/* Micro-controls: toggle square/rectangle & hide to edge */}
        {!open && (
          <div
            className={`flex items-center gap-1 transition-opacity duration-200 ${
              isDragging ? 'opacity-0 pointer-events-none' : 'opacity-90 hover:opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={handleToggleCompact}
              aria-label={compact ? 'توسيع زر المساعد' : 'تصغير المساعد لمربع صغير'}
              title={compact ? 'توسيع لمستطيل' : 'تصغير لمربع صغير'}
              className="w-5 h-5 rounded-full bg-white/95 dark:bg-[#19253D] border border-slate-300 dark:border-[#2A3A58] text-slate-700 dark:text-slate-200 hover:bg-cyan-50 dark:hover:bg-cyan-500/20 hover:text-cyan-700 dark:hover:text-cyan-300 hover:border-cyan-300 shadow-sm flex items-center justify-center transition-colors"
            >
              {compact ? (
                <Maximize2 className="w-2.5 h-2.5" />
              ) : (
                <Minimize2 className="w-2.5 h-2.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleDockToSide()}
              aria-label="إخفاء المساعد في الجنب"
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
        )}

        {/* Main Draggable & Animated Robot Trigger */}
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onClick={handleLauncherClick}
          aria-label={open ? 'إغلاق مساعد العملاء' : 'فتح مساعد العملاء (اسحب لتحريكه)'}
          title="اضغط للتحدث مع المساعد أو اسحبه لأي مكان (أو للجنب لإخفائه)"
          className="group touch-none select-none cursor-grab active:cursor-grabbing rounded-2xl focus:outline-none"
        >
          <span
            className={`relative block transition-shadow duration-200 ${
              isDragging ? '' : 'animate-bot-float'
            }`}
            style={{
              transform: isDragging ? `scale(1.07) rotate(${dragTilt}deg)` : undefined,
              transition: isDragging
                ? 'transform 60ms linear'
                : 'transform 220ms cubic-bezier(0.22,1,0.36,1)',
            }}
          >
            {/* Glowing ambient aura */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-1 rounded-[20px] blur-md transition-opacity duration-300 ${
                isDragging || open
                  ? 'bg-gradient-to-r from-orange-500/45 via-amber-400/35 to-cyan-400/40 opacity-95'
                  : 'animate-bot-aura bg-gradient-to-r from-cyan-400/35 via-orange-500/25 to-slate-900/20'
              }`}
            />

            {compact ? (
              /* COMPACT SMALL SQUARE MODE */
              <span
                className={`relative w-[54px] h-[54px] rounded-2xl backdrop-blur-xl border flex items-center justify-center transition-all duration-200 ${
                  isDragging
                    ? dockPreview
                      ? 'bg-orange-600 text-white border-amber-300 ring-2 ring-amber-300/60 shadow-[0_20px_42px_-8px_rgba(234,88,12,0.65)]'
                      : 'bg-slate-950 text-white border-orange-400/80 ring-2 ring-orange-400/40 shadow-[0_22px_50px_-8px_rgba(234,88,12,0.55)]'
                    : open
                      ? 'bg-slate-950 text-white border-cyan-400/70 shadow-[0_18px_40px_-8px_rgba(6,182,212,0.45)]'
                      : 'bg-slate-900/95 text-white border-white/15 hover:border-cyan-400/50 shadow-[0_12px_28px_-8px_rgba(15,23,42,0.6),0_4px_12px_-2px_rgba(6,182,212,0.28)]'
                }`}
              >
                <RobotMascot size={42} excited={open || isDragging} />
                <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-300 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400 ring-2 ring-slate-900" />
                </span>
              </span>
            ) : (
              /* EXPANDED RECTANGLE MODE */
              <span
                className={`relative overflow-hidden flex items-center gap-2 pl-2.5 pr-2 py-1.5 rounded-2xl backdrop-blur-xl border transition-all duration-200 ${
                  isDragging
                    ? dockPreview
                      ? 'bg-orange-600 text-white border-amber-300 ring-2 ring-amber-300/60 shadow-[0_20px_42px_-8px_rgba(234,88,12,0.65)]'
                      : 'bg-slate-950 text-white border-orange-400/80 ring-2 ring-orange-400/40 shadow-[0_22px_50px_-8px_rgba(234,88,12,0.55)]'
                    : open
                      ? 'bg-slate-950 text-white border-cyan-400/60 shadow-[0_18px_40px_-8px_rgba(6,182,212,0.45)]'
                      : 'bg-slate-900/95 text-white border-white/15 hover:border-cyan-400/50 shadow-[0_14px_34px_-8px_rgba(15,23,42,0.6),0_4px_14px_-2px_rgba(6,182,212,0.28)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700"
                />

                <span className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-slate-800 to-slate-950 ring-1 ring-white/15 flex items-center justify-center shrink-0">
                  <RobotMascot size={36} excited={open || isDragging} />
                  <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-300 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400 ring-2 ring-slate-900" />
                  </span>
                </span>

                <span className="relative text-right leading-tight">
                  <span className="block text-xs font-extrabold text-white font-display tracking-tight">
                    {open ? 'إغلاق المساعد' : 'مساعد العملاء'}
                  </span>
                  <span className="block text-[10px] font-bold text-cyan-300 mt-0.5">
                    {isDragging ? 'حرّكني براحتك' : open ? 'متاح الآن' : 'اسحب أو اضغط'}
                  </span>
                </span>

                <GripVertical
                  className="relative w-3.5 h-3.5 text-slate-400/80 shrink-0"
                  aria-hidden="true"
                />
              </span>
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
