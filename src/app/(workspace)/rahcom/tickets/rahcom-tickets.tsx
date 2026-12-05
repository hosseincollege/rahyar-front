'use client';

import { DataTable } from '@/components/ui/data-table';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, Clock3, LoaderCircle, Pencil, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import { usePreferences } from '@/components/providers/preferences-provider';
import { getCurrentUser } from '@/lib/api/shared/auth-api';
import { iranProvinces, rahcomApi, type RahcomAccess, type RahcomImportedTicket, type RahcomSolarSnapshot, type RahcomSystem } from '@/lib/api/rahcom/rahcom-api';
import { uiMessage } from '@/lib/ui-messages';
import { useRahcomDate } from '@/app/(workspace)/rahcom/_shared/rahcom-date';
import { RahcomRecordSummary } from '@/app/(workspace)/rahcom/_shared/rahcom-record-summary';
import { RahcomInfoHeader, RahcomRowInfo } from '@/app/(workspace)/rahcom/_shared/rahcom-row-info';
import { RahcomDialog } from '@/components/windows/rahcom-dialog';
import { filterRahcomLtePairs, latestRahcomSolarSnapshotsByProvince, normalizeRahcomSystemCode, parseRahcomSolarList, rahcomLongOutageReasonLabel, rahcomSystemHasLongOutage, tehranDateKey } from '@/lib/api/rahcom/solar-status';

type ImportedNocTicket = Omit<RahcomImportedTicket, 'id' | 'sourceFileName' | 'importedAt' | 'listDate' | 'description'> & { description?: string };
const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase().replace(/[\u064a\u0649]/g, '\u06cc').replace(/\u0643/g, '\u06a9').replace(/[\s\u200c_-]/g, '');
const provinceFromLabel = (value: string) => {
  const normalized = normalize(value.trim().replace(/^(?:\u0627\u0633\u062a\u0627\u0646\s*|province\s*:?\s*)/i, ''));
  return iranProvinces.find(([id, label]) => normalize(id) === normalized || normalize(label) === normalized)?.[0] ?? null;
};
const provinceName = (province: string | null, locale: Parameters<typeof uiMessage>[0]) =>
  province ? iranProvinces.find(([id]) => id === province)?.[1] ?? province : uiMessage(locale, 'rahcomUnassignedProvince');
const solarEquipmentColumns = new Set(['LTE', 'RTR-1', 'CAM-1', 'RAD-1']);
const ticketTitle = (ticket: RahcomImportedTicket) => {
  const text = `${ticket.summary} ${ticket.equipment}`.normalize('NFKC').toLocaleUpperCase()
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  const codes = [...text.matchAll(/\b(CAM|CAMERA|RTR|ROUTER|RAD|RADAR|LTE)[\s_-]*([12])\b/g)]
    .map((match) => `${match[1].startsWith('CAM') ? 'CAM' : match[1].startsWith('RTR') || match[1] === 'ROUTER' ? 'RTR' : match[1].startsWith('RAD') ? 'RAD' : 'LTE'}-${match[2]}`);
  for (const [pattern, prefix] of [[/(?:کَم|کم|دوربین)\s*[-_ ]*(1|2|یک|دو)/g, 'CAM'], [/روتر\s*[-_ ]*(1|2|یک|دو)/g, 'RTR'], [/رادار\s*[-_ ]*(1|2|یک|دو)/g, 'RAD']] as const) {
    for (const match of text.matchAll(pattern)) codes.push(`${prefix}-${match[1] === 'یک' ? '1' : match[1] === 'دو' ? '2' : match[1]}`);
  }
  if (/\bWLP[\s_-]*2[\s_-]*P\b/.test(text)) codes.push('WLP2P');
  return [...new Set(codes)].join('، ');
};

