const text = value => String(value ?? '').trim();
// The paired 17/29 and 19/21 packages currently share one P6 prefix each.
// The 78/78A package contains two. Keep the reverse lookup in sync with
// workspace filtering, including aliases that may occur in future exports.
const aliases = {
  '17-29': ['17','29'], '21-19': ['21','19'], '78-78A': ['78','78A'],
  SITE: ['OSP','ISP','S'], 'CRESCENT-HOUSE': ['BCH'], MCR: ['MCR']
};
const group = new Map(Object.entries(aliases).flatMap(([area,prefixes])=>prefixes.map(prefix=>[prefix,area])));
export function p6Area(activity) {
  const prefix = /^BFV\.([A-Z0-9]+)\./.exec(text(activity?.id).toUpperCase())?.[1];
  return group.get(prefix) || (/^\d{2}$/.test(prefix) ? String(Number(prefix)) : '');
}
export function areaName(area) {
  if (area==='all') return 'Whole project';
  if (area==='CRESCENT-HOUSE') return 'Crescent House';
  if (area==='SITE') return 'Site';
  if (area==='MCR') return area;
  if (/^\d+-\d+A?$/.test(area)) return 'Buildings '+area.replace('-', ' and ');
  return /^\d+$/.test(area) ? 'Building '+area : '';
}
export function workspaceP6Prefixes(workspace) {
  const raw = text(workspace?.buildingId || workspace?.id?.replace(/^building-/i, '')).toUpperCase();
  if (!raw) return [];
  const keys = aliases[raw] || [raw];
  return [...new Set(keys.map(key => /^\d$/.test(key) ? key.padStart(2,'0') : key))].map(key => `BFV.${key}.`);
}
export function scheduleWorkspaceActivities(workspace, activities = []) {
  const prefixes = workspaceP6Prefixes(workspace);
  if (!prefixes.length) return [];
  // Source-coded P6 work only. No general project activities are silently
  // attributed to a building; baseline does not establish actual progress.
  return activities.filter(item => prefixes.some(prefix => text(item.id).toUpperCase().startsWith(prefix)));
}

export function searchP6Activities(snapshot, { query = '', status = '', offset = 0, limit = 75, workspace = null } = {}) {
  const needle = text(query).toLowerCase();
  const source = workspace ? scheduleWorkspaceActivities(workspace, snapshot?.activities || []) : snapshot?.activities || [];
  const filtered = source.filter(item => (!status || item.status === status) && (!needle || [item.id, item.name, item.wbs, item.resources].some(value => text(value).toLowerCase().includes(needle))));
  const start = Math.max(0, Number(offset) || 0);
  return { total: filtered.length, offset: start, limit, rows: filtered.slice(start, start + limit) };
}
export function p6ActivityRelationships(snapshot, activityId) {
  const lookup = new Map((snapshot?.activities || []).map(item => [item.id, item]));
  const rows = (snapshot?.relationships || []).filter(item => item.predecessor === activityId || item.successor === activityId);
  return { predecessors: rows.filter(item => item.successor === activityId).map(item => ({ ...item, activity: lookup.get(item.predecessor) || null })), successors: rows.filter(item => item.predecessor === activityId).map(item => ({ ...item, activity: lookup.get(item.successor) || null })) };
}
