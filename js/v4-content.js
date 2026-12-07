/* ============================================================
   MOZ OS v4 — content
   The month's items as a board or a table. Scope filters the data;
   the page never leaves the shell, and every write goes through Store.
   ============================================================ */

/* ---------- module filters (kept on STATE, saved by the shell) ---------- */
STATE.contentChannel = STATE.contentChannel || '';
STATE.contentQuery = STATE.contentQuery || '';
STATE.contentLate = !!STATE.contentLate;

/* residues from a previous screen or language switch must not filter forever */
if (STATE.contentChannel && !PLAN_FORMATS.some(f => f.k === STATE.contentChannel)) STATE.contentChannel = '';

/* selected rows in the table view — one Set, pruned on every render */
const v4ContentSel = new Set();

/* ---------- vocabulary ---------- */
const V4_CONTENT_STATUSES = [
  'draft', 'writing', 'production', 'internal', 'client_review',
  'approved', 'scheduled', 'published', 'changes', 'rejected', 'blocked'
];

/* a late item misses its own day and has not left the desk */
const V4_CONTENT_CLOSED = ['published', 'approved', 'changes', 'rejected', 'blocked'];

/* ---------- inline styles (no other file may change) ---------- */
const V4_CONTENT_SEL = 'height:44px;border-radius:12px;border:1px solid var(--line);background:var(--paper);padding:0 10px;font-size:12.5px;color:var(--ink);max-width:100%';
const V4_CONTENT_CHIP_SEL = 'height:44px;border-radius:999px;border:0;background:var(--paper-2);padding:0 16px;font-size:13px;color:var(--ink)';
const V4_CONTENT_CHECK_WRAP = 'display:grid;place-items:center;min-width:44px;min-height:44px;margin:-10px -12px;cursor:pointer';
const V4_CONTENT_CHECK = 'width:18px;height:18px;accent-color:var(--ink);cursor:pointer';

/* ---------- small helpers ---------- */
function v4ContentStatusLabel(key) {
  const s = STATUS[key];
  return s ? L(s.t) : String(key || '');
}
function v4ContentPillar(key) {
  return key ? pillarLabel(key) : '—';
}
function v4ContentLate(item) {
  return String(item.date || '') < V4.today() && V4_CONTENT_CLOSED.indexOf(item.status) < 0;
}
function v4ContentDot(status) {
  const s = STATUS[status];
  const tone = s ? s.tone : 'neutral';
  const color = {
    neutral: 'var(--ink-faint)', violet: 'var(--violet)', amber: 'var(--amber)',
    green: 'var(--green)', red: 'var(--red)'
  }[tone] || 'var(--ink-faint)';
  return `<span class="dot" style="background:${color}" aria-hidden="true"></span>`;
}

/* ---------- columns ---------- */
function v4ContentCols() {
  return [
    { key: 'idea', statuses: ['draft', 'writing'], drop: 'draft', label: T('فكرة', 'Idea') },
    { key: 'production', statuses: ['production'], drop: 'production', label: T('إنتاج', 'Production') },
    { key: 'review', statuses: ['internal'], drop: 'internal', label: T('مراجعة داخلية', 'Internal review') },
    { key: 'client', statuses: ['client_review'], drop: 'client_review', label: T('عند العميل', 'With client') },
    { key: 'approved', statuses: ['approved', 'scheduled'], drop: 'approved', label: T('معتمد', 'Approved') },
    { key: 'published', statuses: ['published'], drop: 'published', label: T('منشور', 'Published') },
    { key: 'stopped', statuses: ['changes', 'rejected', 'blocked'], drop: 'changes', label: T('متوقف', 'Stopped') }
  ];
}

/* ---------- selection ---------- */
function v4ContentFiltered() {
  let out = V4.items().slice();
  const f = String(STATE.filter || '');
  if (f) out = out.filter(i => i.status === f);
  if (STATE.contentChannel) out = out.filter(i => i.channel === STATE.contentChannel);
  if (STATE.contentLate) out = out.filter(v4ContentLate);
  const q = String(STATE.contentQuery || '').trim().toLowerCase();
  if (q) {
    out = out.filter(i => {
      const hay = [
        L(i.title), V4.clientName(i.client), channelLabel(i.channel),
        v4ContentStatusLabel(i.status), i.pillar ? v4ContentPillar(i.pillar) : ''
      ].join(' ').toLowerCase();
      return hay.indexOf(q) > -1;
    });
  }
  return out.sort((a, b) =>
    String(a.date || '').localeCompare(String(b.date || '')) ||
    String(L(a.title)).localeCompare(String(L(b.title)))
  );
}

