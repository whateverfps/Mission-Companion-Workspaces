// Browser-local, explicitly selected JSON snapshot overrides. Never alters source files.
export const keys=['procore','schedule','lookahead'];
export const storageKey=k=>'mission-owner-import-v1:'+k;
export function validateSnapshot(kind,data){
 if(!keys.includes(kind)||!data||typeof data!=='object')throw Error('Unsupported snapshot type');
 const list=kind==='procore'?data.records:data.activities;
 if(!Array.isArray(list)||!list.length)throw Error('Expected non-empty '+(kind==='procore'?'records':'activities')+' array');
 if(list.length>150000)throw Error('Snapshot exceeds supported record count');
 if(kind==='procore'&&!list.some(x=>x&&['rfi','submittal'].includes(x.recordType)))throw Error('No recognizable Procore records');
 if(kind==='schedule'&&!list.some(x=>x&&x.id&&x.name))throw Error('No recognizable P6 activities');
 if(kind==='lookahead'&&!list.some(x=>x&&x.name&&x.start&&x.finish))throw Error('No recognizable lookahead activities');
 return {count:list.length,kind};
}
export function snapshotSignature(kind,data){const list=kind==='procore'?data.records:data.activities;return new Set(list.map(x=>kind==='procore'?x.recordId:kind==='schedule'?x.id:String(x.row)+'|'+String(x.building))).size;}
export function diffSnapshots(kind,previous,next){const id=x=>kind==='procore'?x.recordId:kind==='schedule'?x.id:String(x.row)+'|'+String(x.building);const list=d=>kind==='procore'?d.records:d.activities;const a=new Map(list(previous).map(x=>[id(x),JSON.stringify(x)]));const b=new Map(list(next).map(x=>[id(x),JSON.stringify(x)]));return {added:[...b.keys()].filter(k=>!a.has(k)).length,removed:[...a.keys()].filter(k=>!b.has(k)).length,changed:[...b.keys()].filter(k=>a.has(k)&&a.get(k)!==b.get(k)).length,unchanged:[...b.keys()].filter(k=>a.get(k)===b.get(k)).length};}
export function readOverride(kind,storage){const raw=storage.getItem(storageKey(kind));if(!raw)return null;const value=JSON.parse(raw);validateSnapshot(kind,value.data);return value;}
export function saveOverride(kind,data,storage,filename){validateSnapshot(kind,data);const value={data,filename:String(filename||'local import'),savedAt:new Date().toISOString()};storage.setItem(storageKey(kind),JSON.stringify(value));return value;}
