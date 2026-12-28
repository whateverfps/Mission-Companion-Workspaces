import {projectToday} from './schedule-dates.js';
import { areaName, p6Area, searchP6Activities } from './p6-schedule-model.js?v=20261224-ui23';
const day = value => String(value || '').slice(0,10);
const days = (a,b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`))/86400000);
const building = item => areaName(p6Area(item)) || 'Project-wide / unspecified';
export function analyzeP6Schedule(snapshot, { today = projectToday(), lookaheadDays = 21 } = {}) {
 const activities = snapshot?.activities || []; const relationships = snapshot?.relationships || [];
 const asOf = day(today), horizon = new Date(`${asOf}T12:00:00Z`); horizon.setUTCDate(horizon.getUTCDate()+lookaheadDays); const until = horizon.toISOString().slice(0,10);
 const isDone = item => item.actualFinish || /^(completed?|finished|closed)$/i.test(item.status || '');
 const overdue = activities.filter(a => !isDone(a) && day(a.finish) && day(a.finish)<asOf);
 const activeWindow = activities.filter(a => !isDone(a) && day(a.start) && day(a.start)<=asOf && day(a.finish)>=asOf);
 const starting = activities.filter(a => !isDone(a) && day(a.start)>=asOf && day(a.start)<=until);
 const finishing = activities.filter(a => !isDone(a) && day(a.finish)>=asOf && day(a.finish)<=until);
 const milestones = activities.filter(a => /\b(?:substantial completion|final completion|oit activation|cutover|commissioning)\b/i.test(a.name || '')).sort((a,b)=>day(a.finish).localeCompare(day(b.finish)));
 const ids = new Set(activities.map(a=>a.id)); const predecessorCount = new Map(), successorCount = new Map();
 for(const r of relationships){if(!ids.has(r.predecessor)&&!ids.has(r.successor))continue;predecessorCount.set(r.successor,(predecessorCount.get(r.successor)||0)+1);successorCount.set(r.predecessor,(successorCount.get(r.predecessor)||0)+1);}
 const openStarts = activities.filter(a=>!predecessorCount.has(a.id)); const openFinishes = activities.filter(a=>!successorCount.has(a.id));
 const byBuilding = [...activities.reduce((map,a)=>{const key=building(a);map.set(key,(map.get(key)||0)+1);return map;},new Map())].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count);
 const unusual = relationships.filter(r=>!['FS','SS','FF','SF'].includes(String(r.type).replace(/^PR_/,'')));
 const warnings = [];
 if(activities.length && activities.every(a=>/not started/i.test(a.status||'')))warnings.push('All activities are marked Not Started. Past-due dates are schedule exceptions, not verified field delays.');
 if(openStarts.length || openFinishes.length)warnings.push(`Logic check: ${openStarts.length} activities have no predecessor and ${openFinishes.length} have no successor; some may be intentional milestones or boundaries.`);
 if(unusual.length)warnings.push(`${unusual.length} relationships use unrecognized types.`);
 return { asOf, until, lookaheadDays, total:activities.length, overdue, activeWindow, starting, finishing, milestones, openStarts, openFinishes, byBuilding, warnings, days, search: opts=>searchP6Activities(snapshot,opts) };
}
export function scheduleImpactTrace(snapshot, activityId, { maxDepth=4, maxNodes=250 }={}) {
 const index=new Map((snapshot?.activities||[]).map(a=>[a.id,a]));const outgoing=new Map();
 for(const link of snapshot?.relationships||[]){if(!outgoing.has(link.predecessor))outgoing.set(link.predecessor,[]);outgoing.get(link.predecessor).push(link);}
 const seen=new Set([activityId]), queue=[{id:activityId,depth:0}], affected=[];
 while(queue.length && affected.length<maxNodes){const current=queue.shift();if(current.depth>=maxDepth)continue;for(const link of outgoing.get(current.id)||[]){if(seen.has(link.successor))continue;seen.add(link.successor);affected.push({activity:index.get(link.successor)||null,relationship:link,depth:current.depth+1});queue.push({id:link.successor,depth:current.depth+1});if(affected.length>=maxNodes)break;}}
 return { root:index.get(activityId)||null, affected, truncated:queue.length>0 || affected.length>=maxNodes, maxDepth, maxNodes };
}