function v4ContentSyncBulk() {
  const bar = document.getElementById('v4Bulk');
  if (!bar) return;
  const n = v4ContentSel.size;
  bar.style.display = n ? 'flex' : 'none';
  const out = bar.querySelector('[data-bulk-n]');
  if (out) out.textContent = String(n);
}

/* ---------- board ---------- */
function v4ContentCard(item) {
  const state = v4ContentStatusLabel(item.status);
  const late = v4ContentLate(item);
  return `<div class="v4-card" role="button" tabindex="0" draggable="${V4.canContent() ? 'true' : 'false'}"
    data-open="${esc(item.id)}" data-status="${esc(item.status)}"
    aria-label="${esc(L(item.title))} — ${esc(state)}">
    <div class="v4-card__top">
      <span class="pill pill--sand">${esc(channelLabel(item.channel))}</span>
    </div>
    <div class="v4-card__t">${esc(L(item.title))}</div>
    <div class="v4-card__m">
      ${STATE.scope === 'all' ? V4.clientTag(item.client, { plain: true }) : `<span class="micro">v${esc(item.version || 1)}</span>`}
      <span class="row" style="gap:6px">
        ${late ? `<span class="micro" style="color:var(--red)">${T('متأخر', 'Late')}</span>` : ''}
        <span class="micro num" dir="ltr">${dateShort(item.date)}</span>
        ${v4ContentDot(item.status)}
      </span>
    </div>
  </div>`;
}

function v4ContentBoard(list) {
  return `<div class="v4-board" data-board>${v4ContentCols().map(col => {
    const items = list.filter(i => col.statuses.indexOf(i.status) > -1);
    return `<section class="v4-col" data-drop="${esc(col.drop)}" aria-label="${esc(col.label)}">
      <div class="v4-col__h">
        ${v4ContentDot(col.statuses[0])}
        <span>${esc(col.label)}</span>
        <span class="v4-col__n num" aria-hidden="true">${items.length}</span>
      </div>
      <div class="v4-col__body">
        ${items.length ? items.map(v4ContentCard).join('') : `<p class="v4-col__empty">${T('لا شيء', 'Nothing')}</p>`}
      </div>
    </section>`;
  }).join('')}</div>
  <p class="micro" style="margin-block-start:8px">${V4.canContent()
    ? T('اسحب البطاقة إلى عمود آخر لتغيير الحالة، أو بدّل إلى عرض الجدول.', 'Drag a card to another column to change its status, or switch to the table view.')
    : T('عرض للقراءة. القرار الوحيد المتاح هو اعتماد العنصر عندما يكون عندك.', 'Read-only. The only decision is approving an item when it is with you.')}</p>`;
}

/* ---------- table ---------- */
function v4ContentStatusChoices() {
  return V4_CONTENT_STATUSES.map(k => ({ value: k, label: v4ContentStatusLabel(k) }));
}

function v4ContentBulkBar() {
  if (!V4.canContent()) return '';
  return `<div class="v4-toolbar" id="v4Bulk" role="region" aria-label="${T('تحديد', 'Selection')}"
    style="display:${v4ContentSel.size ? 'flex' : 'none'};margin-block-end:10px">
    <span class="v4-count" aria-live="polite">${T('محدد', 'Selected')} <b data-bulk-n>${v4ContentSel.size}</b></span>
    ${V4.select({
      id: 'v4BulkStatus',
      value: '',
      ariaLabel: T('الحالة الجديدة', 'New status'),
      options: [{ value: '', label: T('غيّر الحالة', 'Change status') }].concat(v4ContentStatusChoices())
    })}
    <button type="button" class="btn btn--sm" data-act="v4Content-bulk-status">${T('طبّق', 'Apply')}</button>
    <button type="button" class="btn btn--sm btn--plain f-text-danger" data-act="v4Content-bulk-delete">${T('احذف المحدد', 'Delete selected')}</button>
    <button type="button" class="btn btn--sm btn--plain btn--icon" data-act="v4Content-sel-clear"
      aria-label="${T('إلغاء التحديد', 'Clear selection')}">${icon('x')}</button>
  </div>`;
}

