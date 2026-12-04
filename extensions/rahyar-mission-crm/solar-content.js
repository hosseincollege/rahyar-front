const SOLAR_ORIGIN = 'https://solar.hiweb.ir';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (location.origin !== SOLAR_ORIGIN) return undefined;
  if (message?.type === 'RAHYAR_EXTENSION_PING' && message.role === 'solar') {
    sendResponse({ ready: true, role: 'solar', deviceCount: readStatusDevices().length });
    return undefined;
  }
  if (message?.type !== 'RAHYAR_SOLAR_READ_STATUS_LISTS') return undefined;
  sendResponse({ devices: readStatusDevices() });
  return undefined;
});

function readStatusDevices() {
  const result = [];
  const seen = new Set();

  for (const anchor of document.querySelectorAll('a[href*="/Orion/NetPerfMon/NodeDetails.aspx"]')) {
    if (!isRendered(anchor)) continue;

    const iconPath = anchor.querySelector('img.StatusIcon')?.getAttribute('src') ?? '';
    const status = /small-unreachable\.gif/i.test(iconPath)
      ? 'Unreachable'
      : /small-down\.gif/i.test(iconPath) ? 'Down' : '';
    if (!status) continue;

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

  return result;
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
