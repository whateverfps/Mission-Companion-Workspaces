import { resolveSourceTarget } from './source-navigation.js';

const text = value => String(value ?? '').trim();
const sectionKey = value => text(value).replace(/\s/g, '');

export function resolveSource(recordOrIdentity = {}, { projects = [], libraries = [], documents = [], sections = [], analyses = [], sourceFiles = [], specificationIndex = [] } = {}) {
  const record = recordOrIdentity.normalized || recordOrIdentity.effective ? recordOrIdentity : null;
  const value = record?.effective || record?.normalized || recordOrIdentity;
  const projectId = text(record?.projectId || recordOrIdentity.projectId);
  const documentId = text(record?.sourceDocumentId || value.sourceDocumentId || recordOrIdentity.documentId);
  const sectionNumber = text(value.specificationSection || value.sectionNumber || recordOrIdentity.sectionNumber);
  const indexedSection = specificationIndex.find(item => sectionKey(item.sectionNumber) === sectionKey(sectionNumber)) || null;
  const target = documentId ? { projectId, documentId, sectionId: text(value.sourceSectionId || recordOrIdentity.sectionId), pageNumber: Number(value.sourcePage || value.pageNumber || indexedSection?.startPdfPage) || null, sectionNumber } : indexedSection ? { projectId, documentId: text(indexedSection.documentId), sectionId: text(indexedSection.id), pageNumber: Number(indexedSection.startPdfPage) || null, sectionNumber } : null;
  if (!target) return { status: sectionNumber ? 'SOURCE_NOT_INGESTED' : 'BAD_SOURCE_IDENTITY', target: null, document: null, section: indexedSection };
  const resolved = resolveSourceTarget(target, { projects, libraries, documents, sections, analyses, sourceFiles });
  if (resolved.status === 'missing-document' || resolved.status === 'missing-source') return { ...resolved, status: resolved.status === 'missing-source' ? 'SOURCE_REATTACHMENT_REQUIRED' : 'SOURCE_PRESENT_NOT_CONNECTED' };
  if (resolved.status === 'missing-section' && indexedSection) return { ...resolved, status: 'SOURCE_PRESENT_NOT_CONNECTED', section: indexedSection };
  if (resolved.status === 'missing-section' && record?.sourceEvidence?.evidenceType === 'SCHEDULE_NARRATIVE' && resolved.document) return { ...resolved, status: 'SOURCE_PRESENT_CONNECTED', evidenceType: 'SCHEDULE_NARRATIVE' };
  if (resolved.status === 'missing-page' && indexedSection && resolved.sourceFile) return { ...resolved, status: 'SOURCE_PRESENT_CONNECTED', section: indexedSection };
  return { ...resolved, status: resolved.status === 'section' || resolved.status.startsWith('drawing') ? 'SOURCE_PRESENT_CONNECTED' : resolved.status };
}
