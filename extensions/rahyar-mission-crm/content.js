const RAHYAR_ORIGIN = 'https://rahyar-erp.ir';
const PAGE_BRIDGE = 'rahyar-mission-crm-extension';

if (location.origin === RAHYAR_ORIGIN) {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== 'RAHYAR_EXTENSION_PING' || message.role !== 'rahyar') return undefined;
    sendResponse({ ready: true, role: 'rahyar' });
    return undefined;
  });
  window.addEventListener('message', (event) => {
    const message = event.data;
    if (event.source !== window || event.origin !== RAHYAR_ORIGIN || message?.source !== PAGE_BRIDGE) return;
    if (message.type !== 'TRANSFER_MISSION' && message.type !== 'CAPTURE_MISSION_NUMBER' && message.type !== 'COMPLETE_MISSION_NUMBER_HANDOFF' && message.type !== 'GET_SOLAR_STATUS_LISTS') return;
    const capture = message.type === 'CAPTURE_MISSION_NUMBER';
    const complete = message.type === 'COMPLETE_MISSION_NUMBER_HANDOFF';
    const readSolar = message.type === 'GET_SOLAR_STATUS_LISTS';
    chrome.runtime.sendMessage(readSolar
      ? { type: 'RAHYAR_GET_SOLAR_STATUS_LISTS' }
      : capture
      ? { type: 'RAHYAR_CAPTURE_MISSION_NUMBER', handoffId: message.handoffId }
      : complete
        ? { type: 'RAHYAR_COMPLETE_MISSION_NUMBER_HANDOFF', handoffId: message.handoffId }
        : { type: 'RAHYAR_MISSION_TRANSFER', payload: message.payload })
      .then((result) => window.postMessage({
        source: PAGE_BRIDGE,
        type: readSolar ? 'SOLAR_STATUS_LISTS_RESULT' : capture ? 'CAPTURE_NUMBER_RESULT' : complete ? 'COMPLETE_HANDOFF_RESULT' : 'TRANSFER_RESULT',
        requestId: message.requestId,
        result,
      }, RAHYAR_ORIGIN))
      .catch(() => window.postMessage({
        source: PAGE_BRIDGE,
        type: readSolar ? 'SOLAR_STATUS_LISTS_RESULT' : capture ? 'CAPTURE_NUMBER_RESULT' : complete ? 'COMPLETE_HANDOFF_RESULT' : 'TRANSFER_RESULT',
        requestId: message.requestId,
        result: { status: 'failed' },
      }, RAHYAR_ORIGIN));
  });
}

if (location.origin === 'https://portal.hiweb.ir') {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'RAHYAR_EXTENSION_PING' && message.role === 'portal') {
      sendResponse({ ready: true, role: 'portal', formMatched: Boolean(findMissionFormDocument(document)) });
      return undefined;
    }
    if (message?.type === 'RAHYAR_CHECK_MISSION_FORM') {
      const formDocument = findMissionFormDocument(document);
      const numberInput = formDocument?.getElementById('new_number_i');
      sendResponse({ formMatched: Boolean(formDocument), hasRequestNumber: Boolean(numberInput?.value?.trim()) });
      return undefined;
    }
    if (message?.type === 'RAHYAR_READ_MISSION_NUMBER') {
      const formDocument = findMissionFormDocument(document);
      const numberInput = formDocument?.getElementById('new_number_i');
      const missionNumber = normalizeDigits(String(numberInput?.value ?? '')).trim();
      sendResponse(missionNumber ? { status: 'captured', missionNumber } : { status: 'not-ready' });
      return undefined;
    }
    if (message?.type !== 'RAHYAR_FILL_MISSION_FORM') return undefined;
    void fillMissionForm(message.payload).then(sendResponse).catch(() => sendResponse({ status: 'failed' }));
    return true;
  });
}

