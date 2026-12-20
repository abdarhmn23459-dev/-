import * as XLSX from 'xlsx';
import type { Order, RegisteredCustomer, Review, Shop } from '../types/market';

export type CustomerColumnKey =
  | 'customer_name'
  | 'phone_number'
  | 'email'
  | 'saved_address'
  | 'orders_count'
  | 'total_purchases'
  | 'payment_method'
  | 'order_notes'
  | 'ratings_comments'
  | 'registration_date'
  | 'most_ordered_item';

export interface CustomerColumnDef {
  key: CustomerColumnKey;
  ar: string;
  en: string;
  both: string;
}

/** Strict, exact 11-column contract in required order. */
export const CUSTOMER_COLUMNS: readonly CustomerColumnDef[] = [
  { key: 'customer_name', ar: 'اسم العميل', en: 'customer_name', both: 'customer_name | اسم العميل' },
  { key: 'phone_number', ar: 'رقم الهاتف', en: 'phone_number', both: 'phone_number | رقم الهاتف' },
  { key: 'email', ar: 'البريد الإلكتروني', en: 'email', both: 'email | البريد الإلكتروني' },
  { key: 'saved_address', ar: 'العنوان المحفوظ', en: 'saved_address', both: 'saved_address | العنوان المحفوظ' },
  { key: 'orders_count', ar: 'عدد الطلبات', en: 'orders_count', both: 'orders_count | عدد الطلبات' },
  { key: 'total_purchases', ar: 'إجمالي المشتريات', en: 'total_purchases', both: 'total_purchases | إجمالي المشتريات' },
  { key: 'payment_method', ar: 'طريقة الدفع', en: 'payment_method', both: 'payment_method | طريقة الدفع' },
  { key: 'order_notes', ar: 'ملاحظات الطلبات', en: 'order_notes', both: 'order_notes | ملاحظات الطلبات' },
  { key: 'ratings_comments', ar: 'التقييمات / التعليقات', en: 'ratings_comments', both: 'ratings_comments | التقييمات / التعليقات' },
  { key: 'registration_date', ar: 'تاريخ التسجيل', en: 'registration_date', both: 'registration_date | تاريخ التسجيل' },
  { key: 'most_ordered_item', ar: 'الأوردر الأكثر طلباً', en: 'most_ordered_item', both: 'most_ordered_item | الأوردر الأكثر طلباً' },
] as const;

export type CustomerExportRow = Record<CustomerColumnKey, string>;

export type MissingValueMode = 'unavailable' | 'empty';
export type CsvDelimiter = ',' | ';';
export type HeaderStyle = 'ar' | 'both' | 'en';

export interface CsvExportOptions {
  delimiter?: CsvDelimiter;
  missingMode?: MissingValueMode;
  headerStyle?: HeaderStyle;
  protectPhoneLeadingZero?: boolean;
}

export const UNAVAILABLE_LABEL = 'غير متوفر';

/** Strip Excel formula text wrapper like ="010..." and normalize Arabic-Indic digits if needed. */
export function normalizePhoneText(raw: string): string {
  let s = String(raw ?? '').trim();
  const excelWrapped = s.match(/^="([^"]*)"$/);
  if (excelWrapped) s = excelWrapped[1].trim();
  if (s.startsWith("'") && /^\d/.test(s.slice(1))) s = s.slice(1).trim();
  // Keep digits, leading +, spaces/dashes untouched except trimming surrounding junk
  if (!s || isPlaceholderEmpty(s)) return '';
  return s;
}

function normalizePhoneMatchKey(phone: string): string {
  const digits = toAsciiDigits(phone).replace(/\D/g, '');
  if (digits.length < 7) return '';
  // Normalize Egyptian +20 / 0020 prefixes for customer matching only (never mutate displayed value)
  if (digits.startsWith('0020') && digits.length >= 13) return `0${digits.slice(4)}`;
  if (digits.startsWith('20') && digits.length === 12) return `0${digits.slice(2)}`;
  return digits;
}

function toAsciiDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function isPlaceholderEmpty(val: string): boolean {
  const t = val.trim().toLowerCase();
  return (
    t === '' ||
    t === '-' ||
    t === '—' ||
    t === '–' ||
    t === 'n/a' ||
    t === 'na' ||
    t === 'null' ||
    t === 'none' ||
    t === 'غير متوفر' ||
    t === 'غير متاح' ||
    t === 'لا يوجد' ||
    t === 'لا توجد' ||
    t === 'لا توجد ملاحظات' ||
    t === 'لا توجد تقييمات' ||
    t === 'لم يُضف عنواناً' ||
    t === 'غير محدد'
  );
}

function cleanText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const s = String(raw).trim();
  return isPlaceholderEmpty(s) ? '' : s;
}

function parseStrictNumber(raw: string): number | null {
  const cleaned = cleanText(raw);
  if (!cleaned) return null;
  const ascii = toAsciiDigits(cleaned)
    .replace(/ج\.?م\.?|جنيه|egp|le|l\.e\.?|ر\.?س\.?|sar|\$|€|£/gi, '')
    .replace(/\s+/g, '')
    .replace(/,(?=\d{3}(?:\D|$))/g, '')
    .replace(/,/g, '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(ascii)) return null;
  const n = Number(ascii);
  return Number.isFinite(n) ? n : null;
}

function formatNumberClean(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(2)));
}

