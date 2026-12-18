import type { GeoPoint, Order } from '../types/market';
import { fmtCurrency, normDigits, STATUS_LABELS } from './format';

/** Normalize an Egyptian mobile number to international WhatsApp format (e.g. 201012345678). */
export function toWhatsAppNumber(rawPhone: string | null | undefined): string {
  const digits = normDigits(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00201') && digits.length === 14) return digits.slice(2);
  if (digits.startsWith('201') && digits.length === 12) return digits;
  if (/^01[0125]\d{8}$/.test(digits)) return `2${digits}`;
  if (/^1[0125]\d{8}$/.test(digits)) return `20${digits}`;
  return digits;
}

/** Pick the best WhatsApp-capable number for an order (alternate WhatsApp if set, else ordering phone if enabled). */
export function getOrderWhatsAppPhone(order: Pick<Order, 'phone' | 'phoneHasWhatsApp' | 'whatsappPhone'>): string {
  if (order.phoneHasWhatsApp === false) {
    return order.whatsappPhone || '';
  }
  return order.phone || '';
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const waNum = toWhatsAppNumber(phone);
  if (!waNum) return '';
  return `https://wa.me/${waNum}?text=${encodeURIComponent(message)}`;
}

export function buildMapPinUrl(loc: GeoPoint): string {
  return `https://www.google.com/maps?q=${loc.lat.toFixed(6)},${loc.lng.toFixed(6)}`;
}

export function buildDirectionsUrl(dest: GeoPoint, origin?: GeoPoint | null): string {
  const base = `https://www.google.com/maps/dir/?api=1&destination=${dest.lat.toFixed(6)},${dest.lng.toFixed(6)}`;
  if (origin) {
    return `${base}&origin=${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`;
  }
  return base;
}

export function buildOrderPlacedWhatsAppMessage(order: Order, storeName: string): string {
  const lines = [
    `✅ تم تأكيد طلبك من *${storeName}*`,
    `🧾 رقم الفاتورة: *${order.no}*`,
    `👤 الاسم: ${order.customer}`,
    `📞 رقم التواصل: ${order.phone}${order.phoneHasWhatsApp === false ? ' (اتصال فقط)' : ' (واتساب)'}`,
    `📍 العنوان: ${order.address}`,
  ];

  if (order.customerLocation) {
    lines.push(`🗺️ موقع التوصيل (GPS): ${buildMapPinUrl(order.customerLocation)}`);
  }

  lines.push('', '🛍️ *الأصناف:*');
  for (const item of order.items) {
    const opts = [item.sizeLabel, ...(item.extraLabels || [])].filter(Boolean).join(' + ');
    lines.push(
      `• ${item.name}${opts ? ` (${opts})` : ''} × ${item.qty} = ${fmtCurrency(item.unitPrice * item.qty)}`
    );
  }

  const payLabel =
    order.paymentMethod === 'vodafone_cash'
      ? 'فودافون كاش'
      : order.paymentMethod === 'instapay'
        ? 'إنستاباي'
        : 'الدفع نقداً عند الاستلام';

  lines.push(
    '',
    `💰 الإجمالي: *${fmtCurrency(order.total)}* (${payLabel})`,
    `🛵 المندوب: ${order.courierName}`,
    `📌 الحالة الحالية: ${STATUS_LABELS[order.status] ?? 'تم استلام الطلب'}`
  );

  if (order.orderNote) {
    lines.push(`📝 ملاحظة: ${order.orderNote}`);
  }

  lines.push('', 'يمكنك متابعة حالة الطلب وموقع المندوب لحظياً من داخل التطبيق 🤍');
  return lines.join('\n');
}

export function buildCourierArrivedWhatsAppMessage(order: Order, storeName: string): string {
  const payLine =
    order.paymentMethod && order.paymentMethod !== 'cash'
      ? `طريقة الدفع: ${order.paymentMethod === 'vodafone_cash' ? 'فودافون كاش' : 'إنستاباي'} (الإجمالي ${fmtCurrency(order.total)})`
      : `المبلغ المطلوب عند الاستلام: *${fmtCurrency(order.total)}*`;

  return [
    `🔔 أهلاً يا ${order.customer}!`,
    `مندوب *${storeName}* (${order.courierName}) *وصل أمام الباب الآن* ومعاه طلبك 🎉`,
    `🧾 رقم الفاتورة: *${order.no}*`,
    payLine,
    '',
    'من فضلك استلم طلبك الآن. لو محتاج تتواصل معايا رد على الرسالة أو اتصل بي مباشرة 🛵',
  ].join('\n');
}

/** Great-circle distance in meters between two GPS coordinates. */
export function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistanceArabic(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '';
  if (meters < 1000) {
    return `${Math.round(meters)} متر`;
  }
  return `${(meters / 1000).toFixed(1)} كم`;
}
