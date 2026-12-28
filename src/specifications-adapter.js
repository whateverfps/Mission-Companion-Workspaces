const text = value => String(value ?? '').trim();
export function buildSpecificationsModel({ documents = [], sections = [], indexedSections = [], canonicalSections = [] } = {}) {
  const sourceDocuments = new Map((Array.isArray(documents) ? documents : []).map(document => [document.id, document]));
  const canonicalKeys = new Set((Array.isArray(canonicalSections) ? canonicalSections : []).map(item => text(item.sectionNumber).replace(/\s/g, '')).filter(Boolean));
  const indexed = new Map((Array.isArray(indexedSections) ? indexedSections : []).filter(item => !canonicalKeys.size || canonicalKeys.has(text(item.sectionNumber).replace(/\s/g, ''))).map(item => [text(item.sectionNumber).replace(/\s/g, ''), item]));
  const persistedSections = (Array.isArray(sections) ? sections : []).filter(item => {
    const source = sourceDocuments.get(item.documentId);
    return (item.sectionNumber || item.metadata?.sectionNumber) && !/submittal|register/i.test(`${source?.documentType || ''} ${source?.category || ''} ${source?.type || ''} ${source?.name || ''}`);
  }).map(section => { const number = text(section.sectionNumber || section.metadata?.sectionNumber); const content = indexed.get(number.replace(/\s/g, '')); return { ...section, ...(content ? { indexedContent: content.text, indexedTitle: content.title, indexedStartPage: content.startPage, indexedEndPage: content.endPage } : {}), sectionNumber: number, title: text(content?.title || section.sectionTitle || section.heading || section.title), sourceDocumentId: section.documentId || content?.documentId || '', sourcePage: section.pageStart || section.page || content?.startPage || null, sourcePageEnd: section.pageEnd || content?.endPage || null }; });
  const indexedDocument = (Array.isArray(documents) ? documents : []).find(item => /spec/i.test(`${item.category || ''} ${item.documentType || ''} ${item.type || ''}`));
  const persistedNumbers = new Set(persistedSections.map(item => item.sectionNumber.replace(/\s/g, '')));
  const missingSections = [...indexed.values()].filter(item =>
    item.sectionNumber && !persistedNumbers.has(text(item.sectionNumber).replace(/\s/g, ''))
  ).map(content => ({
    ...content,
    sectionNumber: text(content.sectionNumber),
    title: text(content.title || content.sectionTitle),
    sourceDocumentId: text(content.documentId || indexedDocument?.id),
    sourcePage: content.pageStart || content.startPdfPage || content.startPage || null,
    sourcePageEnd: content.pageEnd || content.endPdfPage || content.endPage || null,
    indexedContent: content.text || ''
  }));
  // Canonical source-page range takes precedence over stale persisted/indexed page hints.
  const canonicalByNumber = new Map((Array.isArray(canonicalSections)?canonicalSections:[]).map(item=>[text(item.sectionNumber).replace(/\s/g,''),item]));
  const records = [...persistedSections, ...missingSections].map(item=>{const canonical=canonicalByNumber.get(text(item.sectionNumber).replace(/\s/g,''));return canonical?{...item,sourcePage:canonical.startPdfPage,sourcePageEnd:canonical.endPdfPage,sourceDocumentId:canonical.documentId||item.sourceDocumentId,sourcePageProvenance:'canonical-index'}:item;});
  const documentRecords = (Array.isArray(documents) ? documents : []).filter(item => /spec/i.test(`${item.category || ''} ${item.documentType || ''} ${item.type || ''}`));
  return { records, documents: documentRecords, divisions: [...new Set(records.map(item => item.sectionNumber.slice(0, 2)).filter(Boolean))].sort() };
}

export function reverseDrawingLookup(relationships = [], sectionNumber = '') { return relationships.filter(item => text(item.sectionNumber).replace(/\s/g, '') === text(sectionNumber).replace(/\s/g, '')); }

const sectionIdentity = value => text(value).replace(/\s/g, '');
const sheetIdentity = value => text(value).toUpperCase();

// Keep suggestions distinct from explicit citations. A drawing reference alone
// cannot establish that a submittal applies to this building.
export function mergeDrawingCitations(index, suggestions, specifications, drawings) {
  const manual = new Map(specifications.filter(s => s.sourcePageAudit === 'verified-heading' &&
    s.sourcePageProvenance === 'canonical-index' && Number(s.sourcePage) > 0)
    .map(s => [sectionIdentity(s.sectionNumber), s]));
  const sheets = new Map(drawings.map(sheet => [sheetIdentity(sheet.sheetNumber), sheet]));
  const links = new Map();
  function add(link, building) {
    const sheet = sheets.get(sheetIdentity(link.sheetNumber));
    const section = manual.get(sectionIdentity(link.sectionNumber));
    if (!sheet || !section || ['rejected', 'historical'].includes(link.status)) return;
    const key = sheet.sheetNumber + '|' + sectionIdentity(section.sectionNumber);
    if (links.has(key)) return;
    const pageNumber = Number(sheet.pageNumber || sheet.pdfPageNumber || sheet.sourcePage);
    if (building && (sheet.sourceFileName !== building.sourceFileName ||
        pageNumber !== link.pageNumber || sheetIdentity(sheet.buildingId) !== sheetIdentity(building.buildingId))) return;
    links.set(key, {
      sheetNumber: sheet.sheetNumber, buildingId: sheet.buildingId, pageNumber,
      drawingDocumentId: sheet.documentId || sheet.drawingSetId, drawingPageId: sheet.pageId,
      sourceFileName: sheet.sourceFileName, sectionNumber: section.sectionNumber,
      sectionTitle: section.title, specificationDocumentId: section.sourceDocumentId,
      origin: building ? 'pdf-citation' : 'drawing-type-inference',
      relationshipType: building ? 'REFERENCES' : 'RELATED',
      status: building ? 'referenced' : 'suggested',
      evidenceText: building ? link.evidenceText : ''
    });
  }
  for (const building of index?.buildings || []) {
    for (const link of building.citations) add(link, building);
  }
  for (const link of suggestions) add(link, null);
  return [...links.values()];
}

export async function withDrawingCitations(suggestions, specifications, drawings, onUnavailable) {
  try {
    const response = await fetch('project-data/bedford/relationships/drawing-spec-citations.json',{cache:'no-cache'});
    if (!response.ok) throw new Error('Drawing citation index unavailable');
    const index = await response.json();
    if (index?.version !== 1 || !Array.isArray(index.buildings)) throw new Error('Invalid drawing citation index');
    return mergeDrawingCitations(index, suggestions, specifications, drawings);
  } catch (error) {
    console.warn('Drawing citations unavailable', error);
    for (const id of new Set(drawings.map(sheet => sheet.buildingId))) onUnavailable?.(id);
    return mergeDrawingCitations(null, suggestions, specifications, drawings);
  }
}
