/* ============================================================
   MOZ OS v4 — requests
   What does the client need? Three groups, one row, four verbs.
   Scope decides whose requests are visible; Store is the only writer.
   ============================================================ */

/* ---------- vocabulary ---------- */
const v4ReqKinds = [
  { value: 'permissions', ar: 'صلاحيات', en: 'Permissions', ico: 'lock' },
  { value: 'budget', ar: 'ميزانية', en: 'Budget', ico: 'wallet' },
  { value: 'materials', ar: 'مواد', en: 'Materials', ico: 'upload' },
  { value: 'approvals', ar: 'اعتمادات', en: 'Approvals', ico: 'check' },
  { value: 'info', ar: 'معلومات', en: 'Info', ico: 'eye' },
  { value: 'other', ar: 'أخرى', en: 'Other', ico: 'file' }
];

const v4ReqOpenStatus = ['open', 'received', 'in_progress'];
const v4ReqDoneStatus = ['done', 'resolved'];
const v4ReqClosedStatus = ['declined', 'canceled'];

function v4ReqKind(key) {
  return v4ReqKinds.find(k => k.value === key) || v4ReqKinds[5];
}

/* open requests in scope: V4.openRequests is not exported, so groups are
   built from Store.list filtered through V4.inScope */
function v4ReqGroupOf(list, keys) {
  return list
    .filter(r => keys.indexOf(r.status) > -1)
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
}

function v4ReqDays(from, to) {
  if (!from || !to) return 0;
  const a = new Date(String(from) + 'T00:00:00');
  const b = new Date(String(to) + 'T00:00:00');
  return Math.max(0, Math.round((b - a) / 86400000));
}

/* ---------- one row ---------- */
function v4ReqRow(r, group) {
  const k = v4ReqKind(r.kind);
  const today = V4.today();
  const due = r.dueBy || '';
  const open = group === 'open';
  const overdue = open && !!due && String(due) < today;
  const lateDays = overdue ? v4ReqDays(due, today) : 0;
  const pillKey = r.status === 'resolved' ? 'done' : r.status;

  const meta = [
    esc(T(k.ar, k.en)),
    r.at ? `${T('طُلب', 'Asked')} ${dateShort(r.at)}` : '',
    due ? `${T('مستحق', 'Due')} ${dateShort(due)}` : ''
  ].filter(Boolean).join(' · ');

  const actions = !V4.isClientDoor() ? `<span class="row" style="gap:6px;flex-wrap:wrap;margin-block-start:4px">
    ${open ? `<button type="button" class="btn btn--sm btn--ghost" data-act="v4ReqDone" data-arg="${esc(r.id)}">${T('تم', 'Done')}</button>` : ''}
    ${open ? `<button type="button" class="btn btn--sm btn--plain" data-act="v4ReqDecline" data-arg="${esc(r.id)}">${T('رفض', 'Decline')}</button>` : ''}
    <button type="button" class="btn btn--sm btn--icon btn--plain" data-act="v4ReqEdit" data-arg="${esc(r.id)}" aria-label="${T('تعديل الطلب', 'Edit request')}">${icon('edit')}</button>
    <button type="button" class="btn btn--sm btn--icon btn--plain f-text-danger" data-act="v4ReqDelete" data-arg="${esc(r.id)}" aria-label="${T('حذف الطلب', 'Delete request')}">${icon('trash')}</button>
  </span>` : '';

  return `<div class="v4-req">
    <span class="v4-req__i" aria-hidden="true">${icon(k.ico)}</span>
    <span class="v4-req__m">
      <b>${esc(L(r.title))}</b>
      <span>${meta}${overdue ? ` · <span style="color:var(--red);font-weight:600">${T(`متأخر ${num(lateDays)} يوم`, `${num(lateDays)}d late`)}</span>` : ''}</span>
      ${r.notes ? `<span>${esc(r.notes)}</span>` : ''}
      ${group === 'declined' && r.declineReason ? `<span>${esc(T('السبب: ', 'Reason: '))}${esc(r.declineReason)}</span>` : ''}
      ${actions}
    </span>
    <span class="v4-req__s">
      ${STATE.scope === 'all' ? V4.clientTag(r.client) : ''}
      ${statusPill(pillKey)}
    </span>
  </div>`;
}

/* ---------- one group ---------- */
function v4ReqGroup(title, list, group) {
  if (!list.length) return '';
  return `<section style="margin-block-start:26px">
    <div class="row" style="gap:8px;margin-block-end:8px">
      <h2 class="title" style="font-size:1.05rem">${esc(title)}</h2>
      <span class="micro">${num(list.length)}</span>
    </div>
    <div class="rows" style="gap:6px">${list.map(r => v4ReqRow(r, group)).join('')}</div>
  </section>`;
}

