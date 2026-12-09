/* ============================================================
   MOZ OS v4 — core
   One shell, eight destinations, two scopes.
   Destination × scope is a facet, never a tree.
   ============================================================ */

const V4_UI_KEY = 'moz.v4.ui';
const V4_SCOPE_KEY = 'moz.v4.scope';

const STATE = {
  role: 'owner',
  route: null,
  scope: 'all',
  clientId: 'c1',
  contentView: 'board',
  calMonth: '',
  calMode: 'week',
  planTab: 'year',
  moneyTab: 'invoices',
  teamTab: 'people',
  filter: '',
  search: '',
  quiet: false,
  lang: I18N.lang,
  lastKey: null,
  audit: [],
  nextAction: null,
  itemId: 'i01',
  note: ''
};

(function loadV4UI() {
  try {
    const raw = localStorage.getItem(V4_UI_KEY);
    if (raw) {
      const u = JSON.parse(raw);
      ['role','scope','clientId','contentView','calMode','planTab','moneyTab','teamTab','quiet'].forEach(k => {
        if (u[k] != null) STATE[k] = u[k];
      });
    }
    const s = localStorage.getItem(V4_SCOPE_KEY);
    if (s) STATE.scope = s;
  } catch (e) {}
})();

STATE.calMonth = STATE.calMonth || DB.today.slice(0, 7);

function v4SaveUI() {
  try {
    localStorage.setItem(V4_UI_KEY, JSON.stringify({
      role: STATE.role, scope: STATE.scope, clientId: STATE.clientId,
      contentView: STATE.contentView, calMode: STATE.calMode,
      planTab: STATE.planTab, moneyTab: STATE.moneyTab, teamTab: STATE.teamTab,
      quiet: STATE.quiet
    }));
    localStorage.setItem(V4_SCOPE_KEY, STATE.scope);
  } catch (e) {}
}

/* ---------- dates ---------- */
const v4Pad = n => String(n).padStart(2, '0');
const v4Iso = d => `${d.getFullYear()}-${v4Pad(d.getMonth() + 1)}-${v4Pad(d.getDate())}`;
const v4Parse = iso => { const [y, m, d] = String(iso || DB.today).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const v4Today = () => DB.today || v4Iso(new Date());
const v4AddDays = (iso, n) => { const d = v4Parse(iso); d.setDate(d.getDate() + n); return v4Iso(d); };
const v4Diff = (a, b) => Math.round((v4Parse(b) - v4Parse(a)) / 86400000);
const v4MonthKey = s => String(s || '').slice(0, 7);
const v4MonthDays = k => { const [y, m] = String(k).split('-').map(Number); return new Date(y, m, 0).getDate(); };
const v4WeekStart = s => {
  const d = v4Parse(s);
  const off = (d.getDay() + 1) % 7; // Saturday first
  return v4Iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - off));
};
const v4MonthLabel = k => {
  const [y, m] = String(k).split('-').map(Number);
  return T(`${AR_MONTHS[m - 1]} ${y}`, `${EN_MONTHS[m - 1]} ${y}`);
};
const v4WeekLabel = (start) => `${dateShort(start)} — ${dateShort(v4AddDays(start, 6))}`;

/* ---------- clients & scope ---------- */
function v4Client(id) { return CLIENTS[id] || null; }
function v4AllClients() {
  return Object.keys(CLIENTS).map(id => CLIENTS[id]).filter(c => c && c.status !== 'archived');
}
function v4AllowedClients() {
  const all = v4AllClients();
  if (STATE.role === 'owner') return all;
  if (STATE.role === 'account_manager') return all;
  if (v4IsAgency(STATE.role)) return all;
  const fixed = v4FixedClient();
  return fixed ? all.filter(c => c.id === fixed.id) : [];
}
function v4FixedClient() {
  if (v4IsAgency(STATE.role)) return null;
  const m = Store.list('memberships').find(x =>
    x && x.clientId && x.roleKey === STATE.role && x.status === 'active');
  return CLIENTS[(m && m.clientId) || STATE.clientId] || v4AllClients()[0] || null;
}
function v4ScopeClients() {
  if (STATE.scope === 'all') return v4AllowedClients();
  const c = v4Client(STATE.scope);
  return c && v4AllowedClients().some(x => x.id === c.id) ? [c] : v4AllowedClients();
}
function v4ActiveClient() {
  if (STATE.scope !== 'all') return v4Client(STATE.scope);
  return v4Client(STATE.clientId) || v4AllowedClients()[0] || null;
}
function v4ScopeLabel() {
  if (STATE.scope === 'all') return T('كل العملاء', 'All clients');
  const c = v4Client(STATE.scope);
  return c ? L(c.name) : T('كل العملاء', 'All clients');
}
function v4SetScope(id, opts) {
  const allowed = v4AllowedClients();
  const next = id === 'all' ? 'all' : (allowed.some(c => c.id === id) ? id : 'all');
  if (!v4IsAgency(STATE.role)) {
    const fixed = v4FixedClient();
    STATE.scope = fixed ? fixed.id : 'all';
    STATE.clientId = STATE.scope === 'all' ? (next === 'all' ? STATE.clientId : next) : STATE.scope;
  } else {
    STATE.scope = next;
    if (next !== 'all') STATE.clientId = next;
  }
  v4SaveUI();
  v4SyncScopeUrl();
  if (!opts || opts.render !== false) render();
}
function v4SyncScopeUrl() {
  try {
    const raw = String(location.hash || '#/today').replace(/^#/, '');
    const [path, q] = raw.split('?');
    const params = new URLSearchParams(q || '');
    if (v4IsAgency(STATE.role) && STATE.scope !== 'all') params.set('scope', STATE.scope);
    else params.delete('scope');
    const next = params.toString();
    history.replaceState(null, '', '#' + path + (next ? '?' + next : ''));
  } catch (e) {}
}
function v4InScope(rec) {
  if (!rec) return false;
  if (STATE.scope === 'all') return true;
  const id = rec.client || rec.clientId || rec.engagementId;
  return String(id || '') === String(STATE.scope);
}

/* ---------- data selectors ---------- */
function v4Items() { return Store.list('items').filter(v4InScope); }
function v4Tasks() { return Store.list('tasks').filter(v4InScope); }
function v4Shoots() { return Store.list('shoots').filter(v4InScope); }
function v4Requests() { return Store.list('requests').filter(v4InScope); }
function v4Invoices() { return Store.list('invoices').filter(v4InScope); }
function v4Reports() { return Store.list('reports').filter(v4InScope); }
function v4InvoicesLive() {
  return v4Invoices().filter(v => v.status !== 'revoked');
}
function v4InvoiceAmount(v) { return Number(v && v.amount) || 0; }
function v4InvoicePaid(v) { return Number(v && v.paid) || 0; }
function v4InvoiceLeft(v) { return Math.max(0, v4InvoiceAmount(v) - v4InvoicePaid(v)); }
function v4Due() { return v4InvoicesLive().reduce((n, v) => n + v4InvoiceLeft(v), 0); }
function v4Overdue() {
  return v4InvoicesLive().filter(v => v4InvoiceLeft(v) > 0 && v.due && String(v.due) < v4Today())
    .sort((a, b) => String(a.due).localeCompare(String(b.due)))[0] || null;
}
function v4Waiting(clientId) {
  return Store.list('items').filter(i =>
    (clientId ? i.client === clientId : v4InScope(i)) &&
    (i.status === 'client_review' || i.status === 'changes'));
}
function v4Late(clientId) {
  return Store.list('items').filter(i =>
    (clientId ? i.client === clientId : v4InScope(i)) &&
    String(i.date || '') < v4Today() &&
    ['published','changes','blocked'].indexOf(i.status) < 0 &&
    i.status !== 'approved'
  );
}
function v4OpenRequests(clientId) {
  return Store.list('requests').filter(r =>
    (clientId ? r.client === clientId : v4InScope(r)) &&
    ['open','received','in_progress'].indexOf(r.status) > -1
  );
}
function v4NextShoot(clientId) {
  return Store.list('shoots')
    .filter(s => (clientId ? s.client === clientId : v4InScope(s)) && s.status !== 'canceled' && s.status !== 'done')
    .filter(s => String(s.date || '') >= v4Today())
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0] || null;
}
function v4MonthReports(clientId, month) {
  const key = month || v4MonthKey(v4Today());
  return Store.list('reports').filter(r =>
    (clientId ? r.clientId === clientId : v4InScope({ client: r.clientId })) &&
    v4MonthKey(r.periodStart || r.date) === key
  );
}
function v4ReportReach(clientId, month) {
  return v4MonthReports(clientId, month).reduce((n, r) => n + (Number(r.reach) || 0), 0);
}
function v4ReportSpend(clientId, month) {
  return v4MonthReports(clientId, month).reduce((n, r) => n + (Number(r.spend) || 0), 0);
}
function v4ReportSignups(clientId, month) {
  return v4MonthReports(clientId, month).reduce((n, r) => n + (Number(r.signups) || 0), 0);
}
function v4Contract(c) {
  const e = c && c.engagement || {};
  if (!e.start || !e.code) return null;
  const end = e.end || (typeof contractEnd === 'function' ? contractEnd(e.start) : v4AddDays(e.start, 364));
  const total = v4Diff(e.start, end) + 1;
  const passed = Math.max(0, Math.min(total, v4Diff(e.start, v4Today()) + 1));
  return { start: e.start, end, total, passed, left: Math.max(0, total - passed), pct: total ? Math.round(passed / total * 100) : 0 };
}
function v4CurrentPeriod(c) {
  const e = c && c.engagement || {};
  const list = Array.isArray(e.periods) ? e.periods : [];
  return list.find(p => v4Today() >= p.start && v4Today() <= p.end) || list[0] || null;
}
function v4CurrentPhase(c) {
  const p = v4CurrentPeriod(c);
  if (!p) return null;
  const list = Array.isArray(p.phases) ? p.phases : [];
  return list.find(ph => v4Today() >= ph.start && v4Today() <= ph.end) || list[0] || null;
}
function v4NextMilestone() {
  const out = [];
  v4ScopeClients().forEach(c => {
    const p = v4CurrentPhase(c);
    if (p && p.milestoneDue && p.milestoneDue >= v4Today()) out.push({ client: c, phase: p, date: p.milestoneDue });
  });
  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)))[0] || null;
}

