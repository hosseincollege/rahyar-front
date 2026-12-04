import type { RahcomInfoField } from './information';
import { RahcomInformationEdit } from './information-edit';

export function RahcomElectricityEdit({ details, onChange }: { details: RahcomInfoField[]; onChange: (index: number, value: string) => void }) {
  return <RahcomInformationEdit fields={details} onChange={onChange} />;
}
