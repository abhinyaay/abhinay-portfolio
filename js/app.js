// Entry module: boot, loader, 3D/page mode, router, panel, palette, terminal,
// sound, clocks, toasts, copy buttons, scrollspy. The room (js/room.js) is
// imported lazily and only when 3D mode is actually entered.

import * as data from './data.js';
import { $, $$, store, sleep, reducedMotion, isTyping, copyText, localTime, utcTime } from './ui/util.js';
import { createSound } from './ui/sound.js';
import { toast } from './ui/toast.js';
import { createPanel } from './ui/panel.js';
import { createPalette } from './ui/palette.js';
import { createOS } from './ui/os.js';
import { createDemos } from './ui/demos.js';
import { createGithub } from './github.js';

const html = document.documentElement;
const { sections, person } = data;
const SECTION_IDS = new Set(sections.map((s) => s.id));
const BOOT_T0 = performance.now();
const LOADER_MIN = 600;
const LOADER_MAX_WAIT = 7000;
const BASE_TITLE = document.title || `${person.name} · ${person.role}`;
const params = new URLSearchParams(location.search);
const FORCE_PAGE = params.has('page');

html.classList.remove('no-js');
html.classList.add('js');

const state = {
  mode: null, // '3d' | 'page'
  room: null,
  roomPromise: null,
  roomFailed: false,
  panelToken: 0,
  greeted: false,
};

// ── demo clips (hover / in-view playback, delegated) ────────────────────
const demos = createDemos();

// ── live GitHub numbers (section 09, the LED sign, `gh` in the terminal) ──
const github = createGithub({ onUpdate: () => callRoom('setTicker', github.ticker()) });

// ── sound ──────────────────────────────────────────────────────────────
const sound = createSound();

function setSound(on) {
  sound.set(on);
}

function syncSoundButtons(on) {
  $$('#btn-sound, [data-sound-toggle]').forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    b.textContent = `Sound: ${on ? 'on' : 'off'}`;
  });
}
sound.onChange(syncSoundButtons);

// ── mode ───────────────────────────────────────────────────────────────
function initialMode() {
  if (FORCE_PAGE) return 'page';
  if (html.classList.contains('mode-page')) return 'page';
  if (html.classList.contains('mode-3d')) return '3d';
  // head script missing (test pages): decide here
  if (store('ak-mode') === 'page' || reducedMotion() || window.innerWidth < 720) return 'page';
  return '3d';
}

function applyModeClass(mode) {
  html.classList.toggle('mode-3d', mode === '3d');
  html.classList.toggle('mode-page', mode === 'page');
  state.mode = mode;
}

const isPage = () => state.mode !== '3d';

async function loadRoom() {
  if (state.room) return state.room;
  if (state.roomFailed) throw new Error('room unavailable');
  if (state.roomPromise) return state.roomPromise;
  const container = document.getElementById('room');
  if (!container) { state.roomFailed = true; throw new Error('#room missing'); }
  html.classList.add('room-loading');
  state.roomPromise = (async () => {
    // A test page may inject a stub via window.__AK_ROOM__ (see ui-test.html).
    const mod = window.__AK_ROOM__ || (await import('./room.js'));
    if (!mod || typeof mod.createRoom !== 'function') throw new Error('room.js has no createRoom');
    const room = await mod.createRoom(container, {
      onSelect: (id) => {
        sound.play('click');
        if (id === 'terminal') go({ type: 'terminal' });
        else if (SECTION_IDS.has(id)) go({ type: 'section', id });
      },
      onHover: (id) => { if (id) sound.play('hover'); },
      onProp: (id, what) => sound.play(what === 'down' ? 'thud' : what === 'up' ? 'success' : 'click'),
      reducedMotion: reducedMotion(),
      // draw the room in, unless the link goes straight to one object
      intro: (parseHash() || { type: 'home' }).type === 'home',
    });
    if (!room) throw new Error('createRoom returned nothing');
    state.room = room;
    callRoom('setTicker', github.ticker());
    return room;
  })();
  try {
    return await state.roomPromise;
  } catch (e) {
    state.roomFailed = true;
    state.roomPromise = null;
    console.warn('[app] room failed to load:', e);
    throw e;
  } finally {
    html.classList.remove('room-loading');
  }
}

