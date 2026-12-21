// Small shared helpers for the UI layer (no dependencies).

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const rmQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reducedMotion = () => !!(rmQuery && rmQuery.matches);

export const isMac = () => /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');

export function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, String(value));
  } catch (e) { /* private mode etc. */ }
  return null;
}

export function isTyping(el) {
  if (!el) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}

// ── icons (24×24, stroke) ─────────────────────────────────────────────
const ICONS = {
  about: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>',
  projects: '<path d="M3 6.5h6l2 2h10v10.5H3z"/><path d="M3 10.5h18"/>',
  terminal: '<rect x="2.5" y="4" width="19" height="16" rx="1.5"/><path d="M6.5 9.5l3 2.5-3 2.5M12 15h5"/>',
  resume: '<path d="M6 2.8h8.5L19 7.3V21H6z"/><path d="M14.5 2.8v4.5H19M9 11h7M9 14h7M9 17h4.5"/>',
  links: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  room: '<path d="M4 20V9l8-5.5L20 9v11"/><path d="M9.5 20v-6h5v6M2.5 20h19"/>',
  github: '<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7.5 10.5V17M7.5 7.2v.1M11.5 17v-6.5M11.5 13.2c0-1.6 1.1-2.7 2.5-2.7s2.5 1 2.5 2.7V17"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M3.5 6l8.5 7 8.5-7"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="1.5"/><path d="M15.5 8.5V4.5a1 1 0 0 0-1-1h-10a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h4"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  page: '<path d="M5 3h10l4 4v14H5z"/><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4.5"/>',
  download: '<path d="M12 3.5v11.5M7 10.5l5 5 5-5"/><path d="M4 18v2.5h16V18"/>',
  lab: '<path d="M9.5 3h5M10.5 3v6.2L5.2 18.6A1.6 1.6 0 0 0 6.6 21h10.8a1.6 1.6 0 0 0 1.4-2.4L13.5 9.2V3"/><path d="M7.6 15h8.8"/>',
  lamp: '<path d="M6 20.5h8M10 20.5L7 11l6-5.5"/><path d="M11.5 3.5l6 4.5-5.5 4z"/><path d="M17 12.5l1.5 2M19 10.5l2 .8"/>',
  fan: '<circle cx="12" cy="9.5" r="6.5"/><path d="M12 9.5c-1-2.5 0-4.500 1.500-4.500M12 9.500c2.700-.300 4 1.300 3.300 2.700M12 9.500c-1.600 2-3.800 1.800-4.300.3M12 16v4.500M8.500 20.500h7"/>',
  pager: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M6.5 9.5h8v3.5h-8zM17 10v.1M17 13v.1"/>',
};

export function icon(name, cls = 'ic') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
}

// ── focus helpers ─────────────────────────────────────────────────────
const FOCUSABLE =
  'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focusables(root) {
  return $$(FOCUSABLE, root).filter((el) => !el.hidden && !el.closest('[hidden]') && (el.offsetParent !== null || el === document.activeElement));
}

/** Keep Tab inside `root`. Returns true if it handled the event. */
export function trapTab(e, root) {
  if (e.key !== 'Tab' || !root) return false;
  const list = focusables(root);
  if (!list.length) { e.preventDefault(); return true; }
  const first = list[0];
  const last = list[list.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || !root.contains(active))) { e.preventDefault(); last.focus(); return true; }
  if (!e.shiftKey && (active === last || !root.contains(active))) { e.preventDefault(); first.focus(); return true; }
  return false;
}

// ── clipboard ─────────────────────────────────────────────────────────
export async function copyText(text) {
  text = String(text ?? '');
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;left:-1000px;opacity:0';
    document.body.appendChild(ta);
    const prev = document.activeElement;
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    if (prev && prev.focus) prev.focus({ preventScroll: true });
    return ok;
  } catch (e) {
    return false;
  }
}

// ── time ──────────────────────────────────────────────────────────────
export const TZ = 'Asia/Kolkata';
const fmtCache = new Map();
function fmt(key, opts) {
  if (!fmtCache.has(key)) {
    try { fmtCache.set(key, new Intl.DateTimeFormat(opts.locale || 'en-US', opts)); }
    catch (e) { fmtCache.set(key, new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'UTC' })); }
  }
  return fmtCache.get(key);
}
export const localTime = (d = new Date()) => fmt('lt', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(d);
export const utcTime = (d = new Date()) => fmt('ut', { locale: 'en-GB', timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
export const localDay = (d = new Date()) => fmt('ld', { timeZone: TZ, weekday: 'short' }).format(d);
export const longDate = (tz, d = new Date()) =>
  fmt('long:' + tz, { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: tz !== 'UTC', timeZoneName: 'short' }).format(d);

// Simple fuzzy scorer (substring wins, then in-order char match). -1 = no match.
export function fuzzyScore(q, text) {
  q = String(q || '').toLowerCase().trim();
  if (!q) return 0;
  const t = String(text || '').toLowerCase();
  const at = t.indexOf(q);
  if (at >= 0) return 1000 - at * 3 - (t.length - q.length) * 0.5 + (at === 0 || /[\s·/@.\-]/.test(t[at - 1]) ? 200 : 0);
  let score = 0, from = 0, run = 0, first = -1;
  for (const ch of q) {
    if (ch === ' ') continue;
    const i = t.indexOf(ch, from);
    if (i < 0) return -1;
    if (first < 0) first = i;
    run = i === from ? run + 1 : 0;
    score += 10 + run * 8 + (i === 0 || /[\s·/@.\-]/.test(t[i - 1]) ? 25 : 0) - Math.min(8, i - from);
    from = i + 1;
  }
  return score - first;
}

export function highlight(label, q) {
  if (!q) return esc(label);
  const lower = label.toLowerCase();
  const ql = q.toLowerCase().trim();
  const at = lower.indexOf(ql);
  if (at >= 0) return `${esc(label.slice(0, at))}<mark>${esc(label.slice(at, at + ql.length))}</mark>${esc(label.slice(at + ql.length))}`;
  const chars = ql.replace(/\s+/g, '');
  let out = '', j = 0;
  for (let i = 0; i < label.length; i++) {
    if (j < chars.length && lower[i] === chars[j]) { out += `<mark>${esc(label[i])}</mark>`; j++; }
    else out += esc(label[i]);
  }
  return j === chars.length ? out : esc(label);
}

export function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...new Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
