'use client';

import { useCallback, useEffect, useState } from 'react';
import { Archive, PackageCheck, Palette, Ruler, Table2, PanelsTopLeft, Sparkles, Search, Eye, EyeOff, Plus } from 'lucide-react';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { developmentApi, type BackupOverview, type BackupModuleKey } from '@/lib/api/development-api';
import { APP_VERSION } from '@/lib/app-version';
import { uiMessage } from '@/lib/ui-messages';

type Measurement = { label: string; value: string };
type MeasurementGroup = { title: string; rows: Measurement[] };
const emptyGroups: MeasurementGroup[] = [];
const backupModuleLabels: Record<BackupModuleKey, Parameters<typeof uiMessage>[1]> = {
  electricity: 'backupModuleElectricity',
  inventory: 'backupModuleInventory',
  invoices: 'backupModuleInvoices',
  sites: 'rahcomSites',
  missions: 'hrRequestsMission',
  systems: 'rahcomSystemsList',
};
const colorTokens = ['primary', 'primary-hover', 'primary-soft', 'primary-foreground', 'background', 'surface', 'surface-elevated', 'surface-muted', 'surface-hover', 'card', 'card-foreground', 'foreground', 'muted-foreground', 'secondary', 'secondary-foreground', 'border', 'border-strong', 'input', 'ring', 'success', 'warning', 'danger', 'info', 'sidebar', 'sidebar-elevated', 'sidebar-foreground', 'sidebar-muted', 'sidebar-border', 'sidebar-active'] as const;