function callRoom(method, ...args) {
  const r = state.room;
  if (!r || typeof r[method] !== 'function') return undefined;
  try { return r[method](...args); } catch (e) { console.warn(`[app] room.${method} failed`, e); return undefined; }
}

function fallbackToPage() {
  demos.pauseAll();
  applyModeClass('page');
  html.classList.add('room-failed');
  panel.close({ restore: false });
  toast('3D room unavailable — showing the page', { ms: 4200 });
}

async function setMode(mode, { persist = true } = {}) {
  if (mode === state.mode) return;
  if (persist) store('ak-mode', mode === 'page' ? 'page' : '3d');
  sound.play('click');
  demos.pauseAll();
  if (mode === 'page') {
    const open = panel.current();
    panel.close({ restore: false });
    applyModeClass('page');
    callRoom('pause');
    if (os.isOpen()) closeTerminal();
    const r = parseHash();
    const target = open || (r && r.type === 'section' ? r.id : null);
    if (target) scrollToSection(target, { instant: true });
    else window.scrollTo(0, 0);
    const btn = $('#btn-room');
    btn && btn.focus({ preventScroll: true });
    return;
  }
  // → 3D
  applyModeClass('3d');
  window.scrollTo(0, 0);
  // drop ?page so a reload keeps the room
  if (/[?&]page(=|&|$)/.test(location.search)) {
    const u = new URL(location.href);
    u.searchParams.delete('page');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  }
  if (!state.room) {
    const t = toast('Lighting the lamp…', { ms: 1800 });
    try {
      await loadRoom();
    } catch (e) {
      t && t.remove();
      fallbackToPage();
      return;
    }
  }
  if (state.mode !== '3d') return;
  callRoom('resume');
  callRoom('intro');
  const r = parseHash();
  if (r) applyRoute(r, { instant: true });
  else callRoom('reset', { instant: true });
  const btn = $('#btn-mode');
  btn && btn.focus({ preventScroll: true });
}

// ── router ─────────────────────────────────────────────────────────────
function parseHash(h = location.hash) {
  if (!h || h === '#' || h === '#/') return { type: 'home' };
  if (!h.startsWith('#/')) return null; // ordinary in-page anchor (#about) → not a route
  let id;
  try { id = decodeURIComponent(h.slice(2)).replace(/\/$/, '').toLowerCase(); }
  catch (e) { return { type: 'home' }; } // mangled or truncated escape (#/%)
  if (id === '') return { type: 'home' };
  if (id === 'terminal') return { type: 'terminal' };
  if (SECTION_IDS.has(id)) return { type: 'section', id };
  return { type: 'home' };
}

function urlFor(route) {
  const base = location.pathname + location.search;
  if (route.type === 'terminal') return `${base}#/terminal`;
  if (route.type === 'section') return `${base}#/${route.id}`;
  return base;
}

function routeKey(r) { return r ? `${r.type}:${r.id || ''}` : ''; }
let lastApplied = '';

function go(route, { replace = false } = {}) {
  if (typeof route === 'string') route = route === 'terminal' ? { type: 'terminal' } : SECTION_IDS.has(route) ? { type: 'section', id: route } : { type: 'home' };
  const url = urlFor(route);
  try {
    if (replace) history.replaceState({ ak: 1 }, '', url);
    else if (location.pathname + location.search + location.hash !== url) history.pushState({ ak: 1 }, '', url);
  } catch (e) { /* file:// etc. */ }
  applyRoute(route);
}

