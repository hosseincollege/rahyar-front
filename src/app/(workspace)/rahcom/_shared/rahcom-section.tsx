'use client';

import { RahcomLocationIcon, RahcomTagIcon, RahcomToolbar, RahcomToolbarOption, RahcomWrapTextButton } from '@/components/windows/toolbar';
import { animateRahcomTableChange } from '@/components/windows/table';
import { CircleOff, ClipboardList, Combine, Copy, Download, Layers, LocateFixed, Plus, Route, Scan, Search, SquaresIntersect, Sun, Ticket, Trash2, Upload, X } from 'lucide-react';
import { memo, startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { OpenStreetMap, type IncidentMapSummary, type UnmappedSolarDetail } from '@/app/(workspace)/rahcom/map/open-street-map';
import { RahcomActions } from '@/app/(workspace)/rahcom/actions/rahcom-actions';
import { RahcomSystemsList } from '@/app/(workspace)/rahcom/systems/rahcom-systems-list';
import { RahcomSitesList } from '@/app/(workspace)/documents/rahcom/sites/rahcom-sites-list';
import { RahcomDailyTraffic } from '@/app/(workspace)/rahcom/daily-traffic/rahcom-daily-traffic';
import { RahcomSolarDaily } from '@/app/(workspace)/rahcom/solar-daily/rahcom-solar-daily';
import { RahcomHeaderDate } from '@/app/(workspace)/rahcom/_shared/rahcom-header-date';
import { RahcomCountCapsule } from '@/app/(workspace)/rahcom/_shared/rahcom-count-capsule';
import { RahcomCopyPreview } from '@/app/(workspace)/rahcom/_shared/rahcom-copy-preview';
import { iranProvinces } from '@/lib/api/rahcom/rahcom-api';
import { getCurrentOrganizationId, getCurrentUser } from '@/lib/api/shared/auth-api';
import { settingsApi } from '@/lib/api/settings-api';
import { uiMessage } from '@/lib/ui-messages';
import { RahcomTickets } from '@/app/(workspace)/rahcom/tickets/rahcom-tickets';
import { RahcomInventory } from '@/app/(workspace)/documents/rahcom/inventory/rahcom-inventory';
import { RahcomAggregateList } from '@/app/(workspace)/rahcom/aggregate/rahcom-aggregate-list';
import { rahcomApi } from '@/lib/api/rahcom/rahcom-api';
import type { RahcomSolarSnapshot } from '@/lib/api/rahcom/rahcom-api';
import { rahcomSolarSnapshotNumber } from '@/lib/api/rahcom/solar-status';
import { tehranDateKey } from '@/lib/api/rahcom/solar-status';
import { formatJalaliDate } from '@/lib/api/rahcom/jalali-date';
import { useRahcomDate } from './rahcom-date';

export type RahcomSection = 'map' | 'actions' | 'systems' | 'sites' | 'daily-traffic' | 'solar-daily' | 'aggregate' | 'tickets' | 'inventory';

const TicketsHeadingCopyButton = memo(function TicketsHeadingCopyButton({ locale, date, province }: { locale: Parameters<typeof uiMessage>[0]; date: string; province: string }) {
  const [open, setOpen] = useState(false);
  const provinceLabel = iranProvinces.find(([id]) => id === province)?.[1] ?? province;
  const title = uiMessage(locale, 'rahcomTickets');
  const text = `${title}\n${formatJalaliDate(date)}\n${uiMessage(locale, 'rahcomProvince')}: ${provinceLabel}`;
  return <>
    <button type="button" onClick={() => setOpen(true)} aria-label={locale === 'fa' ? 'عنوان' : 'Heading'} data-toolbar-label={locale === 'fa' ? 'عنوان' : 'Heading'} title={uiMessage(locale, 'rahcomCopyDateProvince')} className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-primary hover:text-primary"><Copy size={16} /></button>
    <RahcomCopyPreview open={open} title={title} text={text} locale={locale} onClose={() => setOpen(false)} />
  </>;
});

const MapSearchCapsule = memo(function MapSearchCapsule({ locale, initialQuery, onQueryChange }: { locale: Parameters<typeof uiMessage>[0]; initialQuery: string; onQueryChange: (query: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  const searchTimerRef = useRef<number | null>(null);
  const [inputValue, setInputValue] = useState(initialQuery);
  useEffect(() => setInputValue(initialQuery), [initialQuery]);
  useEffect(() => () => {
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
  }, []);
  const updateQuery = (value: string) => {
    setInputValue(value);
    if (clearButtonRef.current) clearButtonRef.current.hidden = !value;
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
    // Keep native input echo immediate; map filtering can wait until typing settles.
    searchTimerRef.current = window.setTimeout(() => {
      searchTimerRef.current = null;
      startTransition(() => onQueryChange(value));
    }, 220);
  };
  const clearQuery = () => {
    setInputValue('');
    if (inputRef.current) inputRef.current.value = '';
    updateQuery('');
    inputRef.current?.focus();
  };
  return <label className="rahcom-search-capsule rahcom-search-capsule--outer-focus inline-flex h-9 w-44 shrink-0 items-center gap-2 rounded-full border border-border bg-background px-3 text-foreground focus-within:border-primary" aria-label={uiMessage(locale, 'rahcomSearchOnMap')}>
    <Search size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
    <input ref={inputRef} value={inputValue} onInput={(event) => updateQuery(event.currentTarget.value)} placeholder={uiMessage(locale, 'rahcomSearchSystems')} aria-label={uiMessage(locale, 'rahcomSearchOnMap')} className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground focus:outline-none focus:ring-0" dir="auto" />
    <button ref={clearButtonRef} type="button" hidden={!initialQuery} onClick={clearQuery} aria-label={uiMessage(locale, 'searchClear')} title={uiMessage(locale, 'searchClear')} className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><X size={14} /></button>
  </label>;
}, (previous, next) => previous.locale === next.locale && previous.initialQuery === next.initialQuery && previous.onQueryChange === next.onQueryChange);

export function SolarSnapshotPicker({ snapshots, selectedId, locale, onSelect, canDelete = false, deletingId = null, onDelete }: { snapshots: RahcomSolarSnapshot[]; selectedId: string; locale: Parameters<typeof uiMessage>[0]; onSelect: (id: string) => void; canDelete?: boolean; deletingId?: string | null; onDelete?: (snapshot: RahcomSolarSnapshot) => void }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selected = snapshots.find((snapshot) => snapshot.id === selectedId) ?? snapshots[0];
  const number = new Intl.NumberFormat(locale);
  const time = (snapshot: RahcomSolarSnapshot) => new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(snapshot.capturedAt));
  const label = (snapshot: RahcomSolarSnapshot) => ({ ordinal: number.format(rahcomSolarSnapshotNumber(snapshot, snapshots)), time: time(snapshot) });

  useEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = rect.width;
      setPosition({ top: rect.bottom + 6, left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), width });
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    updatePosition();
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  if (!selected) return null;
  const selectedLabel = label(selected);
  return <>
    <button ref={triggerRef} type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${uiMessage(locale, 'rahcomSolarReport')} · ${uiMessage(locale, 'rahcomSolarDownFilter')}`} title={uiMessage(locale, 'rahcomSolarDownFilter')} onClick={() => setOpen((value) => !value)} className="inline-flex h-9 shrink-0 items-center overflow-hidden rounded-full border border-border bg-background text-sm tabular-nums text-foreground transition-colors hover:border-primary hover:bg-primary/5" dir="rtl" style={{ fontSize: '14px', lineHeight: '20px', fontWeight: 400, fontFamily: 'var(--font-vazirmatn), Tahoma, Arial, sans-serif' }}>
      <span title={uiMessage(locale, 'rahcomSolarReport')} className="grid h-full w-9 shrink-0 place-items-center text-muted-foreground"><Sun aria-hidden="true" className="size-4" /></span>
      <span className="grid h-full w-24 shrink-0 grid-cols-2 border-e border-border" dir="ltr">
        <span className="flex h-full items-center justify-center"><span style={{ borderColor: 'var(--primary)', color: 'var(--primary)' }} className="grid size-5 place-items-center rounded-full border text-[10px] font-semibold">{selectedLabel.ordinal}</span></span><span className="flex h-full items-center justify-center" style={{ color: 'var(--primary)' }}><time>{selectedLabel.time}</time></span>
      </span>
    </button>
    {open && position && typeof document !== 'undefined' && createPortal(<div ref={menuRef} role="listbox" aria-label={uiMessage(locale, 'rahcomSolarDownFilter')} className="fixed z-[9999] max-h-60 overflow-y-auto rounded-xl border border-border p-0 text-foreground shadow-xl" style={{ top: position.top, left: position.left, width: position.width, backgroundColor: 'var(--card)' }}>
      {snapshots.map((snapshot) => {
        const item = label(snapshot);
        const active = snapshot.id === selected.id;
        return <div key={snapshot.id} role="option" aria-selected={active} className={`grid h-9 w-full ${canDelete ? 'grid-cols-[2.25rem_minmax(0,1fr)]' : 'grid-cols-1'} tabular-nums`} dir="rtl">{canDelete && <div className="flex h-9 items-center justify-center border-e border-border"><button type="button" disabled={Boolean(deletingId)} onClick={() => onDelete?.(snapshot)} aria-label={`${uiMessage(locale, 'solarDeleteSnapshot')} ${item.ordinal}`} title={uiMessage(locale, 'solarDeleteSnapshot')} className="grid size-8 place-items-center rounded-full text-red-600 transition-colors hover:bg-red-500/10 hover:text-red-700 disabled:opacity-50 dark:text-red-400 dark:hover:text-red-300"><Trash2 size={16} /></button></div>}<button type="button" onClick={() => { onSelect(snapshot.id); setOpen(false); }} className={`grid h-9 w-full min-w-0 grid-cols-2 rounded-full text-sm transition-colors ${active ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted'}`} style={{ fontSize: '14px', lineHeight: '20px', fontWeight: 400, fontFamily: 'var(--font-vazirmatn), Tahoma, Arial, sans-serif' }} dir="ltr"><span className="flex items-center justify-center"><span style={active ? { borderColor: 'var(--primary)', color: 'var(--primary)' } : undefined} className={`grid size-5 place-items-center rounded-full border text-[10px] font-semibold ${active ? '' : 'border-border text-muted-foreground'}`}>{item.ordinal}</span></span><span className="flex items-center justify-center" style={active ? { color: 'var(--primary)' } : undefined}><time style={{ fontSize: '14px', lineHeight: '20px', fontWeight: 400, fontFamily: 'var(--font-vazirmatn), Tahoma, Arial, sans-serif' }}>{item.time}</time></span></button></div>;
      })}
    </div>, document.body)}
  </>;
}

