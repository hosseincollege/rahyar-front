'use client';

import { Download, Puzzle } from 'lucide-react';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { uiMessage } from '@/lib/ui-messages';

export default function DevelopmentExtensionsPage() {
  const { locale } = usePreferences();
  const t = (key: Parameters<typeof uiMessage>[1]) => uiMessage(locale, key);
  const installSteps = t('developmentExtensionsInstallSteps').split('\n');

  return <main dir={getLocaleDirection(locale)} className="mx-auto max-w-5xl space-y-3">
    <header className="flex min-h-12 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <Puzzle size={19} className="shrink-0 text-muted-foreground" aria-hidden="true" />
        <h1 className="truncate text-base font-semibold text-foreground">{t('developmentExtensionsTitle')}</h1>
      </div>
      <a href="/downloads/rahcom-rahyar-extension.zip" download aria-label={t('developmentExtensionsDownload')} title={t('developmentExtensionsDownload')} className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <Download size={17} aria-hidden="true" />
      </a>
    </header>

    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-foreground">{t('developmentExtensionsInstallTitle')}</h2>
      <ol className="mt-2 list-inside list-decimal space-y-1 text-sm leading-6 text-muted-foreground">
        {installSteps.map((step) => <li key={step}>{step}</li>)}
      </ol>
    </section>
  </main>;
}