function setTitle(route) {
  if (route.type === 'section') {
    const s = sections.find((x) => x.id === route.id);
    document.title = `${s.title} · ${person.name}`;
  } else if (route.type === 'terminal') document.title = `Terminal · ${person.name}`;
  else document.title = BASE_TITLE;
}

async function applyRoute(route, { instant = false } = {}) {
  if (!route) return;
  const key = routeKey(route);
  // in page mode, re-applying the same section should still scroll there
  if (key === lastApplied && route.type !== 'section') { setTitle(route); return; }
  lastApplied = key;
  setTitle(route);

  if (route.type === 'terminal') {
    panel.close({ restore: false });
    if (!isPage()) {
      const f = callRoom('focus', 'terminal', { instant });
      if (f && typeof f.then === 'function' && !instant) await Promise.race([f, sleep(reducedMotion() ? 60 : 650)]);
    }
    if (lastApplied === key) os.open('terminal');
    return;
  }

  if (route.type === 'section') {
    if (os.isOpen()) os.close({ restore: false });
    if (isPage()) { scrollToSection(route.id, { instant }); return; }
    if (panel.current() === route.id) return; // duplicate popstate/hashchange
    const token = ++state.panelToken;
    const already = panel.isOpen();
    const f = callRoom('focus', route.id, { instant });
    if (!already && f && typeof f.then === 'function' && !instant) {
      await Promise.race([f.catch(() => {}), sleep(reducedMotion() ? 60 : 650)]);
    }
    if (token !== state.panelToken || isPage()) return;
    panel.open(route.id);
    if (route.id === 'live') github.refresh();
    return;
  }

  // home
  state.panelToken++;
  if (os.isOpen()) os.close();
  if (panel.isOpen()) panel.close();
  if (!isPage()) callRoom('reset', { instant });
}

