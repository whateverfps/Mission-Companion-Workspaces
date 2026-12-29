import {openUpdates} from './update-panel.js?v=shared1';
import {release as projectRelease,overlay as overlayShared,watch as watchRelease} from './update-data.js?v=shared1';
import {defaultWorkspaceRoute} from './workspace-start-route.js';
import {answerChief} from './chief-workspace.js?v=investigate-20261229a';
import {workspaceDirectoryPage,buildingBrief} from './workspace-portfolio.js?v=past-due-visible-20261228';
import {activitySourceConnections} from './activity-source-connections.js?v=20261224-ui21';
import {buildingRecordLinks} from './workspace-record-links.js?v=20261228-ui29';
import {submittalRows, currentSubmittals, rfiRows as questionRows, registerView, recordButton, referencedSheets, specKey, statusName} from './project-records-view.js?v=20261228-ui29';
import { engine } from './engine.js';
import { BEDFORD_PROJECT, BEDFORD_DRAWING_SETS } from './bedford-project.js';
import { BEDFORD_PROJECT_MILESTONES } from './workspace-milestones.js';
import { listBedfordBuildingWorkspaceRecords } from './workspace-registry.js?v=20261228-ui29';
import { buildProjectHomeModel } from './project-home-adapter.js';
import { buildBallInCourtItems, buildNeedsAttentionItems, buildScheduleRegisterItems, buildBuildingRelationshipProjection, buildBuildingWorkspaceKnowledge, buildSourceEvidenceModel, dedupeByIdentity, formatDate } from './project-shell-adapter.js?v=20261228-ui29';
import { buildDocumentsModel, buildDocumentKnowledge } from './documents-adapter.js';
import { buildDrawingsModel, loadDrawingSpecificationRelationships, relationshipsForDrawing } from './drawings-adapter.js?v=20261228-ui29';
import { buildSpecificationsModel, reverseDrawingLookup, withDrawingCitations } from './specifications-adapter.js?v=20261228-ui29';
import { openImportReview } from './import-review-panel.js';
import { loadStructuredRecords } from './structured-records.js';
import { loadAuthoritativeProjectRecords } from './project-record-store.js';
import { restoreUserProcoreRecords } from './user-procore-bootstrap.js?v=20261228-chief2';
import { analyzeRfiRegister, filterRfiEntries, exportRfiRegisterCsv } from './rfi-register-intelligence.js';
import { workspaceRfiLinks } from './workspace-rfi-links.js?v=20261228-ui29';
import { searchP6Activities, scheduleWorkspaceActivities, p6ActivityRelationships } from './p6-schedule-model.js?v=20261228-ui29';
import { analyzeP6Schedule, scheduleImpactTrace } from './p6-schedule-controls.js?v=20261228-ui29';
import { renderP6Gantt } from './p6-gantt.js?v=20261228-ui29';
import { buildProjectDailyBrief } from './project-daily-brief.js';
import { workspaceDailyBrief } from './workspace-daily-brief.js';
import { buildWorkspaceReadiness } from './workspace-readiness.js';
import { renderSchedule } from './schedule-facts.js?v=20261228-ui29';
import { projectToday, label, day, range, shiftDate } from './schedule-dates.js';
import { reviewedBuilding61Crosswalk } from './building-61-reviewed-mapping.js';
import { building61VarianceReport } from './building-61-variance-report.js';
import { reconcileContractorLookahead, applyLookaheadMappings, validateLookaheadMapping } from './contractor-lookahead-reconciliation.js';
import { reconcileSubmittalsSchedule } from './submittal-schedule-reconciliation.js?v=20261224-ui18';
import { proposeSubmittalActivityCandidates, validateSubmittalActivityDecision } from './submittal-activity-candidates.js';
import { linkProjectRecordToSchedule } from './project-schedule-links.js';
import { ingestBedfordInterimSchedule, ingestBedfordSubmittalRegister } from './import-review-service.js';
import { effectiveRecord } from './structured-records.js';
import { overrideProjectRecord, removeProjectRecordOverride } from './record-override-service.js';
import { buildChiefContext } from './chief-context-adapter.js';
import { setActiveProjectRecordContext, clearActiveProjectRecordContext } from './chief-context-adapter.js';
import { resolveSource } from './source-resolution-contract.js';
import { buildProjectKnowledgeResults, buildProjectKnowledgeDetail } from './project-knowledge-adapter.js';
import { BEDFORD_SCHEDULE_NARRATIVE_CONTEXT, BEDFORD_SCHEDULE_NARRATIVE_DOCUMENT, BEDFORD_SCHEDULE_NARRATIVE_SOURCE, formatScheduleDate, parseBedfordScheduleNarrative } from './bedford-schedule-narrative.js';
import { createWorkspaceNotesStore } from './workspace-notes.js';
import { createPlansPdfViewer } from './plans-v2/pdf-viewer.js';
import { createFieldLifecycleStore, ensureBuilding61FieldVerification, deriveFieldLifecycle, projectFieldRequirements, lifecycleWorkspaceId } from './field-lifecycle.js';
import { createFieldEvidenceStore, validateFieldEvidenceFile } from './field-evidence.js';
import { extractB61BaselineItems, reconcileB61Baseline } from './pmis-baseline-adapter.js';
import { createInspectionForm, inspectionFormProgress, inspectionSubmissionEvents, createInspectionDraftStore, eligibleReinspectionRequirements } from './inspection-form.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
const root = () => document.querySelector('#nextProjectShellRoot') || document.querySelector('#app');
export const PRIMARY_NAVIGATION = Object.freeze(['workspaces']);

function milestoneRecord(milestone, projectId = 'bedford') {
  return {
    recordType: milestone.category === 'submittal' ? 'submittal' : 'schedule-activity',
    recordId: `${projectId}:${milestone.category}:${milestone.id}`,
    projectId,
    sourceSystem: milestone.source || 'Bedford project controls',
    sourceDocumentId: milestone.sourceDocumentId || '',
    sourceRow: null,
    normalized: milestone.category === 'submittal'
      ? { submittalNumber: milestone.id, specificationSection: '', title: milestone.name, status: milestone.status, submitBy: milestone.dueDate || '', location: '' }
      : { activityId: milestone.id, name: milestone.name, start: '', finish: milestone.dueDate || '', status: milestone.status, location: '' },
    sourceHistory: []
  };
}

function legacyDocumentsPage(model, selected = {}) {
  if (selected.document) { const knowledge = model.documentKnowledge?.[selected.document.id] || { records: [], specifications: [], drawings: [] }; return `<main class="next-main"><button data-documents-back>← Back</button><section><p class="eyebrow">Source library</p><h1>${esc(selected.document.title)}</h1><p>${esc(selected.document.category)} · ${esc(selected.document.sourceStatus || 'Availability not reported')}</p><p><strong>Source identity:</strong> ${esc(selected.document.id)}</p><p><strong>Indexed / extracted knowledge:</strong> ${knowledge.indexedContent === 'available' ? 'Available' : 'Not reported'}</p><h2>Derived project knowledge</h2><div class="next-record-table">${knowledge.records.map(item => `<button data-record="${esc(item.recordId)}"><strong>${esc(item.normalized?.title || item.normalized?.name || item.recordId)}</strong><span>${esc(item.recordType)}</span><small>${esc(item.sourceRow ? `Source row ${item.sourceRow}` : 'Authoritative record')}</small></button>`).join('')}${knowledge.specifications.map(item => `<button data-spec="${esc(item.sectionNumber)}"><strong>${esc(item.sectionNumber)}</strong><span>${esc(item.title || 'Specification section')}</span><small>Indexed specification</small></button>`).join('')}${knowledge.drawings.map(item => `<button data-drawing="${esc(item.sheetNumber)}"><strong>${esc(item.sheetNumber)}</strong><span>${esc(item.title || item.sheetTitle || 'Drawing sheet')}</span><small>Drawing source page</small></button>`).join('') || '<p class="next-muted">No derived authoritative records are currently mapped.</p>'}</div></section></main>`; }
  if (selected.documentSection) return `<main class="next-main"><button data-documents-back>← Back</button><section><h1>${esc(selected.documentSection.name)}</h1><div class="next-table">${selected.documentSection.records.map(item => `<button data-document="${esc(item.id)}"><strong>${esc(item.title)}</strong><span>${esc(item.category)}</span><small>${esc(item.sourceStatus)}</small></button>`).join('')}</div></section></main>`;
  return `<main class="next-main"><section><h1>Documents</h1><div class="next-cards">${model.documents.sections.map(section => `<button data-document-section="${esc(section.name)}"><strong>${esc(section.name)}</strong><span>${section.records.length} document${section.records.length === 1 ? '' : 's'}</span></button>`).join('') || '<p>No project documents are available.</p>'}</div></section></main>`;
}

function documentsPage(model, selected = {}) {
  if (!selected.document) return legacyDocumentsPage(model, selected);
  const knowledge = model.documentKnowledge?.[selected.document.id] || { records: [], schedule: [], submittals: [], specifications: [], drawings: [] };
  const schedule = knowledge.schedule || knowledge.records.filter(item => item.recordType === 'schedule-activity');
  const submittals = knowledge.submittals || knowledge.records.filter(item => item.recordType === 'submittal');
  const group = (label, items, render) => items.length ? `<section class="next-derived-group"><h3>${label}</h3><div class="next-record-table">${items.map(render).join('')}</div></section>` : '';
  const content = [
    group('DRAWINGS', knowledge.drawings, item => `<button data-drawing-id="${esc(item.sheetId || item.pageId || item.sheetNumber)}"><strong>${esc(item.sheetNumber)}</strong><span>${esc(item.title || item.sheetTitle || 'Drawing sheet')}</span><small>Canonical drawing sheet</small></button>`),
    group('SPECIFICATIONS', knowledge.specifications, item => `<button data-spec-id="${esc(item.sectionNumber)}" data-spec-document="${esc(item.sourceDocumentId || '')}"><strong>${esc(item.sectionNumber)}</strong><span>${esc(item.title || 'Specification section')}</span><small>Canonical specification section</small></button>`),
    group('SCHEDULE', schedule, item => `<button data-record="${esc(item.recordId)}"><strong>${esc(item.normalized?.name || item.name || item.recordId)}</strong><span>${esc(item.normalized?.finish || item.normalized?.dueDate || item.finish || 'Date not reported')}</span><small>Canonical schedule activity</small></button>`),
    group('SUBMITTALS', submittals, item => `<button data-record="${esc(item.recordId)}"><strong>${esc(item.normalized?.submittalNumber || item.recordId)}</strong><span>${esc(item.normalized?.title || 'Submittal')}</span><small>Canonical submittal record</small></button>`)
  ].join('');
  return `<main class="next-main"><button data-documents-back>← Back</button><section><p class="eyebrow">Source library</p><h1>${esc(selected.document.title)}</h1><p>${esc(selected.document.category)} · ${esc(selected.document.sourceStatus || 'Availability not reported')}</p><p><strong>Source identity:</strong> ${esc(selected.document.id)}</p><p><strong>Indexed / extracted knowledge:</strong> ${knowledge.indexedContent === 'available' ? 'Available' : 'Not reported'}</p><h2>Derived project knowledge</h2>${content || '<p class="next-muted">No derived authoritative records are currently mapped.</p>'}</section></main>`;
}

function legacyOverviewPage(model) {
  const ball = model.ballInCourt || [];
  return `<main class="next-main"><section class="next-hero"><p class="eyebrow">Project overview</p><h1>Good morning</h1><p>Here’s where the project stands.</p></section><div class="next-grid"><section><h2>Next up</h2><ul class="next-list">${model.nextUp.slice(0, 6).map(item => `<li><time>${esc(formatDate(item.date || item.dueDate || item.targetDate || item.startDate))}</time><strong>${esc(item.title || item.name || item.label)}</strong></li>`).join('') || '<li>No upcoming milestones reported.</li>'}</ul></section><section><h2>Needs attention</h2><ul class="next-list">${model.attention.map(item => `<li><strong>${esc(item.title || item.name || item.label || item.reason)}</strong><span>${esc(item.status || 'Review')}${item.owner ? ` · ${esc(item.owner)}` : ''}</span></li>`).join('') || '<li>No unresolved attention items reported.</li>'}</ul></section></div><section><h2>Ball in Court</h2><div class="next-table next-ball-register"><div class="next-ball-heading"><span>Item</span><span>Type</span><span>Court</span><span>Due</span><span>Status</span></div>${ball.map(item => `<button data-record="${esc(item.record.recordId)}" class="next-ball-row"><span><strong>${esc(item.title)}</strong></span><span>${esc(item.recordType === 'schedule-activity' ? 'Schedule' : item.recordType)}</span><span><strong>${esc(item.ownerCompany || item.owner)}</strong>${item.ownerPeopleCount ? `<small>${item.ownerPeopleCount} people</small>` : ''}</span><span>${item.dueDate ? esc(formatDate(item.dueDate)) : 'Not reported'}</span><span>${esc(item.status)}${item.overdue ? ' · OVERDUE' : ''}</span></button>`).join('') || '<p>No actionable project records with a source-supported owner are currently reported.</p>'}</div></section><section><h2>Project information</h2><div class="next-stats">${Object.entries(model.counts).map(([key, value]) => `<div><strong>${value}</strong><span>${esc(key)}</span></div>`).join('')}</div></section></main>`;
}

