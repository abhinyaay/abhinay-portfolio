// Side panel: clones a page section (.sec-head + .sec-body) into a sheet
// that slides in from the right (bottom sheet on small screens).

import { $, esc, icon, trapTab, reducedMotion } from './util.js';

/** Clone `#{id} .sec-head` / `.sec-body` with ids rewritten so nothing collides. */
export function cloneSection(id, prefix = 'panel') {
  const sec = document.getElementById(id);
  if (!sec) return { head: null, body: null };
  const head = sec.querySelector('.sec-head');
  const body = sec.querySelector('.sec-body');
  const fix = (node) => {
    if (!node) return null;
    const c = node.cloneNode(true);
    const all = [c, ...c.querySelectorAll('*')];
    const map = new Map();
    for (const el of all) {
      if (el.id) {
        const nid = `${prefix}-${el.id}`;
        map.set(el.id, nid);
        el.id = nid;
      }
    }
    for (const el of all) {
      for (const attr of ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']) {
        const v = el.getAttribute && el.getAttribute(attr);
        if (v) el.setAttribute(attr, v.split(/\s+/).map((x) => map.get(x) || x).join(' '));
      }
      if (el.classList && el.classList.contains('reveal')) el.classList.add('is-in');
    }
    return c;
  };
  return { head: fix(head), body: fix(body) };
}