function v4ContentTable(list) {
  const write = V4.canContent();
  const allChecked = list.length > 0 && list.every(i => v4ContentSel.has(i.id));
  const rows = list.map(item => `<tr>
    ${write ? `<td>
      <label style="${V4_CONTENT_CHECK_WRAP}">
        <input type="checkbox" style="${V4_CONTENT_CHECK}" data-row-check
          value="${esc(item.id)}"${v4ContentSel.has(item.id) ? ' checked' : ''}
          aria-label="${T('حدد', 'Select')} ${esc(L(item.title))}">
      </label>
    </td>` : ''}
    <td class="num" style="white-space:nowrap">${dateShort(item.date)}</td>
    <td><span class="small">${esc(V4.clientName(item.client))}</span></td>
    <td>
      <button type="button" class="v4-table-title" data-act="v4Content-open" data-arg="${esc(item.id)}"
        style="min-height:44px">${esc(L(item.title))}</button>
    </td>
    <td><span class="pill pill--sand">${esc(channelLabel(item.channel))}</span></td>
    <td>
      ${write
        ? V4.select({
            value: item.status,
            small: true,
            attrs: `data-row-status="${esc(item.id)}"`,
            ariaLabel: `${T('حالة', 'Status')} ${esc(L(item.title))}`,
            options: v4ContentStatusChoices()
          })
        : statusPill(item.status)}
    </td>
    <td class="num">v${esc(item.version || 1)}</td>
    <td class="num">
      <span class="row" style="gap:2px;justify-content:flex-end">
        <button type="button" class="btn btn--sm btn--plain btn--icon" data-act="v4Content-open"
          data-arg="${esc(item.id)}" aria-label="${T('افتح', 'Open')} ${esc(L(item.title))}">${icon('arrow')}</button>
        ${write ? `<button type="button" class="btn btn--sm btn--plain btn--icon f-text-danger" data-act="v4Content-delete"
          data-arg="${esc(item.id)}" aria-label="${T('احذف', 'Delete')} ${esc(L(item.title))}">${icon('trash')}</button>` : ''}
      </span>
    </td>
  </tr>`).join('');

  return `${v4ContentBulkBar()}
  <div class="v4-table-wrap">
    <table class="table" style="min-width:${write ? 920 : 820}px">
      <thead><tr>
        ${write ? `<th style="width:44px">
          <label style="${V4_CONTENT_CHECK_WRAP}">
            <input type="checkbox" style="${V4_CONTENT_CHECK}" id="v4SelAll"${allChecked ? ' checked' : ''}
              aria-label="${T('حدد الكل', 'Select all')}">
          </label>
        </th>` : ''}
        <th>${T('التاريخ', 'Date')}</th>
        <th>${T('العميل', 'Client')}</th>
        <th>${T('العنوان', 'Title')}</th>
        <th>${T('الوسيلة', 'Channel')}</th>
        <th>${T('الحالة', 'Status')}</th>
        <th class="num">${T('النسخة', 'Version')}</th>
        <th class="num">${T('إجراءات', 'Actions')}</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

/* ---------- toolbar ---------- */
function v4ContentChip(label, key) {
  return `<button type="button" class="btn btn--sm btn--ghost" data-act="v4Content-clear" data-arg="${esc(key)}">
    ${esc(label)} ${icon('x')}
  </button>`;
}

function v4ContentToolbar(list) {
  const showClients = STATE.scope === 'all';
  const clients = showClients ? V4.scopeClients() : [];
  const clientRow = showClients && clients.length
    ? `<div class="v4-toolbar__scope" role="group" aria-label="${T('العميل', 'Client')}">${V4.clientPicker({ value: STATE.scope })}</div>`
    : '';

  const knownStatus = V4_CONTENT_STATUSES.indexOf(STATE.filter) > -1;
  const extraStatus = STATE.filter && !knownStatus
    ? `<option value="${esc(STATE.filter)}" selected>${esc(v4ContentStatusLabel(STATE.filter))}</option>` : '';

  const active = [];
  if (STATE.filter) active.push(v4ContentChip(v4ContentStatusLabel(STATE.filter), 'status'));
  if (STATE.contentChannel) active.push(v4ContentChip(channelLabel(STATE.contentChannel), 'channel'));
  if (STATE.contentLate) active.push(v4ContentChip(T('متأخر', 'Late'), 'late'));
  if (STATE.contentQuery) active.push(v4ContentChip(`«${STATE.contentQuery}»`, 'query'));

  return `<div class="v4-toolbar">
    ${clientRow}
    <div class="row" style="gap:6px">
      <span class="micro">${T('الحالة', 'Status')}</span>
      ${V4.select({
        id: 'v4StatusFilter',
        value: STATE.filter,
        ariaLabel: T('تصفية بالحالة', 'Filter by status'),
        options: [{ value: '', label: T('كل الحالات', 'All statuses') }]
          .concat(knownStatus || !STATE.filter ? [] : [{ value: STATE.filter, label: v4ContentStatusLabel(STATE.filter) }])
          .concat(v4ContentStatusChoices())
      })}
    </div>
    <div class="row" style="gap:6px">
      <span class="micro">${T('الوسيلة', 'Channel')}</span>
      ${V4.select({
        id: 'v4ChannelFilter',
        value: STATE.contentChannel,
        ariaLabel: T('تصفية بالوسيلة', 'Filter by channel'),
        options: [{ value: '', label: T('كل الوسائل', 'All channels') }]
          .concat(PLAN_FORMATS.map(f => ({ value: f.k, label: T(f.ar, f.en) })))
      })}
    </div>
    <button type="button" class="btn btn--sm${STATE.contentLate ? '' : ' btn--ghost'}"
      data-act="v4Content-late" aria-pressed="${STATE.contentLate ? 'true' : 'false'}">
      ${T('المتأخر فقط', 'Late only')}
    </button>
    <div class="v4-search">
      ${icon('search')}
      <input id="v4ContentQuery" type="search" value="${esc(STATE.contentQuery)}"
        placeholder="${T('ابحث في المحتوى', 'Search content')}"
        aria-label="${T('ابحث في المحتوى', 'Search content')}" autocomplete="off" style="height:100%">
    </div>
    <span class="v4-count" aria-live="polite">${list.length} ${T('عنصرًا', 'items')}</span>
    ${active.length ? `<span class="row row-wrap" style="gap:6px">${active.join('')}
      ${active.length > 1 ? `<button type="button" class="btn btn--sm btn--plain" data-act="v4Content-reset">${T('امسح الكل', 'Clear all')}</button>` : ''}
    </span>` : ''}
  </div>`;
}

/* ---------- export ---------- */
function v4ContentExport() {
  const list = v4ContentFiltered();
  const rows = [[
    T('التاريخ', 'Date'), T('العميل', 'Client'), T('العنوان', 'Title'),
    T('الوسيلة', 'Channel'), T('الحالة', 'Status'), T('النسخة', 'Version'),
    T('الركيزة', 'Pillar'), T('الهدف', 'Goal')
  ]];
  list.forEach(i => rows.push([
    i.date || '', V4.clientName(i.client), L(i.title), channelLabel(i.channel),
    v4ContentStatusLabel(i.status), 'v' + String(i.version || 1),
    i.pillar ? v4ContentPillar(i.pillar) : '', i.goal || ''
  ]));
  const csv = '\ufeff' + rows.map(r =>
    r.map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(',')
  ).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `moz-content-${V4.today()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast(T(`صُدّر ${list.length} عنصرًا إلى CSV.`, `${list.length} items exported to CSV.`));
}

/* ---------- item sheet ---------- */
function v4ContentDefaultDate() {
  const first = planMonth();               // first of the current month
  const today = V4.today();
  return first.slice(0, 7) === today.slice(0, 7) ? today : first;
}

function v4ContentEnsurePlan(clientId) {
  const month = planMonth();
  let plan = planFor(clientId, month);
  if (plan) return plan;
  plan = Store.create('plans', {
    clientId,
    engagementId: clientId,
    month,
    type: 'monthly',
    version: 1,
    status: 'draft'
  });
  /* adopt this client's unplanned items of the month so nothing is orphaned */
  Store.list('items')
    .filter(i => i.client === clientId && !i.planId && V4.monthKey(i.date) === V4.monthKey(month))
    .forEach(i => Store.update('items', i.id, { planId: plan.id }));
  return plan;
}

function v4ContentItemSheet(clientId, item) {
  const isNew = !item;
  const clients = V4.scopeClients();
  const fixed = clientId || (isNew
    ? (V4.activeClient() ? V4.activeClient().id : '')
    : item.client);

  if (!fixed) {
    toast(T('أنشئ عميلًا أولًا.', 'Create a client first.'));
    if (ACTIONS['client-new']) ACTIONS['client-new']();
    return;
  }

  const c = CLIENTS[fixed] || null;
  const fields = [];

  if (isNew && STATE.scope === 'all') {
    fields.push(Form.combo({
      name: 'client',
      label: T('العميل', 'Client'),
      value: fixed,
      searchable: false,
      required: true,
      options: clients.map(x => ({ value: x.id, label: L(x.name), meta: x.tag || '' }))
    }));
  }

  fields.push(Form.text({
    name: 'title',
    label: T('العنوان', 'Title'),
    value: item ? L(item.title) : '',
    placeholder: T('مثال: ريل: أول يوم في النادي', 'e.g. Reel: first day at the club'),
    required: true,
    maxlength: 160,
    autofocus: true
  }));

  fields.push(Form.seg({
    name: 'format',
    label: T('الشكل', 'Format'),
    value: item ? (item.channel || 'reel') : 'reel',
    required: true,
    options: PLAN_FORMATS.map(f => ({ value: f.k, label: T(f.ar, f.en) }))
  }));

  fields.push(Form.combo({
    name: 'pillar',
    label: T('الركيزة', 'Pillar'),
    value: item ? (item.pillar || 'education') : 'education',
    searchable: false,
    required: true,
    options: PLAN_PILLARS.map(p => ({ value: p.k, label: T(p.ar, p.en) }))
  }));

  fields.push(Form.date({
    name: 'date',
    label: T('التاريخ', 'Date'),
    value: item ? item.date : v4ContentDefaultDate(),
    required: true
  }));

  fields.push(Form.text({
    name: 'goal',
    label: T('الهدف', 'Goal'),
    value: item ? (item.goal || '') : '',
    hint: T('اختياري. جملة واحدة تُقرأ في الإيجاز.', 'Optional. One line read in the brief.'),
    maxlength: 140
  }));

  Form.sheet({
    title: isNew ? T('عنصر جديد', 'New item') : T('تعديل العنصر', 'Edit item'),
    sub: c ? `${L(c.name)} · ${V4.monthLabel(planMonth())}` : '',
    fields,
    submitLabel: isNew ? T('أضف العنصر', 'Add item') : T('احفظ', 'Save'),
    onSubmit(values, { close }) {
      const title = String(values.title || '').trim();
      if (!title) return { title: T('العنوان مطلوب', 'Title is required') };

      const chosen = isNew && STATE.scope === 'all' ? String(values.client || '') : fixed;
      if (!CLIENTS[chosen]) return { client: T('اختر عميلًا', 'Pick a client') };

      const patch = {
        client: chosen,
        title: { ar: title, en: title },
        channel: values.format,
        pillar: values.pillar,
        date: values.date,
        goal: String(values.goal || '').trim()
      };

      try {
        if (isNew) {
          const plan = v4ContentEnsurePlan(chosen);
          Store.create('items', Object.assign({}, patch, {
            planId: plan.id,
            status: 'draft',
            version: 1,
            assignee: '',
            thumb: ''
          }));
        } else {
          Store.update('items', item.id, patch);
        }
        close();
        render();
        toast(isNew
          ? T('أُضيف العنصر إلى المحتوى.', 'Item added to content.')
          : T('حُفظ العنصر.', 'Item saved.'));
      } catch (err) {
        const e = (err && err.errors) || {};
        return { title: e['title.ar'] || e.title || T('تعذّر الحفظ', 'Could not save') };
      }
    },
    onMount(layer, close) {
      if (isNew) return;
      const form = layer.querySelector('.f-form');
      if (!form) return;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn--sm btn--plain f-text-danger';
      del.style.alignSelf = 'flex-start';
      del.textContent = T('حذف العنصر', 'Delete item');
      del.addEventListener('click', () => {
        close();
        setTimeout(() => ACTIONS['v4Content-delete']({ dataset: { arg: item.id } }), 190);
      });
      form.appendChild(del);
    }
  });
}

/* ---------- empty states ---------- */
function v4ContentEmpty(kind) {
  if (kind === 'clients') {
    return `<div class="v4-empty">
      <b>${T('لا عملاء في نطاقك.', 'No clients in your scope.')}</b>
      <span>${T('العميل أولًا: الاسم والقطاع، ثم الخطة والمحتوى.', 'A client first: name and sector, then plan and content.')}</span>
      ${V4.can('client.write') ? `<div class="row row-wrap" style="gap:8px;margin-block-start:6px">
        <button type="button" class="btn btn--sm" data-act="client-new">${icon('plus')} ${T('عميل جديد', 'New client')}</button>
      </div>` : ''}
    </div>`;
  }
  if (kind === 'filter') {
    return `<div class="v4-empty">
      <b>${T('لا عناصر بهذه التصفية.', 'Nothing matches these filters.')}</b>
      <span>${T('النطاق والتصفية يعملان معًا. امسح أحدهما لتوسيع النتيجة.', 'Scope and filters stack. Clear one to widen the result.')}</span>
      <div class="row row-wrap" style="gap:8px;margin-block-start:6px">
        <button type="button" class="btn btn--sm btn--ghost" data-act="v4Content-reset">${T('امسح التصفية', 'Clear filters')}</button>
        ${V4.canContent() ? `<button type="button" class="btn btn--sm" data-act="v4-item-new">${icon('plus')} ${T('عنصر جديد', 'New item')}</button>` : ''}
      </div>
    </div>`;
  }
  return `<div class="v4-empty">
    <b>${T('لا محتوى في هذا النطاق بعد.', 'No content in this scope yet.')}</b>
    <span>${T('العنصر الواحد يبدأ مسودة، ثم إنتاج، ثم مراجعة داخلية، ثم عند العميل.', 'An item starts as a draft, moves to production, then internal review, then the client.')}</span>
    ${V4.canContent() ? `<div class="row row-wrap" style="gap:8px;margin-block-start:6px">
      <button type="button" class="btn btn--sm" data-act="v4-item-new">${icon('plus')} ${T('عنصر جديد', 'New item')}</button>
    </div>` : ''}
  </div>`;
}

/* ---------- mount: board ---------- */
function v4ContentMountBoard(root) {
  root.querySelectorAll('.v4-card').forEach(card => {
    card.addEventListener('click', e => {
      if (e.target.closest('[data-v4-scope]')) return;
      go('/item/' + card.dataset.open);
    });
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go('/item/' + card.dataset.open);
      }
    });
    card.addEventListener('dragstart', e => {
      if (!V4.canContent()) { e.preventDefault(); return; }
      card.classList.add('is-drag');
      try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', card.dataset.open);
        /* the browser's flat snapshot becomes a lifted 3-D card */
        const ghost = card.cloneNode(true);
        ghost.classList.remove('reveal', 'is-in');
        ghost.classList.add('v4-drag-ghost');
        ghost.removeAttribute('data-float');
        ghost.style.width = Math.round(card.getBoundingClientRect().width) + 'px';
        document.body.appendChild(ghost);
        e.dataTransfer.setDragImage(ghost, Math.round(ghost.offsetWidth / 2), 30);
        setTimeout(() => ghost.remove(), 0);
      } catch (err) {}
    });
    card.addEventListener('dragend', () => card.classList.remove('is-drag'));
  });

  /* the client tag inside a card is a label, not a second target */
  root.querySelectorAll('.v4-card .v4-ctag').forEach(tag => {
    tag.tabIndex = -1;
    tag.setAttribute('aria-hidden', 'true');
    tag.style.pointerEvents = 'none';
  });

  root.querySelectorAll('[data-drop]').forEach(col => {
    col.addEventListener('dragover', e => {
      e.preventDefault();
      try { e.dataTransfer.dropEffect = 'move'; } catch (err) {}
      col.classList.add('is-over');
    });
    col.addEventListener('dragleave', e => {
      if (!col.contains(e.relatedTarget)) col.classList.remove('is-over');
    });
    col.addEventListener('drop', e => {
      e.preventDefault();
      col.classList.remove('is-over');
      if (!V4.canContent()) return;
      const id = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
      const item = id ? Store.get('items', id) : null;
      if (!item) return;
      const status = col.dataset.drop;
      if (!status || item.status === status) return;
      try {
        Store.update('items', item.id, { status });
        render();
        toast(T(`نُقل «${L(item.title)}» إلى ${v4ContentStatusLabel(status)}.`,
          `“${L(item.title)}” moved to ${v4ContentStatusLabel(status)}.`));
      } catch (err) {
        render();
        toast(T('تعذّر النقل.', 'Could not move.'));
      }
    });
  });
}