const csiDivisionNames = { '00':'Procurement and Contracting Requirements', '01':'General Requirements', '02':'Existing Conditions', '03':'Concrete', '04':'Masonry', '05':'Metals', '06':'Wood, Plastics, and Composites', '07':'Thermal and Moisture Protection', '08':'Openings', '09':'Finishes', '10':'Specialties', '11':'Equipment', '12':'Furnishings', '13':'Special Construction', '14':'Conveying Equipment', '21':'Fire Suppression', '22':'Plumbing', '23':'Heating, Ventilating, and Air-Conditioning', '26':'Electrical', '27':'Communications', '28':'Electronic Safety and Security', '31':'Earthwork', '32':'Exterior Improvements', '33':'Utilities' };
function groupedRecords(records, query, key, label) {
  const value = String(query || '').trim().toLowerCase();
  const needle=value.replace(/[\s-]/g,'');
  const matches = records.filter(item => !value || (needle && String(item[key]||'').toLowerCase().replace(/[\s-]/g,'').includes(needle)) || `${item[key] || ''} ${item.title || item.sheetTitle || ''} ${item.discipline || ''} ${item.division || ''} ${item.sectionNumber || ''}`.toLowerCase().includes(value));
  const groups = new Map();
  matches.forEach(item => { const group = key === 'sheetNumber' ? (item.discipline || 'Other') : (item.divisionTitle || `Division ${String(item.sectionNumber || '').slice(0, 2)} — ${csiDivisionNames[String(item.sectionNumber || '').slice(0, 2)] || 'Other Requirements'}`); if (!groups.has(group)) groups.set(group, []); groups.get(group).push(item); });
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([group, items], index) => `<details class="next-corpus-group" ${value || index === 0 ? 'open' : ''}><summary><span>${esc(group)}</span><strong>${items.length}</strong></summary><div class="next-record-table library-results">${items.map(item => key === 'sheetNumber' ? `<button data-drawing="${esc(item.sheetNumber)}"><strong>${esc(item.sheetNumber)}</strong><span>${esc(item.title || item.sheetTitle || 'Drawing sheet')}</span></button>` : `<button data-spec="${esc(item.sectionNumber)}"><strong>${esc(item.sectionNumber)}</strong><span>${esc(item.title || 'Specification section')}${item.citedSheets?.length?'<small>Cited on '+esc(item.citedSheets.join(', '))+'</small>':item.recordReferences?.length?'':item.suggestedSheets?.length?'<small>Suggested by drawing type · verify scope</small>':''}${item.recordReferences?.length?'<small>'+esc(item.recordReferences.join(' · '))+'</small>':''}</span></button>`).join('')}</div></details>`).join('') || '<p class="next-muted">No matching records are available.</p>';
}
function corpusPage(title, placeholder, query, records, key) { return `<section><p class="eyebrow">Project tool</p><h1>${title}</h1><form class="next-corpus-search" data-corpus-search="${key}"><input name="query" value="${esc(query || '')}" placeholder="${placeholder}" aria-label="${placeholder}"><button type="submit">Search</button>${query?`<button type="button" data-clear-library="${key}">Clear</button>`:''}</form>${groupedRecords(records, query, key)} </section>`; }
function recordPage(model,selected) {
  const record=selected.record,d=effectiveRecord(record).effective;
  const rfi=record.recordType==='rfi';
  const sheets=referencedSheets(record,model.drawings.records);
  const spec=model.specifications.records.find(s=>specKey(s.sectionNumber)===specKey(d.specificationSection));
  const family=!rfi&&currentSubmittals(model.records).find(f=>[f,...f.history].some(r=>r.record.recordId===record.recordId));
  const revisions=family?[family,...family.history]:[];
  const history=revisions.length>1?`<details><summary>Revision history (${revisions.length})</summary>${revisions.map((r,i)=>`<button data-record="${esc(r.record.recordId)}" ${record.recordId===r.record.recordId?'disabled':''}>Rev ${esc(r.revision)} · ${esc(statusName(r.data.status))}${i?'':' · Latest'}</button>`).join('')}</details>`:'';
  const drawings=sheets.map(s=>`<button data-drawing="${esc(s.sheetNumber)}">Sheet ${esc(s.sheetNumber)} · ${esc(s.title||s.sheetTitle)}</button>`).join('');
  const due=rfi?d.dueDate:d.workflowDueDate||d.finalDueDate;
  const person=rfi?d.responsibleParty:d.ballInCourtCompany||d.ballInCourt;
  const meta=[statusName(d.status),d.location,due?(rfi?'Due ':d.workflowDueDate?'Workflow due ':'Final due ')+label(due):'',!rfi&&d.revision?'Rev '+d.revision:''].filter(Boolean);
  const schedule=linkProjectRecordToSchedule(record,model.p6Schedule);
  const actual=schedule.confirmed.map(({activity:a})=>`<button data-linked-task="${esc(a.id)}">${esc(a.name)} · ${range(a)}</button>`).join('');
  const info=rfi?[['Question',d.question],['Response',d.response],['With',person],['Schedule impact',d.scheduleImpact],['Cost impact',d.costImpact],['Drawing reference',d.drawingReference],['Specification',d.specificationSection],['Submitted',d.dateSubmitted],['Answered',d.dateAnswered],['Discipline',d.discipline],['Priority',d.priority],['Submitted by',d.submittedBy],['Disposition',d.disposition],['Remaining action',d.remainingAction]]:[];
  return `<main class="next-main"><section class="project-register record-view">
    <button data-desk-back>← Back</button>
    <p class="eyebrow">${rfi?'RFI':'Submittal'} ${esc(rfi?d.rfiNumber:d.submittalNumber)}</p>
    <h1>${esc(d.title||'Untitled record')}</h1><p class="record-meta">${meta.map(esc).join(' · ')}</p>
    ${family&&family.record.recordId!==record.recordId?`<button data-record="${esc(family.record.recordId)}">Earlier revision · View Rev ${esc(family.revision)}</button>`:''}
    ${!rfi&&person?`<p>Ball in Court · ${esc(person)}</p>`:''}
    <div class="desk-links">${drawings}${spec?`<button data-spec="${esc(spec.sectionNumber)}">Spec ${esc(spec.sectionNumber)} · ${esc(spec.title)}</button>`:''}${actual}</div>
    ${history}
    ${rfi?`<dl>${info.filter(([,v])=>v).map(([key,v])=>`<dt>${key}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${!d.response?'<p class="plan-note">No response included in this import.</p>':''}
    <details><summary>Source and possible schedule matches</summary><p>${esc(record.sourceDocumentId)} · Row ${esc(record.sourceRow)}</p>
    ${schedule.candidates.map(({activity:a})=>`<button data-linked-task="${esc(a.id)}">${esc(a.name)} · ${range(a)} (possible match)</button>`).join('')}</details>`:submittalDetail(record,true)}
    <button data-chief="${rfi?'rfi':'submittal'}" data-chief-record="${esc(record.recordId)}">Ask Chief about this record</button>
  </section></main>`;
}

function sectionPage(model,selected) {
  const s=selected.specification;
  const subs=submittalRows(model.records).filter(r=>specKey(r.data.specificationSection)===specKey(s.sectionNumber));
  const rfis=questionRows(model.records).filter(r=>specKey(effectiveRecord(r.record).effective.specificationSection)===specKey(s.sectionNumber));
  const sheetLinks=new Map(selected.reverse.filter(link=>link.origin==='pdf-citation').map(link=>[link.sheetNumber,link]));
  const sheets=[...new Set(selected.reverse.map(r=>r.sheetNumber))].filter(sheet=>model.drawings.records.some(d=>d.sheetNumber===sheet));
  const target=Number(selected.chiefPage);
  const specPdfPage = Number.isInteger(target)&&target>=Number(s.sourcePage)&&target<=Number(s.sourcePageEnd)?target:Number(s.sourcePage);
  const pdfPageLink = Number.isInteger(specPdfPage) && specPdfPage > 0 && s.sourcePageProvenance==='canonical-index' && s.sourcePageAudit==='verified-heading'
    ? `project-documents/bedford/drawings/518-22-700.Bedford.MA.EHRM.Specifications.IFC.20260413.pdf#page=${specPdfPage}` : '';
  const source=s.sourcePageAudit==='needs-review'?'':s.indexedContent;
  return `<main class="next-main"><section class="project-register record-view">
    <button data-desk-back>← Back</button><p class="eyebrow">Specification · ${esc(s.sectionNumber)}</p>
    <h1>${esc(s.title)}</h1>
    ${s.sourcePageAudit!=='verified-heading'?`<p class="next-muted"><strong>Source page not verified:</strong> ${esc(s.sectionNumber)} has no confirmed section heading at the indexed page. PDF section shortcut withheld pending correction.</p>`:''}
    ${pdfPageLink?`<p>Indexed source PDF · page ${esc(specPdfPage)}${s.sourcePageEnd?`–${esc(s.sourcePageEnd)}`:''}. Page ranges are index-derived; verify the clause against the original PDF.</p><p><a class="next-spec-source-link" href="${esc(pdfPageLink)}" target="_blank" rel="noopener">Open original specification at indexed page ${esc(specPdfPage)} ↗</a></p><details class="next-spec-pdf" open><summary>Original specification PDF · page ${esc(specPdfPage)}</summary><iframe title="Specification section ${esc(s.sectionNumber)} source PDF" loading="lazy" src="${esc(pdfPageLink)}" width="100%" height="650"></iframe></details>`:s.sourcePage?`<p>Indexed start page ${esc(s.sourcePage)} (unverified source mapping)</p>`:''}
    ${sheets.length?`<details><summary>Related sheets (${sheets.length})</summary>${sheets.map(sheet=>`<button data-drawing="${esc(sheet)}">${esc(sheet)} · ${sheetLinks.has(sheet)?'Cited on p. '+esc(sheetLinks.get(sheet).pageNumber):'Suggested'}</button>`).join('')}</details>`:''}
    ${subs.length||rfis.length?`<details><summary>Project records citing this section (${subs.length+rfis.length})</summary>${[...rfis,...subs].map(r=>recordButton(r)).join('')}</details>`:''}
    <div class="next-specification-reader">${source?`<pre>${esc(source)}</pre>`:'<p>Indexed specification text is not available for this section.</p>'}</div>
  </section></main>`;
}

function projectSearch(model,selected) {
  const q=String(selected.knowledgeQuery||'').trim();
  const existing=selected.knowledgeResults||[];
  const current=new Set(currentSubmittals(model.records).map(x=>x.record.recordId));
  const records=new Map(model.records.map(r=>[r.recordId,r]));
  const rows=existing.filter(x=>x.type!=='SCHEDULE'&&(x.type!=='SUBMITTAL'||current.has(x.target.id)));
  const needle=q.toLowerCase();
  const plan=q?(model.contractorLookahead?.activities||[]).filter(a=>[a.name,a.building,a.start,a.finish].some(v=>String(v).toLowerCase().includes(needle))):[];
  const p6=q?searchP6Activities(model.p6Schedule,{query:q,limit:6000}).rows:[];
  const groups=[
    ['Contractor plan',plan.map(a=>`<button data-plan-result="${esc(a.building)}"><strong>${esc(a.name)}</strong><span>${esc(['61','62'].includes(a.building)?'Building '+a.building:a.building)} · ${range(a)}</span></button>`)],
    ...['RFI','SUBMITTAL','DRAWING','SPECIFICATION','WORKSPACE','DOCUMENT','NOTE'].map(type=>{
      const names={RFI:'RFIs',SUBMITTAL:'Submittals',DRAWING:'Drawings',SPECIFICATION:'Specifications',WORKSPACE:'Workspaces',DOCUMENT:'Documents',NOTE:'Notes'};
      return [names[type],rows.filter(x=>x.type===type).map(x=>{
        const d=x.target.kind==='record'?effectiveRecord(records.get(x.target.id)||{}).effective:null;
        const ref=d?[x.identifier,d.revision?'Rev '+d.revision:'',statusName(d.status),d.location].filter(Boolean).join(' · '):x.identifier;
        const target=x.target.kind==='specification'?`data-spec="${esc(x.target.id)}"`:`data-knowledge-kind="${esc(x.target.kind)}" data-knowledge-id="${esc(x.target.id)}" data-knowledge-workspace-id="${esc(x.target.workspaceId)}"`;
        return `<button ${target}><strong>${esc(x.title)}</strong>${ref!==x.title?`<span>${esc(ref)}</span>`:''}</button>`;
      })];
    }),
    ['P6 activities',p6.map(a=>`<button data-linked-task="${esc(a.id)}"><strong>${esc(a.name)}</strong><span>${esc(a.id)} · ${range(a)}</span></button>`)]
  ].filter(([,items])=>items.length);
  return `<main class="next-main"><section class="project-register project-find">
    <h1>Search project</h1>
    <form data-knowledge-search-form class="register-find"><input type="search" data-knowledge-search aria-label="Search project" value="${esc(q)}" placeholder="Sheet, specification, activity or subject"><button>Search</button></form>
    ${!q?'<p>Try a sheet number like 61A-401 or a subject like abatement.</p>':groups.map(([name,items])=>`<details ${items.length<=5||groups.length===1?'open':''}><summary>${name} (${items.length})</summary>${items.slice(0,8).join('')}${items.length>8?`<details><summary>Show remaining ${items.length-8}</summary>${items.slice(8).join('')}</details>`:''}</details>`).join('')||'<p>No matches. Try a shorter phrase or a record number.</p>'}
  </section></main>`;
}


function projectKnowledgePage(model, selected = {}) {
  if (!selected.knowledgeScope&&!selected.rfiDetail&&!selected.knowledgeDetail)return projectSearch(model,selected);
  const results = selected.knowledgeResults || [];
  const scoped = ['submittals', 'rfis'].includes(selected.knowledgeScope);
  const scopeLabel = selected.knowledgeScope === 'rfis' ? 'RFIs' : 'Submittals';
  if (selected.rfiDetail) return rfiDetailPage(selected.rfiDetail, model.p6Schedule);
  if (selected.knowledgeDetail) return projectKnowledgeDetailPage(model, selected);
  const rfiDashboard = selected.knowledgeScope === 'rfis' ? rfiRegisterDashboard(model.records || [], selected) : '';
  return `<main class="next-main"><section><p class="eyebrow">Project intelligence</p><h1>Project Knowledge</h1><p class="next-muted">Search everything Mission Companion knows about this project.</p>${scoped ? `<h2>${scopeLabel}</h2><p class="next-muted">${results.length} records</p>` : ''}${rfiDashboard}<form data-knowledge-search-form class="next-knowledge-search"><input data-knowledge-search value="${esc(selected.knowledgeQuery || '')}" placeholder="Search project knowledge" autocomplete="off"><button type="submit">Search</button></form>${(selected.knowledgeQuery || scoped) ? `<p class="next-muted">${results.length} result${results.length === 1 ? '' : 's'}${selected.knowledgeQuery ? ` for “${esc(selected.knowledgeQuery)}”` : ''}</p><div class="next-knowledge-results">${results.map(result => `<button data-knowledge-kind="${esc(result.target.kind)}" data-knowledge-id="${esc(result.target.id || '')}" data-knowledge-workspace-id="${esc(result.target.workspaceId || '')}" data-knowledge-record-type="${esc(result.target.recordType || '')}" data-knowledge-document-id="${esc(result.target.documentId || '')}"><span>${esc(result.type)}</span><strong>${esc(result.identifier || result.title)}</strong><b>${esc(result.title)}</b><small>${esc(result.context || 'Canonical project knowledge')}</small></button>`).join('') || '<p class="next-muted">No matching project knowledge was found.</p>'}</div>` : ''}</section></main>`;
}

function rfiDetailPage(record, snapshot = null) {
  const data = effectiveRecord(record).effective || record.normalized || {};
  const scheduleLinks = linkProjectRecordToSchedule(record, snapshot);
  const activityRows = links => links.map(item => `<button data-rfi-schedule-activity="${esc(item.activity.id)}"><strong>${esc(item.activity.id)} — ${esc(item.activity.name)}</strong><span>${esc(item.activity.start)} → ${esc(item.activity.finish)} · ${esc(item.activity.status)}</span><small>${esc(item.relationship)} · TASK row ${item.activity.sourceRow}${item.matchedTerms ? ` · Terms: ${esc(item.matchedTerms.join(', '))}` : ''}</small></button>`).join('') || '<p>No matching schedule activities in the imported P6 snapshot.</p>';
  const fields = [['Status', 'status'], ['Discipline', 'discipline'], ['Priority', 'priority'], ['Submitted by', 'submittedBy'], ['Cost impact', 'costImpact'], ['Schedule impact', 'scheduleImpact'], ['Question', 'question'], ['Response', 'response'], ['Ball in Court', 'responsibleParty'], ['Submitted', 'dateSubmitted'], ['Due', 'dueDate'], ['Answered', 'dateAnswered'], ['Specification', 'specificationSection'], ['Drawing', 'drawingReference'], ['Location', 'location'], ['Disposition', 'disposition'], ['Remaining action', 'remainingAction']];
  return `<main class="next-main"><section><button data-knowledge-detail-back>← Back to RFIs</button><p class="eyebrow">REQUEST FOR INFORMATION</p><h1>${esc(data.rfiNumber || record.recordId)}</h1><h2>${esc(data.title || 'Untitled RFI')}</h2>${fields.map(([label, key]) => `<p><strong>${label}:</strong> ${esc(data[key] || 'Not reported')}</p>`).join('')}<button data-chief="rfi" data-chief-record="${esc(record.recordId)}">Ask Chief about this RFI</button><h3>Schedule connections</h3><p class="next-muted">Explicit P6 activity references are separated from possible text matches. Neither establishes a confirmed schedule impact. Open an activity to inspect its actual P6 predecessor/successor logic.</p><h4>Explicit activity ID references (${scheduleLinks.confirmed.length})</h4><div class="next-record-table">${activityRows(scheduleLinks.confirmed)}</div><h4>Possible activity matches — verify (${scheduleLinks.candidates.length})</h4><div class="next-record-table">${activityRows(scheduleLinks.candidates)}</div><h3>Source provenance</h3><p>${esc(record.sourceDocumentId || 'Source document not reported')}${record.sourceSheet ? ` · ${esc(record.sourceSheet)}` : ''}${record.sourceRow ? ` · Row ${esc(record.sourceRow)}` : ''}</p></section></main>`;
}

function projectKnowledgeDetailPage(model, selected) {
  const detail = selected.knowledgeDetail;
  const title = detail.kind === 'specification' ? detail.record?.title || detail.record?.sectionTitle : detail.record?.normalized?.title || detail.record?.normalized?.submittalNumber;
  const section = detail.kind === 'specification' ? detail.record?.sectionNumber : detail.specification?.sectionNumber || detail.record?.normalized?.specificationSection;
  const source = detail.kind === 'specification' ? `Bedford specification manual · Pages ${detail.record?.startPdfPage || detail.record?.startPage || detail.record?.indexedStartPage || detail.record?.sourcePage || '—'}–${detail.record?.endPdfPage || detail.record?.endPage || detail.record?.indexedEndPage || detail.record?.sourcePageEnd || '—'}` : 'Canonical submittal source and provenance';
  const drawings = detail.drawings.map(item => `<button data-knowledge-detail-drawing="${esc(item.sheetNumber)}"><strong>${esc(item.sheetNumber)}</strong><span>${esc(item.sheetTitle || item.title || '')}</span></button>`).join('') || '<p class="next-muted">No supported related drawings.</p>';
  const submittals = detail.submittals?.map(item => `<button data-knowledge-detail-record="${esc(item.recordId)}"><strong>${esc(item.normalized?.submittalNumber || item.recordId)}</strong><span>${esc(item.normalized?.title || '')}</span><small>Supported related knowledge</small></button>`).join('') || '<p class="next-muted">No supported related submittals.</p>';
  const related = detail.kind === 'specification'
    ? `<h3>RELATED SUBMITTALS</h3><div class="next-record-table">${submittals}</div>`
    : `<h3>RELATED SPECIFICATION</h3><button data-knowledge-detail-spec="${esc(section || '')}"><strong>${esc(section || 'Not reported')}</strong><span>${esc(detail.specification?.title || detail.specification?.sectionTitle || '')}</span></button>`;
  const openSource = detail.kind === 'specification' ? `<button data-knowledge-detail-open-spec="${esc(section || '')}">Open specification source</button>` : '';
  const workspaceContext = detail.workspaces.map(item => `<button data-knowledge-detail-workspace="${esc(item.id)}">${esc(item.name || item.title || item.buildingName || item.id)}</button>`).join('') || 'Not currently mapped';
  return `<main class="next-main"><section><button data-knowledge-detail-back>← Back to Project Knowledge</button><p class="eyebrow">${detail.kind === 'specification' ? 'SPECIFICATION' : 'SUBMITTAL'}</p><h1>${esc(detail.kind === 'specification' ? section : detail.record?.normalized?.submittalNumber)}</h1><h2>${esc(title || '')}</h2>${detail.kind === 'submittal' ? `<p>${esc([detail.record?.normalized?.status, detail.record?.normalized?.revision ? `Rev ${detail.record.normalized.revision}` : ''].filter(Boolean).join(' · '))}</p>` : ''}<h3>SOURCE</h3><p>${esc(source)}</p>${openSource}<h3>RELATED DRAWINGS <small>${detail.drawings.length}</small></h3><div class="next-record-table">${drawings}</div>${related}<h3>BUILDING / WORKSPACE CONTEXT</h3><p>${workspaceContext}</p></section></main>`;
}

function rfiRegisterDashboard(records = [], selected = {}) {
  const analysis = analyzeRfiRegister(records, { projectId: records.find(item => item.recordType === 'rfi')?.projectId || 'bedford' });
  const filters = [['all', 'All'], ['open', 'Open'], ['closed', 'Closed'], ['overdue', 'Overdue'], ['dueSoon', 'Due in 7 days'], ['missingOwner', 'No owner'], ['missingResponse', 'No response in export'], ['scheduleImpactUnknown', 'Schedule impact TBD'], ['dueToday', 'Due today'], ['dueIn14Days', 'Due in 14 days'], ['agedOver30', 'Open >30 days'], ['unknownStatus', 'Unrecognized status'], ['missingDueDate', 'Missing due date'], ['missingQuestion', 'Missing question'], ['costImpactUnknown', 'Cost impact TBD']];
  return `<section class="next-rfi-dashboard"><h3>RFI register health</h3><p class="next-muted">Based on imported RFI records. Missing information means not reported in the import, not necessarily absent from Procore.</p><div class="next-cards"><span><strong>${analysis.total}</strong> Total</span><span><strong>${analysis.open}</strong> Open</span><span><strong>${analysis.closed}</strong> Closed</span><span><strong>${analysis.overdue.length}</strong> Overdue</span><span><strong>${analysis.dueSoon.length}</strong> Due in 7 days</span><span><strong>${analysis.missingOwner.length}</strong> No owner</span><span><strong>${analysis.missingResponse.length}</strong> No response in export</span><span><strong>${analysis.scheduleImpactUnknown.length}</strong> Schedule impact TBD</span><span><strong>${analysis.agedOver30.length}</strong> Open >30 days</span><span><strong>${analysis.unknownStatus.length}</strong> Unrecognized status</span><span><strong>${analysis.duplicates.length}</strong> Duplicate RFI numbers</span></div><p><strong>Ball in Court:</strong> ${analysis.byOwner.slice(0, 5).map(item => `${esc(item.name)} (${item.count})`).join(' · ') || 'Not reported'}</p><p><strong>Locations:</strong> ${analysis.byLocation.slice(0, 5).map(item => `${esc(item.name)} (${item.count})`).join(' · ') || 'Not reported'}</p><p><strong>Import coverage:</strong> ${analysis.bySource.map(item => `${esc(item.name)} (${item.count})`).join(' · ') || 'Not reported'}</p><button type="button" data-rfi-export>Export filtered RFIs (CSV)</button><div class="next-rfi-filters">${filters.map(([key, label]) => `<button type="button" data-rfi-filter="${key}" aria-pressed="${(selected.rfiFilter || 'all') === key}">${label}</button>`).join('')}</div></section>`;
}

function rfiKnowledgeResults(records = [], query = '', filter = 'all') {
  const needle = String(query || '').trim().toLowerCase();
  const allowed = new Set(filterRfiEntries(analyzeRfiRegister(records, { projectId: records.find(item => item.recordType === 'rfi')?.projectId || 'bedford' }), { filter, query }).map(item => item.recordId));
  return records.filter(item => item.recordType === 'rfi' && allowed.has(item.recordId)).map(item => {
    const data = effectiveRecord(item).effective || item.normalized || {};
    return { type: 'RFI', identifier: data.rfiNumber || item.recordId, title: data.title || data.rfiNumber || item.recordId,
      context: [data.status, data.responsibleParty, data.drawingReference].filter(Boolean).join(' · ') || 'RFI details not reported',
      target: { kind: 'record', id: item.recordId, recordType: 'rfi' }, searchText: [data.rfiNumber, data.title, data.question, data.response, data.status, data.responsibleParty, data.drawingReference, data.discipline].join(' ') };
  }).filter(item => !needle || item.searchText.toLowerCase().includes(needle)).map(({ searchText, ...item }) => item);
}
function submittalKnowledgeResults(records = []) { return records.filter(item => item.recordType === 'submittal').map(item => { const normalized = item.normalized || {}; const effective = effectiveRecord(item).effective || normalized; const metadata = [effective.status, effective.revision ? `Rev ${effective.revision}` : '', effective.responsibleContractor].filter(value => String(value || '').trim()).join(' · '); return { type: 'SUBMITTAL', identifier: effective.submittalNumber || item.recordId, title: effective.title || effective.submittalNumber || item.recordId, context: metadata || 'Submittal metadata not reported', target: { kind: 'record', id: item.recordId, recordType: item.recordType } }; }); }

const SUBMITTAL_FIELDS = [
  ['GENERAL', [['Number', 'submittalNumber'], ['Revision', 'revision'], ['Title', 'title'], ['Spec Section', 'specificationSection'], ['Type', 'type'], ['Status', 'status']]],
  ['RESPONSIBILITY', [['Ball in Court Company', 'ballInCourtCompany'], ['Ball in Court', 'ballInCourt'], ['Responsible Contractor', 'responsibleContractor'], ['Submittal Manager', 'submittalManager']]],
  ['DATES', [['Submit By', 'submitBy'], ['Required On Site', 'requiredOnSiteDate'], ['Workflow Due', 'workflowDueDate'], ['Final Due', 'finalDueDate'], ['Returned Date', 'returnedDate'], ['Approved Date', 'approvedDate']]],
  ['WORKFLOW', [['Workflow Step', 'workflowStep'], ['Approvers', 'approvers'], ['Response', 'response']]]
];

function submittalDetail(record,compact=false) {
  const effective = effectiveRecord(record).effective || record.normalized || {};
  const sections = SUBMITTAL_FIELDS.map(([heading, fields]) => {
    const populated = fields.filter(([, key]) => effective[key] !== undefined && effective[key] !== null && String(effective[key]).trim() !== '');
    return populated.length ? `<section class="next-detail-group"><h3>${heading}</h3><dl>${populated.map(([label, key]) => `<div><dt>${label}</dt><dd>${esc(String(effective[key]).replace(/\r?\n/g, ', '))}</dd></div>`).join('')}</dl></section>` : '';
  }).join('');
  return `<article class="next-detail next-submittal-detail">${compact?'':`<p class="next-breadcrumb">Submittals / ${esc(effective.submittalNumber || record.recordId)}</p><h2>${esc(effective.title || effective.submittalNumber || record.recordId)}</h2>`}${sections}${!compact && effective.specificationSection ? `<section class="next-related-source"><h3>RELATED SPECIFICATION</h3><button data-spec="${esc(effective.specificationSection)}">Open specification ${esc(effective.specificationSection)}</button></section>` : ''}${sourceEvidencePanel({ ...record, effective }, record.sourceResolution?.status)}<details><summary>Correct the local status</summary><label class="next-edit-field">Status <input data-override-field="status" value="${esc(effective.status || '')}"></label><input data-override-reason placeholder="Reason (optional)"><button data-save-override>Save status</button>${record.overrides?.status ? '<button data-remove-override>Remove status override</button>' : ''}</details></article>`;
}

function sourceEvidencePanel(record, sourceStatus = '') {
  const evidence = buildSourceEvidenceModel(record, { sourceStatus });
  const fields = [['Spec Section', 'specificationSection'], ['Submittal Number', 'submittalNumber'], ['Revision', 'revision'], ['Title', 'title'], ['Status', 'status'], ['Responsible Contractor', 'responsibleContractor'], ['Ball In Court Company', 'ballInCourtCompany'], ['Ball In Court', 'ballInCourt'], ['Required On-Site Date', 'requiredOnSiteDate'], ['Workflow Step', 'workflowStep'], ['Approvers', 'approvers'], ['Response', 'response'], ['WF Due Date', 'workflowDueDate'], ['Final Due Date', 'finalDueDate'], ['Schedule Task', 'scheduleTask'], ['Activity ID', 'activityId'], ['Activity Name', 'name'], ['Start', 'start'], ['Finish', 'finish'], ['Location', 'location'], ['Responsibility', 'responsibleParty']];
  const rawEntries = Object.entries(evidence.raw).filter(([, value]) => String(value ?? '').trim());
  return `<details class="next-source-history"><summary>Source evidence</summary><p><strong>Source:</strong> ${esc(evidence.sourceDocumentId || 'Not reported')} · <strong>Row:</strong> ${esc(evidence.sourceRow || 'Not reported')} · <strong>Status:</strong> ${esc(evidence.sourceStatus)}</p><h4>Source value</h4><dl>${rawEntries.map(([key, value]) => `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join('') || '<p>Preserved source row values are not available.</p>'}</dl><h4>Normalized / effective values</h4><dl>${fields.filter(([, key]) => evidence.normalized[key] !== undefined || evidence.effective[key] !== undefined).map(([label, key]) => `<div><dt>${label}</dt><dd>Normalized: ${esc(evidence.normalized[key] ?? 'Not reported')} · Effective: ${esc(evidence.effective[key] ?? 'Not reported')}${evidence.overrides[key] ? ` · Override: ${esc(evidence.overrides[key].value)}` : ''}</dd></div>`).join('')}</dl></details>`;
}

function submittalsPage(records, selected) {
  if (selected.record) return `<section><button data-register-back>← Back to Submittals</button>${submittalDetail(selected.record)}</section>`;
  return `<section class="next-register"><div class="next-register-header"><div><p class="eyebrow">Project control</p><h1>Submittals</h1><p class="next-muted">${records.length} records</p></div><div class="next-register-controls"><input data-submittal-search placeholder="Search submittals"><select data-submittal-status><option value="">All statuses</option>${[...new Set(records.map(record => record.normalized?.status).filter(Boolean))].map(status => `<option>${esc(status)}</option>`).join('')}</select><select data-submittal-owner><option value="">All Ball in Court</option><option value="owned">Assigned</option><option value="unassigned">Unassigned</option></select></div></div><div class="next-register-table"><div class="next-register-heading"><span>Number</span><span>Title</span><span>Spec Section</span><span>Status</span><span>Ball in Court</span><span>Due Date</span></div>${records.map(record => { const value = effectiveRecord(record).effective || record.normalized || {}; return `<button data-record="${esc(record.recordId)}" class="next-register-row"><span>${esc(value.submittalNumber || record.recordId)}</span><strong>${esc(value.title || 'Untitled submittal')}</strong><span>${esc(value.specificationSection || '—')}</span><span>${esc(value.status || 'Not reported')}</span><span>${esc(value.ballInCourtCompany || value.ballInCourt || 'Unassigned')}</span><span>${value.workflowDueDate || value.finalDueDate ? esc(formatDate(value.workflowDueDate || value.finalDueDate)) : '—'}</span></button>`; }).join('')}</div></section>`;
}

function fieldEventLabel(event = {}) {
  return ({ requirement: 'Requirement established', inspection: 'Inspection', observation: event.status === 'FAIL' ? 'Failed observation' : 'Observation', deficiency: 'Deficiency opened', 'corrective-action': 'Corrective action', evidence: 'Evidence', reinspection: 'Reinspection', verification: 'Verification' })[event.type] || event.type;
}

function fieldStatusLabel(status = '') {
  return ({ FAIL: 'Failed', FAILED: 'Failed', PASS: 'Passed', VERIFIED: 'Verified', 'CORRECTION IN PROGRESS': 'Correction in progress', 'READY FOR REINSPECTION': 'Ready for reinspection' })[status] || status;
}

function formatFieldEventTimestamp(value = '') {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || 'Date not reported';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

function fieldHistoryEventLabel(event = {}) {
  if (event.type === 'deficiency-disposition') return 'Deficiency';
  if (event.type === 'corrective-action') return 'Corrective Action';
  if (event.type === 'reinspection') return 'Reinspection';
  return fieldEventLabel(event);
}

function fieldHistoryStatusLabel(event = {}) {
  if (event.type === 'deficiency') return event.status === 'OPEN' ? 'Opened' : event.status;
  if (event.type === 'deficiency-disposition') return 'Closed';
  return ({ COMPLETED: 'Completed', CLOSED: 'Closed', OPEN: 'Opened' })[event.status] || fieldStatusLabel(event.status || '');
}

function renderFieldHistory(projection, evidence = []) {
  const order = { inspection: 10, deficiency: 20, 'corrective-action': 30, reinspection: 40, 'deficiency-disposition': 50 };
  return projection.effectiveEvents.filter(item => item.type !== 'requirement').sort((a, b) => (order[a.type] || 90) - (order[b.type] || 90) || String(a.occurredAt || '').localeCompare(String(b.occurredAt || ''))).map(item => { const linked = evidence.filter(file => file.lifecycleEventId === item.id); return `<article class="next-field-history-event"><div class="next-field-history-meta"><strong>${esc(fieldHistoryEventLabel(item))}</strong><span>${esc(fieldHistoryStatusLabel(item))}</span><time>${esc(formatFieldEventTimestamp(item.occurredAt))}</time></div>${item.description ? `<p>${esc(item.description)}</p>` : ''}${linked.length ? `<div class="next-field-history-evidence"><strong>Evidence</strong>${linked.map(file => `<div><span>${file.mimeType.startsWith('image/') ? 'Photo' : 'File'} · ${esc(file.fileName)}</span><button type="button" data-field-evidence="${esc(file.evidenceId)}">Open</button></div>`).join('')}</div>` : ''}${item.effectiveAmendmentId ? `<small class="next-field-history-amendment">Amended · <button type="button" data-field-view-original="${esc(item.id)}">View original</button></small>` : ['inspection', 'deficiency', 'corrective-action', 'reinspection'].includes(item.type) ? `<button type="button" data-field-amend="${esc(item.id)}">Amend</button>` : ''}</article>`; }).join('') || '<p class="next-muted">No Mission field events have been recorded for this requirement.</p>';
}

function phase2FieldDetail(requirement, events = {}, openAction = '', evidence = [], attachments = [], evidenceError = '') {
  const projection = events.condition ? events : deriveFieldLifecycle(events.events || [], requirement.recordId);
  const history = renderFieldHistory(projection);
  const action = projection.condition === 'NOT INSPECTED' || projection.condition === 'FAILED' && !projection.deficiencyOpen ? 'inspection' : projection.deficiencyOpen && projection.readyForReinspection ? 'reinspection' : projection.deficiencyOpen ? 'corrective-action' : '';
  const attachmentMarkup = `<label>Attach evidence <input type="file" name="evidence" data-field-evidence-input accept="image/jpeg,image/png,image/heic,image/heif,application/pdf" multiple></label>${attachments.length ? `<small>${attachments.map(file => esc(file.name)).join(' · ')}</small>` : ''}${evidenceError ? `<small class="next-field-evidence-error">${esc(evidenceError)}</small>` : ''}`;
  const form = openAction === 'inspection' ? `<form class="next-field-inspection" data-field-action="inspection"><label>Result <select name="result"><option value="PASS">PASS</option><option value="FAIL">FAIL</option></select></label><label>Observation / note <textarea name="note" rows="2" required placeholder="Required for FAIL; optional for PASS"></textarea></label>${attachmentMarkup}<button type="submit">Save Inspection</button></form>` : openAction === 'deficiency' ? '<form class="next-field-inspection" data-field-action="deficiency"><p>Use the failed inspection observation as the deficiency description.</p><button type="submit">Create Deficiency</button></form>' : openAction === 'corrective-action' ? '<form class="next-field-inspection" data-field-action="corrective-action"><label>Corrective action note <textarea name="note" rows="2" required></textarea></label><button type="submit">Save Corrective Action</button></form>' : openAction === 'reinspection' ? `<form class="next-field-inspection" data-field-action="reinspection"><label>Result <select name="result"><option value="PASS">PASS</option><option value="FAIL">FAIL</option></select></label><label>Reinspection note <textarea name="note" rows="2" required placeholder="Required for FAIL; optional for PASS"></textarea></label>${attachmentMarkup}<button type="submit">Save Reinspection</button></form>` : '';
  const actionButton = !openAction && action ? `<button type="button" data-field-action-open="${action}">${action === 'inspection' ? 'Record Inspection' : action === 'corrective-action' ? 'Record Corrective Action' : 'Record Reinspection'}</button>` : '';
  const deficiencyButton = !openAction && projection.condition === 'FAILED' && !projection.deficiency ? '<button type="button" data-field-action-open="deficiency">Create Deficiency</button>' : '';
  const deficiency = projection.deficiency ? `<div class="next-field-deficiency"><strong>${projection.deficiencyOpen ? 'OPEN DEFICIENCY' : 'CLOSED DEFICIENCY'}</strong><p>${esc(projection.deficiency.description)}</p></div>` : '';
  return `<article class="next-field-inline-detail" data-field-inline-detail><p class="eyebrow">REQUIREMENT DETAIL</p><h3>${esc(requirement.title)}</h3><p class="next-breadcrumb">Building 61 › Room ${esc(requirement.room)} › ${esc(requirement.discipline)} › ${esc(requirement.title)}</p><dl class="next-field-facts"><div><dt>Mission condition</dt><dd>${esc(fieldStatusLabel(projection.condition))}</dd></div><div><dt>Legacy baseline</dt><dd>${esc(requirement.baselineCondition || 'Not reported')}</dd></div><div><dt>Verification basis</dt><dd>${esc(requirement.criterion || 'Not separately defined')}</dd></div><div><dt>Provenance</dt><dd>${esc(requirement.sourceProvenance?.workbook || '')} · ${esc(requirement.sourceProvenance?.sourceSheet || '')} · ${esc(requirement.sourceProvenance?.sourceCell || '')}</dd></div></dl>${deficiency}${actionButton}${deficiencyButton}${form}<h4>Mission History</h4><div class="next-field-history">${renderFieldHistory(projection, evidence)}</div></article>`;
}

function amendableFieldDetail(requirement, projection, openAction = '', evidence = [], attachments = [], evidenceError = '') {
  const amendTarget = openAction.startsWith('amend:') ? projection.effectiveEvents.find(item => item.id === openAction.slice(6)) : null;
  const originalTarget = openAction.startsWith('original:') ? projection.events.find(item => item.id === openAction.slice(9)) : null;
  const action = projection.condition === 'NOT INSPECTED' || projection.condition === 'FAILED' && !projection.deficiencyOpen ? 'inspection' : projection.deficiencyOpen && projection.readyForReinspection ? 'reinspection' : projection.deficiencyOpen ? 'corrective-action' : '';
  const form = amendTarget ? `<form class="next-field-inspection" data-field-action="amend"><input type="hidden" name="targetEventId" value="${esc(amendTarget.id)}"><label>Current entry <textarea name="correctedNote" rows="2" required>${esc(amendTarget.description || '')}</textarea></label><label>Reason for correction <textarea name="reason" rows="2" required></textarea></label><button type="submit">Save Amendment</button><button type="button" data-field-action-cancel>Cancel</button></form>` : originalTarget ? `<div class="next-field-original"><strong>Original entry</strong><p>${esc(originalTarget.description || 'No narrative recorded.')}</p><button type="button" data-field-action-cancel>Close original</button></div>` : '';
  const actionButton = !openAction && action ? `<button type="button" data-field-action-open="${action}">${action === 'inspection' ? 'Record Inspection' : action === 'corrective-action' ? 'Record Corrective Action' : 'Record Reinspection'}</button>` : '';
  const deficiencyButton = !openAction && projection.condition === 'FAILED' && !projection.deficiency ? '<button type="button" data-field-action-open="deficiency">Create Deficiency</button>' : '';
  const actionForm = !openAction ? '' : phase2FieldDetail(requirement, projection, openAction, evidence, attachments, evidenceError).match(/<form class="next-field-inspection"[^>]*data-field-action="(?:inspection|deficiency|corrective-action|reinspection)"[\s\S]*?<\/form>/)?.[0] || '';
  const deficiency = projection.deficiency ? `<div class="next-field-deficiency"><strong>${projection.deficiencyOpen ? 'OPEN DEFICIENCY' : 'CLOSED DEFICIENCY'}</strong><p>${esc(projection.deficiency.description)}</p></div>` : '';
  const sourceRefs = [...(requirement.relatedDrawings || []), ...(requirement.supportingDrawings || [])];
  const sourceMarkup = sourceRefs.length ? `<details class="next-field-context"><summary>Project Knowledge · ${sourceRefs.length} supporting source${sourceRefs.length === 1 ? '' : 's'}</summary><div class="next-field-sources">${sourceRefs.map(ref => `<article><strong>${esc(ref.sheetNumber || ref.sectionNumber || 'Canonical source')}</strong><span>${esc(ref.type === 'drawing' ? 'Supporting drawing context' : 'Supporting specification context')}</span>${ref.type === 'drawing' ? `<button type="button" data-workspace-drawing="${esc(ref.sheetNumber)}">Open Drawing</button>` : `<button type="button" data-workspace-specification="${esc(ref.sectionNumber)}">Open Specification</button>`}</article>`).join('')}</div></details>` : '';
  const historyMarkup = `<details class="next-field-history-disclosure"><summary>View Mission History (${projection.effectiveEvents.filter(item => item.type !== 'requirement').length})</summary><div class="next-field-history">${history}</div></details>`;
  return `<article class="next-field-inline-detail" data-field-inline-detail><p class="eyebrow">REQUIREMENT DETAIL</p><h3>${esc(requirement.title)}</h3><p class="next-breadcrumb">Building 61 › Room ${esc(requirement.room)} › ${esc(requirement.discipline)} › ${esc(requirement.title)}</p><p>Mission condition: <strong>${esc(fieldStatusLabel(projection.condition))}</strong></p><p>Acceptance basis: ${esc(requirement.criterion || 'Acceptance criteria not separately defined')}</p><p>Legacy baseline: ${esc(requirement.baselineCondition || 'Not reported')}</p>${deficiency}${actionButton}${deficiencyButton}${form}${actionForm}${historyMarkup}${sourceMarkup}<p class="next-muted">${esc(requirement.sourceProvenance?.workbook || '')} · ${esc(requirement.sourceProvenance?.sourceSheet || '')} · ${esc(requirement.sourceProvenance?.sourceCell || '')}</p></article>`;
}

function inlineFieldRequirementDetail(requirement, events = [], inspectionOpen = false) {
  const refs = [...(requirement.relatedDrawings || []), ...(requirement.supportingDrawings || [])];
  const history = events.filter(item => item.type !== 'requirement');
  return `<article class="next-field-inline-detail" data-field-inline-detail><p class="eyebrow">REQUIREMENT DETAIL</p><h3>${esc(requirement.title)}</h3><p class="next-breadcrumb">Building 61 › Room ${esc(requirement.room)} › ${esc(requirement.discipline)} › ${esc(requirement.title)}</p><dl class="next-field-facts"><div><dt>Mission condition</dt><dd>${esc(fieldStatusLabel(requirement.currentCondition))}</dd></div><div><dt>Legacy baseline</dt><dd>${esc(requirement.baselineCondition || 'Not reported')}</dd></div><div><dt>Verification basis</dt><dd>${esc(requirement.criterion || 'Not separately defined')}</dd></div><div><dt>Provenance</dt><dd>${esc(requirement.sourceProvenance.workbook)} · ${esc(requirement.sourceProvenance.sourceSheet)} · ${esc(requirement.sourceProvenance.sourceCell)}</dd></div></dl>${requirement.currentCondition === 'NOT INSPECTED' ? `<button type="button" data-record-inspection>Record Inspection</button>${inspectionOpen ? '<form class="next-field-inspection" data-field-inspection><strong>Result: PASS</strong><label>Note <textarea name="note" rows="2" placeholder="Optional inspection note"></textarea></label><button type="submit">Save PASS inspection</button></form>' : ''}` : ''}<h4>Mission History</h4><div class="next-field-history">${history.map(item => `<article><strong>${esc(fieldEventLabel(item))}</strong><span>${esc(fieldStatusLabel(item.status || ''))}</span><time>${esc(formatFieldEventTimestamp(item.occurredAt))}</time>${item.description ? `<p>${esc(item.description)}</p>` : ''}</article>`).join('') || '<p class="next-muted">No Mission field events have been recorded for this requirement.</p>'}</div><h4>Supporting project context</h4><div class="next-field-sources">${refs.map(ref => `<article><strong>${esc(ref.sheetNumber)}</strong><span>Supporting room context · not direct criterion proof</span><button data-workspace-drawing="${esc(ref.sheetNumber)}">Open Drawing</button></article>`).join('') || '<p class="next-muted">No supporting source context is currently linked.</p>'}</div></article>`;
}

const fieldQueuePriority = Object.freeze({ FAILED: 0, 'READY FOR REINSPECTION': 1, 'NOT INSPECTED': 2, VERIFIED: 3 });
function fieldInspectionQueue(requirements = []) { return [...requirements].sort((a, b) => (fieldQueuePriority[a.currentCondition] ?? 4) - (fieldQueuePriority[b.currentCondition] ?? 4)); }
function fieldQueueSummary(items = []) { return { total: items.length, verified: items.filter(item => item.currentCondition === 'VERIFIED').length, failed: items.filter(item => item.currentCondition === 'FAILED').length, ready: items.filter(item => item.currentCondition === 'READY FOR REINSPECTION').length, notInspected: items.filter(item => item.currentCondition === 'NOT INSPECTED').length }; }

function inspectionFormPage({ workspace, requirements = [], form = null, filter = 'All', incompleteOnly = false }) {
  const draft = form || createInspectionForm({ requirements, room: requirements[0]?.room || '' });
  const progress = inspectionFormProgress(draft);
  const disciplines = [...new Set(requirements.map(item => item.discipline))];
  const visible = draft.rows.filter(row => (!filter || filter === 'All' || row.discipline === filter) && (!incompleteOnly || row.result === 'N/O'));
  const rows = visible.map(row => `<div class="next-inspection-row"><div><strong>${esc(row.title)}</strong><small>${esc(row.discipline)}</small></div><label><input type="radio" name="result:${esc(row.requirementId)}" value="PASS" ${row.result === 'PASS' ? 'checked' : ''}> PASS</label><label><input type="radio" name="result:${esc(row.requirementId)}" value="FAIL" ${row.result === 'FAIL' ? 'checked' : ''}> FAIL</label><label><input type="radio" name="result:${esc(row.requirementId)}" value="N/O" ${row.result === 'N/O' ? 'checked' : ''}> N/O</label><button type="button" data-inspection-note="${esc(row.requirementId)}">${row.note ? 'Edit Note' : 'Add Note'}</button>${row.note || (form?.editingNote === row.requirementId) ? `<textarea name="note:${esc(row.requirementId)}" rows="2" placeholder="Observation">${esc(row.note)}</textarea>` : ''}</div>`).join('');
  return `<section class="next-inspection-form"><p class="eyebrow">FIELD INSPECTION</p><h2>Building 61 · Room ${esc(draft.room)}</h2><p class="next-muted">Inspection form · ${esc(draft.inspectionType)} · ${esc(draft.actor)}</p><div class="next-inspection-form-meta"><label>Visit notes<textarea name="visitNotes" rows="2">${esc(draft.visitNotes)}</textarea></label><p>Results entered: <strong>${progress.entered} / ${progress.total}</strong></p></div><nav class="next-inspection-filters"><button type="button" data-inspection-filter="All">All</button>${disciplines.map(item => `<button type="button" data-inspection-filter="${esc(item)}">${esc(item)}</button>`).join('')}<label><input type="checkbox" data-inspection-incomplete ${incompleteOnly ? 'checked' : ''}> Show incomplete only</label></nav><form data-inspection-form><div class="next-inspection-grid"><div>Requirement</div><div>PASS</div><div>FAIL</div><div>N/O</div><div>Observation</div>${rows}</div><div class="next-inspection-actions"><button type="button" data-inspection-save>Save Draft</button><button type="submit">Review Submission</button><button type="button" data-inspection-cancel>Cancel</button></div></form></section>`;
}

function roomFirstFieldVerificationPage({ workspace, records, baselineRequirements = [], selectedRoom = '', selectedDiscipline = '', selectedRequirementId = '', inspectionOpen = '', fieldEvidence = [], fieldEvidenceFiles = [], fieldEvidenceError = '' }) {
  const realRecords = records.filter(item => !item.metadata?.fixture);
  const requirements = projectFieldRequirements(baselineRequirements, records);
  const rooms = [...new Set(requirements.map(item => item.room))];
  const roomRequirements = selectedRoom ? requirements.filter(item => item.room === selectedRoom) : [];
  const disciplines = [...new Set(roomRequirements.map(item => item.discipline))];
  const visibleRequirements = selectedDiscipline ? roomRequirements.filter(item => item.discipline === selectedDiscipline) : [];
  const requirement = visibleRequirements.find(item => item.recordId === selectedRequirementId) || (selectedRequirementId ? requirements.find(item => item.recordId === selectedRequirementId) : null);
  const statusSummary = items => `${items.length} requirements · ${items.filter(item => item.currentCondition === 'VERIFIED').length} verified · ${items.filter(item => item.currentCondition !== 'VERIFIED').length} not inspected`;
  const roomMarkup = rooms.map(room => { const items = requirements.filter(item => item.room === room); const summary = fieldQueueSummary(items); return `<div class="next-field-room-card"><button class="next-field-room" data-field-room="${esc(room)}"><strong>${esc(room)}</strong><span>${summary.total} Requirements</span><small>${summary.verified} Verified · ${summary.failed} Failed · ${summary.notInspected} Not Inspected</small></button><button type="button" data-field-start-inspection="${esc(room)}">Start Inspection</button></div>`; }).join('');
  const queue = fieldInspectionQueue(roomRequirements);
  const roomSummary = fieldQueueSummary(roomRequirements);
  const groupMarkup = disciplines.map(discipline => { const items = fieldInspectionQueue(roomRequirements.filter(item => item.discipline === discipline)); const summary = fieldQueueSummary(items); return `<details class="next-field-group" ${selectedDiscipline === discipline ? 'open' : ''}><summary data-field-discipline="${esc(discipline)}">${esc(discipline)} <strong>${items.length}</strong><small>${summary.verified} verified · ${summary.notInspected} not inspected</small></summary><div class="next-field-requirements">${items.map(item => `<div class="next-field-requirement-item"><button class="${item.recordId === selectedRequirementId ? 'selected' : ''}" data-field-requirement="${esc(item.recordId)}"><strong>${esc(item.title)}</strong><span>${esc(fieldStatusLabel(item.currentCondition))}</span><small>${esc(item.baselineCondition || 'Baseline not reported')}</small></button>${item.recordId === selectedRequirementId ? amendableFieldDetail(item, item.lifecycleProjection, inspectionOpen, fieldEvidence, fieldEvidenceFiles, fieldEvidenceError) : ''}</div>`).join('')}</div></details>`; }).join('');
  const sourceRefs = requirement ? [...(requirement.relatedDrawings || []), ...(requirement.supportingDrawings || [])] : [];
  const detail = '';
  const heading = selectedRoom ? `<p class="next-breadcrumb">Building 61 › Room ${esc(selectedRoom)}</p><h2>Room ${esc(selectedRoom)}</h2><p class="next-muted">${roomRequirements.length} requirements</p>` : `<p class="next-breadcrumb">Building 61</p><h2>Field Verification</h2><p class="next-muted">Select the room you are standing in.</p>`;
  const actionable = queue.filter(item => item.currentCondition !== 'VERIFIED');
  const queueHeader = selectedRoom ? `<section class="next-field-queue-header"><p class="eyebrow">FIELD INSPECTION</p><h3>Room ${esc(selectedRoom)}</h3><p>${roomSummary.verified} / ${roomSummary.total} verified</p><p class="next-muted">${roomSummary.failed} failed · ${roomSummary.ready} ready for reinspection</p>${actionable.length ? '<button type="button" data-field-continue>Continue Inspection</button>' : `<strong>Room inspection complete · ${roomSummary.verified} / ${roomSummary.total} requirements verified</strong>`}${roomSummary.ready ? '<button type="button" data-field-start-reinspection="'+esc(selectedRoom)+'">Start Reinspection</button>' : ''}${selectedRequirementId && actionable.length ? '<button type="button" data-field-next>Next Requirement</button>' : ''}</section>` : '';
  return `<div class="next-field-verification"><header class="next-field-heading"><div><p class="eyebrow">FIELD VERIFICATION</p>${heading}</div><div class="next-stats next-field-summary"><div><strong>${requirements.length}</strong><span>Requirements</span></div><div><strong>${realRecords.filter(item => item.type === 'deficiency' && item.status !== 'CLOSED').length}</strong><span>Open Deficiencies</span></div><div><strong>${requirements.filter(item => item.currentCondition === 'READY FOR REINSPECTION').length}</strong><span>Ready for Reinspection</span></div><div><strong>${requirements.filter(item => item.currentCondition === 'VERIFIED').length}</strong><span>Verified</span></div></div></header>${queueHeader}${selectedRoom ? `<section class="next-field-card"><p class="eyebrow">INSPECTION QUEUE</p>${groupMarkup}</section>` : `<section class="next-field-card"><p class="eyebrow">ROOMS</p><div class="next-field-rooms">${roomMarkup}</div></section>`}</div>`;
}

function fieldVerificationPage({ workspace, records, projection, baselineRequirements = [], selectedRequirementId = '' }) {
  const realRecords = records.filter(item => !item.metadata?.fixture);
  const requirements = baselineRequirements;
  const openDeficiencies = realRecords.filter(item => item.type === 'deficiency' && item.status !== 'CLOSED').length;
  const ready = realRecords.filter(item => item.status === 'READY FOR REINSPECTION').length;
  const verified = requirements.filter(item => item.currentCondition === 'VERIFIED').length;
  const requirement = requirements.find(item => item.recordId === selectedRequirementId) || requirements[0] || projection?.requirement;
  const displayedProjection = requirement?.recordType === 'field-requirement' ? { requirement: { ...requirement, title: requirement.title }, condition: requirement.currentCondition, events: [], sourceRefs: [...(requirement.relatedDrawings || []), ...(requirement.supportingDrawings || [])] } : projection;
  const deficiency = displayedProjection?.events.find(item => item.type === 'deficiency');
  const action = displayedProjection?.events.find(item => item.type === 'corrective-action');
  const sourceRefs = displayedProjection?.sourceRefs || [];
  const groupsMarkup = [...new Map(requirements.map(item => [item.discipline, requirements.filter(value => value.discipline === item.discipline)])).entries()].map(([discipline, items]) => `<details class="next-field-group" open><summary>${esc(discipline)} <strong>${items.length}</strong></summary><div class="next-field-requirements">${items.map(item => `<button data-field-requirement="${esc(item.recordId)}"><strong>${esc(item.room)}</strong><span>${esc(item.title)}</span><small>${esc(item.currentCondition)} · ${esc(item.sourceProvenance.sourceSheet)} ${esc(item.sourceProvenance.sourceCell)}</small></button>`).join('')}</div></details>`).join('');
  return `<div class="next-field-verification"><header class="next-field-heading"><div><p class="eyebrow">FIELD VERIFICATION</p><h2>${esc(workspace.name)}</h2><p class="next-muted">Source-backed requirements and recorded verification history.</p></div><div class="next-stats next-field-summary"><div><strong>${requirements.length}</strong><span>Requirements</span></div><div><strong>${openDeficiencies}</strong><span>Open Deficiencies</span></div><div><strong>${ready}</strong><span>Ready for Reinspection</span></div><div><strong>${verified}</strong><span>Verified</span></div></div></header>${requirements.length ? `<section class="next-field-card"><p class="eyebrow">REQUIREMENT LIST</p>${groupsMarkup}</section>` : ''}<aside class="next-field-fixture"><strong>DEVELOPMENT ACCEPTANCE SCENARIO</strong><span>Field events shown below are controlled test records and are not Bedford field history.</span></aside>${requirement ? `<article class="next-field-card"><p class="eyebrow">REQUIREMENT</p><h3>${esc(requirement.title)}</h3><div class="next-field-condition"><span>Current condition</span><strong>${esc(fieldStatusLabel(displayedProjection.condition))}</strong></div><dl class="next-field-facts"><div><dt>Scope</dt><dd>${esc(workspace.name)} · ${esc(requirement.discipline)} · ${esc(requirement.room)}</dd></div><div><dt>Baseline state</dt><dd>${esc(requirement.baselineCondition || 'Not reported')}</dd></div><div><dt>Acceptance basis</dt><dd>${esc(requirement.criterion || 'Acceptance criteria not yet separately defined')}</dd></div><div><dt>Provenance</dt><dd>${esc(requirement.sourceProvenance.sourceSheet)} · ${esc(requirement.sourceProvenance.sourceCell)}</dd></div></dl></article>` : '<p class="next-muted">No field requirements are currently available.</p>'}<section class="next-field-card"><p class="eyebrow">LIFECYCLE HISTORY</p><div class="next-field-timeline">${(displayedProjection?.events || []).map(event => `<article class="next-field-event"><div class="next-field-event-marker"></div><div><p class="eyebrow">${esc(fieldEventLabel(event))}</p><h3>${esc(event.title || event.type)}</h3><time>${esc(formatDate(event.occurredAt.slice(0, 10)))}</time>${event.status ? `<strong class="next-field-status">${esc(fieldStatusLabel(event.status))}</strong>` : ''}<p>${esc(event.description || 'No additional notes recorded.')}</p></div></article>`).join('') || '<p class="next-muted">No Mission field events have been recorded for this requirement.</p>'}</div></section>${deficiency ? `<section class="next-field-card"><p class="eyebrow">DEFICIENCY</p><h3>${esc(deficiency.title)}</h3><p><strong>Status:</strong> ${esc(fieldStatusLabel(deficiency.status))}</p><p>${esc(deficiency.description)}</p><p class="next-muted">Related failed observation: ${esc(displayedProjection.events.find(item => item.type === 'observation')?.title || 'Not separately identified')}</p>${action ? `<p class="next-muted">Corrective action: ${esc(action.title)}</p>` : ''}</section>` : ''}${action ? `<section class="next-field-card"><p class="eyebrow">CORRECTIVE ACTION</p><h3>${esc(action.title)}</h3><p><strong>Status:</strong> ${esc(fieldStatusLabel(action.status))}</p><p>${esc(action.description)}</p><p class="next-muted">Related deficiency: ${esc(deficiency?.title || 'Not separately identified')}</p></section>` : ''}<section class="next-field-card"><p class="eyebrow">SOURCE BASIS</p><p class="next-muted">Supporting canonical evidence for the synthesized requirement context.</p><div class="next-field-sources">${sourceRefs.map(ref => ref.type === 'drawing' ? `<article><strong>${esc(ref.sheetNumber)}</strong><span>Drawing · ${esc(ref.relationship || 'supporting canonical evidence')}</span><button data-workspace-drawing="${esc(ref.sheetNumber)}">Open Drawing</button></article>` : `<article><strong>${esc(ref.sectionNumber)} — VIDEO SURVEILLANCE</strong><span>Specification · supporting canonical evidence · Pages ${esc(ref.pageStart)}–${esc(ref.pageEnd)}</span><button data-workspace-specification="${esc(ref.sectionNumber)}">Open Specification</button></article>`).join('')}</div></section></div>`;
}

function p6ScheduleMarkup(snapshot, selected, activities, today) {
  if (!snapshot) return '<p>P6 schedule unavailable.</p>';
  const current = selected.p6ActivityId && activities.find(a => a.id === selected.p6ActivityId);
  if (current) {
    const ties = p6ActivityRelationships(snapshot, current.id);
    const impact = scheduleImpactTrace(snapshot, current.id);
    const ids = new Set(activities.map(a => a.id));
    const linkRows = links => links.map(({activity:a})=>a && ids.has(a.id)
      ? `<button data-p6-activity="${esc(a.id)}">${esc(a.name)} · ${range(a)}</button>`
      : `<p>${esc(a?.name || 'Unknown activity')} · ${esc(a?.id)} (outside this area)</p>`).join('');
    return `<button data-p6-back>← Back to schedule</button>
      <h2>${esc(current.name)}</h2><p>Planned · <strong>${range(current)}</strong></p>
      <p>${esc(current.id)} · P6 last scheduled ${label(snapshot.summary?.projectDataDate)}</p>
      <p>${current.actualStart?'Actual start '+label(current.actualStart):'No actual start recorded'} · ${current.actualFinish?'Actual finish '+label(current.actualFinish):'No actual finish recorded'}</p>
      <details><summary>Activity details</summary>
      <p>${esc(current.status)} · ${esc(current.wbs)} · ${esc(current.calendarName)} · TASK row ${esc(current.sourceRow)}</p>
      <p>Resources · ${esc(current.resources || 'Unlisted')}</p>
      <p>Total float (hours) · ${esc(current.totalFloatHours ?? 'Unknown')} · Free float (hours) · ${esc(current.freeFloatHours ?? 'Unknown')}</p>
      <p>Remaining hours · ${esc(current.remainingDurationHours)} · Physical completion (%) · ${esc(current.percentComplete)}</p>
      <p>Constraint · ${esc(current.constraintType || 'None listed')} ${esc(current.constraintDate)}</p></details>
      <details><summary>Before and after this activity</summary><h3>Before</h3>${linkRows(ties.predecessors)||'None listed'}
      <h3>After</h3>${linkRows(ties.successors)||'None listed'}
      <details><summary>Further schedule links</summary><p>Up to four steps ahead, limited to 60 activities.</p>${linkRows(impact.affected.slice(0,60))}</details></details>`;
  }
  const focus = selected.p6Focus || 'all';
  const controls = analyzeP6Schedule({...snapshot, activities}, {today});
  const todayRows = [...new Set([...controls.starting.filter(a=>day(a.start)===today),...controls.finishing.filter(a=>day(a.finish)===today)])];
  const filtered = {today:todayRows, active:controls.activeWindow, overdue:controls.overdue,
    lookahead:[...new Set([...controls.starting,...controls.finishing])], milestones:controls.milestones,
    starting:controls.starting,finishing:controls.finishing,openStarts:controls.openStarts,openFinishes:controls.openFinishes}[focus] || activities;
  const source = {activities:[...filtered].sort((a,b)=>focus==='overdue'?day(b.finish).localeCompare(day(a.finish)):day(a.start).localeCompare(day(b.start)))};
  const display = selected.p6Display === 'gantt';
  const options = [['all','All dates'],['today','Starts or finishes today'],['active','Spans today'],['lookahead','Starts or finishes through '+label(controls.until)],['overdue','Past finish · confirm status'],['milestones','Key dates'],['starting','Upcoming starts'],['finishing','Upcoming finishes'],['openStarts','No predecessor'],['openFinishes','No successor']];
  const results = searchP6Activities(source,{query:selected.p6Query,status:selected.p6Status,offset:selected.p6Offset});
  return `<p class="plan-note p6-source-date">P6 baseline · ${label(snapshot.summary?.projectDataDate)} · Planned dates only</p>
    <form data-p6-search><input type="search" name="p6Query" aria-label="Find activity" placeholder="Find an activity or ID" value="${esc(selected.p6Query)}">
    <select name="p6Focus" aria-label="Filter activities">${options.map(([key,name])=>`<option value="${key}" ${focus===key?'selected':''}>${name}</option>`).join('')}</select>
    <button type="submit">Search</button>${selected.p6Query||focus!=='all'?'<button type="button" data-p6-reset>Clear</button>':''}</form>
    ${display?renderP6Gantt(source,selected,null,{today}):`<p>${results.total?`${results.offset+1}–${results.offset+results.rows.length} of ${results.total} activities`:'No matching activities.'}</p>
    ${results.rows.map(a=>`<button class="plan-row" data-p6-activity="${esc(a.id)}"><strong>${range(a)}</strong><span>${esc(a.name)}<small>${esc(a.id)}</small></span></button>`).join('')}
    ${results.total>results.limit?`<div class="next-gantt-pagination"><button data-p6-page="prev" ${results.offset?'':'disabled'}>Previous</button><button data-p6-page="next" ${results.offset+results.limit>=results.total?'disabled':''}>Next</button></div>`:''}`}`;
}

function schedulePage(model, selected, workspace=null) {
  const renderActivity=(snapshot,options,activities,today)=>{
    const html=p6ScheduleMarkup(snapshot,options,activities,today);
    if(!workspace||!options.p6ActivityId)return html;
    const activity=activities.find(item=>item.id===options.p6ActivityId);
    if(!activity)return html;
    const scopeSheets=workspace.sourceSheets||[];
    const drawingNumbers=new Set(scopeSheets.map(item=>String(item.sheetNumber||item).toUpperCase()));
    const drawings=(model.drawings?.records||[]).filter(item=>drawingNumbers.has(String(item.sheetNumber).toUpperCase()));
    const evidence=activitySourceConnections({workspace,activity,records:model.records||[],schedule:model.p6Schedule,sections:model.specificationManual||[],drawings});
    const recordRows=rows=>rows.map(item=>`<button data-record="${esc(item.recordId)}"><strong>${esc(item.number)} — ${esc(item.title)}</strong><span>${esc(item.type)} · ${esc(item.status||'Status not reported')}${item.specificationSection?' · Section '+esc(item.specificationSection):''}</span><small>Source row ${esc(item.sourceRow||'unknown')} · ${item.relationship==='explicit-activity-field'?'Activity ID in source field':'Building only — no activity link'}</small></button>`).join('');
    return html+`<section class="activity-source-connections"><h2>Connected project records</h2><p class="next-muted">${esc(evidence.warning)}</p><h3>Records citing this P6 activity · ${evidence.linked.length}</h3><div class="next-record-table">${recordRows(evidence.linked)||'<p class="next-muted">No imported record explicitly cites this P6 activity.</p>'}</div><details><summary>Other records identified with this building · ${evidence.buildingRecords.length}</summary><p class="next-muted">These are building-level records only, not confirmed prerequisites to this activity.</p><div class="next-record-table">${recordRows(evidence.buildingRecords)||'<p class="next-muted">No additional building-identified records.</p>'}</div></details><details><summary>Specification sections cited by those records · ${evidence.specifications.length}</summary><div class="next-record-table">${evidence.specifications.map(spec=>`<button data-spec="${esc(spec.sectionNumber)}"><strong>${esc(spec.sectionNumber)}</strong><span>${esc(spec.title||'Specification section')}</span><small>Procore record citation — verify activity applicability</small></button>`).join('')||'<p class="next-muted">No specification section cited in the identified records.</p>'}</div></details><details><summary>Drawing sheets cited by those records · ${evidence.drawings.length}</summary><div class="next-record-table">${evidence.drawings.map(d=>`<button data-drawing="${esc(d.sheetNumber)}"><strong>${esc(d.sheetNumber)}</strong><span>${esc(d.title||'Drawing sheet')}</span><small>Exact sheet token cited in record — verify applicability</small></button>`).join('')||'<p class="next-muted">No exact drawing-sheet citation in identified records.</p>'}</div></details></section>`;
  };
  return (selected.planOrigin&&!selected.p6ActivityId?'<button data-desk-back>← Back to search</button>':'')+renderSchedule({schedule:model.p6Schedule,lookahead:model.contractorLookahead,records:model.records,workspace,selected,renderP6:renderActivity});
}


function buildingWorkspacePage(model, selected = {}) {
  const workspace = selected.workspace;
  const connections = model.workspaceConnections?.[workspace.id] || { drawings: [], specifications: [], indexedSpecifications: [], relationshipSpecifications: [], submittals: [], relatedSubmittals: [], schedule: [], documents: [], relatedDocuments: [], ballInCourt: [], relatedProjectKnowledge: [], counts: {} };
  const section = selected.workspaceSection || 'schedule';
  const linkedRfis = workspaceRfiLinks(workspace, model.records || []);
  const daily = workspaceDailyBrief({workspace,schedule:model.p6Schedule,rfis:linkedRfis,submittals:connections.submittals});
  const reconciliation = section==='schedule'&&!selected.p6ActivityId && reconcileSubmittalsSchedule({records:model.records||[],schedule:model.p6Schedule,workspace,today:daily.today});
  const decisionKey = `workspaces-mission-companion:submittal-p6-decisions:${workspace.id}`;
  const decisions = (()=>{try{return JSON.parse(localStorage.getItem(decisionKey)||'[]')}catch{return []}})();
  const readiness = section==='schedule'&&!selected.p6ActivityId && buildWorkspaceReadiness({workspace,schedule:model.p6Schedule,rfis:linkedRfis,submittals:connections.submittals,allSubmittals:(model.records||[]).filter(r=>r.recordType==='submittal'),decisions,today:daily.today});
  const showLinks = section==='schedule' && !selected.p6ActivityId;
  const lookaheadDecisionKey = 'workspaces-mission-companion:building-61-lookahead-mappings:'+(model.sharedPlanId||'2026-12-16');
  const lookaheadDecisions = (()=>{try{return JSON.parse(localStorage.getItem(lookaheadDecisionKey)||'[]')}catch{return []}})();
  const contractorComparison = showLinks && workspace.id==='building-61' && model.p6Schedule && model.contractorLookahead ? applyLookaheadMappings({comparison:reconcileContractorLookahead({schedule:model.p6Schedule,lookahead:model.contractorLookahead}),schedule:model.p6Schedule,decisions:lookaheadDecisions}) : null;
  const reviewedCrosswalk = contractorComparison && !model.sharedPlanId ? reviewedBuilding61Crosswalk({schedule:model.p6Schedule,lookahead:model.contractorLookahead}) : null;
  const varianceReport = reviewedCrosswalk ? building61VarianceReport({schedule:model.p6Schedule,lookahead:model.contractorLookahead}) : null;
  const workspaceLifecycleId = lifecycleWorkspaceId(workspace);
  const tools = ['schedule', 'submittals', 'rfis', 'drawings', 'specifications', 'documents'];
  if (workspaceLifecycleId === 'B61') tools.push('field-verification');
  tools.push('notes');
  const toolLabels = {schedule:'Schedule',submittals:'Submittals',rfis:'RFIs',drawings:'Drawings',specifications:'Specifications',documents:'Documents','field-verification':'Field inspections',notes:'Notes'};
  const primaryWorkspaceTools = ['schedule', 'submittals', 'rfis', 'drawings', 'specifications'];
  const secondaryWorkspaceTools = tools.filter(item => !primaryWorkspaceTools.includes(item));
  const workspaceButton = item => `<button class="${item===section?'active':''}" data-workspace-section="${item}" aria-current="${item===section?'page':'false'}">${esc(toolLabels[item])}</button>`;
  const workspaceNavigation = primaryWorkspaceTools.map(workspaceButton).join('') + `<details class="workspace-more" ${secondaryWorkspaceTools.includes(section)?'open':''}><summary>More${secondaryWorkspaceTools.includes(section)?' · '+esc(toolLabels[section]):''}</summary><div class="workspace-more-options">${secondaryWorkspaceTools.map(workspaceButton).join('')}</div></details>`;
  const evidenceLinks=model.recordEvidenceReport?.buildings?.[String(workspace.buildingId).toUpperCase()]||[];
  const knownSpecs=new Map((model.specificationManual||[]).map(s=>[specKey(s.sectionNumber),s]));
  const evidenceSpecLinks=submittalRows(model.records,workspace).filter(r=>knownSpecs.has(specKey(r.data.specificationSection)));
  const evidenceSummary=`<details class="workspace-source-evidence"><summary>Source rows across both registers, including revisions · ${evidenceLinks.length} (expand)</summary><p class="next-muted">From the accepted project records currently loaded, not live Procore status. Explicit location is stronger than a title mention. Shared/general records are not automatically assigned to every building.</p><p><strong>${evidenceLinks.filter(link=>link.relationship==='explicit-location').length}</strong> explicit location · <strong>${evidenceLinks.filter(link=>link.relationship!=='explicit-location').length}</strong> title/reference mentions · <strong>${evidenceSpecLinks.length}</strong> submittals referencing indexed specification sections</p><div class="next-record-table">${evidenceLinks.map(link=>`<button data-record="${esc(link.recordId)}"><strong>${esc(link.sourceRecordId)} · ${esc(link.title)}</strong><span>${esc(link.recordType)} · ${link.relationship==='explicit-location'?'Location field':'Title/reference only — verify'}${link.specificationSection?' · Spec '+esc(link.specificationSection):''}</span><small>${esc(link.sourceDocumentId)} · CSV row ${esc(link.sourceRow||'unknown')} · ${esc(link.status)}</small></button>`).join('')||'<p class="next-muted">No records explicitly located or named for this building in the imported CSV. General project submittals are not included.</p>'}</div></details>`;
  const specSubmittalLinks=!evidenceSpecLinks.length?'':`<details class="workspace-source-evidence"><summary>Submittals referencing specification sections · ${evidenceSpecLinks.length}</summary><p class="next-muted">These are source-field references, not verified drawing applicability or approved work release.</p><div class="next-record-table">${evidenceSpecLinks.map(r=>`<button data-record="${esc(r.record.recordId)}"><strong>${esc(r.number)} · ${esc(r.data.specificationSection)}</strong><span>${esc(r.title)}</span><small>${esc(r.scope)} · ${esc(r.status)}</small></button>`).join('')||'<p class="next-muted">No building-identified submittal in the import references an indexed specification section.</p>'}</div></details>`;
  const workspaceNotes = (model.notes || []).filter(note => note.workspaceId === workspace.id && !note.archived);

  const linkedSpecKeys=new Set(connections.indexedSpecifications.map(item=>specKey(item.sectionNumber)));
  const manualSpecifications=(model.specificationManual||[]).filter(item=>!linkedSpecKeys.has(specKey(item.sectionNumber)));
  const fieldLifecycle = model.fieldLifecycle?.filter(item => item.workspaceId === workspaceLifecycleId) || [];
  const baselineRequirements = model.baselineRequirements?.filter(item => item.workspaceId === workspaceLifecycleId) || [];
  const fieldProjection = fieldLifecycle.length ? deriveFieldLifecycle(fieldLifecycle, fieldLifecycle.find(item => item.type === 'requirement')?.requirementId) : null;
  const readinessMarkup = !showLinks ? '' : `<section class="workspace-readiness"><h2>${esc(workspace.name)} · Work and linked records</h2><p class="next-muted">${esc(readiness.warning)}</p><div class="next-brief-metrics"><div class="workspace-daily-metric"><strong>${readiness.total}</strong><span>Activities in 21-day work window</span></div><div class="workspace-daily-metric"><strong>${readiness.notVerified}</strong><span>Not verified</span></div><div class="workspace-daily-metric"><strong>${readiness.linkedActivities}</strong><span>Activities with reviewed submittal links</span></div><div class="workspace-daily-metric"><strong>${readiness.unresolvedLinkedSubmittals}</strong><span>Linked submittals not A/AAN/Closed</span></div><div class="workspace-daily-metric"><strong>${readiness.openDirectRfis}</strong><span>Open directly located RFIs</span></div><div class="workspace-daily-metric"><strong>${readiness.openDirectSubmittals}</strong><span>Open directly mapped submittals</span></div></div><p class="next-muted">Review prerequisites for each activity: ${readiness.stages.map(s=>esc(s.name)).join(' · ')}. These are review categories, not claims that each category applies to every activity.</p><div class="next-readiness-list">${readiness.rows.map(a=>`<article class="next-readiness-item"><div><strong>${esc(a.id)} — ${esc(a.name)}</strong><p class="next-muted">${esc(formatDate(a.start))} – ${esc(formatDate(a.finish))} · ${esc(a.wbs)} · TASK row ${a.sourceRow}</p><p><strong>Not verified:</strong> ${esc(a.reason)}</p>${a.links.length?`<div class="next-readiness-linked"><strong>Reviewed submittal relationships (${a.links.length})</strong>${a.links.map(l=>`<button data-record="${esc(l.recordId)}"><strong>${esc(l.number)} — ${esc(l.title)}</strong><span>${esc(l.statusLabel)} (${esc(l.status)}) · reviewed by ${esc(l.reviewer)} · ${esc(l.reason)}</span><small>Procore row ${esc(l.sourceRow)} · Imported status; approval applicability not verified</small></button>`).join('')}</div>`:''}</div><button data-p6-activity="${esc(a.id)}">Open P6 activity</button></article>`).join('')||'<p class="next-muted">No activities in the 21-day scheduled work window.</p>'}</div></section>`;
  const reviewedMarkup = reviewedCrosswalk ? `<section class="workspace-pilot-audit"><h3>Reviewed Building 61 P6 crosswalk · Analyst proposals</h3><p><strong>${reviewedCrosswalk.direct} direct counterpart</strong> · ${reviewedCrosswalk.aggregated} aggregated activity · ${reviewedCrosswalk.related} related work items · ${reviewedCrosswalk.unmapped} without a direct counterpart. These are reviewed recommendations, <strong>not contractor-confirmed mappings or approved schedule changes</strong>.</p><div class="next-readiness-list">${reviewedCrosswalk.rows.map(r=>`<article class="next-readiness-item"><div><strong>PDF row ${r.row} — ${esc(r.name)}</strong><p>${esc(r.review?.confidence||'Not reviewed')}</p><p>${esc(r.review?.note||'')}</p>${r.review?.counterparts.map(a=>`<p class="next-muted"><button data-p6-activity="${esc(a.id)}">${esc(a.id)} — ${esc(a.name)}</button> · P6 ${esc(a.start)} → ${esc(a.finish)}</p>`).join('')||'<p class="next-muted">No equivalent activity ID established.</p>'}${r.review?.missingIds.length?`<p>Missing source IDs: ${esc(r.review.missingIds.join(', '))}</p>`:''}</div></article>`).join('')}</div></section>` : '';
  const contractorMarkup = contractorComparison ? `<section class="workspace-contractor-lookahead"><h3>Contractor's December 16 lookahead · Building 61</h3><p><strong>${contractorComparison.rows.length} Building 61 tasks</strong> in the contractor PDF; ${contractorComparison.otherScopeCount} separate general, ductbank, and MCR tasks excluded. Source: ${esc(contractorComparison.sourceFile)} · PDF page 1, rows 4–11.</p><p class="next-muted">${esc(contractorComparison.warning)}</p><div class="next-readiness-list">${contractorComparison.rows.map(r=>`<article class="next-readiness-item"><div><strong>PDF row ${r.row} — ${esc(r.name)}</strong><p>Contractor planned: ${esc(r.start)} → ${esc(r.finish)}</p><p class="next-muted">${esc(r.mappingStatus)} · ${r.candidates.length} text candidate(s)</p>${r.verifiedMapping?`<p><strong>Confirmed P6:</strong> ${esc(r.verifiedMapping.id)} — ${esc(r.verifiedMapping.name)} · start variance ${r.verifiedVariance.startDays} calendar days · finish variance ${r.verifiedVariance.finishDays} calendar days (contractor minus P6). These are date differences, not approved changes.</p>`:''}<p class="next-muted">Prerequisites: ${r.prerequisites.map(p=>`${esc(p.name)} — ${esc(p.status)}`).join(' · ')}</p><button data-lookahead-map="${r.row}">Review / map to P6</button>${r.candidates.map(c=>`<p class="next-muted"><button data-p6-activity="${esc(c.id)}">${esc(c.id)} — ${esc(c.name)}</button> · P6 ${esc(c.start)} → ${esc(c.finish)} · shared terms: ${esc(c.shared.join(', '))}</p>`).join('')||'<p class="next-muted">No reliable automatic activity candidate; needs manual P6 mapping.</p>'}</div></article>`).join('')}</div></section>` : '<p class="next-muted">Contractor PDF not loaded. P6-only projection follows.</p>';
  const lookaheadReview = selected.lookaheadReview;
  const lookaheadReviewForm = lookaheadReview && contractorComparison ? `<form data-lookahead-decision class="next-match-review"><h3>Review contractor row ${lookaheadReview.row} against P6</h3><p class="next-muted">Select the authoritative P6 activity ID, not merely a text suggestion. This confirms the relationship, not the work release.</p><label>P6 activity ID<input name="activityId" required list="building61-p6-ids" value="${esc(lookaheadReview.activityId||'')}" placeholder="BFV.61.…"></label><datalist id="building61-p6-ids">${scheduleWorkspaceActivities({id:'building-61'},model.p6Schedule?.activities||[]).map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</datalist><label>Reviewer<input name="reviewer" required></label><label>Evidence / rationale<textarea name="reason" required placeholder="Drawing, spec, activity description or contractor confirmation"></textarea></label><button type="submit" name="decision" value="confirmed">Confirm P6 mapping</button><button type="submit" name="decision" value="rejected">Reject candidate</button><button type="button" data-lookahead-cancel>Cancel</button></form>` : '';
  const matchSource = new Map((model.records||[]).filter(r=>r.recordType==='submittal').map(r=>[r.recordId,r]));
  const reconciliationMarkup = !showLinks ? '' : `<section class="workspace-reconciliation"><h2>${esc(workspace.name)} · Submittals and P6 activities</h2><p class="next-muted">${esc(reconciliation.warning)}</p><div class="next-brief-metrics">${[['Mapped to building',reconciliation.summary.direct],['Title mentions — verify',reconciliation.summary.related],['Explicit P6 links',reconciliation.summary.explicitLinked],['Missing activity links',reconciliation.summary.missingScheduleTask],['Past listed due date',reconciliation.summary.overdue]].map(([label,n])=>`<div class="workspace-daily-metric"><strong>${n}</strong><span>${esc(label)}</span></div>`).join('')}</div><p class="next-muted">Procore statuses: ${Object.entries(reconciliation.summary.statusCounts).filter(([,n])=>n).map(([k,n])=>`${esc(k)}: ${n}`).join(' · ')}. Status codes are preserved as exported; A = Approved, AAN = Approved as noted, D/RR = Revise and resubmit.</p><div class="next-readiness-list">${reconciliation.rows.map(r=>`<article class="next-readiness-item"><div><strong>${esc(r.number)} — ${esc(r.title)}</strong><p class="next-muted">${esc(r.scope)} · ${esc(r.statusLabel)} (${esc(r.status)}) · ${esc(r.responsible||'No owner reported')}</p><p class="next-muted">Required onsite: ${esc(r.requiredOnSiteDate||'Not recorded')} · Final due: ${esc(r.finalDueDate||'Not recorded')} · P6 link: ${esc(r.explicitActivity?.id||'Not established')} · Procore row ${esc(r.sourceRow)}</p><div class="next-match-candidates"><strong>Suggested P6 activity relationships — unverified</strong>${proposeSubmittalActivityCandidates({submittal:matchSource.get(r.recordId)?.normalized,workspace,schedule:model.p6Schedule}).map(c=>{const prior=decisions.filter(d=>d.submittalId===r.recordId&&d.activityId===c.activityId).at(-1);return `<div class="next-match-candidate"><span>${esc(c.activityId)} — ${esc(c.activityName)}<small>Matched terms: ${esc(c.matchedTerms.join(', '))} · ${esc(c.classification)}${prior?` · Last review: ${esc(prior.decision)} by ${esc(prior.reviewer)}`:''}</small></span><button data-match-review="${esc(r.recordId)}" data-match-activity="${esc(c.activityId)}">Review match</button></div>`}).join('')||'<p class="next-muted">No defensible text-based candidates. Manual mapping required.</p>'}</div></div><button data-record="${esc(r.recordId)}">Open submittal</button></article>`).join('')||'<p class="next-muted">No submittals explicitly located or referenced to this building.</p>'}</div></section>`;
  const matchReview = selected.matchReview;
  const reviewForm = matchReview ? `<form data-match-decision class="next-match-review"><h3>Review submittal-to-P6 relationship</h3><p>${esc(matchReview.submittalId)} → ${esc(matchReview.activityId)}</p><p class="next-muted">This records a human-reviewed relationship only. It does not certify submittal approval or work readiness.</p><label>Reviewer<input name="reviewer" required placeholder="Your name"></label><label>Reason / evidence reference<textarea name="reason" required placeholder="Explain why this submittal applies to this activity; cite supporting documents"></textarea></label><button type="submit" name="decision" value="confirmed">Confirm relationship</button><button type="submit" name="decision" value="rejected">Reject suggestion</button><button type="button" data-match-cancel>Cancel</button></form>` : '';
  const varianceMarkup = varianceReport ? `<section class="workspace-variance"><h2>Building 61 · Compare dates</h2><p class="next-muted">Contractor source: ${esc(varianceReport.sourceFile)} (${esc(varianceReport.contractorDate)}) · P6 last scheduled: ${esc(varianceReport.p6Date)}. ${esc(varianceReport.warning)}</p><div class="next-brief-metrics">${[['Direct comparable',varianceReport.direct],['Provisional barrier comparison',varianceReport.provisional],['Aggregated abatement',varianceReport.aggregated],['Not date-comparable',varianceReport.noDirect]].map(([label,count])=>`<div class="workspace-variance-metric"><strong>${count}</strong><span>${esc(label)}</span></div>`).join('')}</div><div class="next-readiness-list">${varianceReport.rows.map(r=>`<article class="next-readiness-item"><div><h3>PDF row ${r.row} · ${esc(r.name)}</h3><p><strong>Contractor planned:</strong> ${esc(r.contractorStart)} → ${esc(r.contractorFinish)}</p><p><strong>Classification:</strong> ${esc(r.classification)}</p>${r.differences.map(d=>`<p class="workspace-variance-difference"><button data-p6-activity="${esc(d.id)}">${esc(d.id)} — ${esc(d.name)}</button><span>P6: ${esc(d.start)} → ${esc(d.finish)}</span><strong>Start ${d.startDifferenceDays>=0?'+':''}${d.startDifferenceDays} days · Finish ${d.finishDifferenceDays>=0?'+':''}${d.finishDifferenceDays} days</strong></p>`).join('')||'<p class="next-muted">No defensible direct date comparison; related work does not equal the lookahead deliverable.</p>'}<p>${esc(r.note)}</p><p><strong>Required follow-up:</strong> ${esc(r.action)}</p><p class="next-muted">${esc(r.status)} · ${esc(r.owner)} · ${esc(r.source)}</p></div></article>`).join('')}</div><p class="next-muted">Positive differences mean the contractor lookahead date is later than the P6 date. Mapping and dates remain subject to source verification.</p></section>` : '';
  const sourceTools = showLinks ? `<details class="plan-records" ${matchReview || lookaheadReview?'open':''}>
    <summary>Review linked records</summary>
    ${lookaheadReviewForm}${reviewForm}
    ${contractorMarkup?`<details><summary>Contractor tasks and P6 links</summary>${contractorMarkup}${reviewedMarkup}${varianceMarkup}</details>`:''}
    <details><summary>Submittals and P6 activities</summary>${reconciliationMarkup}</details>
    <details><summary>Supporting records for upcoming work</summary>${readinessMarkup}</details>
  </details>` : '';
  const sectionBody = section === 'field-verification'
    ? roomFirstFieldVerificationPage({ workspace, records: fieldLifecycle, baselineRequirements, selectedRoom: selected.fieldRoom, selectedDiscipline: selected.fieldDiscipline, selectedRequirementId: selected.fieldRequirementId, inspectionOpen: selected.inspectionOpen, fieldEvidence: model.fieldEvidence || [], fieldEvidenceFiles: selected.fieldEvidenceFiles || [], fieldEvidenceError: selected.fieldEvidenceError || '' })
    : section === 'inspection-form'
    ? inspectionFormPage({ workspace, requirements: (selected.inspectionForm?.rows?.length ? baselineRequirements.filter(item => selected.inspectionForm.rows.some(row => row.requirementId === item.recordId)) : baselineRequirements).filter(item => item.room === selected.fieldRoom), form: selected.inspectionForm, filter: selected.inspectionFilter, incompleteOnly: selected.inspectionIncomplete })
    : section === 'rfis'
    ? registerView({records:model.records,workspace,selected,kind:section}) + evidenceSummary
    : section === 'drawings'
    ? `<h2>Drawings · ${connections.drawings.length} sheets</h2><form class="next-corpus-search" data-corpus-search="workspace-drawings"><input name="query" value="${esc(selected.workspaceDrawingQuery || '')}" placeholder="Search ${esc(workspace.name)} drawings…"><button type="submit">Search</button>${selected.workspaceDrawingQuery?'<button type="button" data-clear-library="workspaceDrawingQuery">Clear</button>':''}</form>${groupedRecords(connections.drawings, selected.workspaceDrawingQuery, 'sheetNumber')}`
    : section === 'documents'
      ? `<h2>Documents</h2><div class="next-stats workspace-spec-summary"><div><strong>${connections.documents.length}</strong><span>Source-backed</span></div><div><strong>${connections.relatedDocuments.length}</strong><span>Related</span></div><div><strong>${connections.documents.length + connections.relatedDocuments.length}</strong><span>Total known</span></div></div><h3>SOURCE-BACKED DOCUMENTS</h3><div class="next-record-table">${connections.documents.map(item => `<button data-workspace-document="${esc(item.id)}"><strong>${esc(item.title || item.name || item.id)}</strong><span>${esc(item.category || item.documentType || 'Source document')}</span><small>${esc(item.sourceStatus || 'Source available')} · ${esc(item.id)}</small></button>`).join('') || `<p class="next-muted">Mission Companion does not currently know of any authoritative documents mapped to ${esc(workspace.name)}.</p>`}</div>${connections.relatedDocuments.length ? `<h3>RELATED PROJECT DOCUMENTS</h3><div class="next-record-table">${connections.relatedDocuments.map(item => `<div class="next-workspace-spec-reference"><strong>${esc(item.title || item.name || item.id)}</strong><span>Relationship known through project knowledge</span><small>Source content not currently connected</small></div>`).join('')}</div>` : ''}`
      : section === 'specifications'
        ? `<h2>Specifications · ${connections.indexedSpecifications.length} indexed sections</h2><form class="next-corpus-search" data-corpus-search="workspace-specifications"><input name="query" value="${esc(selected.workspaceSpecificationQuery || '')}" placeholder="Search ${esc(workspace.name)} specifications…"><button type="submit">Search</button>${selected.workspaceSpecificationQuery?'<button type="button" data-clear-library="workspaceSpecificationQuery">Clear</button>':''}</form><p class="next-muted">Sheet citations show where a section is named. Check suggested sections against the scope of work.</p>${groupedRecords(connections.indexedSpecifications, selected.workspaceSpecificationQuery, 'sectionNumber')}${specSubmittalLinks}<details class="workspace-full-spec-manual" ${selected.workspaceSpecificationQuery?'open':''}><summary>Full IFC specification manual · ${model.specificationManual?.length||0} sections (project-wide)</summary><p class="next-muted">All indexed contract sections are searchable here, including those not yet associated with this building. Project-wide availability is not proof of building applicability.</p>${groupedRecords(manualSpecifications,selected.workspaceSpecificationQuery,'sectionNumber')}</details> ${!selected.workspaceSpecificationQuery && connections.relationshipSpecifications.length ? `<h3>RELATIONSHIP-ONLY SPECIFICATIONS</h3><div class="next-record-table">${connections.relationshipSpecifications.map(item => `<div class="next-workspace-spec-reference"><strong>${esc(item.sectionNumber)}</strong><span>${esc(item.title || 'Specification section')}</span><small>Relationship known · Source content not currently indexed</small></div>`).join('')}</div>` : ''}`
        : section === 'schedule'
          ? schedulePage(model,selected,workspace) + sourceTools
          : section === 'notes'
            ? `<h2>Notes</h2><div class="next-notes-header"><p class="next-muted">Mission Companion-authored notes for ${esc(workspace.name)}.</p><button data-add-native-note>+ Add Note</button></div><div class="next-record-table">${workspaceNotes.map(note => `<article data-native-note="${esc(note.id)}"><strong>${esc(note.text)}</strong><small>Mission Companion Note · ${esc(note.category || 'General')} · Updated ${esc(note.updatedAt)}</small><div><button data-edit-native-note>Edit</button><button data-delete-native-note>Delete</button></div></article>`).join('') || `<p class="next-muted">No Mission Companion notes have been created for ${esc(workspace.name)}.</p>`}</div>`
          : section === 'submittals'
            ? registerView({records:model.records,workspace,selected,kind:section,related:connections.relatedSubmittals,labels:{
              direct:'Direct to this workspace',related:'Related project submittals',
              explanation:'The title, description or sheet number references this building. Confirm the work applies here.'
            }}) + evidenceSummary
              : `<h2>${section[0].toUpperCase() + section.slice(1)}</h2><p class="next-muted">No authoritative ${section} records are currently related to ${workspace.name}.`;
  return `<main class="next-main workspace-page"><button data-workspaces-back>← Back to Workspaces</button><section><div class="workspace-heading"><h1>${esc(workspace.name)}</h1>${workspace.id==='building-61'?'<a class="workspace-owner-link" href="./owner-command.html">Meeting brief ↗</a>':''}</div>${buildingBrief(model,workspace)}<nav class="next-nav workspace-tabs simple-workspace-nav" aria-label="Workspace sections">${workspaceNavigation}</nav>${sectionBody}</section></main>`;
}


