const text = value => String(value ?? '').trim();
const list = value => Array.isArray(value) ? value : [];
const compact = value => text(value).toLowerCase().replace(/[^a-z0-9]/g, '');
const aliases = {
  submittalNumber: ['submittal number', 'submittal no', 'submittal #', 'number', 'item no'],
  specificationSection: ['spec section', 'specification section', 'section', 'spec'],
  title: ['title', 'description', 'submittal title', 'subject'],
  type: ['type', 'submittal type'],
  status: ['status', 'review status'],
  responsibleParty: ['ball in court', 'responsible party', 'responsible contractor', 'submittal manager'],
  submitBy: ['submit by', 'required date', 'target date', 'due date'],
  receivedDate: ['received date', 'date received'],
  reviewDate: ['review date', 'date reviewed'],
  location: ['location', 'building', 'workspace', 'area'],
  revision: ['rev', 'revision'], submittalManager: ['submittal manager'], responsibleContractor: ['responsible contractor'], receivedFrom: ['received from'], ballInCourtCompany: ['ball in court company'], ballInCourt: ['ball in court'], requiredOnSiteDate: ['required on-site date'], issueDate: ['issue date'], leadTime: ['lead time'], workflowStep: ['workflow step'], approvers: ['approvers'], response: ['response'], sentDate: ['sent date'], workflowDueDate: ['wf due date'], returnedDate: ['returned date'], finalDueDate: ['final due date'], scheduleTask: ['schedule task'], confirmedDeliveryDate: ['confirmed delivery date'], actualDeliveryDate: ['actual delivery date'], submittalPackage: ['submittal package'], costCode: ['cost code'], distributionList: ['distribution list'], plannedInternalReviewCompletedDate: ['planned internal review completed date'], plannedReturnDate: ['planned return date'], description: ['description']
};
const date = value => { const raw = text(value); if (!raw) return ''; const parsed = new Date(raw); return Number.isNaN(parsed.getTime()) ? raw : parsed.toISOString().slice(0, 10); };
const safeDate = value => { const normalized = date(value); return normalized && !Number.isNaN(new Date(normalized).getTime()) ? normalized : ''; };
const fieldValue = (row, names) => { const keys = Object.keys(row); const key = keys.find(item => names.some(alias => compact(item) === compact(alias))); return key ? text(row[key]) : ''; };

export function resolveWorkspaceReference(value = '', workspaces = []) {
  const raw = text(value); if (!raw) return { status: 'unresolved', sourceValue: raw };
  const normalized = raw.toUpperCase().replace(/\b(BLDG|BUILDING)\s*/i, '');
  const matches = list(workspaces).filter(item => { const id = text(item.id).toUpperCase(); const building = text(item.pmisBuilding || item.buildingId).toUpperCase(); return normalized === id || normalized === building || normalized === `B${building}` || raw.toLowerCase().includes(text(item.name).toLowerCase()); });
  if (matches.length === 1) return { status: 'matched', sourceValue: raw, workspaceId: matches[0].id };
  if (matches.length > 1) return { status: 'possible-match', sourceValue: raw, candidates: matches.map(item => item.id) };
  return { status: 'unresolved', sourceValue: raw };
}

export function resolveSubmittalRelationships(records = [], { specificationRecords = [], scheduleRecords = [] } = {}) {
  const specs = new Map(list(specificationRecords).map(item => [text(item.sectionNumber || item.normalized?.sectionNumber || item.number).replace(/\s+-.*$/, ''), item]));
  const schedules = list(scheduleRecords);
  return list(records).map(record => { const section = text(record.normalized?.specificationSection).split(' - ')[0]; const task = text(record.normalized?.scheduleTask); const spec = section ? specs.get(section) : null; const schedule = task ? schedules.find(item => task === text(item.recordId || item.normalized?.activityId) || task === text(item.normalized?.name)) : null; return { ...record, relationships: { ...(record.relationships || {}), ...(spec ? { specification: { recordId: spec.recordId || spec.sectionNumber, sectionNumber: section } } : {}), ...(schedule ? { scheduleActivity: { recordId: schedule.recordId } } : {}) } }; });
}

export function parseDelimitedRows(textValue = '') {
  const source = String(textValue ?? '').replace(/^\uFEFF/, ''); const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < source.length; i += 1) { const char = source[i]; const next = source[i + 1]; if (char === '"' && quoted && next === '"') { cell += '"'; i += 1; } else if (char === '"') quoted = !quoted; else if (char === ',' && !quoted) { row.push(cell); cell = ''; } else if ((char === '\n' || char === '\r') && !quoted) { if (char === '\r' && next === '\n') i += 1; row.push(cell); if (row.some(value => text(value))) rows.push(row); row = []; cell = ''; } else cell += char; }
  if (cell || row.length) { row.push(cell); if (row.some(value => text(value))) rows.push(row); }
  if (rows.length < 2) return []; const headers = rows[0].map((value, index) => text(value) || `Column ${index + 1}`);
  return rows.slice(1).map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])));
}

