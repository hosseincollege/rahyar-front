import type { RahcomMissionPopupField } from './mission';
import { RahcomMissionDetailsEdit } from './mission-details-edit';

export function RahcomMissionEdit({ fields, onChange, error }: { fields: RahcomMissionPopupField[]; onChange: (key: RahcomMissionPopupField['key'], value: string) => void; error?: string }) {
  return <RahcomMissionDetailsEdit fields={fields} onChange={onChange} error={error} />;
}
