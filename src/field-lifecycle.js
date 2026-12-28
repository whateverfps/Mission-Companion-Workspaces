const text = value => value == null ? '' : String(value).trim();
const list = value => Array.isArray(value) ? value : [];

export function lifecycleWorkspaceId(workspace = {}) {
  const buildingId = text(workspace.buildingId || workspace.id).toUpperCase();
  return buildingId === 'BUILDING-61' || buildingId === '61' ? 'B61' : buildingId === 'BUILDING-62' || buildingId === '62' ? 'B62' : buildingId === 'BUILDING-MCR' || buildingId === 'MCR' ? 'MCR' : text(workspace.id);
}

export const FIELD_CONDITIONS = Object.freeze(['NOT INSPECTED', 'PASS', 'FAIL', 'CORRECTION IN PROGRESS', 'READY FOR REINSPECTION', 'VERIFIED', 'NOT APPLICABLE', 'BLOCKED']);

export function normalizeFieldLifecycleRecord(record = {}) {
  return {
    id: text(record.id), type: text(record.type).toLowerCase(), projectId: text(record.projectId), workspaceId: text(record.workspaceId), room: text(record.room), discipline: text(record.discipline), requirementId: text(record.requirementId || record.recordId), deficiencyId: text(record.deficiencyId), failedInspectionId: text(record.failedInspectionId), targetEventId: text(record.targetEventId), title: text(record.title), status: text(record.status).toUpperCase(), occurredAt: text(record.occurredAt), sequence: Number(record.sequence) || 0, description: text(record.description), correctedNote: text(record.correctedNote), reason: text(record.reason), evidenceIds: [...new Set(list(record.evidenceIds).map(text).filter(Boolean))], sourceRefs: list(record.sourceRefs).map(ref => ({ ...ref })), relatedIds: list(record.relatedIds).map(text).filter(Boolean), metadata: record.metadata && typeof record.metadata === 'object' ? { ...record.metadata } : {}
  };
}

function ordered(records) {
  return list(records).map(normalizeFieldLifecycleRecord).filter(item => item.id).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.sequence - b.sequence || a.id.localeCompare(b.id));
}

export function deriveFieldLifecycle(records = [], requirementId = '') {
  const events = ordered(records).filter(item => !requirementId || item.requirementId === requirementId || item.id === requirementId);
  const requirement = events.find(item => item.type === 'requirement') || null;
  const amendments = events.filter(item => item.type === 'amendment' && item.targetEventId);
  const latestAmendment = new Map();
  amendments.forEach(item => latestAmendment.set(item.targetEventId, item));
  const effectiveEvents = events.filter(item => item.type !== 'amendment').map(item => { const amendment = latestAmendment.get(item.id); return amendment ? { ...item, description: amendment.correctedNote || item.description, effectiveAmendmentId: amendment.id, originalDescription: item.description, amendmentReason: amendment.reason } : item; });
  const inspections = effectiveEvents.filter(item => item.type === 'inspection' || item.type === 'reinspection');
  const deficiencies = effectiveEvents.filter(item => item.type === 'deficiency');
  const actions = effectiveEvents.filter(item => item.type === 'corrective-action');
  const closedDeficiencyIds = new Set(effectiveEvents.filter(item => item.type === 'deficiency-disposition' && item.status === 'CLOSED').map(item => item.deficiencyId));
  const latestInspection = inspections.at(-1);
  const latestDeficiency = deficiencies.at(-1);
  const latestAction = actions.at(-1);
  const inferredClosure = Boolean(latestDeficiency && latestInspection?.type === 'reinspection' && latestInspection.status === 'PASS' && latestAction?.status === 'CLOSED');
  const deficiencyOpen = Boolean(latestDeficiency && !closedDeficiencyIds.has(latestDeficiency.id) && !inferredClosure && latestDeficiency.status !== 'CLOSED');
  let condition = 'NOT INSPECTED';
  if (latestInspection?.status === 'FAIL') condition = 'FAILED';
  if (latestInspection?.status === 'PASS') condition = latestInspection.type === 'reinspection' && latestAction?.status === 'COMPLETED' ? 'VERIFIED' : 'VERIFIED';
  if (deficiencyOpen && latestAction?.status !== 'COMPLETED') condition = 'FAILED';
  if (deficiencyOpen && latestAction?.status === 'COMPLETED' && latestInspection?.type !== 'reinspection') condition = 'READY FOR REINSPECTION';
  if (latestInspection?.type === 'reinspection' && latestInspection.status === 'FAIL') condition = 'FAILED';
  return { requirement, condition, events, effectiveEvents, amendments, inspections, latestInspection, deficiency: latestDeficiency || null, deficiencyOpen, deficiencyClosed: Boolean(latestDeficiency && (closedDeficiencyIds.has(latestDeficiency.id) || inferredClosure)), latestAction: latestAction || null, readyForReinspection: deficiencyOpen && latestAction?.status === 'COMPLETED' && latestInspection?.type !== 'reinspection', sourceRefs: [...new Map(events.flatMap(item => item.sourceRefs.map(ref => [JSON.stringify(ref), ref]))).values()] };
}

