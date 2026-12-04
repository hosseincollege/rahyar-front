import type { KeyboardEvent } from 'react';

export function RahcomSiteEdit({ value, onChange, onKeyDown }: { value: string; onChange: (value: string) => void; onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void }) {
  return <div className="mt-2 grid gap-2 rounded-lg border border-border bg-background p-2"><label htmlFor="rahcom-site-type-edit" className="text-xs font-medium text-muted-foreground">نوع سایت</label><input id="rahcom-site-type-edit" autoFocus type="text" maxLength={40} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={onKeyDown} className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" /></div>;
}