/* ---------- mount: table ---------- */
function v4ContentMountTable(root) {
  root.querySelectorAll('[data-row-check]').forEach(cb => {
    cb.addEventListener('change', () => {
      if (cb.checked) v4ContentSel.add(cb.value);
      else v4ContentSel.delete(cb.value);
      const all = root.querySelector('#v4SelAll');
      const boxes = [...root.querySelectorAll('[data-row-check]')];
      if (all) all.checked = boxes.length > 0 && boxes.every(b => b.checked);
      v4ContentSyncBulk();
    });
  });

  const all = root.querySelector('#v4SelAll');
  if (all) {
    all.addEventListener('change', () => {
      root.querySelectorAll('[data-row-check]').forEach(cb => {
        cb.checked = all.checked;
        if (all.checked) v4ContentSel.add(cb.value);
        else v4ContentSel.delete(cb.value);
      });
      v4ContentSyncBulk();
    });
  }

  root.querySelectorAll('[data-row-status]').forEach(sel => {
    sel.addEventListener('change', () => {
      const item = Store.get('items', sel.dataset.rowStatus);
      if (!item) return;
      try {
        Store.update('items', item.id, { status: sel.value });
        render();
        toast(T('حُدّثت الحالة.', 'Status updated.'));
      } catch (err) {
        render();
        toast(T('تعذّر الحفظ.', 'Could not save.'));
      }
    });
  });

  v4ContentSyncBulk();
}

