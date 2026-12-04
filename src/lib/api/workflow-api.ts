import { apiClient } from '@/lib/api-client';

export type MissionWorkflowPayload = {
  description: string;
  startDate: string;
  endDate: string;
  distance: string;
  companions: string;
  nodes: string;
  estimatedAmount: string;
};
export type WorkflowAssignee = { id: string; username: string; name: string };
export type WorkflowAction = { key: string; label: string };
export type WorkflowProcessDefinition = {
  key: string; title: string; description: string; initialStep: string;
  assignments: { key: string; label: string }[];
  payloadFields: { key: string; label: string; type?: 'text' | 'textarea' | 'date' | 'number'; required?: boolean; maxLength?: number }[];
  steps: { key: string; label: string; assignee: string }[];
  actions: { key: string; label: string; from: string; to: string; assignee: string; terminal?: boolean; requiresNote?: boolean; needsTransferReference?: boolean; editPayload?: boolean }[];
};
export type WorkflowEvent = { id: string; actorId: string; actorName: string; action: string; fromStep: string | null; toStep: string | null; note: string | null; metadata: Record<string, unknown> | null; createdAt: string };
export type WorkflowInstance = {
  id: string; province: string; processKey: string; title: string; status: string; currentStep: string;
  workflowNumber: string | null; payload: Record<string, string>; assignments: Record<string, string>;
  createdById: string; createdAt: string; updatedAt: string; events: WorkflowEvent[]; allowedActions: WorkflowAction[];
};
export type MissionWorkflowStatus = { id: string; status: string; currentStep: string; updatedAt: string; payload: Partial<MissionWorkflowPayload>; ownerName: string };

export const workflowApi = {
  definitions: () => apiClient.get<WorkflowProcessDefinition[]>('/workflows/definitions'),
  assignees: (province: string) => apiClient.get<WorkflowAssignee[]>(`/workflows/assignees?province=${encodeURIComponent(province)}`),
  instances: (province: string, processKey: string) => apiClient.get<WorkflowInstance[]>(`/workflows/instances?province=${encodeURIComponent(province)}&processKey=${encodeURIComponent(processKey)}`),
  missionStatuses: (province: string) => apiClient.get<MissionWorkflowStatus[]>(`/workflows/mission-statuses?province=${encodeURIComponent(province)}`),
  create: (data: { province: string; processKey: string; title: string; assignments: Record<string, string>; payload: Record<string, string> }) => apiClient.post<WorkflowInstance>('/workflows/instances', data),
  act: (id: string, data: { action: string; note?: string; transferReference?: string; payload?: Record<string, string> }) => apiClient.post<WorkflowInstance>(`/workflows/instances/${encodeURIComponent(id)}/actions`, data),
};
