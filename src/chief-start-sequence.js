import {day} from './schedule-dates.js';

// A general word such as "abatement" cannot disambiguate two different hazards.
const topics=[
 ['lead abatement',/\b(?:lead(?![- ]time)|lbp)\b/i],
 ['asbestos abatement',/\b(?:asbestos|acm|glove[- ]?bags?)\b/i],
 ['abatement',/\b(?:abatement|abate|asbestos|lbp|acm)\b/i],
 ['barrier work',/\b(?:barriers?|partitions?)\b/i],
 ['infection control',/\b(?:i[cr][cr]a|infection control)\b/i],
 ['demolition',/\bdemo(?:lition)?\b/i],
 ['duct bank work',/\bduct[- ]?banks?\b/i],
 ['excavation',/\b(?:excavat\w*|trench\w*|dig|digging)\b/i],
 ['firestopping',/\bfire[- ]?stop\w*\b/i],
 ['fiber work',/\bfib(?:er|re)\b/i],
 ['cabling',/\b(?:cabling|cables?)\b/i],
 ['electrical work',/\belectrical\b/i],
 ['commissioning',/\bcommissioning\b/i],
 ['testing',/\btest(?:s|ing)?\b/i],
 ['cutover',/\bcut[- ]?over\b/i],
 ['painting',/\bpaint(?:ing)?\b/i],
 ['plumbing',/\bplumbing\b/i],
 ['HVAC work',/\bhvac\b/i]
];
export function workTopic(question){
 const matches=topics.filter(([,pattern])=>pattern.test(question));
 if(matches.length && matches[0]===topics[0]&&matches[1]===topics[1]){
  return {label:'lead and asbestos abatement',test:s=>topics[0][1].test(s)||topics[1][1].test(s)};
 }
 if(!matches.length)return null;
 const [label,pattern]=matches[0];
 return {label,test:s=>pattern.test(s)};
}
export function isPreparation(name){
 return /\b(?:submitt?\w*|meeting|preparatory|aha|review|approv\w*|plan|assessment|notice|documentation|permit)\b/i.test(name);
}
const work=/\b(?:barriers?|abatement|asbestos|lead|demolition|demo|make safe|preparatory|aha|icra|pcra)\b/i;
export function proposedStartSequence({activities=[],building='',from='',end='',question=''}){
 const topic=workTopic(question);
 const rows=activities.filter(a=>String(a.building||'').toUpperCase()===String(building).toUpperCase()&&day(a.start)&&day(a.finish)&&day(a.start)<=end&&day(a.finish)>=from);
 const relevant=rows.filter(a=>topic?topic.test(a.name):work.test(a.name));
 const ordered=relevant.sort((a,b)=>day(a.start).localeCompare(day(b.start))||Number(a.row||0)-Number(b.row||0));
 const preparation=ordered.filter(a=>isPreparation(a.name));
 const execution=ordered.filter(a=>!isPreparation(a.name));
 return {ordered,preparation,execution,found:ordered.length>0};
}