function scrollToSection(id, { instant = false } = {}) {
  const el = document.getElementById(id);
  if (!el) return;
  const nav = document.getElementById('pagenav');
  const offset = nav ? nav.getBoundingClientRect().height + 12 : 12;
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: instant || reducedMotion() ? 'auto' : 'smooth' });
  const h = el.querySelector('h2, h1, h3');
  if (h) {
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
    try { h.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
}

function closeOverlays() { go({ type: 'home' }); }
function closeTerminal() {
  if (!os.isOpen()) return;
  go({ type: 'home' });
}

window.addEventListener('popstate', () => { applyRoute(parseHash()); });
window.addEventListener('hashchange', () => {
  const r = parseHash();
  if (r) applyRoute(r);
});

// ── UI pieces ──────────────────────────────────────────────────────────
const panel = createPanel({
  sections,
  sound,
  onNavigate: (id) => go({ type: 'section', id }),
  onClose: () => closeOverlays(),
  onLeave: (root) => demos.pauseAll(root),
});

const os = createOS({
  data,
  sound,
  room: () => state.room,
  isPage,
  go: (id) => go({ type: 'section', id }),
  playDemo,
  github,
  onHide: (root) => demos.pauseAll(root),
  closeTerminal,
  setMode: (m) => { closeTerminal(); setMode(m); },
  setSound,
  toast,
});

function downloadResume() {
  const a = document.createElement('a');
  a.href = person.resume;
  a.download = 'Abhinay_Kumar_Resume.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('Downloading résumé…');
}

const PALETTE_IC = { contact: 'phone', projects: 'projects', orbitlearn: 'projects', intellidocs: 'projects', lab: 'lab', live: 'github' };
// extra search words, so "opsmesh" or "fixguard" finds the section that shows it
const PALETTE_KEYS = {
  lab: `demos agents clips ${(data.lab?.items || []).map((x) => `${x.id} ${x.name} ${x.tag}`).join(' ')}`,
  live: 'live stats repos pull requests prs merged open source contributions commits languages',
  projects: `builds ${(data.builds || []).map((x) => `${x.id} ${x.name} ${x.tag}`).join(' ')}`,
};

/** Open the section that holds a demo clip, then start it (terminal `play <id>`). */
async function playDemo(id) {
  const inLab = (data.lab?.items || []).some((x) => x.id === id);
  const secId = inLab ? 'lab' : SECTION_IDS.has(id) ? id : null;
  if (!secId) return false;
  go({ type: 'section', id: secId });
  for (let i = 0; i < 30; i++) {
    await sleep(100);
    const root = isPage() ? document.getElementById(secId) : panel.el;
    const fig = root && demos.find(id, root);
    if (fig && (isPage() || panel.current() === secId)) {
      fig.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
      demos.play(fig);
      return true;
    }
  }
  return false;
}

const palette = createPalette({
  sound,
  getItems() {
    const items = sections.map((s) => ({
      group: 'Go to',
      num: s.num,
      label: s.title,
      hint: s.nav,
      ic: PALETTE_IC[s.id] || 'arrowR',
      keys: `${s.id} ${s.nav} ${s.object} ${PALETTE_KEYS[s.id] || ''}`,
      run: () => go({ type: 'section', id: s.id }),
    }));
    if (!isPage()) items.push({ group: 'Do', label: 'Read as a page', ic: 'page', keys: 'page read text 2d mode accessible', run: () => setMode('page') });
    else if (!state.roomFailed) items.push({ group: 'Do', label: 'Back to the room', ic: 'room', keys: '3d room mode home', run: () => setMode('3d') });
    if (!isPage() && state.room) {
      items.push({ group: 'Do', label: state.room.lampOn ? 'Switch the lamp off' : 'Switch the lamp on', ic: 'lamp', hint: state.room.lampOn ? 'then look up' : '', keys: 'stars sky constellation skills lamp light dark night toggle', run: () => { closeOverlays(); callRoom('toggleLamp'); } });
      items.push({ group: 'Do', label: 'Knock the fan over', hint: "don't", ic: 'fan', keys: 'fan knock pod-01 robot', run: () => { closeOverlays(); callRoom('knockFan'); } });
    }
    items.push({ group: 'Do', label: 'Open the terminal', hint: 'OnCallOS', ic: 'terminal', keys: 'terminal shell os console cli', run: () => go({ type: 'terminal' }) });
    if (sound.supported) items.push({ group: 'Do', label: sound.enabled ? 'Sound off' : 'Sound on', ic: sound.enabled ? 'mute' : 'sound', keys: 'sound audio mute toggle', run: () => setSound(!sound.enabled) });
    items.push({ group: 'Do', label: 'Copy email', hint: person.email, ic: 'copy', keys: 'copy email mail address', run: async () => toast((await copyText(person.email)) ? `Copied ${person.email}` : person.email) });
    items.push({ group: 'Do', label: 'Download résumé', hint: 'PDF', ic: 'download', keys: 'resume cv download pdf', run: downloadResume });
    items.push({ group: 'Do', label: 'Open GitHub', hint: person.githubLabel, ic: 'github', keys: 'github code repos', run: () => window.open(person.github, '_blank', 'noopener') });
    items.push({ group: 'Do', label: 'Open LinkedIn', hint: person.linkedinLabel, ic: 'linkedin', keys: 'linkedin profile', run: () => window.open(person.linkedin, '_blank', 'noopener') });
    items.push({ group: 'Do', label: 'Email Abhinay', hint: 'mailto', ic: 'mail', keys: 'email write contact hire', run: () => { location.href = `mailto:${person.email}`; } });
    return items;
  },
});

// ── clocks ─────────────────────────────────────────────────────────────
function tickClocks() {
  const now = new Date();
  const l = localTime(now);
  const u = utcTime(now);
  for (const id of ['clock-local', 'page-clock-local']) { const el = document.getElementById(id); if (el) el.textContent = l; }
  for (const id of ['clock-utc', 'page-clock-utc']) { const el = document.getElementById(id); if (el) el.textContent = u; }
  $$('[data-clock="local"]').forEach((el) => { el.textContent = l; });
  $$('[data-clock="utc"]').forEach((el) => { el.textContent = u; });
}

function startClocks() {
  tickClocks();
  // align to the minute boundary roughly, then every 15s
  setInterval(tickClocks, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tickClocks(); });
}