/* ---------- create / edit ---------- */
function v4ReqSheet(req) {
  const isNew = !req;
  const r = req || {};
  const clients = V4.scopeClients();
  if (!clients.length) {
    toast(T('لا عميل في النطاق.', 'No client in scope.'));
    return;
  }

  const allScope = STATE.scope === 'all';
  const active = V4.activeClient();
  const fallback = active && clients.some(c => c.id === active.id) ? active.id : clients[0].id;
  const fixedClient = r.client || fallback;

  const fields = [];
  if (allScope) {
    fields.push(Form.combo({
      name: 'client',
      label: T('العميل', 'Client'),
      required: true,
      value: fixedClient,
      options: clients.map(c => ({ value: c.id, label: L(c.name), meta: L(c.sector) }))
    }));
  }
  fields.push(Form.text({
    name: 'title',
    label: T('الطلب', 'The request'),
    value: r.title ? L(r.title) : '',
    placeholder: T('ما الذي تحتاجه؟', 'What do you need?'),
    required: true,
    maxlength: 200,
    autofocus: isNew
  }));
  fields.push(Form.combo({
    name: 'kind',
    label: T('النوع', 'Kind'),
    required: true,
    searchable: false,
    value: r.kind || 'info',
    options: v4ReqKinds.map(k => ({ value: k.value, label: T(k.ar, k.en) }))
  }));
  fields.push(Form.date({
    name: 'dueBy',
    label: T('مطلوب قبل', 'Needed by'),
    value: r.dueBy || V4.addDays(V4.today(), 7)
  }));
  fields.push(Form.textarea({
    name: 'notes',
    label: T('ملاحظات', 'Notes'),
    value: r.notes || '',
    rows: 3,
    maxlength: 400,
    counter: true,
    placeholder: T('سياق يساعد على التنفيذ، لا أكثر.', 'Context that helps it happen, nothing more.')
  }));

  Form.sheet({
    title: isNew ? T('طلب جديد', 'New request') : T('تعديل الطلب', 'Edit request'),
    sub: isNew
      ? T('عميل، نوع، وموعد. الباقي سياق.', 'A client, a kind, a date. The rest is context.')
      : L(r.title),
    fields,
    submitLabel: isNew ? T('أضف الطلب', 'Add the request') : T('احفظ', 'Save'),
    onSubmit(values, { close }) {
      const title = String(values.title || '').trim();
      if (title.length < 2) {
        return { title: T('اكتب الطلب في كلمتين على الأقل.', 'Write the request in at least two words.') };
      }
      const client = allScope ? (values.client || fixedClient) : fixedClient;
      const patch = {
        client,
        title: { ar: title, en: title },
        kind: values.kind || 'info',
        dueBy: values.dueBy || V4.addDays(V4.today(), 7),
        notes: String(values.notes || '').trim()
      };
      try {
        if (isNew) {
          Store.create('requests', Object.assign({
            at: V4.today(),
            status: 'open',
            effect: { ar: '', en: '' }
          }, patch));
        } else {
          Store.update('requests', r.id, patch);
        }
      } catch (err) {
        return { title: T('تعذّر الحفظ. تحقّق من الحقول.', 'Could not save. Check the fields.') };
      }
      close();
      render();
      toast(isNew ? T('أُضيف الطلب.', 'Request added.') : T('حُفظ الطلب.', 'Request saved.'));
    }
  });
}

/* ---------- actions ---------- */
ACTIONS['v4ReqNew'] = () => v4ReqSheet(null);

ACTIONS['v4ReqEdit'] = el => {
  if (V4.isClientDoor()) return;
  const r = Store.get('requests', el.dataset.arg);
  if (r) v4ReqSheet(r);
};

ACTIONS['v4ReqDone'] = el => {
  if (V4.isClientDoor()) return;
  const r = Store.get('requests', el.dataset.arg);
  if (!r) return;
  const prev = r.status;
  Store.update('requests', r.id, { status: 'done', resolvedAt: V4.today() });
  render();
  Form.undo(T('أُنجز الطلب.', 'Request done.'), () => {
    Store.update('requests', r.id, { status: prev, resolvedAt: '' });
    render();
  });
};

ACTIONS['v4ReqDecline'] = el => {
  if (V4.isClientDoor()) return;
  const r = Store.get('requests', el.dataset.arg);
  if (!r) return;
  Form.confirm({
    title: T('رفض الطلب', 'Decline the request'),
    body: T(`«${L(r.title)}» سيُغلق كمرفوض. السبب يُحفظ ويُقرأ.`,
      `“${L(r.title)}” will close as declined. The reason is kept and read.`),
    reason: {
      label: T('السبب', 'Reason'),
      min: 3,
      placeholder: T('لماذا لا يمكن تنفيذه الآن؟', 'Why can it not run now?')
    },
    confirmLabel: T('ارفض الطلب', 'Decline it'),
    danger: true,
    onConfirm(reason) {
      const prev = r.status;
      Store.update('requests', r.id, { status: 'declined', declineReason: reason });
      render();
      Form.undo(T('رُفض الطلب.', 'Request declined.'), () => {
        Store.update('requests', r.id, { status: prev });
        render();
      });
    }
  });
};

