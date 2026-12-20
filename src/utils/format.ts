import type { Order } from '../types/market';
import {
  type CsvExportOptions,
  type CustomerExportRow,
  downloadCustomerCsv,
  downloadCustomerExcel,
  downloadOrdersExcel,
  escapeCsvCell,
  normalizePhoneText,
  UNAVAILABLE_LABEL,
} from './customerDataEngine';

export const STATUS_LABELS: Record<number, string> = {
  [-1]: 'ملغي',
  0: 'تم استلام الطلب',
  1: 'جاري التحضير من المحل',
  2: 'المندوب في الطريق',
  3: 'تم التوصيل',
};

export const VEHICLES = {
  moto: { name: 'موتوسيكل', icon: '🏍️' },
  car: { name: 'سيارة', icon: '🚗' },
  bike: { name: 'دراجة', icon: '🚲' },
} as const;

export const COURIER_STATUS_LABELS = {
  available: 'متاح',
  busy: 'مشغول',
} as const;

export const FREE_DELIVERY_FROM = 400;

export function fmtCurrency(n: number): string {
  return `${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ج.م`;
}

export function uid(prefix: string): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function normDigits(s: string | null | undefined): string {
  return String(s ?? '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export function validEgyptianPhone(p: string): boolean {
  return /^01[0125]\d{8}$/.test(p);
}

export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('ar-EG-u-nu-latn', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function fmtDateOnly(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('ar-EG-u-nu-latn', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    return '';
  }
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('ar-EG-u-nu-latn', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export async function hashSecret(secret: string): Promise<string> {
  const input = new TextEncoder().encode('sari3_v2_' + secret.trim());
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', input);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash if SubtleCrypto is unavailable
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input[i];
    h = Math.imul(h, 16777619);
  }
  return 'fnv_' + (h >>> 0).toString(16);
}

export async function compressImageFile(
  file: File,
  maxWidth = 1200,
  maxChars = 480000
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى 15 ميجابايت).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('ملف الصورة تالف أو غير مدعوم.'));
    el.src = dataUrl;
  });

  const renderAtScale = (targetMaxWidth: number) => {
    const scale = Math.min(1, targetMaxWidth / Math.max(1, img.width));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('تعذر معالجة الصورة في المتصفح.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);
    return canvas;
  };

  let curMaxWidth = maxWidth;
  let lastOut = '';
  const webpQualities = [0.92, 0.86, 0.8];
  const jpegQualities = [0.9, 0.84, 0.78, 0.72];

  // Try preserving full target resolution and high visual quality first;
  // only reduce dimensions gently if still larger than maxChars.
  for (let pass = 0; pass < 5; pass++) {
    const canvas = renderAtScale(curMaxWidth);

    const probeWebp = canvas.toDataURL('image/webp', 0.92);
    const supportsWebp = probeWebp.startsWith('data:image/webp');
    if (supportsWebp) {
      if (probeWebp.length <= maxChars) return probeWebp;
      lastOut = probeWebp;
      for (const q of webpQualities.slice(1)) {
        const candidate = canvas.toDataURL('image/webp', q);
        if (candidate.length <= maxChars) return candidate;
        lastOut = candidate;
      }
    }

    for (const q of jpegQualities) {
      const candidate = canvas.toDataURL('image/jpeg', q);
      if (candidate.length <= maxChars) return candidate;
      lastOut = candidate;
    }

    if (Math.min(img.width, curMaxWidth) <= 520) break;
    curMaxWidth = Math.max(520, Math.round(curMaxWidth * 0.82));
  }

  if (lastOut && lastOut.length <= maxChars) {
    return lastOut;
  }
  throw new Error('تعذر تجهيز الصورة ضمن الحجم المسموح مع الحفاظ على جودتها. جرّب صورة أصغر قليلاً.');
}

const DEFAULT_PAYMENT_LABELS: Record<string, string> = {
  cash: 'الدفع نقداً عند الاستلام',
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستاباي (InstaPay)',
};

export function exportOrdersToExcel(
  orders: Order[],
  paymentLabels: Record<string, string> = DEFAULT_PAYMENT_LABELS
): void {
  downloadOrdersExcel(orders, {
    statusLabels: STATUS_LABELS,
    paymentLabels,
    fmtDateOnly,
    fmtTimeOnly: fmtTime,
  });
}