// ── scrollspy ──────────────────────────────────────────────────────────
function initScrollspy() {
  const links = $$('[data-nav]');
  if (!links.length || !('IntersectionObserver' in window)) return;
  const targets = links.map((a) => document.getElementById(a.dataset.nav)).filter(Boolean);
  const visible = new Map();
  const set = (id) => {
    links.forEach((a) => {
      const on = a.dataset.nav === id;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
      // keep the active link visible when the nav strip scrolls sideways (mobile)
      const strip = a.parentElement;
      if (on && strip && strip.scrollWidth > strip.clientWidth) {
        const r = a.getBoundingClientRect();
        const s = strip.getBoundingClientRect();
        const left = strip.scrollLeft + (r.left - s.left) - (s.width - r.width) / 2;
        strip.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
    });
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
    if (!isPage()) return;
    // the topmost visible section wins
    const best = targets.find((t) => (visible.get(t.id) || 0) > 0);
    set(best ? best.id : null);
  }, { rootMargin: '-35% 0px -55% 0px', threshold: [0, 0.01] });
  targets.forEach((t) => io.observe(t));
}

// ── reveal ─────────────────────────────────────────────────────────────
function initReveal() {
  const els = $$('.reveal');
  if (!els.length || reducedMotion() || !('IntersectionObserver' in window)) return;
  html.classList.add('ui-reveal');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
  els.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('is-in');
    else io.observe(el);
  });
  // safety: never leave content hidden
  setTimeout(() => els.forEach((el) => el.classList.add('is-in')), 9000);
}

// ── global wiring ──────────────────────────────────────────────────────
function wire() {
  document.addEventListener('click', async (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;

    const copyEl = t.closest('[data-copy]');
    if (copyEl) {
      e.preventDefault();
      const value = copyEl.getAttribute('data-copy') || copyEl.textContent.trim();
      const ok = await copyText(value);
      sound.play('click');
      toast(ok ? `Copied ${value}` : `Couldn't copy. It's ${value}`);
      if (ok) {
        copyEl.classList.add('is-copied');
        setTimeout(() => copyEl.classList.remove('is-copied'), 1400);
      }
      return;
    }

    if (t.closest('[data-gh-refresh]')) {
      sound.play('click');
      github.refresh({ force: true });
      return;
    }

    if (t.closest('[data-open-terminal]')) {
      e.preventDefault();
      go({ type: 'terminal' });
      return;
    }

    const a = t.closest('a[href^="#/"]');
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      const r = parseHash(a.getAttribute('href'));
      sound.play('click');
      go(r || { type: 'home' });
      return;
    }

    const id = t.closest('button[id]') && t.closest('button[id]').id;
    if (id === 'btn-mode') { setMode('page'); return; }
    if (id === 'btn-room') { setMode('3d'); return; }
    if (id === 'btn-sound') { setSound(!sound.enabled); return; }
    if (id === 'btn-cmdk' || t.closest('.btn-cmdk-2, [data-open-palette]')) { palette.open(); return; }
  });

  // keyboard: ⌘K / Ctrl+K, "/", Esc layering
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (k === 'k' || k === 'K')) {
      e.preventDefault();
      e.stopPropagation();
      palette.toggle();
      return;
    }
    if (k === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target) && !palette.isOpen()) {
      e.preventDefault();
      palette.open();
      return;
    }
    if (k === 'Escape') {
      if (palette.isOpen()) { e.preventDefault(); e.stopPropagation(); palette.close(); return; }
      if (os.isOpen()) {
        e.preventDefault();
        e.stopPropagation();
        if (!os.handleEscape()) closeTerminal();
        return;
      }
      if (panel.isOpen()) { e.preventDefault(); e.stopPropagation(); closeOverlays(); }
    }
  }, true);

  // hover clicks (fine pointers only, throttled inside sound)
  document.addEventListener('pointerover', (e) => {
    if (!sound.enabled || e.pointerType !== 'mouse') return;
    const t = e.target instanceof Element && e.target.closest('button, a[href], .os-dock-btn');
    if (!t || (e.relatedTarget instanceof Element && t.contains(e.relatedTarget))) return;
    sound.play('hover');
  });

  syncSoundButtons(sound.enabled);
  if (!sound.supported) $$('#btn-sound').forEach((b) => { b.disabled = true; b.title = 'Sound needs WebAudio'; });
}

