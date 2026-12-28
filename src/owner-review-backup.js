// Portable local review backup. Import is an explicit replacement, never an automatic merge.
export const REVIEW_KEYS=['mission-owner-confirmations-v1','mission-owner-requirements-v1','mission-owner-evidence-v1','mission-owner-questions-v1'];
const FORMAT='mission-companion-owner-review-backup';
export function exportReviewBackup(storage){
 const data={};for(const key of REVIEW_KEYS){const raw=storage.getItem(key);data[key]=raw===null?{}:JSON.parse(raw);}
 return {format:FORMAT,version:1,exportedAt:new Date().toISOString(),scope:'bedford-building-61',data};
}
export function validateReviewBackup(bundle){
 if(!bundle||bundle.format!==FORMAT||bundle.version!==1||bundle.scope!=='bedford-building-61')throw Error('Unsupported review backup format, version or project scope');
 if(!bundle.data||typeof bundle.data!=='object'||Array.isArray(bundle.data))throw Error('Missing review data');
 if(Object.keys(bundle.data).some(k=>!REVIEW_KEYS.includes(k)))throw Error('Unexpected review data key');
 for(const key of REVIEW_KEYS){const v=bundle.data[key];if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid review collection: '+key);for(const [row,records] of Object.entries(v)){if(!/^[1-9][0-9]*$/.test(row))throw Error('Invalid activity row');if(key!=='mission-owner-confirmations-v1'&&!Array.isArray(records))throw Error('Invalid review entries for '+key);}}
 return true;
}
export function importReviewBackup(storage,bundle,{replace=false}={}){
 validateReviewBackup(bundle);if(!replace)throw Error('Explicit replace confirmation required');
 const before={};for(const key of REVIEW_KEYS)before[key]=storage.getItem(key);
 try{for(const key of REVIEW_KEYS)storage.setItem(key,JSON.stringify(bundle.data[key]));}
 catch(e){for(const key of REVIEW_KEYS){if(before[key]===null)storage.removeItem(key);else storage.setItem(key,before[key]);}throw e;}
 return {collections:REVIEW_KEYS.length};
}
