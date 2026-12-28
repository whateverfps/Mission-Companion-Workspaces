import { createIdentifier } from './identifiers.js';

const text = value => value == null ? '' : String(value).trim();
const list = value => Array.isArray(value) ? value : [];
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'application/pdf']);

export function validateFieldEvidenceFile(file) {
  if (!file?.name) return { ok: false, reason: 'Choose a file.' };
  if (!ALLOWED_TYPES.has(text(file.type).toLowerCase())) return { ok: false, reason: 'Supported evidence formats are JPEG, PNG, HEIC/HEIF, and PDF.' };
  if (Number(file.size) > MAX_FILE_BYTES) return { ok: false, reason: 'Evidence files must be 25 MB or smaller.' };
  return { ok: true };
}

export function normalizeFieldEvidence(record = {}) {
  return {
    evidenceId: text(record.evidenceId || record.id), projectId: text(record.projectId), workspaceId: text(record.workspaceId), buildingId: text(record.buildingId || record.workspaceId), room: text(record.room), discipline: text(record.discipline), requirementId: text(record.requirementId), lifecycleEventId: text(record.lifecycleEventId), fileName: text(record.fileName), mimeType: text(record.mimeType), byteSize: Number(record.byteSize ?? record.size) || 0, capturedAt: text(record.capturedAt || record.createdAt), importedAt: text(record.importedAt || record.createdAt), actor: text(record.actor || record.metadata?.actor), source: text(record.source || 'Mission field evidence'), blobId: text(record.blobId), metadata: record.metadata && typeof record.metadata === 'object' ? { ...record.metadata } : {}
  };
}

export function createFieldEvidenceStore({ persistence, blobPersistence, projectId = 'bedford', idFactory = createIdentifier, now = () => new Date().toISOString() } = {}) {
  let records = [];
  return {
    async load() { records = (await persistence?.loadEvidence?.(projectId) || []).map(normalizeFieldEvidence); return this.list(); },
    list(scope = {}) { return records.filter(item => (!scope.projectId || item.projectId === scope.projectId) && (!scope.requirementId || item.requirementId === scope.requirementId) && (!scope.lifecycleEventId || item.lifecycleEventId === scope.lifecycleEventId)).map(item => ({ ...item, metadata: { ...item.metadata } })); },
    async saveForEvent({ event, requirement, files = [], actor = 'Current Mission user' } = {}) {
      const saved = [];
      for (const file of files) {
        const check = validateFieldEvidenceFile(file);
        if (!check.ok) throw new Error(check.reason);
        const evidenceId = idFactory();
        const timestamp = now();
        const blobId = blobPersistence.blobIdFor(projectId, event.workspaceId, evidenceId);
        const record = normalizeFieldEvidence({ evidenceId, projectId, workspaceId: event.workspaceId, buildingId: requirement.buildingId || event.workspaceId, room: requirement.room, discipline: requirement.discipline, requirementId: requirement.recordId, lifecycleEventId: event.id, fileName: file.name, mimeType: file.type, byteSize: file.size, capturedAt: timestamp, importedAt: timestamp, actor, source: 'Mission field evidence', blobId, metadata: { actor, source: 'Mission field evidence' } });
        await blobPersistence.putBlob({ id: blobId, evidenceId, projectId, workspaceId: event.workspaceId, fileName: file.name, mimeType: file.type, size: file.size, blob: file, createdAt: timestamp, updatedAt: timestamp });
        await persistence.putEvidence(record);
        records = [...records, record];
        saved.push(record);
      }
      return saved;
    },
    async loadBlob(evidence) { return blobPersistence.loadBlob(evidence.evidenceId, evidence.projectId, evidence.workspaceId); }
  };
}

export { ALLOWED_TYPES, MAX_FILE_BYTES };
