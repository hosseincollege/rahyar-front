const selectedKey = 'missionEquipmentSelection';
const connectedKey = 'connectedRahyarTabs';
const origins = { rahyar: 'https://rahyar-erp.ir', solar: 'https://solar.hiweb.ir', portal: 'https://portal.hiweb.ir' };
let devices = [];
let activeStatus = 'Down';
let selectedIds = new Set();
let deviceReadError = '';

const text = (key, substitutions) => chrome.i18n.getMessage(key, substitutions) || key;
const byId = (id) => document.getElementById(id);

document.documentElement.lang = chrome.i18n.getUILanguage().split('-')[0] || 'fa';
document.documentElement.dir = ['ar', 'fa'].includes(document.documentElement.lang) ? 'rtl' : 'ltr';
document.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = text(node.dataset.i18n); });
document.querySelectorAll('[data-i18n-title]').forEach((node) => {
  node.title = text(node.dataset.i18nTitle);
  node.setAttribute('aria-label', node.title);
});
document.querySelectorAll('[data-i18n-aria-label]').forEach((node) => node.setAttribute('aria-label', text(node.dataset.i18nAriaLabel)));
byId('refresh').textContent = '↻';
byId('refreshTabs').addEventListener('click', () => void refreshTabs());
byId('downTab').addEventListener('click', () => setStatus('Down'));
byId('unreachableTab').addEventListener('click', () => setStatus('Unreachable'));
byId('refresh').addEventListener('click', () => void loadDevices());
byId('stageSelection').addEventListener('click', () => void stageSelection());
byId('clearSelection').addEventListener('click', () => void clearSelection());

void (async () => { await refreshTabs(); await loadSelection(); renderDevices(); })();

async function refreshTabs() {
  const tabs = await chrome.tabs.query({ url: Object.values(origins).map((origin) => `${origin}/*`) });
  const roles = Object.keys(origins);
  const selection = {};
  for (const role of roles) {
    const origin = new URL(origins[role]).origin;
    const candidates = tabs.filter((tab) => Number.isInteger(tab.id) && safeOrigin(tab.url) === origin)
      .sort((a, b) => (Number(b.lastAccessed) || 0) - (Number(a.lastAccessed) || 0));
    if (!candidates.length) {
      setConnectionMessage(text('tabsNotConnected'), true);
      return;
    }
    selection[role] = candidates[0].id;
  }
  if (new Set(Object.values(selection)).size !== roles.length) {
    setConnectionMessage(text('invalidTabs'), true);
    return;
  }
  setConnectionMessage('…');
  try {
    const result = await chrome.runtime.sendMessage({ type: 'RAHYAR_CONNECT_TABS', tabs: selection });
    if (result?.status === 'connected') {
      const saved = (await chrome.storage.session.get(selectedKey))[selectedKey];
      if (saved?.solarTabId !== selection.solar) {
        selectedIds.clear();
        await chrome.storage.session.remove(selectedKey);
        renderSelectionCount();
      }
      setConnectionMessage(text('tabsConnected'));
      await loadDevices();
    } else if (result?.status === 'solar-login-required') setConnectionMessage(text('solarLoginRequired'), true);
    else if (result?.status === 'reload-required') setConnectionMessage(text('tabsNeedReload'), true);
    else setConnectionMessage(text('invalidTabs'), true);
  } catch { setConnectionMessage(text('tabsNeedReload'), true); }
}

function safeOrigin(url) { try { return new URL(url).origin; } catch { return ''; } }

async function getConnectedTabs() {
  const connected = (await chrome.storage.session.get(connectedKey))[connectedKey];
  if (!connected) return null;
  try {
    const tabs = await Promise.all(Object.keys(origins).map((role) => chrome.tabs.get(connected[role])));
    return Object.keys(origins).every((role, index) => tabs[index].url?.startsWith(`${origins[role]}/`)) ? connected : null;
  } catch { return null; }
}

function setStatus(status) {
  activeStatus = status;
  byId('downTab').classList.toggle('active', status === 'Down');
  byId('unreachableTab').classList.toggle('active', status === 'Unreachable');
  byId('downTab').setAttribute('aria-pressed', String(status === 'Down'));
  byId('unreachableTab').setAttribute('aria-pressed', String(status === 'Unreachable'));
  renderDevices();
}

