/* ============================================================
   MOZ OS v4 — clients
   A page, not a popup. The list, the record, the contract bridge,
   the contacts and the archive all live on one surface.
   ============================================================ */
(function () {
  const CL = 'v4-cl';

  function clientsList() {
    const q = String(STATE.clientsQuery || '').trim().toLowerCase();
    const status = STATE.clientsStatus || 'all';
    return Store.list('clients')
      .filter(c => c && c.status !== 'archived')
      .filter(c => status === 'all' || (c.engagement || {}).status === status)
      .filter(c => !q || (L(c.name) + ' ' + L(c.sector) + ' ' + (c.owner || '')).toLowerCase().includes(q))
      .sort((a, b) => String(L(a.name)).localeCompare(String(L(b.name))));
  }

  function statusOf(c) {
    const e = (c && c.engagement) || {};
    return e.status || 'draft';
  }

  function clientHref(id) { return '/clients/' + encodeURIComponent(id); }

  function listRow(c) {
    const e = c.engagement || {};
    const k = V4.contract(c);
    const phase = V4.currentPeriod(c);
    const due = V4.invoicesLive ? 0 : 0;
    const inv = Store.list('invoices').filter(v => v.client === c.id && v.status !== 'revoked' && V4.invoiceLeft(v) > 0);
    const left = inv.reduce((n, v) => n + V4.invoiceLeft(v), 0);
    const members = Store.list('memberships').filter(m => m.clientId === c.id && m.status === 'active').length;
    return `<a class="${CL}__row" href="#${clientHref(c.id)}">
      <span class="${CL}__tag">${esc(c.tag || L(c.name).slice(0, 2))}</span>
      <span class="${CL}__m">
        <b>${esc(L(c.name))}</b>
        <span>${esc(L(c.sector))}${c.owner ? ` · ${esc(c.owner)}` : ''} · ${T('منذ', 'since')} ${esc(c.since || '—')}</span>
      </span>
      <span class="${CL}__state">${statusPill(statusOf(c))}<span class="micro">${phase ? esc(phase.name || `#${phase.ordinal}`) : T('بلا عقد', 'No contract')}</span></span>
      <span class="${CL}__num"><b>${k ? `${e.used || 0} / ${e.quota || 0}` : '—'}</b><span>${T('منشور', 'posts')}</span></span>
      <span class="${CL}__num"><b>${left ? money(left) : '—'}</b><span>${left ? T('مستحق', 'due') : T('مسدّد', 'clear')}</span></span>
      <span class="${CL}__num"><b>${members}</b><span>${T('أعضاء', 'people')}</span></span>
      <span class="${CL}__go">${icon('arrow')}</span>
    </a>`;
  }

  function listView() {
    const list = clientsList();
    const all = Store.list('clients').filter(c => c && c.status !== 'archived');
    const active = all.filter(c => statusOf(c) === 'active').length;
    const paused = all.filter(c => statusOf(c) === 'paused').length;
    const due = Store.list('invoices').filter(v => v.status !== 'revoked' && V4.invoiceLeft(v) > 0)
      .reduce((n, v) => n + V4.invoiceLeft(v), 0);
    const rows = list.length ? list.map(listRow).join('') : `<div class="v4-empty">
      <b>${T('لا عملاء بهذا البحث.', 'No clients match this search.')}</b>
      <span>${T('امسح البحث أو أضف عميلًا جديدًا.', 'Clear the search or add a new client.')}</span>
    </div>`;
    const head = pageHead({
      title: T('العملاء', 'Clients'),
      lead: T('العملاء هم محفظة العمل، والحملة هي المساحة التي تعمل فيها. هنا تدير السجل، لا الحملة.',
        'Clients are the book of work; a campaign is the space you work in. This page manages the record, not the campaign.'),
      aside: `<div class="row row-wrap" style="gap:8px">
        <button type="button" class="btn btn--sm btn--ghost" data-cl-back>${icon('arrow')} ${T('إلى اليوم', 'To Today')}</button>
        <button type="button" class="btn btn--sm" data-act="client-new">${icon('plus')} ${T('عميل جديد', 'New client')}</button>
      </div>`,
      meta: `<span>${all.length} ${T('عميلًا', 'clients')}</span>
        <span class="dot"></span><span>${active} ${T('نشط', 'active')}</span>
        <span class="dot"></span><span>${paused} ${T('موقوف', 'paused')}</span>
        <span class="dot"></span><span>${due ? money(due) : '—'} ${T('مستحق', 'due')}</span>`
    });
    return {
      html: head + `<div class="${CL}">
        <div class="${CL}__bar">
          <label class="${CL}__search">${icon('search')}<input id="clQuery" value="${esc(STATE.clientsQuery || '')}" placeholder="${T('ابحث بالاسم أو القطاع أو المالك', 'Search name, sector or owner')}" aria-label="${T('بحث', 'Search')}" /></label>
          <div class="seg" role="group" aria-label="${T('حالة العقد', 'Contract state')}" style="min-height:44px">
            ${['all','active','paused','draft'].map(k => `<button type="button" class="seg__b" data-cl-status="${k}" aria-pressed="${(STATE.clientsStatus || 'all') === k ? 'true' : 'false'}" style="min-height:44px">${esc(k === 'all' ? T('الكل', 'All') : engLabel(k))}</button>`).join('')}
          </div>
          <span class="v4-count">${list.length} ${T('نتيجة', 'results')}</span>
        </div>
        <div class="${CL}__head">
          <span></span><span>${T('العميل', 'Client')}</span><span>${T('الحالة', 'State')}</span><span>${T('العقد', 'Contract')}</span><span>${T('مستحق', 'Due')}</span><span>${T('فريق', 'Team')}</span><span></span>
        </div>
        <div class="${CL}__list">${rows}</div>
      </div>`,
      next: { label: T('أضف عميلًا جديدًا', 'Add a new client'), act: 'client-new' }
    };
  }

  function engLabel(k) {
    if (k === 'active') return T('نشط', 'Active');
    if (k === 'paused') return T('موقوف', 'Paused');
    if (k === 'draft') return T('مسودة', 'Draft');
    if (k === 'ended') return T('منتهٍ', 'Ended');
    return k;
  }

  function clientForm(c, isNew) {
    const x = c || {};
    return `<form id="clForm" class="v4-form" novalidate>
      <div class="v4-form__grid">
        ${Form.text({ name: 'name', label: T('اسم العميل', 'Client name'), value: x.name ? L(x.name) : '', required: true, maxlength: 160, autofocus: true, placeholder: T('مثال: النادي الصيفي', 'e.g. Summer Club') })}
        ${Form.combo({ name: 'sector', label: T('القطاع', 'Sector'), value: typeof sectorKeyOf === 'function' ? sectorKeyOf(x) : '', searchable: false, required: true, options: SECTORS.map(s => ({ value: s.k, label: T(s.ar, s.en) })) })}
        ${Form.seg({ name: 'currency', label: T('العملة', 'Currency'), value: x.currency || 'USD', required: true, options: [
          { value: 'USD', label: T('دولار', 'USD') },
          { value: 'SYP', label: T('ليرة', 'SYP') },
          { value: 'SYP_NEW', label: T('ليرة جديدة', 'New SYP') }
        ] })}
        ${Form.text({ name: 'owner', label: T('المالك', 'Owner'), value: x.owner || '', maxlength: 80, placeholder: T('من يدير العلاقة؟', 'Who owns the relationship?') })}
        ${Form.text({ name: 'contact', label: T('جهة الاتصال', 'Main contact'), value: x.contact ? L(x.contact) : '', maxlength: 120, placeholder: T('الاسم في الجهة', 'The name on the client side') })}
        ${Form.text({ name: 'voice', label: T('نبرة العلامة', 'Brand voice'), value: (x.brand && x.brand.voice) || '', maxlength: 120, hint: T('جملة واحدة تُستخدم في الموجز.', 'One line used in briefs.') })}
        ${Form.textarea({ name: 'note', label: T('ملاحظة داخلية', 'Internal note'), value: x.note ? L(x.note) : '', rows: 3, maxlength: 400 })}
        ${isNew ? Form.text({ name: 'admin_email', label: T('بريد مدير الجهة', 'Client admin email'), value: '', dir: 'ltr', maxlength: 160, placeholder: 'admin@company.com', hint: T('اختياري. ينشئ دعوة مدير بعد الحفظ.', 'Optional. Creates an admin invitation after saving.') }) : ''}
      </div>
      <div class="row row-wrap" style="gap:8px;margin-block-start:18px">
        <button type="submit" class="btn">${icon('check')} ${isNew ? T('أنشئ العميل', 'Create client') : T('احفظ', 'Save')}</button>
        <button type="button" class="btn btn--ghost" data-cl-back>${T('رجوع', 'Back')}</button>
        ${!isNew && V4.can('client.write') ? `<button type="button" class="btn btn--plain f-text-danger" data-cl-archive="${esc(x.id)}">${T('أرشف العميل', 'Archive client')}</button>` : ''}
      </div>
    </form>`;
  }

  function contactRow(k) {
    const role = (typeof CLIENT_CONTACT_ROLES !== 'undefined' ? CLIENT_CONTACT_ROLES : []).find(r => r.k === k.role);
    return `<div class="v4-cl__contact">
      <span class="v4-cl__cav">${esc(String(k.fullName || '?').slice(0, 1))}</span>
      <span class="v4-cl__cm"><b>${esc(k.fullName)}</b><span>${esc(role ? T(role.ar, role.en) : k.role)} · ${esc(k.email || k.phone || '')}</span></span>
      <button type="button" class="btn btn--sm btn--ghost" data-cl-contact-edit="${esc(k.id)}">${icon('edit')}</button>
      <button type="button" class="btn btn--sm btn--plain f-text-danger" data-cl-contact-del="${esc(k.id)}">${icon('trash')}</button>
    </div>`;
  }

  function contactsSection(c) {
    const list = Store.list('contacts').filter(k => k.client === c.id && k.status !== 'archived');
    const editing = STATE.clContactEdit ? Store.get('contacts', STATE.clContactEdit) : null;
    const roles = typeof CLIENT_CONTACT_ROLES !== 'undefined' ? CLIENT_CONTACT_ROLES : [];
    return `<section class="v4-cl__sec">
      <div class="v4-cl__sec-h"><h2>${T('جهات الاتصال', 'Contacts')}</h2><span class="micro">${list.length}</span></div>
      ${list.length ? `<div class="v4-cl__contacts">${list.map(contactRow).join('')}</div>` : `<p class="small muted">${T('لا جهات اتصال بعد.', 'No contacts yet.')}</p>`}
      <form id="clContactForm" class="v4-form v4-form--inline" novalidate>
        ${Form.text({ name: 'fullName', label: T('الاسم', 'Name'), value: editing ? editing.fullName : '', required: true, maxlength: 120 })}
        ${Form.combo({ name: 'role', label: T('الدور', 'Role'), value: editing ? editing.role : 'approver', searchable: false, required: true, options: roles.map(r => ({ value: r.k, label: T(r.ar, r.en) })) })}
        ${Form.text({ name: 'email', label: T('البريد', 'Email'), value: editing ? editing.email : '', dir: 'ltr', maxlength: 160 })}
        ${Form.text({ name: 'phone', label: T('الهاتف', 'Phone'), value: editing ? editing.phone : '', dir: 'ltr', maxlength: 40 })}
        <div class="row" style="gap:8px;align-items:flex-end">
          <button type="submit" class="btn btn--sm">${icon(editing ? 'check' : 'plus')} ${editing ? T('احفظ', 'Save') : T('أضف جهة', 'Add contact')}</button>
          ${editing ? `<button type="button" class="btn btn--sm btn--plain" data-cl-contact-cancel>${T('إلغاء', 'Cancel')}</button>` : ''}
        </div>
      </form>
    </section>`;
  }

  function detailView(route) {
    const c = Store.get('clients', route.clientId);
    if (!c) {
      return {
        html: pageHead({ title: T('عميل غير موجود', 'Client not found') }) + `<div class="v4-empty"><b>${T('هذا السجل لم يعد موجودًا.', 'That record is gone.')}</b><a class="btn btn--sm" href="#/clients">${T('إلى العملاء', 'To clients')}</a></div>`,
        next: { label: T('إلى العملاء', 'To clients'), to: '/clients' }
      };
    }
    const e = c.engagement || {};
    const k = V4.contract(c);
    const phase = V4.currentPeriod(c);
    const members = Store.list('memberships').filter(m => m.clientId === c.id && m.status === 'active').length;
    const inv = Store.list('invoices').filter(v => v.client === c.id && v.status !== 'revoked' && V4.invoiceLeft(v) > 0);
    const due = inv.reduce((n, v) => n + V4.invoiceLeft(v), 0);
    const head = pageHead({
      title: L(c.name),
      lead: `${L(c.sector)} · ${T('منذ', 'since')} ${c.since || '—'} · ${c.owner || ''}`,
      aside: `<div class="row row-wrap" style="gap:8px">
        <button type="button" class="btn btn--sm btn--ghost" data-cl-back>${icon('arrow')} ${T('العملاء', 'Clients')}</button>
        <button type="button" class="btn btn--sm" data-cl-open="${esc(c.id)}">${T('افتح الحملة', 'Open campaign')} ${icon('arrow')}</button>
      </div>`,
      meta: `${statusPill(statusOf(c))}<span class="topbar__sep"></span>
        <span>${k ? `${num(k.passed)} / ${num(k.total)} ${T('يوم', 'days')}` : T('بلا عقد', 'No contract')}</span>
        <span class="topbar__sep"></span><span>${phase ? esc(phase.name || `#${phase.ordinal}`) : '—'}</span>`
    });

    const summary = `<div class="v4-cl__sum">
      <div class="v4-cl__card"><span>${T('العقد', 'Contract')}</span><b>${k ? `${e.used || 0} / ${e.quota || 0}` : '—'}</b><small>${T('منشور مستهلك', 'posts used')}</small></div>
      <div class="v4-cl__card"><span>${T('المستحق', 'Outstanding')}</span><b>${due ? money(due) : '—'}</b><small>${due ? T('فاتورة غير مسددة', 'unsettled invoice') : T('مسدّد', 'clear')}</small></div>
      <div class="v4-cl__card"><span>${T('الفريق', 'Team')}</span><b>${members}</b><small>${T('أعضاء نشطون', 'active members')}</small></div>
      <div class="v4-cl__card"><span>${T('الحالة', 'State')}</span><b style="font-size:1rem">${statusPill(statusOf(c))}</b><small>${k ? `${dateShort(k.start)} — ${dateShort(k.end)}` : T('لا عقد', 'no contract')}</small></div>
    </div>`;

    const links = `<div class="v4-cl__links">
      <a class="btn btn--sm btn--ghost" href="#/plan?scope=${esc(c.id)}">${icon('file')} ${T('الخطة والعقد', 'Plan & contract')}</a>
      <a class="btn btn--sm btn--ghost" href="#/content?scope=${esc(c.id)}">${icon('layers')} ${T('المحتوى', 'Content')}</a>
      <a class="btn btn--sm btn--ghost" href="#/team?scope=${esc(c.id)}">${icon('users')} ${T('الفريق', 'Team')}</a>
      <a class="btn btn--sm btn--ghost" href="#/money?scope=${esc(c.id)}">${icon('wallet')} ${T('المال', 'Money')}</a>
    </div>`;

    return {
      html: head + summary + `<div class="v4-cl__detail">
        <section class="v4-cl__sec v4-cl__sec--form">
          <div class="v4-cl__sec-h"><h2>${T('الهوية', 'Identity')}</h2><span class="micro">${T('الاسم والقطاع والنبرة', 'Name, sector and voice')}</span></div>
          ${clientForm(c, false)}
        </section>
        <aside class="v4-cl__side">
          ${contactsSection(c)}
          <section class="v4-cl__sec">
            <div class="v4-cl__sec-h"><h2>${T('إلى الحملة', 'To the campaign')}</h2></div>
            ${links}
            <div class="kv" style="margin-block-start:12px">
              <div class="kv__row"><span class="kv__k">${T('الرمز', 'Code')}</span><span class="kv__v num">${esc(e.code || '—')}</span></div>
              <div class="kv__row"><span class="kv__k">${T('البداية', 'Start')}</span><span class="kv__v">${e.start ? dateShort(e.start) : '—'}</span></div>
              <div class="kv__row"><span class="kv__k">${T('النهاية', 'End')}</span><span class="kv__v">${e.end ? dateShort(e.end) : '—'}</span></div>
              <div class="kv__row"><span class="kv__k">${T('الملاحظة', 'Note')}</span><span class="kv__v" style="max-width:26ch;text-align:start">${esc(c.note ? L(c.note) : '—')}</span></div>
            </div>
          </section>
        </aside>
      </div>`,
      next: { label: T('افتح حملة العميل', 'Open the client campaign'), act: 'cl-open', arg: c.id }
    };
  }

  function newView() {
    const head = pageHead({
      title: T('عميل جديد', 'New client'),
      lead: T('ثلاثة حقول تكفي: الاسم والقطاع والعملة. العقد والخطة يأتيان بعدها.',
        'Three fields are enough: name, sector, currency. The contract and plan come next.'),
      aside: `<button type="button" class="btn btn--sm btn--ghost" data-cl-back>${icon('arrow')} ${T('العملاء', 'Clients')}</button>`
    });
    return { html: head + `<div class="v4-cl__detail v4-cl__detail--single"><section class="v4-cl__sec v4-cl__sec--form">${clientForm(null, true)}</section></div>`, next: null };
  }

  VIEWS.clients = function (route) {
    if (!V4.can('client.write')) return notFound(route);
    if (route && route.clientId) return detailView(route);
    if (route && route.query && route.query.new) return newView();
    return listView();
  };

  /* ---------- mount ---------- */
  function mountClients(root) {
    const back = () => { go('/clients'); };
    root.querySelectorAll('[data-cl-back]').forEach(b => b.addEventListener('click', back));
    root.querySelectorAll('[data-cl-open]').forEach(b => b.addEventListener('click', () => {
      V4.setScope(b.dataset.clOpen, { render: false });
      V4.go('/today');
    }));
    const q = root.querySelector('#clQuery');
    if (q) {
      q.addEventListener('input', () => { STATE.clientsQuery = q.value; });
      q.addEventListener('keydown', e => { if (e.key === 'Enter') render(); });
      q.addEventListener('change', () => render());
    }
    root.querySelectorAll('[data-cl-status]').forEach(b => b.addEventListener('click', () => {
      STATE.clientsStatus = b.dataset.clStatus;
      render();
    }));
    root.querySelectorAll('[data-cl-archive]').forEach(b => b.addEventListener('click', () => {
      const c = Store.get('clients', b.dataset.clArchive);
      if (!c) return;
      Form.confirm({
        title: T('أرشفة العميل؟', 'Archive this client?'),
        body: T(`سيختفي «${L(c.name)}` + `» من القوائم، وتبقى سجلاته.`, `“${L(c.name)}” leaves the lists; its records stay.`),
        confirmLabel: T('أرشف', 'Archive'),
        danger: true,
        onConfirm() {
          Store.update('clients', c.id, { status: 'archived' });
          go('/clients');
          toast(T('أُرشف العميل.', 'Client archived.'));
        }
      });
    }));

    const form = root.querySelector('#clForm');
    if (form) {
      form.addEventListener('submit', e => {
        e.preventDefault();
        const v = Form.read(form);
        const errs = {};
        if (!String(v.name || '').trim() || String(v.name).trim().length < 2) errs.name = T('اسم من حرفين على الأقل', 'At least two characters');
        if (!v.sector) errs.sector = T('اختر قطاعًا', 'Pick a sector');
        if (Object.keys(errs).length) { Form.errors(form, errs); return; }
        const isNew = !form.closest('.v4-cl__detail') || !Store.get('clients', root.dataset.clientId);
        const patch = {
          name: { ar: v.name.trim(), en: v.name.trim() },
          sectorKey: v.sector,
          sector: typeof sectorPair === 'function' ? sectorPair(v.sector) : { ar: v.sector, en: v.sector },
          currency: v.currency,
          owner: String(v.owner || '').trim(),
          contact: { ar: String(v.contact || '').trim(), en: String(v.contact || '').trim() },
          brand: { voice: String(v.voice || '').trim() },
          note: { ar: String(v.note || '').trim(), en: String(v.note || '').trim() }
        };
        try {
          const route = v4ParseRoute();
          const editing = route.clientId ? Store.get('clients', route.clientId) : null;
          if (editing) {
            Store.update('clients', editing.id, patch);
            toast(T('حُفظ العميل.', 'Client saved.'));
            render();
          } else {
            const rec = Store.create('clients', Object.assign({ owner: T('أنت', 'You'), since: V4.today().slice(0, 7) }, patch));
            const email = String(v.admin_email || '').trim();
            if (email && typeof createAdminInvitation === 'function') {
              try { createAdminInvitation(email, rec.id); } catch (err) {}
            }
            V4.setScope(rec.id, { render: false });
            go('/clients/' + rec.id);
          }
        } catch (err) {
          Form.errors(form, err && err.errors ? err.errors : { name: T('تعذّر الحفظ', 'Could not save') });
        }
      });
    }

    const cf = root.querySelector('#clContactForm');
    if (cf) {
      cf.addEventListener('submit', e => {
        e.preventDefault();
        const v = Form.read(cf);
        const client = v4ParseRoute().clientId;
        if (!String(v.fullName || '').trim()) { Form.errors(cf, { fullName: T('الاسم مطلوب', 'Name is required') }); return; }
        const patch = {
          fullName: String(v.fullName).trim(),
          role: v.role,
          email: String(v.email || '').trim(),
          phone: String(v.phone || '').trim(),
          client,
          status: 'active'
        };
        try {
          if (STATE.clContactEdit) Store.update('contacts', STATE.clContactEdit, patch);
          else Store.create('contacts', patch);
          STATE.clContactEdit = '';
          toast(T('حُفظت جهة الاتصال.', 'Contact saved.'));
          render();
        } catch (err) {
          Form.errors(cf, err && err.errors ? err.errors : {});
        }
      });
    }
    root.querySelectorAll('[data-cl-contact-edit]').forEach(b => b.addEventListener('click', () => {
      STATE.clContactEdit = b.dataset.clContactEdit;
      render();
    }));
    root.querySelectorAll('[data-cl-contact-cancel]').forEach(b => b.addEventListener('click', () => { STATE.clContactEdit = ''; render(); }));
    root.querySelectorAll('[data-cl-contact-del]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.clContactDel;
      const undo = Store.remove('contacts', id);
      render();
      Form.undo(T('حُذفت جهة الاتصال.', 'Contact deleted.'), () => { if (typeof undo === 'function') undo(); render(); });
    }));
  }

  /* ---------- actions ---------- */
  Object.assign(ACTIONS, {
    'client-new'() { V4.go('/clients?new=1'); },
    'client-edit'(el) {
      if (!V4.can('client.write')) return;
      const id = el && el.dataset ? el.dataset.arg : '';
      if (id) V4.go('/clients/' + id);
    },
    'cl-open'(el) {
      if (!V4.can('client.write')) return;
      const id = el && el.dataset ? el.dataset.arg : STATE.clientId;
      V4.setScope(id, { render: false });
      V4.go('/today');
    }
  });

  const base = VIEWS.clients;
  VIEWS.clients = function (route) {
    const r = base(route);
    if (!r || !r.html) return r;
    return Object.assign({}, r, { mount(root) { mountClients(root); if (r.mount) r.mount(root); } });
  };
})();
