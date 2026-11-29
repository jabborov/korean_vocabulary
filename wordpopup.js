// Word-details popup for synonyms / opposites, used by topic.html and the random-word card (random.js).
// Load after data.js and loader.js. Usage: VocabWordPopup.open(head, kind, item)
//   head: the word the synonym/opposite belongs to; kind: 'syn' | 'ant';
//   item: the relations.js item {w, uz} — plus {p, def, ex: [A, B, C], exUz: [A, B, C]} for a word not in data.js.
// A word in the vocabulary shows its meaning, translation and A1–C2 examples (loaded from its topic file);
// a word not in the vocabulary is shown green with the details stored in the item.
(function(){
  const DATA = window.VOCAB_DATA || {};
  const LEVELS = ['A1','A2','B1','B2','C1','C2'];
  const wordTopic = {};
  Object.keys(DATA).forEach(k => DATA[k].words.forEach(it => { if(!(it.w in wordTopic)) wordTopic[it.w] = k; }));
  const vocabItem = w => wordTopic[w] ? DATA[wordTopic[w]].words.find(x => x.w === w) : null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const css = `
  .wp-backdrop{ position:fixed; inset:0; z-index:110; background:rgba(0,0,0,.55); display:none; align-items:center; justify-content:center; padding:20px; }
  .wp-backdrop.open{ display:flex; }
  .wp-card{ width:100%; max-width:560px; max-height:90vh; overflow:auto; background:var(--bg); color:var(--text);
    border:1px solid var(--line); border-radius:12px; padding:22px 24px; box-shadow:0 20px 50px var(--shadow); }
  .wp-head{ display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:12px; }
  .wp-origin{ font-family:'JetBrains Mono',monospace; font-size:12.5px; color:var(--muted); }
  .wp-origin b{ font-family:'Noto Sans KR','Inter',sans-serif; font-weight:600; color:var(--text); font-size:14px; }
  .wp-close{ background:none; border:1px solid var(--line); border-radius:6px; color:var(--muted); width:30px; height:30px; cursor:pointer; font-size:16px; line-height:1; flex-shrink:0; }
  .wp-close:hover{ color:var(--text); border-color:var(--text); }
  .wp-top{ display:flex; align-items:baseline; gap:12px; flex-wrap:wrap; margin-bottom:12px; }
  .wp-word{ font-family:'Space Grotesk','Noto Sans KR',sans-serif; font-size:24px; font-weight:600; }
  .wp-extra .wp-word{ color:var(--ok, #3E9B63); }
  .wp-pos{ font-family:'JetBrains Mono',monospace; font-size:12px; color:var(--accent); border:1px solid var(--accent-dim); border-radius:4px; padding:2px 8px; }
  .wp-note{ font-family:'JetBrains Mono',monospace; font-size:11px; color:var(--ok, #3E9B63); border:1px dotted var(--ok, #3E9B63); border-radius:4px; padding:1px 6px; }
  .wp-label{ font-family:'JetBrains Mono',monospace; font-size:11.5px; color:var(--muted); text-transform:uppercase; letter-spacing:.04em; margin:12px 0 3px; }
  .wp-def{ font-size:15px; }
  .wp-tr{ font-size:15px; color:var(--accent); }
  .wp-ex-item + .wp-ex-item{ margin-top:10px; }
  .wp-ex{ display:inline; font-family:'Noto Sans KR','Inter',sans-serif; font-size:16px; line-height:1.7; color:var(--text); }
  .wp-ex::before{ content:"\\201C"; } .wp-ex::after{ content:"\\201D"; }
  .wp-ex-lv, .wp-ex-uz::before{ font-family:'JetBrains Mono',monospace; font-size:12px; color:var(--muted); margin-right:6px; }
  .wp-ex-lv::before{ content:"["; } .wp-ex-lv::after{ content:"]"; }
  .wp-ex-uz{ font-size:13.5px; color:var(--accent); margin-top:4px; }
  .wp-ex-uz::before{ content:"[UZ]"; }
  .wp-link{ display:inline-block; margin-top:16px; font-family:'JetBrains Mono',monospace; font-size:12.5px; color:var(--accent); }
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
    <div class="wp-card" role="dialog" aria-modal="true" aria-labelledby="wp-word">
      <div class="wp-head">
        <span class="wp-origin" id="wp-origin"></span>
        <button class="wp-close" type="button" id="wp-close" aria-label="Close">×</button>
      </div>
      <div class="wp-top">
        <span class="wp-word" id="wp-word"></span>
        <span class="wp-pos" id="wp-pos"></span>
        <span class="wp-note" id="wp-note">not in the word list</span>
      </div>
      <div class="wp-label">English meaning</div><div class="wp-def" id="wp-def"></div>
      <div class="wp-label">Uzbek translation</div><div class="wp-tr" id="wp-tr" lang="uz"></div>
      <div class="wp-label">Examples</div><div id="wp-exs"></div>
      <a class="wp-link" id="wp-link"></a>
    </div>`;
  document.body.appendChild(wp);
  const $ = id => wp.querySelector('#wp-' + id);

  let opener = null, token = 0, pending = Promise.resolve();
  const exList = list => list.filter(e => e.ko).map(e =>
    `<div class="wp-ex-item"><span class="wp-ex-lv">${e.lv}</span><span class="wp-ex">${esc(e.ko)}</span>${e.uz ? `<div class="wp-ex-uz" lang="uz">${esc(e.uz)}</div>` : ''}</div>`).join('');

  // Is this related word missing from the vocabulary (shown green)?
  const isExtra = w => !wordTopic[w];

  function open(head, kind, r){
    if(!r) return pending;
    const it = vocabItem(r.w), k = wordTopic[r.w], my = ++token;
    wp.classList.toggle('wp-extra', !it);
    $('origin').innerHTML = `${kind === 'syn' ? 'Synonym' : 'Opposite'} of <b>${esc(head)}</b>`;
    $('word').textContent = r.w;
    $('pos').textContent = (it ? it.p : r.p) || '';
    $('pos').style.display = $('pos').textContent ? '' : 'none';
    $('note').style.display = it ? 'none' : '';
    $('def').textContent = (it ? it.def : r.def) || '—';
    $('tr').textContent = (it ? it.tr : r.uz) || '—';
    const link = $('link');
    if(it){
      link.style.display = '';
      link.href = `topic.html?topic=${k}&q=${encodeURIComponent(r.w)}`;
      link.textContent = `Open in topic ${k} →`;
      // its A1–C2 sentences live in its own topic file
      const fill = () => {
        if(my !== token) return;
        const ko = ((window.VOCAB_EXAMPLES || {})[k] || {})[r.w] || [], uz = ((window.VOCAB_EXAMPLES_UZ || {})[k] || {})[r.w] || [];
        $('exs').innerHTML = ko.length ? exList(LEVELS.map((lv, j) => ({ lv, ko: ko[j], uz: uz[j] })))
          : exList([{ lv: 'B1', ko: it.ex, uz: '' }]);
      };
      fill();
      pending = (window.loadTopicData ? window.loadTopicData(k) : Promise.resolve()).then(fill);
    } else {
      link.style.display = 'none';
      $('exs').innerHTML = exList(['A', 'B', 'C'].map((lv, j) => ({ lv, ko: (r.ex || [])[j], uz: (r.exUz || [])[j] }))) || '—';
      pending = Promise.resolve();
    }
    if(!wp.classList.contains('open')){ opener = document.activeElement; wp.classList.add('open'); wp.setAttribute('aria-hidden', 'false'); }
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