/* ---------- capability gates ----------
   The screen may exist; the write does not. Client roles read, and only act
   when the record's own state invites that act (client_review, planned shoot). */
function v4Can(cap) {
  const r = ROLE[STATE.role];
  return !!(r && r.caps && r.caps.has(cap));
}
function v4CanContent() { return v4Can('content.write'); }
function v4CanPlan() { return v4Can('plan.write'); }
function v4CanProduction() { return v4Can('production.write'); }
function v4CanShoots() { return v4Can('shoots.write'); }
function v4CanFinance() { return v4Can('finance.write'); }
function v4CanMembers() { return v4Can('members.write') && v4Can('invite.create'); }
function v4CanApproveInternal() { return v4Can('approval.internal'); }
function v4CanApproveClient() { return v4Can('approval.client'); }
function v4CanPublish() { return v4Can('publish.manage'); }
function v4IsClientDoor() { return !v4IsAgency(STATE.role); }

/* ---------- form faces ----------
   Every field says what it is before you read it. The primitive stays
   the primitive; the face is a label-level cue, never a new control. */
const V4_FIELD_ICON = {
  name: 'building', client: 'building', sector: 'grid', currency: 'wallet',
  owner: 'users', contact: 'account', voice: 'spark', note: 'file', notes: 'file',
  admin_email: 'mail', fullName: 'account', email: 'mail', phone: 'send', role: 'users',
  title: 'file', format: 'layers', pillar: 'target', date: 'calendar', due: 'calendar',
  dueBy: 'clock', weekStart: 'calendar', goal: 'target', time: 'clock', place: 'building',
  crew: 'users', status: 'check', kind: 'inbox', reach: 'eye', impressions: 'eye',
  engagement: 'trend', followers: 'users', signups: 'target', spend: 'wallet',
  totalFollowers: 'users', campaigns: 'spark', link: 'link', recs: 'file',
  amount: 'wallet', paid: 'cash', number: 'file', issued: 'calendar',
  quota: 'target', fee: 'wallet', start: 'calendar', end: 'calendar',
  reason: 'file', password: 'lock', email_confirm: 'mail'
};
function v4PolishForm(root) {
  if (!root) return;
  root.querySelectorAll('.f-field').forEach(f => {
    if (f.dataset.faced) return;
    f.dataset.faced = '1';
    const field = f.dataset.name || '';
    const name = V4_FIELD_ICON[field] || (f.dataset.f === 'date' ? 'calendar' : f.dataset.f === 'combo' ? 'chevronDown' : 'file');
    const label = f.querySelector('.f-label');
    if (label && !label.querySelector('.f-face')) {
      label.insertAdjacentHTML('afterbegin', `<span class="f-face" aria-hidden="true">${icon(name)}</span>`);
    }
    if (['reach','impressions','engagement','followers','signups','spend','totalFollowers','campaigns','amount','paid','quota'].indexOf(field) > -1) {
      const input = f.querySelector('input');
      if (input) { input.setAttribute('inputmode', 'decimal'); input.style.fontFamily = 'var(--font-num)'; }
    }
  });
}
const v4OpenSheetBase = openSheet;
window.openSheet = function (opts) {
  const api = v4OpenSheetBase(opts);
  if (api && api.layer) setTimeout(() => v4PolishForm(api.layer), 0);
  return api;
};

/* one custom listbox for every non-form choice. No browser select. */
function v4SelectHTML(o) {
  o = o || {};
  const options = o.options || [];
  const current = options.find(x => String(x.value) === String(o.value)) || options[0] || { value: '', label: '' };
  return `<div class="v4-select${o.small ? ' v4-select--sm' : ''}" data-v4-select data-value="${esc(current.value)}">
    <input type="hidden"${o.id ? ` id="${esc(o.id)}"` : ''}${o.attrs ? ' ' + o.attrs : ''} value="${esc(current.value)}">
    <button type="button" class="v4-select__b" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(o.ariaLabel || '')}">
      <span class="v4-select__v">${esc(current.label)}</span>
      <span class="v4-select__c">${icon('chevronDown')}</span>
    </button>
    <span class="v4-select__data" hidden>${esc(JSON.stringify(options))}</span>
  </div>`;
}
let v4SelectClose = null;
function v4OpenSelect(wrap) {
  if (v4SelectClose) { v4SelectClose(); return; }
  const button = wrap.querySelector('.v4-select__b');
  const input = wrap.querySelector('input');
  const data = wrap.querySelector('.v4-select__data');
  if (!button || !input || !data) return;
  let options = [];
  try { options = JSON.parse(data.textContent || '[]'); } catch (e) { options = []; }
  const rect = button.getBoundingClientRect();
  const panel = document.createElement('div');
  panel.className = 'v4-menu v4-menu--select';
  panel.setAttribute('role', 'listbox');
  const width = Math.max(rect.width, 180);
  let left = rect.left;
  if (left + width > window.innerWidth - 12) left = window.innerWidth - width - 12;
  panel.style.width = width + 'px';
  panel.style.left = Math.max(12, left) + 'px';
  panel.style.top = Math.min(rect.bottom + 6, window.innerHeight - 120) + 'px';
  panel.innerHTML = `<div class="v4-menu__list" style="padding:6px">${options.map((x, i) =>
    `<button type="button" class="v4-menu__row${String(x.value) === String(input.value) ? ' is-on' : ''}" data-sel="${i}">
      <span class="v4-menu__m"><b>${esc(x.label)}</b></span>
      ${String(x.value) === String(input.value) ? `<span class="v4-menu__dot">${icon('check')}</span>` : ''}
    </button>`).join('')}</div>`;
  document.body.appendChild(panel);
  button.setAttribute('aria-expanded', 'true');
  function close() {
    button.setAttribute('aria-expanded', 'false');
    panel.classList.remove('is-in');
    setTimeout(() => panel.remove(), 120);
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('scroll', close, true);
    window.removeEventListener('resize', close);
    v4SelectClose = null;
  }
  function outside(e) {
    if (panel.contains(e.target) || button.contains(e.target)) return;
    close();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); button.focus(); }
  }
  v4SelectClose = close;
  requestAnimationFrame(() => panel.classList.add('is-in'));
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('scroll', close, true);
  window.addEventListener('resize', close);
  panel.querySelectorAll('[data-sel]').forEach(b => b.addEventListener('click', () => {
    const x = options[Number(b.dataset.sel)];
    if (!x) return;
    input.value = x.value;
    wrap.dataset.value = x.value;
    wrap.querySelector('.v4-select__v').textContent = x.label;
    close();
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }));
}

/* ---------- small renderers ---------- */
function v4ClientTag(clientId, opts) {
  const c = v4Client(clientId);
  if (!c) return '';
  const tag = c.tag || String(L(c.name) || '').slice(0, 2);
  const cls = opts && opts.plain ? 'v4-ctag v4-ctag--plain' : 'v4-ctag';
  return `<button type="button" class="${cls}" data-v4-scope="${esc(c.id)}" title="${esc(L(c.name))}">
    <span class="v4-ctag__t" aria-hidden="true">${esc(tag)}</span>
    <span class="v4-ctag__n">${esc(L(c.name))}</span>
  </button>`;
}
function v4ScopeChip() {
  if (!v4IsAgency(STATE.role)) {
    const c = v4FixedClient() || v4ActiveClient();
    return `<span class="v4-scope__fixed">${icon('building')} ${esc(c ? L(c.name) : T('مساحتك', 'Your space'))}</span>`;
  }
  return `<button type="button" class="v4-scope__b" data-v4-picker="scope" aria-haspopup="listbox">
    ${icon(STATE.scope === 'all' ? 'grid' : 'building')}
    <span>${esc(v4ScopeLabel())}</span>
    <span class="v4-scope__caret">${icon('chevronDown')}</span>
  </button>`;
}
/* a client picker for toolbars: one control, not twenty pills */
function v4ClientPicker(opts) {
  opts = opts || {};
  if (!v4IsAgency(STATE.role)) {
    const c = v4FixedClient() || v4ActiveClient();
    return `<span class="v4-picker__fixed">${icon('building')} ${esc(c ? L(c.name) : T('مساحتك', 'Your space'))}</span>`;
  }
  const value = opts.value != null ? opts.value : STATE.scope;
  const label = value === 'all'
    ? (opts.allLabel || T('كل العملاء', 'All clients'))
    : (V4.clientName(value) || v4ScopeLabel());
  return `<button type="button" class="v4-picker" data-v4-picker="filter" aria-haspopup="listbox">
    ${icon(value === 'all' ? 'grid' : 'building')}
    <span class="v4-picker__v">${esc(label)}</span>
    <span class="v4-picker__c">${icon('chevronDown')}</span>
  </button>`;
}
function v4StatusPill(key) {
  return statusPill(key);
}
function v4Channel(key) {
  return channelLabel(key);
}
function v4ClientName(id) {
  const c = v4Client(id);
  return c ? L(c.name) : '—';
}

