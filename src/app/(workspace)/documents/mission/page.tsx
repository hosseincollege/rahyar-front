'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import * as XLSX from 'xlsx';
import type { Row as ExcelRow } from 'exceljs';
import { BriefcaseBusiness, TableProperties } from 'lucide-react';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { RahcomDataListLayout, RahcomDataListToolbar } from '@/components/windows/data-list-layout';
import { RahcomTableCount } from '@/components/windows/table';
import { RahcomTable } from '@/components/windows/table';
import { getRahcomMissionPopupFields, rahcomMissionPopupSourceHeaders, type RahcomMissionPopupField } from '@/components/windows/mission';
import { RahcomInfoHeader, RahcomRowInfo } from '@/app/(workspace)/rahcom/_shared/rahcom-row-info';
import { RahcomDialog } from '@/components/windows/rahcom-dialog';
import { useBackupActionsPreference } from '@/components/windows/use-backup-actions-preference';
import { developmentApi } from '@/lib/api/development-api';
import { saveProvinceWorkbookBackup } from '@/lib/api/province-workbook-backup';
import { uiMessage } from '@/lib/ui-messages';
import { getAccessToken } from '@/lib/api-client';
import { rahcomApi, type RahcomAccess, type RahcomMissionDefaults, type RahcomMissionList } from '@/lib/api/rahcom/rahcom-api';
import { workflowApi, type MissionWorkflowStatus } from '@/lib/api/workflow-api';
import { captureMissionNumberFromCrm, completeMissionNumberHandoff, transferMissionToCrm } from '@/lib/rahcom/mission-crm-extension';

const provinceId = 'isfahan';
const normalize = (value: string) => value.trim().normalize('NFKC')
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c\u200f]/g, '').toLocaleLowerCase();
const cellText = (value: unknown) => value == null ? '' : String(value).trim();
const jalaliMonthNames = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const missionPersonKey = (value: string) => normalize(value).replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و');
const canonicalMissionPerson = (value: string) => missionPersonKey(value) === missionPersonKey('حسین مهرزادی منش') ? 'حسین مهزادی منش' : value.trim();
const missionPersonSeparators = /[,\u060c;\u061b+\.\n?\u061f]+/;
const missionParticipantNames = (value: string) => value.split(missionPersonSeparators).map(canonicalMissionPerson).filter(Boolean);
const missionPersonNames = (value: string) => value
  .split(missionPersonSeparators)
  .map((name) => name.trim().replace(/^(جناب|آقای|اقای)\s*/u, '').trim())
  .filter((name) => {
    const key = missionPersonKey(name);
    return name && !((key.includes(missionPersonKey('مامور')) && key.includes(missionPersonKey('همراه')))
      || key.includes(missionPersonKey('راننده بالابر'))
      || key.includes(missionPersonKey('همکار تهران')));
  });
type MissionTableField = { key: string; label: string; candidates: string[]; fallback?: string; format?: 'time' | 'number' | 'radius' | 'transport'; sourceIndexes?: number[] };
const missionTableFields: MissionTableField[] = [
  { key: 'missionNumber', label: 'شماره', candidates: ['شماره مأموریت', 'شماره ماموریت', 'شماره درخواست مأموریت', 'شماره درخواست ماموریت', 'شناسه مأموریت', 'شناسه ماموریت', 'کد مأموریت', 'کد ماموریت', 'شماره'] },
  { key: 'province', label: 'استان', candidates: ['استان'], fallback: 'اصفهان' },
  { key: 'requestType', label: 'نوع درخواست', candidates: ['نوع درخواست مأموریت', 'نوع درخواست ماموریت'], fallback: 'requestType' },
  { key: 'manager', label: 'مدیر', candidates: ['مدیر', 'مدیر استان'], fallback: 'provincialManager' },
  { key: 'description', label: 'توضیحات', candidates: ['توضیحات تکمیلی کارشناس', 'شرح فعالیت', 'توضیحات'] },
  { key: 'user', label: 'کاربر', candidates: ['همکار', 'نام همکار', 'کاربر', 'نام نفرات مراجعه کننده', 'مامور'] },
  { key: 'missionField', label: 'زمینه مأموریت', candidates: ['زمینه مأموریت', 'زمینه ماموریت'], fallback: 'missionField' },
  { key: 'startDate', label: 'شروع مأموریت', candidates: ['شروع مأموریت', 'تاریخ شروع مأموریت', 'تاریخ مأموریت', 'تاریخ ماموریت', 'تاریخ رفت', 'تاریخ'] },
  { key: 'startTime', label: 'ساعت شروع', candidates: ['ساعت شروع مأموریت', 'ساعت شروع', 'ساعت رفت'], format: 'time' },
  { key: 'endDate', label: 'پایان مأموریت', candidates: ['پایان مأموریت', 'تاریخ پایان مأموریت', 'تاریخ برگشت'] },
  { key: 'endTime', label: 'ساعت پایان', candidates: ['ساعت پایان مأموریت', 'ساعت پایان', 'ساعت برگشت'], format: 'time' },
  { key: 'originProvince', label: 'استان مبدأ', candidates: ['استان مبدأ', 'استان مبدا', 'استان'], fallback: 'اصفهان' },
  { key: 'originCity', label: 'شهر مبدأ', candidates: ['شهر مبدأ', 'شهر مبدا'], fallback: 'اصفهان' },
  { key: 'destinationProvince', label: 'استان مقصد', candidates: ['استان مقصد'], fallback: 'اصفهان' },
  { key: 'destinationCity', label: 'شهر مقصد', candidates: ['شهر مقصد', 'مقصد'], fallback: 'اصفهان' },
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
const missionPersonHeaderCandidates = new Set(missionTableFields
  .filter(({ key }) => key === 'user' || key === 'companions')
  .flatMap(({ candidates }) => candidates.map(normalize)));
const missionDetailColumnKeys = new Set(['province', 'requestType', 'manager', 'missionField', 'originProvince', 'originCity', 'destinationProvince', 'supervisor', 'operationsExpert', 'jobDescription', 'travelCost', 'perDiem', 'fourGTransfer', 'accommodationCost', 'vehicle']);
const missionCreateFieldKeys = ['missionNumber', 'requestType', 'manager', 'description', 'user', 'missionField', 'startDate', 'startTime', 'endDate', 'endTime', 'originProvince', 'originCity', 'destinationProvince', 'destinationCity', 'supervisor', 'operationsExpert', 'jobDescription', 'distance', 'travelCost', 'perDiem', 'fourGTransfer', 'accommodationCost', 'vehicle', 'companions', 'nodes'] as const;
type MissionCreateFieldKey = typeof missionCreateFieldKeys[number];
const missionCreateSourceHeaders: Record<MissionCreateFieldKey, string> = {
  missionNumber: 'شماره مأموریت', requestType: 'نوع درخواست مأموریت', manager: 'مدیر', description: 'توضیحات', user: 'کاربر',
  missionField: 'زمینه مأموریت', startDate: 'تاریخ رفت', startTime: 'ساعت شروع', endDate: 'تاریخ برگشت', endTime: 'ساعت پایان',
  originProvince: 'استان مبدأ', originCity: 'شهر مبدأ', destinationProvince: 'استان مقصد', destinationCity: 'شهر مقصد',
  supervisor: 'سرپرست دفتر استان', operationsExpert: 'کارشناس عملیات استان', jobDescription: 'توضیحات شغلی',
  distance: 'مجموع تقریبی مسافت (کیلومتر)', travelCost: 'هزینه سفر', perDiem: 'حق مأموریت',
  fourGTransfer: 'هزینه انتقال برای نصب 4G (ریال)', accommodationCost: 'هزینه اقامت (ریال)', vehicle: 'نوع وسیله نقلیه',
  companions: 'کاربران', nodes: 'نودها',
};
const normalizeDigits = (value: string) => value
  .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
  .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
const parseMissionDate = (value: string) => {
  const match = normalizeDigits(value).match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year: String(year), month: String(month).padStart(2, '0'), day };
};
const currentJalaliDate = () => {
  const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const values = Object.fromEntries(parts.filter(({ type }) => ['year', 'month', 'day'].includes(type)).map(({ type, value }) => [type, value]));
  return `${values['year']}/${values['month']}/${values['day']}`;
};
const missionStatusHeader = 'وضعیت';
const missionStatusLabel = (status: MissionWorkflowStatus) => {
  const labels: Record<string, string> = {
    owner_review: 'بررسی صاحب مأموریت', manager_approval: 'شماره‌گذاری و تأیید مدیر', accounting_transfer: 'ارجاع به حسابداری',
    payment: 'ثبت پرداخت', completed: 'تکمیل‌شده', returned: 'بازگشت برای اصلاح', rejected: 'ردشده',
  };
  return labels[status.currentStep] ?? (status.status === 'IN_PROGRESS' ? 'در جریان' : status.status);
};
const missionPeopleKey = (primary: string, companions: string) => [...missionParticipantNames(primary), ...missionParticipantNames(companions)]
  .map(missionPersonKey).sort().join(',');
