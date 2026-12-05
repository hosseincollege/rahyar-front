'use client';

import { useEffect } from 'react';
import { Palette, X } from 'lucide-react';
import type { RahcomSystem } from '@/lib/api/rahcom/rahcom-api';
import { RoadCode } from './road-code';

export function RoadCodeDetails({ code, color, systems, title, systemsLabel, editLabel, closeLabel, onEdit, onClose }: {
  code: string;
  color: string;
  systems: RahcomSystem[];
  title: string;
  systemsLabel: string;
  editLabel: string;
  closeLabel: string;
  onEdit: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return <div className="fixed inset-0 z-[1002] flex items-center justify-center bg-black/30 p-3 backdrop-blur-[2px] sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="rahcom-road-code-title" className="flex max-h-[min(92vh,54rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-background text-foreground shadow-2xl">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3"><RoadCode code={code} color={color} /><h2 id="rahcom-road-code-title" className="truncate font-bold">{title}</h2></div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={onEdit} aria-label={editLabel} title={editLabel} className="grid size-9 place-items-center rounded-lg border border-border bg-background text-muted-foreground hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Palette size={17} aria-hidden="true" /></button>
          <button type="button" onClick={onClose} aria-label={closeLabel} title={closeLabel} className="grid size-9 place-items-center rounded-lg border border-border bg-background text-muted-foreground hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><X size={18} aria-hidden="true" /></button>
        </div>
      </header>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain p-4 sm:p-6" onWheel={(event) => event.stopPropagation()}>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3"><span className="size-3 rounded-full" style={{ backgroundColor: color }} /><strong className="font-mono text-xl" dir="ltr">{systems.length.toLocaleString()}</strong><span className="text-sm text-muted-foreground">{systemsLabel}</span></div>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">{systems.map((system) => <li key={system.id} className="flex min-w-0 items-center justify-between gap-3 bg-background px-4 py-3"><span className="min-w-0 truncate text-sm font-medium">{system.systemName}</span><bdi dir="ltr" className="shrink-0 font-mono text-sm text-muted-foreground">{system.systemCode}</bdi></li>)}</ul>
      </div>
    </section>
  </div>;
}