async function loadSelection() {
  const saved = await chrome.storage.session.get(selectedKey);
  const selection = saved[selectedKey];
  const connected = (await chrome.storage.session.get(connectedKey))[connectedKey];
  const sameSolarTab = Number.isInteger(connected?.solar) && selection?.solarTabId === connected.solar;
  const chosen = sameSolarTab && Array.isArray(selection?.devices) ? selection.devices : [];
  selectedIds = new Set(chosen.filter((device) => device && typeof device.nodeId === 'string').map((device) => device.nodeId));
  renderSelectionCount();
}

async function loadDevices() {
  setMessage('');
  const connected = await getConnectedTabs();
  if (!connected) {
    devices = [];
    deviceReadError = '';
    renderDevices();
    return;
  }
  try {
    const response = await chrome.tabs.sendMessage(connected.solar, { type: 'RAHYAR_SOLAR_READ_STATUS_LISTS' });
    if (response?.authenticated === false) {
      devices = [];
      deviceReadError = text('solarLoginRequired');
      renderDevices();
      setMessage(deviceReadError, true);
      return;
    }
    if (!Array.isArray(response?.devices)) throw new Error('solar content script is unavailable');
    devices = response.devices.filter((device) => device && typeof device.nodeId === 'string'
      && typeof device.name === 'string' && (device.status === 'Down' || device.status === 'Unreachable'))
      .map((device) => ({
        nodeId: device.nodeId.slice(0, 40),
        name: device.name.slice(0, 300),
        displayId: typeof device.displayId === 'string' ? device.displayId.slice(0, 80) : '',
        ip: typeof device.ip === 'string' ? device.ip.slice(0, 80) : '',
        status: device.status,
      }));
    deviceReadError = response.ready === false ? text('solarReloadNeeded') : '';
  } catch {
    devices = [];
    deviceReadError = text('solarReloadNeeded');
  }
  renderDevices();
  setMessage(deviceReadError, Boolean(deviceReadError));
}

function renderDevices() {
  const list = byId('deviceList');
  list.replaceChildren();
  const filtered = devices.filter((device) => device.status === activeStatus);
  const tabs = { Down: byId('downTab'), Unreachable: byId('unreachableTab') };
  tabs.Down.textContent = `${text('down')} (${devices.filter((x) => x.status === 'Down').length})`;
  tabs.Unreachable.textContent = `${text('unreachable')} (${devices.filter((x) => x.status === 'Unreachable').length})`;
  if (deviceReadError) return;
  if (!filtered.length) {
    const empty = document.createElement('p'); empty.className = 'muted empty'; empty.textContent = text('noDevices'); list.append(empty); return;
  }
  for (const device of filtered) {
    const label = document.createElement('label'); label.className = 'device';
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = selectedIds.has(device.nodeId);
    checkbox.addEventListener('change', () => { if (checkbox.checked) selectedIds.add(device.nodeId); else selectedIds.delete(device.nodeId); renderSelectionCount(); });
    const copy = document.createElement('span'); copy.className = 'device-copy';
    const name = document.createElement('span'); name.className = 'device-name'; name.textContent = device.name || text('unnamedDevice');
    const meta = document.createElement('span'); meta.className = 'device-meta';
    meta.textContent = [device.ip, `${text('solarNodeId')}: ${device.nodeId}`, device.displayId ? `${text('displayId')}: ${device.displayId}` : ''].filter(Boolean).join(' · ');
    copy.append(name, meta); label.append(checkbox, copy); list.append(label);
  }
}

async function stageSelection() {
  const connected = await getConnectedTabs();
  if (!connected) { setMessage(text('tabsNotConnected'), true); return; }
  const chosen = devices.filter((device) => selectedIds.has(device.nodeId));
  await chrome.storage.session.set({ [selectedKey]: { solarTabId: connected.solar, devices: chosen } });
  renderSelectionCount(); setMessage(text('stagedLocally', [String(chosen.length)]));
}

async function clearSelection() { selectedIds.clear(); await chrome.storage.session.remove(selectedKey); renderDevices(); renderSelectionCount(); setMessage(''); }
function renderSelectionCount() { byId('selectionCount').textContent = text('selectedCount', [String(selectedIds.size)]); }
function setMessage(message, error = false) { const target = byId('message'); target.textContent = message; target.hidden = !message; target.classList.toggle('error', error); }
function setConnectionMessage(message, error = false) { const target = byId('connectionStatus'); target.textContent = message; target.hidden = !message; target.classList.toggle('error', error); }