export function exportOrdersToCsv(
  orders: Order[],
  paymentLabels: Record<string, string> = DEFAULT_PAYMENT_LABELS
): void {
  const header = [
    'رقم الفاتورة / الطلب',
    'اسم العميل',
    'رقم الهاتف',
    'رقم واتساب',
    'العنوان',
    'المحل / المتجر',
    'ملخص الطلبات',
    'عدد القطع',
    'المجموع الفرعي',
    'الخصم',
    'كود الكوبون',
    'رسوم التوصيل',
    'الإجمالي النهائي',
    'طريقة الدفع',
    'حالة الطلب',
    'اسم المندوب',
    'ملاحظات الطلب',
    'سبب الإلغاء',
    'تاريخ الطلب',
    'وقت الطلب',
  ];
  const protectPhone = (raw: string | undefined) => {
    const clean = normalizePhoneText(raw || '');
    if (!clean) return UNAVAILABLE_LABEL;
    return /^(\+?\d[\d\s-]*)$/.test(clean) ? `="${clean}"` : clean;
  };
  const lines = [header.map((h) => escapeCsvCell(h, ',')).join(',')];
  for (const o of orders) {
    const shops = [...new Set((o.items || []).map((i) => i.shopName?.trim()).filter(Boolean))].join(' | ');
    const itemsText = (o.items || [])
      .map((i) => {
        const opts = [i.sizeLabel, ...(i.extraLabels || [])].filter(Boolean).join('+');
        return `${i.name}${opts ? ` (${opts})` : ''} x${i.qty}`;
      })
      .join(' | ');
    const totalQty = (o.items || []).reduce((acc, i) => acc + Number(i.qty || 0), 0);
    lines.push(
      [
        o.no || UNAVAILABLE_LABEL,
        o.customer || UNAVAILABLE_LABEL,
        protectPhone(o.phone),
        protectPhone(o.whatsappPhone),
        (o.address || '').trim() || UNAVAILABLE_LABEL,
        shops || UNAVAILABLE_LABEL,
        itemsText || UNAVAILABLE_LABEL,
        totalQty,
        Number(o.subtotal || 0),
        Number(o.discount || 0),
        (o.couponCode || '').trim() || UNAVAILABLE_LABEL,
        Number(o.delivery || 0),
        Number(o.total || 0),
        paymentLabels[o.paymentMethod || 'cash'] || UNAVAILABLE_LABEL,
        STATUS_LABELS[o.status] ?? UNAVAILABLE_LABEL,
        (o.courierName || '').trim() || UNAVAILABLE_LABEL,
        (o.orderNote || '').trim() || UNAVAILABLE_LABEL,
        (o.cancelReason || '').trim() || UNAVAILABLE_LABEL,
        fmtDateOnly(o.createdAt) || UNAVAILABLE_LABEL,
        fmtTime(o.createdAt) || UNAVAILABLE_LABEL,
      ]
        .map((v) => escapeCsvCell(String(v), ','))
        .join(',')
    );
  }

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sari3-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type CustomerExportInput = Array<{
  name: string;
  phone: string;
  email: string;
  roleLabel?: string;
  addresses: Array<{ label: string; address: string }>;
  ordersCount: number;
  deliveredCount?: number;
  totalSpent?: number;
  paymentMethods?: string[];
  orderNotes?: string[];
  reviewsSummary?: string[];
  createdAt: string;
  lastOrderAt?: string;
  mostOrderedItem?: string;
}>;

function mapCustomersTo11ColRows(customers: CustomerExportInput): CustomerExportRow[] {
  return customers.map((c) => {
    const addrText = (c.addresses || [])
      .map((a) => `${a.label ? `${a.label}: ` : ''}${a.address}`.trim())
      .filter(Boolean)
      .join(' | ');
    return {
      customer_name: c.name || '',
      phone_number: c.phone || '',
      email: c.email || '',
      saved_address: addrText,
      orders_count: c.ordersCount > 0 ? String(c.ordersCount) : '',
      total_purchases:
        typeof c.totalSpent === 'number' && c.totalSpent > 0 ? String(Number(c.totalSpent.toFixed(2))) : '',
      payment_method: (c.paymentMethods || []).filter(Boolean).join(' | '),
      order_notes: (c.orderNotes || []).filter(Boolean).join(' | '),
      ratings_comments: (c.reviewsSummary || []).filter(Boolean).join(' | '),
      registration_date: c.createdAt ? fmtDate(c.createdAt) : '',
      most_ordered_item: c.mostOrderedItem || '',
    };
  });
}

export function exportCustomersToCsv(
  customers: CustomerExportInput,
  options?: CsvExportOptions
): void {
  downloadCustomerCsv(mapCustomersTo11ColRows(customers), {
    delimiter: options?.delimiter ?? ',',
    missingMode: options?.missingMode ?? 'unavailable',
    headerStyle: options?.headerStyle ?? 'ar',
    protectPhoneLeadingZero: options?.protectPhoneLeadingZero ?? true,
  });
}

export function exportCustomersToExcel(
  customers: CustomerExportInput,
  options?: Omit<CsvExportOptions, 'delimiter' | 'protectPhoneLeadingZero'>
): void {
  downloadCustomerExcel(mapCustomersTo11ColRows(customers), {
    missingMode: options?.missingMode ?? 'unavailable',
    headerStyle: options?.headerStyle ?? 'ar',
  });
}

export function buildCartLineKey(
  pid: string,
  sizeId?: string,
  extraIds: string[] = [],
  note = ''
): string {
  const sortedExtras = [...extraIds].sort().join(',');
  return `${pid}::${sizeId || ''}::${sortedExtras}::${note.trim()}`;
}
