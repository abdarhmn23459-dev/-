import type { Order } from '../types/market';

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

export function exportOrdersToCsv(orders: Order[]): void {
  const header = [
    'رقم الطلب',
    'العميل',
    'الهاتف',
    'العنوان',
    'المندوب',
    'المنتجات',
    'الخصم',
    'التوصيل',
    'الإجمالي',
    'الحالة',
    'الملاحظات',
    'التاريخ',
  ];
  const lines = [header.join(',')];
  for (const o of orders) {
    const itemsText = o.items
      .map((i) => {
        const opts = [i.sizeLabel, ...(i.extraLabels || [])].filter(Boolean).join('+');
        return `${i.name}${opts ? ` (${opts})` : ''} x${i.qty}`;
      })
      .join(' | ');
    lines.push(
      [
        o.no,
        o.customer,
        o.phone,
        o.address.replace(/[\r\n,]+/g, ' '),
        o.courierName,
        itemsText.replace(/[\r\n,]+/g, ' '),
        o.discount || 0,
        o.delivery || 0,
        o.total,
        STATUS_LABELS[o.status] ?? 'غير معروف',
        (o.orderNote || '').replace(/[\r\n,]+/g, ' '),
        fmtDate(o.createdAt),
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
  }

  const blob = new Blob(['\uFEFF' + lines.join('\n')], {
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

export function exportCustomersToCsv(
  customers: Array<{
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
  }>
): void {
  const header = [
    'اسم العميل',
    'نوع الحساب',
    'رقم الهاتف',
    'البريد الإلكتروني',
    'العناوين المحفوظة',
    'عدد الطلبات',
    'الطلبات المكتملة',
    'إجمالي المشتريات',
    'طرق الدفع المستخدمة',
    'ملاحظات الطلبات',
    'التقييمات والتعليقات',
    'آخر طلب',
    'تاريخ التسجيل',
  ];
  const lines = [header.join(',')];
  for (const c of customers) {
    const addrText = c.addresses.map((a) => `${a.label}: ${a.address}`).join(' | ') || '—';
    const payText = (c.paymentMethods || []).join(' | ') || '—';
    const notesText = (c.orderNotes || []).join(' | ') || '—';
    const revText = (c.reviewsSummary || []).join(' | ') || '—';
    lines.push(
      [
        c.name,
        c.roleLabel || 'عميل',
        c.phone || '—',
        c.email || '—',
        addrText.replace(/[\r\n,]+/g, ' '),
        c.ordersCount,
        c.deliveredCount ?? 0,
        c.totalSpent ?? 0,
        payText.replace(/[\r\n,]+/g, ' '),
        notesText.replace(/[\r\n,]+/g, ' '),
        revText.replace(/[\r\n,]+/g, ' '),
        c.lastOrderAt ? fmtDate(c.lastOrderAt) : '—',
        fmtDate(c.createdAt),
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
  }

  const blob = new Blob(['\uFEFF' + lines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sari3-customers-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
