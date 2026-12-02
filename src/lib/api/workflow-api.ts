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
export type WorkflowEvent = { id: string; actorId: string; actorName: string; action: string; fromStep: string | null; toStep: string | null; note: string | null; metadata: Record<string, unknown> | null; createdAt: string };
export type WorkflowInstance = {
  id: string; province: string; processKey: string; title: string; status: string; currentStep: string;
  workflowNumber: string | null; payload: MissionWorkflowPayload; assignments: Record<string, string>;
  createdById: string; createdAt: string; updatedAt: string; events: WorkflowEvent[]; allowedActions: WorkflowAction[];
};
export type MissionWorkflowStatus = { id: string; status: string; currentStep: string; updatedAt: string; payload: Partial<MissionWorkflowPayload>; ownerName: string };

export const workflowApi = {
  assignees: (province: string) => apiClient.get<WorkflowAssignee[]>(`/workflows/assignees?province=${encodeURIComponent(province)}`),
  instances: (province: string, processKey: string) => apiClient.get<WorkflowInstance[]>(`/workflows/instances?province=${encodeURIComponent(province)}&processKey=${encodeURIComponent(processKey)}`),
  missionStatuses: (province: string) => apiClient.get<MissionWorkflowStatus[]>(`/workflows/mission-statuses?province=${encodeURIComponent(province)}`),
  createMission: (data: { province: string; title: string; assignments: { owner: string; accounting: string }; payload: MissionWorkflowPayload }) => apiClient.post<WorkflowInstance>('/workflows/instances', { ...data, processKey: 'mission' }),
  act: (id: string, data: { action: string; note?: string; transferReference?: string; payload?: MissionWorkflowPayload }) => apiClient.post<WorkflowInstance>(`/workflows/instances/${encodeURIComponent(id)}/actions`, data),
};
