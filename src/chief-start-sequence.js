import {day} from './schedule-dates.js';
const work=/\b(?:barrier|abatement|asbestos|lead|demolition|demo|make safe|preparatory|aha|icra|pcra)\b/i;
const prep=/\b(?:submit|meeting|preparatory|aha|icra|pcra)\b/i;
/** Contractor work plans are presented separately from P6; neither establishes actual progress. */
export function proposedStartSequence({activities=[],building='',from='',end='',question=''}){
 const explicit=/\b(?:abatement|asbestos|lead)\b/i.test(question)?/abatement|asbestos|lead/i:/\bbarrier\b/i.test(question)?/barrier/i:null;
 const rows=activities.filter(a=>String(a.building||'').toUpperCase()===String(building).toUpperCase()&&day(a.start)&&day(a.finish)&&day(a.start)<=end&&day(a.finish)>=from);
 const relevant=rows.filter(a=>explicit?explicit.test(a.name):work.test(a.name));
 const ordered=relevant.sort((a,b)=>day(a.start).localeCompare(day(b.start))||Number(a.row||0)-Number(b.row||0));
 const preparation=ordered.filter(a=>prep.test(a.name));
 const execution=ordered.filter(a=>!prep.test(a.name));
 return {ordered,preparation,execution,found:ordered.length>0};
}
