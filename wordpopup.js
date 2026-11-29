// Word-details popup for synonyms / opposites, used by topic.html and the random-word card (random.js).
// Load after data.js and loader.js. Usage: VocabWordPopup.open(head, kind, item, rel)
//   head: the word the synonym/opposite belongs to; kind: 'syn' | 'ant'; item: the clicked relations.js item;
//   rel: head's whole {syn, ant} object from relations.js.
// - A word in the vocabulary opens on its own: meaning, translation, A1–C2 examples (from its topic file), topic link.
// - A word not in the vocabulary (shown green) opens one popup with ALL of head's green synonyms and opposites
//   together, the clicked one first. Their details are stored in the items:
//   {w, uz, p, def, ex: [A1, A2, B1, B2, C1, C2], exUz: [same levels in Uzbek]}.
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
  .wp-label{ font-family:'JetBrains Mono',monospace; font-size:11.5px; color:var(--muted); text-transform:uppercase; letter-spacing:.04em; margin:10px 0 3px; }
  .wp-def{ font-size:15px; }
  .wp-tr{ font-size:15px; color:var(--accent); }
  .wp-ex-item + .wp-ex-item{ margin-top:10px; }
  .wp-ex{ display:inline; font-family:'Noto Sans KR','Inter',sans-serif; font-size:16px; line-height:1.7; color:var(--text); }
  .wp-ex::before{ content:"\\201C"; } .wp-ex::after{ content:"\\201D"; }
  .wp-ex-lv, .wp-ex-uz::before{ font-family:'JetBrains Mono',monospace; font-size:12px; margin-right:6px; }
  .wp-ex-lv{ color:var(--text); }
  .wp-ex-uz::before{ color:var(--accent); }
  .wp-ex-lv::before{ content:"["; } .wp-ex-lv::after{ content:"]"; }
  .wp-ex-uz{ font-size:13.5px; color:var(--accent); margin-top:4px; }
  .wp-ex-uz::before{ content:"[UZ]"; }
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
  const exList = list => list.filter(e => e.ko).map(e =>
    `<div class="wp-ex-item"><span class="wp-ex-lv">${e.lv}</span><span class="wp-ex">${esc(e.ko)}</span>${e.uz ? `<div class="wp-ex-uz" lang="uz">${esc(e.uz)}</div>` : ''}</div>`).join('');
  // Example sentences of a stored item: six levels (A1–C2); an older three-sentence item is labelled A, B, C.
  const levelsOf = n => n === 3 ? ['A', 'B', 'C'] : LEVELS;
  function section({ w, p, def, tr, head, kind, exs, link }){
    return `<div class="wp-sec">
      <div class="wp-top"><span class="wp-word">${esc(w)}</span>${p ? `<span class="wp-pos">${esc(p)}</span>` : ''}
        <span class="wp-origin">${kindName(kind)} of <b>${esc(head)}</b></span></div>
      <div class="wp-label">English meaning</div><div class="wp-def">${esc(def || '—')}</div>
      <div class="wp-label">Uzbek translation</div><div class="wp-tr" lang="uz">${esc(tr || '—')}</div>
      <div class="wp-label">Examples</div><div class="wp-exs">${exs || '—'}</div>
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

  window.VocabWordPopup = { open, close, isExtra, get pending(){ return pending; } };
})();