/* ---------- routing ---------- */
const V4_ALIAS = {
  '/portfolio': 'today',
  '/dashboard': 'today',
  '/production': 'content',
  '/approvals': 'content',
  '/published': 'content',
  '/shoots': 'calendar',
  '/engagement': 'plan',
  '/billing': 'money',
  '/cash': 'money',
  '/pnl': 'money',
  '/users': 'team',
  '/settings': 'team',
  '/account': 'team'
};
const V4_TABS = {
  '/cash': 'cash',
  '/pnl': 'pnl',
  '/billing': 'invoices',
  '/settings': 'settings',
  '/users': 'people'
};

function v4ParseRoute() {
  const raw = (location.hash ? location.hash.replace(/^#/, '') : '/login');
  const [pathPart, queryPart] = raw.split('?');
  const query = Object.fromEntries(new URLSearchParams(queryPart || ''));
  const parts = pathPart.split('/').filter(Boolean);

  if (!parts.length) parts[0] = 'today';
  if (parts[0] === 'login') return { name: 'login', path: '/login', query };
  if (parts[0] === 'invite') return { name: 'invite', token: parts[1] || '', path: pathPart, query };
  if (parts[0] === 'item') return { name: 'item', itemId: parts[1] || 'i01', path: pathPart, query };

  if (parts[0] === 'clients') {
    return { name: 'clients', clientId: parts[1] || '', path: pathPart, query };
  }
  let name = parts[0];
  let path = '/' + parts[0];
  if (V4_ALIAS[path]) {
    if (V4_TABS[path]) STATE.moneyTab = V4_TABS[path];
    if (path === '/settings' || path === '/users') STATE.teamTab = V4_TABS[path];
    if (path === '/approvals') STATE.filter = 'client_review';
    if (path === '/published') STATE.filter = 'published';
    if (path === '/production') STATE.contentView = 'board';
    name = V4_ALIAS[path];
    path = '/' + name;
  }

  if (query.tab) {
    if (name === 'money') STATE.moneyTab = query.tab;
    if (name === 'plan') STATE.planTab = query.tab;
    if (name === 'team') STATE.teamTab = query.tab;
  }
  if (query.view && name === 'content') STATE.contentView = query.view;
  if (query.mode && name === 'calendar') STATE.calMode = query.mode;
  if (query.month && name === 'calendar') STATE.calMonth = query.month;
  if (query.q != null && name === 'content') STATE.filter = query.q;

  if (query.scope && v4IsAgency(STATE.role)) {
    if (query.scope === 'all') { STATE.scope = 'all'; }
    else if (v4AllowedClients().some(c => c.id === query.scope)) { STATE.scope = query.scope; STATE.clientId = query.scope; }
    v4SaveUI();
  }

  if (V4_NAV.indexOf(name) < 0) name = 'today';
  return { name, path: '/' + name, query };
}

function v4Visible(route) {
  if (!route) return false;
  if (route.name === 'login' || route.name === 'invite') return true;
  if (route.name === 'item') return !!canSee(STATE.role, 'content');
  return !!SCREEN[route.name] && canSee(STATE.role, route.name);
}

/* ---------- page head ---------- */
function pageHead({ title, lead, meta, aside }) {
  return `<header class="head">
    <div class="head__row">
      <div class="stack-2" style="max-width:min(660px,64vw)">
        <h1 class="display">${esc(title)}</h1>
        ${lead ? `<p class="lede">${esc(lead)}</p>` : ''}
      </div>
      ${aside || ''}
    </div>
    ${meta ? `<div class="head__meta">${meta}</div>` : ''}
  </header>`;
}
function v4Figure(value, label) {
  return `<div class="head__figure"><b>${value}</b><span>${esc(label)}</span></div>`;
}
function v4Aside(html, value, label) {
  return `<div class="head__aside">${html || ''}${value != null ? v4Figure(value, label) : ''}</div>`;
}

/* ---------- shell ---------- */
function v4RailHTML(route) {
  const nav = v4NavFor(STATE.role);
  const items = nav.map(id => {
    const s = SCREEN[id];
    const active = route.name === id;
    const badge = id === 'today' ? v4Waiting().length
      : id === 'requests' ? v4OpenRequests().length
      : 0;
    return `<button class="rail__btn" data-go="${s.path}" ${active ? 'aria-current="page"' : ''} aria-label="${esc(L(s.title))}">
      ${icon(s.icon)}<span class="rail__tip">${esc(L(s.title))}</span>
      ${badge ? `<span class="rail__dot" aria-hidden="true"></span>` : ''}
    </button>`;
  }).join('');
  return `<div class="rail__mark" aria-hidden="true">${mozO(26)}</div>
    <nav class="rail__nav">${items}</nav>
    <button class="rail__avatar" data-act="doors" aria-label="${T('تبديل الدور — الدخول التجريبي','Switch role — demo entry')}">${esc(roleInit(ROLE[STATE.role]))}</button>`;
}

function v4TopbarHTML(route) {
  const s = SCREEN[route.name];
  const unread = v4Unread();
  return `<div class="topbar__ctx v4-top__ctx">
      ${v4ScopeChip()}
      <span class="topbar__sep"></span>
      <span class="v4-top__screen">${s ? esc(L(s.title)) : T('عام', 'General')}</span>
    </div>
    <div class="topbar__tools">
      <button class="chip" data-act="palette" aria-label="${T('بحث سريع','Quick search')}" title="Ctrl K">${icon('search')}<span class="v4-kbd">⌘K</span></button>
      <span class="micro v4-date">${dateShort(v4Today())}</span>
      <button class="chip" data-act="lang" aria-label="${T('English','العربية')}">${icon('globe')}${T('EN','AR')}</button>
      <button class="chip" data-act="notifs" aria-haspopup="dialog" style="position:relative" aria-label="${T(unread ? `الإشعارات — ${unread} غير مقروء` : 'الإشعارات', unread ? `Notifications — ${unread} unread` : 'Notifications')}">${icon('bell')}${unread ? '<span aria-hidden="true" style="position:absolute;inset-block-start:8px;inset-inline-end:8px;width:6px;height:6px;border-radius:50%;background:var(--red)"></span>' : ''}</button>
    </div>`;
}

function v4DockHTML() {
  const n = STATE.nextAction;
  if (!n) return '';
  if (n.act) {
    return `<button class="next" data-act="${n.act}" ${n.arg ? `data-arg="${esc(n.arg)}"` : ''}>
      <span class="next__label"><span class="next__k">${T('الخطوة التالية','Next')}</span><span class="next__v">${esc(n.label)}</span></span>
      <span class="next__go">${specArrow(20)}</span></button>`;
  }
  return `<a class="next" href="#${n.to}">
    <span class="next__label"><span class="next__k">${T('الخطوة التالية','Next')}</span><span class="next__v">${esc(n.label)}</span></span>
    <span class="next__go">${specArrow(20)}</span></a>`;
}

function settle(route) {
  if (typeof closeOverlay === 'function') closeOverlay();
  const app = document.getElementById('app');
  const rail = document.getElementById('rail');
  const top = document.getElementById('topbar');
  const dock = document.getElementById('dock');
  const toasts = document.getElementById('toastRoot');
  if (toasts && !STATE.softRender) { toasts.innerHTML = ''; document.body.classList.remove('f-undo-on'); }
  document.body.classList.remove('is-bare');
  if (!route || route.name === 'login' || route.name === 'invite') {
    app.classList.add('is-bare');
    document.body.classList.add('is-bare');
    rail.innerHTML = ''; top.innerHTML = ''; dock.innerHTML = '';
    return;
  }
  app.classList.remove('is-bare');
  rail.innerHTML = v4RailHTML(route);
  top.innerHTML = v4TopbarHTML(route);
  dock.innerHTML = v4DockHTML();
}

let v4Switching = false;
function render() {
  const key = location.hash || '/today';
  const next = v4ParseRoute();
  const soft = STATE.route && next.name === STATE.route.name &&
    ['login','invite','item'].indexOf(next.name) < 0;
  if (soft) {
    const y = window.scrollY || 0;
    STATE.lastKey = key;
    STATE.softRender = true;
    renderNow(next);
    STATE.softRender = false;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.scrollTo(0, Math.min(y, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)));
    }));
    return;
  }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || STATE.quiet;
  const current = document.querySelector('#main > *');
  if (!v4Switching && current && STATE.lastKey && key !== STATE.lastKey && !reduce) {
    v4Switching = true;
    current.classList.add('is-leaving');
    setTimeout(() => {
      v4Switching = false;
      STATE.lastKey = location.hash || '/today';
      renderNow(v4ParseRoute());
    }, 225);
    return;
  }
  STATE.lastKey = key;
  renderNow(v4ParseRoute());
}

