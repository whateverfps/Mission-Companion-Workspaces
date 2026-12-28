// Exact extracted passage checks. Section relevance is not work applicability.
const CLAUSES=[
 {section:'02 82 11',paragraph:'2.4.1',method:'Class I negative pressure enclosure asbestos abatement'},
 {section:'02 82 13.13',paragraph:'2.5.1',method:'Glovebag asbestos abatement'}
];
export function findAbatementClauses(sections=[],question=''){
 if(!/abatement|asbestos|lead|start|begin|proceed/i.test(question))return [];
 return CLAUSES.flatMap(rule=>{
  const section=sections.find(s=>String(s.sectionNumber||'').replace(/\s/g,'')===rule.section.replace(/\s/g,''));
  const body=String(section?.indexedContent||section?.text||'');
  const re=/Submit to the VA a minimum of 14 days prior to the pre-start meeting the following for review\s+and approval\. Meeting this requirement is a prerequisite for the pre-start meeting for this project:/i;
  const m=re.exec(body);if(!m)return [];
  return [{...rule,exactText:m[0].replace(/\s+/g,' ').trim(),sourceDocumentId:section.sourceDocumentId||'bedford-specification-manual',sourcePage:section.sourcePage||null,sourcePageAudit:section.sourcePageAudit||'not-checked',status:'verified-text-not-applicability',note:'This clause governs the pre-start meeting submittal lead time for this abatement method; it does not by itself establish which method Building 61 uses or the date of the meeting.'}];
 });
}
