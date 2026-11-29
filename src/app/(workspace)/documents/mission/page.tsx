'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { BriefcaseBusiness, Columns3 } from 'lucide-react';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { RahcomDataListLayout, RahcomDataListToolbar } from '@/components/rahcom/data-list-layout';
import { RahcomTableCount } from '@/components/rahcom/table';
import { RahcomTable } from '@/components/rahcom/table';
import { RahcomInfoHeader, RahcomRowInfo } from '@/app/(workspace)/rahcom/_shared/rahcom-row-info';
import { useBackupActionsPreference } from '@/components/rahcom/use-backup-actions-preference';
import { uiMessage } from '@/lib/ui-messages';
import { getAccessToken } from '@/lib/api-client';
import { rahcomApi, type RahcomAccess, type RahcomMissionDefaults, type RahcomMissionList } from '@/lib/api/rahcom/rahcom-api';

const provinceId = 'isfahan';
const normalize = (value: string) => value.trim().normalize('NFKC')
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c\u200f]/g, '').toLocaleLowerCase();
const cellText = (value: unknown) => value == null ? '' : String(value).trim();
const jalaliMonthNames = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const missionPersonKey = (value: string) => normalize(value).replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و');
const missionPersonNames = (value: string) => value
  .split(/[،,؛;+\.\n]+/)
  .map((name) => name.trim().replace(/^(جناب|آقای|اقای)\s*/u, '').trim())
  .filter((name) => {
    const key = missionPersonKey(name);
    return name && !((key.includes(missionPersonKey('مامور')) && key.includes(missionPersonKey('همراه')))
      || key.includes(missionPersonKey('راننده بالابر'))
      || key.includes(missionPersonKey('همکار تهران')));
  });
type MissionTableField = { key: string; label: string; candidates: string[]; fallback?: string; format?: 'time' | 'number' | 'radius' | 'transport' };
const missionTableFields: MissionTableField[] = [
  { key: 'missionNumber', label: 'شماره', candidates: ['شماره مأموریت', 'شماره ماموریت', 'شماره درخواست مأموریت', 'شماره درخواست ماموریت', 'شناسه مأموریت', 'شناسه ماموریت', 'کد مأموریت', 'کد ماموریت', 'شماره'] },
  { key: 'requestType', label: 'نوع درخواست مأموریت', candidates: ['نوع درخواست مأموریت', 'نوع درخواست ماموریت'], fallback: 'requestType' },
  { key: 'manager', label: 'مدیر', candidates: ['مدیر', 'مدیر استان'], fallback: 'provincialManager' },
  { key: 'description', label: 'توضیحات', candidates: ['توضیحات'] },
  { key: 'user', label: 'کاربر', candidates: ['کاربر', 'مامور'] },
  { key: 'missionField', label: 'زمینه مأموریت', candidates: ['زمینه مأموریت', 'زمینه ماموریت'], fallback: 'missionField' },
  { key: 'startDate', label: 'شروع مأموریت', candidates: ['شروع مأموریت', 'تاریخ شروع مأموریت', 'تاریخ رفت'] },
  { key: 'startTime', label: 'ساعت شروع', candidates: ['ساعت شروع مأموریت', 'ساعت شروع', 'ساعت رفت'], format: 'time' },
  { key: 'endDate', label: 'پایان مأموریت', candidates: ['پایان مأموریت', 'تاریخ پایان مأموریت', 'تاریخ برگشت'] },
  { key: 'endTime', label: 'ساعت پایان', candidates: ['ساعت پایان مأموریت', 'ساعت پایان', 'ساعت برگشت'], format: 'time' },
  { key: 'originProvince', label: 'استان مبدأ', candidates: ['استان مبدأ', 'استان مبدا', 'استان'], fallback: 'اصفهان' },
  { key: 'originCity', label: 'شهر مبدأ', candidates: ['شهر مبدأ', 'شهر مبدا'], fallback: 'اصفهان' },
  { key: 'destinationProvince', label: 'استان مقصد', candidates: ['استان مقصد'] },
  { key: 'destinationCity', label: 'شهر مقصد', candidates: ['شهر مقصد', 'مقصد'] },
  { key: 'supervisor', label: 'سرپرست دفتر استان', candidates: ['سرپرست دفتر استان'], fallback: 'provincialOfficeSupervisor' },
  { key: 'operationsExpert', label: 'کارشناس عملیات استان', candidates: ['کارشناس عملیات استان'], fallback: 'provincialOperationsExpert' },
  { key: 'jobDescription', label: 'توضیحات شغلی', candidates: ['توضیحات شغلی'], fallback: 'رهکام' },
  { key: 'distance', label: 'مجموع تقریبی مسافت (کیلومتر)', candidates: ['مجموع تقریبی مسافت (کیلومتر)', 'مجموع تقریبی مسافت', 'مسافت طی شده', 'کیلومتر'], format: 'number' },
  { key: 'travelCost', label: 'هزینه سفر', candidates: ['هزینه سفر', 'هزینه ایاب و ذهاب'], fallback: '0' },
  { key: 'radius', label: 'شعاع مأموریت (کیلومتر)', candidates: ['شعاع مأموریت', 'شعاع ماموریت'], fallback: 'radius', format: 'radius' },
  { key: 'perDiem', label: 'حق مأموریت', candidates: ['حق مأموریت', 'حق ماموریت'], fallback: '0' },
  { key: 'fourGTransfer', label: 'هزینه انتقال برای نصب 4G (ریال)', candidates: ['هزینه انتقال برای نصب 4G (ریال)', 'هزینه انتقال برای نصب 4G'], fallback: '0' },
  { key: 'transportCost', label: 'هزینه تقریبی حمل‌ونقل', candidates: ['هزینه تقریبی حمل و نقل', 'هزینه تقریبی حمل‌ونقل'], fallback: 'transport', format: 'transport' },
  { key: 'accommodationCost', label: 'هزینه اقامت (ریال)', candidates: ['هزینه اقامت (ریال)', 'هزینه اقامت'], fallback: '0' },
  { key: 'vehicle', label: 'نوع وسیله نقلیه', candidates: ['نوع وسیله نقلیه'], fallback: 'شخصی' },
  { key: 'companions', label: 'کاربران (نفرات همراه)', candidates: ['کاربران', 'همراه', 'نفرات همراه', 'همراهان'] },
  { key: 'nodes', label: 'نودها', candidates: ['نودها', 'کد سامانه', 'نام سایت', 'سایت'] },
];
const missionDetailColumnKeys = new Set(['requestType', 'manager', 'missionField', 'supervisor', 'operationsExpert', 'jobDescription', 'travelCost', 'perDiem', 'fourGTransfer', 'accommodationCost']);
const normalizeDigits = (value: string) => value
  .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
  .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