function renderNow(route) {
  STATE.route = route;
  document.documentElement.dataset.quiet = STATE.quiet ? '1' : '0';
  if (!v4Visible(route)) return notFound(route);
  if (route.name === 'item') {
    const it = Store.get('items', route.itemId);
    const fixed = v4FixedClient();
    if (!it || (!v4IsAgency(STATE.role) && fixed && it.client !== fixed.id)) return notFound(route);
    if (STATE.scope !== 'all' && it.client !== STATE.scope) return notFound(route);
  }
  if (route.name === 'login') { settle(null); return renderLogin(); }
  if (route.name === 'invite') { settle(null); return renderInvite(route); }

  const view = VIEWS[route.name];
  if (!view) return notFound(route);

  STATE.nextAction = null;
  const result = view(route) || { html: '' };
  settle(route);
  const main = document.getElementById('main');
  main.innerHTML = `<div class="view${STATE.softRender ? ' no-enter' : ''}">${result.html}</div>`;
  if (result.next) { STATE.nextAction = result.next; document.getElementById('dock').innerHTML = v4DockHTML(); }
  fixTables(main);
  bindNav(main);
  bindNav(document.getElementById('rail'));
  bindNav(document.getElementById('dock'));
  if (result.mount) result.mount(main);
  v4PolishForm(main);
  if (STATE.softRender) {
    const q = STATE.quiet;
    STATE.quiet = true;
    motionLayer(main);
    STATE.quiet = q;
    MOTION.reduce = false;
  } else {
    motionLayer(main);
  }
  if (window.Mark3D) Mark3D.dispose();
  main.focus({ preventScroll: true });
}

function notFound(route) {
  settle(null);
  document.getElementById('app').classList.add('is-bare');
  document.body.classList.add('is-bare');
  const main = document.getElementById('main');
  main.innerHTML = `<div class="view nf">
    <div class="nf__in stagger">
      <div class="nf__n" style="--i:0">404</div>
      <div class="stack-2" style="--i:1">
        <p class="title">${T('هذه الصفحة ليست في نطاقك.','This page is not in your scope.')}</p>
        <p class="small muted">${T('النطاق يُعرَض بالغياب لا بالتحذير. عد إلى مساحتك.','Scope is shown by absence, not a warning. Go back to your space.')}</p>
      </div>
      <a class="btn-arrow" href="#/today" style="--i:2">
        <span>${T('عد إلى مساحتك','Back to your space')}</span>
        <span class="btn-arrow__c">${specArrow(17)}</span>
      </a>
    </div>
  </div>`;
  if (window.Mark3D) Mark3D.dispose();
}

/* ---------- go: aliases keep every old action inside the eight doors ---------- */
function v4Go(path) {
  let p = String(path || '/today');
  const [base, q] = p.split('?');
  const clean = base.replace(/\/$/, '') || '/today';
  let mapped = clean;
  if (V4_ALIAS[clean]) {
    mapped = '/' + V4_ALIAS[clean];
    let params = new URLSearchParams(q || '');
    if (V4_TABS[clean]) params.set('tab', V4_TABS[clean]);
    if (clean === '/approvals') params.set('filter', 'client_review');
    if (clean === '/published') params.set('filter', 'published');
    const qs = params.toString();
    p = mapped + (qs ? '?' + qs : '');
  } else {
    p = mapped + (q ? '?' + q : '');
  }
  if (v4IsAgency(STATE.role) && STATE.scope !== 'all' && V4_NAV.concat(['item']).some(n => p.indexOf('/' + n) === 0)) {
    const [pp, qq] = p.split('?');
    const params = new URLSearchParams(qq || '');
    if (!params.has('scope')) params.set('scope', STATE.scope);
    p = pp + '?' + params.toString();
  }
  progress();
  if (location.hash === '#' + p) { render(); return; }
  location.hash = p;
}
window.go = v4Go;

/* ---------- login ---------- */
function v4RoleDoor(roleKey) {
  const r = ROLE[roleKey];
  return `<button type="button" class="v4-door${STATE.role === roleKey ? ' is-on' : ''}" data-v4-role="${roleKey}">
    <span class="v4-door__i">${esc(roleInit(r))}</span>
    <span class="v4-door__t"><b>${esc(L(r))}</b><span>${esc(L(r.scope))}</span></span>
  </button>`;
}
function renderLogin() {
  STATE.nextAction = null;
  /* Paper Iris lives in its own module; the fallback below only runs if it
     failed to load (it owns the mark mount and its own teardown). */
  if (window.renderAuth) return window.renderAuth();
  const main = document.getElementById('main');
  const demos = ['owner','account_manager','client_admin'];
  main.innerHTML = `<div class="auth">
    <div class="auth__form">
      <div class="auth__mark">${mozWord(22)}<span class="micro" style="color:rgba(241,240,236,.5)">OS</span></div>
      <h1 class="auth__h1">${T('ادخل.','Enter.')}</h1>
      <p class="auth__sub">${T('مساحة واحدة للحملة: اليوم، المحتوى، الخطة، التقارير، والمال — والنطاق بيدك.','One campaign space: today, content, plan, reports and money — scope in your hand.')}</p>
      <form class="auth__fields" id="loginForm" novalidate>
        <label class="field">
          <span class="field__label">${T('البريد','Email')}</span>
          <input class="input input--dark input--filled" type="email" id="email" value="noura@moz-agency.com" autocomplete="username" />
        </label>
        <label class="field">
          <span class="field__label">${T('كلمة المرور','Password')}</span>
          <input class="input input--dark input--filled" type="password" id="password" value="moz-demo-2026" autocomplete="current-password" />
        </label>
        <div class="auth__go">
          <button class="auth__ring" type="submit" aria-label="${T('دخول','Sign in')}">${specArrow(24)}</button>
          <span class="micro" style="color:rgba(241,240,236,.5)">${T('دخول تجريبي — بلا كلمة مرور حقيقية','Demo entry — no real password')}</span>
        </div>
      </form>
      <div class="v4-doors" role="group" aria-label="${T('اختر دورًا','Choose a role')}">
        ${demos.map(v4RoleDoor).join('')}
      </div>
    </div>
    <div class="auth__stage">
      <canvas id="markCanvas" aria-hidden="true"></canvas>
      <div class="auth__stagefallback" aria-hidden="true" style="position:absolute;inset:0;display:none;place-items:center">
        <span style="color:#141414;display:block;width:62%">${mozO(300)}</span>
      </div>
      <div class="auth__caption"><i>Unleashing potential.</i><i>Creating impact.</i></div>
    </div>
  </div>`;
  main.querySelectorAll('[data-v4-role]').forEach(b => {
    b.addEventListener('click', () => {
      v4EnterRole(b.dataset.v4Role, { navigate: false });
      main.querySelectorAll('[data-v4-role]').forEach(x => x.classList.toggle('is-on', x === b));
    });
  });
  document.getElementById('loginForm').addEventListener('submit', e => {
    e.preventDefault();
    audit('login', 'session', ROLE[STATE.role].id);
    v4EnterRole(STATE.role);
  });
  if (window.Mark3D) requestAnimationFrame(() => Mark3D.mount());
}

function v4EnterRole(roleKey, opts) {
  if (!ROLE[roleKey]) return;
  STATE.role = roleKey;
  if (v4IsAgency(roleKey)) {
    if (v4AllowedClients().some(c => c.id === STATE.clientId)) STATE.scope = opts && opts.keepScope ? STATE.scope : 'all';
  } else {
    const m = Store.list('memberships').find(x => x && x.roleKey === roleKey && x.status === 'active' && x.clientId);
    STATE.clientId = (m && m.clientId) || STATE.clientId || 'c1';
    STATE.scope = STATE.clientId;
  }
  v4SaveUI();
  if (!opts || opts.navigate !== false) {
    const nav = v4NavFor(STATE.role);
    const here = STATE.route && nav.indexOf(STATE.route.name) > -1 ? STATE.route.name : (nav[0] || 'today');
    v4Go('/' + here);
    if (location.hash === '#/' + here) render();
  }
}