function MapSystemsCapsule({ systemsCount, details, locale }: { systemsCount: number; details: UnmappedSolarDetail[]; locale: Parameters<typeof uiMessage>[0] }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const title = uiMessage(locale, details.length ? 'rahcomIncidentDiscrepancyDetails' : 'rahcomSystemsOnMap');

  useEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(384, window.innerWidth - 24);
      const height = Math.min(panelRef.current?.offsetHeight ?? 280, window.innerHeight - 24);
      const top = rect.bottom + 8 + height <= window.innerHeight ? rect.bottom + 8 : Math.max(12, rect.top - height - 8);
      const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
      setPosition({ top, left });
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    updatePosition();
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, details.length]);

  const content = <span className="inline-flex h-full shrink-0 items-center overflow-hidden rounded-full border border-border bg-background text-sm text-foreground">
    <span className="inline-flex h-full items-center gap-1.5 px-3"><RahcomLocationIcon size={16} style={{ color: 'var(--primary)' }} /><strong className="font-bold tabular-nums">{systemsCount}</strong></span>
    {details.length > 0 && <span className="inline-flex h-full items-center border-s border-amber-500/40 bg-amber-500/10 px-2 text-amber-600"><strong className="tabular-nums">+{details.length}</strong></span>}
  </span>;

  return <>
    {details.length > 0 ? <button ref={triggerRef} type="button" aria-expanded={open} aria-haspopup="dialog" aria-label={`${systemsCount} ${uiMessage(locale, 'rahcomSystemsOnMap')}، ${details.length} ${uiMessage(locale, 'rahcomMapUnlocatedCount')}`} title={title} onClick={() => setOpen((value) => !value)} className="inline-flex h-9 shrink-0 items-center rounded-full text-start transition-colors hover:border-amber-500/70">{content}</button> : <span role="status" aria-label={`${systemsCount} ${uiMessage(locale, 'rahcomSystemsOnMap')}`} title={uiMessage(locale, 'rahcomSystemsOnMap')} className="inline-flex h-9 shrink-0 items-center">{content}</span>}
    {open && position && typeof document !== 'undefined' && createPortal(<div ref={panelRef} role="dialog" aria-label={title} dir="auto" className="fixed z-[10000] max-h-[min(70vh,28rem)] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-amber-500/40 p-3 text-sm text-foreground shadow-xl" style={{ top: position.top, left: position.left, backgroundColor: 'var(--card, #20262d)', opacity: 1, backdropFilter: 'none', WebkitBackdropFilter: 'none' }}>
      <p className="font-semibold text-amber-600">{title}</p>
      <p className="mt-2 text-xs text-muted-foreground">{systemsCount} {uiMessage(locale, 'rahcomSystemsOnMap')}</p>
      <p className="mt-1 text-xs text-muted-foreground">{details.length} {uiMessage(locale, 'rahcomMapUnlocatedCount')}</p>
      <ul className="mt-2 space-y-2">{details.map((item) => <li key={`${item.code}:${item.reason}`} className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2"><code dir="ltr" className="font-mono">{item.code.replace(/[\u06f0-\u06f9\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) >= 0x06f0 ? digit.charCodeAt(0) - 0x06f0 : digit.charCodeAt(0) - 0x0660))}</code><span className="text-xs text-muted-foreground">{uiMessage(locale, item.reason === 'unregistered' ? 'rahcomMapSystemNotRegistered' : 'rahcomMapCoordinatesMissing')}</span></li>)}</ul>
    </div>, document.body)}
  </>;
}

export function RahcomSectionPage({ section }: { section: RahcomSection }) {
  const router = useRouter();
  const { locale } = usePreferences();
  const { date } = useRahcomDate();
  const [province, setProvince] = useState('');
  const [organizationProvinces, setOrganizationProvinces] = useState<string[] | null>(null);
  const [accessState, setAccessState] = useState<'loading' | 'allowed' | 'denied' | 'error' | 'no-province'>('loading');
  const [ticketsWrapLongText, setTicketsWrapLongText] = useState(false);
  const loadSectionMarkedDates = useCallback(async (from: string, to: string) => {
    if (!organizationProvinces?.length || !province) return [];
    const range = { from, to };
    const [solar, ticketDates, activities, trafficDates] = await Promise.all([
      section === 'solar-daily' || section === 'aggregate' ? rahcomApi.solarSnapshotDates(province, from, to) : Promise.resolve([]),
      section === 'tickets' || section === 'aggregate' ? rahcomApi.importedTicketDates(province, from, to) : Promise.resolve([]),
      section === 'actions' ? rahcomApi.activities(from, range, province) : Promise.resolve([]),
      section === 'aggregate' ? rahcomApi.trafficSnapshotDates(province, from, to) : Promise.resolve([]),
    ]);
    const inRange = (value: string) => value >= from && value <= to;
    return [...new Set([
      ...solar.filter(inRange),
      ...ticketDates,
      ...activities.map((item) => item.activityDate.slice(0, 10)).filter(inRange),
      ...trafficDates,
    ])].sort();
  }, [organizationProvinces, section, province]);
  const [focusProvince, setFocusProvince] = useState(true);
  const [mapSystemsCount, setMapSystemsCount] = useState(0);
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const renderedMapSearchQuery = useDeferredValue(mapSearchQuery);
  const [mapUnmappedSolarDetails, setMapUnmappedSolarDetails] = useState<UnmappedSolarDetail[]>([]);
  const [mapIncidentSummary, setMapIncidentSummary] = useState<IncidentMapSummary>({ totalCodes: 0, mappedCodes: 0, details: [] });
  const [sectionSystemsCountState, setSectionSystemsCountState] = useState({ key: '', count: 0 });
  const [mapSystemsError, setMapSystemsError] = useState('');
  const [mapLocating, setMapLocating] = useState(false);
  const locateMeAction = useRef<(() => void) | null>(null);
  const [canLocateMe, setCanLocateMe] = useState(false);

  useEffect(() => {
    if (section === 'map') {
      const pendingSearch = window.sessionStorage.getItem('rahyar-rahcom-map-search');
      if (pendingSearch) {
        setMapSearchQuery(pendingSearch);
        window.sessionStorage.removeItem('rahyar-rahcom-map-search');
      }
    }
    const showSystemOnMap = (event: Event) => {
      const detail = (event as CustomEvent<{ systemId?: string; systemCode?: string }>).detail;
      if (!detail?.systemId || !detail.systemCode) return;
      window.sessionStorage.setItem('rahyar-rahcom-focus-system', detail.systemId);
      if (section === 'map') {
        setMapSearchQuery(detail.systemCode);
        return;
      }
      window.sessionStorage.setItem('rahyar-rahcom-map-search', detail.systemCode);
      router.push('/rahcom/map');
    };
    window.addEventListener('rahyar:show-system-on-map', showSystemOnMap);
    return () => window.removeEventListener('rahyar:show-system-on-map', showSystemOnMap);
  }, [router, section]);
  const [aggregateSetOperation, setAggregateSetOperation] = useState<'union' | 'intersection'>('union');
  const [aggregateSources, setAggregateSources] = useState({ traffic: true, road: true, solar: true, tickets: true });
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const savedOperation = window.localStorage.getItem('rahcom-aggregate-operation');
      if (savedOperation === 'union' || savedOperation === 'intersection') setAggregateSetOperation(savedOperation);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const updateAggregateSetOperation = (operation: 'union' | 'intersection') => {
    setAggregateSetOperation(operation);
    window.localStorage.setItem('rahcom-aggregate-operation', operation);
  };
  const [mapSourceFilterActive, setMapSourceFilterActive] = useState(false);
  const [mapFilterSource, setMapFilterSource] = useState<'traffic' | 'road-list' | 'solar' | 'tickets' | 'aggregate'>('solar');
  const [showMapIncidents, setShowMapIncidents] = useState(true);
  const renderedShowMapIncidents = useDeferredValue(showMapIncidents);
  const renderedMapFilterSource = useDeferredValue(mapFilterSource);
  const renderedMapSourceFilterActive = useDeferredValue(mapSourceFilterActive);
  const [solarSnapshotAvailable, setSolarSnapshotAvailable] = useState<boolean | null>(null);
  const [showSolarSnapshotNotice, setShowSolarSnapshotNotice] = useState(false);
  const solarSnapshotNoticeTimer = useRef<number | null>(null);
  const [solarSnapshots, setSolarSnapshots] = useState<RahcomSolarSnapshot[]>([]);
  const [selectedSolarSnapshotId, setSelectedSolarSnapshotId] = useState('');
  const [copyPreview, setCopyPreview] = useState<{ title: string; text: string } | null>(null);
  const [deletingSolarSnapshotId, setDeletingSolarSnapshotId] = useState<string | null>(null);
  const [solarSnapshotRevision, setSolarSnapshotRevision] = useState(0);
  const [solarSnapshotDeleteError, setSolarSnapshotDeleteError] = useState('');
  const renderedSolarSnapshotId = useDeferredValue(selectedSolarSnapshotId);
  const toolbarUpdating = renderedShowMapIncidents !== showMapIncidents
    || renderedMapFilterSource !== mapFilterSource
    || renderedMapSourceFilterActive !== mapSourceFilterActive
    || renderedSolarSnapshotId !== selectedSolarSnapshotId;
  const [mapLocationError, setMapLocationError] = useState(false);
  const [canManageRahcom, setCanManageRahcom] = useState(false);
  const [canRecordActivities, setCanRecordActivities] = useState(false);
  const [solarFormOpen, setSolarFormOpen] = useState(false);
  const handleMapCount = useCallback((count: number) => setMapSystemsCount(count), []);
  const handleUnmappedSolarDetails = useCallback((details: UnmappedSolarDetail[]) => setMapUnmappedSolarDetails(details), []);
  const handleIncidentMapSummary = useCallback((summary: IncidentMapSummary) => setMapIncidentSummary(summary), []);
  const mapDiscrepancyDetails = useMemo(() => {
    const byCode = new Map<string, UnmappedSolarDetail>();
    for (const detail of [...mapIncidentSummary.details, ...mapUnmappedSolarDetails]) {
      const key = detail.code.normalize('NFKC').trim().toUpperCase();
      if (!byCode.has(key) || detail.reason === 'unregistered') byCode.set(key, detail);
    }
    return [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
  }, [mapIncidentSummary.details, mapUnmappedSolarDetails]);
  const sectionCountKey = `${section}:${date ?? 'today'}:${province}`;
  const sectionSystemsCount = sectionSystemsCountState.key === sectionCountKey ? sectionSystemsCountState.count : 0;
  const handleSectionSystemsCount = useCallback((count: number) => setSectionSystemsCountState({ key: sectionCountKey, count }), [sectionCountKey]);
  const handleMapError = useCallback((error: string) => setMapSystemsError(error), []);
  const handleLocationStatus = useCallback((status: { locating: boolean; error: boolean }) => { setMapLocationError(status.error); setMapLocating(status.locating); }, []);
  const handleLocateMeReady = useCallback((action: (() => void) | null) => { locateMeAction.current = action; setCanLocateMe(Boolean(action)); }, []);
  const handleSolarSnapshots = useCallback((snapshots: RahcomSolarSnapshot[] | null) => {
    if (snapshots === null) {
      setSolarSnapshotAvailable(null);
      setSolarSnapshots([]);
      return;
    }
    const ordered = [...snapshots].sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime() || new Date(right.capturedAt).getTime() - new Date(left.capturedAt).getTime());
    setSolarSnapshots(ordered);
    const daySnapshots = ordered.filter((snapshot) => tehranDateKey(snapshot.capturedAt) === (date ?? tehranDateKey()));
    setSolarSnapshotAvailable(daySnapshots.length > 0);
    setSelectedSolarSnapshotId((current) => daySnapshots.some((snapshot) => snapshot.id === current) ? current : daySnapshots[0]?.id ?? '');
  }, [date]);
  useEffect(() => {
    if (accessState !== 'allowed' || !organizationProvinces?.length || !province || !['map', 'daily-traffic', 'solar-daily', 'aggregate'].includes(section)) return;
    let active = true;
    const clearFrame = window.requestAnimationFrame(() => { if (active) handleSolarSnapshots(null); });
    void rahcomApi.solarSnapshots(province, date ?? undefined).then((snapshots) => {
      if (!active) return;
      window.cancelAnimationFrame(clearFrame);
      handleSolarSnapshots(snapshots);
    }).catch(() => {
      if (!active) return;
      window.cancelAnimationFrame(clearFrame);
      handleSolarSnapshots([]);
    });
    return () => { active = false; window.cancelAnimationFrame(clearFrame); };
  }, [accessState, date, handleSolarSnapshots, organizationProvinces, province, section]);
  const snapshotsForDate = solarSnapshots.filter((snapshot) => tehranDateKey(snapshot.capturedAt) === (date ?? tehranDateKey()));
  const selectedSolarSnapshot = snapshotsForDate.find((snapshot) => snapshot.id === selectedSolarSnapshotId) ?? snapshotsForDate[0] ?? null;
  const openSolarHeadingPreview = () => {
    if (!selectedSolarSnapshot) return;
    const captureTime = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(new Date(selectedSolarSnapshot.capturedAt));
    const text = `solar\n${formatJalaliDate(date ?? tehranDateKey())}\n${captureTime}`;
    setCopyPreview({ title: uiMessage(locale, 'solarCopySelection'), text });
  };
  async function deleteSolarSnapshot(snapshot: RahcomSolarSnapshot) {
    if (!canManageRahcom || deletingSolarSnapshotId) return;
    const ordinal = new Intl.NumberFormat(locale).format(rahcomSolarSnapshotNumber(snapshot, snapshotsForDate));
    if (!window.confirm(`${uiMessage(locale, 'solarDeleteSnapshotConfirm')} (${ordinal})`)) return;
    setDeletingSolarSnapshotId(snapshot.id);
    setSolarSnapshotDeleteError('');
    try {
      await rahcomApi.deleteSolarSnapshot(snapshot.id);
      const remaining = solarSnapshots.filter((item) => item.id !== snapshot.id);
      const remainingForDate = remaining.filter((item) => tehranDateKey(item.capturedAt) === (date ?? tehranDateKey()));
      setSolarSnapshots(remaining);
      setSolarSnapshotAvailable(remainingForDate.length > 0);
      if (selectedSolarSnapshotId === snapshot.id) setSelectedSolarSnapshotId(remainingForDate[0]?.id ?? '');
      setSolarSnapshotRevision((revision) => revision + 1);
    } catch (reason) {
      setSolarSnapshotDeleteError(reason instanceof Error ? reason.message : uiMessage(locale, 'solarLoadFailed'));
    } finally {
      setDeletingSolarSnapshotId(null);
    }
  }
  const solarSnapshotPicker = snapshotsForDate.length > 0 ? <SolarSnapshotPicker snapshots={snapshotsForDate} selectedId={selectedSolarSnapshot?.id ?? ''} locale={locale} onSelect={setSelectedSolarSnapshotId} canDelete={canManageRahcom} deletingId={deletingSolarSnapshotId} onDelete={(snapshot) => void deleteSolarSnapshot(snapshot)} /> : null;
  const mapFilterSourceLabels = {
    traffic: locale === 'fa' ? '\u0628\u062f\u0648\u0646 \u062a\u0631\u062f\u062f' : uiMessage(locale, 'rahcomDailyTraffic'),
    'road-list': uiMessage(locale, 'rahcomRoadList'),
    solar: uiMessage(locale, 'rahcomSolarDaily'),
    tickets: uiMessage(locale, 'rahcomTickets'),
    aggregate: uiMessage(locale, 'rahcomAggregateList'),
  };
  const solarMapUnavailable = mapFilterSource === 'solar' && !(solarSnapshotAvailable === true && selectedSolarSnapshot);
  const notifyMissingSolarSnapshot = () => {
    setShowSolarSnapshotNotice(true);
    if (solarSnapshotNoticeTimer.current !== null) window.clearTimeout(solarSnapshotNoticeTimer.current);
    solarSnapshotNoticeTimer.current = window.setTimeout(() => {
      solarSnapshotNoticeTimer.current = null;
      setShowSolarSnapshotNotice(false);
    }, 3000);
  };
  useEffect(() => () => {
    if (solarSnapshotNoticeTimer.current !== null) window.clearTimeout(solarSnapshotNoticeTimer.current);
  }, []);
  const MapFilterIcon = mapFilterSource === 'traffic' ? ClipboardList : mapFilterSource === 'road-list' ? Route : mapFilterSource === 'solar' ? Sun : mapFilterSource === 'tickets' ? Ticket : Layers;
  useEffect(() => {
    const initialized = window.localStorage.getItem('rahcom-show-incidents-default-v2') === 'true';
    if (!initialized) {
      window.localStorage.setItem('rahcom-show-incidents', 'true');
      window.localStorage.setItem('rahcom-show-incidents-default-v2', 'true');
      return;
    }
    const stored = window.localStorage.getItem('rahcom-show-incidents') !== 'false';
    queueMicrotask(() => setShowMapIncidents(stored));
  }, []);

  useEffect(() => {
    let active = true;
    const organizationId = getCurrentOrganizationId();
    if (!organizationId) {
      queueMicrotask(() => { if (active) setAccessState('denied'); });
      return () => { active = false; };
    }
    void Promise.all([settingsApi.getOrganizationAccess(organizationId), rahcomApi.access()]).then(([access, rahcomAccess]) => {
      if (!active) return;
      const provinces = Array.isArray(rahcomAccess.provinces) ? rahcomAccess.provinces : [];
      setOrganizationProvinces(provinces);
      setCanManageRahcom(Boolean(access.canManageRahcom));
      setCanRecordActivities(rahcomAccess.canRecordActivities);
      if (!provinces.length) {
        setProvince('');
        setAccessState(access.canViewRahcom ? 'no-province' : 'denied');
        return;
      }
      if (!rahcomAccess.hasProvinceAccess || !provinces.includes(rahcomAccess.selectedProvince ?? '')) {
        setProvince('');
        setAccessState('no-province');
        return;
      }
      setProvince(rahcomAccess.selectedProvince!);
      setAccessState(access.canViewRahcom ? 'allowed' : 'denied');
    }).catch(() => {
      if (active) setAccessState('error');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const userId = getCurrentUser()?.id;
    const key = `rahyar-selected-province:${userId || 'current'}`;
    const frame = window.requestAnimationFrame(() => {
      setFocusProvince(window.localStorage.getItem('rahyar-rahcom-focus-province') !== 'false');
    });
    const onProvinceChange = (event: Event) => {
      const selected = (event as CustomEvent<{ province?: string }>).detail?.province;
      if (selected && (selected === 'all' || organizationProvinces?.includes(selected))) setProvince(selected);
    };
    const onStorageChange = (event: StorageEvent) => {
      if (event.key === key && event.newValue && (event.newValue === 'all' || organizationProvinces?.includes(event.newValue))) setProvince(event.newValue);
      if (event.key === 'rahyar-rahcom-focus-province') setFocusProvince(event.newValue !== 'false');
    };
    window.addEventListener('rahyar:province-change', onProvinceChange);
    window.addEventListener('storage', onStorageChange);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('rahyar:province-change', onProvinceChange);
      window.removeEventListener('storage', onStorageChange);
    };
  }, [organizationProvinces]);

  return (
    <main dir={getLocaleDirection(locale)} className={section === 'map' ? 'mx-auto flex h-full min-h-0 w-full max-w-none flex-col gap-2 overflow-hidden' : section === 'solar-daily' ? 'flex h-full min-h-0 w-full min-w-0 max-w-full flex-col overflow-hidden' : section === 'systems' || section === 'sites' || section === 'tickets' || section === 'aggregate' || section === 'daily-traffic' || section === 'inventory' ? `flex h-full min-h-0 w-full min-w-0 max-w-full flex-col overflow-hidden ${section === 'daily-traffic' ? 'rahcom-horizontal-overflow-page' : ''}` : section === 'actions' ? 'w-full max-w-none space-y-3' : 'mx-auto max-w-5xl space-y-5'}>
      {accessState !== 'no-province' && section !== 'systems' && section !== 'sites' && section !== 'daily-traffic' && section !== 'actions' && section !== 'inventory' && <RahcomToolbar as="header" className={`rahcom-mobile-toolbar ${section === 'map' ? 'mb-[4px] max-sm:-mb-[4px] flex shrink-0 flex-wrap items-center gap-1 overflow-visible sm:flex-nowrap sm:overflow-x-auto' : section === 'solar-daily' || section === 'aggregate' ? 'mb-[8px] max-sm:mb-[4px] flex shrink-0 flex-wrap items-center gap-2 overflow-visible sm:flex-nowrap sm:overflow-x-auto py-1' : section === 'tickets' ? 'mb-[12px] max-sm:mb-[4px] flex shrink-0 flex-wrap items-center justify-start gap-2' : 'space-y-2 rounded-2xl border border-border bg-card p-3 sm:p-4'} max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:overflow-y-hidden max-sm:pb-2`}>
        <div className={section === 'map' || section === 'solar-daily' || section === 'aggregate' ? 'contents' : 'flex flex-wrap items-center gap-2'}>
          {section === 'map' && <><RahcomHeaderDate compact /><SolarSnapshotPicker snapshots={snapshotsForDate} selectedId={selectedSolarSnapshot?.id ?? ''} locale={locale} onSelect={setSelectedSolarSnapshotId} canDelete={canManageRahcom} deletingId={deletingSolarSnapshotId} onDelete={(snapshot) => void deleteSolarSnapshot(snapshot)} /></>}
          {section === 'map' && <MapSystemsCapsule systemsCount={mapSystemsCount} details={mapDiscrepancyDetails} locale={locale} />}
          {section === 'map' && <MapSearchCapsule locale={locale} initialQuery={mapSearchQuery} onQueryChange={setMapSearchQuery} />}
          {section !== 'map' && <><RahcomHeaderDate compact loadMarkedDates={['solar-daily', 'tickets', 'aggregate', 'actions'].includes(section) ? loadSectionMarkedDates : undefined} />{['solar-daily', 'aggregate'].includes(section) && solarSnapshotPicker}</>}
          {section === 'solar-daily' && <button type="button" onClick={openSolarHeadingPreview} disabled={!selectedSolarSnapshot} aria-label={uiMessage(locale, 'solarCopySelection')} title={uiMessage(locale, 'solarCopySelection')} className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50"><Copy size={16} /></button>}
          {section === 'solar-daily' && solarSnapshotDeleteError && <span role="alert" className="max-w-56 truncate text-xs text-destructive" title={solarSnapshotDeleteError}>{solarSnapshotDeleteError}</span>}
          {['solar-daily', 'tickets', 'aggregate'].includes(section) && <RahcomCountCapsule count={sectionSystemsCount} />}
          {section === 'aggregate' && <button type="button" onClick={() => window.dispatchEvent(new Event('rahcom:aggregate-download'))} aria-label={uiMessage(locale, 'solarDownloadExcel')} data-toolbar-label={locale === 'fa' ? 'Ø¯Ø§Ù†Ù„ÙˆØ¯' : 'Download'} title={uiMessage(locale, 'solarDownloadExcel')} className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-primary hover:text-primary"><Download size={17} aria-hidden="true" /></button>}
          {section === 'solar-daily' && <button type="button" aria-pressed={solarFormOpen} onClick={() => setSolarFormOpen((open) => !open)} aria-label={uiMessage(locale, solarFormOpen ? 'solarCloseForm' : 'solarAddSnapshot')} title={uiMessage(locale, solarFormOpen ? 'solarCloseForm' : 'solarAddSnapshot')} style={solarFormOpen ? { backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)', borderColor: 'var(--primary)' } : undefined} className={`grid size-9 shrink-0 place-items-center rounded-full border transition-colors ${solarFormOpen ? '' : 'border-border bg-background text-foreground hover:border-primary hover:text-primary'}`}>{solarFormOpen ? <X size={17} /> : <Plus size={17} />}</button>}
          {section === 'tickets' && canManageRahcom && <button type="button" onClick={() => window.dispatchEvent(new Event('rahyar:tickets-upload-click'))} aria-label={uiMessage(locale, 'rahcomUploadExcel')} title={uiMessage(locale, 'rahcomUploadExcel')} className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-primary hover:text-primary"><Upload size={17} /></button>}
          {section === 'tickets' && <RahcomWrapTextButton pressed={ticketsWrapLongText} onPressedChange={() => setTicketsWrapLongText((enabled) => !enabled)} wrapLabel={uiMessage(locale, 'rahcomWrapLongTableText')} singleLineLabel={uiMessage(locale, 'rahcomKeepTableTextSingleLine')} />}
          {section === 'tickets' && <button type="button" onClick={() => window.dispatchEvent(new Event('rahyar:tickets-download-click'))} aria-label={uiMessage(locale, 'solarDownloadExcel')} title={uiMessage(locale, 'solarDownloadExcel')} className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-primary hover:text-primary"><Download size={17} /></button>}
          {section === 'tickets' && <TicketsHeadingCopyButton locale={locale} date={date ?? tehranDateKey()} province={province} />}
          {section === 'aggregate' && <>
            <button type="button" aria-pressed={showMapIncidents} aria-label={uiMessage(locale, 'rahcomIncidentFilter')} title={uiMessage(locale, 'rahcomIncidentFilter')} onClick={() => animateRahcomTableChange(() => { const enabled = !showMapIncidents; setShowMapIncidents(enabled); window.localStorage.setItem('rahcom-show-incidents', String(enabled)); })} style={showMapIncidents ? { backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)', borderColor: 'var(--primary)' } : undefined} className={`grid size-9 shrink-0 place-items-center rounded-full border transition-colors ${showMapIncidents ? '' : 'border-border bg-background text-muted-foreground hover:bg-muted'}`}><RahcomTagIcon aria-hidden="true" /></button>
            <div className="inline-flex h-9 shrink-0 overflow-hidden rounded-full border border-border bg-background text-sm" role="group" aria-label={uiMessage(locale, 'rahcomAggregateOperation')}>
              <RahcomToolbarOption icon={Combine} label={uiMessage(locale, 'rahcomAggregateUnion')} pressed={aggregateSetOperation === 'union'} onClick={() => animateRahcomTableChange(() => updateAggregateSetOperation('union'))} />
              <RahcomToolbarOption icon={SquaresIntersect} label={uiMessage(locale, 'rahcomAggregateIntersection')} pressed={aggregateSetOperation === 'intersection'} onClick={() => animateRahcomTableChange(() => updateAggregateSetOperation('intersection'))} className="border-s border-border" />
            </div>
            <div className="inline-flex h-9 shrink-0 overflow-hidden rounded-full border border-border bg-background text-sm" role="group" aria-label={uiMessage(locale, 'rahcomAggregateList')}>
              {([
                ['traffic', locale === 'fa' ? '\u0628\u062f\u0648\u0646 \u062a\u0631\u062f\u062f' : uiMessage(locale, 'rahcomDailyTraffic'), CircleOff],
                ['road', uiMessage(locale, 'rahcomRoadList'), Route],
                ['tickets', uiMessage(locale, 'rahcomTickets'), Ticket],
                ['solar', uiMessage(locale, 'rahcomSolarDaily'), Sun],
              ] as const).map(([source, label, Icon], index) => <RahcomToolbarOption key={source} icon={Icon} label={label} pressed={aggregateSources[source]} onClick={() => animateRahcomTableChange(() => setAggregateSources((current) => ({ ...current, [source]: !current[source] })))} className={index ? 'border-s border-border' : ''} />)}
            </div>
          </>}
          {section === 'map' && <button type="button" aria-pressed={showMapIncidents} aria-label={uiMessage(locale, 'rahcomIncidentFilter')} title={uiMessage(locale, 'rahcomIncidentFilter')} onClick={() => animateRahcomTableChange(() => { const enabled = !showMapIncidents; setShowMapIncidents(enabled); window.localStorage.setItem('rahcom-show-incidents', String(enabled)); })} style={showMapIncidents ? { backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)', borderColor: 'var(--primary)' } : undefined} className={`grid size-9 shrink-0 place-items-center rounded-full border transition-colors ${showMapIncidents ? '' : 'border-border bg-background text-muted-foreground hover:bg-muted'}`}><RahcomTagIcon aria-hidden="true" /></button>}
          {section === 'map' && (mapLocationError || mapSystemsError) && <div className="flex h-9 shrink-0 items-center gap-2">
            {mapLocationError && <span role="alert" className="whitespace-nowrap text-xs text-destructive">{uiMessage(locale, 'rahcomLocationUnavailable')}</span>}
            {mapSystemsError && <span role="alert" className="whitespace-nowrap text-xs text-destructive">{mapSystemsError}</span>}
          </div>}
        </div>
        {section === 'map' && <div className="contents">
          <span id="rahcom-map-road-code-toolbar-slot" className="inline-flex shrink-0" />
          {province !== 'all' && <button type="button" aria-pressed={focusProvince} aria-label={uiMessage(locale, 'rahcomFocusProvince')} title={uiMessage(locale, 'rahcomFocusProvince')} onClick={() => {
              const enabled = !focusProvince;
              setFocusProvince(enabled);
              window.localStorage.setItem('rahyar-rahcom-focus-province', String(enabled));
            }} style={focusProvince ? { backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)', borderColor: 'var(--primary)' } : undefined} className={`grid size-9 shrink-0 place-items-center rounded-full border transition-colors ${focusProvince ? '' : 'border-border bg-background text-muted-foreground hover:bg-muted'}`}><Scan size={17} /></button>}
          <button type="button" onClick={() => { setMapLocationError(false); locateMeAction.current?.(); }} disabled={!canLocateMe || mapLocating} aria-label={uiMessage(locale, 'rahcomLocateMe')} title={uiMessage(locale, 'rahcomLocateMe')} className="inline-grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground hover:bg-muted disabled:opacity-50">{mapLocating ? <span className="size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" /> : <LocateFixed size={16} />}</button>
          <label className="sr-only" htmlFor="rahcom-map-filter-source">{uiMessage(locale, 'rahcomMapFilterSource')}</label>
          <select id="rahcom-map-filter-source" value={mapFilterSource} onChange={(event) => setMapFilterSource(event.target.value as typeof mapFilterSource)} aria-label={uiMessage(locale, 'rahcomMapFilterSource')} title={uiMessage(locale, 'rahcomMapFilterSource')} className="rahcom-capsule-select h-9 max-w-36 shrink rounded-full border border-border bg-background px-2 text-xs text-foreground max-sm:w-28 max-sm:max-w-28">
            {(['solar', 'traffic', 'road-list', 'tickets', 'aggregate'] as const).map((source) => <option key={source} value={source}>{mapFilterSourceLabels[source]}</option>)}
          </select>
          <button type="button" aria-pressed={mapSourceFilterActive} aria-disabled={solarMapUnavailable} aria-label={`${uiMessage(locale, 'rahcomMapShowSource')}: ${mapFilterSourceLabels[mapFilterSource]}`} title={solarMapUnavailable ? uiMessage(locale, 'rahcomSolarTodaySnapshotMissing') : `${uiMessage(locale, 'rahcomMapShowSource')}: ${mapFilterSourceLabels[mapFilterSource]}`} onClick={() => {
            if (solarMapUnavailable) { notifyMissingSolarSnapshot(); return; }
            setMapSourceFilterActive((enabled) => !enabled);
          }} style={mapSourceFilterActive ? { backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)', borderColor: 'var(--primary)' } : undefined} className={`grid size-9 shrink-0 place-items-center rounded-full border transition-colors ${solarMapUnavailable ? 'cursor-not-allowed opacity-40' : ''} ${mapSourceFilterActive ? '' : 'border-border bg-background text-muted-foreground hover:bg-muted'}`}><MapFilterIcon size={18} /></button>
          {mapFilterSource === 'aggregate' && <>
            <div className="inline-flex h-9 shrink-0 overflow-hidden rounded-full border border-border bg-background text-sm" role="group" aria-label={uiMessage(locale, 'rahcomAggregateOperation')}>
              <RahcomToolbarOption icon={Combine} label={uiMessage(locale, 'rahcomAggregateUnion')} pressed={aggregateSetOperation === 'union'} onClick={() => animateRahcomTableChange(() => updateAggregateSetOperation('union'))} />
              <RahcomToolbarOption icon={SquaresIntersect} label={uiMessage(locale, 'rahcomAggregateIntersection')} pressed={aggregateSetOperation === 'intersection'} onClick={() => animateRahcomTableChange(() => updateAggregateSetOperation('intersection'))} className="border-s border-border" />
            </div>
            <div className="inline-flex h-9 shrink-0 overflow-hidden rounded-full border border-border bg-background text-sm" role="group" aria-label={uiMessage(locale, 'rahcomAggregateList')}>
              {([
                ['traffic', mapFilterSourceLabels.traffic, CircleOff],
                ['road', uiMessage(locale, 'rahcomRoadList'), Route],
                ['tickets', uiMessage(locale, 'rahcomTickets'), Ticket],
                ['solar', uiMessage(locale, 'rahcomSolarDaily'), Sun],
              ] as const).map(([source, label, Icon], index) => <RahcomToolbarOption key={source} icon={Icon} label={label} pressed={aggregateSources[source]} onClick={() => animateRahcomTableChange(() => setAggregateSources((current) => ({ ...current, [source]: !current[source] })))} className={index ? 'border-s border-border' : ''} />)}
            </div>
          </>}
        </div>}
        {section === 'solar-daily' && <div id="rahcom-solar-table-controls" className="contents" />}
        {toolbarUpdating && <span role="status" aria-label={uiMessage(locale, 'rahcomSystemsLoading')} className="ms-auto inline-flex size-9 shrink-0 items-center justify-center text-primary"><span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /></span>}
      </RahcomToolbar>}
      {showSolarSnapshotNotice && <div role="status" aria-live="polite" className="fixed bottom-5 start-1/2 z-[1200] -translate-x-1/2 rounded-lg border border-border bg-card px-4 py-2 text-sm text-card-foreground shadow-xl">{uiMessage(locale, 'rahcomSolarTodaySnapshotMissing')}</div>}

      {accessState === 'loading' ? (
        <p role="status" className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">{uiMessage(locale, 'rahcomSystemsLoading')}</p>
      ) : accessState === 'denied' ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">{uiMessage(locale, 'rahcomAccessDenied')}</p>
      ) : accessState === 'error' ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">{uiMessage(locale, 'rahcomAccessCheckFailed')}</p>
      ) : accessState === 'no-province' ? (
        <section role="status" dir={getLocaleDirection(locale)} className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
          <p>{organizationProvinces?.length ? uiMessage(locale, 'rahcomProvinceSelectionRequired') : uiMessage(locale, 'rahcomNoProvinceConfigured')}</p>
          {!organizationProvinces?.length && <Link href="/settings/organization" className="mt-3 inline-flex font-medium text-primary hover:underline">{uiMessage(locale, 'sidebarSettings')} · {uiMessage(locale, 'sidebarOrganizationStructure')}</Link>}
        </section>
      ) : section === 'map' ? (
        <section aria-label={uiMessage(locale, 'rahcomMap')} className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-card">
          <OpenStreetMap focusProvince={focusProvince} canManage={canManageRahcom} mapSearchQuery={renderedMapSearchQuery} mapSourceFilterActive={renderedMapSourceFilterActive} mapFilterSource={renderedMapFilterSource} aggregateSetOperation={aggregateSetOperation} aggregateSources={aggregateSources} selectedSolarSnapshotId={renderedSolarSnapshotId} showMapIncidents={renderedShowMapIncidents} onSystemsCountChange={handleMapCount} onUnmappedSolarDetailsChange={handleUnmappedSolarDetails} onIncidentMapSummaryChange={handleIncidentMapSummary} onSystemsErrorChange={handleMapError} onLocationStatusChange={handleLocationStatus} onLocateMeReady={handleLocateMeReady} onSolarSnapshotsChange={handleSolarSnapshots} />
        </section>
      ) : section === 'actions' ? (
        <>
          <RahcomActions canManage={canManageRahcom} canRecord={canRecordActivities} selectedProvince={province} loadMarkedDates={loadSectionMarkedDates} />
        </>
      ) : section === 'systems' ? (
          <RahcomSystemsList canManage={canManageRahcom} selectedProvince={province} />
      ) : section === 'sites' ? (
          <RahcomSitesList selectedProvince={province} canManage={canManageRahcom} />
      ) : section === 'inventory' ? (
          <RahcomInventory selectedProvince={province} canManage={canManageRahcom} />
      ) : section === 'solar-daily' ? (
        <RahcomSolarDaily formOpen={solarFormOpen} onFormOpenChange={setSolarFormOpen} selectedProvince={province} canManage={canManageRahcom} selectedSnapshotId={renderedSolarSnapshotId} onSnapshotSelect={setSelectedSolarSnapshotId} onSolarSnapshotsChange={handleSolarSnapshots} onSystemCountChange={handleSectionSystemsCount} showIncidents={showMapIncidents} onToggleIncidents={() => { const enabled = !showMapIncidents; setShowMapIncidents(enabled); window.localStorage.setItem('rahcom-show-incidents', String(enabled)); }} snapshotRevision={solarSnapshotRevision} />
      ) : section === 'aggregate' ? (
        <RahcomAggregateList onSystemCountChange={handleSectionSystemsCount} selectedProvince={province} showIncidents={showMapIncidents} setOperation={aggregateSetOperation} sources={aggregateSources} />
      ) : section === 'tickets' ? (
        <RahcomTickets onSystemCountChange={handleSectionSystemsCount} wrapLongText={ticketsWrapLongText} />
      ) : (
        <RahcomDailyTraffic provinceFilter={province} solarSnapshotPicker={solarSnapshotPicker} />
      )}
      <RahcomCopyPreview open={Boolean(copyPreview)} title={copyPreview?.title ?? ''} text={copyPreview?.text ?? ''} locale={locale} onClose={() => setCopyPreview(null)} />
    </main>
  );
}
