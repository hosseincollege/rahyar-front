const RAHYAR_ORIGIN = 'https://rahyar-erp.ir';
const TAB_CONNECTION_KEY = 'connectedRahyarTabs';
const ALLOWED_ORIGINS = { rahyar: RAHYAR_ORIGIN, solar: 'https://solar.hiweb.ir', portal: 'https://portal.hiweb.ir' };

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'RAHYAR_CONNECT_TABS') {
    void connectTabs(message.tabs, sender).then(sendResponse).catch(() => sendResponse({ status: 'invalid-tabs' }));
    return true;
  }
  if (message?.type !== 'RAHYAR_MISSION_TRANSFER' && message?.type !== 'RAHYAR_CAPTURE_MISSION_NUMBER' && message?.type !== 'RAHYAR_COMPLETE_MISSION_NUMBER_HANDOFF' && message?.type !== 'RAHYAR_GET_SOLAR_STATUS_LISTS') return undefined;
  if (!sender.url || new URL(sender.url).origin !== RAHYAR_ORIGIN) { sendResponse({ status: 'rejected' }); return undefined; }
  const task = message.type === 'RAHYAR_GET_SOLAR_STATUS_LISTS'
    ? readSolarStatusLists(sender.tab?.id)
    : message.type === 'RAHYAR_MISSION_TRANSFER'
    ? transferToOpenCrm(message.payload, sender.tab?.id)
    : message.type === 'RAHYAR_CAPTURE_MISSION_NUMBER'
      ? captureMissionNumber(sender.tab?.id, message.handoffId)
      : completeMissionNumberHandoff(sender.tab?.id, message.handoffId);
  void task.then(sendResponse).catch(() => sendResponse({ status: 'failed' }));
  return true;
});

async function readSolarStatusLists(sourceRahyarTabId) {
  if (!Number.isInteger(sourceRahyarTabId)) return { status: 'rejected' };
  const connection = await getValidConnection();
  const solarTabIds = [];
  if (connection?.rahyar === sourceRahyarTabId) solarTabIds.push(connection.solar);

  // Solar status capture is independent of the CRM handoff. Resolve the
  // currently open SolarWinds page on demand so this button works even when
  // the user has not opened the extension popup to pair all three tabs.
  const solarTabs = await chrome.tabs.query({ url: `${ALLOWED_ORIGINS.solar}/*` });
  solarTabs
    .filter((tab) => Number.isInteger(tab.id) && tab.url && new URL(tab.url).origin === ALLOWED_ORIGINS.solar)
    .sort((left, right) => (Number(right.lastAccessed) || 0) - (Number(left.lastAccessed) || 0))
    .forEach((tab) => { if (!solarTabIds.includes(tab.id)) solarTabIds.push(tab.id); });

  if (!solarTabIds.length) return { status: 'tabs-not-connected' };

  let response = null;
  let loginRequired = false;
  for (const solarTabId of solarTabIds) {
    response = await chrome.tabs.sendMessage(solarTabId, { type: 'RAHYAR_SOLAR_READ_STATUS_LISTS' }).catch(() => null);
    if (response?.authenticated === false) { loginRequired = true; continue; }
    if (response?.ready === true && Array.isArray(response.devices)) break;
  }

  if (response?.ready !== true || !Array.isArray(response.devices)) return { status: loginRequired ? 'solar-login-required' : 'reload-required' };
  const devices = response.devices.filter((device) => device && typeof device.nodeId === 'string'
    && typeof device.name === 'string' && (device.status === 'Down' || device.status === 'Unreachable'))
    .map((device) => ({
      nodeId: device.nodeId.slice(0, 40),
      name: device.name.slice(0, 300),
      displayId: typeof device.displayId === 'string' ? device.displayId.slice(0, 80) : '',
      ip: typeof device.ip === 'string' ? device.ip.slice(0, 80) : '',
      status: device.status,
    }));
  return { status: devices.length ? 'ready' : 'no-devices', province: response.province ?? '', devices };
}

