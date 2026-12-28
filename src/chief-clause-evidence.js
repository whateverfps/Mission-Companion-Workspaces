// Each finding must come from a verified page range in the currently loaded manual.
const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const normalize = value => clean(value).toLowerCase().replace(/\birca\b/g,'icra')
  .replace(/[‐‑–—]/g,'-').replace(/\bfire(?:\s*-\s*|\s*)rat(ed|ing)/g,'fire rat$1');

export function isBarrierRating(question) {
  const q = normalize(question);
  return /\b(?:icra|infection (?:prevention and )?control|dust|temp(?:orary)?|construction|containment)\b/.test(q)
    && /\b(?:barriers?|partitions?|walls?|hoardings?|enclosures?|doors?|icra)\b/.test(q)
    && /\b(?:fire|rated|ratings?|hour|hr|smoke[- ]tight)\b/.test(q)
    && !/\b(?:firestop\w*|fire[- ]stop\w*|extinguishers?|cabinets?|dampers?)\b/.test(q);
}

function topicOf(question) {
  const q = normalize(question);
  if (isBarrierRating(q)) return 'barrier';
  if (/\b(?:load (?:monitor\w*|test\w*)|monitor\w* (?:the )?(?:electrical )?loads?|30[- ]day (?:panel|electrical|load))\b/.test(q) && !/\b(?:submittals?|rfis?|status|scheduled|approved|who has)\b/.test(q)) return 'load';
  if (/\b(?:look[- ]?ahead|three[- ]week schedule|3[- ]week schedule)\b/.test(q) && /\b(?:contract|specs?|specifications?|require\w*|must|shall|what should|what goes|what to include)\b/.test(q)) return 'planRule';
  if (/\b(?:rfis?|register|submittals?|status|overdue|approved yet)\b/.test(q)) return '';
  if (/\b(?:normal (?:working )?hours|work(?:ing)? hours|hours of (?:operation|work)|after[- ]hours|outside (?:of )?normal hours)\b/.test(q)
      && !/\b(?:permit|power outage|shutdown|monitoring)\b/.test(q)) return 'hours';
  if (/\b(?:dig(?:ging)?|excavation|electrical(?: work)?|hot work) permits?\b/.test(q)) {
    if (/\b(?:issued|submitted|approved|status|who has|do we have)\b/.test(q)) return '';
    return /\b(?:dig(?:ging)?|excavation)\b/.test(q) ? 'dig' : /electrical/.test(q) ? 'electrical' : 'hot';
  }
  if (/\b(?:allowance|how (?:long|many days)|days?|contract|specs?|required|require|requirements?)\b/.test(q)) {
    const tr = /\b(?:oit|trs?|telecom(?:munications)? rooms?)\b/.test(q) && /\b(?:cut[- ]?over|activation)\b/.test(q);
    const clin = /\bclins?\b/.test(q) && /\b(?:testing|commissioning|inspections?)\b/.test(q);
    if (tr || clin) return tr && clin ? 'both' : tr ? 'tr' : 'clin';
  }
  return '';
}

export const isClauseQuestion = q => Boolean(topicOf(q));

