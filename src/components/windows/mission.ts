import type { RahcomInfoField } from '@/components/windows/information';

export type RahcomMissionPopupKey = 'status' | 'missionNumber' | 'description' | 'user' | 'startDate' | 'startTime' | 'endDate' | 'endTime' | 'destinationCity' | 'companions' | 'nodes' | 'distance' | 'radius' | 'transportCost';
export type RahcomMissionPopupField = RahcomInfoField & { key: RahcomMissionPopupKey };

export const rahcomMissionPersonKey = (value: string) => {
  const normalized = value.normalize('NFKC').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و').replace(/\s+/g, ' ').trim();
  const knownVariant = 'حسین مهرزادی منش'.normalize('NFKC').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و').replace(/\s+/g, ' ').trim();
  return normalized === knownVariant ? 'حسین مهزادی منش' : normalized;
};

export const rahcomMissionPopupSourceHeaders: Record<RahcomMissionPopupKey, string> = {
  status: '\u0648\u0636\u0639\u06cc\u062a',
  missionNumber: '\u0634\u0645\u0627\u0631\u0647 \u0645\u0623\u0645\u0648\u0631\u06cc\u062a',
  description: '\u062a\u0648\u0636\u06cc\u062d\u0627\u062a',
  user: '\u06a9\u0627\u0631\u0628\u0631',
  startDate: '\u062a\u0627\u0631\u06cc\u062e \u0631\u0641\u062a',
  startTime: '\u0633\u0627\u0639\u062a \u0634\u0631\u0648\u0639',
  endDate: '\u062a\u0627\u0631\u06cc\u062e \u0628\u0631\u06af\u0634\u062a',
  endTime: '\u0633\u0627\u0639\u062a \u067e\u0627\u06cc\u0627\u0646',
  destinationCity: '\u0634\u0647\u0631 \u0645\u0642\u0635\u062f',
  companions: '\u06a9\u0627\u0631\u0628\u0631\u0627\u0646',
  nodes: '\u0646\u0648\u062f\u0647\u0627',
  distance: '\u0645\u062c\u0645\u0648\u0639 \u062a\u0642\u0631\u06cc\u0628\u06cc \u0645\u0633\u0627\u0641\u062a (\u06a9\u06cc\u0644\u0648\u0645\u062a\u0631)',
  radius: '\u0634\u0639\u0627\u0639 \u0645\u0623\u0645\u0648\u0631\u06cc\u062a (\u06a9\u06cc\u0644\u0648\u0645\u062a\u0631)',
  transportCost: '\u0647\u0632\u06cc\u0646\u0647 \u062a\u0642\u0631\u06cc\u0628\u06cc \u062d\u0645\u0644\u200c\u0648\u0646\u0642\u0644',
};

const missionPopupFieldOrder: RahcomMissionPopupKey[] = [
  'status', 'missionNumber', 'description', 'user', 'startDate', 'startTime', 'endDate', 'endTime',
  'destinationCity', 'distance', 'radius', 'transportCost', 'companions', 'nodes',
];

export function getRahcomMissionPopupFields(fields: readonly RahcomMissionPopupField[]): RahcomMissionPopupField[] {
  const byKey = new Map(fields.map((field) => [field.key, field]));
  return missionPopupFieldOrder.flatMap((key) => {
    const field = byKey.get(key);
    return field ? [field] : [];
  });
}
