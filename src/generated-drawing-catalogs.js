const text=value=>value===null||value===undefined?'':String(value).trim();
const normalize=value=>text(value).toUpperCase().replace(/[^A-Z0-9]/g,'');
const cache=new Map();
export function generatedCatalogPath(buildingId=''){const safe=text(buildingId).replace(/[^A-Za-z0-9-]/g,'');return safe?`./project-data/bedford/drawing-catalogs/building-${safe}.json`:'';}
export function catalogMatchesDocument(catalog={},document={},pageCount=0){const names=[document.fileName,document.filename,document.name,document.title,document.sourceIdentity,document.metadata?.fileName].map(normalize).filter(Boolean),documentFingerprint=text(document.contentHash||document.fingerprint||document.metadata?.contentHash);return catalog.status==='ready'&&Number(catalog.pageCount)===Number(pageCount)&&names.includes(normalize(catalog.sourceFileName))&&(!documentFingerprint||!catalog.sourceFingerprint||documentFingerprint===catalog.sourceFingerprint);}
function catalogBuildingId(document) {
  const supplied = text(document.buildingId || document.metadata?.buildingId).toUpperCase();
  if (supplied) return supplied.replace(/^BUILDING-/, '').replace(/_/g, '-');
  const raw = text(document.fileName || document.filename || document.name || document.sourceIdentity || document.metadata?.fileName || document.title).toUpperCase();
  const code = raw.match(/[.]BEDFORD[.]EHRM[.]IFC[.]([^.]+)[.]/)?.[1];
  if (code === 'BCH') return 'CRESCENT-HOUSE';
  if (code === 'SITE' || code === 'MCR') return code;
  // Combined sets (B17_29, B21_19, B78_78A) share a single PDF and catalog.
  const ids = raw.match(/(?:^|[._ -])B(\d{1,3}[A-Z]?(?:[_-]\d{1,3}[A-Z]?)?)(?=[. _-]|$)/)?.[1];
  return ids?.split(/[_-]/).map(part => part.replace(/^0+(?=\d)/, '')).join('-') || '';
}

export async function generatedDrawingCatalogFor(document = {}, pageCount = 0, { fetcher = globalThis.fetch } = {}) {
  const path = generatedCatalogPath(catalogBuildingId(document));
  if (!path || typeof fetcher !== 'function') return [];
  const key = `${path}:${text(document.contentHash || document.fingerprint || document.metadata?.contentHash)}`;
  if (!cache.has(key)) {
    cache.set(key, Promise.resolve().then(() => fetcher(path))
      .then(response => response?.ok === false ? null : response.json()).catch(() => null));
  }
  const pending = cache.get(key);
  const catalog = await pending;
  if (!Array.isArray(catalog?.sheets) || catalog.status !== 'ready') {
    // An interrupted local server should not leave a permanently empty workspace.
    if (cache.get(key) === pending) cache.delete(key);
    return [];
  }
  return catalogMatchesDocument(catalog, document, pageCount) ? catalog.sheets : [];
}
export function clearGeneratedDrawingCatalogCache(){cache.clear();}
export function normalizeGeneratedDrawingCatalog(catalog){if(Array.isArray(catalog))return catalog; if(Array.isArray(catalog?.sheets))return catalog.sheets; if(Array.isArray(catalog?.catalog))return catalog.catalog; return [];}