function formatIsoOrRawDate(raw: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

/** Compute the most ordered item name from a list of orders (qty-weighted). Returns '' if unavailable. */
export function computeMostOrderedItem(orders: Pick<Order, 'items' | 'status'>[]): string {
  const counts = new Map<string, number>();
  const labels = new Map<string, string>();
  for (const o of orders) {
    if (o.status === -1) continue;
    for (const item of o.items || []) {
      const label = (item.name || '').trim();
      if (!label) continue;
      const key = label.toLowerCase();
      const qty = Number(item.qty);
      const weight = Number.isFinite(qty) && qty > 0 ? qty : 1;
      counts.set(key, (counts.get(key) || 0) + weight);
      if (!labels.has(key)) labels.set(key, label);
    }
  }
  return pickTopItem(counts, labels);
}

function pickTopItem(counts: Map<string, number>, labels: Map<string, string>): string {
  let topKey = '';
  let topQty = 0;
  for (const [k, qty] of counts.entries()) {
    if (qty > topQty) {
      topQty = qty;
      topKey = k;
    }
  }
  return topKey ? labels.get(topKey) || '' : '';
}

/** Build strict 11-column rows from live app data without inventing missing values. */
export function buildLiveCustomerExportRows(
  users: RegisteredCustomer[],
  orders: Order[],
  reviews: Review[],
  shops: Shop[],
  paymentLabels: Record<string, string>
): CustomerExportRow[] {
  const shopNameMap = new Map<string, string>();
  for (const s of shops) shopNameMap.set(s.id, s.name);

  const ordersByUid = new Map<string, Order[]>();
  for (const o of orders) {
    if (!o.customerId) continue;
    const arr = ordersByUid.get(o.customerId);
    if (arr) arr.push(o);
    else ordersByUid.set(o.customerId, [o]);
  }

  const reviewsByUid = new Map<string, Review[]>();
  for (const r of reviews) {
    if (!r.customerId) continue;
    const arr = reviewsByUid.get(r.customerId);
    if (arr) arr.push(r);
    else reviewsByUid.set(r.customerId, [r]);
  }

  return users.map((u) => {
    const userOrders = ordersByUid.get(u.uid) || [];
    const userReviews = reviewsByUid.get(u.uid) || [];

    const addrText = (u.addresses || [])
      .map((a) => `${a.label ? `${a.label}: ` : ''}${a.address}`.trim())
      .filter(Boolean)
      .join(' | ');

    const nonCancelledOrders = userOrders.filter((o) => o.status !== -1);
    const totalSpent = nonCancelledOrders.reduce((acc, o) => acc + Number(o.total || 0), 0);

    const paymentMethods: string[] = [];
    const notes: string[] = [];
    for (const o of userOrders) {
      const payLabel = paymentLabels[o.paymentMethod || 'cash'] || '';
      if (payLabel && !paymentMethods.includes(payLabel)) paymentMethods.push(payLabel);
      if (o.orderNote && o.orderNote.trim()) notes.push(`${o.no}: ${o.orderNote.trim()}`);
      if (o.cancelReason && o.cancelReason.trim()) {
        notes.push(`${o.no} (سبب الإلغاء): ${o.cancelReason.trim()}`);
      }
    }

    const revText = userReviews
      .map((r) => {
        const names = (r.shopIds || [])
          .map((sid) => shopNameMap.get(sid) || '')
          .filter(Boolean)
          .join('، ');
        const prefix = names || 'تقييم';
        return `${prefix} (${r.shopRating}/5)${r.comment ? `: ${r.comment.trim()}` : ''}`;
      })
      .join(' | ');

    const mostOrdered = computeMostOrderedItem(userOrders);

    return {
      customer_name: cleanText(u.name),
      phone_number: normalizePhoneText(u.phone),
      email: cleanText(u.email),
      saved_address: cleanText(addrText),
      orders_count: userOrders.length > 0 ? String(userOrders.length) : '',
      total_purchases: nonCancelledOrders.length > 0 ? formatNumberClean(totalSpent) : '',
      payment_method: paymentMethods.join(' | '),
      order_notes: notes.join(' | '),
      ratings_comments: revText,
      registration_date: u.createdAt ? formatIsoOrRawDate(u.createdAt) : '',
      most_ordered_item: mostOrdered,
    };
  });
}

export function formatFieldValue(val: string, missingMode: MissingValueMode = 'unavailable'): string {
  const cleaned = cleanText(val);
  if (cleaned) return cleaned;
  return missingMode === 'empty' ? '' : UNAVAILABLE_LABEL;
}

function formatPhoneForCsv(val: string, protectLeadingZero: boolean): string {
  const normalized = normalizePhoneText(val);
  if (!normalized) return '';
  if (protectLeadingZero && /^(\+?\d[\d\s-]*)$/.test(normalized)) {
    return `="${normalized}"`;
  }
  return normalized;
}

export function escapeCsvCell(value: string, delimiter: CsvDelimiter = ','): string {
  const s = String(value ?? '');
  const needsQuote =
    s.includes(delimiter) ||
    s.includes('"') ||
    s.includes('\n') ||
    s.includes('\r') ||
    /^\s|\s$/.test(s);
  const escaped = s.replace(/"/g, '""');
  return needsQuote ? `"${escaped}"` : escaped;
}

export function formatCustomerRowsToCsv(
  rows: CustomerExportRow[],
  options: CsvExportOptions = {}
): string {
  const delimiter: CsvDelimiter = options.delimiter ?? ',';
  const missingMode: MissingValueMode = options.missingMode ?? 'unavailable';
  const headerStyle: HeaderStyle = options.headerStyle ?? 'ar';
  const protectPhone = options.protectPhoneLeadingZero ?? true;

  const headerLine = CUSTOMER_COLUMNS.map((col) =>
    escapeCsvCell(col[headerStyle], delimiter)
  ).join(delimiter);

  const dataLines = rows.map((row) =>
    CUSTOMER_COLUMNS.map((col) => {
      let val = row[col.key];
      if (col.key === 'phone_number') {
        const phone = formatPhoneForCsv(val, protectPhone);
        val = phone ? phone : missingMode === 'empty' ? '' : UNAVAILABLE_LABEL;
        return escapeCsvCell(val, delimiter);
      }
      return escapeCsvCell(formatFieldValue(val, missingMode), delimiter);
    }).join(delimiter)
  );

  return [headerLine, ...dataLines].join('\r\n');
}

export function downloadCustomerCsv(
  rows: CustomerExportRow[],
  options: CsvExportOptions = {},
  filenamePrefix = 'sari3-customers-11cols'
): void {
  const csv = formatCustomerRowsToCsv(rows, options);
  const blob = new Blob(['\uFEFF' + csv], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const EXCEL_MIN_COL_WIDTHS: Record<CustomerColumnKey, number> = {
  customer_name: 22,
  phone_number: 18,
  email: 28,
  saved_address: 34,
  orders_count: 14,
  total_purchases: 18,
  payment_method: 20,
  order_notes: 30,
  ratings_comments: 34,
  registration_date: 16,
  most_ordered_item: 22,
};

function createRtlWorksheet(
  headerRow: string[],
  dataMatrix: Array<Array<string | number>>,
  options: {
    textColumnIndexes?: number[];
    minColWidths?: number[];
  } = {}
): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet([headerRow, ...dataMatrix]);

  // Enforce explicit text format on phone/invoice columns so Excel never strips leading zeros
  for (const cIdx of options.textColumnIndexes || []) {
    for (let r = 1; r <= dataMatrix.length; r++) {
      const addr = XLSX.utils.encode_cell({ r, c: cIdx });
      const cell = ws[addr];
      if (cell && cell.v !== undefined && cell.v !== '') {
        cell.t = 's';
        cell.v = String(cell.v);
        cell.z = '@';
      }
    }
  }

  // Auto-fit column widths so no column crunches in Excel
  ws['!cols'] = headerRow.map((header, cIdx) => {
    const minW = options.minColWidths?.[cIdx] ?? 16;
    let maxLen = Math.max(minW, header.length + 4);
    for (const row of dataMatrix) {
      const val = String(row[cIdx] ?? '');
      const longestLine = val.split(/\r?\n/).reduce((m, line) => Math.max(m, line.length), 0);
      if (longestLine + 3 > maxLen) maxLen = longestLine + 3;
    }
    return { wch: Math.min(maxLen, 48) };
  });

  // Enable autofilter across the full table range
  if (headerRow.length > 0) {
    const lastCol = XLSX.utils.encode_col(headerRow.length - 1);
    const lastRowNum = Math.max(1, dataMatrix.length + 1);
    ws['!autofilter'] = { ref: `A1:${lastCol}${lastRowNum}` };
  }

  // Enable Right-to-Left (RTL) sheet view
  ws['!views'] = [{ rightToLeft: true }];
  return ws;
}

/**
 * Export a true native Excel (.xlsx) workbook with exactly 11 strictly separated RTL columns (A..K).
 * Phone numbers are written as explicit text cells (type 's', format '@') so Excel never strips leading zeros.
 */
export function downloadCustomerExcel(
  rows: CustomerExportRow[],
  options: Omit<CsvExportOptions, 'delimiter' | 'protectPhoneLeadingZero'> = {},
  filenamePrefix = 'sari3-customers-11cols'
): void {
  const missingMode: MissingValueMode = options.missingMode ?? 'unavailable';
  const headerStyle: HeaderStyle = options.headerStyle ?? 'ar';

  const headerRow = CUSTOMER_COLUMNS.map((col) => col[headerStyle]);
  const dataMatrix: Array<Array<string | number>> = rows.map((row) =>
    CUSTOMER_COLUMNS.map((col) => {
      if (col.key === 'phone_number') {
        const phone = normalizePhoneText(row[col.key]);
        return phone || (missingMode === 'empty' ? '' : UNAVAILABLE_LABEL);
      }
      if (col.key === 'orders_count' || col.key === 'total_purchases') {
        const cleaned = cleanText(row[col.key]);
        if (!cleaned) return missingMode === 'empty' ? '' : UNAVAILABLE_LABEL;
        const parsed = parseStrictNumber(cleaned);
        return parsed !== null ? parsed : cleaned;
      }
      return formatFieldValue(row[col.key], missingMode);
    })
  );

  const ws = createRtlWorksheet(headerRow, dataMatrix, {
    textColumnIndexes: [1], // phone_number (column B)
    minColWidths: CUSTOMER_COLUMNS.map((col) => EXCEL_MIN_COL_WIDTHS[col.key]),
  });

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, ws, 'العملاء');
  XLSX.writeFile(wb, `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export interface OrderExcelLabels {
  statusLabels: Record<number, string>;
  paymentLabels: Record<string, string>;
  fmtDateOnly: (iso: string) => string;
  fmtTimeOnly: (iso: string) => string;
}

/**
 * Export Orders as a native multi-sheet RTL Excel (.xlsx) workbook where every single field
 * (invoice number, customer name, phone, WhatsApp, address, shop, item, size, extras, qty, prices, etc.)
 * sits in its own dedicated column — never jammed together.
 */
export function downloadOrdersExcel(
  orders: Order[],
  labels: OrderExcelLabels,
  filenamePrefix = 'sari3-orders'
): void {
  // Sheet 1: One row per order/invoice, every field in its own column (20 columns A..T)
  const ordersHeader = [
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

  const ordersMatrix: Array<Array<string | number>> = orders.map((o) => {
    const shops = [...new Set((o.items || []).map((i) => i.shopName?.trim()).filter(Boolean))].join(' | ');
    const itemsSummary = (o.items || [])
      .map((i) => {
        const opts = [i.sizeLabel, ...(i.extraLabels || [])].filter(Boolean).join('+');
        return `${i.name}${opts ? ` (${opts})` : ''} x${i.qty}`;
      })
      .join(' | ');
    const totalQty = (o.items || []).reduce((acc, i) => acc + Number(i.qty || 0), 0);

    return [
      o.no || UNAVAILABLE_LABEL,
      o.customer || UNAVAILABLE_LABEL,
      normalizePhoneText(o.phone) || UNAVAILABLE_LABEL,
      normalizePhoneText(o.whatsappPhone || '') || UNAVAILABLE_LABEL,
      cleanText(o.address) || UNAVAILABLE_LABEL,
      shops || UNAVAILABLE_LABEL,
      itemsSummary || UNAVAILABLE_LABEL,
      totalQty,
      Number(o.subtotal || 0),
      Number(o.discount || 0),
      cleanText(o.couponCode) || UNAVAILABLE_LABEL,
      Number(o.delivery || 0),
      Number(o.total || 0),
      labels.paymentLabels[o.paymentMethod || 'cash'] || UNAVAILABLE_LABEL,
      labels.statusLabels[o.status] ?? UNAVAILABLE_LABEL,
      cleanText(o.courierName) || UNAVAILABLE_LABEL,
      cleanText(o.orderNote) || UNAVAILABLE_LABEL,
      cleanText(o.cancelReason) || UNAVAILABLE_LABEL,
      o.createdAt ? labels.fmtDateOnly(o.createdAt) || UNAVAILABLE_LABEL : UNAVAILABLE_LABEL,
      o.createdAt ? labels.fmtTimeOnly(o.createdAt) || UNAVAILABLE_LABEL : UNAVAILABLE_LABEL,
    ];
  });

  // Sheet 2: One row per ordered item so every item/size/extra/price sits in its own column (12 columns A..L)
  const itemsHeader = [
    'رقم الفاتورة / الطلب',
    'اسم العميل',
    'رقم الهاتف',
    'المحل / المتجر',
    'اسم الصنف',
    'الحجم',
    'الإضافات',
    'الكمية',
    'سعر الوحدة',
    'إجمالي الصنف',
    'ملاحظة الصنف',
    'تاريخ الطلب',
  ];

  const itemsMatrix: Array<Array<string | number>> = [];
  for (const o of orders) {
    const dateStr = o.createdAt ? labels.fmtDateOnly(o.createdAt) || UNAVAILABLE_LABEL : UNAVAILABLE_LABEL;
    for (const item of o.items || []) {
      const qty = Number(item.qty || 0);
      const unitPrice = Number(item.unitPrice || 0);
      itemsMatrix.push([
        o.no || UNAVAILABLE_LABEL,
        o.customer || UNAVAILABLE_LABEL,
        normalizePhoneText(o.phone) || UNAVAILABLE_LABEL,
        cleanText(item.shopName) || UNAVAILABLE_LABEL,
        cleanText(item.name) || UNAVAILABLE_LABEL,
        cleanText(item.sizeLabel) || UNAVAILABLE_LABEL,
        (item.extraLabels || []).filter(Boolean).join(' + ') || UNAVAILABLE_LABEL,
        qty,
        unitPrice,
        Number((unitPrice * qty).toFixed(2)),
        cleanText(item.note) || UNAVAILABLE_LABEL,
        dateStr,
      ]);
    }
  }

  const wsOrders = createRtlWorksheet(ordersHeader, ordersMatrix, {
    textColumnIndexes: [0, 2, 3], // invoice no, phone, whatsapp phone
    minColWidths: [18, 22, 16, 16, 32, 20, 34, 12, 15, 12, 14, 14, 16, 20, 20, 18, 26, 22, 14, 12],
  });

  const wsItems = createRtlWorksheet(itemsHeader, itemsMatrix, {
    textColumnIndexes: [0, 2], // invoice no, phone
    minColWidths: [18, 22, 16, 20, 24, 14, 24, 10, 13, 14, 26, 14],
  });

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, wsOrders, 'الطلبات');
  XLSX.utils.book_append_sheet(wb, wsItems, 'تفاصيل الأصناف');
  XLSX.writeFile(wb, `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function escapeMarkdownCell(value: string): string {
  return String(value ?? '')
    .replace(/\r?\n+/g, ' / ')
    .replace(/\|/g, '\\|')
    .trim();
}

/** Pure 11-column Markdown table with zero preamble or trailing text. */
export function formatCustomerRowsToMarkdown(
  rows: CustomerExportRow[],
  headerStyle: HeaderStyle = 'both',
  missingMode: MissingValueMode = 'unavailable'
): string {
  const headers = CUSTOMER_COLUMNS.map((col) => escapeMarkdownCell(col[headerStyle]));
  const separator = CUSTOMER_COLUMNS.map(() => '---');
  const body = rows.map((row) =>
    CUSTOMER_COLUMNS.map((col) => {
      const val = col.key === 'phone_number' ? normalizePhoneText(row[col.key]) : row[col.key];
      return escapeMarkdownCell(formatFieldValue(val, missingMode));
    })
  );
  return [
    `| ${headers.join(' | ')} |`,
    `| ${separator.join(' | ')} |`,
    ...body.map((cells) => `| ${cells.join(' | ')} |`),
  ].join('\n');
}

/* -------------------------------------------------------------------------- */
/* Parsing & Organizing Engine (Excel / CSV / TSV / Raw Pasted Text)          */
/* -------------------------------------------------------------------------- */

const HEADER_ALIASES: Record<CustomerColumnKey, string[]> = {
  customer_name: [
    'customer_name',
    'customer name',
    'full name',
    'fullname',
    'name',
    'client',
    'client name',
    'customer',
    'اسم العميل',
    'الاسم الكامل',
    'الاسم',
    'اسم الزبون',
    'العميل',
    'اسم المستخدم',
  ],
  phone_number: [
    'phone_number',
    'phone number',
    'phone',
    'mobile',
    'tel',
    'telephone',
    'whatsapp',
    'contact',
    'رقم الهاتف',
    'الهاتف',
    'رقم التليفون',
    'التليفون',
    'رقم الموبايل',
    'الموبايل',
    'رقم الجوال',
    'الجوال',
    'واتساب',
    'الرقم',
    'تليفون',
    'موبايل',
  ],
  email: [
    'email',
    'e-mail',
    'mail',
    'email address',
    'البريد الإلكتروني',
    'البريد الالكتروني',
    'الايميل',
    'الإيميل',
    'البريد',
    'بريد الكتروني',
    'ايميل',
  ],
  saved_address: [
    'saved_address',
    'saved address',
    'address',
    'addresses',
    'delivery address',
    'location',
    'street',
    'العنوان المحفوظ',
    'العناوين المحفوظة',
    'العنوان',
    'العناوين',
    'عنوان التوصيل',
    'الموقع',
    'اللوكيشن',
    'السكن',
  ],
  orders_count: [
    'orders_count',
    'orders count',
    'order count',
    'total orders',
    'orders',
    'qty',
    'quantity',
    'count',
    'عدد الطلبات',
    'الطلبات',
    'اجمالي الطلبات',
    'إجمالي الطلبات',
    'عدد الأوردرات',
    'عدد الاوردرات',
    'الأوردرات',
  ],
  total_purchases: [
    'total_purchases',
    'total purchases',
    'total spent',
    'total_spent',
    'total',
    'amount',
    'spent',
    'spend',
    'price',
    'revenue',
    'value',
    'sales',
    'إجمالي المشتريات',
    'اجمالي المشتريات',
    'المشتريات',
    'إجمالي الإنفاق',
    'اجمالي الانفاق',
    'الإجمالي',
    'الاجمالي',
    'المبلغ',
    'السعر',
    'قيمة الطلب',
    'القيمة',
    'المدفوع',
  ],
  payment_method: [
    'payment_method',
    'payment method',
    'payment',
    'payment methods',
    'pay method',
    'طريقة الدفع',
    'طرق الدفع',
    'طرق الدفع المستخدمة',
    'الدفع',
    'وسيلة الدفع',
    'نوع الدفع',
  ],
  order_notes: [
    'order_notes',
    'order notes',
    'order note',
    'notes',
    'note',
    'instructions',
    'special instructions',
    'ملاحظات الطلبات',
    'ملاحظات الطلب',
    'ملاحظات',
    'ملاحظة',
    'الملاحظات',
    'تعليمات',
    'تعليمات التوصيل',
  ],
  ratings_comments: [
    'ratings_comments',
    'ratings / comments',
    'rating',
    'ratings',
    'review',
    'reviews',
    'comment',
    'comments',
    'feedback',
    'التقييمات / التعليقات',
    'التقييمات والتعليقات',
    'التقييمات',
    'التقييم',
    'التعليقات',
    'التعليق',
    'رأي العميل',
    'ملاحظات التقييم',
    'شكاوى',
  ],
  registration_date: [
    'registration_date',
    'registration date',
    'register date',
    'registered',
    'created at',
    'created_at',
    'join date',
    'signup date',
    'date',
    'تاريخ التسجيل',
    'تاريخ الإنشاء',
    'تاريخ الانضمام',
    'التاريخ',
    'تاريخ الطلب',
    'مسجل في',
  ],
  most_ordered_item: [
    'most_ordered_item',
    'most ordered item',
    'most ordered',
    'favorite item',
    'favourite item',
    'top item',
    'item',
    'items',
    'product',
    'products',
    'order item',
    'order items',
    'الأوردر الأكثر طلباً',
    'الاوردر الاكثر طلبا',
    'الأكثر طلباً',
    'الاكثر طلبا',
    'الصنف الأكثر طلباً',
    'الصنف',
    'المنتج',
    'المنتجات',
    'الطلب',
    'الأوردر',
    'الاوردر',
    'محتوى الطلب',
  ],
};

function normalizeHeaderToken(raw: string): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[|•:/\\()[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchHeaderToColumn(header: string): CustomerColumnKey | null {
  const norm = normalizeHeaderToken(header);
  if (!norm) return null;

  // Handle combined header format like "customer_name | اسم العميل"
  const rawParts = header
    .split('|')
    .map((p) => normalizeHeaderToken(p))
    .filter(Boolean);
  const candidates = [norm, ...rawParts];

  for (const col of CUSTOMER_COLUMNS) {
    const aliases = HEADER_ALIASES[col.key].map(normalizeHeaderToken);
    for (const cand of candidates) {
      if (aliases.includes(cand)) return col.key;
    }
  }
  // Soft contains fallback (only for unambiguous multi-char tokens)
  for (const col of CUSTOMER_COLUMNS) {
    const aliases = HEADER_ALIASES[col.key].map(normalizeHeaderToken);
    for (const cand of candidates) {
      if (cand.length < 3) continue;
      if (aliases.some((a) => a.length >= 4 && (cand.includes(a) || a.includes(cand)))) {
        return col.key;
      }
    }
  }
  return null;
}

/** Parse CSV/TSV text with RFC-4180 quote and multiline support. */
function parseDelimitedText(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function detectDelimiter(sample: string): string {
  const lines = sample.split(/\r?\n/).filter((l) => l.trim()).slice(0, 5);
  const candidates = ['\t', ';', ','];
  let best = ',';
  let bestScore = -1;
  for (const d of candidates) {
    const counts = lines.map((l) => l.split(d).length - 1);
    const total = counts.reduce((a, b) => a + b, 0);
    if (total === 0) continue;
    const consistent = counts.every((c) => c === counts[0]);
    const score = total * (consistent ? 2 : 1);
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

interface RawParsedRow {
  values: Partial<Record<CustomerColumnKey, string>>;
  isOrderRowHint: boolean;
}

interface AggregatedCustomer {
  row: CustomerExportRow;
  rowCount: number;
  hasExplicitOrdersCount: boolean;
  explicitOrdersSum: number;
  hasOrderLikeRows: boolean;
  hasTotalAmount: boolean;
  totalSum: number;
  rawTotals: string[];
  payments: Set<string>;
  notes: Set<string>;
  reviews: Set<string>;
  addresses: Set<string>;
  itemCounts: Map<string, number>;
  itemLabels: Map<string, string>;
}

function addUnique(set: Set<string>, val: string) {
  const cleaned = cleanText(val);
  if (!cleaned) return;
  for (const part of cleaned.split(/\s*\|\s*/)) {
    const p = part.trim();
    if (p && !isPlaceholderEmpty(p)) set.add(p);
  }
}

function recordItemFrequency(agg: AggregatedCustomer, rawItems: string) {
  const cleaned = cleanText(rawItems);
  if (!cleaned) return;
  // Support items like "بيتزا x2 | كريب" or "برجر (2)" or "شاورما، بيبسي"
  const parts = cleaned
    .split(/\s*(?:\||،|,|;|\n)\s*/)
    .map((p) => p.trim())
    .filter((p) => p && !isPlaceholderEmpty(p));

  for (const part of parts) {
    let name = part;
    let qty = 1;
    const qtyMatchEnd = part.match(/^(.*?)\s*[x×*]\s*(\d+(?:\.\d+)?)$/i);
    const qtyMatchStart = part.match(/^(\d+(?:\.\d+)?)\s*[x×*]\s*(.+)$/i);
    const qtyMatchParen = part.match(/^(.*?)\s*\(\s*(\d+)\s*\)$/);

    if (qtyMatchEnd && qtyMatchEnd[1].trim()) {
      name = qtyMatchEnd[1].trim();
      qty = Number(qtyMatchEnd[2]) || 1;
    } else if (qtyMatchStart && qtyMatchStart[2].trim()) {
      qty = Number(qtyMatchStart[1]) || 1;
      name = qtyMatchStart[2].trim();
    } else if (qtyMatchParen && qtyMatchParen[1].trim()) {
      name = qtyMatchParen[1].trim();
      qty = Number(qtyMatchParen[2]) || 1;
    }

    const key = name.toLowerCase();
    agg.itemCounts.set(key, (agg.itemCounts.get(key) || 0) + qty);
    if (!agg.itemLabels.has(key)) agg.itemLabels.set(key, name);
  }
}

function aggregateParsedRows(rawRows: RawParsedRow[]): {
  rows: CustomerExportRow[];
  mergedDuplicates: number;
} {
  const groups: AggregatedCustomer[] = [];
  const phoneIndex = new Map<string, AggregatedCustomer>();
  const emailIndex = new Map<string, AggregatedCustomer>();
  const nameIndex = new Map<string, AggregatedCustomer>();
  let mergedDuplicates = 0;

  for (const parsed of rawRows) {
    const v = parsed.values;
    const name = cleanText(v.customer_name);
    const phone = normalizePhoneText(v.phone_number || '');
    const email = cleanText(v.email);
    const phoneKey = normalizePhoneMatchKey(phone);
    const emailKey = email.toLowerCase();
    const nameKey = name.toLowerCase();

    // Skip rows with zero meaningful content
    const hasAnyValue = CUSTOMER_COLUMNS.some((c) => cleanText(v[c.key] || ''));
    if (!hasAnyValue) continue;

    let agg: AggregatedCustomer | undefined;
    if (phoneKey) agg = phoneIndex.get(phoneKey);
    if (!agg && emailKey) agg = emailIndex.get(emailKey);
    if (!agg && nameKey && !phoneKey && !emailKey) agg = nameIndex.get(nameKey);

    if (!agg) {
      agg = {
        row: {
          customer_name: name,
          phone_number: phone,
          email,
          saved_address: '',
          orders_count: '',
          total_purchases: '',
          payment_method: '',
          order_notes: '',
          ratings_comments: '',
          registration_date: cleanText(v.registration_date),
          most_ordered_item: '',
        },
        rowCount: 0,
        hasExplicitOrdersCount: false,
        explicitOrdersSum: 0,
        hasOrderLikeRows: false,
        hasTotalAmount: false,
        totalSum: 0,
        rawTotals: [],
        payments: new Set(),
        notes: new Set(),
        reviews: new Set(),
        addresses: new Set(),
        itemCounts: new Map(),
        itemLabels: new Map(),
      };
      groups.push(agg);
    } else {
      mergedDuplicates++;
    }

    agg.rowCount += 1;
    if (name && !agg.row.customer_name) agg.row.customer_name = name;
    if (phone && !agg.row.phone_number) agg.row.phone_number = phone;
    if (email && !agg.row.email) agg.row.email = email;
    if (v.registration_date) {
      const reg = cleanText(v.registration_date);
      if (reg && !agg.row.registration_date) agg.row.registration_date = reg;
    }

    if (phoneKey && !phoneIndex.has(phoneKey)) phoneIndex.set(phoneKey, agg);
    if (emailKey && !emailIndex.has(emailKey)) emailIndex.set(emailKey, agg);
    if (nameKey && !nameIndex.has(nameKey)) nameIndex.set(nameKey, agg);

    addUnique(agg.addresses, v.saved_address || '');
    addUnique(agg.payments, v.payment_method || '');
    addUnique(agg.notes, v.order_notes || '');
    addUnique(agg.reviews, v.ratings_comments || '');

    const rawCount = cleanText(v.orders_count || '');
    if (rawCount) {
      const numCount = parseStrictNumber(rawCount);
      if (numCount !== null) {
        agg.hasExplicitOrdersCount = true;
        agg.explicitOrdersSum += numCount;
      }
    }

    const rawTotal = cleanText(v.total_purchases || '');
    if (rawTotal) {
      const numTotal = parseStrictNumber(rawTotal);
      if (numTotal !== null) {
        agg.hasTotalAmount = true;
        agg.totalSum += numTotal;
      } else {
        agg.rawTotals.push(rawTotal);
      }
    }

    const rawItem = cleanText(v.most_ordered_item || '');
    if (rawItem) {
      recordItemFrequency(agg, rawItem);
    }

    if (parsed.isOrderRowHint || Boolean(rawTotal) || Boolean(rawItem)) {
      agg.hasOrderLikeRows = true;
    }
  }

  const finalRows: CustomerExportRow[] = groups.map((agg) => {
    let ordersCount = '';
    if (agg.hasExplicitOrdersCount) {
      ordersCount = formatNumberClean(agg.explicitOrdersSum);
    } else if (agg.rowCount > 1 && agg.hasOrderLikeRows) {
      ordersCount = String(agg.rowCount);
    }

    let totalPurchases = '';
    if (agg.hasTotalAmount) {
      totalPurchases = formatNumberClean(agg.totalSum);
    } else if (agg.rawTotals.length === 1) {
      totalPurchases = agg.rawTotals[0];
    }

    return {
      customer_name: agg.row.customer_name,
      phone_number: agg.row.phone_number,
      email: agg.row.email,
      saved_address: [...agg.addresses].join(' | '),
      orders_count: ordersCount,
      total_purchases: totalPurchases,
      payment_method: [...agg.payments].join(' | '),
      order_notes: [...agg.notes].join(' | '),
      ratings_comments: [...agg.reviews].join(' | '),
      registration_date: agg.row.registration_date,
      most_ordered_item: pickTopItem(agg.itemCounts, agg.itemLabels),
    };
  });

  return { rows: finalRows, mergedDuplicates };
}

function parseTableMatrix(matrix: string[][]): {
  rows: CustomerExportRow[];
  mergedDuplicates: number;
  unmappedHeaders: string[];
} {
  const nonEmpty = matrix.filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''));
  if (!nonEmpty.length) {
    return { rows: [], mergedDuplicates: 0, unmappedHeaders: [] };
  }

  const firstRow = nonEmpty[0].map((c) => String(c ?? '').trim());
  const mappedCols = firstRow.map((h) => matchHeaderToColumn(h));
  const matchedCount = mappedCols.filter(Boolean).length;

  const hasHeader = matchedCount >= 1;
  const unmappedHeaders: string[] = [];
  const dataRows = hasHeader ? nonEmpty.slice(1) : nonEmpty;

  if (hasHeader) {
    firstRow.forEach((h, idx) => {
      if (h && !mappedCols[idx]) unmappedHeaders.push(h);
    });
  }

  // Detect if input looks like individual order rows (has item/product/price column)
  const isOrderRowHint =
    hasHeader &&
    firstRow.some((h) => {
      const n = normalizeHeaderToken(h);
      return (
        n.includes('order id') ||
        n.includes('رقم الطلب') ||
        n.includes('product') ||
        n.includes('المنتج') ||
        n.includes('الصنف') ||
        n.includes('محتوي الطلب') ||
        n === 'item' ||
        n === 'items'
      );
    });

  const parsedRows: RawParsedRow[] = dataRows.map((row) => {
    const values: Partial<Record<CustomerColumnKey, string>> = {};
    if (hasHeader) {
      row.forEach((cell, idx) => {
        const colKey = mappedCols[idx];
        if (!colKey) return;
        const val = String(cell ?? '').trim();
        if (!val || isPlaceholderEmpty(val)) return;
        values[colKey] = values[colKey] ? `${values[colKey]} | ${val}` : val;
      });
    } else {
      // Positional fallback ONLY up to 11 exact columns
      CUSTOMER_COLUMNS.forEach((col, idx) => {
        const val = String(row[idx] ?? '').trim();
        if (val && !isPlaceholderEmpty(val)) {
          values[col.key] = val;
        }
      });
    }
    return { values, isOrderRowHint };
  });

  const aggregated = aggregateParsedRows(parsedRows);
  return { ...aggregated, unmappedHeaders };
}

/** Parse pasted raw text: supports CSV, TSV, Markdown tables, labeled key:value blocks, or loose lines. */
function parseLabeledBlocks(text: string): RawParsedRow[] {
  const blocks = text
    .split(/\n\s*\n+|(?:^|\n)\s*[-=]{3,}\s*(?:\n|$)/)
    .map((b) => b.trim())
    .filter(Boolean);

  const parsedBlocks: RawParsedRow[] = [];

  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const values: Partial<Record<CustomerColumnKey, string>> = {};
    let matchedAny = false;

    for (const line of lines) {
      const m = line.match(/^([^:：=]+)[:：=]\s*(.+)$/);
      if (m) {
        const colKey = matchHeaderToColumn(m[1].trim());
        const val = m[2].trim();
        if (colKey && val && !isPlaceholderEmpty(val)) {
          values[colKey] = values[colKey] ? `${values[colKey]} | ${val}` : val;
          matchedAny = true;
        }
      }
    }

    if (matchedAny) {
      parsedBlocks.push({ values, isOrderRowHint: false });
    }
  }

  return parsedBlocks;
}

function parseLooseLines(text: string): RawParsedRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: RawParsedRow[] = [];
  for (const line of lines) {
    const values: Partial<Record<CustomerColumnKey, string>> = {};
    let working = line;

    // Extract email cleanly
    const emailMatch = working.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    if (emailMatch) {
      values.email = emailMatch[0].trim();
      working = working.replace(emailMatch[0], ' ');
    }

    // Extract phone number (preserving leading zero)
    const phoneMatch = working.match(/(?:\+?\d[\d\s-]{6,16}\d)/);
    if (phoneMatch) {
      values.phone_number = phoneMatch[0].replace(/\s+/g, '');
      working = working.replace(phoneMatch[0], ' ');
    }

    // Remaining clean text goes to customer_name (or address if separated by - / |)
    const parts = working
      .split(/\s*(?:\||—|–|\s-\s|،|,)\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts[0]) values.customer_name = parts[0];
    if (parts.length > 1) values.saved_address = parts.slice(1).join(' | ');

    if (Object.keys(values).length > 0) {
      rows.push({ values, isOrderRowHint: false });
    }
  }
  return rows;
}

function parseMarkdownTable(text: string): string[][] | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.includes('|'));
  if (lines.length < 2) return null;
  const rows: string[][] = [];
  for (const line of lines) {
    if (/^\|?[\s:-]+(?:\|[\s:-]+)+\|?$/.test(line)) continue;
    const stripped = line.replace(/^\|/, '').replace(/\|$/, '');
    rows.push(stripped.split('|').map((c) => c.trim().replace(/\\\|/g, '|')));
  }
  return rows.length >= 2 ? rows : null;
}

export interface CustomerParseResult {
  rows: CustomerExportRow[];
  mergedDuplicates: number;
  unmappedHeaders: string[];
  sourceFormat: 'excel' | 'csv' | 'tsv' | 'markdown' | 'labeled' | 'text';
}

export function parseRawCustomerText(rawText: string): CustomerParseResult {
  const text = rawText.replace(/^\uFEFF/, '').trim();
  if (!text) {
    return { rows: [], mergedDuplicates: 0, unmappedHeaders: [], sourceFormat: 'text' };
  }

  // 1) Markdown table
  if (text.includes('|') && /^\|?[\s:-]+(?:\|[\s:-]+)+\|?$/m.test(text)) {
    const mdMatrix = parseMarkdownTable(text);
    if (mdMatrix) {
      const res = parseTableMatrix(mdMatrix);
      return { ...res, sourceFormat: 'markdown' };
    }
  }

  // 2) Labeled key:value blocks (e.g., "اسم العميل: ... \n رقم الهاتف: ...")
  const hasColonLabels = text
    .split(/\r?\n/)
    .filter((l) => /^[^:：=]{2,30}[:：=]\s*.+/.test(l.trim())).length;
  if (hasColonLabels >= 2) {
    const blocks = parseLabeledBlocks(text);
    if (blocks.length > 0) {
      const agg = aggregateParsedRows(blocks);
      return { ...agg, unmappedHeaders: [], sourceFormat: 'labeled' };
    }
  }

  // 3) Delimited table (TSV / CSV with ; or ,)
  const delim = detectDelimiter(text);
  const firstLineCols = text.split(/\r?\n/)[0]?.split(delim).length ?? 1;
  if (firstLineCols >= 2) {
    const matrix = parseDelimitedText(text, delim);
    if (matrix.length >= 1) {
      const res = parseTableMatrix(matrix);
      return { ...res, sourceFormat: delim === '\t' ? 'tsv' : 'csv' };
    }
  }

  // 4) Loose raw text lines (extract phone/email/name strictly without inventing anything)
  const loose = parseLooseLines(text);
  const agg = aggregateParsedRows(loose);
  return { ...agg, unmappedHeaders: [], sourceFormat: 'text' };
}

export async function parseUploadedCustomerFile(file: File): Promise<CustomerParseResult> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, {
      type: 'array',
      raw: true,
      cellDates: false,
      cellText: true,
    });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { rows: [], mergedDuplicates: 0, unmappedHeaders: [], sourceFormat: 'excel' };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
    });
    const strMatrix = matrix.map((row) =>
      (Array.isArray(row) ? row : []).map((cell) => String(cell ?? '').trim())
    );
    const res = parseTableMatrix(strMatrix);
    return { ...res, sourceFormat: 'excel' };
  }

  const text = await file.text();
  return parseRawCustomerText(text);
}
