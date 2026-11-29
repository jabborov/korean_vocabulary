// "Last word" bookmark, shared by index.html and topic.html. Load after data.js.
// A learner marks one word as the "Last word" (the button on each word card in topic.html).
// It is saved in localStorage 'vocab-last-word' as "topic|word" (e.g. "0001|가게").
// Every [data-last-word] button jumps to that word: on its own topic page it scrolls to the card,
// anywhere else it opens topic.html?topic=NNNN#last, which scrolls to it after loading.
(function(){
  const KEY = 'vocab-last-word';
  const DATA = window.VOCAB_DATA || {};

  // The saved word, or null if none is saved or it no longer exists in data.js.
  function get(){
    let id = null;
    try{ id = localStorage.getItem(KEY); }catch(e){}
    if(!id || id.indexOf('|') < 0) return null;
    const topic = id.slice(0, id.indexOf('|')), w = id.slice(id.indexOf('|') + 1);
    if(!DATA[topic] || !DATA[topic].words.some(x => x.w === w)) return null;
    return { id, topic, w };
  }
  function set(id){
    try{ if(id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); }catch(e){}
    refresh();
  }
  // Buttons are disabled until a word is marked; the tooltip names the word.
  function refresh(){
    const last = get();
    document.querySelectorAll('[data-last-word]').forEach(b => {
      b.disabled = !last;
      b.title = last ? `Go to ${last.w} (topic ${last.topic})` : 'No last word yet: mark one with the “Last word” button on a word card';
    });
  }

  const style = document.createElement('style');
  style.textContent = `[data-last-word]:disabled{ opacity:.45; cursor:not-allowed; }
  @media print{ [data-last-word]{ display:none !important; } }`;
  document.head.appendChild(style);

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-last-word]');
    if(!b) return;
    e.preventDefault();
    const last = get();
    if(!last) return;
    // already on that topic's page: scroll there without reloading
    if(window.VocabGotoLast && window.VocabGotoLast(last)) return;
    window.location.href = `topic.html?topic=${last.topic}#last`;
  });
  window.addEventListener('storage', e => { if(e.key === KEY) refresh(); });   // marked in another tab
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh); else refresh();

  window.VocabLastWord = { get, set, refresh };
})();
