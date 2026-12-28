const text = value => String(value ?? '').trim();
export const DOCUMENT_SECTIONS = Object.freeze(['Drawings', 'Specifications', 'Contract Documents', 'Project Controls', 'Submittals', 'RFIs', 'Reports', 'Field Records', 'Other']);
export function documentSection(document = {}) {
  const type = text(document.documentType || document.category || document.type).toLowerCase();
  if (/drawing|plan/.test(type)) return 'Drawings';
  if (/\bspecification(s)?\b|\bspecs?\b|project manual/.test(type)) return 'Specifications';
  if (/addendum|amendment|contract|bid|notice|agreement/.test(type)) return 'Contract Documents';
  if (/schedule|project.?control|milestone/.test(type)) return 'Project Controls';
  if (/submittal/.test(type)) return 'Submittals';
  if (/rfi|request for information/.test(type)) return 'RFIs';
  if (/report/.test(type)) return 'Reports';
  if (/inspection|photo|field/.test(type)) return 'Field Records';
  return 'Other';
}
export function buildDocumentSections(records = []) {
  const groups = new Map(DOCUMENT_SECTIONS.map(section => [section, []]));
  for (const record of Array.isArray(records) ? records : []) groups.get(documentSection(record)).push(record);
  return DOCUMENT_SECTIONS.map(name => ({ name, records: groups.get(name) })).filter(section => section.records.length);
}
export function buildDocumentsModel(documents = [], sections = []) {
  const records = (Array.isArray(documents) ? documents : []).map(document => ({
    ...document,
    title: text(document.title || document.name) || 'Untitled document',
    category: text(document.category || document.documentType || document.type) || 'Other',
    sourceStatus: document.sourceAvailability || (document.status === 'verified' ? 'Available' : 'Not available'),
    sections: (Array.isArray(sections) ? sections : []).filter(section => section.documentId === document.id)
  }));
  return { records, categories: [...new Set(records.map(item => item.category))].sort(), sections: buildDocumentSections(records) };
}

export function buildDocumentKnowledge(document = {}, { records = [], specifications = [], drawings = [] } = {}) {
  const id = text(document.id);
  const matches = item => id && (text(item.sourceDocumentId || item.documentId) === id || text(item.sourceHistory?.at(-1)?.sourceDocumentId) === id);
  const matchedRecords = (Array.isArray(records) ? records : []).filter(matches);
  return {
    document,
    records: matchedRecords,
    schedule: matchedRecords.filter(item => item.recordType === 'schedule-activity'),
    submittals: matchedRecords.filter(item => item.recordType === 'submittal'),
    specifications: (Array.isArray(specifications) ? specifications : []).filter(matches),
    drawings: (Array.isArray(drawings) ? drawings : []).filter(item => text(item.documentId || item.sourceDocumentId) === id || text(item.pageId).startsWith(`${id}:`)),
    indexedContent: document.sections?.length > 0 || document.indexed || document.indexedContent ? 'available' : 'not-reported'
  };
}
