'use client';

import { useEffect, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { RoadCode } from './road-code';

export const roadCodePalette = [
  '#38bdf8', '#60a5fa', '#818cf8', '#a78bfa', '#c084fc', '#e879f9',
  '#f472b6', '#fb7185', '#f87171', '#fb923c', '#fbbf24', '#facc15',
  '#a3e635', '#4ade80', '#34d399', '#2dd4bf', '#22d3ee', '#94a3b8',
];

export function RoadCodeEdit({ code, color, title, saveLabel, resetLabel, closeLabel, onSave, onReset, onClose }: {
  code: string;
  color: string;
  title: string;
  saveLabel: string;
  resetLabel: string;
  closeLabel: string;
  onSave: (color: string) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [draftColor, setDraftColor] = useState(color);
  useEffect(() => setDraftColor(color), [color, code]);
  return <div className="fixed inset-0 z-[1004] flex items-center justify-center bg-black/35 p-3 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="rahcom-road-code-edit-title" dir="rtl" className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-background text-foreground shadow-2xl">
      <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3"><div><h2 id="rahcom-road-code-edit-title" className="font-bold">{title}</h2><div className="mt-2"><RoadCode code={code} color={color} /></div></div><button type="button" onClick={onClose} aria-label={closeLabel} title={closeLabel} className="grid size-9 place-items-center rounded-lg border border-border text-muted-foreground hover:border-primary hover:text-primary"><X size={17} aria-hidden="true" /></button></header>
      <div className="space-y-4 p-4">
        <div role="radiogroup" aria-label={title} className="grid grid-cols-6 gap-2">{roadCodePalette.map((swatch) => <button key={swatch} type="button" role="radio" aria-checked={draftColor.toLowerCase() === swatch} aria-label={swatch} title={swatch} onClick={() => setDraftColor(swatch)} className={`grid aspect-square place-items-center rounded-xl border-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${draftColor.toLowerCase() === swatch ? 'border-foreground' : 'border-transparent hover:border-primary'}`} style={{ backgroundColor: swatch }}>{draftColor.toLowerCase() === swatch ? <Check size={18} className="text-black" aria-hidden="true" /> : null}</button>)}</div>
        <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2 text-sm"><span>{title}</span><input type="color" value={/^#[\da-f]{6}$/i.test(draftColor) ? draftColor : '#3b82f6'} onChange={(event) => setDraftColor(event.target.value)} aria-label={title} className="size-10 cursor-pointer rounded-lg border-0 bg-transparent p-0" /></label>
        <div className="flex items-center justify-between gap-2"><button type="button" onClick={() => { onReset(); onClose(); }} className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:border-primary hover:text-primary"><RotateCcw size={15} aria-hidden="true" />{resetLabel}</button><button type="button" onClick={() => onSave(draftColor)} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110">{saveLabel}</button></div>
      </div>
    </section>
  </div>;
}
