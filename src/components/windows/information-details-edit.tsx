import type { RahcomInfoField } from './information';

export function RahcomInformationDetailsEdit({ title, fields, onChange }: { title: string; fields: RahcomInfoField[]; onChange: (index: number, value: string) => void }) {
  return <section aria-label={title} className="space-y-2"><h3 className="border-b border-border/70 pb-1 text-sm font-semibold text-foreground">{title}</h3><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{fields.map((field, index) => <label key={`${field.label}:${index}`} className="grid min-w-0 gap-1 rounded-lg border border-border/70 bg-card p-3 text-xs text-muted-foreground">{field.label}<textarea value={field.value} onChange={(event) => onChange(index, event.target.value)} rows={2} className="min-h-9 w-full resize-y rounded-md border border-border bg-background p-2 text-sm text-foreground outline-none focus:border-primary" /></label>)}</div></section>;
}