export function projectFieldRequirements(requirements = [], lifecycleRecords = []) {
  return list(requirements).map(requirement => {
    const projection = deriveFieldLifecycle(lifecycleRecords, requirement.recordId || requirement.requirementId || '');
    return { ...requirement, currentCondition: projection.condition, lifecycleEvents: projection.events, lifecycleProjection: projection };
  });
}

export function fieldLifecycleScope(record = {}) {
  return { projectId: text(record.projectId), workspaceId: text(record.workspaceId), scopeType: text(record.scopeType), refs: list(record.refs).map(ref => ({ ...ref })) };
}

export function createFieldLifecycleStore({ persistence, projectId = 'bedford' } = {}) {
  let records = [];
  return {
    async load() { records = (await persistence?.load?.(projectId) || []).map(normalizeFieldLifecycleRecord); return records.map(item => ({ ...item })); },
    list(scope = {}) { return records.filter(item => (!scope.projectId || item.projectId === scope.projectId) && (!scope.workspaceId || item.workspaceId === scope.workspaceId)).map(item => ({ ...item, sourceRefs: item.sourceRefs.map(ref => ({ ...ref })) })); },
    projection(requirementId, scope = {}) { return deriveFieldLifecycle(this.list(scope), requirementId); },
    async save(next) { records = [...new Map(list(next).map(item => { const value = normalizeFieldLifecycleRecord(item); return [value.id, value]; }).filter(([id]) => id)).values()]; await persistence?.save?.(records, projectId); return records.map(item => ({ ...item })); },
    async append(record) { return this.save([...records, record]); }
  };
}

export function building61FieldVerificationRecords() {
  const projectId = 'bedford';
  const workspaceId = 'B61';
  const requirementId = 'bedford:field-requirement:b61:61T-100:28-23-00';
  const drawingRef = { type: 'drawing', documentId: 'bedford-b61-drawings', pageId: '518-22-700.Bedford.EHRM.IFC.B61.20260316.pdf:page:48', sheetNumber: '61T-100', pageNumber: 48 };
  const specRef = { type: 'specification', documentId: 'bedford-specification-manual', sectionNumber: '28 23 00', pageStart: 2200, pageEnd: 2221 };
  const common = { projectId, workspaceId, requirementId, sourceRefs: [drawingRef, specRef], metadata: { fixture: true } };
  return [
    { ...common, id: requirementId, type: 'requirement', title: 'Video surveillance installation meets 28 23 00 requirements', description: 'Verify the source-backed video surveillance requirement at sheet 61T-100.', occurredAt: '2026-06-01T09:00:00Z', sequence: 1 },
    { ...common, id: `${requirementId}:inspection:initial`, type: 'inspection', title: 'Initial field inspection', status: 'FAIL', description: 'Installation did not satisfy the verified requirement.', occurredAt: '2026-07-01T09:00:00Z', sequence: 2, relatedIds: [requirementId] },
    { ...common, id: `${requirementId}:observation:initial`, type: 'observation', title: 'Failed observation', status: 'FAIL', description: 'Observed condition requires correction.', occurredAt: '2026-07-01T09:01:00Z', sequence: 3, relatedIds: [`${requirementId}:inspection:initial`] },
    { ...common, id: `${requirementId}:deficiency:initial`, type: 'deficiency', title: 'Deficiency opened', status: 'OPEN', description: 'Correct the observed installation condition.', occurredAt: '2026-07-02T09:00:00Z', sequence: 4, relatedIds: [`${requirementId}:observation:initial`] },
    { ...common, id: `${requirementId}:action:initial`, type: 'corrective-action', title: 'Corrective action completed', status: 'CLOSED', description: 'Installation corrected and ready for reinspection.', occurredAt: '2026-07-10T09:00:00Z', sequence: 5, relatedIds: [`${requirementId}:deficiency:initial`] },
    { ...common, id: `${requirementId}:evidence:initial`, type: 'evidence', title: 'Correction evidence attached', status: 'RECORDED', description: 'Source-backed evidence for the corrected condition.', occurredAt: '2026-07-11T09:00:00Z', sequence: 6, relatedIds: [`${requirementId}:deficiency:initial`] },
    { ...common, id: `${requirementId}:reinspection:initial`, type: 'reinspection', title: 'Reinspection', status: 'PASS', description: 'Corrected condition passes reinspection.', occurredAt: '2026-07-15T09:00:00Z', sequence: 7, relatedIds: [`${requirementId}:action:initial`, `${requirementId}:evidence:initial`] },
    { ...common, id: `${requirementId}:verification:initial`, type: 'verification', title: 'Verification complete', status: 'VERIFIED', description: 'Current condition verified.', occurredAt: '2026-07-16T09:00:00Z', sequence: 8, relatedIds: [`${requirementId}:reinspection:initial`] }
  ];
}

export async function ensureBuilding61FieldVerification(store) {
  await store.load();
  if (!store.list({ projectId: 'bedford', workspaceId: 'B61' }).length) await store.save(building61FieldVerificationRecords());
  return store.list({ projectId: 'bedford', workspaceId: 'B61' });
}
