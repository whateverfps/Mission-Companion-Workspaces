import {submittalRows, rfiRows, specKey} from './project-records-view.js?v=20261224-ui25';
import {effectiveRecord} from './structured-records.js';
import {recordBuildingEvidence} from './building-source-scope.js?v=20261224-ui25';
import { BEDFORD_PROJECT, BEDFORD_PROJECT_ID } from './bedford-project.js';
import { buildingKnowledgeScope } from './project-knowledge-scope.js';

const text = value => String(value ?? '').trim();
const list = value => Array.isArray(value) ? value : [];
const sectionKey = value => text(value).split(/\s+[-–—]\s+/)[0].replace(/\s/g, '').toUpperCase();
const readableStatus = value => text(value).replace(/[_-]+/g, ' ').replace(/\b\w/g, character => character.toUpperCase()) || 'Open';

export function dedupeByIdentity(items = []) {
  const seen = new Set();
  return (Array.isArray(items) ? items : []).filter(item => {
    const identity = item?.recordId || item?.id || item?.sourceRecordId || '';
    if (!identity || seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

export function projectIdentity(project = BEDFORD_PROJECT.manifest?.project) {
  return { id: text(project?.id) || BEDFORD_PROJECT_ID, name: text(project?.name) || 'Project', number: '518-22-700', description: text(project?.description) };
}

export function buildProjectShellModel({ project = BEDFORD_PROJECT.manifest?.project, documents = [], milestones = [], workspaces = [], attention = [] } = {}) {
  const identity = projectIdentity(project);
  const dateFor = item => item?.date || item?.dueDate || item?.targetDate || item?.startDate || '';
  const nextUp = list(milestones).filter(item => item && item.status !== 'complete' && dateFor(item)).sort((a, b) => String(dateFor(a)).localeCompare(String(dateFor(b))));
  const needsAttention = attention.length ? list(attention) : list(milestones).filter(item => item && item.status !== 'complete');
  const counts = {
    drawings: list(documents).filter(item => /drawing/i.test(`${item.category || ''} ${item.documentType || ''} ${item.type || ''}`)).length,
    specifications: list(documents).filter(item => /spec/i.test(`${item.category || ''} ${item.documentType || ''} ${item.type || ''}`)).length,
    schedule: list(milestones).filter(item => /schedule|activity/i.test(`${item.category || ''} ${item.type || ''}`)).length,
    submittals: list(milestones).filter(item => /submittal/i.test(`${item.category || ''} ${item.type || ''}`)).length,
    workspaces: list(workspaces).length
  };
  return { identity, nextUp, attention: needsAttention, counts, documents: list(documents), workspaces: list(workspaces), milestones: list(milestones) };
}

export const formatDate = value => {
  if (/^\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?$/.test(value)) value = value.slice(0,10)+'T12:00:00';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date not reported' : new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).format(date);
};

export function buildBallInCourtItems({ records = [], milestones = [], today = new Date() } = {}) {
  const source = [...list(records)];
  const now = new Date(today).getTime();
  const seen = new Set();
  return source.map(record => {
    if (!record?.recordId || seen.has(record.recordId)) return null; seen.add(record.recordId);
    const normalized = record.effective || { ...record.normalized, ...Object.fromEntries(Object.entries(record.overrides || {}).map(([field, value]) => [field, value?.value])) };
    const dueDate = normalized.workflowDueDate || normalized.finalDueDate || normalized.submitBy || normalized.dueDate || normalized.finish || normalized.targetDate || '';
    const dueTime = dueDate ? new Date(dueDate).getTime() : NaN;
    const status = readableStatus(normalized.status);
    const closed = /complete|closed|accepted|approved|cancelled/i.test(status);
    const people = String(normalized.ballInCourt || '').trim(); const company = String(normalized.ballInCourtCompany || '').trim(); const explicit = String(normalized.responsibleParty || '').trim(); const owner = people || company || (record.recordType === 'submittal' ? '' : explicit); const ownerPeopleCount = people.split(/\r?\n/).map(text).filter(Boolean).length;
    if (!owner) return null;
    return { record, recordType: record.recordType, title: normalized.title || normalized.name || record.label || record.name || record.recordId, owner, ownerCompany: company, ownerPeople: people, ownerPeopleCount, status, dueDate, overdue: !closed && Number.isFinite(dueTime) && dueTime < now, actionable: !closed };
  }).filter(item => item && item.actionable).sort((a, b) => Number(b.overdue) - Number(a.overdue) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999')).slice(0, 8);
}

export function buildNeedsAttentionItems({ records = [], milestones = [], today = new Date() } = {}) {
  const now = new Date(today).getTime(); const source = [...list(records), ...list(milestones)]; const seen = new Set();
  return source.map(item => { const id = item.recordId || item.id; if (!id || seen.has(id)) return null; seen.add(id); const normalized = item.effective || item.normalized || item; const status = readableStatus(normalized.status || item.status || 'Review'); const due = normalized.workflowDueDate || normalized.finalDueDate || normalized.submitBy || normalized.finish || item.dueDate || ''; const closed = /complete|closed|accepted|approved|cancelled/i.test(status); const owner = String(normalized.ballInCourt || normalized.ballInCourtCompany || normalized.responsibleParty || normalized.responsibleContractor || '').trim(); const overdue = !closed && Number.isFinite(new Date(due).getTime()) && new Date(due).getTime() < now; const condition = overdue || /awaiting|pending|missing|required|unresolved|overdue/i.test(status); return !closed && condition ? { ...item, title: normalized.title || normalized.name || item.name || id, status, dueDate: due, owner, overdue } : null; }).filter(Boolean).sort((a, b) => Number(b.overdue) - Number(a.overdue) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999')).slice(0, 7);
}

export function buildScheduleRegisterItems({ records = [], milestones = [] } = {}) {
  const result = [];
  const identity = item => item.recordId || item.id || `${item.normalized?.activityId || item.normalized?.name || item.name}:${item.normalized?.finish || item.dueDate || ''}`;
  const names = new Set();
  for (const item of [...list(records).filter(record => record.recordType === 'schedule-activity'), ...list(milestones).filter(item => /schedule/i.test(item.category || ''))]) {
    const value = item.normalized || item;
    const name = text(value.name || value.title || item.name || item.label);
    const key = `${name.toLowerCase()}|${text(value.finish || value.dueDate || item.dueDate)}`;
    if (!name || names.has(key)) continue;
    names.add(key);
    result.push({ ...item, recordId: item.recordId || `bedford:milestone:${item.id}`, recordType: 'schedule-activity', authoritative: Boolean(item.recordId), activityId: text(value.activityId || item.id), name, start: text(value.start || value.startDate), finish: text(value.finish || value.dueDate || item.dueDate), status: text(value.status || item.status), location: text(value.location || item.location), responsibility: text(value.responsibleParty || value.owner || item.responsibleParty), sourceDocumentId: text(item.sourceDocumentId || value.sourceDocumentId), sourceDocumentTitle: text(item.sourceDocumentTitle || item.sourceDocument?.originalFilename || item.sourceDocument?.name), sourceRow: item.sourceRow || null, normalized: value });
  }
  return result;
}

export function buildBuildingRelationshipProjection({ workspace = {}, records = [], drawings = [], specifications = [], drawingRelationships = [], milestones = [], canonicalSections = [] } = {}) {
  const buildingId = text(workspace.buildingId || workspace.pmisBuilding || '').replace(/^BUILDING\s*/i, '').replace(/^B/i, '').toUpperCase();
  const sheets = new Set((workspace.sourceSheets || []).map(item => text(item.sheetNumber || item).toUpperCase()));
  const drawingRecords = list(drawings).filter(item => sheets.has(text(item.sheetNumber).toUpperCase()));
  const links = list(drawingRelationships).filter(item => sheets.has(text(item.sheetNumber).toUpperCase()));
  const sectionNumbers = new Set(links.map(item => sectionKey(item.sectionNumber)).filter(Boolean));
  const canonicalKeys = new Set(list(canonicalSections).map(item => sectionKey(item.sectionNumber || item)).filter(Boolean));
  const specificationByKey = new Map();
  for (const item of list(specifications)) {
    const key = sectionKey(item.sectionNumber);
    if (sectionNumbers.has(key) && !specificationByKey.has(key)) specificationByKey.set(key, item);
  }
  for (const link of links) {
    const key = sectionKey(link.sectionNumber);
    if (canonicalKeys.size && !canonicalKeys.has(key)) continue;
    if (!key || specificationByKey.has(key)) continue;
    specificationByKey.set(key, {
      sectionNumber: text(link.sectionNumber),
      title: text(link.sectionTitle || link.title) || 'Specification section',
      sourceDocumentId: text(link.specificationDocumentId || link.sourceDocumentId),
      sourcePage: link.pageNumber || link.sourcePage || null,
      relationshipState: 'CONNECTED'
    });
  }
  const specificationRecords = [...specificationByKey.values()];
  const buildingRecord = record => recordBuildingEvidence(record,buildingId).direct;
  const relatedRecords = list(records).filter(record => { const value = record.effective || record.normalized || {}; const spec = sectionKey(value.specificationSection); return buildingRecord(record) || (record.recordType === 'submittal' && sectionNumbers.has(spec)); });
  return { buildingId, workspaceId: workspace.id || workspace.sourceIdentity || '', drawings: drawingRecords, specifications: specificationRecords, submittals: relatedRecords.filter(record => record.recordType === 'submittal'), schedule: relatedRecords.filter(record => record.recordType === 'schedule-activity'), milestones: list(milestones).filter(item => /schedule/i.test(item.category || '') && buildingRecord(item)), relationships: { drawingToSpecification: links } };
}

export function buildBuildingWorkspaceKnowledge({ workspace = {}, documents = [], records = [], drawings = [], specifications = [], drawingRelationships = [], milestones = [], canonicalSections = [], today = new Date() } = {}) {
  const scoped = buildingKnowledgeScope(workspace.buildingId || workspace.pmisBuilding || '', { documents, records, milestones });
  const projection = buildBuildingRelationshipProjection({ workspace, records, drawings, specifications, drawingRelationships, milestones, canonicalSections });
  const scopedSubmittals = scoped.records.filter(record => record.recordType === 'submittal');
  // Only records scoped without a shared specification can add a section.
  // This avoids circular matches between generic project records and the manual.
  const area=workspace.id ? workspace : {...workspace,id:'building-'+projection.buildingId};
  const citedBy=new Map();
  function cite(number,label){
    const key=specKey(number);
    if(!key)return;
    if(!citedBy.has(key))citedBy.set(key,new Set());
    citedBy.get(key).add(label);
  }
  for(const row of submittalRows(records,area))cite(row.data.specificationSection,'Submittal '+row.number);
  for(const rfi of rfiRows(records,area))cite(effectiveRecord(rfi.record).effective.specificationSection,'RFI '+rfi.number);
  const sourceReferencedSections=new Set(citedBy.keys());
  const existingSpecKeys=new Set(projection.specifications.map(section=>sectionKey(section.sectionNumber)));
  const additionalSpecs=specifications.filter(section=>sourceReferencedSections.has(sectionKey(section.sectionNumber))&&!existingSpecKeys.has(sectionKey(section.sectionNumber)));
  projection.specifications=[...projection.specifications,...additionalSpecs.map(section=>({...section,relationshipState:'SUBMITTAL_SPEC_FIELD'}))];

  const scopedSchedule = scoped.records.filter(record => record.recordType === 'schedule-activity');
  const workspaceRecords = [...scopedSubmittals, ...scopedSchedule, ...projection.milestones];
  const ballInCourt = buildBallInCourtItems({ records: workspaceRecords, today });
  const directSubmittalIds = new Set(scopedSubmittals.map(record => record.recordId));
  const relatedProjectKnowledge = projection.submittals
    .filter(record => !directSubmittalIds.has(record.recordId))
    .slice(0, 5)
    .map(record => ({
      kind: 'submittal',
      id: record.recordId,
      title: record.normalized?.title || record.recordId,
      relationship: 'Related through drawing/specification',
      record
    }));
  const relatedSubmittals = projection.submittals.filter(record => !directSubmittalIds.has(record.recordId));
  const indexedSpecifications = projection.specifications.filter(item => item.indexedContent || item.indexedTitle)
    .map(section => {
      const key = sectionKey(section.sectionNumber);
      const cited = new Set();
      const suggested = new Set();
      for (const link of projection.relationships.drawingToSpecification) {
        if (sectionKey(link.sectionNumber) !== key) continue;
        (link.origin === 'pdf-citation' ? cited : suggested).add(link.sheetNumber);
      }
      return { ...section, citedSheets: [...cited], suggestedSheets: [...suggested].filter(sheet => !cited.has(sheet)),
        recordReferences:[...(citedBy.get(key)||[])],fromSubmittal:[...(citedBy.get(key)||[])].some(label=>label.startsWith('Submittal ')) };
    });
  const relationshipSpecifications = projection.specifications.filter(item => !item.indexedContent && !item.indexedTitle);
  return {
    ...projection,
    submittals: scopedSubmittals,
    relatedSubmittals,
    schedule: scopedSchedule,
    documents: scoped.documents,
    relatedDocuments: [],
    ballInCourt,
    indexedSpecifications,
    relationshipSpecifications,
    relatedProjectKnowledge,
    counts: {
      documents: scoped.documents.length,
      relatedDocuments: 0,
      drawings: projection.drawings.length,
      specifications: projection.specifications.length,
      indexedSpecifications: indexedSpecifications.length,
      relationshipSpecifications: relationshipSpecifications.length,
      submittals: scopedSubmittals.length,
      schedule: scopedSchedule.length + projection.milestones.length,
      ballInCourt: ballInCourt.length
    }
  };
}

export function buildSourceEvidenceModel(record = {}, { sourceStatus = '' } = {}) {
  const normalized = record.normalized || {};
  const effective = record.effective || normalized;
  const raw = record.raw && typeof record.raw === 'object' ? record.raw : {};
  return {
    recordId: record.recordId || '',
    sourceDocumentId: record.sourceDocumentId || '',
    sourceRecordId: record.sourceRecordId || '',
    sourceRow: record.sourceRow || null,
    sourceStatus: sourceStatus || 'SOURCE_NOT_INGESTED',
    raw,
    normalized,
    effective,
    overrides: record.overrides || {},
    sourceHistory: record.sourceHistory || []
  };
}