ACTIONS['v4ReqDelete'] = el => {
  if (V4.isClientDoor()) return;
  const r = Store.get('requests', el.dataset.arg);
  if (!r) return;
  Form.confirm({
    title: T('حذف الطلب', 'Delete the request'),
    body: T(`«${L(r.title)}» سيُحذف من القائمة. يمكن التراجع.`,
      `“${L(r.title)}” will be removed from the list. You can undo.`),
    confirmLabel: T('احذف', 'Delete'),
    danger: true,
    onConfirm() {
      const undo = Store.remove('requests', r.id);
      render();
      Form.undo(T('حُذف الطلب.', 'Request deleted.'), () => {
        if (undo) undo();
        render();
      });
    }
  });
};

/* ---------- the screen ---------- */
VIEWS.requests = function () {
  const clients = V4.scopeClients();

  if (!clients.length) {
    return {
      html: `${pageHead({
        title: T('الطلبات', 'Requests'),
        lead: T('لا عميل في نطاقك بعد.', 'There is no client in your scope yet.')
      })}
      <div class="v4-empty">
        <b>${T('الطلبات تصل من عميل.', 'Requests come from a client.')}</b>
        <span>${T('أنشئ عميلًا واحدًا، ثم افتح له طلبات.', 'Create one client, then open requests for it.')}</span>
        <button type="button" class="btn" data-act="client-new" style="width:fit-content;margin-block-start:8px">${icon('plus')} ${T('عميل جديد', 'New client')}</button>
      </div>`,
      next: { label: T('أضف أول عميل', 'Add the first client'), act: 'client-new' }
    };
  }

  const all = Store.list('requests').filter(r => V4.inScope(r));
  const open = v4ReqGroupOf(all, v4ReqOpenStatus)
    .sort((a, b) => String(a.dueBy || a.at || '').localeCompare(String(b.dueBy || b.at || '')));
  const done = v4ReqGroupOf(all, v4ReqDoneStatus);
  const closed = v4ReqGroupOf(all, v4ReqClosedStatus);
  const overdue = open.filter(r => r.dueBy && String(r.dueBy) < V4.today());

  const head = pageHead({
    title: T('الطلبات', 'Requests'),
    lead: open.length
      ? T(`${num(open.length)} طلبًا مفتوحًا من ${num(all.length)} في النطاق. كل طلب يقول ما يحتاجه العميل، لا ما نعتقده.`,
        `${num(open.length)} open of ${num(all.length)} in scope. Each request says what the client needs, not what we assume.`)
      : T('لا طلبات مفتوحة. ما يصل سيظهر هنا أولًا.', 'No open requests. Whatever arrives lands here first.'),
    aside: v4Aside(
      `<button type="button" class="btn" data-act="v4ReqNew">${icon('plus')} ${T('طلب جديد', 'New request')}</button>`,
      num(open.length),
      T('مفتوح', 'open')
    ),
    meta: `<span>${esc(STATE.scope === 'all' ? T('كل العملاء', 'All clients') : V4.clientName(clients[0].id))}</span>
      ${overdue.length ? `<span class="topbar__sep"></span><span style="color:var(--red)">${T(`${num(overdue.length)} فات موعدها`, `${num(overdue.length)} past due`)}</span>` : ''}`
  });

  const groups = `${v4ReqGroup(T('مفتوحة', 'Open'), open, 'open')}
    ${v4ReqGroup(T('منجزة', 'Done'), done, 'done')}
    ${v4ReqGroup(T('مرفوضة', 'Declined'), closed, 'declined')}`;

  const empty = `<div class="v4-empty" style="margin-block-start:22px">
    <b>${T('لا طلبات بعد.', 'No requests yet.')}</b>
    <span>${T('طلب واحد مسجّل يمنع ثلاثة اجتماعات. أضفه الآن ويصل للفريق مع موعده.', 'One logged request saves three meetings. Add it now, with its date.')}</span>
    <button type="button" class="btn" data-act="v4ReqNew" style="width:fit-content;margin-block-start:8px">${icon('plus')} ${T('أضف طلبًا', 'Add a request')}</button>
  </div>`;

  const html = `${head}${all.length ? groups : empty}`;

  const next = !V4.isClientDoor() && open.length
    ? { label: T(`أنجز «${L(open[0].title)}»`, `Done: “${L(open[0].title)}”`), act: 'v4ReqDone', arg: open[0].id }
    : { label: T('طلب جديد', 'New request'), act: 'v4ReqNew' };

  return { html, next };
};
