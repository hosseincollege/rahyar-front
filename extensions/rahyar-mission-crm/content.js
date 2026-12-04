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
    if (message.type !== 'TRANSFER_MISSION' && message.type !== 'CAPTURE_MISSION_NUMBER' && message.type !== 'COMPLETE_MISSION_NUMBER_HANDOFF') return;
    const capture = message.type === 'CAPTURE_MISSION_NUMBER';
    const complete = message.type === 'COMPLETE_MISSION_NUMBER_HANDOFF';
    chrome.runtime.sendMessage(capture
      ? { type: 'RAHYAR_CAPTURE_MISSION_NUMBER', handoffId: message.handoffId }
      : complete
        ? { type: 'RAHYAR_COMPLETE_MISSION_NUMBER_HANDOFF', handoffId: message.handoffId }
        : { type: 'RAHYAR_MISSION_TRANSFER', payload: message.payload })
      .then((result) => window.postMessage({
        source: PAGE_BRIDGE,
        type: capture ? 'CAPTURE_NUMBER_RESULT' : complete ? 'COMPLETE_HANDOFF_RESULT' : 'TRANSFER_RESULT',
        requestId: message.requestId,
        result,
      }, RAHYAR_ORIGIN))
      .catch(() => window.postMessage({
        source: PAGE_BRIDGE,
        type: capture ? 'CAPTURE_NUMBER_RESULT' : complete ? 'COMPLETE_HANDOFF_RESULT' : 'TRANSFER_RESULT',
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
  const manualFields = [];

  for (const [field, value] of [
    ['manager', payload.manager],
    ['user', payload.user],
    ['originProvince', payload.originProvince],
    ['originCity', payload.originCity],
    ['destinationProvince', payload.destinationProvince],
    ['destinationCity', payload.destinationCity],
    ['supervisor', payload.supervisor],
    ['operationsExpert', payload.operationsExpert],
    ['companions', payload.companions],
    ['nodes', payload.nodes],
  ]) {
    if (value?.trim()) manualFields.push(field);
  }

  const requestType = 'ماموریت';
  const missionField = 'برون شهری عملیاتی';
  if (!(await waitForSelectOption(formDocument, 'new_requesttype_i', requestType))) {
    skippedFields.push('requestType');
    return { formMatched: true, status: 'failed', filledFields, unchangedFields, skippedFields, manualFields };
  }
  if (!setExactSelect(formDocument, 'new_requesttype_i', requestType, 'requestType', filledFields, unchangedFields, skippedFields, true)) {
    return { formMatched: true, status: 'failed', filledFields, unchangedFields, skippedFields, manualFields };
  }

  // CRM refreshes mission-specific choices after the request type changes.
  await new Promise((resolve) => setTimeout(resolve, 150));
  if (!(await waitForSelectOption(formDocument, 'new_missionfield_i', missionField))) {
    skippedFields.push('missionField');
    return { formMatched: true, status: 'failed', filledFields, unchangedFields, skippedFields, manualFields };
  }
  if (!setExactSelect(formDocument, 'new_missionfield_i', missionField, 'missionField', filledFields, unchangedFields, skippedFields, true)) {
    return { formMatched: true, status: 'failed', filledFields, unchangedFields, skippedFields, manualFields };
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
  setExactSelect(formDocument, 'new_missionradius_i', payload.radius, 'radius', filledFields, unchangedFields, skippedFields, true);
  setExactNumericSelect(formDocument, 'new_missionbenefit_i', payload.perDiem, 'perDiem', filledFields, unchangedFields, skippedFields);
  setNumericField(formDocument, 'new_transitioncostsforinstallation4g_i', payload.fourGTransfer, 'fourGTransfer', filledFields, unchangedFields, skippedFields, true);
  setNumericField(formDocument, 'new_approximatecostoftransportation_i', payload.transportCost, 'transportCost', filledFields, unchangedFields, skippedFields, true);
  setNumericField(formDocument, 'new_accommodationcost_i', payload.accommodationCost, 'accommodationCost', filledFields, unchangedFields, skippedFields, true);
  setExactSelect(formDocument, 'new_vehiclecostsrial_i', payload.vehicle, 'vehicle', filledFields, unchangedFields, skippedFields, true);

  if (!filledFields.length && !unchangedFields.length) {
    return { formMatched: true, status: 'no-fields', filledFields, unchangedFields, skippedFields, manualFields };
  }
  return { formMatched: true, status: 'filled', filledFields, unchangedFields, skippedFields, manualFields };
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
  if (!input || input.tagName !== 'INPUT' || input.disabled || input.readOnly) {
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
  if (!input || !['TEXTAREA', 'INPUT'].includes(input.tagName) || input.disabled || input.readOnly) {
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
  if (!input || input.tagName !== 'INPUT' || input.disabled || input.readOnly) {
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

async function waitForSelectOption(doc, id, rawValue, timeoutMs = 2000) {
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
  return normalizeDigits(value).normalize('NFKC').replace(/[\s\u200c\u200f]/g, '').toLocaleLowerCase();
}

function dispatchValueEvents(element) {
  const EventType = element.ownerDocument.defaultView?.Event ?? Event;
  element.dispatchEvent(new EventType('input', { bubbles: true }));
  element.dispatchEvent(new EventType('change', { bubbles: true }));
  element.dispatchEvent(new EventType('blur', { bubbles: true }));
}
