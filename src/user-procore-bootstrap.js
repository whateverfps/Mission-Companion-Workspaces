// One-time recovery of explicitly supplied Procore exports into the browser's
// authoritative record store. Existing records (and their overrides) win.
export async function restoreUserProcoreRecords({ engine, projectId = 'bedford', baseURI = globalThis.document?.baseURI } = {}) {
  const existing = await engine.projectRecords(projectId);
  if (!baseURI) return { status: 'unavailable', records: existing, added: 0 };
  const published = globalThis.document?.documentElement?.dataset?.deployment === 'pages';
  const response = await fetch(new URL('project-data/bedford/imports/user-procore-imports.json', baseURI), {cache:'no-cache'});
  if (!response.ok) return { status: 'unavailable', records: existing, added: 0 };
  const snapshot = await response.json();
  if (!Array.isArray(snapshot.records)) throw new Error('Invalid Procore snapshot');
  const identityReview=Array.isArray(snapshot.identityReview)?snapshot.identityReview:[];
  if (published) {
    // Keep a copy of the last public value so a later release cannot replace a browser edit.
    const byId = new Map(existing.map(item=>[item.recordId,item]));
    const updates = [];
    for (const row of snapshot.records) {
      if (row.projectId !== projectId || !row.recordId) continue;
      const prev = byId.get(row.recordId);
      const serialized = JSON.stringify(row);
      if (prev) {
        const {publishedOriginal, ...current} = prev;
        if (!publishedOriginal || publishedOriginal === serialized || publishedOriginal !== JSON.stringify(current)) continue;
      }
      const next = {...row, publishedOriginal:serialized};
      updates.push(next);
      byId.set(row.recordId, next);
    }
    if (updates.length) await engine.saveProjectRecords(updates);
    const activeIds = new Set(snapshot.records.map(r=>r.recordId));
    const records = [...byId.values()].filter(({publishedOriginal,...r}) =>
      !publishedOriginal || activeIds.has(r.recordId) || publishedOriginal !== JSON.stringify(r));
    return {status:'ready', identityReview, stagedAt:snapshot.stagedAt, published:true, records, added:updates.length, staged:snapshot.records.length};
  }
  const identities = new Set(existing.map(record => record.recordId));
  const additions = snapshot.records.filter(record => record.projectId === projectId && record.recordId && !identities.has(record.recordId));
  if (additions.length) await engine.saveProjectRecords(additions);
  return { status: 'ready', identityReview, stagedAt:snapshot.stagedAt, records: [...existing, ...additions], added: additions.length, staged: snapshot.records.length };
}
