import {recordBuildingEvidence,explicitBuildings} from './building-source-scope.js';
import { listBedfordBuildingWorkspaceRecords } from './workspace-registry.js';
import { BUILDING_61_DRAWING_CATALOG, BUILDING_62_DRAWING_CATALOG } from './building-61-drawing-catalog.js';
import { BUILDING_MCR_DRAWING_CATALOG } from './building-MCR-drawing-catalog.js';

const catalogs = { '61': BUILDING_61_DRAWING_CATALOG, '62': BUILDING_62_DRAWING_CATALOG, MCR: BUILDING_MCR_DRAWING_CATALOG };
const text = value => String(value ?? '').trim();
const relationshipBuildingMatch = (link, id) => {
  if (!id) return false;
  const owner = text(link?.buildingId).toUpperCase();
  if (owner) return owner === id;
  const sheet = text(link?.sheetNumber).toUpperCase();
  const page = text(link?.drawingPageId).toUpperCase();
  // A prefix match on "1" also picked up 10, 12, 13 and 17_29.
  const code = id === 'CRESCENT-HOUSE' ? 'BCH' : id.replace(/-/g, '_').padStart(2, '0');
  const fileToken = ['MCR','CRESCENT-HOUSE','SITE'].includes(id) ? code : 'B' + code;
  if (page.includes('.' + fileToken + '.')) return true;
  if (id === 'SITE') return false;
  return [code, id].some(prefix => sheet.startsWith(prefix) && /^[A-Z]/.test(sheet.slice(prefix.length)));
};

export function buildingKnowledgeScope(buildingId = '', { documents = [], records = [], milestones = [], rooms = [], specifications = [], drawingRelationships = [] } = {}) {
  const id = text(buildingId).replace(/^B(?=\d)/i, '').replace(/^0+(?=\d)/,'').toUpperCase();
  const workspace = listBedfordBuildingWorkspaceRecords().find(item => item.buildingId === id) || null;
  const sheets = catalogs[id] || [];
  const sheetIds = new Set(sheets.map(item => text(item.sheetNumber).toUpperCase()));
  const relationships = drawingRelationships.filter(link => relationshipBuildingMatch(link, id));
  const specificationMap = new Map(specifications.map(item => [text(item.sectionNumber).replace(/\s+/g, ' '), item]));
  const scopedSpecifications = [...new Set(relationships.map(link => text(link.sectionNumber).replace(/\s+/g, ' ')).filter(Boolean))]
    .map(sectionNumber => specificationMap.get(sectionNumber) || { sectionNumber })
    .filter(item => text(item.sectionNumber));
  const related = value => recordBuildingEvidence(value,id).direct;
  return {
    buildingId: id,
    workspace,
    drawings: sheets,
    documents: documents.filter(document => { const evidence=recordBuildingEvidence({...document,normalized:{location:document.location||'',title:[document.name,document.title,document.sourceFileName].filter(Boolean).join(' ')}},id); return evidence.direct||evidence.mentioned; }),
    records: records.filter(record => related(record)),
    schedule: [...records.filter(record => record.recordType === 'schedule-activity' && related(record)), ...milestones.filter(item => /schedule/i.test(item.category || '') && related(item))],
    rooms: rooms.filter(room => text(room.building || room.pmisBuilding).replace(/^BUILDING\s*/i, '') === id),
    relationships,
    specifications: scopedSpecifications,
    sheetIds
  };
}

export function resolveBuildingKnowledge(buildingId, options = {}) {
  const scope = buildingKnowledgeScope(buildingId, options);
  return { ...scope, all: [...scope.documents, ...scope.drawings, ...scope.specifications, ...scope.records, ...scope.schedule, ...scope.rooms] };
}

const normalizeDiscipline = value => text(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const disciplineTerms = Object.freeze({
  telecommunications: ['telecommunications', 'telecommunication', 'telecom', 'structured cabling', 'network', 'fiber', 'data'],
  hvac: ['hvac', 'mechanical', 'heating', 'cooling', 'ventilation', 'duct'],
  electrical: ['electrical', 'power', 'lighting', 'panelboard'],
  plumbing: ['plumbing', 'domestic water', 'sanitary'],
  architectural: ['architectural', 'door', 'finish', 'glazing', 'ceiling']
});
const recordDisciplineText = item => [item?.discipline, item?.trade, item?.category, item?.drawingType, item?.sheetNumber, item?.drawingPageId, item?.title, item?.name, item?.sectionTitle].filter(Boolean).join(' ').toLowerCase();
const matchesDiscipline = (item, discipline) => {
  const key = normalizeDiscipline(discipline);
  const terms = disciplineTerms[key] || [key];
  if (key === 'telecommunications' && /(?:^|[.:])\d{2}T[-_]\d{3}\b/i.test(text(item?.sheetNumber || item?.drawingPageId))) return true;
  return terms.some(term => recordDisciplineText(item).includes(term));
};

export function buildingDisciplineKnowledgeScope({ projectId = 'bedford', buildingId = '', discipline = '', documents = [], records = [], milestones = [], rooms = [], specifications = [], drawingRelationships = [] } = {}) {
  const scope = buildingKnowledgeScope(buildingId, { documents, records, milestones, rooms, specifications, drawingRelationships });
  const scopedLinks = scope.relationships.filter(link => matchesDiscipline(link, discipline));
  const linkedSheets = new Set(scopedLinks.map(link => text(link.sheetNumber).toUpperCase()).filter(Boolean));
  const drawings = scope.drawings.filter(item => linkedSheets.has(text(item.sheetNumber).toUpperCase()) && matchesDiscipline(item, discipline));
  const specificationKeys = new Set(scopedLinks.map(link => text(link.sectionNumber).replace(/\s+/g, ' ')));
  const scopedSpecifications = scope.specifications.filter(item => specificationKeys.has(text(item.sectionNumber).replace(/\s+/g, ' ')) && (matchesDiscipline(item, discipline) || scopedLinks.some(link => text(link.sectionNumber).replace(/\s+/g, ' ') === text(item.sectionNumber).replace(/\s+/g, ' '))));
  const scopedRecords = scope.records.filter(item => matchesDiscipline(item, discipline));
  const schedule = scope.schedule.filter(item => matchesDiscipline(item, discipline));
  const submittals = scopedRecords.filter(item => item.recordType === 'submittal');
  const notes = scopedRecords.filter(item => item.recordType === 'note' || item.recordType === 'workspace-note');
  const evidence = [...drawings, ...scopedSpecifications, ...submittals, ...schedule, ...notes].flatMap(item => item.sourceDocumentId || item.documentId ? [{ recordType: item.recordType || 'canonical', recordId: item.recordId || item.id || '', sourceDocumentId: item.sourceDocumentId || item.documentId }] : []);
  return { projectId, buildingId: scope.buildingId, discipline: text(discipline), drawings, specifications: scopedSpecifications, submittals, schedule, notes, evidence, counts: { drawings: drawings.length, specifications: scopedSpecifications.length, submittals: submittals.length, schedule: schedule.length, notes: notes.length, evidence: evidence.length } };
}
