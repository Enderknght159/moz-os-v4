/* ============================================================
   MOZ OS v3 — ui
   Icons · primitives · overlays · toast · audit · navigation
   ============================================================ */

const I = {
  grid:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  building:'<path d="M4 20.5V6.5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14"/><path d="M14 20.5v-8h4a2 2 0 0 1 2 2v6"/><path d="M3 20.5h18"/><path d="M7.5 8.5h3M7.5 12h3M7.5 15.5h3"/>',
  file:'<path d="M6 3.5h7l5 5v12H6z"/><path d="M13 3.5v5h5"/><path d="M9 13h6M9 16.5h4"/>',
  layers:'<path d="m12 3 8.5 4.5L12 12 3.5 7.5z"/><path d="m3.5 12 8.5 4.5 8.5-4.5"/><path d="m3.5 16.5 8.5 4.5 8.5-4.5"/>',
  check:'<path d="m4.5 12.5 5 5 10-10"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h3"/>',
  wallet:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><path d="M16.5 14.5h1.5"/>',
  coins:'<ellipse cx="9" cy="7.5" rx="5.5" ry="3"/><path d="M3.5 7.5v4c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4"/><path d="M3.5 11.5v4c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4"/><path d="M15 9.2c2.2.4 5.5 1.5 5.5 3.3v4c0 1.7-2.5 3-5.5 3"/>',
  trend:'<path d="M3.5 17.5 9 12l4 4 7.5-8"/><path d="M15 8h5.5v5.5"/>',
  play:'<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="m10.5 9 4.5 3-4.5 3z"/>',
  users:'<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 20c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5"/><path d="M16 5.8a3.2 3.2 0 0 1 0 6"/><path d="M17.5 14.8c2.4.7 4 2.5 4 5.2"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M4.9 7.4l1.9 1.1M17.2 15.5l1.9 1.1M4.9 16.6l1.9-1.1M17.2 8.5l1.9-1.1"/>',
  account:'<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>',
  mail:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  arrow:'<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
  alert:'<path d="M12 4.5 21 20H3z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  lock:'<rect x="4.5" y="10" width="15" height="10.5" rx="2.5"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  bell:'<path d="M6 9.5a6 6 0 0 1 12 0c0 4 1.6 5.5 2 6H4c.4-.5 2-2 2-6Z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  globe:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.4 2.4 3.5 5.3 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.3-3.5-8.5S9.6 5.9 12 3.5Z"/>',
  spark:'<path d="M12 3.5 13.7 9l5.5 1.7-5.5 1.7L12 18l-1.7-5.6L4.8 10.7 10.3 9z"/>',
  trash:'<path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  upload:'<path d="M12 16V5"/><path d="m7 9.5 5-5 5 5"/><path d="M4.5 15.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
  filter:'<path d="M4 6.5h16M7 12h10M10 17.5h4"/>',
  eye:'<path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  edit:'<path d="M4.5 19.5h4L20 8l-4-4L4.5 15.5z"/><path d="m14 6 4 4"/>',
  send:'<path d="M20.5 3.5 3.5 10l7 2.5L13 20z"/>',
  cash:'<rect x="2.5" y="6.5" width="19" height="11" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  chevronDown:'<path d="m6 9.5 6 6 6-6"/>',
  chevronLeft:'<path d="m14 6-6 6 6 6"/>',
  chevronRight:'<path d="m10 6 6 6-6 6"/>',
  rows:'<path d="M3.5 6.5h17M3.5 12h17M3.5 17.5h17"/>',
  board:'<rect x="3.5" y="3.5" width="5" height="17" rx="1.4"/><rect x="10" y="3.5" width="5" height="11" rx="1.4"/><rect x="16.5" y="3.5" width="4" height="14" rx="1.4"/>',
  target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5"/>',
  inbox:'<path d="M3.5 13.5 6 5.3A2 2 0 0 1 7.9 4h8.2a2 2 0 0 1 1.9 1.3l2.5 8.2"/><path d="M3.5 13.5h4l1.2 2.2h6.6l1.2-2.2h4v3.9a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2z"/>',
  chart:'<path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V7.5M16 16v-2.5"/>',
  download:'<path d="M12 4v11M7 10.5 12 15.5l5-5M4.5 20h15"/>',
  print:'<path d="M7 9V4h10v5"/><rect x="3.5" y="9" width="17" height="7.5" rx="1.6"/><path d="M7 16.5h10V21H7z"/>',
  external:'<path d="M14 4h6v6M20 4l-8.5 8.5"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 18.5V7.5A1.5 1.5 0 0 1 5.5 6H10"/>',
  corner:'<path d="M6 5v7a4 4 0 0 0 4 4h8"/><path d="m15 13 3 3-3 3"/>',
  refresh:'<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>',
  checkCircle:'<circle cx="12" cy="12" r="8.5"/><path d="m8.2 12.2 2.6 2.6 5-5.2"/>',
  info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.9v.4"/>'
};
function icon(name, cls) {
  return `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name] || I.file}</svg>`;
}