/* ---------- scope sheet ---------- */
function v4OpenScope() {
  const clients = v4AllowedClients();
  const total = clients.length;
  const waiting = v4Waiting().length;
  const due = v4Due();
  const rows = clients.map(c => {
    const w = v4Waiting(c.id).length;
    const inv = v4InvoicesLive().filter(v => v.client === c.id && v4InvoiceLeft(v) > 0);
    const left = inv.reduce((n, v) => n + v4InvoiceLeft(v), 0);
    const shoot = v4NextShoot(c.id);
    return `<button type="button" class="v4-crow${STATE.scope === c.id ? ' is-on' : ''}" data-pick="${esc(c.id)}">
      <span class="v4-crow__t">${esc(c.tag || L(c.name).slice(0, 2))}</span>
      <span class="v4-crow__m">
        <b>${esc(L(c.name))}</b>
        <span>${esc(L(c.sector))}${shoot ? ` · ${T('تصوير', 'shoot')} ${dateShort(shoot.date)}` : ''}</span>
      </span>
      <span class="v4-crow__s">
        ${w ? `<span class="pill pill--amber">${w} ${T('بانتظار', 'waiting')}</span>` : ''}
        ${left ? `<span class="pill pill--red">${money(left)}</span>` : ''}
      </span>
    </button>`;
  }).join('');

  const body = `<div class="stack-4">
    <button type="button" class="v4-crow v4-crow--all${STATE.scope === 'all' ? ' is-on' : ''}" data-pick="all">
      <span class="v4-crow__t v4-crow__t--all">${icon('grid')}</span>
      <span class="v4-crow__m"><b>${T('كل العملاء','All clients')}</b><span>${total} ${T('عملاء','clients')} · ${waiting} ${T('بانتظار قرار','waiting')}${due ? ` · ${money(due)} ${T('مستحق','due')}` : ''}</span></span>
      <span class="v4-crow__s">${STATE.scope === 'all' ? `<span class="pill pill--ink">${T('الحالي','Current')}</span>` : ''}</span>
    </button>
    <div class="v4-search">
      ${icon('search')}<input id="scopeSearch" placeholder="${T('ابحث باسم العميل','Search a client')}" aria-label="${T('بحث','Search')}" />
    </div>
    <div class="rows" id="scopeRows">${rows || `<p class="small muted">${T('لا عملاء بعد.','No clients yet.')}</p>`}</div>
    <div class="row-between" style="padding-block-start:6px">
      <button type="button" class="btn btn--sm btn--ghost" id="scopeManage">${icon('settings')} ${T('إدارة العملاء','Manage clients')}</button>
      <button type="button" class="btn btn--sm" id="scopeNew">${icon('plus')} ${T('عميل جديد','New client')}</button>
    </div>
  </div>`;
  const api = openSheet({
    title: T('النطاق','Scope'),
    sub: T('بدّل النطاق وابقَ في نفس الشاشة.','Switch scope and stay on the same screen.'),
    body,
    foot: `<button type="button" class="btn btn--ghost" data-close>${T('إغلاق','Close')}</button>`,
    onMount(layer, close) {
      const search = layer.querySelector('#scopeSearch');
      const list = layer.querySelector('#scopeRows');
      const allRows = [...list.querySelectorAll('[data-pick]')];
      if (search) search.addEventListener('input', () => {
        const q = search.value.trim().toLowerCase();
        allRows.forEach(r => { r.style.display = !q || r.textContent.toLowerCase().includes(q) ? '' : 'none'; });
      });
      layer.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
        close();
        v4SetScope(b.dataset.pick);
      }));
      const manage = layer.querySelector('#scopeManage');
      if (manage) manage.addEventListener('click', () => { close(); setTimeout(v4OpenClientManager, 180); });
      const fresh = layer.querySelector('#scopeNew');
      if (fresh) fresh.addEventListener('click', () => {
        close();
        setTimeout(() => { if (ACTIONS['client-new']) ACTIONS['client-new'](); }, 180);
      });
    }
  });
  return api;
}

/* one anchored menu for scope and for toolbar filters.
   It is a listbox, not a browser select, not a modal sheet. */
let v4PickerClose = null;
function v4ClosePicker() {
  if (!v4PickerClose) return;
  const fn = v4PickerClose;
  v4PickerClose = null;
  fn();
}
function v4OpenPicker(anchor) {
  if (v4PickerClose) { v4ClosePicker(); return; }
  const clients = v4AllowedClients();
  const rect = anchor.getBoundingClientRect();
  const panel = document.createElement('div');
  panel.className = 'v4-menu';
  panel.setAttribute('role', 'listbox');
  panel.setAttribute('aria-label', T('اختر النطاق', 'Choose scope'));
  const width = Math.min(340, window.innerWidth - 24);
  let left = rect.right - width;
  if (left < 12) left = 12;
  if (left + width > window.innerWidth - 12) left = window.innerWidth - width - 12;
  panel.style.width = width + 'px';
  panel.style.left = left + 'px';
  panel.style.top = Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - 120)) + 'px';
  panel.innerHTML = `<div class="v4-menu__in">
    <button type="button" class="v4-menu__all${STATE.scope === 'all' ? ' is-on' : ''}" data-pick="all">
      <span class="v4-menu__ico">${icon('grid')}</span>
      <span class="v4-menu__m"><b>${T('كل العملاء', 'All clients')}</b><span>${clients.length} ${T('عملاء', 'clients')}</span></span>
      ${STATE.scope === 'all' ? `<span class="v4-menu__dot">${icon('check')}</span>` : ''}
    </button>
    <div class="v4-menu__search">${icon('search')}<input id="pickerSearch" placeholder="${T('ابحث باسم العميل', 'Search a client')}" aria-label="${T('بحث', 'Search')}" autocomplete="off" /></div>
    <div class="v4-menu__list" id="pickerList">${clients.map(c => {
      const inv = v4InvoicesLive().filter(v => v.client === c.id && v4InvoiceLeft(v) > 0);
      const leftDue = inv.reduce((n, v) => n + v4InvoiceLeft(v), 0);
      const w = v4Waiting(c.id).length;
      return `<button type="button" class="v4-menu__row${STATE.scope === c.id ? ' is-on' : ''}" data-pick="${esc(c.id)}">
        <span class="v4-menu__tag">${esc(c.tag || L(c.name).slice(0, 2))}</span>
        <span class="v4-menu__m"><b>${esc(L(c.name))}</b><span>${esc(L(c.sector))}${w ? ` · ${w} ${T('بانتظار', 'waiting')}` : ''}${leftDue ? ` · ${money(leftDue)}` : ''}</span></span>
        ${STATE.scope === c.id ? `<span class="v4-menu__dot">${icon('check')}</span>` : ''}
      </button>`;
    }).join('') || `<p class="small muted" style="padding:10px">${T('لا عملاء بعد.', 'No clients yet.')}</p>`}</div>
    <div class="v4-menu__foot">
      <button type="button" class="v4-menu__link" data-manage>${icon('settings')} ${T('إدارة العملاء', 'Manage clients')}</button>
      <button type="button" class="v4-menu__link" data-new>${icon('plus')} ${T('عميل جديد', 'New client')}</button>
    </div>
  </div>`;
  document.body.appendChild(panel);
  anchor.setAttribute('aria-expanded', 'true');

  function close() {
    anchor.setAttribute('aria-expanded', 'false');
    panel.classList.remove('is-in');
    setTimeout(() => panel.remove(), 130);
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', close);
    window.removeEventListener('scroll', close, true);
    v4PickerClose = null;
  }
  function outside(e) {
    if (panel.contains(e.target) || anchor.contains(e.target)) return;
    close();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); anchor.focus(); }
  }
  v4PickerClose = () => close();
  requestAnimationFrame(() => panel.classList.add('is-in'));
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', close);
  window.addEventListener('scroll', close, true);

  const search = panel.querySelector('#pickerSearch');
  const list = panel.querySelector('#pickerList');
  const rows = [...list.querySelectorAll('[data-pick]')];
  if (search) {
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      rows.forEach(r => { r.style.display = !q || r.textContent.toLowerCase().includes(q) ? '' : 'none'; });
    });
    setTimeout(() => search.focus({ preventScroll: true }), 30);
  }
  panel.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.pick;
    close();
    v4SetScope(id);
  }));
  const manage = panel.querySelector('[data-manage]');
  if (manage) manage.addEventListener('click', () => { close(); go('/clients'); });
  const fresh = panel.querySelector('[data-new]');
  if (fresh) fresh.addEventListener('click', () => { close(); go('/clients?new=1'); });
}

function v4OpenClientManager() {
  const clients = v4AllowedClients();
  const rows = clients.map(c => {
    const inv = v4InvoicesLive().filter(v => v.client === c.id && v4InvoiceLeft(v) > 0);
    return `<div class="r">
      <span class="r__main"><span class="r__title">${esc(L(c.name))}</span>
        <span class="r__meta">${esc(L(c.sector))} · ${statusPill(c.engagement.status)} · ${T('منشورات','posts')} ${c.engagement.used}/${c.engagement.quota}</span></span>
      <span class="r__side">
        <button type="button" class="btn btn--sm btn--ghost" data-manage-edit="${esc(c.id)}">${icon('edit')} ${T('عدّل','Edit')}</button>
        <button type="button" class="btn btn--sm btn--plain f-text-danger" data-manage-archive="${esc(c.id)}">${T('أرشف','Archive')}</button>
      </span>
    </div>`;
  }).join('');
  openSheet({
    title: T('إدارة العملاء','Manage clients'),
    sub: T('اسم، قطاع، عملة. العقد والخطة يبنيان بعده.','Name, sector, currency. The contract and plan follow.'),
    body: `<div class="rows">${rows || `<p class="small muted">${T('لا عملاء بعد.','No clients yet.')}</p>`}</div>`,
    foot: `<button type="button" class="btn btn--ghost" data-close>${T('إغلاق','Close')}</button>
      <button type="button" class="btn" id="manageNew">${icon('plus')} ${T('عميل جديد','New client')}</button>`,
    onMount(layer, close) {
      layer.querySelectorAll('[data-manage-edit]').forEach(b => b.addEventListener('click', () => {
        close(); setTimeout(() => ACTIONS['client-edit']({ dataset: { arg: b.dataset.manageEdit } }), 180);
      }));
      layer.querySelectorAll('[data-manage-archive]').forEach(b => b.addEventListener('click', () => {
        close(); setTimeout(() => ACTIONS['client-archive']({ dataset: { arg: b.dataset.manageArchive } }), 180);
      }));
      const fresh = layer.querySelector('#manageNew');
      if (fresh) fresh.addEventListener('click', () => { close(); setTimeout(() => ACTIONS['client-new'](), 180); });
    }
  });
}

