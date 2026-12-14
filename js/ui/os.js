// OnCallOS: a small desktop (top bar, dock, draggable windows) that hosts
// the terminal plus a few read-only windows. Overlay at z 60.

import { $, $$, esc, icon, trapTab, localTime, localDay } from './util.js';
import { cloneSection } from './panel.js';
import { createTerminal } from './terminal.js';

const W = 960;
const H = 620;

const WINS = {
  about: { title: 'about.txt', icon: 'about', label: 'About', rect: [70, 28, 540, 500] },
  projects: { title: '~/projects', icon: 'projects', label: 'Projects', rect: [12, 12, 500, 532] },
  lab: { title: '~/lab', icon: 'lab', label: 'Lab', rect: [40, 22, 560, 520] },
  terminal: { title: 'terminal: tty1', icon: 'terminal', label: 'Terminal', rect: [524, 12, 364, 532] },
  resume: { title: 'resume.txt', icon: 'resume', label: 'Résumé', rect: [130, 20, 600, 520] },
  links: { title: 'links', icon: 'links', label: 'Links', rect: [250, 80, 380, 360] },
};
const DOCK = ['about', 'projects', 'lab', 'terminal', 'resume', 'links'];

function resumeText(d, width = 74) {
  const wrap = (text, ind = '') => {
    const out = []; let line = '';
    for (const w of String(text).split(/\s+/)) {
      if ((line + ' ' + w).trim().length > width - ind.length) { out.push(ind + line.trim()); line = w; } else line += ' ' + w;
    }
    if (line.trim()) out.push(ind + line.trim());
    return out.join('\n');
  };
  const rule = (t) => [t, '─'.repeat(t.length)];
  const p = d.person;
  const L = [p.name.toUpperCase(), `${p.role} · ${p.place}`, `${p.email} · ${p.phone}`, `${p.github.replace(/^https?:\/\//, '')} · ${p.linkedin.replace(/^https?:\/\/(www\.)?/, '')}`, '', ...rule('SUMMARY'), wrap(p.summary), ''];
  L.push(...rule('EXPERIENCE'), `${d.experience.role}, ${d.experience.company}`, `${d.experience.when} · ${d.experience.where}`, ...d.experience.bullets.map((b) => wrap(`· ${b}`, '  ').replace(/^ {2}·/, '·')), '');
  L.push(...rule('PROJECTS'));
  for (const pr of d.projects) L.push(`${pr.name}: ${pr.sub} (${pr.duration})`, `  ${pr.stack.join(' · ')}`, ...pr.bullets.map((b) => wrap(`· ${b}`, '  ').replace(/^ {2}·/, '·')), '');
  L.push(...rule('SKILLS'), ...d.skills.groups.map((g) => wrap(`${g.name}: ${g.items.join(', ')}`)), '');
  L.push(...rule('EDUCATION'), ...d.education.flatMap((e) => [`${e.degreeLong}`, `  ${e.school}, ${e.place} · ${e.when}${e.score ? ` · ${e.score} (${e.scoreNote})` : ''}`]), '');
  L.push(...rule('HONOURS & LEADERSHIP'), ...d.honours.map((h) => wrap(`· ${h.title}: ${h.text}`)));
  return L.join('\n');
}