/* the one chromatic glyph: a progress bar that bends at the head.
   It runs with the reading direction — the tail starts the scale. */
function specArrow(size) {
  const s = size || 22;
  const rtl = I18N.dir === 'rtl';
  const d = rtl ? 'M21 12H5M11.5 5.5 5 12l6.5 6.5' : 'M3 12h16M12.5 5.5 19 12l-6.5 6.5';
  const g = rtl ? 'specGradR' : 'specGrad';
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="url(#${g})" stroke-width="3.2" stroke-linecap="butt" stroke-linejoin="miter"/></svg>`;
}

/* ---------- actions registry (filled by screen modules) ---------- */
const ACTIONS = {};

/* ---------- primitives ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const st = key => STATUS[key] || { t:S('—','—'), tone:'neutral' };
function statusPill(key) {
  const s = st(key);
  return `<span class="pill pill--${s.tone}"><span class="dot"></span>${esc(L(s.t))}</span>`;
}
const channelLabel = ch => ({
  reel: T('ريل','Reel'), carousel: T('كاروسيل','Carousel'), post: T('بوست','Post'), story: T('ستوري','Story')
}[ch] || ch);

function headBig(value, label) {
  return `<div class="head__big">${value}<small>${esc(label)}</small></div>`;
}

function emptyState({ title, body, action }) {
  return `<div class="empty">
    <div class="empty__t">${esc(title)}</div>
    <div class="empty__b">${esc(body)}</div>
    ${action ? `<button class="btn btn--sm" data-go="${action.to}">${esc(action.label)}</button>` : ''}
  </div>`;
}

function errorState() {
  return `<div class="stack-4">
    <div class="alertbar">
      <span>${icon('alert')}</span>
      <div><b>${T('تعذّر تحميل البيانات. لم يُفقد شيء.','Could not load. Nothing was lost.')}</b>
      <span class="small muted">${T('أعد المحاولة؛ لا كتابة قبل التأكيد.','Retry; nothing is writable before you confirm.')}</span></div>
      <button class="btn btn--sm btn--ghost" data-act="retry">${T('أعد المحاولة','Retry')}</button>
    </div>
    ${skeleton(4)}
  </div>`;
}

function skeleton(n) {
  let out = '<div class="skeleton">';
  for (let i = 0; i < (n || 3); i++) out += '<div class="sk"></div>';
  return out + '</div>';
}

/* ---------- overlay ---------- */
let overlayCloser = null;
function openSheet({ title, sub, body, foot, wide, onMount, labelledBy }) {
  const root = document.getElementById('overlayRoot');
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  const layer = document.createElement('div');
  layer.className = 'sheet' + (wide ? ' sheet--wide' : '');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-labelledby', 'sheetTitle');
  layer.innerHTML = `
    <div class="sheet__head">
      <div>
        <div class="sheet__title" id="sheetTitle">${esc(title || '')}</div>
        ${sub ? `<div class="sheet__sub">${esc(sub)}</div>` : ''}
      </div>
      <button class="sheet__x" data-close aria-label="${T('إغلاق','Close')}">${icon('x')}</button>
    </div>
    <div class="sheet__body">${body || ''}</div>
    ${foot ? `<div class="sheet__foot">${foot}</div>` : ''}`;
  root.appendChild(scrim);
  root.appendChild(layer);
  document.body.style.overflow = 'hidden';
  const prev = document.activeElement;
  requestAnimationFrame(() => {
    scrim.classList.add('is-in');
    layer.classList.add('is-in');
    const first = layer.querySelector('[autofocus],input:not([type=hidden]),button:not([data-close]),select,textarea,a[href]');
    (first || layer).focus({ preventScroll: true });
  });

  function close() {
    scrim.classList.remove('is-in');
    layer.classList.add('is-out');
    setTimeout(() => {
      scrim.remove(); layer.remove();
      document.body.style.overflow = '';
      overlayCloser = null;
      if (prev && prev.focus) prev.focus({ preventScroll: true });
    }, 180);
  }
  overlayCloser = close;
  scrim.addEventListener('click', close);
  layer.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
  layer.addEventListener('keydown', e => trapFocus(layer, e));
  if (onMount) onMount(layer, close);
  return { layer, close };
}

/* route changes must never leave a sheet floating over the next screen */
function closeOverlay() {
  const root = document.getElementById('overlayRoot');
  if (!root) return;
  root.querySelectorAll('.sheet, .scrim').forEach(el => el.remove());
  overlayCloser = null;
  document.body.style.overflow = '';
}

function trapFocus(container, e) {  if (e.key === 'Escape') { e.stopPropagation(); overlayCloser && overlayCloser(); return; }
  if (e.key !== 'Tab') return;
  const nodes = [...container.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
    .filter(n => n.offsetParent !== null);
  if (!nodes.length) return;
  const first = nodes[0], last = nodes[nodes.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && overlayCloser) { e.preventDefault(); overlayCloser(); } });

/* ---------- toast ---------- */
function toast(msg, opts) {
  const root = document.getElementById('toastRoot');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `${icon((opts && opts.icon) || 'check')}<span>${esc(msg)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity 180ms ease';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 200);
  }, (opts && opts.ms) || 3600);
}

