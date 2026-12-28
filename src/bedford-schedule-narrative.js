const ACTIVITY_ID = /\bBFV\.[A-Za-z0-9.-]+\b/g;
const DATE = /^\d{1,2}[-/]\w{3,9}[-/]\d{2,4}$/;

const text = value => String(value ?? '').replace(/&#x20;/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
export function formatScheduleDate(value) {
  const match = text(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return text(value);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
}
const cells = chunk => chunk.split(/\r?\n/)
  .map(line => text(line.replace(/^\s*\|\s*/, '').replace(/\s*\|\s*$/, '')))
  .filter(value => value && !/^[-| ]+$/.test(value) && !/^activity id$/i.test(value) && !/^description$/i.test(value) && !/^od$/i.test(value) && !/^rd$/i.test(value) && !/^start$/i.test(value) && !/^finish$/i.test(value) && !/^total float$/i.test(value));

function buildingFor(name) {
  const value = text(name).toUpperCase();
  if (/\b(?:BLDG\.?|BUILDING)\s*61\b|\bB61\b/.test(value)) return '61';
  if (/\b(?:BLDG\.?|BUILDING)\s*62\b|\bB62\b/.test(value)) return '62';
  if (/\bMCR\b|MAIN COMPUTER ROOM/.test(value)) return 'MCR';
  return '';
}

function parseDate(value) {
  const raw = text(value);
  if (!raw || !DATE.test(raw)) return '';
  const match = raw.match(/^(\d{1,2})[-/]([A-Za-z]+)[-/](\d{2,4})$/);
  if (!match) return raw;
  const months = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
  const month = months[match[2].slice(0, 3).toLowerCase()] || '';
  const year = match[3].length === 2 ? `20${match[3]}` : match[3];
  return month ? `${year}-${month}-${match[1].padStart(2, '0')}` : raw;
}

export function parseBedfordScheduleNarrative(markdown = '', { sourceDocumentId = 'bedford-interim-schedule-narrative-2026-09-03', sourceDocument = 'VA Bedford EHRM Infrastructure Upgrades - Interim Schedule Narrative.doc', indexedRepresentation = 'Interim Schedule Narrative Report - 2026-09-03.md', dataDate = '2026-07-09', preparedDate = '2026-09-03' } = {}) {
  const source = String(markdown || '');
  const matches = [...source.matchAll(ACTIVITY_ID)];
  const records = [];
  for (let index = 0; index < matches.length; index += 1) {
    const activityId = matches[index][0];
    const chunk = source.slice(matches[index].index, matches[index + 1]?.index || source.length);
    const values = cells(chunk);
    const firstNumeric = values.findIndex(value => /^\d+(?:\.\d+)?$/.test(value));
    const descriptionValues = firstNumeric > 0 ? values.slice(0, firstNumeric) : values.slice(0, 2);
    const description = text(descriptionValues.join(' '));
    if (!description || !/^BFV\./.test(activityId)) continue;
    const numericValues = firstNumeric > 0 ? values.slice(firstNumeric) : values.slice(2);
    const duration = Number(numericValues[0]);
    const remainingDuration = Number(numericValues[1]);
    const dateValues = numericValues.map(parseDate).filter(Boolean);
    const start = dateValues[0] || '';
    const finish = dateValues[1] || '';
    const dateIndex = numericValues.findIndex(value => parseDate(value));
    const trailingNumbers = numericValues.slice(dateIndex + dateValues.length).map(Number).filter(Number.isFinite);
    const totalFloat = trailingNumbers.at(-1);
    const position = matches[index].index;
    const criticalAt = source.toLowerCase().lastIndexOf('most critical float path', position);
    const nearCriticalAt = source.toLowerCase().lastIndexOf('near critical float path', position);
    const path = nearCriticalAt > criticalAt ? 'NEAR_CRITICAL' : criticalAt >= 0 ? 'CRITICAL' : '';
    const building = buildingFor(description);
    records.push({
      recordType: 'schedule-activity',
      recordId: `bedford:schedule:${activityId}`,
      projectId: 'bedford',
      sourceSystem: 'Bedford interim schedule narrative',
      sourceDocumentId,
      sourceDocument,
      sourceEvidence: { sourceDocument, indexedRepresentation, activityId, evidenceType: 'SCHEDULE_NARRATIVE', dataDate, preparedDate },
      indexedRepresentation,
      sourceRecordId: activityId,
      normalized: {
        activityId, name: description, originalDuration: Number.isFinite(duration) ? duration : null,
        remainingDuration: Number.isFinite(remainingDuration) ? remainingDuration : null,
        start, finish, totalFloat: Number.isFinite(totalFloat) ? totalFloat : null,
        pathClassification: path, location: building ? `Building ${building}` : '', buildingId: building
      },
      reviewState: 'ready'
    });
  }
  const merged = new Map();
  for (const record of records) {
    const previous = merged.get(record.recordId);
    if (!previous) {
      merged.set(record.recordId, record);
      continue;
    }
    const fields = ['name', 'start', 'finish', 'totalFloat', 'pathClassification', 'location', 'buildingId'];
    const score = item => fields.reduce((sum, field) => sum + (item.normalized?.[field] ? 1 : 0), 0);
    const richer = score(record) >= score(previous) ? record : previous;
    const other = richer === record ? previous : record;
    merged.set(record.recordId, {
      ...richer,
      normalized: { ...other.normalized, ...richer.normalized },
      sourceEvidence: { ...other.sourceEvidence, ...richer.sourceEvidence }
    });
  }
  return [...merged.values()];
}

export function classifyBedfordScheduleRecord(record = {}) {
  const buildingId = text(record.normalized?.buildingId || record.normalized?.location);
  return buildingId ? { relationshipType: 'DIRECT', buildingId: buildingId.replace(/^Building\s+/i, '') } : { relationshipType: 'PROJECT_LEVEL', buildingId: '' };
}

export const BEDFORD_SCHEDULE_NARRATIVE_SOURCE = 'project-documents/bedford/schedules/Interim Schedule Narrative Report - 2026-09-03.md';
export const BEDFORD_SCHEDULE_NARRATIVE_DOCUMENT = Object.freeze({
  id: 'bedford-interim-schedule-narrative-2026-09-03',
  projectId: 'bedford',
  name: 'VA Bedford EHRM Infrastructure Upgrades - Interim Schedule Narrative.doc',
  originalFilename: 'VA Bedford EHRM Infrastructure Upgrades - Interim Schedule Narrative.doc',
  indexedRepresentation: 'Interim Schedule Narrative Report - 2026-09-03.md',
  documentType: 'schedule-narrative',
  category: 'Schedule',
  status: 'verified',
  sourceAvailability: 'available'
});

export const BEDFORD_SCHEDULE_NARRATIVE_CONTEXT = {
  sourceDocument: 'Interim Schedule Narrative Report - 2026-09-03.md',
  dataDate: '2026-07-09',
  preparedDate: '2026-09-03',
  contractCompletion: '2028-08-12',
  totalActivities: 114,
  openEndedActivities: 2,
  constraints: 1,
  calendars: ['VA7dnh', 'VA5dwh']
};