function renderChiefText(value = '') {
  const lines = String(value || '').split(/\r?\n/);
  return lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed) return '<div class="next-chief-spacer"></div>';
    const heading = trimmed.replace(/^#{1,6}\s+/, '');
    const isHeading = heading !== trimmed;
    const bullet = heading.replace(/^[-*•]\s+/, '');
    const isBullet = bullet !== heading;
    const numbered = bullet.replace(/^\d+[.)]\s+/, '');
    const isNumbered = numbered !== bullet;
    const safe = esc(numbered).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    if (isHeading) return `<h3>${safe}</h3>`;
    if (isBullet) return `<li>${safe}</li>`;
    if (isNumbered) return `<li>${safe}</li>`;
    return `<p>${safe}</p>`;
  }).join('').replace(/((?:<li>.*?<\/li>)+)/g, '<ul>$1</ul>');
}

function chiefStructuredMarkup(answer) {
  if (!answer || !Array.isArray(answer.specifications) && !Array.isArray(answer.drawings)) return '';
  const queryType = answer.queryType || '';
  const isBuilding = ['building', 'building-discipline', 'building-drawings', 'discipline'].includes(queryType);
  if (!isBuilding || (!answer.specifications?.length && !answer.drawings?.length)) return '';
  const question = String(answer.question || '');
  const buildingId = answer.buildingId || question.match(/building\s+(\d+)/i)?.[1] || (question.match(/\b(MCR)\b/i)?.[1] || '');
  const building = buildingId ? (String(buildingId).toUpperCase() === 'MCR' ? 'MCR' : `Building ${buildingId}`) : '';
  const discipline = answer.discipline || (question.match(/telecom(?:munications)?/i) ? 'Telecommunications' : queryType === 'building-discipline' ? 'Project discipline' : 'Project knowledge');
  const allDrawings = answer.drawings || [];
  const drawings = allDrawings.slice(0, 8);
  const specifications = (answer.specifications || []).slice(0, 8);
  const drawingGroups = [['Most relevant drawings', drawings.filter(item => item.evidenceClass === 'DIRECT')], ['Also related', drawings.filter(item => item.evidenceClass === 'SUPPORTING')]].filter(([, items]) => items.length);
  const drawingMarkup = drawingGroups.map(([label, items]) => `<h3>${esc(label)}</h3><div class="next-chief-result-list">${items.map(item => `<div><strong>${esc(item.sheetNumber || item.pageId || '')}</strong><span>${esc(item.sheetTitle || item.title || 'Drawing sheet')}${item.evidenceReason && item.evidenceClass === 'DIRECT' ? `<small>${esc(item.evidenceReason)}</small>` : ''}</span><button type="button" data-chief-drawing="${esc(item.sheetNumber || item.pageId || '')}">Open Drawing</button></div>`).join('')}</div>`).join('');
  const scopeLabel = discipline || 'Canonical';
  const scopeMarkup = allDrawings.length ? `<div class="next-chief-drawing-scope"><strong>${esc(scopeLabel)} drawing set</strong><span>${allDrawings.length} sheets total</span><button type="button" data-chief-drawing-scope="${esc(building)}">View all ${allDrawings.length} ${esc(scopeLabel.toLowerCase())} drawings</button></div>` : '';
  return `<div class="next-chief-structured"><h2>${esc(building)}${building ? ' · ' : ''}${esc(discipline)}</h2><p class="next-chief-summary">${esc(answer.answer || '')}</p><div class="next-chief-counts"><span>${answer.drawings?.length || 0} drawings</span><span>${answer.specifications?.length || 0} specifications</span></div>${drawings.length ? drawingMarkup + scopeMarkup : ''}${specifications.length ? `<h3>Specifications</h3><div class="next-chief-result-list">${specifications.map(item => `<div><strong>${esc(item.sectionNumber || '')}</strong><span>${esc(item.sectionTitle || item.title || 'Specification section')}</span><button type="button" data-chief-spec="${esc(item.sectionNumber || '')}">View Specification</button></div>`).join('')}</div>` : ''}</div>`;
}

