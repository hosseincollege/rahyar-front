import { rahcomMissionPersonKey, type RahcomMissionPopupField } from './mission';

const splitPeople = (value: string) => value.split(/[،,;|]+/).map((name) => name.trim()).filter(Boolean);

export function RahcomMissionDetailsEdit({ fields, onChange, people = [], error = '' }: { fields: RahcomMissionPopupField[]; onChange: (key: RahcomMissionPopupField['key'], value: string) => void; people?: string[]; error?: string }) {
  const primaryUser = fields.find((field) => field.key === 'user')?.value ?? '';
  const primaryUserKey = rahcomMissionPersonKey(primaryUser);

  return <section aria-label="جزئیات مأموریت" className="space-y-2 p-1">
    <h3 className="border-b border-border/70 pb-1 text-sm font-semibold text-foreground">جزئیات مأموریت</h3>
    <div className="rahcom-details-grid grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map((field) => {
        const participantField = field.key === 'user' || field.key === 'companions';
        const selectedPeople = splitPeople(field.value);
        const options = [...new Set([...people, ...selectedPeople])]
          .filter((person) => field.key !== 'companions' || rahcomMissionPersonKey(person) !== primaryUserKey)
          .sort((a, b) => a.localeCompare(b, 'fa'));

        return <div key={field.key} className="min-w-0 rounded-lg border border-border/70 bg-card p-3">
          <span className="text-xs text-muted-foreground">{field.label}</span>
          {field.key === 'description'
            ? <textarea aria-label={field.label} value={field.value} onChange={(event) => onChange(field.key, event.target.value)} rows={3} className="mt-1 min-h-20 w-full resize-y rounded-md border border-border bg-background p-2 text-sm text-foreground outline-none focus:border-primary" />
            : field.key === 'companions'
              ? <div aria-label={field.label} className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-md border border-border bg-background p-2">
                {options.length
                  ? options.map((person) => {
                    const checked = selectedPeople.some((selected) => rahcomMissionPersonKey(selected) === rahcomMissionPersonKey(person));
                    return <label key={person} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 text-sm text-foreground hover:bg-muted/70">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => {
                          const next = event.target.checked
                            ? [...selectedPeople.filter((selected) => rahcomMissionPersonKey(selected) !== primaryUserKey), person]
                            : selectedPeople.filter((selected) => rahcomMissionPersonKey(selected) !== rahcomMissionPersonKey(person) && rahcomMissionPersonKey(selected) !== primaryUserKey);
                          onChange(field.key, next.join('، '));
                        }}
                        className="size-4 shrink-0 accent-primary"
                      />
                      <span>{person}</span>
                    </label>;
                  })
                  : <p className="px-1 py-1 text-xs text-muted-foreground">فهرست کاربران در دسترس نیست.</p>}
              </div>
              : participantField
                ? <select aria-label={field.label} value={selectedPeople[0] ?? ''} onChange={(event) => onChange(field.key, event.target.value)} className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-primary">
                  <option value="">انتخاب کاربر</option>
                  {options.map((person) => <option key={person} value={person}>{person}</option>)}
                </select>
                : <input aria-label={field.label} value={field.value} onChange={(event) => onChange(field.key, event.target.value)} className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none focus:border-primary" />}
        </div>;
      })}
    </div>
    {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive">{error}</p>}
  </section>;
}
