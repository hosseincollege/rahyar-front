import type { RahcomInfoField } from './information';

export function RahcomInformationEdit({ fields, onChange }: { fields: RahcomInfoField[]; onChange: (index: number, value: string) => void }) {
  return <div className="grid gap-2 sm:grid-cols-2">{fields.map((field, index) => <label key={`${field.label}:${index}`} className="grid gap-1 rounded-lg border border-border bg-background p-2 text-xs text-muted-foreground">{field.label}<textarea value={field.value} onChange={(event) => onChange(index, event.target.value)} rows={2} className="min-h-9 w-full resize-y rounded-md border border-border bg-card p-2 text-sm text-foreground outline-none focus:border-primary" /></label>)}</div>;
}
