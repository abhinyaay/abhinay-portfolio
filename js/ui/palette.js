// ⌘K command palette: ARIA combobox + listbox, fuzzy filter, keyboard + mouse.

import { $, esc, icon, fuzzyScore, highlight, trapTab, isMac } from './util.js';

export function createPalette({ getItems, sound }) {
  const root = document.createElement('div');
  root.id = 'palette';
  root.className = 'pal-root';
  root.innerHTML = `
<div class="pal-scrim" hidden></div>
<div class="pal" role="dialog" aria-modal="true" aria-label="Command palette" hidden>
  <div class="pal-field">
    ${icon('search', 'ic pal-search-ic')}
    <input class="pal-input" type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" aria-haspopup="listbox"
      aria-label="Search sections and actions" placeholder="Go to, do, or open…" autocomplete="off" autocapitalize="off" spellcheck="false" />
    <kbd class="pal-esc">esc</kbd>
  </div>
  <ul class="pal-list" id="pal-list" role="listbox" aria-label="Results"></ul>
  <p class="pal-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> choose</span><span><kbd>esc</kbd> close</span><span class="pal-k"></span></p>
</div>`;
  document.body.appendChild(root);

  const scrim = $('.pal-scrim', root);
  const dlg = $('.pal', root);
  const input = $('.pal-input', root);
  const list = $('.pal-list', root);
  $('.pal-k', root).textContent = `${isMac() ? '⌘K' : 'Ctrl K'} toggles`;
  $('.pal-esc', root).addEventListener('click', () => close());

  let open_ = false;
  let results = [];
  let sel = 0;
  let restoreTo = null;

  function filter() {
    const q = input.value.trim();
    const items = getItems();
    if (!q) {
      results = items;
    } else {
      results = items
        .map((x) => ({ x, s: Math.max(fuzzyScore(q, x.label), fuzzyScore(q, x.keys || '') - 40, fuzzyScore(q, x.hint || '') - 60, x.num ? fuzzyScore(q, x.num) : -1) }))
        .filter((r) => r.s >= 0)
        .sort((a, b) => b.s - a.s)
        .map((r) => r.x);
      // keep group headers coherent: stable-group by first appearance
      const order = [];
      for (const r of results) if (!order.includes(r.group)) order.push(r.group);
      results = order.flatMap((g) => results.filter((r) => r.group === g));
    }
    sel = 0;
    render(q);
  }

  function render(q) {
    if (!results.length) {
      list.innerHTML = `<li class="pal-empty" role="presentation">Nothing called “${esc(q)}”. pod-01 checked twice.</li>`;
      input.removeAttribute('aria-activedescendant');
      return;
    }
    let html = '';
    let group = null;
    results.forEach((r, i) => {
      if (r.group !== group) {
        group = r.group;
        html += `<li class="pal-group" role="presentation">${esc(group)}</li>`;
      }
      html += `<li class="pal-item${i === sel ? ' is-sel' : ''}" role="option" id="pal-opt-${i}" data-i="${i}" aria-selected="${i === sel}">`
        + `${icon(r.ic || 'arrowR')}`
        + `<span class="pal-label">${r.num ? `<span class="pal-num">${esc(r.num)}</span>` : ''}${highlight(r.label, q)}</span>`
        + `${r.hint ? `<span class="pal-hint">${esc(r.hint)}</span>` : '<span></span>'}`
        + `<span class="pal-enter" aria-hidden="true">↵</span></li>`;
    });
    list.innerHTML = html;
    input.setAttribute('aria-activedescendant', `pal-opt-${sel}`);
  }

  function move(delta, abs) {
    if (!results.length) return;
    sel = abs != null ? abs : (sel + delta + results.length) % results.length;
    list.querySelectorAll('.pal-item').forEach((li) => {
      const on = +li.dataset.i === sel;
      li.classList.toggle('is-sel', on);
      li.setAttribute('aria-selected', String(on));
      if (on) li.scrollIntoView({ block: 'nearest' });
    });
    input.setAttribute('aria-activedescendant', `pal-opt-${sel}`);
  }

  async function choose(i = sel) {
    const r = results[i];
    if (!r) return;
    sound && sound.play('click');
    close({ restore: true });
    try { await r.run(); } catch (e) { console.warn('[palette]', e); }
  }

  function open() {
    if (open_) { input.focus(); return; }
    open_ = true;
    const a = document.activeElement;
    restoreTo = a && a !== document.body ? a : null;
    scrim.hidden = false;
    dlg.hidden = false;
    root.classList.add('is-active');
    document.documentElement.classList.add('palette-open');
    input.value = '';
    filter();
    requestAnimationFrame(() => { dlg.classList.add('is-open'); scrim.classList.add('is-open'); });
    input.focus({ preventScroll: true });
    sound && sound.play('open');
  }

  function close({ restore = true } = {}) {
    if (!open_) return;
    open_ = false;
    dlg.classList.remove('is-open');
    scrim.classList.remove('is-open');
    dlg.hidden = true;
    scrim.hidden = true;
    root.classList.remove('is-active');
    document.documentElement.classList.remove('palette-open');
    if (restore && restoreTo && restoreTo.isConnected) {
      try { restoreTo.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    restoreTo = null;
  }

  input.addEventListener('input', filter);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(); }
    else if (e.key === 'Home' && !input.value) { e.preventDefault(); move(0, 0); }
    else if (e.key === 'End' && !input.value) { e.preventDefault(); move(0, results.length - 1); }
    else if (e.key === 'PageDown') { e.preventDefault(); move(0, Math.min(results.length - 1, sel + 5)); }
    else if (e.key === 'PageUp') { e.preventDefault(); move(0, Math.max(0, sel - 5)); }
  });
  list.addEventListener('pointermove', (e) => {
    const li = e.target.closest('.pal-item');
    if (li && +li.dataset.i !== sel) { move(0, +li.dataset.i); sound && sound.play('hover'); }
  });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('.pal-item');
    if (li) choose(+li.dataset.i);
  });
  // keep focus in the input when clicking inside the list
  list.addEventListener('mousedown', (e) => e.preventDefault());
  scrim.addEventListener('click', () => close());
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Tab') trapTab(e, dlg); });

  return {
    open,
    close,
    toggle: () => (open_ ? close() : open()),
    isOpen: () => open_,
    el: root,
  };
}
