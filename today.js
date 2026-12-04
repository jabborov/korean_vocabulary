// Today: words picked for daily review with the "☆ Today" button on the word cards (topic.html).
// Saved in localStorage 'vocab-today' as word ids ("0001|가게"), the same ids as the learning status.
// On the home page the "★ Today" button (#today-open) opens the list: each word with its meaning, Uzbek
// translation, synonyms/opposites, example sentences of the chosen level groups (A / B / C, shared with the
// topic pages) with Uzbek translations, and its learning status. Clear removes all words; Copy URL gives a
// link (index.html?today=id~id~…) that opens the same list on another device.
// Load after data.js, loader.js and wordpopup.js.
(function(){
  const KEY = 'vocab-today';
  const DATA = window.VOCAB_DATA || {};
  const LEVELS = ['A1','A2','B1','B2','C1','C2'];
  const GROUPS = ['A','B','C'];

  function getList(){
    try{ const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; }
    catch(e){ return []; }
  }
  function setList(list){ try{ localStorage.setItem(KEY, JSON.stringify(list)); }catch(e){} }
  function has(id){ return getList().includes(id); }
  function toggle(id){ const l = getList(); setList(l.includes(id) ? l.filter(x => x !== id) : l.concat(id)); return !l.includes(id); }
  window.VocabToday = { getList, setList, has, toggle };

  const openBtn = document.getElementById('today-open');
  if(!openBtn) return;                     // the list itself is on the home page only

  // ----- Word lookup: id -> { topicKey, title, item } -----
  const byId = {};
  Object.keys(DATA).forEach(k => DATA[k].words.forEach(item => { byId[`${k}|${item.w}`] = { topicKey: k, title: DATA[k].title, item }; }));
  const known = list => list.filter((id, i) => byId[id] && list.indexOf(id) === i);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const style = document.createElement('style');
  style.textContent = `
  .today-count{ font-size:11.5px; margin-left:4px; opacity:.85; }
  .td-backdrop{ position:fixed; inset:0; z-index:100; background:rgba(0,0,0,.55); display:none; align-items:center; justify-content:center; padding:20px; }
  .td-backdrop.open{ display:flex; }
  .td-card{ position:relative; width:100%; max-width:720px; max-height:90vh; display:flex; flex-direction:column;
    background:var(--bg); color:var(--text); border:1px solid var(--line); border-radius:12px; box-shadow:0 20px 50px var(--shadow); }
  .td-head{ display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;
    padding:18px 64px 14px 22px; border-bottom:1px solid var(--line); }
  .td-title{ font-family:'Space Grotesk',sans-serif; font-size:22px; font-weight:600; }
  .td-n{ font-family:'JetBrains Mono',monospace; font-size:13px; font-weight:400; color:var(--muted); margin-left:8px; }
  .td-tools{ display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
  .td-levels{ display:flex; gap:4px; margin-right:4px; }
  .td-lv, .td-btn{ font-family:'JetBrains Mono',monospace; font-size:12.5px; background:none; border-radius:6px; cursor:pointer; white-space:nowrap; }
  .td-lv{ color:var(--muted); border:1px solid var(--line); min-width:30px; height:28px; padding:0 8px; }
  .td-lv:hover{ color:var(--text); border-color:var(--text); }
  .td-lv.active{ color:var(--accent); border-color:var(--accent); }
  .td-btn{ color:var(--accent); border:1px solid var(--accent); padding:5px 12px; }
  .td-btn:hover{ background:var(--accent-dim); }
  .td-btn:disabled{ opacity:.4; cursor:default; background:none; }
  .td-close{ position:absolute; top:16px; right:18px; background:none; border:1px solid var(--line); border-radius:6px; color:var(--muted);
    width:30px; height:30px; cursor:pointer; font-size:16px; line-height:1; }
  .td-close:hover{ color:var(--text); border-color:var(--text); }
  .td-share{ padding:12px 22px; border-bottom:1px solid var(--line); font-size:13px; color:var(--muted); }
  .td-share input{ width:100%; font-family:'JetBrains Mono',monospace; font-size:12px; color:var(--text); background:none;
    border:1px solid var(--line); border-radius:6px; padding:6px 8px; margin-bottom:6px; }
  .td-list{ overflow:auto; padding:6px 22px 18px; }
  .td-empty{ color:var(--muted); text-align:center; padding:36px 0; font-size:14.5px; }
  .td-item{ padding:14px 0; border-bottom:1px dashed var(--line); }
  .td-item:last-child{ border-bottom:none; }
  .td-item.is-memorized, .td-item.is-weak, .td-item.is-learn{ padding-left:12px; border-left:3px solid; }
  .td-item.is-memorized{ border-left-color:var(--ok, #6CC08B); }
  .td-item.is-weak{ border-left-color:var(--weak, #E5766B); }
  .td-item.is-learn{ border-left-color:var(--accent); }
  .td-top{ display:flex; align-items:baseline; gap:10px; flex-wrap:wrap; margin-bottom:6px; }
  .td-word{ font-family:'Space Grotesk','Noto Sans KR',sans-serif; font-size:19px; font-weight:600; color:var(--text); }
  .td-word:hover{ color:var(--accent); }
  .td-pos{ font-family:'JetBrains Mono',monospace; font-size:12px; color:var(--accent); border:1px solid var(--accent-dim); border-radius:4px; padding:1px 7px; }
  .td-related{ display:inline-flex; flex-wrap:wrap; gap:4px 10px; font-size:13.5px; }
  .td-rel-label{ font-family:'JetBrains Mono',monospace; font-size:11px; text-transform:uppercase; letter-spacing:.04em; color:var(--accent); }
  .td-rel-word{ font:inherit; font-family:'Noto Sans KR','Inter',sans-serif; color:var(--text); background:none; border:none; padding:0; cursor:pointer;
    -webkit-appearance:none; appearance:none; border-radius:0; text-decoration:none; border-bottom:1.5px dotted var(--muted); padding-bottom:1px; }
  .td-rel-word:hover{ color:var(--accent); }
  .td-rel-word.td-rel-extra{ color:var(--ok, #3E9B63); border-bottom-color:var(--ok, #3E9B63); }
  .td-rel-word .td-rel-uz{ color:var(--muted); font-size:12.5px; margin-left:3px; }
  .td-remove{ margin-left:auto; background:none; border:1px solid var(--line); border-radius:6px; color:var(--muted);
    font-size:12px; padding:2px 8px; cursor:pointer; font-family:'JetBrains Mono',monospace; }
  .td-remove:hover{ color:var(--text); border-color:var(--text); }
  .td-en{ font-size:15px; margin-bottom:2px; }
  .td-uz{ font-size:14px; color:var(--accent); margin-bottom:8px; }
  .td-ex-item.new-grp{ margin-top:12px; }
  .td-ex{ display:inline; font-family:'Noto Sans KR','Inter',sans-serif; font-size:15px; line-height:1.7; color:var(--muted); }
  .td-ex::before{ content:"\\201C"; } .td-ex::after{ content:"\\201D"; }
  .td-ex-lv{ font-family:'JetBrains Mono',monospace; font-size:12px; color:var(--muted); margin-right:6px; }
  .td-ex-lv::before{ content:"["; } .td-ex-lv::after{ content:"]"; }
  .td-ex-uz{ font-size:13.5px; color:var(--text); margin-top:2px; }
  .td-ex-uz::before{ content:"[UZ]"; font-family:'JetBrains Mono',monospace; font-size:12px; color:var(--accent); margin-right:6px; }
  .td-actions{ display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-top:10px; }
  .td-status{ display:flex; flex-wrap:wrap; gap:6px; }
  .td-st{ font-family:'JetBrains Mono',monospace; font-size:12px; color:var(--muted); background:none; border:1px solid var(--line); border-radius:6px; padding:3px 9px; cursor:pointer; }
  .td-st:hover{ color:var(--text); border-color:var(--text); }
  .td-st.active[data-status="memorized"]{ color:var(--ok, #6CC08B); border-color:var(--ok, #6CC08B); }
  .td-st.active[data-status="weak"]{ color:var(--weak, #E5766B); border-color:var(--weak, #E5766B); }
  .td-st.active[data-status="learn"]{ color:var(--accent); border-color:var(--accent); }
  .td-src{ font-family:'JetBrains Mono',monospace; font-size:11.5px; color:var(--muted); }
  @media (max-width:600px){ .td-backdrop{ padding:10px; } .td-head, .td-list{ padding-left:14px; } .td-list{ padding-right:14px; } }
  @media print{ .td-backdrop{ display:none !important; } }`;
  document.head.appendChild(style);

  const backdrop = document.createElement('div');
  backdrop.className = 'td-backdrop';
  backdrop.innerHTML = `
    <div class="td-card" role="dialog" aria-modal="true" aria-labelledby="td-title">
      <div class="td-head">
        <h2 class="td-title" id="td-title">★ Today<span class="td-n" id="td-n"></span></h2>
        <div class="td-tools">
          <div class="td-levels" id="td-levels" role="group" aria-label="Example sentence CEFR level"></div>
          <button class="td-btn" type="button" id="td-copy" title="Copy a link that opens this list on another device">⧉ Copy URL</button>
          <button class="td-btn" type="button" id="td-clear" title="Remove all words from the Today list">Clear</button>
        </div>
        <button class="td-close" type="button" id="td-close" aria-label="Close">×</button>
      </div>
      <div class="td-share" id="td-share" hidden>
        <input type="text" id="td-url" readonly aria-label="Link to this Today list">
        <div id="td-msg"></div>
      </div>
      <div class="td-list" id="td-list"></div>
    </div>`;
  document.body.appendChild(backdrop);
  const $ = id => backdrop.querySelector('#' + id);

  // ----- Level groups A / B / C: 'vocab-levels', shared with the topic pages and the random card -----
  function getGroups(){
    let v = null;
    try{ v = JSON.parse(localStorage.getItem('vocab-levels')); }catch(e){}
    if(!Array.isArray(v)){
      let old = null;
      try{ old = JSON.parse(localStorage.getItem('vocab-level')); }catch(e){}
      v = LEVELS.includes(old) ? [old[0]] : [];
    }
    return GROUPS.filter(g => v.includes(g));
  }
  GROUPS.forEach(g => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'td-lv'; b.dataset.level = g; b.textContent = g;
    b.title = `Show ${g}1 and ${g}2 example sentences (can be combined; all off shows the original sentence)`;
    $('td-levels').appendChild(b);
  });
  function syncLevels(){
    const on = getGroups();
    $('td-levels').querySelectorAll('.td-lv').forEach(b => {
      const a = on.includes(b.dataset.level);
      b.classList.toggle('active', a);
      b.setAttribute('aria-pressed', a ? 'true' : 'false');
    });
  }

  // ----- Learning status: 'vocab-status' (word id -> status), shared with the topic pages -----
  const STATUSES = [{ key: 'memorized', label: 'Memorized' }, { key: 'weak', label: 'Weak' }, { key: 'learn', label: 'Need to Learn' }];
  function getStatusMap(){
    try{ const v = JSON.parse(localStorage.getItem('vocab-status')); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
    catch(e){ return {}; }
  }
  function applyStatus(div, status){
    STATUSES.forEach(s => div.classList.toggle(`is-${s.key}`, s.key === status));
    div.querySelectorAll('.td-st').forEach(b => {
      const on = b.dataset.status === status;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  const part = (name, k) => ((window[name] || {})[k]) || {};
  const relOf = e => part('VOCAB_RELATIONS', e.topicKey)[e.item.w] || {};
  // Sentences of the chosen level groups with their Uzbek translations; none chosen: the original sentence.
  function examplesOf(e){
    const groups = getGroups(), ko = part('VOCAB_EXAMPLES', e.topicKey)[e.item.w], uz = part('VOCAB_EXAMPLES_UZ', e.topicKey)[e.item.w] || [];
    const list = groups.length && ko ? LEVELS.map((lv, i) => ({ lv, ko: ko[i], uz: uz[i] || '' })).filter(x => groups.includes(x.lv[0]) && x.ko) : [];
    return list.length ? list : [{ lv: '', ko: e.item.ex, uz: '' }];
  }

  function itemHTML(id){
    const e = byId[id], it = e.item, rel = relOf(e);
    const relRow = (label, kind) => (rel[kind] || []).length ? `<span class="td-rel-label">${label}</span>` + rel[kind].map((r, i) =>
      `<button type="button" class="td-rel-word${window.VocabWordPopup && window.VocabWordPopup.isExtra(r.w) ? ' td-rel-extra' : ''}" data-kind="${kind}" data-i="${i}">${esc(r.w)}${r.uz ? `<span class="td-rel-uz">${esc(r.uz)}</span>` : ''}</button>`).join('') : '';
    const related = relRow('Synonyms', 'syn') + relRow('Opposites', 'ant');
    const exs = examplesOf(e).map((x, i, all) =>
      `<div class="td-ex-item${i && x.lv[0] !== all[i - 1].lv[0] ? ' new-grp' : ''}">${x.lv ? `<span class="td-ex-lv">${x.lv}</span>` : ''}<span class="td-ex">${window.VocabWordPopup ? window.VocabWordPopup.markSentence(e.topicKey, it.w, x.lv ? LEVELS.indexOf(x.lv) : 2, x.ko) : esc(x.ko)}</span>` +
      (x.uz ? `<div class="td-ex-uz" lang="uz">${esc(x.uz)}</div>` : '') + '</div>').join('');
    return `<div class="td-item" data-id="${esc(id)}">
      <div class="td-top">
        <a class="td-word" href="topic.html?topic=${e.topicKey}&q=${encodeURIComponent(it.w)}" title="Open in its topic">${esc(it.w)}</a>
        <span class="td-pos">${esc(it.p)}</span>
        ${related ? `<span class="td-related">${related}</span>` : ''}
        <button class="td-remove" type="button" title="Remove this word from Today">× Remove</button>
      </div>
      ${it.tr ? `<div class="td-en">${esc(it.def)}</div>` : ''}
      <div class="td-uz" lang="uz">${esc(it.tr || it.def)}</div>
      <div class="td-exs">${exs}</div>
      <div class="td-actions">
        <div class="td-status" role="group" aria-label="Learning status">
          ${STATUSES.map(s => `<button type="button" class="td-st" data-status="${s.key}" aria-pressed="false">${s.label}</button>`).join('')}
        </div>
        <div class="td-src">${e.topicKey} · ${esc(e.title)}</div>
      </div>
    </div>`;
  }

  function render(){
    const list = known(getList());
    $('td-n').textContent = `${list.length} word${list.length === 1 ? '' : 's'}`;
    $('td-copy').disabled = $('td-clear').disabled = !list.length;
    $('td-list').innerHTML = list.length ? list.map(itemHTML).join('')
      : '<div class="td-empty">No words yet. Open a topic and press <b>☆ Today</b> on a word to add it here.</div>';
    const map = getStatusMap();
    $('td-list').querySelectorAll('.td-item').forEach(div => applyStatus(div, map[div.dataset.id] || null));
    syncLevels();
  }
  // Re-render without moving the list: the word in the middle of the list stays where it was.
  function renderKeepPosition(){
    const box = $('td-list'), r = box.getBoundingClientRect(), mid = r.top + r.height / 2;
    const items = [...box.querySelectorAll('.td-item')];
    const i = items.findIndex(x => x.getBoundingClientRect().bottom > mid);
    const before = i >= 0 ? items[i].getBoundingClientRect().top : 0;
    render();
    const after = i >= 0 ? box.querySelectorAll('.td-item')[i] : null;
    if(after) box.scrollTop += after.getBoundingClientRect().top - before;
  }
  // The listed words' topic files hold their A1–C2 sentences and synonyms: load them, then show them.
  let pending = Promise.resolve();
  function loadTopics(){
    if(!window.loadTopicData) return pending;
    const keys = [...new Set(known(getList()).map(id => byId[id].topicKey))];
    pending = Promise.all(keys.map(k => window.loadTopicData(k))).then(() => { if(backdrop.classList.contains('open')) renderKeepPosition(); });
    return pending;
  }

  function updateCount(){
    const n = known(getList()).length;
    let c = openBtn.querySelector('.today-count');
    if(!c){ c = document.createElement('span'); c.className = 'today-count'; openBtn.appendChild(c); }
    c.textContent = n ? `(${n})` : '';
  }

  let opener = null;
  function open(){
    $('td-share').hidden = true;
    render();
    loadTopics();
    if(!backdrop.classList.contains('open')){
      opener = document.activeElement;
      backdrop.classList.add('open');
      $('td-close').focus();
    }
    return pending;
  }
  function close(){
    backdrop.classList.remove('open');
    if(opener && opener.focus) opener.focus();
  }

  // Link that opens this list: <this page>?today=id~id~…
  const shareUrl = () => location.href.split(/[?#]/)[0] + '?today=' + known(getList()).map(encodeURIComponent).join('~');
  function copyText(text){
    if(navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise((resolve, reject) => {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try{ ok = document.execCommand('copy'); }catch(e){}
      ta.remove();
      ok ? resolve() : reject();
    });
  }

  openBtn.addEventListener('click', open);
  $('td-close').addEventListener('click', close);
  backdrop.addEventListener('click', e => { if(e.target === backdrop) close(); });
  // (the word popup handles its own Escape first and stops it, so Escape there leaves this list open)
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && backdrop.classList.contains('open')) close(); });

  $('td-levels').addEventListener('click', e => {
    const b = e.target.closest('.td-lv');
    if(!b) return;
    const on = getGroups(), g = b.dataset.level;
    const next = GROUPS.filter(x => x === g ? !on.includes(x) : on.includes(x));
    try{ localStorage.setItem('vocab-levels', JSON.stringify(next)); }catch(err){}
    renderKeepPosition();
  });
  $('td-list').addEventListener('click', e => {
    const st = e.target.closest('.td-st'), rm = e.target.closest('.td-remove'), rw = e.target.closest('.td-rel-word');
    const div = e.target.closest('.td-item');
    if(!div) return;
    const id = div.dataset.id;
    if(st){                                 // Memorized / Weak / Need to Learn: click again to clear
      const map = getStatusMap(), next = map[id] === st.dataset.status ? null : st.dataset.status;
      if(next) map[id] = next; else delete map[id];
      try{ localStorage.setItem('vocab-status', JSON.stringify(map)); }catch(err){}
      applyStatus(div, next);
    } else if(rm){
      setList(getList().filter(x => x !== id));
      render(); updateCount();
    } else if(rw && window.VocabWordPopup){
      const rel = relOf(byId[id]);
      window.VocabWordPopup.open(byId[id].item.w, rw.dataset.kind, (rel[rw.dataset.kind] || [])[+rw.dataset.i], rel);
    }
  });
  $('td-clear').addEventListener('click', () => {
    const n = known(getList()).length;
    if(!n || !confirm(`Remove all ${n} word${n === 1 ? '' : 's'} from the Today list?`)) return;
    setList([]);
    $('td-share').hidden = true;
    render(); updateCount();
  });
  $('td-copy').addEventListener('click', () => {
    const url = shareUrl(), input = $('td-url'), msg = $('td-msg');
    $('td-share').hidden = false;
    input.value = url;
    const note = location.protocol === 'file:' ? ' This page is opened from a file, so the link works only on this computer; copy it from the published website to use it on another device.' : '';
    return copyText(url).then(() => { msg.textContent = 'Link copied. Open it on another device to see the same list.' + note; },
                              () => { input.select(); msg.textContent = 'Could not copy automatically — select the link above and copy it.' + note; });
  });

  // Keep the count right when the list changes in another tab or when coming back from a topic page.
  window.addEventListener('storage', e => {
    if(e.key === KEY) updateCount();
    if([KEY, 'vocab-levels', 'vocab-status'].includes(e.key) && backdrop.classList.contains('open')) renderKeepPosition();
  });
  window.addEventListener('pageshow', updateCount);

  // ----- Opened from a shared link: ?today=id~id~… -----
  const params = new URLSearchParams(location.search);
  if(params.has('today')){
    const shared = known((params.get('today') || '').split('~').filter(Boolean));
    const mine = known(getList());
    if(shared.length && shared.join('~') !== mine.join('~')){
      if(!mine.length || confirm(`This link has a Today list of ${shared.length} word${shared.length === 1 ? '' : 's'}.\n\n` +
          `OK: replace your Today list (${mine.length} word${mine.length === 1 ? '' : 's'}) with it.\n` +
          `Cancel: add the shared words to your list.`)) setList(shared);
      else setList(mine.concat(shared.filter(id => !mine.includes(id))));
    }
    params.delete('today');
    const rest = params.toString();
    try{ history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash); }catch(e){}
    updateCount();
    open();
  } else updateCount();

  window.VocabToday = { getList, setList, has, toggle, open, close, get pending(){ return pending; } };
})();
