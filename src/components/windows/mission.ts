import type { RahcomInfoField } from '@/components/windows/information';

export type RahcomMissionPopupKey = 'missionNumber' | 'description' | 'user' | 'startDate' | 'companions' | 'nodes' | 'distance';
export type RahcomMissionPopupField = RahcomInfoField & { key: RahcomMissionPopupKey };

export const rahcomMissionPersonKey = (value: string) => {
  const normalized = value.normalize('NFKC').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و').replace(/\s+/g, ' ').trim();
  const knownVariant = 'حسین مهرزادی منش'.normalize('NFKC').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و').replace(/\s+/g, ' ').trim();
  return normalized === knownVariant ? 'حسین مهزادی منش' : normalized;
};

export const rahcomMissionPopupSourceHeaders: Record<RahcomMissionPopupKey, string> = {
  missionNumber: '\u0634\u0645\u0627\u0631\u0647 \u0645\u0623\u0645\u0648\u0631\u06cc\u062a',
  description: '\u062a\u0648\u0636\u06cc\u062d\u0627\u062a',
  user: '\u06a9\u0627\u0631\u0628\u0631',
  startDate: '\u062a\u0627\u0631\u06cc\u062e \u0631\u0641\u062a',
  companions: '\u06a9\u0627\u0631\u0628\u0631\u0627\u0646',
  nodes: '\u0646\u0648\u062f\u0647\u0627',
  distance: '\u0645\u062c\u0645\u0648\u0639 \u062a\u0642\u0631\u06cc\u0628\u06cc \u0645\u0633\u0627\u0641\u062a (\u06a9\u06cc\u0644\u0648\u0645\u062a\u0631)',
};

const missionPopupFields = [
  ['missionNumber', 'شماره'],
  ['description', 'توضیحات'],
  ['user', 'کاربر'],
  ['startDate', 'شروع مأموریت'],
  ['companions', 'نفرات همراه'],
  ['nodes', 'نودها'],
  ['distance', 'کیلومتر'],
] as const;

export function getRahcomMissionPopupFields(fields: readonly RahcomMissionPopupField[]): RahcomMissionPopupField[] {
  const values = new Map(fields.map((field) => [field.key, field.value]));
  return missionPopupFields.flatMap(([key, label]) => {
    const value = values.get(key);
    return value === undefined ? [] : [{ key, label, value }];
  });
}