async function fillMissionForm(payload) {
  const formDocument = findMissionFormDocument(document);
  if (!formDocument) return { status: 'no-form' };

  const filledFields = [];
  const unchangedFields = [];
  const skippedFields = [];
  const missingDataFields = [];
  const manualFields = [];

  const requestType = 'ماموریت';
  const missionField = 'برون شهری عملیاتی';
  if (!(await waitForSelectOption(formDocument, 'new_requesttype_i', requestType))) {
    skippedFields.push('requestType');
    return { formMatched: true, status: 'failed', filledFields, unchangedFields, skippedFields, missingDataFields, manualFields };
  }
  if (!setExactSelect(formDocument, 'new_requesttype_i', requestType, 'requestType', filledFields, unchangedFields, skippedFields, true)) {
    return { formMatched: true, status: 'failed', filledFields, unchangedFields, skippedFields, missingDataFields, manualFields };
  }

  // CRM refreshes mission-specific choices after the request type changes.
  if (!(await waitForSelectOption(formDocument, 'new_missionfield_i', missionField, 8000))) {
    skippedFields.push('missionField');
    return { formMatched: true, status: 'failed', filledFields, unchangedFields, skippedFields, missingDataFields, manualFields };
  }
  if (!setExactSelect(formDocument, 'new_missionfield_i', missionField, 'missionField', filledFields, unchangedFields, skippedFields, true)) {
    return { formMatched: true, status: 'failed', filledFields, unchangedFields, skippedFields, missingDataFields, manualFields };
  }
  // The portal refreshes mission-specific controls asynchronously after both
  // routing selects change. A fixed delay can leave lookup fields hidden.
  if (!(await waitForLookupReady(formDocument, 'new_user', 10000))) {
    skippedFields.push('user');
    return { formMatched: true, status: 'failed', filledFields, unchangedFields, skippedFields, missingDataFields, manualFields };
  }

  // Resolve CRM lookups through the portal's own inline lookup so the form
  // receives entity references, rather than uncommitted text in *_ledit.
  const lookupFields = [
    ['originProvince', 'new_state2', payload.originProvince],
    ['originCity', 'new_city', payload.originCity],
    ['destinationProvince', 'new_destinationstate', payload.destinationProvince],
    ['destinationCity', 'new_destinationcity', payload.destinationCity],
    ['manager', 'new_head', payload.manager],
    ['user', 'new_user', payload.user],
    ['supervisor', 'new_provincesupervisor', payload.supervisor],
    ['operationsExpert', 'new_operationexpert', payload.operationsExpert],
  ];
  for (const [field, id, value] of lookupFields) {
    if (!String(value ?? '').trim()) {
      missingDataFields.push(field);
      continue;
    }
    // Hidden lookups can exist in the DOM before the form refresh reveals them.
    // Wait for each actual control before opening/searching its inline editor.
    if (!(await waitForLookupReady(formDocument, id, 6000))) {
      skippedFields.push(field);
      continue;
    }
    const result = await setLookupField(formDocument, id, value);
    if (result === 'filled') filledFields.push(field);
    else if (result === 'unchanged') unchangedFields.push(field);
    else skippedFields.push(field);
  }
  for (const [field, value] of [['companions', payload.companions], ['nodes', payload.nodes]]) {
    if (String(value ?? '').trim()) manualFields.push(field);
    else missingDataFields.push(field);
  }

  const sourceFields = {
    description: payload.description, startDate: payload.startDate, startTime: payload.startTime,
    endDate: payload.endDate, endTime: payload.endTime, jobDescription: payload.jobDescription,
    distance: payload.distance, travelCost: payload.travelCost, radius: payload.distance,
    perDiem: payload.perDiem, fourGTransfer: payload.fourGTransfer,
    transportCost: payload.transportCost, accommodationCost: payload.accommodationCost,
    vehicle: payload.vehicle,
  };
  for (const [field, value] of Object.entries(sourceFields)) {
    if (!String(value ?? '').trim()) missingDataFields.push(field);
  }

  setTextField(formDocument, 'new_description_i', payload.description, 'description', filledFields, unchangedFields, skippedFields, true);
  setJalaliDate(formDocument, 'new_startmission_iDateInput_Persian', payload.startDate, 'startDate', filledFields, unchangedFields, skippedFields, true);
  setJalaliDate(formDocument, 'new_endmission_iDateInput_Persian', payload.endDate, 'endDate', filledFields, unchangedFields, skippedFields, true);
  await waitForTimeInputs(formDocument);
  setTimeField(formDocument, 'new_startmission_iTimeInput', payload.startTime, 'startTime', filledFields, unchangedFields, skippedFields);
  setTimeField(formDocument, 'new_endmission_iTimeInput', payload.endTime, 'endTime', filledFields, unchangedFields, skippedFields);
  setExactSelect(formDocument, 'new_jobdescription_i', payload.jobDescription, 'jobDescription', filledFields, unchangedFields, skippedFields, true);
  setNumericField(formDocument, 'new_approximatedistanceset_i', payload.distance, 'distance', filledFields, unchangedFields, skippedFields, true);
  setExactNumericSelect(formDocument, 'new_travelcosts_i', payload.travelCost, 'travelCost', filledFields, unchangedFields, skippedFields);
  setRadiusSelect(formDocument, 'new_missionradius_i', payload.distance, filledFields, unchangedFields, skippedFields);
  setExactNumericSelect(formDocument, 'new_missionbenefit_i', payload.perDiem, 'perDiem', filledFields, unchangedFields, skippedFields);
  setNumericField(formDocument, 'new_transitioncostsforinstallation4g_i', payload.fourGTransfer, 'fourGTransfer', filledFields, unchangedFields, skippedFields, true);
  setNumericField(formDocument, 'new_approximatecostoftransportation_i', payload.transportCost, 'transportCost', filledFields, unchangedFields, skippedFields, true);
  setNumericField(formDocument, 'new_accommodationcost_i', payload.accommodationCost, 'accommodationCost', filledFields, unchangedFields, skippedFields, true);
  setExactSelect(formDocument, 'new_vehiclecostsrial_i', payload.vehicle, 'vehicle', filledFields, unchangedFields, skippedFields, true);

  if (!filledFields.length && !unchangedFields.length) {
    return { formMatched: true, status: 'no-fields', filledFields, unchangedFields, skippedFields, missingDataFields, manualFields };
  }
  // A partial transfer must never be reported as complete. Missing source
  // values and CRM controls that did not accept a value remain visible to the
  // user so they can correct the mission before saving the CRM form.
  const missingTransferData = missingDataFields.filter((field) => !['companions', 'nodes'].includes(field));
  const status = skippedFields.length || missingTransferData.length ? 'failed' : 'filled';
  return { formMatched: true, status, filledFields, unchangedFields, skippedFields, missingDataFields, manualFields };
}

