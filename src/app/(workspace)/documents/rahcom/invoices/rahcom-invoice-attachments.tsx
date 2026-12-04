'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ChevronLeft, ChevronRight, Eye, FileImage, LoaderCircle, Upload } from 'lucide-react';
import { RahcomDialog } from '@/components/windows/rahcom-dialog';
import { usePreferences } from '@/components/providers/preferences-provider';
import { uiMessage } from '@/lib/ui-messages';
import {
  rahcomApi,
  type RahcomInvoiceAttachment,
  type RahcomInvoiceAttachmentCategory,
} from '@/lib/api/rahcom/rahcom-api';

const categories: Array<{ value: RahcomInvoiceAttachmentCategory; label: string }> = [
  { value: 'INVOICE', label: 'تصویر فاکتور یا سند' },
  { value: 'PAYMENT_RECEIPT', label: 'رسید واریز' },
  { value: 'START_PHOTO', label: 'عکس شروع کار' },
  { value: 'END_PHOTO', label: 'عکس پایان کار' },
];
const PAGE_SIZE = 4;

function categoryLabel(value: string) {
  return categories.find((category) => category.value === value)?.label ?? 'پیوست';
}

export function RahcomInvoiceAttachments({
  invoiceNumber,
  province,
  attachments,
  onAdded,
  open,
  onClose,
}: {
  invoiceNumber: string;
  province: string;
  attachments: RahcomInvoiceAttachment[];
  onAdded: (attachment: RahcomInvoiceAttachment) => void;
  open: boolean;
  onClose: () => void;
}) {
  const [category, setCategory] = useState<RahcomInvoiceAttachmentCategory>('INVOICE');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ url: string; mimeType: string; name: string } | null>(null);
  const [page, setPage] = useState(0);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const thumbnailUrls = useRef<Record<string, string>>({});
  const { locale } = usePreferences();
  const invoiceAttachments = useMemo(() => attachments.filter((attachment) => attachment.invoiceNumber === invoiceNumber), [attachments, invoiceNumber]);
  const pageCount = Math.ceil(invoiceAttachments.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(0, pageCount - 1));
  const visibleAttachments = useMemo(() => invoiceAttachments.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE), [invoiceAttachments, currentPage]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void Promise.all(visibleAttachments.map(async (attachment) => {
      if (thumbnailUrls.current[attachment.id]) return [attachment.id, thumbnailUrls.current[attachment.id]] as const;
      try {
        const blob = await rahcomApi.invoiceAttachmentFile(attachment.id);
        if (cancelled) return null;
        const url = URL.createObjectURL(blob);
        thumbnailUrls.current[attachment.id] = url;
        return [attachment.id, url] as const;
      } catch {
        return null;
      }
    })).then((results) => {
      if (cancelled) return;
      setThumbnails((current) => ({ ...current, ...Object.fromEntries(results.filter((item): item is readonly [string, string] => item !== null)) }));
    });
    return () => { cancelled = true; };
  }, [open, visibleAttachments]);

  useEffect(() => () => { Object.values(thumbnailUrls.current).forEach((url) => URL.revokeObjectURL(url)); }, []);

  function goToPage(nextPage: number) {
    const nextIds = new Set(invoiceAttachments.slice(nextPage * PAGE_SIZE, (nextPage + 1) * PAGE_SIZE).map((attachment) => attachment.id));
    Object.entries(thumbnailUrls.current).forEach(([id, url]) => {
      if (nextIds.has(id)) return;
      URL.revokeObjectURL(url);
      delete thumbnailUrls.current[id];
    });
    setThumbnails((current) => Object.fromEntries(Object.entries(current).filter(([id]) => nextIds.has(id))));
    setPage(nextPage);
  }

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const saved = await rahcomApi.uploadInvoiceAttachment({ province, invoiceNumber, category, file });
      onAdded(saved);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ذخیرهٔ تصویر انجام نشد.');
    } finally {
      setBusy(false);
    }
  }

  async function showAttachment(attachment: RahcomInvoiceAttachment) {
    setError('');
    try {
      const blob = await rahcomApi.invoiceAttachmentFile(attachment.id);
      setPreview({ url: URL.createObjectURL(blob), mimeType: attachment.mimeType, name: attachment.originalName });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بازکردن تصویر انجام نشد.');
    }
  }

  return <>
    <RahcomDialog open={open} onClose={onClose} title={`پیوست‌های سند ${invoiceNumber}`} width="max-w-5xl">
      <div className="grid gap-4">
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border p-3">
          <label className="grid min-w-48 flex-1 gap-1 text-xs text-muted-foreground">
            نوع تصویر
            <select value={category} onChange={(event) => setCategory(event.target.value as RahcomInvoiceAttachmentCategory)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground">
              {categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg px-4 text-sm font-semibold ${busy ? 'cursor-wait bg-muted text-muted-foreground' : 'bg-primary text-primary-foreground'}`}>
            {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Upload size={16} />}
            افزودن تصویر
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} className="sr-only" onChange={(event) => void upload(event)} />
          </label>
        </div>
        {error && <p role="alert" className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}
        {invoiceAttachments.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">برای این سند هنوز تصویری ذخیره نشده است.</p> :
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {visibleAttachments.map((attachment) => <li key={attachment.id} className="overflow-hidden rounded-xl border border-border">
              <button type="button" onClick={() => void showAttachment(attachment)} aria-label={`نمایش ${attachment.originalName}`} className="group block w-full text-start transition-colors hover:bg-muted/50 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                <div className="p-3">
                  <p className="truncate text-sm font-medium">{categoryLabel(attachment.category)}</p>
                  <p dir="ltr" className="truncate text-xs text-muted-foreground">{attachment.originalName}</p>
                </div>
                <div className="relative grid aspect-[4/3] place-items-center bg-muted/40">
                  {thumbnails[attachment.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumbnails[attachment.id]} alt={attachment.originalName} className="size-full object-contain transition-transform group-hover:scale-[1.02]" />
                  ) : <><FileImage size={24} className="text-primary" /><LoaderCircle size={16} className="absolute bottom-2 end-2 animate-spin text-muted-foreground" /></>}
                  <span className="absolute bottom-2 start-2 rounded-md bg-background/90 p-1.5 text-primary"><Eye size={16} /></span>
                </div>
              </button>
            </li>)}
          </ul>}
        {pageCount > 1 && <nav aria-label={uiMessage(locale, 'siteVisitsPageLabel')} className="flex items-center justify-center gap-3">
          <button type="button" disabled={currentPage === 0} onClick={() => goToPage(Math.max(0, currentPage - 1))} aria-label={uiMessage(locale, 'rahcomRoadListPreviousPage')} className="grid size-9 place-items-center rounded-lg border border-border hover:border-primary hover:text-primary disabled:opacity-40">{locale === 'fa' || locale === 'ar' ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}</button>
          <span dir="ltr" className="text-xs text-muted-foreground">{currentPage + 1} / {pageCount}</span>
          <button type="button" disabled={currentPage + 1 >= pageCount} onClick={() => goToPage(Math.min(pageCount - 1, currentPage + 1))} aria-label={uiMessage(locale, 'rahcomRoadListNextPage')} className="grid size-9 place-items-center rounded-lg border border-border hover:border-primary hover:text-primary disabled:opacity-40">{locale === 'fa' || locale === 'ar' ? <ChevronLeft size={17} /> : <ChevronRight size={17} />}</button>
        </nav>}
      </div>
    </RahcomDialog>
    {preview && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreview(null); }}>
      <section role="dialog" aria-modal="true" aria-label={preview.name} className="max-h-[90vh] max-w-[min(96vw,64rem)] overflow-auto rounded-xl bg-background p-3">
        <header className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="truncate">{preview.name}</span><button type="button" onClick={() => setPreview(null)} className="rounded-lg border border-border px-3 py-1">بستن</button></header>
        <img src={preview.url} alt={preview.name} className="max-h-[78vh] max-w-full object-contain" />
      </section>
    </div>}
  </>;
}