function readMeasurements(): MeasurementGroup[] {
  const element = (selector: string) => document.querySelector<HTMLElement>(selector);
  const rect = (target: HTMLElement | null | undefined) => target?.getBoundingClientRect();
  const px = (value: number | undefined) => value === undefined ? '—' : `${Math.round(value)} px`;
  const describe = (target: HTMLElement | null, label: string): Measurement => {
    if (!target) return { label, value: 'در این نما در دسترس نیست' };
    const box = target.getBoundingClientRect();
    const style = getComputedStyle(target);
    return { label, value: `${Math.round(box.width)} × ${Math.round(box.height)} px · فونت ${style.fontSize} / وزن ${style.fontWeight} · فاصلهٔ خط ${style.lineHeight} · گردی ${style.borderRadius} · رنگ ${style.color} · پس‌زمینه ${style.backgroundColor} · مرز ${style.borderColor}` };
  };
  const header = element('[data-app-top-header]');
  const headerAction = element('#user-profile-header-btn') ?? element('[data-app-top-header] button');
  const shell = element('.erp-app-shell') ?? document.documentElement;
  const drawer = element('.erp-sidebar-drawer');
  const toolbarButton = element('[data-spec-toolbar-button]');
  const search = element('[data-spec-search]');
  const field = element('[data-spec-field]');
  const inventory = element('[data-spec-inventory]');
  const systems = element('[data-spec-systems]');
  const inventoryHead = inventory?.querySelector<HTMLElement>('thead tr');
  const inventoryRow = inventory?.querySelector<HTMLElement>('tbody tr');
  const systemsHead = systems?.querySelector<HTMLElement>('thead tr');
  const systemsRow = systems?.querySelector<HTMLElement>('tbody tr');
  const tableIcon = inventory?.querySelector<HTMLElement>('[data-spec-table-icon]');
  const headerRect = rect(header);
  const buttonRect = rect(headerAction);
  const groups: MeasurementGroup[] = [
    { title: 'قاب و سربرگ سراسری', rows: [
      { label: 'ارتفاع هدر اصلی', value: px(headerRect?.height) },
      { label: 'پس‌زمینه و مرز هدر', value: header ? `${getComputedStyle(header).backgroundColor} · ${getComputedStyle(header).borderBottomColor}` : '—' },
      { label: 'دکمهٔ نمونهٔ واقعی هدر', value: buttonRect ? `${Math.round(buttonRect.width)} × ${Math.round(buttonRect.height)} px` : '—' },
      describe(headerAction, 'کپسول حساب کاربری هدر · اندازه، قلم و گوشه‌ها'),
      { label: 'ارتفاع پاورقی', value: px(rect(element('.erp-app-shell footer'))?.height) },
      { label: 'عرض بخش جمع‌شدهٔ سایدبار', value: px(rect(drawer?.children.item(0) as HTMLElement | null)?.width) },
      { label: 'عرض بخش بازشدهٔ سایدبار', value: px(rect(drawer?.children.item(1) as HTMLElement | null)?.width) },
      describe(element('.sidebar-nav-item'), 'نمونهٔ قلم و ارتفاع گزینهٔ منو'),
    ] },
    { title: 'نوار ابزار و کپسول‌ها', rows: [
      describe(toolbarButton, 'دکمهٔ آیکونی استاندارد نوار ابزار'),
      { label: 'اندازهٔ خود آیکون ابزار', value: px(toolbarButton?.querySelector('svg')?.getBoundingClientRect().width) },
      describe(search, 'کپسول جست‌وجوی نمونه'),
      describe(element('[data-spec-count]'), 'کپسول شمارنده'),
      { label: 'سبک هاور دکمه', value: toolbarButton ? `${getComputedStyle(toolbarButton).backgroundColor} · متن ${getComputedStyle(toolbarButton).color} · مرز ${getComputedStyle(toolbarButton).borderColor}` : 'روی نمونه بروید' },
      { label: 'سبک فعال نمونه', value: element('[data-spec-active]') ? `${getComputedStyle(element('[data-spec-active]')!).backgroundColor} · متن ${getComputedStyle(element('[data-spec-active]')!).color}` : '—' },
    ] },
    { title: 'فیلدها و تایپوگرافی', rows: [
      describe(field, 'فیلد ورودی استاندارد'),
      describe(element('[data-spec-button]'), 'دکمهٔ اصلی'),
      describe(element('[data-spec-body-text]'), 'متن بدنه'),
      { label: 'قلم پیش‌فرض سامانه', value: getComputedStyle(document.body).fontFamily },
      { label: 'اندازهٔ قلم متن بدنه', value: getComputedStyle(document.body).fontSize },
      { label: 'جهت رابط کاربری', value: document.documentElement.dir || 'rtl' },
    ] },
    { title: 'جدول‌های مشترک', rows: [
      { label: 'جدول نمونهٔ انبار · سرستون', value: px(rect(inventoryHead)?.height) },
      { label: 'جدول نمونهٔ انبار · ردیف', value: px(rect(inventoryRow)?.height) },
      { label: 'جدول نمونهٔ سامانه‌ها · سرستون', value: px(rect(systemsHead)?.height) },
      { label: 'جدول نمونهٔ سامانه‌ها · ردیف', value: px(rect(systemsRow)?.height) },
      { label: 'آیکون داخل سلول جدول', value: tableIcon ? `${Math.round(tableIcon.getBoundingClientRect().width)} × ${Math.round(tableIcon.getBoundingClientRect().height)} px · svg ${px(tableIcon.querySelector('svg')?.getBoundingClientRect().width)}` : '—' },
      { label: 'قلم سرستون جدول', value: inventoryHead ? `${getComputedStyle(inventoryHead.querySelector('th')!).fontSize} · وزن ${getComputedStyle(inventoryHead.querySelector('th')!).fontWeight}` : '—' },
      { label: 'قلم سلول جدول', value: inventoryRow ? `${getComputedStyle(inventoryRow.querySelector('td')!).fontSize} · وزن ${getComputedStyle(inventoryRow.querySelector('td')!).fontWeight}` : '—' },
      { label: 'اسکرول جدول', value: element('[data-spec-table-scroll]') ? `${getComputedStyle(element('[data-spec-table-scroll]')!).overflowX} / ${getComputedStyle(element('[data-spec-table-scroll]')!).overflowY}` : '—' },
    ] },
  ];
  return groups;
}