/* ---------- navigation ---------- */
function go(path) {
  progress();
  if (location.hash === '#' + path) { if (window.render) window.render(); return; }
  location.hash = path;
}
function progress() {
  const p = document.querySelector('.progress');
  if (!p) return;
  p.classList.remove('is-run');
  void p.offsetWidth;
  p.classList.add('is-run');
}
function bindNav(root) {
  (root || document).querySelectorAll('[data-go]').forEach(n => {
    n.addEventListener('click', e => {
      const t = e.target.closest('[data-go]');
      if (!t || e.target.closest('[data-stop]')) return;
      e.preventDefault(); go(t.dataset.go);
    });
  });
}
function fixTables(root) {
  (root || document).querySelectorAll('table').forEach(t => {
    t.querySelectorAll('thead th').forEach(th => { if (!th.hasAttribute('scope')) th.setAttribute('scope', 'col'); });
  });
}

/* ---------- session audit (audit_log) ---------- */
function audit(action, entity, detail) {
  if (!window.STATE) return;
  STATE.audit.unshift({
    at: new Date().toISOString().slice(11, 16),
    role: ROLE[STATE.role].id,
    user: L(ROLE[STATE.role]),
    action, entity, detail
  });
  if (STATE.audit.length > 60) STATE.audit.pop();
}

/* ---------- tiny helpers ---------- */
const roleInit = r => T(r.initial, r.en.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase());
const qs = (s, r) => (r || document).querySelector(s);const qsa = (s, r) => [...(r || document).querySelectorAll(s)];
const sum = (arr, f) => arr.reduce((n, x) => n + (f ? f(x) : x), 0);
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
