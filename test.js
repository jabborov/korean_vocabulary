const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');
class Local extends ResourceLoader { fetch(url,o){ return url.startsWith('file:') ? super.fetch(url,o) : null; } }
const vc = new VirtualConsole(); vc.on('jsdomError', e => { if(!/Could not load link/.test(e.message)) console.error(e.message); });
const path = require('path');
const assert = require('assert');
const store = {};               // shared localStorage across page loads
// All per-topic data (topics/NNNN.js), read straight from disk for whole-data checks.
const fs = require('fs'), vm = require('vm');
const ALL = (() => {
  const ctx = { window: {} }; vm.createContext(ctx);
  for (const f of fs.readdirSync(path.join(__dirname, 'topics')).sort())
    vm.runInContext(fs.readFileSync(path.join(__dirname, 'topics', f), 'utf8'), ctx);
  return { EX: ctx.window.VOCAB_EXAMPLES, UZ: ctx.window.VOCAB_EXAMPLES_UZ, REL: ctx.window.VOCAB_RELATIONS };
})();
async function load(url){
  const dom = await JSDOM.fromFile(path.join(__dirname,url.split('?')[0]), {
    url: 'file://' + path.join(__dirname,url),
    runScripts: 'dangerously', resources: new Local(), virtualConsole: vc,
    beforeParse(w){
      const ls = { getItem:k=>k in store?store[k]:null, setItem:(k,v)=>{store[k]=String(v)}, removeItem:k=>{delete store[k]} };
      Object.defineProperty(w,'localStorage',{value:ls});
      w.matchMedia = () => ({ matches:false });
      w.__errors = []; w.addEventListener('error', e => w.__errors.push(e.message));
    }
  });
  await new Promise(r => dom.window.addEventListener('load', r));
  if (dom.window.VOCAB_READY) await dom.window.VOCAB_READY;     // topic page: its topics/NNNN.js is loaded
  assert.deepStrictEqual(dom.window.__errors, [], 'JS errors: ' + dom.window.__errors);
  return dom.window;
}
(async () => {
  // index page still works
  let w = await load('index.html');
  const topicKeys = Object.keys(w.VOCAB_DATA);
  const totalWords = topicKeys.reduce((n, k) => n + w.VOCAB_DATA[k].words.length, 0);
  assert.strictEqual(w.document.querySelectorAll('.topic-card').length, topicKeys.length);

  // every topic renders, examples default to original
  for (const k of Object.keys(w.VOCAB_DATA)) {
    const t = await load(`topic.html?topic=${k}`);
    const entries = t.document.querySelectorAll('.entry');
    assert.strictEqual(entries.length, t.VOCAB_DATA[k].words.length, k);
    assert.deepStrictEqual([...t.document.querySelectorAll('.level-btn')].map(b => b.textContent), ['A', 'B', 'C']);
    // faint sequence number in each card's corner: 1, 2, 3 ...
    assert.deepStrictEqual([...entries].map(x => x.querySelector('.entry-num').textContent),
      entries.length ? [...entries].map((_, i) => String(i + 1)) : []);
    assert.strictEqual(entries[0].querySelectorAll('.status-btn').length, 3);
    assert.ok(!entries[0].querySelector('.dict-link'), 'no dictionary link');
    assert.ok(!t.document.querySelector('.topic-nav'), 'no list of all topics on a topic page');
    assert.strictEqual(t.document.querySelector('a.back').getAttribute('href'), 'index.html');
    assert.strictEqual(entries[0].querySelector('.entry-ex').textContent, t.VOCAB_DATA[k].words[0].ex);
    assert.ok(!/undefined/.test(t.document.getElementById('entries').textContent), 'no "undefined" on ' + k);
  }

  // Unknown topic falls back to the first topic, with key and data in sync
  { const t = await load('topic.html?topic=9999');
    assert.strictEqual(t.document.getElementById('topic-number').textContent, topicKeys[0]);
    assert.strictEqual(t.document.querySelectorAll('.entry').length, t.VOCAB_DATA[topicKeys[0]].words.length);
    assert.strictEqual(t.document.querySelector('.entry').dataset.id.split('|')[0], topicKeys[0]); }

  // Level buttons live in the nav row, directly before the Random button
  { const d = (await load('topic.html?topic=0002')).document;
    const bar = d.getElementById('level-bar'), rnd = d.querySelector('nav [data-random-word]');
    assert.ok(bar.closest('nav') && bar.parentElement === rnd.parentElement, 'same row as Random');
    assert.strictEqual(bar.nextElementSibling, rnd);
    assert.ok(!d.querySelector('header .level-bar'), 'removed from header'); }

  // Level groups A / B / C: each shows both of its levels; several can be on at once; persisted; toggle off
  const exOf = (doc, sel = '.entry') => [...doc.querySelector(sel).querySelectorAll('.entry-ex')].map(x => x.textContent);
  const lvOf = doc => [...doc.querySelector('.entry').querySelectorAll('.entry-ex-lv')].map(x => x.textContent);
  w = await load('topic.html?topic=0004');
  const first = w.VOCAB_DATA['0004'].words[0], X4 = w.VOCAB_EXAMPLES['0004'][first.w];
  w.document.querySelector('.level-btn[data-level="B"]').click();
  assert.deepStrictEqual(exOf(w.document), [X4[2], X4[3]]);
  assert.deepStrictEqual(lvOf(w.document), ['B1', 'B2']);
  assert.match(w.document.getElementById('count').textContent, /B examples/);
  w = await load('topic.html?topic=0004');                 // reload: groups persisted
  assert.ok(w.document.querySelector('.level-btn[data-level="B"]').classList.contains('active'));
  assert.deepStrictEqual(exOf(w.document), [X4[2], X4[3]]);
  w.document.querySelector('.level-btn[data-level="B"]').click(); // B off
  w.document.querySelector('.level-btn[data-level="C"]').click(); // C on
  w.document.querySelector('.level-btn[data-level="A"]').click(); // A on as well -> A1, A2, C1, C2
  assert.deepStrictEqual(exOf(w.document), [X4[0], X4[1], X4[4], X4[5]]);
  assert.deepStrictEqual(lvOf(w.document), ['A1', 'A2', 'C1', 'C2']);
  assert.match(w.document.getElementById('count').textContent, /A \+ C examples/);
  // no gap between A1 and A2 or C1 and C2, a gap before the C group
  assert.deepStrictEqual([...w.document.querySelector('.entry').querySelectorAll('.entry-ex-item')].map(x => x.classList.contains('new-grp')), [false, false, true, false]);
  assert.deepStrictEqual(JSON.parse(store['vocab-levels']), ['A', 'C']);
  w.document.querySelector('.level-btn[data-level="C"]').click();
  w.document.querySelector('.level-btn[data-level="A"]').click(); // all off -> original
  assert.deepStrictEqual(exOf(w.document), [first.ex]);
  assert.strictEqual(w.document.querySelectorAll('.entry-ex-lv').length, 0);

  // search still works with a group active
  w.document.querySelector('.level-btn[data-level="A"]').click();
  // pick a word in 0004 whose search matches exactly one entry
  const words4 = w.VOCAB_DATA['0004'].words;
  const hits = q => words4.filter(y => [y.w, y.def, y.tr || ''].some(f => f.toLowerCase().includes(q.toLowerCase()))).length;
  const target = words4.find(x => hits(x.w) === 1).w;
  const sid = '0004|' + target;
  const s = w.document.getElementById('search'); s.value = target; s.dispatchEvent(new w.Event('input'));
  assert.strictEqual(w.document.querySelectorAll('.entry').length, 1);
  assert.deepStrictEqual(exOf(w.document), w.VOCAB_EXAMPLES['0004'][target].slice(0, 2));
  // the number is the word's position in the topic, not in the search results
  assert.strictEqual(w.document.querySelector('.entry-num').textContent, String(words4.findIndex(x => x.w === target) + 1));

  // learning status: set, persist, survive search re-render, switch, clear
  let e = w.document.querySelector('.entry');
  e.querySelector('[data-status="weak"]').click();
  assert.ok(e.classList.contains('is-weak'));
  s.value=''; s.dispatchEvent(new w.Event('input'));
  w = await load('topic.html?topic=0004');
  e = [...w.document.querySelectorAll('.entry')].find(x => x.dataset.id === sid);
  assert.ok(e.querySelector('[data-status="weak"]').classList.contains('active'));
  e.querySelector('[data-status="memorized"]').click();
  assert.ok(e.classList.contains('is-memorized') && !e.classList.contains('is-weak'));
  assert.strictEqual(JSON.parse(store['vocab-status'])[sid], 'memorized');
  e.querySelector('[data-status="memorized"]').click();       // click again clears
  assert.ok(!(sid in JSON.parse(store['vocab-status'])));

  // theme toggle unaffected
  const before = w.document.documentElement.getAttribute('data-theme');
  w.document.getElementById('theme-toggle').click();
  assert.notStrictEqual(store['vocab-theme'], before);
  assert.strictEqual(w.document.documentElement.getAttribute('data-theme'), store['vocab-theme']);

  // corrupt storage must not break the page
  store['vocab-status'] = '{bad'; store['vocab-levels'] = '{bad';
  w = await load('topic.html?topic=0001');
  assert.deepStrictEqual(exOf(w.document), [w.VOCAB_DATA['0001'].words[0].ex]);
  store['vocab-levels'] = '["Z","C","C"]';                   // unknown / duplicate groups are dropped
  w = await load('topic.html?topic=0001');
  assert.deepStrictEqual(lvOf(w.document), ['C1', 'C2']);
  // a level saved by the old six-button bar maps to its group
  delete store['vocab-levels']; store['vocab-level'] = '"A2"';
  w = await load('topic.html?topic=0001');
  assert.deepStrictEqual(lvOf(w.document), ['A1', 'A2']);
  delete store['vocab-level'];
  // ---- Random word (index + topic pages) ----
  for (const page of ['index.html', 'topic.html?topic=0003']) {
    store['vocab-levels'] = '[]';
    w = await load(page);
    const d = w.document, btn = d.querySelector('[data-random-word]');
    assert.ok(btn, 'random button on ' + page);
    assert.strictEqual(w.VocabRandom.poolSize, totalWords);
    const seen = new Set(); let prev = null;
    for (let n = 0; n < 400; n++) {
      if (n === 0) btn.click(); else d.getElementById('rw-next').click();
      await w.VocabRandom.pending;
      assert.ok(d.querySelector('.rw-backdrop').classList.contains('open'));
      const word = d.getElementById('rw-word').textContent;
      assert.notStrictEqual(word, prev, 'no immediate repeat'); prev = word;
      // identify the topic from the card link (some words appear in more than one topic)
      const k = d.getElementById('rw-topic').getAttribute('href').split('topic=')[1];
      const it = (w.VOCAB_DATA[k] || {words: []}).words.find(x => x.w === word);
      assert.ok(it, 'word exists: ' + k + ' ' + word);
      const e = {k, it};
      seen.add(e.k);
      assert.strictEqual(d.getElementById('rw-pos').textContent, e.it.p);
      assert.strictEqual(d.getElementById('rw-uz').textContent, e.it.tr || e.it.def);
      const en = d.getElementById('rw-en');
      if (e.it.tr) assert.strictEqual(en.textContent, e.it.def);
      else assert.strictEqual(en.textContent, 'Not in this reference yet');
      assert.ok(!d.getElementById('rw-oxford'), 'no Oxford link in random card');
      assert.deepStrictEqual([...d.querySelectorAll('#rw-exs .rw-ex')].map(x => x.textContent), [e.it.ex]);
      assert.strictEqual(d.querySelectorAll('#rw-exs .rw-ex-uz').length, 0);
      assert.ok(d.getElementById('rw-topic').getAttribute('href') === 'topic.html?topic=' + e.k);
    }
    assert.ok(seen.size >= 50, 'words come from many topics: ' + seen.size);
    // Escape closes
    d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.ok(!d.querySelector('.rw-backdrop').classList.contains('open'));
  }
  // Respects the saved level groups (A + C -> A1, A2, C1, C2)
  store['vocab-levels'] = '["A","C"]';
  w = await load('index.html');
  w.document.querySelector('[data-random-word]').click();
  await w.VocabRandom.pending;
  const rw = w.document.getElementById('rw-word').textContent;
  const k = w.document.getElementById('rw-topic').getAttribute('href').split('topic=')[1];
  const X = ALL.EX[k][rw], U = ALL.UZ[k][rw];
  assert.deepStrictEqual([...w.document.querySelectorAll('#rw-exs .rw-ex')].map(x => x.textContent), [X[0], X[1], X[4], X[5]]);
  assert.deepStrictEqual([...w.document.querySelectorAll('#rw-exs .rw-ex-uz')].map(x => x.textContent), [U[0], U[1], U[4], U[5]]);
  assert.deepStrictEqual([...w.document.querySelectorAll('#rw-exs .rw-ex-lv')].map(x => x.textContent), ['A1', 'A2', 'C1', 'C2']);
  assert.ok(!w.document.querySelector('.rw-label') && !w.document.getElementById('rw-ex-label'), 'random card has no labels');
  // Backdrop click closes
  w.document.querySelector('.rw-backdrop').click();
  assert.ok(!w.document.querySelector('.rw-backdrop').classList.contains('open'));

  // ---- Home page: TOPIK I / TOPIK II filter + global search ----
  { delete store['vocab-topik'];
    w = await load('index.html');
    const d = w.document, D = w.VOCAB_DATA;
    const isII = k => /^TOPIK II\b/.test(D[k].title);
    const visible = () => [...d.querySelectorAll('.topic-card')].filter(c => c.style.display !== 'none').map(c => c.dataset.key);
    const btnI = d.querySelector('.topik-btn[data-topik="I"]'), btnII = d.querySelector('.topik-btn[data-topik="II"]');
    assert.ok(btnI && btnII, 'TOPIK buttons exist');
    assert.strictEqual(btnI.parentElement.parentElement, d.querySelector('[data-random-word]').parentElement, 'next to Random');
    // default TOPIK I
    assert.ok(btnI.classList.contains('active'));
    assert.deepStrictEqual(visible(), Object.keys(D).filter(k => !isII(k)));
    btnII.click();
    assert.ok(btnII.classList.contains('active') && !btnI.classList.contains('active'));
    assert.deepStrictEqual(visible(), Object.keys(D).filter(isII));
    assert.strictEqual(store['vocab-topik'], 'II');
    w = await load('index.html');                                   // persisted
    assert.ok(w.document.querySelector('.topik-btn[data-topik="II"]').classList.contains('active'));

    // search: Korean word, English definition, Uzbek translation; covers both levels
    const d2 = w.document, s2 = d2.getElementById('search');
    const search = q => { s2.value = q; s2.dispatchEvent(new w.Event('input')); return [...d2.querySelectorAll('#search-results .hit')]; };
    const k2 = Object.keys(D).find(isII), it2 = D[k2].words[0];
    let hits = search(it2.w);
    assert.ok(hits.length >= 1 && hits[0].querySelector('.hit-word').textContent === it2.w, 'exact word ranked first');
    assert.strictEqual(d2.getElementById('topic-list').style.display, 'none');
    // 올림픽 is in both a TOPIK I and a TOPIK II topic: both appear whichever level is selected
    for (const lv of ['II', 'I']) {
      d2.querySelector(`.topik-btn[data-topik="${lv}"]`).click();
      const lvls = search('올림픽').map(h => isII(new w.URL(h.href).searchParams.get('topic')));
      assert.ok(lvls.includes(true) && lvls.includes(false), 'results from both levels');
    }
    hits = search(it2.w);
    assert.ok(hits.length >= 1 && hits[0].querySelector('.hit-word').textContent === it2.w, 'TOPIK II word found while TOPIK I is selected');
    assert.ok(search(it2.def).length >= 1, 'definition search');
    assert.ok(search(it2.tr).length >= 1, 'translation search');
    assert.strictEqual(search('zzzqqq-no-match').length, 0);
    assert.ok(d2.querySelector('#search-results .no-results'));
    search('');
    assert.strictEqual(d2.getElementById('topic-list').style.display, '');

    // result link opens the topic with the word pre-filled in its search box
    const href = search(it2.w)[0].getAttribute('href');
    const t = await load(href);
    assert.strictEqual(t.document.getElementById('search').value, it2.w);
    assert.ok([...t.document.querySelectorAll('.entry-word')].some(x => x.textContent === it2.w)); }

  // ---- Uzbek translations: TOPIK I and TOPIK II A1–C2 (examples_uz.js) ----
  { store['vocab-levels'] = '["A"]';
    let t = await load('topic.html?topic=0001');
    const UZ = ALL.UZ, D = t.VOCAB_DATA;
    const isII = k => /^TOPIK II\b/.test(D[k].title);
    // every word (TOPIK I and II) has non-empty translations for all six levels
    for (const k of Object.keys(D)) {
      for (const it of D[k].words) for (const i of [0, 1, 2, 3, 4, 5]) {
        const v = UZ[k] && UZ[k][it.w] && UZ[k][it.w][i];
        assert.ok(v && !/[\uAC00-\uD7A3]/.test(v), 'uz ' + ['A1','A2','B1','B2','C1','C2'][i] + ' ' + k + ' ' + it.w);
      }
    }
    // each group: both of its sentences, each followed by its Uzbek line, on every word
    const uzOf = doc => [...doc.querySelector('.entry').querySelectorAll('.entry-ex-uz')].map(x => x.textContent);
    const btn = (doc, g) => doc.querySelector(`.level-btn[data-level="${g}"]`).click();
    const checkGroups = (doc, k, idx) => {
      const it = D[k].words[0];
      assert.deepStrictEqual(exOf(doc), idx.map(i => t.VOCAB_EXAMPLES[k][it.w][i]));
      assert.deepStrictEqual(uzOf(doc), idx.map(i => UZ[k][it.w][i]));
      assert.strictEqual(doc.querySelectorAll('.entry-ex-uz').length, D[k].words.length * idx.length);
    };
    checkGroups(t.document, '0001', [0, 1]);                                  // A
    btn(t.document, 'A'); btn(t.document, 'B'); checkGroups(t.document, '0001', [2, 3]);   // B
    btn(t.document, 'B'); btn(t.document, 'C'); checkGroups(t.document, '0001', [4, 5]);   // C
    btn(t.document, 'A'); checkGroups(t.document, '0001', [0, 1, 4, 5]);                    // A + C
    btn(t.document, 'B'); checkGroups(t.document, '0001', [0, 1, 2, 3, 4, 5]);              // A + B + C
    btn(t.document, 'A'); btn(t.document, 'B'); btn(t.document, 'C');                       // none: original, no Uzbek line
    assert.strictEqual(t.document.querySelectorAll('.entry-ex-uz').length, 0);
    // TOPIK II: the same
    store['vocab-levels'] = '["A"]';
    const kII = Object.keys(D).find(isII);
    t = await load('topic.html?topic=' + kII);
    checkGroups(t.document, kII, [0, 1]);
    btn(t.document, 'A'); btn(t.document, 'B'); checkGroups(t.document, kII, [2, 3]);
    btn(t.document, 'B'); btn(t.document, 'C'); checkGroups(t.document, kII, [4, 5]);
    btn(t.document, 'A'); checkGroups(t.document, kII, [0, 1, 4, 5]);
    btn(t.document, 'A'); btn(t.document, 'C');
    assert.strictEqual(t.document.querySelectorAll('.entry-ex-uz').length, 0);
    store['vocab-levels'] = '["A"]';

    // random card shows the Uzbek A1 and A2 lines for words from both levels
    const r = await load('index.html'), rd = r.document;
    rd.querySelector('[data-random-word]').click();
    await r.VocabRandom.pending;
    let sawI = false, sawII = false;
    for (let n = 0; n < 300 && !(sawI && sawII); n++) {
      const k = rd.getElementById('rw-topic').getAttribute('href').split('topic=')[1];
      const word = rd.getElementById('rw-word').textContent;
      if (isII(k)) sawII = true; else sawI = true;
      assert.deepStrictEqual([...rd.querySelectorAll('#rw-exs .rw-ex-uz')].map(x => x.textContent), UZ[k][word].slice(0, 2));
      rd.getElementById('rw-next').click();
      await r.VocabRandom.pending;
    }
    assert.ok(sawI && sawII, 'saw words from both levels');
    store['vocab-levels'] = '[]'; }

  // ---- Synonyms / opposites of every part of speech (relations.js) + scroll buttons (scroll.js) ----
  { const t = await load('topic.html?topic=0001'), D = t.VOCAB_DATA, R = ALL.REL;
    assert.ok(R && R['0001'], 'relations loaded');
    // every relations entry points at a real word in that topic
    for (const k of Object.keys(R)) for (const w of Object.keys(R[k])) {
      const it = D[k].words.find(x => x.w === w);
      assert.ok(it, 'relation for a word of topic ' + k + ' ' + w);
    }
    const entryOf = w => [...t.document.querySelectorAll('.entry')].find(e => e.querySelector('.entry-word').textContent === w);
    const near = entryOf('가깝다'), rows = near.querySelectorAll('.rel-row');
    assert.strictEqual(rows.length, 2);
    assert.strictEqual(rows[0].querySelector('.rel-label').textContent, 'Synonyms');
    assert.strictEqual(rows[1].querySelector('.rel-label').textContent, 'Opposites');
    const far = [...rows[1].querySelectorAll('.rel-word')].find(a => a.textContent === '멀다');
    assert.ok(far && far.tagName === 'BUTTON' && !far.classList.contains('rel-extra'), '멀다 is a clickable vocabulary word');
    // clicking a vocabulary word opens its details: meaning, translation, A1–C2 examples with Uzbek, link to its topic
    far.click();
    await t.VocabWordPopup.pending;
    const wp = t.document.getElementById('wp'), farIt = Object.values(D).flatMap(x => x.words).find(x => x.w === '멀다');
    const q = sel => wp.querySelector(sel), qa = sel => [...wp.querySelectorAll(sel)].map(x => x.textContent);
    assert.ok(wp.classList.contains('open') && !wp.classList.contains('wp-extra'));
    assert.strictEqual(wp.querySelectorAll('.wp-sec').length, 1, 'a vocabulary word opens on its own');
    assert.strictEqual(q('.wp-word').textContent, '멀다');
    assert.strictEqual(q('.wp-origin').textContent, 'Opposite of 가깝다');
    assert.strictEqual(q('.wp-def').textContent, farIt.def);
    assert.strictEqual(q('.wp-tr').textContent, farIt.tr);
    assert.deepStrictEqual(qa('.wp-ex-lv'), ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    assert.strictEqual(wp.querySelectorAll('.wp-ex-uz').length, 6);
    assert.match(q('.wp-link').getAttribute('href'), /topic=\d{4}&q=/);
    t.document.dispatchEvent(new t.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.ok(!wp.classList.contains('open'), 'Escape closes the popup');
    // every related word not in the vocabulary is green and has details: p, def, A1–C2 examples + Uzbek
    const vocab = new Set(Object.values(D).flatMap(x => x.words.map(y => y.w)));
    for (const k of Object.keys(R)) for (const w of Object.keys(R[k])) for (const kind of ['syn', 'ant'])
      for (const x of R[k][w][kind] || []) if (!vocab.has(x.w)) {
        assert.ok(x.p && x.def && x.ex.length === 6 && x.exUz.length === 6 && x.ex.every(Boolean) && x.exUz.every(Boolean), 'details for ' + x.w);
      }
    // a green word opens one popup with ALL green synonyms/opposites of that word, the clicked one first
    const greenOf = w => ['syn', 'ant'].flatMap(kd => (R['0001'][w][kd] || []).filter(x => !vocab.has(x.w)).map(x => ({ kd, x })));
    const multi = [...t.document.querySelectorAll('button.rel-word.rel-extra')].find(b => greenOf(b.dataset.head).length > 1
      && greenOf(b.dataset.head)[0].x !== R['0001'][b.dataset.head][b.dataset.kind][+b.dataset.i]);
    assert.ok(multi, 'a word on topic 0001 with several green related words');
    const head = multi.dataset.head, ex = R['0001'][head][multi.dataset.kind][+multi.dataset.i], greens = greenOf(head);
    multi.click();
    assert.ok(wp.classList.contains('open') && wp.classList.contains('wp-extra'));
    assert.strictEqual(wp.querySelectorAll('.wp-sec').length, greens.length);
    assert.deepStrictEqual(qa('.wp-word'), [ex, ...greens.map(g => g.x).filter(x => x !== ex)].map(x => x.w), 'clicked word first, then the rest');
    assert.match(q('#wp-title').textContent, new RegExp(greens.length + ' words not in the word list · related to ' + head));
    const sec = q('.wp-sec');
    assert.strictEqual(sec.querySelector('.wp-origin').textContent, (multi.dataset.kind === 'syn' ? 'Synonym' : 'Opposite') + ' of ' + head);
    assert.strictEqual(sec.querySelector('.wp-def').textContent, ex.def);
    assert.strictEqual(sec.querySelector('.wp-tr').textContent, ex.uz);
    assert.deepStrictEqual([...sec.querySelectorAll('.wp-ex')].map(x => x.textContent), ex.ex);
    assert.deepStrictEqual([...sec.querySelectorAll('.wp-ex-uz')].map(x => x.textContent), ex.exUz);
    assert.deepStrictEqual([...sec.querySelectorAll('.wp-ex-lv')].map(x => x.textContent), ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    assert.ok(!q('.wp-link'), 'no topic link for words not in the list');
    t.document.getElementById('wp-close').click();
    assert.ok(!wp.classList.contains('open'));
    // only opposites -> one row; a noun -> no block
    assert.strictEqual(entryOf('가볍다').querySelectorAll('.rel-row').length, 1);
    // a word without relations has no block
    const plain = D['0001'].words.find(x => !R['0001'][x.w]);
    assert.ok(plain && !entryOf(plain.w).querySelector('.entry-rel'), 'no synonyms block for ' + (plain && plain.w));
    // nouns too: 가게 -> synonym 상점
    const shop = entryOf('가게').querySelectorAll('.rel-row');
    assert.strictEqual(shop.length, 1);
    assert.strictEqual(shop[0].querySelector('.rel-label').textContent, 'Synonyms');
    assert.ok([...shop[0].querySelectorAll('.rel-word')].some(x => x.textContent === '상점'), 'noun 가게 shows synonym 상점');
    // verbs too: 가르치다 -> opposite 배우다 (linked)
    const learn = [...entryOf('가르치다').querySelectorAll('.rel-word')].find(x => x.textContent === '배우다');
    assert.ok(learn && learn.tagName === 'BUTTON', 'verb 가르치다 shows opposite 배우다');
    // adverbs too: 가끔 -> synonym 때때로, opposite 자주
    const sometimes = entryOf('가끔').querySelectorAll('.rel-row');
    assert.strictEqual(sometimes.length, 2);
    assert.ok([...sometimes[1].querySelectorAll('.rel-word')].some(x => x.textContent === '자주'), 'adverb 가끔 shows opposite 자주');
    // scroll buttons on both pages
    assert.strictEqual(t.document.querySelectorAll('.sc-wrap .sc-btn').length, 2);
    const h = await load('index.html');
    assert.strictEqual(h.document.querySelectorAll('.sc-wrap .sc-btn').length, 2);
    // random card: rows shown only for words that have them
    h.document.querySelector('[data-random-word]').click();
    await h.VocabRandom.pending;
    let sawRel = false, sawNone = false;
    for (let n = 0; n < 2000 && !(sawRel && sawNone); n++) {
      const k = h.document.getElementById('rw-topic').getAttribute('href').split('topic=')[1];
      const r = (R[k] || {})[h.document.getElementById('rw-word').textContent];
      const shown = id => h.document.getElementById(id).style.display !== 'none';
      assert.strictEqual(shown('rw-syn-row'), !!(r && r.syn && r.syn.length));
      assert.strictEqual(shown('rw-ant-row'), !!(r && r.ant && r.ant.length));
      if (r) sawRel = true; else sawNone = true;
      h.document.getElementById('rw-next').click();
      await h.VocabRandom.pending;
    }
    assert.ok(sawRel && sawNone, 'random card showed words with and without relations');
    // random card: synonyms / opposites are buttons (green if not in the word list) that open the details popup
    let clickedVocab = false, clickedExtra = false;
    for (let n = 0; n < 2000 && !(clickedVocab && clickedExtra); n++) {
      h.document.getElementById('rw-next').click();
      await h.VocabRandom.pending;
      const k = h.document.getElementById('rw-topic').getAttribute('href').split('topic=')[1];
      const head = h.document.getElementById('rw-word').textContent, rel = (R[k] || {})[head];
      if (!rel) continue;
      for (const kind of ['syn', 'ant']) (rel[kind] || []).forEach((x, i) => {
        const b = h.document.querySelectorAll(`#rw-${kind} .rw-rel-word`)[i];
        assert.ok(b && b.tagName === 'BUTTON' && b.textContent === x.w);
        assert.strictEqual(b.classList.contains('rw-rel-extra'), !!x.ex, 'green only if not in the word list: ' + x.w);
      });
      const b = h.document.querySelector(clickedExtra ? '.rw-rel-word:not(.rw-rel-extra)' : '.rw-rel-word.rw-rel-extra');
      if (!b) continue;
      const kind = b.closest('#rw-syn') ? 'syn' : 'ant', x = rel[kind].find(y => y.w === b.textContent);
      b.click();
      await h.VocabWordPopup.pending;
      const wp = h.document.getElementById('wp');
      assert.ok(wp.classList.contains('open'));
      const sec = wp.querySelector('.wp-sec');                 // the clicked word comes first
      assert.strictEqual(sec.querySelector('.wp-word').textContent, x.w);
      assert.strictEqual(sec.querySelector('.wp-origin').textContent, (kind === 'syn' ? 'Synonym' : 'Opposite') + ' of ' + head);
      assert.strictEqual(sec.querySelectorAll('.wp-ex').length, 6);
      assert.strictEqual(wp.classList.contains('wp-extra'), !!x.ex);
      if (x.ex) assert.strictEqual(wp.querySelectorAll('.wp-sec').length,
        ['syn', 'ant'].reduce((n, kd) => n + (rel[kd] || []).filter(y => y.ex).length, 0), 'all green words of the card together');
      // Escape closes the popup only; the random card stays open underneath
      h.document.dispatchEvent(new h.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      assert.ok(!wp.classList.contains('open'));
      assert.ok(h.document.querySelector('.rw-backdrop').classList.contains('open'), 'random card still open');
      if (x.ex) clickedExtra = true; else clickedVocab = true;
    }
    assert.ok(clickedVocab && clickedExtra, 'clicked both kinds of related word in the random card'); }

  // ---- "Last word" bookmark (lastword.js): mark a word on its card, jump to it from the home page or a topic page ----
  { delete store['vocab-last-word'];
    let h = await load('index.html');
    const navBtn = doc => doc.querySelector('[data-last-word]');
    assert.ok(navBtn(h.document) && navBtn(h.document).disabled, 'home: disabled until a word is marked');
    let t = await load('topic.html?topic=0003');
    assert.ok(navBtn(t.document).closest('nav') && navBtn(t.document).disabled, 'topic page: button in the nav, disabled');
    const cards = () => [...t.document.querySelectorAll('.entry')];
    const target = cards()[5], tid = target.dataset.id;
    target.querySelector('.last-btn').click();
    assert.strictEqual(store['vocab-last-word'], tid);
    assert.ok(target.classList.contains('is-last') && target.querySelector('.last-btn').classList.contains('active'));
    assert.strictEqual(target.querySelector('.last-btn').textContent, '★ Last word');
    assert.strictEqual(cards().filter(d => d.classList.contains('is-last')).length, 1);
    assert.ok(!navBtn(t.document).disabled);
    // only one word: marking another moves the label
    cards()[2].querySelector('.last-btn').click();
    assert.strictEqual(store['vocab-last-word'], cards()[2].dataset.id);
    assert.deepStrictEqual(cards().filter(d => d.classList.contains('is-last')), [cards()[2]]);
    cards()[5].querySelector('.last-btn').click();
    // clicking it again unmarks
    cards()[5].querySelector('.last-btn').click();
    assert.ok(!('vocab-last-word' in store) && navBtn(t.document).disabled && !t.document.querySelector('.entry.is-last'));
    cards()[5].querySelector('.last-btn').click();
    // on the same topic: the nav button scrolls to the card (a search hiding it is cleared), no page change
    t.document.getElementById('search').value = 'zzzz-no-match';
    t.document.getElementById('search').dispatchEvent(new t.Event('input'));
    assert.strictEqual(cards().length, 0);
    navBtn(t.document).click();
    const back = cards().find(d => d.dataset.id === tid);
    assert.ok(back && back.classList.contains('flash') && t.location.search === '?topic=0003', 'scrolled to the card');
    // survives a reload; the home page button links to topic.html?topic=NNNN#last
    t = await load('topic.html?topic=0003');
    assert.strictEqual(t.document.querySelector('.entry.is-last').dataset.id, tid);
    h = await load('index.html');
    assert.ok(!navBtn(h.document).disabled && navBtn(h.document).title.includes(tid.split('|')[1]));
    assert.strictEqual(h.VocabGotoLast, undefined);
    // opening topic.html?topic=NNNN#last highlights the card after loading
    t = await load('topic.html?topic=0003#last');
    assert.ok(t.document.querySelector('.entry.is-last').classList.contains('flash'));
    // a saved word that no longer exists counts as none
    store['vocab-last-word'] = '0003|없는단어';
    h = await load('index.html');
    assert.ok(navBtn(h.document).disabled);
    delete store['vocab-last-word']; }

  // ---- Features adapted from english_vocabulary: Today list, completed topics, ⇄ / 文 toggles, search keys ----
  // ☆ Today on a word card -> ★ Today list on the home page (today.js)
  { delete store['vocab-today']; store['vocab-levels'] = '["A"]';
    let t = await load('topic.html?topic=0001');
    const card = t.document.querySelectorAll('.entry')[0], id = card.dataset.id, tb = card.querySelector('.today-btn');
    assert.strictEqual(tb.textContent, '☆ Today');
    tb.click();
    assert.deepStrictEqual(JSON.parse(store['vocab-today']), [id]);
    assert.ok(tb.classList.contains('active') && tb.textContent === '★ Today');
    t.document.querySelectorAll('.entry')[1].querySelector('.today-btn').click();
    t.document.querySelectorAll('.entry')[1].querySelector('.today-btn').click();   // click again removes
    assert.deepStrictEqual(JSON.parse(store['vocab-today']), [id]);
    t = await load('topic.html?topic=0001');                                         // remembered
    assert.strictEqual(t.document.querySelector('.entry .today-btn').textContent, '★ Today');
    let h = await load('index.html');
    const open = h.document.getElementById('today-open');
    assert.strictEqual(open.querySelector('.today-count').textContent, '(1)');
    open.click();
    await h.VocabToday.pending;
    const td = h.document.querySelector('.td-backdrop'), item = td.querySelector('.td-item');
    assert.ok(td.classList.contains('open') && td.querySelectorAll('.td-item').length === 1);
    const w0 = h.VOCAB_DATA['0001'].words[0];
    assert.strictEqual(item.querySelector('.td-word').textContent, w0.w);
    assert.strictEqual(item.querySelector('.td-uz').textContent, w0.tr);
    // level groups shared with the topic pages: A -> A1, A2 with Uzbek
    assert.deepStrictEqual([...item.querySelectorAll('.td-ex-lv')].map(x => x.textContent), ['A1', 'A2']);
    assert.deepStrictEqual([...item.querySelectorAll('.td-ex')].map(x => x.textContent), h.VOCAB_EXAMPLES['0001'][w0.w].slice(0, 2));
    assert.strictEqual(item.querySelectorAll('.td-ex-uz').length, 2);
    td.querySelector('.td-lv[data-level="C"]').click();
    assert.deepStrictEqual(JSON.parse(store['vocab-levels']), ['A', 'C']);
    assert.deepStrictEqual([...td.querySelectorAll('.td-item .td-ex-lv')].map(x => x.textContent), ['A1', 'A2', 'C1', 'C2']);
    // synonyms open the word popup on top; Escape closes only the popup
    const rel = td.querySelector('.td-rel-word');
    assert.ok(rel, 'synonyms shown for ' + w0.w);
    rel.click();
    await h.VocabWordPopup.pending;
    assert.ok(h.document.getElementById('wp').classList.contains('open'));
    h.document.dispatchEvent(new h.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.ok(!h.document.getElementById('wp').classList.contains('open') && td.classList.contains('open'));
    // learning status is shared with the topic pages
    td.querySelector('.td-st[data-status="weak"]').click();
    assert.strictEqual(JSON.parse(store['vocab-status'])[id], 'weak');
    // Copy URL shows a link that opens the same list
    td.querySelector('#td-copy').click();
    assert.ok(!td.querySelector('#td-share').hidden);
    const url = td.querySelector('#td-url').value;
    assert.ok(url.endsWith('index.html?today=' + encodeURIComponent(id)), url);
    // Remove / Clear
    td.querySelector('.td-remove').click();
    assert.deepStrictEqual(JSON.parse(store['vocab-today']), []);
    assert.ok(td.querySelector('.td-empty') && td.querySelector('#td-clear').disabled);
    assert.strictEqual(open.querySelector('.today-count').textContent, '');
    // a shared link fills an empty list and opens it; the ?today= part is removed from the address
    h = await load('index.html?today=' + encodeURIComponent(id) + '~' + encodeURIComponent('0002|' + h.VOCAB_DATA['0002'].words[0].w) + '~bad');
    assert.deepStrictEqual(JSON.parse(store['vocab-today']), [id, '0002|' + h.VOCAB_DATA['0002'].words[0].w]);
    assert.ok(h.document.querySelector('.td-backdrop').classList.contains('open'));
    assert.ok(!/today=/.test(h.location.href));
    h.confirm = () => true;
    h.document.getElementById('td-clear').click();
    assert.deepStrictEqual(JSON.parse(store['vocab-today']), []);
    delete store['vocab-status']; store['vocab-levels'] = '[]'; }

  // ☆ Completed topics on the home page
  { delete store['vocab-done'];
    let h = await load('index.html');
    const cardOf = doc => doc.querySelector('.topic-card[data-key="0003"]');
    const star = cardOf(h.document).querySelector('.topic-star');
    assert.strictEqual(star.textContent, '☆');
    star.click();
    assert.ok(cardOf(h.document).classList.contains('done') && star.textContent === '★');
    assert.deepStrictEqual(JSON.parse(store['vocab-done']), ['0003']);
    h = await load('index.html');
    assert.ok(cardOf(h.document).classList.contains('done'), 'remembered');
    cardOf(h.document).querySelector('.topic-star').click();
    assert.deepStrictEqual(JSON.parse(store['vocab-done']), []);
    store['vocab-done'] = '{bad';
    h = await load('index.html');
    assert.strictEqual(h.document.querySelectorAll('.topic-card.done').length, 0);
    delete store['vocab-done']; }

  // ⇄ Synonyms and 文 Translate: on by default, remembered, applied before the first paint
  { delete store['vocab-related']; delete store['vocab-translate'];
    let t = await load('topic.html?topic=0001');
    const root = t.document.documentElement, btn = n => t.document.querySelector(`nav [data-toggle="${n}"]`);
    assert.ok(!root.hasAttribute('data-related') && !root.hasAttribute('data-translate'));
    assert.strictEqual(btn('related').getAttribute('aria-pressed'), 'true');
    btn('related').click();
    assert.strictEqual(root.getAttribute('data-related'), 'off');
    assert.strictEqual(store['vocab-related'], 'off');
    assert.strictEqual(btn('related').getAttribute('aria-pressed'), 'false');
    assert.strictEqual(t.getComputedStyle(t.document.querySelector('.entry-rel')).display, 'none');
    btn('translate').click();
    assert.strictEqual(store['vocab-translate'], 'off');
    let h = await load('index.html');
    assert.strictEqual(h.document.documentElement.getAttribute('data-related'), 'off');
    assert.strictEqual(h.document.documentElement.getAttribute('data-translate'), 'off');
    assert.strictEqual(h.document.querySelector('[data-toggle="translate"]').getAttribute('aria-pressed'), 'false');
    h.document.querySelector('[data-toggle="related"]').click();
    h.document.querySelector('[data-toggle="translate"]').click();
    assert.ok(store['vocab-related'] === 'on' && store['vocab-translate'] === 'on');
    t = await load('topic.html?topic=0001');
    assert.ok(!t.document.documentElement.hasAttribute('data-related') && !t.document.documentElement.hasAttribute('data-translate'));
    delete store['vocab-related']; delete store['vocab-translate']; }

  // Home search: "/" focuses, the match is highlighted, the selected level comes first, Esc clears
  { const h = await load('index.html'), s = h.document.getElementById('search');
    h.document.body.dispatchEvent(new h.KeyboardEvent('keydown', { key: '/', bubbles: true }));
    assert.strictEqual(h.document.activeElement, s);
    s.value = '가게'; s.dispatchEvent(new h.Event('input'));
    const first = h.document.querySelector('#search-results .hit');
    assert.strictEqual(first.querySelector('.hit-word mark').textContent, '가게');
    assert.strictEqual(first.querySelector('.hit-word').textContent, '가게', 'exact match first');
    s.dispatchEvent(new h.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.strictEqual(s.value, '');
    assert.strictEqual(h.document.querySelectorAll('#search-results .hit').length, 0); }

  // ---- Words not in the TOPIK lists, underlined in the example sentences (topic 0001: unlisted.js) ----
  { store['vocab-levels'] = '["A","B","C"]';
    let t = await load('topic.html?topic=0001');
    const U = t.VOCAB_UNLISTED['0001'], D = t.VOCAB_DATA, X = t.VOCAB_EXAMPLES['0001'];
    const vocab = new Set(Object.values(D).flatMap(x => x.words.map(y => y.w)));
    // every base has details and is really missing from the lists
    for (const [b, u] of Object.entries(U.words))
      assert.ok(!vocab.has(b) && u.p && !('lv' in u) && u.def && u.uz && u.ex.length === 6 && u.exUz.length === 6 && u.ex.every(Boolean) && u.exUz.every(Boolean), 'details for ' + b);
    // every marked word is underlined, and the sentences read the same as before
    const marked = Object.values(U.marks).flat(2);
    assert.ok(marked.length > 0 && marked.every(([sf, b]) => U.words[b]));
    assert.strictEqual(t.document.querySelectorAll('.entry .unl-word').length, marked.length);
    const e0 = t.document.querySelector('.entry'), w0 = D['0001'].words[0].w;
    assert.deepStrictEqual([...e0.querySelectorAll('.entry-ex')].map(x => x.textContent), X[w0]);
    // clicking one opens "Not in the Word List" with its details
    const u0 = t.document.querySelector('.entry .unl-word'), base = u0.dataset.base, info = U.words[base];
    u0.click();
    const wp = t.document.getElementById('wp'), q = sel => wp.querySelector(sel), qa = sel => [...wp.querySelectorAll(sel)].map(x => x.textContent);
    assert.ok(wp.classList.contains('open'));
    assert.strictEqual(q('#wp-title').textContent, 'Not in the Word List');
    assert.strictEqual(q('.wp-word').textContent, base);
    assert.strictEqual(q('.wp-pos').textContent, info.p);
    assert.ok(!q('.wp-lv') && !/CEFR/.test(wp.textContent), 'no CEFR level');
    assert.strictEqual(q('.wp-def').textContent, info.def);
    assert.strictEqual(q('.wp-tr').textContent, info.uz);
    assert.deepStrictEqual(qa('.wp-ex-lv'), ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    assert.deepStrictEqual(qa('.wp-ex'), info.ex);
    assert.deepStrictEqual(qa('.wp-ex-uz'), info.exUz);
    if ((info.syn || []).length) assert.ok(qa('.wp-rel-label').includes('Synonyms'));
    t.document.dispatchEvent(new t.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.ok(!wp.classList.contains('open'));
    // its synonyms/opposites: a listed one links to its vocabulary entry, an unlisted one is green and opens its details
    const wordTopic = {};
    Object.keys(D).forEach(k => D[k].words.forEach(it => { if (!(it.w in wordTopic)) wordTopic[it.w] = k; }));
    const rels = Object.entries(U.words).flatMap(([b, u]) => ['syn', 'ant'].flatMap(kd => (u[kd] || []).map(r => ({ b, r }))));
    const listedRel = rels.find(x => wordTopic[x.r.w]), greenRel = rels.find(x => !wordTopic[x.r.w] && U.rel && U.rel[x.r.w]);
    assert.ok(listedRel && greenRel, 'popups with a listed and a green synonym');
    t.VocabWordPopup.openUnlisted('0001', listedRel.b);
    const link = [...wp.querySelectorAll('a.wp-rel-w')].find(a => a.textContent === listedRel.r.w);
    assert.ok(link, 'listed synonym is a link');
    assert.strictEqual(link.getAttribute('href'), `topic.html?topic=${wordTopic[listedRel.r.w]}&q=${encodeURIComponent(listedRel.r.w)}`);
    t.VocabWordPopup.openUnlisted('0001', greenRel.b);
    const green = [...wp.querySelectorAll('button.wp-rel-w.unl-rel')].find(x => x.textContent === greenRel.r.w);
    assert.ok(green, 'unlisted synonym is green');
    green.click();
    const gi = U.rel[greenRel.r.w];
    assert.ok(wp.classList.contains('open'));
    assert.strictEqual(q('#wp-title').textContent, 'Not in the Word List');
    assert.strictEqual(q('.wp-word').textContent, greenRel.r.w);
    assert.strictEqual(q('.wp-def').textContent, gi.def);
    assert.deepStrictEqual(qa('.wp-ex-lv'), ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    assert.deepStrictEqual(qa('.wp-ex'), gi.ex);
    assert.deepStrictEqual(qa('.wp-ex-uz'), gi.exUz);
    // every unlisted synonym/opposite has details
    for (const { r } of rels) {
      const lf = wordTopic[r.w] || ['하다', '되다', '스럽다', '시키다', '히', '에', '적'].some(sf => r.w.endsWith(sf) && wordTopic[r.w.slice(0, -sf.length)]);
      assert.ok(lf || U.words[r.w] || (U.rel[r.w] && U.rel[r.w].ex.length === 6 && U.rel[r.w].exUz.length === 6), 'details for ' + r.w);
    }
    t.document.getElementById('wp-close').click();
    // with no level group the original sentence (= B1) is underlined too
    store['vocab-levels'] = '[]';
    t = await load('topic.html?topic=0001');
    D['0001'].words.forEach((it, i) => assert.strictEqual(t.document.querySelectorAll('.entry')[i].querySelectorAll('.unl-word').length, U.marks[it.w][2].length, it.w));
    // TOPIK I · Words 31–60 (0002), 61–90 (0003), 91–120 (0004), 121–150 (0005) and the first 100 new words of 151–180 (0006) as well: every mark underlined, every base and green synonym has details
    store['vocab-levels'] = '["A","B","C"]';
    for (const tk of ['0002', '0003', '0004', '0005', '0006']) {
      t = await load('topic.html?topic=' + tk);
      const U2 = t.VOCAB_UNLISTED[tk], marked2 = Object.values(U2.marks).flat(2);
      assert.ok(marked2.length > 0, tk);
      assert.strictEqual(t.document.querySelectorAll('.entry .unl-word').length, marked2.length, tk);
      for (const [b, u] of Object.entries(U2.words)) {
        assert.ok(!vocab.has(b) && u.p && u.def && u.uz && u.ex.length === 6 && u.exUz.length === 6, 'details for ' + b);
        for (const r of [...(u.syn || []), ...(u.ant || [])]) {
          const lf = wordTopic[r.w] || ['하다', '되다', '스럽다', '시키다', '히', '에', '적'].some(sf => r.w.endsWith(sf) && wordTopic[r.w.slice(0, -sf.length)]);
          assert.ok(lf || U2.words[r.w] || (U2.rel[r.w] && U2.rel[r.w].ex.length === 6), 'details for ' + r.w);
        }
      }
      t.document.querySelector('.entry .unl-word').click();
      assert.strictEqual(t.document.getElementById('wp-title').textContent, 'Not in the Word List');
      t.document.getElementById('wp-close').click();
    }
    store['vocab-levels'] = '[]';
    // other topics (rest of TOPIK I, all of TOPIK II): words that already have an entry are underlined too,
    // and every underlined word opens its details
    store['vocab-levels'] = '["A","B","C"]';
    for (const tk of ['0007', '0100']) {
      t = await load('topic.html?topic=' + tk);
      const U3 = t.VOCAB_UNLISTED[tk], marked3 = Object.values(U3.marks).flat(2);
      assert.ok(marked3.length > 0, tk);
      assert.strictEqual(t.document.querySelectorAll('.entry .unl-word').length, marked3.length, tk);
      for (const [, b] of marked3) assert.ok(U3.words[b] && U3.words[b].ex.length === 6, tk + ' details for ' + b);
      t.document.querySelector('.entry .unl-word').click();
      assert.strictEqual(t.document.getElementById('wp-title').textContent, 'Not in the Word List');
      t.document.getElementById('wp-close').click();
    }
    store['vocab-levels'] = '[]'; }

  // ---- Per-topic data files (topics/NNNN.js, loader.js) ----
  { const h = await load('index.html'), D = h.VOCAB_DATA;
    // one file per topic, each with six example levels and Uzbek translations for every word
    assert.deepStrictEqual(Object.keys(ALL.EX).sort(), Object.keys(D).sort());
    for (const k of Object.keys(D)) for (const it of D[k].words)
      assert.ok(ALL.EX[k][it.w] && ALL.EX[k][it.w].length === 6 && ALL.UZ[k][it.w].length === 6, 'topic file data ' + k + ' ' + it.w);
    // the pages no longer load the big files; the home page loads no topic data until a random word is shown
    for (const page of ['index.html', 'topic.html'])
      assert.ok(!/src="(examples|examples_uz|relations)\.js"/.test(fs.readFileSync(path.join(__dirname, page), 'utf8')), page);
    assert.ok(!h.VOCAB_EXAMPLES, 'home page loads no examples up front');
    h.document.querySelector('[data-random-word]').click();
    await h.VocabRandom.pending;
    assert.strictEqual(Object.keys(h.VOCAB_EXAMPLES).length, 1, 'random card loads just its topic');
    // a topic page loads only its own topic
    const t = await load('topic.html?topic=0057');
    assert.deepStrictEqual(Object.keys(t.VOCAB_EXAMPLES), ['0057']);
    assert.deepStrictEqual(Object.keys(t.VOCAB_RELATIONS), ['0057']); }

  console.log('ALL TESTS PASSED');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
