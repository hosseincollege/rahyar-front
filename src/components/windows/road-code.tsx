'use client';

import { useEffect } from 'react';
import { X, Pencil, Palette } from 'lucide-react';

export function roadCodeFromSystemCode(systemCode: string) {
  const latinCode = systemCode.normalize('NFKC').replace(/[\u06f0-\u06f9\u0660-\u0669]/g, (digit) => {
    const value = digit.charCodeAt(0);
    return String(value >= 0x06f0 && value <= 0x06f9 ? value - 0x06f0 : value - 0x0660);
  });
  return latinCode.match(/^\d{3}/)?.[0] ?? '';
}

export function defaultRoadCodeColor(prefix: string) {
  const numericPrefix = Number.parseInt(prefix, 10);
  const hundreds = Math.floor(numericPrefix / 100);
  const tens = Math.floor(numericPrefix / 10) % 10;
  const ones = numericPrefix % 10;
  return `hsl(${ones * 36} ${55 + tens * 4}% ${52 + hundreds * 2.5}%)`;
}

export function RoadCode({ code, color, className = '' }: { code: string; color?: string; className?: string }) {
  return <span dir="ltr" style={color ? { color, borderColor: color } : undefined} className={`inline-flex items-center rounded-full border border-primary/70 bg-background px-2.5 py-1 font-mono text-sm font-semibold text-primary ${className}`}>
    {code}
  </span>;
}

export type RoadCodeEntry = { code: string; count: number; color: string };

export function RoadCodeWindow({ entries, title, subtitle, systemsLabel, closeLabel, editColorsLabel, onSelect, onEdit, onClose, onWheelZoom, position }: {
  entries: RoadCodeEntry[];
  title: string;
  subtitle: string;
  systemsLabel: string;
  closeLabel: string;
  editColorsLabel: string;
  onSelect: (code: string) => void;
  onEdit: (code?: string) => void;
  onClose: () => void;
  onWheelZoom: (enabled: boolean) => void;
  position: { top: number; right: number };
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return <section id="rahcom-map-road-code-legend" aria-label={title} dir="rtl"
    onWheel={(event) => { event.stopPropagation(); }}
    onMouseEnter={() => onWheelZoom(false)}
    onMouseLeave={() => onWheelZoom(true)}
    onPointerDown={(event) => event.stopPropagation()}
    className="fixed z-[1200] flex max-h-[min(72vh,38rem)] w-[min(23rem,calc(100vw-1.5rem))] flex-col overflow-hidden overscroll-contain rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"
    style={{ top: position.top, right: position.right }}>
    <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-background/80 px-4 py-3">
      <div className="min-w-0"><h2 className="font-bold">{title}</h2><p className="mt-1 text-xs text-muted-foreground">{subtitle}: {entries.length}</p></div>
      <button type="button" aria-label={closeLabel} title={closeLabel} onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-background text-muted-foreground hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><X size={17} aria-hidden="true" /></button>
    </header>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2" onWheel={(event) => event.stopPropagation()}>
      {entries.length ? <ul className="space-y-1">{entries.map(({ code, count, color }) => <li key={code} className="flex items-center gap-1 rounded-xl border border-transparent hover:border-primary/40 hover:bg-background">
        <button type="button" onClick={() => onSelect(code)} className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          <span className="flex min-w-0 items-center gap-2.5"><span aria-hidden="true" className="size-3 shrink-0 rounded-full ring-2 ring-background" style={{ backgroundColor: color }} /><bdi dir="ltr" className="font-mono font-bold" style={{ color }}>{code}</bdi></span>
          <span className="shrink-0 text-xs text-muted-foreground">{count.toLocaleString()} {systemsLabel}</span>
        </button>
        <button type="button" aria-label={`${editColorsLabel} ${code}`} title={`${editColorsLabel} ${code}`} onClick={() => onEdit(code)} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Pencil size={15} aria-hidden="true" /></button>
      </li>)}</ul> : <p className="px-3 py-5 text-center text-sm text-muted-foreground">{systemsLabel}: 0</p>}
    </div>
    <footer className="shrink-0 border-t border-border p-2">
      <button type="button" onClick={() => onEdit()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm font-semibold hover:border-primary hover:bg-primary/10 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Palette size={16} aria-hidden="true" />{editColorsLabel}</button>
    </footer>
  </section>;
}