/* ---------- palette ---------- */
function v4OpenPalette() {
  const body = `<div class="v4-pal">
    <div class="v4-pal__in">${icon('search')}<input id="palInput" placeholder="${T('ابحث عن عميل، عنصر، فاتورة، أو طلب…','Search clients, items, invoices, requests…')}" autocomplete="off" autofocus /></div>
    <div class="v4-pal__out" id="palOut"></div>
    <p class="micro" style="margin-block-start:10px">${T('اكتب للتصفية، Enter يفتح الأول، Esc يغلق.','Type to filter, Enter opens the first, Esc closes.')}</p>
  </div>`;
  openSheet({
    title: T('بحث سريع','Quick search'),
    sub: T('أقصر طريق إلى أي سجل.','The shortest path to any record.'),
    body,
    onMount(layer, close) {
      const input = layer.querySelector('#palInput');
      const out = layer.querySelector('#palOut');
      let rows = [];
      const build = () => {
        const q = input.value.trim().toLowerCase();
        const clients = v4AllowedClients().filter(c => !q || (L(c.name) + ' ' + L(c.sector)).toLowerCase().includes(q)).slice(0, 4)
          .map(c => ({ k: 'c', id: c.id, t: L(c.name), s: L(c.sector) + ' · ' + T('عميل', 'client'), run: () => v4SetScope(c.id) }));
        const items = Store.list('items').filter(i => (!q || (L(i.title) + ' ' + i.channel).toLowerCase().includes(q)) && (STATE.scope === 'all' || i.client === STATE.scope)).slice(0, 6)
          .map(i => ({ k: 'i', id: i.id, t: L(i.title), s: v4ClientName(i.client) + ' · ' + dateShort(i.date), run: () => go('/item/' + i.id) }));
        const invs = v4InvoicesLive().filter(v => !q || String(v.number || '').toLowerCase().includes(q)).slice(0, 4)
          .map(v => ({ k: 'v', id: v.id, t: v.number || '—', s: v4ClientName(v.client) + ' · ' + money(v4InvoiceLeft(v)), run: () => { v4SetScope(v.client, { render: false }); go('/money'); } }));
        const reqs = v4OpenRequests().filter(r => !q || L(r.title).toLowerCase().includes(q)).slice(0, 4)
          .map(r => ({ k: 'r', id: r.id, t: L(r.title), s: v4ClientName(r.client) + ' · ' + T('طلب', 'request'), run: () => { v4SetScope(r.client, { render: false }); go('/requests'); } }));
        rows = clients.concat(items, invs, reqs);
        out.innerHTML = rows.length ? rows.map((r, idx) => `<button type="button" class="v4-pal__r" data-pal="${idx}">
          <span class="v4-pal__k">${r.k === 'c' ? icon('building') : r.k === 'i' ? icon('layers') : r.k === 'v' ? icon('wallet') : icon('mail')}</span>
          <span class="v4-pal__t"><b>${esc(r.t)}</b><span>${esc(r.s)}</span></span>
          <span class="v4-pal__go">${icon('arrow')}</span>
        </button>`).join('') : `<p class="small muted">${T('لا نتائج.','No results.')}</p>`;
        out.querySelectorAll('[data-pal]').forEach(b => b.addEventListener('click', () => {
          const r = rows[Number(b.dataset.pal)];
          if (!r) return;
          close(); setTimeout(() => r.run(), 120);
        }));
      };
      input.addEventListener('input', build);
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); const r = rows[0]; if (r) { close(); setTimeout(() => r.run(), 120); } }
      });
      build();
    }
  });
}

/* ---------- doors / notifications ---------- */
function v4OpenDoors() {
  const body = `<div class="v4-doors v4-doors--sheet">
    ${ROLES.map(r => `<button type="button" class="v4-door${STATE.role === r.key ? ' is-on' : ''}" data-set-role="${r.key}">
      <span class="v4-door__i">${esc(roleInit(r))}</span>
      <span class="v4-door__t"><b>${esc(L(r))}</b><span>${esc(L(r.scope))}</span></span>
    </button>`).join('')}
  </div>
  <p class="small muted" style="margin-block-start:16px">${T('تبديل الدور يغيّر ما تراه. النطاق يبقى إن بقي مسموحًا.','Switching a role changes what you see. Scope stays if it is still allowed.')}</p>`;
  const api = openSheet({ title: T('الأدوار','Roles'), sub: T('دخول تجريبي، بلا كلمات مرور.','Demo entry, no passwords.'), body });
  api.layer.querySelectorAll('[data-set-role]').forEach(b => b.addEventListener('click', () => {
    api.close();
    v4EnterRole(b.dataset.setRole);
  }));
}
function v4Unread() { return Store.list('notifs').filter(n => !n.readAt).length; }
function v4OpenNotifs() {
  const list = Store.list('notifs');
  const body = list.length ? `<div class="rows">${list.map(n => `
    <button type="button" class="r r--link" data-notif="${esc(n.id)}" style="width:100%;text-align:start;background:none;border:0;font:inherit;color:inherit">
      <span class="r__main"><span class="r__title">${esc(L(n.t))}</span><span class="r__meta">${esc(L(n.meta))}</span></span>
      <span class="r__side"><span class="r__arrow">${icon('arrow')}</span></span>
    </button>`).join('')}</div>` : `<p class="small muted">${T('لا إشعارات.','No notifications.')}</p>`;
  openSheet({
    title: T('الإشعارات','Notifications'),
    sub: T('ما يحتاج قرارًا فقط.','Only what needs a decision.'),
    body,
    foot: `<button type="button" class="btn btn--ghost" data-close>${T('إغلاق','Close')}</button>
      <button type="button" class="btn btn--plain" id="notifAll">${T('تحديد الكل كمقروء','Mark all as read')}</button>`,
    onMount(layer, close) {
      layer.querySelectorAll('[data-notif]').forEach(b => b.addEventListener('click', () => {
        const n = Store.get('notifs', b.dataset.notif);
        if (n && !n.readAt) Store.update('notifs', n.id, { readAt: new Date().toISOString() });
        close();
        if (n && n.route) go(n.route); else render();
      }));
      const all = layer.querySelector('#notifAll');
      if (all) all.addEventListener('click', () => {
        const now = new Date().toISOString();
        Store.list('notifs').forEach(n => { if (!n.readAt) Store.update('notifs', n.id, { readAt: now }); });
        close(); render();
      });
    }
  });
}

