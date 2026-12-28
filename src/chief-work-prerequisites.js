import {day,label} from './schedule-dates.js';

// Explicit planning relationships are candidate checks, NOT contractual requirements.
// A verified requirement must ultimately be linked to its exact governing passage.
const rules=[
 {id:'abatement-aha',activity:/\b(?:asbestos|lead|abatement)\b/i,prerequisite:/\baha\b.*\babatement\b|\babatement\b.*\baha\b/i,kind:'planning-check',question:'Has the work-specific AHA been reviewed and accepted, where required?'},
 {id:'abatement-barrier',activity:/\b(?:asbestos|lead|abatement)\b/i,prerequisite:/\b(?:install|erect|complete)\b.*\b(?:construction|icra)\s+barrier\b/i,kind:'planning-check',question:'Is the applicable barrier installed and accepted before this work?'},
 {id:'abatement-prep',activity:/\b(?:asbestos|lead|abatement)\b/i,prerequisite:/\bpreparatory meeting\b.*\b(?:lead|asbestos|abatement)\b/i,kind:'planning-check',question:'Is the work-specific preparatory meeting documented?'},
 {id:'barrier-plan',activity:/\b(?:install|erect)\b.*\b(?:construction|icra)\s+barrier\b/i,prerequisite:/\b(?:construction|icra)\s+barrier\s+plan\b/i,kind:'planning-check',question:'Is the barrier plan approved for this installation?'}
];
export function identifyWorkPrerequisites({activities=[],question='',from='',end=''}){
 const relevant=activities.filter(a=>day(a.start)&&day(a.finish)&&day(a.start)<=end&&day(a.finish)>=from&&!/^(?:submit|review|approve|prepare|issue|hold|schedule|conduct|attend)\b/i.test(a.name));
 const out=[];
 for(const target of relevant){
  for(const rule of rules){
   if(!rule.activity.test(target.name))continue;
   const candidates=activities.filter(a=>a!==target&&rule.prerequisite.test(a.name));
   const preceding=candidates.filter(a=>day(a.finish)&&day(target.start)&&day(a.finish)<=day(target.start));
   const conflicts=candidates.filter(a=>day(a.finish)&&day(target.start)&&day(a.finish)>day(target.start));
   out.push({id:`${target.row||target.name}:${rule.id}`,target:{row:target.row,name:target.name,start:day(target.start)},kind:rule.kind,question:rule.question,sourceCandidates:candidates.map(c=>({row:c.row,name:c.name,start:day(c.start),finish:day(c.finish)})),status:conflicts.length?'planning-date-conflict':candidates.length?'unverified':'not-found',description:conflicts.length?`Lookahead shows ${conflicts.map(c=>c.name).join('; ')} finishing after ${label(target.start)}. This is a possible sequencing conflict, not proof of a violated requirement.`:preceding.length?'Candidate preparatory work is scheduled before the activity; completion and approval are unverified.':'No matching prerequisite activity was found in this lookahead; that does not prove it is absent or required.'});
  }
 }
 return out;
}
