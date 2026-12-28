import { ensureXLSX, parseFiles } from './parsers.js';
import { classifyDocumentRole, documentRoute } from './document-routing.js';
import { createIdentifier } from './identifiers.js';
import { parseDelimitedRows, detectStructuredReport, normalizeSubmittalRow, normalizeScheduleRow, normalizeRfiRow, compareStructuredRecords, loadStructuredRecords, resolveWorkspaceReference, resolveSubmittalRelationships } from './structured-records.js';
import { listBedfordWorkspaceRecords } from './workspace-registry.js';
import { extractWorkbookTables } from './xlsx-structured-adapter.js';
import { loadAuthoritativeProjectRecords, saveAuthoritativeProjectRecords } from './project-record-store.js';

const text = value => String(value ?? '').trim();
const list = value => Array.isArray(value) ? value : [];

export function createImportBatch({ projectId = '', libraryId = '', files = [], createdAt = new Date().toISOString(), sourceSystem = 'Unknown source' } = {}) {
  return { id: createIdentifier(), projectId, libraryId, sourceSystem, createdAt, status: 'review', files: list(files).map(file => ({ id: createIdentifier(), file, name: file.name, size: file.size, originalName: file.name, classification: null, mapping: null, preview: null, status: 'queued', duplicate: null, corrections: [] })) };
}

const BEDFORD_INTERIM_SCHEDULE = 'project-documents/bedford/PMIS/Bedford_VA_EHRM_PMIS_MASTER_v9.0 (1).xlsx';
const BEDFORD_SUBMITTAL_REGISTER = 'docs/Submittals.xlsx';

export async function ingestBedfordSubmittalRegister({ engine, projectId = 'bedford', libraryId = '', sourceUrl = BEDFORD_SUBMITTAL_REGISTER, fetchImpl = globalThis.fetch } = {}) {
  if (!engine || typeof fetchImpl !== 'function') return { status: 'unavailable', records: [] };
  const response = await fetchImpl(new URL(sourceUrl, globalThis.document?.baseURI || 'http://localhost/').toString());
  if (!response?.ok) return { status: 'unavailable', records: [] };
  const blob = await response.blob();
  if (!globalThis.XLSX?.read) await ensureXLSX();
  const fileName = sourceUrl.split('/').pop() || 'Submittals.xlsx';
  const file = typeof File === 'function' ? new File([blob], fileName, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) : Object.assign(blob, { name: fileName, lastModified: Date.now() });
  const existingRecords = await loadAuthoritativeProjectRecords({ engine, projectId });
  const specificationRecords = await engine.sections?.() || [];
  const batch = createImportBatch({ projectId, libraryId, files: [file], sourceSystem: 'Bedford Submittal Register' });
  await analyzeImportBatch(batch, { existingStructuredRecords: existingRecords, specificationRecords });
  const submittalRecords = batch.files.flatMap(item => item.structured?.reportType === 'submittal-register' ? item.structured.records : []);
  if (!submittalRecords.length) return { status: 'no-submittal-register', batch, records: existingRecords };
  const result = await acceptImportBatch(batch, { engine, duplicateAction: 'skip' });
  const records = await loadAuthoritativeProjectRecords({ engine, projectId });
  return { status: 'accepted', batch, result, records: records.filter(record => record.recordType === 'submittal') };
}

/**
 * Bring the bundled Bedford interim schedule through the same reviewed import
 * path used by user-selected workbooks.  This deliberately returns quietly
 * when the hosted source is unavailable; the existing project milestone model
 * remains the fallback until the source can be loaded.
 */