// Section titles can establish the subject. They cannot establish a specific
// action, object or duration absent from the passage itself.
const concepts = {
  barrier:/\b(?:barriers?|partitions?|containment)\b/,
  icra:/\b(?:icras?|infection (?:prevention and )?control)\b/,
  pcra:/\b(?:pcras?|pre[- ]?construction risk assessments?)\b/,
  firestop:/\bfire[- ]?stop(?:ping|s)?\b/,
  testing:/\btest(?:s|ing|ed)?\b/,
  commissioning:/\b(?:commission(?:ed|ing)?|cx)\b/,
  asbestos:/\b(?:asbestos|acm)\b/,
  lead:/\b(?:lead(?![- ]time)|lbp)\b/,
  oit:/\b(?:oit|office of information)\b/,
  cutover:/\b(?:cut[- ]?over|activation)\b/,
  submittal:/\bsubmit(?:tals?|ting|ted)?\b/,
  tr:/\b(?:trs?|telecommunications? rooms?)\b/,
  cqc:/\b(?:cqc|contractor quality control)\b/,
  fiber:/\b(?:fiber|fibre|ofc)\b/,
  monitor:/\bmonitor(?:ing|ed|s)?\b/,
  load:/\bloads?\b/,
  abatement:/\b(?:abatement|removal)\b/,
  lookahead:/\b(?:look[- ]?ahead|short interval)\b/
};
export function passageRelevant(q, keys, title, text) {
  if (!keys?.length) return true;
  const passage = normalize(text), scope = normalize(title)+' '+passage;
  const tests = keys.map(k => {
    const key = ({irca:'icra',asbesto:'asbestos',monitoring:'monitor',firestopping:'firestop',activation:'cutover'})[k] || k;
    if (key === 'lead' && /\blead[- ]times?\b/i.test(q)) return /\blead[- ]times?\b/;
    return concepts[key];
  }).filter(Boolean);
  if (tests.some(rx => !rx.test(scope))) return false;
  if (tests.length && !tests.some(rx => rx.test(passage))) return false;
  if (/\b(?:how many days|how long|how many hours|notice period|days? prior|time allowance)\b/i.test(q)
      && !/\b(?:hours?|days?|weeks?|months?|minutes?|immediately|prior to|before|upon|within)\b/.test(passage)) return false;
  return true;
}

function* verifiedPages(pages, sections) {
  for (const s of sections) {
    if (s?.sourcePageAudit !== 'verified-heading' || !(+s.sourcePage >= 1)) continue;
    for (let p = +s.sourcePage; p <= Math.min(+s.sourcePageEnd, pages.length); p++) {
      if (pages[p-1]) yield {s,p,text:clean(pages[p-1])};
    }
  }
}

const temporary = /\b(?:(?:temporary|icra|infection control|dust|construction) (?:construction )?(?:partitions?|barriers?|walls?))\b/i;
const fireRating = /\b(?:fire(?:\/smoke)?[- ]?(?:resistance[- ]?)?rat(?:ed|ings?)|(?:one|two|three|four|\d+)[- ](?:hour|hr)s?)\b/i;
const exclusion = /\b(?:penetrations?|fire[- ]?stop\w*|extinguishers?|cabinets?|dampers?|conduits?|ducts?|fire caulk)\b/i;
const directive = /\b(?:install|provide|maintain|shall|must|required|require|requires)\b/i;