const numericCell = (value: string) => {
  const match = normalizeDigits(value).replace(/[٬,\s]/g, '').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
};
const timeWithMeridiem = (value: string) => {
  const normalized = normalizeDigits(value).trim().replace(/[؛;]/g, ':');
  const match = normalized.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return value;
  const hour = Number(match[1]);
  if (hour > 23) return value;
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour < 12 ? 'AM' : 'PM'}`;
};
const jalaliDate = (value: string) => {
  const normalized = normalizeDigits(value.trim());
  const match = normalized.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!match) return value;
  const year = Number(match[1]);
  if (year < 1700) return value;
  const date = new Date(year, Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
};

type ParsedMissionWorkbook = Pick<RahcomMissionList, 'fileName' | 'sheetName' | 'headers' | 'rows'>;
type MissionDefaultValues = Omit<RahcomMissionDefaults, 'updatedAt'>;
const missionListRowCount = (list: RahcomMissionList | null) =>
  typeof list?.rowCount === 'number'
    ? list.rowCount
    : Array.isArray(list?.rows) ? list.rows.length : 0;
const initialMissionDefaults: MissionDefaultValues = {
  province: provinceId,
  requestType: 'ماموریت',
  provincialManager: 'کیانوش بیرانوند',
  missionField: 'برون شهری عملیاتی',
  provincialOfficeSupervisor: 'علی چنگانی',
  provincialOperationsExpert: 'نیکتا ایزدی کلانتری',
};

function parseMissionWorkbook(fileName: string, workbook: XLSX.WorkBook): ParsedMissionWorkbook {
  const preferredSheet = workbook.Sheets['Data-Rp'];
  const sheetName = preferredSheet ? 'Data-Rp' : workbook.SheetNames[0];
  const sheet = preferredSheet ?? workbook.Sheets[sheetName];
  if (!sheet) throw new Error('برگهٔ گزارش در فایل اکسل پیدا نشد.');
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: '' });
  const maxColumns = Math.max(...matrix.map((row) => row.length));
  const hasGroupedHeaders = (sheet['!merges'] ?? []).some((merge) => merge.s.r === 0 && merge.e.r === 0 && merge.e.c > merge.s.c);
  const provinceHeaderRow = [0, 1].find((rowIndex) =>
    Array.from({ length: maxColumns }, (_, column) => normalize(cellText(matrix[rowIndex]?.[column])))
      .includes(normalize('استان')),
  );
  if (provinceHeaderRow === undefined) throw new Error('ستون استان در فایل اکسل پیدا نشد.');
  const dataStartRow = hasGroupedHeaders ? 2 : provinceHeaderRow + 1;
  if (matrix.length <= dataStartRow) throw new Error('ساختار فایل یا ردیف‌های گزارش معتبر نیست.');
  const populatedColumns = Array.from({ length: maxColumns }, (_, column) => column)
    .filter((column) => matrix.slice(dataStartRow).some((row) => cellText(row[column]) !== ''));
  const provinceColumn = populatedColumns.find((column) => normalize(cellText(matrix[provinceHeaderRow]?.[column])) === normalize('استان'));
  if (provinceColumn === undefined) throw new Error('ستون استان در فایل اکسل پیدا نشد.');

  const headers = populatedColumns.map((column) => {
    const top = cellText(matrix[0]?.[column]);
    const sub = hasGroupedHeaders ? cellText(matrix[1]?.[column]) : '';
    const parent = hasGroupedHeaders ? (sheet['!merges'] ?? []).find((merge) => merge.s.r === 0 && merge.s.c <= column && merge.e.c >= column) : undefined;
    const group = parent ? cellText(matrix[0]?.[parent.s.c]) : top;
    const header = group && sub && normalize(group) !== normalize(sub) ? `${group} — ${sub}` : (sub || group);
    return header || `ستون بدون عنوان (${XLSX.utils.encode_col(column)})`;
  });
  const uniqueHeaders = headers.map((header, index) => headers.indexOf(header) === index ? header : `${header} (${index + 1})`);
  const rows = matrix.slice(dataStartRow).map((row) => populatedColumns.map((column) => cellText(row[column])))
    .filter((row) => row.some(Boolean));
  const provinceIndex = populatedColumns.indexOf(provinceColumn);
  if (!rows.length || rows.some((row) => !['اصفهان', 'isfahan'].includes(normalize(row[provinceIndex] ?? ''))))
    throw new Error('فایل باید فقط شامل گزارش‌های استان اصفهان باشد.');

  return { fileName, sheetName, headers: uniqueHeaders, rows };
}

export default function DocumentsMissionPage() {
  const { locale } = usePreferences();
  const { open: backupActionsOpen, toggle: toggleBackupActions } = useBackupActionsPreference();
  const uploadRef = useRef<HTMLInputElement>(null);
  const [access, setAccess] = useState<RahcomAccess | null>(null);
  const [list, setList] = useState<RahcomMissionList | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [operationError, setOperationError] = useState('');
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [missionYear, setMissionYear] = useState('');
  const [missionMonth, setMissionMonth] = useState('');
  const [missionPerson, setMissionPerson] = useState('');
  const [wrap, setWrap] = useState(false);
  const [showMissionDetailColumns, setShowMissionDetailColumns] = useState(true);
  const [missionDefaults, setMissionDefaults] = useState<MissionDefaultValues>(initialMissionDefaults);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const currentAccess = await rahcomApi.access();
      setAccess(currentAccess);
      if ((currentAccess.selectedProvince ?? currentAccess.province) !== provinceId) {
        setList(null);
        setLoadError(uiMessage(locale, 'rahcomProvinceSelectionRequired'));
        return;
      }
      setList(await rahcomApi.missionList(provinceId));
      try {
        const savedDefaults = await rahcomApi.missionDefaults(provinceId);
        if (savedDefaults) {
          setMissionDefaults(savedDefaults);
        } else {
          setMissionDefaults(initialMissionDefaults);
        }
      } catch {
        setMissionDefaults(initialMissionDefaults);
      }
    } catch {
      setLoadError('بارگذاری گزارش‌های مأموریت ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void refresh(); });
    return () => window.cancelAnimationFrame(frame);
  }, [refresh]);

  const dateColumnIndexes = useMemo(() => (list?.headers ?? []).flatMap((header, index) =>
    normalize(header).includes(normalize('تاریخ')) ? [index] : []), [list]);
  const personColumnIndexes = useMemo(() => (list?.headers ?? []).flatMap((header, index) => {
    const normalized = normalize(header);
    const isMissionPerson = normalized === normalize('مامور') || normalized === normalize('همراه');
    return isMissionPerson ? [index] : [];
  }), [list]);
  const dateParts = (row: string[]) => {
    for (const index of dateColumnIndexes) {
      const match = (row[index] ?? '').match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
      if (match) return { year: match[1], month: String(Number(match[2])).padStart(2, '0') };
    }
    return null;
  };
  const missionYears = useMemo(() => [...new Set((list?.rows ?? []).map(dateParts).filter((value): value is { year: string; month: string } => Boolean(value)).map((value) => value.year))].sort((a, b) => b.localeCompare(a)), [list, dateColumnIndexes]);
  const missionMonths = useMemo(() => [...new Set((list?.rows ?? []).map(dateParts).filter((value): value is { year: string; month: string } => Boolean(value) && (!missionYear || value!.year === missionYear)).map((value) => value.month))].sort(), [list, dateColumnIndexes, missionYear]);
  const missionPeople = useMemo(() => {
    const people = new Map<string, string>();
    for (const row of list?.rows ?? []) {
      for (const index of personColumnIndexes) {
        for (const name of missionPersonNames(row[index] ?? '')) {
          const key = missionPersonKey(name);
          if (!people.has(key)) people.set(key, name);
        }
      }
    }
    return [...people.values()].sort((a, b) => a.localeCompare(b, locale));
  }, [list, personColumnIndexes, locale]);
  const filteredRows = useMemo(() => {
    const search = normalize(query);
    return (list?.rows ?? []).filter((row) => {
      const date = dateParts(row);
      if (missionYear && date?.year !== missionYear) return false;
      if (missionMonth && date?.month !== missionMonth) return false;
      if (missionPerson && !personColumnIndexes.some((index) => missionPersonNames(row[index] ?? '').some((name) => missionPersonKey(name) === missionPersonKey(missionPerson)))) return false;
      return !search || row.some((cell) => normalize(cell).includes(search));
    });
  }, [list, query, missionYear, missionMonth, missionPerson, dateColumnIndexes, personColumnIndexes]);
  const missionColumns = useMemo(() => {
    const sourceHeaders = (list?.headers ?? []).map(normalize);
    const usedIndexes = new Set<number>();
    return missionTableFields.map((field) => {
      const candidates = field.candidates.map(normalize);
      const exact = sourceHeaders.findIndex((header, index) => !usedIndexes.has(index) && candidates.includes(header));
      const partial = exact >= 0 ? -1 : candidates.flatMap((candidate) => candidate.length < 5 ? [] : [sourceHeaders.findIndex((header, index) => !usedIndexes.has(index) && header.includes(candidate))]).find((index) => index >= 0) ?? -1;
      const sourceIndex = exact >= 0 ? exact : partial >= 0 ? partial : undefined;
      if (sourceIndex !== undefined) usedIndexes.add(sourceIndex);
      return { ...field, sourceIndex };
    });
  }, [list]);
  const visibleMissionColumns = showMissionDetailColumns
    ? missionColumns
    : missionColumns.filter(({ key }) => !missionDetailColumnKeys.has(key));
  const missionFieldValue = (row: string[], column: (typeof missionColumns)[number]) => {
    const sourceValue = column.sourceIndex === undefined ? '' : cellText(row[column.sourceIndex]);
    if (sourceValue) {
      if (column.key === 'user' && missionPersonKey(sourceValue) === missionPersonKey('چنگانی')) return 'علی چنگانی';
      if (column.format === 'time') return timeWithMeridiem(sourceValue);
      if (column.key === 'startDate' || column.key === 'endDate') return jalaliDate(sourceValue);
      if (column.format === 'number') {
        const value = numericCell(sourceValue);
        return value === null ? sourceValue : value.toLocaleString(locale);
      }
      return sourceValue;
    }
    if (column.fallback === 'missionField') return missionDefaults.missionField;
    if (column.fallback === 'requestType') return missionDefaults.requestType;
    if (column.fallback === 'provincialManager') return missionDefaults.provincialManager;
    if (column.fallback === 'provincialOfficeSupervisor') return missionDefaults.provincialOfficeSupervisor;
    if (column.fallback === 'provincialOperationsExpert') return missionDefaults.provincialOperationsExpert;
    if (column.fallback === 'radius' || column.fallback === 'transport') {
      const distanceColumn = missionColumns.find((field) => field.key === 'distance');
      const distanceText = distanceColumn?.sourceIndex === undefined ? '' : cellText(row[distanceColumn.sourceIndex]);
      const distance = numericCell(distanceText);
      if (distance === null) return '0';
      const value = column.fallback === 'radius' ? distance / 2 : Math.round((distance * 4000) / 1000) * 1000;
      return value.toLocaleString(locale);
    }
    return column.fallback ?? '';
  };

  const uploadWorkbook = async (file?: File) => {
    if (!file) return;
    setOperationError('');
    setBusy(true);
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const parsed = parseMissionWorkbook(file.name, workbook);
      if (missionListRowCount(list) && !window.confirm(`فهرست فعلی ${missionListRowCount(list)} ردیف دارد. با واردکردن این فایل، فهرست استان اصفهان با ${parsed.rows.length} ردیف جایگزین شود؟`)) return;
      const saved = await rahcomApi.replaceMissionList({ province: provinceId, ...parsed });
      setList({ province: provinceId, ...parsed, rowCount: saved.rowCount, updatedAt: saved.updatedAt });
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'واردکردن فایل انجام نشد.');
    } finally {
      setBusy(false);
    }
  };

  const restoreMissionBackup = async () => {
    if (busy || loading || !canManage) return;
    const token = getAccessToken();
    if (!token) { setOperationError(uiMessage(locale, 'rahcomSystemsLoadError')); return; }
    setOperationError('');
    setBusy(true);
    try {
      const response = await fetch('/api/provinces/isfahan/missions/backup', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) throw new Error(uiMessage(locale, 'rahcomSystemsLoadError'));
      const workbook = XLSX.read(new Uint8Array(await response.arrayBuffer()), { type: 'array' });
      const parsed = parseMissionWorkbook('ESF-missions.xlsx', workbook);
      if (missionListRowCount(list) && !window.confirm(`ÙÙ‡Ø±Ø³Øª ÙØ¹Ù„ÛŒ ${missionListRowCount(list)} Ø±Ø¯ÛŒÙ Ø¯Ø§Ø±Ø¯. Ø¨Ø§ Ø¨Ø§Ø²ÛŒØ§Ø¨ÛŒ Ù¾Ø´ØªÛŒØ¨Ø§Ù† Ø§ØµÙÙ‡Ø§Ù†ØŒ ÙÙ‡Ø±Ø³Øª Ø¬Ø§ÛŒÚ¯Ø²ÛŒÙ† Ø´ÙˆØ¯ØŸ`)) return;
      const saved = await rahcomApi.replaceMissionList({ province: provinceId, ...parsed });
      setList({ province: provinceId, ...parsed, rowCount: saved.rowCount, updatedAt: saved.updatedAt });
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : uiMessage(locale, 'rahcomSystemsLoadError'));
    } finally {
      setBusy(false);
    }
  };

  const downloadWorkbook = (rows = list?.rows) => {
    if (!list || !rows) return;
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([list.headers, ...rows]);
    XLSX.utils.book_append_sheet(workbook, sheet, 'Data-Rp');
    XLSX.writeFile(workbook, 'ESF-missions.xlsx');
  };

  const canManage = Boolean(access?.canManageAssignments);
  const toolbar = <RahcomDataListToolbar
    compactOnNarrow
    count={<>
      <RahcomTableCount label={`${filteredRows.length.toLocaleString(locale)} ${uiMessage(locale, 'hrRequestsMission')}`} title={uiMessage(locale, 'hrRequestsMission')}><span className="inline-flex items-center gap-2"><BriefcaseBusiness size={16} aria-hidden="true" />{filteredRows.length.toLocaleString(locale)}</span></RahcomTableCount>
      <select aria-label="انتخاب سال" value={missionYear} onChange={(event) => setMissionYear(event.target.value)} className="h-9 max-w-36 rounded-full border border-border bg-background px-3 text-sm text-foreground"><option value="">انتخاب سال</option>{missionYears.map((year) => <option key={year} value={year}>{year}</option>)}</select>
      <select aria-label="انتخاب ماه" value={missionMonth} onChange={(event) => setMissionMonth(event.target.value)} className="h-9 max-w-36 rounded-full border border-border bg-background px-3 text-sm text-foreground"><option value="">انتخاب ماه</option>{missionMonths.map((month) => <option key={month} value={month}>{jalaliMonthNames[Number(month) - 1] ?? month}</option>)}</select>
      <select aria-label="انتخاب نفر" value={missionPerson} onChange={(event) => setMissionPerson(event.target.value)} className="h-9 max-w-44 rounded-full border border-border bg-background px-3 text-sm text-foreground"><option value="">همه نفرات</option>{missionPeople.map((person) => <option key={person} value={person}>{person}</option>)}</select>
      <button type="button" aria-pressed={showMissionDetailColumns} aria-label={uiMessage(locale, showMissionDetailColumns ? 'missionHideDetailColumns' : 'missionShowDetailColumns')} title={uiMessage(locale, showMissionDetailColumns ? 'missionHideDetailColumns' : 'missionShowDetailColumns')} onClick={() => setShowMissionDetailColumns((visible) => !visible)} className={showMissionDetailColumns ? 'grid size-9 shrink-0 place-items-center rounded-full border border-primary bg-primary text-black transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary' : 'grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-primary hover:bg-background hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'}><Columns3 size={17} aria-hidden="true" /></button>
    </>}
    wrap={{ label: 'نمایش متن کامل', singleLineLabel: 'نمایش تک‌خطی', pressed: wrap, onToggle: () => setWrap((value) => !value), disabled: !list }}
    download={{ label: uiMessage(locale, 'solarDownloadExcel'), onClick: () => downloadWorkbook(filteredRows), disabled: !list || loading }}
    search={{ value: query, onChange: setQuery, placeholder: uiMessage(locale, 'searchDescription'), label: uiMessage(locale, 'searchDescription'), clearLabel: uiMessage(locale, 'searchClear') }}
    backup={canManage ? {
      open: backupActionsOpen,
      onToggle: toggleBackupActions,
      label: uiMessage(locale, 'rahcomSaveSystemsBackup'),
      controlsId: 'missions-backup-actions',
      save: { label: uiMessage(locale, 'rahcomSaveSystemsBackup'), onClick: () => downloadWorkbook(), disabled: loading || !list },
      restore: { label: uiMessage(locale, 'rahcomRestoreSystemsBackup'), onClick: () => void restoreMissionBackup(), disabled: loading || busy || (access?.selectedProvince ?? access?.province) !== provinceId, busy },
    } : undefined}
  />;

  return <main dir={getLocaleDirection(locale)} className="h-full min-h-0 w-full min-w-0">
    <input ref={uploadRef} type="file" accept=".xlsx,.xls" className="sr-only" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void uploadWorkbook(file); }} />
    <RahcomDataListLayout
      dir={getLocaleDirection(locale)} toolbar={toolbar} compactToolbarSpacing isLoading={loading}
      loadingMessage={uiMessage(locale, 'reportsLoading')} error={loadError}
      emptyMessage={uiMessage(locale, query.trim() ? 'searchNoResults' : 'rahcomRoadListNoData')} hasRows={filteredRows.length > 0}
      beforeResults={operationError ? <p role="alert" className="rounded-xl border border-destructive/30 p-3 text-sm text-destructive">{operationError}</p> : undefined}
    >
      <RahcomTable className="rahcom-sticky-table w-full min-w-max text-sm">
        <thead className="bg-muted/50"><tr>
          <th className="whitespace-nowrap p-3 text-center align-middle">{uiMessage(locale, 'rahcomRowNumber')}</th>
          <th className="w-9 whitespace-nowrap px-1 py-3 text-center"><RahcomInfoHeader icon="mission" /></th>
          {visibleMissionColumns.map(({ key, label }) => <th key={key} className="whitespace-nowrap p-3 text-start">{label}</th>)}
        </tr></thead>
        <tbody>{filteredRows.map((row, rowIndex) => <tr key={`${row[0] ?? 'mission'}-${rowIndex}`} className="border-t border-border text-foreground hover:bg-muted/40">
          <td className="p-2 text-center tabular-nums">{(rowIndex + 1).toLocaleString(locale)}</td>
          <td className="w-9 px-1 py-1 text-center"><RahcomRowInfo icon="mission" title={`${uiMessage(locale, 'hrRequestsMission')} ${missionFieldValue(row, missionColumns[0]) || ''}`.trim()} fields={missionColumns.map((column) => ({ label: column.label, value: missionFieldValue(row, column) || '—' }))} /></td>
          {visibleMissionColumns.map((column) => { const value = missionFieldValue(row, column); return <td key={column.key} className={`max-w-72 p-2 ${wrap ? 'whitespace-normal' : 'truncate whitespace-nowrap'}`} title={value}>{value || '—'}</td>; })}
        </tr>)}</tbody>
      </RahcomTable>
    </RahcomDataListLayout>
  </main>;
}
