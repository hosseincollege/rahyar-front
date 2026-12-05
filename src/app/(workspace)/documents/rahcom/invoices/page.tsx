'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { FileText, Images } from 'lucide-react';
import { RahcomDataListLayout, RahcomDataListToolbar } from '@/components/windows/data-list-layout';
import { useBackupActionsPreference } from '@/components/windows/use-backup-actions-preference';
import { RahcomTableCount } from '@/components/windows/table';
import { DataTable } from '@/components/ui/data-table';
import { usePreferences, getLocaleDirection } from '@/components/providers/preferences-provider';
import { rahcomApi, type RahcomInvoiceAttachment, type RahcomInvoiceList } from '@/lib/api/rahcom/rahcom-api';
import { uiMessage } from '@/lib/ui-messages';
import { openRahcomRowInfo } from '@/app/(workspace)/rahcom/_shared/rahcom-row-info';
import { RahcomInvoiceAttachments } from './rahcom-invoice-attachments';
import { getAccessToken } from '@/lib/api-client';
import { formatJalaliDate } from '@/lib/api/rahcom/jalali-date';
import { developmentApi } from '@/lib/api/development-api';
import { saveProvinceWorkbookBackup } from '@/lib/api/province-workbook-backup';

const jalaliMonthNames = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

function normalizeInvoiceDate(value: string) {
  const normalized = value.trim().replace(/[\u06f0-\u06f9\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) >= 0x06f0 ? digit.charCodeAt(0) - 0x06f0 : digit.charCodeAt(0) - 0x0660));
  const compact = normalized.match(/^(\d{3,4})\s*\/\s*(\d{4})$/);
  const separated = normalized.match(/^(\d{3,4})\s*[\/-]\s*(\d{1,2})\s*[\/-]\s*(\d{1,2})$/);
  const parts = compact ? [compact[1], compact[2].slice(0, 2), compact[2].slice(2)] : separated?.slice(1);
  if (parts && Number(parts[0]) >= 1900 && Number(parts[0]) <= 2100) {
    const sourceDate = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
    const date = new Date(`${sourceDate}T12:00:00Z`);
    if (!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === sourceDate) return formatJalaliDate(sourceDate);
  }
  if (parts) return `${Number(parts[0].length === 3 ? `1${parts[0]}` : parts[0])}/${String(Number(parts[1])).padStart(2, '0')}/${String(Number(parts[2])).padStart(2, '0')}`;
  const iso = normalized.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  if (iso && Number(iso[1]) >= 1900 && Number(iso[1]) <= 2100) {
    const sourceDate = `${iso[1]}-${iso[2]}-${iso[3]}`;
    const date = new Date(`${sourceDate}T12:00:00Z`);
    if (!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === sourceDate) return formatJalaliDate(sourceDate);
  }
  return value;
}

function parseInvoiceDate(value: string) {
  const match = normalizeInvoiceDate(value).match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (!match) return null;
  return { year: match[1], month: match[2] };
}

function normalizeSearch(value: string) {
  return value.trim().normalize('NFKC').toLocaleLowerCase('fa')
    .replace(/[\u06f0-\u06f9\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) >= 0x06f0 ? digit.charCodeAt(0) - 0x06f0 : digit.charCodeAt(0) - 0x0660))
    .replace(/[\u064a\u0649]/g, '\u06cc').replace(/\u0643/g, '\u06a9').replace(/[\s\u200c\u200f\-â€“â€”ØŒ,.\/]+/g, '');
}