export default function DevelopmentDesignSpecsPage() {
  const { locale } = usePreferences();
  const [groups, setGroups] = useState(emptyGroups);
  const [colors, setColors] = useState<Array<{ name: string; value: string }>>([]);
  const [previewActive, setPreviewActive] = useState(false);
  const [backupOverview, setBackupOverview] = useState<BackupOverview | null>(null);
  const [backupLoading, setBackupLoading] = useState(true);
  const [backupError, setBackupError] = useState(false);
  const t = (key: Parameters<typeof uiMessage>[1]) => uiMessage(locale, key);
  const refresh = useCallback(() => {
    setGroups(readMeasurements());
    const root = document.querySelector('.erp-app-shell') ?? document.documentElement;
    const style = getComputedStyle(root);
    setColors(colorTokens.map((name) => ({ name: `--${name}`, value: style.getPropertyValue(`--${name}`).trim() || getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim() || '—' })));
  }, []);

  useEffect(() => {
    refresh();
    const observer = new ResizeObserver(refresh);
    document.querySelectorAll('[data-app-top-header], .erp-app-shell footer, .erp-sidebar-drawer, [data-spec-inventory], [data-spec-systems], [data-spec-toolbar], [data-spec-controls]').forEach((node) => observer.observe(node));
    const themeObserver = new MutationObserver(refresh);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
    window.addEventListener('resize', refresh);
    return () => { observer.disconnect(); themeObserver.disconnect(); window.removeEventListener('resize', refresh); };
  }, [refresh]);
  useEffect(() => { refresh(); }, [previewActive, refresh]);
  useEffect(() => {
    let active = true;
    void developmentApi.getBackups().then((overview) => {
      if (active) setBackupOverview(overview);
    }).catch(() => {
      if (active) setBackupError(true);
    }).finally(() => {
      if (active) setBackupLoading(false);
    });
    return () => { active = false; };
  }, []);

  const formatBackupDate = (value: string | null) => value
    ? new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : t('backupNeverSaved');

  return <main dir={getLocaleDirection(locale)} className="mx-auto max-w-6xl space-y-5">
    <header className="flex items-start gap-3 rounded-2xl border border-border bg-card p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Ruler size={21}/></span>
      <div><h1 className="text-xl font-bold">{t('developmentDesignSpecsTitle')}</h1><p className="mt-1 text-sm text-muted-foreground">{t('developmentDesignSpecsDescription')}</p></div>
    </header>
    <p className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground"><Sparkles size={16} className="text-primary"/>مقادیر از DOM و متغیرهای تم جاری خوانده می‌شوند؛ با تغییر اندازهٔ صفحه، تم یا حالت نمونه به‌روز می‌شوند. برای دیدن رنگ هاور، نشانگر را روی کنترل نمونه ببرید.</p>
    <div className="grid gap-4 lg:grid-cols-2">
      {groups.map(({ title, rows }) => <section key={title} className="rounded-2xl border border-border bg-card p-4">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><PanelsTopLeft size={18} className="text-primary"/>{title}</h2>
        <dl className="divide-y divide-border">{rows.map(({ label, value }) => <div key={label} className="flex items-start justify-between gap-3 py-2.5 text-sm"><dt className="text-muted-foreground">{label}</dt><dd dir="ltr" className="max-w-[65%] break-words text-end font-mono text-xs font-semibold text-foreground">{value}</dd></div>)}</dl>
      </section>)}
      <section className="rounded-2xl border border-border bg-card p-4 lg:col-span-2" data-spec-controls onPointerEnter={refresh} onPointerLeave={refresh} onFocus={refresh}>
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Ruler size={18} className="text-primary"/>نمونه‌های زندهٔ کنترل‌های مشترک</h2>
        <div data-spec-toolbar className="rahcom-toolbar flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-3" dir="rtl">
          <span data-spec-count className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-background px-3 text-sm font-bold"><span className="size-2 rounded-full bg-primary"/>۱۲۴</span>
          <button type="button" data-spec-toolbar-button className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-primary hover:text-primary" onMouseEnter={refresh} onMouseLeave={refresh} onFocus={refresh} onBlur={refresh} title="دکمهٔ ابزار نمونه"><Plus size={18}/></button>
          <label className="relative block w-full max-w-[15rem] rounded-full"><Search size={17} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-foreground"/><input data-spec-search type="search" readOnly value="" placeholder="جست‌وجو در سامانه‌ها" className="h-9 w-full rounded-full border border-border bg-background ps-9 pe-4 text-sm text-foreground outline-none focus:border-primary"/></label>
          <input data-spec-field readOnly value="مقدار نمونه" className="h-9 w-44 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"/>
          <button type="button" data-spec-button className="inline-flex h-9 items-center gap-2 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground"><Plus size={16}/>دکمهٔ اصلی</button>
          <button type="button" data-spec-active aria-pressed={previewActive} onClick={() => { setPreviewActive((value) => !value); requestAnimationFrame(refresh); }} onMouseEnter={refresh} onMouseLeave={refresh} className={`grid size-9 place-items-center rounded-full border transition-colors ${previewActive ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:border-primary hover:text-primary'}`}>{previewActive ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
          <span data-spec-body-text className="text-sm text-muted-foreground">متن نمونه با قلم بدنه</span>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 lg:col-span-2">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><PackageCheck size={18} className="text-primary"/>{t('designSpecSystemInfo')}</h2>
        <dl className="divide-y divide-border">
          <div className="flex items-center justify-between gap-3 py-3 text-sm"><dt className="flex items-center gap-2 text-muted-foreground"><PackageCheck size={16}/>{t('designSpecSystemVersion')}</dt><dd dir="ltr" className="font-mono font-semibold">{APP_VERSION}</dd></div>
        </dl>
        <h3 className="mb-2 mt-3 flex items-center gap-2 text-sm font-semibold"><Archive size={16} className="text-primary"/>{t('designSpecBackupVersions')}</h3>
        {backupLoading ? <p className="py-2 text-sm text-muted-foreground">{t('backupLoading')}</p> : backupError ? <p role="alert" className="py-2 text-sm text-red-700 dark:text-red-300">{t('backupLoadError')}</p> : (
          <dl className="grid gap-x-6 divide-y divide-border sm:grid-cols-2 sm:divide-y-0">
            {(backupOverview?.modules ?? []).map((item) => <div key={item.moduleKey} className="flex items-center justify-between gap-3 border-border py-2.5 text-sm sm:border-t"><dt className="text-muted-foreground">{t(backupModuleLabels[item.moduleKey])}</dt><dd dir="ltr" className="text-end text-xs font-medium">{t('backupLastSaved')}: {formatBackupDate(item.savedAt)}</dd></div>)}
          </dl>
        )}
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 lg:col-span-2">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Palette size={18} className="text-primary"/>{t('designSpecColors')} · از تم فعال</h2>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{colors.map(({ name, value }) => <div key={name} className="flex min-w-0 items-center gap-3 rounded-xl border border-border p-3"><span aria-hidden="true" className="size-8 shrink-0 rounded-lg border border-border" style={{ backgroundColor: `var(${name})` }}/><div className="min-w-0"><div className="truncate text-xs text-muted-foreground">{name}</div><code dir="ltr" className="block truncate text-xs font-semibold">{value}</code></div></div>)}</div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 lg:col-span-2">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Table2 size={18} className="text-primary"/>{t('designSpecTables')} · نمونه‌های نمایندهٔ جدول‌های مشترک و سامانه‌ها</h2>
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="overflow-x-auto rounded-xl border border-border" data-spec-table-scroll><table data-spec-inventory className="rahcom-sticky-table rahcom-inventory-table w-full text-sm"><thead className="bg-muted/50 text-xs"><tr><th className="p-2">ردیف</th><th className="p-2">آیکون</th><th className="p-2">ستون نمونه</th></tr></thead><tbody><tr><td className="p-2">۱</td><td className="p-2"><span data-spec-table-icon className="inline-grid size-7 place-items-center rounded-md bg-primary/10 text-primary"><Table2 size={16}/></span></td><td className="p-2">مقدار نمونهٔ انبار</td></tr></tbody></table></div>
          <div className="overflow-x-auto rounded-xl border border-border"><table data-spec-systems className="rahcom-sticky-table rahcom-systems-table w-full min-w-max table-fixed border-separate border-spacing-0 text-sm"><thead className="bg-muted/50 text-xs"><tr><th className="p-2">ردیف</th><th className="p-2">کد</th><th className="p-2">نام</th><th className="p-2">شرح طولانی</th></tr></thead><tbody><tr><td className="p-2">۱</td><td className="p-2 font-mono">۰۶۲</td><td className="p-2">سامانه نمونه</td><td className="p-2">نمونه‌ای از دادهٔ چندخطی که ممکن است ارتفاع ردیف را افزایش دهد.</td></tr></tbody></table></div>
        </div>
      </section>
    </div>
  </main>;
}
