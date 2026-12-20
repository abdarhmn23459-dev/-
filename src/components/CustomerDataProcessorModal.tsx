import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CUSTOMER_COLUMNS,
  type CsvDelimiter,
  type CustomerExportRow,
  downloadCustomerCsv,
  downloadCustomerExcel,
  formatCustomerRowsToCsv,
  formatCustomerRowsToMarkdown,
  formatFieldValue,
  type HeaderStyle,
  type MissingValueMode,
  normalizePhoneText,
  parseRawCustomerText,
  parseUploadedCustomerFile,
} from '../utils/customerDataEngine';

interface CustomerDataProcessorModalProps {
  open: boolean;
  onClose: () => void;
  onLoadLiveCustomers: () => CustomerExportRow[];
  liveCustomersCount: number;
  notify: (msg: string, tone?: 'default' | 'ok' | 'err') => void;
}

type PreviewTab = 'table' | 'csv' | 'markdown';

export function CustomerDataProcessorModal({
  open,
  onClose,
  onLoadLiveCustomers,
  liveCustomersCount,
  notify,
}: CustomerDataProcessorModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [rawInput, setRawInput] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [rows, setRows] = useState<CustomerExportRow[]>([]);
  const [mergedDuplicates, setMergedDuplicates] = useState(0);
  const [unmappedHeaders, setUnmappedHeaders] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  // Export options
  const [delimiter, setDelimiter] = useState<CsvDelimiter>(',');
  const [missingMode, setMissingMode] = useState<MissingValueMode>('unavailable');
  const [headerStyle, setHeaderStyle] = useState<HeaderStyle>('both');
  const [protectPhone, setProtectPhone] = useState(true);

  const [previewTab, setPreviewTab] = useState<PreviewTab>('table');
  const [copiedKey, setCopiedKey] = useState<'csv' | 'md' | null>(null);

  const csvOutput = useMemo(
    () =>
      rows.length
        ? formatCustomerRowsToCsv(rows, {
            delimiter,
            missingMode,
            headerStyle,
            protectPhoneLeadingZero: protectPhone,
          })
        : '',
    [delimiter, headerStyle, missingMode, protectPhone, rows]
  );

  const markdownOutput = useMemo(
    () => (rows.length ? formatCustomerRowsToMarkdown(rows, headerStyle, missingMode) : ''),
    [headerStyle, missingMode, rows]
  );

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    try {
      const result = await parseUploadedCustomerFile(file);
      if (!result.rows.length) {
        notify('الملف المرفوع لا يحتوي على سجلات عملاء صالحة', 'err');
        return;
      }
      setRows(result.rows);
      setMergedDuplicates(result.mergedDuplicates);
      setUnmappedHeaders(result.unmappedHeaders);
      setSourceLabel(`${file.name} (${result.rows.length} عميل)`);
      setPreviewTab('table');
      notify(`تمت معالجة ${result.rows.length} سجل عميل في 11 عموداً منفصلاً`, 'ok');
    } catch {
      notify('تعذر قراءة الملف. تأكد أنه بصيغة Excel أو CSV أو TXT صالحة.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleParseText = () => {
    if (!rawInput.trim()) {
      notify('الصق بيانات العملاء الخام أولاً أو ارفع ملفاً', 'err');
      return;
    }
    const result = parseRawCustomerText(rawInput);
    if (!result.rows.length) {
      notify('لم يتم العثور على بيانات عملاء قابلة للتنظيم', 'err');
      return;
    }
    setRows(result.rows);
    setMergedDuplicates(result.mergedDuplicates);
    setUnmappedHeaders(result.unmappedHeaders);
    setSourceLabel(`نص خام (${result.rows.length} عميل)`);
    setPreviewTab('table');
    notify(`تم تنظيم ${result.rows.length} عميل في 11 عموداً منفصلاً`, 'ok');
  };

  const handleLoadLive = () => {
    const liveRows = onLoadLiveCustomers();
    if (!liveRows.length) {
      notify('لا توجد بيانات عملاء مسجلة في التطبيق حالياً', 'err');
      return;
    }
    setRows(liveRows);
    setMergedDuplicates(0);
    setUnmappedHeaders([]);
    setSourceLabel(`عملاء التطبيق الحاليون (${liveRows.length} عميل)`);
    setPreviewTab('table');
    notify(`تم تحميل ${liveRows.length} عميل في 11 عموداً منفصلاً`, 'ok');
  };

  const handleClear = () => {
    setRawInput('');
    setSourceLabel('');
    setRows([]);
    setMergedDuplicates(0);
    setUnmappedHeaders([]);
  };

  const handleCopy = async (content: string, key: 'csv' | 'md') => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedKey(key);
      notify(key === 'csv' ? 'تم نسخ نص CSV' : 'تم نسخ جدول Markdown', 'ok');
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      notify('تعذر النسخ التلقائي، يمكنك التحديد والنسخ يدوياً', 'err');
    }
  };

  const handleDownloadCsv = () => {
    if (!rows.length) return;
    downloadCustomerCsv(rows, {
      delimiter,
      missingMode,
      headerStyle,
      protectPhoneLeadingZero: protectPhone,
    });
    notify('تم تحميل ملف CSV (11 عموداً منفصلاً)', 'ok');
  };

  const handleDownloadExcel = () => {
    if (!rows.length) return;
    downloadCustomerExcel(rows, {
      missingMode,
      headerStyle,
    });
    notify('تم تحميل ملف Excel (.xlsx) بـ 11 عموداً منفصلاً بالترتيب نفسه', 'ok');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="محرك معالجة وتنظيم بيانات العملاء"
    >
      <div className="w-full max-w-6xl max-h-[92vh] bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-[#24324D] bg-slate-50 dark:bg-[#0F1729]">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2 font-display">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>محرك معالجة وتنظيم بيانات العملاء (11 عموداً)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              ارفع ملف Excel أو CSV أو الصق نصاً خاماً أو حمّل عملاء التطبيق، مع فصل كل حقل في عموده المستقل وحماية الصفر الأول لأرقام الهواتف.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-[#19253D]"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Source Actions */}
          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 space-y-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.tsv,.txt"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-emerald-400/70 dark:border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-500/10 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm font-extrabold transition-colors disabled:opacity-60"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>{busy ? 'جاري قراءة الملف...' : 'رفع ملف Excel / CSV / TXT'}</span>
              </button>

              <button
                type="button"
                onClick={handleLoadLive}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-orange-600 dark:hover:bg-orange-700 text-white text-xs font-bold transition-colors"
              >
                <Database className="w-4 h-4 shrink-0" />
                <span>تحميل عملاء التطبيق الحاليين ({liveCustomersCount})</span>
              </button>

              {sourceLabel && (
                <div className="text-xs rounded-xl px-3 py-2 bg-slate-100 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D] text-slate-700 dark:text-slate-200 space-y-1">
                  <div className="font-bold">المصدر: {sourceLabel}</div>
                  {mergedDuplicates > 0 && (
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      تم دمج {mergedDuplicates} صف مكرر لنفس العميل وتجميع الإحصاءات المتاحة فقط دون اختراع أي قيم.
                    </div>
                  )}
                  {unmappedHeaders.length > 0 && (
                    <div className="text-[11px] text-amber-700 dark:text-amber-300">
                      أعمدة غير معروفة في المصدر تم تجاهلها: {unmappedHeaders.join('، ')}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-2">
              <textarea
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                rows={4}
                placeholder="أو الصق هنا بيانات خام (CSV / جدول Excel منسوخ / جدول Markdown / أسطر نصية مثل: اسم العميل، الهاتف، العنوان...)"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#0F1729] p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-600 focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleParseText}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <Table2 className="w-4 h-4" />
                  <span>معالجة وتنظيم النص</span>
                </button>
                {(rawInput || rows.length > 0) && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#19253D] text-xs font-bold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>مسح</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Export Settings */}
          <div className="rounded-xl border border-slate-200 dark:border-[#24324D] bg-slate-50/70 dark:bg-[#0F1729]/80 p-3.5 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-600 dark:text-slate-300">الفاصل:</span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#2A3A58] overflow-hidden bg-white dark:bg-[#131D31]">
                <button
                  type="button"
                  onClick={() => setDelimiter(',')}
                  className={`px-2.5 py-1 font-bold ${
                    delimiter === ','
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  فاصلة (,)
                </button>
                <button
                  type="button"
                  onClick={() => setDelimiter(';')}
                  className={`px-2.5 py-1 font-bold ${
                    delimiter === ';'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  منقوطة (;)
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-600 dark:text-slate-300">الحقول الفارغة:</span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#2A3A58] overflow-hidden bg-white dark:bg-[#131D31]">
                <button
                  type="button"
                  onClick={() => setMissingMode('unavailable')}
                  className={`px-2.5 py-1 font-bold ${
                    missingMode === 'unavailable'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  غير متوفر
                </button>
                <button
                  type="button"
                  onClick={() => setMissingMode('empty')}
                  className={`px-2.5 py-1 font-bold ${
                    missingMode === 'empty'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  فارغ
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-600 dark:text-slate-300">العناوين:</span>
              <select
                value={headerStyle}
                onChange={(e) => setHeaderStyle(e.target.value as HeaderStyle)}
                className="rounded-lg border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#131D31] text-slate-800 dark:text-slate-100 px-2 py-1 font-bold focus:outline-none"
              >
                <option value="both">إنجليزي | عربي</option>
                <option value="ar">عربي فقط</option>
                <option value="en">إنجليزي فقط</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={protectPhone}
                onChange={(e) => setProtectPhone(e.target.checked)}
                className="accent-emerald-600 w-4 h-4 rounded"
              />
              <span>حفظ رقم الهاتف كنص (منع حذف الصفر الأول في Excel)</span>
            </label>
          </div>

          {/* Output Area */}
          {rows.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-[#24324D] bg-slate-50/40 dark:bg-[#0F1729]/40 p-8 text-center space-y-2">
              <div className="text-sm font-extrabold text-slate-700 dark:text-slate-200">
                الأعمدة الـ 11 الثابتة بالترتيب:
              </div>
              <div className="flex flex-wrap justify-center gap-1.5 max-w-4xl mx-auto">
                {CUSTOMER_COLUMNS.map((col, idx) => (
                  <span
                    key={col.key}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] text-[11px] font-bold text-slate-700 dark:text-slate-300"
                  >
                    {idx + 1}. {col.ar}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Preview Tabs + Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#0F1729] border border-slate-200 dark:border-[#24324D]">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('table')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                      previewTab === 'table'
                        ? 'bg-white dark:bg-[#131D31] text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Table2 className="w-3.5 h-3.5" />
                    جدول المعاينة (11 عمود)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('csv')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                      previewTab === 'csv'
                        ? 'bg-white dark:bg-[#131D31] text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    CSV لـ Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('markdown')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                      previewTab === 'markdown'
                        ? 'bg-white dark:bg-[#131D31] text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    جدول Markdown
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {previewTab === 'csv' && (
                    <button
                      type="button"
                      onClick={() => handleCopy(csvOutput, 'csv')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-800 dark:text-slate-100 text-xs font-bold hover:bg-slate-50 dark:hover:bg-[#1E2C48]"
                    >
                      {copiedKey === 'csv' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      نسخ CSV
                    </button>
                  )}
                  {previewTab === 'markdown' && (
                    <button
                      type="button"
                      onClick={() => handleCopy(markdownOutput, 'md')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-800 dark:text-slate-100 text-xs font-bold hover:bg-slate-50 dark:hover:bg-[#1E2C48]"
                    >
                      {copiedKey === 'md' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      نسخ Markdown
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadExcel}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    تحميل Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-800 dark:text-slate-100 text-xs font-bold hover:bg-slate-50 dark:hover:bg-[#1E2C48]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    تحميل CSV
                  </button>
                </div>
              </div>

              {previewTab === 'table' && (
                <div className="border border-slate-200 dark:border-[#24324D] rounded-xl overflow-hidden">
                  <div className="overflow-x-auto max-h-[380px]">
                    <table className="w-full text-right text-xs border-collapse min-w-[1320px]">
                      <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#0F1729] border-b border-slate-200 dark:border-[#24324D]">
                        <tr>
                          {CUSTOMER_COLUMNS.map((col, idx) => (
                            <th
                              key={col.key}
                              className="py-2.5 px-3 font-extrabold text-slate-700 dark:text-slate-200 whitespace-nowrap border-l border-slate-200/70 dark:border-[#24324D] last:border-l-0"
                            >
                              <span className="text-slate-400 font-bold ml-1">{idx + 1}.</span>
                              {col[headerStyle]}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#24324D] bg-white dark:bg-[#131D31]">
                        {rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-[#19253D]/60 align-top">
                            {CUSTOMER_COLUMNS.map((col) => {
                              const rawVal =
                                col.key === 'phone_number'
                                  ? normalizePhoneText(row[col.key])
                                  : row[col.key];
                              const display = formatFieldValue(rawVal, missingMode);
                              const isMissing = !rawVal;
                              return (
                                <td
                                  key={col.key}
                                  dir={col.key === 'email' || col.key === 'phone_number' ? 'ltr' : 'rtl'}
                                  className={`py-2 px-3 whitespace-nowrap border-l border-slate-100 dark:border-[#24324D] last:border-l-0 ${
                                    col.key === 'phone_number' || col.key === 'orders_count' || col.key === 'total_purchases'
                                      ? 'tabular-nums'
                                      : ''
                                  } ${
                                    col.key === 'saved_address' || col.key === 'order_notes' || col.key === 'ratings_comments'
                                      ? 'whitespace-normal min-w-[160px] max-w-[260px]'
                                      : ''
                                  } ${
                                    isMissing
                                      ? 'text-slate-400 dark:text-slate-500'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  {display || '\u00A0'}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {previewTab === 'csv' && (
                <textarea
                  readOnly
                  dir="ltr"
                  value={csvOutput}
                  rows={12}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#24324D] bg-slate-50 dark:bg-[#0F1729] p-3 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none"
                />
              )}

              {previewTab === 'markdown' && (
                <textarea
                  readOnly
                  dir="rtl"
                  value={markdownOutput}
                  rows={12}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#24324D] bg-slate-50 dark:bg-[#0F1729] p-3 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