function chiefEvidenceMarkup(message) {
  const evidence = Array.isArray(message.evidence) ? message.evidence.filter(item => item && (item.title || item.source || item.documentId || item.excerpt || item.text)) : [];
  if (!evidence.length) return '';
  return `<details class="next-chief-evidence"><summary>View evidence (${evidence.length})</summary><div>${evidence.slice(0, 12).map(item => `<article><strong>${esc(item.title || item.source || item.documentId || 'Source evidence')}</strong>${item.location ? `<small>${esc(item.location)}</small>` : ''}${item.excerpt || item.text ? `<p>${esc(String(item.excerpt || item.text).slice(0, 320))}</p>` : ''}</article>`).join('')}</div></details>`;
}

function chiefMessageMarkup(item) {
  if (item.role === 'user') return `<p>${esc(item.content || '')}</p>`;
  if(item.chiefSources){
    const buttons=item.chiefSources.map(({kind,id,title,page})=>{
      if(kind==='ntp')return '<a target="_blank" rel="noopener" href="project-documents/bedford/drawings/C08 - Notice to Proceed Sawtooth - EHRM Upgrades Bedford MA.pdf">Open C08 notice ↗</a>';
      const key={record:'record',task:'linked-task',spec:'spec',sheet:'chief-drawing',plan:'chief-plan'}[kind];
      const attrs=key?`data-${key}="${esc(id)}"`:`data-chief-tab="${esc(kind)}" data-chief-target="${esc(id)}"`;
      return `<button type="button" ${attrs} data-chief-page="${Number(page)||''}">${esc(title)} ↗</button>`;
    }).join('');
    const extra=(item.chiefMoreRows||[]).map(group=>{
      const rows=group.rows.map(row=>{
        const attr=row.task?'data-linked-task="'+esc(row.task)+'"':row.record?'data-record="'+esc(row.record)+'"':'';
        return '<li>'+(attr?'<button type="button" '+attr+'>'+esc(row.text)+' ↗</button>':esc(row.text))+'</li>';
      }).join('');
      const heading=(group.week?'Week '+esc(group.week)+' · ':'')+esc(group.source)+' · '+group.rows.length+(group.additional?' more':'');
      return '<details class="chief-week-more next-chief-evidence"><summary>'+heading+'</summary><ul>'+rows+'</ul></details>';
    }).join('');
    const saved=String(item.content||'').includes('Three-week lookahead') && !item.content.includes('already overdue') && !item.content.includes('No open items with verified due dates');
    const rerun=saved?'<button type="button" data-chief-example="Give me a three-week lookahead for '+esc(item.chiefScope||'the project')+'.">Refresh saved lookahead</button>':'';
    return `<div class="next-chief-answer">${rerun}${renderChiefText(item.content)}${extra}</div>${buttons?`<div class="chief-proof"><strong>Open source</strong>${buttons}</div>`:''}`;
  }
  const structured = chiefStructuredMarkup(item.specificationAnswer);
  return structured || `<div class="next-chief-answer"><h3>Answer / findings</h3>${renderChiefText(item.content || '')}</div>${chiefEvidenceMarkup(item)}`;
}

