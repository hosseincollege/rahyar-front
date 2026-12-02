'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, GitBranch, LoaderCircle, Plus, RefreshCw, X } from 'lucide-react';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { iranProvinces, rahcomApi } from '@/lib/api/rahcom/rahcom-api';
import { workflowApi, type MissionWorkflowPayload, type WorkflowAssignee, type WorkflowInstance } from '@/lib/api/workflow-api';
import { uiMessage } from '@/lib/ui-messages';

const emptyPayload: MissionWorkflowPayload = { description: '', startDate: '', endDate: '', distance: '', companions: '', nodes: '', estimatedAmount: '' };
const fieldClass = 'h-10 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary';
const actionClass = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const secondaryClass = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50';

function provinceLabel(id: string) { return iranProvinces.find(([key]) => key === id)?.[1] ?? id; }
function stepLabel(key: string) {
  return ({ owner_review: 'بررسی صاحب مأموریت', manager_approval: 'شماره‌گذاری و تأیید مدیر', accounting_transfer: 'ارجاع به حسابداری', payment: 'ثبت پرداخت', completed: 'تکمیل‌شده', returned: 'بازگشت برای اصلاح', rejected: 'ردشده' } as Record<string, string>)[key] ?? key;
}
function eventLabel(key: string) {
  return ({ registered: 'ثبت اولیه', owner_confirm: 'تأیید صاحب مأموریت', owner_return: 'بازگشت برای اصلاح', approve: 'تأیید مدیر', reject: 'رد مأموریت', issue_transfer: 'ثبت حواله', mark_paid: 'ثبت پرداخت' } as Record<string, string>)[key] ?? key;
}