/* ---------- review ---------- */
function v4OpenReview() {
  const screens = V4_NAV.map(id => SCREEN[id]);
  const roles = ROLES.map(r => r.key);
  const matrix = `<div style="overflow:auto"><table class="table" style="min-width:640px">
    <thead><tr><th scope="col">${T('شاشة','Screen')}</th>${ROLES.map(r => `<th scope="col" class="num" title="${esc(L(r))}">${r.id}</th>`).join('')}</tr></thead>
    <tbody>${screens.map(s => `<tr><td>${esc(L(s.title))}</td>${roles.map(k => `<td class="num">${canSee(k, s.id) ? '●' : '·'}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
  const body = `<div class="stack-5">
    <section class="stage"><div class="stack-3">
      <span class="stage__k">${T('قاعدة v4','The v4 rule')}</span>
      <div class="stage__title">${T('وجهة واحدة، نطاق واحد، وشاشة واحدة.','One destination, one scope, one screen.')}</div>
      <p class="stage__body">${T('ثماني وجهات، وكل واحدة تعمل على «كل العملاء» أو عميل واحد. لا غرفة عميل وسيطة، ولا تبويبات مال منفصلة.','Eight destinations, each works on all clients or one client. No client room in between, no separate money tabs.')}</p>
    </div></section>
    <section><h3 class="title" style="margin-block-end:10px">${T('المصفوفة','Matrix')}</h3>${matrix}</section>
    <section><h3 class="title" style="margin-block-end:10px">${T('القواعد','Rules')}</h3>
      <div class="grid grid--2">${RULES.slice(0, 8).map(r => `<div class="kv" style="padding:8px 0"><div class="kv__row"><span class="kv__k">${r.id}</span><span class="kv__v" style="font-weight:400">${esc(L(r.t))}</span></div></div>`).join('')}</div>
    </section>
    <section><h3 class="title" style="margin-block-end:10px">${T('المخزن','Store')}</h3>
      <p class="small muted">${T(`${Store.count('clients')} عميلًا · ${Store.count('items')} عنصرًا · ${Store.count('invoices')} فاتورة · ${Store.count('reports')} تقريرًا. الوضع: ${Store.blank() ? 'من الصفر' : 'تجريبي'}.`, `${Store.count('clients')} clients · ${Store.count('items')} items · ${Store.count('invoices')} invoices · ${Store.count('reports')} reports. Mode: ${Store.blank() ? 'blank' : 'demo'}.`)}</p>
      <div class="row row-wrap" style="gap:8px;margin-block-start:10px">
        <button class="btn btn--ghost btn--sm" data-act="store-restore">${T('استعادة البيانات التجريبية','Restore demo')}</button>
        <button class="btn btn--ghost btn--sm f-ghost-danger" data-act="store-blank">${T('ابدأ من الصفر','Start from zero')}</button>
      </div>
    </section>
  </div>`;
  openSheet({ title: T('مراجعة النموذج','Prototype review'), sub: T('التغطية والنطاق كما بُنيت.','Coverage and scope as built.'), body, wide: true });
}

/* ---------- actions ---------- */
Object.assign(ACTIONS, {
  lang() { setLang(I18N.lang === 'ar' ? 'en' : 'ar'); v4SaveUI(); render(); },
  scope(el) {
    const anchor = (el && el.closest && el.closest('[data-v4-picker]')) || document.querySelector('[data-v4-picker="scope"]');
    if (anchor) v4OpenPicker(anchor);
  },
  palette() { v4OpenPalette(); },
  doors() { v4OpenDoors(); },
  notifs() { v4OpenNotifs(); },
  review() { v4OpenReview(); },
  logout() { go('/login'); },
  'set-role'(el) { v4EnterRole(el.dataset.arg); },
  retry() { toast(T('أُعيد الاتصال.','Reconnected.')); render(); },
  'store-blank'() { v4StoreConfirm('blank'); },
  'store-restore'() { v4StoreConfirm('restore'); }
});

function v4StoreConfirm(kind) {
  if (overlayCloser) overlayCloser();
  setTimeout(() => {
    Form.confirm({
      title: kind === 'blank' ? T('ابدأ من الصفر','Start from zero') : T('استعادة البيانات التجريبية','Restore demo data'),
      body: kind === 'blank'
        ? T('سيُفرَّغ كل ما أنشأته في هذا المتصفح. لا رجعة إلا باستعادة التجريبي.','Everything you created in this browser will be cleared. The only way back is restoring the demo.')
        : T('سيُستبدل كل ما أنشأته بالبيانات التجريبية الأصلية.','Everything you created will be replaced by the original demo data.'),
      confirmLabel: kind === 'blank' ? T('افرغ المخزن','Clear the store') : T('استعد التجريبي','Restore the demo'),
      danger: true,
      onConfirm: () => {
        if (kind === 'blank') { Store.reset(); STATE.scope = 'all'; }
        else Store.restoreDemo();
        v4Seed(kind === 'restore');
        v4SetScope('all', { render: false });
        go('/today');
        if (location.hash === '#/today') render();
        if (kind === 'restore') setTimeout(() => toast(T('عادت البيانات التجريبية.','Demo data is back.')), 240);
      }
    });
  }, 190);
}

/* ---------- seed the v4 demo ---------- */
const V4_SEED_KEY = 'moz.v4.seeded';
function v4Seed(force) {
  if (Store.blank()) return;
  const starts = { c1: '2026-11-08', c2: '2026-10-15', c3: '2026-09-01', c4: '2026-08-20' };
  Store.list('clients').forEach(c => {
    const e = (c && c.engagement) || {};
    if (e.code && e.start) return;
    const start = starts[c.id] || '2026-11-08';
    const base = Object.assign({}, e, {
      code: (typeof autoContractCode === 'function' ? autoContractCode(c, start) : 'MZ-' + c.id + '-26'),
      start,
      end: (typeof contractEnd === 'function' ? contractEnd(start) : v4AddDays(start, 364)),
      status: e.status === 'paused' ? 'paused' : 'active',
      quotas: [
        { unit: 'post', min: 0, max: Number(e.quota) || 0 },
        { unit: 'reel', min: Number(e.reelsMin) || 0, max: Number(e.quota) || 0 }
      ],
      periods: (typeof buildPeriods === 'function' ? buildPeriods(start) : [])
    });
    Store.update('clients', c.id, { engagement: (typeof syncEngagement === 'function' ? syncEngagement(base, { quota: true }) : base) });
  });

  let seeded = false;
  try { seeded = localStorage.getItem(V4_SEED_KEY) === '1'; } catch (e) {}
  const weekly = Store.list('reports').filter(r => r && r.type === 'weekly').length;
  if (weekly === 0 && (force || !seeded)) {
    const rows = [
      ['c1','2026-10-26', 9800, 12000, 620, 210, 31, 90],
      ['c1','2026-11-02', 13200, 15800, 840, 260, 44, 120],
      ['c1','2026-11-09', 17800, 20100, 1100, 330, 58, 140],
      ['c1','2026-11-16', 22400, 24900, 1380, 410, 66, 150],
      ['c1','2026-11-23', 28700, 31500, 1710, 520, 79, 170],
      ['c1','2026-11-30', 31200, 34800, 1960, 610, 88, 180],
      ['c1','2026-12-01', 34100, 37900, 2180, 680, 96, 190],
      ['c2','2026-11-02', 6200, 7800, 410, 90, 18, 60],
      ['c2','2026-11-09', 7400, 8900, 470, 120, 22, 70],
      ['c2','2026-11-16', 8100, 9600, 510, 140, 25, 70],
      ['c2','2026-11-23', 9300, 10800, 590, 170, 31, 80],
      ['c2','2026-11-30', 10200, 11900, 640, 190, 34, 80],
      ['c2','2026-12-01', 10800, 12600, 690, 205, 37, 90],
      ['c3','2026-11-09', 3100, 3900, 180, 40, 6, 0],
      ['c3','2026-11-16', 3400, 4200, 210, 45, 7, 0],
      ['c3','2026-11-23', 2900, 3600, 160, 35, 5, 0],
      ['c3','2026-11-30', 3300, 4100, 190, 44, 6, 0],
      ['c4','2026-11-16', 4600, 5600, 280, 70, 12, 40],
      ['c4','2026-11-23', 5200, 6300, 310, 85, 15, 45],
      ['c4','2026-11-30', 5900, 7100, 360, 96, 17, 50],
      ['c4','2026-12-01', 6300, 7500, 390, 102, 19, 55]
    ];
    rows.forEach((r, idx) => {
      Store.create('reports', {
        clientId: r[0], periodStart: r[1], periodEnd: v4AddDays(r[1], 6),
        type: 'weekly', status: 'sent', sentAt: r[1] + 'T18:00:00.000Z',
        reach: r[2], impressions: r[3], engagement: r[4], followers: r[5],
        signups: r[6], spend: r[7], campaigns: r[7] ? 1 : 0, notes: ''
      });
    });
  }

  Store.list('requests').forEach(r => {
    const patch = {};
    if (!r.dueBy) patch.dueBy = v4AddDays(r.at || v4Today(), 7);
    if (!r.kind) patch.kind = 'other';
    if (Object.keys(patch).length) Store.update('requests', r.id, patch);
  });
  try { localStorage.setItem(V4_SEED_KEY, '1'); } catch (e) {}
}

/* ---------- motion (same layer as v3, restored) ---------- */
const FLOAT_SKIP = '.sheet, .toast, svg, [aria-hidden]';
const FLOAT_MAX = 70;
function motionTargets(view) {
  const out = [];
  for (const el of view.querySelectorAll('*')) {
    if (el.closest(FLOAT_SKIP)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 48) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    out.push(el);
  }
  return out;
}
function paintsUnit(el, cs) {
  if (el.matches('a, button, input, select, textarea, img, canvas, video, hr')) return true;
  if (cs.backgroundImage !== 'none') return true;
  if (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') return true;
  if (cs.boxShadow && cs.boxShadow !== 'none') return true;
  for (const side of ['Top','Right','Bottom','Left']) {
    if (parseFloat(cs['border' + side + 'Width']) > 0 && cs['border' + side + 'Style'] !== 'none') return true;
  }
  for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
  return false;
}
function unitPicker(blocks) {
  const set = new Set(blocks);
  const hasChild = new Map();
  for (const el of blocks) {
    let any = false;
    for (const c of el.children) if (set.has(c)) { any = true; break; }
    hasChild.set(el, any);
  }
  return el => {
    if (!hasChild.get(el)) return true;
    let kids = 0, allLeaf = true;
    for (const c of el.children) {
      if (!set.has(c)) continue;
      kids++;
      if (hasChild.get(c)) { allLeaf = false; break; }
    }
    if (allLeaf && kids === 1) return true;
    return paintsUnit(el, getComputedStyle(el));
  };
}
function motionLayer(root) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || STATE.quiet;
  MOTION.reduce = reduce;
  disconnectMotion();
  if (!root) return;
  const view = root.querySelector('.view') || root;
  const band = view.getBoundingClientRect();
  const blocks = motionTargets(view);

  // a wide table never floats as one sheet. Its rows are the units.
  const rows = [];
  view.querySelectorAll('table').forEach(t => {
    t.setAttribute('data-motion-seed', '');
    const wrap = t.closest('.v4-table-wrap, .table-wrap, .v4-ledger');
    if (wrap) wrap.setAttribute('data-motion-seed', '');
    t.querySelectorAll('tbody tr').forEach(tr => rows.push(tr));
  });

  const els = [];
  const isUnit = unitPicker(blocks);
  for (const el of blocks) {
    if (el.closest('[data-float]')) continue;
    if (el.closest('table, .v4-table-wrap, .v4-ledger, .table-wrap')) continue;
    if (!isUnit(el)) continue;
    el.setAttribute('data-float', '');
    els.push(el);
  }
  rows.forEach(tr => {
    if (!tr.isConnected || tr.closest('[data-float]') || !tr.closest('table')) return;
    tr.setAttribute('data-float', '');
    tr.setAttribute('data-float-row', '');
    els.push(tr);
  });
  for (const el of blocks) {
    if (el.closest('[data-float], [data-motion-seed]')) continue;
    el.setAttribute('data-motion-seed', '');
  }
  if (els.length > FLOAT_MAX) {
    const depth = el => { let n = 0, p = el.parentElement; while (p && p !== view) { n++; p = p.parentElement; } return n; };
    const ranked = els.map((el, i) => ({ el, i, d: depth(el) })).sort((a, b) => b.d - a.d || b.i - a.i);
    const drop = new Set(ranked.slice(0, els.length - FLOAT_MAX).map(x => x.el));
    for (let i = els.length - 1; i >= 0; i--) {
      if (drop.has(els[i])) { els[i].removeAttribute('data-float'); els.splice(i, 1); }
    }
  }
  els.forEach((el, i) => {
    const row = el.hasAttribute('data-float-row');
    el.classList.add(row ? 'reveal--row' : 'reveal');
    if (reduce) { el.classList.add('is-in'); return; }
    // depth from vertical position in the view: top near, bottom far.
    // A row stays shallower than a card: a table is many rows, not a stage.
    const r = el.getBoundingClientRect();
    const p = band.height ? (r.top + r.height / 2 - band.top) / band.height : 0.5;
    el.style.setProperty('--d', row ? '1' : String(Math.max(-2, Math.min(2, Math.round(2 - 4 * p)))));
    el.style.setProperty('--ri', String(Math.min(i, 9)));
  });
  if (reduce) { MOTION.els = els; return; }
  MOTION.io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); MOTION.io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });
  els.forEach(el => MOTION.io.observe(el));
  MOTION.els = els;
  updateFloat();
}
function disconnectMotion() {
  if (MOTION.io) { MOTION.io.disconnect(); MOTION.io = null; }
  if (MOTION.raf) { cancelAnimationFrame(MOTION.raf); MOTION.raf = 0; }
  if (MOTION.praf) { cancelAnimationFrame(MOTION.praf); MOTION.praf = 0; }
  if (MOTION.traf) { cancelAnimationFrame(MOTION.traf); MOTION.traf = 0; }
  clearTimeout(MOTION.settle);
  MOTION.settle = 0;
  MOTION.els = [];
  MOTION.hover = null;
  MOTION.tp = null;
}
function updateFloat() {
  if (!MOTION.els.length || MOTION.reduce) return;
  const vh = window.innerHeight || 1;
  for (const el of MOTION.els) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > vh + 200) continue;
    const c = r.top + r.height / 2;
    const p = Math.max(-1, Math.min(1, (c - vh / 2) / (vh / 2)));
    const d = Number(el.style.getPropertyValue('--d') || 0);
    const row = el.hasAttribute('data-float-row');
    el.style.setProperty('--fy', (p * d * (row ? 6 : 15)).toFixed(2) + 'px');
    el.style.setProperty('--fz', (-(1 - Math.abs(p)) * (row ? 18 : 62)).toFixed(1) + 'px');
  }
}
function onPointer(e) {
  if (MOTION.reduce || !MOTION.els.length) return;
  const nx = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
  const ny = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
  if (MOTION.praf) return;
  MOTION.praf = requestAnimationFrame(() => {
    MOTION.praf = 0;
    for (const el of MOTION.els) {
      const d = Number(el.style.getPropertyValue('--d') || 0) + 2;
      el.style.setProperty('--mx', (nx * d * 1.05).toFixed(2) + 'px');
      el.style.setProperty('--my', (ny * d * 0.8).toFixed(2) + 'px');
    }
  });
}
function onScroll() {
  if (MOTION.raf) return;
  MOTION.raf = requestAnimationFrame(() => {
    MOTION.raf = 0;
    document.body.classList.remove('is-settling');
    updateFloat();
    clearTimeout(MOTION.settle);
    MOTION.settle = setTimeout(() => {
      document.body.classList.add('is-settling');
      MOTION.els.forEach(el => el.style.setProperty('--fy', '0px'));
    }, 150);
  });
}
const TILT_DEG = 2.2;
const TILT_LIFT = 6;
function restTilt(el) {
  if (!el) return;
  el.style.setProperty('--tx', '0deg');
  el.style.setProperty('--ty', '0deg');
  el.style.setProperty('--hz', '0px');
}
function resetTilt() { restTilt(MOTION.hover); MOTION.hover = null; MOTION.tp = null; }
function tiltFrame() {
  MOTION.traf = 0;
  const p = MOTION.tp;
  if (!p) return;
  if (p.el !== MOTION.hover) { restTilt(MOTION.hover); MOTION.hover = p.el; }
  const el = MOTION.hover;
  if (!el || !el.isConnected) { resetTilt(); return; }
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) { restTilt(el); return; }
  const nx = Math.max(-1, Math.min(1, ((p.x - r.left) / r.width) * 2 - 1));
  const ny = Math.max(-1, Math.min(1, ((p.y - r.top) / r.height) * 2 - 1));
  el.style.setProperty('--tx', (-ny * TILT_DEG).toFixed(3) + 'deg');
  el.style.setProperty('--ty', (nx * TILT_DEG).toFixed(3) + 'deg');
  el.style.setProperty('--hz', ((1 - Math.min(1, Math.hypot(nx, ny))) * TILT_LIFT).toFixed(2) + 'px');
}
function onTiltMove(e) {
  if (MOTION.reduce) return;
  const main = document.getElementById('main');
  const hit = e.target && e.target.closest ? e.target.closest('[data-float]') : null;
  const live = hit && main && main.contains(hit) ? hit : null;
  MOTION.tp = { el: live, x: e.clientX, y: e.clientY };
  if (MOTION.traf) return;
  MOTION.traf = requestAnimationFrame(tiltFrame);
}
const MOTION = { io: null, els: [], raf: 0, praf: 0, traf: 0, settle: 0, reduce: false, hover: null, tp: null };
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('pointermove', onPointer, { passive: true });
const MAIN_EL = document.getElementById('main');
if (MAIN_EL) {
  MAIN_EL.addEventListener('pointermove', onTiltMove, { passive: true });
  MAIN_EL.addEventListener('pointerout', e => {
    const el = MOTION.hover;
    if (!el) return;
    if (e.relatedTarget && el.contains(e.relatedTarget)) return;
    resetTilt();
  }, { passive: true });
}
document.addEventListener('pointerleave', () => {
  MOTION.els.forEach(el => { el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px'); });
  resetTilt();
}, { passive: true });

/* ---------- global wiring ---------- */
document.addEventListener('click', e => {
  const sel = e.target.closest('[data-v4-select] .v4-select__b');
  if (sel) { e.preventDefault(); v4OpenSelect(sel.closest('[data-v4-select]')); return; }
  const picker = e.target.closest('[data-v4-picker]');
  if (picker) { e.preventDefault(); v4OpenPicker(picker); return; }
  const scope = e.target.closest('[data-v4-scope]');
  if (scope) { e.preventDefault(); v4SetScope(scope.dataset.v4Scope); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (!overlayCloser) v4OpenPalette();
    return;
  }
  if (e.key === 'Escape' && overlayCloser) { e.preventDefault(); overlayCloser(); }
});
window.addEventListener('hashchange', render);
window.render = render;
window.STATE = STATE;
window.V4 = { go: v4Go, setScope: v4SetScope, scopeClients: v4ScopeClients, activeClient: v4ActiveClient, clientName: v4ClientName, clientTag: v4ClientTag, clientPicker: v4ClientPicker, select: v4SelectHTML, inScope: v4InScope, today: v4Today, addDays: v4AddDays, weekStart: v4WeekStart, monthKey: v4MonthKey, monthLabel: v4MonthLabel, items: v4Items, tasks: v4Tasks, shoots: v4Shoots, requests: v4Requests, invoices: v4Invoices, invoicesLive: v4InvoicesLive, invoiceAmount: v4InvoiceAmount, invoicePaid: v4InvoicePaid, invoiceLeft: v4InvoiceLeft, overdue: v4Overdue, due: v4Due, waiting: v4Waiting, late: v4Late, nextShoot: v4NextShoot, contract: v4Contract, currentPeriod: v4CurrentPeriod, currentPhase: v4CurrentPhase, reports: v4Reports, reportReach: v4ReportReach, reportSpend: v4ReportSpend, reportSignups: v4ReportSignups, can: v4Can, canContent: v4CanContent, canPlan: v4CanPlan, canProduction: v4CanProduction, canShoots: v4CanShoots, canFinance: v4CanFinance, canMembers: v4CanMembers, canApproveInternal: v4CanApproveInternal, canApproveClient: v4CanApproveClient, canPublish: v4CanPublish, isClientDoor: v4IsClientDoor };

window.addEventListener('DOMContentLoaded', () => {
  Store.init();
  v4Seed();
  if (STATE.scope !== 'all' && !v4AllowedClients().some(c => c.id === STATE.scope)) STATE.scope = 'all';
  if (!v4IsAgency(STATE.role)) {
    const fixed = v4FixedClient();
    if (fixed) { STATE.scope = fixed.id; STATE.clientId = fixed.id; }
  }
  const p = document.createElement('div');
  p.className = 'progress';
  document.body.appendChild(p);
  const raw = location.hash.replace(/^#/, '');
  if (!raw) { location.hash = '/login'; return; }
  render();
});