/* ---------- view ---------- */
VIEWS.content = function () {
  const view = STATE.contentView === 'table' ? 'table' : 'board';
  const scoped = V4.items();
  const list = v4ContentFiltered();
  const clients = V4.scopeClients();

  /* selection can only name rows that are on screen */
  const visible = new Set(list.map(i => i.id));
  [...v4ContentSel].forEach(id => { if (!visible.has(id)) v4ContentSel.delete(id); });

  const month = V4.monthKey(V4.today());
  const monthItems = scoped.filter(i => V4.monthKey(i.date) === month);
  const published = monthItems.filter(i => i.status === 'published').length;
  const planned = monthItems.length;
  const waiting = scoped.filter(i => i.status === 'client_review');
  const lateCount = scoped.filter(v4ContentLate).length;

  const lead = T(
    `${published} منشور و${planned} مخطط لهذا الشهر. ${waiting.length} بانتظار العميل${lateCount ? `، و${lateCount} متأخر` : ''}.`,
    `${published} published and ${planned} planned this month. ${waiting.length} with the client${lateCount ? `, ${lateCount} late` : ''}.`
  );

  const seg = `<div class="seg" role="group" aria-label="${T('طريقة العرض', 'View')}">
    <button type="button" class="seg__b" data-act="v4Content-view" data-arg="board"
      aria-pressed="${view === 'board' ? 'true' : 'false'}" style="min-height:44px">${icon('grid')} ${T('لوحة', 'Board')}</button>
    <button type="button" class="seg__b" data-act="v4Content-view" data-arg="table"
      aria-pressed="${view === 'table' ? 'true' : 'false'}" style="min-height:44px">${icon('file')} ${T('جدول', 'Table')}</button>
  </div>`;

  const actions = `<div class="row row-wrap" style="gap:8px">
    ${seg}
    <button type="button" class="btn btn--sm btn--ghost" data-act="v4Content-export">${T('CSV', 'CSV')}</button>
    ${V4.canContent() ? `<button type="button" class="btn btn--sm" data-act="v4-item-new">${icon('plus')} ${T('عنصر جديد', 'New item')}</button>` : ''}
  </div>`;

  const head = pageHead({
    title: T('المحتوى', 'Content'),
    lead,
    aside: v4Aside(actions, `<span dir="ltr" style="unicode-bidi:isolate">${published} / ${planned}</span>`, T('منشور / مخطط هذا الشهر', 'published / planned this month')),
    meta: `<span>${esc(V4.monthLabel(month))}</span>
      <span class="topbar__sep"></span>
      <span>${esc(v4ScopeLabel())}</span>
      <span class="topbar__sep"></span>
      <span>${scoped.length} ${T('عنصرًا في النطاق', 'items in scope')}</span>`
  });

  const hasFilters = !!(STATE.filter || STATE.contentChannel || STATE.contentLate || STATE.contentQuery);
  let body;
  if (!clients.length) body = v4ContentEmpty('clients');
  else if (!list.length) body = v4ContentEmpty(hasFilters ? 'filter' : 'empty');
  else body = v4ContentToolbar(list) + (view === 'table' ? v4ContentTable(list) : v4ContentBoard(list));

  /* the dock points at the queue, then at creation */
  const firstWaiting = waiting.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))[0];
  let next;
  if (!clients.length) next = { label: T('أنشئ أول عميل', 'Create the first client'), act: 'client-new' };
  else if (firstWaiting) next = { label: T(`راجع «${L(firstWaiting.title)}»`, `Review “${L(firstWaiting.title)}”`), to: '/item/' + firstWaiting.id };
  else if (V4.canContent()) next = { label: T('أضف عنصرًا جديدًا', 'Add a new item'), act: 'v4-item-new' };
  else next = { label: T('افتح التقارير', 'Open reports'), to: '/reports' };

  return {
    html: head + body,
    next,
    mount(root) {
      if (view === 'table') v4ContentMountTable(root);
      else v4ContentMountBoard(root);

      const q = root.querySelector('#v4ContentQuery');
      if (q) {
        const apply = () => {
          STATE.contentQuery = q.value.trim();
          render();
        };
        q.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); apply(); }
        });
        q.addEventListener('search', () => {
          if (!q.value) apply();
        });
      }

      const sf = root.querySelector('#v4StatusFilter');
      if (sf) sf.addEventListener('change', () => { STATE.filter = sf.value; render(); });

      const cf = root.querySelector('#v4ChannelFilter');
      if (cf) cf.addEventListener('change', () => { STATE.contentChannel = cf.value; render(); });
    }
  };
};

