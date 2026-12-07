/* ============================================================
   MOZ OS v3 — store
   The single write path: collections, validation, persistence.
   Loads after data.js; audit/toast stay in ui.js.
   ============================================================ */

/* empty until a later stage fills them — the names are the contract */
const CONTACTS = {};
const MEMBERSHIPS = {};
const INVITATIONS = {};
const ROLE_GRANTS = {};
const PLANS = {};
const VARIANTS = {};
const BRIEFS = {};
const ASSETS = {};
const ASSET_VERSIONS = {};
const APPROVALS = {};
const PUBLISH_RECORDS = {};
const CAMPAIGNS = {};
const AD_SETS = {};
const AD_METRICS = {};
const AD_BUDGETS = {};
const REPORTS_V2 = {};
const REPORT_ITEMS = {};
const PENALTIES = {};
const CASH_ACCOUNTS = {};
const FX_RATES = {};
const DEBT_PLANS = {};
const BUDGET_LINES = {};
const PAYABLES = {};
const COUNTERPARTIES = {};
const CATEGORIES = {};
const PAYMENTS = {};
const WORKSPACES = {};
const AUDIT_LOG = [];

const Store = (() => {
  const KEY = 'moz-v4-store-v1';
  const VERSION = 1;
  const DEBOUNCE = 120;

  const ROLE_KEYS = ['owner', 'account_manager', 'team_lead', 'designer_editor', 'photographer',
    'publisher', 'client_admin', 'client_staff', 'field_team'];
  const SECTORS = ['club', 'clinic', 'restaurant', 'retail', 'services', 'other'];
  const CURRENCIES = ['USD', 'SYP', 'SYP_NEW'];
  const CONTACT_ROLES = ['approver', 'shoot_coordinator', 'billing', 'owner'];
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  let initialized = false;
  let demo = null;
  let mode = 'demo';
  let saveTimer = null;
  const listeners = [];
  const COLLECTIONS = {};

  /* ---------- helpers ---------- */
  const isPlain = v => Object.prototype.toString.call(v) === '[object Object]';

  function clone(v) {
    if (Array.isArray(v)) return v.map(clone);
    if (isPlain(v)) {
      const out = {};
      for (const k of Object.keys(v)) out[k] = clone(v[k]);
      return out;
    }
    return v;
  }

  function mergeDeep(base, patch) {
    const out = isPlain(base) ? clone(base) : {};
    if (!isPlain(patch)) return out;
    for (const k of Object.keys(patch)) {
      const pv = patch[k];
      if (pv === undefined) continue;
      out[k] = isPlain(pv) && isPlain(out[k]) ? mergeDeep(out[k], pv) : clone(pv);
    }
    return out;
  }

  const pair = (ar, en) => ({ ar, en });

  function asPair(v) {
    if (typeof v === 'string') return pair(v, '');
    if (isPlain(v)) {
      const out = {};
      if ('ar' in v) out.ar = v.ar == null ? '' : String(v.ar);
      if ('en' in v) out.en = v.en == null ? '' : String(v.en);
      if (!('ar' in out) && !('en' in out)) return pair('', '');
      return out;
    }
    return pair('', '');
  }

  function defaultCurrency() {
    try {
      const list = Array.isArray(WORKSPACES) ? WORKSPACES : Object.keys(WORKSPACES).map(k => WORKSPACES[k]);
      const ws = list.filter(Boolean).find(w => CURRENCIES.includes(w.currency));
      return ws ? ws.currency : 'USD';
    } catch (e) {
      return 'USD';
    }
  }

  function touched(changed, key) {
    if (!changed) return true;
    if (changed.has(key)) return true;
    return changed.has(key.split('.')[0]);
  }

  function findRecord(c, id) {
    if (id == null) return null;
    const key = String(id);
    if (c.kind === 'array') {
      for (const r of c.ref) if (r && String(r.id) === key) return r;
      return null;
    }
    if (Object.prototype.hasOwnProperty.call(c.ref, key)) return c.ref[key];
    for (const k of Object.keys(c.ref)) {
      const r = c.ref[k];
      if (r && String(r.id) === key) return r;
    }
    return null;
  }

  function count(name) {
    const c = COLLECTIONS[name];
    if (!c) return 0;
    return c.kind === 'array' ? c.ref.length : Object.keys(c.ref).length;
  }

  function valueOf(c) {
    if (c.kind === 'array') return c.ref;
    return Object.keys(c.ref).map(k => c.ref[k]);
  }

  /* ---------- ids ---------- */
  function exists(c, id) {
    if (c.kind === 'array') return c.ref.some(r => r && r.id === id);
    if (Object.prototype.hasOwnProperty.call(c.ref, id)) return true;
    return Object.keys(c.ref).some(k => c.ref[k] && c.ref[k].id === id);
  }

  function randomId(c) {
    for (let n = 0; n < 64; n++) {
      let tail = '';
      for (let i = 0; i < 4; i++) tail += Math.floor(Math.random() * 36).toString(36);
      const id = c.prefix + tail;
      if (!exists(c, id)) return id;
    }
    return c.prefix + Date.now().toString(36).slice(-4);
  }

  function ensureIds(c) {
    if (c.kind === 'array') {
      for (const r of c.ref) if (r && typeof r === 'object' && !r.id) r.id = randomId(c);
      return;
    }
    for (const k of Object.keys(c.ref)) {
      const r = c.ref[k];
      if (r && typeof r === 'object' && !r.id) r.id = k;
    }
  }

  /* ---------- collection registry ---------- */
  function register(name, ref, opts) {
    const o = opts || {};
    const c = {
      name,
      ref,
      kind: Array.isArray(ref) ? 'array' : 'map',
      prefix: o.prefix || name.slice(0, 2),
      defaults: o.defaults || null
    };
    COLLECTIONS[name] = c;
    return c;
  }

  function defaults(name) {
    const c = COLLECTIONS[name];
    if (!c) return { id: '' };
    return clone(c.defaults ? c.defaults() : { id: '' });
  }

  /* ---------- defaults ---------- */
  function clientsDefaults() {
    return {
      id: '',
      name: pair('', ''),
      sector: pair('', ''),
      engagement: { status: 'draft', fee: 0, quota: 0, used: 0, reelsMin: 0, reelsPlanned: 0, daysLeft: 0 },
      waitingUs: 0,
      waitingThem: 0,
      risk: 'low',
      owner: '',
      contact: '',
      since: '',
      note: pair('', ''),
      payment: { status: 'paid', amount: 0, days: 0 },
      currency: defaultCurrency()
    };
  }

  function contactsDefaults() {
    return { id: '', fullName: '', role: '', email: '', phone: '', client: '', status: 'active' };
  }

  function invitationsDefaults() {
    return {
      id: '',
      email: '',
      roleKey: '',
      clientId: '',
      workspace: '',
      scopeType: 'client',
      scopeIds: [],
      token: '',
      invitedBy: '',
      fullName: '',
      status: 'pending',
      acceptedAt: '',
      expiresAt: new Date(Date.now() + 7 * 86400000).toISOString()
    };
  }

  function membershipsDefaults() {
    return {
      id: '',
      userId: '',
      clientId: '',
      name: pair('', ''),
      email: '',
      roleKey: '',
      status: 'active',
      canApprove: false,
      billingVisible: false,
      financeVisible: false,
      since: ''
    };
  }

  /* ---------- validation ---------- */
  function validDate(v) {
    return typeof v === 'string' && v !== '' && !isNaN(new Date(v).getTime());
  }

  function checkLeaf(key, path, v, errors) {
    if (v === undefined) return;
    if (/Minor$/.test(key) || key === 'amount' || key === 'fee') {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) errors[path] = 'المبلغ يجب أن يكون رقمًا غير سالب';
    }
    if (key === 'status' && (typeof v !== 'string' || !v.trim())) {
      errors[path] = 'الحالة مطلوبة';
    }
    if ((key === 'date' || /At$/.test(key)) && v !== '' && v !== null && !validDate(v)) {
      errors[path] = 'تاريخ غير صالح';
    }
    if (key === 'email' && typeof v === 'string' && v.trim() && !EMAIL_RE.test(v.trim())) {
      errors[path] = 'بريد غير صالح';
    }
    if (key === 'roleKey' && typeof v === 'string' && v && !ROLE_KEYS.includes(v)) {
      errors[path] = 'دور غير معروف';
    }
    if (key === 'currency' && typeof v === 'string' && v && !CURRENCIES.includes(v)) {
      errors[path] = 'عملة غير معروفة';
    }
  }

  function walkValues(obj, prefix, changed, errors) {
    for (const k of Object.keys(obj)) {
      const path = prefix ? prefix + '.' + k : k;
      const v = obj[k];
      if (isPlain(v)) {
        walkValues(v, path, changed, errors);
        continue;
      }
      if (changed && !changed.has(k) && !changed.has(path.split('.')[0])) continue;
      checkLeaf(k, path, v, errors);
    }
  }

  function checkClients(rec, changed, errors) {
    if (touched(changed, 'name')) {
      const ar = rec.name && rec.name.ar;
      if (typeof ar !== 'string' || ar.trim().length < 2 || ar.trim().length > 160) {
        errors['name.ar'] = 'اسم العميل من ٢ إلى ١٦٠ حرفًا';
      }
    }
    if (touched(changed, 'sector') || touched(changed, 'sectorKey')) {
      const key = rec.sectorKey || (rec.sector && rec.sector.ar);
      if (!key || typeof key !== 'string') errors['sector.ar'] = 'القطاع مطلوب';
      else if (rec.sectorKey && !SECTORS.includes(rec.sectorKey)) errors['sector.ar'] = 'قطاع غير معروف';
      else if (!rec.sectorKey && !SECTORS.includes(key) && !(rec.sector && rec.sector.en)) errors['sector.ar'] = 'قطاع غير معروف';
    }
    if (touched(changed, 'currency')) {
      if (!rec.currency) errors.currency = 'العملة مطلوبة';
      else if (!CURRENCIES.includes(rec.currency)) errors.currency = 'عملة غير معروفة';
    }
  }

  function checkContacts(rec, changed, errors) {
    if (touched(changed, 'fullName')) {
      const n = rec.fullName;
      if (typeof n !== 'string' || n.trim().length < 2 || n.trim().length > 120) {
        errors.fullName = 'الاسم من ٢ إلى ١٢٠ حرفًا';
      }
    }
    if (touched(changed, 'role') && !CONTACT_ROLES.includes(rec.role)) {
      errors.role = 'دور جهة الاتصال غير معروف';
    }
    if (!changed || changed.has('email') || changed.has('phone')) {
      const email = typeof rec.email === 'string' ? rec.email.trim() : '';
      const phone = typeof rec.phone === 'string' ? rec.phone.trim() : '';
      if (!email && !phone) errors.email = 'البريد أو الهاتف مطلوب';
    }
  }

  function checkInvitations(rec, changed, errors) {
    if (touched(changed, 'email')) {
      const email = typeof rec.email === 'string' ? rec.email.trim() : '';
      if (!email) errors.email = 'البريد مطلوب';
      else if (!EMAIL_RE.test(email)) errors.email = 'بريد غير صالح';
    }
    if (touched(changed, 'roleKey')) {
      if (!rec.roleKey) errors.roleKey = 'الدور مطلوب';
      else if (!ROLE_KEYS.includes(rec.roleKey)) errors.roleKey = 'دور غير معروف';
    }
  }

  function runValidate(name, rec, changed) {
    const errors = {};
    walkValues(rec, '', changed, errors);
    if (name === 'clients') checkClients(rec, changed, errors);
    if (name === 'contacts') checkContacts(rec, changed, errors);
    if (name === 'invitations') checkInvitations(rec, changed, errors);
    return { ok: Object.keys(errors).length === 0, errors };
  }

  function validate(name, patch, opts) {
    const c = COLLECTIONS[name];
    if (!c) return { ok: false, errors: { name: 'مجموعة غير معروفة' } };
    const input = normalizePatch(name, isPlain(patch) ? patch : {});
    const partial = !!(opts && opts.partial);
    const rec = partial ? input : mergeDeep(defaults(name), input);
    return runValidate(name, rec, partial ? new Set(Object.keys(input)) : null);
  }

  /* ---------- write normalization ---------- */
  function normalizePatch(name, patch) {
    const p = isPlain(patch) ? clone(patch) : {};
    if (name === 'clients') {
      if ('name' in p) p.name = asPair(p.name);
      if ('sector' in p) p.sector = asPair(p.sector);
    }
    return p;
  }

  function sanitizePatch(p) {
    delete p.id;
    delete p.createdAt;
    return p;
  }

  function mirrorPairs(name, rec) {
    if (name !== 'clients') return rec;
    if (rec.name && rec.name.ar && !rec.name.en) rec.name.en = rec.name.ar;
    if (rec.sector && rec.sector.ar && !rec.sector.en) rec.sector.en = rec.sector.ar;
    return rec;
  }

  /* ---------- audit + change ---------- */
  function readable(v) {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'number') return String(v);
    if (isPlain(v)) {
      try {
        if (typeof L === 'function') {
          const s = L(v);
          if (s) return String(s);
        }
      } catch (e) {}
      if (typeof v.ar === 'string' && v.ar) return v.ar;
      if (typeof v.en === 'string' && v.en) return v.en;
    }
    return '';
  }

  function detailOf(rec, id) {
    return readable(rec && rec.name) || readable(rec && rec.title) ||
      readable(rec && rec.email) || (id == null ? '' : String(id));
  }

  function auditWrite(action, entity, detail) {
    try {
      if (typeof audit === 'function') audit(action, entity, detail);
    } catch (e) {}
  }

  function emit(action, c, record) {
    const ev = {
      action,
      name: c ? c.name : 'store',
      id: record && record.id != null ? record.id : null,
      record: record || null,
      mode
    };
    for (const fn of listeners.slice()) {
      try { fn(ev); } catch (e) {}
    }
  }

  /* ---------- persistence ---------- */
  function getStorage() {
    try {
      if (typeof window !== 'undefined' && window && window.localStorage) return window.localStorage;
    } catch (e) {}
    try {
      if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
    } catch (e) {}
    return null;
  }

  function captureData() {
    const data = {};
    for (const n of Object.keys(COLLECTIONS)) {
      const c = COLLECTIONS[n];
      if (c.kind === 'array') data[n] = c.ref.map(clone);
      else {
        const m = {};
        for (const k of Object.keys(c.ref)) m[k] = clone(c.ref[k]);
        data[n] = m;
      }
    }
    return data;
  }

  function applyData(data) {
    for (const n of Object.keys(COLLECTIONS)) {
      if (!Object.prototype.hasOwnProperty.call(data, n)) continue;
      const c = COLLECTIONS[n];
      const src = data[n];
      if (c.kind === 'array') {
        const next = src.filter(r => isPlain(r)).map(clone);
        c.ref.splice(0, c.ref.length, ...next);
      } else {
        for (const k of Object.keys(c.ref)) delete c.ref[k];
        for (const k of Object.keys(src)) {
          if (isPlain(src[k])) c.ref[k] = clone(src[k]);
        }
      }
      ensureIds(c);
    }
  }

  function readPayload() {
    const s = getStorage();
    if (!s) return null;
    let raw = null;
    try { raw = s.getItem(KEY); } catch (e) { return null; }
    if (!raw) return null;
    let p = null;
    try { p = JSON.parse(raw); } catch (e) { return null; }
    if (!p || p.v !== VERSION || (p.mode !== 'demo' && p.mode !== 'blank') || !isPlain(p.data)) return null;
    for (const n of Object.keys(COLLECTIONS)) {
      if (!Object.prototype.hasOwnProperty.call(p.data, n)) continue;
      const c = COLLECTIONS[n];
      const v = p.data[n];
      if (c.kind === 'array') {
        if (!Array.isArray(v) || v.some(r => !isPlain(r))) return null;
      } else {
        if (!isPlain(v) || Object.keys(v).some(k => !isPlain(v[k]))) return null;
      }
    }
    return p;
  }

  function persistNow() {
    if (saveTimer) {
      try { clearTimeout(saveTimer); } catch (e) {}
      saveTimer = null;
    }
    const s = getStorage();
    if (!s) return false;
    try {
      s.setItem(KEY, JSON.stringify({
        v: VERSION,
        mode,
        savedAt: new Date().toISOString(),
        data: captureData()
      }));
      return true;
    } catch (e) {
      return false;
    }
  }

  function save() {
    if (!getStorage()) return;
    if (saveTimer) {
      try { clearTimeout(saveTimer); } catch (e) {}
      saveTimer = null;
    }
    if (typeof setTimeout !== 'function') {
      persistNow();
      return;
    }
    saveTimer = setTimeout(() => {
      saveTimer = null;
      persistNow();
    }, DEBOUNCE);
  }

  /* ---------- api ---------- */
  function init() {
    if (initialized) return API;
    initialized = true;
    for (const n of Object.keys(COLLECTIONS)) ensureIds(COLLECTIONS[n]);
    demo = captureData();
    API.demo = demo;
    const p = readPayload();
    if (p) {
      mode = p.mode;
      applyData(p.data);
    } else {
      mode = 'demo';
    }
    return API;
  }

  function list(name, filter) {
    const c = COLLECTIONS[name];
    if (!c) return [];
    let out = valueOf(c).slice();
    if (typeof filter === 'function') out = out.filter(filter);
    else if (isPlain(filter)) {
      out = out.filter(r => Object.keys(filter).every(k => {
        const want = filter[k];
        const got = r[k];
        if (isPlain(want) && isPlain(got)) {
          return Object.keys(want).every(kk => got[kk] === want[kk]);
        }
        return got === want;
      }));
    }
    return out;
  }

  function getRecord(name, id) {
    const c = COLLECTIONS[name];
    if (!c) return null;
    return findRecord(c, id) || null;
  }

  function create(name, patch) {
    const c = COLLECTIONS[name];
    if (!c) throw new ValidationError({ name: 'مجموعة غير معروفة' });
    const p = sanitizePatch(normalizePatch(name, patch));
    const rec = mirrorPairs(name, mergeDeep(defaults(name), p));
    rec.id = randomId(c);
    const now = new Date().toISOString();
    rec.createdAt = now;
    rec.updatedAt = now;
    const v = runValidate(name, rec, null);
    if (!v.ok) throw new ValidationError(v.errors);
    if (c.kind === 'array') c.ref.push(rec);
    else c.ref[rec.id] = rec;
    save();
    auditWrite('create', c.name, detailOf(rec, rec.id));
    emit('create', c, rec);
    return rec;
  }

  function update(name, id, patch) {
    const c = COLLECTIONS[name];
    if (!c) return null;
    const rec = findRecord(c, id);
    if (!rec) return null;
    const p = sanitizePatch(normalizePatch(name, patch));
    const merged = mirrorPairs(name, mergeDeep(rec, p));
    const v = runValidate(name, merged, new Set(Object.keys(p)));
    if (!v.ok) throw new ValidationError(v.errors);
    const keys = [];
    for (const k of Object.keys(p)) {
      if (JSON.stringify(rec[k]) !== JSON.stringify(merged[k])) keys.push(k);
    }
    for (const k of Object.keys(merged)) rec[k] = merged[k];
    rec.updatedAt = new Date().toISOString();
    const label = detailOf(rec, rec.id || id);
    save();
    auditWrite('update', c.name, keys.length ? label + ' · ' + keys.join(', ') : label);
    emit('update', c, rec);
    return rec;
  }

  function remove(name, id) {
    const c = COLLECTIONS[name];
    if (!c) return false;
    const rec = findRecord(c, id);
    if (!rec) return false;
    const label = detailOf(rec, rec.id || id);
    const key = rec.id || id;
    let undo = null;

    if (c.kind === 'array') {
      const index = c.ref.indexOf(rec);
      c.ref.splice(index, 1);
      let done = false;
      undo = () => {
        if (done) return false;
        done = true;
        c.ref.splice(Math.min(index, c.ref.length), 0, rec);
        save();
        auditWrite('restore', c.name, label);
        emit('restore', c, rec);
        return rec;
      };
    } else {
      const order = Object.keys(c.ref);
      const mapKey = order.find(k => c.ref[k] === rec) || key;
      const index = Math.max(0, order.indexOf(mapKey));
      delete c.ref[mapKey];
      let done = false;
      undo = () => {
        if (done) return false;
        done = true;
        // a plain object keeps insertion order; rebuild it so the row returns
        // to its old place for list()
        const current = Object.keys(c.ref);
        const values = {};
        for (const k of current) values[k] = c.ref[k];
        values[mapKey] = rec;
        const nextOrder = current.slice();
        nextOrder.splice(Math.min(index, nextOrder.length), 0, mapKey);
        for (const k of current) delete c.ref[k];
        for (const k of nextOrder) c.ref[k] = values[k];
        save();
        auditWrite('restore', c.name, label);
        emit('restore', c, rec);
        return rec;
      };
    }

    save();
    auditWrite('delete', c.name, label);
    emit('delete', c, rec);
    return undo;
  }

  function archive(name, id) {
    const rec = getRecord(name, id);
    if (!rec) return null;
    return update(name, id, { status: 'archived' });
  }

  function restoreRecord(name, id) {
    const rec = getRecord(name, id);
    if (!rec) return null;
    return update(name, id, { status: 'active' });
  }

  function resetAll() {
    /* the agency roster and the workspace are the operator, not client data:
       start-from-zero clears the work, never the people who do it */
    const keep = { people: true, workspaces: true };
    for (const n of Object.keys(COLLECTIONS)) {
      if (keep[n]) continue;
      const c = COLLECTIONS[n];
      if (c.kind === 'array') c.ref.length = 0;
      else for (const k of Object.keys(c.ref)) delete c.ref[k];
    }
    mode = 'blank';
    save();
    auditWrite('reset', 'store', 'blank');
    emit('reset', null, null);
    return API;
  }

  function restoreDemoData() {
    if (!initialized) init();
    applyData(demo || captureData());
    mode = 'demo';
    save();
    auditWrite('restore_demo', 'store', 'demo');
    emit('restoreDemo', null, null);
    return API;
  }

  function blank() {
    return mode === 'blank';
  }

  function stats() {
    const out = {};
    for (const n of Object.keys(COLLECTIONS)) out[n] = count(n);
    return out;
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.push(fn);
    return () => offChange(fn);
  }

  function offChange(fn) {
    const i = listeners.indexOf(fn);
    if (i < 0) return false;
    listeners.splice(i, 1);
    return true;
  }

  class ValidationError extends Error {
    constructor(errors) {
      super('بيانات غير صالحة');
      this.name = 'ValidationError';
      this.errors = errors || {};
    }
  }

  /* ---------- registration ---------- */
  register('clients', CLIENTS, { prefix: 'c', defaults: clientsDefaults });
  register('people', PEOPLE, { prefix: 'p' });
  register('items', ITEMS, { prefix: 'i' });
  register('tasks', TASKS, { prefix: 't' });
  register('shoots', SHOOTS, { prefix: 's' });
  register('invoices', INVOICES, { prefix: 'inv' });
  register('movements', MOVEMENTS, { prefix: 'mv' });
  register('debts', DEBTS, { prefix: 'd' });
  register('notifs', NOTIFS, { prefix: 'n' });
  register('requests', REQUESTS, { prefix: 'rq' });
  register('defects', DEFECTS, { prefix: 'df' });

  register('contacts', CONTACTS, { prefix: 'ct', defaults: contactsDefaults });
  register('memberships', MEMBERSHIPS, { prefix: 'mb', defaults: membershipsDefaults });
  register('invitations', INVITATIONS, { prefix: 'iv', defaults: invitationsDefaults });
  register('roleGrants', ROLE_GRANTS, { prefix: 'rg' });
  register('plans', PLANS, { prefix: 'pl' });
  register('variants', VARIANTS, { prefix: 'vr' });
  register('briefs', BRIEFS, { prefix: 'br' });
  register('assets', ASSETS, { prefix: 'as' });
  register('assetVersions', ASSET_VERSIONS, { prefix: 'av' });
  register('approvals', APPROVALS, { prefix: 'ap' });
  register('publishRecords', PUBLISH_RECORDS, { prefix: 'pr' });
  register('campaigns', CAMPAIGNS, { prefix: 'cp' });
  register('adSets', AD_SETS, { prefix: 'ad' });
  register('adMetrics', AD_METRICS, { prefix: 'am' });
  register('adBudgets', AD_BUDGETS, { prefix: 'ab' });
  register('reports', REPORTS_V2, { prefix: 'rp' });
  register('reportItems', REPORT_ITEMS, { prefix: 'ri' });
  register('penalties', PENALTIES, { prefix: 'pn' });
  register('cashAccounts', CASH_ACCOUNTS, { prefix: 'ca' });
  register('fxRates', FX_RATES, { prefix: 'fx' });
  register('debtPlans', DEBT_PLANS, { prefix: 'dp' });
  register('budgetLines', BUDGET_LINES, { prefix: 'bl' });
  register('payables', PAYABLES, { prefix: 'py' });
  register('counterparties', COUNTERPARTIES, { prefix: 'cpt' });
  register('categories', CATEGORIES, { prefix: 'cat' });
  register('payments', PAYMENTS, { prefix: 'pm' });
  register('workspaces', WORKSPACES, { prefix: 'ws' });
  register('auditLog', AUDIT_LOG, { prefix: 'al' });

  /* demo client team for /users — the agency roster stays in PEOPLE */
  function seedAccessDemo() {
    if (Object.keys(MEMBERSHIPS).length) return;
    const rows = [
      ['m1', 'سارة العتيبي', 'Sara Alotaibi', 'sara@summer.club', 'client_admin', 'active', true, true],
      ['m2', 'عمر الحربي', 'Omar Alharbi', 'omar@summer.club', 'client_staff', 'active', true, false],
      ['m3', 'رنا العلي', 'Rana Alali', 'rana@summer.club', 'client_staff', 'active', false, false],
      ['m4', 'فيصل ناصر', 'Faisal Nasser', 'faisal@summer.club', 'field_team', 'suspended', false, false]
    ];
    rows.forEach(r => {
      MEMBERSHIPS[r[0]] = {
        id: r[0], clientId: 'c1', name: pair(r[1], r[2]), email: r[3], roleKey: r[4],
        status: r[5], canApprove: r[6], billingVisible: r[7], financeVisible: false, since: '2025-03'
      };
    });
    INVITATIONS.iv1 = {
      id: 'iv1', email: 'layla@summer.club', roleKey: 'client_staff', clientId: 'c1',
      workspace: 'client', scopeType: 'client', scopeIds: ['c1'], token: '8f3a2c',
      invitedBy: 'سارة العتيبي', fullName: '', status: 'pending', acceptedAt: '',
      expiresAt: '2026-12-09T12:00:00.000Z'
    };
    WORKSPACES.ws1 = {
      id: 'ws1', kind: 'agency', slug: 'moz', status: 'active',
      timezone: 'Asia/Beirut', currency: 'USD', settings: {}
    };
    /* demo clients predate the contract fields: give each one a real 12-month contract */
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    Object.keys(CLIENTS).forEach(id => {
      const e = CLIENTS[id].engagement;
      if (!e || e.periods) return;
      e.code = 'MZ-' + id.toUpperCase() + '-26';
      e.type = 'retainer';
      e.start = '2026-01-01';
      e.end = '2026-12-31';
      e.adBudgetMode = 'client_card';
      e.currency = CLIENTS[id].currency || 'USD';
      e.services = [
        { id:'sv-' + id + '-1', serviceKey:'reels', pricingModel:'retainer', linePrice:0, inScope:true },
        { id:'sv-' + id + '-2', serviceKey:'posts', pricingModel:'retainer', linePrice:0, inScope:true },
        { id:'sv-' + id + '-3', serviceKey:'shoots', pricingModel:'per_shoot', linePrice:0, inScope:true }
      ];
      e.quotas = [
        { id:'q-' + id + '-1', unit:'post', min:0, max:e.quota || 10 },
        { id:'q-' + id + '-2', unit:'reel', min:e.reelsMin || 2, max:Math.max(e.reelsMin || 2, 2) },
        { id:'q-' + id + '-3', unit:'shoot', min:0, max:2 }
      ];
      e.rules = [
        { id:'r1', code:'publish_gap_days', value:4, unit:'days', active:true },
        { id:'r2', code:'shoot_notice_hours', value:48, unit:'hours', active:true },
        { id:'r3', code:'review_window_hours', value:72, unit:'hours', active:true },
        { id:'r4', code:'penalty_rate_bp', value:1000, unit:'bp', active:true },
        { id:'r5', code:'defect_limit', value:3, unit:'count', active:true },
        { id:'r6', code:'late_payment_days', value:7, unit:'days', active:true }
      ];
      e.periods = [0,1,2,3,4,5].map(p => {
        const m0 = p * 2;
        const start = new Date(2026, m0, 1);
        const end = new Date(2026, m0 + 2, 0);
        const bounds = [
          [new Date(2026, m0, 1), new Date(2026, m0, 10)],
          [new Date(2026, m0, 11), new Date(2026, m0, 20)],
          [new Date(2026, m0, 21), end]
        ];
        return {
          id:'pd-' + id + '-' + (p + 1), ordinal:p + 1, start:iso(start), end:iso(end),
          phases: bounds.map((b, ph) => ({
            id:'ph-' + id + '-' + (p + 1) + '-' + (ph + 1), ordinal:ph + 1,
            start:iso(b[0]), end:iso(b[1]),
            status: iso(b[1]) < DB.today ? 'completed' : (iso(b[0]) <= DB.today ? 'active' : 'planned'),
            milestoneKey: ph === 2 ? 'launch' : '',
            milestoneDue: ph === 2 ? iso(new Date(2026, m0 + 1, 20)) : ''
          }))
        };
      });
    });
    CASH_ACCOUNTS.ca1 = { id:'ca1', name:'الصندوق', nameEn:'Cash', currency:'USD', kind:'cash', opening:3200, active:true };
    CASH_ACCOUNTS.ca2 = { id:'ca2', name:'البنك', nameEn:'Bank', currency:'USD', kind:'bank', opening:12000, active:true };
    [
      ['cat1','مواصلات','Transport','transport'],
      ['cat2','اتصالات','Comms','comms'],
      ['cat3','إعلانات','Ads','ads'],
      ['cat4','معدات','Equipment','equipment'],
      ['cat5','عمولات','Commissions','commissions'],
      ['cat6','أخرى','Other','other']
    ].forEach(r => {
      CATEGORIES[r[0]] = { id:r[0], name:pair(r[1], r[2]), group:r[3], scope:'both' };
    });
    COUNTERPARTIES.cpt1 = { id:'cpt1', type:'freelancer', name:pair('سامي الحر','Sami Alhur'), engagementId:'c1' };
    COUNTERPARTIES.cpt2 = { id:'cpt2', type:'vendor', name:pair('استوديو النور','Alnoor Studio'), engagementId:'' };
    CAMPAIGNS.cp1 = {
      id:'cp1', clientId:'c1', engagementId:'c1', creativeItemId:'i01',
      name:pair('حملة الجمعة','Friday campaign'), objective:'traffic',
      start:'2026-11-20', end:'2026-12-10', budget:600, status:'active'
    };
    AD_SETS.ad1 = { id:'ad1', campaignId:'cp1', audience:'broad', dailyBudget:30, externalId:'IG-778' };
    AD_METRICS.am1 = { id:'am1', campaignId:'cp1', adSetId:'ad1', date:'2026-12-01', spend:120, results:340, clicks:420, impressions:18000 };
    AD_METRICS.am2 = { id:'am2', campaignId:'cp1', adSetId:'ad1', date:'2026-12-02', spend:90, results:210, clicks:260, impressions:12400 };
    AD_BUDGETS.ab1 = { id:'ab1', engagementId:'c1', month:'2026-12-01', allocated:500, currency:'USD', topUpRequested:false };
    REPORTS_V2.rp1 = {
      id:'rp1', clientId:'c1', engagementId:'c1', type:'monthly',
      periodStart:'2026-11-01', periodEnd:'2026-11-30', status:'sent',
      sentAt:'2026-12-01T09:00:00.000Z', ackAt:''
    };
    [
      ['ri1','reach','الوصول','Reach',184000,151000],
      ['ri2','saves','الحفظ','Saves',2140,1680],
      ['ri3','replies','الردود','Replies',326,288],
      ['ri4','follows','متابعون جدد','New followers',940,612]
    ].forEach(r => {
      REPORT_ITEMS[r[0]] = {
        id:r[0], reportId:'rp1', kind:'metric', metricClass:'operational',
        label:pair(r[2], r[3]), valueNum:r[4], prevNum:r[5], sourceRef:'IG insights'
      };
    });
  }
  seedAccessDemo();

  const API = {
    init,
    list,
    get: getRecord,
    create,
    update,
    remove,
    archive,
    restoreRecord,
    reset: resetAll,
    restoreDemo: restoreDemoData,
    blank,
    count,
    stats,
    save,
    persistNow,
    onChange,
    offChange,
    validate,
    defaults,
    ValidationError,
    demo: null
  };

  return API;
})();