async function connectTabs(tabs, sender) {
  if (!sender.url?.startsWith(chrome.runtime.getURL('')) || !tabs || new Set(Object.values(tabs)).size !== 3) return { status: 'invalid-tabs' };
  await chrome.storage.session.remove(TAB_CONNECTION_KEY);
  const resolved = {};
  for (const role of Object.keys(ALLOWED_ORIGINS)) {
    const id = tabs[role];
    if (!Number.isInteger(id)) return { status: 'invalid-tabs' };
    const tab = await chrome.tabs.get(id).catch(() => null);
    if (!tab?.url || new URL(tab.url).origin !== ALLOWED_ORIGINS[role]) return { status: 'invalid-tabs' };
    const response = await chrome.tabs.sendMessage(id, { type: 'RAHYAR_EXTENSION_PING', role }).catch(() => null);
    if (!response?.ready || response.role !== role) return { status: 'reload-required' };
    if (role === 'solar' && response.authenticated === false) return { status: 'solar-login-required' };
    resolved[role] = id;
  }
  await chrome.storage.session.set({ [TAB_CONNECTION_KEY]: { ...resolved, connectedAt: Date.now() } });
  return { status: 'connected' };
}

async function getValidConnection() {
  const connection = (await chrome.storage.session.get(TAB_CONNECTION_KEY))[TAB_CONNECTION_KEY];
  if (!connection) return null;
  try {
    for (const role of Object.keys(ALLOWED_ORIGINS)) {
      const tab = await chrome.tabs.get(connection[role]);
      if (!tab.url || new URL(tab.url).origin !== ALLOWED_ORIGINS[role]) throw new Error('tab changed');
    }
    return connection;
  } catch {
    await chrome.storage.session.remove(TAB_CONNECTION_KEY);
    return null;
  }
}

const pendingCrmKey = (tabId) => `mission-number-crm:${tabId}`;
const pendingRahyarKey = (tabId) => `mission-number-rahyar:${tabId}`;

async function transferToOpenCrm(payload, sourceRahyarTabId) {
  if (!Number.isInteger(sourceRahyarTabId) || typeof payload?.handoffId !== 'string' || typeof payload?.missionKey !== 'string') return { status: 'rejected' };
  const connection = await getValidConnection();
  if (!connection || connection.rahyar !== sourceRahyarTabId) return { status: 'tabs-not-connected' };
  const crmTabId = connection.portal;
  const sourceKey = pendingRahyarKey(sourceRahyarTabId);
  const sourcePending = (await chrome.storage.session.get(sourceKey))[sourceKey];
  if (payload.retryPending === true && sourcePending) {
    await chrome.storage.session.remove([sourceKey, pendingCrmKey(sourcePending.crmTabId)]);
  }
  else if (sourcePending && Date.now() - sourcePending.createdAt < 24 * 60 * 60 * 1000) return {
    status: 'pending-number',
    handoffId: sourcePending.handoffId,
    missionMatches: Boolean(sourcePending.missionKey && sourcePending.missionKey === payload.missionKey),
  };
  if (sourcePending) await chrome.storage.session.remove([sourceKey, pendingCrmKey(sourcePending.crmTabId)]);
  const crmKey = pendingCrmKey(crmTabId);
  const crmPending = (await chrome.storage.session.get(crmKey))[crmKey];
  if (payload.retryPending === true && crmPending) {
    await chrome.storage.session.remove([crmKey, pendingRahyarKey(crmPending.sourceRahyarTabId)]);
  }
  else if (crmPending && Date.now() - crmPending.createdAt < 24 * 60 * 60 * 1000) return {
    status: 'pending-number',
    handoffId: crmPending.handoffId,
    missionMatches: Boolean(crmPending.missionKey && crmPending.missionKey === payload.missionKey),
  };
  if (crmPending) await chrome.storage.session.remove([crmKey, pendingRahyarKey(crmPending.sourceRahyarTabId)]);
  const form = await chrome.tabs.sendMessage(crmTabId, { type: 'RAHYAR_CHECK_MISSION_FORM' }).catch(() => null);
  if (!form?.formMatched) return { status: 'no-form' };
  // An explicit "did not save; transfer again" retry reuses the open CRM
  // form even when it still contains a generated number. Normal transfers
  // remain guarded so an existing request is never mistaken for a new one.
  if (form.hasRequestNumber && payload.retryPending !== true) return { status: 'existing-number' };
  const result = await chrome.tabs.sendMessage(crmTabId, { type: 'RAHYAR_FILL_MISSION_FORM', payload });
  if (result?.status === 'filled') {
    const handoff = { handoffId: payload.handoffId, missionKey: payload.missionKey, sourceRahyarTabId, crmTabId, createdAt: Date.now() };
    await chrome.storage.session.set({ [crmKey]: handoff, [sourceKey]: handoff });
  }
  return result;
}

