export type MissionCrmTransferPayload = {
  handoffId: string;
  missionKey: string;
  retryPending?: boolean;
  requestType: string;
  description: string;
  manager: string;
  user: string;
  missionField: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  originProvince: string;
  originCity: string;
  destinationProvince: string;
  destinationCity: string;
  supervisor: string;
  operationsExpert: string;
  jobDescription: string;
  distance: string;
  travelCost: string;
  radius: string;
  perDiem: string;
  fourGTransfer: string;
  transportCost: string;
  accommodationCost: string;
  vehicle: string;
  companions: string;
  nodes: string;
};

export type MissionCrmTransferResult = {
  status: 'filled' | 'no-form' | 'multiple-forms' | 'no-fields' | 'failed' | 'no-extension' | 'rejected' | 'existing-number' | 'pending-number' | 'tabs-not-connected' | 'extension-reload-required';
  filledFields?: string[];
  unchangedFields?: string[];
  skippedFields?: string[];
  missingDataFields?: string[];
  manualFields?: string[];
  handoffId?: string;
  missionMatches?: boolean;
};

export type MissionCrmNumberCaptureResult =
  | { status: 'captured'; missionNumber: string }
  | { status: 'not-ready' | 'failed' | 'rejected' };

export type SolarExtensionDevice = { nodeId: string; name: string; displayId: string; ip: string; status: 'Down' | 'Unreachable' };
export type SolarExtensionReadResult =
  | { status: 'ready'; province: string; devices: SolarExtensionDevice[] }
  | { status: 'no-devices' | 'tabs-not-connected' | 'solar-login-required' | 'reload-required' | 'no-extension' | 'failed' | 'rejected' };

const bridgeName = 'rahyar-mission-crm-extension';

export function transferMissionToCrm(payload: MissionCrmTransferPayload): Promise<MissionCrmTransferResult> {
  return new Promise((resolve) => {
    const requestId = window.crypto.randomUUID();
    const timeout = window.setTimeout(() => finish({ status: 'no-extension' }), 90000);

    const receiveResult = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin
        || event.data?.source !== bridgeName || event.data?.type !== 'TRANSFER_RESULT'
        || event.data?.requestId !== requestId) return;
      finish(event.data.result as MissionCrmTransferResult);
    };

    const finish = (result: MissionCrmTransferResult) => {
      window.clearTimeout(timeout);
      window.removeEventListener('message', receiveResult);
      resolve(result);
    };

    window.addEventListener('message', receiveResult);
    window.postMessage({ source: bridgeName, type: 'TRANSFER_MISSION', requestId, payload }, window.location.origin);
  });
}

export function completeMissionNumberHandoff(handoffId: string): Promise<boolean> {
  return new Promise((resolve) => {
    const requestId = window.crypto.randomUUID();
    const timeout = window.setTimeout(() => finish(false), 5000);
    const receiveResult = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin
        || event.data?.source !== bridgeName || event.data?.type !== 'COMPLETE_HANDOFF_RESULT'
        || event.data?.requestId !== requestId) return;
      finish(event.data.result?.status === 'completed');
    };
    const finish = (completed: boolean) => {
      window.clearTimeout(timeout);
      window.removeEventListener('message', receiveResult);
      resolve(completed);
    };
    window.addEventListener('message', receiveResult);
    window.postMessage({ source: bridgeName, type: 'COMPLETE_MISSION_NUMBER_HANDOFF', requestId, handoffId }, window.location.origin);
  });
}

export function captureMissionNumberFromCrm(handoffId: string): Promise<MissionCrmNumberCaptureResult> {
  return new Promise((resolve) => {
    const requestId = window.crypto.randomUUID();
    const timeout = window.setTimeout(() => finish({ status: 'failed' }), 5000);

    const receiveResult = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin
        || event.data?.source !== bridgeName || event.data?.type !== 'CAPTURE_NUMBER_RESULT'
        || event.data?.requestId !== requestId) return;
      finish(event.data.result as MissionCrmNumberCaptureResult);
    };

    const finish = (result: MissionCrmNumberCaptureResult) => {
      window.clearTimeout(timeout);
      window.removeEventListener('message', receiveResult);
      resolve(result);
    };

    window.addEventListener('message', receiveResult);
    window.postMessage({ source: bridgeName, type: 'CAPTURE_MISSION_NUMBER', requestId, handoffId }, window.location.origin);
  });
}

export function readSolarStatusListsFromExtension(): Promise<SolarExtensionReadResult> {
  return new Promise((resolve) => {
    const requestId = window.crypto.randomUUID();
    const timeout = window.setTimeout(() => finish({ status: 'no-extension' }), 30000);
    const receiveResult = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin
        || event.data?.source !== bridgeName || event.data?.type !== 'SOLAR_STATUS_LISTS_RESULT'
        || event.data?.requestId !== requestId) return;
      finish(event.data.result as SolarExtensionReadResult);
    };
    const finish = (result: SolarExtensionReadResult) => {
      window.clearTimeout(timeout);
      window.removeEventListener('message', receiveResult);
      resolve(result);
    };
    window.addEventListener('message', receiveResult);
    window.postMessage({ source: bridgeName, type: 'GET_SOLAR_STATUS_LISTS', requestId }, window.location.origin);
  });
}
