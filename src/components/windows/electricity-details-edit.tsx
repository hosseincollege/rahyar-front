import type { RahcomInfoField } from './information';
import { RahcomInformationDetailsEdit } from './information-details-edit';

export function RahcomElectricityDetailsEdit({ title, fields, onChange }: { title: string; fields: RahcomInfoField[]; onChange: (index: number, value: string) => void }) {
  return <RahcomInformationDetailsEdit title={title} fields={fields} onChange={onChange} />;
}