// ── loader ─────────────────────────────────────────────────────────────
function setupLoader() {
  const loader = document.getElementById('loader');
  if (!loader) return;
  if (!loader.querySelector('.loader-line')) {
    loader.insertAdjacentHTML('afterbegin',
      '<svg class="loader-line" viewBox="0 0 220 24" aria-hidden="true" focusable="false"><path class="p1" d="M4 14 C 40 9, 70 17, 110 12 S 180 9, 216 13"/><path class="p2" d="M8 15.5 C 52 12, 90 18, 132 13.5 S 190 12, 212 14.5"/><circle class="tip" r="2.2" cx="216" cy="13"/></svg>');
  }
}

async function finishLoader() {
  const elapsed = performance.now() - BOOT_T0;
  if (elapsed < LOADER_MIN) await sleep(LOADER_MIN - elapsed);
  html.classList.add('is-ready');
  const loader = document.getElementById('loader');
  if (loader) setTimeout(() => loader.remove(), reducedMotion() ? 50 : 700);
}

// ── boot ───────────────────────────────────────────────────────────────
async function boot() {
  setupLoader();
  applyModeClass(initialMode());
  wire();
  startClocks();
  initScrollspy();
  initReveal();

  let route = parseHash();

  if (state.mode === '3d') {
    try {
      const r = await Promise.race([loadRoom(), sleep(LOADER_MAX_WAIT).then(() => 'timeout')]);
      if (r === 'timeout') {
        // keep loading in the background; reveal what we have
        state.roomPromise && state.roomPromise.then(() => { if (state.mode === '3d') { const rr = parseHash(); if (rr) applyRoute(rr, { instant: true }); greet(); } }).catch(() => { if (state.mode === '3d') fallbackToPage(); });
      }
    } catch (e) {
      fallbackToPage();
    }
  } else {
    // room stays unloaded until the visitor asks for it
  }

  await finishLoader();

  route = parseHash();
  if (route && route.type !== 'home') {
    await sleep(30);
    applyRoute(route, { instant: isPage() });
  } else {
    lastApplied = 'home:';
  }
  if (state.room && state.mode === '3d') greet();

  // ask GitHub once the page has settled, then now and again while it's being looked at
  setTimeout(() => github.refresh(), 1500);
  setInterval(() => { if (!document.hidden) github.refresh(); }, 60e3);
}

function greet() {
  if (state.greeted || !state.room) return;
  state.greeted = true;
  const wait = callRoom('intro') || 0;
  setTimeout(() => {
    if (state.mode === '3d' && !panel.isOpen() && !os.isOpen()) {
      callRoom('say', `Hi, I'm ${person.mascot}. I keep the containers up. Click anything.`, 4200);
    }
  }, 1400 + wait);
}

// Pause the room when hidden (room should also do this; belt and braces).
// (Demo clips pause themselves on visibilitychange, see ui/demos.js.)
document.addEventListener('visibilitychange', () => {
  if (!state.room || state.mode !== '3d') return;
  if (document.hidden) callRoom('pause');
  else callRoom('resume');
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();

// Small debug/integration handle.
window.__ak = { go, setMode, palette, panel, os, sound, demos, github, get room() { return state.room; } };
