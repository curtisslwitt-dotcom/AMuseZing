/* AMuseZing · local planning workspace */
(function () {
  'use strict';
  var FUNCTIONS = [
    'Lead generation and sales',
    'Content and social media',
    'Customer follow-up and communication',
    'Email, calendar and daily operations',
    'Research and decision-making',
    'Automations and delegated helpers',
    'Customer service',
    'Spaces / small apps built in Muse'
  ];

  /* User free-text industry words -> canonical industry tags. */
  var SYNONYMS = {
    shop: 'retail', store: 'retail', retail: 'retail', boutique: 'fashion',
    grocery: 'grocery', market: 'grocery', grocer: 'grocery', supermarket: 'grocery',
    salon: 'salon', spa: 'salon', beauty: 'beauty', barber: 'salon', nails: 'salon',
    creator: 'creator', influencer: 'creator', youtube: 'creator', tiktok: 'creator',
    agency: 'agency', marketing: 'agency', consultant: 'agency', consulting: 'agency',
    contractor: 'contractor', roofer: 'roofing', roofing: 'roofing', trades: 'trades',
    plumber: 'trades', electrician: 'trades', hvac: 'trades',
    travel: 'travel', tour: 'travel',
    farm: 'farm', agriculture: 'farm', orchard: 'farm', grower: 'farm',
    rental: 'rental', property: 'property', landlord: 'rental', 'real-estate': 'property',
    realestate: 'property', real: 'property',
    photography: 'photography', photographer: 'photography', photo: 'photography',
    restaurant: 'food', cafe: 'food', food: 'food', bakery: 'food', catering: 'food',
    fashion: 'fashion', clothing: 'fashion', ecommerce: 'ecommerce', online: 'ecommerce',
    music: 'music', musician: 'music', salonowner: 'salon',
    'home-services': 'home-services', homeservices: 'home-services',
    resale: 'resale', flipper: 'resale', furniture: 'resale',
    services: 'services', freelance: 'services', freelancer: 'services'
  };

  var INPUT_SOURCES = ['Email', 'Photos', 'Calendar', 'Files', 'Point of sale', 'Website'];
  var APPROVAL_DEFAULTS = [
    'The agent drafts — the owner approves before anything goes out',
    'Nothing is posted, sent, or published without the owner',
    'The agent uses only words already in the brief — it never invents a price or an offer'
  ];
  var NEVER_ALONE_DEFAULTS = [
    'Never send or post anything as the owner without the owner\u2019s approval.',
    'Never spend money — no ad spend, no purchase, no subscription.',
    'Never reply to a customer as if it were the owner without approval.',
    'Never share private business data outside the business.',
    'Never promise a customer something — no price, date, or discount the owner did not approve.'
  ];
  var TRIGGER_KINDS = [
    { id: 'event', label: 'An event', hint: 'New photos arrive, an email lands, a booking comes in' },
    { id: 'schedule', label: 'A schedule', hint: 'Every morning at 8, every Monday' },
    { id: 'threshold', label: 'A threshold', hint: 'A number crosses a line' }
  ];

  function exampleSession() {
    var s = blankSession();
    s.businessName = 'Mulholland Grocery (example)';
    s.industry = 'Grocery / retail';
    s.specialty = 'A small-town grocery with a printed catalogue';
    s.functions = ['Content and social media', 'Email, calendar and daily operations'];
    s.starred = ['mulholland'];
    s.jobs = [
      { id: 'job-1', rank: 1, title: 'Turn catalogue photos into social ads', function: 'Content and social media', hoursToday: '', cases: ['c07', 'c50'] },
      { id: 'job-2', rank: 2, title: 'Total payroll from photographed time cards', function: 'Email, calendar and daily operations', hoursToday: '', cases: ['c14'] },
      { id: 'job-3', rank: 3, title: 'A morning inbox triage and day briefing', function: 'Customer follow-up and communication', hoursToday: '', cases: ['c03'] }
    ];
    s.blueprint = {
      id: 'bp-1', jobId: 'job-1', jobTitle: 'Turn catalogue photos into social ads',
      inputs: ['Photos', 'Files'],
      inputsNote: 'The catalogue photos and the words already in the catalogue — the agent uses only words already in the brief, and never invents a price or an offer.',
      steps: ['Read the photo and the catalogue words', 'Draft the ad in the shop\u2019s voice', 'Make the image from the photo', 'Put the finished ad in the approval file'],
      output: 'An ad draft ready for the owner to review.',
      goodLooksLike: 'The ad says only what the catalogue says, and the photo is the shop\u2019s own.',
      approvals: APPROVAL_DEFAULTS.slice(),
      approver: 'The owner approves every ad before it goes out — the agent never posts alone.'
    };
    s.plan = {
      id: 'plan-1', blueprintId: 'bp-1', triggerKind: 'event', trigger: 'New catalogue photos arrive',
      actions: ['Read the photos and the catalogue words', 'Draft the ad', 'Put it in the approval file for the owner'],
      neverAlone: NEVER_ALONE_DEFAULTS.map(function (t) { return { text: t, removed: false, reason: '' }; }),
      budgetCeiling: '$0 — the agent spends nothing', timeWindow: 'Weekdays, when the catalogue arrives',
      escalateTo: 'Tom, the owner', measure: 'Ads posted per week', baseline: '0 — ads typed by hand when there is time',
      lookAt: 'Every Monday', reviewDate: '', stopRule: 'If an ad ever goes out with a wrong price or a claim not in the catalogue, stop and review before continuing.'
    };
    s.room1Done = true; s.room2Done = true; s.room3Done = true;
    return s;
  }

  const STORAGE_KEY = 'amusezing-session-v1';
  const bookingUrl = new URL(document.getElementById('booking-destination').content.firstElementChild.href);
  const referral = new URLSearchParams(location.search).get('ref');
  let fromRobyn = referral === 'robyn' || bookingUrl.searchParams.get('utm_source') === 'robyn';
  try {
    if (fromRobyn) localStorage.setItem('amusezing-referral-until', String(Date.now() + 30 * 86400000));
    else fromRobyn = Number(localStorage.getItem('amusezing-referral-until')) > Date.now();
  } catch { /* Referral tracking is optional when storage is unavailable. */ }
  if (fromRobyn) {
    bookingUrl.searchParams.set('utm_source', 'robyn');
    bookingUrl.searchParams.set('utm_medium', 'referral');
  }
  const BOOKING = bookingUrl.href;
  const PHASES = ['Discover', 'Design', 'Execute'];
  const STEPS = [
    ['business', 0, 'What kind of business do you run?', 'A few words will help us find relevant examples.'],
    ['priorities', 0, 'Where does your time go?', 'Choose up to three areas you would like help with.'],
    ['matches', 0, 'What could Muse do for you?', 'Explore the examples below. Star the jobs you’d like to try first.'],
    ['shortlist', 0, 'Make these jobs your own.', 'Put your first choice at the top. Add the time you spend today if you know it.'],
    ['job', 1, 'Which job should Muse take first?', 'Choose one job to turn into a blueprint.'],
    ['inputs', 1, 'What will Muse work from?', 'Choose the materials you can give Muse for this job.'],
    ['workflow', 1, 'How do you do the job today?', 'List the steps in order, then name the result you want back.'],
    ['approval', 1, 'Who gives the final OK?', 'Set the review rules for this job.'],
    ['blueprint', 1, 'Your agent blueprint.', 'Review the job before deciding how to run it.'],
    ['trigger', 2, 'What starts the work?', 'Choose a trigger and define the first actions Muse should take.'],
    ['limits', 2, 'Where does Muse need permission?', 'These limits start on. Record why if you remove one.'],
    ['operating', 2, 'Set the operating limits.', 'Give Muse a budget, a time window, and someone to turn to.'],
    ['measure', 2, 'How will you know it worked?', 'Choose one number and decide when to review the result.']
  ];
  const pages = STEPS.map(step => step[0]);
  const blankSession = () => ({
    id: 's-' + Date.now().toString(36), createdAt: new Date().toISOString().slice(0, 10),
    businessName: '', industry: '', specialty: '', functions: [], notSure: false, starred: [], jobs: [],
    blueprint: null, plan: null, cursor: 'business', started: false,
    room1Done: false, room2Done: false, room3Done: false
  });
  const textValue = value => typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  const strings = value => Array.isArray(value) ? value.map(textValue) : [];
  const records = value => Array.isArray(value) ? value.filter(item => item && typeof item === 'object' && !Array.isArray(item)) : [];
  const fields = (object, keys) => Object.fromEntries(keys.map(key => [key, textValue(object[key])]));
  const defaultLimits = () => NEVER_ALONE_DEFAULTS.map(text => ({text, removed: false, reason: ''}));
  function restore(raw) {
    if (!raw || !Array.isArray(raw.jobs) || !Array.isArray(raw.functions) || typeof raw.industry !== 'string') {
      throw new Error('Choose an AMuseZing session JSON file.');
    }
    const s = Object.assign(blankSession(), fields(raw, ['industry', 'specialty', 'businessName']));
    s.id = textValue(raw.id) || s.id;
    s.createdAt = textValue(raw.createdAt) || s.createdAt;
    s.functions = strings(raw.functions).filter(value => FUNCTIONS.includes(value)).slice(0, 3);
    s.starred = [...new Set(strings(raw.starred))].slice(0, 3);
    s.jobs = records(raw.jobs).slice(0, 3).map((j, i) => ({
      ...fields(j, ['id','title','function','hoursToday']), rank: i + 1, cases: strings(j.cases)
    }));
    for (const key of ['room1Done','room2Done','room3Done','notSure']) s[key] = raw[key] === true;
    if (raw.blueprint && typeof raw.blueprint === 'object') {
      const b = raw.blueprint;
      s.blueprint = {...fields(b, ['id','jobId','jobTitle','inputsNote','output','goodLooksLike','approver']),
        inputs: strings(b.inputs), steps: strings(b.steps).slice(0,6), approvals: strings(b.approvals)};
    }
    if (raw.plan && typeof raw.plan === 'object') {
      const p = raw.plan;
      s.plan = {...fields(p, ['id','blueprintId','triggerKind','trigger','budgetCeiling','timeWindow','escalateTo','measure','baseline','lookAt','reviewDate','stopRule']),
        actions: strings(p.actions).slice(0,5), neverAlone: defaultLimits()};
      for (const item of records(p.neverAlone)) {
        const label = textValue(item.text);
        if (!label) continue;
        const limit = {text: label, removed: item.removed === true, reason: textValue(item.reason)};
        const index = s.plan.neverAlone.findIndex(x => x.text === label);
        if (index < 0) s.plan.neverAlone.push(limit); else s.plan.neverAlone[index] = limit;
      }
    }
    s.shortlistKey = textValue(raw.shortlistKey);
    const prior = s.room3Done ? 'report' : s.room2Done ? 'trigger' : s.room1Done ? 'job' : s.jobs.length ? 'shortlist' : 'business';
    s.cursor = [...pages, 'report'].includes(raw.cursor) ? raw.cursor : prior;
    s.started = raw.started === true || !!(s.industry || s.jobs.length || s.blueprint || s.plan);
    return s;
  }
  let session = blankSession();
  let storageAvailable = true;
  try {
    const previous = localStorage.getItem(STORAGE_KEY);
    if (previous) session = restore(JSON.parse(previous));
  } catch (err) { storageAvailable = false; }
  const $ = id => document.getElementById(id);
  const main = $('main');
  const escapeHTML = value => textValue(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const h = escapeHTML;
  const cases = JSON.parse($('cases-data').textContent).cases;
  const byId = new Map(cases.map(row => [row.caseId, row]));
  let view = 'home';
  let visibleMatches = 3;
  function message(value) {
    $('notice').textContent = value;
    $('notice').hidden = !value;
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(session)); storageAvailable = true; }
    catch (err) { storageAvailable = false; message('This browser cannot save your draft. Use Workspace → Download saved work to keep a copy.'); }
  }
  function blueprint() {
    return session.blueprint ||= {id:'bp-1',jobId:'',jobTitle:'',inputs:[],inputsNote:'',steps:[''],output:'',goodLooksLike:'',approvals:APPROVAL_DEFAULTS.slice(),approver:''};
  }
  function plan() {
    return session.plan ||= {id:'plan-1',blueprintId:blueprint().id,triggerKind:'event',trigger:'',actions:[''],neverAlone:defaultLimits(),budgetCeiling:'',timeWindow:'',escalateTo:'',measure:'',baseline:'',lookAt:'',reviewDate:'',stopRule:''};
  }
  function matchCases() {
    const words = (session.industry + ' ' + session.specialty).toLowerCase().split(/[^a-z0-9-]+/);
    const tags = new Set(words.map(w => SYNONYMS[w] || w));
    function score(c) {
      return (session.functions.includes(c.function) && !session.notSure ? 3 : 0) + (c.industryTags.some(t => tags.has(t)) ? 2 : 0);
    }
    const jobs = cases.filter(c => c.kind === 'job');
    const matched = jobs.filter(c => score(c) > 0);
    const real = matched.filter(c => c.evidence !== 'Suggested prompt');
    const enoughReal = new Set(real.map(c => c.group)).size >= 3;
    const pool = matched.length ? matched.filter(c => !enoughReal || c.evidence !== 'Suggested prompt') : jobs.filter(c => c.evidence !== 'Suggested prompt');
    const sorted = pool.slice().sort((a,b) =>
      Number(a.evidence === 'Suggested prompt') - Number(b.evidence === 'Suggested prompt') ||
      score(b) - score(a) || a.evidenceRank - b.evidenceRank ||
      (a.top10 || 99) - (b.top10 || 99) || a.caseId.localeCompare(b.caseId));
    const groups = new Map();
    for (const row of sorted) {
      if (!groups.has(row.group)) groups.set(row.group, []);
      groups.get(row.group).push(row);
    }
    return {groups: [...groups.values()], fallback: !matched.length, missing: session.functions.filter(fn => !jobs.some(c => c.function === fn && c.evidence !== 'Suggested prompt'))};
  }
  function signature() { return JSON.stringify([session.industry,session.specialty,session.functions,session.notSure,session.starred]); }
  function buildShortlist() {
    if (session.jobs.length && session.shortlistKey === signature()) return;
    const {groups} = matchCases();
    const chosen = session.starred.map(g => groups.find(rows => rows[0].group === g)).filter(Boolean);
    for (const rows of groups) if (chosen.length < 3 && !chosen.includes(rows)) chosen.push(rows);
    session.jobs = chosen.slice(0,3).map((rows,i) => {
      const c = rows[0];
      const old = session.jobs.find(j => j.cases.includes(c.caseId));
      return {...(old || {id:'case-'+c.caseId,title:c.useCase,hoursToday:''}), function:c.function,rank:i+1,cases:rows.map(r=>r.caseId)};
    });
    session.shortlistKey = signature();
  }
  if (session.jobs.length && !session.shortlistKey) session.shortlistKey = signature();
    const button = (label, action, cls='button') => '<button type="button" class="'+cls+'" data-action="'+action+'">'+label+'</button>';
  function field(label,path,value,placeholder='',opts={}) {
    const id = 'field-'+path.replaceAll('.','-');
    const attrs = ' id="'+id+'" data-field="'+h(path)+'" '+(opts.required?'required ':'')+'placeholder="'+h(placeholder)+'"';
    return '<label class="field" for="'+id+'"><span>'+h(label)+'</span>'+
      (opts.long ? '<textarea rows="2"'+attrs+'>'+h(value)+'</textarea>' : '<input type="'+(opts.type || 'text')+'"'+attrs+' value="'+h(value)+'">')+'</label>';
  }
  function choice(type, group, value, label, checked) {
    return '<label class="choice"><input type="'+type+'" name="'+group+'" value="'+h(value)+'"'+(checked?' checked':'')+'><span>'+h(label)+'</span></label>';
  }
  function caseEvidence(c) {
    const hasTime = /(?:\bhours?\b|minutes?|seconds?|in (?:one|\d+) days?|used to take weeks)/i.test(c.resultAsReported);
    return '<div class="evidence"><p>'+h(c.whatTheyDo)+'</p><p><b>As reported</b> '+h(c.resultAsReported || 'No result reported')+
      (hasTime?'':' · No time reported')+'</p><p class="source">'+h(c.evidencePlain)+' · <a href="'+h(c.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Read source</a></p></div>';
  }
  function groupCard(rows) {
    const c = rows[0], on = session.starred.includes(c.group);
    return '<article class="case"><div class="case-head"><span class="tag">'+h(c.evidence)+'</span><button class="star" type="button" data-star="'+h(c.group)+'" aria-pressed="'+on+'" aria-label="Star '+h(c.useCase)+'">'+(on?'★ Starred':'☆ Star')+'</button></div><h3>'+h(c.useCase)+'</h3><p class="byline">'+h(c.business)+'</p><details><summary>Case evidence</summary>'+caseEvidence(c)+rows.slice(1).map(r=>'<details><summary>'+h(r.useCase)+'</summary>'+caseEvidence(r)+'</details>').join('')+'</details></article>';
  }
  function listEditor(name,rows,max,label) {
    const values = rows.length ? rows : [''];
    return '<div class="editor">'+values.map((val,i)=>'<div class="list-row">'+field(label+' '+(i+1),name+'.'+i,val,'', {required:i===0})+
      (values.length>1?'<button type="button" class="remove" data-remove="'+i+'" aria-label="Remove '+label+' '+(i+1)+'">×</button>':'')+'</div>').join('')+
      (values.length<max?button('+ Add '+(label==='Action'?'an action':'a step'),'add-line','text-btn'):'')+'</div>';
  }
  function home() {
    const resume = session.started;
    const start = resume
      ? '<div class="cta-row">'+button(session.cursor==='report'?'Open my plan':'Resume my visit','start')+'</div>'
      : '<form class="industry-start">'+field('What kind of business do you run?','industry',session.industry,'e.g. Grocery store, roofing company, salon',{required:true})+'<button type="submit" class="button">Show me examples</button></form>';
    return '<section class="welcome wrap"><div class="welcome-copy"><p class="eyebrow"><span></span>AMuseZing for business owners</p><h1>What could <em>Muse do</em> for my business?</h1><p class="intro">Explore jobs other businesses have tried with Muse. Pick one that fits yours and see how you could put it to work.</p>'+start+'<p class="micro">Free to use <span>·</span> No Muse account needed</p></div>'+
      '<button class="hero-art" type="button" data-action="example" aria-label="See the finished grocer example"><img src="assets/planning.webp" alt="A business owner arranging the steps of a workflow on a desk"><span class="caption"><span class="gold-rule"></span><span>Worked example · A grocer’s weekly ad</span></span></button></section>'+
      '<div class="phase-strip"><ol class="wrap">'+['Find three jobs','Design one agent','Set the ground rules'].map((s,i)=>'<li><span class="phase-num">0'+(i+1)+'</span><div><span class="phase-name">'+PHASES[i]+'</span><strong>'+s+'</strong></div></li>').join('')+'</ol></div>';
  }
  const priorities = ['Sales and leads','Content and social media','Customer follow-up','Email, calendar and admin','Research and decisions','Automations and delegation','Customer service','Small apps and tools'];
  function stepContent(page) {
    switch (page) {
      case 'business': return field('Your industry','industry',session.industry,'e.g. Neighborhood grocery',{required:true})+
        field('What do you specialize in?','specialty',session.specialty,'e.g. Fresh produce and weekly specials')+
        '<details class="disclosure"><summary>Choose an industry example</summary><div class="chips">'+
        ['Grocery','Retail','Consulting','Contractor','Beauty','Restaurant','Travel','Photography','Agriculture','Property'].map(x=>'<button type="button" data-industry="'+x+'">'+x+'</button>').join('')+'</div></details>';
      case 'priorities': return '<div class="choices">'+FUNCTIONS.map((fn,i)=>choice('checkbox','function',fn,priorities[i],session.functions.includes(fn))).join('')+
        '</div>'+choice('checkbox','unsure','yes','I’m not sure yet',session.notSure);
      case 'matches': {
        const {groups,fallback,missing} = matchCases();
        const limits = cases.filter(row => row.kind === 'limit');
        return (fallback?'<p class="note">We found no direct match. These examples have the strongest evidence in the library.</p>':'')+
          (missing.length?'<p class="note">No documented job for '+h(missing.join(', '))+'.</p>':'')+
          '<p class="filter-line"><span>'+h(session.industry)+'</span> '+button('Refine by task','refine','text-btn')+'</p><div class="cases">'+groups.slice(0,visibleMatches).map(groupCard).join('')+'</div>'+
          (groups.length>visibleMatches ? button('Show more examples','more','text-btn'):'')+
          '<details class="disclosure"><summary>Where Muse has limits</summary>'+limits.map(c=>'<details><summary>'+h(c.useCase)+'</summary>'+caseEvidence(c)+'</details>').join('')+'</details>';
      }
      case 'shortlist': return session.jobs.map((j,i)=>'<article class="short-job"><div class="case-head"><span class="eyebrow">Job '+(i+1)+'</span><div class="rank-buttons">'+
        (i?'<button type="button" data-move="'+i+'" data-direction="-1" aria-label="Move job '+(i+1)+' up">↑</button>':'')+
        (i<session.jobs.length-1?'<button type="button" data-move="'+i+'" data-direction="1" aria-label="Move job '+(i+1)+' down">↓</button>':'')+'</div></div>'+
        field('Job in your words','jobs.'+i+'.title',j.title,'',{required:true})+
        field('Time you spend today (optional)','jobs.'+i+'.hoursToday',j.hoursToday,'e.g. 2 hours each week')+'</article>').join('');
      case 'job': {
        const b = blueprint();
        return '<div class="stack">'+session.jobs.map(j=>choice('radio','pick-job',j.id,j.title,b.jobId===j.id)).join('')+
          choice('radio','pick-job','custom','Write a different job',b.jobId==='custom')+'</div>'+
          (b.jobId==='custom'?field('Your job','blueprint.jobTitle',b.jobTitle,'e.g. Draft a follow-up after each estimate',{required:true}):'');
      }
      case 'inputs': {
        const b = blueprint();
        return '<div class="choices">'+INPUT_SOURCES.map(x=>choice('checkbox','inputs',x,x,b.inputs.includes(x))).join('')+'</div>'+
          field('Other sources (optional)','extraInputs',b.inputs.filter(x=>!INPUT_SOURCES.includes(x)).join(', '),'e.g. Supplier catalog')+
          field('What does Muse need to know about these materials?','blueprint.inputsNote',b.inputsNote,'e.g. Use the current catalog for approved prices.',{long:true});
      }
      case 'workflow': {
        const b = blueprint();
        return listEditor('blueprint.steps',b.steps,6,'Step')+field('What should Muse produce?','blueprint.output',b.output,'e.g. A follow-up email ready to review',{required:true})+
          field('What does a good result look like?','blueprint.goodLooksLike',b.goodLooksLike,'e.g. Uses the quoted price and answers the customer’s question',{required:true});
      }
      case 'approval': {
        const b = blueprint();
        return '<div class="stack">'+APPROVAL_DEFAULTS.map(a=>choice('checkbox','approvals',a,a,b.approvals.includes(a))).join('')+'</div>'+
          field('Who reviews the work?','blueprint.approver',b.approver,'Name or role',{required:true});
      }
      case 'blueprint': return blueprintSummary(blueprint());
      case 'trigger': {
        const p = plan();
        return '<div class="choices triggers">'+TRIGGER_KINDS.map(t=>choice('radio','trigger-kind',t.id,t.label,t.id===p.triggerKind)).join('')+'</div>'+
          field('What exactly should start the job?','plan.trigger',p.trigger,'e.g. A new estimate is marked as sent',{required:true})+listEditor('plan.actions',p.actions,5,'Action');
      }
      case 'limits': {
        const p = plan();
        return '<div class="stack">'+p.neverAlone.map((l,i)=>choice('checkbox','limit',String(i),l.text,!l.removed)+
          (l.removed?field('Reason for removing this limit','plan.neverAlone.'+i+'.reason',l.reason,'Write your reason',{required:true}):'')).join('')+'</div>'+
          '<details class="disclosure"><summary>Add a limit of your own</summary><div class="add-limit"><label class="field"><span>Your limit</span><input id="own-limit" type="text"></label>'+button('Add limit','add-limit','secondary')+'</div></details>';
      }
      case 'operating': {
        const p = plan();
        return field('Maximum spend','plan.budgetCeiling',p.budgetCeiling,'e.g. $0',{required:true})+
          field('When can the agent work?','plan.timeWindow',p.timeWindow,'e.g. Weekdays during shop hours',{required:true})+
          field('Who handles questions or exceptions?','plan.escalateTo',p.escalateTo,'e.g. The owner, by text',{required:true});
      }
      case 'measure': {
        const p = plan();
        return field('The one number to track','plan.measure',p.measure,'e.g. Quotes followed up each week',{required:true})+
          '<div class="pair">'+field('Starting value','plan.baseline',p.baseline,'e.g. 3 a week',{required:true})+
          field('Check how often?','plan.lookAt',p.lookAt,'e.g. Every Friday',{required:true})+'</div>'+
          field('First review date','plan.reviewDate',p.reviewDate,'',{type:'date',required:true})+
          field('When should the agent stop for review?','plan.stopRule',p.stopRule,'e.g. Stop if a message quotes a different price.',{long:true,required:true});
      }
    }
  }
  const answers = rows => '<dl>'+rows.map(([term,value])=>'<div><dt>'+h(term)+'</dt><dd>'+(value || 'Not recorded')+'</dd></div>').join('')+'</dl>';
  const listing = arr => arr?.length ? '<ol>'+arr.filter(Boolean).map(v=>'<li>'+h(v)+'</li>').join('')+'</ol>' : '';
  function blueprintSummary(b) {
    if (!b) return '<p>Blueprint pending.</p>';
    return '<h3 class="summary-title">'+h(b.jobTitle)+'</h3>'+answers([
      ['Source material',h(b.inputs.join(', '))],['Instructions about the material',h(b.inputsNote)],['Steps in order',listing(b.steps)],['Deliverable',h(b.output)],
      ['A good result',h(b.goodLooksLike)],['Approval rules',listing(b.approvals)],['Reviewer',h(b.approver)]
    ]);
  }
  function planSummary(p) {
    if (!p) return '<p>Setup plan pending.</p>';
    return answers([['Trigger',h([p.triggerKind,p.trigger].filter(Boolean).join(' · '))],['Actions',listing(p.actions)],
      ['Active limits',listing(p.neverAlone.filter(l=>!l.removed).map(l=>l.text))],
      ...p.neverAlone.some(l=>l.removed)?[['Limits removed and reasons',listing(p.neverAlone.filter(l=>l.removed).map(l=>l.text+' — '+(l.reason || 'Reason pending')))]]:[],
      ['Maximum spend',h(p.budgetCeiling)],['Operating window',h(p.timeWindow)],['Escalate to',h(p.escalateTo)],
      ['One number',h(p.measure)],['Baseline',h(p.baseline)],['Check cadence',h(p.lookAt)],['Review date',h(p.reviewDate)],['Stop for review when',h(p.stopRule)]]);
  }
  function report(example=false) {
    const s = example ? exampleSession() : session;
    const overview = s.jobs.map((j,i)=>'<article class="report-job"><span class="eyebrow">Job '+(i+1)+'</span><h3>'+h(j.title)+'</h3>'+
      (j.hoursToday?'<p>Your time today · '+h(j.hoursToday)+'</p>':'')+
      (j.cases.length?'<details><summary>Supporting cases</summary>'+j.cases.map(id=>byId.get(id)).filter(Boolean).map(c=>'<h4>'+h(c.useCase)+'</h4>'+caseEvidence(c)).join('')+'</details>':'')+'</article>').join('');
    const printJobs = '<section class="print-only"><h2>Three jobs to consider</h2><ol class="print-jobs">'+s.jobs.map(j=>'<li><b>'+h(j.title)+'</b>'+(j.hoursToday?' · '+h(j.hoursToday):'')+(byId.has(j.cases[0])?'<small>'+h(byId.get(j.cases[0]).business)+'</small>':'')+'</li>').join('')+'</ol><div class="print-columns"><div><h2>Agent blueprint</h2>'+blueprintSummary(s.blueprint)+'</div><div><h2>Setup plan</h2>'+planSummary(s.plan)+'</div></div></section>';
    const section = (name,body,destination,open=false)=>'<details class="report-section"'+(open?' open':'')+'><summary>'+h(name)+'</summary><div>'+body+
      (example?'':'<button type="button" class="text-btn edit" data-go="'+destination+'">Edit this section</button>')+'</div></details>';
    return '<section class="report wrap"><div class="report-head"><p class="eyebrow"><span></span>'+(example?'Worked example · Grocery':'Your workspace · Complete')+'</p><h1>'+(example?'A grocer’s first agent.':'Your Muse agent plan.')+'</h1><p class="intro">'+
      (example?'See how a grocer could take weekly catalog photos all the way to an owner-approved ad. The case is documented. The blueprint illustrates how to set it up.':
      h(s.businessName || s.industry)+' · '+h(s.createdAt))+'</p><div class="cta-row">'+(example?button('Back to workspace','home','secondary')+button('Use this example','copy-example','link-btn'):
      button('Print or save PDF','print','secondary')+button('Download jobs','markdown','link-btn'))+'</div></div>'+
      printJobs+section('01 · Your three jobs',overview,'shortlist')+section('02 · Agent blueprint',blueprintSummary(s.blueprint),'job',true)+section('03 · Setup plan',planSummary(s.plan),'trigger')+
      (example?'':'<aside class="booking"><div><p class="eyebrow">Work with Curtiss</p><h2>Set up your first agent.</h2><p>Bring this plan to your free strategy session.</p></div><a class="button" href="'+h(BOOKING)+'">Book a free strategy session</a></aside>')+'</section>';
  }
  function workspace() {
    const index = pages.indexOf(view), [,phase,title,description] = STEPS[index];
    const phaseSteps = STEPS.filter(s=>s[1]===phase), local = phaseSteps.findIndex(s=>s[0]===view)+1;
    return '<section class="work wrap"><aside class="rail"><p class="eyebrow"><span></span>Your agent plan</p><ol>'+PHASES.map((name,i)=>'<li class="'+(i===phase?'current':i<phase?'complete':'')+'"'+(i===phase?' aria-current="step"':'')+'><span>'+(i<phase?'✓':'0'+(i+1))+'</span><div><strong>'+name+'</strong><small>'+['Find your jobs','Build the blueprint','Plan the setup'][i]+'</small></div></li>').join('')+'</ol><p class="save-info">'+(storageAvailable?'Draft saved on this device':'Download a copy to save')+'</p></aside>'+
      '<div class="sheet"><div class="step-line"><span>'+PHASES[phase]+'</span><span>Step '+local+' of '+phaseSteps.length+'</span></div><div class="progress"><i style="width:'+(100*local/phaseSteps.length)+'%"></i></div>'+
      '<h1>'+title+'</h1><p class="desc">'+description+'</p><form id="step-form">'+stepContent(view)+
      '<p id="error" class="error" role="alert" hidden></p><div class="actions">'+button('Back','back','back')+
      '<button type="submit" class="button">'+({priorities:'Find my matches',matches:'Build my shortlist',shortlist:'Design my agent',approval:'See my blueprint',blueprint:'Plan the setup',measure:'See my plan'}[view] || 'Continue')+'</button></div></form></div></section>';
  }
  function render(focus=false) {
    main.innerHTML = view==='home' ? home() : view==='report' || view==='example' ? report(view==='example') : workspace();
    document.title = (view==='home'?'What could Muse do for my business?':view==='example'?'Grocer example':view==='report'?'Your agent plan':STEPS[pages.indexOf(view)][2])+' | AMuseZing';
    if (focus) { main.focus({preventScroll:true}); window.scrollTo(0,0); }
  }
  function go(destination) {
    $('tools').open = false;
    message('');
    view = destination;
    if (pages.includes(view) || view==='report') {
      session.cursor = view; session.started = true;
      if (view==='job') {
        const b = blueprint();
        if (!b.jobId || (b.jobId!=='custom' && !session.jobs.some(j=>j.id===b.jobId))) {
          b.jobId = session.jobs[0]?.id || 'custom'; b.jobTitle = session.jobs[0]?.title || '';
        }
      }
      if (view==='matches') {
        visibleMatches = 3;
        const groups = new Set(matchCases().groups.map(rows=>rows[0].group));
        session.starred = session.starred.filter(group=>groups.has(group));
      }
      save();
    }
    render(true);
  }
  function showError(value) {
    const el = $('error');
    if (!el) { message(value); return; }
    el.hidden=false; el.textContent=value; el.scrollIntoView({block:'nearest'});
  }
  function next() {
    const b = session.blueprint;
    if (view==='home' || view==='business') return go('matches');
    if (view==='priorities' && !session.notSure && !session.functions.length) return showError('Choose an area or select “I’m not sure yet.”');
    if (view==='matches') buildShortlist();
    if (view==='inputs' && !b.inputs.length) return showError('Choose a source or add your own.');
    if (view==='approval' && !b.approvals.length) return showError('Keep at least one approval rule for this job.');
    if (view==='shortlist') {
      session.room1Done=true;
      if (b && b.jobId!=='custom') {
        const selected=session.jobs.find(j=>j.id===b.jobId);
        if (selected) b.jobTitle=selected.title;
        else if (b.jobTitle) b.jobId='custom';
      }
    }
    if (view==='blueprint') session.room2Done=true;
    if (view==='measure') { session.room3Done=true; return go('report'); }
    go(pages[pages.indexOf(view)+1]);
  }
  function download(name,body,type) {
    const link = document.createElement('a');
    link.href=URL.createObjectURL(new Blob([body],{type})); link.download=name;
    document.body.append(link); link.click(); setTimeout(()=>{URL.revokeObjectURL(link.href);link.remove();},1000);
  }
  function markdown() {
    return ['# My Muse jobs',session.industry,...session.jobs.flatMap((j,i)=>[
      '## '+(i+1)+'. '+j.title,'Time spent today: '+(j.hoursToday || 'Not recorded'),
      ...j.cases.map(id=>byId.get(id)).filter(Boolean).map(c=>'- '+c.business+' — '+c.useCase+' ('+c.evidence+'). As reported: '+c.resultAsReported+' '+c.sourceUrl)
    ])].join('\n\n');
  }
  function setField(input) {
    const path=input.dataset.field;
    if (!path) return;
    if (path==='extraInputs') {
      const b=blueprint();
      b.inputs=b.inputs.filter(x=>INPUT_SOURCES.includes(x)).concat(input.value.split(',').map(x=>x.trim()).filter(x=>x && !INPUT_SOURCES.includes(x)));
    } else {
      const keys=path.split('.'); const last=keys.pop();
      const parent=keys.reduce((acc,k)=>acc[k], session);
      parent[last]=input.value;
    }
    if (input.required && input.type==='text') input.setCustomValidity(input.value.trim()?'':'Enter a value to continue.');
    if (input.required && input.type==='textarea') input.setCustomValidity(input.value.trim()?'':'Enter a value to continue.');
    save();
  }
  function toggleValue(array,value,on) {
    return on ? [...new Set([...array,value])] : array.filter(x=>x!==value);
  }
  main.addEventListener('input',e=>setField(e.target));
  main.addEventListener('change',e=>{
    const t=e.target, key=t.name;
    if (!key) return;
    switch (key) {
      case 'function':
        if (t.checked && session.functions.length===3) {t.checked=false;return showError('Three selected. Clear one to choose a different area.');}
        session.functions=toggleValue(session.functions,t.value,t.checked);
        if (t.checked) {session.notSure=false;document.querySelector('[name=unsure]').checked=false;}
        break;
      case 'unsure':
        session.notSure=t.checked;
        if (t.checked) {session.functions=[];document.querySelectorAll('[name=function]').forEach(n=>n.checked=false);}
        break;
      case 'pick-job': {
        let b=blueprint();
        if (b.jobId!==t.value && (b.steps.some(Boolean) || b.inputs.length || b.output || session.plan)) {
          if (!confirm('Switch jobs and clear the blueprint and setup details for the previous job? Your shortlist will stay saved.')) {render();return;}
          session.blueprint=null;session.plan=null;session.room2Done=false;session.room3Done=false;b=blueprint();
        }
        b.jobId=t.value; b.jobTitle=session.jobs.find(j=>j.id===t.value)?.title || '';render();break;
      }
      case 'inputs': {const b=blueprint();b.inputs=toggleValue(b.inputs,t.value,t.checked);break;}
      case 'approvals': {const b=blueprint();b.approvals=toggleValue(b.approvals,t.value,t.checked);break;}
      case 'trigger-kind': plan().triggerKind=t.value;break;
      case 'limit': {
        const l=plan().neverAlone[Number(t.value)];l.removed=!t.checked;
        if (!l.removed) l.reason='';
        render();
        const focusTarget=l.removed?document.querySelector('[data-field="plan.neverAlone.'+t.value+'.reason"]'):document.querySelector('[name=limit][value="'+t.value+'"]');
        focusTarget?.focus();break;
      }
    }
    if ($('error')) $('error').hidden=true;
    save();
  });
  main.addEventListener('submit',e=>{
    e.preventDefault();
    for (const field of e.target.querySelectorAll('[required]')) {
      if (!field.value.trim()) {field.setCustomValidity('Enter a value to continue.');field.reportValidity();return;}
    }
    next();
  });
  function listTarget() {return view==='workflow'?[blueprint(),'steps',6]:[plan(),'actions',5];}
  document.addEventListener('click',e=>{
    const t=e.target.closest('button');
    if (!t) return;
    if (t.dataset.go) return go(t.dataset.go);
    if (t.dataset.industry) {
      const input=$('field-industry');input.value=t.dataset.industry;setField(input);input.focus();return;
    }
    if (t.dataset.star) {
      const g=t.dataset.star, add=!session.starred.includes(g);
      if (add && session.starred.length===3) return showError('Three cases starred. Unstar one to choose a different case.');
      session.starred=toggleValue(session.starred,g,add);save();
      t.setAttribute('aria-pressed',String(add)); t.textContent=add?'★ Starred':'☆ Star';$('error').hidden=true;return;
    }
    if (t.dataset.move!==undefined) {
      const from=Number(t.dataset.move),to=from+Number(t.dataset.direction);
      [session.jobs[from],session.jobs[to]]=[session.jobs[to],session.jobs[from]];
      session.jobs.forEach((j,i)=>j.rank=i+1);save();render();document.querySelector('[data-field="jobs.'+to+'.title"]').focus();return;
    }
    if (t.dataset.remove!==undefined) {
      const [obj,key]=listTarget();obj[key].splice(Number(t.dataset.remove),1);save();render();return;
    }
    const action=t.dataset.action;
    if (!action) return;
    $('tools').open=false;
    switch (action) {
      case 'start': return go(session.started?session.cursor:'business');
      case 'home': case 'example': return go(action);
      case 'refine': return go('priorities');
      case 'back': if (view==='matches') return go('business');
        if (view==='priorities') return go('matches');
        return go(pages[pages.indexOf(view)-1] || 'home');
      case 'more': visibleMatches+=3;render();return;
      case 'add-line': {
        const [obj,key,max]=listTarget();if (!obj[key].length) obj[key].push('');
        if (obj[key].length<max) obj[key].push('');
        save();render();main.querySelector('.list-row:last-of-type input')?.focus();return;
      }
      case 'add-limit': {
        const val=$('own-limit').value.trim();
        if (!val) {$('own-limit').focus();return;}
        if (!plan().neverAlone.some(l=>l.text===val)) plan().neverAlone.push({text:val,removed:false,reason:''});
        save();render();return;
      }
      case 'copy-example': {
        if (session.started && !confirm('Replace this device’s draft with the grocer example?')) return;
        session=restore(exampleSession());session.businessName='';session.room1Done=session.room2Done=session.room3Done=false;
        session.shortlistKey=signature();return go('business');
      }
      case 'reset':
        if (!confirm('Clear the saved plan on this device and start again?')) return;
        session=blankSession();save();return go('home');
      case 'export': return download('amusezing-session.json',JSON.stringify(session,null,2),'application/json');
      case 'markdown': return download('amusezing-jobs.md',markdown(),'text/markdown');
      case 'import': return $('file').click();
      case 'print': return window.print();
    }
  });
  $('file').addEventListener('change',async e=>{
    const file=e.target.files[0];e.target.value='';if (!file) return;
    try {
      const imported=restore(JSON.parse(await file.text()));
      if (session.started && !confirm('Replace the current draft with the saved work in this file?')) return;
      session=imported;if (session.jobs.length && !session.shortlistKey) session.shortlistKey=signature();save();go(session.started?session.cursor:'home');
    } catch { message('This file could not be opened. Choose an exported AMuseZing session JSON file.'); }
  });
  document.addEventListener('click',e=>{if (!$('tools').contains(e.target)) $('tools').open=false;});
  document.addEventListener('keydown',e=>{if (e.key==='Escape' && $('tools').open) {$('tools').open=false;$('tools').querySelector('summary').focus();}});
  render();
  if (!storageAvailable) message('This browser could not restore a draft. You can open a saved copy from Workspace.');
  if (new URLSearchParams(location.search).get('selftest')==='1') {
    const draft=session;
    try {
      session=restore(exampleSession());const matches=matchCases().groups;
      const checks=[['55 source rows',cases.length===55],['Grocer match',matches[0]?.[0].group==='mulholland'],
        ['Limits excluded',matches.flat().every(c=>c.kind==='job')],['Three example jobs',session.jobs.length===3],
        ['One booking link',(report().split('href="'+h(BOOKING)+'"').length-1)===1],['Example preview has no booking link',!report(true).includes(BOOKING)]];
      const result=document.createElement('pre');result.id='selftest-results';result.textContent=checks.map(([name,ok])=>(ok?'PASS':'FAIL')+' — '+name).join('\n');main.append(result);
    } finally {session=draft;}
  }
})();