export async function ingestBedfordInterimSchedule({ engine, projectId = 'bedford', libraryId = '', sourceUrl = BEDFORD_INTERIM_SCHEDULE, fetchImpl = globalThis.fetch } = {}) {
  if (!engine || typeof fetchImpl !== 'function') return { status: 'unavailable', records: [] };
  try { await ensureXLSX(); } catch (error) { return { status: 'spreadsheet-loader-unavailable', records: [], error: error?.message || String(error) }; }
  const response = await fetchImpl(new URL(sourceUrl, globalThis.document?.baseURI || 'http://localhost/').toString());
  if (!response?.ok) return { status: 'unavailable', records: [] };
  const blob = await response.blob();
  const file = typeof File === 'function'
    ? new File([blob], sourceUrl.split('/').pop(), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    : Object.assign(blob, { name: sourceUrl.split('/').pop(), lastModified: Date.now() });
  const existingRecords = await loadAuthoritativeProjectRecords({ engine, projectId });
  const batch = createImportBatch({ projectId, libraryId, files: [file], sourceSystem: 'Bedford PMIS interim schedule' });
  await analyzeImportBatch(batch, { existingStructuredRecords: existingRecords });
  const scheduleRecords = batch.files.flatMap(item => item.structured?.reportType === 'schedule' ? item.structured.records : []);
  if (!scheduleRecords.length) return { status: 'no-schedule-table', batch, records: existingRecords };
  const result = await acceptImportBatch(batch, { engine, duplicateAction: 'skip' });
  const records = await loadAuthoritativeProjectRecords({ engine, projectId });
  return { status: 'accepted', batch, result, records: records.filter(record => record.recordType === 'schedule-activity') };
}

async function fingerprint(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const digest = await globalThis.crypto?.subtle?.digest?.('SHA-256', bytes);
  return digest ? [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('') : `${file.name}:${file.size}:${file.lastModified || ''}`;
}

function mappingFor(role) { return { 'drawing-set': 'Drawings', specifications: 'Specifications', submittal: 'Submittals', RFI: 'RFIs', report: 'Documents', inspection: 'Documents', other: 'Documents' }[role] || 'Documents'; }

function previewFor(document, sections, file) {
  const owned = sections.filter(section => section.documentId === document.id);
  const sectionNumbers = [...new Set(owned.map(section => section.sectionNumber).filter(Boolean))];
  return { sectionCount: owned.length, sectionNumbers, pageCount: document.pageCount || null, characterCount: document.characterCount || 0, status: document.status, sourcePreserved: file.type === 'application/pdf' || file.size > 0 };
}

export async function analyzeImportBatch(batch, { existingDocuments = [], existingStructuredRecords = [], specificationRecords = [], onProgress = () => {} } = {}) {
  const files = batch.files.map(item => item.file);
  if (files.some(file => /\.xlsx?$/i.test(file.name || '')) && !globalThis.XLSX?.read) await ensureXLSX();
  const existingHashes = new Set(existingDocuments.map(item => item.contentHash).filter(Boolean));
  onProgress({ stage: 'reading', current: 0, total: files.length });
  const parsed = await parseFiles(files, batch.projectId, progress => onProgress({ ...progress, stage: progress.stage === 'detecting' ? 'identifying' : progress.stage }), batch.libraryId);
  for (let index = 0; index < batch.files.length; index += 1) {
    const item = batch.files[index];
    const document = parsed.documents[index];
    if (!document) throw new Error(`No extraction result for ${item.name}`);
    const classification = classifyDocumentRole(document);
    const hash = await fingerprint(item.file);
    item.classification = { detectedType: classification.documentType, method: classification.method, confidence: classification.method === 'safe-default' ? null : 'supported' };
    item.mapping = { destination: mappingFor(classification.documentType), projectId: batch.projectId, reviewState: 'needs-review' };
    item.preview = previewFor(document, parsed.sections, item.file);
    item.sourceIdentity = { originalName: item.file.name, fingerprint: hash, documentId: document.id, projectId: batch.projectId };
    const rawText = /\.(csv|txt|log)$/i.test(item.file.name) ? await item.file.text() : '';
    let rows = parseDelimitedRows(rawText);
    if (/\.xlsx?$/i.test(item.file.name) && globalThis.XLSX?.read) {
      const workbook = globalThis.XLSX.read(await item.file.arrayBuffer(), { type: 'array', cellDates: true });
      const tables = extractWorkbookTables(workbook).filter(table => table.status === 'structured');
      const table = tables.find(candidate => {
        if (/\brfi[s]?\b/i.test(candidate.sheetName) && /(rfi|number|subject)/i.test((candidate.headers || []).join(' '))) return true;
        const headers = candidate.headers || [];
        const projectRegister = /record id/i.test(headers.join(' ')) && /record type|category/i.test(headers.join(' '));
        return ['schedule', 'submittal-register', 'rfi-log'].includes(detectStructuredReport({ fileName: projectRegister ? `${item.file.name} project-register` : item.file.name, headers }));
      }) || tables[0];
      rows = table?.records || [];
      item.workbookCandidates = tables.map(candidate => ({ sheetName: candidate.sheetName, rowCount: candidate.records.length, headers: candidate.headers }));
      item.workbook = { sheetName: table?.sheetName || '', headerRow: table?.headerRow || null, candidateSheets: tables.map(value => value.sheetName) };
    }
    const candidateHeaders = rows[0] ? Object.keys(rows[0]) : [];
    const projectRegister = /record id/i.test(candidateHeaders.join(' ')) && /record type|category/i.test(candidateHeaders.join(' '));
    const reportType = detectStructuredReport({ fileName: projectRegister ? `${item.file.name} project-register` : (item.workbook?.sheetName || item.file.name), headers: candidateHeaders, textValue: rawText });
    if (reportType !== 'general-spreadsheet' && rows.length) {
      item.classification = { ...item.classification, detectedType: reportType === 'submittal-register' ? 'submittal-register' : reportType, method: 'structured-header' };
      const sourceRows = projectRegister ? rows.filter(row => /schedule|milestone/i.test(`${row['Record Type'] || ''} ${row.Category || ''}`)) : rows;
      const normalized = sourceRows.map((row, rowIndex) => reportType === 'submittal-register' ? normalizeSubmittalRow(row, { projectId: batch.projectId, sourceDocumentId: document.id, sourceSystem: batch.sourceSystem, importBatchId: batch.id, rowNumber: row._source?.rowNumber || rowIndex + 2, sourceSheet: row._source?.sheetName || item.workbook?.sheetName || '', sourceFileName: item.file.name, sourceFormat: /xlsx?$/i.test(item.file.name) ? 'xlsx' : 'csv', sourceImportedAt: batch.createdAt }) : reportType === 'schedule' ? normalizeScheduleRow(row, { projectId: batch.projectId, sourceDocumentId: document.id, sourceSystem: batch.sourceSystem, importBatchId: batch.id, rowNumber: rowIndex + 2 }) : reportType === 'rfi-log' ? normalizeRfiRow(row, { projectId: batch.projectId, sourceDocumentId: document.id, sourceSystem: batch.sourceSystem, importBatchId: batch.id, rowNumber: row._source?.rowNumber || rowIndex + 2, sourceSheet: row._source?.sheetName || item.workbook?.sheetName || '', sourceFileName: item.file.name }) : null).filter(Boolean).map(record => ({ ...record, workspaceMapping: resolveWorkspaceReference(record.normalized.location, listBedfordWorkspaceRecords()) }));
      // A source export may reuse an identifier for different records. Neither
      // record can be safely assigned that ID until the collision is reviewed.
      const identityCounts = new Map();
      for (const record of normalized) if (record.recordId) identityCounts.set(record.recordId, (identityCounts.get(record.recordId) || 0) + 1);
      const reviewed = normalized.map(record => identityCounts.get(record.recordId) > 1
        ? { ...record, reviewState: 'needs-review', reviewReason: 'Duplicate source identifier; manual identity resolution required' }
        : record);
      const existingRecords = (existingStructuredRecords.length ? existingStructuredRecords : loadStructuredRecords(batch.projectId)).filter(record => record.recordType === normalized[0]?.recordType);
      const related = reportType === 'submittal-register' ? resolveSubmittalRelationships(reviewed, { specificationRecords, scheduleRecords: existingStructuredRecords.filter(record => record.recordType === 'schedule-activity') }) : reviewed;
      item.structured = { reportType, records: related, reconciliation: compareStructuredRecords(existingRecords, related), rejectedRows: reviewed.filter(record => record.reviewState !== 'ready').length };
      item.mapping = { ...item.mapping, destination: reportType === 'submittal-register' ? 'Submittals' : reportType === 'schedule' ? 'Schedule' : reportType === 'rfi-log' ? 'RFIs' : item.mapping.destination };
    }
    item.duplicate = existingHashes.has(hash) ? { kind: 'exact', message: 'An identical source fingerprint already exists in this project.' } : null;
    item.status = document.status === 'verified' ? 'ready' : 'error';
    item.error = document.status === 'verified' ? '' : (document.healthDetail || document.error || 'Text extraction failed');
    onProgress({ stage: 'mapping', current: index + 1, total: files.length, name: item.name });
  }
  batch.analysis = { documents: parsed.documents, sections: parsed.sections, sourceFiles: parsed.sourceFiles, drawingAnalyses: parsed.drawingAnalyses };
  batch.status = 'ready-for-review';
  return structuredClone(batch);
}

export function correctImportFile(batch, fileId, correction = {}) {
  const item = batch.files.find(entry => entry.id === fileId);
  if (!item) return batch;
  const original = item.classification?.detectedType || '';
  if (correction.documentType) item.classification = { ...item.classification, detectedType: correction.documentType, method: 'manual' };
  if (correction.destination) item.mapping = { ...item.mapping, destination: correction.destination, reviewState: 'corrected' };
  item.corrections = [...item.corrections, { field: correction.documentType ? 'documentType' : 'destination', original, value: correction.documentType || correction.destination, at: new Date().toISOString() }];
  return batch;
}

export async function acceptImportBatch(batch, { engine, duplicateAction = 'skip', onProgress = () => {} } = {}) {
  if (!engine?.ingest) throw new Error('The existing ingestion engine is unavailable.');
  const accepted = batch.files.filter(item => item.status === 'ready' && !item.duplicate || item.status === 'ready' && duplicateAction !== 'skip').map(item => item.file);
  if (!accepted.length) throw new Error('No valid files to import. Review extraction errors or exact duplicates first.');
  const result = await engine.ingest(accepted, onProgress, batch.libraryId, { duplicateAction });
  const acceptedFiles = new Set(accepted);
  const structured = batch.files.filter(item => acceptedFiles.has(item.file)).flatMap(item => item.structured?.records || []).filter(record => record.reviewState === 'ready');
  if (structured.length) {
    const allExisting = await loadAuthoritativeProjectRecords({ engine, projectId: batch.projectId });
    // A partial export is not proof that records from other source files were
    // removed. Reconcile by stable ID, preserving untouched records and edits.
    const merged = new Map(allExisting.map(record => [record.recordId, record]));
    for (const incoming of structured) {
      const prior = merged.get(incoming.recordId);
      if (!prior) { merged.set(incoming.recordId, incoming); continue; }
      const compared = compareStructuredRecords([prior], [incoming]).records[0];
      merged.set(incoming.recordId, compared);
    }
    const acceptedRecords = [...merged.values()];
    await saveAuthoritativeProjectRecords({ engine, records: acceptedRecords });
  }
  batch.status = 'accepted';
  batch.acceptedAt = new Date().toISOString();
  batch.acceptedFileCount = accepted.length;
  batch.ingestResult = result;
  return { batch: structuredClone(batch), result };
}
