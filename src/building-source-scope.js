/** Evidence-based building identity. Bare numbers and generic specification sections do not prove building scope. */
export const buildingId = value => String(value??'').trim().replace(/^building[-\s]*/i,'').replace(/^bldg\.?\s*/i,'').toUpperCase();
export function matchesBuilding(ids, key) {
  return (/^\d+[A-Z]?(-\d+[A-Z]?)+$/.test(key) ? key.split('-') : [key]).some(id=>ids.includes(id));
}
export function explicitBuildings(value='') {
  const source=String(value??'');const result=new Set();
  for(const m of source.matchAll(/\b(?:building|bldg\.?|bldg[- ]|bldg#)\s*[-#: ]?\s*(\d{1,3}[a-z]?)\b/gi))result.add(m[1].toUpperCase());
  for(const m of source.matchAll(/\bB(\d{1,3}[a-z]?)\b/gi))result.add(m[1].toUpperCase());
  for(const m of source.matchAll(/\b(?:MCR|main computer room)\b/gi))result.add('MCR');
  for(const m of source.matchAll(/\b(?:buildings?|bldgs?\.?)\s*#?(\d{1,3}[a-z]?)\s*(?:and|&|\/)\s*#?(\d{1,3}[a-z]?)\b/gi)){
    result.add(m[1].toUpperCase());result.add(m[2].toUpperCase());
  }
  if(/\bcrescent house\b/i.test(source))result.add('CRESCENT-HOUSE');
  if(/^site$/i.test(source.trim()))result.add('SITE');
  return [...new Set([...result].map(id=>id.replace(/^0+(?=\d)/,'')))];
}
export function recordBuildingEvidence(record,building){
  const id=buildingId(building);if(!id)return {direct:false,mentioned:false,reason:'unknown building'};
  const d=record?.effective||record?.normalized||record||{};
  const locations=explicitBuildings([d.location,d.building].filter(Boolean).join(' '));
  const title=explicitBuildings([d.title,d.question,d.drawingReference].filter(Boolean).join(' '));
  return {direct:matchesBuilding(locations,id),mentioned:matchesBuilding(title,id),reason:matchesBuilding(locations,id)?'Explicit location':matchesBuilding(title,id)?'Named in title/reference':'No building-specific evidence'};
}