function drawingDetailPage(model, selected = {}) {
  const drawing = selected.drawing || {};
  const related = (selected.drawingRelationships || []).filter(item => item.sectionNumber);
  const specs = related.map(item => `<article><strong>${esc(item.sectionNumber)}</strong><span>${esc(item.sectionTitle || item.title || 'Specification section')}</span><small>${item.origin==='pdf-citation'?'Cited on sheet · PDF p. '+esc(item.pageNumber)+' · '+esc(item.evidenceText):'Suggested from drawing discipline/type · verify applicability'}</small><button type="button" data-drawing-spec="${esc(item.sectionNumber)}">Open specification section</button></article>`).join('');
  const emptyLinks = model.unavailableDrawingLinks?.has(drawing.buildingId)
    ? 'The specification links for this building could not be loaded. Reload the page to retry.'
    : 'No specification links are recorded for this sheet.';
  const buildingSchedule = model.workspaces?.find(w=>String(w.buildingId).toUpperCase()===String(drawing.buildingId).toUpperCase());
  const scheduleCount = buildingSchedule ? scheduleWorkspaceActivities(buildingSchedule,model.p6Schedule?.activities||[]).length : 0;
  const documents = model.documents?.records?.filter(item => item.id === drawing.documentId || item.id === drawing.sourceDocumentId || item.title === drawing.sourceFileName) || [];
  const cited=questionRows(model.records).filter(r=>referencedSheets(r.record,[drawing]).length);
  const submitted=submittalRows(model.records).filter(r=>referencedSheets(r.record,[drawing]).length);
  const drawingSubs=submitted.length?`<h3>Submittals citing this sheet</h3>${submitted.map(r=>`<button data-record="${esc(r.record.recordId)}">${esc(r.number)} · ${esc(r.status)}<br>${esc(r.title)}</button>`).join('')}`:'';
  const citations=cited.length?`<h3>RFIs citing this sheet</h3>${cited.map(r=>`<button data-record="${esc(r.recordId)}">RFI ${esc(r.number)} · ${esc(r.status)}<br>${esc(r.title)}</button>`).join('')}`:'';
  return `<main class="next-main next-drawing-detail"><div class="next-drawing-topbar"><button type="button" data-drawing-back>← Back</button><div><p class="eyebrow">Drawing</p><h1>${esc(drawing.sheetNumber || drawing.sheetId || 'Drawing')}</h1><p>${esc(drawing.sheetTitle || drawing.title || 'Drawing sheet')}</p></div><div class="next-drawing-controls"><button type="button" data-drawing-control="fit">Fit</button><button type="button" data-drawing-control="zoom-out">−</button><span data-drawing-zoom>100%</span><button type="button" data-drawing-control="zoom-in">+</button><button type="button" data-drawing-control="fullscreen">Full Screen</button></div></div><div class="next-drawing-body"><aside class="next-drawing-knowledge"><h2>Related records</h2>${buildingSchedule?`<h3>Building schedule</h3><button type="button" data-drawing-building-schedule="${esc(buildingSchedule.id)}">Open ${esc(buildingSchedule.name)} schedule (${scheduleCount} baseline P6 activities)</button><p class="next-muted">Building-level schedule only. No verified activity-to-sheet relationship is implied.</p>`:''}${citations}${drawingSubs}<h3>Related specifications</h3>${specs ? `<div>${specs}</div>` : `<p>${emptyLinks}</p>`}${documents.length ? `<h3>Documents</h3>${documents.map(item => `<button type="button" data-drawing-document="${esc(item.id)}">${esc(item.title || item.name || 'Source PDF')} <span>Open →</span></button>`).join('')}` : ''}</aside><section class="next-drawing-reader" data-next-drawing-reader><div class="next-drawing-stage" data-plans-stage><canvas data-plans-canvas aria-label="Drawing PDF page"></canvas><p class="next-drawing-status" data-drawing-status>Loading drawing…</p></div></section></div><footer class="next-drawing-footer"><button type="button" data-drawing-control="previous">‹ Previous</button><span>Sheet ${esc(selected.sheetIndex + 1)} of ${esc(selected.sheetCount)}</span><button type="button" data-drawing-control="next">Next ›</button></footer></main>`;
}

function page(model, active = 'workspaces', selected = {}) {
  if (active==='rfis'||active==='submittals') {
    if(selected.record)return recordPage(model,selected);
    return `<main class="next-main"><section>${registerView({records:model.records,selected,kind:active})}</section></main>`;
  }
  if(active==='specifications'&&selected.specification)return sectionPage(model,{...selected,reverse:selected.reverse||[]});
  if (active === 'drawing-detail') return drawingDetailPage(model, selected);
  if (active === 'chief') {
    const messages = (engine.activeConversation()?.conversation?.messages || engine.activeConversation()?.messages || []).slice(-30);
    const activeConversation = engine.activeConversation();
    const history = engine.conversations().map(item => `<div class="next-chief-history-row"><button type="button" class="next-chief-history-item ${item.conversationId === activeConversation?.conversationId ? 'active' : ''}" data-chief-conversation="${esc(item.conversationId)}"><strong>${esc(item.title || item.messages?.find(message => message.role === 'user')?.content?.slice(0, 52) || 'New conversation')}</strong><small>${item.messages?.length || 0} messages</small></button><button type="button" class="next-chief-delete" data-chief-delete="${esc(item.conversationId)}" aria-label="Delete conversation: ${esc(item.title || 'New conversation')}">Delete</button></div>`).join('');
    const attachments = selected.chiefAttachments || [];
    return `<main class="next-main next-chief-surface"><div class="next-chief-layout"><aside class="next-chief-history"><div class="next-chief-history-heading"><h2>Conversation History</h2><button type="button" class="next-chief-clear" data-chief-clear>Clear all</button></div><button type="button" class="next-chief-new" data-chief-new>+ New Chat</button>${history || '<p class="next-muted">No saved conversations.</p>'}</aside><section class="next-chief-conversation"><header class="next-chief-header"><div><p class="eyebrow">Mission Companion</p><h1>Chief</h1>${selected.workspaceContext ? `<p class="next-chief-context">${esc(selected.workspaceContext)}</p>` : ''}</div><span class="next-chief-mode">Project records</span></header><section class="next-chief-messages" aria-label="Chief conversation">${messages.map(item => `<article class="next-chief-message ${item.role === 'user' ? 'user' : 'assistant'}"><strong>${item.role === 'user' ? 'You' : 'Chief'}</strong>${chiefMessageMarkup(item)}<button type="button" data-chief-copy="${esc(item.id || '')}">Copy</button>${item.chiefMoreRows?.length?'<button type="button" data-chief-full="'+esc(item.id||'')+'">Copy with details</button>':''}</article>`).join('') || '<div class="next-chief-empty"><h2>What needs your attention?</h2><p>Ask about a building, record, sheet or specification.</p><div class="chief-proof"><button data-chief-example="Give me a three-week lookahead for Building 61.">Building 61 lookahead</button><button data-chief-example="Which RFIs are open project wide?">Open RFIs</button><button data-chief-example="What spec does 62P-101 cite?">Trace a sheet</button><button data-chief-example="How many days are allowed for OIT cutover?">OIT cutover allowance</button></div></div>'}</section><form data-next-chief-form class="next-chief-composer"><textarea name="prompt" rows="2" placeholder="Ask Chief about your project or follow up on the last answer…" autocomplete="off"></textarea><div class="next-chief-composer-actions"><label class="next-chief-attach">📎<input type="file" multiple data-chief-attachment hidden><span>Attach to chat</span></label><button type="submit" ${selected.chiefSubmitting ? 'disabled' : ''}>${selected.chiefSubmitting ? 'Thinking…' : 'Ask Chief'}</button></div><div class="next-chief-attachments" data-chief-attachments>${attachments.map(item => `<span>${esc(item.name)} · metadata only</span>`).join('')}</div></form></section></div></main>`;
  }
  if (active === 'workspaces' && selected.workspace) return buildingWorkspacePage(model, selected);
  if (active === 'workspaces'||active==='overview') return model.directoryHtml?.() || workspaceDirectoryPage(model);
  if (active === 'documents') return documentsPage(model, selected);
  if (active === 'project-knowledge') return projectKnowledgePage(model, selected);
  const structured = active === 'submittals' ? model.records.filter(item => item.recordType === 'submittal') : active === 'schedule' ? (model.scheduleRegister || []) : [];
  const register = active === 'submittals' ? submittalsPage(structured, selected) : active === 'schedule' && !model.p6Schedule ? `<section><p class="eyebrow">Project control</p><h1>Schedule</h1><p class="next-muted">${structured.length} authoritative milestones and activities</p>${selected.record ? `<article class="next-detail"><p class="next-breadcrumb">Schedule / ${esc(selected.record.activityId || selected.record.recordId)}</p><h2>${esc(selected.record.name)}</h2>${[['Activity ID', selected.record.activityId], ['Start', selected.record.start], ['Finish / Due', selected.record.finish], ['Status', selected.record.status], ['Location', selected.record.location], ['Responsibility', selected.record.responsibility]].filter(([, value]) => value).map(([label, value]) => `<p><strong>${label}:</strong> ${esc(value)}</p>`).join('')}${sourceEvidencePanel({ ...selected.record, effective: effectiveRecord(selected.record).effective }, selected.record.sourceResolution?.status || selected.record.sourceStatus || '')}</article>` : `<div class="next-record-table next-schedule-register"><div class="next-register-heading"><span>Activity / Milestone</span><span>Start</span><span>Finish / Due</span><span>Status</span><span>Location</span><span>Responsibility</span></div>${structured.map(item => `<button data-record="${esc(item.recordId)}" class="next-register-row"><strong>${esc(item.name)}</strong><span>${esc(item.start || '—')}</span><span>${esc(item.finish || '—')}</span><span>${esc(item.status || '—')}</span><span>${esc(item.location || '—')}</span><span>${esc(item.responsibility || '—')}</span></button>`).join('') || '<p class="next-muted">No authoritative schedule records are available.</p>'}</div>`}</section>` : '';
  const content = active === 'documents' ? `<section><h1>Documents</h1><div class="next-table">${model.documents.records.map(item => `<article><strong>${esc(item.title)}</strong><span>${esc(item.category)}</span><small>${esc(item.sourceStatus)} · ${esc(item.id)}</small></article>`).join('') || '<p>No project documents are available.</p>'}</div></section>` : active === 'drawings' ? `<section><p class="eyebrow">Project tool</p><h1>Drawings</h1>${selected.drawing ? `<p class="next-breadcrumb">Drawings / ${esc(selected.drawing.sheetNumber)}</p><article class="next-detail"><h2>${esc(selected.drawing.sheetNumber)} — ${esc(selected.drawing.title)}</h2><p>Source page: ${esc(selected.drawing.sourcePage || 'Not reported')}</p><h3>Related specifications</h3>${selected.links.length ? `<ul class="next-list">${selected.links.map(link => `<li><button data-spec="${esc(link.sectionNumber)}">${esc(link.sectionNumber)} — ${esc(link.sectionTitle || 'Specification section')}</button><span>${esc(link.status || link.relationshipType || 'related')}</span></li>`).join('')}</ul>` : '<p>No supported specification relationships are available for this sheet.</p>'}</article>` : `<div class="next-record-table">${model.drawings.records.map(item => `<button data-drawing="${esc(item.sheetNumber)}"><strong>${esc(item.sheetNumber)}</strong><span>${esc(item.title)}</span><small>${esc(item.discipline || 'Discipline not reported')}</small></button>`).join('')}</div>`}</section>` : active === 'specifications' ? `<section><p class="eyebrow">Project tool</p><h1>Specifications</h1>${selected.specification ? `<p class="next-breadcrumb">Specifications / ${esc(selected.specification.sectionNumber)}</p><article class="next-detail"><h2>${esc(selected.specification.sectionNumber)} — ${esc(selected.specification.title)}</h2><p>Source document: ${esc(selected.specification.sourceDocumentId || 'Not reported')} · Page ${esc(selected.specification.sourcePage || 'Not reported')}</p><p>${selected.specification.sourceDocumentId ? 'Indexed specification source available.' : 'Source not ingested for this section.'}</p><h3>Applicable drawings</h3>${selected.reverse.length ? `<ul class="next-list">${selected.reverse.map(link => `<li><button data-drawing="${esc(link.sheetNumber)}">${esc(link.sheetNumber)}</button><span>${esc(link.status || link.relationshipType || 'related')}</span></li>`).join('')}</ul>` : '<p>No supported reverse drawing relationships are available for this section.</p>'}</article>` : `<div class="next-record-table">${model.specifications.records.map(item => `<button data-spec="${esc(item.sectionNumber)}"><strong>${esc(item.sectionNumber)}</strong><span>${esc(item.title)}</span><small>Division ${esc(item.sectionNumber.slice(0, 2))}</small></button>`).join('') || '<p>No indexed specifications are available.</p>'}</div>`}</section>` : active === 'schedule' && (model.p6Schedule || model.contractorLookahead) ? schedulePage(model, selected) : register || `<section><h1>${esc(active[0].toUpperCase() + active.slice(1))}</h1><p class="next-muted">Project records will appear here as they are available.</p></section>`;
  if (active === 'drawings' && !selected.drawing) return `<main class="next-main">${corpusPage('Drawings', 'Search drawings…', selected.drawingQuery, model.drawings.records, 'sheetNumber')}</main>`;
  if (active === 'specifications' && !selected.specification) return `<main class="next-main">${corpusPage('Specifications', 'Search specifications…', selected.specificationQuery, model.specifications.records, 'sectionNumber')}</main>`;
  const indexedReader = active === 'specifications' && selected.specification
    ? `<section class="next-specification-reader"><h3>Indexed specification content</h3>${selected.specification.indexedContent ? `<pre>${esc(selected.specification.indexedContent)}</pre>` : '<p class="next-muted">Indexed specification text is not available for this section.</p>'}</section>`
    : '';
  return `<main class="next-main">${content}${indexedReader}</main>`;
}