export function createPanel({ sections, onNavigate, onClose, sound, onLeave }) {
  const catchEl = document.createElement('div');
  catchEl.className = 'panel-catch';
  catchEl.hidden = true;

  const el = document.createElement('aside');
  el.id = 'panel';
  el.className = 'panel';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'panel-title');
  el.hidden = true;
  el.innerHTML = `
  <div class="panel-grip" aria-hidden="true"><span></span></div>
  <button type="button" class="panel-close" aria-label="Close panel, back to the room">${icon('close')}</button>
  <div class="panel-scroll">
    <div class="panel-content"></div>
  </div>
  <footer class="panel-foot">
    <button type="button" class="panel-nav panel-prev">${icon('arrowL')}<span></span></button>
    <p class="panel-esc" aria-hidden="true">ESC · BACK TO THE ROOM</p>
    <button type="button" class="panel-nav panel-next"><span></span>${icon('arrowR')}</button>
  </footer>`;

  document.body.append(catchEl, el);

  const scroll = $('.panel-scroll', el);
  const content = $('.panel-content', el);
  const prevBtn = $('.panel-prev', el);
  const nextBtn = $('.panel-next', el);
  const closeBtn = $('.panel-close', el);

  let current = null;
  let restoreTo = null;
  let hideTimer = 0;

  const idx = (id) => sections.findIndex((s) => s.id === id);

  // let the host stop anything running in the old content (demo clips) before it goes
  const leave = () => { if (onLeave && content.firstChild) { try { onLeave(content); } catch (e) { /* ignore */ } } };

  function render(id) {
    leave();
    const s = sections[idx(id)];
    const { head, body } = cloneSection(id);
    content.innerHTML = '';
    content.dataset.section = id;
    if (head) {
      const h = head.querySelector('h1, h2, h3');
      if (h) { h.id = 'panel-title'; h.setAttribute('tabindex', '-1'); }
      content.appendChild(head);
    } else {
      content.insertAdjacentHTML('beforeend',
        `<header class="sec-head"><p class="sec-num">${esc(s ? `${s.num} / ${s.nav.toUpperCase()}` : '')}</p><h2 id="panel-title" tabindex="-1">${esc(s ? s.title : id)}</h2></header>`);
    }
    if (body) content.appendChild(body);
    else content.insertAdjacentHTML('beforeend', '<div class="sec-body"><p>This section lives on the page. <a href="?page">Read it as a page</a>.</p></div>');

    if (!content.querySelector('#panel-title')) {
      const h = content.querySelector('h1, h2, h3');
      if (h) { h.id = 'panel-title'; h.setAttribute('tabindex', '-1'); }
    }

    const i = idx(id);
    if (i >= 0) {
      const p = sections[(i - 1 + sections.length) % sections.length];
      const n = sections[(i + 1) % sections.length];
      prevBtn.dataset.to = p.id;
      nextBtn.dataset.to = n.id;
      prevBtn.querySelector('span').textContent = p.nav;
      nextBtn.querySelector('span').textContent = n.nav;
      prevBtn.setAttribute('aria-label', `Previous: ${p.num} ${p.title}`);
      nextBtn.setAttribute('aria-label', `Next: ${n.num} ${n.title}`);
    }
    el.dataset.section = id;
    scroll.scrollTop = 0;
  }

  function focusTitle() {
    const t = $('#panel-title', el) || closeBtn;
    try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); }
  }

  function setEscLabel() {
    const isPage = document.documentElement.classList.contains('mode-page');
    $('.panel-esc', el).textContent = isPage ? 'ESC · CLOSE' : 'ESC · BACK TO THE ROOM';
    closeBtn.setAttribute('aria-label', isPage ? 'Close panel' : 'Close panel, back to the room');
  }

  function open(id) {
    clearTimeout(hideTimer);
    setEscLabel();
    const swapping = !!current;
    if (!swapping) {
      const a = document.activeElement;
      restoreTo = a && a !== document.body && !el.contains(a) ? a : null;
    }
    current = id;
    render(id);
    el.hidden = false;
    catchEl.hidden = false;
    el.classList.toggle('panel--sheet', window.innerWidth < 720);
    document.documentElement.classList.add('panel-open');
    if (swapping) {
      el.classList.add('is-swap');
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-swap')));
      sound && sound.play('click');
      focusTitle();
      return;
    }
    sound && sound.play('swoosh');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.classList.add('is-open');
      focusTitle();
    }));
  }

  function close({ restore = true } = {}) {
    if (!current) return;
    current = null;
    leave();
    el.classList.remove('is-open');
    catchEl.hidden = true;
    document.documentElement.classList.remove('panel-open');
    const done = () => { if (!current) { el.hidden = true; content.innerHTML = ''; } };
    clearTimeout(hideTimer);
    if (reducedMotion()) done();
    else hideTimer = setTimeout(done, 320);
    if (restore && restoreTo && restoreTo.isConnected) {
      try { restoreTo.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    } else if (el.contains(document.activeElement)) {
      try { document.activeElement.blur(); } catch (e) { /* ignore */ }
    }
    restoreTo = null;
  }

  prevBtn.addEventListener('click', () => onNavigate(prevBtn.dataset.to));
  nextBtn.addEventListener('click', () => onNavigate(nextBtn.dataset.to));
  closeBtn.addEventListener('click', () => onClose());
  catchEl.addEventListener('click', () => onClose());

  el.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') trapTab(e, el);
    // ←/→ walk sections when focus isn't in a field/link list
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.altKey && !e.metaKey && !e.ctrlKey) {
      const t = e.target;
      if (t && (t.id === 'panel-title' || t === closeBtn || t.classList.contains('panel-nav'))) {
        e.preventDefault();
        onNavigate((e.key === 'ArrowLeft' ? prevBtn : nextBtn).dataset.to);
      }
    }
  });

  window.addEventListener('resize', () => {
    if (current) el.classList.toggle('panel--sheet', window.innerWidth < 720);
  });

  // Bottom-sheet: drag the grip down to dismiss.
  (() => {
    const grip = $('.panel-grip', el);
    let startY = 0, dy = 0, id = null;
    grip.addEventListener('pointerdown', (e) => {
      id = e.pointerId; startY = e.clientY; dy = 0;
      grip.setPointerCapture(id);
      el.classList.add('is-dragging');
    });
    grip.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      dy = Math.max(0, e.clientY - startY);
      el.style.transform = `translateY(${dy}px)`;
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      el.classList.remove('is-dragging');
      el.style.transform = '';
      if (dy > 90) onClose();
    };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  })();

  return {
    el,
    open,
    close,
    isOpen: () => !!current,
    current: () => current,
    contains: (node) => el.contains(node),
  };
}