const missionStatusKey = (date: string, description: string, people: string) => `${normalizeDigits(date).replace(/[\\/.\\-]/g, '')}|${normalize(description)}|${people}`;
function missionStatusSnapshot(list: RahcomMissionList, statuses: MissionWorkflowStatus[]) {
  const headers = [...list.headers];
  let statusIndex = headers.findIndex((header) => normalize(header) === normalize(missionStatusHeader));
  if (statusIndex < 0) { statusIndex = headers.length; headers.push(missionStatusHeader); }
  const preferredIndexes = (candidates: string[]) => headers.flatMap((header, index) =>
    candidates.some((candidate) => normalize(header) === normalize(candidate)) ? [index] : []);
  const dateIndexes = preferredIndexes(['شروع مأموریت', 'تاریخ شروع مأموریت', 'تاریخ مأموریت', 'تاریخ ماموریت', 'تاریخ رفت', 'تاریخ']);
  const descriptionIndexes = preferredIndexes(['توضیحات تکمیلی کارشناس', 'شرح فعالیت', 'توضیحات']);
  const userIndexes = preferredIndexes(['همکار', 'نام همکار', 'کاربر', 'نام نفرات مراجعه کننده', 'مامور']);
  const companionIndexes = preferredIndexes(['کاربران', 'همراه', 'نفرات همراه', 'همراهان']);
  const rowKey = (row: string[]) => {
    const date = dateIndexes.map((index) => cellText(row[index])).find((value) => /\d{4}[/-]\d{1,2}[/-]\d{1,2}/.test(normalizeDigits(value))) ?? '';
    const description = descriptionIndexes.map((index) => cellText(row[index])).find(Boolean) ?? '';
    const user = userIndexes.map((index) => cellText(row[index])).find(Boolean) ?? '';
    const companions = companionIndexes.map((index) => cellText(row[index])).find(Boolean) ?? '';
    const people = missionPeopleKey(user, companions);
    return date && description && people ? missionStatusKey(date, description, people) : '';
  };
  const rowCounts = new Map<string, number>();
  list.rows.forEach((row) => { const key = rowKey(row); if (key) rowCounts.set(key, (rowCounts.get(key) ?? 0) + 1); });
  const latestByKey = new Map<string, MissionWorkflowStatus>();
  for (const status of statuses) {
    const people = missionPeopleKey(status.ownerName, status.payload.companions ?? '');
    const key = missionStatusKey(status.payload.startDate ?? '', status.payload.description ?? '', people);
    if (status.payload.startDate && status.payload.description && people && !latestByKey.has(key)) latestByKey.set(key, status);
  }
  let changed = headers.length !== list.headers.length;
  const rows = list.rows.map((source) => {
    const row = [...source];
    while (row.length < headers.length) row.push('');
    const key = rowKey(row);
    const latest = key && rowCounts.get(key) === 1 ? latestByKey.get(key) : undefined;
    const value = latest ? missionStatusLabel(latest) : cellText(row[statusIndex]);
    if (row[statusIndex] !== value) { row[statusIndex] = value; changed = true; }
    return row;
  });
  return { headers, rows, changed };
}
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
  const refreshSequence = useRef(0);
  const dateFiltersInitialized = useRef(false);
  const [access, setAccess] = useState<RahcomAccess | null>(null);
  const [selectedProvince, setSelectedProvince] = useState('');
  const [list, setList] = useState<RahcomMissionList | null>(null);
  const [workflowStatuses, setWorkflowStatuses] = useState<MissionWorkflowStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [operationError, setOperationError] = useState('');
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [missionYear, setMissionYear] = useState('');
  const [missionMonth, setMissionMonth] = useState('');
  const [missionPerson, setMissionPerson] = useState('');
  const [wrap, setWrap] = useState(false);
  const [hideMissionDetailColumns, setHideMissionDetailColumns] = useState(true);
  const [missionDefaults, setMissionDefaults] = useState<MissionDefaultValues>(initialMissionDefaults);
  const [addMissionOpen, setAddMissionOpen] = useState(false);
  const [newMissionValues, setNewMissionValues] = useState<Record<MissionCreateFieldKey, string>>(() => Object.fromEntries(missionCreateFieldKeys.map((key) => [key, ''])) as Record<MissionCreateFieldKey, string>);
  const [addMissionError, setAddMissionError] = useState('');

  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    setLoading(true);
    setLoadError('');
    try {
      const currentAccess = await rahcomApi.access();
      if (sequence !== refreshSequence.current) return;
      setAccess(currentAccess);
      const accessProvince = currentAccess.selectedProvince ?? currentAccess.province ?? '';
      if (!selectedProvince) {
        setSelectedProvince(accessProvince);
        setList(null);
        return;
      }
      if (accessProvince !== selectedProvince || selectedProvince !== provinceId) {
        setList(null);
        setLoadError(uiMessage(locale, 'rahcomProvinceSelectionRequired'));
        return;
      }
      const [missionList, statuses] = await Promise.all([rahcomApi.missionList(provinceId), workflowApi.missionStatuses(provinceId)]);
      if (sequence !== refreshSequence.current) return;
      setWorkflowStatuses(statuses);
      if (missionList) {
        const snapshot = missionStatusSnapshot(missionList, statuses);
        if (snapshot.changed && currentAccess.canManageAssignments) {
          const saved = await rahcomApi.replaceMissionList({ province: provinceId, fileName: missionList.fileName, sheetName: missionList.sheetName, headers: snapshot.headers, rows: snapshot.rows });
          if (sequence !== refreshSequence.current) return;
          setList({ ...missionList, headers: snapshot.headers, rows: snapshot.rows, rowCount: saved.rowCount, updatedAt: saved.updatedAt });
        } else {
          setList({ ...missionList, headers: snapshot.headers, rows: snapshot.rows, rowCount: snapshot.rows.length });
        }
      } else {
        setList(null);
      }
      try {
        const savedDefaults = await rahcomApi.missionDefaults(provinceId);
        if (sequence !== refreshSequence.current) return;
        if (savedDefaults) {
          setMissionDefaults(savedDefaults);
        } else {
          setMissionDefaults(initialMissionDefaults);
        }
      } catch {
        setMissionDefaults(initialMissionDefaults);
      }
    } catch {
      if (sequence === refreshSequence.current) setLoadError('بارگذاری گزارش‌های مأموریت ناموفق بود.');
    } finally {
      if (sequence === refreshSequence.current) setLoading(false);
    }
  }, [locale, selectedProvince]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void refresh(); });
    return () => window.cancelAnimationFrame(frame);
  }, [refresh]);

  useEffect(() => {
    const onProvinceChange = (event: Event) => {
      const province = (event as CustomEvent<{ province?: string }>).detail?.province;
      if (!province) return;
      refreshSequence.current += 1;
      setSelectedProvince(province);
      setList(null);
      setLoading(province === provinceId);
      setLoadError(province === provinceId ? '' : uiMessage(locale, 'rahcomProvinceSelectionRequired'));
      if (province === provinceId) void refresh();
    };
    window.addEventListener('rahyar:province-change', onProvinceChange);
    return () => window.removeEventListener('rahyar:province-change', onProvinceChange);
  }, [locale, refresh]);

  const dateColumnIndexes = useMemo(() => (list?.headers ?? []).flatMap((header, index) =>
    normalize(header).includes(normalize('تاریخ')) ? [index] : []), [list]);
  const startDateColumnIndexes = useMemo(() => {
    const headers = list?.headers ?? [];
    const candidates = missionTableFields.find(({ key }) => key === 'startDate')?.candidates.map(normalize) ?? [];
    const specificCandidates = candidates.filter((candidate) => candidate !== normalize('تاریخ'));
    const matches = specificCandidates.flatMap((candidate) => headers.flatMap((header, index) => {
      const normalized = normalize(header);
      return normalized === candidate || normalized.includes(candidate) ? [index] : [];
    }));
    return [...new Set(matches.length ? matches : dateColumnIndexes)];
  }, [list, dateColumnIndexes]);
  const missionDateColumnIndexes = startDateColumnIndexes.length ? startDateColumnIndexes : dateColumnIndexes;
  const personColumnIndexes = useMemo(() => (list?.headers ?? []).flatMap((header, index) => {
    const normalized = normalize(header);
    const isMissionPerson = missionPersonHeaderCandidates.has(normalized)
      || [...missionPersonHeaderCandidates].some((candidate) => candidate.length >= 6 && normalized.includes(candidate));
    return isMissionPerson ? [index] : [];
  }), [list]);
  const dateParts = (row: string[]) => {
    return missionDateColumnIndexes.map((index) => parseMissionDate(row[index] ?? '')).find((value) => value !== null) ?? null;
  };
  const missionYears = useMemo(() => [...new Set((list?.rows ?? []).map(dateParts).filter((value): value is NonNullable<ReturnType<typeof parseMissionDate>> => Boolean(value)).map((value) => value.year))].sort((a, b) => Number(b) - Number(a)), [list, missionDateColumnIndexes]);
  const missionMonthsByYear = useMemo(() => {
    const months = new Map<string, Set<string>>();
    for (const row of list?.rows ?? []) {
      const date = dateParts(row);
      if (!date) continue;
      const values = months.get(date.year) ?? new Set<string>();
      values.add(date.month);
      months.set(date.year, values);
    }
    return new Map([...months].map(([year, values]) => [year, [...values].sort((a, b) => Number(a) - Number(b))]));
  }, [list, missionDateColumnIndexes]);
  const missionMonths = missionMonthsByYear.get(missionYear) ?? [];
  useEffect(() => {
    if (!missionYears.length) {
      if (list && !dateFiltersInitialized.current) {
        setMissionYear('');
        setMissionMonth('');
      }
      return;
    }
    if (!dateFiltersInitialized.current) {
      const latestYear = missionYears[0];
      dateFiltersInitialized.current = true;
      setMissionYear(latestYear);
      setMissionMonth(missionMonthsByYear.get(latestYear)?.slice(-1)[0] ?? '');
      return;
    }
    if (missionYear && !missionYears.includes(missionYear)) {
      const latestYear = missionYears[0];
      setMissionYear(latestYear);
      setMissionMonth(missionMonthsByYear.get(latestYear)?.slice(-1)[0] ?? '');
      return;
    }
    const availableMonths = missionMonthsByYear.get(missionYear) ?? [];
    if ((!missionYear && missionMonth) || (missionYear && missionMonth && !availableMonths.includes(missionMonth))) setMissionMonth('');
  }, [list, missionYears, missionMonthsByYear, missionYear, missionMonth]);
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
  const filteredRowEntries = useMemo(() => {
    const search = normalize(query);
    return (list?.rows ?? []).map((row, index) => ({ row, index, date: dateParts(row) })).filter(({ row, date }) => {
      if (missionYear && date?.year !== missionYear) return false;
      if (missionMonth && date?.month !== missionMonth) return false;
      if (missionPerson && !personColumnIndexes.some((index) => missionPersonNames(row[index] ?? '').some((name) => missionPersonKey(name) === missionPersonKey(missionPerson)))) return false;
      return !search || row.some((cell) => normalize(cell).includes(search));
    }).sort((left, right) => {
      if (!left.date) return right.date ? 1 : left.index - right.index;
      if (!right.date) return -1;
      return Number(left.date.year) - Number(right.date.year)
        || Number(left.date.month) - Number(right.date.month)
        || left.date.day - right.date.day
        || left.index - right.index;
    });
  }, [list, query, missionYear, missionMonth, missionPerson, missionDateColumnIndexes, personColumnIndexes]);
  const filteredRows = useMemo(() => filteredRowEntries.map(({ row }) => row), [filteredRowEntries]);
  const missionColumns = useMemo(() => {
    const sourceHeaders = (list?.headers ?? []).map(normalize);
    const exactSourceIndexes = new Set(missionTableFields.flatMap((field) => {
      const candidates = field.candidates.map(normalize);
      return sourceHeaders.flatMap((header, index) => candidates.includes(header) ? [index] : []);
    }));
    const usedIndexes = new Set<number>();
    return missionTableFields.map((field) => {
      const candidates = field.candidates.map(normalize);
      // A workbook can contain multiple report layouts side by side. Map every
      // matching column, in candidate priority order, so each row can use the
      // populated field from its own layout (for example, شرح فعالیت vs توضیحات).
      const sourceIndexes = candidates.flatMap((candidate) => sourceHeaders.flatMap((header, index) => {
        const exact = candidate === header;
        const partial = candidate.length >= 6 && header.includes(candidate)
          && !exactSourceIndexes.has(index) && !usedIndexes.has(index);
        if (partial) usedIndexes.add(index);
        return exact || partial ? [index] : [];
      }));
      return { ...field, sourceIndex: sourceIndexes[0], sourceIndexes };
    });
  }, [list]);
  const visibleMissionColumns = hideMissionDetailColumns
    ? missionColumns.filter(({ key }) => !missionDetailColumnKeys.has(key))
    : missionColumns;
  const missionFieldValue = (row: string[], column: (typeof missionColumns)[number]) => {
    if (column.key === 'province') return 'اصفهان';
    let sourceValue = (column.sourceIndexes ?? (column.sourceIndex === undefined ? [] : [column.sourceIndex]))
      .map((index) => cellText(row[index]))
      .find(Boolean) ?? '';
    if (!sourceValue && column.key === 'user') {
      const userHeaders = new Set(['همکار', 'نام همکار', 'کاربر', 'نام نفرات مراجعه کننده', 'مامور'].map(normalize));
      sourceValue = (list?.headers ?? []).flatMap((header, index) => userHeaders.has(normalize(header)) ? [cellText(row[index])] : []).find(Boolean) ?? '';
    }
    if (!sourceValue && column.key === 'startDate') {
      const headers = list?.headers ?? [];
      const preferred = ['شروع مأموریت', 'تاریخ شروع مأموریت', 'تاریخ مأموریت', 'تاریخ ماموریت', 'تاریخ رفت', 'تاریخ'].map(normalize);
      const indexes = headers.flatMap((header, index) => {
        const normalized = normalize(header);
        return normalized.includes(normalize('تاریخ')) && !normalized.includes(normalize('پایان')) && !normalized.includes(normalize('برگشت'))
          ? [{ index, rank: preferred.indexOf(normalized) < 0 ? preferred.length : preferred.indexOf(normalized) }]
          : [];
      }).sort((a, b) => a.rank - b.rank);
      sourceValue = indexes.map(({ index }) => cellText(row[index])).find((value) => /\d{4}[/-]\d{1,2}[/-]\d{1,2}/.test(value)) ?? '';
    }
    if (sourceValue) {
      if (column.key === 'user' && missionPersonKey(sourceValue) === missionPersonKey('چنگانی')) return 'علی چنگانی';
      if (column.key === 'user' || column.key === 'companions') return missionParticipantNames(sourceValue).join('، ');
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

  const missionTransferField = (row: string[], key: string) => {
    const column = missionColumns.find((candidate) => candidate.key === key);
    if (!column) return '';
    if (key === 'radius') {
      const distanceColumn = missionColumns.find((candidate) => candidate.key === 'distance');
      const distanceIndexes = distanceColumn?.sourceIndexes ?? (distanceColumn?.sourceIndex === undefined ? [] : [distanceColumn.sourceIndex]);
      const distance = numericCell(distanceIndexes.map((index) => cellText(row[index])).find(Boolean) ?? '');
      return distance === null ? '' : String(distance / 2);
    }
    const indexes = column.sourceIndexes ?? (column.sourceIndex === undefined ? [] : [column.sourceIndex]);
    const sourceValue = indexes.map((index) => cellText(row[index])).find(Boolean) ?? '';
    if (sourceValue) {
      if (column.format === 'time') return timeWithMeridiem(sourceValue);
      if (key === 'startDate' || key === 'endDate') return jalaliDate(sourceValue);
      if (column.format === 'number') return String(numericCell(sourceValue) ?? sourceValue);
      if (key === 'user' || key === 'companions') return missionParticipantNames(sourceValue).join('، ');
      return sourceValue.trim();
    }
    // Reuse the same configured defaults shown in the mission table. This
    // includes zero-cost defaults, the default vehicle, and derived values.
    return column.fallback !== undefined ? missionFieldValue(row, column) : '';
  };

  const saveMissionRow = async (sourceIndex: number, fields: RahcomMissionPopupField[]) => {
    if (!list || selectedProvince !== provinceId || !canManage) throw new Error('ویرایش مأموریت در دسترس نیست.');
    if (sourceIndex < 0 || sourceIndex >= list.rows.length) throw new Error('رکورد مأموریت پیدا نشد؛ فهرست را دوباره بارگذاری کنید.');
    const editedDate = normalizeDigits(fields.find((field) => field.key === 'startDate')?.value ?? '').trim().replace(/[.\-]/g, '/');
    const editedPeople = [...new Set([
      ...missionParticipantNames(fields.find((field) => field.key === 'user')?.value ?? ''),
      ...missionParticipantNames(fields.find((field) => field.key === 'companions')?.value ?? ''),
    ].map((person) => ({ person, key: missionPersonKey(person) })).filter((item) => item.key))];
    const dateColumn = missionColumns.find((column) => column.key === 'startDate');
    const dateIndexes = dateColumn?.sourceIndexes ?? (dateColumn?.sourceIndex === undefined ? [] : [dateColumn.sourceIndex]);
    const originalDate = dateIndexes.map((index) => cellText(list.rows[sourceIndex][index])).find(Boolean) ?? '';
    const originalPeople = missionPeopleKey(
      missionFieldValue(list.rows[sourceIndex], missionColumns.find((column) => column.key === 'user')!),
      missionFieldValue(list.rows[sourceIndex], missionColumns.find((column) => column.key === 'companions')!),
    );
    const editedPeopleKey = missionPeopleKey(
      fields.find((field) => field.key === 'user')?.value ?? '',
      fields.find((field) => field.key === 'companions')?.value ?? '',
    );
    const assignmentChanged = normalizeDigits(originalDate).trim().replace(/[.\-]/g, '/') !== editedDate
      || originalPeople !== editedPeopleKey;
    if (editedDate && dateColumn && assignmentChanged) {
      for (let rowIndex = 0; rowIndex < list.rows.length; rowIndex += 1) {
        if (rowIndex === sourceIndex) continue;
        const otherDate = dateIndexes.map((index) => cellText(list.rows[rowIndex][index])).find(Boolean);
        if (normalizeDigits(otherDate ?? '').trim().replace(/[.\-]/g, '/') !== editedDate) continue;
        const otherPeople = missionColumns
          .filter((column) => column.key === 'user' || column.key === 'companions')
          .flatMap((column) => missionParticipantNames(missionFieldValue(list.rows[rowIndex], column)))
          .map(missionPersonKey);
        const collision = editedPeople.find((item) => otherPeople.includes(item.key));
        if (collision) throw new Error(`برای ${collision.person} در تاریخ ${editedDate} مأموریت دیگری ثبت شده است. برای هر نفر در هر روز فقط یک مأموریت قابل ثبت است.`);
      }
    }
    setOperationError('');
    setBusy(true);
    try {
      const headers = [...list.headers];
      const rows = list.rows.map((sourceRow) => [...sourceRow]);
      const targetRow = rows[sourceIndex];
      for (const field of fields) {
        const column = missionColumns.find((candidate) => candidate.key === field.key);
        const candidateIndexes = column?.sourceIndexes ?? (column?.sourceIndex === undefined ? [] : [column.sourceIndex]);
        let targetIndex = candidateIndexes.find((index) => cellText(list.rows[sourceIndex][index]));
        if (targetIndex === undefined) targetIndex = candidateIndexes[0];
        if (targetIndex === undefined) {
          const header = rahcomMissionPopupSourceHeaders[field.key];
          targetIndex = headers.findIndex((value) => normalize(value) === normalize(header));
          if (targetIndex < 0) {
            targetIndex = headers.length;
            headers.push(header);
            for (const sourceRow of rows) sourceRow.push('');
          }
        }
        const value = field.key === 'startDate' ? normalizeDigits(field.value).trim() : field.value;
        targetRow[targetIndex] = value;
      }
      const snapshot = missionStatusSnapshot({ ...list, headers, rows }, workflowStatuses);
      const saved = await rahcomApi.replaceMissionList({ province: provinceId, fileName: list.fileName, sheetName: list.sheetName, headers: snapshot.headers, rows: snapshot.rows });
      setList({ ...list, headers: snapshot.headers, rows: snapshot.rows, rowCount: saved.rowCount, updatedAt: saved.updatedAt });
    } finally {
      setBusy(false);
    }
  };

  const openAddMission = () => {
    const today = currentJalaliDate();
    setNewMissionValues({
      missionNumber: '', requestType: missionDefaults.requestType, manager: missionDefaults.provincialManager,
      description: '', user: '', missionField: missionDefaults.missionField, startDate: today, startTime: '08:00 AM',
      endDate: today, endTime: '05:00 PM', originProvince: 'اصفهان', originCity: 'اصفهان',
      destinationProvince: 'اصفهان', destinationCity: 'اصفهان', supervisor: missionDefaults.provincialOfficeSupervisor,
      operationsExpert: missionDefaults.provincialOperationsExpert, jobDescription: 'رهکام', distance: '',
      travelCost: '', perDiem: '', fourGTransfer: '', accommodationCost: '', vehicle: 'شخصی', companions: '', nodes: '',
    });
    setAddMissionError('');
    setAddMissionOpen(true);
  };

  const addMission = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canManage || selectedProvince !== provinceId || busy) return;
    const startDate = normalizeDigits(newMissionValues.startDate).trim();
    const parsedDate = parseMissionDate(startDate);
    const endDate = normalizeDigits(newMissionValues.endDate).trim();
    if (!parsedDate || (endDate && !parseMissionDate(endDate))) { setAddMissionError(uiMessage(locale, 'missionCreateDateRequired')); return; }
    if (!missionParticipantNames(newMissionValues.user).length) { setAddMissionError(uiMessage(locale, 'missionCreateUserRequired')); return; }
    if (!newMissionValues.description.trim()) { setAddMissionError(uiMessage(locale, 'missionCreateDescriptionRequired')); return; }

    setAddMissionError('');
    setBusy(true);
    try {
      const base: RahcomMissionList = list ?? {
        province: provinceId, fileName: 'ESF-missions.xlsx', sheetName: 'Data-Rp',
        headers: [], rows: [], rowCount: 0, updatedAt: new Date().toISOString(),
      };
      const headers = [...base.headers];
      const rows = base.rows.map((sourceRow) => Array.from({ length: headers.length }, (_, index) => sourceRow[index] ?? ''));
      const ensureColumn = (header: string) => {
        let index = headers.findIndex((value) => normalize(value) === normalize(header));
        if (index < 0) {
          index = headers.length;
          headers.push(header);
          rows.forEach((sourceRow) => sourceRow.push(''));
        }
        return index;
      };
      const provinceIndex = headers.findIndex((header) => normalize(header) === normalize('استان') || normalize(header) === 'province');
      const targetProvinceIndex = provinceIndex < 0 ? ensureColumn('استان') : provinceIndex;
      const targetRow = Array.from({ length: headers.length }, () => '');
      targetRow[targetProvinceIndex] = 'اصفهان';

      for (const key of missionCreateFieldKeys) {
        const rawValue = newMissionValues[key].trim();
        if (!rawValue) continue;
        const mappedColumn = missionColumns.find((column) => column.key === key);
        const sourceIndexes = mappedColumn?.sourceIndexes ?? (mappedColumn?.sourceIndex === undefined ? [] : [mappedColumn.sourceIndex]);
        let targetIndex = sourceIndexes.find((index) => headers[index] !== undefined);
        if (targetIndex === undefined) {
          const field = missionTableFields.find((candidate) => candidate.key === key);
          targetIndex = field?.candidates.flatMap((candidate) => headers.flatMap((header, index) => normalize(header) === normalize(candidate) ? [index] : []))[0];
        }
        if (targetIndex === undefined) targetIndex = ensureColumn(missionCreateSourceHeaders[key]);
        let value = key === 'startDate' || key === 'endDate' ? normalizeDigits(rawValue) : rawValue;
        if (key === 'startDate' || key === 'endDate') {
          const date = parseMissionDate(value);
          if (date) value = `${date.year}/${date.month}/${String(date.day).padStart(2, '0')}`;
        }
        if (key === 'user') value = missionParticipantNames(value).join('، ');
        if (key === 'companions') value = missionParticipantNames(value).join('، ');
        targetRow[targetIndex] = value;
      }

      const nextRows = [...rows, Array.from({ length: headers.length }, (_, index) => targetRow[index] ?? '')];
      const snapshot = missionStatusSnapshot({ ...base, headers, rows: nextRows }, workflowStatuses);
      const saved = await rahcomApi.replaceMissionList({ province: provinceId, fileName: base.fileName, sheetName: base.sheetName, headers: snapshot.headers, rows: snapshot.rows });
      setList({ ...base, headers: snapshot.headers, rows: snapshot.rows, rowCount: saved.rowCount, updatedAt: saved.updatedAt });
      setMissionYear(parsedDate.year);
      setMissionMonth(parsedDate.month);
      setMissionPerson(missionParticipantNames(newMissionValues.user)[0] ?? '');
      setAddMissionOpen(false);
    } catch (error) {
      setAddMissionError(error instanceof Error ? error.message : uiMessage(locale, 'missionCreateFailed'));
    } finally {
      setBusy(false);
    }
  };

  const uploadWorkbook = async (file?: File) => {
    if (!file || selectedProvince !== provinceId) return;
    setOperationError('');
    setBusy(true);
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const parsed = parseMissionWorkbook(file.name, workbook);
      if (missionListRowCount(list) && !window.confirm(`فهرست فعلی ${missionListRowCount(list)} ردیف دارد. با واردکردن این فایل، فهرست استان اصفهان با ${parsed.rows.length} ردیف جایگزین شود؟`)) return;
      const snapshot = missionStatusSnapshot({ province: provinceId, ...parsed, rowCount: parsed.rows.length, updatedAt: new Date().toISOString() }, workflowStatuses);
      const saved = await rahcomApi.replaceMissionList({ province: provinceId, ...parsed, headers: snapshot.headers, rows: snapshot.rows });
      setList({ province: provinceId, ...parsed, headers: snapshot.headers, rows: snapshot.rows, rowCount: saved.rowCount, updatedAt: saved.updatedAt });
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'واردکردن فایل انجام نشد.');
    } finally {
      setBusy(false);
    }
  };

  const restoreMissionBackup = async () => {
    if (busy || loading || !canManage || selectedProvince !== provinceId) return;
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
      const snapshot = missionStatusSnapshot({ province: provinceId, ...parsed, rowCount: parsed.rows.length, updatedAt: new Date().toISOString() }, workflowStatuses);
      const saved = await rahcomApi.replaceMissionList({ province: provinceId, ...parsed, headers: snapshot.headers, rows: snapshot.rows });
      setList({ province: provinceId, ...parsed, headers: snapshot.headers, rows: snapshot.rows, rowCount: saved.rowCount, updatedAt: saved.updatedAt });
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : uiMessage(locale, 'rahcomSystemsLoadError'));
    } finally {
      setBusy(false);
    }
  };

  const downloadWorkbook = async (rows = filteredRows) => {
    if (!list || !rows) return;
    const table = document.querySelector<HTMLTableElement>('table.rahcom-sticky-table');
    if (!table?.tHead?.rows[0]) return;
    const headerCells = [...table.tHead.rows[0].cells];
    const bodyRows = [...(table.tBodies[0]?.rows ?? [])];
    const headers = headerCells.map((cell) => cell.querySelector('[data-rahcom-info-trigger]') ? 'اطلاعات' : cell.innerText.trim());
    const records = bodyRows.map((row) => [...row.cells].map((cell) => cell.querySelector('[data-rahcom-info-trigger]') ? '' : cell.innerText.trim()));
    if (!headers.length || records.length !== rows.length) { setOperationError('جدول برای ساخت خروجی آماده نیست؛ دوباره تلاش کنید.'); return; }

    try {
      const ExcelJS = await import('exceljs');
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Data-Rp', { views: [{ state: 'frozen', ySplit: 1, rightToLeft: true }] });
    const fontStyle = (element: HTMLElement) => {
      const style = getComputedStyle(element);
      return {
        name: style.fontFamily.split(',')[0].trim().replace(/^['"]|['"]$/g, '') || 'Vazirmatn',
        size: Math.round((Number.parseFloat(style.fontSize) || 14) * 0.75 * 10) / 10,
        bold: Number.parseInt(style.fontWeight, 10) >= 600,
        color: { argb: 'FF1F2937' },
      };
    };
    const alignment = (element: HTMLElement) => {
      const style = getComputedStyle(element);
      const direction = style.direction;
      const horizontal = style.textAlign === 'center' ? 'center' : style.textAlign === 'right' || (style.textAlign === 'start' && direction === 'rtl') || (style.textAlign === 'end' && direction === 'ltr') ? 'right' : 'left';
      return { horizontal: horizontal as 'left' | 'center' | 'right', vertical: 'middle' as const, wrapText: style.whiteSpace !== 'nowrap' };
    };
    sheet.columns = headers.map((header, index) => ({ header, key: `column-${index}`, width: Math.max(2, Math.round((headerCells[index].getBoundingClientRect().width / 7) * 100) / 100) }));
    const setRowLayout = (excelRow: ExcelRow, sourceCells: HTMLCollectionOf<HTMLTableCellElement>, sourceRow: HTMLTableRowElement) => {
      excelRow.height = Math.round(sourceRow.getBoundingClientRect().height * 0.75 * 10) / 10;
      const isHeaderRow = sourceRow === table.tHead!.rows[0];
      const fillColor = isHeaderRow ? 'FFE5E7EB' : sourceRow.sectionRowIndex % 2 === 0 ? 'FFFFFFFF' : 'FFF3F4F6';
      [...sourceCells].forEach((sourceCell, index) => {
        const cell = excelRow.getCell(index + 1);
        cell.font = fontStyle(sourceCell);
        cell.alignment = alignment(sourceCell);
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillColor } };
        cell.border = { bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } } };
      });
    };
    const excelHeader = sheet.addRow(headers);
    setRowLayout(excelHeader, table.tHead.rows[0].cells, table.tHead.rows[0]);
    bodyRows.forEach((row, rowIndex) => {
      const excelRow = sheet.addRow(records[rowIndex]);
      setRowLayout(excelRow, row.cells, row);
    });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ESF-missions.xlsx';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setOperationError(cause instanceof Error ? cause.message : 'ساخت فایل اکسل انجام نشد.');
    }
  };

  const downloadBackupWorkbook = async () => {
    if (!list || busy) return;
    setBusy(true);
    setOperationError('');
    try {
      await developmentApi.createModuleBackup('missions');
      const workbook = XLSX.utils.book_new();
      const sheet = XLSX.utils.aoa_to_sheet([list.headers, ...list.rows]);
      XLSX.utils.book_append_sheet(workbook, sheet, 'Data-Rp');
      await saveProvinceWorkbookBackup('missions', workbook);
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : uiMessage(locale, 'rahcomSystemsLoadError'));
    } finally {
      setBusy(false);
    }
  };

  const canManage = Boolean(access?.canManageAssignments);
  const missionStatusIndex = list?.headers.findIndex((header) => normalize(header) === normalize(missionStatusHeader)) ?? -1;
  const toolbar = <RahcomDataListToolbar
    compactOnNarrow
    count={<>
      <RahcomTableCount label={`${filteredRows.length.toLocaleString(locale)} ${uiMessage(locale, 'hrRequestsMission')}`} title={uiMessage(locale, 'hrRequestsMission')}><span className="inline-flex items-center gap-2"><BriefcaseBusiness size={16} aria-hidden="true" />{filteredRows.length.toLocaleString(locale)}</span></RahcomTableCount>
      <select aria-label="سال" value={missionYear} onChange={(event) => { setMissionYear(event.target.value); setMissionMonth(''); }} className="h-9 w-24 shrink-0 rounded-full border border-border bg-background px-2.5 text-sm text-foreground"><option value="">سال</option>{missionYears.map((year) => <option key={year} value={year}>{year}</option>)}</select>
      <select aria-label="ماه" value={missionMonth} onChange={(event) => setMissionMonth(event.target.value)} disabled={!missionYear} className="h-9 w-28 shrink-0 rounded-full border border-border bg-background px-2.5 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-50"><option value="">ماه</option>{missionMonths.map((month) => <option key={month} value={month}>{jalaliMonthNames[Number(month) - 1] ?? month}</option>)}</select>
      <select aria-label="کاربر" value={missionPerson} onChange={(event) => setMissionPerson(event.target.value)} className="h-9 w-32 shrink-0 rounded-full border border-border bg-background px-2.5 text-sm text-foreground"><option value="">کاربر</option>{missionPeople.map((person) => <option key={person} value={person}>{person}</option>)}</select>
      <button type="button" aria-pressed={!hideMissionDetailColumns} aria-label={uiMessage(locale, hideMissionDetailColumns ? 'missionShowDetailColumns' : 'missionHideDetailColumns')} title={uiMessage(locale, hideMissionDetailColumns ? 'missionShowDetailColumns' : 'missionHideDetailColumns')} onClick={() => setHideMissionDetailColumns((hidden) => !hidden)} className={!hideMissionDetailColumns ? 'grid size-9 shrink-0 place-items-center rounded-full border border-primary bg-primary text-black transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary' : 'grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-primary hover:bg-background hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'}><TableProperties size={17} aria-hidden="true" /></button>
    </>}
    add={canManage && selectedProvince === provinceId ? { label: uiMessage(locale, 'missionAddRecord'), onClick: openAddMission, disabled: loading || busy } : undefined}
    wrap={{ label: 'نمایش متن کامل', singleLineLabel: 'نمایش تک‌خطی', pressed: wrap, onToggle: () => setWrap((value) => !value), disabled: !list }}
    upload={{ label: uiMessage(locale, 'rahcomUploadExcel'), onClick: () => uploadRef.current?.click(), disabled: loading || busy || selectedProvince !== provinceId }}
    download={{ label: uiMessage(locale, 'solarDownloadExcel'), onClick: () => void downloadWorkbook(filteredRows), disabled: !list || loading || filteredRows.length === 0 }}
    search={{ value: query, onChange: setQuery, placeholder: uiMessage(locale, 'searchDescription'), label: uiMessage(locale, 'searchDescription'), clearLabel: uiMessage(locale, 'searchClear') }}
    backup={canManage && selectedProvince === provinceId ? {
      open: backupActionsOpen,
      onToggle: toggleBackupActions,
      label: uiMessage(locale, 'rahcomSaveSystemsBackup'),
      controlsId: 'missions-backup-actions',
      save: { label: uiMessage(locale, 'rahcomSaveSystemsBackup'), onClick: () => void downloadBackupWorkbook(), disabled: loading || busy || !list, busy },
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
      <RahcomTable data-wrap-long-text={wrap} className="rahcom-sticky-table rahcom-mission-table w-full min-w-max text-sm">
        <thead className="bg-muted/50"><tr>
          <th className="whitespace-nowrap p-3 text-center align-middle">{uiMessage(locale, 'rahcomRowNumber')}</th>
          <th className="w-9 whitespace-nowrap px-1 py-3 text-center"><RahcomInfoHeader icon="mission" /></th>
          <th className="whitespace-nowrap p-3 text-start">وضعیت</th>
          {visibleMissionColumns.map(({ key, label }) => <th key={key} className="whitespace-nowrap p-3 text-start">{label}</th>)}
        </tr></thead>
        <tbody>{filteredRowEntries.map(({ row, index: sourceIndex }, rowIndex) => <tr key={`${row[0] ?? 'mission'}-${sourceIndex}`} className="border-t border-border text-foreground hover:bg-muted/40">
          <td className="p-2 text-center tabular-nums">{(rowIndex + 1).toLocaleString(locale)}</td>
          <td className="w-9 px-1 py-1 text-center"><RahcomRowInfo icon="mission" missionPeople={missionPeople} missionKey={`${provinceId}:${sourceIndex}`} kind="mission" title={uiMessage(locale, 'hrRequestsMission')} onSaveMission={canManage ? (fields) => saveMissionRow(sourceIndex, fields) : undefined} onTransferMission={(handoffId, missionKey, retryPending) => transferMissionToCrm({ handoffId, missionKey, retryPending, requestType: missionTransferField(row, 'requestType'), description: missionTransferField(row, 'description'), manager: missionTransferField(row, 'manager'), user: missionTransferField(row, 'user'), missionField: missionTransferField(row, 'missionField'), startDate: missionTransferField(row, 'startDate'), startTime: missionTransferField(row, 'startTime'), endDate: missionTransferField(row, 'endDate'), endTime: missionTransferField(row, 'endTime'), originProvince: missionTransferField(row, 'originProvince'), originCity: missionTransferField(row, 'originCity'), destinationProvince: missionTransferField(row, 'destinationProvince'), destinationCity: missionTransferField(row, 'destinationCity'), supervisor: missionTransferField(row, 'supervisor'), operationsExpert: missionTransferField(row, 'operationsExpert'), jobDescription: missionTransferField(row, 'jobDescription'), distance: missionTransferField(row, 'distance'), travelCost: missionTransferField(row, 'travelCost'), radius: missionTransferField(row, 'radius'), perDiem: missionTransferField(row, 'perDiem'), fourGTransfer: missionTransferField(row, 'fourGTransfer'), transportCost: missionTransferField(row, 'transportCost'), accommodationCost: missionTransferField(row, 'accommodationCost'), vehicle: missionTransferField(row, 'vehicle'), companions: missionTransferField(row, 'companions'), nodes: missionTransferField(row, 'nodes') })} onCaptureMissionNumber={canManage ? captureMissionNumberFromCrm : undefined} onCompleteMissionHandoff={canManage ? completeMissionNumberHandoff : undefined} fields={getRahcomMissionPopupFields([{ key: 'status', label: 'وضعیت', value: cellText(row[missionStatusIndex]) || '—' }, ...missionColumns.map((column) => ({ key: column.key as RahcomMissionPopupField['key'], label: column.label, value: missionFieldValue(row, column) || '—' }))])} /></td>
          <td className="whitespace-nowrap p-2" title={cellText(row[missionStatusIndex])}>{cellText(row[missionStatusIndex]) || '—'}</td>
          {visibleMissionColumns.map((column) => { const value = missionFieldValue(row, column); return <td key={column.key} className={`max-w-72 p-2 ${wrap ? 'whitespace-normal' : 'truncate whitespace-nowrap'}`} title={value}>{value || '—'}</td>; })}
        </tr>)}</tbody>
      </RahcomTable>
    </RahcomDataListLayout>
    <RahcomDialog open={addMissionOpen} title={uiMessage(locale, 'missionCreateTitle')} onClose={() => { if (!busy) setAddMissionOpen(false); }} width="max-w-5xl">
      <form dir={getLocaleDirection(locale)} onSubmit={(event) => void addMission(event)} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {missionCreateFieldKeys.map((key) => {
            const field = missionTableFields.find((candidate) => candidate.key === key);
            const required = key === 'description' || key === 'user' || key === 'startDate';
            const multiline = key === 'description' || key === 'jobDescription' || key === 'companions' || key === 'nodes';
            return <label key={key} className="min-w-0 text-sm text-foreground">
              <span className="mb-1 block">{field?.label ?? key}{required ? ' *' : ''}</span>
              {multiline
                ? <textarea required={required} value={newMissionValues[key]} onChange={(event) => setNewMissionValues((current) => ({ ...current, [key]: event.target.value }))} rows={key === 'description' ? 2 : 1} className="min-h-10 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                : <input required={required} type="text" dir={key === 'startDate' || key === 'endDate' || key === 'startTime' || key === 'endTime' || key === 'distance' ? 'ltr' : undefined} value={newMissionValues[key]} onChange={(event) => setNewMissionValues((current) => ({ ...current, [key]: event.target.value }))} className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary" />}
            </label>;
          })}
        </div>
        {addMissionError && <p role="alert" className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{addMissionError}</p>}
        <footer className="flex justify-end gap-2 border-t border-border pt-3">
          <button type="button" disabled={busy} onClick={() => setAddMissionOpen(false)} className="h-9 rounded-full border border-border px-4 text-sm text-foreground disabled:opacity-50">{uiMessage(locale, 'missionCreateCancel')}</button>
          <button type="submit" disabled={busy} className="h-9 rounded-full bg-primary px-4 text-sm text-primary-foreground disabled:opacity-50">{uiMessage(locale, busy ? 'missionCreateSaving' : 'missionCreateSave')}</button>
        </footer>
      </form>
    </RahcomDialog>
  </main>;
}