export function detectStructuredReport({ fileName = '', headers = [], textValue = '' } = {}) {
  const haystack = `${fileName} ${headers.join(' ')} ${textValue.slice(0, 3000)}`.toLowerCase();
  if (/(rfi number|rfi no|rfi #|rfi id|request for information)/i.test(headers.join(' ')) || (/(?:^|[^a-z0-9])rfis?(?:[^a-z0-9]|$)/i.test(fileName) && /(number|subject|status|question|^id$|issue \/ callout)/im.test(headers.join('\n')))) return 'rfi-log';
  if (/(submittal number|submittal no|submittal #)/i.test(haystack)) return 'submittal-register';
  if (/(activity id|activity name|total float|planned finish)/i.test(haystack) || (/project.?register/i.test(fileName) && /record id|record type|category|due date/i.test(headers.join(' ')))) return 'schedule';
  if (/(rfi number|rfi no|request for information)/i.test(haystack)) return 'rfi-log';
  if (/(sheet number|drawing number|discipline)/i.test(haystack)) return 'drawing-log';
  if (/(specification section|spec section)/i.test(haystack)) return 'specification-log';
  return 'general-spreadsheet';
}

export function normalizeSubmittalRow(row, { projectId = '', sourceDocumentId = '', sourceSystem = '', importBatchId = '', rowNumber = 0, sourceFileName = '', sourceFormat = '', sourceSheet = '', sourceImportedAt = '' } = {}) {
  const raw = structuredClone(row || {});
  const submittalNumber = fieldValue(raw, aliases.submittalNumber); const revision = fieldValue(raw, aliases.revision);
  const specificationSection = fieldValue(raw, aliases.specificationSection);
  const splitWorkflow = field => { const values = text(field).split(/\r?\n/).map(value => value.trim()).filter(Boolean); return values.length > 1 ? values : []; };
  const workflowFields = ['approvers', 'response', 'sentDate', 'workflowDueDate', 'returnedDate'].map(field => splitWorkflow(fieldValue(raw, aliases[field]))); const workflowEntries = workflowFields.every(values => values.length && values.length === workflowFields[0].length) ? workflowFields[0].map((_, index) => Object.fromEntries(['approvers', 'response', 'sentDate', 'workflowDueDate', 'returnedDate'].map((field, fieldIndex) => [field, fieldIndex < 2 ? workflowFields[fieldIndex][index] : date(workflowFields[fieldIndex][index])]))) : [];
  const normalized = { submittalNumber, revision, specificationSection: specificationSection.replace(/^(section|spec)\s*/i, ''), title: fieldValue(raw, aliases.title), description: fieldValue(raw, aliases.description), type: fieldValue(raw, aliases.type), submittalManager: fieldValue(raw, aliases.submittalManager), status: fieldValue(raw, aliases.status), sourceStatus: fieldValue(raw, aliases.status), responsibleContractor: fieldValue(raw, aliases.responsibleContractor), submitBy: safeDate(fieldValue(raw, aliases.submitBy)), receivedFrom: fieldValue(raw, aliases.receivedFrom), receivedDate: safeDate(fieldValue(raw, aliases.receivedDate)), ballInCourtCompany: fieldValue(raw, aliases.ballInCourtCompany), ballInCourt: fieldValue(raw, aliases.ballInCourt), responsibleParty: fieldValue(raw, aliases.ballInCourt), requiredOnSiteDate: safeDate(fieldValue(raw, aliases.requiredOnSiteDate)), issueDate: safeDate(fieldValue(raw, aliases.issueDate)), leadTime: fieldValue(raw, aliases.leadTime), workflowStep: fieldValue(raw, aliases.workflowStep), approvers: fieldValue(raw, aliases.approvers), response: fieldValue(raw, aliases.response), sentDate: safeDate(fieldValue(raw, aliases.sentDate)), workflowDueDate: safeDate(fieldValue(raw, aliases.workflowDueDate)), returnedDate: safeDate(fieldValue(raw, aliases.returnedDate)), finalDueDate: safeDate(fieldValue(raw, aliases.finalDueDate)), scheduleTask: fieldValue(raw, aliases.scheduleTask), confirmedDeliveryDate: safeDate(fieldValue(raw, aliases.confirmedDeliveryDate)), actualDeliveryDate: safeDate(fieldValue(raw, aliases.actualDeliveryDate)), location: fieldValue(raw, aliases.location), submittalPackage: fieldValue(raw, aliases.submittalPackage), costCode: fieldValue(raw, aliases.costCode), distributionList: fieldValue(raw, aliases.distributionList), plannedInternalReviewCompletedDate: safeDate(fieldValue(raw, aliases.plannedInternalReviewCompletedDate)), plannedReturnDate: safeDate(fieldValue(raw, aliases.plannedReturnDate)), workflowEntries };
  const identityPart = revision ? `${submittalNumber}:rev:${revision}` : submittalNumber; const identity = submittalNumber ? `${projectId}:submittal:${identityPart}` : ''; const observedAt = sourceImportedAt || new Date().toISOString();
  return { recordType: 'submittal', recordId: identity, projectId, sourceSystem, sourceDocumentId, sourceRecordId: submittalNumber, sourceRow: rowNumber || null, sourceSheet, importBatchId, raw, normalized, sourceHistory: [{ importBatchId, sourceDocumentId, sourceFileName, sourceFormat, sourceSheet, sourceRow: rowNumber || null, raw, observedAt }], reviewState: identity ? 'ready' : 'needs-review' };
}

export function normalizeRfiRow(row, { projectId = '', sourceDocumentId = '', sourceSystem = '', importBatchId = '', rowNumber = 0, sourceSheet = '', sourceFileName = '' } = {}) {
  const raw = structuredClone(row || {});
  const value = names => {
    for (const name of names) {
      const key = Object.keys(raw).find(item => compact(item) === compact(name));
      if (key && text(raw[key])) return text(raw[key]);
    }
    return '';
  };
  const rfiNumber = value(['rfi number', 'rfi no', 'rfi #', 'rfi id', 'request for information number', 'number', 'id']);
  const normalized = {
    rfiNumber,
    title: value(['subject', 'title', 'rfi subject', 'issue / callout', 'description', 'question']),
    question: value(['question', 'request', 'requested a/e action', 'finding / conflict', 'description', 'rfi question']),
    response: value(['response', 'answer', 'official response', 'response summary', 'ae response', 'a/e response']),
    status: value(['updated status', 'status', 'rfi status']),
    responsibleParty: value(['ball in court', 'assigned to', 'responsible party', 'owner']),
    dateSubmitted: safeDate(value(['date submitted', 'submitted date', 'date created', 'created on', 'date opened', 'initiated at'])),
    dueDate: safeDate(value(['due date', 'response due date', 'required date'])),
    dateAnswered: safeDate(value(['date answered', 'answered date', 'closed date', 'date closed'])),
    specificationSection: value(['specification section', 'spec section']),
    drawingReference: value(['drawing reference', 'drawing references', 'spec / drawing ref', 'drawing', 'sheet']),
    discipline: value(['discipline']),
    submittedBy: value(['submitted by', 'received from id', 'created by']),
    revision: value(['revision', 'rev']),
    rfiManager: value(['rfi manager']),
    responsibleContractor: value(['responsible contractor id']),
    priority: value(['priority']),
    costImpact: value(['cost impact']),
    scheduleImpact: value(['schedule impact']),
    disposition: value(['disposition / notes', 'notes']),
    remainingAction: value(['remaining action']),
    location: value([...aliases.location, 'location id'])
  };
  const recordId = rfiNumber ? `${projectId}:rfi:${rfiNumber}` : '';
  return { recordType: 'rfi', recordId, projectId, sourceSystem, sourceDocumentId, sourceRecordId: rfiNumber, sourceRow: rowNumber || null, sourceSheet, importBatchId, raw, normalized, sourceHistory: [{ importBatchId, sourceDocumentId, sourceFileName, sourceSheet, sourceRow: rowNumber || null, raw, observedAt: new Date().toISOString() }], reviewState: recordId ? 'ready' : 'needs-review' };
}

export function normalizeScheduleRow(row, { projectId = '', sourceDocumentId = '', sourceSystem = '', importBatchId = '', rowNumber = 0 } = {}) {
  const raw = structuredClone(row || {}); const value = names => fieldValue(raw, names);
  const activityId = value(['activity id', 'activity number', 'id', 'record id']);
  const normalized = { activityId, name: value(['activity name', 'activity', 'name', 'description', 'title']), start: date(value(['start', 'planned start', 'date opened'])), finish: date(value(['finish', 'planned finish', 'due date'])), actualStart: date(value(['actual start'])), actualFinish: date(value(['actual finish', 'date closed'])), status: value(['status']), totalFloat: value(['total float', 'float']), location: value(aliases.location), critical: value(['critical', 'critical path']), responsibleParty: value(['responsible party', 'assigned to', 'owner']) };
  return { recordType: 'schedule-activity', recordId: activityId ? `${projectId}:activity:${activityId}` : '', projectId, sourceSystem, sourceDocumentId, sourceRecordId: activityId, sourceRow: rowNumber || null, importBatchId, raw, normalized, sourceHistory: [{ importBatchId, sourceDocumentId, sourceRow: rowNumber || null, raw, observedAt: new Date().toISOString() }], reviewState: activityId ? 'ready' : 'needs-review' };
}

export function compareStructuredRecords(existing = [], incoming = []) {
  const prior = new Map(list(existing).map(item => [item.recordId, item])); const current = new Map(list(incoming).map(item => [item.recordId, item])); const changes = [];
  const records = list(incoming).map(item => { const old = prior.get(item.recordId); if (!old) return { ...item, overrides: {}, overrideHistory: [], reconciliation: { status: 'new', changedFields: [] } }; const changedFields = Object.keys(item.normalized).filter(key => text(old.normalized?.[key]) !== text(item.normalized?.[key])).map(field => ({ field, current: old.normalized?.[field] || '', imported: item.normalized?.[field] || '', sourceChangedUnderOverride: Object.hasOwn(old.overrides || {}, field) })); changes.push(...changedFields.map(change => ({ recordId: item.recordId, ...change }))); return { ...item, overrides: structuredClone(old.overrides || {}), overrideHistory: structuredClone(old.overrideHistory || []), sourceHistory: [...list(old.sourceHistory), ...list(item.sourceHistory)], reconciliation: { status: changedFields.length ? 'changed' : 'unchanged', changedFields } }; });
  const possiblyRemoved = list(existing).filter(item => item.recordId && !current.has(item.recordId)).map(item => ({ ...item, reconciliation: { status: 'possibly-removed', changedFields: [] } }));
  return { records, possiblyRemoved, changes, summary: { new: records.filter(item => item.reconciliation.status === 'new').length, changed: records.filter(item => item.reconciliation.status === 'changed').length, unchanged: records.filter(item => item.reconciliation.status === 'unchanged').length, possiblyRemoved: possiblyRemoved.length } };
}

const STORAGE_KEY = 'workspaces-mission-companion:structured-records:v1';
export function loadStructuredRecords(projectId = '') { try { const stored = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) || '[]'); return stored.filter(item => !projectId || item.projectId === projectId); } catch { return []; } }
export function saveStructuredRecords(records = []) { try { globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(records)); } catch { /* persistence diagnostics remain with host */ } return records; }
export function acceptStructuredRecords({ existing = [], records = [], possiblyRemoved = [] } = {}) { const merged = new Map(list(existing).map(item => [item.recordId, item])); for (const item of records) { if (item.reconciliation?.status === 'changed' || item.reconciliation?.status === 'new') merged.set(item.recordId, item); } for (const item of possiblyRemoved) merged.set(item.recordId, item); return saveStructuredRecords([...merged.values()]); }

export function effectiveRecordValue(record = {}, field = '') { return Object.hasOwn(record.overrides || {}, field) ? record.overrides[field].value : record.normalized?.[field]; }
export function effectiveRecord(record = {}) { const fields = new Set([...Object.keys(record.normalized || {}), ...Object.keys(record.overrides || {})]); return { ...record, effective: Object.fromEntries([...fields].map(field => [field, effectiveRecordValue(record, field)])) }; }
export function setRecordOverride(record, field, value, reason = '', now = new Date().toISOString()) {
  if (!record?.recordId || !field || text(value) === text(record.normalized?.[field])) return structuredClone(record);
  const previousEffectiveValue = effectiveRecordValue(record, field); const next = structuredClone(record); next.overrides = { ...(next.overrides || {}), [field]: { value, reason, updatedAt: now, sourceChangedUnderOverride: false } }; next.overrideHistory = [...(next.overrideHistory || []), { recordId: record.recordId, field, previousEffectiveValue, newOverrideValue: value, reason, timestamp: now }]; return next;
}
export function removeRecordOverride(record, field, now = new Date().toISOString()) { const next = structuredClone(record); if (!next.overrides?.[field]) return next; next.overrideHistory = [...(next.overrideHistory || []), { recordId: record.recordId, field, previousEffectiveValue: next.overrides[field].value, newOverrideValue: next.normalized?.[field], reason: 'Override removed', timestamp: now }]; delete next.overrides[field]; return next; }