export default function WorkflowPage() {
  const { locale } = usePreferences();
  const [province, setProvince] = useState('');
  const [items, setItems] = useState<WorkflowInstance[]>([]);
  const [assignees, setAssignees] = useState<WorkflowAssignee[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [openCreate, setOpenCreate] = useState(false);
  const [payload, setPayload] = useState<MissionWorkflowPayload>(emptyPayload);
  const [title, setTitle] = useState('');
  const [ownerUserId, setOwnerUserId] = useState('');
  const [accountingUserId, setAccountingUserId] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [transferRefs, setTransferRefs] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, MissionWorkflowPayload>>({});
  const [error, setError] = useState('');

  const refresh = useCallback(async (selectedProvince = province) => {
    if (!selectedProvince) return;
    setLoading(true);
    setError('');
    try {
      const [records, users] = await Promise.all([workflowApi.instances(selectedProvince, 'mission'), workflowApi.assignees(selectedProvince)]);
      setItems(records);
      setAssignees(users);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بارگذاری گردش‌کارها ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, [province]);

  useEffect(() => {
    let active = true;
    void rahcomApi.access().then((access) => {
      if (!active) return;
      setProvince(access.selectedProvince ?? '');
      if (!access.selectedProvince) setError(uiMessage(locale, 'rahcomProvinceSelectionRequired'));
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'دسترسی گردش‌کار بارگذاری نشد.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [locale]);

  useEffect(() => {
    if (province) void refresh(province);
  }, [province, refresh]);

  useEffect(() => {
    const changed = (event: Event) => {
      const next = (event as CustomEvent<{ province?: string }>).detail?.province ?? '';
      setProvince(next);
      setItems([]);
      if (!next) setError(uiMessage(locale, 'rahcomProvinceSelectionRequired'));
    };
    window.addEventListener('rahyar:province-change', changed);
    return () => window.removeEventListener('rahyar:province-change', changed);
  }, [locale]);

  const activeItems = useMemo(() => items.filter((item) => !['COMPLETED', 'RETURNED', 'REJECTED'].includes(item.status)), [items]);
  const completedItems = useMemo(() => items.filter((item) => ['COMPLETED', 'RETURNED', 'REJECTED'].includes(item.status)), [items]);
  const updatePayload = (key: keyof MissionWorkflowPayload, value: string) => setPayload((current) => ({ ...current, [key]: value }));
  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!province || !ownerUserId || !accountingUserId) return;
    setBusy(true); setError('');
    try {
      const label = title.trim() || `مأموریت: ${payload.description.slice(0, 80)}`;
      await workflowApi.createMission({ province, title: label, assignments: { owner: ownerUserId, accounting: accountingUserId }, payload });
      setOpenCreate(false); setPayload(emptyPayload); setTitle(''); setOwnerUserId(''); setAccountingUserId('');
      await refresh(province);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ثبت درخواست مأموریت انجام نشد.'); }
    finally { setBusy(false); }
  };
  const act = async (item: WorkflowInstance, action: string) => {
    if (['owner_return', 'reject'].includes(action) && !notes[item.id]?.trim()) { setError('برای بازگشت یا رد، دلیل را در یادداشت همان درخواست وارد کنید.'); return; }
    if (action === 'issue_transfer' && !transferRefs[item.id]?.trim()) { setError('شماره حواله را وارد کنید.'); return; }
    setBusy(true); setError('');
    try {
      await workflowApi.act(item.id, {
        action,
        ...(notes[item.id]?.trim() ? { note: notes[item.id].trim() } : {}),
        ...(action === 'issue_transfer' ? { transferReference: transferRefs[item.id].trim() } : {}),
        ...(action === 'owner_confirm' ? { payload: drafts[item.id] ?? item.payload } : {}),
      });
      await refresh(province);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'اقدام گردش‌کار انجام نشد.'); }
    finally { setBusy(false); }
  };
  const payloadInputs = (value: MissionWorkflowPayload, change: (key: keyof MissionWorkflowPayload, text: string) => void) => <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
    <label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">شرح مأموریت<textarea className={`${fieldClass} h-20 py-2`} value={value.description} onChange={(event) => change('description', event.target.value)} /></label>
    <label className="grid gap-1 text-xs text-muted-foreground">تاریخ شروع<input className={fieldClass} value={value.startDate} onChange={(event) => change('startDate', event.target.value)} placeholder="۱۴۰۵/۰۶/۰۱" /></label>
    <label className="grid gap-1 text-xs text-muted-foreground">تاریخ پایان<input className={fieldClass} value={value.endDate} onChange={(event) => change('endDate', event.target.value)} placeholder="۱۴۰۵/۰۶/۰۱" /></label>
    <label className="grid gap-1 text-xs text-muted-foreground">کیلومتر<input className={fieldClass} value={value.distance} onChange={(event) => change('distance', event.target.value)} inputMode="decimal" /></label>
    <label className="grid gap-1 text-xs text-muted-foreground">نفرات همراه<input className={fieldClass} value={value.companions} onChange={(event) => change('companions', event.target.value)} /></label>
    <label className="grid gap-1 text-xs text-muted-foreground">نودها<input className={fieldClass} value={value.nodes} onChange={(event) => change('nodes', event.target.value)} /></label>
    <label className="grid gap-1 text-xs text-muted-foreground">مبلغ برآوردی<input className={fieldClass} value={value.estimatedAmount} onChange={(event) => change('estimatedAmount', event.target.value)} inputMode="decimal" /></label>
  </div>;
  const renderItem = (item: WorkflowInstance) => {
    const actionKeys = new Set(item.allowedActions.map(({ key }) => key));
    const canEditOwnerFields = actionKeys.has('owner_confirm');
    const currentDraft = drafts[item.id] ?? item.payload;
    const active = !['COMPLETED', 'RETURNED', 'REJECTED'].includes(item.status);
    return <article key={item.id} className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><h3 className="font-semibold text-foreground">{item.title}</h3><p className="mt-1 text-xs text-muted-foreground">{provinceLabel(item.province)} · {stepLabel(item.currentStep)}{item.workflowNumber ? ` · شماره ${item.workflowNumber}` : ''}</p></div>
        <span className="rounded-full border border-border px-2.5 py-1 text-xs font-medium text-primary">{active ? 'در جریان' : stepLabel(item.currentStep)}</span>
      </div>
      {canEditOwnerFields ? payloadInputs(currentDraft, (key, value) => setDrafts((all) => ({ ...all, [item.id]: { ...currentDraft, [key]: value } }))) : <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {[["شرح مأموریت", item.payload.description], ["شروع", item.payload.startDate], ["پایان", item.payload.endDate], ["کیلومتر", item.payload.distance], ["نفرات همراه", item.payload.companions], ["نودها", item.payload.nodes], ["مبلغ برآوردی", item.payload.estimatedAmount]].map(([label, value]) => <p key={label} className="min-w-0 rounded-lg bg-background p-2"><span className="text-xs text-muted-foreground">{label} · </span><span className="whitespace-pre-wrap break-words">{value || '—'}</span></p>)}
      </div>}
      {actionKeys.has('issue_transfer') && <label className="grid max-w-md gap-1 text-xs text-muted-foreground">شماره حواله<input className={fieldClass} value={transferRefs[item.id] ?? ''} onChange={(event) => setTransferRefs((all) => ({ ...all, [item.id]: event.target.value }))} /></label>}
      {actionKeys.size > 0 && <label className="grid gap-1 text-xs text-muted-foreground">یادداشت اقدام<input className={fieldClass} value={notes[item.id] ?? ''} onChange={(event) => setNotes((all) => ({ ...all, [item.id]: event.target.value }))} placeholder="برای بازگشت یا رد، دلیل را بنویسید." /></label>}
      <div className="flex flex-wrap gap-2">{item.allowedActions.map((action) => <button key={action.key} type="button" disabled={busy} onClick={() => void act(item, action.key)} className={['owner_return', 'reject'].includes(action.key) ? secondaryClass : actionClass}>{busy ? <LoaderCircle size={15} className="animate-spin" /> : action.key === 'mark_paid' ? <Check size={15} /> : null}{action.label}</button>)}</div>
      <details className="rounded-lg border border-border/70 bg-background p-2"><summary className="cursor-pointer text-sm font-medium">تاریخچهٔ گردش‌کار ({item.events.length})</summary><ol className="mt-2 space-y-2 border-s border-border ps-3">{item.events.map((event) => <li key={event.id} className="text-xs"><p className="font-medium text-foreground">{eventLabel(event.action)} · {event.actorName}</p><p className="mt-0.5 text-muted-foreground">{new Date(event.createdAt).toLocaleString(locale)}</p>{event.note && <p className="mt-0.5 whitespace-pre-wrap text-foreground">{event.note}</p>}</li>)}</ol></details>
    </article>;
  };

  return <main dir={getLocaleDirection(locale)} className="mx-auto h-full min-h-0 w-full max-w-6xl space-y-3 overflow-y-auto p-2 sm:p-3">
    <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
      <div><h1 className="flex items-center gap-2 text-lg font-semibold text-foreground"><GitBranch size={19} className="text-primary" />گردش‌کار</h1><p className="mt-1 text-sm text-muted-foreground">فرایندها مرحله‌به‌مرحله اجرا می‌شوند و همهٔ اقدام‌ها در تاریخچه ثبت می‌مانند.</p></div>
      <div className="flex flex-wrap gap-2"><span className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-sm">{province ? provinceLabel(province) : 'استان انتخاب نشده'}</span><button type="button" onClick={() => void refresh()} disabled={!province || loading || busy} aria-label="به‌روزرسانی" title="به‌روزرسانی" className={secondaryClass}><RefreshCw size={15} />به‌روزرسانی</button><button type="button" onClick={() => setOpenCreate((value) => !value)} disabled={!province || loading || busy || assignees.length === 0} className={actionClass}><Plus size={16} />ثبت مأموریت جدید</button></div>
    </header>
    {!province && <p className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">برای استفاده از گردش‌کار، ابتدا یک استان را در نوار بالای صفحه انتخاب کنید.</p>}
    {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
    {openCreate && <form onSubmit={(event) => void create(event)} className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">ثبت درخواست مأموریت</h2><button type="button" onClick={() => setOpenCreate(false)} aria-label="بستن" title="بستن" className="rounded-full p-2 hover:bg-muted"><X size={16} /></button></div>
      {payloadInputs(payload, updatePayload)}
      <div className="grid gap-2 sm:grid-cols-2"><label className="grid gap-1 text-xs text-muted-foreground">عنوان<input className={fieldClass} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="در صورت خالی‌بودن از شرح مأموریت ساخته می‌شود" /></label>
        <label className="grid gap-1 text-xs text-muted-foreground">صاحب مأموریت<select required className={fieldClass} value={ownerUserId} onChange={(event) => setOwnerUserId(event.target.value)}><option value="">انتخاب کاربر</option>{assignees.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.username}</option>)}</select></label>
        <label className="grid gap-1 text-xs text-muted-foreground">مسئول حسابداری<select required className={fieldClass} value={accountingUserId} onChange={(event) => setAccountingUserId(event.target.value)}><option value="">انتخاب کاربر</option>{assignees.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.username}</option>)}</select></label>
      </div>
      <div className="flex flex-wrap gap-2"><button type="submit" disabled={busy || !payload.description.trim() || !payload.startDate.trim() || !ownerUserId || !accountingUserId} className={actionClass}>{busy ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />}ثبت و ارسال برای بررسی</button><button type="button" onClick={() => setOpenCreate(false)} className={secondaryClass}>انصراف</button></div>
    </form>}
    <section className="space-y-2"><h2 className="text-sm font-semibold text-foreground">در جریان ({activeItems.length})</h2>{loading ? <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground"><LoaderCircle size={16} className="animate-spin" />در حال بارگذاری…</div> : activeItems.length ? activeItems.map(renderItem) : <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">درخواستی در جریان نیست.</p>}</section>
    <section className="space-y-2"><h2 className="text-sm font-semibold text-foreground">بایگانی ({completedItems.length})</h2>{completedItems.map(renderItem)}</section>
    <p className="text-xs leading-5 text-muted-foreground">سیر فعلی: ثبت اولیه ← بررسی صاحب مأموریت ← شماره‌گذاری و تأیید مدیر ← حوالهٔ حسابداری ← ثبت پرداخت. تعریف هر فرایند در فایل مستقل نگهداری می‌شود.</p>
  </main>;
}