async function waitForLookupReady(doc, id, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const control = doc.getElementById(id);
    const input = doc.getElementById(`${id}_ledit`);
    const selected = doc.getElementById(`${id}_lookupValue`);
    const visible = Boolean(control?.getClientRects().length)
      && doc.defaultView?.getComputedStyle(control).visibility !== 'hidden';
    if (visible && selected && input && !input.disabled) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

async function waitForTimeInputs(doc, timeoutMs = 2000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    const start = doc.getElementById('new_startmission_iTimeInput');
    const end = doc.getElementById('new_endmission_iTimeInput');
    if (start && end && !start.disabled && !end.disabled) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

function setTimeField(doc, id, rawValue, key, filled, unchanged, skipped) {
  const value = normalizeDigits(String(rawValue ?? '')).trim().replace(/\s+/g, ' ').toUpperCase();
  if (!value) return;
  const input = doc.getElementById(id);
  if (!input || input.tagName !== 'INPUT' || input.disabled) {
    skipped.push(key);
    return;
  }
  const currentValue = normalizeDigits(input.value).trim().replace(/\s+/g, ' ').toUpperCase();
  if (currentValue === value) {
    unchanged.push(key);
    return;
  }
  // CRM initializes both mission times to its own default. The selected Rahyar
  // mission's explicit start/end times are authoritative for this transfer.
  input.value = value;
  dispatchValueEvents(input);
  filled.push(key);
}

function setNumericField(doc, id, rawValue, key, filled, unchanged, skipped, replaceExisting = false) {
  const raw = normalizeDigits(String(rawValue ?? '')).trim();
  if (!raw) return;
  const value = raw.replace(/[\s,٬،]/g, '');
  if (!/^-?\d+(?:\.\d+)?$/.test(value)) {
    skipped.push(key);
    return;
  }
  setTextField(doc, id, value, key, filled, unchanged, skipped, replaceExisting);
}

function setExactNumericSelect(doc, id, rawValue, key, filled, unchanged, skipped) {
  const raw = normalizeDigits(String(rawValue ?? '')).trim();
  if (!raw) return;
  const target = raw.replace(/[^\d.-]/g, '');
  const select = doc.getElementById(id);
  if (!select || select.tagName !== 'SELECT' || select.disabled || !target) {
    skipped.push(key);
    return;
  }
  const option = [...select.options].find((candidate) => normalizeDigits(candidate.textContent ?? '').replace(/[^\d.-]/g, '') === target);
  if (!option) {
    skipped.push(key);
    return;
  }
  if (select.value === option.value) {
    unchanged.push(key);
    return;
  }
  select.value = option.value;
  dispatchValueEvents(select);
  filled.push(key);
}

async function setLookupField(doc, id, rawValue, timeoutMs = 5000) {
  const wanted = String(rawValue ?? '').trim();
  const control = doc.getElementById(id);
  const selected = doc.getElementById(`${id}_lookupValue`);
  const input = doc.getElementById(`${id}_ledit`);
  if (!wanted || !control || !selected || !input || input.disabled) return 'skipped';
  const wantedKey = normalizeText(wanted);
  const current = normalizeText(selected.title || selected.textContent || '');
  if (current === wantedKey) return 'unchanged';
  const View = doc.defaultView;

  // CRM renders the inline editor on demand. Avoid toggling it if it is already open.
  if (!input.getClientRects().length || input.readOnly) {
    control.click();
    const editDeadline = Date.now() + 1500;
    while (Date.now() < editDeadline && (!input.getClientRects().length || input.readOnly)) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  if (!input.getClientRects().length || input.readOnly) return 'skipped';
  input.focus();
  input.value = wanted;
  input.dispatchEvent(new View.Event('input', { bubbles: true, composed: true }));
  input.dispatchEvent(new View.Event('change', { bubbles: true, composed: true }));
  // The portal's legacy lookup explicitly waits for Enter before it searches.
  // Send the typed-character event first, then the complete Enter sequence.
  input.dispatchEvent(new View.KeyboardEvent('keyup', {
    key: wanted.slice(-1), bubbles: true, cancelable: true,
    keyCode: wanted.charCodeAt(wanted.length - 1), which: wanted.charCodeAt(wanted.length - 1),
  }));
  for (const type of ['keydown', 'keypress', 'keyup']) {
    input.dispatchEvent(new View.KeyboardEvent(type, {
      key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true,
    }));
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const matches = findExactLookupMatches(doc, wantedKey, View);
    if (matches.length === 1) {
      matches[0].click();
      const resolveDeadline = Date.now() + 1000;
      while (Date.now() < resolveDeadline) {
        const value = doc.getElementById(`${id}_lookupValue`);
        if (normalizeText(value?.title || value?.textContent || '') === wantedKey
          && !input.getClientRects().length) return 'filled';
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      return 'skipped';
    }
    if (matches.length > 1) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  // Don't leave raw, unresolved text in a lookup control.
  input.dispatchEvent(new View.KeyboardEvent('keydown', {
    key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true,
  }));
  input.value = '';
  input.blur();
  return 'skipped';
}

function findExactLookupMatches(doc, wantedKey, View) {
  const documents = [doc];
  try {
    const parentDocument = doc.defaultView?.frameElement?.ownerDocument;
    if (parentDocument && parentDocument !== doc) documents.push(parentDocument);
  } catch {
    // CRM may host the form in a cross-origin frame; stay within the form document.
  }

  const matches = new Set();
  for (const current of documents) {
    const currentView = current.defaultView ?? View;
    const menus = [...current.querySelectorAll(
      '#InlineLookupmenu, #InlineLookupMenu, [role="listbox"], [role="menu"], [class*="AutoComplete"], [class*="autocomplete"], [class*="Lookupmenu"], [class*="LookupMenu"]',
    )].filter((element) => element.getClientRects().length && currentView.getComputedStyle(element).visibility !== 'hidden');
    const candidates = new Set();
    for (const menu of menus) {
      for (const item of menu.querySelectorAll(
        '[role="option"], .ms-crm-Lookup-Item, .ms-crm-LookupItem, .ms-crm-ILR-MenuItem, li, [class*="MenuItem"], [class*="menuItem"]',
      )) candidates.add(item);
    }
    for (const item of candidates) {
      const style = currentView.getComputedStyle(item);
      if (style.display === 'none' || style.visibility === 'hidden' || !item.getClientRects().length) continue;
      const name = item.querySelector(
        '.ms-crm-LookupItem-Name, .ms-crm-ILR-MenuItem-Title, [role="option"], [class*="LookupItem-Name"], [class*="MenuItem-Title"]',
      )?.textContent ?? item.textContent ?? '';
      if (normalizeText(name) === wantedKey) matches.add(item);
    }
  }
  const exactMatches = [...matches];
  // Legacy CRM menus often nest their clickable result inside an <li>. Keep
  // the deepest exact match so one result is not mistaken for two choices.
  return exactMatches.filter((item) => !exactMatches.some((other) => other !== item && item.contains(other)));
}

function setRadiusSelect(doc, id, rawDistance, filled, unchanged, skipped) {
  const raw = normalizeDigits(String(rawDistance ?? '')).trim();
  if (!raw) {
    skipped.push('radius');
    return;
  }
  const distance = Number(raw.replace(/[^\d.-]/g, ''));
  const radius = distance / 2;
  const select = doc.getElementById(id);
  if (!select || select.tagName !== 'SELECT' || select.disabled || !Number.isFinite(distance) || distance < 0) {
    skipped.push('radius');
    return;
  }
  const options = [...select.options].map((candidate) => {
    const label = normalizeDigits(candidate.textContent ?? '').replace(/,/g, '').trim();
    const range = label.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
    if (range) return { candidate, lower: Number(range[1]), upper: Number(range[2]), open: false };
    const upper = label.match(/(\d+(?:\.\d+)?)\s*>/);
    if (upper) return { candidate, lower: Number(upper[1]), upper: Number.POSITIVE_INFINITY, open: true };
    const exact = Number(label);
    return Number.isFinite(exact) ? { candidate, lower: exact, upper: exact, open: false, exact: true } : null;
  });
  // CRM ranges are 0–45, 45–100, 100–200 and above 200. Shared boundaries
  // belong to the range that starts at that value; exactly 200 stays in 100–200.
  const ranges = options.filter(Boolean);
  const option = ranges.find((range) => !range.exact && radius >= range.lower && radius < range.upper)?.candidate
    ?? ranges.find((range) => !range.open && !range.exact && radius === range.upper)?.candidate
    ?? ranges.find((range) => range.exact && radius === range.lower)?.candidate;
  if (!option) {
    skipped.push('radius');
    return;
  }
  if (select.value === option.value) {
    unchanged.push('radius');
    return;
  }
  select.value = option.value;
  dispatchValueEvents(select);
  filled.push('radius');
}

function findMissionFormDocument(root) {
  const documents = [root];
  for (let index = 0; index < documents.length; index += 1) {
    const current = documents[index];
    const required = ['new_description_i', 'new_startmission_iDateInput_Persian', 'new_endmission_iDateInput_Persian'];
    if (required.every((id) => current.getElementById(id))) return current;
    for (const frame of current.querySelectorAll('iframe')) {
      try {
        if (frame.contentDocument && !documents.includes(frame.contentDocument)) documents.push(frame.contentDocument);
      } catch {
        // Only same-origin CRM frames are readable with the narrow portal host permission.
      }
    }
  }
  return null;
}

function setTextField(doc, id, rawValue, key, filled, unchanged, skipped, replaceExisting = false) {
  const value = normalizeDigits(String(rawValue ?? '')).trim();
  if (!value) return;
  const input = doc.getElementById(id);
  if (!input || !['TEXTAREA', 'INPUT'].includes(input.tagName) || input.disabled) {
    skipped.push(key);
    return;
  }
  if (input.value.trim()) {
    if (input.value.trim() === value) unchanged.push(key);
    else if (replaceExisting) {
      input.value = value;
      dispatchValueEvents(input);
      filled.push(key);
    } else skipped.push(key);
    return;
  }
  input.value = value;
  dispatchValueEvents(input);
  filled.push(key);
}

function setJalaliDate(doc, id, rawValue, key, filled, unchanged, skipped, replaceExisting = false) {
  const value = normalizeDigits(String(rawValue ?? '')).trim().replace(/-/g, '/');
  if (!value) return;
  const input = doc.getElementById(id);
  if (!input || input.tagName !== 'INPUT' || input.disabled) {
    skipped.push(key);
    return;
  }
  if (input.value.trim()) {
    if (normalizeDigits(input.value.trim()).replace(/-/g, '/') === value) unchanged.push(key);
    else if (replaceExisting) {
      input.value = value;
      dispatchValueEvents(input);
      filled.push(key);
    } else skipped.push(key);
    return;
  }
  input.value = value;
  dispatchValueEvents(input);
  filled.push(key);
}

async function waitForSelectOption(doc, id, rawValue, timeoutMs = 8000) {
  const target = normalizeText(String(rawValue ?? '').trim());
  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    const select = doc.getElementById(id);
    if (select?.tagName === 'SELECT' && !select.disabled
      && [...select.options].some((option) => normalizeText(option.textContent ?? '') === target)) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

function setExactSelect(doc, id, rawValue, key, filled, unchanged, skipped, replaceExisting = false) {
  const value = String(rawValue ?? '').trim();
  if (!value) return false;
  const select = doc.getElementById(id);
  if (!select || select.tagName !== 'SELECT' || select.disabled) {
    skipped.push(key);
    return false;
  }
  const target = normalizeText(value);
  const option = [...select.options].find((candidate) => normalizeText(candidate.textContent ?? '') === target);
  if (!option) {
    skipped.push(key);
    return false;
  }
  if (select.value === option.value) {
    unchanged.push(key);
    return true;
  }
  if (select.value && !replaceExisting) {
    skipped.push(key);
    return false;
  }
  select.value = option.value;
  dispatchValueEvents(select);
  filled.push(key);
  return true;
}

function normalizeDigits(value) {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}

function normalizeText(value) {
  return normalizeDigits(value).normalize('NFKC')
    .replace(/[\u064a\u0649]/g, '\u06cc').replace(/\u0643/g, '\u06a9')
    .replace(/[\s\u200c\u200f]/g, '').toLocaleLowerCase();
}

function dispatchValueEvents(element) {
  const EventType = element.ownerDocument.defaultView?.Event ?? Event;
  element.dispatchEvent(new EventType('input', { bubbles: true }));
  element.dispatchEvent(new EventType('change', { bubbles: true }));
  element.dispatchEvent(new EventType('blur', { bubbles: true }));
}
