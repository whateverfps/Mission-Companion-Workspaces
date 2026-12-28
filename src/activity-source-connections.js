import {effectiveRecord} from './structured-records.js';
import {scheduleWorkspaceActivities} from './p6-schedule-model.js?v=20261224-ui21';
import {buildingRecordLinks,sectionKey} from './workspace-record-links.js';
import {referencedSheets} from './project-records-view.js';
const text=v=>String(v??'').trim();
const boundary=(value,id)=>new RegExp(`(^|[^A-Z0-9_.-])${id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?=$|[^A-Z0-9_.-])`,'i').test(text(value));
const activityFields=d=>[d.scheduleTask,d.activityId,d.scheduleActivityId].filter(Boolean);
/** Strict source-evidence graph. No activity link from title similarity or common building alone. */
export function activitySourceConnections({workspace,activity,records=[],schedule,sections=[],drawings=[]}={}){
 const scoped=new Set(scheduleWorkspaceActivities(workspace,schedule?.activities||[]).map(a=>a.id));
 if(!activity||!scoped.has(activity.id))return {activity:null,linked:[],buildingRecords:[],specifications:[],drawings:[],warning:'Activity is not in this building P6 scope.'};
 const known=new Map(sections.map(s=>[sectionKey(s.sectionNumber),s]));
 const sheets=drawings.filter(d=>d.sheetNumber);
 const buildingIds=new Set(buildingRecordLinks(workspace,records,sections).map(r=>r.recordId));
 const linked=[],buildingRecords=[],specs=new Map(),sheetsFound=new Map();
 for(const record of records){
  if(!['submittal','rfi'].includes(record.recordType))continue;
  const d=effectiveRecord(record).effective||record.normalized||{};
  const direct=activityFields(d).some(field=>boundary(field,activity.id));
  const building=buildingIds.has(record.recordId);
  if(!direct&&!building)continue;
  const spec=known.get(sectionKey(d.specificationSection));
  const matchedSheets=referencedSheets(record,sheets);
  const entry={recordId:record.recordId,type:record.recordType,number:text(d.submittalNumber||d.rfiNumber||record.sourceRecordId),title:text(d.title),status:text(d.status),sourceRow:record.sourceRow,sourceDocumentId:record.sourceDocumentId,relationship:direct?'explicit-activity-field':'building-only',specificationSection:spec?.sectionNumber||'',drawingSheets:matchedSheets.map(x=>x.sheetNumber)};
  if(direct)linked.push(entry);else buildingRecords.push(entry);
  if(spec)specs.set(sectionKey(spec.sectionNumber),spec);
  for(const sheet of matchedSheets)sheetsFound.set(sheet.sheetNumber,sheet);
 }
 return {activity,linked,buildingRecords,specifications:[...specs.values()],drawings:[...sheetsFound.values()],warning:'Explicit activity-field references are source citations, not verified prerequisites or schedule impact. Other records share a building only. Specification and drawing references come from record fields, not confirmed applicability.'};
}