export function createOS(ctx) {
  const d = ctx.data;
  const ol = d.projects.find((x) => x.id === 'orbitlearn');
  const healthy = ol && ol.services ? ol.services.length : 8;

  const wrapEl = document.createElement('div');
  wrapEl.id = 'os';
  wrapEl.className = 'os-wrap';
  wrapEl.hidden = true;
  wrapEl.innerHTML = `
<div class="os" role="dialog" aria-modal="true" aria-label="OnCallOS: Abhinay's workstation">
  <div class="os-screen">
    <header class="os-top">
      <span class="os-brand">${icon('pager', 'ic os-brand-ic')}<span>OnCallOS</span></span>
      <span class="os-url">oncall://abhinay</span>
      <span class="os-clock"><span class="os-clock-t" data-clock="os">--:--</span><span class="os-clock-z">PUNE</span></span>
    </header>
    <div class="os-body">
      <nav class="os-dock" aria-label="Dock">
        ${DOCK.map((k) => `<button type="button" class="os-dock-btn" data-win="${k}" aria-label="${esc(WINS[k].label)}" aria-pressed="false">${icon(WINS[k].icon)}<span class="os-tip" aria-hidden="true">${esc(WINS[k].label)}</span></button>`).join('')}
        <span class="os-dock-sep" aria-hidden="true"></span>
        <button type="button" class="os-dock-btn os-dock-home" data-act="close" aria-label="Back to the room">${icon('room')}<span class="os-tip" aria-hidden="true">Home</span></button>
      </nav>
      <div class="os-desk"></div>
    </div>
    <footer class="os-foot">
      <button type="button" class="os-back" data-act="close">ESC · BACK TO THE ROOM</button>
      <span class="os-status"><i class="os-dot" aria-hidden="true"></i>${healthy} containers healthy</span>
    </footer>
  </div>
</div>`;
  document.body.appendChild(wrapEl);

  const os = $('.os', wrapEl);
  const desk = $('.os-desk', wrapEl);
  const dock = $('.os-dock', wrapEl);
  const clockEl = $('.os-clock-t', wrapEl);
  const backBtn = $('.os-back', wrapEl);
  const homeBtn = $('.os-dock-home', wrapEl);

  const wins = new Map();
  let z = 10;
  let front = null;
  let term = null;
  let open_ = false;
  let clockTimer = 0;
  let restoreTo = null;
  let scale = 1;

  function contentFor(k) {
    if (k === 'about') {
      const { body } = cloneSection('about', 'os');
      const div = document.createElement('div');
      div.className = 'os-doc';
      div.innerHTML = `<p class="os-md-h"># ${esc(d.person.name)}</p>`;
      if (body) div.appendChild(body);
      else div.insertAdjacentHTML('beforeend', `<div class="sec-body">${d.about.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</div>`);
      return div;
    }
    if (k === 'projects') {
      const { body } = cloneSection('projects', 'os');
      const div = document.createElement('div');
      div.className = 'os-doc';
      if (body) div.appendChild(body);
      else div.innerHTML = `<div class="sec-body">${d.projects.map((p) => `<article class="os-proj"><h3><a href="${esc(p.repo)}" target="_blank" rel="noopener">${esc(p.name)}</a></h3><p class="os-proj-sub">${esc(p.sub)} · ${esc(p.duration)}</p><p>${esc(p.lede)}</p><p class="os-proj-stack">${p.stack.map(esc).join(' · ')}</p><p><a href="#/${esc(p.id)}">Read more →</a></p></article>`).join('')}${(d.builds || []).map((b) => `<article class="os-proj"><h3><a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.name)}</a></h3><p class="os-proj-sub">${esc(b.tag)}</p><p>${esc(b.text)}</p><p class="os-proj-stack">${b.stack.map(esc).join(' · ')}</p></article>`).join('')}<p><a href="#/lab">The lab: four agent builds, with clips →</a></p></div>`;
      return div;
    }
    if (k === 'lab') {
      // the page's lab section (demo figures included; ui/demos.js wires the clips)
      const { body } = cloneSection('lab', 'os');
      const div = document.createElement('div');
      div.className = 'os-doc';
      if (d.lab) div.innerHTML = `<p class="os-md-h"># ${esc(d.lab.title)}</p>`;
      if (body) div.appendChild(body);
      else if (d.lab) div.insertAdjacentHTML('beforeend', `<div class="sec-body"><p>${esc(d.lab.lede)}</p>${d.lab.items.map((p) => `<article class="os-proj"><h3><a href="${esc(p.repo)}" target="_blank" rel="noopener">${esc(p.name)}</a></h3><p class="os-proj-sub">${esc(p.tag)}</p><p>${esc(p.text)}</p><p class="os-proj-stack">${p.stack.map(esc).join(' · ')}</p></article>`).join('')}<p><a href="#/lab">Watch the clips →</a></p></div>`);
      return div;
    }
    if (k === 'resume') {
      const div = document.createElement('div');
      div.className = 'os-resume-wrap';
      div.innerHTML = `<p class="os-resume-bar"><a class="os-chip" href="${esc(d.person.resume)}" target="_blank" rel="noopener">${icon('ext')}<span>Open PDF</span></a><a class="os-chip" href="${esc(d.person.resume)}" download>${icon('download')}<span>Download</span></a></p><pre class="os-resume">${esc(resumeText(d))}</pre>`;
      return div;
    }
    if (k === 'links') {
      const p = d.person;
      const rows = [
        ['github', 'GitHub', p.github, p.githubLabel],
        ['linkedin', 'LinkedIn', p.linkedin, p.linkedinLabel],
        ['mail', 'Email', `mailto:${p.email}`, p.email],
        ['phone', 'Call', p.phoneHref, p.phone],
        ['resume', 'Résumé (PDF)', p.resume, 'Abhinay_Kumar_Resume.pdf'],
      ];
      const ul = document.createElement('ul');
      ul.className = 'os-links';
      ul.innerHTML = rows.map(([ic, l, href, h]) => {
        const ext = /^https?:|\.pdf$/.test(href);
        return `<li><a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${icon(ic)}<span class="os-link-l">${esc(l)}</span><span class="os-link-h">${esc(h)}</span></a></li>`;
      }).join('') + `<li><button type="button" class="os-link-copy" data-copy="${esc(p.email)}">${icon('copy')}<span class="os-link-l">Copy email</span><span class="os-link-h">${esc(p.email)}</span></button></li>`;
      return ul;
    }
    return document.createElement('div');
  }

  function build(k) {
    const cfg = WINS[k];
    const win = document.createElement('section');
    win.className = `os-win os-win--${k}`;
    win.dataset.win = k;
    win.setAttribute('aria-label', cfg.label);
    const [x, y, w, h] = cfg.rect;
    Object.assign(win.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    win.innerHTML = `<header class="os-win-bar"><span class="os-win-dots" aria-hidden="true"><i></i><i></i><i></i></span><h3 class="os-win-title" tabindex="-1">${esc(cfg.title)}</h3><button type="button" class="os-win-x" aria-label="Close ${esc(cfg.label)} window">${icon('close')}</button></header><div class="os-win-body"></div>`;
    const body = $('.os-win-body', win);
    if (k === 'terminal') term = createTerminal(ctx, body);
    else body.appendChild(contentFor(k));
    $('.os-win-x', win).addEventListener('click', () => hideWin(k));
    win.addEventListener('pointerdown', () => raise(k), true);
    win.addEventListener('focusin', () => raise(k));
    draggable(win);
    desk.appendChild(win);
    wins.set(k, win);
    return win;
  }

  function raise(k) {
    const w = wins.get(k);
    if (!w) return;
    if (front !== k) { w.style.zIndex = String(++z); front = k; }
    for (const [key, el] of wins) el.classList.toggle('is-front', key === k);
    syncDock();
  }

  function syncDock() {
    $$('[data-win]', dock).forEach((b) => {
      const w = wins.get(b.dataset.win);
      const isOpen = !!w && !w.hidden;
      b.setAttribute('aria-pressed', String(isOpen));
      b.classList.toggle('is-open', isOpen);
      b.classList.toggle('is-active', isOpen && b.dataset.win === front);
    });
  }

  function showWin(k, { focus = true } = {}) {
    if (!WINS[k]) return null;
    const w = wins.get(k) || build(k);
    w.hidden = false;
    raise(k);
    if (focus) {
      if (k === 'terminal') setTimeout(() => term && term.focus(), 30);
      else { const t = $('.os-win-title', w); t && t.focus({ preventScroll: true }); }
    }
    return w;
  }

  function hideWin(k) {
    const w = wins.get(k);
    if (!w) return;
    ctx.onHide && ctx.onHide(w);
    w.hidden = true;
    if (front === k) {
      front = null;
      const next = [...wins.entries()].filter(([, el]) => !el.hidden).sort((a, b) => +b[1].style.zIndex - +a[1].style.zIndex)[0];
      if (next) raise(next[0]);
    }
    syncDock();
    const target = (front && $('.os-win-title', wins.get(front))) || $(`[data-win="${k}"]`, dock);
    target && target.focus({ preventScroll: true });
  }

  function draggable(win) {
    const bar = $('.os-win-bar', win);
    let id = null, sx = 0, sy = 0, ox = 0, oy = 0;
    bar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || os.classList.contains('os--full') || !matchMedia('(pointer: fine)').matches) return;
      id = e.pointerId; sx = e.clientX; sy = e.clientY; ox = win.offsetLeft; oy = win.offsetTop;
      bar.setPointerCapture(id);
      win.classList.add('is-drag');
    });
    bar.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const maxX = desk.clientWidth - 80;
      const maxY = desk.clientHeight - 30;
      const nx = Math.min(maxX, Math.max(-win.offsetWidth + 120, ox + (e.clientX - sx) / scale));
      const ny = Math.min(maxY, Math.max(0, oy + (e.clientY - sy) / scale));
      win.style.left = `${nx}px`;
      win.style.top = `${ny}px`;
    });
    const end = (e) => { if (e.pointerId === id) { id = null; win.classList.remove('is-drag'); } };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  }

  function fit() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const full = vw < 760 || vh < 500;
    os.classList.toggle('os--full', full);
    wrapEl.classList.toggle('os-wrap--full', full);
    if (full) { scale = 1; os.style.transform = ''; return; }
    scale = Math.min((vw * 0.94) / W, (vh * 0.9) / H, 1.35);
    const x = (vw - W * scale) / 2;
    const y = (vh - H * scale) / 2;
    os.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(4)})`;
  }

  function tickClock() {
    clockEl.textContent = `${localDay()} ${localTime()}`;
  }

  function labels() {
    const page = document.documentElement.classList.contains('mode-page');
    backBtn.textContent = page ? 'ESC · BACK TO THE PAGE' : 'ESC · BACK TO THE ROOM';
    homeBtn.setAttribute('aria-label', page ? 'Back to the page' : 'Back to the room');
  }

  function open(k = 'terminal') {
    if (!open_) {
      const a = document.activeElement;
      restoreTo = a && a !== document.body && !wrapEl.contains(a) ? a : null;
      open_ = true;
      labels();
      fit();
      wrapEl.hidden = false;
      document.documentElement.classList.add('os-open');
      if (!wins.size) { showWin('projects', { focus: false }); }
      tickClock();
      clearInterval(clockTimer);
      clockTimer = setInterval(tickClock, 15000);
      requestAnimationFrame(() => requestAnimationFrame(() => wrapEl.classList.add('is-in')));
      ctx.sound && ctx.sound.play('open');
    }
    showWin(k);
  }

  function close({ restore = true } = {}) {
    if (!open_) return;
    open_ = false;
    ctx.onHide && ctx.onHide(wrapEl);
    clearInterval(clockTimer);
    wrapEl.classList.remove('is-in');
    wrapEl.hidden = true;
    document.documentElement.classList.remove('os-open');
    if (restore && restoreTo && restoreTo.isConnected) {
      try { restoreTo.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    } else if (wrapEl.contains(document.activeElement)) {
      try { document.activeElement.blur(); } catch (e) { /* ignore */ }
    }
    restoreTo = null;
  }

  dock.addEventListener('click', (e) => {
    const b = e.target.closest('[data-win]');
    if (!b) return;
    ctx.sound && ctx.sound.play('click');
    const k = b.dataset.win;
    const w = wins.get(k);
    if (w && !w.hidden && front === k && !os.classList.contains('os--full')) hideWin(k);
    else showWin(k);
  });
  wrapEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="close"]')) { ctx.closeTerminal(); return; }
    if (e.target === wrapEl) ctx.closeTerminal();
  });
  wrapEl.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      if (e.target.closest && e.target.closest('.term') && !e.shiftKey) return; // tab completes
      trapTab(e, os);
    }
  });
  window.addEventListener('resize', () => { if (open_) fit(); });

  return {
    el: wrapEl,
    open,
    close,
    isOpen: () => open_,
    get terminal() { return term; },
    contains: (n) => wrapEl.contains(n),
    /** Esc: clear a half-typed command first; returns true if it consumed the key. */
    handleEscape() {
      if (term && document.activeElement === term.input && term.value) { term.clearInput(); return true; }
      return false;
    },
  };
}