function barrierReview(source, question, cite) {
  const walls = [], products = [], doors = [], smoke = [];
  for (const page of source) {
    const {text} = page;
    if (!/partition|barrier|icra|infection control|temporary wall/i.test(text)) continue;
    const materials = text.match(/\bBarrier Doors:\s*[^.]{1,140}?fire[- ]rated[^.]{0,90}?(?:\s+3\.\s*[^.]{0,75}?drywall)?(?=\s+\d+\. |\.|$)/i);
    if (materials && /icra|infection control|risk assessment/i.test(text)) products.push({...page,quote:materials[0]});
    for (const match of text.matchAll(/[^.!?]+(?:[.!?]|$)/g)) {
      const quote = match[0].trim();
      if (quote.length > 440 || exclusion.test(quote) || !directive.test(quote)) continue;
      const finding = {...page,quote};
      if (/\bdoors?\b/i.test(quote) && fireRating.test(quote)) {
        const prior = text.slice(Math.max(0,match.index-560),match.index);
        if (temporary.test(quote) || /\btemporary construction partitions:/i.test(prior)) doors.push(finding);
        continue;
      }
      if (!temporary.test(quote)) continue;
      if (/smoke[- ]tight/i.test(quote)) smoke.push(finding);
      if (fireRating.test(quote)) walls.push(finding);
    }
  }
  const conditional = walls.some(x => /\b(?:as (?:indicated|shown)|drawings?|where|when|unless|if|except|only|adjacent|along|near|within|in (?:the|areas?))\b/i.test(x.quote));
  const negative = walls.some(x => /\b(?:not|no|except|unless|exempt)\b/i.test(x.quote));
  const ratings = new Set(walls.map(x => x.quote.match(/\b(one|two|three|four|\d+)[- ](?:hour|hr)s?\b/i)?.[1]?.toLowerCase())
    .filter(Boolean).map(x => ({one:'1',two:'2',three:'3',four:'4'})[x] || x));
  const mixed = ratings.size > 1 || (negative && walls.length > 1);
  const doorQuestion = /\bdoors?\b/i.test(question);
  const lines = [];
  const locationClause = walls.find(x => /install one[- ]hour fire[- ]rated temporary construction partitions as shown on (?:the )?drawings to maintain integrity of existing exit stair enclosures, exit passageways/i.test(x.quote));
  const doorDifference = products.some(x => /barrier doors:.{0,40}one[- ]hour fire[- ]rated/i.test(x.quote))
    && doors.some(x => /(?:¾|3\/4)[- ]hour fire\/smoke rated doors/i.test(x.quote));
  if (doorQuestion && !products.length && !doors.length) lines.push('**I could not verify a door rating in the indexed temporary barrier clauses.**');
  else if (doorDifference) lines.push('**Verify the door detail.** The product list calls for a one-hour barrier door. The temporary partition clause calls for a ¾-hour fire/smoke door at openings. Ask the designer which provision governs this opening.');
  else if (products.length && doors.length) lines.push('**Check which door provision governs this opening.** The barrier product list and the temporary partition clause specify doors separately. Confirm the applicable detail with the design team before selecting a door.');
  if (mixed) lines.push('**The partition clauses differ.** Compare their locations and exceptions before choosing a rating. Ask the designer to resolve any overlap.');
  else if (!walls.length) lines.push('**I could not verify a fire rating for the temporary partition assembly.** A product rating alone cannot establish the rating of the entire wall.');
  else if (negative) lines.push('**The wording includes an exclusion.** Check its scope before applying the rating to this location.');
  else if (locationClause) lines.push('**One hour where the drawings require a rated temporary partition**, including where shown to protect exit stairs and passageways. The ICRA designation alone does not establish that every barrier must be one-hour rated.');
  else if (conditional) lines.push('**The rating depends on the location.** The clause does not establish the same rating for every ICRA barrier.');
  else lines.push('**The indexed clause specifies a rating for temporary partitions.** Confirm that it covers the proposed barrier and location.');
  if (!doorQuestion) lines.reverse();
  lines.push('Compare the proposed barrier line with the life safety drawings and the approved barrier plan. If the limits are unclear, request a marked-up detail identifying the required wall and door ratings.');
  for (const item of [...walls.slice(0,3),smoke[0],products[0],doors[0]].filter(Boolean)) lines.push(cite(item));
  return lines;
}

// Keep exceptions and approval conditions attached to the cited rule.
const rules = {
  hours: {
    pattern: /(?:With the exception of [^.]{1,260}normal work hours\.\s*)?Normal working hours for this contract [^.]{1,200}\.(?:\s*2\.\s*Performing on-site work [^.]{1,240}\.\s*Requests shall [^.]{1,240}\.(?:\s*Approvals [^.]{1,120}\.)?)?(?:\s*3\.\s*For certain aspects [^.]{1,220}\.\s*After duty hours [^.]{1,135}\.\s*a\.\s*[^.]{1,260}\.)?/i,
    step: 'Check the activity against the exceptions before assigning a shift. Confirm any required approval separately.'
  },
  dig: {
    pattern: /(?:The )?contractor shall [^.]{0,90}dig permit[^.]{1,200}prior to [^.]{1,90}excavation[^.]*\./i,
    step: 'Check the permit and notification records against the planned excavation date.'
  },
  electrical: {
    pattern: /(?:The )?contractor shall [^.]{0,90}electrical work permit[^.]{1,200}prior to [^.]{1,90}electrical work[^.]*\./i,
    step: 'Compare the permit submission timestamp with the planned electrical start. Verify the actual permit disposition separately.'
  },
  hot: {
    pattern: /A Hot Work Permit is required\.(?: See Section [^.]{1,115}\.)?/i,
    step: 'Verify the permit for the specific operation, date and location before proceeding.'
  },
  tr: {
    pattern: /Each (?:TR|telecommunications room) shall [^.]{1,100}days?[^.]{1,100}(?:cut[- ]?over|activation)[^.]{0,100}\./i,
    step: 'Check the allowance for each room against its cutover activities. A single building total cannot verify each room.'
  },
  clin: {
    pattern: /(?:The )?Contractor shall schedule [^.]{1,40}days? after each CLIN [^.]{1,130}(?:testing|commissioning)[^.]{0,100}\./i,
    step: 'Compare each CLIN finish with the testing, inspection and commissioning activities that follow it. Check the assigned calendars before calling a shortfall.'
  }
};

