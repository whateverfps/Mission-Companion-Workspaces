// Conversation state travels with an individual assistant message. No global
// history, saved source contents or answer text are needed to repeat a query.
const clean = x => String(x ?? '').trim().replace(/\s+/g, ' ');
const key = x => clean(x).toLowerCase().replace(/[’']/g, '').replace(/[,.?!]+$/, '').trim();
const project = /\b(?:project[- ]?wide|campus[- ]?wide|(?:entire|whole) (?:campus|project)|all (?:buildings|workspaces)|overall|across the project)\b/i;
const building = /\b(?:(?:buildings?|bldgs?\.?|b)\s*#?\s*\d{1,3}a?|mcr|main computer room|crescent house|bch|site work|sitework)\b/i;
const scope = new RegExp(project.source + '|' + building.source, 'gi');
const explicitId = /\b(?:rfi\s*(?:number|no\.?)?\s*#?\s*\d+|bfv\.[\w.-]+|\d{2}\s?\d{2}\s?\d{2}(?:\.\d+)?-\d+)\b/i;
const isSource = /^(?:(?:can|could|would) you )?(?:(?:please )?(?:show|cite|give|list|provide|open|verify)(?: me)? )?(?:(?:your|the|that|those|its) )?(?:sources?|citations?|references?|proof|evidence|specific clause|exact clause|page number)(?: for (?:that|this|it))?(?: please)?$|^(?:where (?:does it say (?:that|this)|is that (?:written|stated|from|specified)|did (?:you|that) (?:get that|find that|come from))|how do you know(?: that)?|what (?:is |are )?(?:that|this|it) based on|(?:which|what) (?:page|clause|section|spec)(?: (?:is that in|says that|supports that))?)$/;
const why = /^(?:why|why is that|explain (?:that|why)|how did you (?:get|determine) that|whats the basis for that)$/;
const where = /^where(?: in (?:the )?(?:specs?|contract|manual|drawings?))?(?: (?:exactly|is that|does it say that|is that written))?(?: in (?:the )?(?:specs?|contract|manual|drawings?))?$/;
const statuses = [
 ['due today', /\bdue today\b/], ['due this week', /\bdue this week\b/],
 ['overdue', /\b(?:overdue|over due|past[- ]due|late)\b/],
 ['revise', /\b(?:revisions?|revise|resubmit(?:tals?)?|d\/rr)\b/],
 ['approved', /\b(?:approved|accepted)\b/], ['closed', /\bclosed\b/],
 ['open', /\b(?:open|outstanding|pending|in review|awaiting)\b/]
];
const statusWords = {today:'due today', week:'due this week', late:'overdue', revise:'revise', approved:'approved', closed:'closed', open:'open'};
const kinds = {rfi:'RFIs', submittal:'submittals', both:'RFIs and submittals'};
const withoutScope = q => clean(q.replace(scope, ' ').replace(/[?.!]+$/, '').replace(/\b(?:for|in|at|on|of|the)\s*$/i, ''));
const plainScope = q => /^(?:(?:and |now )?(?:(?:what|how) about |do (?:that|it|the same) |same(?: thing)? |switch to |show me |just |only )?(?:for |in |at |on )?(?:the )?(?:please |instead |too |only )?)$/.test(q ? q + ' ' : '');

// Only reduce short, self-contained filter commands. Unrecognized words
// (including trade names and IDs) belong to the full question interpreter.
function registerFollowup(q, previous) {
 const change = q.match(/^(?:what about|how about|and|same for) (?:the )?(rfis?|submittals?)$/);
 if (change && previous.register) {
   const kind = change[1].startsWith('rfi') ? 'rfi' : 'submittal';
   const operation = /\b(?:summary|how many|count|summarize)\b/i.test(previous.lastQuestion) ? 'how many' : 'list';
   const status = kind === 'rfi' && ['approved','revise'].includes(previous.status) ? 'all' : previous.status;
   return registerFollowup(operation, {...previous, register:kind, status});
 }
 const kind = kinds[previous.register];
 if (!kind || !q || /\b(?:rfis?|submittals?|not|except|exclude|without)\b/.test(q)) return;
 const status = statuses.find(([, pattern]) => pattern.test(q));
 const owners = /\b(?:who|whose|owners?|responsible|assigned|ball in court)\b/.test(q);
 const count = /\b(?:how many|count|breakdown|summary|summari[sz]e|break .*down|total)\b/.test(q);
 const rest = (status ? q.replace(status[1], '') : q)
   .replace(/\b(?:how many|ball in court|of them|of those|of these|in total|right now|in charge|break|down|what|whats|about|give|me|now|just|only|and|those|these|ones|which|them|they|their|who|whos|whose|owns?|owners?|holding|responsible|assigned|has|have|been|is|are|all|still|the|a|any|do|we|count|list|show|please|with|to|for|by|breakdown|status|summary|summari[sz]e|total)\b/g, '').trim();
 if (rest || (!owners && !count && !status && !/\b(?:list|show|status|which|all)\b/.test(q))) return;
 const filter = status?.[0] ?? (/\ball\b/.test(q) ? '' : statusWords[previous.status]);
 const query = previous.registerQuery;
 return [owners ? 'who has' : count ? 'how many' : 'list', filter, kind,
   Array.isArray(query) ? query.join(' ') : query].filter(Boolean).join(' ');
}

function resolveQuestion(prompt, previous) {
 const q = key(prompt), last = clean(previous.decisionQuestion || previous.lastQuestion);
 const scopes = q.match(scope) || [];
 const bare = clean(q.replace(scope, ' '));
 const loneArea = scopes.length === 1 && plainScope(bare);
 const shortNumber = q.match(/^(?:and |what about |how about |same for )#?(\d{1,3}a?)$/)?.[1];
 if (shortNumber && /^rfi\s*#?\s*\d+/i.test(last)) return 'RFI ' + shortNumber;
 const area = loneArea ? scopes[0] : shortNumber && previous.workspace && !previous.record ? 'building ' + shortNumber : '';
 const transferable = last && !explicitId.test(last) && !previous.sheet && !(previous.record && !previous.register) && (last.match(scope)||[]).length < 2;
 if (area && transferable) return withoutScope(last) + ' ' + area;
 const filtered = registerFollowup(bare, previous);
 if (filtered && scopes.length <= 1) return clean(filtered + ' ' + (scopes[0] || ''));
 if (/^(?:and |what about |how about )?(?:this|next) week(?: instead)?$/.test(q) && transferable &&
      /\b(?:schedule|look[- ]?ahead|activities|start|finish|planned|week|today)\b/i.test(last) && !previous.register) {
   const shortened = last.replace(/\b(?:today|(?:this|next) week|(?:next )?(?:one|two|three|four|\d+)[- ](?:days?|weeks?|wks?))\b/gi, '').replace(/[?.!]+$/, '');
   return clean(shortened + ' ' + q.match(/(?:next|this) week/)[0]);
 }
 const barrier = /\b(?:icra|irca|infection control|temporary construction)\b/i.test(last) && /\b(?:barriers?|partitions?|doors?)\b/i.test(last);
 if (barrier) {
   if (/^(?:(?:and|what about|how about|do|are) )?(?:the |those |these |barrier )*doors?(?: too| as well| also| have to be rated| fire rated| need to be fire rated)?$/.test(bare)) {
     return clean('ICRA barrier doors fire rating ' + scopes.join(' '));
   }
   if (/^(?:(?:but |and )?(?:do they|are they|does it|is it|what about|how about) ).*\b(?:rated|rating|fire resistance)\b/.test(q)) {
     return /\bdoors?\b/i.test(last) ? 'ICRA barrier doors ' + q : 'ICRA barriers ' + q;
   }
 }
 if (previous.section && /^(?:what (?:must|do) (?:we|i) submit|(?:what |which )?submittals(?: are)? required)(?: (?:under|for|in) (?:that|this|it)(?: section)?)?$/.test(q)) {
   return 'Required submittals under section ' + previous.section;
 }
 if (previous.task && /^(?:what (?:comes|happens) (?:after|next)|whats next|what follows)(?: it| that)?$/.test(q)) return 'Successors of ' + previous.task;
 return prompt;
}

function sourceAnswer(result) {
 const refs = result.chiefSources || [];
 const labels = {record:'Register', spec:'Specification', sheet:'Drawing', task:'P6 activity', plan:'Lookahead'};
 const sources = refs.map(r => {
   const title = clean(r.title || r.id);
   const page = r.page && !/\bp\.\s*\d+/i.test(title) ? ' · p. ' + r.page : '';
   return '- ' + (labels[r.kind] || 'Project source') + ' · ' + title + page;
 });
 const note = result.chiefFocus?.register ? 'Counts come from the current imported register. Links show individual records when available.' : '';
 return [sources.length ? '**Sources from the current project files**' : 'I could not verify a direct source for that answer in the current project files.', note, ...sources].filter(Boolean).join('\n');
}

export async function answerInContext(answer, prompt, model, context = {}, options = {}) {
 const projectId = model.projectId || model.project?.id || model.records?.[0]?.projectId;
 const previous = context?.projectId && projectId && context.projectId !== projectId ? {} : (context || {});
 const q = key(prompt);
 if (/^(?:start over|reset(?: (?:context|scope|conversation))?|forget (?:that|the building)|clear (?:context|scope)|new (?:topic|question))$/.test(q)) {
   return {content:'Back to the whole project. The next question starts fresh.', chiefScope:'Project wide', chiefFocus:{}, chiefSources:[]};
 }
 const explain = why.test(q);
 const source = isSource.test(q) || where.test(q) || explain;
 const revisit = explain && (previous.investigation || /look[- ]?ahead|three[- ]week|3[- ]week/i.test(previous.lastQuestion||''));
 const question = revisit ? 'Why?' : source ? previous.decisionQuestion || previous.lastQuestion || previous.sheet || previous.task ||
   (previous.record ? 'What is its status?' : previous.section && 'Section ' + previous.section) : resolveQuestion(clean(prompt), previous);
 if (!question) return {content:'Which answer should I check? Give me a topic, record number, drawing or specification section.', chiefScope:'Project wide', chiefFocus:{}, chiefSources:[]};
 // Discard stale entity references when a new explicit topic is introduced.
 const newTopic = !source && /\b(?:rfis?|submittals?|schedule|look[- ]?ahead|icra|irca|abatement|outages?|commissioning|working hours|firestopping|cutover|drawings?|specifications?)\b/i.test(question) &&
   !/\b(?:it|its|that|this|these|those|their|them|same|related|linked)\b/i.test(question);
 const state = newTopic ? {workspace:previous.workspace} : previous;
 const detail = explain && previous.decisionQuestion && !/detailed/i.test(question);
 const result = await answer(detail ? 'Detailed review. ' + question : question, model, state, options);
 const focus = {...result.chiefFocus};
 if (projectId) focus.projectId = projectId;
 // A short memory of the resolved request permits fresh queries against
 // updated files. Never treat the previous response itself as evidence.
 if (question.length <= 512) focus.lastQuestion = focus.investigationQuestion || question;
 let content = result.content;
 if (explain && focus.register) {
   const reason = {late:'Open records with a due date before the review date count as past due.', open:'The imported status determines whether a record is open.', revise:'These records have a revision or resubmission status.', approved:'The latest imported revision carries an approval status.'}[focus.status];
   content = (reason || 'The total is based on current register rows matching the requested filters.') + '\n' + result.content;
 } else if (source && !revisit && !(explain && previous.decisionQuestion)) {
   const excerpts = result.content.split('\n').filter(line => line.includes('“') && /PDF p\. \d+/.test(line));
   content = explain && excerpts.length ? excerpts.join('\n') : sourceAnswer(result);
 }
 return {...result, ...(source?{chiefMoreRows:[]}:{}), chiefFocus:focus, content};
}