export function RahcomTickets({ onSystemCountChange, wrapLongText = false }: { onSystemCountChange: (count: number) => void; wrapLongText?: boolean }) {
  const { locale } = usePreferences();
  const numberFormatter = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const { date } = useRahcomDate();
  const searchParams = useSearchParams();
  const systemFilter = searchParams.get('system')?.toLocaleLowerCase(locale) ?? '';
  const userId = getCurrentUser()?.id;
  const storageKey = `rahyar-selected-province:${userId || 'current'}`;
  const [selectedProvince, setSelectedProvince] = useState('isfahan');
  const [importedTickets, setImportedTickets] = useState<RahcomImportedTicket[] | null>(null);
  const [solarSnapshotState, setSolarSnapshotState] = useState<{ key: string; snapshots: RahcomSolarSnapshot[] }>({ key: '', snapshots: [] });
  const [importing, setImporting] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [error, setError] = useState('');
  const [access, setAccess] = useState<RahcomAccess | null>(null);
  const [descriptionTicketId, setDescriptionTicketId] = useState<string | null>(null);
  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState('');
  const [savingDescriptionId, setSavingDescriptionId] = useState<string | null>(null);
  const solarSnapshotKey = `${selectedProvince}:${date ?? ''}`;
  const solarSnapshots = useMemo(() => solarSnapshotState.key === solarSnapshotKey ? solarSnapshotState.snapshots : [], [solarSnapshotKey, solarSnapshotState]);
  const selectedProvinceRef = useRef(selectedProvince);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const importedRequestId = useRef(0);

  useEffect(() => {
    selectedProvinceRef.current = selectedProvince;
  }, [selectedProvince]);
  const invalidateImportedRequests = useCallback(() => {
    importedRequestId.current += 1;
  }, []);

  const loadImported = useCallback(async (province: string) => {
    const requestId = ++importedRequestId.current;
    setImportedTickets(null);
    const rows = date ? await rahcomApi.importedTickets(province, date) : [];
    if (requestId !== importedRequestId.current) return;
    setImportedTickets(rows);
    setSelectedFileName(rows[0]?.sourceFileName ?? '');
  }, [date]);

  useEffect(() => {
    let receivedProvinceChange = false;
    const onProvinceChange = (event: Event) => {
      const value = (event as CustomEvent<{ province?: string }>).detail?.province;
      if (value) {
        receivedProvinceChange = true;
        setSelectedProvince(value);
      }
    };
    const onStorage = (event: StorageEvent) => { if (event.key === storageKey) setSelectedProvince(event.newValue || 'isfahan'); };
    window.addEventListener('rahyar:province-change', onProvinceChange);
    window.addEventListener('storage', onStorage);
    const frame = window.requestAnimationFrame(() => {
      if (!receivedProvinceChange) setSelectedProvince(window.localStorage.getItem(storageKey) || 'isfahan');
    });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('rahyar:province-change', onProvinceChange);
      window.removeEventListener('storage', onStorage);
    };
  }, [storageKey]);

  useEffect(() => {
    let active = true;
    void rahcomApi.access().then((result) => {
      if (!active) return;
      setAccess(result);
      if (!result.isAdmin && result.province) setSelectedProvince(result.province);
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : ''); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!access) return;
    const frame = window.requestAnimationFrame(() => {
      setError('');
      void loadImported(selectedProvince).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : ''); });
    });
    return () => { active = false; window.cancelAnimationFrame(frame); invalidateImportedRequests(); };
  }, [access, invalidateImportedRequests, loadImported, selectedProvince]);

  useEffect(() => {
    let active = true;
    if (!access || !date) return;
    void rahcomApi.solarSnapshots(selectedProvince, date)
      .then((rows) => {
        if (active) setSolarSnapshotState({ key: `${selectedProvince}:${date}`, snapshots: latestRahcomSolarSnapshotsByProvince(Array.isArray(rows) ? rows.filter(Boolean) : [], tehranDateKey(date)) });
      })
      .catch(() => { if (active) setSolarSnapshotState({ key: `${selectedProvince}:${date}`, snapshots: [] }); });
    return () => { active = false; };
  }, [access, date, selectedProvince]);

  useEffect(() => {
    const openUpload = () => { if (access?.canManageAssignments && !importing) uploadInputRef.current?.click(); };
    window.addEventListener('rahyar:tickets-upload-click', openUpload);
    return () => window.removeEventListener('rahyar:tickets-upload-click', openUpload);
  }, [access?.canManageAssignments, importing]);

  const visibleTickets = useMemo(() => (importedTickets ?? []).filter((ticket) =>
    ticket.listDate.slice(0, 10) === date && (!systemFilter || ticket.systemCode.trim().toLocaleLowerCase(locale) === systemFilter.trim())
  ), [importedTickets, locale, systemFilter, date]);
  const solarStatusByCode = useMemo(() => {
    const result = new Map<string, { equipment: string; state: 'down' | 'unreachable' }[]>();
    for (const snapshot of solarSnapshots) {
      const entries = filterRahcomLtePairs([
        ...parseRahcomSolarList(snapshot.downText ?? '', 'down'),
        ...parseRahcomSolarList(snapshot.unreachableText ?? '', 'unreachable'),
      ]).filter((entry) => solarEquipmentColumns.has(/^LTE-[12]$/i.test(entry.equipment) ? 'LTE' : entry.equipment.toUpperCase()));
      for (const entry of entries) {
        const key = `${entry.province ?? snapshot.province ?? selectedProvince}:${normalizeRahcomSystemCode(entry.site)}`;
        const equipment = result.get(key) ?? [];
        if (!equipment.some((item) => item.equipment === entry.equipment && item.state === entry.state)) {
          equipment.push({ equipment: entry.equipment, state: entry.state });
        }
        result.set(key, equipment);
      }
    }
    return result;
  }, [selectedProvince, solarSnapshots]);
  const visibleSystemCount = useMemo(() => new Set(visibleTickets.map((ticket) => ticket.systemCode.trim().toLocaleUpperCase(locale)).filter(Boolean)).size, [locale, visibleTickets]);
  const systemLongOutageLabel = (system: RahcomSystem | undefined) => system && rahcomSystemHasLongOutage(system)
    ? system.longOutageReason
      ? rahcomLongOutageReasonLabel(system.longOutageReason, system.longOutageDetails)
      : system.longOutageDetails || '\u062f\u0644\u06cc\u0644 \u0645\u0634\u062e\u0635 \u0646\u0634\u062f\u0647'
    : '';
  useEffect(() => { onSystemCountChange(visibleSystemCount); }, [onSystemCountChange, visibleSystemCount]);
  const downloadExcel = useCallback(() => {
    if (!tableRef.current) return;
    const exportTable = tableRef.current.cloneNode(true) as HTMLTableElement;
    exportTable.querySelectorAll('tr').forEach((row) => row.cells.item(1)?.remove());
    const workbook = XLSX.utils.table_to_book(exportTable, { sheet: 'Tickets' });
    XLSX.writeFile(workbook, `rahcom-tickets-${date ?? tehranDateKey()}.xlsx`);
  }, [date]);
  useEffect(() => {
    window.addEventListener('rahyar:tickets-download-click', downloadExcel);
    return () => window.removeEventListener('rahyar:tickets-download-click', downloadExcel);
  }, [downloadExcel]);
  const descriptionTicket = visibleTickets.find((ticket) => ticket.id === descriptionTicketId) ?? null;
  useEffect(() => {
    if (!descriptionTicketId) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !savingDescriptionId) setDescriptionTicketId(null); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [descriptionTicketId, savingDescriptionId]);

  const handleExcelUpload = async (file?: File) => {
    if (!file || importing) return;
    if (file.size > 20 * 1024 * 1024) {
      setError(uiMessage(locale, 'rahcomTicketFileTooLarge'));
      return;
    }
    setImporting(true);
    setError('');
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!sheet) throw new Error('invalid');
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false });
      if (!rows.length) throw new Error('invalid');
      const columns = new Map(Object.keys(rows[0]).map((key) => [normalize(key), key]));
      const hasColumn = (...aliases: string[]) => aliases.some((alias) => columns.has(normalize(alias)));
      const value = (row: Record<string, unknown>, ...aliases: string[]) => {
        const key = aliases.map(normalize).map((alias) => columns.get(alias)).find(Boolean);
        return key ? String(row[key] ?? '').trim() : '';
      };
      const ticketCodeAliases = ['TicketCode', '\u0634\u0645\u0627\u0631\u0647 \u062a\u06cc\u06a9\u062a'];
      const summaryAliases = ['Summary', '\u0645\u0648\u0636\u0648\u0639 \u062a\u06cc\u06a9\u062a'];
      if (!hasColumn(...ticketCodeAliases) || !hasColumn(...summaryAliases)) throw new Error('invalid');
      const isRahcomExport = !hasColumn('Project') && hasColumn('Description', '\u062a\u0648\u0636\u06cc\u062d\u0627\u062a');
      const matched = rows.flatMap((row): ImportedNocTicket[] => {
        const ticketCode = value(row, ...ticketCodeAliases);
        const summary = value(row, ...summaryAliases);
        if (!ticketCode || (!isRahcomExport && normalize(value(row, 'Project')) !== 'rahcom')) return [];
        const customer = value(row, 'Customer', '\u0645\u0634\u062a\u0631\u06cc');
        const equipment = value(row, 'NetworkEquipment', '\u062a\u062c\u0647\u06cc\u0632 \u0634\u0628\u06a9\u0647');
        const systemCode = value(row, 'systemCode', '\u06a9\u062f \u0633\u0627\u0645\u0627\u0646\u0647') || [summary, customer, equipment].join(' ').match(/\b\d{3}[A-Z]\d{5}\b/i)?.[0]?.toUpperCase() || '';
        const sourceProvince = value(row, 'Province', '\u0627\u0633\u062a\u0627\u0646');
        const parsedProvince = provinceFromLabel(sourceProvince);
        if (sourceProvince && !parsedProvince) throw new Error('invalid-province');
        if (parsedProvince && parsedProvince !== selectedProvince) throw new Error('invalid-province');
        return [{
          ticketCode, systemCode, province: parsedProvince, summary,
          description: hasColumn('Description', '\u062a\u0648\u0636\u06cc\u062d\u0627\u062a') ? value(row, 'Description', '\u062a\u0648\u0636\u06cc\u062d\u0627\u062a') : undefined, customer, equipment,
          type: value(row, 'TicketType', '\u0646\u0648\u0639 \u062a\u06cc\u06a9\u062a'),
          status: value(row, 'Status', '\u0648\u0636\u0639\u06cc\u062a'),
          priority: value(row, 'Priority', '\u0627\u0648\u0644\u0648\u06cc\u062a'),
          supportTeam: value(row, 'SupportTeam', '\u062a\u06cc\u0645 \u067e\u0634\u062a\u06cc\u0628\u0627\u0646\u06cc'),
          createdOn: value(row, 'Created On', '\u062a\u0627\u0631\u06cc\u062e \u0627\u06cc\u062c\u0627\u062f'),
        }];
      });
      if (!matched.length || matched.length > 10000) throw new Error('invalid');
      if (selectedProvinceRef.current !== selectedProvince) return;
      const payload = JSON.stringify({ sourceFileName: file.name, province: selectedProvince, listDate: date ?? tehranDateKey(), tickets: matched });
      if (new TextEncoder().encode(payload).byteLength > 8 * 1024 * 1024) throw new Error('payload-too-large');
      await rahcomApi.importTickets(file.name, selectedProvince, date ?? tehranDateKey(), matched);
      if (selectedProvinceRef.current !== selectedProvince) return;
      await loadImported(selectedProvince);
      setSelectedFileName(file.name);
    } catch (reason) {
      if (selectedProvinceRef.current === selectedProvince) {
        setError(reason instanceof Error && reason.message === 'payload-too-large'
          ? uiMessage(locale, 'rahcomTicketPayloadTooLarge')
          : reason instanceof Error && !['invalid', 'invalid-province'].includes(reason.message) ? reason.message : uiMessage(locale, 'rahcomTicketExcelInvalid'));
      }
    } finally {
      setImporting(false);
    }
  };

  const saveTicketDescription = async (ticket: RahcomImportedTicket) => {
    if (savingDescriptionId) return;
    setSavingDescriptionId(ticket.id);
    setError('');
    try {
      const updated = await rahcomApi.updateImportedTicketDescription(ticket.id, descriptionDraft);
      setImportedTickets((current) => current?.map((row) => row.id === updated.id ? updated : row) ?? null);
      setEditingDescription(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : uiMessage(locale, 'rahcomTicketDescriptionSaveFailed'));
    } finally {
      setSavingDescriptionId(null);
    }
  };

  const formatImportedAt = (value: string) => {
    const timestamp = new Date(value);
    if (Number.isNaN(timestamp.getTime())) return '—';
    return new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR-u-ca-persian' : locale, {
      dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23', timeZone: 'Asia/Tehran',
    }).format(timestamp);
  };

  return <section className="flex h-full min-h-0 flex-col gap-4 overflow-hidden">
    <input ref={uploadInputRef} type="file" disabled={importing} accept=".xlsx,.xls" className="sr-only" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void handleExcelUpload(file); }} />
    {importing && <p role="status" className="shrink-0 text-sm text-muted-foreground">{uiMessage(locale, 'rolesUploading')}</p>}
    {!importedTickets && !error && <p role="status" className="shrink-0 p-4 text-sm text-muted-foreground">{uiMessage(locale, 'reportsLoading')}</p>}
    {error && <p role="alert" className="shrink-0 text-sm text-destructive">{error}</p>}
    {visibleTickets.length ? <div className="rahcom-traffic-table-frame rahcom-tickets-table-frame flex min-h-0 min-w-0 max-w-full flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <div className="rahcom-record-summary-bar flex shrink-0 items-center gap-3 border-b border-border px-4 py-3"><RahcomRecordSummary bare showRecordDate={false} showCount={false} locale={locale} source={uiMessage(locale, 'rahcomTickets')} fileName={visibleTickets[0]?.sourceFileName || selectedFileName} recordDate={date ?? tehranDateKey()} count={visibleTickets.length} savedAt={visibleTickets[0]?.importedAt} /></div>
      <div className="rahcom-table-scroll min-h-0 flex-1 overflow-auto"><DataTable ref={tableRef} className="rahcom-sticky-table rahcom-tickets-table w-full min-w-[2500px] text-sm">
        <thead className="bg-muted/50"><tr><th className="w-12 min-w-12 max-w-12 p-1 text-center">{uiMessage(locale, 'rahcomRowNumber')}</th><th className="w-9 min-w-9 max-w-9 p-1 text-center"><RahcomInfoHeader /></th>{[['rahcomSystemName','Name'],['rahcomSystemCode','System'],['rahcomIncidentFilter','Incident'],['rahcomTicketTitle','TicketTitle'],['rahcomTicketDescription','Description'],['rahcomSystemSolar','SolarStatus'],['rahcomAxisCode','AxisCode'],['rahcomAxisName','AxisName'],['rahcomTicketNumber','TicketCode'],['rahcomTicketCreatedOn','Created On'],['rahcomTicketImportedAt','Imported At'],['rahcomTicketSubject','Summary'],['rahcomProvince','Province'],['rahcomTicketCustomer','Customer'],['rahcomTicketEquipment','NetworkEquipment'],['rahcomTicketType','TicketType'],['rahcomTicketStatus','TicketStatus'],['rahcomTicketPriority','TicketPriority'],['rahcomTicketSupportTeam','TicketSupportTeam']].map(([key]) => <th key={key} className={`whitespace-nowrap p-3 text-start ${key === 'rahcomTicketSubject' ? 'min-w-[560px]' : key === 'rahcomTicketDescription' ? 'w-[300px] min-w-[300px] max-w-[300px]' : ''}`}>{uiMessage(locale, key as Parameters<typeof uiMessage>[1])}</th>)}</tr></thead>
        <tbody>{visibleTickets.map((ticket, index) => {
          const system = ticket.system ?? undefined;
          const ticketProvince = system?.province || ticket.province || selectedProvince;
          const solarEquipment = solarStatusByCode.get(`${ticketProvince}:${normalizeRahcomSystemCode(system?.systemCode || ticket.systemCode)}`) ?? [];
          const textWrapClass = wrapLongText ? 'whitespace-normal break-words' : 'whitespace-nowrap';
          return <tr key={ticket.id} className="border-t border-border">
            <td className="whitespace-nowrap p-3 text-center tabular-nums">{numberFormatter.format(index + 1)}</td>
            <td className="w-9 px-1 py-1 text-center"><RahcomRowInfo previewBeforeCopy title={system?.systemName || ticket.systemCode || ticket.summary} systemCode={ticket.systemCode} system={system} fields={[{ label: uiMessage(locale, 'rahcomSystemCode'), value: ticket.systemCode }, { label: uiMessage(locale, 'rahcomSystemName'), value: system?.systemName ?? '' }, { label: uiMessage(locale, 'rahcomAxisCode'), value: system?.axisCode ?? '' }, { label: uiMessage(locale, 'rahcomTicketTitle'), value: ticketTitle(ticket) }, { label: uiMessage(locale, 'rahcomTicketDescription'), value: ticket.description ?? '' }, { label: uiMessage(locale, 'rahcomIncidentFilter'), value: systemLongOutageLabel(system) }, { label: uiMessage(locale, 'rahcomTicketNumber'), value: ticket.ticketCode }, { label: uiMessage(locale, 'rahcomTicketCreatedOn'), value: ticket.createdOn }, { label: uiMessage(locale, 'rahcomTicketSubject'), value: ticket.summary }, { label: uiMessage(locale, 'rahcomProvince'), value: provinceName(ticket.province, locale) }, { label: uiMessage(locale, 'rahcomTicketCustomer'), value: ticket.customer ?? '' }, { label: uiMessage(locale, 'rahcomTicketEquipment'), value: ticket.equipment ?? '' }, { label: uiMessage(locale, 'rahcomTicketType'), value: ticket.type ?? '' }, { label: uiMessage(locale, 'rahcomTicketStatus'), value: ticket.status ?? '' }, { label: uiMessage(locale, 'rahcomTicketPriority'), value: ticket.priority ?? '' }, { label: uiMessage(locale, 'rahcomTicketSupportTeam'), value: ticket.supportTeam ?? '' }]} /></td>
            <td className={`min-w-[220px] p-3 ${textWrapClass}`}>{system?.systemName || '—'}</td>
            <td className="whitespace-nowrap p-3 font-mono" dir="ltr">{ticket.systemCode || '—'}</td>
            <td className={`p-3 ${textWrapClass}`}>{systemLongOutageLabel(system) || '—'}</td>
            <td className={`min-w-[120px] p-3 font-mono ${textWrapClass}`} dir="ltr">{ticketTitle(ticket) || '—'}</td>
            <td className="w-[300px] max-w-[300px] p-2 align-middle">
              <button type="button" disabled={Boolean(savingDescriptionId)} onClick={() => { setDescriptionDraft(ticket.description ?? ''); setEditingDescription(false); setDescriptionTicketId(ticket.id); }} aria-label={uiMessage(locale, 'rahcomTicketDescription')} className={`group flex min-h-5 w-full cursor-pointer gap-2 overflow-hidden text-start text-foreground disabled:cursor-not-allowed disabled:opacity-50 ${wrapLongText ? 'items-start whitespace-pre-wrap break-words' : 'h-5 items-center whitespace-nowrap'}`}>
                <span className={`min-w-0 flex-1 ${wrapLongText ? 'whitespace-pre-wrap break-words' : 'line-clamp-1 whitespace-nowrap'}`}>{ticket.description || '—'}</span>
              </button>
            </td>
            <td className="p-3">{solarEquipment.length ? <span className="inline-flex flex-nowrap items-center gap-3 whitespace-nowrap" dir="ltr">{solarEquipment.map(({ equipment, state }) => {
              const statusLabel = uiMessage(locale, state === 'down' ? 'solarStatusDown' : 'solarStatusUnreachable');
              return <span key={`${equipment}:${state}`} className="inline-flex items-center gap-1.5" aria-label={`${equipment}: ${statusLabel}`}><bdi className="font-mono text-xs">{equipment}</bdi><span className={`inline-block size-3 rounded-full ${state === 'down' ? 'bg-red-600' : 'bg-gray-400'}`} /></span>;
            })}</span> : '—'}</td>
            <td className="whitespace-nowrap p-3 font-mono" dir="ltr">{system?.axisCode || '—'}</td>
            <td className={`min-w-[180px] p-3 ${textWrapClass}`}>{system?.announcedAxis || '—'}</td>
            <td className="whitespace-nowrap p-3 font-mono" dir="ltr">{ticket.ticketCode || '—'}</td>
            <td className="whitespace-nowrap p-3" dir="auto">{ticket.createdOn || '—'}</td>
            <td className="whitespace-nowrap p-3"><span className="inline-flex items-center gap-1.5"><Clock3 size={14} className="text-muted-foreground" />{formatImportedAt(ticket.importedAt)}</span></td>
            <td className={`${wrapLongText ? 'min-w-[320px]' : 'min-w-[560px]'} p-3 ${textWrapClass}`}>{ticket.summary || '—'}</td>
            <td className={`p-3 ${textWrapClass}`}>{provinceName(ticket.province, locale)}</td>
            <td className={`min-w-[180px] p-3 ${textWrapClass}`}>{ticket.customer || '—'}</td>
            <td className={`min-w-[240px] p-3 font-mono ${textWrapClass}`} dir="ltr">{ticket.equipment || '—'}</td>
            <td className={`p-3 ${textWrapClass}`}>{ticket.type || '—'}</td>
            <td className={`p-3 ${textWrapClass}`}>{ticket.status || '—'}</td>
            <td className={`p-3 ${textWrapClass}`}>{ticket.priority || '—'}</td>
            <td className={`min-w-[220px] p-3 ${textWrapClass}`}>{ticket.supportTeam || '—'}</td>
          </tr>;
        })}</tbody>
      </DataTable></div>
    </div> : importedTickets && <p className="shrink-0 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{uiMessage(locale, 'rahcomTicketsEmpty')}</p>}
    <RahcomDialog open={Boolean(descriptionTicket)} title={uiMessage(locale, 'rahcomTicketDescription')} onClose={() => { if (!savingDescriptionId) setDescriptionTicketId(null); }} width="max-w-2xl">
      {descriptionTicket && <>
        {editingDescription ? <div className="grid gap-3">
          <textarea autoFocus rows={6} maxLength={10000} value={descriptionDraft} onChange={(event) => setDescriptionDraft(event.target.value)} aria-label={uiMessage(locale, 'rahcomTicketDescription')} className="max-h-[55vh] min-h-32 w-full resize-y rounded-xl border border-border bg-background p-3 text-start text-sm leading-6 outline-none focus:border-primary" />
          <div className="flex items-center gap-2">
            <button type="button" disabled={Boolean(savingDescriptionId)} onClick={() => void saveTicketDescription(descriptionTicket)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50">{savingDescriptionId === descriptionTicket.id ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}{uiMessage(locale, 'rahcomSave')}</button>
            <button type="button" disabled={Boolean(savingDescriptionId)} onClick={() => { setDescriptionDraft(descriptionTicket.description ?? ''); setEditingDescription(false); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm text-foreground disabled:opacity-50"><X size={15} />{uiMessage(locale, 'rahcomCancel')}</button>
          </div>
        </div> : <>
          <div dir="auto" className="max-h-[55vh] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-background p-3 text-start text-sm leading-6">{descriptionTicket.description || '—'}</div>
          <footer className="mt-3 flex justify-end gap-2">
            {access?.canManageAssignments && <button type="button" onClick={() => { setDescriptionDraft(descriptionTicket.description ?? ''); setEditingDescription(true); }} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"><Pencil size={15} />{uiMessage(locale, 'rahcomEdit')}</button>}
            <button type="button" onClick={() => setDescriptionTicketId(null)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm text-foreground">{uiMessage(locale, 'missionClose')}</button>
          </footer>
        </>}
      </>}
    </RahcomDialog>
  </section>;
}
