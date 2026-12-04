'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, GitBranch, LoaderCircle, Plus, RefreshCw, X } from 'lucide-react';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { iranProvinces, rahcomApi } from '@/lib/api/rahcom/rahcom-api';
import { workflowApi, type WorkflowAssignee, type WorkflowInstance, type WorkflowProcessDefinition } from '@/lib/api/workflow-api';
import { uiMessage } from '@/lib/ui-messages';

const fieldClass = 'h-10 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary';
const actionClass = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const secondaryClass = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50';
const empty = (definition?: WorkflowProcessDefinition) => Object.fromEntries((definition?.payloadFields ?? []).map(({ key }) => [key, '']));
function provinceLabel(id: string) { return iranProvinces.find(([key]) => key === id)?.[1] ?? id; }

export default function WorkflowPage() {
  const { locale } = usePreferences();
  const [province, setProvince] = useState('');
  const [definitions, setDefinitions] = useState<WorkflowProcessDefinition[]>([]);
  const [processKey, setProcessKey] = useState('');
  const definition = definitions.find(({ key }) => key === processKey);
  const [items, setItems] = useState<WorkflowInstance[]>([]);
  const [assignees, setAssignees] = useState<WorkflowAssignee[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [openCreate, setOpenCreate] = useState(false);
  const [payload, setPayload] = useState<Record<string, string>>({});
  const [title, setTitle] = useState('');
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [transferRefs, setTransferRefs] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const [error, setError] = useState('');

  const refresh = useCallback(async (selectedProvince = province, selectedProcess = processKey) => {
    if (!selectedProvince || !selectedProcess) return;
    setLoading(true); setError('');
    try {
      const [records, users] = await Promise.all([workflowApi.instances(selectedProvince, selectedProcess), workflowApi.assignees(selectedProvince)]);
      setItems(records); setAssignees(users);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'بارگذاری گردش‌کارها ناموفق بود.'); }
    finally { setLoading(false); }
  }, [province, processKey]);

  useEffect(() => {
    let active = true;
    Promise.all([workflowApi.definitions(), rahcomApi.access()]).then(([defs, access]) => {
      if (!active) return;
      setDefinitions(defs);
      setProcessKey((selected) => selected && defs.some(({ key }) => key === selected) ? selected : defs[0]?.key ?? '');
      setProvince(access.selectedProvince ?? '');
      if (!access.selectedProvince) setError(uiMessage(locale, 'rahcomProvinceSelectionRequired'));
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'دریافت تنظیمات گردش‌کار انجام نشد.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [locale]);

  useEffect(() => { if (province && processKey) void refresh(province, processKey); }, [province, processKey, refresh]);
  useEffect(() => {
    const changed = (event: Event) => {
      const next = (event as CustomEvent<{ province?: string }>).detail?.province ?? '';
      setProvince(next); setItems([]);
      if (!next) setError(uiMessage(locale, 'rahcomProvinceSelectionRequired'));
    };
    window.addEventListener('rahyar:province-change', changed);
    return () => window.removeEventListener('rahyar:province-change', changed);
  }, [locale]);

  const activeItems = useMemo(() => items.filter(({ status }) => status === 'IN_PROGRESS'), [items]);
  const archivedItems = useMemo(() => items.filter(({ status }) => status !== 'IN_PROGRESS'), [items]);
  const updatePayload = (key: string, value: string) => setPayload((current) => ({ ...current, [key]: value }));
  const payloadInputs = (value: Record<string, string>, change: (key: string, text: string) => void) => <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
    {(definition?.payloadFields ?? []).map((field) => <label key={field.key} className={`grid gap-1 text-xs text-muted-foreground ${field.type === 'textarea' ? 'sm:col-span-2 lg:col-span-3' : ''}`}>
      {field.label}{field.type === 'textarea' ? <textarea required={field.required} maxLength={field.maxLength} className={`${fieldClass} h-20 py-2`} value={value[field.key] ?? ''} onChange={(event) => change(field.key, event.target.value)} /> : <input required={field.required} maxLength={field.maxLength} type={field.type === 'date' || field.type === 'number' ? field.type : 'text'} inputMode={field.type === 'number' ? 'decimal' : undefined} className={fieldClass} value={value[field.key] ?? ''} onChange={(event) => change(field.key, event.target.value)} />}
    </label>)}
  </div>;

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!province || !definition) return;
    setBusy(true); setError('');
    try {
      const firstValue = Object.values(payload).find(Boolean) ?? '';
      await workflowApi.create({ province, processKey: definition.key, title: title.trim() || `${definition.title}: ${firstValue.slice(0, 80)}`, assignments, payload });
      setOpenCreate(false); setPayload(empty(definition)); setTitle(''); setAssignments({}); await refresh(province, definition.key);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ثبت درخواست گردش‌کار انجام نشد.'); }
    finally { setBusy(false); }
  };
  const act = async (item: WorkflowInstance, actionKey: string) => {
    const action = definition?.actions.find(({ key }) => key === actionKey);
    if (action?.requiresNote && !notes[item.id]?.trim()) { setError('برای این اقدام، یادداشت الزامی است.'); return; }
    if (action?.needsTransferReference && !transferRefs[item.id]?.trim()) { setError('مرجع ثبت‌شده برای این اقدام را وارد کنید.'); return; }
    setBusy(true); setError('');
    try {
      await workflowApi.act(item.id, { action: actionKey, ...(notes[item.id]?.trim() ? { note: notes[item.id].trim() } : {}), ...(action?.needsTransferReference ? { transferReference: transferRefs[item.id].trim() } : {}), ...(action?.editPayload ? { payload: drafts[item.id] ?? item.payload } : {}) });
      await refresh(province, processKey);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'اقدام گردش‌کار انجام نشد.'); }
    finally { setBusy(false); }
  };
  const renderItem = (item: WorkflowInstance) => {
    const itemDefinition = definitions.find(({ key }) => key === item.processKey);
    const available = item.allowedActions;
    const editable = available.some(({ key }) => itemDefinition?.actions.find((action) => action.key === key)?.editPayload);
    const currentDraft = drafts[item.id] ?? item.payload;
    return <article key={item.id} className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-semibold text-foreground">{item.title}</h3><p className="mt-1 text-xs text-muted-foreground">{provinceLabel(item.province)} · {itemDefinition?.steps.find(({ key }) => key === item.currentStep)?.label ?? item.currentStep}{item.workflowNumber ? ` · شماره ${item.workflowNumber}` : ''}</p></div><span className="rounded-full border border-border px-2.5 py-1 text-xs font-medium text-primary">{item.status === 'IN_PROGRESS' ? 'در جریان' : itemDefinition?.steps.find(({ key }) => key === item.currentStep)?.label ?? item.status}</span></div>
      {editable ? payloadInputs(currentDraft, (key, value) => setDrafts((all) => ({ ...all, [item.id]: { ...currentDraft, [key]: value } }))) : <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">{(itemDefinition?.payloadFields ?? Object.keys(item.payload).map((key) => ({ key, label: key }))).map(({ key, label }) => <p key={key} className="min-w-0 rounded-lg bg-background p-2"><span className="text-xs text-muted-foreground">{label} · </span><span className="whitespace-pre-wrap break-words">{item.payload[key] || '—'}</span></p>)}</div>}
      {available.some(({ key }) => itemDefinition?.actions.find((action) => action.key === key)?.needsTransferReference) && <label className="grid max-w-md gap-1 text-xs text-muted-foreground">مرجع ثبت<input className={fieldClass} value={transferRefs[item.id] ?? ''} onChange={(event) => setTransferRefs((all) => ({ ...all, [item.id]: event.target.value }))} /></label>}
      {available.some(({ key }) => itemDefinition?.actions.find((action) => action.key === key)?.requiresNote) && <label className="grid gap-1 text-xs text-muted-foreground">یادداشت اقدام<input className={fieldClass} value={notes[item.id] ?? ''} onChange={(event) => setNotes((all) => ({ ...all, [item.id]: event.target.value }))} /></label>}
      <div className="flex flex-wrap gap-2">{available.map(({ key, label }) => <button key={key} type="button" disabled={busy} onClick={() => void act(item, key)} className={itemDefinition?.actions.find((action) => action.key === key)?.terminal ? secondaryClass : actionClass}>{busy ? <LoaderCircle size={15} className="animate-spin" /> : null}{label}</button>)}</div>
      <details className="rounded-lg border border-border/70 bg-background p-2"><summary className="cursor-pointer text-sm font-medium">تاریخچهٔ گردش‌کار ({item.events.length})</summary><ol className="mt-2 space-y-2 border-s border-border ps-3">{item.events.map((event) => <li key={event.id} className="text-xs"><p className="font-medium text-foreground">{event.action === 'registered' ? 'ثبت اولیه' : itemDefinition?.actions.find(({ key }) => key === event.action)?.label ?? event.action} · {event.actorName}</p><p className="mt-0.5 text-muted-foreground">{new Date(event.createdAt).toLocaleString(locale)}</p>{event.note && <p className="mt-0.5 whitespace-pre-wrap text-foreground">{event.note}</p>}</li>)}</ol></details>
    </article>;
  };

  return <main dir={getLocaleDirection(locale)} className="mx-auto h-full min-h-0 w-full max-w-6xl space-y-3 overflow-y-auto p-2 sm:p-3">
    <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3"><div><h1 className="flex items-center gap-2 text-lg font-semibold text-foreground"><GitBranch size={19} className="text-primary" />{uiMessage(locale, 'sidebarWorkflow')}</h1><p className="mt-1 text-sm text-muted-foreground">موتور مشترک گردش فرایندهای سامانه؛ تعریف هر فرایند، مراحل و قواعد آن مستقل است.</p></div><div className="flex flex-wrap gap-2"><span className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-sm">{province ? provinceLabel(province) : 'استان انتخاب نشده'}</span><button type="button" onClick={() => void refresh()} disabled={!province || !processKey || loading || busy} className={secondaryClass}><RefreshCw size={15} />به‌روزرسانی</button><button type="button" onClick={() => { setPayload(empty(definition)); setOpenCreate((value) => !value); }} disabled={!province || !definition || loading || busy || assignees.length === 0} className={actionClass}><Plus size={16} />ایجاد درخواست گردش‌کار</button></div></header>
    {!province && <p className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">برای استفاده از گردش‌کار، ابتدا یک استان را در نوار بالای صفحه انتخاب کنید.</p>}
    {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
    <nav aria-label="فرایندهای گردش‌کار" className="flex flex-wrap gap-2">{definitions.map(({ key, title: label }) => <button key={key} type="button" aria-pressed={processKey === key} onClick={() => { setProcessKey(key); setItems([]); setOpenCreate(false); }} className={processKey === key ? actionClass : secondaryClass}>{label}</button>)}</nav>
    {openCreate && definition && <form onSubmit={(event) => void create(event)} className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4"><div className="flex items-center justify-between gap-2"><div><h2 className="font-semibold">{definition.title}</h2><p className="text-xs text-muted-foreground">{definition.description}</p></div><button type="button" onClick={() => setOpenCreate(false)} aria-label="بستن" className="rounded-full p-2 hover:bg-muted"><X size={16} /></button></div>{payloadInputs(payload, updatePayload)}<div className="grid gap-2 sm:grid-cols-2"><label className="grid gap-1 text-xs text-muted-foreground">عنوان درخواست<input className={fieldClass} value={title} onChange={(event) => setTitle(event.target.value)} /></label>{definition.assignments.map((role) => <label key={role.key} className="grid gap-1 text-xs text-muted-foreground">{role.label}<select required className={fieldClass} value={assignments[role.key] ?? ''} onChange={(event) => setAssignments((all) => ({ ...all, [role.key]: event.target.value }))}><option value="">انتخاب کاربر</option>{assignees.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.username}</option>)}</select></label>)}</div><div className="flex flex-wrap gap-2"><button type="submit" disabled={busy || definition.payloadFields.some((field) => field.required && !payload[field.key]?.trim()) || definition.assignments.some((role) => !assignments[role.key])} className={actionClass}>{busy ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />}ثبت درخواست</button><button type="button" onClick={() => setOpenCreate(false)} className={secondaryClass}>انصراف</button></div></form>}
    <section className="space-y-2"><h2 className="text-sm font-semibold text-foreground">در جریان ({activeItems.length})</h2>{loading ? <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground"><LoaderCircle size={16} className="animate-spin" />در حال بارگذاری…</div> : activeItems.length ? activeItems.map(renderItem) : <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">درخواستی در جریان نیست.</p>}</section>
    <section className="space-y-2"><h2 className="text-sm font-semibold text-foreground">بایگانی ({archivedItems.length})</h2>{archivedItems.map(renderItem)}</section>
    {definition && <p className="text-xs leading-5 text-muted-foreground">مراحل این فرایند: {definition.steps.map(({ label }) => label).join(' ← ')}. اقدامات مجاز بر اساس نقش و مرحله در سرور بررسی و در تاریخچه ثبت می‌شوند.</p>}
  </main>;
}