async function captureMissionNumber(sourceRahyarTabId, handoffId) {
  if (!Number.isInteger(sourceRahyarTabId) || typeof handoffId !== 'string') return { status: 'rejected' };
  const connection = await getValidConnection();
  if (!connection || connection.rahyar !== sourceRahyarTabId) return { status: 'failed' };
  if (!handoffId) {
    const response = await chrome.tabs.sendMessage(connection.portal, { type: 'RAHYAR_READ_MISSION_NUMBER' }).catch(() => null);
    return response?.missionNumber ? { status: 'captured', missionNumber: response.missionNumber } : { status: 'not-ready' };
  }
  const sourceKey = pendingRahyarKey(sourceRahyarTabId);
  const pending = (await chrome.storage.session.get(sourceKey))[sourceKey];
  if (!pending || pending.handoffId !== handoffId || pending.crmTabId !== connection.portal) return { status: 'failed' };
  if (Date.now() - pending.createdAt >= 24 * 60 * 60 * 1000) {
    await chrome.storage.session.remove([sourceKey, pendingCrmKey(pending.crmTabId)]); return { status: 'failed' };
  }
  const response = await chrome.tabs.sendMessage(connection.portal, { type: 'RAHYAR_READ_MISSION_NUMBER' }).catch(() => null);
  if (!response?.missionNumber) return { status: response?.status === 'not-ready' ? 'not-ready' : 'failed' };
  await chrome.storage.session.remove([sourceKey, pendingCrmKey(connection.portal)]);
  return { status: 'captured', missionNumber: response.missionNumber };
}

async function completeMissionNumberHandoff(sourceRahyarTabId, handoffId) {
  if (!Number.isInteger(sourceRahyarTabId) || typeof handoffId !== 'string' || !handoffId) return { status: 'rejected' };
  const connection = await getValidConnection();
  if (!connection || connection.rahyar !== sourceRahyarTabId) return { status: 'failed' };
  const sourceKey = pendingRahyarKey(sourceRahyarTabId);
  const pending = (await chrome.storage.session.get(sourceKey))[sourceKey];
  if (!pending || pending.handoffId !== handoffId || pending.crmTabId !== connection.portal) return { status: 'failed' };
  await chrome.storage.session.remove([sourceKey, pendingCrmKey(pending.crmTabId)]);
  return { status: 'completed' };
}

chrome.tabs.onRemoved.addListener((tabId) => {
  void chrome.storage.session.get([TAB_CONNECTION_KEY, pendingCrmKey(tabId), pendingRahyarKey(tabId)]).then(async (items) => {
    const connection = items[TAB_CONNECTION_KEY];
    if (connection && Object.keys(ALLOWED_ORIGINS).some((role) => connection[role] === tabId)) await chrome.storage.session.remove(TAB_CONNECTION_KEY);
    const crmKey = pendingCrmKey(tabId); const rahyarKey = pendingRahyarKey(tabId);
    const crmPending = items[crmKey]; const rahyarPending = items[rahyarKey];
    await chrome.storage.session.remove([crmKey, rahyarKey]);
    if (crmPending) await chrome.storage.session.remove(pendingRahyarKey(crmPending.sourceRahyarTabId));
    if (rahyarPending) await chrome.storage.session.remove(pendingCrmKey(rahyarPending.crmTabId));
  });
});
