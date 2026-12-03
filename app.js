/* AMuseZing — single-page storefront. No backend, no account, localStorage only.
   All case data comes from data/use-cases.json (built from the spreadsheet).
   Nothing here invents a case, a result, or hours saved. */
(function () {
  'use strict';

  var BOOKING_LINK = 'https://calendly.com/upp-moat';
  var STORAGE_KEY = 'amusezing-session-v1';
  var DATA_URL = 'data/use-cases.json';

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

  var INDUSTRY_CHIPS = [
    { label: 'Retail / shop', kw: 'retail' },
    { label: 'Grocery / food', kw: 'grocery' },
    { label: 'Beauty / salon', kw: 'salon' },
    { label: 'Creator', kw: 'creator' },
    { label: 'Agency / marketing', kw: 'agency' },
    { label: 'Contractor / trades', kw: 'contractor' },
    { label: 'Roofing', kw: 'roofing' },
    { label: 'Travel', kw: 'travel' },
    { label: 'Farm / agriculture', kw: 'farm' },
    { label: 'Rentals / property', kw: 'rental' },
    { label: 'Photography', kw: 'photography' },
    { label: 'Restaurant / food', kw: 'food' }
  ];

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

  /* ---------- state ---------- */
  function blankSession() {
    return {
      id: 's-' + Date.now().toString(36),
      businessName: '', industry: '', specialty: '',
      functions: [], notSure: false,
      starred: [],            /* caseIds starred on the matches screen */
      jobs: [],               /* [{id,title,function,hoursToday,cases:[caseId]}] */
      blueprint: null,        /* {jobId,jobTitle,inputs:[],inputsNote,steps:[],output,goodLooksLike,approvals:[],approver} */
      plan: null,             /* {blueprintId,triggerKind,trigger,actions:[],neverAlone:[{text,removed,reason}],budgetCeiling,timeWindow,escalateTo,measure,baseline,lookAt,reviewDate,stopRule} */
      createdAt: new Date().toISOString().slice(0, 10),
      room1Done: false, room2Done: false, room3Done: false
    };
  }
  var session = blankSession();
  try {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (saved) { var p = JSON.parse(saved); if (p && typeof p === 'object') session = p; }
  } catch (e) { /* fresh session */ }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(session)); } catch (e) {}
    updateStatuses();
  }

  /* ---------- cases ---------- */
  var CASES = [];
  var CASES_BY_ID = {};
  var CASE_META = { caseCount: 0 };

  function groupCases(cases) {
    /* One card per business group: strongest-evidence row first, rest beneath. */
    var groups = {};
    cases.forEach(function (c) {
      (groups[c.group] = groups[c.group] || []).push(c);
    });
    return Object.keys(groups).map(function (g) {
      var rows = groups[g].slice().sort(function (a, b) {
        return a.evidenceRank - b.evidenceRank || a.caseId.localeCompare(b.caseId);
      });
      return { group: g, groupLabel: rows[0].groupLabel, rows: rows, primary: rows[0] };
    });
  }

  function industryKeywords(text) {
    var out = {};
    (text || '').toLowerCase().split(/[^a-z0-9\-]+/).forEach(function (w) {
      if (!w) return;
      if (SYNONYMS[w]) out[SYNONYMS[w]] = true;
      else out[w] = true; /* also match the raw word against tags */
    });
    return Object.keys(out);
  }

  function scoreRow(row, picks, notSure, kws) {
    var score = 0;
    if (!notSure && picks.indexOf(row.function) !== -1) score += 3;
    var hit = false;
    (row.industryTags || []).forEach(function (t) {
      if (kws.indexOf(t) !== -1) hit = true;
    });
    if (hit) score += 2;
    return score;
  }

  /* Returns {cards, realMatchCount, noCaseFunctions, limits} */
  function matchCases() {
    var picks = session.functions || [];
    var notSure = !!session.notSure;
    var kws = industryKeywords(session.industry + ' ' + session.specialty);
    var scored = CASES.map(function (row) {
      return { row: row, score: scoreRow(row, picks, notSure, kws) };
    });
    var jobs = scored.filter(function (s) { return s.row.kind === 'job'; });
    var limits = scored.filter(function (s) { return s.row.kind === 'limit'; })
      .map(function (s) { return s.row; });
    var real = jobs.filter(function (s) { return s.row.evidence !== 'Suggested prompt'; });
    var suggested = jobs.filter(function (s) { return s.row.evidence === 'Suggested prompt'; });
    /* A suggested prompt never outranks a real case: it only appears when
       fewer than 3 real matches exist for the user's picks. */
    var realMatched = real.filter(function (s) { return s.score > 0; });
    var pool = real.slice();
    if (realMatched.length < 3) {
      pool = pool.concat(suggested.filter(function (s) { return s.score > 0; }));
    }
    /* If nothing scored at all, show the strongest-evidence real cases. */
    if (pool.filter(function (s) { return s.score > 0; }).length === 0) {
      pool = real.slice();
    }
    pool.sort(function (a, b) {
      return b.score - a.score || a.row.evidenceRank - b.row.evidenceRank ||
        (a.row.top10 || 99) - (b.row.top10 || 99) ||
        a.row.caseId.localeCompare(b.row.caseId);
    });
    var cards = groupCases(pool.map(function (s) { return s.row; }));
    /* Card score = best row score inside the card; re-sort cards the same way. */
    cards.forEach(function (card) {
      card.score = Math.max.apply(null, card.rows.map(function (r) {
        return scoreRow(r, picks, notSure, kws);
      }));
      card.evidenceRank = Math.min.apply(null, card.rows.map(function (r) { return r.evidenceRank; }));
    });
    cards.sort(function (a, b) {
      return b.score - a.score || a.evidenceRank - b.evidenceRank;
    });
    var noCaseFunctions = picks.filter(function (fn) {
      return !CASES.some(function (c) { return c.kind === 'job' && c.function === fn; });
    });
    return { cards: cards.slice(0, 12), realMatchCount: realMatched.length, noCaseFunctions: noCaseFunctions, limits: limits };
  }

  function loadCases(done) {
    function useEmbedded() {
      try {
        var el = document.getElementById('cases-data');
        var d = JSON.parse(el.textContent || '{"cases":[]}');
        setCases(d);
      } catch (e) { setCases({ cases: [] }); }
      done();
    }
    function setCases(d) {
      CASES = d.cases || [];
      CASE_META.caseCount = CASES.length;
      CASES_BY_ID = {};
      CASES.forEach(function (c) { CASES_BY_ID[c.caseId] = c; });
    }
    if (window.fetch) {
      fetch(DATA_URL).then(function (r) { return r.json(); }).then(function (d) {
        setCases(d); done();
      }).catch(useEmbedded);
    } else { useEmbedded(); }
  }

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }
  function showPage(id) {
    document.querySelectorAll('section.page').forEach(function (s) { s.classList.remove('active'); });
    $(id).classList.add('active');
    window.scrollTo(0, 0);
  }
  function showScreen(room, n, total) {
    for (var i = 1; i <= total; i++) {
      var el = $(room + 's' + i);
      if (el) el.classList.toggle('active', i === n);
    }
    var bar = $(room + '-progress');
    if (bar) bar.style.width = Math.round((n / total) * 100) + '%';
    var lab = $(room + '-step-label');
    if (lab) lab.textContent = 'Room ' + room.slice(1) + ' · Step ' + n + ' of ' + total;
    window.scrollTo(0, 0);
  }
  function updateStatuses() {
    var set = function (id, done, prog) {
      var el = $(id); if (!el) return;
      el.textContent = done ? 'Done' : (prog ? 'In progress' : 'Not started');
      el.className = 'status ' + (done ? 'done' : (prog ? 'prog' : 'todo'));
    };
    set('status-r1', session.room1Done, session.jobs.length > 0 || (session.functions || []).length > 0);
    set('status-r2', session.room2Done, !!session.blueprint);
    set('status-r3', session.room3Done, !!session.plan);
    var resume = $('btn-resume');
    if (resume) resume.style.display = (session.jobs.length || session.blueprint || session.plan) ? '' : 'none';
  }
  function evidenceBadge(c) {
    var cls = c.evidenceRank <= 2 ? 'strong' : (c.evidenceRank >= 6 ? 'weak' : '');
    return '<span class="evidence ' + cls + '">' + esc(c.evidence) + '</span>';
  }
  function resultText(c) {
    if (!c.resultAsReported) return '<span class="meta">No time reported</span>';
    var t = c.resultAsReported;
    if (/\(reported\)\s*$/i.test(t)) return esc(t);
    return esc(t) + ' <span class="meta">(as reported)</span>';
  }
  function caseCardHTML(card, starred) {
    var p = card.primary;
    var others = card.rows.slice(1).map(function (r) {
      return '<div class="subrow"><strong>Also from this business:</strong> ' + esc(r.useCase) +
        ' — ' + resultText(r) + ' ' + evidenceBadge(r) +
        ' · <a href="' + esc(r.sourceUrl) + '" target="_blank" rel="noopener">Source</a></div>';
    }).join('');
    return '<div class="matchcard' + (starred ? ' starred' : '') + '" data-group="' + esc(card.group) + '">' +
      '<div>' + evidenceBadge(p) + ' <span class="meta">' + esc(p.function) + ' · verified ' + esc(p.verified) + '</span></div>' +
      '<h4>' + esc(p.useCase) + '</h4>' +
      '<p><strong>' + esc(card.groupLabel) + '</strong></p>' +
      '<p>' + esc(p.whatTheyDo) + '</p>' +
      '<p class="result">Result: ' + resultText(p) + '</p>' +
      '<p class="meta">Source: <a href="' + esc(p.sourceUrl) + '" target="_blank" rel="noopener">' + esc(p.sourceUrl) + '</a></p>' +
      others +
      '<button class="btn small secondary starbtn" type="button" data-star-group="' + esc(card.group) + '">' +
      (starred ? '★ Starred — this is like my business' : '☆ Star this case') + '</button>' +
      '</div>';
  }

  /* ---------- Room 1 ---------- */
  var r1Match = null;

  function renderIndustryChips() {
    $('industry-chips').innerHTML = INDUSTRY_CHIPS.map(function (c) {
      var on = industryKeywords(session.industry).indexOf(c.kw) !== -1;
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-kw="' + esc(c.kw) + '">' + esc(c.label) + '</button>';
    }).join('');
  }
  function renderFunctions() {
    $('function-list').innerHTML = FUNCTIONS.map(function (fn) {
      var n = CASES.filter(function (c) { return c.kind === 'job' && c.function === fn; }).length;
      var on = (session.functions || []).indexOf(fn) !== -1;
      return '<label class="checkline"><input type="checkbox" data-fn="' + esc(fn) + '"' + (on ? ' checked' : '') + '> ' +
        '<span>' + esc(fn) + '</span><span class="count">' + n + ' cases</span></label>';
    }).join('');
  }
  function collectR1S1() {
    session.businessName = $('biz-name').value.trim();
    session.industry = $('biz-industry').value.trim();
    session.specialty = $('biz-specialty').value.trim();
  }
  function collectR1S2() {
    session.notSure = $('func-notsure').checked;
    session.functions = [];
    document.querySelectorAll('#function-list input[type=checkbox]').forEach(function (cb) {
      if (cb.checked) session.functions.push(cb.getAttribute('data-fn'));
    });
  }
  function renderMatches() {
    r1Match = matchCases();
    var noCase = $('r1-nocase');
    noCase.innerHTML = r1Match.noCaseFunctions.length
      ? '<div class="callout"><strong>No documented case for this yet:</strong> ' +
        r1Match.noCaseFunctions.map(esc).join(', ') +
        '. The matches below come from the closest functions instead — nothing here is invented.</div>'
      : '';
    $('r1-matches').innerHTML = r1Match.cards.map(function (card) {
      return caseCardHTML(card, session.starred.indexOf(card.group) !== -1);
    }).join('') || '<p>No matches found.</p>';
    var lim = $('r1-limits');
    if (r1Match.limits.length) {
      lim.style.display = '';
      $('r1-limits-body').innerHTML = r1Match.limits.map(function (c) {
        return '<p><strong>' + esc(c.useCase) + '.</strong> ' + esc(c.whatTheyDo) +
          ' <span class="meta">' + evidenceBadge(c) + ' · <a href="' + esc(c.sourceUrl) +
          '" target="_blank" rel="noopener">Source</a></span></p>';
      }).join('');
    } else { lim.style.display = 'none'; }
  }
  function buildJobsFromStars() {
    var picked = [];
    (session.starred || []).forEach(function (g) {
      var card = (r1Match ? r1Match.cards : []).filter(function (c) { return c.group === g; })[0];
      if (card) picked.push(card);
    });
    if (picked.length === 0) picked = (r1Match ? r1Match.cards : []).slice(0, 3);
    else picked = picked.slice(0, 3);
    if (picked.length < 3 && r1Match) {
      r1Match.cards.forEach(function (c) {
        if (picked.length < 3 && picked.indexOf(c) === -1) picked.push(c);
      });
    }
    session.jobs = picked.map(function (card, i) {
      var prev = (session.jobs || []).filter(function (j) { return j.title === card.primary.useCase; })[0];
      return {
        id: 'job-' + (i + 1), rank: i + 1,
        title: card.primary.useCase,
        function: card.primary.function,
        hoursToday: prev ? prev.hoursToday : '',
        cases: card.rows.map(function (r) { return r.caseId; })
      };
    });
  }
  function renderJobs() {
    $('r1-jobs').innerHTML = session.jobs.map(function (job, i) {
      var cases = job.cases.map(function (id) { return CASES_BY_ID[id]; }).filter(Boolean);
      var caseLines = cases.map(function (c) {
        return '<li>' + esc(c.business) + ' — ' + esc(c.useCase) + ' (' + esc(c.evidence) +
          ') · <a href="' + esc(c.sourceUrl) + '" target="_blank" rel="noopener">Source</a></li>';
      }).join('');
      return '<div class="jobrow"><div class="rank">Job ' + (i + 1) + '</div>' +
        '<label>Job, in your own words</label>' +
        '<input type="text" data-job-title="' + job.id + '" value="' + esc(job.title) + '">' +
        '<label>Hours this job takes you today <span class="hint">(your number — a week, a day, or per job; say which)</span></label>' +
        '<input type="text" data-job-hours="' + job.id + '" value="' + esc(job.hoursToday) + '" placeholder="e.g. 4 hours a week">' +
        '<p class="hint">Behind this job:</p><ul class="tight">' + caseLines + '</ul></div>';
    }).join('');
  }
  function collectJobs() {
    document.querySelectorAll('#r1-jobs [data-job-title]').forEach(function (inp) {
      var j = session.jobs.filter(function (x) { return x.id === inp.getAttribute('data-job-title'); })[0];
      if (j) j.title = inp.value.trim() || j.title;
    });
    document.querySelectorAll('#r1-jobs [data-job-hours]').forEach(function (inp) {
      var j = session.jobs.filter(function (x) { return x.id === inp.getAttribute('data-job-hours'); })[0];
      if (j) j.hoursToday = inp.value.trim();
    });
  }

  /* ---------- Room 2 ---------- */
  function renderR2Jobs() {
    var jobs = session.jobs || [];
    $('r2-job-list').innerHTML = jobs.length ? jobs.map(function (job, i) {
      var sel = session.blueprint ? session.blueprint.jobId === job.id
        : (i === 0 && !$('r2-job-custom').value);
      return '<label class="checkline"><input type="radio" name="r2job" value="' + esc(job.id) + '"' +
        (sel ? ' checked' : '') + '> <span><strong>' + esc(job.title) + '</strong><br>' +
        '<small>' + esc(job.function) + '</small></span></label>';
    }).join('') : '<p>No jobs yet — finish Room 1 first, or type a job below.</p>';
  }
  function renderR2Inputs() {
    var bp = session.blueprint || {};
    var cur = bp.inputs || [];
    $('r2-inputs').innerHTML = INPUT_SOURCES.map(function (s) {
      return '<label class="checkline"><input type="checkbox" data-input="' + esc(s) + '"' +
        (cur.indexOf(s) !== -1 ? ' checked' : '') + '> <span>' + esc(s) + '</span></label>';
    }).join('') +
    '<label for="r2-inputs-custom">Something else the agent is given</label>' +
    '<input id="r2-inputs-custom" type="text" placeholder="e.g. The point-of-sale export">';
  }
  function dynList(el, values, min, ph) {
    var vals = values && values.length ? values.slice() : [''];
    while (vals.length < min) vals.push('');
    el.innerHTML = vals.map(function (v, i) {
      return '<div class="dyn"><input type="text" data-idx="' + i + '" value="' + esc(v) + '" placeholder="' + esc(ph + ' ' + (i + 1)) + '">' +
        (vals.length > 1 ? ' <button type="button" class="remove-link" data-remove="' + i + '">remove</button>' : '') + '</div>';
    }).join('');
  }
  function readDyn(el) {
    var out = [];
    el.querySelectorAll('input[type=text]').forEach(function (inp) {
      if (inp.value.trim()) out.push(inp.value.trim());
    });
    return out;
  }
  function collectBlueprint() {
    var bp = session.blueprint || { id: 'bp-1' };
    var jobId = (document.querySelector('input[name=r2job]:checked') || {}).value;
    var custom = $('r2-job-custom').value.trim();
    var job = (session.jobs || []).filter(function (j) { return j.id === jobId; })[0];
    bp.jobId = job ? job.id : 'custom';
    bp.jobTitle = custom || (job ? job.title : '');
    bp.inputs = [];
    document.querySelectorAll('#r2-inputs input[type=checkbox]').forEach(function (cb) {
      if (cb.checked) bp.inputs.push(cb.getAttribute('data-input'));
    });
    var ci = $('r2-inputs-custom');
    if (ci && ci.value.trim()) bp.inputs.push(ci.value.trim());
    bp.inputsNote = $('r2-inputs-note').value.trim();
    bp.steps = readDyn($('r2-steps'));
    bp.output = $('r2-output').value.trim();
    bp.goodLooksLike = $('r2-good').value.trim();
    bp.approvals = [];
    document.querySelectorAll('#r2-approvals input[type=checkbox]').forEach(function (cb) {
      if (cb.checked) bp.approvals.push(cb.getAttribute('data-appr'));
    });
    bp.approver = $('r2-approver').value.trim();
    session.blueprint = bp;
  }
  function renderApprovals() {
    var bp = session.blueprint || {};
    var cur = bp.approvals || APPROVAL_DEFAULTS.slice();
    $('r2-approvals').innerHTML = APPROVAL_DEFAULTS.map(function (a) {
      return '<label class="checkline"><input type="checkbox" data-appr="' + esc(a) + '"' +
        (cur.indexOf(a) !== -1 ? ' checked' : '') + '> <span>' + esc(a) + '</span></label>';
    }).join('');
  }
  function blueprintHTML(bp) {
    if (!bp || !bp.jobTitle) return '<div class="notdone">No blueprint yet — <button class="btn small" type="button" data-open-room="2">design your first agent</button></div>';
    return '<div class="blueprint"><h3>Agent blueprint — ' + esc(bp.jobTitle) + '</h3>' +
      '<dl class="kv"><dt>What goes in</dt><dd>' + (bp.inputs || []).map(esc).join(', ') +
      (bp.inputsNote ? ' — ' + esc(bp.inputsNote) : '') + '</dd>' +
      '<dt>Steps</dt><dd><ol class="tight">' + (bp.steps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></dd>' +
      '<dt>What comes out</dt><dd>' + esc(bp.output) + '</dd>' +
      '<dt>What good looks like</dt><dd>' + esc(bp.goodLooksLike) + '</dd>' +
      '<dt>Who approves what</dt><dd><ul class="tight">' + (bp.approvals || []).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' +
      (bp.approver ? esc(bp.approver) : '') + '</dd></dl>' +
      '<p class="hint">This is a design, not a working agent. Building and setting it up is the Strategy Session work.</p></div>';
  }

  /* ---------- Room 3 ---------- */
  function renderR3Pick() {
    var bp = session.blueprint;
    $('r3-blueprint-pick').innerHTML = bp && bp.jobTitle
      ? '<div class="card"><strong>' + esc(bp.jobTitle) + '</strong><br><span class="hint">' +
        (bp.steps || []).length + ' steps · output: ' + esc(bp.output || '—') + '</span></div>'
      : '<div class="notdone">No blueprint yet — <button class="btn small" type="button" data-open-room="2">design your first agent</button></div>';
  }
  function renderTriggers() {
    var p = session.plan || {};
    $('r3-triggers').innerHTML = TRIGGER_KINDS.map(function (t) {
      return '<label class="checkline"><input type="radio" name="r3trig" value="' + t.id + '"' +
        (p.triggerKind === t.id ? ' checked' : '') + '> <span><strong>' + esc(t.label) + '</strong><br><small>' + esc(t.hint) + '</small></span></label>';
    }).join('');
  }
  function renderNever() {
    var p = session.plan || {};
    var list = p.neverAlone || NEVER_ALONE_DEFAULTS.map(function (t) { return { text: t, removed: false, reason: '' }; });
    $('r3-never').innerHTML = list.map(function (item, i) {
      return '<div class="checkline"><input type="checkbox" data-never="' + i + '"' + (item.removed ? '' : ' checked') + '> ' +
        '<span>' + esc(item.text) + (item.removed ? ' <em>(removed — ' + esc(item.reason || 'no reason given') + ')</em>' : '') + '</span></div>' +
        (item.removed ? '' : '');
    }).join('') +
    '<p class="hint">Uncheck one only by typing a reason below — a default is never dropped by accident.</p>' +
    '<label for="r3-never-reason">Reason for removing a default (only if you unchecked one)</label>' +
    '<input id="r3-never-reason" type="text" placeholder="e.g. We already approve every post in a shared doc">';
  }
  function collectPlan() {
    var p = session.plan || { id: 'plan-1' };
    p.blueprintId = session.blueprint ? session.blueprint.id : '';
    p.triggerKind = (document.querySelector('input[name=r3trig]:checked') || {}).value || p.triggerKind || 'event';
    p.trigger = $('r3-trigger-text').value.trim();
    p.actions = readDyn($('r3-actions'));
    var reason = ($('r3-never-reason') || {}).value || '';
    var prev = p.neverAlone || NEVER_ALONE_DEFAULTS.map(function (t) { return { text: t, removed: false, reason: '' }; });
    p.neverAlone = prev.map(function (item, i) {
      var cb = document.querySelector('[data-never="' + i + '"]');
      var removed = cb ? !cb.checked : item.removed;
      return { text: item.text, removed: removed, reason: removed ? (reason || item.reason || '') : '' };
    });
    var add = $('r3-never-add').value.trim();
    if (add && !p.neverAlone.some(function (x) { return x.text === add; })) {
      p.neverAlone.push({ text: add, removed: false, reason: '' });
    }
    p.budgetCeiling = $('r3-budget').value.trim();
    p.timeWindow = $('r3-window').value.trim();
    p.escalateTo = $('r3-escalate').value.trim();
    p.measure = $('r3-measure').value.trim();
    p.baseline = $('r3-baseline').value.trim();
    p.lookAt = $('r3-look').value.trim();
    p.reviewDate = $('r3-review').value;
    p.stopRule = $('r3-stop').value.trim();
    session.plan = p;
  }
  function planHTML(p) {
    if (!p || !p.trigger) return '<div class="notdone">No setup plan yet — <button class="btn small" type="button" data-open-room="3">write your setup plan</button></div>';
    var bp = session.blueprint || {};
    var never = (p.neverAlone || []).filter(function (x) { return !x.removed; });
    return '<div class="setupplan"><h3>Setup plan — ' + esc(bp.jobTitle || 'your first agent') + '</h3>' +
      '<dl class="kv"><dt>Trigger</dt><dd>' + esc(p.trigger) + '</dd>' +
      '<dt>Actions</dt><dd><ol class="tight">' + (p.actions || []).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ol></dd>' +
      '<dt>Never alone</dt><dd><ul class="tight">' + never.map(function (x) { return '<li>' + esc(x.text) + '</li>'; }).join('') + '</ul></dd>' +
      '<dt>Budget ceiling</dt><dd>' + esc(p.budgetCeiling || '—') + '</dd>' +
      '<dt>Time window</dt><dd>' + esc(p.timeWindow || '—') + '</dd>' +
      '<dt>Escalates to</dt><dd>' + esc(p.escalateTo || '—') + '</dd>' +
      '<dt>The one number</dt><dd>' + esc(p.measure) + ' — today: ' + esc(p.baseline || 'not recorded') + ' — checked ' + esc(p.lookAt || 'regularly') + '</dd>' +
      '<dt>Review date</dt><dd>' + esc(p.reviewDate || '—') + '</dd>' +
      '<dt>Stopping rule</dt><dd>' + esc(p.stopRule) + '</dd></dl>' +
      '<p class="hint">This is a plan, not a built agent. Setting the agent up is the consulting work.</p></div>';
  }

  /* ---------- Report ---------- */
  function reportHTML() {
    var biz = session.businessName ? esc(session.businessName) : 'Your business';
    var ind = session.industry ? esc(session.industry) : '—';
    var html = '<h2>AMuseZing — your report</h2>' +
      '<p class="meta">' + biz + ' · ' + ind + ' · ' + esc(session.createdAt) + '</p>';
    html += '<h3>Your top 3 Muse jobs</h3>';
    if (session.jobs && session.jobs.length) {
      html += session.jobs.map(function (job, i) {
        var cases = job.cases.map(function (id) { return CASES_BY_ID[id]; }).filter(Boolean);
        var caseLines = cases.map(function (c) {
          return '<li>' + esc(c.business) + ' — ' + esc(c.useCase) + ' · ' + esc(c.evidence) +
            ' · Result (as reported): ' + resultText(c) +
            ' · <a href="' + esc(c.sourceUrl) + '" target="_blank" rel="noopener">Source</a></li>';
        }).join('');
        return '<div class="jobrow"><div class="rank">Job ' + (i + 1) + ' — ' + esc(job.title) + '</div>' +
          '<p class="hint">' + esc(job.function) + ' · Your hours today: ' + esc(job.hoursToday || 'not recorded') + '</p>' +
          '<ul class="tight">' + caseLines + '</ul></div>';
      }).join('');
    } else {
      html += '<div class="notdone">Not completed yet — <button class="btn small" type="button" data-open-room="1">go to Room 1</button></div>';
    }
    html += '<h3>Your first agent</h3>' + blueprintHTML(session.blueprint);
    html += '<h3>Your setup plan</h3>' + planHTML(session.plan);
    html += '<div class="cta-block"><h3>Found a job Muse could take off your plate?</h3>' +
      '<p>Book a free Strategy Session and we will set up your first agent together.</p>' +
      '<a class="btn" id="cta-link" href="' + BOOKING_LINK + '">Book a free Strategy Session</a></div>';
    html += '<p class="hint">Every case in this report is shown as reported by its source, never as a promise about your business. No result here is guaranteed.</p>';
    return html;
  }
  function renderReport() { $('report-body').innerHTML = reportHTML(); }

  function jobsMarkdown() {
    var lines = ['# AMuseZing — my top Muse jobs', ''];
    lines.push((session.businessName || 'My business') + (session.industry ? ' · ' + session.industry : '') + ' · ' + session.createdAt, '');
    (session.jobs || []).forEach(function (job, i) {
      lines.push('## ' + (i + 1) + '. ' + job.title);
      lines.push('- Function: ' + job.function);
      lines.push('- Hours today: ' + (job.hoursToday || 'not recorded'));
      job.cases.forEach(function (id) {
        var c = CASES_BY_ID[id];
        if (!c) return;
        lines.push('- ' + c.business + ' — ' + c.useCase + ' (' + c.evidence + '). Result as reported: ' + c.resultAsReported + '. Source: ' + c.sourceUrl);
      });
      lines.push('');
    });
    lines.push('Book a free Strategy Session: ' + BOOKING_LINK);
    return lines.join('\n');
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- Worked example: the grocer ---------- */
  function exampleSession() {
    var s = blankSession();
    s.businessName = 'Mulholland Grocery (example)';
    s.industry = 'Grocery / retail';
    s.specialty = 'A small-town grocery with a printed catalogue';
    s.functions = ['Content and social media', 'Email, calendar and daily operations'];
    s.starred = ['mulholland'];
    s.jobs = [
      { id: 'job-1', rank: 1, title: 'Turn catalogue photos into social ads', function: 'Content and social media', hoursToday: 'Hours of typing, per ad', cases: ['c07', 'c50'] },
      { id: 'job-2', rank: 2, title: 'Total payroll from photographed time cards', function: 'Email, calendar and daily operations', hoursToday: 'About 30 minutes a week', cases: ['c14'] },
      { id: 'job-3', rank: 3, title: 'A morning inbox triage and day briefing', function: 'Customer follow-up and communication', hoursToday: 'About an hour each morning', cases: ['c03'] }
    ];
    s.blueprint = {
      id: 'bp-1', jobId: 'job-1', jobTitle: 'Turn catalogue photos into social ads',
      inputs: ['Photos', 'Files'],
      inputsNote: 'The catalogue photos and the words already in the catalogue — the agent uses only words already in the brief, and never invents a price or an offer.',
      steps: ['Read the photo and the catalogue words', 'Draft the ad in the shop\u2019s voice', 'Make the image from the photo', 'Put the finished ad in the approval file'],
      output: 'A finished ad, ready to post, in about 15 minutes — the time the case reported.',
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
  function renderExample() {
    var keep = session;
    session = exampleSession();
    $('example-body').innerHTML = reportHTML();
    session = keep;
  }

  /* ---------- self-test (?selftest=1) ---------- */
  function selfTest() {
    var out = [];
    function check(name, ok, detail) { out.push((ok ? 'PASS' : 'FAIL') + ' — ' + name + (detail ? ' — ' + detail : '')); }
    try {
      check('55 cases loaded', CASES.length === 55, CASES.length + ' cases');
      var ev = {};
      CASES.forEach(function (c) { ev[c.evidence] = (ev[c.evidence] || 0) + 1; });
      check('evidence mix matches file', ev['Named business'] === 12 && ev['Community-reported'] === 20 && ev['Meta capability'] === 12 && ev['Suggested prompt'] === 5,
        JSON.stringify(ev));
      /* Grocer walkthrough */
      session = blankSession();
      session.businessName = 'Test Grocery';
      session.industry = 'grocery';
      session.specialty = 'small-town grocery with a printed catalogue';
      session.functions = ['Content and social media', 'Email, calendar and daily operations'];
      session.notSure = false;
      var m = matchCases();
      r1Match = m;
      var first = m.cards[0];
      check('grocer top match is Mulholland', first && first.group === 'mulholland', first ? first.groupLabel : 'none');
      var cat = first.rows.filter(function (r) { return r.caseId === 'c07'; })[0];
      check('catalogue case is Named business', !!cat && cat.evidence === 'Named business');
      check('suggested prompts do not outrank real cases',
        m.cards.slice(0, 3).every(function (cd) { return cd.primary.evidence !== 'Suggested prompt'; }));
      check('limit rows excluded from matches',
        !m.cards.some(function (cd) { return cd.rows.some(function (r) { return r.kind === 'limit'; }); }));
      session.starred = ['mulholland'];
      buildJobsFromStars();
      check('3 jobs built', session.jobs.length === 3, session.jobs.length + ' jobs');
      check('job 1 is catalogue ads', session.jobs[0].title.indexOf('Catalogue photos') === 0, session.jobs[0].title);
      session.jobs[0].hoursToday = '3 hours a week';
      session.blueprint = {
        id: 'bp-1', jobId: 'job-1', jobTitle: session.jobs[0].title,
        inputs: ['Photos'], inputsNote: 'Catalogue words only',
        steps: ['Read the photo', 'Draft the ad', 'Put it in the approval file'],
        output: 'A finished ad', goodLooksLike: 'Only what the catalogue says',
        approvals: APPROVAL_DEFAULTS.slice(), approver: 'Owner approves every ad'
      };
      session.room1Done = true; session.room2Done = true;
      session.plan = {
        id: 'plan-1', blueprintId: 'bp-1', triggerKind: 'event', trigger: 'New catalogue photos arrive',
        actions: ['Read the photos', 'Draft the ad', 'Put it in the approval file'],
        neverAlone: NEVER_ALONE_DEFAULTS.map(function (t) { return { text: t, removed: false, reason: '' }; }),
        budgetCeiling: '$0', timeWindow: 'Weekdays', escalateTo: 'Owner',
        measure: 'Ads posted per week', baseline: '0', lookAt: 'Every Monday',
        reviewDate: '2027-01-05', stopRule: 'Stop if a wrong price ever goes out.'
      };
      session.room3Done = true;
      save();
      renderReport();
      var html = $('report-body').innerHTML;
      check('report has CTA link exactly ' + BOOKING_LINK, html.indexOf('href="' + BOOKING_LINK + '"') !== -1);
      check('report has one CTA only', (html.match(/calendly\.com\/upp-moat/g) || []).length === 1,
        (html.match(/calendly\.com\/upp-moat/g) || []).length + ' links');
      var priceRe = new RegExp('\\$' + '349|\\$' + '299|\\$' + '499');
      check('no prices in report', !priceRe.test(html));
      check('no prices anywhere in page text', !priceRe.test(document.body.innerText));
      check('blueprint states it is a design', /design, not a working agent/.test(html));
      check('plan states it is a plan', /plan, not a built agent/.test(html));
      check('localStorage round-trips', (function () {
        var back = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return back && back.jobs && back.jobs.length === 3;
      })());
      var md = jobsMarkdown();
      check('markdown export has 3 jobs', (md.match(/^## /gm) || []).length === 3);
    } catch (err) {
      out.push('FAIL — exception: ' + (err && err.message));
    }
    var fails = out.filter(function (l) { return l.indexOf('FAIL') === 0; }).length;
    var el = $('selftest-results');
    el.style.display = 'block';
    el.textContent = out.join('\n') + '\n' + (fails === 0 ? 'SELFTEST: ALL PASS' : 'SELFTEST: ' + fails + ' FAILURES');
    document.title = fails === 0 ? 'SELFTEST PASS ' + out.length + '/' + out.length : 'SELFTEST FAIL ' + fails;
  }

  /* ---------- wiring ---------- */
  function bind() {
    document.querySelectorAll('[data-nav]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-nav') === 'report') renderReport();
        showPage('page-' + b.getAttribute('data-nav'));
      });
    });
    document.querySelectorAll('[data-open-room]').forEach(function (b) {
      b.addEventListener('click', function () { openRoom(parseInt(b.getAttribute('data-open-room'), 10)); });
    });
    $('btn-start').addEventListener('click', function () { openRoom(1); });
    $('btn-resume').addEventListener('click', function () { openRoom(1); });
    $('btn-example').addEventListener('click', function () { renderExample(); showPage('page-example'); });
    $('btn-example-copy').addEventListener('click', function () {
      session = exampleSession();
      session.businessName = 'My business (from the grocer example)';
      save(); updateStatuses();
      showPage('page-dashboard');
    });
    $('btn-startover').addEventListener('click', function () {
      if (window.confirm('Start over? This clears your saved work on this device.')) {
        session = blankSession(); save(); renderAll(); showPage('page-dashboard');
      }
    });
    $('btn-export').addEventListener('click', function () {
      download('amusezing-session-' + session.createdAt + '.json', JSON.stringify(session, null, 2), 'application/json');
    });
    $('btn-export2').addEventListener('click', function () {
      download('amusezing-session-' + session.createdAt + '.json', JSON.stringify(session, null, 2), 'application/json');
    });
    $('btn-print').addEventListener('click', function () { window.print(); });
    $('btn-md').addEventListener('click', function () {
      download('amusezing-jobs-' + session.createdAt + '.md', jobsMarkdown(), 'text/markdown');
    });
    $('btn-import').addEventListener('click', function () { $('import-file').click(); });
    $('import-file').addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try { var p = JSON.parse(r.result); if (p && typeof p === 'object') { session = p; save(); renderAll(); } }
        catch (err) { window.alert('That file could not be loaded as a saved session.'); }
      };
      r.readAsText(f);
    });

    /* Room 1 */
    $('industry-chips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-kw]'); if (!b) return;
      $('biz-industry').value = b.getAttribute('data-kw');
      renderIndustryChips();
    });
    $('biz-industry').addEventListener('input', renderIndustryChips);
    $('r1s1-next').addEventListener('click', function () {
      collectR1S1(); save(); showScreen('r1', 2, 4);
    });
    $('function-list').addEventListener('change', function () {
      var n = document.querySelectorAll('#function-list input:checked').length;
      if (n > 3) { window.alert('Pick up to 3 — the tool works best on a short list.'); }
    });
    $('func-notsure').addEventListener('change', function (e) {
      if (e.target.checked) document.querySelectorAll('#function-list input').forEach(function (cb) { cb.checked = false; });
    });
    $('r1s2-next').addEventListener('click', function () {
      collectR1S2();
      if (!session.notSure) {
        session.functions = session.functions.slice(0, 3);
        if (!session.functions.length) { window.alert('Pick up to 3 functions, or tick "Not sure".'); return; }
      }
      save(); renderMatches(); showScreen('r1', 3, 4);
    });
    document.querySelectorAll('[data-r1-back]').forEach(function (b) {
      b.addEventListener('click', function () { showScreen('r1', parseInt(b.getAttribute('data-r1-back'), 10), 4); });
    });
    $('r1-matches').addEventListener('click', function (e) {
      var b = e.target.closest('[data-star-group]'); if (!b) return;
      var g = b.getAttribute('data-star-group');
      var i = session.starred.indexOf(g);
      if (i === -1) session.starred.push(g); else session.starred.splice(i, 1);
      save(); renderMatches();
    });
    $('r1s3-next').addEventListener('click', function () {
      buildJobsFromStars(); save(); renderJobs(); showScreen('r1', 4, 4);
    });
    $('r1s4-done').addEventListener('click', function () {
      collectJobs(); session.room1Done = true; save(); openRoom(2);
    });

    /* Room 2 */
    $('r2s1-next').addEventListener('click', function () {
      if (!$('r2-job-custom').value.trim() && !document.querySelector('input[name=r2job]:checked')) {
        window.alert('Pick a job, or type your own.'); return;
      }
      collectBlueprint(); save(); renderR2Inputs(); showScreen('r2', 2, 6);
    });
    $('r2s2-next').addEventListener('click', function () {
      collectBlueprint(); save();
      dynList($('r2-steps'), (session.blueprint.steps || []), 3, 'Step');
      showScreen('r2', 3, 6);
    });
    $('r2-add-step').addEventListener('click', function () {
      var vals = readDyn($('r2-steps'));
      if (vals.length >= 6) { window.alert('Six steps is the limit — if it needs more, it is two jobs, not one.'); return; }
      vals.push(''); dynList($('r2-steps'), vals, vals.length, 'Step');
    });
    $('r2-steps').addEventListener('click', function (e) {
      var b = e.target.closest('[data-remove]'); if (!b) return;
      var vals = readDyn($('r2-steps'));
      vals.splice(parseInt(b.getAttribute('data-remove'), 10), 1);
      dynList($('r2-steps'), vals.length ? vals : [''], Math.max(vals.length, 1), 'Step');
    });
    $('r2s3-next').addEventListener('click', function () {
      collectBlueprint(); save(); showScreen('r2', 4, 6);
    });
    $('r2s4-next').addEventListener('click', function () {
      collectBlueprint(); save(); renderApprovals(); showScreen('r2', 5, 6);
    });
    $('r2s5-next').addEventListener('click', function () {
      collectBlueprint(); save();
      $('r2-blueprint').innerHTML = blueprintHTML(session.blueprint);
      showScreen('r2', 6, 6);
    });
    document.querySelectorAll('[data-r2-back]').forEach(function (b) {
      b.addEventListener('click', function () { showScreen('r2', parseInt(b.getAttribute('data-r2-back'), 10), 6); });
    });
    $('r2s6-done').addEventListener('click', function () {
      session.room2Done = true; save(); openRoom(3);
    });

    /* Room 3 */
    $('r3s1-next').addEventListener('click', function () {
      if (!session.blueprint || !session.blueprint.jobTitle) { window.alert('Design your first agent in Room 2 first.'); return; }
      save(); renderTriggers(); showScreen('r3', 2, 6);
    });
    $('r3s2-next').addEventListener('click', function () {
      collectPlan(); save();
      dynList($('r3-actions'), (session.plan.actions || []), 3, 'Action');
      showScreen('r3', 3, 6);
    });
    $('r3-add-action').addEventListener('click', function () {
      var vals = readDyn($('r3-actions'));
      if (vals.length >= 5) { window.alert('Five actions is the limit — keep the plan to one page.'); return; }
      vals.push(''); dynList($('r3-actions'), vals, vals.length, 'Action');
    });
    $('r3-actions').addEventListener('click', function (e) {
      var b = e.target.closest('[data-remove]'); if (!b) return;
      var vals = readDyn($('r3-actions'));
      vals.splice(parseInt(b.getAttribute('data-remove'), 10), 1);
      dynList($('r3-actions'), vals.length ? vals : [''], Math.max(vals.length, 1), 'Action');
    });
    $('r3s3-next').addEventListener('click', function () {
      collectPlan(); save(); renderNever(); showScreen('r3', 4, 6);
    });
    $('r3-never-add-btn').addEventListener('click', function () {
      var v = $('r3-never-add').value.trim(); if (!v) return;
      collectPlan(); $('r3-never-add').value = '';
      renderNever(); save();
    });
    $('r3s4-next').addEventListener('click', function () {
      collectPlan(); save(); showScreen('r3', 5, 6);
    });
    $('r3s5-next').addEventListener('click', function () {
      collectPlan(); save();
      $('r3-plan').innerHTML = planHTML(session.plan);
      showScreen('r3', 6, 6);
    });
    document.querySelectorAll('[data-r3-back]').forEach(function (b) {
      b.addEventListener('click', function () { showScreen('r3', parseInt(b.getAttribute('data-r3-back'), 10), 6); });
    });
    $('r3s6-done').addEventListener('click', function () {
      session.room3Done = true; save(); renderReport(); showPage('page-report');
    });
  }

  function openRoom(n) {
    if (n === 1) {
      $('biz-name').value = session.businessName || '';
      $('biz-industry').value = session.industry || '';
      $('biz-specialty').value = session.specialty || '';
      renderIndustryChips(); renderFunctions();
      showPage('page-room1'); showScreen('r1', 1, 4);
    } else if (n === 2) {
      renderR2Jobs(); renderR2Inputs();
      if (session.blueprint) {
        $('r2-inputs-note').value = session.blueprint.inputsNote || '';
        dynList($('r2-steps'), session.blueprint.steps || [], 3, 'Step');
        $('r2-output').value = session.blueprint.output || '';
        $('r2-good').value = session.blueprint.goodLooksLike || '';
        $('r2-approver').value = session.blueprint.approver || '';
        renderApprovals();
      } else {
        $('r2-inputs-note').value = '';
        dynList($('r2-steps'), [], 3, 'Step');
        $('r2-output').value = ''; $('r2-good').value = ''; $('r2-approver').value = '';
        renderApprovals();
      }
      showPage('page-room2'); showScreen('r2', 1, 6);
    } else if (n === 3) {
      renderR3Pick(); renderTriggers();
      var p = session.plan || {};
      $('r3-trigger-text').value = p.trigger || '';
      dynList($('r3-actions'), p.actions || [], 3, 'Action');
      $('r3-budget').value = p.budgetCeiling || '';
      $('r3-window').value = p.timeWindow || '';
      $('r3-escalate').value = p.escalateTo || '';
      $('r3-measure').value = p.measure || '';
      $('r3-baseline').value = p.baseline || '';
      $('r3-look').value = p.lookAt || '';
      $('r3-review').value = p.reviewDate || '';
      $('r3-stop').value = p.stopRule || '';
      renderNever();
      showPage('page-room3'); showScreen('r3', 1, 6);
    }
  }

  function renderAll() {
    updateStatuses();
    $('biz-name').value = session.businessName || '';
    $('biz-industry').value = session.industry || '';
    $('biz-specialty').value = session.specialty || '';
    renderIndustryChips(); renderFunctions();
  }

  /* ---------- init ---------- */
  loadCases(function () {
    renderAll();
    bind();
    if (/[?&]selftest=1/.test(window.location.search)) {
      setTimeout(selfTest, 100);
    }
  });
})();
