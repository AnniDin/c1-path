/* C1 Path – vocabulary games: other ways to practise the same cards without the review queue (nothing here changes when a card is due).
   Match the pairs, type the expression from its meaning, type the missing words of an example, choose the meaning, hear and type, or a mix.
   The question builders are on window.VGames so tools/test.js can check them. */
(function () {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const first = (c) => c.meaning.split(';')[0].trim();
  const typable = (c) => /^[a-z' -]{3,40}$/i.test(c.phrase) && !/\b(sb|sth|someone|something|one's)\b/i.test(c.phrase);
  const answersOf = (c) => [c.phrase].concat(/^to /i.test(c.phrase) ? [c.phrase.replace(/^to /i, '')] : []);

  /* builders: each takes a card (and the pool it came from) and returns an Engine item */
  function builders(pool, shuffle, exOf, universe) {
    const mean = (c) => {
      const cand = universe || pool; /* wrong answers can come from every card, so a small set (the cards just studied) still gets four options */
      const near = shuffle(cand.filter((x) => x !== c && first(x) !== first(c) && (x.group === c.group || x.kind === c.kind)));
      const rest = shuffle(cand.filter((x) => x !== c && first(x) !== first(c) && !near.includes(x)));
      const opts = [], seen = new Set([first(c)]);
      near.concat(rest).forEach((x) => { if (opts.length < 3 && !seen.has(first(x))) { seen.add(first(x)); opts.push(first(x)); } });
      const all = shuffle([first(c)].concat(opts));
      return { type: 'mcq', uid: 'vm:' + c.id, q: 'What does <strong>' + esc(c.phrase) + '</strong> mean?', options: all, answer: all.indexOf(first(c)), why: '<em>' + esc(c.phrase) + '</em>: ' + esc(c.meaning) + '. ' + (c.logic || '') };
    };
    const type = (c) => ({ type: 'gap', uid: 'vt:' + c.id, q: '<span class="muted">' + esc(c.meaning) + '</span><br>Type the expression: ___', answers: answersOf(c), why: '<em>' + esc(c.phrase) + '</em>: ' + esc(c.meaning) + '. ' + (c.logic || '') });
    const gapOf = (c) => { const e = (exOf(c) || []).find((x) => (x.match(/\[\[/g) || []).length === 1); return e ? { c, e } : null; };
    const gap = (c) => {
      const g = gapOf(c), m = /\[\[(.+?)\]\]/.exec(g.e);
      return { type: 'gap', uid: 'vg:' + c.id, q: '<span class="muted">' + esc(c.meaning) + '</span><br>' + esc(g.e.replace(/\[\[(.+?)\]\]/, '___')), answers: [m[1]], why: '<em>' + esc(c.phrase) + '</em>: ' + esc(c.meaning) + '. ' + (c.logic || '') };
    };
    const hear = (c) => ({ type: 'hear', uid: 'vh:' + c.id, cardId: c.id, phrase: c.phrase, q: 'Listen and type what you hear: ___', answers: answersOf(c), why: '<em>' + esc(c.phrase) + '</em>: ' + esc(c.meaning) + '.' });
    /* word order: the words of an example sentence (5 to 12 words) come shuffled and are put back in order */
    const sentenceOf = (c) => { const e = (exOf(c) || []).map((x) => x.replace(/\[\[|\]\]/g, '').trim()).find((x) => { const n = x.split(/\s+/).length; return n >= 5 && n <= 12 && x.length <= 90; }); return e || null; };
    const order = (c) => {
      const s = sentenceOf(c); let sh = shuffle(s.split(/\s+/).map((t, i) => ({ t, i })));
      if (sh.every((w, i) => w.i === i)) sh = sh.reverse();
      return { type: 'order', uid: 'vo:' + c.id, q: 'Put the words in order: <span class="muted">' + esc(c.meaning) + '</span>', words: sh, answers: [s], why: '<em>' + esc(c.phrase) + '</em>: ' + esc(c.meaning) + '. ' + (c.logic || '') };
    };
    return { mean, type, gap, hear, order, ok: { mean: () => true, type: typable, gap: (c) => !!gapOf(c), hear: typable, order: (c) => !!sentenceOf(c) } };
  }
  /* "Spot the slip": a sentence from Say this, not that, either the natural one or the slip; is it natural? */
  function spot(n, shuffle) {
    const all = ((window.C1 || {}).saythis || []).flatMap((g, gi) => g.items.map((it, ii) => ({ it, key: gi + '-' + ii })));
    return shuffle(all).slice(0, n).map(({ it, key }) => {
      const natural = Math.random() < 0.5, text = natural ? it.say : it.not, ctx = esc(it.ctx || '').replace('___', '<strong>“' + esc(text) + '”</strong>');
      return { type: 'mcq', uid: 'vs:' + key + (natural ? 'n' : 's'), q: '<span class="muted">Would a UK English speaker say this?</span><br>' + (/<strong>/.test(ctx) ? ctx : ctx + ' <strong>“' + esc(text) + '”</strong>'), options: ['Yes, it is natural', 'No, it is a slip'], answer: natural ? 0 : 1,
        why: natural ? '<em>' + esc(it.say) + '</em> is natural. ' + esc(it.why) : 'A slip. Say <em>' + esc(it.say) + '</em>. ' + esc(it.why) };
    });
  }
  /* n items of one kind (or a mix) from the pool, each from a different card */
  function build(kind, pool, n, shuffle, exOf, universe) {
    const B = builders(pool, shuffle, exOf, universe), kinds = kind === 'mix' ? ['mean', 'type', 'gap'] : [kind], out = [], used = new Set();
    const cards = shuffle(pool);
    for (const c of cards) {
      if (out.length >= n) break;
      const ks = shuffle(kinds).filter((k) => B.ok[k](c));
      if (ks.length && !used.has(c.id)) { used.add(c.id); out.push(B[ks[0]](c)); }
    }
    return out;
  }
  window.VGames = { first, typable, answersOf, build, spot };

  if (!window.App || !window.Engine || !document.getElementById) return; /* the tests load only the helpers above */
  const A = window.App, { h, quiz } = Engine, C1 = window.C1;
  const POOLKEY = 'c1path.vgpool';
  const pref = () => { try { return localStorage.getItem(POOLKEY) === 'all' ? 'all' : 'mine'; } catch (e) { return 'mine'; } };
  const setPref = (v) => { try { localStorage.setItem(POOLKEY, v); } catch (e) { /* optional */ } };
  /* the cards to play with: those you have started (if there are enough), or everything; or one group */
  function poolFor(group) {
    if (group === 'last') { /* the cards of the review session that just ended */
      let ids = []; try { ids = JSON.parse(sessionStorage.getItem('c1path.vgids') || '[]'); } catch (e) { /* optional */ }
      const list = A.allCards.filter((c) => ids.includes(c.id));
      return list.length >= 4 ? list : A.allCards;
    }
    const all = A.allCards, list = group ? all.filter((c) => c.group === group) : all;
    if (group || pref() === 'all') return list;
    const mine = list.filter((c) => Store.card(c.id));
    return mine.length >= 12 ? mine : list;
  }

  /* hear it, type it: a play button above the usual typed answer */
  Engine.R.hear = (item, n) => {
    const r = Engine.R.gap(Object.assign({}, item, { q: item.q }), n);
    const card = A.allCards.find((c) => c.id === item.cardId);
    const play = h('button', { class: 'btn small', type: 'button', onclick: () => card && A.sayPhrase(card) }, '▶ Play');
    r.el.prepend(h('div', { class: 'row' }, play, h('span', { class: 'muted' }, 'You can play it as often as you like.')));
    return r;
  };

  /* word order: tap the words to build the sentence, tap a placed word to take it back */
  Engine.R.order = (item, n) => {
    const placed = [], built = h('div', { class: 'vg-built', 'aria-live': 'polite' }), bank = h('div', { class: 'vg-bank' });
    const chip = (w, go, label) => h('button', { class: 'vg-chip', type: 'button', 'aria-label': label + ' ' + w.t, onclick: go }, w.t);
    const draw = () => {
      built.classList.toggle('empty', !placed.length);
      built.replaceChildren(...(placed.length ? placed.map((w, i) => chip(w, () => { placed.splice(i, 1); draw(); }, 'Remove')) : [h('span', { class: 'muted' }, 'Tap the words in order')]));
      bank.replaceChildren(...item.words.filter((w) => !placed.includes(w)).map((w) => chip(w, () => { placed.push(w); draw(); }, 'Add')));
    };
    draw();
    const el = h('div', { class: 'item' }, h('p', { class: 'q' }, h('span', { class: 'num' }, n + '.'), h('span', { html: item.q })), built, bank);
    const same = (a, b) => Engine.norm(a) === Engine.norm(b);
    return {
      el, check() {
        const given = placed.map((w) => w.t).join(' '), ok = same(given, item.answers[0]);
        built.classList.toggle('right', ok); built.classList.toggle('wrong', !ok);
        el.querySelector('.fb')?.remove();
        el.append(Engine.feedback(ok, item.answers, item.why, { q: plain(item.q), given }));
        return [{ ok, given, item }];
      }
    };
  };
  const plain = (s) => String(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  const MODES = {
    order: ['Word order', 'The words of an example sentence come shuffled: tap them back into order.', 8],
    spot: ['Spot the slip', 'Does it sound natural to a UK English speaker, or is it a typical slip?', 10],
    say: ['Say it', 'Pica says an example sentence, you say it, and you see which words were understood (Chrome or Edge).', 5],
    duel: ['Duel with Pica', 'Five questions, you against Pica. Win more of them than she does.', 5],
    match: ['Match the pairs', 'Six expressions and six meanings: pair them up.', 6],
    type: ['Type it', 'You see the meaning. Type the expression from memory.', 10],
    gap: ['Fill the gap', 'Type the missing words of an example sentence.', 10],
    mean: ['What does it mean?', 'You see the expression. Choose its meaning.', 10],
    hear: ['Hear it, type it', 'Listen to the expression and type it. Good for spelling.', 8],
    mix: ['Surprise me', 'Ten questions mixing the three kinds above.', 10]
  };

  function match(group) {
    const cards = A.sample(poolFor(group).filter((c) => first(c).length <= 60), 6), box = h('div'), status = h('p', { class: 'muted', role: 'status', 'aria-live': 'polite' });
    if (cards.length < 4) { A.view(A.back('#/vgames', 'Vocabulary games'), h('h1', {}, MODES.match[0]), h('p', {}, 'Not enough cards in this set to play.')); return; }
    const left = cards, right = A.shuffle(cards);
    let sel = null, matched = 0, slips = 0;
    const tiles = [];
    const mk = (side, c, label) => {
      const b = h('button', { class: 'vg-tile', type: 'button', 'aria-pressed': 'false', onclick: () => pick(b, side, c) }, label);
      tiles.push(b); return b;
    };
    function pick(b, side, c) {
      if (b.disabled) return;
      if (sel && sel.side === side) { sel.b.setAttribute('aria-pressed', 'false'); sel.b.classList.remove('on'); if (sel.b === b) { sel = null; return; } }
      if (!sel || sel.side === side) { sel = { b, side, c }; b.setAttribute('aria-pressed', 'true'); b.classList.add('on'); return; }
      const ok = sel.c === c;
      if (ok) {
        [sel.b, b].forEach((x) => { x.disabled = true; x.classList.remove('on'); x.classList.add('done'); x.setAttribute('aria-pressed', 'false'); });
        matched++; status.textContent = `${matched} of ${cards.length} matched`;
        if (matched === cards.length) finish();
      } else {
        slips++; status.textContent = 'Not a pair. Try again.';
        const a = sel.b; a.classList.remove('on'); a.setAttribute('aria-pressed', 'false'); b.classList.add('bad'); a.classList.add('bad');
        setTimeout(() => { a.classList.remove('bad'); b.classList.remove('bad'); }, 600);
      }
      sel = null;
    }
    function finish() {
      const right1 = Math.max(0, cards.length - slips);
      Store.record('v-games', right1, cards.length); Store.setScore('vg:match', right1, cards.length);
      box.append(h('div', { class: 'card', role: 'status' }, h('div', { class: 'score' }, slips ? `${slips} slip${slips === 1 ? '' : 's'}` : 'No slips'), h('p', { class: 'muted' }, slips ? 'Look at the pairs you hesitated on, then play again.' : 'Clean round. Try a typing game next.'),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => A.route() }, 'Play again'), A.link('#/vgames', 'Other games', 'btn ghost'))));
    }
    box.append(h('p', { class: 'muted' }, 'Choose an expression, then its meaning.'),
      h('div', { class: 'vg-cols' }, h('div', { class: 'vg-col' }, left.map((c) => mk('l', c, c.phrase))), h('div', { class: 'vg-col' }, right.map((c) => mk('r', c, first(c))))), status);
    A.view(A.back('#/vgames', 'Vocabulary games'), h('h1', {}, MODES.match[0]), box);
  }
  function play(mode, group) {
    const items = mode === 'spot' ? window.VGames.spot(MODES.spot[2], A.shuffle) : window.VGames.build(mode, poolFor(group), MODES[mode][2], A.shuffle, A.exOf, A.allCards);
    if (items.length < 4) { A.view(A.back('#/vgames', 'Vocabulary games'), h('h1', {}, MODES[mode][0]), h('p', {}, 'Not enough suitable cards in this set for this game. Try another game or "All vocabulary".')); return; }
    A.view(A.back('#/vgames', 'Vocabulary games'), h('h1', {}, MODES[mode][0]), h('p', { class: 'muted' }, MODES[mode][1] + (group === 'last' ? ' Only with the cards you have just studied.' : '')),
      quiz(items, { source: { topic: 'v-games', label: 'Vocabulary games · ' + MODES[mode][0], href: '#/vgames/' + mode + (group ? '/' + group : '') }, onRetry: () => A.route(), onScore: (c, t) => { Store.record('v-games', c, t); Store.setScore('vg:' + mode, c, t); } }));
  }

  /* Duel with Pica: five questions, you and Pica answer each one; the one with more right answers wins the duel. Pica's level is chosen (she is right 50, 70 or 90% of the time). */
  const LEVELS = { easy: ['Gentle', 0.5], normal: ['Normal', 0.7], hard: ['Sharp', 0.9] }, LEVELKEY = 'c1path.duel';
  const level = () => { try { const v = localStorage.getItem(LEVELKEY); return LEVELS[v] ? v : 'normal'; } catch (e) { return 'normal'; } };
  function duel(group) {
    const V = window.VGames, rounds = MODES.duel[2];
    const items = V.build('mean', poolFor(group), 3, A.shuffle, A.exOf, A.allCards).concat(V.spot(rounds - 3, A.shuffle));
    if (items.length < rounds) { A.view(A.back('#/vgames', 'Vocabulary games'), h('h1', {}, MODES.duel[0]), h('p', {}, 'Not enough cards in this set for a duel. Try "All vocabulary".')); return; }
    const p = LEVELS[level()][1], box = h('div'), face = h('span', { class: 'duel-pica', 'aria-hidden': 'true' });
    const setFace = (m) => { face.innerHTML = window.PicaSVG ? window.PicaSVG(m) : ''; };
    let i = 0, you = 0, pica = 0; const wrong = [];
    const score = () => h('p', { class: 'duel-score', role: 'status' }, `Round ${Math.min(i + 1, rounds)} of ${rounds} · You ${you} – ${pica} Pica`);
    function ask() {
      const it = items[i]; setFace('think');
      box.replaceChildren(score(), h('p', { class: 'q', html: it.q }),
        h('div', { class: 'duel-opts' }, it.options.map((o, k) => h('button', { class: 'btn ghost', type: 'button', onclick: () => answer(k) }, o))));
    }
    function answer(k) {
      const it = items[i], ok = k === it.answer;
      /* Pica is right with her level's chance; otherwise she picks one of the wrong options */
      const picaOk = Math.random() < p, others = it.options.map((_, x) => x).filter((x) => x !== it.answer), pk = picaOk ? it.answer : others[Math.floor(Math.random() * others.length)];
      if (ok) you++; else wrong.push({ ok: false, given: it.options[k], item: it });
      if (picaOk) pica++;
      setFace(ok && !picaOk ? 'sad' : !ok && picaOk ? 'happy' : ok ? 'happy' : 'think');
      box.replaceChildren(score(), h('p', { class: 'q', html: it.q }),
        h('p', { class: 'fb' + (ok ? ' good' : '') }, h('b', {}, ok ? 'You are right. ' : 'Not this time. '), `Pica chose “${it.options[pk]}” and was ${picaOk ? 'right' : 'wrong'}.`),
        h('div', { class: 'fb', html: '<b>Answer:</b> ' + it.options[it.answer] + '. ' + (it.why || '') }),
        h('button', { class: 'btn', type: 'button', onclick: () => { i++; i < rounds ? ask() : finish(); } }, i + 1 < rounds ? 'Next question' : 'See the result'));
    }
    function finish() {
      Store.record('v-games', you, rounds); Store.setScore('vg:duel', you, rounds);
      if (wrong.length) Store.logResults(wrong, { topic: 'v-games', label: 'Vocabulary games · Duel with Pica', href: '#/vgames/duel' });
      const won = you > pica, tie = you === pica;
      setFace(won ? 'sad' : tie ? 'idle' : 'happy');
      box.replaceChildren(h('div', { class: 'card', role: 'status' }, h('div', { class: 'score' }, won ? 'You win!' : tie ? 'A draw' : 'Pica wins'), h('p', { class: 'duel-score' }, `You ${you} – ${pica} Pica`),
        h('p', { class: 'muted' }, won ? 'Pica ruffles her feathers and asks for a rematch.' : tie ? 'Even. One more round to decide?' : 'Pica is pleased. The ones you missed are saved in My mistakes.'),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => A.route() }, 'Rematch'), A.link('#/vgames', 'Other games', 'btn ghost'))));
    }
    const lvl = h('select', { 'aria-label': 'How sharp Pica is', onchange: (e) => { try { localStorage.setItem(LEVELKEY, e.target.value); } catch (x) { /* optional */ } A.route(); } },
      Object.entries(LEVELS).map(([v, l]) => h('option', Object.assign({ value: v }, level() === v ? { selected: true } : {}), l[0])));
    A.view(A.back('#/vgames', 'Vocabulary games'), h('h1', {}, MODES.duel[0]), h('div', { class: 'duel-head' }, face, h('label', { class: 'muted' }, 'Pica is ', lvl)), box);
    ask();
  }

  /* Say it: the pronunciation lab's sentence widget (listen, record, see what the recogniser understood) with example sentences of the cards */
  function say(group) {
    if (!A.pronSentence) return A.notFound();
    const texts = A.sample(poolFor(group).map((c) => (A.exOf(c)[0] || '').replace(/\[\[|\]\]/g, '').trim()).filter((x) => { const n = x.split(/\s+/).length; return n >= 4 && n <= 14; }), MODES.say[2]);
    A.view(A.back('#/vgames', 'Vocabulary games'), h('h1', {}, MODES.say[0]), h('p', { class: 'muted' }, MODES.say[1]), ...texts.map((t) => A.pronSentence(t, 'cards')), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => A.route() }, 'Other sentences'), A.link('#/vgames', 'Other games', 'btn ghost')));
  }

  function hub() {
    const mine = A.allCards.filter((c) => Store.card(c.id)).length, using = pref() === 'all' || mine < 12 ? 'all the vocabulary' : `the ${mine} cards you have started`;
    const best = (m) => { const s = Store.score('vg:' + m); return s ? h('span', { class: 'chip best' }, 'best ' + Math.round(s.p * 100) + '%') : null; };
    const card = (m) => h('a', { class: 'card', href: '#/vgames/' + m }, h('h3', { style: 'margin:0 0 .3em' }, MODES[m][0], ' ', best(m)), h('p', { class: 'muted', style: 'margin:0' }, MODES[m][1]));
    A.view(A.back('#/vocab', 'Vocabulary'), h('h1', {}, 'Vocabulary games'),
      h('p', { class: 'lead' }, 'The same words, in different ways. Games never change when a card is due, so play as many or as few as you like.'),
      h('p', { class: 'muted' }, `Playing with ${using}. `, mine >= 12 ? h('button', { class: 'linkbtn', onclick: () => { setPref(pref() === 'all' ? 'mine' : 'all'); A.route(); } }, pref() === 'all' ? 'Use only my started cards' : 'Use all the vocabulary') : null),
      h('div', { class: 'grid' }, ['duel', 'mix', 'match', 'order', 'spot', 'say', 'type', 'gap', 'mean', 'hear'].map(card)),
      h('p', {}, h('label', { class: 'row' }, 'Only one group: ', (() => {
        const sel = h('select', { 'aria-label': 'Group', onchange: () => { if (sel.value) sessionStorage.setItem('c1path.vggroup', sel.value); else sessionStorage.removeItem('c1path.vggroup'); } },
          h('option', { value: '' }, 'All (default)'), ...C1.vocab.map((g) => h('option', { value: g.id }, g.title)));
        try { sel.value = sessionStorage.getItem('c1path.vggroup') || ''; } catch (e) { /* optional */ }
        return sel;
      })())));
  }

  A.routes.vgames = (mode, group) => {
    if (!mode) return hub();
    if (!MODES[mode]) return A.notFound();
    let g = group; if (!g) { try { g = sessionStorage.getItem('c1path.vggroup') || ''; } catch (e) { g = ''; } }
    if (g && g !== 'last' && !C1.vocab.some((x) => x.id === g)) g = '';
    return mode === 'match' ? match(g) : mode === 'duel' ? duel(g) : mode === 'say' ? say(g) : play(mode, g);
  };
})();
