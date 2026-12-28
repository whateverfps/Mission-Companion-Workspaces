import {scheduleWorkspaceActivities} from './p6-schedule-model.js';
const stop=new Set(['building','bldg','submittal','submission','review','general','plan','plans','detail','details','work','system','systems','project','bedford','requirements','installation','construction','equipment','material','materials','proposed','shop','drawing','drawings','specification','specifications','phase','scope','area','site']);
const terms=s=>[...new Set(String(s||'').toLowerCase().match(/[a-z][a-z0-9-]{3,}/g)||[])].filter(x=>!stop.has(x));
const sections=s=>String(s||'').match(/\b\d{2}\s?\d{2}\s?\d{2}\b/g)||[];
export function proposeSubmittalActivityCandidates({submittal,workspace,schedule,limit=4}={}){
 const activities=scheduleWorkspaceActivities(workspace,schedule?.activities||[]);
 const words=terms(submittal?.title);
 const spec=sections(submittal?.specificationSection);
 return activities.map(a=>{
  const hay=new Set(terms(`${a.name} ${a.wbs}`));
  const matches=words.filter(t=>hay.has(t));
  const specMatches=spec.filter(x=>`${a.name} ${a.wbs}`.includes(x));
  const score=matches.length*2+specMatches.length*3;
  if(score<4||matches.length<2)return null;
  return {activityId:a.id,activityName:a.name,start:a.start,finish:a.finish,matchedTerms:matches,matchedSections:specMatches,score,classification:'Candidate only — requires manual confirmation'};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||a.activityId.localeCompare(b.activityId)).slice(0,limit);
}
export function validateSubmittalActivityDecision({submittalId,activityId,workspace,schedule,decision,reviewer,reason}={}){
 if(!['confirmed','rejected'].includes(decision))throw Error('Invalid review decision');
 if(!String(reviewer||'').trim()||!String(reason||'').trim())throw Error('Reviewer and reason are required');
 const activity=scheduleWorkspaceActivities(workspace,schedule?.activities||[]).find(a=>a.id===activityId);
 if(!activity||!submittalId)throw Error('Activity and submittal must be valid in this building');
 return {submittalId,activityId,workspaceId:workspace.id,decision,reviewer:reviewer.trim(),reason:reason.trim(),reviewedAt:new Date().toISOString(),evidenceType:'Human review — not contract approval'};
}
