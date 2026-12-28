const text = value => String(value ?? '').trim();
const compact = value => text(value).toLowerCase().replace(/[^a-z0-9]/g, '');
const sectionKey = value => text(value).split(' - ')[0].replace(/\s+/g, ' ');

function searchable(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return Object.values(value).map(searchable).join(' ');
  return text(value);
}

function scoreResult(result, query) {
  const needle = text(query).toLowerCase();
  const compactNeedle = compact(query);
  const identifier = text(result.identifier).toLowerCase();
  const title = text(result.title).toLowerCase();
  const body = text(result.searchText).toLowerCase();
  let score = 0;
  if (identifier === needle) score += 1000;
  if (compactNeedle && compact(identifier) === compactNeedle) score += 850;
  if (title === needle) score += 700;
  if (identifier.includes(needle)) score += 500;
  if (title.includes(needle)) score += 300;
  if (body.includes(needle)) score += 100;
  return score;
}

export function buildProjectKnowledgeResults({ query = '', documents = [], drawings = [], specifications = [], records = [], workspaces = [], notes = [] } = {}) {
  const needle = text(query);
  if (!needle) return [];
  const results = [];
  const add = (type, identifier, title, context, searchText, target) => {
    const result = { type, identifier: text(identifier), title: text(title) || text(identifier), context: text(context), searchText: searchable(searchText), target };
    if (result.identifier || result.title) results.push({ ...result, score: scoreResult(result, needle) });
  };
  workspaces.forEach(item => add('WORKSPACE', item.name || item.title || item.buildingName || item.id || item.workspaceId, item.name || item.title, `${item.buildingName || ''} ${item.buildingId || ''}`, item, { kind: 'workspace', id: item.id }));
  drawings.forEach(item => add('DRAWING', item.sheetNumber || item.sheetId || item.pageId, item.title || item.sheetTitle, `${item.discipline || ''} · ${item.sourceFileName || ''}`, item, { kind: 'drawing', id: item.sheetId || item.pageId || item.sheetNumber }));
  specifications.forEach(item => add('SPECIFICATION', item.sectionNumber, item.title || item.indexedTitle, `${item.sourceDocumentId || ''} · ${item.sourcePage ? `Page ${item.sourcePage}` : 'Indexed content'}`, item, { kind: 'specification', id: item.sectionNumber, documentId: item.sourceDocumentId || '' }));
  records.forEach(item => {
    const normalized = item.normalized || {};
    const type = item.recordType === 'submittal' ? 'SUBMITTAL' : item.recordType === 'schedule-activity' ? 'SCHEDULE' : text(item.recordType).toUpperCase() || 'RECORD';
    const identifier = normalized.rfiNumber || normalized.submittalNumber || normalized.activityId || item.recordId;
    add(type, identifier, normalized.title || normalized.name || normalized.rfiNumber || normalized.submittalNumber || normalized.activityId, `${item.sourceDocumentId || 'Authoritative project record'}${item.sourceRow ? ` · Source row ${item.sourceRow}` : ''}`, item, { kind: 'record', id: item.recordId, recordType: item.recordType });
  });
  documents.forEach(item => add('DOCUMENT', item.title || item.name || item.id, item.title || item.name, `${item.category || item.documentType || 'Source document'} · ${item.sourceStatus || 'Availability not reported'}`, item, { kind: 'document', id: item.id }));
  notes.forEach(item => add('NOTE', item.id, item.text, `${item.workspaceId || ''} · Mission Companion Note`, item, { kind: 'note', id: item.id, workspaceId: item.workspaceId }));
  return results.filter(item => item.score > 0).sort((a, b) => b.score - a.score || a.type.localeCompare(b.type) || a.title.localeCompare(b.title)).map(({ searchText, ...item }) => item);
}

export function buildProjectKnowledgeDetail({ target = {}, specifications = [], drawings = [], records = [], workspaces = [], relationships = [] } = {}) {
  const supportedLinks = relationships.filter(link => {
    if (link.status !== 'related' || link.evidenceLevel !== 'SUPPORTED' || link.origin !== 'drawing-text-reference') return false;
    const referencedSheet = text(link.reason).match(/shown on ([A-Z0-9-]+)/i)?.[1]?.toUpperCase();
    return !referencedSheet || referencedSheet === text(link.sheetNumber).toUpperCase();
  });
  const relatedLinks = section => supportedLinks.filter(link => sectionKey(link.sectionNumber) === sectionKey(section));
  const drawingItems = section => relatedLinks(section).map(link => drawings.find(item => String(item.sheetNumber || '').toUpperCase() === String(link.sheetNumber || '').toUpperCase())).filter(Boolean);
  const workspaceItems = drawingItems(target.kind === 'specification' ? target.id : target.record?.normalized?.specificationSection).map(drawing => workspaces.find(item => {
    const buildingId = String(item.buildingId || '').toUpperCase();
    return buildingId && String(drawing.sheetNumber || '').toUpperCase().startsWith(buildingId);
  })).filter(Boolean);
  if (target.kind === 'specification') {
    const specification = specifications.find(item => String(item.sectionNumber) === String(target.id)) || target.record || null;
    const section = specification?.sectionNumber || target.id;
    return { kind: 'specification', record: specification, drawings: drawingItems(section), submittals: records.filter(item => item.recordType === 'submittal' && sectionKey(item.normalized?.specificationSection) === sectionKey(section)), workspaces: [...new Map(workspaceItems.map(item => [item.id, item])).values()] };
  }
  if (target.kind === 'record') {
    const record = target.record || records.find(item => item.recordId === target.id) || null;
    const section = record?.normalized?.specificationSection || '';
    return { kind: 'submittal', record, specification: specifications.find(item => sectionKey(item.sectionNumber) === sectionKey(section)) || null, drawings: drawingItems(section), workspaces: [...new Map(workspaceItems.map(item => [item.id, item])).values()] };
  }
  return null;
}
