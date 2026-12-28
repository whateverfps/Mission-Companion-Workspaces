import { projectFieldRequirements } from './field-lifecycle.js';

const text = value => value == null ? '' : String(value).trim();
const list = value => Array.isArray(value) ? value : [];

export const INSPECTION_RESULTS = Object.freeze(['PASS', 'FAIL', 'N/O']);

export function createInspectionForm({ requirements = [], room = '', inspectionType = 'Initial Inspection', actor = 'Current Mission user', startedAt = new Date().toISOString(), draftId = '' } = {}) {
  const scoped = requirements.filter(item => !room || item.room === room);
  return { draftId: text(draftId), projectId: 'bedford', workspaceId: 'B61', room: text(room), inspectionType: text(inspectionType), actor: text(actor), startedAt, visitNotes: '', rows: scoped.map(item => ({ requirementId: item.recordId, discipline: item.discipline, title: item.title, result: 'N/O', note: '', evidence: [] })) };
}

export function normalizeInspectionDraft(draft = {}) {
  return { ...draft, draftId: text(draft.draftId), room: text(draft.room), inspectionType: text(draft.inspectionType || 'Initial Inspection'), actor: text(draft.actor || 'Current Mission user'), visitNotes: text(draft.visitNotes), rows: list(draft.rows).map(row => ({ ...row, requirementId: text(row.requirementId), result: INSPECTION_RESULTS.includes(row.result) ? row.result : 'N/O', note: text(row.note), evidence: list(row.evidence) })) };
}

export function inspectionFormProgress(form = {}) {
  const rows = list(form.rows);
  return { total: rows.length, entered: rows.filter(row => row.result === 'PASS' || row.result === 'FAIL').length, pass: rows.filter(row => row.result === 'PASS').length, fail: rows.filter(row => row.result === 'FAIL').length, noResult: rows.filter(row => row.result === 'N/O').length, untouched: rows.filter(row => !row.result).length };
}

export function validateInspectionSubmission(form = {}) {
  const normalized = normalizeInspectionDraft(form);
  const progress = inspectionFormProgress(normalized);
  const failures = normalized.rows.filter(row => row.result === 'FAIL' && !row.note);
  return { ok: failures.length === 0, form: normalized, progress, errors: failures.map(row => `${row.title}: a FAIL observation is required.`) };
}

export function inspectionSubmissionEvents(form = {}, now = new Date().toISOString(), idFactory = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`) {
  const checked = validateInspectionSubmission(form);
  if (!checked.ok) return { ...checked, events: [], submissionId: '' };
  const submissionId = `inspection-submission:${idFactory()}`;
  const events = checked.form.rows.filter(row => row.result === 'PASS' || row.result === 'FAIL').map(row => ({ id: `inspection:${row.requirementId}:${idFactory()}`, type: 'inspection', projectId: checked.form.projectId || 'bedford', workspaceId: checked.form.workspaceId || 'B61', room: checked.form.room, discipline: row.discipline, requirementId: row.requirementId, title: row.title, status: row.result, description: row.note, occurredAt: now, sequence: Date.now(), sourceRefs: [], evidenceIds: [], metadata: { actor: checked.form.actor, source: 'Mission field inspection', inspectionSubmissionId: submissionId } }));
  return { ...checked, submissionId, events, envelope: { inspectionSubmissionId: submissionId, projectId: checked.form.projectId || 'bedford', workspaceId: checked.form.workspaceId || 'B61', room: checked.form.room, inspectionType: checked.form.inspectionType, actor: checked.form.actor, startedAt: checked.form.startedAt, submittedAt: now, lifecycleEventIds: events.map(event => event.id), resultCounts: { pass: checked.progress.pass, fail: checked.progress.fail, notRecorded: checked.progress.noResult + checked.progress.untouched }, visitNote: checked.form.visitNotes } };
}

export function eligibleReinspectionRequirements(requirements = []) { return requirements.filter(item => item.lifecycleProjection?.readyForReinspection || item.currentCondition === 'READY FOR REINSPECTION'); }

export function createInspectionDraftStore({ storage = globalThis.localStorage, key = 'workspaces-mission-companion:inspection-drafts:v1' } = {}) {
  const read = () => { try { return JSON.parse(storage?.getItem(key) || '{}'); } catch { return {}; } };
  const write = value => { try { storage?.setItem(key, JSON.stringify(value)); } catch { /* draft persistence is best effort */ } };
  return { list(projectId = '') { return Object.values(read()).filter(item => !projectId || item.projectId === projectId).map(normalizeInspectionDraft); }, load(draftId) { return this.list().find(item => item.draftId === draftId) || null; }, save(draft) { const next = read(); const value = normalizeInspectionDraft(draft); next[value.draftId] = value; write(next); return value; }, delete(draftId) { const next = read(); delete next[draftId]; write(next); } };
}
