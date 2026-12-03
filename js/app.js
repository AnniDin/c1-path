/* C1 Path – views and hash router. */
window.App = { routes: {}, cleanup: [] };
(function () {
  const { h, quiz } = Engine;
  const C1 = window.C1;
  const app = document.getElementById('app');
  const pct = (x) => Math.round(x * 100);

  /* ---------- structure of the course ---------- */
  const GRAMMAR_CATS = [
    { name: 'Verbs and time', blurb: 'How verbs express time, certainty and unreality.' },
    { name: 'Sentence structure', blurb: 'Building, reshaping and emphasising clauses.' },
    { name: 'Reporting and voice', blurb: 'Who does what, and who said what.' },
    { name: 'Words and patterns', blurb: 'Patterns that words demand: forms, quantities, comparisons, linkers.' },
    { name: 'Speaking and Writing skills', blurb: 'Phrases and moves for the Speaking and Writing papers: hedging, conceding, signposting and the parts of the interview.' }
  ];
  const VOCAB_SECTIONS = [
    { name: 'Phrasal verbs', blurb: 'Grouped by the particle or verb that gives them their logic.' },
    { name: 'Collocations and patterns', blurb: 'Word partners, prepositions and confusing pairs.' },
    { name: 'Idioms and expressions', blurb: 'Fixed images and formal phrases for Speaking and Writing.' },
    { name: 'Topic vocabulary', blurb: 'Useful language for the themes that come up in every exam.' }
  ];
  const PRACTICE_SECTIONS = [
    { name: 'Use of English', ids: ['mcq', 'cloze', 'wf', 'kwt'], blurb: 'Cambridge Reading and Use of English, Parts 1–4, and similar tasks in Linguaskill and CertAcles.' },
    { name: 'Reading', ids: ['reading', 'cross', 'gapped', 'matching'], blurb: 'Longer texts: understanding attitude, reference and text structure.' }
  ];

  const grammar = GRAMMAR_CATS.flatMap((c) => C1.grammar.filter((g) => g.category === c.name))
    .concat(C1.grammar.filter((g) => !GRAMMAR_CATS.some((c) => c.name === g.category)));
  const practiceTypes = PRACTICE_SECTIONS.flatMap((s) => s.ids.map((id) => C1.practice.find((p) => p.id === id)).filter(Boolean));
  const setKey = (typeId, i) => typeId + '/' + i;
  let unitCtx = null; // unit id when a page was opened from inside a course unit (?u=)

  const topicLabels = { 'v-cards': 'Vocabulary cards', 'v-quiz': 'Vocabulary quizzes', 'v-games': 'Vocabulary games', saythis: 'Say this, not that', placement: 'Placement test', mix: 'Mixed review', trick: 'Trick practice', 'unit-review': 'Unit reviews' };
  C1.grammar.forEach((g) => (topicLabels['g-' + g.id] = g.title));
  C1.practice.forEach((p) => (topicLabels['u-' + p.id] = p.title));
  const topicHref = (k) => k.startsWith('g-') ? '#/grammar/' + k.slice(2) : k.startsWith('u-') ? '#/practice/' + k.slice(2) : k.startsWith('v-') ? (k === 'v-quiz' ? '#/vquiz' : k === 'v-games' ? '#/vgames' : '#/vocab') : ({ listen: '#/skills/listening', mix: '#/course/mix', placement: '#/placement', dictation: '#/skills/dictation', pron: '#/skills/pronunciation', retry: '#/mistakes', 'unit-review': '#/course', ai: '#/generate', weak: '#/weak', saythis: '#/saythis' })[k] || '#/progress';

  const allCards = C1.vocab.flatMap((g) => g.cards.map((c, i) => Object.assign({ id: g.id + '-' + i, group: g.id, groupTitle: g.title, section: g.section }, c)));
  const cardById = Object.fromEntries(allCards.map((c) => [c.id, c]));

  /* ---------- icons (line style, take the text colour) ---------- */
  const ICONS = {
    listening: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
    speaking: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
    writing: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18M12 8h4M12 12h4"/>',
    grammar: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z"/><path d="M8 7h7"/>',
    vocab: '<rect x="3" y="8" width="13" height="12" rx="2"/><path d="M8 8V6a2 2 0 012-2h9a2 2 0 012 2v9a2 2 0 01-2 2h-3"/>',
    practice: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
    review: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
    flame: '<path d="M12 3c1 3 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
  };
  const KIND_ICON = { Vocabulary: 'vocab', Grammar: 'grammar', 'Use of English': 'practice', Reading: 'grammar', Listening: 'listening', Speaking: 'speaking', Writing: 'writing', Review: 'review' };
  const icon = (name) => h('span', { class: 'ico', 'data-k': KIND_ICON[name] || name, 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" width="1.15em" height="1.15em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[KIND_ICON[name] || name] || ''}</svg>` });

  /* ---------- helpers ---------- */
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const link = (href, text, cls) => h('a', { href, class: cls || '' }, text);
  const back = (href, text) => h('p', { class: 'crumbs' }, link(href, '← ' + text));
  const bar = (p, cls) => h('div', { class: 'bar ' + (cls || '') }, h('i', { style: `width:${Math.max(2, pct(p))}%` }));
  const barCls = (a) => (a >= 0.8 ? 'ok' : a >= 0.6 ? 'warn' : 'bad');
  const accTag = (topic) => {
    const a = Store.accuracy(topic);
    return a == null ? null : h('span', { class: 'tag' + (a >= 0.8 ? ' ok' : '') }, pct(a) + '% correct');
  };
  /* every due card, and the part of them one session shows (the cap): counts and sessions use the capped list, so a backlog never looks like a mountain */
  let spreadUndo = null; /* the cards moved by "Spread my backlog", for the one Undo offered right after */
  const dueAll = () => Store.dueCards().filter((id) => cardById[id]);
  const dueIds = () => dueAll().slice(0, Store.reviewCap());
  const newIds = (group) => allCards.filter((c) => !Store.card(c.id) && (!group || c.group === group)).map((c) => c.id);
  const NEW_PER_DAY = 10;
  /* new cards offered today: the daily limit, and never more than the session has room for after the due cards */
  const freshToday = (group) => Math.max(0, Math.min(group ? 12 : NEW_PER_DAY - Store.newTodayCount(), newIds(group).length, Store.reviewCap() - dueIds().length));
  /* "Cards per session": 10, 20, 30 or 50 (the cards beyond it wait for the next session) */
  const capChips = (after) => h('div', { class: 'row', role: 'group', 'aria-label': 'Cards per review session' }, h('span', { class: 'muted' }, 'Cards per session:'),
    [10, 20, 30, 50].map((n) => h('button', { class: 'btn small' + (Store.reviewCap() === n ? '' : ' ghost'), 'aria-pressed': String(Store.reviewCap() === n), onclick: () => { Store.setReviewCap(n); if (after) after(); } }, String(n))));
  const sectionHead = (title, blurb, right) => h('div', { class: 'section-h' }, h('div', {}, h('h2', {}, title), blurb ? h('div', { class: 'muted' }, blurb) : null), right || null);
  const scoreChip = (key) => { const s = Store.score(key); return s ? h('span', { class: 'chip best' }, 'best ' + pct(s.p) + '%') : null; };
  const setsDone = (p) => p.sets.filter((_, i) => Store.score(setKey(p.id, i))).length;
  const cardsSeen = (group) => allCards.filter((c) => c.group === group && Store.isSeen(c.id)).length;
  const cardsNeeded = (group) => Math.ceil(allCards.filter((c) => c.group === group).length * 0.7); /* a vocabulary step is complete when 70% of its cards have been studied */


  /* ---------- course model ---------- */
  const unitById = (id) => C1.course.find((u) => u.id === id);
  function stepInfo(u, s) {
    const q = '?u=' + u.id;
    if (s.t === 'vocab') {
      const g = C1.vocab.find((x) => x.id === s.id);
      return { kind: 'Vocabulary', label: g.title, sub: `${g.cards.length} items · study ${Math.ceil(g.cards.length * 0.7)} to finish`, href: `#/vocab/${s.id}${q}`, done: cardsSeen(s.id) >= Math.ceil(g.cards.length * 0.7) };
    }
    if (s.t === 'grammar') {
      const g = grammar.find((x) => x.id === s.id);
      return { kind: 'Grammar', label: g.title, sub: g.tagline, href: `#/grammar/${s.id}${q}`, done: !!Store.state.lessons[s.id] };
    }
    if (s.t === 'practice') {
      const p = C1.practice.find((x) => x.id === s.id), set = p.sets[s.set];
      return { kind: s.id === 'reading' || s.id === 'gapped' ? 'Reading' : 'Use of English', label: `${p.title} · ${set.title}`, sub: '', href: `#/practice/${s.id}/${s.set}${q}`, done: !!Store.score(setKey(s.id, s.set)) };
    }
    if (s.t === 'listening') {
      const l = (C1.listening || []).find((x) => x.id === s.id) || {};
      return { kind: 'Listening', label: l.title || s.id, sub: l.format || '', href: `#/skills/listening/${s.id}${q}`, done: !!Store.score('listen:' + s.id) };
    }
    if (s.t === 'writing') {
      const w = ((C1.writing || {}).tasks || []).find((x) => x.id === s.id) || {};
      return { kind: 'Writing', label: w.title || s.id, sub: w.genre ? w.genre[0].toUpperCase() + w.genre.slice(1) + ' · ' + w.min + '–' + w.max + ' words' : '', href: `#/skills/writing/${s.id}${q}`, done: !!(Store.skill('writing:' + s.id) || {}).done };
    }
    if (s.t === 'speaking') {
      const sp = ((C1.speaking || {}).sets || []).find((x) => x.id === s.id) || {};
      return { kind: 'Speaking', label: sp.title || s.id, sub: 'Parts 1–4 with timer and recorder', href: `#/skills/speaking/${s.id}${q}`, done: !!(Store.skill('speaking:' + s.id) || {}).done };
    }
    return { kind: 'Review', label: 'Unit review', sub: 'Mixed questions from everything in this unit', href: `#/course/${u.id}/review`, done: !!Store.score('unit:' + u.id) };
  }
  const unitSteps = (u) => u.steps.concat([{ t: 'review' }]).map((s) => stepInfo(u, s));
  const unitDone = (u) => unitSteps(u).filter((x) => x.done).length;
  function nextCourseStep() {
    for (const u of C1.course) { const infos = unitSteps(u); const i = infos.findIndex((x) => !x.done); if (i >= 0) return { u, info: infos[i], i, total: infos.length }; }
    return null;
  }
  /* When a page was opened from a unit, offer "back to unit" and "next step". */
  function unitBack() { const u = unitCtx && unitById(unitCtx); return u ? back('#/course/' + u.id, u.title) : null; }
  function unitFooter(kind, id, set) {
    const u = unitCtx && unitById(unitCtx);
    if (!u) return null;
    const list = u.steps.concat([{ t: 'review' }]);
    const idx = list.findIndex((s) => s.t === kind && s.id === id && (set == null || s.set === set));
    if (idx < 0) return null;
    const infos = unitSteps(u), prev = infos[idx - 1], next = infos[idx + 1];
    return h('div', { class: 'pager' },
      prev ? link(prev.href, '← ' + prev.label, 'btn ghost small') : link('#/course/' + u.id, '← Unit overview', 'btn ghost small'),
      next ? link(next.href, 'Next: ' + next.label + ' →', 'btn small') : link('#/course/' + u.id, 'Back to the unit', 'btn small'));
  }
  /* the step after this one in the unit the learner came from (or null) */
  function nextInUnit(kind, id, set) {
    const u = unitCtx && unitById(unitCtx);
    if (!u) return null;
    const list = u.steps.concat([{ t: 'review' }]), idx = list.findIndex((s) => s.t === kind && s.id === id && (set == null || s.set === set));
    return idx < 0 ? null : unitSteps(u)[idx + 1] || null;
  }
  const uq = () => (unitCtx ? '?u=' + unitCtx : '');
  /* "Part of the course" crumb, shown when a page was opened from Study instead of from a unit. */
  function partOf(kind, id, set) {
    if (unitCtx) return h('span');
    const hits = C1.course.filter((u) => u.steps.some((st) => st.t === kind && st.id === id && (set == null || st.set === set)));
    if (!hits.length) return h('span');
    return h('p', { class: 'crumbs' }, 'In the course: ', hits.flatMap((u, i) => [i ? ', ' : '', link(`#/course/${u.id}`, u.title)]));
  }

  /* ---------- question builders for mixed reviews ---------- */
  const sample = (arr, n) => shuffle(arr).slice(0, n);
  function grammarItems(lessonIds, perLesson) {
    return lessonIds.flatMap((id) => { const g = grammar.find((x) => x.id === id); return g ? sample(g.quiz, perLesson) : []; });
  }
  function vocabItem(c) {
    const same = (f) => shuffle(allCards.filter((x) => x.phrase !== c.phrase && f(x)));
    const pool = [].concat(same((x) => x.group === c.group), same((x) => x.section === c.section && x.kind === c.kind), same((x) => x.kind === c.kind));
    const opts = []; pool.forEach((x) => { if (opts.length < 3 && !opts.includes(x.phrase)) opts.push(x.phrase); });
    const all = shuffle([c.phrase].concat(opts));
    return {
      type: 'mcq', uid: 'v:' + c.id, options: all, answer: all.indexOf(c.phrase),
      q: `<span class="muted">${c.meaning}</span><br>` + exOf(c)[0].replace(/\[\[(.+?)\]\]/g, '<span class="blank"></span>'),
      why: `<em>${c.phrase}</em>: ${c.meaning}. ${c.logic || ''}`
    };
  }
  const kwtPool = (sets) => sets.flatMap((s) => s.items.filter((q) => q.type === 'kwt'));

  /* Headings that skip a level (h1 straight to h3) get an aria-level so screen readers see a clean outline. */
  function fixHeadings() {
    let prev = 1;
    app.querySelectorAll('h1,h2,h3').forEach((el) => {
      const lvl = +el.tagName[1];
      if (lvl - prev > 1) { el.setAttribute('aria-level', String(prev + 1)); prev = prev + 1; } else prev = lvl;
    });
  }
  function view(...nodes) { app.replaceChildren(...nodes.flat(Infinity).filter((n) => n != null && n !== false)); fixHeadings(); window.scrollTo({ top: 0, behavior: 'instant' }); app.focus({ preventScroll: true }); }
  const cardBlock = (title, ...kids) => h('div', { class: 'card' }, title ? h('h2', { style: 'margin-top:0' }, title) : null, ...kids);

  /* ---------- home ---------- */
  function nextPractice() {
    for (const p of practiceTypes) for (let i = 0; i < p.sets.length; i++) if (!Store.score(setKey(p.id, i))) return { p, i };
    return null;
  }

  function home() {
    const st = Store.state;
    const due = dueIds().length;
    const fresh = freshToday();
    const nc = nextCourseStep();

    const steps = App.homeSteps ? App.homeSteps() : [['Mixed review', 'A few questions from grammar, vocabulary and rewriting', '#/course/mix', 'Start']];
    const [first, ...rest] = steps;
    const hero = h('section', { class: 'hero' },
      h('p', { class: 'eyebrow' }, 'What to do now'),
      h('h1', {}, first[0], Doodle('home')),
      h('p', { class: 'lead' }, first[1]),
      link(first[2], first[3], 'btn'),
      rest.length ? h('div', { class: 'then' }, h('p', { class: 'eyebrow' }, 'Then'),
        rest.slice(0, 2).map(([t, d, href, cta]) => h('a', { class: 'pathrow', href }, h('div', {}, h('strong', {}, t), h('div', { class: 'muted' }, d)), h('span', { class: 'muted' }, cta + ' →')))) : null);

    const gDone = grammar.filter((g) => st.lessons[g.id]).length;
    const seen = allCards.filter((c) => Store.card(c.id)).length;
    const pTotal = practiceTypes.reduce((a, p) => a + p.sets.length, 0);
    const pDone = practiceTypes.reduce((a, p) => a + setsDone(p), 0);
    const uDone = C1.course.filter((u) => unitDone(u) === unitSteps(u).length).length;
    const row = (label, href, done, total) => h('a', { class: 'prow', href }, h('span', {}, label), bar(total ? done / total : 0), h('span', { class: 'muted' }, `${done}/${total}`));

    const acc = (() => { const t = Store.totalAnswered(); const c = Object.values(st.stats).reduce((a, s) => a + s.c, 0); return t ? pct(c / t) + '%' : '–'; })();
    const weak = App.weakTopics ? App.weakTopics() : [];
    const fig = (n, label) => h('div', {}, h('b', {}, n), h('span', {}, label));

    view(App.picaGreeting ? App.picaGreeting() : null, hero,
      h('div', { class: 'figures' },
        h('div', { class: 'streak' }, h('b', {}, icon('flame'), Store.streak()), h('span', {}, 'day streak')),
        fig(`${Store.todayCount()}/${Store.goal()}`, 'answers today'),
        fig(acc, 'accuracy'),
        fig(due, 'cards due')),
      App.rewards ? App.rewards.strip() : null,
      App.rewards ? App.rewards.quests() : null,
      App.planBanner ? App.planBanner() : null,
      h('section', {}, h('h2', {}, 'Where you are'),
        row('Course units', '#/course', uDone, C1.course.length),
        row('Grammar lessons', '#/grammar', gDone, grammar.length),
        row('Vocabulary items', '#/vocab', seen, allCards.length),
        row('Practice sets', '#/practice', pDone, pTotal)),
      h('details', { class: 'more' }, h('summary', {}, 'More: weak spots and achievements'),
        weak.length ? h('section', {}, h('h2', {}, 'Needs work'),
          weak.map(([k, a]) => h('div', { class: 'trow' }, link(topicHref(k), topicLabels[k] || k), bar(a, 'bad'), h('span', {}, pct(a) + '%'))),
          h('p', { class: 'muted' }, 'Topics below 75% after at least 5 answers. ', link('#/weak', 'Train them now →'))) : null,
        App.rewards && App.rewards.recent ? App.rewards.recent() : null,
        App.planPrompt ? App.planPrompt() : null),
      h('p', { class: 'muted' }, link('#/progress', 'Your progress →'), ' · ', link('#/welcome', 'How C1 Path works')));
  }

  /* ---------- progress ---------- */
  /* backup, restore and reset: lives on the account page */
  function dataCard(refresh) {
    const file = h('input', { type: 'file', accept: 'application/json', style: 'display:none', 'aria-label': 'Choose a backup file' });
    file.addEventListener('change', async () => {
      try { Store.mergeData(await file.files[0].text()); alert('Backup merged into your progress.'); refresh(); }
      catch (e) { alert('Could not read that file: ' + e.message); }
    });
    return cardBlock('Your data', h('p', { class: 'muted' }, 'Everything is stored in this browser only, unless you sign in or sync. Export a backup before clearing browser data or switching device.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: () => {
          const a = h('a', { href: URL.createObjectURL(new Blob([Store.exportData()], { type: 'application/json' })), download: `c1-path-backup-${Store.today()}.json` });
          document.body.append(a); a.click(); a.remove();
        } }, 'Export backup'),
        h('button', { class: 'btn small ghost', onclick: () => file.click() }, 'Import and merge backup'), file,
        h('button', { class: 'btn small ghost', onclick: () => { if (confirm('Erase all progress in this browser?')) { Store.reset(); refresh(); } } }, 'Reset progress')));
  }

  /* week by week: answers and days practised for each of the last 12 weeks (Monday to Sunday), newest first */
  function weeksCard() {
    const monday = new Date(Store.today() + 'T00:00:00'); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const rows = [];
    for (let w = 0; w < 12; w++) {
      let n = 0, d = 0; const start = new Date(monday); start.setDate(start.getDate() - 7 * w);
      for (let i = 0; i < 7; i++) { const day = new Date(start); day.setDate(day.getDate() + i); const x = (Store.state.days || {})[day.toLocaleDateString('sv')] || 0; n += x; if (x > 0) d++; }
      rows.push({ w, n, d, label: w === 0 ? 'This week' : w === 1 ? 'Last week' : start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) });
    }
    const max = Math.max(1, ...rows.map((r) => r.n)), best = rows.reduce((a, r) => (r.n > a.n ? r : a), rows[0]);
    if (!rows.some((r) => r.n)) return null;
    return cardBlock('Week by week', h('p', { class: 'muted' }, 'Questions answered each week (Monday to Sunday) and on how many days you practised.'),
      ...rows.map((r) => h('div', { class: 'trow weekrow' }, h('span', {}, r.label), bar(r.n / max, r.n ? 'ok' : ''), h('span', { class: 'muted' }, r.n + ' · ' + r.d + '/7 days'))),
      h('p', { class: 'muted' }, best.n ? 'Best week: ' + best.label.toLowerCase() + ', with ' + best.n + ' answers.' : ''));
  }

  function progress(which) {
    if (which === 'settings') return App.routes.account();
    const st = Store.state;
    /* a calendar of the last 12 weeks: a column per week (Monday first), a row per weekday, the month named above the first week of each */
    const heat = (() => {
      const days = Store.lastDays(84), today = Store.today(), pad = (new Date(days[0].day + 'T00:00:00').getDay() + 6) % 7;
      const cells = Array(pad).fill(null).concat(days), weeks = [];
      for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
      let last = '';
      return h('div', { class: 'cal', role: 'img', 'aria-label': `Last 12 weeks: practice on ${days.filter((d) => d.n > 0).length} days, ${Store.streak()} days in a row now, ${Store.bestStreak()} at best` },
        h('div', { class: 'cal-days', 'aria-hidden': 'true' }, h('span', {}), ['Mon', '', 'Wed', '', 'Fri', '', ''].map((t) => h('span', {}, t))),
        weeks.map((w) => { const m = new Date(w.find(Boolean).day + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short' }), label = m !== last ? m : ''; last = m;
          return h('div', { class: 'cal-week', 'aria-hidden': 'true' }, h('span', { class: 'cal-m' }, label), w.map((d) => (d ? h('i', { class: (d.n >= 20 ? 'l3' : d.n >= 8 ? 'l2' : d.n > 0 ? 'l1' : '') + (d.day === today ? ' today' : ''), title: `${d.day}: ${d.n} answers` }) : h('i', { class: 'cal-empty' })))); }));
    })();
    const flame = h('span', { class: 'flame', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2c1 4.2 5.5 6.2 5.5 11.2a5.5 5.5 0 0 1-11 0c0-2.2 1.1-3.5 2.2-4.5.1 2 .9 3.2 2 3.4-.7-4.1-.2-6.4 1.3-10.1z" fill="currentColor"/></svg>' });
    const streakLine = h('p', { class: 'streakline' }, flame, h('strong', {}, ` ${Store.streak()} day${Store.streak() === 1 ? '' : 's'} in a row`), h('span', { class: 'muted' }, ` · best ${Store.bestStreak()}`));
    const groups = [['Grammar', 'g-'], ['Practice', 'u-'], ['Vocabulary and placement', null]];
    const entries = Object.entries(st.stats).filter(([, s]) => s.t > 0);
    const byGroup = (pre) => entries.filter(([k]) => pre ? k.startsWith(pre) : !k.startsWith('g-') && !k.startsWith('u-'));
    const tbl = groups.map(([name, pre]) => {
      const list = byGroup(pre);
      return list.length ? cardBlock(name, list.map(([k, s]) => { const a = s.c / s.t; return h('div', { class: 'trow' }, link(topicHref(k), topicLabels[k] || k), bar(a, barCls(a)), h('span', {}, pct(a) + '%')); })) : null;
    });
    const dueN = dueIds().length, freshN = freshToday(), mistN = Store.mistakes().length, mistDue = Store.dueMistakes().length;
    const act = (t, d, href, cta) => h('div', { class: 'pathrow' }, h('div', {}, h('strong', {}, t), h('div', { class: 'muted' }, d)), link(href, cta, 'btn small' + ' ghost'));
    const doNow = h('section', {}, h('h2', {}, 'Do now'),
      act('Flashcards', `${dueN} due · ${freshN} new today`, '#/review', 'Review'),
      act('My mistakes', mistN ? `${mistN} to learn${mistDue ? `, ${mistDue} due today` : ', none due yet'}, each with its explanation` : 'Nothing saved. Wrong answers will appear here.', '#/mistakes', 'Open'),
      act('Mixed review', 'A few questions from grammar, vocabulary and rewriting', '#/course/mix', 'Start'),
      act('Placement test', Store.state.placement ? `Last result: ${Store.state.placement.summary}` : 'Short, adaptive or complete, B1 to C1', '#/placement', Store.state.placement ? 'Retake' : 'Start'));
    const numbers = h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('b', {}, Store.streak()), h('span', {}, 'day streak')),
      h('div', { class: 'stat' }, h('b', {}, Store.totalAnswered()), h('span', {}, 'answers so far')),
      h('div', { class: 'stat' }, h('b', {}, Object.keys(st.cards).length), h('span', {}, 'vocabulary items started')),
      h('div', { class: 'stat' }, h('b', {}, Object.keys(st.scores).filter((k) => /^[a-z]+\/\d+$/.test(k)).length), h('span', {}, 'practice sets completed')));
    const goal = cardBlock('Daily goal', h('p', { class: 'muted' }, 'How many questions or cards do you want to answer each day? Reaching it fills the bar on the home page.'),
      h('div', { class: 'row' }, [10, 20, 40, 60].map((n) => h('button', { class: 'btn small' + (Store.goal() === n ? '' : ' ghost'), onclick: () => { Store.setGoal(n); progress(which); } }, n + ' answers'))));
    /* Review is four pages, so each one has a single job */
    const PAGES = {
      today: ['Today', 'What to do now, how this week is going and your daily goal.', [doNow, numbers, App.weekCard ? App.weekCard() : null, goal]],
      progress: ['Results', 'How you are doing: activity, achievements, full tests, skills and accuracy by topic.', [
        weeksCard(),
        cardBlock('Last 12 weeks', streakLine, heat, h('p', { class: 'muted' }, 'Darker = more answers that day. Answer at least one question to keep your streak.')),
        App.rewards ? App.rewards.shelf() : null, App.historyCard ? App.historyCard() : null, App.skillsCard ? App.skillsCard() : null, App.skillTrendCard ? App.skillTrendCard() : null, App.recsCard ? App.recsCard() : null,
        ...tbl, !entries.length ? h('p', { class: 'muted' }, 'Nothing here yet. Do a lesson or a practice set and your results will appear.') : null]],
    };
    const tab = PAGES[which] ? which : 'today';
    view(h('h1', {}, 'Progress', Doodle('progress')),
      h('nav', { class: 'tabs', 'aria-label': 'Progress sections' }, Object.entries(PAGES).map(([k, p]) =>
        h('a', { href: '#/progress' + (k === 'today' ? '' : '/' + k), class: k === tab ? 'on' : '', 'aria-current': k === tab ? 'page' : false }, p[0]))),
      h('p', { class: 'lead' }, PAGES[tab][1]),
      ...PAGES[tab][2]);
  }

  /* ---------- grammar ---------- */
  function grammarList() {
    view(back('#/toolkit', 'Study'), h('h1', {}, 'Grammar'),
      h('p', { class: 'lead' }, 'Each lesson begins with the reason the structure exists. Once you see the reason, the rules stop being arbitrary. Lessons are grouped by theme; work top to bottom or jump to what you need.'),
      ...GRAMMAR_CATS.map((cat) => {
        const list = grammar.filter((g) => g.category === cat.name);
        if (!list.length) return null;
        const done = list.filter((g) => Store.state.lessons[g.id]).length;
        return h('div', {}, sectionHead(cat.name, cat.blurb, h('span', { class: 'muted' }, `${done}/${list.length} read`)),
          h('div', { class: 'grid' }, list.map((g) =>
            h('a', { class: 'card', href: '#/grammar/' + g.id },
              h('div', {}, h('span', { class: 'tag' + (Store.state.lessons[g.id] ? ' ok' : '') }, Store.state.lessons[g.id] ? 'Read' : g.level), accTag('g-' + g.id)),
              h('h3', { style: 'margin:.5em 0 .2em' }, g.title), h('p', { class: 'muted', style: 'margin:0' }, g.tagline)))));
      }));
  }

  /* the drawings of a lesson (data/visuals*.js) for a place on the page: after the big idea, or after a part; a broken spec never breaks the lesson */
  const visualEls = (id, slot) => ((C1.visuals || {})[id] || []).filter((v) => (v.after || 'idea') === slot).map((v) => { try { return window.Diagrams ? window.Diagrams.render(v) : null; } catch (e) { return null; } }).filter(Boolean);
  function lesson(id) {
    const g = grammar.find((x) => x.id === id);
    if (!g) return notFound();
    const box = h('div');
    const jump = (target) => (e) => { e.preventDefault(); document.getElementById(target).scrollIntoView({ behavior: 'smooth' }); };
    const toc = [['The big idea', 'idea']].concat(g.parts.map((p, i) => [p.h, 'part' + i]));
    if (g.traps) toc.push(['Common traps', 'traps']);
    if (g.exam) toc.push(['In the exams', 'exam']);
    toc.push(['Practice', 'practice']);
    box.append(unitBack() || back('#/grammar', 'All grammar'), partOf('grammar', id),
      h('div', {}, h('span', { class: 'tag' }, g.category || 'Grammar'), h('span', { class: 'tag' }, g.level), Store.state.lessons[id] ? h('span', { class: 'tag ok' }, 'Read')
        : h('button', { class: 'btn small ghost', onclick: (e) => { Store.markLesson(id); e.target.replaceWith(h('span', { class: 'tag ok' }, 'Read')); } }, 'Mark as read')),
      h('h1', {}, g.title), h('p', { class: 'lead' }, g.tagline),
      h('div', { class: 'toc' }, toc.map(([t, target]) => h('a', { href: '#', onclick: jump(target) }, t))),
      h('div', { class: 'callout', id: 'idea' }, h('strong', {}, 'The big idea'), h('div', { html: g.idea })), ...visualEls(id, 'idea'));
    g.parts.forEach((p, i) => box.append(h('h2', { id: 'part' + i }, p.h), h('div', { html: p.body }), ...visualEls(id, 'part' + i)));
    if (g.traps) box.append(h('h2', { id: 'traps' }, 'Common traps'), h('div', { class: 'callout warn', html: g.traps }));
    if (g.exam) box.append(h('h2', { id: 'exam' }, 'Where it shows up in the exams'), h('div', { html: g.exam }));
    box.append(h('h2', { id: 'practice' }, 'Practice'), h('p', { class: 'muted' }, 'Answer first, then read the explanation for every item, including the ones you got right.'),
      quiz(g.quiz, { source: { topic: 'g-' + id, label: g.title, href: '#/grammar/' + id }, onRetry: () => lesson(id), onScore: (c, t) => { Store.record('g-' + id, c, t); Store.markLesson(id); } }));
    const i = grammar.indexOf(g), pv = grammar[i - 1], nx = grammar[i + 1];
    box.append(unitFooter('grammar', id) || h('div', { class: 'pager' }, pv ? link('#/grammar/' + pv.id, '← ' + pv.title, 'btn ghost small') : h('span'), nx ? link('#/grammar/' + nx.id, nx.title + ' →', 'btn ghost small') : h('span')));
    view(box);
  }

  /* ---------- vocabulary ---------- */
  /* hear a phrase and read its phonetic transcription (British IPA, machine-generated: data/ipa.js) */
  const spoken = (t) => t.replace(/\([^)]*\)/g, ' ').replace(/\bsb\b/g, 'somebody').replace(/\bsth\b/g, 'something').replace(/\//g, ' ').replace(/\s+/g, ' ').trim();
  const slug = (p) => p.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let vclip = null;
  /* a recorded neural clip when there is one (audio/vocab, made by tools/make_vocab_audio.py), otherwise the browser voice */
  const sayPhrase = (c) => {
    const s = slug(c.phrase), browser = () => Engine.Speech.say(spoken(c.phrase), 1);
    if (!(C1.vocabAudio && C1.vocabAudio.includes(s))) return browser();
    try { if (vclip) vclip.pause(); vclip = new Audio('audio/vocab/' + s + '.mp3'); vclip.play().catch(browser); } catch (e) { browser(); }
  };
  const sayBtn = (go, label) => h('button', { class: 'icon-btn say', type: 'button', title: label, 'aria-label': label, onclick: go }, icon('listening'));
  const phraseLine = (c) => h('span', { class: 'phrase' }, sayBtn(() => sayPhrase(c), 'Listen to "' + c.phrase + '"'),
    C1.ipa && C1.ipa[c.phrase] ? h('span', { class: 'ipa', lang: 'en-fonipa', title: 'British English, from a pronunciation lexicon' }, C1.ipa[c.phrase]) : null);
  /* a card with several senses ("to mention a topic; to raise a child") shows one example per sense (data/vocabmulti.js) */
  /* optional: a learner who finds the extra examples distracting can switch them off (here, or in the account settings) */
  const MULTI = 'c1path.multiex';
  const multiOn = () => { try { return localStorage.getItem(MULTI) !== '0'; } catch (e) { return true; } };
  const exOf = (c) => ((multiOn() && (C1.vocabMulti || {})[c.phrase]) || [c.ex]);
  const multiToggle = (after) => {
    const box = h('input', { type: 'checkbox', checked: multiOn() });
    box.addEventListener('change', () => { try { localStorage.setItem(MULTI, box.checked ? '1' : '0'); } catch (e) { /* optional */ } if (after) after(); });
    return h('label', { class: 'multitoggle' }, box, ' Show an example for each meaning');
  };
  const sensesOf = (c) => c.meaning.split(';').map((s) => s.trim()).filter(Boolean);
  const plainEx = (e) => e.replace(/\[\[|\]\]/g, '');
  /* blank: the phrase is hidden (a question); listen: each example gets a speaker button */
  function meaningBlock(c, blank, listen) {
    const ex = exOf(c), ss = sensesOf(c);
    const fmt = (e) => e.replace(/\[\[(.+?)\]\]/g, blank ? '<span class="blank"></span>' : '<em>$1</em>');
    const line = (e, label) => h('div', { class: 'eg', html: fmt(e) }, listen ? ' ' : null);
    const hear = (e, n) => (listen ? sayBtn(() => Engine.Speech.say(spoken(plainEx(e)), 1), 'Listen to example' + (n ? ' ' + n : '')) : null);
    if (ss.length < 2 || ex.length !== ss.length) return h('div', {}, h('div', {}, c.meaning), h('div', { class: 'eg-row' }, line(ex[0]), hear(ex[0], 0)));
    return h('ol', { class: 'senses' }, ss.map((s, i) => h('li', {}, h('div', { class: 'sense' }, s), h('div', { class: 'eg-row' }, line(ex[i]), hear(ex[i], i + 1)))));
  }
  /* a phrasal verb points to the memory trick of its particle (data/tricks5.js) */
  const trickLine = (c) => {
    const t = c.kind === 'phrasal verb' && C1.phrasalTrick && C1.phrasalTrick(c.phrase);
    return t ? h('div', { class: 'muted vtrick' }, 'Memory trick: ', link('#/tricks/' + t.key, t.title)) : null;
  };
  function cardView(c, showGroup) {
    return h('div', Object.assign({ class: 'vcard' }, c.anchor ? { id: c.anchor } : {}),
      h('div', {}, h('span', { class: 'hl' }, c.phrase), ' ', phraseLine(c), ' ', h('span', { class: 'tag' }, c.kind), showGroup ? h('span', { class: 'muted' }, ' ' + c.groupTitle) : null),
      meaningBlock(c, false, false),
      c.logic ? h('div', { class: 'muted', html: c.logic }) : null,
      trickLine(c),
      h('button', {
        class: 'btn small ghost', style: 'margin-top:6px', onclick: (e) => {
          Store.addNote({ title: c.phrase, text: `${c.meaning}\n${exOf(c).map(plainEx).join('\n')}${c.logic ? '\n' + c.logic.replace(/<\/?em>/g, '*').replace(/<[^>]+>/g, '') : ''}`, tag: 'Vocabulary', href: '#/vocab/' + (c.group || '') });
          e.target.textContent = 'Saved ✓'; e.target.disabled = true;
        }
      }, '＋ Note'));
  }

  function vocab() {
    const due = dueIds().length, fresh = freshToday(), waiting = dueAll().length, cap = Store.reviewCap(), undoBox = h('div');
    /* a long backlog: say how long it takes at this pace and offer to spread it (nothing is lost: cards keep their level; Undo restores the dates) */
    const backlog = waiting > 2 * cap ? h('div', { class: 'callout' }, h('strong', {}, `${waiting} cards are waiting.`), ` At ${cap} a day they are cleared in about ${Math.ceil(waiting / cap)} days. You can also spread them over the next days, ${cap} a day, most overdue first.`,
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => { spreadUndo = Store.spreadBacklog(cap); route(); } }, 'Spread my backlog'))) : null;
    /* shown once, right after spreading: how many moved, and Undo */
    const moved = spreadUndo; spreadUndo = null;
    const spreadNote = moved ? h('div', { class: 'callout', role: 'status' }, `${moved.length} cards moved to the coming days, ${cap} a day. `, h('button', { class: 'linkbtn', onclick: () => { Store.restoreDue(moved); route(); } }, 'Undo')) : null;
    const results = h('div');
    const search = h('input', { type: 'text', class: 'wide', placeholder: 'Search all ' + allCards.length + ' items (phrase or meaning)…', 'aria-label': 'Search vocabulary' });
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      results.replaceChildren();
      if (q.length < 2) return;
      const hits = allCards.filter((c) => (c.phrase + ' ' + c.meaning + ' ' + exOf(c).join(' ')).toLowerCase().includes(q)).slice(0, 30);
      results.append(h('div', { class: 'card' }, hits.length ? hits.map((c) => cardView(c, true)) : h('p', { class: 'muted' }, 'No matches.')));
    });
    const sections = VOCAB_SECTIONS.map((sec) => {
      const list = C1.vocab.filter((g) => g.section === sec.name);
      if (!list.length) return null;
      const n = list.reduce((a, g) => a + g.cards.length, 0);
      return h('div', {}, sectionHead(sec.name, sec.blurb, h('span', { class: 'muted' }, n + ' items')),
        h('div', { class: 'grid' }, list.map((g) =>
          h('a', { class: 'card', href: '#/vocab/' + g.id },
            h('span', { class: 'tag' + (cardsSeen(g.id) === g.cards.length ? ' ok' : '') }, `${cardsSeen(g.id)}/${g.cards.length} started`),
            h('h3', { style: 'margin:.5em 0 .2em' }, g.title), h('p', { class: 'muted', style: 'margin:0' }, g.short)))));
    });
    view(back('#/toolkit', 'Study'), h('h1', {}, 'Vocabulary'),
      h('p', { class: 'lead' }, 'Phrasal verbs, collocations, idioms and topic language, grouped by the idea that connects them. Learn the idea and dozens of items become guessable.'),
      h('div', { class: 'card' }, h('h3', { style: 'margin-top:0' }, 'Daily practice'),
        h('p', {}, `${due} to review now${waiting > due ? ' (' + (waiting - due) + ' more are waiting)' : ''} · ${fresh} new available today · ${allCards.length} items in total`),
        h('div', { class: 'row' }, link('#/review', due ? `Review ${due} now` : 'Start review', 'btn'), link('#/vgames', 'Vocabulary games', 'btn ghost'), link('#/vquiz', 'Mixed quiz', 'btn ghost'), accTag('v-cards')),
        capChips(() => route()), backlog, spreadNote),
      search, results, ...sections);
  }

  /* what completes a vocabulary lesson, said plainly: studying 70% of the cards with the flashcards; the quiz is extra practice */
  function vocabRule(g) {
    const need = cardsNeeded(g.id), seen = cardsSeen(g.id), done = seen >= need;
    return h('div', { class: 'callout' + (done ? '' : ' warn') }, h('strong', {}, done ? 'This step is complete.' : 'To complete this step'),
      h('p', { style: 'margin:.3em 0' }, done ? `You have studied ${seen} of the ${g.cards.length} cards.` : `Study at least ${need} of the ${g.cards.length} cards with the flashcards (${seen} so far). Rating a card, pressing "Next card without rating", or answering it in the quick quiz counts as studying it.`),
      bar(Math.min(1, seen / need), done ? 'ok' : ''));
  }
  function vocabGroup(id, _x, query) {
    const g = C1.vocab.find((x) => x.id === id);
    if (!g) return notFound();
    const i = C1.vocab.indexOf(g), pv = C1.vocab[i - 1], nx = C1.vocab[i + 1];
    const uf = unitFooter('vocab', id);
    view(unitBack() || back('#/vocab', 'Vocabulary'), partOf('vocab', id), h('div', {}, h('span', { class: 'tag' }, g.section || 'Vocabulary')), h('h1', {}, g.title),
      h('div', { class: 'callout' }, h('strong', {}, 'The idea'), h('div', { html: g.idea })),
      unitCtx ? vocabRule(g) : null,
      h('div', { class: 'row' }, link('#/review/' + g.id + uq(), 'Study with flashcards', 'btn'), link('#/vquiz/' + g.id + uq(), 'Quick quiz', 'btn ghost')),
      h('p', {}, multiToggle(() => route())),
      h('div', { class: 'card' }, g.cards.map((c, n) => cardView(Object.assign({ groupTitle: g.title, anchor: 'card-' + n }, c)))),
      uf || h('div', { class: 'pager' }, pv ? link('#/vocab/' + pv.id, '← ' + pv.title, 'btn ghost small') : h('span'), nx ? link('#/vocab/' + nx.id, nx.title + ' →', 'btn ghost small') : h('span')));
    /* ?card=N (the shiny word, a search result): scroll to that card and mark it */
    const hit = /^\d+$/.test(new URLSearchParams(query || '').get('card') || '') && document.getElementById('card-' + new URLSearchParams(query).get('card'));
    if (hit) { hit.classList.add('vcard-hit'); setTimeout(() => hit.scrollIntoView({ block: 'center' }), 50); }
  }

  function vocabQuiz(group) {
    const pool = group ? allCards.filter((c) => c.group === group) : allCards;
    /* in a group quiz the cards you have not studied yet come first: answering a card counts as studying it */
    const items = (group ? shuffle(pool.filter((c) => !Store.isSeen(c.id))).concat(shuffle(pool.filter((c) => Store.isSeen(c.id)))).slice(0, 8) : sample(pool, 12)).map(vocabItem);
    const g = group && C1.vocab.find((x) => x.id === group);
    const home = g ? '#/vocab/' + g.id + uq() : '#/vocab';
    view(back(home, g ? g.title : 'Vocabulary'), h('h1', {}, g ? g.title + ': quiz' : 'Mixed vocabulary quiz'),
      h('p', { class: 'muted' }, 'Choose the expression that fits the gap and the meaning shown in grey.'),
      quiz(items, { source: { topic: 'v-quiz', label: g ? g.title + ' quiz' : 'Vocabulary quiz', href: '#/vquiz' + (group ? '/' + group : '') }, onRetry: () => vocabQuiz(group), onScore: (c, t, res) => { Store.record('v-quiz', c, t); (res || []).forEach((r) => { const u = r.item && r.item.uid; if (/^v:/.test(u || '')) Store.markSeen(u.slice(2)); }); } }));
  }

  const CARD_STYLE = 'c1path.cardstyle', CARD_STYLES = [['mix', 'in a mix of ways'], ['meaning', 'meaning, then the expression'], ['choose', 'by choosing'], ['type', 'by typing']];
  const cardStyle = () => { try { const m = localStorage.getItem(CARD_STYLE); return CARD_STYLES.some((x) => x[0] === m) ? m : 'mix'; } catch (e) { return 'mix'; } };
  function review(group, mode) {
    const dueNow = (group ? dueAll().filter((id) => cardById[id].group === group) : dueAll()).slice(0, Store.reviewCap());
    let queue = shuffle(dueNow).concat(newIds(group).slice(0, Math.max(0, Math.min(group ? 12 : NEW_PER_DAY - Store.newTodayCount(), Store.reviewCap() - dueNow.length))));
    if (group && !queue.length) queue = shuffle(allCards.filter((c) => c.group === group).map((c) => c.id)).slice(0, 10);
    if (mode === 'new') queue = newIds().filter((x) => !Store.isSeen(x)).slice(0, 5); /* only cards you have never seen: these are the ones that count as new */
    const total = queue.length, sessionIds = queue.slice(); /* the cards of this session, for a game with just these */
    let reviewed = 0;
    const onKey = (e) => {
      if (e.target.matches('input,textarea,select') || e.ctrlKey || e.metaKey) return;
      const rev = box.querySelector('[data-act=reveal]');
      if (rev && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); rev.click(); return; }
      if (/^[1-4]$/.test(e.key)) box.querySelector(`[data-rate="${+e.key - 1}"]`)?.click();
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'n') box.querySelector('[data-skip]')?.click();
    };
    document.addEventListener('keydown', onKey);
    App.cleanup.push(() => document.removeEventListener('keydown', onKey));
    const box = h('div');
    const gBack = group ? '#/vocab/' + group + uq() : '#/vocab';
    const styleSel = h('select', { 'aria-label': 'How the cards are asked', onchange: (e) => { try { localStorage.setItem(CARD_STYLE, e.target.value); } catch (x) { /* optional */ } if (queue.length) next(); } },
      CARD_STYLES.map(([v, label]) => h('option', Object.assign({ value: v }, cardStyle() === v ? { selected: true } : {}), label)));
    view(unitBack() || back(gBack, group ? 'Back to the group' : 'Vocabulary'), h('h1', {}, 'Review'), h('label', { class: 'muted' }, 'Ask me ', styleSel), box);

    function next() {
      box.replaceChildren();
      if (!queue.length) {
        box.append(h('div', { class: 'card rel' }, total ? Engine.stamp('Done') : null, h('h2', { style: 'margin-top:0' }, total ? 'Session complete' : 'Nothing due right now'),
          h('p', {}, total ? `You reviewed ${reviewed} card${reviewed === 1 ? '' : 's'}. Cards come back when they are due.` : 'Come back tomorrow, or open a group and study it ahead.'),
          group ? h('p', { class: 'muted' }, cardsSeen(group) >= cardsNeeded(group) ? 'This vocabulary step is complete: you have studied ' + cardsSeen(group) + ' cards.' : 'To complete this vocabulary step, study ' + (cardsNeeded(group) - cardsSeen(group)) + ' more card' + (cardsNeeded(group) - cardsSeen(group) === 1 ? '' : 's') + ' (' + cardsSeen(group) + ' of ' + cardsNeeded(group) + ' needed so far).') : null,
          (() => { const more = (group ? dueAll().filter((id) => cardById[id].group === group) : dueAll()).length; return more ? h('p', { class: 'muted' }, `${more} more card${more === 1 ? ' is' : 's are'} waiting. There is no hurry: you can stop here.`) : null; })(),
          h('div', { class: 'row' }, (group ? dueAll().filter((id) => cardById[id].group === group) : dueAll()).length ? h('button', { class: 'btn', onclick: () => review(group, mode) }, 'Another round') : null,
            link(sessionIds.length >= 4 ? '#/vgames/mix/last' : '#/vgames', sessionIds.length >= 4 ? 'Play a game with these cards' : 'Play a vocabulary game', 'btn ghost'), link(unitCtx ? '#/course/' + unitCtx : gBack, unitCtx ? 'Back to the unit' : 'Back', 'btn ghost'))));
        return;
      }
      const id = queue[0], c = cardById[id];
      box.append(h('p', { class: 'muted' }, `${queue.length} left · ${c.groupTitle}`));
      /* the same card is asked in different ways, so the review does not become a routine (the learner can fix one way) */
      const how = cardStyle() === 'mix' ? ['meaning', 'meaning', 'choose', 'type'][Math.floor(Math.random() * 4)] : cardStyle();
      const eg = exOf(c)[Math.floor(Math.random() * exOf(c).length)];
      const revealBtn = h('div', {}, h('button', { class: 'btn' + (how === 'choose' || how === 'type' ? ' ghost' : ''), 'data-act': 'reveal', onclick: () => reveal() }, 'Show answer'), h('span', { class: 'muted', style: 'margin-left:10px' }, 'Space reveals · 1–4 rates (optional)'));
      const norm = (s) => s.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/\b(sb|sth|somebody|something|someone|one's|your)\b/g, ' ').replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
      const front = h('div', { class: 'card flash' });
      {
        front.append(h('div', { class: 'muted' }, how === 'type' ? 'Type the expression that fits the meaning and the gap.' : how === 'choose' ? 'Choose the expression that fits the meaning and the gap.' : 'Which expression fits? Try to remember it before you look.'),
          h('div', { class: 'big' }, c.meaning), h('div', { class: 'eg', html: eg.replace(/\[\[(.+?)\]\]/g, '<span class="blank"></span>') }));
        if (how === 'choose') {
          front.append(h('div', { class: 'row vopts' }, vocabItem(c).options.map((o) => h('button', { class: 'btn ghost', type: 'button', onclick: () => reveal(o === c.phrase ? 'Correct.' : 'Not this one: the answer is below.') }, o))));
        } else if (how === 'type') {
          const inp = h('input', { type: 'text', class: 'wide', placeholder: 'Type it here…', 'aria-label': 'Your answer', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
          const check = () => { const t = norm(inp.value); if (t) reveal(c.phrase.split('/').some((p) => norm(p) === t) ? 'Correct.' : 'Not exactly: compare with the answer below. You wrote "' + inp.value.trim() + '".'); };
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
          front.append(h('div', { class: 'row' }, inp, h('button', { class: 'btn', type: 'button', onclick: check }, 'Check')));
        }
        front.append(revealBtn);
      }
      box.append(front);

      function reveal(note) {
        front.replaceChildren(
          note ? h('p', { class: 'fb' + (note === 'Correct.' ? ' good' : ''), role: 'status' }, note) : '',
          h('div', { class: 'big hl' }, c.phrase, ' ', phraseLine(c)), meaningBlock(c, false, true),
          c.logic ? h('div', { class: 'callout', html: c.logic }) : '', trickLine(c) || '',
          h('p', { class: 'ratehead' }, h('strong', {}, 'How well did you remember it?'), ' Rate it honestly, without thinking about the schedule: the site uses your answer to decide when to show it again.'),
          h('div', { class: 'rate' }, [['Again', 0, 'I forgot it'], ['Hard', 1, 'I got it, with effort'], ['Good', 2, 'I remembered it'], ['Easy', 3, 'No effort at all']].map(([label, r, what]) =>
            h('button', { class: 'btn', 'data-rate': r, onclick: () => rateIt(r) }, label, h('small', { class: 'what' }, what)))),
          h('p', { class: 'skiprow' }, h('button', { class: 'btn small ghost', type: 'button', 'data-skip': '1', onclick: skipIt }, 'Next card without rating'), h('span', { class: 'muted' }, ' Rating is optional: the card keeps its schedule and comes back later. Key: N or →')));
      }
      /* rating is optional: move on and leave the card exactly as it was */
      function skipIt() { Store.markSeen(id); queue.shift(); next(); }
      function rateIt(r) {
        Store.rate(id, r);
        Store.record('v-cards', r >= 2 ? 1 : 0, 1);
        queue.shift();
        if (r === 0) queue.splice(Math.min(3, queue.length), 0, id); else reviewed++;
        next();
      }
    }
    next();
  }

  /* ---------- practice (Use of English and Reading) ---------- */
  function practiceList() {
    view(back('#/toolkit', 'Study'), h('h1', {}, 'Practice'),
      h('p', { class: 'lead' }, 'Exam-style tasks with a strategy for each. Read the strategy first: every task tests one specific skill. Your best score on each set is remembered.'),
      ...PRACTICE_SECTIONS.map((sec) => {
        const list = sec.ids.map((id) => C1.practice.find((p) => p.id === id)).filter(Boolean);
        if (!list.length) return null;
        return h('div', {}, sectionHead(sec.name, sec.blurb),
          h('div', { class: 'grid' }, list.map((p) =>
            h('a', { class: 'card', href: '#/practice/' + p.id },
              h('span', { class: 'tag' + (setsDone(p) === p.sets.length ? ' ok' : '') }, `${setsDone(p)}/${p.sets.length} sets done`), accTag('u-' + p.id),
              h('h3', { style: 'margin:.5em 0 .2em' }, p.title), h('p', { class: 'muted', style: 'margin:0' }, p.short)))));
      }));
  }

  function practiceType(id, setIdx) {
    const p = C1.practice.find((x) => x.id === id);
    if (!p) return notFound();
    if (setIdx == null) {
      view(back('#/practice', 'Practice'), h('h1', {}, p.title), h('p', { class: 'muted' }, p.exam),
        h('div', { class: 'callout' }, h('strong', {}, 'Strategy'), h('div', { html: p.strategy })),
        App.picaTip ? App.picaTip(id) : null,
        App.taskTricks ? App.taskTricks(id) : null,
        (() => {
          /* the sets suggested from your progress in this exam part */
          const rec = App.recommendedSets ? App.recommendedSets(id) : [];
          return rec.length ? h('div', {}, sectionHead('Recommended for you', 'Chosen from your scores in this part'),
            h('div', { class: 'grid' }, rec.map(({ i, why }) => h('a', { class: 'card rec', href: `#/practice/${id}/${i}` },
              h('div', {}, h('span', { class: 'tag ok' }, why), ' ', App.levelChip ? App.levelChip(App.setLevel(id, i)) : null, scoreChip(setKey(id, i))),
              h('h3', { style: 'margin:.4em 0 .2em' }, p.sets[i].title), h('p', { class: 'muted', style: 'margin:0' }, p.sets[i].note || ''))))) : null;
        })(),
        sectionHead('All sets', `${setsDone(p)} of ${p.sets.length} completed`),
        h('p', { class: 'muted' }, 'Sets are listed from easier to harder. The difficulty is an expert estimate of how hard the questions are.'),
        h('div', { class: 'grid' }, (App.setOrder ? App.setOrder(id) : p.sets.map((_, i) => i)).map((i) => { const s = p.sets[i];
          return h('a', { class: 'card', href: `#/practice/${id}/${i}` }, h('div', {}, App.levelChip ? App.levelChip(App.setLevel(id, i)) : null, scoreChip(setKey(id, i)) || h('span', { class: 'chip' }, 'new')),
            h('h3', { style: 'margin:.4em 0 .2em' }, s.title), h('p', { class: 'muted', style: 'margin:0' }, s.note || '')); })));
      return;
    }
    const s = p.sets[setIdx];
    if (!s) return notFound();
    const uf = unitFooter('practice', id, setIdx);
    const ord = App.setOrder ? App.setOrder(id) : p.sets.map((_, i) => i), pos = ord.indexOf(setIdx), prevSet = pos > 0 ? ord[pos - 1] : null, nextSet = pos >= 0 && pos + 1 < ord.length ? ord[pos + 1] : null;
    view(unitBack() || back('#/practice/' + id, p.title), partOf('practice', id, setIdx), h('h1', {}, s.title), h('p', { class: 'muted' }, p.instruction),
      quiz(s.items, { source: { topic: 'u-' + id, label: p.title + ' · ' + s.title, href: `#/practice/${id}/${setIdx}` }, onRetry: () => practiceType(id, setIdx), onScore: (c, t) => { Store.record('u-' + id, c, t); Store.setScore(setKey(id, setIdx), c, t); } }),
      uf || h('div', { class: 'pager' },
        prevSet != null ? link(`#/practice/${id}/${prevSet}`, '← Easier set', 'btn ghost small') : h('span'),
        nextSet != null ? link(`#/practice/${id}/${nextSet}`, 'Next set, a bit harder →', 'btn ghost small') : link('#/practice', 'All practice', 'btn ghost small')));
  }

  /* ---------- course: study by theme ---------- */
  /* the course as a winding trail: one card per unit, Pica on the unit you are up to; the same units as the list below it */
  const mapMode = () => { try { return localStorage.getItem('c1path.coursemap') === 'list' ? 'list' : 'map'; } catch (e) { return 'map'; } };
  function coursemap(nc) {
    const per = matchMedia('(max-width: 520px)').matches ? 1 : matchMedia('(max-width: 860px)').matches ? 2 : 4, rows = [];
    C1.course.forEach((u, n) => { const r = Math.floor(n / per); (rows[r] = rows[r] || []).push([u, n]); });
    return h('ol', { class: 'coursemap', 'aria-label': 'Course map' }, rows.map((row, ri) => h('li', { class: 'cm-rowitem' }, h('ol', { class: 'cm-row' + (ri % 2 ? ' rev' : '') }, row.map(([u, n]) => {
      const t = unitSteps(u).length, d = unitDone(u), cur = nc && nc.u === u, st = d === t ? 'done' : cur ? 'cur' : d ? 'part' : 'todo';
      const label = `Unit ${n + 1}, ${u.title}: ${st === 'done' ? 'complete' : cur ? 'up next, ' + d + ' of ' + t + ' steps' : d ? d + ' of ' + t + ' steps' : t + ' steps'}`;
      return h('li', { class: 'cm-cell' }, cur && window.PicaSVG ? h('span', { class: 'cm-pica', 'aria-hidden': 'true', html: window.PicaSVG('happy') }) : null,
        h('a', { class: 'cm-node ' + st, href: '#/course/' + u.id, 'aria-label': label },
          h('span', { class: 'cm-n' }, st === 'done' ? '✓' : String(n + 1)), h('span', { class: 'cm-title' }, u.title),
          h('span', { class: 'cm-meta' }, cur ? h('span', { class: 'cm-here' }, 'You are here') : st === 'done' ? 'Complete' : st === 'part' ? `${d}/${t}` : u.level)));
    })))));
  }
  function courseList() {
    const nc = nextCourseStep();
    const mode = mapMode();
    const viewToggle = h('div', { class: 'row', role: 'group', 'aria-label': 'Course view' }, h('span', { class: 'muted' }, 'View:'),
      ['map', 'list'].map((m) => h('button', { class: 'btn small' + (mode === m ? '' : ' ghost'), 'aria-pressed': String(mode === m), onclick: () => { try { localStorage.setItem('c1path.coursemap', m); } catch (e) { /* optional */ } route(); } }, m === 'map' ? 'Map' : 'List')));
    view(h('h1', {}, 'Course', Doodle('course')),
      h('p', { class: 'lead' }, 'Study by theme. Each unit combines vocabulary, grammar and exam practice around one topic and ends with a mixed review, so you revise a little of everything as you go.'),
      nc ? cardBlock(null, h('div', { class: 'pathrow' },
        h('div', {}, h('strong', {}, 'Continue: ' + nc.u.title), h('div', { class: 'muted' }, `Step ${nc.i + 1} of ${nc.total} · ${nc.info.kind.toLowerCase()} · ${nc.info.label}`)),
        link(nc.info.href, 'Continue', 'btn small'))) : null,
      cardBlock(null, h('div', { class: 'pathrow' },
        h('div', {}, h('strong', {}, 'Mixed review'), h('div', { class: 'muted' }, 'Eleven questions from across the whole course: grammar, vocabulary and rewriting.')),
        link('#/course/mix', 'Start', 'btn small ghost'))),
      viewToggle,
      ...(mode === 'map' ? [coursemap(nc)] : (() => {
        /* a table of contents: one ruled list per level, a status on the right of each row */
        const groups = [];
        C1.course.forEach((u, n) => { let g = groups[groups.length - 1]; if (!g || g.level !== u.level) groups.push(g = { level: u.level, rows: [] }); g.rows.push([u, n]); });
        return groups.map((g) => h('section', { class: 'toc-group' },
          h('h2', { class: 'toc-h' }, g.level, h('span', { class: 'muted' }, ` ${g.rows.length} units`)),
          h('ol', { class: 'toclist' }, g.rows.map(([u, n]) => {
            const t = unitSteps(u).length, d = unitDone(u), cur = nc && nc.u === u;
            const status = d === t ? 'Complete' : d ? `${d} of ${t} steps` : `${t} steps`;
            return h('li', {}, h('a', { href: '#/course/' + u.id, class: d === t ? 'done' : cur ? 'cur' : '' },
              h('span', { class: 'tn' }, String(n + 1).padStart(2, '0')),
              h('span', { class: 'tt' }, h('strong', {}, u.title), h('span', { class: 'muted' }, u.goals[0])),
              h('span', { class: 'ts' + (d === t ? ' ok' : '') }, cur ? 'Up next' : status, d && d < t ? bar(d / t) : null)));
          }))));
      })()));
  }

  function unitPage(id) {
    const u = unitById(id);
    if (!u) return notFound();
    const infos = unitSteps(u), done = infos.filter((x) => x.done).length, n = C1.course.indexOf(u);
    const open = infos.findIndex((x) => !x.done);
    view(back('#/course', 'Course'), h('div', {}, h('span', { class: 'tag' }, 'Unit ' + (n + 1)), h('span', { class: 'tag' }, u.level)),
      h('h1', {}, u.title), h('p', { class: 'lead' }, u.intro),
      h('div', { class: 'callout' }, h('strong', {}, 'By the end you can'), h('ul', {}, u.goals.map((g) => h('li', {}, g)))),
      cardBlock(null, h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:8px' }, h('strong', {}, `${done} of ${infos.length} steps`),
        open >= 0 ? link(infos[open].href, done ? 'Continue' : 'Start unit', 'btn small') : h('span', { class: 'tag ok' }, 'Unit complete')), bar(done / infos.length)),
      h('ol', { class: 'steps' }, infos.map((x, i) => h('li', { class: 'step' + (x.done ? ' done' : '') },
        h('span', { class: 'dot' }, x.done ? '✓' : String(i + 1)),
        h('a', { href: x.href }, h('strong', {}, x.label), x.sub ? h('div', { class: 'muted' }, x.sub) : null),
        h('span', { class: 'chip' }, icon(x.kind), x.kind)))));
  }

  function unitReview(id) {
    const u = unitById(id);
    if (!u) return notFound();
    const lessons = u.steps.filter((s) => s.t === 'grammar').map((s) => s.id);
    const groups = u.steps.filter((s) => s.t === 'vocab').map((s) => s.id);
    const sets = u.steps.filter((s) => s.t === 'practice').map((s) => C1.practice.find((p) => p.id === s.id).sets[s.set]);
    const kw = kwtPool(sets);
    const kwAll = kwtPool(C1.practice.filter((p) => p.id === 'kwt').flatMap((p) => p.sets));
    const items = grammarItems(lessons, 2).concat(sample(allCards.filter((c) => groups.includes(c.group)), 6).map(vocabItem), sample(kw.length >= 3 ? kw : kwAll, 3));
    view(back('#/course/' + u.id, u.title), h('h1', {}, u.title + ': review'),
      h('p', { class: 'muted' }, 'A mix of questions from the lessons, vocabulary and practice in this unit. Finishing it completes the unit.'),
      quiz(items, { source: { topic: 'unit-review', label: u.title + ' review', href: '#/course/' + u.id + '/review' }, onRetry: () => unitReview(id), onScore: (c, t) => { Store.record('unit-review', c, t); Store.setScore('unit:' + u.id, c, t); } }));
  }

  function dailyMix() {
    const read = grammar.filter((g) => Store.state.lessons[g.id]);
    const gi = sample(read.length >= 3 ? read : grammar, 4).flatMap((g) => sample(g.quiz, 1));
    const started = allCards.filter((c) => Store.card(c.id));
    const vi = sample(started.length >= 8 ? started : allCards, 4).map(vocabItem);
    const kwAll = kwtPool(C1.practice.filter((p) => p.id === 'kwt').flatMap((p) => p.sets));
    view(back('#/course', 'Course'), h('h1', {}, 'Mixed review'),
      h('p', { class: 'muted' }, 'Eleven questions: grammar, vocabulary and rewriting. It draws on the lessons you have read and the cards you have started when possible.'),
      quiz(gi.concat(vi, sample(kwAll, 3)), { source: { topic: 'mix', label: 'Mixed review', href: '#/course/mix' }, onRetry: dailyMix, onScore: (c, t) => Store.record('mix', c, t) }));
  }

  /* ---------- toolkit: study one area of language ---------- */
  function toolkit() {
    const gRead = grammar.filter((x) => Store.state.lessons[x.id]).length;
    const seen = allCards.filter((c) => Store.card(c.id)).length;
    const pDone = practiceTypes.reduce((a, p) => a + setsDone(p), 0), pTot = practiceTypes.reduce((a, p) => a + p.sets.length, 0);
    const sk = App.skillStats ? App.skillStats() : { l: [0, 0], s: [0, 0], w: [0, 0] };
    const tile = (href, title, desc, stat, ic) => h('a', { class: 'card', href }, h('h3', { style: 'margin:0 0 .2em' }, ic ? icon(ic) : null, title), h('p', { class: 'muted', style: 'margin:0 0 8px' }, desc), h('span', { class: 'tag' }, stat));
    const results = h('div');
    const search = h('input', { type: 'search', class: 'wide', placeholder: 'Search lessons, vocabulary and course units…', 'aria-label': 'Search Study' });
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      results.replaceChildren();
      if (q.length < 2) return;
      const has = (...t) => t.join(' ').toLowerCase().includes(q);
      const hits = []
        .concat(grammar.filter((g) => has(g.title, g.tagline, g.category, g.idea, g.parts.map((p) => p.h + ' ' + p.body).join(' '))).map((g) => ['Grammar', g.title, g.tagline, '#/grammar/' + g.id]))
        .concat(C1.course.filter((u) => has(u.title, u.intro)).map((u) => ['Course', u.title, u.intro.slice(0, 90) + '…', '#/course/' + u.id]))
        .concat(C1.vocab.filter((g) => has(g.title, g.short)).map((g) => ['Vocabulary group', g.title, g.short, '#/vocab/' + g.id]))
        .concat(allCards.filter((c) => has(c.phrase, c.meaning)).slice(0, 15).map((c) => ['Vocabulary', c.phrase, c.meaning, '#/vocab/' + c.group + '?card=' + c.id.slice(c.group.length + 1)]));
      results.append(h('div', { class: 'card' }, hits.length ? hits.slice(0, 25).map(([kind, t, d, href]) => h('div', { class: 'pathrow' }, h('div', {}, h('span', { class: 'tag' }, kind), h('strong', {}, t), h('div', { class: 'muted' }, d)), link(href, 'Open', 'btn small ghost'))) : h('p', { class: 'muted' }, 'No matches.')));
    });
    view(h('h1', {}, 'Study', Doodle('study')),
      search, results,
      h('p', { class: 'lead' }, 'Pick what you want to work on, in any order. The ', link('#/course', 'Course'), ' uses the same material in a fixed sequence.'),
      sectionHead('Language', 'Understand how English works.'),
      h('div', { class: 'grid' },
        tile('#/grammar', 'Grammar', `${grammar.length} lessons in four themes, each explaining why the structure exists.`, `${gRead}/${grammar.length} read`, 'grammar'),
        tile('#/vocab', 'Vocabulary', 'Phrasal verbs, collocations, idioms and topic language, with flashcards and quizzes.', `${seen}/${allCards.length} started`, 'vocab')),
      sectionHead('Practise by skill', 'Untimed exercises for each part of the exam. For timed full papers, use the Exams tab.'),
      h('div', { class: 'grid' },
        tile('#/practice', 'Use of English and Reading', 'Exam-style tasks with a strategy for each type.', `${pDone}/${pTot} sets done`, 'practice'),
        tile('#/skills/listening', 'Listening', 'Recorded dialogues with exam-style questions, plus dictation.', `${sk.l[0]}/${sk.l[1]} done`, 'listening'),
        tile('#/skills/speaking', 'Speaking', 'Parts 1 to 4 with prompts, a timer, a recorder and a self-assessment.', `${sk.s[0]}/${sk.s[1]} sets done`, 'speaking'),
        tile('#/skills/writing', 'Writing', 'Exam-style tasks with a word count, text analysis and model answers.', `${sk.w[0]}/${sk.w[1]} tasks done`, 'writing')),
      sectionHead('Tools', 'Quick ways to practise and get unstuck.'),
      h('div', { class: 'grid' },
        tile('#/review', 'Flashcards', 'Review the vocabulary cards that are due today.', `${dueIds().length} due`),
        tile('#/vquiz', 'Vocabulary quiz', 'A quick quiz on the words you have started.', 'quiz'),
        tile('#/ask', 'Ask the tutor', 'A small chat for your doubts, always one tap away at the bottom right. It only talks about English.', 'AI, needs your key'),
        tile('#/tricks', 'Tricks', 'Short strategies for the tasks students find hardest.', 'tips'),
        tile('#/saythis', 'Say this, not that', 'What learners say, and what a UK English speaker says instead.', ((C1.saythis || []).reduce((n, g) => n + g.items.length, 0)) + ' pairs'),
        tile('#/generate', 'Generate with AI', 'Make extra practice on any topic with your own AI key.', 'optional'),
        tile('#/placement', 'Placement test', 'Short, adaptive or complete: B1 to C1, to find where to start.', Store.state.placement ? 'taken' : 'not taken'),
        tile('#/exams', 'The exams explained', 'What each paper tests and how it is marked.', 'guide')),
      App.limitsNote ? App.limitsNote() : null);
  }

  /* ---------- full tests: hub and guided papers ---------- */
  const pickFresh = (list, isDone, n) => {
    const fresh = shuffle(list.filter((x) => !isDone(x))), rest = shuffle(list.filter(isDone));
    return fresh.concat(rest).slice(0, n);
  };
  function guidedPaper(title, lead, minutes, steps, note) {
    view(back('#/mock', 'Exams'), h('h1', {}, title), h('p', { class: 'lead' }, lead),
      App.timer ? App.timer(minutes * 60, `Suggested time: ${minutes} minutes`) : null,
      h('div', { class: 'steps' }, steps.map((st, i) => h('div', { class: 'step' + (st.done ? ' done' : '') },
        h('span', { class: 'dot' }, i + 1),
        h('div', {}, h('strong', {}, st.label), st.sub ? h('div', { class: 'muted' }, st.sub) : null),
        link(st.href, st.done ? 'Again' : 'Open', 'btn small ghost')))),
      note ? h('div', { class: 'callout' }, note) : null,
      h('p', { class: 'muted' }, 'Start the timer, open each task in order, and come back here for the next one. Sets you have not done yet are chosen first; press the link below for a new selection.'),
      h('a', { class: 'btn ghost small', href: location.hash, onclick: (e) => { e.preventDefault(); route(); } }, 'New selection'));
  }
  function mockListening() {
    const L = C1.listening || [];
    const sets = pickFresh(L, (x) => !!Store.score('listen:' + x.id), 4);
    guidedPaper('Full test: Listening', 'Four recordings, like the four parts of the exam paper. Listen once if you can, as in the exam; the audio plays through your browser, so use the play button once per recording.', 40,
      sets.map((x, i) => ({ label: `Part ${i + 1}: ${x.title}`, sub: x.format, href: '#/skills/listening/' + x.id, done: !!Store.score('listen:' + x.id) })),
      'Answer all the questions of one recording, then check. The real paper has four parts and about 40 minutes; here every set has its own questions and explanations.');
  }
  function mockWriting() {
    const W = (C1.writing || {}).tasks || [];
    const isDone = (x) => !!(Store.skill('writing:' + x.id) || {}).done;
    const essay = pickFresh(W.filter((x) => x.genre === 'essay'), isDone, 1)[0];
    const other = pickFresh(W.filter((x) => x.genre !== 'essay'), isDone, 1)[0];
    const row = (x, label) => x && ({ label: `${label}: ${x.title}`, sub: `${x.genre[0].toUpperCase() + x.genre.slice(1)} · ${x.min}–${x.max} words`, href: '#/skills/writing/' + x.id, done: isDone(x) });
    guidedPaper('Full test: Writing', 'Two tasks in 90 minutes, as in the exam: Part 1 is always an essay, Part 2 is a different text type. Plan for about five minutes, write, and keep five minutes to check.', 90,
      [row(essay, 'Part 1 (essay)'), row(other, 'Part 2')].filter(Boolean),
      'Writing cannot be marked automatically. After each task use the analyser, compare with the model, and assess yourself against the four criteria.');
  }
  function mockSpeaking() {
    const S = (C1.speaking || {}).sets || [];
    const set = pickFresh(S, (x) => !!(Store.skill('speaking:' + x.id) || {}).done, 1)[0];
    guidedPaper('Full test: Speaking', 'The real test lasts about 15 minutes with a partner and two examiners. Practise with a friend if you can; alone, record yourself and listen back.', 15,
      set ? [{ label: `All four parts: ${set.title}`, sub: 'Parts 1 to 4 with timer and recorder', href: '#/skills/speaking/' + set.id, done: !!(Store.skill('speaking:' + set.id) || {}).done }] : [],
      'Speak aloud, in full sentences, and do not stop to correct yourself. Review the recording afterwards.');
  }
  function mockHub() {
    const card = (href, title, desc, tag, ic) => h('a', { class: 'card', href }, h('span', { class: 'tag' }, tag), h('h3', { style: 'margin:.4em 0 .2em' }, icon(ic), title), h('p', { class: 'muted', style: 'margin:0' }, desc));
    view(h('h1', {}, 'Exams', Doodle('exams')),
      h('p', { class: 'lead' }, 'Practise a whole exam paper under time pressure instead of one task at a time. Each test picks material you have not done yet.'),
      h('div', { class: 'grid' },
        card('#/mock/reading', 'Reading and Use of English', 'All eight parts on one page, scored by part.', '90 min', 'practice'),
        card('#/mock/listening', 'Listening', 'Four recordings in a row with their questions.', '40 min', 'listening'),
        card('#/mock/writing', 'Writing', 'An essay and a second text type.', '90 min', 'writing'),
        card('#/certacles', 'CertAcles-style paper', 'The four components in a typical university order, with approximate times.', 'Guide', 'review'),
        card('#/mock/speaking', 'Speaking', 'One full set: interview, long turn, discussion.', '15 min', 'speaking')),
      App.planBanner ? App.planBanner() : null,
      App.historyCard ? App.historyCard() : null,
      h('div', { class: 'callout' }, 'These tests train timing and stamina. They give no official mark. For a realistic check, do a full paper from a past-paper book too.'),
      h('div', { class: 'row' }, link('#/plan', 'Exam date and study plan', 'btn ghost'), link('#/exams', 'The exams explained', 'btn ghost')));
  }
  const mockRoute = (b) => (b === 'reading' ? mockTest() : b === 'listening' ? mockListening() : b === 'writing' ? mockWriting() : b === 'speaking' ? mockSpeaking() : mockHub());

  /* ---------- full test: Reading and Use of English ---------- */
  const MOCK_PARTS = [
    ['mcq', 'Part 1', 'Multiple-choice cloze'], ['cloze', 'Part 2', 'Open cloze'], ['wf', 'Part 3', 'Word formation'],
    ['kwt', 'Part 4', 'Key word transformation'], ['reading', 'Part 5', 'Multiple-choice reading'], ['cross', 'Part 6', 'Cross-text multiple matching'],
    ['gapped', 'Part 7', 'Gapped text'], ['matching', 'Part 8', 'Multiple matching']
  ];
  function mockTest() {
    const PARTS = MOCK_PARTS.filter(([id]) => C1.practice.some((p) => p.id === id));
    const picks = PARTS.map(([id]) => {
      const p = C1.practice.find((x) => x.id === id);
      const fresh = p.sets.map((_, i) => i).filter((i) => !Store.score(setKey(id, i)));
      const pool = fresh.length ? fresh : p.sets.map((_, i) => i);
      return { p, i: pool[Math.floor(Math.random() * pool.length)] };
    });
    const results = {};
    const summary = h('div', { class: 'card', style: 'display:none' });
    const sections = PARTS.map(([id, part, name], k) => {
      const { p, i } = picks[k], set = p.sets[i];
      return h('section', {}, h('h2', {}, `${part} · ${name}`), h('p', { class: 'muted' }, p.instruction),
        quiz(set.items, {
          source: { topic: 'u-' + id, label: 'Full test · ' + p.title + ' · ' + set.title, href: `#/practice/${id}/${i}` },
          onRetry: mockTest,
          onScore: (c, t) => {
            Store.record('u-' + id, c, t); Store.setScore(setKey(id, i), c, t);
            results[id] = [c, t];
            if (Object.keys(results).length === PARTS.length) {
              const C = Object.values(results).reduce((a, r) => a + r[0], 0), T = Object.values(results).reduce((a, r) => a + r[1], 0);
              summary.style.display = '';
              Store.addMock({ ts: Date.now(), kind: 'Reading and Use of English', c: C, t: T });
              summary.replaceChildren(h('h2', { style: 'margin-top:0' }, `Full test: ${C} / ${T} (${pct(C / T)}%)`),
                PARTS.map(([pid, pt, pn]) => h('div', { class: 'trow' }, h('span', {}, `${pt} · ${pn}`), bar(results[pid][0] / results[pid][1], barCls(results[pid][0] / results[pid][1])), h('span', {}, `${results[pid][0]}/${results[pid][1]}`))),
                h('p', { class: 'muted' }, 'Start with the part that has the lowest bar. Every wrong answer is saved in your mistakes with its explanation.'),
                h('div', { class: 'row' }, h('button', { class: 'btn', onclick: mockTest }, 'Take another test'), link('#/mistakes', 'Review mistakes', 'btn ghost')));
              summary.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          }
        }));
    });
    view(back('#/mock', 'Exams'), h('h1', {}, 'Full test: Reading and Use of English'),
      h('p', { class: 'lead' }, 'One task of each kind in the order of the exam paper: Parts 1 to 8. It takes about an hour and a half. Work without looking anything up, check each part at the end of the part, and read every explanation afterwards.'),
      App.timer ? App.timer(5400, 'Suggested time: 90 minutes') : null,
      h('div', { class: 'callout' }, 'The real paper has eight parts and 90 minutes. Sets you have not done yet are chosen first.'),
      ...sections, summary);
  }

  /* ---------- welcome: short introduction, shown on the first visit ---------- */
  function welcome(step) {
    const steps = [
      {
        title: 'Welcome to C1 Path', mood: 'happy',
        say: 'Hi, I am Pica! I collect good words, and I will be your guide here. Let me show you around: it takes two minutes.',
        body: () => [
          h('p', { class: 'lead' }, 'A free place to prepare for the C1 level of English, for Cambridge C1 Advanced, Linguaskill and CertAcles.'),
          h('p', {}, 'It is made for learners who already speak English at around B1 or B2 and want to reach C1. You do not need an account, and you can study in short sessions: 15 to 20 minutes a day is enough to make steady progress.'),
          h('div', { class: 'callout' }, h('strong', {}, 'What C1 means. '), 'At C1 you can follow long and demanding texts, express yourself fluently without searching for words, and write clear, well-organised texts on complex subjects.')
        ]
      },
      {
        title: 'How you learn here', mood: 'idle',
        say: 'My secret: I never memorise a word without knowing why it fits. Do the same, and the words stay with you.',
        body: () => [
          h('p', { class: 'lead' }, 'The idea is simple: understand first, then practise, then review.'),
          h('div', { class: 'grid' },
            h('div', { class: 'card' }, h('span', { class: 'tag' }, '1 · Understand'), h('p', {}, 'Every topic starts with the reason behind the language, so a rule stops being something to memorise. Every exercise comes with an explanation of why the answer is right.')),
            h('div', { class: 'card' }, h('span', { class: 'tag' }, '2 · Practise'), h('p', {}, 'Vocabulary, grammar, exam tasks, Listening, Speaking and Writing, always in the format of the real exam.')),
            h('div', { class: 'card' }, h('span', { class: 'tag' }, '3 · Review'), h('p', {}, 'Flashcards come back just before you would forget them, and every mistake is saved with its explanation until you get it right once.'))),
          h('p', { class: 'muted' }, 'No website can give an official mark. Here you get practice, explanations and honest self-assessment tools.')
        ]
      },
      {
        title: 'Finding your way around', mood: 'idle',
        say: 'These are the places I would visit first. And I am never far: look for me in the corner of every page.',
        body: () => [
          h('div', { class: 'steps' },
            [['Home', 'Your next best step and a quick look at your progress.', '#/'],
              ['Course', `${C1.course.length} themed units in a fixed order, from B2 to C1. The easiest way to follow a plan.`, '#/course'],
              ['Study', 'All the material by area, to study anything in any order.', '#/toolkit'],
              ['Progress', 'Today\'s to-do list, your results and your settings.', '#/progress'],
              ['Notes', 'A notebook that opens from any page (button at the top, or Alt+N).', null]].map(([t, d, href], i) =>
              h('div', { class: 'step' }, h('span', { class: 'dot' }, i + 1), h('div', {}, h('strong', {}, t), h('div', { class: 'muted' }, d)), href ? link(href, 'Look', 'btn small ghost') : h('span')))),
          h('p', { class: 'muted' }, 'Your progress is saved in this browser. Sign in at the top if you want it safe and synced across devices.')
        ]
      },
      {
        title: 'Choose where to start', mood: 'happy',
        say: 'Not sure where to begin? I would take the placement test. Then we go one step at a time.',
        body: () => [
          h('p', { class: 'lead' }, 'Not sure? Take the placement test: it shows where to start. You can always change your mind later.'),
          h('div', { class: 'grid' },
            h('a', { class: 'card', href: '#/placement', onclick: () => Store.setWelcomed() }, h('span', { class: 'tag' }, 'Recommended'), h('h3', { style: 'margin:.4em 0 .2em' }, 'Take the placement test'), h('p', { class: 'muted', style: 'margin:0' }, 'From B1 to C1, in three sizes (about 8 to 25 minutes), with an explanation for every answer.')),
            h('a', { class: 'card', href: '#/course/' + C1.course[0].id, onclick: () => Store.setWelcomed() }, h('span', { class: 'tag' }, 'Guided'), h('h3', { style: 'margin:.4em 0 .2em' }, 'Start the Course'), h('p', { class: 'muted', style: 'margin:0' }, 'Begin with the first unit and follow the steps in order.')),
            h('a', { class: 'card', href: '#/toolkit', onclick: () => Store.setWelcomed() }, h('span', { class: 'tag' }, 'Free choice'), h('h3', { style: 'margin:.4em 0 .2em' }, 'Study on your own'), h('p', { class: 'muted', style: 'margin:0' }, 'Look around and pick what you need.'))),
          h('h2', {}, 'A routine that works'),
          h('p', {}, 'Ten minutes of flashcards, one grammar lesson or practice set, and one skill (a listening, a speaking set or a writing task) a few times a week. Consistency matters more than long sessions.')
        ]
      }
    ];
    const i = Math.max(0, Math.min(steps.length - 1, +step || 0));
    const s = steps[i];
    const last = i === steps.length - 1;
    view(h('p', { class: 'eyebrow' }, `Introduction · ${i + 1} of ${steps.length}`),
      h('h1', {}, s.title),
      /* Pica says it: the welcome comes from her, not from a faceless page */
      s.say ? h('div', { class: 'picasays' }, h('span', { class: 'picaface', 'aria-hidden': 'true', html: window.PicaSVG ? window.PicaSVG(s.mood) : '' }), h('p', { class: 'picasay' }, h('strong', {}, 'Pica: '), s.say)) : null,
      ...s.body(),
      h('div', { class: 'pager' },
        i > 0 ? link('#/welcome/' + (i - 1), '← Back', 'btn ghost small') : link('#/', 'Skip the introduction', 'btn ghost small'),
        last ? link('#/', 'Go to Home', 'btn ghost small') : link('#/welcome/' + (i + 1), 'Next →', 'btn')));
    if (last || i === 0) Store.setWelcomed();
  }

  /* ---------- privacy ---------- */
  function privacy() {
    const cloud = window.Cloud && Cloud.enabled;
    view(h('h1', {}, 'Privacy'),
      h('p', { class: 'lead' }, 'C1 Path is a free study tool. It has no advertising, no analytics and no tracking cookies. This page says what is stored, where, and how to delete it.'),
      h('h2', {}, 'Without an account'),
      h('p', {}, 'Your progress, notes, drafts and settings are stored only in your browser (localStorage) on this device. Nobody else receives them. Clearing your browser data erases them, so use the backup button in ', link('#/progress', 'Review'), ' if you want a copy.'),
      cloud ? h('div', {}, h('h2', {}, 'With an account'),
        h('p', {}, 'If you sign in (with Google or an email link), the site stores your email address and a copy of your progress and notes on a Supabase database, only so that your progress can sync between your devices. Signing in with Google gives the site your email address; it does not receive your Google password, contacts or other Google data.'),
        h('ul', {},
          h('li', {}, 'Each account can read and change only its own data (row-level security).'),
          h('li', {}, 'Your data is kept until you delete your account.'),
          h('li', {}, 'To delete your account and all cloud data at any time: open My account (top right) and choose "Delete my account". Copies on your own devices stay.'),
          h('li', {}, 'To get a copy of your data: use "Export backup" on the account page.'),
          h('li', {}, 'The sign-in session token is kept in your browser\'s localStorage.')),
        h('p', {}, 'Optional difficulty calibration: only if you switch it on (My account) and are signed in, the server stores, for each practice or listening set, your score on your FIRST attempt, linked to your account so one learner counts once. Nobody else can read these rows. The site only shows averages for sets with at least ten learners, and uses them to adjust the difficulty rating of each set. "Stop sharing" deletes your rows, and deleting your account deletes them too. Optional friends leaderboard: only if you join it, the server also stores a display name you choose, your questions answered this week, your streak, your level, a friend code and, if you choose one, a small profile picture. They are visible only to you and to people who add your code, or whose code you add: a friendship is mutual, so both see each other. "Leave" in Review deletes them. Deleting your account removes them too.'),
        h('p', {}, 'Supabase and, if you choose Google sign-in, Google act as service providers under their own privacy policies.')) : null,
      h('p', {}, 'Optional emails: only if you switch them on in the "Emails" card on your account page, the server keeps that choice, a secret code for the unsubscribe link and the date of the last email, linked to your account, and your email address is used to send one trick a week and, if you also choose it, one summary a month. The weekly email also shows your own last 7 days, and, if you have joined the friends ranking, the name, answers this week and streak of the friends you added: the same figures they already show you in the app. The summaries are built from the progress copy you keep in the cloud (answers, streak, topics to revisit), read by the sending job only on the day it sends and not stored anywhere else. Every email has a link to stop them, and switching it off or deleting your account removes the entry. The emails are sent from a Gmail account through a GitHub scheduled job, so those services handle the message.'),
      h('h2', {}, 'Optional AI feedback'),
      h('p', {}, 'If you add your own API key (Google Gemini, Groq or Anthropic) and ask for feedback or use the tutor, the text you choose to submit (or the question you type) is sent to that provider to produce the answer. The same goes for "Organise with AI" in your notes: it sends the text of your most recent notes (up to 80) to the provider, only when you press the button. The key stays in your browser. Free plans of some providers may use submitted text to improve their models, so do not include personal details. Without a key, nothing is sent.'),
      h('h2', {}, 'Speech and recording'),
      h('p', {}, 'If you turn on neural voices, your browser downloads a code library from jsDelivr and a voice model from Hugging Face (about 90 MB, once); those services see a normal download request. The text you listen to is spoken on your own device and is not sent anywhere. Voice recordings in Speaking practice stay in your browser. Automatic transcription uses your browser\'s own speech recognition, which in some browsers sends audio to the browser vendor\'s service; check your browser\'s privacy settings if that matters to you.'),
      h('h2', {}, 'Questions or requests'),
      h('p', {}, 'Open an issue at ', h('a', { href: 'https://github.com/AnniDin/c1-path/issues', target: '_blank', rel: 'noopener' }, 'github.com/AnniDin/c1-path/issues'), '. C1 Path is an independent project, not affiliated with Cambridge, Linguaskill or ACLES.'));
  }

  /* ---------- exams ---------- */
  function exams() {
    const E = C1.exams;
    view(back('#/mock', 'Exams'), h('h1', {}, 'The exams'), h('p', { class: 'lead', html: E.intro }),
      h('div', { class: 'callout warn', html: E.caution }),
      ...E.exams.map((ex) => h('div', {},
        h('h2', {}, ex.name), h('p', { html: ex.summary }),
        h('div', { class: 'tablewrap', tabindex: '0', role: 'region', 'aria-label': 'Table, scrolls sideways on small screens' }, h('table', {}, h('thead', {}, h('tr', {}, ex.cols.map((c) => h('th', {}, c)))),
          h('tbody', {}, ex.rows.map((r) => h('tr', {}, r.map((c) => h('td', { html: c }))))))),
        ex.notes ? h('div', { class: 'callout', html: ex.notes }) : null)),
      h('h2', {}, 'Which one should you take?'), h('div', { html: E.choose }),
      h('h2', {}, 'How this site maps to the exams'), h('div', { html: E.mapping }));
  }

  function notFound() { view(h('h1', {}, 'Not found'), link('#/', 'Back to home', 'btn')); }

  /* the number on Review: saved mistakes plus cards due. One helper, so every page agrees */
  function updateBadge() { const todo = Store.dueMistakes().length + dueIds().length, badge = document.getElementById('mbadge'); if (badge) badge.textContent = todo ? String(todo) : ''; }

  /* ---------- router ---------- */
  function route() {
    App.cleanup.splice(0).forEach((f) => f());
    Engine.Speech.stop();
    updateBadge();
    const [pathPart, query] = location.hash.replace(/^#\/?/, '').split('?');
    unitCtx = new URLSearchParams(query || '').get('u');
    if (unitCtx && !unitById(unitCtx)) unitCtx = null;
    const parts = pathPart.split('/').filter(Boolean).map(decodeURIComponent);
    const [a, b, c] = parts;
    const inLibrary = ['tricks', 'ask', 'generate', 'grammar', 'vocab', 'practice', 'vquiz', 'skills', 'toolkit'].includes(a);
    const inExams = ['mock', 'certacles', 'exams', 'plan'].includes(a);
    const inReview = ['review', 'mistakes', 'progress', 'placement'].includes(a);
    const navKey = !a ? 'home' : unitCtx && a !== 'course' ? 'course' : inExams ? 'mock' : inLibrary ? 'toolkit' : inReview ? 'progress' : a;
    document.querySelectorAll('#nav a').forEach((el) => el.classList.toggle('active', el.dataset.r === navKey));
    /* a timed paper hides the menu, the notes and the footer so nothing pulls attention away; the page keeps its own back link */
    document.body.classList.toggle('exam-focus', a === 'mock' && ['reading', 'listening', 'writing', 'speaking'].includes(b));
    if (!a && !Store.state.welcomed && !Store.totalAnswered() && !(window.Cloud && Cloud.user && Cloud.user())) { App.autoWelcome = true; location.replace('#/welcome'); return; }
    if (a === 'welcome') return welcome(b);
    if (!a) return home();
    if (a === 'course') return b === 'mix' ? dailyMix() : c === 'review' ? unitReview(b) : b ? unitPage(b) : courseList();
    if (a === 'toolkit') return toolkit();
    if (App.routes[a]) return App.routes[a](b, c, query);
    if (a === 'progress') return progress(b);
    if (a === 'grammar') return b ? lesson(b) : grammarList();
    if (a === 'vocab') return b ? vocabGroup(b, c, query) : vocab();
    if (a === 'vquiz') return vocabQuiz(b);
    if (a === 'review') return b === 'new' ? review(null, 'new') : review(b);
    if (a === 'practice') return b ? practiceType(b, c == null ? null : +c) : practiceList();
    if (a === 'exams') return exams();
    if (a === 'mock') return mockRoute(b);
    if (a === 'privacy') return privacy();
    notFound();
  }
  window.addEventListener('hashchange', route);

  const skip = document.querySelector('.skip');
  if (skip) skip.addEventListener('click', (e) => { e.preventDefault(); app.focus(); });

  /* ---------- theme ---------- */
  const root = document.documentElement;
  if (Store.state.theme) root.dataset.theme = Store.state.theme;
  const THEMES = [['auto', 'Automatic', 'Follows your device'], ['light', 'Light', 'White paper, black ink'], ['dark', 'Dark', 'For the evening'], ['sepia', 'Paper', 'Warm, easy on the eyes'], ['contrast', 'High contrast', 'White on black, yellow accent']];
  const setTheme = (t) => { if (t === 'auto') delete root.dataset.theme; else root.dataset.theme = t; Store.setTheme(t === 'auto' ? null : t); };
  /* the header button flips light and dark; from Paper or High contrast it goes to Dark */
  document.getElementById('theme').addEventListener('click', () => {
    const t = root.dataset.theme, dark = t ? t === 'dark' || t === 'contrast' : matchMedia('(prefers-color-scheme: dark)').matches;
    setTheme(dark ? 'light' : 'dark');
  });
  /* Account: the five looks, each a button that shows its name and what it is for */
  const themeCard = () => {
    const cur = Store.state.theme || 'auto';
    return cardBlock('Look', h('p', { class: 'muted' }, 'Pick the colours that are easiest for you to read.'),
      h('div', { class: 'row', role: 'group', 'aria-label': 'Colour theme' }, THEMES.map(([id, name, what]) =>
        h('button', { class: 'btn small' + (cur === id ? '' : ' ghost'), 'aria-pressed': String(cur === id), title: what, onclick: () => { setTheme(id); route(); } }, name))));
  };

  window.App = Object.assign(window.App, {
    stepsLeft: () => { const all = C1.course.flatMap((u) => unitSteps(u)); return { done: all.filter((x) => x.done).length, total: all.length }; },
    unitsDone: () => C1.course.filter((u) => unitDone(u) === unitSteps(u).length).length, unitCount: () => C1.course.length,
    stepIsDone: (uid, i) => { const u = unitById(uid), s = u && u.steps[i]; return !!(s && stepInfo(u, s).done); },
    themeCard, multiToggle, topicHref, icon, view, back, link, bar, cardBlock, sectionHead, notFound, sample, shuffle, vocabItem, allCards, grammar, topicLabels,
    unitBack, unitFooter, uq, partOf, setKey, scoreChip, nextInUnit, nextCourseStep, dueIds, dueAll, capChips, exOf, sayPhrase, updateBadge, dataCard, freshCards: () => freshToday(), start: route, route
  });
  Object.defineProperty(window.App, 'unitCtx', { get: () => unitCtx });
})();