export function clauseAnswer(q, pages, model, {workspace, name, focus} = {}) {
  const topic = topicOf(q);
  if (!topic) return null;
  const sections = focus ? [focus] : model.specificationManual || [];
  const source = verifiedPages(pages || [],sections);
  const chiefSources = [];
  function cite({s,p,quote}) {
    const id = s.sectionNumber;
    const title = id+' · PDF p. '+p;
    if (!chiefSources.some(x => x.id === id && x.page === p))
      chiefSources.push({kind:'spec',id,page:p,title});
    return '- '+title+' · “'+quote+'”';
  }
  let lines = [];
  if (topic === 'load') {
    for (const page of source) {
      const test=page.text.match(/Contractor shall provide a (\d+)[- ]day load test on all existing source panels serving new work at each building\./i);
      if (!test) continue;
      lines.push('**'+test[1]+' days of testing on existing source panels serving new work.** This clause sets the test duration. It does not say to start testing '+test[1]+' days before all construction.');
      for (const quote of [test[0],page.text.match(/Contractor shall provide load monitoring data to [^.]+\./i)?.[0],page.text.match(/Load monitoring shall also be performed [^.]+\./i)?.[0]].filter(Boolean))lines.push(cite({...page,quote}));
      lines.push('Identify the panels serving the work and trace the upstream feeds. Compare the proposed monitoring window with the date the results are needed.');
      break;
    }
    if (!lines.length)lines.push('I could not verify the panel load test duration in the selected pages. Check the electrical notes for the affected source panel.');
  } else if (topic === 'planRule') {
    for (const page of source) {
      const quote=page.text.match(/[^.]{0,130}\b(?:look[- ]?ahead|(?:three|3)[- ]week (?:construction )?schedule)\b[^.]{0,230}\./i)?.[0];
      if (quote && /\b(?:shall|must|required|submit|provide)\b/i.test(quote)) lines.push(cite({...page,quote:quote.trim()}));
      if (lines.length===3) break;
    }
    if (!lines.length)lines.push('**I could not verify a specific three-week lookahead requirement in the indexed clauses.** The contractor’s submitted plan shows a planning practice. It does not establish the required format or frequency. Check the scheduling provisions and any written project direction before citing a deficiency.');
    lines.push('For a planning review, compare each proposed start with its building, prerequisite approvals, predecessor work and current P6 activity.');
  } else if (topic === 'barrier') lines = barrierReview(source, q, cite);
  else {
    const topics = topic === 'both' ? ['tr','clin'] : [topic];
    const matches = new Map(topics.map(t => [t,[]]));
    for (const page of source) {
      for (const t of topics) {
        const quote = page.text.match(rules[t].pattern)?.[0];
        if (quote && !matches.get(t).some(x => x.quote === quote)) matches.get(t).push({...page,quote});
      }
    }
    for (const [t,found] of matches) {
      if (!found.length) {
        if (topics.length === 1) return null;
        lines.push('No verified '+t.toUpperCase()+' allowance was found in the selected text.');
        continue;
      }
      if (found.length > 1) lines.push('Multiple provisions match. Check the scope of each provision before applying it.');
      for (const item of found.slice(0,3)) lines.push(cite(item));
      lines.push(rules[t].step);
    }
  }
  return {
    content:lines.join('\n'),
    chiefSources,
    chiefScope:name || 'Project wide',
    chiefFocus:{workspace,section:focus?.sectionNumber || chiefSources[0]?.id,clauseQuestion:q}
  };
}