export async function mountProjectShell({ project = BEDFORD_PROJECT, onSpecificationText } = {}) {
  const appRoot = document.querySelector('#app');
  let nextRoot = document.querySelector('#nextProjectShellRoot');
  if (!nextRoot) {
    nextRoot = document.createElement('div');
    nextRoot.id = 'nextProjectShellRoot';
    appRoot?.append(nextRoot);
  }
  document.querySelector('#missionControlShell')?.setAttribute('hidden', '');
  document.querySelector('#professionalWorkspaceShell')?.setAttribute('hidden', '');
  const sharedPromise=projectRelease();
  const documents = await engine.documents().catch(() => []);
  const sections = await engine.sections().catch(() => []);
  const model = buildProjectHomeModel({ project: project.manifest?.project, documents: documents.filter(item => item.projectId === project.manifest?.project?.id), milestones: BEDFORD_PROJECT_MILESTONES, workspaces: listBedfordBuildingWorkspaceRecords() });
  // Catalog-only buildings: expose indexed sheets, but never imply missing source PDFs are viewable.
  const additionalCatalogFiles = ["building-1.json", "building-10.json", "building-12.json", "building-13.json", "building-14.json", "building-15.json", "building-16.json", "building-18.json", "building-2.json", "building-20.json", "building-22.json", "building-3.json", "building-33.json", "building-4.json", "building-5.json", "building-6.json", "building-7.json", "building-70.json", "building-8.json", "building-80.json", "building-81.json", "building-82.json", "building-9.json", "building-CRESCENT-HOUSE.json", "building-SITE.json", "building-17-29.json", "building-21-19.json", "building-78-78A.json"];
  async function loadWorkspaceCatalog(file) {
    for(let attempt=0;attempt<2;attempt++){
      try {
        const response=await fetch(new URL(`project-data/bedford/drawing-catalogs/${file}`,document.baseURI),{cache:'no-cache'});
        if(response.ok)return await response.json();
      }catch{ /* retry a dropped localhost connection */ }
    }
    return null;
  }
  const catalogs=[];
  for(let i=0;i<additionalCatalogFiles.length;i+=5){
    catalogs.push(...await Promise.all(additionalCatalogFiles.slice(i,i+5).map(loadWorkspaceCatalog)));
  }
  model.missingCatalogs=additionalCatalogFiles.filter((_,i)=>!catalogs[i]?.sheets?.length);
  const additionalCatalogs=catalogs.filter(catalog=>catalog?.sheets?.length);

  model.workspaces.push(...additionalCatalogs.map(catalog=>({
    id:`building-${String(catalog.buildingId).toLowerCase()}`,buildingId:String(catalog.buildingId),
    name:catalog.buildingLabel || `Building ${catalog.buildingId}`,level:'Building',
    sourceSheets:catalog.sheets.map(sheet=>sheet.sheetNumber),relatedRooms:[],
    sourceIdentity:`bedford:building:${catalog.buildingId}`,catalogOnly:false
  })));
  const projectId = project.manifest?.project?.id || 'bedford';
  const documentsModel = buildDocumentsModel(model.documents, sections);
  const drawingsModel = buildDrawingsModel();
  drawingsModel.records.push(...additionalCatalogs.flatMap(catalog=>catalog.sheets.map(sheet=>({
    ...sheet,buildingId:String(catalog.buildingId),sheetNumber:sheet.sheetNumber,
    title:sheet.sheetTitle || sheet.title,sourcePage:sheet.pdfPageNumber,
    pageNumber:sheet.pdfPageNumber,sourceFileName:catalog.sourceFileName,
    sourceAvailable:true,catalogOnly:false,drawingSetId:catalog.drawingSetId
  }))));
  // One sheet per building/number. Avoid double-registering a PDF-backed sheet as catalog-only.
  drawingsModel.records = [...new Map(drawingsModel.records.map(sheet => [`${String(sheet.buildingId).toUpperCase()}:${String(sheet.sheetNumber).toUpperCase()}`,sheet])).values()];
  const drawingSetForSheet = sheet => BEDFORD_DRAWING_SETS.find(set => String(sheet.sheetNumber || '').toUpperCase().startsWith(String(set.buildingId).toUpperCase())) || null;
  drawingsModel.records = drawingsModel.records.map(sheet => { const set = drawingSetForSheet(sheet); return set ? { ...sheet, projectId, buildingId: set.buildingId, documentId: set.documentId, drawingSetId: set.drawingSetId, sourceFileName: set.sourceFileName, pageNumber: Number(sheet.pageNumber || sheet.pdfPageNumber), pageId: sheet.pageId || `drawing-page:${set.documentId}:${Number(sheet.pdfPageNumber) || 0}`, sheetId: sheet.sheetId || `${set.documentId}:${sheet.sheetNumber}` } : sheet; });
  let indexedSpecificationSections = [];
  let canonicalSpecificationSections = [];
  try { const response = await fetch(new URL('project-data/bedford/specifications/bedford-spec-index.json', document.baseURI),{cache:'no-cache'}); indexedSpecificationSections = response.ok ? await response.json() : []; } catch { /* indexed content remains unavailable */ }
  try { const response = await fetch(new URL('project-data/bedford/specifications/authoritative-spec-index.json', document.baseURI),{cache:'no-cache'}); canonicalSpecificationSections = response.ok ? await response.json() : []; } catch { /* canonical validation remains unavailable */ }
  let specPageAudit = null;
  try { const response=await fetch(new URL('project-data/bedford/specifications/source-page-audit.json',document.baseURI),{cache:'no-cache'}); if(response.ok) specPageAudit=await response.json(); } catch { /* audit unavailable; never imply page validation */ }
  onSpecificationText?.(indexedSpecificationSections);
  const specificationsModel = buildSpecificationsModel({ documents: documents, sections, indexedSections: indexedSpecificationSections, canonicalSections: canonicalSpecificationSections });
  const auditBySection=new Map((specPageAudit?.checks||[]).map(row=>[specKey(row.sectionNumber),row]));
  specificationsModel.records=specificationsModel.records.map(section=>({...section,sourcePageAudit:auditBySection.get(specKey(section.sectionNumber))?.status||'not-checked'}));
  model.specificationManual=specificationsModel.records;
  try { const response = await fetch(new URL('project-data/bedford/schedules/contractor-lookahead-2026-12-16.json', document.baseURI),{cache:'no-cache'}); if(response.ok)model.contractorLookahead=await response.json(); } catch(error){ console.warn('Contractor lookahead unavailable',error); }
  try {
    const p6Response = await fetch(new URL('project-data/bedford/schedules/bedford-p6-xer.json', document.baseURI),{cache:'no-cache'});
    if (p6Response.ok) model.p6Schedule = await p6Response.json();
  } catch (error) { console.warn('Bedford P6 schedule snapshot unavailable', error); }
  let structuredRecords = await loadAuthoritativeProjectRecords({ engine, projectId });
  try {
    const restored = await restoreUserProcoreRecords({ engine, projectId, baseURI: document.baseURI });
    model.chiefImportDate = restored.stagedAt;
    model.identityReview = restored.identityReview || [];
    if (restored.published) structuredRecords = restored.records;
    else if (restored.added) structuredRecords = await loadAuthoritativeProjectRecords({ engine, projectId });
  } catch (error) {
    console.warn('User-provided Procore export recovery unavailable', error);
  }
  if (!structuredRecords.some(item => item.recordType === 'submittal')) {
    try {
      const imported = await ingestBedfordSubmittalRegister({ engine, projectId, libraryId: engine.state().activeLibrary });
      structuredRecords = imported.status === 'accepted' ? await loadAuthoritativeProjectRecords({ engine, projectId }) : structuredRecords;
    } catch (error) {
      console.warn('Bedford submittal register bootstrap unavailable', error);
    }
  }
  if (!structuredRecords.some(item => item.recordType === 'schedule-activity')) {
    try {
      const imported = await ingestBedfordInterimSchedule({ engine, projectId, libraryId: engine.state().activeLibrary });
      structuredRecords = imported.status === 'accepted' ? await loadAuthoritativeProjectRecords({ engine, projectId }) : structuredRecords;
    } catch (error) {
      console.warn('Bedford interim schedule bootstrap unavailable', error);
    }
  }
  try {
    const response = await fetch(new URL(BEDFORD_SCHEDULE_NARRATIVE_SOURCE, document.baseURI),{cache:'no-cache'});
    if (response.ok) {
      const narrativeRecords = parseBedfordScheduleNarrative(await response.text());
      structuredRecords = dedupeByIdentity([...structuredRecords, ...narrativeRecords]);
    }
  } catch { /* narrative schedule remains unavailable without its bundled source */ }
  const sourceDocuments = dedupeByIdentity([...documents, BEDFORD_SCHEDULE_NARRATIVE_DOCUMENT]);
  const shared=await sharedPromise;
  const versions=shared.sets;
  const updated=overlayShared({records:structuredRecords,identityReview:model.identityReview,stagedAt:model.chiefImportDate},versions);
  structuredRecords=updated.records;
  model.identityReview=updated.identityReview;
  model.chiefImportDate=updated.stagedAt;
  if(versions.p6)model.p6Schedule=versions.p6;
  if(versions.plan)model.contractorLookahead=versions.plan;
  model.sharedPlanId=shared.heads.plan||'';
  if(versions.rfi||versions.submittal)model.importComparison=null;
  watchRelease(shared);
  structuredRecords = structuredRecords.map(record => ({ ...record, sourceResolution: resolveSource(record, { documents: sourceDocuments, sections }) }));
  model.documentKnowledge = Object.fromEntries(documentsModel.records.map(document => [document.id, buildDocumentKnowledge(document, { records: structuredRecords, specifications: specificationsModel.records, drawings: drawingsModel.records })]));
  const scheduleRecords = structuredRecords.filter(item => item.recordType === 'schedule-activity');
  const submittalRecords = structuredRecords.filter(item => item.recordType === 'submittal');
  const scheduleRegisterRecords = buildScheduleRegisterItems({ records: structuredRecords, milestones: model.milestones });
  const registerRecords = [
    ...structuredRecords,
    ...scheduleRegisterRecords.filter(item => !structuredRecords.some(record => record.recordId === item.recordId)),
    ...(submittalRecords.length ? [] : model.milestones.filter(item => item.category === 'submittal').map(item => milestoneRecord(item, projectId)))
  ];
  model.scheduleRegister = scheduleRegisterRecords;
  model.ballInCourt = buildBallInCourtItems({ records: registerRecords, milestones: model.milestones });
  model.attention = buildNeedsAttentionItems({ records: registerRecords, milestones: model.milestones });
  model.counts.submittals = submittalRecords.length;
  model.counts.schedule = model.p6Schedule?.summary?.activities || scheduleRecords.length || model.counts.schedule;
  const unavailableDrawingLinks = new Set();
  const relationships = await withDrawingCitations(await loadDrawingSpecificationRelationships({
    onUnavailable: buildingId => unavailableDrawingLinks.add(buildingId)
  }), specificationsModel.records, drawingsModel.records, id=>unavailableDrawingLinks.add(id));
  // Recompute from the accepted records loaded in this session, so a subsequent
  // Procore import cannot silently leave a stale static building crosswalk onscreen.
  model.recordEvidenceReport={source:'Accepted project records currently loaded (snapshot, not live Procore)',buildings:Object.fromEntries(model.workspaces.map(workspace=>[String(workspace.buildingId).toUpperCase(),buildingRecordLinks(workspace,structuredRecords,canonicalSpecificationSections)]))};
  model.chiefLinks=relationships;
  model.workspaceConnections = Object.fromEntries(model.workspaces.map(workspace => [workspace.id, buildBuildingWorkspaceKnowledge({ workspace, documents: documentsModel.records, records: structuredRecords, drawings: drawingsModel.records, specifications: specificationsModel.records, drawingRelationships: relationships, milestones: model.milestones, canonicalSections: canonicalSpecificationSections })]));
  const localImport = () => openImportReview({ projectId: project.manifest?.project?.id || 'bedford', libraryId: engine.state().activeLibrary, onAccepted: () => window.location.reload() });
  window.__MC_OPEN_NEXT_IMPORT__=()=>openUpdates({local:localImport,release:shared});
  let active = 'workspaces';
  let selected = {};
  const directory={filter:'all',sort:'priority',query:'',scroll:0};
  function restoreRoute(){
    const [page,id,section,focus]=location.hash.slice(1).split('/');
    if(page!=='workspaces'){active='workspaces';selected={};return;}
    active='workspaces';
    const workspace=model.workspaces.find(w=>w.id===id);
    const tab=['schedule','submittals','rfis','drawings','specifications','notes','documents'].includes(section)?section:'schedule';
    selected=workspace?{workspace,workspaceSection:tab,p6Display:focus==='plan'?'plan':'gantt',p6GanttFit:'all',
      p6Focus:tab==='schedule'&&focus==='starting'?'starting':'all',
      registerFilter:(tab==='rfis'&&focus==='open'||tab==='submittals'&&focus==='action')?focus:'all'}:{};
  }
  function syncRoute(){
    if(active==='workspaces'){
      const tab=selected.workspaceSection||'schedule';
      const focus=tab==='schedule'&&selected.p6Display==='plan'?'plan':tab==='schedule'&&selected.p6Focus==='starting'?'starting':
        tab==='rfis'&&selected.registerFilter==='open'?'open':
        tab==='submittals'&&selected.registerFilter==='action'?'action':'';
      const hash=['#workspaces',selected.workspace?.id,selected.workspace&&tab,focus].filter(Boolean).join('/');
      if(location.hash!==hash) history.replaceState(history.state,'',hash);
    }else if(active==='overview'&&location.hash.startsWith('#workspaces')){
      history.replaceState(history.state,'',location.pathname+location.search);
    }
  }
  const startupRoute=defaultWorkspaceRoute(location.hash);
  if(startupRoute!==location.hash)history.replaceState(history.state,'',location.pathname+location.search+startupRoute);
  restoreRoute();
  let drawingBackState = null;
  let nextDrawingViewer = null;
  let chiefAttachments = [];
  let chiefSubmitting = false;
  const fieldLifecycleStore = createFieldLifecycleStore({ persistence: engine.fieldLifecyclePersistence(), projectId });
  await ensureBuilding61FieldVerification(fieldLifecycleStore);
  model.fieldLifecycle = fieldLifecycleStore.list({ projectId });
  const fieldEvidenceStore = createFieldEvidenceStore({ persistence: engine.workspaceEvidencePersistence(), blobPersistence: engine.workspaceEvidenceBlobPersistence(), projectId });
  await fieldEvidenceStore.load();
  model.fieldEvidence = fieldEvidenceStore.list({ projectId });
  let fieldEvidenceFiles = [];
  const inspectionDraftStore = createInspectionDraftStore();
  const inspectionSubmissionPersistence = engine.inspectionSubmissionPersistence?.();
  let inspectionSubmissions = inspectionSubmissionPersistence ? await inspectionSubmissionPersistence.load(projectId) : [];
  const baselinePersistence = engine.fieldBaselinePersistence();
  const persistedBaseline = await baselinePersistence.load(projectId);
  model.baselineRequirements = reconcileB61Baseline(persistedBaseline, extractB61BaselineItems());
  await baselinePersistence.save(model.baselineRequirements, projectId);
  const workspaceNotesStore = createWorkspaceNotesStore({ storage: globalThis.localStorage, persistence: engine.workspaceNotesPersistence() });
  await workspaceNotesStore.load(projectId);
  model.notes = workspaceNotesStore.list({ projectId });
  // Reuse the same snapshot on Back. Imports remount and overrides invalidate it.
  let directoryCache;
  model.directoryHtml=()=>{
    const today=projectToday();
    if(directoryCache?.today!==today)directoryCache={today,html:workspaceDirectoryPage({...model,records:registerRecords})};
    return directoryCache.html;
  };
  const runtimeModel = () => ({ ...model, unavailableDrawingLinks, documents: documentsModel, drawings: drawingsModel, specifications: specificationsModel, records: registerRecords });
  const mountNextDrawingViewer = async () => {
    if (active !== 'drawing-detail' || !selected.drawing) return;
    const drawing = selected.drawing;
    const viewerRoot = root().querySelector('[data-next-drawing-reader]');
    if (!viewerRoot) return;
    nextDrawingViewer?.destroy?.();
    nextDrawingViewer = createPlansPdfViewer({ root: viewerRoot, sourceLoader: async sheet => { const sourceFileName = sheet.sourceFileName || drawing.sourceFileName; const response = await fetch(new URL(`../Mission-Companion-Drawings/project-documents/bedford/drawings/${sourceFileName}`, document.baseURI),{cache:'no-cache'}); if (!response.ok) throw new Error('Drawing source is unavailable.'); return { documentId: sheet.documentId || drawing.documentId, sourceBlob: await response.blob() }; }, onRenderState: state => { const status = root().querySelector('[data-drawing-status]'); if (status) status.textContent = state.state === 'FAILED' ? `Drawing could not be rendered: ${state.error || 'unknown error'}` : state.state === 'RENDER_COMPLETED' ? '' : state.state === 'CANVAS_PRESENTED' ? '' : state.state === 'LOADING_DOCUMENT' ? 'Loading source PDF…' : state.state === 'RENDER_STARTED' ? 'Rendering drawing sheet…' : 'Preparing drawing…'; } });
    try { await nextDrawingViewer.setSheet({ ...drawing, pageNumber: Number(drawing.pageNumber || drawing.pdfPageNumber || 1) }); } catch (error) { const status = root().querySelector('[data-drawing-status]'); if (status) status.textContent = `Drawing unavailable: ${error?.message || String(error)}`; console.error('Drawing viewer failed',error); }
  };
  const render = () => {
    syncRoute();
    const home=active==='workspaces'&&!selected.workspace;
    root().innerHTML=`<div class="next-shell mc-layout">
      <header class="next-header mc-header">
        <nav class="next-nav project-tools-nav" aria-label="Project">
          <button data-nav="workspaces" class="home-brand" aria-label="Mission Companion · Workspaces">
            <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#145141"/><path d="M6 24V12l10-6 10 6v12M11 24V14l5 4 5-4v10" fill="none" stroke="#f6fff9" stroke-width="2.3" stroke-linejoin="round"/></svg>
            Mission Companion</button>
        </nav>
        <span class="next-build-id">UI 30</span>
        <div class="mc-global">
          <details><summary>Project files</summary><div>
            <button data-overview-destination="schedule">Project schedule</button>
            <button data-overview-destination="rfis">RFIs</button><button data-overview-destination="submittals">Submittals</button>
            <button data-overview-destination="drawings">Drawings</button><button data-overview-destination="specifications">Specifications</button>
          </div></details>
          <button class="next-import" data-import title="Shared project updates or local import">Import · ${shared.error?'Offline':'v'+shared.version}</button>
          <button class="mc-chief" data-chief="${esc(active)}" title="Ask Chief about ${esc(selected.workspace?.name||(home?'the project':active))}">Ask Chief</button>
          <button type="button" data-lock-workspace title="Lock workspace in all tabs" aria-label="Lock workspace" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;border-radius:8px;padding:8px;color:#1b4d3e;background:#f1f6f3;border:1px solid #d4e2da;font:600 13px system-ui"><svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8"><rect x="3.5" y="8" width="13" height="10" rx="2"/><path d="M6 8V6a4 4 0 018 0v2M10 12v3"/></svg></button>
        </div>
      </header>
      ${!home&&(!selected.workspace||active!=='workspaces')?'<div class="mc-return"><button data-nav="workspaces">← Workspaces</button></div>':''}
      ${page(runtimeModel(),active,{...selected,chiefAttachments,chiefSubmitting})}
    </div>`;
    if(active==='drawing-detail')void mountNextDrawingViewer();
    if(home)filterPortfolio(true);
    if(active==='chief'){
      const stream=root().querySelector('.next-chief-messages');
      if(stream){
        const latest=stream.querySelector('.next-chief-message:last-child');
        stream.scrollTop=stream.scrollHeight;
        if(latest && latest.offsetHeight>stream.clientHeight){
          stream.scrollTop+=latest.getBoundingClientRect().top-stream.getBoundingClientRect().top-8;
        }
      }
    }
  };
  const openNextDrawing = drawing => { if (!drawing) return; drawingBackState = deskState(); const set = drawingsModel.records.filter(item => drawing.sourceFileName ? item.sourceFileName===drawing.sourceFileName : item.buildingId===drawing.buildingId).sort((a, b) => Number(a.pageNumber || a.pdfPageNumber || 0) - Number(b.pageNumber || b.pdfPageNumber || 0)); const index = Math.max(0, set.findIndex(item => item.sheetNumber === drawing.sheetNumber)); selected = { drawing, drawingRelationships: relationshipsForDrawing(relationships, drawing.sheetNumber), drawingSet: set, sheetIndex: index, sheetCount: set.length }; active = 'drawing-detail'; render(); window.scrollTo(0,0); };
  function deskState() {
    return {active,selected:{...selected},drawingBackState,scroll:window.scrollY,
      expanded:[...root().querySelectorAll('details')].map((d,i)=>d.open?i:-1).filter(i=>i>=0)};
  }
  function showDesk() {
    nextDrawingViewer?.destroy?.();nextDrawingViewer=null;
    render();window.scrollTo(0,0);
  }
  function openRegister(kind,filter='all') {
    clearActiveProjectRecordContext();
    if(selected.workspace&&active==='workspaces'){
      selected={...selected,workspaceSection:kind,registerQuery:'',registerFilter:filter,onlyDirect:kind==='submittals'&&['open','revise'].includes(filter)};
    } else {
      active=kind;selected={registerFilter:filter};
    }
    showDesk();
  }
  root().addEventListener('submit',event=>{
    const form=event.target.closest('[data-register-find]');
    if(!form)return;
    event.preventDefault();event.stopImmediatePropagation();
    selected.registerQuery=form.elements.query.value.trim();
    selected.registerFilter=form.elements.filter.value;if(['all','mentions','action','references'].includes(selected.registerFilter))selected.onlyDirect=false;render();
    root().querySelector('[data-register-find] input')?.focus({preventScroll:true});
  });
  root().addEventListener('change',event=>{
    if(event.target.matches('[data-register-find] select'))event.target.form.requestSubmit();
  });
  root().addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    if(d.chiefTab){
      const workspace=model.workspaces.find(w=>w.id===d.chiefTarget);
      if(workspace){active='workspaces';selected={workspace,workspaceSection:d.chiefTab,p6Display:'gantt',p6GanttFit:'all'};showDesk()}
      event.stopImmediatePropagation();return;
    }
    if(d.chiefPlan){
      selected={scheduleArea:d.chiefPlan,planOrigin:deskState()};active='schedule';showDesk();
      root().querySelectorAll('.simple-plan details').forEach(panel=>{if(panel.querySelector('.plan-row'))panel.open=true});
      event.stopImmediatePropagation();return;
    }
    if(d.chiefExample){
      const input=root().querySelector('[data-next-chief-form] textarea');input.value=d.chiefExample;input.form.requestSubmit();event.stopImmediatePropagation();return;
    }
    if(d.showQueue){
      const group=document.getElementById(d.showQueue);
      if(group){group.open=!group.open;b.setAttribute('aria-expanded',String(group.open));if(group.open)group.scrollIntoView({block:'nearest'});}
      return;
    }
    if(d.briefPlan!==undefined&&selected.workspace){
      selected={workspace:selected.workspace,workspaceSection:'schedule',p6Display:d.contract?'plan':'gantt',p6GanttFit:'all',p6ActivityId:d.task||''};
      showDesk();
      if(d.contract==='checks')root().querySelector('.plan-checks')?.scrollIntoView({block:'center'});
      event.stopImmediatePropagation();return;
    }
    const kind=d.registerOpen||d.overviewDestination||d.nav;
    if(d.nav||d.chooseWorkspace||d.overviewDestination) drawingBackState=null;
    if(d.chooseWorkspace){
      const workspace=model.workspaces.find(w=>w.id===d.chooseWorkspace);
      if(!workspace)return;
      selected={workspace,workspaceSection:'schedule',p6Display:'gantt',p6GanttFit:'all'};active='workspaces';showDesk();
    }else if(d.clearLibrary){
      const key=({sectionNumber:'specificationQuery',sheetNumber:'drawingQuery'})[d.clearLibrary]||d.clearLibrary;
      selected[key]='';render();
    }else if(d.deskBack!==undefined || (d.p6Back!==undefined && selected.recordOrigin)){
      const last=selected.returnTo||selected.recordOrigin||selected.planOrigin;
      active=last?.active||'workspaces';selected=last?.selected||{};
      drawingBackState=last?.drawingBackState||null;
      if(selected.record)setActiveProjectRecordContext(selected.record.recordId);
      else clearActiveProjectRecordContext();
      showDesk();
      const panels=root().querySelectorAll('details');
      for(const i of last?.expanded||[])if(panels[i])panels[i].open=true;
      window.scrollTo(0,last?.scroll||0);
    }else if(['rfis','submittals'].includes(kind)){
      if(d.nav||d.overviewDestination){selected={};active=kind;}
      openRegister(kind,d.recordFilter||'all');
    }else if(d.registerReset!==undefined){
      selected.registerQuery='';selected.registerFilter='all';selected.onlyDirect=false;render();
    }else if(d.registerCsv!==undefined){
      const entries=questionRows(registerRecords,selected.workspace,selected.registerFilter,selected.registerQuery);
      const url=URL.createObjectURL(new Blob([exportRfiRegisterCsv(entries)],{type:'text/csv;charset=utf-8'}));
      const link=document.createElement('a');link.href=url;link.download='bedford-rfis.csv';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }else if(d.record || (d.knowledgeKind==='record'&&d.knowledgeId)){
      const record=registerRecords.find(r=>r.recordId===(d.record||d.knowledgeId));
      if(!['rfi','submittal'].includes(record?.recordType))return;
      const returnTo=deskState();
      active=record.recordType==='rfi'?'rfis':'submittals';
      selected={record,returnTo};setActiveProjectRecordContext(record.recordId);
      showDesk();
    }else if(d.planResult){
      const area=d.planResult==='Utility Ductbank'?'SITE':model.workspaces.find(w=>w.id==='building-'+d.planResult.toLowerCase())?d.planResult.toUpperCase():'all';
      selected={scheduleArea:area,planOrigin:deskState()};
      active='schedule';showDesk();
      root().querySelectorAll('.simple-plan details').forEach(panel=>{if(panel.querySelector('.plan-row'))panel.open=true;});
    }else if(d.linkedTask){
      selected={recordOrigin:deskState(),scheduleArea:'all',p6ActivityId:d.linkedTask,p6Display:'list'};
      active='schedule';showDesk();
    }else if(d.spec || d.drawingSpec){
      const number=d.spec||d.drawingSpec;
      const specification=specificationsModel.records.find(item=>specKey(item.sectionNumber)===specKey(number));
      if(!specification){
        selected={specification:{sectionNumber:number,title:'Section not indexed'},returnTo:deskState(),reverse:[]};
        active='specifications';showDesk();event.stopImmediatePropagation();return;
      }
      selected={specification,chiefPage:d.chiefPage,returnTo:deskState(),reverse:reverseDrawingLookup(relationships,specification.sectionNumber)};
      active='specifications';showDesk();
    }else if(d.workspaceSection){
      if(d.workspaceSection!==selected.workspaceSection){selected.registerFilter='all';selected.registerQuery='';selected.onlyDirect=false;}
      return;
    }else return;
    event.stopImmediatePropagation();
  });

  root().addEventListener('click', async event => {
    const deleteConversation = event.target.closest('[data-chief-delete]');
    if (deleteConversation) {
      const conversation = engine.conversations().find(item => item.conversationId === deleteConversation.dataset.chiefDelete);
      if (conversation && globalThis.confirm?.('Delete this conversation?')) {
        engine.deleteConversation(conversation.conversationId, { projectId });
        active = 'chief'; selected = {}; render();
      }
      event.stopImmediatePropagation(); return;
    }
    const clearConversations = event.target.closest('[data-chief-clear]');
    if (clearConversations) {
      if (globalThis.confirm?.('Delete all Chief conversation history?')) {
        engine.clearConversations({ projectId });
        active = 'chief'; selected = {}; render();
      }
      event.stopImmediatePropagation(); return;
    }
    const overviewDestination = event.target.closest('[data-overview-destination]');
    if (overviewDestination) { const destination = overviewDestination.dataset.overviewDestination; active = ['submittals', 'rfis'].includes(destination) ? 'project-knowledge' : destination; selected = destination === 'submittals' ? { knowledgeScope: 'submittals', knowledgeResults: submittalKnowledgeResults(registerRecords) } : destination === 'rfis' ? { knowledgeScope: 'rfis', knowledgeResults: rfiKnowledgeResults(registerRecords) } : destination === 'schedule' ? {scheduleArea:'all',p6Display:'list'} : {}; render(); event.stopImmediatePropagation(); return; }
    const newChat = event.target.closest('[data-chief-new]');
    if (newChat) { engine.createConversation({ projectId }); active = 'chief'; selected = {chiefFocus:{workspace:selected.chiefFocus?.workspace},workspaceContext:model.workspaces.find(w=>w.id===selected.chiefFocus?.workspace)?.name||'Project wide'}; render(); root().querySelector('[data-next-chief-form] textarea')?.focus(); event.stopImmediatePropagation(); return; }
    const conversation = event.target.closest('[data-chief-conversation]');
    if (conversation) { engine.activateConversation(conversation.dataset.chiefConversation); active='chief';selected={workspaceContext:engine.activeConversation()?.messages?.at(-1)?.chiefScope||'Project wide'}; render(); event.stopImmediatePropagation(); return; }
    const chiefDrawing = event.target.closest('[data-chief-drawing]');
    if (chiefDrawing) { openNextDrawing(drawingsModel.records.find(item => item.sheetNumber === chiefDrawing.dataset.chiefDrawing)); event.stopImmediatePropagation(); return; }
    const chiefDrawingScope = event.target.closest('[data-chief-drawing-scope]');
    if (chiefDrawingScope) { active = 'drawings'; selected = {}; render(); event.stopImmediatePropagation(); return; }
    const chiefSpec = event.target.closest('[data-chief-spec]');
    if (chiefSpec) { const specification = specificationsModel.records.find(item => item.sectionNumber === chiefSpec.dataset.chiefSpec) || { sectionNumber: chiefSpec.dataset.chiefSpec, title: 'Specification section' }; active = 'specifications'; selected = { specification, reverse: reverseDrawingLookup(relationships, chiefSpec.dataset.chiefSpec) }; render(); event.stopImmediatePropagation(); return; }
    const copy = event.target.closest('[data-chief-copy],[data-chief-full]');
    if (copy) { const message = engine.activeConversation()?.messages?.find(item => item.id === (copy.dataset.chiefCopy||copy.dataset.chiefFull)); if (message?.content && navigator.clipboard) {
         const more=(copy.dataset.chiefFull?message.chiefMoreRows||[]:[]).map(g=>[(g.week?'Week '+g.week+' · ':'')+g.source,...g.rows.map(row=>'- '+row.text)].join('\n'));
         navigator.clipboard.writeText([message.content,...more].join('\n'));
       } event.stopImmediatePropagation(); return; }
    const chief=event.target.closest('[data-chief]');if(!chief)return;
    if(active!=='chief'){
      const w=selected.workspace || selected.returnTo?.selected?.workspace;
      const focus={workspace:w?.id,record:chief.dataset.chiefRecord||selected.record?.recordId,sheet:selected.drawing?.sheetNumber,section:selected.specification?.sectionNumber,task:selected.p6ActivityId};
      selected={chiefFocus:focus,workspaceContext:[w?.name,focus.sheet,focus.section,focus.task,selected.record?.sourceRecordId].filter(Boolean).join(' · ')||'Project wide'};
      active='chief';showDesk();
    }
    root().querySelector('[data-next-chief-form] textarea')?.focus({preventScroll:true});event.stopImmediatePropagation();
  });
  render();
  root().addEventListener('submit', async event => {
    const inspectionForm = event.target.closest('[data-inspection-form]');
    if (inspectionForm && selected.workspace) {
      event.preventDefault();
      const draft = selected.inspectionForm || createInspectionForm({ requirements: model.baselineRequirements, room: selected.fieldRoom });
      const rows = draft.rows.map(row => ({ ...row, result: inspectionForm.querySelector(`[name="result:${CSS.escape(row.requirementId)}"]:checked`)?.value || row.result, note: inspectionForm.querySelector(`[name="note:${CSS.escape(row.requirementId)}"]`)?.value ?? row.note }));
      const checked = inspectionSubmissionEvents({ ...draft, rows, visitNotes: inspectionForm.querySelector('[name="visitNotes"]')?.value || draft.visitNotes });
      if (!checked.ok) { selected.inspectionForm = { ...draft, rows, visitNotes: draft.visitNotes, formError: checked.errors.join(' ') }; render(); return; }
      for (const record of checked.events) await fieldLifecycleStore.append(record);
      if (inspectionSubmissionPersistence) { await inspectionSubmissionPersistence.put(checked.envelope); inspectionSubmissions = [...inspectionSubmissions, checked.envelope]; }
      model.fieldLifecycle = fieldLifecycleStore.list({ projectId });
      selected.workspaceSection = 'field-verification'; selected.inspectionForm = null; selected.inspectionSubmission = checked.envelope; render(); return;
    }
    const phaseActionForm = event.target.closest('[data-field-action]');
    if (phaseActionForm) {
      event.preventDefault();
      const requirement = model.baselineRequirements?.find(item => item.recordId === selected.fieldRequirementId);
      if (!requirement) return;
      const projection = deriveFieldLifecycle(model.fieldLifecycle, requirement.recordId);
      const actionType = phaseActionForm.dataset.fieldAction;
      const note = phaseActionForm.querySelector('[name="note"]')?.value.trim() || '';
      const result = phaseActionForm.querySelector('[name="result"]')?.value || 'PASS';
      if ((actionType === 'inspection' || actionType === 'reinspection') && result === 'FAIL' && !note) return;
      const now = new Date().toISOString();
      const base = { projectId, workspaceId: 'B61', room: requirement.room, discipline: requirement.discipline, requirementId: requirement.recordId, title: requirement.title, occurredAt: now, sequence: Date.now(), sourceRefs: [], metadata: { actor: 'Current Mission user', source: 'Mission field verification' } };
      if (actionType === 'amend') {
        const targetEventId = phaseActionForm.querySelector('[name="targetEventId"]')?.value;
        const correctedNote = phaseActionForm.querySelector('[name="correctedNote"]')?.value.trim() || '';
        const reason = phaseActionForm.querySelector('[name="reason"]')?.value.trim() || '';
        const target = model.fieldLifecycle.find(item => item.id === targetEventId);
        const effective = deriveFieldLifecycle(model.fieldLifecycle, requirement.recordId).effectiveEvents.find(item => item.id === targetEventId);
        if (!target || !correctedNote || !reason || correctedNote === (effective?.description || target.description || '')) return;
        await fieldLifecycleStore.append({ ...base, id: `amendment:${targetEventId}:${now}`, type: 'amendment', targetEventId, correctedNote, reason, description: correctedNote });
        model.fieldLifecycle = fieldLifecycleStore.list({ projectId }); selected.inspectionOpen = ''; render(); return;
      }
      const append = record => fieldLifecycleStore.append({ ...base, ...record, id: `${record.type}:${requirement.recordId}:${now}` });
      if (actionType === 'inspection' || actionType === 'reinspection') {
        const eventId = `${actionType}:${requirement.recordId}:${now}`;
        const eventRecord = { ...base, id: eventId, type: actionType, status: result, description: note, evidenceIds: [] };
        await fieldLifecycleStore.append(eventRecord);
        if (fieldEvidenceFiles.length) {
          try {
            const savedEvidence = await fieldEvidenceStore.saveForEvent({ event: eventRecord, requirement, files: fieldEvidenceFiles });
            const updatedEvent = { ...eventRecord, evidenceIds: savedEvidence.map(item => item.evidenceId) };
            await fieldLifecycleStore.save([...fieldLifecycleStore.list({ projectId }).filter(item => item.id !== eventId), updatedEvent]);
          } catch (error) {
            console.warn('Field evidence was not saved; inspection remains without evidence.', error);
          }
        }
        fieldEvidenceFiles = [];
      }
      if (actionType === 'deficiency') { const failed = projection.latestInspection; await append({ type: 'deficiency', status: 'OPEN', failedInspectionId: failed?.id || '', title: `${requirement.title} deficiency`, description: failed?.description || 'Field deficiency requires correction.' }); }
      if (actionType === 'corrective-action') await append({ type: 'corrective-action', status: 'COMPLETED', deficiencyId: projection.deficiency?.id || '', description: note });
      if (actionType === 'reinspection' && result === 'PASS' && projection.deficiency?.id) await append({ type: 'deficiency-disposition', status: 'CLOSED', deficiencyId: projection.deficiency.id, description: 'Deficiency closed after passing reinspection.' });
      model.fieldLifecycle = fieldLifecycleStore.list({ projectId }); model.fieldEvidence = fieldEvidenceStore.list({ projectId }); selected.inspectionOpen = ''; render(); return;
    }
    const inspection = event.target.closest('[data-field-inspection]');
    if (inspection) {
      event.preventDefault();
      const requirement = model.baselineRequirements?.find(item => item.recordId === selected.fieldRequirementId);
      if (!requirement) return;
      const existing = model.fieldLifecycle.filter(item => item.requirementId === requirement.recordId && item.type === 'inspection' && item.status === 'PASS');
      if (!existing.length) {
        const occurredAt = new Date().toISOString();
        await fieldLifecycleStore.append({ id: `inspection:${requirement.recordId}:${occurredAt}`, type: 'inspection', projectId, workspaceId: 'B61', room: requirement.room, discipline: requirement.discipline, requirementId: requirement.recordId, title: requirement.title, status: 'PASS', description: inspection.querySelector('[name="note"]')?.value.trim() || '', occurredAt, sequence: Date.now(), sourceRefs: [], metadata: { actor: 'Current Mission user', source: 'Mission field inspection' } });
        model.fieldLifecycle = fieldLifecycleStore.list({ projectId });
      }
      selected.inspectionOpen = false;
      render();
      return;
    }
    const chiefForm = event.target.closest('[data-next-chief-form]');
    if(chiefForm){
      event.preventDefault();
      const value=chiefForm.elements.prompt.value.trim();
      if(!value||chiefSubmitting)return;
      const conversation=engine.ensureActiveConversation({projectId}).conversation;
      const id=conversation.conversationId;
      const context=selected.chiefFocus||conversation.messages.at(-1)?.chiefFocus||{};
      chiefSubmitting=true;
      engine.appendConversationMessage({role:'user',content:value},id);render();
      let result;
      try{
        result=await answerChief(value,runtimeModel(),context);
      }catch(error){
        console.error('Workspace answer unavailable',error);
        result={content:'I could not read the project source. Refresh and try again.',chiefSources:[],chiefFocus:context};
      }finally{chiefSubmitting=false}
      if(engine.conversations().some(c=>c.conversationId===id))engine.appendConversationMessage({role:'assistant',...result},id);
      if(active==='chief'&&engine.activeConversation()?.conversationId===id){
        selected={chiefFocus:result.chiefFocus,workspaceContext:result.chiefScope||selected.workspaceContext};
        render();
        root().querySelector('[data-next-chief-form] textarea')?.focus({preventScroll:true});
      }
      return;
    }
    const corpusSearch = event.target.closest('[data-corpus-search]');
    if (corpusSearch) { event.preventDefault(); const query = corpusSearch.querySelector('[name="query"]')?.value || ''; const name = corpusSearch.dataset.corpusSearch; selected = { ...selected, ...(name.includes('drawing') || name === 'sheetNumber' ? (name.startsWith('workspace') ? { workspaceDrawingQuery: query } : { drawingQuery: query }) : (name.startsWith('workspace') ? { workspaceSpecificationQuery: query } : { specificationQuery: query })) }; render(); return; }
    const form = event.target.closest('[data-knowledge-search-form]');
    if (!form) return;
    event.preventDefault();
    const knowledgeQuery = form.querySelector('[data-knowledge-search]')?.value || '';
    const knowledgeScope = selected.knowledgeScope;
    selected = { knowledgeScope, knowledgeQuery, rfiFilter: selected.rfiFilter || 'all', knowledgeResults: knowledgeScope === 'rfis' ? rfiKnowledgeResults(registerRecords, knowledgeQuery, selected.rfiFilter || 'all') : knowledgeScope === 'submittals' ? submittalKnowledgeResults(registerRecords).filter(item => !knowledgeQuery || `${item.identifier} ${item.title} ${item.context}`.toLowerCase().includes(knowledgeQuery.toLowerCase())) : buildProjectKnowledgeResults({ query: knowledgeQuery, documents: documentsModel.records, drawings: drawingsModel.records, specifications: specificationsModel.records, records: registerRecords, workspaces: model.workspaces, notes: model.notes }) };
    render();
    root().querySelector('[data-knowledge-search]')?.focus();
  });
  root().addEventListener('keydown', event => { const textarea = event.target.closest('[data-next-chief-form] textarea'); if (textarea && event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); textarea.form?.requestSubmit(); } });
  root().addEventListener('change', event => { const evidenceInput = event.target.closest('[data-field-evidence-input]'); if (evidenceInput) { const files = Array.from(evidenceInput.files || []); const invalid = files.map(validateFieldEvidenceFile).find(result => !result.ok); if (invalid) { evidenceInput.value = ''; fieldEvidenceFiles = []; selected.fieldEvidenceError = invalid.reason; } else { fieldEvidenceFiles = files; selected.fieldEvidenceError = ''; } render(); return; } const input = event.target.closest('[data-chief-attachment]'); if (!input) return; chiefAttachments = Array.from(input.files || []).map(file => ({ name: file.name, size: file.size, type: file.type })); render(); });
  root().addEventListener('click', async event => {
    const drawingBack = event.target.closest('[data-drawing-back]');
    if (drawingBack) { nextDrawingViewer?.destroy?.(); nextDrawingViewer = null; active = drawingBackState?.active || 'chief'; selected = drawingBackState?.selected || {}; const prior=drawingBackState; drawingBackState=prior?.drawingBackState||null; render();
      const panels=root().querySelectorAll('details');
      for(const i of prior?.expanded||[])if(panels[i])panels[i].open=true;
      window.scrollTo(0,prior?.scroll||0); event.stopImmediatePropagation(); return; }
    const drawingControl = event.target.closest('[data-drawing-control]');
    if (drawingControl && active === 'drawing-detail') { const action = drawingControl.dataset.drawingControl; if (action === 'fit') nextDrawingViewer?.fitPage?.(); else if (action === 'zoom-in') nextDrawingViewer?.zoom((nextDrawingViewer.currentSheet?.scale || 1) + .1); else if (action === 'zoom-out') nextDrawingViewer?.zoom(Math.max(.35, (nextDrawingViewer.currentSheet?.scale || 1) - .1)); else if (action === 'fullscreen') root().querySelector('[data-next-drawing-reader]')?.requestFullscreen?.(); else if (action === 'previous' || action === 'next') { const offset = action === 'previous' ? -1 : 1; const next = selected.drawingSet?.[selected.sheetIndex + offset]; if (next) { selected.drawing = next; selected.sheetIndex += offset; selected.drawingRelationships = relationshipsForDrawing(relationships, next.sheetNumber); render(); } } event.stopImmediatePropagation(); return; }
    const drawingSchedule = event.target.closest('[data-drawing-building-schedule]');
    if (drawingSchedule) { const workspace=model.workspaces.find(w=>w.id===drawingSchedule.dataset.drawingBuildingSchedule); if(workspace){nextDrawingViewer?.destroy?.();nextDrawingViewer=null;active='workspaces';selected={workspace,workspaceSection:'schedule',p6Display:'gantt'};render();} event.stopImmediatePropagation(); return; }
    const drawingSpec = event.target.closest('[data-drawing-spec]');
    if (drawingSpec) { const specification = specificationsModel.records.find(item => item.sectionNumber === drawingSpec.dataset.drawingSpec) || { sectionNumber: drawingSpec.dataset.drawingSpec, title: 'Specification section' }; active = 'specifications'; selected = { specification, reverse: reverseDrawingLookup(relationships, drawingSpec.dataset.drawingSpec) }; nextDrawingViewer?.destroy?.(); nextDrawingViewer = null; render(); event.stopImmediatePropagation(); return; }
    const drawingDocument = event.target.closest('[data-drawing-document]');
    if (drawingDocument) { root().dispatchEvent(new CustomEvent('workspaces-mission-companion:next-open-document', { bubbles: true, detail: { projectId, documentId: drawingDocument.dataset.drawingDocument, origin: 'next-drawing-detail' } })); event.stopImmediatePropagation(); return; }
    const nativeNote = event.target.closest('[data-native-note]');
    if (event.target.closest('[data-add-native-note]') && selected.workspace) { const value = globalThis.prompt?.('Note'); if (value?.trim()) { workspaceNotesStore.create({ projectId, workspaceId: selected.workspace.id, text: value.trim(), category: 'GENERAL' }); model.notes = workspaceNotesStore.list({ projectId }); render(); } event.stopImmediatePropagation(); return; }
    if (nativeNote && event.target.closest('[data-edit-native-note]')) { const note = workspaceNotesStore.get(nativeNote.dataset.nativeNote); const value = globalThis.prompt?.('Note', note?.text || ''); if (value?.trim()) { workspaceNotesStore.update(nativeNote.dataset.nativeNote, { text: value.trim() }); model.notes = workspaceNotesStore.list({ projectId }); render(); } event.stopImmediatePropagation(); return; }
    if (nativeNote && event.target.closest('[data-delete-native-note]')) { workspaceNotesStore.archive(nativeNote.dataset.nativeNote, true); model.notes = workspaceNotesStore.list({ projectId }); render(); event.stopImmediatePropagation(); return; }
    const back = event.target.closest('[data-documents-back]');
    const registerBack = event.target.closest('[data-register-back]');
    const section = event.target.closest('[data-document-section]');
    const documentButton = event.target.closest('[data-document]');
    const record = event.target.closest('[data-record]');
    const workspaceBack = event.target.closest('[data-workspaces-back]');
    const workspaceSection = event.target.closest('[data-workspace-section]');
    const fieldRequirement = event.target.closest('[data-field-requirement]');
    const fieldRoom = event.target.closest('[data-field-room]');
    const fieldDiscipline = event.target.closest('[data-field-discipline]');
    const fieldContinue = event.target.closest('[data-field-continue]');
    const fieldNext = event.target.closest('[data-field-next]');
    const fieldStartInspection = event.target.closest('[data-field-start-inspection]');
    const fieldStartReinspection = event.target.closest('[data-field-start-reinspection]');
    if (fieldStartReinspection && selected.workspace) {
      const room = fieldStartReinspection.dataset.fieldStartReinspection;
      const requirements = eligibleReinspectionRequirements(projectFieldRequirements(model.baselineRequirements?.filter(item => item.workspaceId === lifecycleWorkspaceId(selected.workspace) && item.room === room) || [], model.fieldLifecycle || []));
      selected = { ...selected, workspaceSection: 'inspection-form', fieldRoom: room, inspectionForm: createInspectionForm({ requirements, room, inspectionType: 'Reinspection', draftId: `draft:reinspection:${projectId}:B61:${room}` }), inspectionFilter: 'All', inspectionIncomplete: false };
      render(); event.stopImmediatePropagation(); return;
    }
    if (fieldStartInspection && selected.workspace) {
      const room = fieldStartInspection.dataset.fieldStartInspection;
      const requirements = projectFieldRequirements(model.baselineRequirements?.filter(item => item.workspaceId === lifecycleWorkspaceId(selected.workspace) && item.room === room) || [], model.fieldLifecycle || []);
      selected = { ...selected, workspaceSection: 'inspection-form', fieldRoom: room, inspectionForm: createInspectionForm({ requirements, room, draftId: `draft:${projectId}:B61:${room}` }), inspectionFilter: 'All', inspectionIncomplete: false };
      render(); event.stopImmediatePropagation(); return;
    }
    if ((fieldContinue || fieldNext) && selected.workspace) {
      const workspaceLifecycleId = lifecycleWorkspaceId(selected.workspace);
      const requirements = projectFieldRequirements(model.baselineRequirements?.filter(item => item.workspaceId === workspaceLifecycleId) || [], model.fieldLifecycle?.filter(item => item.workspaceId === workspaceLifecycleId) || []).filter(item => item.room === selected.fieldRoom);
      const queue = fieldInspectionQueue(requirements);
      const actionable = queue.filter(item => item.currentCondition !== 'VERIFIED');
      const currentIndex = queue.findIndex(item => item.recordId === selected.fieldRequirementId);
      const next = fieldContinue ? actionable[0] : actionable.find((item, index) => queue.indexOf(item) > currentIndex) || actionable[0];
      if (next) { selected.workspaceSection = 'field-verification'; selected.fieldRequirementId = next.recordId; selected.fieldDiscipline = next.discipline; selected.inspectionOpen = ''; render(); root().querySelector('[data-field-requirement].selected')?.scrollIntoView?.({ block: 'nearest' }); }
      event.stopImmediatePropagation(); return;
    }
    const inspectionFilter = event.target.closest('[data-inspection-filter]');
    if (inspectionFilter && selected.workspace) { selected.inspectionFilter = inspectionFilter.dataset.inspectionFilter; render(); event.stopImmediatePropagation(); return; }
    const inspectionIncomplete = event.target.closest('[data-inspection-incomplete]');
    if (inspectionIncomplete && selected.workspace) { selected.inspectionIncomplete = inspectionIncomplete.checked; render(); event.stopImmediatePropagation(); return; }
    const inspectionSave = event.target.closest('[data-inspection-save]');
    if (inspectionSave && selected.workspace) { const form = inspectionSave.closest('[data-inspection-form]'); const draft = selected.inspectionForm || createInspectionForm({ requirements: model.baselineRequirements, room: selected.fieldRoom }); selected.inspectionForm = createInspectionForm({ requirements: model.baselineRequirements.filter(item => item.room === selected.fieldRoom), room: selected.fieldRoom, draftId: draft.draftId }); selected.inspectionForm = { ...draft, visitNotes: form?.querySelector('[name="visitNotes"]')?.value || draft.visitNotes }; inspectionDraftStore.save(selected.inspectionForm); render(); event.stopImmediatePropagation(); return; }
    const inspectionCancel = event.target.closest('[data-inspection-cancel]');
    if (inspectionCancel && selected.workspace) { selected.workspaceSection = 'field-verification'; selected.inspectionForm = null; render(); event.stopImmediatePropagation(); return; }
    if (fieldRequirement && selected.workspace) { selected.workspaceSection = 'field-verification'; selected.fieldRequirementId = selected.fieldRequirementId === fieldRequirement.dataset.fieldRequirement ? '' : fieldRequirement.dataset.fieldRequirement; render(); root().querySelector('[data-field-requirement].selected')?.scrollIntoView?.({ block: 'nearest' }); event.stopImmediatePropagation(); return; }
    const recordInspection = event.target.closest('[data-record-inspection]');
    const actionOpen = event.target.closest('[data-field-action-open]');
    const amend = event.target.closest('[data-field-amend]');
    const viewOriginal = event.target.closest('[data-field-view-original]');
    const amendCancel = event.target.closest('[data-field-action-cancel]');
    const evidenceOpen = event.target.closest('[data-field-evidence]');
    if (evidenceOpen) { const evidence = fieldEvidenceStore.list({ projectId }).find(item => item.evidenceId === evidenceOpen.dataset.fieldEvidence); if (evidence) { const blobRecord = await fieldEvidenceStore.loadBlob(evidence); if (blobRecord?.blob) { const url = URL.createObjectURL(blobRecord.blob); const opened = globalThis.open?.(url, '_blank', 'noopener'); if (!opened) URL.revokeObjectURL(url); else globalThis.setTimeout?.(() => URL.revokeObjectURL(url), 60000); } } event.stopImmediatePropagation(); return; }
    if (amend && selected.workspace) { selected.inspectionOpen = `amend:${amend.dataset.fieldAmend}`; render(); event.stopImmediatePropagation(); return; }
    if (viewOriginal && selected.workspace) { selected.inspectionOpen = `original:${viewOriginal.dataset.fieldViewOriginal}`; render(); event.stopImmediatePropagation(); return; }
    if (amendCancel && selected.workspace) { selected.inspectionOpen = ''; render(); event.stopImmediatePropagation(); return; }
    if (recordInspection && selected.workspace) { selected.inspectionOpen = 'inspection'; render(); event.stopImmediatePropagation(); return; }
    if (actionOpen && selected.workspace) { selected.inspectionOpen = actionOpen.dataset.fieldActionOpen; render(); event.stopImmediatePropagation(); return; }
    if (fieldRoom && selected.workspace) { selected.workspaceSection = 'field-verification'; selected.fieldRoom = fieldRoom.dataset.fieldRoom; selected.fieldDiscipline = ''; selected.fieldRequirementId = ''; render(); event.stopImmediatePropagation(); return; }
    if (fieldDiscipline && selected.workspace) { selected.workspaceSection = 'field-verification'; selected.fieldDiscipline = fieldDiscipline.dataset.fieldDiscipline; render(); event.stopImmediatePropagation(); return; }
    const portfolioOpen=event.target.closest('[data-portfolio-open],[data-open-building]');
    if(portfolioOpen){
      const d=portfolioOpen.dataset,workspace=model.workspaces.find(w=>w.id===(d.portfolioOpen||d.openBuilding));
      if(workspace){
        directory.scroll=window.scrollY;
        selected={workspace,workspaceSection:d.portfolioTab||d.openTab||'schedule',registerFilter:d.queue||'all',p6Display:d.contractor?'plan':'gantt',
          p6GanttFit:'all',p6Focus:d.starts?'starting':'all',p6ActivityId:d.nextTask||''};
        showDesk();
        if(d.contractor==='checks')root().querySelector('.plan-checks')?.scrollIntoView({block:'center'});
      }
      event.stopImmediatePropagation();return;
    }
    const workspaceButton = event.target.closest('[data-workspace]');
    const workspaceDrawing = event.target.closest('[data-workspace-drawing]');
    if (workspaceBack) { selected = {}; render();window.scrollTo(0,directory.scroll); event.stopImmediatePropagation(); return; }
    if (workspaceSection && selected.workspace) { selected.workspaceSection = workspaceSection.dataset.workspaceSection;
      if (selected.workspaceSection==='schedule') {selected.p6ActivityId='';selected.p6Anchor='';selected.p6FloatOnly=false;selected.p6Display='gantt';selected.p6GanttFit='all';selected.p6Focus='all';selected.p6Query='';selected.p6Offset=0;} showDesk(); event.stopImmediatePropagation(); return; }
    if (workspaceButton) { directory.scroll=window.scrollY; selected = { workspace: model.workspaces.find(item => item.id === workspaceButton.dataset.workspace), workspaceSection:'schedule',p6Display:'gantt',p6GanttFit:'all' }; showDesk(); event.stopImmediatePropagation(); return; }
    if (workspaceDrawing) { openNextDrawing(drawingsModel.records.find(item => item.sheetNumber === workspaceDrawing.dataset.workspaceDrawing)); event.stopImmediatePropagation(); return; }
    if (back) { selected = {}; render(); event.stopImmediatePropagation(); return; }
    if (registerBack) { selected = {}; render(); event.stopImmediatePropagation(); return; }
    if (section) { selected = { documentSection: documentsModel.sections.find(item => item.name === section.dataset.documentSection) }; render(); event.stopImmediatePropagation(); return; }
    if (documentButton) { selected = { document: documentsModel.records.find(item => item.id === documentButton.dataset.document) }; render(); event.stopImmediatePropagation(); return; }
    if (record && !structuredRecords.some(item => item.recordId === record.dataset.record)) { selected = { record: registerRecords.find(item => item.recordId === record.dataset.record) }; render(); event.stopImmediatePropagation(); }
  });
  root().addEventListener('click', event => {
    const workspaceDocument = event.target.closest('[data-workspace-document]');
    if (!workspaceDocument) return;
    root().dispatchEvent(new CustomEvent('workspaces-mission-companion:next-open-document', { bubbles: true, detail: { projectId, documentId: workspaceDocument.dataset.workspaceDocument, origin: 'next-building-workspace' } }));
    event.stopImmediatePropagation();
  });
  root().addEventListener('click', event => {
    const detailBack = event.target.closest('[data-knowledge-detail-back]');
    if (detailBack) { clearActiveProjectRecordContext(); selected = { knowledgeQuery: selected.knowledgeQuery, knowledgeResults: selected.knowledgeResults, knowledgeScope: selected.knowledgeScope }; render(); event.stopImmediatePropagation(); return; }
    const result = event.target.closest('[data-knowledge-kind]');
    if (!result) return;
    const kind = result.dataset.knowledgeKind;
    if (kind === 'drawing') {
      const drawing = drawingsModel.records.find(item => (item.sheetId || item.pageId || item.sheetNumber) === result.dataset.knowledgeId);
      openNextDrawing(drawing);
    } else if (kind === 'specification') {
      const sectionNumber = result.dataset.knowledgeId;
      const specification = specificationsModel.records.find(item => item.sectionNumber === sectionNumber) || { sectionNumber, title: 'Specification section', sourceDocumentId: result.dataset.knowledgeDocumentId || '' };
      active = 'project-knowledge'; selected = { knowledgeQuery: selected.knowledgeQuery, knowledgeResults: selected.knowledgeResults, knowledgeDetail: buildProjectKnowledgeDetail({ target: { kind: 'specification', id: sectionNumber }, specifications: specificationsModel.records, drawings: drawingsModel.records, records: registerRecords, workspaces: model.workspaces, relationships }) }; render();
    } else if (kind === 'workspace') {
      const workspace = model.workspaces.find(item => item.id === result.dataset.knowledgeId);
      if (workspace) { active = 'workspaces'; selected = { workspace, workspaceSection:'schedule',p6Display:'gantt',p6GanttFit:'all' }; render(); }
    } else if (kind === 'record') {
      const record = registerRecords.find(item => item.recordId === result.dataset.knowledgeId);
      if (record?.recordType === 'rfi') { setActiveProjectRecordContext(record.recordId); active = 'project-knowledge'; selected = { ...selected, rfiDetail: record }; render(); }
      else if (record?.recordType === 'submittal') { active = 'project-knowledge'; selected = { knowledgeQuery: selected.knowledgeQuery, knowledgeResults: selected.knowledgeResults, knowledgeDetail: buildProjectKnowledgeDetail({ target: { kind: 'record', id: record.recordId, record }, specifications: specificationsModel.records, drawings: drawingsModel.records, records: registerRecords, workspaces: model.workspaces, relationships }) }; render(); }
      else if (record) { active = record.recordType === 'schedule-activity' ? 'schedule' : active; selected = { record }; render(); }
    } else if (kind === 'document') {
      const document = documentsModel.records.find(item => item.id === result.dataset.knowledgeId);
      if (document) { active = 'documents'; selected = { document }; render(); }
    } else if (kind === 'note') {
      const note = model.notes.find(item => item.id === result.dataset.knowledgeId);
      const workspace = model.workspaces.find(item => item.id === result.dataset.knowledgeWorkspaceId) || model.workspaces.find(item => item.id === note?.workspaceId);
      if (note && workspace) { active = 'workspaces'; selected = { workspace, workspaceSection: 'notes' }; render(); }
    }
    // Knowledge results are already canonical targets. Prevent later generic
    // document/register listeners from interpreting the same click.
    event.stopImmediatePropagation();
  });
  root().addEventListener('click', event => {
    const drawing = event.target.closest('[data-knowledge-detail-drawing]');
    if (drawing) { openNextDrawing(drawingsModel.records.find(item => item.sheetNumber === drawing.dataset.knowledgeDetailDrawing)); event.stopImmediatePropagation(); return; }
    const source = event.target.closest('[data-knowledge-detail-open-spec]');
    if (source) { root().dispatchEvent(new CustomEvent('workspaces-mission-companion:next-open-specification', { bubbles: true, detail: { projectId, sectionNumber: source.dataset.knowledgeDetailOpenSpec, origin: 'next-project-knowledge' } })); event.stopImmediatePropagation(); return; }
    const spec = event.target.closest('[data-knowledge-detail-spec]');
    if (spec) { const specification = specificationsModel.records.find(item => item.sectionNumber === spec.dataset.knowledgeDetailSpec); active = 'project-knowledge'; selected = { ...selected, knowledgeDetail: buildProjectKnowledgeDetail({ target: { kind: 'specification', id: spec.dataset.knowledgeDetailSpec }, specifications: specificationsModel.records, drawings: drawingsModel.records, records: registerRecords, workspaces: model.workspaces, relationships }) }; render(); event.stopImmediatePropagation(); return; }
    const record = event.target.closest('[data-knowledge-detail-record]');
    if (record) { const item = registerRecords.find(value => value.recordId === record.dataset.knowledgeDetailRecord); if (item) { active = 'project-knowledge'; selected = { ...selected, knowledgeDetail: buildProjectKnowledgeDetail({ target: { kind: 'record', id: item.recordId, record: item }, specifications: specificationsModel.records, drawings: drawingsModel.records, records: registerRecords, workspaces: model.workspaces, relationships }) }; render(); } event.stopImmediatePropagation(); }
    const workspace = event.target.closest('[data-knowledge-detail-workspace]');
    if (workspace) { const item = model.workspaces.find(value => value.id === workspace.dataset.knowledgeDetailWorkspace); if (item) { active = 'workspaces'; selected = { workspace: item, workspaceSection:'schedule',p6Display:'gantt',p6GanttFit:'all' }; render(); } event.stopImmediatePropagation(); }
  });
  root().addEventListener('click', event => {
    if (!event.target.closest('[data-rfi-export]')) return;
    const analysis = analyzeRfiRegister(registerRecords, { projectId });
    const entries = filterRfiEntries(analysis, { filter: selected.rfiFilter || 'all', query: selected.knowledgeQuery || '' });
    const url = URL.createObjectURL(new Blob([exportRfiRegisterCsv(entries)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `bedford-rfis-${selected.rfiFilter || 'all'}.csv`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    event.stopImmediatePropagation();
  });
  root().addEventListener('submit', event => {
    const form = event.target.closest('[data-p6-search]'); if (!form) return;
    event.preventDefault(); selected = { ...selected, p6Query: form.querySelector('[name=p6Query]')?.value || '', p6Focus:form.elements.p6Focus.value, p6Status: form.querySelector('[name=p6Status]')?.value || '', p6Offset: 0, p6ActivityId: '' }; render();
  });
  root().addEventListener('click',event=>{
    const link=event.target.closest('[data-overview-pilot]');if(!link)return;
    const workspace=(model.workspaces||[]).find(w=>w.id==='building-61');
    if(!workspace)return;
    active='workspaces';selected={workspace,workspaceSection:'schedule'};
    render();event.stopImmediatePropagation();
  });
  function filterPortfolio(restore=false){
    const list=root().querySelector('.portfolio-command');
    if(!list)return;
    const input=list.querySelector('[data-workspace-search-input]');
    const mode=list.querySelector('[data-portfolio-filter]'),order=list.querySelector('[data-portfolio-sort]');
    if(restore){
      input.value=directory.query;mode.value=directory.filter;order.value=directory.sort;
    }
    Object.assign(directory,{query:input.value,filter:mode.value,sort:order.value});
    const query=input.value.trim().toLowerCase(),filter=mode.value;
    const body=list.querySelector('.portfolio-grid'),rows=[...body.children];
    let visible=0;
    if(body.dataset.order!==order.value){
      rows.sort((a,b)=>Number(a.dataset[order.value])-Number(b.dataset[order.value]));
      body.append(...rows);body.dataset.order=order.value;
    }
    for(const row of rows){
      const d=row.dataset;
      const ok={all:true,records:+d.portfolioRecords>0,'no-records':+d.portfolioRecords===0,drawings:+d.portfolioDrawings>0,
        attention:+d.attention>0,starting:+d.starting>0,gaps:+d.gaps>0};
      row.hidden=!(ok[filter]&&d.workspaceSearch.includes(query));
      if(!row.hidden)visible++;
    }
    list.querySelector('[data-workspace-empty]').hidden=visible!==0;
    list.querySelector('[data-portfolio-visible]').textContent=visible===rows.length?String(visible):`${visible} of ${rows.length}`;
    list.querySelector('[data-portfolio-reset]').hidden=!query&&filter==='all'&&order.value==='priority';
    const explanations={
      gaps:'Missing a P6, drawing or specification link.',
      attention:'Open RFIs and submittals marked open or revise. Select an item to review the records.',
      'no-records':'No submittal or RFI in the import names this workspace or cites one of its sheets. Shared specs may still apply.',
      records:'At least one submittal or RFI identified by location, title or reference.',
      starting:`Starts from ${label(projectToday())} through ${label(shiftDate(projectToday(),21))}. Select a date for the filtered Gantt.`
    };
    list.querySelector('[data-portfolio-note]').textContent=(explanations[filter]||'Bars show planned P6 dates on a shared project timeline. The vertical mark is today.')+' Field progress is unconfirmed.';
  }
  window.addEventListener('hashchange',()=>{restoreRoute();showDesk()});
  root().addEventListener('toggle',event=>{
    if(event.target.id==='past-records')root().querySelector('[data-show-queue]')?.setAttribute('aria-expanded',String(event.target.open));
  },true);
  root().addEventListener('click',event=>{
    const reset=event.target.closest('[data-portfolio-reset]');
    if(!reset)return;
    if(reset)Object.assign(directory,{query:'',filter:'all',sort:'priority'});
    filterPortfolio(true);
  });
  root().addEventListener('input',event=>{if(event.target.matches('[data-workspace-search-input]'))filterPortfolio();});
  root().addEventListener('change',event=>{if(event.target.matches('[data-portfolio-filter],[data-portfolio-sort]'))filterPortfolio();});
  root().addEventListener('click', event => {
    const chosenWorkspace = event.target.closest('[data-choose-workspace]');
    if (chosenWorkspace) { const workspace=model.workspaces.find(item=>item.id===chosenWorkspace.dataset.chooseWorkspace); if(workspace){active='workspaces';selected={workspace,workspaceSection:'schedule',p6Display:'gantt',p6GanttFit:'all'};render();event.stopImmediatePropagation();} return; }
    const brief = event.target.closest('[data-overview-brief]'); const rfi = event.target.closest('[data-overview-rfi]');
    if (!brief && !rfi) return;
    if (rfi) { const record = (registerRecords||[]).find(item=>item.recordId===rfi.dataset.overviewRfi); if(record) { active='project-knowledge'; selected={knowledgeScope:'rfis',rfiDetail:record}; setActiveProjectRecordContext(record.recordId); } }
    if (brief) { const key=brief.dataset.overviewBrief; if(key==='rfis'||key==='rfiDue') { active='project-knowledge'; selected={knowledgeScope:'rfis',rfiFilter:key==='rfiDue'?'dueSoon':'open',knowledgeResults:rfiKnowledgeResults(registerRecords,'',key==='rfiDue'?'dueSoon':'open')}; } else { active='schedule'; selected={scheduleArea:'all',p6Focus:key==='outstanding'?'overdue':key,p6Display:'list'}; } }
    showDesk();event.stopImmediatePropagation();
  });
  root().addEventListener('click', event => {
    const activity = event.target.closest('[data-overview-p6-activity]'); if (!activity) return;
    active = 'schedule'; selected = { scheduleArea:'all',p6Display:'list',p6ActivityId: activity.dataset.overviewP6Activity }; render(); event.stopImmediatePropagation();
  });
  root().addEventListener('click', event => {
    const link = event.target.closest('[data-rfi-schedule-activity]'); if (!link) return;
    active = 'schedule'; selected = { scheduleArea:'all',p6Display:'list',p6ActivityId: link.dataset.rfiScheduleActivity, p6Focus: 'all' }; render(); event.stopImmediatePropagation();
  });
  root().addEventListener('change', event => {
    const area = event.target.closest('[data-schedule-area]');
    if (area) { selected = {scheduleArea:area.value,p6Display:selected.p6Display}; render();return; }
    const filter = event.target.closest('[name=p6Focus]');
    if (filter) {filter.form.requestSubmit();return;}
    const zoom = event.target.closest('[data-p6-zoom]'); const scope = event.target.closest('[data-p6-gantt-scope]'); const float = event.target.closest('[data-p6-gantt-float]');
    if (!zoom && !scope && !float) return;
    if (zoom) {selected.p6Zoom = zoom.value;selected.p6GanttFit='window';}
    if (scope) selected.p6GanttScope = scope.value;
    if (float) selected.p6FloatOnly = float.checked;
    selected.p6Offset = 0; render();
  });
  root().addEventListener('click', event => {
    if(event.target.closest('[data-p6-reset]')) {Object.assign(selected,{p6Query:'',p6Focus:'all',p6Status:'',p6Offset:0,p6Anchor:'',p6FloatOnly:false});render();return;}
    const fit=event.target.closest('[data-p6-gantt-fit]'); const display = event.target.closest('[data-p6-display]'); const shift = event.target.closest('[data-p6-gantt-shift]'); const today = event.target.closest('[data-p6-gantt-today]'); const ganttActivity = event.target.closest('[data-p6-gantt-activity]');
    if (!display && !shift && !today && !ganttActivity && !fit) return;
    if(fit){selected.p6GanttFit=fit.dataset.p6GanttFit;selected.p6Offset=0;}
    if (display) { if (selected.p6Display==='plan' || !selected.p6Display) {selected.p6Focus='all';selected.p6Query='';selected.p6Anchor='';selected.p6FloatOnly=false;selected.p6GanttScope='window';}
      selected.p6Display = display.dataset.p6Display; selected.p6Offset = 0; }
    if (shift) { selected.p6GanttFit='window'; selected.p6Zoom ||= shift.dataset.zoom; const step = selected.p6Zoom==='quarter'?180:selected.p6Zoom==='month'?84:28; selected.p6Anchor=shiftDate(selected.p6Anchor || shift.dataset.anchor || projectToday(),shift.dataset.p6GanttShift==='next'?step:-step); selected.p6Offset=0; }
    if (today) { selected.p6GanttFit='window'; selected.p6Anchor = projectToday(); selected.p6Offset = 0; }
    if (ganttActivity) {selected.ganttScroll=window.scrollY;selected.p6ActivityId = ganttActivity.dataset.p6GanttActivity;showDesk();event.stopImmediatePropagation();return;}
    render(); event.stopImmediatePropagation();
  });
  root().addEventListener('click', event => {
    const activity = event.target.closest('[data-p6-activity]'); const back = event.target.closest('[data-p6-back]'); const page = event.target.closest('[data-p6-page]'); const focus = event.target.closest('[data-p6-focus]');
    if (!activity && !back && !page && !focus) return;
    if (focus) { selected.p6Focus = focus.dataset.p6Focus; selected.p6Offset = 0; selected.p6ActivityId = ''; }
    if (activity) { selected.p6ActivityId = activity.dataset.p6Activity; if (selected.workspace && selected.workspaceSection !== 'schedule') {selected.workspaceSection = 'schedule'; selected.p6Display = 'plan';} }
    if (back) {selected.p6ActivityId = '';render();window.scrollTo(0,selected.ganttScroll||0);event.stopImmediatePropagation();return;}
    if (page) selected.p6Offset = Math.max(0, (selected.p6Offset || 0) + (page.dataset.p6Page === 'next' ? 1 : -1) * (selected.p6Display === 'gantt' ? 60 : 75));
    render(); event.stopImmediatePropagation();
  });
  root().addEventListener('click', event => { const filter = event.target.closest('[data-rfi-filter]'); if (!filter) return; selected = { ...selected, rfiFilter: filter.dataset.rfiFilter, knowledgeResults: rfiKnowledgeResults(registerRecords, selected.knowledgeQuery || '', filter.dataset.rfiFilter) }; render(); event.stopImmediatePropagation(); });
  root().addEventListener('click', async event => { const navButton = event.target.closest('[data-nav]'); if (navButton) { nextDrawingViewer?.destroy?.(); nextDrawingViewer = null; active = navButton.dataset.nav; selected = {}; render(); window.scrollTo(0,0); return; } const recordButton = event.target.closest('[data-record]'); if (recordButton) { const record = structuredRecords.find(item => item.recordId === recordButton.dataset.record); if (record?.recordType === 'rfi') { setActiveProjectRecordContext(record.recordId); active = 'project-knowledge'; selected = { knowledgeScope: 'rfis', rfiDetail: record }; } else selected = { record }; render(); return; } const saveOverride = event.target.closest('[data-save-override]'); if (saveOverride && selected.record) { const field = root().querySelector('[data-override-field]'); const reason = root().querySelector('[data-override-reason]')?.value || ''; selected.record = await overrideProjectRecord({ engine, projectId: project.manifest?.project?.id || 'bedford', recordId: selected.record.recordId, field: field.dataset.overrideField, value: field.value, reason }); for(const items of [structuredRecords,registerRecords]){const index=items.findIndex(r=>r.recordId===selected.record.recordId);if(index>=0)items[index]=selected.record;} directoryCache=null;render(); return; } const removeOverride = event.target.closest('[data-remove-override]'); if (removeOverride && selected.record) { selected.record = await removeProjectRecordOverride({ engine, projectId: project.manifest?.project?.id || 'bedford', recordId: selected.record.recordId, field: 'status' }); for(const items of [structuredRecords,registerRecords]){const index=items.findIndex(r=>r.recordId===selected.record.recordId);if(index>=0)items[index]=selected.record;} directoryCache=null;render(); return; } const drawingButton = event.target.closest('[data-drawing]'); if (drawingButton) { openNextDrawing(drawingsModel.records.find(item => item.sheetNumber === drawingButton.dataset.drawing)); return; } const specButton = event.target.closest('[data-spec]'); if (specButton) { active = 'specifications'; const specification = specificationsModel.records.find(item => item.sectionNumber === specButton.dataset.spec) || { sectionNumber: specButton.dataset.spec, title: 'Specification section' }; selected = { specification, reverse: reverseDrawingLookup(relationships, specButton.dataset.spec) }; render(); return; } const chief = event.target.closest('[data-chief]'); if (chief) { if (chief.dataset.chiefRecord) setActiveProjectRecordContext(chief.dataset.chiefRecord); document.dispatchEvent(new CustomEvent('workspaces-mission-companion:next-open-chief', { bubbles: true, detail: buildChiefContext({ surface: chief.dataset.chief, projectId, workspaceId: selected.workspace?.id || '', documentId: selected.document?.id || selected.specification?.sourceDocumentId || '', drawingPageId: selected.drawing?.pageId || '' }) })); event.stopImmediatePropagation(); return; } const importer = event.target.closest('[data-import]'); if (importer) { if (typeof window.__MC_OPEN_NEXT_IMPORT__ === 'function') window.__MC_OPEN_NEXT_IMPORT__(); else if (typeof window.__MC_OPEN_IMPORT__ === 'function') window.__MC_OPEN_IMPORT__(); else root().dispatchEvent(new CustomEvent('workspaces-mission-companion:import')); } });
  root().addEventListener('click',event=>{
    const match=event.target.closest('[data-lookahead-map]'),cancel=event.target.closest('[data-lookahead-cancel]');if(!match&&!cancel)return;
    selected.lookaheadReview=match?{row:Number(match.dataset.lookaheadMap)}:null;render();root().querySelector('.next-match-review input')?.focus();event.stopImmediatePropagation();
  });
  root().addEventListener('submit',event=>{
    const form=event.target.closest('[data-lookahead-decision]');if(!form)return;event.preventDefault();
    try{const reviewed=validateLookaheadMapping({schedule:model.p6Schedule,lookahead:model.contractorLookahead,building:'61',row:selected.lookaheadReview?.row,activityId:form.elements.activityId.value.trim(),reviewer:form.elements.reviewer.value,reason:form.elements.reason.value,decision:event.submitter?.value});
      const key='workspaces-mission-companion:building-61-lookahead-mappings:'+(model.sharedPlanId||'2026-12-16');const history=JSON.parse(localStorage.getItem(key)||'[]');history.push(reviewed);localStorage.setItem(key,JSON.stringify(history));selected.lookaheadReview=null;render();
    }catch(error){form.querySelector('[data-match-error]')?.remove();const msg=document.createElement('p');msg.dataset.matchError='';msg.textContent=error.message;form.append(msg)}
    event.stopImmediatePropagation();
  });
  root().addEventListener('click', event => {
    const match=event.target.closest('[data-match-review]');const cancel=event.target.closest('[data-match-cancel]');
    if(!match&&!cancel)return;
    selected.matchReview=match?{submittalId:match.dataset.matchReview,activityId:match.dataset.matchActivity}:null;
    render();root().querySelector('.next-match-review input')?.focus();event.stopImmediatePropagation();
  });
  root().addEventListener('submit',event=>{
    const form=event.target.closest('[data-match-decision]');if(!form)return;
    event.preventDefault();
    const submitter=event.submitter;const decision=submitter?.value;
    const key=`workspaces-mission-companion:submittal-p6-decisions:${selected.workspace.id}`;
    try{
      const reviewed=validateSubmittalActivityDecision({...selected.matchReview,workspace:selected.workspace,schedule:model.p6Schedule,decision,reviewer:form.elements.reviewer.value,reason:form.elements.reason.value});
      const history=JSON.parse(localStorage.getItem(key)||'[]');history.push(reviewed);localStorage.setItem(key,JSON.stringify(history));selected.matchReview=null;render();
    }catch(error){form.querySelector('[data-match-error]')?.remove();const msg=document.createElement('p');msg.dataset.matchError='';msg.textContent=error.message;form.append(msg)}
    event.stopImmediatePropagation();
  });
  root().addEventListener('click', event => {
    const workspaceSpecification = event.target.closest('[data-workspace-specification]');
    if (!workspaceSpecification) return;
    root().dispatchEvent(new CustomEvent('workspaces-mission-companion:next-open-specification', { bubbles: true, detail: { projectId, documentId: workspaceSpecification.dataset.specDocument || '', sectionNumber: workspaceSpecification.dataset.workspaceSpecification, origin: 'next-building-workspace' } }));
    event.stopImmediatePropagation();
  });
  root().addEventListener('click', event => { if (event.target.closest('[data-nav]')) clearActiveProjectRecordContext(); const recordButton = event.target.closest('[data-record]'); if (recordButton) setActiveProjectRecordContext(recordButton.dataset.record); });
  root().addEventListener('click', event => {
    const recordButton = event.target.closest('[data-record]');
    if (!recordButton) return;
    const record = registerRecords.find(item => item.recordId === recordButton.dataset.record);
    if (!record) return;
    active = record.recordType === 'rfi' ? 'project-knowledge' : record.recordType === 'submittal' ? 'submittals' : record.recordType === 'schedule-activity' ? 'schedule' : active;
    setActiveProjectRecordContext(record.recordId);
    selected = record.recordType === 'rfi' ? { rfiDetail: record, knowledgeScope: 'rfis', knowledgeResults: rfiKnowledgeResults(registerRecords) } : { record };
    render();
    event.stopImmediatePropagation();
  });
  root().addEventListener('click', event => {
    const drawingButton = event.target.closest('[data-drawing-id]');
    if (drawingButton) {
      const drawing = drawingsModel.records.find(item => (item.sheetId || item.pageId || item.sheetNumber) === drawingButton.dataset.drawingId);
      openNextDrawing(drawing);
      event.stopImmediatePropagation();
      return;
    }
    const specButton = event.target.closest('[data-spec-id]');
    if (specButton) {
      const specification = specificationsModel.records.find(item => item.sectionNumber === specButton.dataset.specId) || { sectionNumber: specButton.dataset.specId, title: 'Specification section', sourceDocumentId: specButton.dataset.specDocument || '' };
      active = 'specifications';
      selected = { specification, reverse: reverseDrawingLookup(relationships, specButton.dataset.specId) };
      render();
      event.stopImmediatePropagation();
    }
  });
  return { model, context: buildChiefContext({}) };
}
