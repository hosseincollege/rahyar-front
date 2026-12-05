'use client';

import { useEffect } from 'react';
import { Palette, X } from 'lucide-react';
import type { RoadCodeEntry } from './road-code';
import { RoadCode } from './road-code';

export function RoadCodeDetailsEdit({ entries, title, subtitle, systemsLabel, editLabel, closeLabel, onEdit, onClose }: {
  entries: RoadCodeEntry[];
  title: string;
  subtitle: string;
  systemsLabel: string;
  editLabel: string;
  closeLabel: string;
  onEdit: (code: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return <div className="fixed inset-0 z-[1003] flex items-center justify-center bg-black/30 p-3 backdrop-blur-[2px] sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="rahcom-road-code-colors-title" dir="rtl" className="flex max-h-[min(94vh,58rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-background text-foreground shadow-2xl">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-4 py-3 sm:px-6"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><Palette size={20} aria-hidden="true" /></span><div><h2 id="rahcom-road-code-colors-title" className="font-bold">{title}</h2><p className="mt-1 text-xs text-muted-foreground">{subtitle}: {entries.length}</p></div></div><button type="button" onClick={onClose} aria-label={closeLabel} title={closeLabel} className="grid size-9 place-items-center rounded-lg border border-border bg-background text-muted-foreground hover:border-primary hover:text-primary"><X size={18} aria-hidden="true" /></button></header>
      <div className="grid min-h-0 grid-cols-1 gap-2 overflow-y-auto overscroll-contain p-3 sm:grid-cols-2 sm:p-5" onWheel={(event) => event.stopPropagation()}>{entries.map(({ code, count, color }) => <button key={code} type="button" onClick={() => onEdit(code)} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-start hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><span className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-background" style={{ boxShadow: `inset 0 0 0 2px ${color}55` }}><span className="size-4 rounded-full" style={{ backgroundColor: color }} /></span><span className="min-w-0"><RoadCode code={code} color={color} className="px-2 py-0.5 text-xs" /><span className="mt-1 block truncate text-xs text-muted-foreground">{count.toLocaleString()} {systemsLabel}</span></span></span><span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-muted-foreground"><Palette size={14} aria-hidden="true" />{editLabel}</span></button>)}</div>
    </section>
  </div>;
}
