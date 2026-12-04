'use client';

import { Download, Puzzle } from 'lucide-react';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { uiMessage } from '@/lib/ui-messages';

export default function DevelopmentExtensionsPage() {
  const { locale } = usePreferences();
  const t = (key: Parameters<typeof uiMessage>[1]) => uiMessage(locale, key);
  const installSteps = t('developmentExtensionsInstallSteps').split('\n');

  return <main dir={getLocaleDirection(locale)} className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-start">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Puzzle size={21} /></span>
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-bold text-foreground">{t('developmentExtensionsTitle')}</h1>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{t('developmentExtensionsDescription')}</p>
      </div>
      <a href="/downloads/rahyar-mission-crm-extension.zip" download className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <Download size={16} />{t('developmentExtensionsDownload')}
      </a>
    </header>

    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-base font-semibold text-foreground">{t('developmentExtensionsInstallTitle')}</h2>
      <ol className="mt-3 list-inside list-decimal space-y-2 text-sm leading-7 text-muted-foreground">
        {installSteps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <p className="mt-4 rounded-xl border border-border bg-background p-4 text-sm leading-6 text-foreground">{t('developmentExtensionsScope')}</p>
      <p className="mt-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm leading-6 text-foreground">{t('developmentExtensionsConnectTabs')}</p>
      <section className="mt-4 rounded-xl border border-border bg-background p-4">
        <h2 className="text-sm font-semibold text-foreground">{t('developmentExtensionsSolarWinds')}</h2>
        <p className="mt-2 text-sm leading-6 text-foreground">{t('developmentExtensionsSolarSteps')}</p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t('developmentExtensionsSolarWindsLimit')}</p>
      </section>
      <p className="mt-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm leading-6 text-foreground">{t('developmentExtensionsPhaseTwo')}</p>
      <p className="mt-3 rounded-xl border border-border bg-background p-4 text-sm leading-6 text-foreground">{t('developmentExtensionsMissionNumber')}</p>
    </section>
  </main>;
}
