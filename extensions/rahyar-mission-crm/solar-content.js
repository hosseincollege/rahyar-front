const SOLAR_ORIGIN = 'https://solar.hiweb.ir';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (location.origin !== SOLAR_ORIGIN) return undefined;
  if (message?.type === 'RAHYAR_EXTENSION_PING' && message.role === 'solar') {
    readStatusDevices().then((devices) => sendResponse({
      ready: true,
      role: 'solar',
      authenticated: !isLoginScreen(),
      deviceCount: devices.length,
    }));
    return true;
  }
  if (message?.type !== 'RAHYAR_SOLAR_READ_STATUS_LISTS') return undefined;

  readStatusDevices().then((devices) => sendResponse({ authenticated: !isLoginScreen(), devices }));
  return true;
});

function isLoginScreen() {
  return Boolean(document.querySelector('input[type="password"], #ctl00_BodyContent_LoginButton'));
}

async function readStatusDevices() {
  const tree = document.querySelector('.Tree');
  const esfahanLink = findTreeLink(tree, 'Esfahan');
  const esfahanContents = getBranchContents(esfahanLink);
  const rahcomLink = findTreeLink(esfahanContents, 'Rahcom');
  const rahcomContents = getBranchContents(rahcomLink);
  if (!rahcomContents) return [];

  const statusBranches = ['Down', 'Unreachable'];
  const branchLinks = statusBranches
    .map((status) => ({ status, link: findTreeLink(rahcomContents, status) }))
    .filter(({ link }) => link);

  // SolarWinds loads a branch's devices only when that branch is expanded.
  for (const { link } of branchLinks) {
    const toggle = link.querySelector('img.Toggle');
    if (toggle && /Button\.Expand\.gif/i.test(toggle.getAttribute('src') ?? '')) link.click();
  }
  if (branchLinks.length) await new Promise((resolve) => setTimeout(resolve, 900));

  const result = [];
  const seen = new Set();
  for (const { status, link } of branchLinks) {
    const branchContents = getBranchContents(link);
    if (!branchContents || !isRendered(branchContents)) continue;

    for (const anchor of branchContents.querySelectorAll('a[href*="/Orion/NetPerfMon/NodeDetails.aspx"]')) {
      if (!isRendered(anchor)) continue;
      const iconPath = anchor.querySelector('img.StatusIcon, img[src*="/StatusIcons/"]')?.getAttribute('src') ?? '';
      if (!new RegExp(`small-${status.toLowerCase()}\\.gif`, 'i').test(iconPath)) continue;

      const url = new URL(anchor.getAttribute('href'), SOLAR_ORIGIN);
      const nodeRef = url.searchParams.get('NetObject') ?? '';
      const match = nodeRef.match(/^N:(\d+)$/i);
      if (!match || seen.has(nodeRef)) continue;
      seen.add(nodeRef);

      const parsed = parseDeviceLabel(anchor.textContent ?? '');
      result.push({
        nodeId: match[1],
        displayId: parsed.displayId,
        name: parsed.name,
        ip: parsed.ip,
        status,
      });
    }
  }

  return result;
}

function findTreeLink(container, name) {
  if (!container) return null;
  return [...container.querySelectorAll('a[href="#"]')]
    .find((anchor) => anchor.textContent.trim() === name) ?? null;
}

function getBranchContents(link) {
  const match = link?.getAttribute('onclick')?.match(/NodeTree\.Click\('([^']+)'/);
  return match ? document.getElementById(`${match[1]}-contents`) : null;
}

function isRendered(element) {
  if (!element.getClientRects().length) return false;
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  return style?.display !== 'none' && style?.visibility !== 'hidden';
}

function parseDeviceLabel(value) {
  const text = value.trim().replace(/\s+/g, ' ');
  const match = text.match(/^(.*?)\s*\(([^()]*)\)\s*\(([^()]*)\)\s*\(([^()]*)\)\s*$/);
  if (!match) return { name: text, displayId: '', ip: '' };

  return {
    name: match[2].trim(),
    displayId: match[3].trim(),
    ip: match[4].trim(),
  };
}
