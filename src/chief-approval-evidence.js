import {effectiveRecord} from './structured-records.js';
import {matchesBuilding} from './building-source-scope.js';
import {explicitScope} from './workspace-rfi-links.js';
const text=x=>String(x??'').trim();
const terms=s=>new Set((text(s).toLowerCase().match(/[a-z]{4,}/g)||[]).filter(x=>!['building','project','work','construction','submitted','submittal','general'].includes(x)));
export function assessApprovalEvidence({records=[],building='',work='',section=''}){
 const result=[];const scope=text(building).toUpperCase();const requested=terms(work);
 for(const record of records){
  if(record.recordType!=='submittal')continue;
  const d=effectiveRecord(record).effective||{};
  const location=explicitScope(d.location);
  const direct=scope&&matchesBuilding(location,scope);
  const named=scope&&matchesBuilding(explicitScope(d.title),scope);
  const sectionMatch=section&&text(d.specificationSection).replace(/\s/g,'')===text(section).replace(/\s/g,'');
  const haystack=terms([d.title,d.description].join(' '));
  const workTerms=[...requested].filter(t=>/abatement|asbestos|lead|barrier|hazard|aha|glovebag|enclosure/.test(t));
  const topic=workTerms.length&&workTerms.some(t=>haystack.has(t));
  if(!direct&&!named&&!sectionMatch&&!topic)continue;
  const status=text(d.status);const approved=/^(?:A|AAN|approved|approved as noted)$/i.test(status);
  const explicit=Boolean(direct&&topic);
  result.push({recordId:record.recordId,number:text(d.submittalNumber),title:text(d.title),status:status||'not reported',approved,scope:direct?'explicit-building':named?'building-in-title':sectionMatch?'same-spec-section':'topic-only',workLink:explicit?'building-and-topic':'unverified',sourceRow:record.sourceRow||null,conclusion:explicit&&approved?'A related, building-identified submittal has an approved status in the imported register; verify its scope, revision, and signed approval.':'No verified work-specific approval is established by this record.'});
 }
 return result.sort((a,b)=>Number(b.workLink==='building-and-topic')-Number(a.workLink==='building-and-topic')).slice(0,12);
}
