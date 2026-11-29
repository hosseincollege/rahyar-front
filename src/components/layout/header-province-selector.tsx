'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, MapPinned } from 'lucide-react';
import { getCurrentOrganizationId, getCurrentUser } from '@/lib/api/shared/auth-api';
import { settingsApi, type BranchItem } from '@/lib/api/settings-api';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { uiMessage } from '@/lib/ui-messages';
import { iranProvinces, rahcomApi, type RahcomAccess } from '@/lib/api/rahcom/rahcom-api';

function storageKey(userId?: string) {
  return `rahyar-selected-province:${userId || 'current'}`;
}

function provinceIdForBranch(branch: Pick<BranchItem, 'code' | 'name'>) {
  const prefix = 'DEMO-PROVINCE-';
  const idFromCode = branch.code.startsWith(prefix) ? branch.code.slice(prefix.length).toLowerCase() : '';
  if (iranProvinces.some(([id]) => id === idFromCode)) return idFromCode;
  const branchName = branch.name.trim().replace(/^\u0627\u0633\u062a\u0627\u0646\s*/, '');
  return iranProvinces.find(([, name]) => name.trim() === branchName)?.[0] ?? '';
}

export function HeaderProvinceSelector({ userId, embedded = false }: { userId?: string; embedded?: boolean }) {
  const { locale } = usePreferences();
  const currentUser = getCurrentUser();
  const isDemoUser = currentUser?.role?.trim().toUpperCase() === 'DEMO_USER';
  const [province, setProvince] = useState('all');
  const provinceRef = useRef(province);
  provinceRef.current = province;
  const [offices, setOffices] = useState<Array<{ id: string; name: string }>>([]);
  const [access, setAccess] = useState<RahcomAccess | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [provinceSaveFailed, setProvinceSaveFailed] = useState(false);
  const [organizationBranchesVersion, setOrganizationBranchesVersion] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const provinceRequest = useRef(0);
  const label = uiMessage(locale, 'rahcomProvince');
  const allProvincesLabel = uiMessage(locale, 'rahcomAllProvinces');
  const selectedProvinceName = offices.length === 0
    ? uiMessage(locale, 'rahcomUnassignedProvince')
    : province === 'all'
      ? allProvincesLabel
      : offices.find(({ id }) => id === province)?.name ?? uiMessage(locale, 'rahcomUnassignedProvince');
  const sortedOffices = [...offices].sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  const numberFormat = new Intl.NumberFormat(locale);

  useEffect(() => {
    const refreshBranches = () => setOrganizationBranchesVersion((version) => version + 1);
    window.addEventListener('organization-branches-changed', refreshBranches);
    return () => window.removeEventListener('organization-branches-changed', refreshBranches);
  }, []);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  useEffect(() => {
    let active = true;
    const organizationId = getCurrentOrganizationId();
    if (!organizationId) {
      void Promise.resolve().then(() => {
        if (!active) return;
        setOffices([]);
        setLoaded(true);
      });
      return () => { active = false; };
    }

    void rahcomApi.access().then(async (rahcomAccess) => {
      if (!active) return;
      const branches = await settingsApi.getBranches(organizationId).catch(() => [] as BranchItem[]);
      if (!active) return;
      const branchProvinces = branches
        .filter((branch) => branch.isActive !== false)
        .map((branch) => {
          const id = provinceIdForBranch(branch);
          const configuredName = iranProvinces.find(([provinceId]) => provinceId === id)?.[1];
          return { id, name: configuredName ?? branch.name };
        })
        .filter((branch): branch is { id: string; name: string } => Boolean(branch.id))
        .filter((branch, index, list) => list.findIndex((candidate) => candidate.id === branch.id) === index)
        .sort((a, b) => iranProvinces.findIndex(([id]) => id === a.id) - iranProvinces.findIndex(([id]) => id === b.id));
      // The selector must reflect the organization's configured active branches.
      // iranProvinces is only used to normalize/display known branch names; it is
      // not the source of available provinces.
      const available = isDemoUser
        ? branchProvinces.filter(({ id }) => id === 'isfahan')
        : branchProvinces;
      setAccess(rahcomAccess);
      setOffices(available);
      const currentProvince = provinceRef.current;
      const preferredProvince = rahcomAccess.canSwitchProvince
        ? rahcomAccess.selectedProvince
        : rahcomAccess.province;
      const initial = available.some(({ id }) => id === currentProvince)
        ? currentProvince
        : available.some(({ id }) => id === preferredProvince)
          ? preferredProvince!
          : 'all';
      setProvince(initial);
      window.localStorage.setItem(storageKey(userId), initial);
      window.dispatchEvent(new CustomEvent('rahyar:province-change', { detail: { userId, province: initial } }));
      setLoaded(true);
    }).catch(() => {
      if (active) {
        setOffices([]);
        setAccess(null);
        setProvince('all');
        window.localStorage.setItem(storageKey(userId), 'all');
        window.dispatchEvent(new CustomEvent('rahyar:province-change', { detail: { userId, province: 'all' } }));
        setLoaded(true);
      }
    });

    return () => { active = false; };
  }, [isDemoUser, organizationBranchesVersion, userId]);

  async function selectProvince(value: string) {
    if (!access?.canSwitchProvince) return;
    const nextProvince = value === 'all' && access.province ? access.province : value;
    if (nextProvince === province) { setOpen(false); return; }
    const previousProvince = province;
    const requestId = ++provinceRequest.current;
    setProvinceSaveFailed(false);
    setProvince(nextProvince);
    setOpen(false);
    window.localStorage.setItem(storageKey(userId), nextProvince);
    window.dispatchEvent(new CustomEvent('rahyar:province-change', { detail: { userId, province: nextProvince } }));
    try {
      await rahcomApi.setSelectedProvince(nextProvince);
      window.dispatchEvent(new CustomEvent('rahyar:province-change', { detail: { userId, province: nextProvince } }));
    } catch {
      if (requestId !== provinceRequest.current) return;
      setProvince(previousProvince);
      setProvinceSaveFailed(true);
      setOpen(true);
      window.localStorage.setItem(storageKey(userId), previousProvince);
      window.dispatchEvent(new CustomEvent('rahyar:province-change', { detail: { userId, province: previousProvince } }));
    }
  }

  if (!loaded) return null;
  if (offices.length === 0) {
    return <div dir={getLocaleDirection(locale)} aria-label={`${label}: ${selectedProvinceName}`} title={`${label}: ${selectedProvinceName}`} className="pointer-events-auto flex h-9 max-w-44 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-2 text-xs text-[var(--muted-foreground)] sm:max-w-52 sm:px-3 sm:text-sm"><MapPinned size={17} aria-hidden="true" /><span className="truncate">{selectedProvinceName}</span></div>;
  }
  if (isDemoUser) {
    return (
      <div dir={getLocaleDirection(locale)} aria-label={`${label}: ${selectedProvinceName}`} title={`${label}: ${selectedProvinceName}`} className="pointer-events-auto flex h-9 max-w-44 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-2 text-xs text-[var(--foreground)] sm:max-w-52 sm:px-3 sm:text-sm">
        <MapPinned size={17} aria-hidden="true" />
        <span className="truncate">{selectedProvinceName}</span>
      </div>
    );
  }
  if (!access?.canSwitchProvince || offices.length === 0) {
    return <div dir={getLocaleDirection(locale)} aria-label={`${label}: ${selectedProvinceName}`} title={`${label}: ${selectedProvinceName}`} className="pointer-events-auto flex h-9 max-w-44 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-2 text-xs text-[var(--foreground)] sm:max-w-52 sm:px-3"><MapPinned size={17} aria-hidden="true" /><span className="truncate text-sm">{selectedProvinceName}</span></div>;
  }
  if (embedded) {
    return (
      <label dir={getLocaleDirection(locale)} className="pointer-events-auto block shrink-0">
        <span className="sr-only">{label}</span>
        <select aria-label={label} value={province} onChange={(event) => selectProvince(event.target.value)} style={{ backgroundColor: 'var(--gray-header, var(--surface))' }} className="h-8 max-w-full rounded-lg border border-[var(--border)] px-2 text-xs text-[var(--foreground)] outline-none focus:border-[var(--primary)] sm:h-9 sm:max-w-44 sm:rounded-xl sm:px-3 sm:text-sm">
          <option value="all">{uiMessage(locale, 'rahcomAllProvinces')}</option>
          {sortedOffices.map(({ id, name }, index) => <option key={id} value={id}>{numberFormat.format(index + 1)} {name}</option>)}
        </select>
        {provinceSaveFailed && <span role="alert" className="mt-1 block max-w-44 text-xs text-red-500">{uiMessage(locale, 'rahcomProvinceSaveFailed')}</span>}
      </label>
    );
  }
  return (
    <div ref={dropdownRef} dir={getLocaleDirection(locale)} className="pointer-events-auto relative shrink-0">
      <button type="button" onClick={() => { if (!open) setProvinceSaveFailed(false); setOpen((value) => !value); }} aria-label={`${label}: ${selectedProvinceName}`} aria-haspopup="menu" aria-expanded={open} aria-controls="header-province-selector-menu" title={`${label}: ${selectedProvinceName}`} style={open ? { backgroundColor: 'var(--primary)', borderColor: 'var(--primary)', color: '#000' } : undefined} className={`flex h-9 max-w-44 items-center justify-center gap-2 rounded-xl border px-2 text-xs transition-colors sm:max-w-52 sm:px-3 ${open ? 'text-black' : 'border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)] hover:bg-[var(--background)] hover:text-[var(--primary)]'}`}>
        <MapPinned size={17} className={open ? 'text-black' : undefined} aria-hidden="true" />
        <span className="truncate text-sm">{selectedProvinceName}</span>
      </button>
      {open && <div id="header-province-selector-menu" role="menu" style={{ backgroundColor: 'var(--gray-header, var(--surface))' }} className={`absolute ${getLocaleDirection(locale) === 'rtl' ? 'end-0' : 'start-0'} top-full z-[110] mt-2 max-h-[min(65vh,24rem)] w-[min(15rem,calc(100vw-1rem))] space-y-1 overflow-y-auto rounded-3xl border border-[var(--border)] p-2 shadow-xl`}>
        {provinceSaveFailed && <p role="alert" className="px-2 py-1 text-xs text-red-500">{uiMessage(locale, 'rahcomProvinceSaveFailed')}</p>}
        <button type="button" role="menuitemradio" aria-checked={province === 'all'} onClick={() => selectProvince('all')} className={`sidebar-nav-item flex min-h-12 w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-sm transition-colors ${province === 'all' ? 'sidebar-nav-item--active sidebar-subitem-selected bg-[var(--primary)] font-semibold text-black' : 'text-[var(--foreground)] hover:border hover:border-[var(--primary)] hover:bg-[var(--background)] hover:text-[var(--primary)]'}`}>
          <span className="min-w-0 truncate font-semibold">{allProvincesLabel}</span>{province === 'all' && <Check size={16} className="shrink-0 text-black" aria-hidden="true" />}
        </button>
        {sortedOffices.map(({ id, name }, index) => <button key={id} type="button" role="menuitemradio" aria-checked={province === id} onClick={() => selectProvince(id)} className={`sidebar-nav-item flex min-h-12 w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start transition-colors ${province === id ? 'sidebar-nav-item--active sidebar-subitem-selected bg-[var(--primary)] text-black' : 'text-[var(--foreground)] hover:border hover:border-[var(--primary)] hover:bg-[var(--background)] hover:text-[var(--primary)]'}`}>
          <span className="flex min-w-0 flex-1 flex-col items-start"><span className="truncate text-sm font-semibold">{numberFormat.format(index + 1)} {name}</span><span dir="ltr" className={`text-xs ${province === id ? 'text-black/70' : 'text-[var(--muted-foreground)]'}`}>@{id.toUpperCase()}</span></span>{province === id && <Check size={16} className="shrink-0 text-black" aria-hidden="true" />}
        </button>)}
      </div>}
    </div>
  );
}