export default function RahcomInvoicesPage() {
  const { locale } = usePreferences();
  const { open: backupActionsOpen, toggle: toggleBackupActions } = useBackupActionsPreference();
  const direction = getLocaleDirection(locale);
  const [invoiceList, setInvoiceList] = useState<RahcomInvoiceList | null>(null);
  const [invoiceAttachments, setInvoiceAttachments] = useState<RahcomInvoiceAttachment[]>([]);
  const [province, setProvince] = useState('');
  const [canManageInvoices, setCanManageInvoices] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [invoiceYear, setInvoiceYear] = useState('');
  const [invoiceMonth, setInvoiceMonth] = useState('');
  const [invoicePerson, setInvoicePerson] = useState('');
  const [wrapTableText, setWrapTableText] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void rahcomApi.access().then(async (access) => {
      if (!access.selectedProvince) throw new Error('Select a province before viewing invoices.');
      const selectedProvince = access.selectedProvince;
      const canManage = access.canManageAssignments;
      const data = await rahcomApi.invoices(selectedProvince);
      const attachments = await rahcomApi.invoiceAttachments(selectedProvince).catch(() => []);
      return { selectedProvince, canManage, data, attachments };
    }).then(({ selectedProvince, canManage, data, attachments }) => {
      if (active) {
        setProvince(selectedProvince);
        setCanManageInvoices(canManage);
        setInvoiceList(data);
        setInvoiceAttachments(attachments);
      }
    }).catch(() => {
      if (active) setError(locale === 'fa' ? 'دریافت فاکتورها انجام نشد.' : 'Invoices could not be loaded.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [locale]);

  const headers = invoiceList?.headers ?? [];
  const invoiceDateIndex = useMemo(() => headers.findIndex((header) => normalizeSearch(header).includes(normalizeSearch('تاریخ سند'))), [headers]);
  const invoiceStatusIndex = useMemo(() => headers.findIndex((header) => normalizeSearch(header).includes(normalizeSearch('وضعیت پرداخت'))), [headers]);
  const invoicePersonIndex = useMemo(() => headers.findIndex((header) => normalizeSearch(header).includes(normalizeSearch('ذی‌نفع'))), [headers]);
  const invoiceYears = useMemo(() => [...new Set((invoiceList?.rows ?? []).map((row) => parseInvoiceDate(invoiceDateIndex >= 0 ? row[invoiceDateIndex] ?? '' : '')?.year).filter((year): year is string => Boolean(year)))].sort((a, b) => b.localeCompare(a)), [invoiceList, invoiceDateIndex]);
  const invoiceMonths = useMemo(() => [...new Set((invoiceList?.rows ?? []).map((row) => parseInvoiceDate(invoiceDateIndex >= 0 ? row[invoiceDateIndex] ?? '' : '')).filter((date): date is { year: string; month: string } => Boolean(date) && (!invoiceYear || date!.year === invoiceYear)).map((date) => date.month))].sort(), [invoiceList, invoiceDateIndex, invoiceYear]);
  const invoicePeople = useMemo(() => [...new Set((invoiceList?.rows ?? []).map((row) => invoicePersonIndex >= 0 ? row[invoicePersonIndex]?.trim() : '').filter((person): person is string => Boolean(person)))].sort((a, b) => a.localeCompare(b, locale)), [invoiceList, invoicePersonIndex, locale]);
  const filteredRows = useMemo(() => {
    const normalizedQuery = normalizeSearch(query);
    return (invoiceList?.rows ?? []).filter((row) => {
      const date = parseInvoiceDate(invoiceDateIndex >= 0 ? row[invoiceDateIndex] ?? '' : '');
      if (invoiceYear && date?.year !== invoiceYear) return false;
      if (invoiceMonth && date?.month !== invoiceMonth) return false;
      if (invoicePerson && normalizeSearch(row[invoicePersonIndex] ?? '') !== normalizeSearch(invoicePerson)) return false;
      return !normalizedQuery || row.some((cell) => normalizeSearch(cell).includes(normalizedQuery));
    });
  }, [invoiceList, query, invoiceYear, invoiceMonth, invoicePerson, invoiceDateIndex, invoicePersonIndex]);

  const downloadDisplayedTable = useCallback(() => {
    if (!invoiceList) return;
    const exportHeaders = ['وضعیت', ...invoiceList.headers];
    const exportRows = filteredRows.map((row) => [invoiceStatusIndex >= 0 ? row[invoiceStatusIndex] ?? '' : '', ...row.map((cell, index) => index === invoiceDateIndex ? normalizeInvoiceDate(cell) : cell)]);
    const sheet = XLSX.utils.aoa_to_sheet([exportHeaders, ...exportRows]);
    sheet['!cols'] = exportHeaders.map((header, index) => ({ wch: index === 9 ? 58 : header.includes('شبا') ? 30 : 24 }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'فاکتورها');
    XLSX.writeFile(workbook, 'فاکتورهای-رهکام-اصفهان.xlsx');
  }, [filteredRows, invoiceList, invoiceDateIndex, invoiceStatusIndex]);

  const downloadBackup = useCallback(async () => {
    if (!invoiceList || backupBusy) return;
    setBackupBusy(true);
    setError('');
    try {
    await developmentApi.createModuleBackup('invoices');
    const workbook = XLSX.utils.book_new();
    const rows = invoiceList.rows.map((row) => row.map((cell, index) => index === invoiceDateIndex ? normalizeInvoiceDate(cell) : cell));
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([invoiceList.headers, ...rows]), 'Invoices');
    await saveProvinceWorkbookBackup('invoices', workbook);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : locale === 'fa' ? 'ذخیره پشتیبان ناموفق بود.' : 'Backup save failed.');
    } finally { setBackupBusy(false); }
  }, [invoiceList, invoiceDateIndex, backupBusy, locale]);

  const restoreBackup = useCallback(async () => {
    if (restoreBusy || province !== 'isfahan' || !canManageInvoices) return;
    const token = getAccessToken();
    if (!token) { setError(locale === 'fa' ? '\u062f\u0631\u06cc\u0627\u0641\u062a \u062f\u0633\u062a\u0631\u0633\u06cc \u0646\u0627\u0645\u0648\u0641\u0642 \u0628\u0648\u062f.' : 'Invoice backup could not be accessed.'); return; }
    if (!window.confirm(locale === 'fa' ? '\u0641\u0627\u06cc\u0644 \u067e\u0634\u062a\u06cc\u0628\u0627\u0646 \u0641\u0627\u06a9\u062a\u0648\u0631\u0647\u0627\u06cc \u0627\u0635\u0641\u0647\u0627\u0646 \u062f\u0631 \u067e\u0627\u06cc\u06af\u0627\u0647 \u062f\u0627\u062f\u0647 \u062c\u0627\u06cc\u06af\u0632\u06cc\u0646 \u0634\u0648\u062f\u061f' : 'Replace Isfahan invoices in the database with the project backup?')) return;
    setRestoreBusy(true);
    setError('');
    try {
      const response = await fetch('/api/provinces/isfahan/invoices/backup', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (!response.ok) throw new Error(locale === 'fa' ? '\u0628\u0627\u0632\u06cc\u0627\u0628\u06cc \u067e\u0634\u062a\u06cc\u0628\u0627\u0646 \u0646\u0627\u0645\u0648\u0641\u0642 \u0628\u0648\u062f.' : 'Invoice backup restore failed.');
      const workbook = XLSX.read(new Uint8Array(await response.arrayBuffer()), { type: 'array' });
      const sheet = workbook.Sheets['Invoices'] ?? workbook.Sheets[workbook.SheetNames[0]];
      if (!sheet) throw new Error(locale === 'fa' ? '\u0641\u0627\u06cc\u0644 \u067e\u0634\u062a\u06cc\u0628\u0627\u0646 \u0645\u0639\u062a\u0628\u0631 \u0646\u06cc\u0633\u062a.' : 'Invoice backup is invalid.');
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: '', blankrows: false });
      const headers = (matrix[0] ?? []).map((value) => String(value ?? '').trim());
      const sourceRows = matrix.slice(1).map((row) => headers.map((_, index) => String(row[index] ?? '').trim())).filter((row) => row.some(Boolean));
      const dateIndex = headers.findIndex((header) => normalizeSearch(header).includes(normalizeSearch('تاریخ سند')));
      const rows = sourceRows.map((row) => row.map((cell, index) => index === dateIndex ? normalizeInvoiceDate(cell) : cell));
      if (headers.length < 2 || !rows.length || rows.length > 20000) throw new Error(locale === 'fa' ? '\u0641\u0627\u06cc\u0644 \u067e\u0634\u062a\u06cc\u0628\u0627\u0646 \u0645\u0639\u062a\u0628\u0631 \u0646\u06cc\u0633\u062a.' : 'Invoice backup is invalid.');
      const saved = await rahcomApi.replaceInvoices({ province: 'isfahan', headers, rows });
      setInvoiceList({ headers, rows: saved.rows ?? rows, updatedAt: saved.updatedAt });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : locale === 'fa' ? '\u0628\u0627\u0632\u06cc\u0627\u0628\u06cc \u067e\u0634\u062a\u06cc\u0628\u0627\u0646 \u0646\u0627\u0645\u0648\u0641\u0642 \u0628\u0648\u062f.' : 'Invoice backup restore failed.');
    } finally {
      setRestoreBusy(false);
    }
  }, [canManageInvoices, locale, province, restoreBusy]);

  const attachmentCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const attachment of invoiceAttachments) counts.set(attachment.invoiceNumber, (counts.get(attachment.invoiceNumber) ?? 0) + 1);
    return counts;
  }, [invoiceAttachments]);
  const addAttachment = useCallback((attachment: RahcomInvoiceAttachment) => {
    setInvoiceAttachments((current) => [...current, attachment]);
  }, []);
  return <>
  <RahcomDataListLayout
    dir={direction}
    toolbar={<RahcomDataListToolbar
      count={<>
        <RahcomTableCount count={filteredRows.length} label={locale === 'fa' ? 'تعداد فاکتورها' : 'Invoice count'}><FileText size={16} className="text-primary" aria-hidden="true" />{new Intl.NumberFormat(locale).format(filteredRows.length)}</RahcomTableCount>
      <select aria-label="انتخاب سال" value={invoiceYear} onChange={(event) => { setInvoiceYear(event.target.value); setInvoiceMonth(''); }} className="h-9 max-w-36 rounded-full border border-border bg-background px-3 text-sm text-foreground"><option value="">انتخاب سال</option>{invoiceYears.map((year) => <option key={year} value={year}>{year}</option>)}</select>
      <select aria-label="انتخاب ماه" value={invoiceMonth} onChange={(event) => setInvoiceMonth(event.target.value)} className="h-9 max-w-36 rounded-full border border-border bg-background px-3 text-sm text-foreground"><option value="">انتخاب ماه</option>{invoiceMonths.map((month) => <option key={month} value={month}>{jalaliMonthNames[Number(month) - 1] ?? month}</option>)}</select>
      <select aria-label="انتخاب نفر" value={invoicePerson} onChange={(event) => setInvoicePerson(event.target.value)} className="h-9 max-w-44 rounded-full border border-border bg-background px-3 text-sm text-foreground"><option value="">همه نفرات</option>{invoicePeople.map((person) => <option key={person} value={person}>{person}</option>)}</select>
      </>}
      add={{ label: uiMessage(locale, 'rahcomAdd'), disabled: true }}
      upload={{ label: uiMessage(locale, 'rahcomUploadExcel'), disabled: true }}
      wrap={{ label: uiMessage(locale, 'rahcomWrapLongTableText'), singleLineLabel: uiMessage(locale, 'rahcomKeepTableTextSingleLine'), pressed: wrapTableText, onToggle: () => setWrapTableText((value) => !value) }}
      download={{ label: uiMessage(locale, 'solarDownloadExcel'), onClick: downloadDisplayedTable, disabled: !invoiceList }}
      search={{ value: query, onChange: setQuery, placeholder: uiMessage(locale, 'rahcomInvoicesSearch'), label: uiMessage(locale, 'rahcomInvoicesSearch') }}
      backup={{ open: backupActionsOpen, onToggle: toggleBackupActions, label: uiMessage(locale, 'rahcomSaveSystemsBackup'), save: { label: uiMessage(locale, 'rahcomSaveSystemsBackup'), onClick: () => void downloadBackup(), disabled: !invoiceList, busy: backupBusy }, restore: { label: uiMessage(locale, 'rahcomRestoreSystemsBackup'), onClick: () => void restoreBackup(), disabled: loading || restoreBusy || province !== 'isfahan' || !canManageInvoices, busy: restoreBusy } }}
    />}
    isLoading={loading}
    loadingMessage={uiMessage(locale, 'reportsLoading')}
    error={error}
    emptyMessage={query.trim() || invoiceYear || invoiceMonth || invoicePerson ? uiMessage(locale, 'rahcomInvoicesNoResults') : uiMessage(locale, 'rahcomInvoicesEmpty')}
    hasRows={filteredRows.length > 0}
    tableFrameClassName="rahcom-traffic-table-frame w-full min-w-0 max-w-full"
    tableViewportClassName="rahcom-contained-table-scroll w-full min-w-0 max-w-full"
  >
    <DataTable className={`rahcom-sticky-table w-full min-w-max text-sm ${wrapTableText ? 'rahcom-invoices-wrap' : ''}`}>
      <thead className="bg-muted/50"><tr><th scope="col" className="whitespace-nowrap px-3 py-2 text-center font-semibold text-foreground">ردیف</th><th scope="col" aria-label="جزئیات سند" title="جزئیات سند" className="whitespace-nowrap px-3 py-2 text-center font-semibold text-foreground"><FileText size={16} className="mx-auto" aria-hidden="true" /></th><th scope="col" aria-label="گالری تصاویر سند" title="گالری تصاویر سند" className="whitespace-nowrap px-3 py-2 text-center font-semibold text-foreground"><Images size={17} className="mx-auto" aria-hidden="true" /></th><th scope="col" className="whitespace-nowrap px-3 py-2 text-center font-semibold text-foreground">وضعیت</th>{headers.map((header, index) => <th key={`${header}-${index}`} scope="col" className="whitespace-nowrap px-3 py-2 text-center font-semibold text-foreground">{header}</th>)}</tr></thead>
      <tbody>{filteredRows.map((row, rowIndex) => <tr key={`${row[0] || 'note'}-${rowIndex}`} className="border-t border-border">
        <td dir="ltr" className="whitespace-nowrap px-3 py-1 text-center font-mono tabular-nums text-foreground">{new Intl.NumberFormat(locale).format(rowIndex + 1)}</td>
        <td className="whitespace-nowrap px-3 py-1 text-center">
          <button type="button" aria-label={locale === 'fa' ? `نمایش جزئیات سند ${row[0] || 'گروه'}` : `Show details for invoice ${row[0] || 'group note'}`} title={locale === 'fa' ? 'نمایش جزئیات سند' : 'Show invoice details'} aria-haspopup="dialog" aria-expanded="false" onClick={(event) => openRahcomRowInfo(row[0] || (locale === 'fa' ? 'یادداشت گروه' : 'Group note'), headers.map((label, index) => ({ label, value: row[index] ?? '' })), event.currentTarget, { x: event.clientX, y: event.clientY }, '', null, undefined, undefined, false, undefined, undefined, undefined, /^[0-9]+$/.test(row[0] ?? '') ? () => setActiveInvoice(row[0]) : undefined)} className="inline-grid size-7 place-items-center rounded-full text-muted-foreground transition-colors hover:text-primary aria-expanded:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" data-rahcom-info-trigger><FileText size={16} aria-hidden="true" /></button>
        </td>
        <td className="whitespace-nowrap px-3 py-1 text-center">
          {/^[0-9]+$/.test(row[0] ?? '') && <button type="button" onClick={() => setActiveInvoice(row[0])} aria-label={`گالری تصاویر سند ${row[0]}، ${new Intl.NumberFormat(locale).format(attachmentCounts.get(row[0]) ?? 0)} تصویر`} title={`نمایش تصاویر سند ${row[0]}`} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground transition-colors hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Images size={16} aria-hidden="true" /><span>{new Intl.NumberFormat(locale).format(attachmentCounts.get(row[0]) ?? 0)}</span></button>}
        </td>
        <td className="max-w-64 px-3 py-1 text-center text-foreground">{invoiceStatusIndex >= 0 ? row[invoiceStatusIndex] || '—' : '—'}</td>
        {headers.map((header, columnIndex) => <td key={`${header}-${columnIndex}`} dir={columnIndex === 0 || columnIndex === 4 || header.includes('شبا') || header.includes('کد سامانه') ? 'ltr' : 'auto'} className={`max-w-72 overflow-hidden px-3 py-1 text-center text-foreground ${columnIndex === 0 || columnIndex === 4 || header.includes('شبا') || header.includes('کد سامانه') ? 'whitespace-nowrap font-mono tabular-nums' : wrapTableText ? 'whitespace-normal break-words' : 'truncate whitespace-nowrap'} ${columnIndex === 8 ? 'min-w-80' : ''}`}>
          {columnIndex === invoiceDateIndex ? normalizeInvoiceDate(row[columnIndex] ?? '') || '—' : row[columnIndex] || '—'}
        </td>)}
      </tr>)}</tbody>
    </DataTable>
  </RahcomDataListLayout>
  {activeInvoice && province && <RahcomInvoiceAttachments
    invoiceNumber={activeInvoice}
    province={province}
    attachments={invoiceAttachments}
    onAdded={addAttachment}
    open
    onClose={() => setActiveInvoice(null)}
  />}
  </>;
}
