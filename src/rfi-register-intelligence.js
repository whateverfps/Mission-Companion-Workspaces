import { effectiveRecord } from './structured-records.js';
const value = v => String(v ?? '').trim();
const day = v => /^\d{4}-\d{2}-\d{2}$/.test(value(v)) ? value(v) : '';
const daysBetween = (start, end) => Math.round((Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86400000);
const closed = status => /^(closed|resolved|void|cancelled|canceled|withdrawn)$/i.test(value(status));
const datePlus = (iso, days) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
export function analyzeRfiRegister(records = [], { today = new Date().toISOString().slice(0, 10), projectId = '' } = {}) {
  if (!day(today)) throw new Error('today must be an ISO date');
  const entries = records.filter(r => r.recordType === 'rfi' && (!projectId || r.projectId === projectId)).map(record => {
    const data = effectiveRecord(record).effective || record.normalized || {};
    const isClosed = closed(data.status);
    const dueDate = day(data.dueDate);
    const submittedDate = day(data.dateSubmitted);
    const ageDays = !isClosed && submittedDate ? Math.max(0, daysBetween(submittedDate, today)) : null;
    const dueToday = !isClosed && dueDate === today;
    const dueIn14Days = !isClosed && Boolean(dueDate && dueDate >= today && dueDate <= datePlus(today, 14));
    const unknownStatus = !/^(open|closed|resolved|void|cancelled|canceled|withdrawn|answered|pending|draft|in review|under review)$/i.test(value(data.status));
    const overdue = !isClosed && Boolean(dueDate && dueDate < today);
    const dueSoon = !isClosed && Boolean(dueDate && dueDate >= today && dueDate <= datePlus(today, 7));
    const missing = !isClosed ? [['responsibleParty', 'Responsible party'], ['dueDate', 'Due date'], ['question', 'Question'], ['response', 'Response']].filter(([key]) => !value(data[key])).map(([, label]) => label) : [];
    return { recordId: record.recordId, number: value(data.rfiNumber), title: value(data.title), status: value(data.status) || 'Not reported', isClosed, overdue, dueSoon, dueToday, dueIn14Days, unknownStatus, submittedDate, ageDays, dueDate, owner: value(data.responsibleParty), location: value(data.location), missing, scheduleImpact: value(data.scheduleImpact), costImpact: value(data.costImpact), source: { documentId: record.sourceDocumentId || '', row: record.sourceRow || null }, record };
  });
  const open = entries.filter(e => !e.isClosed);
  const duplicates = [...entries.reduce((groups, entry) => { const key = entry.number.toLowerCase(); if (key) groups.set(key, [...(groups.get(key) || []), entry]); return groups; }, new Map()).values()].filter(group => group.length > 1);
  const bySource = Object.entries(entries.reduce((groups, entry) => { const key = entry.source.documentId || 'Not reported'; groups[key] = (groups[key] || 0) + 1; return groups; }, {})).map(([name, count]) => ({ name, count })).sort((a,b) => b.count-a.count);
  const tally = key => Object.entries(open.reduce((counts, item) => { const name = value(item[key]) || 'Not reported'; counts[name] = (counts[name] || 0) + 1; return counts; }, {})).map(([name, count]) => ({ name, count })).sort((a,b) => b.count - a.count || a.name.localeCompare(b.name));
  return { total: entries.length, open: open.length, closed: entries.length - open.length, overdue: open.filter(e => e.overdue), dueSoon: open.filter(e => e.dueSoon), dueToday: open.filter(e => e.dueToday), dueIn14Days: open.filter(e => e.dueIn14Days), agedOver30: open.filter(e => e.ageDays !== null && e.ageDays > 30), unknownStatus: entries.filter(e => e.unknownStatus), duplicates, bySource, missingOwner: open.filter(e => !e.owner), missingDueDate: open.filter(e => !e.dueDate), missingQuestion: open.filter(e => e.missing.includes('Question')), missingResponse: open.filter(e => e.missing.includes('Response')), scheduleImpactUnknown: open.filter(e => !e.scheduleImpact || /^(tbd|unknown|n\/a)$/i.test(e.scheduleImpact)), costImpactUnknown: open.filter(e => !e.costImpact || /^(tbd|unknown|n\/a)$/i.test(e.costImpact)), byOwner: tally('owner'), byLocation: tally('location'), entries };
}
export function filterRfiEntries(analysis, { filter = 'all', query = '' } = {}) {
  const groups = { all: analysis.entries, open: analysis.entries.filter(e => !e.isClosed), closed: analysis.entries.filter(e => e.isClosed), overdue: analysis.overdue, dueSoon: analysis.dueSoon, dueToday: analysis.dueToday, dueIn14Days: analysis.dueIn14Days, agedOver30: analysis.agedOver30, unknownStatus: analysis.unknownStatus, missingDueDate: analysis.missingDueDate, missingQuestion: analysis.missingQuestion, costImpactUnknown: analysis.costImpactUnknown, missingOwner: analysis.missingOwner, missingResponse: analysis.missingResponse, scheduleImpactUnknown: analysis.scheduleImpactUnknown };
  const needle = value(query).toLowerCase();
  return (groups[filter] || groups.all).filter(e => !needle || [e.number, e.title, e.status, e.owner, e.location, e.record?.normalized?.question, e.record?.normalized?.response].some(v => value(v).toLowerCase().includes(needle)));
}
export function buildRfiRegisterChiefContext(analysis, { maxExamples = 8 } = {}) {
  const lines = [`RFI REGISTER SUMMARY (source-backed; as-of analysis date): total=${analysis.total}; open=${analysis.open}; closed=${analysis.closed}; overdue=${analysis.overdue.length}; due within 7 days=${analysis.dueSoon.length}; due today=${analysis.dueToday.length}; aged over 30 days=${analysis.agedOver30.length}; unknown status=${analysis.unknownStatus.length}; duplicate RFI numbers=${analysis.duplicates.length}; missing owner=${analysis.missingOwner.length}; missing due date=${analysis.missingDueDate.length}; missing response=${analysis.missingResponse.length}; schedule impact not determined=${analysis.scheduleImpactUnknown.length}; cost impact not determined=${analysis.costImpactUnknown.length}.`, 'An empty response field means no response was included in the imported register; it does not prove no external response exists. An unknown impact is not proof of an impact.'];
  for (const item of [...analysis.overdue, ...analysis.dueSoon, ...analysis.missingOwner].filter((e,i,arr) => arr.findIndex(x => x.recordId === e.recordId) === i).slice(0,maxExamples)) lines.push(`RFI ${item.number || item.recordId}: ${item.title}; status=${item.status}; owner=${item.owner || 'Not reported'}; due=${item.dueDate || 'Not reported'}; source=${item.source.documentId || 'Not reported'} row ${item.source.row || 'Not reported'}.`);
  return lines.join('\n');
}

export function exportRfiRegisterCsv(entries = []) {
  const fields = [['RFI Number','number'], ['Title','title'], ['Status','status'], ['Owner','owner'], ['Location','location'], ['Submitted','submittedDate'], ['Age (days)','ageDays'], ['Due Date','dueDate'], ['Overdue','overdue'], ['Schedule Impact','scheduleImpact'], ['Cost Impact','costImpact'], ['Source Document','sourceDocumentId'], ['Source Row','sourceRow']];
  const quote = item => { const v = String(item ?? ''); const safe = /^[=+@\-\t\r]/.test(v) ? `'${v}` : v; return `"${safe.replaceAll('"','""')}"`; };
  const rows = entries.map(entry => fields.map(([,key]) => quote(key === 'sourceDocumentId' ? entry.source.documentId : key === 'sourceRow' ? entry.source.row : entry[key])).join(','));
  return [fields.map(([label]) => quote(label)).join(','), ...rows].join('\r\n') + '\r\n';
}
