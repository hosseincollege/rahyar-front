'use client';

import { useEffect, useState } from 'react';
import { Archive, Download, HardDrive, LoaderCircle, Save, ShieldCheck } from 'lucide-react';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { developmentApi, type BackupModuleKey, type BackupOverview } from '@/lib/api/development-api';
import { API_BASE_URL, getAccessToken } from '@/lib/api-client';
import { uiMessage } from '@/lib/ui-messages';

const moduleLabels: Record<BackupModuleKey, Parameters<typeof uiMessage>[1]> = {
  electricity: 'backupModuleElectricity',
  inventory: 'backupModuleInventory',
  invoices: 'backupModuleInvoices',
  sites: 'rahcomSites',
  missions: 'hrRequestsMission',
  systems: 'rahcomSystemsList',
};

export default function DevelopmentBackupsPage() {
  const { locale } = usePreferences();
  const t = (key: Parameters<typeof uiMessage>[1]) => uiMessage(locale, key);
  const [overview, setOverview] = useState<BackupOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState<'saved' | 'error' | null>(null);

  useEffect(() => {
    let active = true;
    void developmentApi.getBackups().then((result) => {
      if (!active) return;
      setOverview(result);
    }).catch((error: unknown) => {
      if (!active) return;
      setDenied(typeof error === 'object' && error !== null && 'status' in error && error.status === 403);
      setFailed(true);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const createBackup = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      setOverview(await developmentApi.createBackup());
      setMessage('saved');
    } catch { setMessage('error'); }
    finally { setBusy(false); }
  };

  const downloadBackup = async (moduleKey: BackupModuleKey) => {
    const token = getAccessToken();
    if (!token) { setMessage('error'); return; }
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`${API_BASE_URL}/development/backups/${moduleKey}/download`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('download_failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `rahyar-${moduleKey}-backup.json.gz`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch { setMessage('error'); }
    finally { setBusy(false); }
  };

  const formatDate = (value: string | null) => value
    ? new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : t('backupNeverSaved');
  const recordTotal = (counts: Record<string, number> | null) => counts ? Object.values(counts).reduce((total, count) => total + count, 0) : 0;

  return (
    <main dir={getLocaleDirection(locale)} className="mx-auto max-w-5xl space-y-5">
      <header className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Archive size={21} /></span>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-foreground">{t('backupTitle')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('backupDescription')}</p>
        </div>
        <span className="hidden size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground sm:grid" aria-label={t('backupAdminOnly')} title={t('backupAdminOnly')}><ShieldCheck size={17} /></span>
      </header>

      {denied ? <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-700 dark:text-red-300">{t('developmentAccessDenied')}</p> : null}
      {failed && !denied ? <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-700 dark:text-red-300">{t('backupLoadError')}</p> : null}

      {!denied && <>
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3 sm:p-4" aria-label={t('backupTitle')}>
          <span className="grid size-9 place-items-center rounded-full bg-muted text-muted-foreground"><HardDrive size={17} /></span>
          <button type="button" onClick={() => void createBackup()} disabled={loading || busy || denied} className="inline-flex h-10 items-center gap-2 rounded-full border border-primary bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60">
            {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}{t(busy ? 'backupWorking' : 'backupCreateNow')}
          </button>
          <span className="text-xs text-muted-foreground">{loading ? t('backupLoading') : message === 'saved' ? <span role="status" className="text-emerald-700 dark:text-emerald-300">{t('backupSaved')}</span> : message === 'error' ? <span role="alert" className="text-red-700 dark:text-red-300">{t('backupOperationError')}</span> : null}</span>
        </section>

        <section className="space-y-3" aria-label={t('backupModules')}>
          <h2 className="px-1 text-sm font-semibold">{t('backupModules')}</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {(overview?.modules ?? []).map((item) => {
              const moduleKey = item.moduleKey;
              const saved = item.savedAt !== null;
              return <article key={moduleKey} className="min-w-0 rounded-2xl border border-border bg-card p-4">
                <h3 className="font-semibold">{t(moduleLabels[moduleKey])}</h3>
                <p className="mt-2 text-xs text-muted-foreground">{t('backupLastSaved')}: {formatDate(item.savedAt)}</p>
                {saved && <p className="mt-1 text-xs text-muted-foreground">{t('backupRecords')}: {new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : locale).format(recordTotal(item.recordCounts))}</p>}
                {item.lastError && <p role="alert" className="mt-2 rounded-lg bg-red-500/5 p-2 text-xs text-red-700 dark:text-red-300">{t('backupAutomaticError')}</p>}
                <button type="button" onClick={() => void downloadBackup(moduleKey)} disabled={!saved || busy || loading} className="mt-4 inline-flex h-9 items-center gap-2 rounded-full border border-border px-3 text-xs font-medium text-foreground hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"><Download size={15} />{t('backupDownload')}</button>
              </article>;
            })}
          </div>
        </section>
      </>}
    </main>
  );
}
