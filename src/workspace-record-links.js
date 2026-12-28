import {effectiveRecord} from './structured-records.js';
import {explicitBuildings,buildingId,matchesBuilding} from './building-source-scope.js?v=20261224-ui25';
const text=x=>String(x??'').trim();
export const sectionKey=value=>text(value).split(/\s+[-–—]\s+/)[0].replace(/\s/g,'').toUpperCase();
export function buildingRecordLinks(workspace,records=[],canonicalSections=[]){
 const key=buildingId(workspace?.buildingId||workspace?.id);const known=new Set(canonicalSections.map(s=>sectionKey(s.sectionNumber)));
 return records.filter(r=>['submittal','rfi'].includes(r.recordType)).flatMap(record=>{
  const d=effectiveRecord(record).effective||{};
  const locations=explicitBuildings(d.location),titles=explicitBuildings([d.title,d.description,d.question,d.drawingReference].join(' '));
  const direct=matchesBuilding(locations,key),mentioned=matchesBuilding(titles,key);
  if(!direct&&!mentioned)return [];
  const spec=sectionKey(d.specificationSection);
  return [{recordId:record.recordId,recordType:record.recordType,sourceRecordId:record.sourceRecordId,sourceDocumentId:record.sourceDocumentId,sourceRow:record.sourceRow||null,title:text(d.title),status:text(d.status),buildingId:key,relationship:direct?'explicit-location':'title-or-reference',specificationSection:spec,sectionInContract:!!spec&&known.has(spec),scheduleActivityId:text(d.scheduleTask),scheduleRelationship:text(d.scheduleTask)?'source-field-unverified':'none'}];
 });
}
