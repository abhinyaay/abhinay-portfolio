// Toasts: a polite live region with short, mono, amber-edged notes.

let root = null;

function ensureRoot() {
  if (root && root.isConnected) return root;
  root = document.getElementById('toasts');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toasts';
    root.className = 'toasts';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    root.setAttribute('aria-atomic', 'false');
    document.body.appendChild(root);
  }
  return root;
}

export function toast(message, { kind = 'info', ms = 2800 } = {}) {
  const r = ensureRoot();
  const el = document.createElement('div');
  el.className = `toast toast--${kind}`;
  el.textContent = message;
  r.appendChild(el);
  // keep at most 3 visible
  while (r.children.length > 3) r.firstElementChild.remove();
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-on')));
  const hide = () => {
    el.classList.remove('is-on');
    setTimeout(() => el.remove(), 260);
  };
  setTimeout(hide, ms);
  return el;
}
