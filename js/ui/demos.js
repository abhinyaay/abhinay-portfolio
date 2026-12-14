// Demo clips: every `figure.demo` with a <video> (page, panel clones, OnCallOS
// windows). Silent, preload="none" clips that play on hover (mouse), when
// focused from the keyboard, or when ≥60% in view on touch screens. Never under
// prefers-reduced-motion: there the poster + caption tell the story.
//
// Everything is delegated from `document`, and a MutationObserver enhances
// figures as they appear (panel.js clones sections on every open), so nothing
// has to be re-initialised by hand.

import { reducedMotion } from './util.js';

const FIG = 'figure.demo';
const IN_VIEW = 0.6;

export function createDemos() {
  const enhanced = new WeakSet();
  const ratios = new Map(); // video → intersection ratio (touch only)
  const hoverNone = typeof matchMedia === 'function' ? matchMedia('(hover: none)') : null;
  const touchMode = () => !!(hoverNone && hoverNone.matches);
  let suspended = document.hidden;

  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(onIntersect, { threshold: [0, 0.3, IN_VIEW, 0.8, 1] })
    : null;

  const videoOf = (fig) => (fig ? fig.querySelector('video') : null);
  const kbFocused = (el) => { try { return el.matches(':focus-visible'); } catch (e) { return true; } };
  const figOf = (node) => (node instanceof Element ? node.closest(FIG) : null);

  // ── state on the figure ──
  function sync(fig) {
    const v = videoOf(fig);
    const on = !!v && !v.paused && !v.ended;
    fig.classList.toggle('is-playing', on);
    fig.classList.toggle('playing', on);
    if (fig.getAttribute('role') === 'button') fig.setAttribute('aria-pressed', String(on));
  }

  // a clip under a full overlay (OnCallOS, or the page behind the side panel) never plays
  const html = document.documentElement;
  function covered(el) {
    if (html.classList.contains('os-open')) return !el.closest('#os');
    if (html.classList.contains('panel-open')) return !el.closest('#panel');
    return false;
  }

  function play(fig) {
    const v = videoOf(fig);
    if (!v || suspended || reducedMotion() || !fig.isConnected || covered(fig)) return;
    v.muted = true;
    v.playsInline = true;
    try {
      const p = v.play();
      if (p && typeof p.catch === 'function') p.catch(() => { sync(fig); });
    } catch (e) { /* ignore */ }
  }

  function pause(fig) {
    const v = videoOf(fig);
    if (v && !v.paused) { try { v.pause(); } catch (e) { /* ignore */ } }
    sync(fig);
  }

  function toggle(fig) {
    const v = videoOf(fig);
    if (!v) return;
    if (v.paused || v.ended) play(fig); else pause(fig);
  }

  function pauseAll(root = document) {
    root.querySelectorAll(`${FIG} video`).forEach((v) => {
      if (!v.paused) { try { v.pause(); } catch (e) { /* ignore */ } }
      const f = v.closest(FIG);
      f && sync(f);
    });
  }

  // ── enhance (idempotent per element; clones are new elements) ──
  function enhance(fig) {
    if (enhanced.has(fig)) return;
    const v = videoOf(fig);
    if (!v) return;
    enhanced.add(fig);
    // a clone may carry the page figure's classes; reset to the clone's real state
    fig.classList.remove('is-playing', 'playing');
    v.muted = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.removeAttribute('autoplay');
    v.removeAttribute('controls');
    a11y(fig);
    sync(fig);
    if (io) io.observe(v);
  }

  // Keyboard/AT affordances exist only while clips can actually play. Attributes we add
  // are listed in data-demo-a11y so they can be taken back (reduced motion switched on).
  function a11y(fig) {
    const v = videoOf(fig);
    const added = (fig.dataset.demoA11y || '').split(' ').filter(Boolean);
    if (reducedMotion()) {
      for (const a of added) fig.removeAttribute(a);
      if (added.includes('role') && v) v.removeAttribute('aria-hidden');
      delete fig.dataset.demoA11y;
      fig.classList.remove('demo--live');
      return;
    }
    if (added.length) return; // already done (or cloned from a figure that was)
    const mine = [];
    const set = (a, val) => { if (!fig.hasAttribute(a)) { fig.setAttribute(a, val); mine.push(a); } };
    set('tabindex', '0');
    const nested = fig.querySelector('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
    const cap = fig.querySelector('figcaption');
    const capText = cap ? cap.textContent.replace(/\s+/g, ' ').trim() : '';
    if (!nested) {
      // a figure with nothing interactive inside acts as a play/pause toggle button
      set('role', 'button');
      set('aria-pressed', 'false');
      set('aria-label', `Demo clip${capText ? `: ${capText}` : ''}. Silent. Press to play or pause.`);
      if (mine.includes('role') && v) v.setAttribute('aria-hidden', 'true'); // the figure speaks for it
    } else {
      set('aria-label', `Demo clip${capText ? `: ${capText}` : ''}. Silent. Press Enter to play or pause.`);
    }
    fig.dataset.demoA11y = mine.join(' ');
    fig.classList.add('demo--live');
  }

  function scan(root = document) {
    if (root instanceof Element && root.matches(FIG)) enhance(root);
    if (root.querySelectorAll) root.querySelectorAll(FIG).forEach(enhance);
  }

  function forget(root) {
    if (!(root instanceof Element)) return;
    const vids = root.matches('video') ? [root] : [...root.querySelectorAll('video')];
    for (const v of vids) {
      if (!v.paused) { try { v.pause(); } catch (e) { /* ignore */ } }
      ratios.delete(v);
      if (io) io.unobserve(v);
    }
  }

  // ── touch: the most-visible clip (≥60%) plays, everything else pauses ──
  function onIntersect(entries) {
    for (const e of entries) {
      const r = e.isIntersecting ? e.intersectionRatio : 0;
      ratios.set(e.target, r);
      // any device: a clip scrolled fully out of view stops
      if (r === 0 && !e.target.paused) { const f = e.target.closest(FIG); f && pause(f); }
    }
    if (!touchMode()) return;
    pickVisible();
  }

  function pickVisible() {
    let best = null;
    let bestR = IN_VIEW - 0.001;
    for (const [v, r] of ratios) {
      if (!v.isConnected) { ratios.delete(v); continue; }
      if (r > bestR && !covered(v)) { best = v; bestR = r; }
    }
    for (const [v] of ratios) {
      const f = v.closest(FIG);
      if (!f) continue;
      if (v === best) play(f);
      else if (!v.paused) pause(f);
    }
  }

  // ── mouse ──
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const fig = figOf(e.target);
    if (!fig || (e.relatedTarget instanceof Node && fig.contains(e.relatedTarget))) return;
    enhance(fig);
    play(fig);
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse') return;
    const fig = figOf(e.target);
    if (!fig || (e.relatedTarget instanceof Node && fig.contains(e.relatedTarget))) return;
    if (document.activeElement === fig && kbFocused(fig)) return; // keyboard focus keeps it going
    pause(fig);
  });

  // ── keyboard ──
  document.addEventListener('focusin', (e) => {
    const fig = figOf(e.target);
    if (!fig || e.target !== fig) return;
    if (kbFocused(fig)) play(fig);
  });
  document.addEventListener('focusout', (e) => {
    const fig = figOf(e.target);
    if (!fig || (e.relatedTarget instanceof Node && fig.contains(e.relatedTarget))) return;
    if (fig.matches(':hover') && !touchMode()) return;
    if (touchMode() && (ratios.get(videoOf(fig)) || 0) >= IN_VIEW) return;
    pause(fig);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const fig = figOf(e.target);
    if (!fig || e.target !== fig) return;
    e.preventDefault();
    toggle(fig);
  });
  // a click (or tap) on the clip itself toggles it; links inside keep working
  document.addEventListener('click', (e) => {
    const fig = figOf(e.target);
    if (!fig || !videoOf(fig) || e.target.closest('a[href], button')) return;
    toggle(fig);
  });

  // ── media events don't bubble: capture them at the document ──
  for (const ev of ['playing', 'pause', 'ended', 'emptied']) {
    document.addEventListener(ev, (e) => {
      const fig = figOf(e.target);
      if (fig) sync(fig);
    }, true);
  }

  // ── lifecycle ──
  document.addEventListener('visibilitychange', () => {
    suspended = document.hidden;
    if (document.hidden) { pauseAll(); return; }
    if (touchMode()) pickVisible();
  });

  const rm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (rm && rm.addEventListener) {
    rm.addEventListener('change', () => {
      if (rm.matches) pauseAll();
      document.querySelectorAll(FIG).forEach((f) => { if (enhanced.has(f)) { a11y(f); sync(f); } });
    });
  }

  // overlays opening/closing: stop what got covered, and (touch) re-pick what is now in view
  let overlayKey = '';
  const overlayNow = () => `${html.classList.contains('os-open')}|${html.classList.contains('panel-open')}`;
  if ('MutationObserver' in window) {
    new MutationObserver(() => {
      const k = overlayNow();
      if (k === overlayKey) return;
      overlayKey = k;
      document.querySelectorAll(`${FIG} video`).forEach((v) => { if (!v.paused && covered(v)) { const f = v.closest(FIG); f && pause(f); } });
      if (touchMode() && !suspended) pickVisible();
    }).observe(html, { attributes: true, attributeFilter: ['class'] });
    overlayKey = overlayNow();
  }

  if ('MutationObserver' in window) {
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        m.removedNodes.forEach((n) => { if (n.nodeType === 1) forget(n); });
        m.addedNodes.forEach((n) => { if (n.nodeType === 1) scan(n); });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  scan(document);

  /** Find a clip by project id / file stem (e.g. 'opsmesh'), optionally inside `root`. */
  function find(id, root = document) {
    const stem = String(id || '').toLowerCase();
    const figs = [...root.querySelectorAll(FIG)];
    return figs.find((f) => {
      if ((f.dataset.demo || f.dataset.id || '').toLowerCase() === stem) return true;
      const v = videoOf(f);
      if (!v) return false;
      const srcs = [v.getAttribute('src'), v.getAttribute('poster'), ...[...v.querySelectorAll('source')].map((s) => s.getAttribute('src'))];
      return srcs.some((s) => s && new RegExp(`(^|/)${stem.replace(/[^a-z0-9-]/g, '')}\\.(mp4|webm|jpg|jpeg|png|webp)(\\?|$)`, 'i').test(s));
    }) || null;
  }

  return { scan, pauseAll, play, pause, toggle, find };
}
