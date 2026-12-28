import {explicitBuildings,buildingId,matchesBuilding} from './building-source-scope.js?v=20261224-ui25';
import { effectiveRecord } from './structured-records.js';
const text = value => String(value ?? '').trim();
const buildingKey = workspace => buildingId(workspace?.buildingId || workspace?.id || '');
export const explicitScope = explicitBuildings;
export function workspaceRfiLinks(workspace, records = []) {
  const key = buildingKey(workspace);
  if (!key) return [];
  return records.filter(record => record.recordType === 'rfi').flatMap(record => {
    const data = effectiveRecord(record).effective || record.normalized || {};
    const location = explicitScope(data.location);
    const title = explicitScope(data.title);
    const references = explicitScope(`${data.drawingReference || ''} ${data.specificationSection || ''}`);
    const source = [data.title,data.drawingReference,data.question].join(' ').toUpperCase();
    const tokens = new Set((source.match(/\b(?:MCR|\d{1,3})[A-Z]{1,4}[- ]?\d{3}(?:\.\d+)?[A-Z]?\b/g)||[]).map(v=>v.replace(/[- ]/g,'')));
    const sheet = workspace.sourceSheets?.some(s=>tokens.has(text(s.sheetNumber||s).toUpperCase().replace(/[- ]/g,'')));
    const direct = matchesBuilding(location,key);
    const related = !direct && (matchesBuilding(title,key) || matchesBuilding(references,key) || !!sheet);
    if (!direct && !related) return [];
    return [{ recordId: record.recordId, number: text(data.rfiNumber), title: text(data.title), status: text(data.status) || 'Not reported', owner: text(data.responsibleParty), location: text(data.location), relationship: direct ? 'Direct location match' : 'Mentioned in title/reference — verify scope', direct, sourceDocumentId: record.sourceDocumentId || '', sourceRow: record.sourceRow || null }];
  });
}
