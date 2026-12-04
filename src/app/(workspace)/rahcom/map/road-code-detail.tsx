'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { RahcomSystem } from '@/lib/api/rahcom/rahcom-api';
import { RoadCode } from './road-code';

export function RoadCodeDetail({ code, systems, title, systemsLabel, closeLabel, onClose }: {
  code: string;
  systems: RahcomSystem[];
  title: string;
  systemsLabel: string;
  closeLabel: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  if (typeof document === 'undefined') return null;
  return createPortal(<div className="fixed inset-0 z-[1002] flex items-center justify-center bg-transparent p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="rahcom-road-code-title" className="flex max-h-[min(88vh,44rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-background text-foreground shadow-2xl">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <RoadCode code={code} />
          <h2 id="rahcom-road-code-title" className="truncate font-bold">{title}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label={closeLabel} title={closeLabel} className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-background text-muted-foreground hover:border-primary hover:text-primary">
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-4 sm:p-6">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3">
          <strong className="font-mono text-xl" dir="ltr">{systems.length.toLocaleString()}</strong>
          <span className="text-sm text-muted-foreground">{systemsLabel}</span>
        </div>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          {systems.map((system) => <li key={system.id} className="flex min-w-0 items-center justify-between gap-3 bg-background px-4 py-3">
            <span className="min-w-0 truncate text-sm font-medium">{system.systemName}</span>
            <bdi dir="ltr" className="shrink-0 font-mono text-sm text-muted-foreground">{system.systemCode}</bdi>
          </li>)}
        </ul>
      </div>
    </section>
  </div>, document.body);
}
