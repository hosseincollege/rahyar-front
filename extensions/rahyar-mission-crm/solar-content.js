const SOLAR_ORIGIN = 'https://solar.hiweb.ir';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (location.origin !== SOLAR_ORIGIN) return undefined;
  if (message?.type === 'RAHYAR_EXTENSION_PING' && message.role === 'solar') {
    readStatusDevices().then((devices) => sendResponse({
      ready: true,
      role: 'solar',
      authenticated: !isLoginScreen(),
      province: 'isfahan',
      deviceCount: devices?.length ?? 0,
    })).catch(() => sendResponse({ ready: false, role: 'solar', authenticated: !isLoginScreen(), province: 'isfahan' }));
    return true;
  }
  if (message?.type !== 'RAHYAR_SOLAR_READ_STATUS_LISTS') return undefined;

  readStatusDevices()
    .then((devices) => sendResponse({ ready: Array.isArray(devices), authenticated: !isLoginScreen(), province: 'isfahan', devices: devices ?? [] }))
    .catch(() => sendResponse({ ready: false, authenticated: !isLoginScreen(), province: 'isfahan', devices: [] }));
  return true;
});

function isLoginScreen() {
  return Boolean(document.querySelector('input[type="password"], #ctl00_BodyContent_LoginButton'));
}

async function readStatusDevices() {
  const tree = document.querySelector('.Tree');
  if (!tree || isLoginScreen()) return null;
  const esfahanLink = findTreeLink(tree, 'Esfahan');
  if (!esfahanLink) return null;
  const esfahanContents = await expandBranch(esfahanLink);
  if (!esfahanContents) return null;
  const rahcomLink = await waitForTreeLink(esfahanContents, 'Rahcom');
  if (!rahcomLink) return null;
  const rahcomContents = await expandBranch(rahcomLink);
  if (!rahcomContents) return null;

  const statusBranches = ['Down', 'Unreachable'];
  const branchLinks = await Promise.all(statusBranches.map(async (status) => ({
    status,
    link: await waitForTreeLink(rahcomContents, status),
  })));
  if (branchLinks.some(({ link }) => !link)) return null;

  // Orion loads nested groups only after they are expanded. Click the tree
  // toggle itself (not the link label) and wait for its content to render.
  for (const { link } of branchLinks) await expandBranch(link);
  await waitForCondition(() => branchLinks.some(({ link }) => {
    const contents = getBranchContents(link);
    return contents?.querySelector('a[href*="/Orion/NetPerfMon/NodeDetails.aspx"]');
  }), 1500);

  const result = [];
  const seen = new Set();
  for (const { status, link } of branchLinks) {
    const branchContents = getBranchContents(link);
    if (!branchContents || !isRendered(branchContents)) return null;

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

async function waitForTreeLink(container, name, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const link = findTreeLink(container, name);
    if (link) return link;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return findTreeLink(container, name);
}

async function waitForCondition(condition, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (condition()) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return Boolean(condition());
}

function getBranchContents(link) {
  const match = link?.getAttribute('onclick')?.match(/NodeTree\.Click\('([^']+)'/);
  return match ? document.getElementById(`${match[1]}-contents`) : null;
}

async function expandBranch(link, timeoutMs = 5000) {
  const contents = getBranchContents(link);
  if (!contents) return null;
  const toggle = link.querySelector('img.Toggle') ?? link.parentElement?.querySelector('img.Toggle');
  if (toggle && (/Button\.Expand\.gif/i.test(toggle.getAttribute('src') ?? '') || !isRendered(contents))) toggle.click();
  else if (!toggle && !isRendered(contents)) link.click();
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (isRendered(contents)) return contents;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return isRendered(contents) ? contents : null;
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