/* ---------- actions (v4Content… except the shared creation pair) ---------- */
Object.assign(ACTIONS, {
  'v4Content-view'(el) {
    const v = el.dataset.arg === 'table' ? 'table' : 'board';
    if (STATE.contentView === v) return;
    STATE.contentView = v;
    if (typeof v4SaveUI === 'function') v4SaveUI();
    render();
  },

  'v4Content-export'() {
    v4ContentExport();
  },

  'v4Content-all'() {
    if (STATE.scope !== 'all') V4.setScope('all');
  },

  'v4Content-late'() {
    STATE.contentLate = !STATE.contentLate;
    render();
  },

  'v4Content-clear'(el) {
    const key = el.dataset.arg;
    if (key === 'status') STATE.filter = '';
    else if (key === 'channel') STATE.contentChannel = '';
    else if (key === 'late') STATE.contentLate = false;
    else if (key === 'query') STATE.contentQuery = '';
    render();
  },

  'v4Content-reset'() {
    STATE.filter = '';
    STATE.contentChannel = '';
    STATE.contentLate = false;
    STATE.contentQuery = '';
    render();
  },

  'v4Content-open'(el) {
    const id = el.dataset.arg;
    if (id) go('/item/' + id);
  },

  'v4Content-delete'(el) {
    if (!V4.canContent()) { toast(T('هذا الإجراء ليس في نطاقك.', 'That action is outside your grant.')); return; }
    const item = Store.get('items', el.dataset.arg);
    if (!item) { render(); return; }
    Form.confirm({
      title: T('حذف العنصر؟', 'Delete this item?'),
      body: T(`سيُحذف «${L(item.title)}» من المحتوى. يمكن التراجع فورًا.`,
        `“${L(item.title)}” leaves the content list. You can undo right away.`),
      confirmLabel: T('احذف', 'Delete'),
      danger: true,
      onConfirm() {
        const undo = Store.remove('items', item.id);
        v4ContentSel.delete(item.id);
        render();
        Form.undo(T('حُذف العنصر.', 'Item deleted.'), () => {
          if (typeof undo === 'function') undo();
          render();
        });
      }
    });
  },

  'v4Content-sel-clear'() {
    v4ContentSel.clear();
    document.querySelectorAll('[data-row-check]').forEach(cb => { cb.checked = false; });
    const all = document.getElementById('v4SelAll');
    if (all) all.checked = false;
    v4ContentSyncBulk();
  },

  'v4Content-bulk-status'() {
    if (!V4.canContent()) return;
    const sel = document.getElementById('v4BulkStatus');
    const status = sel ? sel.value : '';
    if (!v4ContentSel.size) return;
    if (!status) { toast(T('اختر حالة أولًا.', 'Pick a status first.')); return; }
    let n = 0;
    [...v4ContentSel].forEach(id => {
      if (Store.update('items', id, { status })) n++;
    });
    v4ContentSel.clear();
    render();
    toast(T(`حُدّثت حالة ${n} عناصر.`, `${n} items updated.`));
  },

  'v4Content-bulk-delete'() {
    if (!V4.canContent()) return;
    const ids = [...v4ContentSel];
    if (!ids.length) return;
    Form.confirm({
      title: T(`حذف ${ids.length} عناصر؟`, `Delete ${ids.length} items?`),
      body: T('ستُحذف العناصر المحددة من المحتوى. يمكن التراجع فورًا.',
        'The selected items leave the content list. You can undo right away.'),
      confirmLabel: T('احذف', 'Delete'),
      danger: true,
      onConfirm() {
        const undos = [];
        ids.forEach(id => {
          const undo = Store.remove('items', id);
          if (typeof undo === 'function') undos.push(undo);
        });
        v4ContentSel.clear();
        render();
        Form.undo(T(`حُذفت ${ids.length} عناصر.`, `${ids.length} items deleted.`), () => {
          undos.forEach(u => u());
          render();
        });
      }
    });
  },

  /* shared creation actions */
  'v4-item-new'() {
    if (!V4.canContent()) { toast(T('الإنشاء ليس في نطاقك.', 'Creating is outside your grant.')); return; }
    v4ContentItemSheet(null, null);
  },

  'v4-item-edit'(el) {
    if (!V4.canContent()) return;
    const item = Store.get('items', el.dataset.arg);
    if (item) v4ContentItemSheet(item.client, item);
  }
});
