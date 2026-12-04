import type { RahcomMissionPopupField } from './mission';
import { RahcomMissionDetailsEdit } from './mission-details-edit';

export function RahcomMissionDetails({
  fields,
  editing = false,
  onChange,
  people,
  error = '',
}: {
  fields: RahcomMissionPopupField[];
  editing?: boolean;
  onChange?: (key: RahcomMissionPopupField['key'], value: string) => void;
  people?: string[];
  error?: string;
}) {
  if (editing) return <RahcomMissionDetailsEdit fields={fields} onChange={(key, value) => onChange?.(key, value)} people={people} error={error} />;
  return <section aria-label="جزئیات مأموریت" className="space-y-2 p-1">
    <h3 className="border-b border-border/70 pb-1 text-sm font-semibold text-foreground">جزئیات مأموریت</h3>
    <div className="rahcom-details-grid grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map((field) => <label key={field.key} className="min-w-0 rounded-lg border border-border/70 bg-card p-3">
        <span className="text-xs text-muted-foreground">{field.label}</span>
        {editing
          ? field.key === 'description'
            ? <textarea value={field.value} onChange={(event) => onChange?.(field.key, event.target.value)} rows={3} className="mt-1 min-h-20 w-full resize-y rounded-md border border-border bg-background p-2 text-sm text-foreground outline-none focus:border-primary" />
            : <input value={field.value} onChange={(event) => onChange?.(field.key, event.target.value)} className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none focus:border-primary" />
          : <span dir="auto" className="mt-1 block whitespace-pre-wrap break-words text-sm text-foreground">{field.value || '—'}</span>}
      </label>)}
    </div>
    {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive">{error}</p>}
  </section>;
}
