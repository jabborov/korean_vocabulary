// Display toggles shared by index.html and topic.html (load after the page's own styles):
//   ⇄ Synonyms  — show or hide synonyms/opposites (topic cards, random-word card, Today list)
//   文 Translate — show or hide the Uzbek translation under the example sentences (everywhere)
// Both are on by default. The state is saved in localStorage 'vocab-related' / 'vocab-translate' ('on' | 'off')
// and applied as <html data-related="off"> / <html data-translate="off">. Each page's head script sets these
// before the first paint, so nothing flashes. Buttons: <button data-toggle="related|translate">.
(function(){
  const KEYS = { related: 'vocab-related', translate: 'vocab-translate' };
  const root = document.documentElement;
  const isOn = name => root.getAttribute('data-' + name) !== 'off';

  const style = document.createElement('style');
  style.textContent = `
  [data-related="off"] .entry-rel, [data-related="off"] .rw-relbox, [data-related="off"] .td-related{ display:none !important; }
  [data-translate="off"] .entry-ex-uz, [data-translate="off"] .rw-ex-uz, [data-translate="off"] .wp-ex-uz,
  [data-translate="off"] .td-ex-uz{ display:none !important; }
  [data-toggle][aria-pressed="true"]{ color:var(--accent); border-color:var(--accent); }
  @media print{ [data-toggle]{ display:none !important; } }`;
  document.head.appendChild(style);

  function sync(){
    document.querySelectorAll('[data-toggle]').forEach(b => b.setAttribute('aria-pressed', isOn(b.dataset.toggle) ? 'true' : 'false'));
  }
  function apply(name, on){
    if(on) root.removeAttribute('data-' + name); else root.setAttribute('data-' + name, 'off');
  }

  // Toggling changes the height of every card: keep the card at the top of the screen where it was.
  function keepPosition(change){
    const nav = document.querySelector('nav'), top = nav ? nav.getBoundingClientRect().bottom : 0;
    const anchor = [...document.querySelectorAll('.entry')].find(e => e.getBoundingClientRect().bottom > top);
    const before = anchor ? anchor.getBoundingClientRect().top : 0;
    change();
    if(anchor && window.scrollBy) window.scrollBy(0, anchor.getBoundingClientRect().top - before);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-toggle]');
    if(!b || !KEYS[b.dataset.toggle]) return;
    const name = b.dataset.toggle, on = !isOn(name);
    keepPosition(() => apply(name, on));
    try{ localStorage.setItem(KEYS[name], on ? 'on' : 'off'); }catch(err){}
    sync();
  });
  // changed in another tab
  window.addEventListener('storage', e => {
    const name = Object.keys(KEYS).find(n => KEYS[n] === e.key);
    if(name){ apply(name, e.newValue !== 'off'); sync(); }
  });
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync();

  window.VocabToggles = { isOn, sync };
})();
