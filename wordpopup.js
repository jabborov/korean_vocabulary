// Word-details popup for synonyms / opposites, used by topic.html and the random-word card (random.js).
// Load after data.js and loader.js. Usage: VocabWordPopup.open(head, kind, item, rel)
//   head: the word the synonym/opposite belongs to; kind: 'syn' | 'ant'; item: the clicked relations.js item;
//   rel: head's whole {syn, ant} object from relations.js.
// - A word in the vocabulary opens on its own: meaning, translation, A1–C2 examples (from its topic file), topic link.
// - A word not in the vocabulary (shown green) opens one popup with ALL of head's green synonyms and opposites
//   together, the clicked one first. Their details are stored in the items:
//   {w, uz, p, def, ex: [A1, A2, B1, B2, C1, C2], exUz: [same levels in Uzbek]}.
// Words in the Korean example sentences that are not in the TOPIK I / II lists (window.VOCAB_UNLISTED, from the
// topic files) get a dotted underline: VocabWordPopup.markSentence(topicKey, headword, level, sentence) returns the
// sentence's HTML; clicking an underlined word opens a "Not in the Word List" popup with its part of speech,
// English and Uzbek meanings, synonyms/opposites and A1–C2 examples with Uzbek.
// Its synonyms/opposites: one in the TOPIK lists links to its vocabulary entry; one that is not is green with a
// dotted underline and opens its own details (from `words`, or from `rel`: {p, def, uz, ex, exUz}).
//   VOCAB_UNLISTED[topic] = { marks: {headword: [[[surface, base], …] for A1 … C2]}, rel: {word: {…}},
//                             words: {base: {p, def, uz, syn: [{w, uz}], ant: [{w, uz}], ex: [6], exUz: [6]}} }
(function(){
  const DATA = window.VOCAB_DATA || {};
  const LEVELS = ['A1','A2','B1','B2','C1','C2'];
  const wordTopic = {};
  Object.keys(DATA).forEach(k => DATA[k].words.forEach(it => { if(!(it.w in wordTopic)) wordTopic[it.w] = k; }));
  const vocabItem = w => wordTopic[w] ? DATA[wordTopic[w]].words.find(x => x.w === w) : null;
  const isExtra = w => !wordTopic[w];   // not in the vocabulary -> shown green
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const css = `
  .wp-backdrop{ position:fixed; inset:0; z-index:110; background:rgba(0,0,0,.55); display:none; align-items:center; justify-content:center; padding:20px; }
  .wp-backdrop.open{ display:flex; }
  .wp-card{ width:100%; max-width:580px; max-height:90vh; overflow:auto; background:var(--bg); color:var(--text);
    border:1px solid var(--line); border-radius:12px; padding:22px 24px; box-shadow:0 20px 50px var(--shadow); }
  .wp-head{ display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:8px; }
  .wp-title{ font-family:'JetBrains Mono',monospace; font-size:12.5px; color:var(--muted); }
  .wp-title b{ font-family:'Noto Sans KR','Inter',sans-serif; font-weight:600; color:var(--text); font-size:14px; }
  .wp-close{ background:none; border:1px solid var(--line); border-radius:6px; color:var(--muted); width:30px; height:30px; cursor:pointer; font-size:16px; line-height:1; flex-shrink:0; }
  .wp-close:hover{ color:var(--text); border-color:var(--text); }
  .wp-sec + .wp-sec{ margin-top:20px; padding-top:18px; border-top:1px dashed var(--line); }
  .wp-top{ display:flex; align-items:baseline; gap:10px; flex-wrap:wrap; margin-bottom:4px; }
  .wp-word{ font-family:'Space Grotesk','Noto Sans KR',sans-serif; font-size:23px; font-weight:600; }
  .wp-extra .wp-word{ color:var(--ok, #3E9B63); }
  .wp-pos{ font-family:'JetBrains Mono',monospace; font-size:12px; color:var(--accent); border:1px solid var(--accent-dim); border-radius:4px; padding:2px 8px; }
  .wp-origin{ font-family:'JetBrains Mono',monospace; font-size:12px; color:var(--muted); }
  .wp-origin b{ font-family:'Noto Sans KR','Inter',sans-serif; font-weight:600; color:var(--text); font-size:13.5px; }
  .wp-def{ margin-top:8px; } .wp-exs{ margin-top:12px; }
  .wp-def{ font-size:15px; }
  .wp-tr{ font-size:15px; color:var(--accent); }
  .wp-ex-item + .wp-ex-item{ margin-top:0; }
  .wp-ex-item.new-grp{ margin-top:14px; }
  .wp-ex{ display:inline; font-family:'Noto Sans KR','Inter',sans-serif; font-size:16px; line-height:1.7; color:var(--muted); }
  .wp-ex::before{ content:"\\201C"; } .wp-ex::after{ content:"\\201D"; }
  .wp-ex-lv, .wp-ex-uz::before{ font-family:'JetBrains Mono',monospace; font-size:12px; margin-right:6px; }
  .wp-ex-lv{ color:var(--muted); }
  .wp-ex-uz::before{ color:var(--accent); }
  .wp-ex-lv::before{ content:"["; } .wp-ex-lv::after{ content:"]"; }
  .wp-ex-uz{ font-size:13.5px; color:var(--text); margin-top:4px; }
  .wp-ex-uz::before{ content:"[UZ]"; }
  .wp-rels{ display:flex; flex-wrap:wrap; gap:4px 16px; margin-top:8px; font-size:14px; }
  .wp-rel{ display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 10px; }
  .wp-rel-label{ font-family:'JetBrains Mono',monospace; font-size:11px; text-transform:uppercase; letter-spacing:.04em; color:var(--accent); }
  .wp-rel-w{ font-family:'Noto Sans KR','Inter',sans-serif; }
  a.wp-rel-w, button.wp-rel-w{ font:inherit; font-family:'Noto Sans KR','Inter',sans-serif; color:var(--text); background:none; border:none; padding:0; cursor:pointer;
    -webkit-appearance:none; appearance:none; border-radius:0; text-decoration:none; border-bottom:1.5px dotted var(--muted); padding-bottom:1px; }
  a.wp-rel-w:hover{ color:var(--accent); border-bottom-color:var(--accent); }
  button.wp-rel-w.unl-rel{ color:var(--ok, #3E9B63); border-bottom-color:var(--ok, #3E9B63); }
  button.wp-rel-w.unl-rel:hover{ opacity:.8; }
  .wp-rel-uz{ color:var(--muted); font-size:12.5px; margin-left:3px; }
  /* a word of an example sentence that is not in the TOPIK lists (click: details) */
  .unl-word{ font:inherit; color:inherit; background:none; border:none; padding:0; margin:0; cursor:pointer;
    -webkit-appearance:none; appearance:none; border-radius:0; text-decoration:none; border-bottom:1.5px dotted var(--ok, #3E9B63); padding-bottom:1px; line-height:inherit; }
  .unl-word:hover, .unl-word:focus-visible{ color:var(--ok, #3E9B63); }
  .wp-link{ display:inline-block; margin-top:14px; font-family:'JetBrains Mono',monospace; font-size:12.5px; color:var(--accent); }
  .wp-link:hover{ text-decoration:underline; }
  @media print{ .wp-backdrop{ display:none !important; } }`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const wp = document.createElement('div');
  wp.className = 'wp-backdrop';
  wp.id = 'wp';
  wp.setAttribute('aria-hidden', 'true');
  wp.innerHTML = `
    <div class="wp-card" role="dialog" aria-modal="true" aria-labelledby="wp-title">
      <div class="wp-head">
        <span class="wp-title" id="wp-title"></span>
        <button class="wp-close" type="button" id="wp-close" aria-label="Close">×</button>
      </div>
      <div id="wp-body"></div>
    </div>`;
  document.body.appendChild(wp);
  const $ = id => wp.querySelector('#wp-' + id);

  let opener = null, token = 0, pending = Promise.resolve();
  const kindName = kind => kind === 'syn' ? 'Synonym' : 'Opposite';
  // A1/A2 (B1/B2, C1/C2) sit together; a gap only before a new group A / B / C
  const exList = list => list.filter(e => e.ko).map((e, i, all) =>
    `<div class="wp-ex-item${i && e.lv[0] !== all[i - 1].lv[0] ? ' new-grp' : ''}"><span class="wp-ex-lv">${e.lv}</span><span class="wp-ex">${esc(e.ko)}</span>${e.uz ? `<div class="wp-ex-uz" lang="uz">${esc(e.uz)}</div>` : ''}</div>`).join('');
  // Example sentences of a stored item: six levels (A1–C2); an older three-sentence item is labelled A, B, C.
  const levelsOf = n => n === 3 ? ['A', 'B', 'C'] : LEVELS;
  function section({ w, p, def, tr, head, kind, exs, link }){
    return `<div class="wp-sec">
      <div class="wp-top"><span class="wp-word">${esc(w)}</span>${p ? `<span class="wp-pos">${esc(p)}</span>` : ''}
        <span class="wp-origin">${kindName(kind)} of <b>${esc(head)}</b></span></div>
      <div class="wp-def">${esc(def || '—')}</div>
      <div class="wp-tr" lang="uz">${esc(tr || '—')}</div>
      <div class="wp-exs">${exs || '—'}</div>
      ${link ? `<a class="wp-link" href="${link.href}">${esc(link.text)}</a>` : ''}
    </div>`;
  }

  function open(head, kind, r, rel){
    if(!r) return pending;
    const my = ++token, it = vocabItem(r.w);
    wp.classList.toggle('wp-extra', !it);
    if(it){
      // a vocabulary word: on its own; its A1–C2 sentences live in its own topic file
      const k = wordTopic[r.w];
      $('title').innerHTML = `${kindName(kind)} of <b>${esc(head)}</b>`;
      const fill = () => {
        if(my !== token) return;
        const ko = ((window.VOCAB_EXAMPLES || {})[k] || {})[r.w] || [], uz = ((window.VOCAB_EXAMPLES_UZ || {})[k] || {})[r.w] || [];
        const exs = ko.length ? exList(LEVELS.map((lv, j) => ({ lv, ko: ko[j], uz: uz[j] }))) : exList([{ lv: 'B1', ko: it.ex, uz: '' }]);
        $('body').innerHTML = section({ w: r.w, p: it.p, def: it.def, tr: it.tr, head, kind, exs,
          link: { href: `topic.html?topic=${k}&q=${encodeURIComponent(r.w)}`, text: `Open in topic ${k} →` } });
      };
      fill();
      pending = (window.loadTopicData ? window.loadTopicData(k) : Promise.resolve()).then(fill);
    } else {
      // words not in the vocabulary: all of head's green synonyms and opposites together, the clicked one first
      const all = [];
      ['syn', 'ant'].forEach(kd => ((rel || {})[kd] || []).forEach(x => { if(isExtra(x.w)) all.push({ kind: kd, x }); }));
      if(!all.some(e => e.x === r)) all.unshift({ kind, x: r });
      all.sort((a, b) => (b.x === r) - (a.x === r));
      $('title').innerHTML = all.length > 1
        ? `${all.length} words not in the word list · related to <b>${esc(head)}</b>`
        : `Not in the word list · related to <b>${esc(head)}</b>`;
      $('body').innerHTML = all.map(({ kind: kd, x }) => {
        const lv = levelsOf((x.ex || []).length);
        return section({ w: x.w, p: x.p, def: x.def, tr: x.uz, head, kind: kd,
          exs: exList(lv.map((l, j) => ({ lv: l, ko: (x.ex || [])[j], uz: (x.exUz || [])[j] }))) });
      }).join('');
      pending = Promise.resolve();
    }
    if(!wp.classList.contains('open')){ opener = document.activeElement; wp.classList.add('open'); wp.setAttribute('aria-hidden', 'false'); }
    wp.querySelector('.wp-card').scrollTop = 0;
    $('close').focus();
    return pending;
  }
  // ----- Words not in the TOPIK lists, inside the example sentences -----
  const unlisted = k => ((window.VOCAB_UNLISTED || {})[k]) || {};
  // HTML of a Korean sentence with its unlisted words underlined. level: 0–5 (A1–C2); the original
  // sentence of a word is its B1 sentence, so it uses level 2.
  function markSentence(k, head, level, text){
    const U = unlisted(k), marks = (((U.marks || {})[head]) || [])[level] || [], words = U.words || {};
    text = String(text == null ? '' : text);
    const spans = [];
    marks.forEach(([surface, base]) => {
      if(!surface || !words[base]) return;
      for(let p = text.indexOf(surface); p >= 0; p = text.indexOf(surface, p + 1)){
        if(!spans.some(x => p < x.e && p + surface.length > x.s)){ spans.push({ s: p, e: p + surface.length, base }); break; }
      }
    });
    spans.sort((a, b) => a.s - b.s);
    let html = '', at = 0;
    spans.forEach(x => {
      html += esc(text.slice(at, x.s)) +
        `<button type="button" class="unl-word" data-topic="${esc(k)}" data-base="${esc(x.base)}" title="Not in the word list: ${esc(x.base)}">${esc(text.slice(x.s, x.e))}</button>`;
      at = x.e;
    });
    return html + esc(text.slice(at));
  }
  // A word in the TOPIK lists, or its listed stem (표현하다 -> 표현, 나중에 -> 나중); null if not listed.
  function listedForm(w){
    if(wordTopic[w]) return w;
    for(const suf of ['하다', '되다', '스럽다', '시키다', '히', '에', '적'])
      if(w.length > suf.length && w.endsWith(suf) && wordTopic[w.slice(0, -suf.length)]) return w.slice(0, -suf.length);
    return null;
  }
  // Details of a word that is not in the lists: an underlined base word, or one of their synonyms/opposites.
  const unlistedInfo = (k, w) => (unlisted(k).words || {})[w] || (unlisted(k).rel || {})[w] || null;
  function relWord(k, r){
    const uzHtml = r.uz ? `<span class="wp-rel-uz">${esc(r.uz)}</span>` : '';
    const lf = listedForm(r.w);
    if(lf) return `<span><a class="wp-rel-w" href="topic.html?topic=${wordTopic[lf]}&q=${encodeURIComponent(lf)}" title="Open ${esc(lf)} in topic ${wordTopic[lf]}">${esc(r.w)}</a>${uzHtml}</span>`;
    if(unlistedInfo(k, r.w)) return `<span><button type="button" class="wp-rel-w unl-rel" data-topic="${esc(k)}" data-word="${esc(r.w)}" title="Not in the word list: show details">${esc(r.w)}</button>${uzHtml}</span>`;
    return `<span class="wp-rel-w">${esc(r.w)}${uzHtml}</span>`;
  }
  function openUnlisted(k, base){
    const u = unlistedInfo(k, base);
    if(!u) return pending;
    ++token;
    wp.classList.add('wp-extra');
    $('title').textContent = 'Not in the Word List';
    const rels = ['syn', 'ant'].map(kd => (u[kd] || []).length ? `<div class="wp-rel"><span class="wp-rel-label">${kd === 'syn' ? 'Synonyms' : 'Opposites'}</span>` +
      u[kd].map(r => relWord(k, r)).join('') + '</div>' : '').join('');
    const exs = exList(LEVELS.map((lv, j) => ({ lv, ko: (u.ex || [])[j], uz: (u.exUz || [])[j] })));
    $('body').innerHTML = `<div class="wp-sec">
      <div class="wp-top"><span class="wp-word">${esc(base)}</span>${u.p ? `<span class="wp-pos">${esc(u.p)}</span>` : ''}</div>
      <div class="wp-def">${esc(u.def || '—')}</div>
      <div class="wp-tr" lang="uz">${esc(u.uz || '—')}</div>
      ${rels ? `<div class="wp-rels">${rels}</div>` : ''}
      <div class="wp-exs">${exs || '—'}</div>
    </div>`;
    if(!wp.classList.contains('open')){ opener = document.activeElement; wp.classList.add('open'); wp.setAttribute('aria-hidden', 'false'); }
    wp.querySelector('.wp-card').scrollTop = 0;
    $('close').focus();
    pending = Promise.resolve();
    return pending;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.unl-word');
    if(b){ e.preventDefault(); openUnlisted(b.dataset.topic, b.dataset.base); return; }
    // a green synonym/opposite inside the popup: its own details, in the same popup
    const g = e.target.closest && e.target.closest('.unl-rel');
    if(g){ e.preventDefault(); openUnlisted(g.dataset.topic, g.dataset.word); }
  });

  function close(){
    wp.classList.remove('open'); wp.setAttribute('aria-hidden', 'true');
    if(opener && opener.focus) opener.focus();
  }
  $('close').addEventListener('click', close);
  wp.addEventListener('click', e => { if(e.target === wp) close(); });
  // Capture phase: Escape closes only this popup, not the random-word card underneath it.
  window.addEventListener('keydown', e => {
    if(e.key === 'Escape' && wp.classList.contains('open')){ e.stopPropagation(); close(); }
  }, true);

  window.VocabWordPopup = { open, close, isExtra, markSentence, openUnlisted, get pending(){ return pending; } };
})();
