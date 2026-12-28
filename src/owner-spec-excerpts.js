// Extracts search excerpts from indexed specifications. Text search is not a legal determination.
const tokens=s=>(String(s||'').toLowerCase().match(/[a-z]{4,}/g)||[]).filter(w=>!new Set(['building','construction','start','work','meeting','install','preparatory','activity','before']).has(w));
export function specificationExcerpts(activity,sections,{maxSections=4,maxExcerpts=2}={}){
 const terms=[...new Set(tokens(activity.name))];if(!terms.length)return [];
 return (sections||[]).map(section=>{
  const paragraphs=String(section.text||'').split(/\n\s*\n/).map(s=>s.replace(/\s+/g,' ').trim()).filter(s=>s.length>=45&&s.length<=1800);
  const excerpts=paragraphs.map((text,i)=>{const t=text.toLowerCase();const matched=terms.filter(w=>new RegExp('\\b'+w+'\\b','i').test(t));return {text:text.slice(0,520),matched,score:matched.length,index:i};}).filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,maxExcerpts);
  return {sectionNumber:section.sectionNumber,title:section.title,startPage:section.startPage,endPage:section.endPage,excerpts,score:excerpts.reduce((n,x)=>n+x.score,0)};
 }).filter(s=>s.score).sort((a,b)=>b.score-a.score).slice(0,maxSections);
}
