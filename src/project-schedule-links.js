import { effectiveRecord } from './structured-records.js';
const text = value => String(value ?? '').trim();
const tokens = value => [...new Set(text(value).toLowerCase().match(/[a-z0-9]+/g) || [])].filter(token => token.length >= 4 && !['building','project','request','information','schedule','general','review','submit','submittal','work','status','construction'].includes(token));
const locationKey = value => { const v = text(value); const m = v.match(/\b(?:building|bldg\.?|bldg-|b)\s*[-#:]?\s*(\d{1,2})\b/i); return m ? m[1].padStart(2,'0') : /\b(?:MCR|main computer room)\b/i.test(v) ? 'MCR' : ''; };
const activityBuilding = item => { const m = text(item.id).match(/^BFV\.(\d{1,2})\./i); return m ? m[1].padStart(2,'0') : locationKey(item.name); };
export function linkProjectRecordToSchedule(record, snapshot, { maxCandidates = 8 } = {}) {
 const data = effectiveRecord(record).effective || record.normalized || {};
 const activities = snapshot?.activities || [];
 const references = [data.activityId, data.scheduleTask, data.scheduleActivityId, data.drawingReference, data.question, data.response, data.title, data.description].map(text).filter(Boolean);
 const explicit = activities.filter(activity => references.some(ref => new RegExp(`(^|[^a-zA-Z0-9_.-])${activity.id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?=$|[^a-zA-Z0-9_.-])`, 'i').test(ref)));
 const directIds = new Set(explicit.map(a=>a.id));
 const key = locationKey(data.location);
 const words = tokens([data.title, data.question, data.description].join(' '));
 const candidates = activities.filter(a => !directIds.has(a.id)).map(activity => {
   const building = activityBuilding(activity);
   if (key && building && key !== building) return null;
   const haystack = `${activity.name} ${activity.wbs}`.toLowerCase();
   const matched = words.filter(token => new RegExp(`\\b${token}\\b`, 'i').test(haystack));
   if (matched.length < 2) return null;
   return { activity, matchedTerms: matched, score: matched.length + (key && key === building ? 2 : 0), relationship: 'Possible text/location match — requires verification' };
 }).filter(Boolean).sort((a,b)=>b.score-a.score || a.activity.id.localeCompare(b.activity.id)).slice(0,maxCandidates);
 return { confirmed: explicit.map(activity=>({activity,relationship:'Explicit activity ID cited in record'})), candidates, locationKey:key, hasVerifiedScheduleImpact:false };
}
