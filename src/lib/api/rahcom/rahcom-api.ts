import { apiClient } from '@/lib/api-client';
import { filterExcludedIsfahanSystems } from './system-exclusions';

function notifySystemsChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('rahyar:systems-changed'));
}

async function afterSystemsMutation<T>(request: Promise<T>): Promise<T> {
  const result = await request;
  notifySystemsChanged();
  return result;
}
async function afterSolarSnapshotMutation<T>(request: Promise<T>): Promise<T> {
  const result = await request;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('rahyar:solar-snapshots-changed'));
  return result;
}
async function afterTrafficSnapshotMutation<T>(request: Promise<T>): Promise<T> {
  const result = await request;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('rahyar:traffic-snapshot-changed'));
  return result;
}
async function afterTrafficAxesMutation<T>(request: Promise<T>): Promise<T> {
  const result = await request;
  notifySystemsChanged();
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('rahyar:traffic-snapshot-changed'));
  return result;
}
async function afterActivityMutation<T>(request: Promise<T>): Promise<T> {
  const result = await request;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('rahyar:activities-changed'));
  return result;
}
async function afterTicketsMutation<T>(request: Promise<T>): Promise<T> {
  const result = await request;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('rahyar:tickets-changed'));
  return result;
}

export type RahcomSystem = {
  id: string; province: string; systemName: string; systemCode: string; axisCode: string | null; announcedAxis: string | null;
  stationName?: string | null; aggregationCode?: string | null;
  createdAt: string; updatedAt: string;
  longOutage: boolean;
  longOutageReason: 'THEFT_DAMAGE' | 'RELOCATION' | 'ELECTRICITY_DEBT' | 'PAYMENT_ARREARS' | 'POWER_OUTAGE' | 'OTHER' | null; longOutageDetails: string | null;
  incidentType: 'THEFT' | 'DAMAGE' | 'THEFT_AND_DAMAGE' | 'WIDENING_RELOCATION' | null; incidentDetails: string | null;
  latitude: number | null; longitude: number | null; details: string | null;
  electricityBillId: string | null; simIp: string | null; radarIp: string | null;
  cameraIp: string | null; pcIp: string | null; routerIp: string | null; laptopIp: string | null;
};
export type RahcomWorkflowSystem = Pick<RahcomSystem, 'id' | 'province' | 'systemName' | 'systemCode' | 'announcedAxis'>;
export type RahcomActivity = {
  id: string; createdById: string; activityDate: string; activityType: 'EMAIL_SENT' | 'SYSTEM_VISIT' | 'OTHER' | 'SYSTEM_CODES' | 'VISIT_PLAN' | 'COMPLETION_REPORT' | 'DAILY_NOTE' | 'EXCEL_UPDATE' | 'ACTIONS_DATA';
  quantity: number; description: string | null; createdAt: string; systemId: string | null;
  systemNameSnapshot: string | null; systemCodeSnapshot: string | null; provinceSnapshot: string | null;
  accompaniedBy: string | null; handedOverTo: string | null; performedBy: string | null;
  system?: Pick<RahcomSystem, 'id' | 'systemName' | 'systemCode' | 'province'> | null;
};
export type RahcomInventoryEntry = { id: string; province: string; equipmentName: string; systemId: string | null; systemNameSnapshot: string; systemCodeSnapshot: string; usageDate: string; createdAt: string };
export type RahcomInventoryRequest = {
  id: string; province: string; referenceNumber: string; requestedAtText: string; requestDescription: string;
  items: Array<{ name: string; code?: string; quantity?: string; unit?: string; supplyType?: string; note?: string }>;
  status: 'REQUESTED' | 'DELIVERED' | 'CONSUMED'; deliveryDate: string | null; deliveryNote: string | null;
  deliveredItems: Array<{ name: string; quantity?: string }> | null; consumptionDate: string | null; consumptionNote: string | null;
  consumedItems: Array<{ name: string; quantity?: string }> | null; createdAt: string; updatedAt: string;
};
export type RahcomInvoiceList = { headers: string[]; rows: string[][]; updatedAt: string };
export type RahcomInvoiceAttachmentCategory = 'INVOICE' | 'PAYMENT_RECEIPT' | 'START_PHOTO' | 'END_PHOTO' | 'PROJECT_PHOTO' | 'OTHER' | 'UNRESOLVED';
export type RahcomInvoiceAttachment = {
  id: string; invoiceNumber: string; category: RahcomInvoiceAttachmentCategory;
  originalName: string; mimeType: string; size: number; createdAt: string;
};
export type RahcomSolarSnapshot = {
  id: string; province: string | null; capturedAt: string; createdAt: string; downText: string;
  unreachableText: string; equipmentColumns: string[];
};
export type RahcomSolarSpecialSystem = { id: string; province: string; systemCode: string; category: 'THEFT' | 'DAMAGE' | 'THEFT_AND_DAMAGE' | 'WIDENING_RELOCATION' };
export type RahcomTrafficSnapshot = {
  id: string; fileName: string; sheetName: string; snapshotDate: string; headers: string[];
  rows: string[][]; rowCount: number; createdAt: string;
};
export type RahcomRoadListSnapshot = {
  id: string; province: string; fileName: string; sheetName: string; headers: string[];
  rows: string[][]; rowCount: number; importedAt: string; listDate: string;
};
export type RahcomMissionList = {
  province: string; fileName: string; sheetName: string; headers: string[]; rows: string[][]; rowCount: number; updatedAt: string;
};
export type RahcomMissionDefaults = {
  province: string; requestType: string; provincialManager: string; missionField: string;
  provincialOfficeSupervisor: string; provincialOperationsExpert: string; updatedAt?: string;
};
export type RahcomTrafficSystemHistory = Pick<RahcomTrafficSnapshot, 'id' | 'fileName' | 'sheetName' | 'rowCount' | 'createdAt' | 'headers'> & { row: string[] };
export type RahcomImportedTicket = {
  id: string; ticketCode: string; systemCode: string; province: string | null; listDate: string; summary: string; description: string; customer: string; equipment: string;
  type: string; status: string; priority: string; supportTeam: string; createdOn: string; sourceFileName: string; importedAt: string;
  system?: RahcomSystem | null;
};
export type RahcomMemberProvince = { id: string; userId: string; username: string; name: string; province: string | null };
export type RahcomAccess = { memberId: string | null; province: string | null; selectedProvince: string | null; isAdmin: boolean; canSwitchProvince: boolean; canManageAssignments: boolean; canRecordActivities: boolean; provinces: string[]; hasProvinceAccess: boolean };
/** Coordinates copied for search or navigation: latitude first, ASCII comma, longitude. */
export function formatRahcomCoordinates(latitude: number, longitude: number) {
  return `${latitude}, ${longitude}`;
}
export function hasRahcomCoordinates<T extends Pick<RahcomSystem, 'latitude' | 'longitude'>>(system: T): system is T & { latitude: number; longitude: number } {
  return typeof system.latitude === 'number' && Number.isFinite(system.latitude)
    && typeof system.longitude === 'number' && Number.isFinite(system.longitude);
}
export const iranProvinces = [
  ['isfahan', '\u0627\u0635\u0641\u0647\u0627\u0646'], ['tehran', '\u062a\u0647\u0631\u0627\u0646'], ['east-azerbaijan', '\u0622\u0630\u0631\u0628\u0627\u06cc\u062c\u0627\u0646 \u0634\u0631\u0642\u06cc'], ['west-azerbaijan', '\u0622\u0630\u0631\u0628\u0627\u06cc\u062c\u0627\u0646 \u063a\u0631\u0628\u06cc'],
  ['ardabil', '\u0627\u0631\u062f\u0628\u06cc\u0644'], ['alborz', '\u0627\u0644\u0628\u0631\u0632'], ['ilam', '\u0627\u06cc\u0644\u0627\u0645'], ['bushehr', '\u0628\u0648\u0634\u0647\u0631'], ['charmahal-bakhtiari', '\u0686\u0647\u0627\u0631\u0645\u062d\u0627\u0644 \u0648 \u0628\u062e\u062a\u06cc\u0627\u0631\u06cc'],
  ['south-khorasan', '\u062e\u0631\u0627\u0633\u0627\u0646 \u062c\u0646\u0648\u0628\u06cc'], ['razavi-khorasan', '\u062e\u0631\u0627\u0633\u0627\u0646 \u0631\u0636\u0648\u06cc'], ['north-khorasan', '\u062e\u0631\u0627\u0633\u0627\u0646 \u0634\u0645\u0627\u0644\u06cc'], ['khuzestan', '\u062e\u0648\u0632\u0633\u062a\u0627\u0646'],
  ['zanjan', '\u0632\u0646\u062c\u0627\u0646'], ['semnan', '\u0633\u0645\u0646\u0627\u0646'], ['sistan-baluchestan', '\u0633\u06cc\u0633\u062a\u0627\u0646 \u0648 \u0628\u0644\u0648\u0686\u0633\u062a\u0627\u0646'], ['fars', '\u0641\u0627\u0631\u0633'], ['qazvin', '\u0642\u0632\u0648\u06cc\u0646'],
  ['qom', '\u0642\u0645'], ['kurdistan', '\u06a9\u0631\u062f\u0633\u062a\u0627\u0646'], ['kerman', '\u06a9\u0631\u0645\u0627\u0646'], ['kermanshah', '\u06a9\u0631\u0645\u0627\u0646\u0634\u0627\u0647'], ['kohgiluyeh-boyerahmad', '\u06a9\u0647\u06af\u06cc\u0644\u0648\u06cc\u0647 \u0648 \u0628\u0648\u06cc\u0631\u0627\u062d\u0645\u062f'],
  ['golestan', '\u06af\u0644\u0633\u062a\u0627\u0646'], ['gilan', '\u06af\u06cc\u0644\u0627\u0646'], ['lorestan', '\u0644\u0631\u0633\u062a\u0627\u0646'], ['mazandaran', '\u0645\u0627\u0632\u0646\u062f\u0631\u0627\u0646'], ['markazi', '\u0645\u0631\u06a9\u0632\u06cc'],
  ['hormozgan', '\u0647\u0631\u0645\u0632\u06af\u0627\u0646'], ['hamadan', '\u0647\u0645\u062f\u0627\u0646'], ['yazd', '\u06cc\u0632\u062f'],
] as const;
export const rahcomApi = {
  access: () => apiClient.get<RahcomAccess>('/rahcom/me'),
  sites: (province: string) => apiClient.get<Array<{ name: string; rows: string[][] }>>(`/rahcom/sites?province=${encodeURIComponent(province)}`),
  replaceSites: (province: string, headers: string[], rows: string[][]) =>
    apiClient.put<{ saved: boolean; province: string }>('/rahcom/sites', { province, headers, rows }),
  missionList: (province: string) => apiClient.get<RahcomMissionList | null>(`/rahcom/missions?province=${encodeURIComponent(province)}`),
  replaceMissionList: (data: Pick<RahcomMissionList, 'province' | 'fileName' | 'sheetName' | 'headers' | 'rows'>) =>
    apiClient.put<{ saved: boolean; province: string; rowCount: number; updatedAt: string }>('/rahcom/missions', data),
  missionDefaults: (province: string) => apiClient.get<RahcomMissionDefaults | null>(`/rahcom/missions/defaults?province=${encodeURIComponent(province)}`),
  saveMissionDefaults: (data: Omit<RahcomMissionDefaults, 'updatedAt'>) => apiClient.put<RahcomMissionDefaults>('/rahcom/missions/defaults', data),
  setSelectedProvince: (province: string) => apiClient.put<{ rahcomSelectedProvince: string }>('/rahcom/me/province', { province }),
  memberProvinces: () => apiClient.get<RahcomMemberProvince[]>('/rahcom/members'),
  setMemberProvince: (id: string, province: string | null) => apiClient.put<{ id: string; rahcomProvince: string | null }>(`/rahcom/members/${encodeURIComponent(id)}/province`, { province }),
  systems: async (province?: string) => {
    const systems = await apiClient.get<RahcomSystem[]>(province ? `/rahcom/systems?province=${encodeURIComponent(province)}` : '/rahcom/systems');
    return filterExcludedIsfahanSystems(systems);
  },
  inventory: (province?: string) => apiClient.get<RahcomInventoryEntry[]>(`/rahcom/inventory${province ? `?province=${encodeURIComponent(province)}` : ''}`),
  inventoryRequests: (province?: string) => apiClient.get<RahcomInventoryRequest[]>(`/rahcom/inventory-requests${province ? `?province=${encodeURIComponent(province)}` : ''}`),
  createInventoryRequest: (data: { province: string; referenceNumber: string; requestedAtText: string; requestDescription: string; items: RahcomInventoryRequest['items'] }) =>
    apiClient.post<RahcomInventoryRequest>('/rahcom/inventory-requests', data),
  updateInventoryRequest: (id: string, data: Partial<Pick<RahcomInventoryRequest, 'status' | 'deliveryDate' | 'deliveryNote' | 'deliveredItems' | 'consumptionDate' | 'consumptionNote' | 'consumedItems'>>) =>
    apiClient.put<RahcomInventoryRequest>(`/rahcom/inventory-requests/${encodeURIComponent(id)}`, data),
  invoices: (province: string) => apiClient.get<RahcomInvoiceList>(`/rahcom/invoices?province=${encodeURIComponent(province)}`),
  replaceInvoices: (data: { province: string; headers: string[]; rows: string[][] }) => apiClient.put<RahcomInvoiceList>(`/rahcom/invoices`, data),
  invoiceAttachments: (province: string) => apiClient.get<RahcomInvoiceAttachment[]>(`/rahcom/invoice-attachments?province=${encodeURIComponent(province)}`),
  uploadInvoiceAttachment: (input: { province: string; invoiceNumber: string; category: RahcomInvoiceAttachmentCategory; file: File }) => {
    const form = new FormData();
    form.append('province', input.province);
    form.append('invoiceNumber', input.invoiceNumber);
    form.append('category', input.category);
    form.append('file', input.file, input.file.name);
    return apiClient.post<RahcomInvoiceAttachment>('/rahcom/invoice-attachments', form);
  },
  invoiceAttachmentFile: (id: string) => apiClient.getBlob(`/rahcom/invoice-attachments/${encodeURIComponent(id)}/file`),
  createInventory: (data: { province: string; equipmentName: string; systemId: string; usageDate: string }) => apiClient.post<RahcomInventoryEntry>('/rahcom/inventory', data),
  deleteInventory: (id: string) => apiClient.delete<{ deleted: boolean }>(`/rahcom/inventory/${encodeURIComponent(id)}`),
  searchSystems: async (province: string | undefined, query: string) => filterExcludedIsfahanSystems(
    await apiClient.get<RahcomSystem[]>(`/rahcom/systems/search?${new URLSearchParams({ ...(province ? { province } : {}), q: query })}`),
  ),
  lookupSystems: async (province: string, ids: string[], codes: string[]) => filterExcludedIsfahanSystems(
    await apiClient.post<RahcomWorkflowSystem[]>('/rahcom/systems/lookup', { province, ids, codes }),
  ),
  createSystem: (data: { province: string; systemName: string; systemCode: string; axisCode: string; announcedAxis: string; latitude?: number; longitude?: number; electricityBillId?: string }) => afterSystemsMutation(apiClient.post<RahcomSystem>('/rahcom/systems', data)),
  solarSnapshots: (province?: string, date?: string) => apiClient.get<RahcomSolarSnapshot[]>(`/rahcom/solar-snapshots?${new URLSearchParams({ ...(province ? { province } : {}), ...(date ? { date } : {}) })}`),
  solarSnapshotDates: (province: string | undefined, from: string, to: string) => apiClient.get<string[]>(`/rahcom/solar-snapshots/dates?${new URLSearchParams({ ...(province ? { province } : {}), from, to })}`),
  createSolarSnapshot: (data: { province: string; downText: string; unreachableText: string; equipmentColumns: string[]; capturedAt: string }) => afterSolarSnapshotMutation(apiClient.post<RahcomSolarSnapshot>('/rahcom/solar-snapshots', data)),
  updateSolarSnapshot: (id: string, data: { province: string; downText: string; unreachableText: string; equipmentColumns: string[]; capturedAt: string }) => afterSolarSnapshotMutation(apiClient.put<RahcomSolarSnapshot>(`/rahcom/solar-snapshots/${encodeURIComponent(id)}`, data)),
  deleteSolarSnapshot: (id: string) => afterSolarSnapshotMutation(apiClient.delete<{ deleted: boolean }>(`/rahcom/solar-snapshots/${encodeURIComponent(id)}`)),
  solarSpecialSystems: (province: string) => apiClient.get<RahcomSolarSpecialSystem[]>(`/rahcom/solar-special-systems?province=${encodeURIComponent(province)}`),
  replaceSolarSpecialSystems: (province: string, systems: Array<Pick<RahcomSolarSpecialSystem, 'systemCode' | 'category'>>) => afterSolarSnapshotMutation(apiClient.put<RahcomSolarSpecialSystem[]>('/rahcom/solar-special-systems', { province, systems })),
  trafficSnapshot: (province?: string, date?: string) => apiClient.get<RahcomTrafficSnapshot | null>(`/rahcom/traffic-snapshot?${new URLSearchParams({ ...(province ? { province } : {}), ...(date ? { date } : {}) })}`),
  trafficSnapshotDates: (province: string | undefined, from: string, to: string) => apiClient.get<string[]>(`/rahcom/traffic-snapshot/dates?${new URLSearchParams({ ...(province ? { province } : {}), from, to })}`),
  trafficSystemHistory: (systemCode: string) => apiClient.get<RahcomTrafficSystemHistory[]>(`/rahcom/traffic-snapshot/history?systemCode=${encodeURIComponent(systemCode)}`),
  importedTickets: (province?: string, date?: string) => apiClient.get<RahcomImportedTicket[]>(`/rahcom/tickets?${new URLSearchParams({ ...(province ? { province } : {}), ...(date ? { date } : {}) })}`),
  importedTicketDates: (province: string | undefined, from: string, to: string) => apiClient.get<string[]>(`/rahcom/tickets/dates?${new URLSearchParams({ ...(province ? { province } : {}), from, to })}`),
  importTickets: (sourceFileName: string, province: string, listDate: string, tickets: Array<Omit<RahcomImportedTicket, 'id' | 'sourceFileName' | 'importedAt' | 'listDate' | 'description'> & { description?: string }>) => afterTicketsMutation(apiClient.post<{ imported: number }, { sourceFileName: string; province: string; listDate: string; tickets: typeof tickets }>('/rahcom/tickets/import', { sourceFileName, province, listDate, tickets })),
  updateImportedTicketDescription: (id: string, description: string) => afterTicketsMutation(apiClient.put<RahcomImportedTicket>(`/rahcom/tickets/${encodeURIComponent(id)}/description`, { description })),
  createTrafficSnapshot: (data: Pick<RahcomTrafficSnapshot, 'fileName' | 'sheetName' | 'headers' | 'rows'> & { snapshotDate: string }) => afterTrafficSnapshotMutation(apiClient.post<RahcomTrafficSnapshot>('/rahcom/traffic-snapshots', data)),
  roadList: (province: string, date: string) => apiClient.get<RahcomRoadListSnapshot | null>(`/rahcom/road-list?province=${encodeURIComponent(province)}&date=${encodeURIComponent(date)}`),
  roadListDates: (province: string, from: string, to: string) => apiClient.get<string[]>(`/rahcom/road-list/dates?${new URLSearchParams({ province, from, to })}`),
  replaceRoadList: (data: Pick<RahcomRoadListSnapshot, 'province' | 'listDate' | 'fileName' | 'sheetName' | 'headers' | 'rows'>) => apiClient.put<RahcomRoadListSnapshot>('/rahcom/road-list', data),
  applyTrafficAxes: (date: string) => afterTrafficAxesMutation(apiClient.post<{ updatedSystems: number; unmatchedSystems: number; axisGroups: number }>(`/rahcom/traffic-snapshot/apply-axes?date=${encodeURIComponent(date)}`, {})),
  importSystems: (province: string, systems: Array<Record<string, unknown>>) => afterSystemsMutation(apiClient.post<{ imported: number }>('/rahcom/systems/import', { province, systems })),
  importSystemsBatch: (systems: Array<Record<string, unknown> & { province: string }>) => afterSystemsMutation(apiClient.post<{ imported: number }>('/rahcom/systems/import-batch', { systems })),
  updateSystem: (id: string, data: Partial<RahcomSystem>) => afterSystemsMutation(apiClient.put<RahcomSystem>(`/rahcom/systems/${id}`, data)),
  deleteSystem: (id: string) => afterSystemsMutation(apiClient.delete<{ deleted: boolean }>(`/rahcom/systems/${id}`)),
  deleteSystems: (input: { province?: string; ids?: string[] }) => afterSystemsMutation(apiClient.deleteWithBody<{ deleted: number }, { ids: string[] }>(`/rahcom/systems${input.province ? `?province=${encodeURIComponent(input.province)}` : ''}`, { ids: input.ids ?? [] })),
  activities: (date: string, range?: { from: string; to: string }, province?: string) => apiClient.get<RahcomActivity[]>(`/rahcom/activities?${new URLSearchParams({ ...(range ? { from: range.from, to: range.to } : { date }), ...(province ? { province } : {}) }).toString()}`),
  addActivity: (data: { date: string; activityType: RahcomActivity['activityType']; quantity: number; description: string; systemId?: string; accompaniedBy?: string; handedOverTo?: string; province?: string }) => afterActivityMutation(apiClient.post<RahcomActivity>('/rahcom/activities', data)),
  saveDailyWorkflow: (data: { date: string; province: string; systemCodes: string; visitPlan: string; completionReport: string; dailyNote: string; excelUpdated: boolean; excelFileName?: string; actionsData?: string }) => afterActivityMutation(apiClient.put<{ saved: boolean }>('/rahcom/activities/daily-workflow', data)),
  systemActivities: (systemId: string, date?: string) => apiClient.get<RahcomActivity[]>(`/rahcom/systems/${encodeURIComponent(systemId)}/activities${date ? `?date=${encodeURIComponent(date)}` : ''}`),
  addSystemActivity: (systemId: string, data: { date: string; description: string; accompaniedBy: string; handedOverTo: string }) => afterActivityMutation(apiClient.post<RahcomActivity>(`/rahcom/systems/${encodeURIComponent(systemId)}/activities`, data)),
  deleteActivity: (id: string) => afterActivityMutation(apiClient.delete<{ deleted: boolean }>(`/rahcom/activities/${id}`)),
};
