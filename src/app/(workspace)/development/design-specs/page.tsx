'use client';

import { useEffect, useState } from 'react';
import { Palette, Ruler, Table2, PanelsTopLeft, Sparkles } from 'lucide-react';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { uiMessage } from '@/lib/ui-messages';

type Measurements = { header: string; footer: string; sidebarCollapsed: string; sidebarExpanded: string; tableHead: string; tableRow: string; icon: string };
const emptyMeasurements: Measurements = { header: '—', footer: '—', sidebarCollapsed: '—', sidebarExpanded: '—', tableHead: '—', tableRow: '—', icon: '—' };
const colorTokens = ['primary', 'primary-hover', 'primary-soft', 'primary-foreground', 'background', 'surface', 'card', 'foreground', 'muted-foreground', 'border', 'sidebar', 'sidebar-foreground'] as const;

function dimension(element: Element | null, axis: 'width' | 'height') {
  if (!element) return '—';
  return `${Math.round(element.getBoundingClientRect()[axis])} px`;
}
function box(element: Element | null) {
  if (!element) return '—';
  const rect = element.getBoundingClientRect();
  return `${Math.round(rect.width)} × ${Math.round(rect.height)} px`;
}

export default function DevelopmentDesignSpecsPage() {
  const { locale } = usePreferences();
  const [measurements, setMeasurements] = useState(emptyMeasurements);
  const [colors, setColors] = useState<Array<{ name: string; value: string }>>([]);
  const t = (key: Parameters<typeof uiMessage>[1]) => uiMessage(locale, key);

  useEffect(() => {
    const refresh = () => {
      const root = document.querySelector('.erp-app-shell') ?? document.documentElement;
      const style = getComputedStyle(root);
      const varValue = (name: string) => style.getPropertyValue(`--${name}`).trim() || getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim() || '—';
      const drawer = document.querySelector('.erp-sidebar-drawer');
      const columns = drawer?.children;
      const table = document.querySelector('[data-design-spec-table]');
      setMeasurements({
        header: dimension(document.querySelector('[data-app-top-header]'), 'height'),
        footer: dimension(document.querySelector('.erp-app-shell footer'), 'height'),
        sidebarCollapsed: dimension(columns?.item(0) ?? null, 'width'),
        sidebarExpanded: dimension(columns?.item(1) ?? null, 'width'),
        tableHead: dimension(table?.querySelector('thead tr') ?? null, 'height'),
        tableRow: dimension(table?.querySelector('tbody tr') ?? null, 'height'),
        icon: box(table?.querySelector('[data-design-spec-icon]') ?? null),
      });
      setColors(colorTokens.map((name) => ({ name: `--${name}`, value: varValue(name) })));
    };
    refresh();
    const observer = new ResizeObserver(refresh);
    document.querySelectorAll('[data-app-top-header], .erp-app-shell footer, .erp-sidebar-drawer, [data-design-spec-table]').forEach((node) => observer.observe(node));
    const themeObserver = new MutationObserver(refresh);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
    window.addEventListener('resize', refresh);
    return () => { observer.disconnect(); themeObserver.disconnect(); window.removeEventListener('resize', refresh); };
  }, []);

  const sections = [
    { title: t('designSpecShell'), icon: PanelsTopLeft, rows: [[t('designSpecHeader'), measurements.header], [t('designSpecFooter'), measurements.footer], [t('designSpecSidebarCollapsed'), measurements.sidebarCollapsed], [t('designSpecSidebarExpanded'), measurements.sidebarExpanded]] },
    { title: t('designSpecTables'), icon: Table2, rows: [[t('designSpecTableHeader'), measurements.tableHead], [t('designSpecTableRow'), measurements.tableRow], [t('designSpecIconSize'), measurements.icon]] },
  ];

  return <main dir={getLocaleDirection(locale)} className="mx-auto max-w-6xl space-y-5">
    <header className="flex items-start gap-3 rounded-2xl border border-border bg-card p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Ruler size={21}/></span>
      <div><h1 className="text-xl font-bold">{t('developmentDesignSpecsTitle')}</h1><p className="mt-1 text-sm text-muted-foreground">{t('developmentDesignSpecsDescription')}</p></div>
    </header>
    <p className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground"><Sparkles size={16} className="text-primary"/>{t('designSpecLive')}</p>
    <div className="grid gap-4 lg:grid-cols-2">
      {sections.map(({ title, icon: Icon, rows }) => <section key={title} className="rounded-2xl border border-border bg-card p-4">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon size={18} className="text-primary"/>{title}</h2>
        <dl className="divide-y divide-border">{rows.map(([label, value]) => <div key={label} className="flex items-center justify-between gap-3 py-2.5 text-sm"><dt className="text-muted-foreground">{label}</dt><dd dir="ltr" className="font-mono font-semibold text-foreground">{value}</dd></div>)}</dl>
      </section>)}
      <section className="rounded-2xl border border-border bg-card p-4 lg:col-span-2">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Palette size={18} className="text-primary"/>{t('designSpecColors')}</h2>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{colors.map(({ name, value }) => <div key={name} className="flex min-w-0 items-center gap-3 rounded-xl border border-border p-3"><span aria-hidden="true" className="size-8 shrink-0 rounded-lg border border-border" style={{ backgroundColor: `var(${name})` }}/><div className="min-w-0"><div className="truncate text-xs text-muted-foreground">{name}</div><code dir="ltr" className="block truncate text-xs font-semibold">{value}</code></div></div>)}</div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 lg:col-span-2">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Table2 size={18} className="text-primary"/>{t('designSpecSampleTable')}</h2>
        <div className="overflow-x-auto rounded-xl border border-border"><table data-design-spec-table className="rahcom-sticky-table rahcom-inventory-table w-full text-sm"><thead><tr><th>{t('designSpecRowNumber')}</th><th>{t('designSpecIconColumn')}</th><th>{t('designSpecExampleColumn')}</th></tr></thead><tbody><tr><td>۱</td><td><PackageMark/></td><td>{t('designSpecSampleRecord')}</td></tr></tbody></table></div>
      </section>
    </div>
  </main>;
}

function PackageMark() { return <span className="inline-grid size-7 place-items-center rounded-md bg-primary/10 text-primary" aria-hidden="true"><Table2 data-design-spec-icon size={16}/></span>; }
