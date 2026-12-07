/* ============================================================
   s1 — agency: portfolio · client room · contract · production
   One figure per head. One list. One panel. Nothing else.
   ============================================================ */

const VIEWS = {};

function clientList(roleKey) {
  const allowed = ASSIGNED[roleKey];
  return Object.keys(CLIENTS)
    .map(id => CLIENTS[id])
    .filter(c => c && c.status !== 'archived')
    .filter(c => !allowed || allowed.includes(c.id));
}
function pendingApprovals() { return ITEMS.filter(i => i.status === 'client_review').length; }
function moneyDue() { return sum(INVOICES.filter(i => i.status !== 'paid'), i => i.amount - i.paid); }
function num2(n) { return String(n).padStart(2, '0'); }
function monthYear(v) {
  if (!v) return '—';
  const [y, m] = String(v).split('-').map(Number);
  if (!y || !m) return String(v);
  return T(`${AR_MONTHS[m - 1]} ${y}`, `${EN_MONTHS[m - 1]} ${y}`);
}

/* sector is an enum key in the contract, a pair on screen */
const SECTORS = [
  { k:'club', ar:'رياضة وترفيه', en:'Sport & leisure' },
  { k:'clinic', ar:'صحة', en:'Health' },
  { k:'restaurant', ar:'مطاعم', en:'Food' },
  { k:'retail', ar:'تجارة', en:'Retail' },
  { k:'services', ar:'خدمات', en:'Services' },
  { k:'other', ar:'أخرى', en:'Other' }
];
function sectorPair(key, fallback) {
  const s = SECTORS.find(x => x.k === key);
  return s ? { ar:s.ar, en:s.en } : (fallback || { ar:'أخرى', en:'Other' });
}
function sectorKeyOf(c) {
  if (c && c.sectorKey) return c.sectorKey;
  const ar = c && c.sector && c.sector.ar;
  const hit = SECTORS.find(s => s.ar === ar);
  return hit ? hit.k : 'other';
}

function headFigure(value, label) {
  return `<div class="head__figure"><b>${value}</b><span>${esc(label)}</span></div>`;
}
function quotaBar(c, dark) {
  const q = c.engagement;
  const total = q.quota || 0;
  const used = total ? clamp((q.used / total) * 100, 0, 100) : 0;
  return `<div class="quota">
    <div class="quota__top">
      <span class="quota__n">${q.used}<small> ${T('من','of')} ${total}</small></span>
      <span class="micro">${total ? T(`متبقٍ ${total - q.used}`, `${total - q.used} left`) : T('بلا عقد','No contract')}</span>
    </div>
    <div class="bar ${dark ? 'bar--dark' : ''}" role="img" aria-label="${T(`استُهلك ${Math.round(used)}%`, `${Math.round(used)}% used`)}">
      <div class="bar__fill" style="width:${used}%"></div>
    </div>
  </div>`;
}

/* ---------------- portfolio ---------------- */
VIEWS.portfolio = function () {
  const clients = clientList(STATE.role);
  const active = clients.filter(c => c.engagement.status === 'active').length;
  const paused = clients.filter(c => c.engagement.status === 'paused').length;
  const waiting = pendingApprovals();

  const rows = clients.map(c => {
    const due = c.payment.status !== 'paid' ? c.payment.amount : 0;
    const quota = c.engagement.quota
      ? `${c.engagement.used} ${T('من','of')} ${c.engagement.quota}`
      : T('بلا عقد','No contract');
    return `<a class="folio__row" href="#/clients/${c.id}">
      <span class="folio__name">
        <b>${esc(L(c.name))}</b>
        <span class="micro">${esc(L(c.sector))}</span>
      </span>
      <span class="folio__state">
        ${statusPill(c.engagement.status)}
        <span class="micro">${quota}</span>      </span>
      <span class="folio__money">${due ? money(due) : `<span class="faint">${T('مسدّد','clear')}</span>`}</span>
      <span class="folio__arrow">${icon('arrow')}</span>
    </a>`;
  }).join('');

  const list = clients.length ? `
    <div class="strip">
      <div class="strip__i"><b>${active}<span class="faint" style="font-size:.6em"> ${T('من','of')} ${clients.length}</span></b><span>${T('عملاء نشطون','active clients')}</span></div>
      <div class="strip__i"><b dir="ltr">${moneyDue() ? money(moneyDue()) : '—'}</b><span>${T('مستحق هذا الشهر','due this month')}</span></div>
      <div class="strip__i"><b dir="ltr">${paused}</b><span>${T('موقوف','paused')}</span></div>
    </div>
    <div class="folio__head">
      <span>${T('العميل','Client')}</span><span>${T('الحالة','State')}</span><span style="text-align:end">${T('مستحق','Due')}</span><span></span>
    </div>
    <div class="rows">${rows}</div>`
    : `<div class="empty">
        <div class="empty__t">${T('لا عملاء في مساحتك بعد.','No clients in your space yet.')}</div>
        <div class="empty__b">${T('العميل هو أول كيان: اسمه وقطاعه وعملته. العقد والخطة يُبنيان بعده.','A client is the first record: a name, a sector, a currency. The contract and plan come after.')}</div>
      </div>`;

  return {
    html: `${pageHead({
      title: T('المحفظة','Portfolio'),
      lead: clients.length
        ? T(`${clients.length} عملاء. ${waiting} عناصر بانتظار قرارك، و${paused} موقوف.`, `${clients.length} clients. ${waiting} items waiting on you, ${paused} paused.`)
        : T('ابدأ بعميل واحد. بقية النظام يُبنى حوله.','Start with one client. The rest of the system builds around it.'),
      aside: `<div class="row" style="gap:12px;align-items:center">
        <button class="btn btn--ghost btn--sm" data-act="client-new">${icon('plus')} ${T('عميل جديد','New client')}</button>
        ${headFigure(num2(waiting), T('بانتظار قرارك','waiting on you'))}
      </div>`
    })}
    ${list}`,
    next: !clients.length ? { label: T('أنشئ أول عميل','Create the first client'), act: 'client-new' }
      : waiting ? { label: T(`اعتمد ${waiting} عناصر`, `Approve ${waiting} items`), to: '/approvals' }
      : { label: T('افتح باب المال','Open money'), to: '/billing' }
  };
};

/* ---------------- create / edit a client ---------------- */
function clientFormErrors(errs) {
  const out = {};
  Object.keys(errs || {}).forEach(k => {
    const key = (k === 'name' || k === 'name.ar') ? 'name'
      : (k === 'sector' || k === 'sector.ar' || k === 'sectorKey') ? 'sector'
      : k;
    out[key] = errs[k];
  });
  return out;
}

function createAdminInvitation(email, clientId) {
  return createInvitation({ email, roleKey: 'client_admin', clientId, workspace: 'client' });
}

function openClientForm(client) {
  const isNew = !client;
  const c = client || {};
  const fields = [
    Form.text({
      name: 'name',
      label: T('اسم العميل','Client name'),
      value: c.name ? L(c.name) : '',
      placeholder: T('مثال: نادي الشمال','e.g. North Club'),
      required: true, maxlength: 160, autofocus: true
    }),
    Form.combo({
      name: 'sector',
      label: T('القطاع','Sector'),
      value: sectorKeyOf(c),
      searchable: false,
      required: true,
      options: SECTORS.map(s => ({ value: s.k, label: T(s.ar, s.en) }))
    }),
    Form.seg({
      name: 'currency',
      label: T('العملة','Currency'),
      value: c.currency || 'USD',
      required: true,
      options: [
        { value:'USD', label:T('دولار','USD') },
        { value:'SYP', label:T('ليرة','SYP') },
        { value:'SYP_NEW', label:T('ليرة جديدة','New SYP') }
      ]
    }),
    Form.text({
      name: 'voice',
      label: T('نبرة العلامة','Brand voice'),
      value: (c.brand && c.brand.voice) || '',
      hint: T('اختياري. جملة واحدة تُستخدم في الموجز.','Optional. One line used in briefs.'),
      maxlength: 120
    })
  ];
  if (isNew) {
    fields.push(Form.text({
      name: 'admin_email',
      label: T('بريد مدير الجهة','Client admin email'),
      hint: T('اختياري. ينشئ دعوة مدير بعد إنشاء العميل.','Optional. Creates an admin invitation after the client is created.'),
      value: '',
      placeholder: 'admin@company.com',
      dir: 'ltr',
      maxlength: 160
    }));
  }

  Form.sheet({
    title: isNew ? T('عميل جديد','New client') : T('تعديل العميل','Edit client'),
    sub: isNew
      ? T('ثلاثة حقول تكفي. العقد يأتي بعدها.','Three fields are enough. The contract comes next.')
      : L(c.name),
    fields,
    submitLabel: isNew ? T('أنشئ العميل','Create client') : T('احفظ','Save'),
    onSubmit(values, { close }) {
      const patch = {
        name: { ar: values.name.trim(), en: values.name.trim() },
        sectorKey: values.sector,
        sector: sectorPair(values.sector),
        currency: values.currency,
        brand: { voice: (values.voice || '').trim() }
      };
      try {
        if (isNew) {
          const rec = Store.create('clients', Object.assign({
            owner: T('أنت','You'),
            since: DB.today.slice(0, 7),
            note: { ar:'', en:'' }
          }, patch));
          close();
          render();

          let inv = null;
          const adminEmail = String(values.admin_email || '').trim();
          if (adminEmail) {
            try {
              inv = createAdminInvitation(adminEmail, rec.id);
            } catch (err) {
              toast(T('أُنشئ العميل، لكن الدعوة لم تُنشأ.','Client created, but the invitation was skipped.'));
            }
          }

          if (inv) {
            setTimeout(() => showInviteLink(inv), 220);
          } else {
            Form.undo(T('أُنشئ العميل.','Client created.'), () => {
              Store.remove('clients', rec.id);
              render();
            });
          }
        } else {
          Store.update('clients', c.id, patch);
          close();
          render();
          toast(T('حُفظ.','Saved.'));
        }
      } catch (err) {
        return err && err.errors ? clientFormErrors(err.errors) : { name: T('تعذّر الحفظ','Could not save') };
      }
    }
  });
}

/* ---------------- client contacts ---------------- */
const CLIENT_CONTACT_ROLES = [
  { k:'approver', ar:'صاحب القرار', en:'Decision maker' },
  { k:'shoot_coordinator', ar:'منسّق التصوير', en:'Shoot coordinator' },
  { k:'billing', ar:'المالية', en:'Billing' },
  { k:'owner', ar:'مالك الجهة', en:'Client owner' }
];
function contactRoleLabel(key) {
  const r = CLIENT_CONTACT_ROLES.find(x => x.k === key);
  return r ? T(r.ar, r.en) : key;
}
function contactsFor(c) {
  return Store.list('contacts').filter(x => x.client === c.id);
}

function contactsPanel(c) {
  const all = contactsFor(c);
  const rows = all.slice(0, 4).map(ct => `
    <button type="button" class="r--link" data-act="contact-open" data-arg="${esc(ct.id)}"
      style="display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:44px;padding:8px 10px;border-radius:var(--r-s);text-align:start;width:100%">
      <span style="font-weight:600;font-size:.9375rem;line-height:1.3">${esc(ct.fullName)}</span>
      <span class="micro">${esc(contactRoleLabel(ct.role))}</span>
      <span class="micro" style="direction:ltr;unicode-bidi:isolate">${esc(ct.email || ct.phone || '')}</span>
    </button>`).join('');
  return `<div class="stack-2">
    <div class="row-between">
      <h2 class="title" style="font-size:1rem">${T('جهات الاتصال','Contacts')}</h2>
      <span class="micro num">${all.length}</span>
    </div>
    ${all.length
      ? `<div class="stack-2">${rows}</div>`
      : `<p class="micro" style="margin:0">${T('لا جهات اتصال بعد','No contacts yet')}</p>`}
    <button type="button" class="btn btn--plain btn--sm" data-act="contact-new" data-arg="${esc(c.id)}"
      style="align-self:flex-start;justify-content:flex-start;padding-inline:6px">${icon('plus')} ${T('أضف جهة','Add a contact')}</button>
  </div>`;
}

function contactSheet(contact, clientId) {
  const isEdit = !!contact;
  const cid = (contact && contact.client) || clientId || STATE.clientId || '';
  const c = CLIENTS[cid];
  const fields = [
    Form.text({
      name: 'fullName',
      label: T('الاسم','Name'),
      value: isEdit ? contact.fullName : '',
      placeholder: T('مثال: سارة العتيبي','e.g. Sara Alotaibi'),
      required: true, maxlength: 120, autofocus: true
    }),
    Form.seg({
      name: 'role',
      label: T('الدور','Role'),
      value: isEdit ? (contact.role || 'approver') : 'approver',
      required: true,
      options: CLIENT_CONTACT_ROLES.map(r => ({ value:r.k, label: T(r.ar, r.en) }))
    }),
    Form.text({
      name: 'email',
      label: T('البريد','Email'),
      value: isEdit ? contact.email : '',
      placeholder: 'name@company.com',
      hint: T('البريد أو الهاتف، أحدهما مطلوب.','Email or phone, at least one.'),
      dir: 'ltr', maxlength: 160
    }),
    Form.text({
      name: 'phone',
      label: T('الهاتف','Phone'),
      value: isEdit ? contact.phone : '',
      placeholder: '+966 5X XXX XXXX',
      dir: 'ltr', maxlength: 40
    })
  ];

  Form.sheet({
    title: isEdit ? T('تعديل جهة الاتصال','Edit contact') : T('جهة اتصال جديدة','New contact'),
    sub: c ? L(c.name) : '',
    fields,
    submitLabel: isEdit ? T('احفظ','Save') : T('أضف','Add'),
    validate(values) {
      const email = String(values.email || '').trim();
      const phone = String(values.phone || '').trim();
      if (!email && !phone) {
        return { email: T('البريد أو الهاتف مطلوب','Email or phone is required') };
      }
      return {};
    },
    onSubmit(values, { close }) {
      const patch = {
        client: cid,
        fullName: String(values.fullName || '').trim(),
        role: values.role,
        email: String(values.email || '').trim(),
        phone: String(values.phone || '').trim()
      };
      try {
        if (isEdit) Store.update('contacts', contact.id, patch);
        else Store.create('contacts', patch);
        close();
        render();
        toast(isEdit ? T('حُفظت جهة الاتصال.','Contact saved.') : T('أُضيفت جهة الاتصال.','Contact added.'));
      } catch (err) {
        return err && err.errors ? err.errors : { fullName: T('تعذّر الحفظ','Could not save') };
      }
    },
    onMount(layer, close) {
      if (!isEdit) return;
      const form = layer.querySelector('.f-form');
      if (!form) return;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn--sm f-text-danger';
      del.style.alignSelf = 'flex-start';
      del.textContent = T('حذف جهة الاتصال','Delete contact');
      del.addEventListener('click', () => {
        close();
        setTimeout(() => Form.confirm({
          title: T('حذف جهة الاتصال؟','Delete this contact?'),
          body: T(
            `سيُحذف «${contact.fullName}» من هذه الجهة. يمكن التراجع فورًا.`,
            `“${contact.fullName}” is removed from this client. You can undo right away.`
          ),
          confirmLabel: T('احذف','Delete'),
          danger: true,
          onConfirm() {
            const undo = Store.remove('contacts', contact.id);
            render();
            Form.undo(T('حُذفت جهة الاتصال.','Contact deleted.'), () => {
              if (typeof undo === 'function') undo();
              render();
            });
          }
        }), 190);
      });
      form.appendChild(del);
    }
  });
}

ACTIONS['contact-new'] = el => contactSheet(null, el.dataset.arg);
ACTIONS['contact-open'] = el => {
  const ct = Store.get('contacts', el.dataset.arg);
  if (ct) contactSheet(ct, ct.client);
};

ACTIONS['client-new'] = () => openClientForm(null);
ACTIONS['client-edit'] = el => openClientForm(CLIENTS[el.dataset.arg]);
ACTIONS['client-archive'] = el => {
  const c = CLIENTS[el.dataset.arg];
  if (!c) return;
  Form.confirm({
    title: T('أرشفة العميل؟','Archive this client?'),
    body: T(
      `سيختفي «${L(c.name)}» من المحفظة. يبقى سجلّه ولا يُحذف، ويمكن التراجع فورًا.`,
      `“${L(c.name)}” leaves the portfolio. The record stays and the change can be undone.`
    ),
    confirmLabel: T('أرشف','Archive'),
    danger: true,
    onConfirm() {
      Store.update('clients', c.id, { status:'archived', archivedAt:new Date().toISOString() });
      go('/portfolio');
      setTimeout(() => Form.undo(T('أُرشف العميل.','Client archived.'), () => {
        Store.update('clients', c.id, { status:'active' });
        go('/clients/' + c.id);
      }), 240);
    }
  });
};

/* ---------------- client room ---------------- */
VIEWS.client = function (route) {
  const c = CLIENTS[route.clientId] || Object.values(CLIENTS)[0];
  if (!c) return {
    html: `${pageHead({ title: T('غرفة العميل','Client room'), lead: T('لا عميل بهذا المعرّف.','No client with that id.') })}
      <div class="empty"><div class="empty__t">${T('ابدأ بعميل.','Start with a client.')}</div><div class="empty__b">${T('العميل هو أول كيان في المساحة.','A client is the first record in the space.')}</div></div>`,
    next: { label: T('أنشئ أول عميل','Create the first client'), act: 'client-new' }
  };
  STATE.clientId = c.id;
  const plan = planFor(c.id, planMonth());
  const mine = ITEMS.filter(i => i.client === c.id);
  const items = plan ? mine.filter(i => i.planId === plan.id) : mine;
  const pending = mine.filter(i => i.status === 'client_review').length;
  const noContract = !(c.engagement.code && c.engagement.start);
  const draft = !noContract && c.engagement.status === 'draft';
  const paused = !noContract && c.engagement.status === 'paused';

  const need = noContract
    ? { k:'ct', t: T('لا عقد بعد','No contract yet'),
        b: T('العقد والحصص يفتحان الشهر. بدونهما لا خطة ولا فاتورة.', 'The contract and quota open the month. Without them there is no plan or invoice.'),
        to:'/engagement', cta: T('افتح العقد','Open the contract') }
    : paused
    ? { k:'pay', t: T('العقد موقوف','The contract is paused'),
        b: T('التسليم متوقف والعقد ينتظر قرارًا. السجل والخطط تبقى كما هي.', 'Delivery is paused and the contract waits on a decision. The record and plans stay as they are.'),
        to:'/engagement', cta: T('افتح العقد','Open the contract') }
    : c.payment.status !== 'paid'
    ? { k:'pay', t: T('فاتورة متأخرة توقف التسليم','A late invoice pauses delivery'),
        b: T(`${money(c.payment.amount)} · ${c.payment.days} أيام تأخير. التسليم يعود لحظة التسوية.`, `${money(c.payment.amount)} · ${c.payment.days} days late. Delivery resumes the moment it clears.`),
        act:'record-payment', cta: T('سجّل الدفعة','Record payment') }
    : pending
      ? { k:'ap', t: T(`${pending} عناصر تنتظر اعتماد العميل`, `${pending} items wait for the client`),
          b: T('النسخة الحالية بين أيديهم؛ التعديل يعيد الدورة كاملة.', 'They hold the current version; a change restarts the whole loop.'),
          to:'/approvals', cta: T('افتح الاعتمادات','Open approvals') }
      : { k:'q', t: T('الحصة تحت السيطرة','Quota is under control'),
          b: T(`${c.engagement.used} من ${c.engagement.quota} مستهلك، والباقي مخطط.`, `${c.engagement.used} of ${c.engagement.quota} used, the rest is planned.`),
          to:'/production', cta: T('افتح الإنتاج','Open production') };

  const itemRows = items.length ? items.map(i => `
    <button type="button" class="r r--link" data-act="plan-item-open" data-arg="${i.id}"
      style="width:100%;background:none;border:0;text-align:start;font:inherit;color:inherit">
      <span class="r__main"><span class="r__title">${esc(L(i.title))}</span>
        <span class="r__meta">${channelLabel(i.channel)}${i.pillar ? ` · ${esc(pillarLabel(i.pillar))}` : ''} · ${dateShort(i.date)} · ${T('نسخة','v')} ${i.version}</span></span>
      <span class="r__side">${statusPill(i.status)}<span class="r__arrow">${icon('arrow')}</span></span>
    </button>`).join('')
    : `<div class="empty"><div class="empty__t">${T('لا عناصر بعد.','No items yet.')}</div><div class="empty__b">${T('الخطة تبدأ بثلاثة عناصر كحد أدنى.','A plan starts with at least three items.')}</div></div>`;

  const planErr = STATE.planErr && STATE.planErr.clientId === c.id ? STATE.planErr.message : '';
  const planBar = `<div class="stack-2" style="margin-block-end:20px">
    <div class="row-between" style="gap:12px;flex-wrap:wrap;padding:14px 16px;border-radius:var(--r-l);background:var(--paper-2)">
      <span class="row" style="gap:10px;flex-wrap:wrap;min-width:0">
        <span class="micro">${T('خطة الشهر','Month plan')}</span>
        <b class="small">${monthName(DB.month)} ${DB.today.slice(0,4)}</b>
        ${plan ? statusPill(plan.status) : ''}
      </span>
      ${plan
        ? `<button type="button" class="btn btn--ghost btn--sm" data-act="plan-item-new" data-arg="${plan.id}">${icon('plus')} ${T('أضف عنصرًا','Add an item')}</button>`
        : `<span class="row" style="gap:10px;flex-wrap:wrap">
            <span class="small muted">${T('لا خطة لهذا الشهر','No plan for this month')}</span>
            <button type="button" class="btn btn--ghost btn--sm" data-act="plan-create" data-arg="${c.id}">${icon('plus')} ${T('أنشئ الخطة','Create the plan')}</button>
          </span>`}
    </div>
    ${planErr ? `<p class="small" role="alert" style="margin:0;color:var(--red)">${esc(planErr)}</p>` : ''}
  </div>`;

  return {
    html: `<div class="head">
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <a class="chip" href="#/portfolio" style="padding-inline:8px">${backIcon()} ${T('المحفظة','Portfolio')}</a>
        ${engPill(noContract ? 'draft' : c.engagement.status)}
        <button class="btn btn--ghost btn--sm" data-act="client-edit" data-arg="${c.id}">${icon('edit')} ${T('تعديل','Edit')}</button>
      </div>
      <div class="head__row">
        <div class="stack-2" style="max-width:46ch">
          <h1 class="client__name">${esc(L(c.name))}</h1>
          <p class="lede">${esc(L(c.note))}</p>
        </div>
        ${headFigure(`${c.engagement.used} <span style="color:var(--ink-faint);font-size:.55em">${T('من','of')} ${c.engagement.quota}</span>`, T('منشور هذا الشهر','posts this month'))}
      </div>
      <div class="head__meta">
        <span>${esc(L(c.sector))}</span><span class="topbar__sep"></span>
        <span>${T('مدير الحساب','Owner')} ${esc(c.owner)}</span><span class="topbar__sep"></span>
        <span>${T('معنا منذ','Since')} ${monthYear(c.since)}</span>
      </div>
    </div>
    <div class="split">
      <div>
        ${planBar}
        <div class="row-between" style="padding-block-end:10px"><h2 class="title">${T('هذا الشهر','This month')}</h2><span class="micro">${items.length} ${T('عناصر','items')}</span></div>
        <div class="rows">${itemRows}</div>
        <div style="margin-block-start:28px;padding-block-start:18px;border-block-start:1px solid var(--line)">${contactsPanel(c)}</div>
        <div style="margin-block-start:28px;padding-block-start:18px;border-block-start:1px solid var(--line)">${campaignsPanel(c)}</div>
      </div>
      <aside class="stack-4 sticky">
        <div class="stage">
          <span class="stage__spectrum" aria-hidden="true"></span>
          <div class="stack-3">
            <span class="stage__k">${T('الآن','Now')}</span>
            <div class="stage__title" style="font-size:1.25rem">${esc(need.t)}</div>
            <p class="stage__body">${esc(need.b)}</p>
          </div>
        </div>
        <div class="kv">
          <div class="kv__row"><span class="kv__k">${T('القيمة الشهرية','Monthly fee')}</span><span class="kv__v num">${money(c.engagement.fee)}</span></div>
          <div class="kv__row"><span class="kv__k">${T('الأيام المتبقية','Days left')}</span><span class="kv__v num">${c.engagement.daysLeft}</span></div>
          <div class="kv__row"><span class="kv__k">${T('الحد الأدنى للريل','Reel minimum')}</span><span class="kv__v num">${c.engagement.reelsMin}</span></div>
          <div class="kv__row"><span class="kv__k">${T('المسؤول','Owner')}</span><span class="kv__v">${esc(c.owner)}</span></div>
        </div>
        <div class="row" style="justify-content:flex-start">
          <button class="btn btn--ghost btn--sm f-text-danger" data-act="client-archive" data-arg="${c.id}">${T('أرشفة العميل','Archive client')}</button>
        </div>
      </aside>
    </div>`,
    next: noContract ? { label: T('أنشئ العقد','Create the contract'), to: '/engagement' }
      : draft ? { label: T('أكمل العقد وفعّله','Finish and activate'), to: '/engagement' }
      : paused ? { label: T('أعد تفعيل العقد','Reactivate the contract'), to: '/engagement' }
      : c.payment.status !== 'paid' ? { label: T(`سجّل دفعة ${money(c.payment.amount)}`, `Record ${money(c.payment.amount)}`), act: 'record-payment', arg: c.id }
      : pending ? { label: T(`راجع ${pending} عناصر`, `Review ${pending} items`), to: '/approvals' }
      : { label: T('افتح الإنتاج','Open production'), to: '/production' }
  };
};

/* ---------------- contract: vocabulary ---------------- */
const ENG_STATUS = {
  draft:  { ar:'مسودة', en:'Draft',  tone:'neutral' },
  active: { ar:'نشط',   en:'Active', tone:'green' },
  paused: { ar:'موقوف', en:'Paused', tone:'red' },
  ended:  { ar:'منتهٍ', en:'Ended',  tone:'neutral' }
};
function engPill(key) {
  const s = ENG_STATUS[key] || ENG_STATUS.draft;
  return `<span class="pill pill--${s.tone}"><span class="dot"></span>${esc(T(s.ar, s.en))}</span>`;
}

const SERVICE_PRESETS = [
  { k:'reels',     ar:'ريلز',      en:'Reels' },
  { k:'posts',     ar:'منشورات',   en:'Posts' },
  { k:'carousels', ar:'كاروسيل',   en:'Carousels' },
  { k:'shoots',    ar:'تصوير',     en:'Shoots' },
  { k:'campaigns', ar:'حملات',     en:'Campaigns' },
  { k:'reports',   ar:'تقارير',    en:'Reports' }
];
function serviceLabel(key) {
  const s = SERVICE_PRESETS.find(x => x.k === key);
  return s ? T(s.ar, s.en) : key;
}
const PRICING_MODELS = [
  { k:'retainer',  ar:'شامل',       en:'Retainer' },
  { k:'per_unit',  ar:'لكل وحدة',   en:'Per unit' },
  { k:'per_shoot', ar:'لكل تصوير',  en:'Per shoot' }
];
function pricingLabel(key) {
  const p = PRICING_MODELS.find(x => x.k === key);
  return p ? T(p.ar, p.en) : key;
}
const QUOTA_UNITS = [
  { k:'reel',     ar:'ريل',      en:'Reel' },
  { k:'post',     ar:'بوست',     en:'Post' },
  { k:'carousel', ar:'كاروسيل',  en:'Carousel' },
  { k:'shoot',    ar:'تصوير',    en:'Shoot' },
  { k:'campaign', ar:'حملة',     en:'Campaign' },
  { k:'report',   ar:'تقرير',    en:'Report' }
];
function unitLabel(key) {
  const u = QUOTA_UNITS.find(x => x.k === key);
  return u ? T(u.ar, u.en) : key;
}
const MILESTONES = [
  { k:'announcement', ar:'إعلان', en:'Announcement' },
  { k:'launch',       ar:'إطلاق', en:'Launch' }
];
function milestoneLabel(key) {
  const m = MILESTONES.find(x => x.k === key);
  return m ? T(m.ar, m.en) : key;
}
const RULE_DEFS = [
  { code:'publish_gap_days',    value:4,    unit:'days',  min:1,  max:30,   step:1,  ar:'الفجوة بين منشورين',   en:'Gap between posts' },
  { code:'shoot_notice_hours',  value:48,   unit:'hours', min:12, max:168,  step:12, ar:'إشعار التصوير',        en:'Shoot notice' },
  { code:'review_window_hours', value:72,   unit:'hours', min:72, max:72,   step:1,  fixed:true, ar:'نافذة المراجعة', en:'Review window' },
  { code:'penalty_rate_bp',     value:1000, unit:'bp',    min:100, max:5000, step:100, ar:'نسبة الجزاء',        en:'Penalty rate' },
  { code:'defect_limit',        value:3,    unit:'count', min:1,  max:20,   step:1,  ar:'حد الأعطال',          en:'Defect limit' },
  { code:'late_payment_days',   value:7,    unit:'days',  min:1,  max:60,   step:1,  ar:'سماح الدفع المتأخر',  en:'Late payment grace' }
];
function ruleDef(code) { return RULE_DEFS.find(r => r.code === code); }
function ruleLabel(code) {
  const d = ruleDef(code);
  return d ? T(d.ar, d.en) : code;
}
function ruleUnitLabel(unit) {
  if (unit === 'days') return T('يوم', 'days');
  if (unit === 'hours') return T('ساعة', 'hours');
  if (unit === 'bp') return T('من الفاتورة', 'of the invoice');
  return T('مرة', 'count');
}
function ruleDisplay(rule) {
  return rule.unit === 'bp' ? `${Math.round(rule.value / 100)}%` : String(rule.value);
}
function defaultRules() {
  return RULE_DEFS.map(d => ({ id:'rl_' + d.code, code:d.code, value:d.value, unit:d.unit, active:true }));
}
function engagementRules(eng) {
  const list = Array.isArray(eng.rules) ? eng.rules : [];
  return RULE_DEFS.map(def => {
    const hit = list.find(r => r && r.code === def.code);
    const value = def.fixed ? def.value
      : (hit && Number.isFinite(Number(hit.value)) && Number(hit.value) > 0 ? Number(hit.value) : def.value);
    return {
      id: (hit && hit.id) || 'rl_' + def.code,
      code: def.code,
      value,
      unit: def.unit,
      active: hit ? hit.active !== false : true
    };
  });
}
function engagementQuotas(eng) {
  const list = Array.isArray(eng.quotas) ? eng.quotas : [];
  return list
    .filter(q => q && QUOTA_UNITS.some(u => u.k === q.unit))
    .map(q => ({
      id: q.id || 'q_' + q.unit,
      unit: q.unit,
      min: Math.max(0, Math.round(Number(q.min) || 0)),
      max: Math.max(0, Math.round(Number(q.max) || 0))
    }));
}
function engagementServices(eng) {
  return (Array.isArray(eng.services) ? eng.services : []).filter(s => s && s.serviceKey);
}
function cloneEng(eng) {
  return JSON.parse(JSON.stringify(eng || {}));
}
function syncEngagement(eng, opts) {
  const next = cloneEng(eng);
  next.fee = Number(next.fee) || 0;
  next.used = Math.max(0, Math.round(Number(next.used) || 0));
  next.services = engagementServices(next);
  next.quotas = engagementQuotas(next);
  if (!opts || opts.quota !== false) {
    const reel = next.quotas.find(q => q.unit === 'reel');
    next.quota = reel ? reel.max : 0;
    next.reelsMin = reel ? reel.min : 0;
  }
  next.rules = engagementRules(next);
  next.periods = Array.isArray(next.periods) ? next.periods : [];
  next.currency = next.currency || 'USD';
  next.status = next.status || 'draft';
  return next;
}
function saveEngagement(c, eng, opts) {
  const clean = syncEngagement(eng, opts);
  Store.update('clients', c.id, { engagement: clean });
  return CLIENTS[c.id].engagement;
}
function autoContractCode(c, start) {
  const yy = String(start || DB.today).slice(2, 4);
  return `MZ-${String(c.id).replace(/\s+/g, '')}-${yy}`;
}

/* ---------------- contract: date math ---------------- */
const pad2 = n => String(n).padStart(2, '0');
function isoFrom(y, m, d) { return `${y}-${pad2(m)}-${pad2(d)}`; }
function isoParts(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return { y, m, d };
}
function monthStart(iso) {
  const p = isoParts(iso);
  return isoFrom(p.y, p.m, 1);
}
function monthDays(iso) {
  const p = isoParts(monthStart(iso));
  return new Date(Date.UTC(p.y, p.m, 0)).getUTCDate();
}
function addDaysIso(iso, n) {
  const p = isoParts(iso);
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + n));
  return isoFrom(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}
function addMonthsClamped(iso, n) {
  const p = isoParts(iso);
  const first = new Date(Date.UTC(p.y, p.m - 1 + n, 1));
  const y = first.getUTCFullYear();
  const m = first.getUTCMonth() + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return isoFrom(y, m, Math.min(p.d, last));
}
function daysBetween(a, b) {
  const pa = isoParts(a), pb = isoParts(b);
  const da = Date.UTC(pa.y, pa.m - 1, pa.d);
  const db = Date.UTC(pb.y, pb.m - 1, pb.d);
  return Math.round((db - da) / 86400000);
}
function contractEnd(start) {
  return addDaysIso(addMonthsClamped(start, 12), -1);
}
function periodRangeText(start, end) {
  return `${dateLong(start)} — ${dateLong(end)}`;
}
function buildPhases(ps, pe) {
  const total = daysBetween(ps, pe) + 1;
  const e1 = addDaysIso(ps, Math.ceil(total / 3) - 1);
  const e2 = addDaysIso(ps, Math.ceil((total * 2) / 3) - 1);
  const spans = [[ps, e1], [addDaysIso(e1, 1), e2], [addDaysIso(e2, 1), pe]];
  return spans.map((span, i) => ({
    id: `ph_${ps.replace(/-/g, '')}_${i + 1}`,
    ordinal: i + 1,
    start: span[0],
    end: span[1],
    status: 'planned',
    milestoneKey: i === 2 ? 'launch' : 'announcement',
    milestoneDue: span[1]
  }));
}
function buildPeriods(start) {
  const out = [];
  for (let k = 0; k < 6; k++) {
    const ps = addMonthsClamped(start, k * 2);
    const pe = addDaysIso(addMonthsClamped(start, (k + 1) * 2), -1);
    out.push({
      id: `per_${start.replace(/-/g, '')}_${k + 1}`,
      ordinal: k + 1,
      start: ps,
      end: pe,
      phases: buildPhases(ps, pe)
    });
  }
  return out;
}
function rebuildPeriods(prev, start) {
  const fresh = buildPeriods(start);
  fresh.forEach((p, pi) => {
    p.phases.forEach((ph, hi) => {
      const old = prev && prev[pi] && prev[pi].phases && prev[pi].phases[hi];
      if (!old) return;
      if (['planned', 'active', 'completed'].includes(old.status)) ph.status = old.status;
      if (old.milestoneKey) ph.milestoneKey = old.milestoneKey;
      if (old.milestoneDue && old.milestoneDue >= ph.start && old.milestoneDue <= ph.end) {
        ph.milestoneDue = old.milestoneDue;
      }
    });
  });
  return fresh;
}
function activationMissing(eng) {
  const out = [];
  if (!Array.isArray(eng.periods) || eng.periods.length < 6) out.push(T('ست فترات','six periods'));
  if (!engagementQuotas(eng).length) out.push(T('حصة واحدة','one quota'));
  const codes = new Set((Array.isArray(eng.rules) ? eng.rules : [])
    .filter(r => r && r.active !== false)
    .map(r => r.code));
  if (!RULE_DEFS.every(d => codes.has(d.code))) out.push(T('الشروط الستة','the six rules'));
  return out;
}
function typeLabel(key) {
  return key === 'project' ? T('مشروع', 'Project') : T('شهري', 'Retainer');
}
function adModeLabel(key) {
  return key === 'agency_advanced' ? T('سلفة الوكالة', 'Agency advance') : T('بطاقة العميل', 'Client card');
}
function phaseStatusLabel(key) {
  if (key === 'active') return T('نشط', 'Active');
  if (key === 'completed') return T('مكتمل', 'Completed');
  return T('مخطط', 'Planned');
}
function stepGlyph(sign) {
  const d = sign === '+' ? '<path d="M12 5v14M5 12h14"/>' : '<path d="M5 12h14"/>';
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
}
/* ---------------- contract sheet ---------------- */
function engFormErrors(errs) {
  const out = {};
  Object.keys(errs || {}).forEach(k => {
    const leaf = k.split('.').pop();
    if (['fee', 'currency', 'code', 'status'].includes(leaf)) out[leaf === 'status' ? 'fee' : leaf] = errs[k];
  });
  if (!Object.keys(out).length) out.fee = T('تعذّر الحفظ', 'Could not save');
  return out;
}

function openEngagementForm(c, clientSheet) {
  const eng = c.engagement || {};
  const isNew = !(eng.code && eng.start);
  const cur = eng.currency || c.currency || 'USD';
  const start = eng.start || monthStart(DB.today);
  const suggested = isNew ? autoContractCode(c, start) : (eng.code || '');
  const fields = [
    Form.seg({
      name: 'type',
      label: T('نوع العقد', 'Contract type'),
      value: eng.type || 'retainer',
      required: true,
      options: [
        { value:'retainer', label:T('شهري', 'Retainer') },
        { value:'project', label:T('مشروع', 'Project') }
      ]
    }),
    Form.date({
      name: 'start',
      label: T('شهر البداية', 'Start month'),
      value: start,
      required: true,
      hint: T('النهاية تُحسب: ١٢ شهرًا ناقص يوم.', 'The end is computed: 12 months minus a day.')
    }),
    Form.money({
      name: 'fee',
      label: T('القيمة الشهرية', 'Monthly fee'),
      value: Number(eng.fee) || 0,
      currency: cur
    }),
    Form.seg({
      name: 'adBudgetMode',
      label: T('ميزانية الإعلان', 'Ad budget'),
      value: eng.adBudgetMode || 'client_card',
      required: true,
      options: [
        { value:'client_card', label:T('بطاقة العميل', 'Client card') },
        { value:'agency_advanced', label:T('سلفة الوكالة', 'Agency advance') }
      ]
    }),
    Form.seg({
      name: 'currency',
      label: T('العملة', 'Currency'),
      value: cur,
      required: true,
      options: [
        { value:'USD', label:T('دولار', 'USD') },
        { value:'SYP', label:T('ليرة', 'SYP') },
        { value:'SYP_NEW', label:T('ليرة جديدة', 'New SYP') }
      ]
    }),
    Form.text({
      name: 'code',
      label: T('رمز العقد', 'Contract code'),
      value: suggested,
      hint: isNew
        ? T('يُولَّد تلقائيًا من العميل والسنة.', 'Generated from the client and the year.')
        : T('رمز مختصر يظهر على الفواتير.', 'A short code shown on invoices.'),
      dir: 'ltr',
      maxlength: 40,
      required: true
    }),
    Form.text({
      name: 'end_preview',
      label: T('ينتهي في', 'Ends on'),
      value: dateLong(contractEnd(start)),
      hint: T('يُحسب من البداية، ولا يُدخل يدويًا.', 'Computed from the start, never typed.'),
      required: true
    })
  ];

  Form.sheet({
    title: isNew ? T('عقد جديد', 'New contract') : T('تعديل العقد', 'Edit contract'),
    sub: L(c.name),
    fields,
    submitLabel: isNew ? T('أنشئ العقد', 'Create contract') : T('احفظ', 'Save'),
    onMount(layer) {
      const field = [...layer.querySelectorAll('.f-field')].find(f => f.dataset.name === 'end_preview');
      const endInput = field && field.querySelector('input');
      const codeInput = layer.querySelector('.f-field[data-name="code"] input');
      if (endInput) {
        endInput.readOnly = true;
        endInput.tabIndex = -1;
        endInput.setAttribute('aria-readonly', 'true');
        endInput.style.opacity = '.72';
      }
      if (codeInput && isNew) {
        codeInput.readOnly = true;
        codeInput.tabIndex = -1;
        codeInput.setAttribute('aria-readonly', 'true');
        codeInput.style.opacity = '.72';
      }
      layer.addEventListener('change', e => {
        if (!e.target.closest('.f-field[data-name="start"]')) return;
        const hidden = layer.querySelector('.f-field[data-name="start"] [data-f-val]');
        const v = hidden ? hidden.value : '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
        if (endInput) endInput.value = dateLong(contractEnd(v));
        if (codeInput && isNew) codeInput.value = autoContractCode(c, v);
      });
    },
    onSubmit(values, { close }) {
      const st = values.start;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(st || ''))) {
        return { start: T('اختر تاريخ البداية', 'Pick a start date') };
      }
      const end = contractEnd(st);
      const code = String(values.code || '').trim() || autoContractCode(c, st);
      try {
        if (isNew) {
          const next = Object.assign({}, eng, {
            status: 'draft',
            code,
            type: values.type,
            start: st,
            end,
            adBudgetMode: values.adBudgetMode,
            currency: values.currency,
            fee: Number(values.fee) || 0,
            services: [],
            quotas: [{ id:'q_reel', unit:'reel', min:8, max:31 }],
            rules: defaultRules(),
            periods: buildPeriods(st)
          });
          next.used = Number(eng.used) || 0;
          next.reelsPlanned = Number(eng.reelsPlanned) || 0;
          next.daysLeft = Number(eng.daysLeft) || 0;
          saveEngagement(c, next);
        } else {
          const next = Object.assign({}, eng, {
            code,
            type: values.type,
            start: st,
            end,
            adBudgetMode: values.adBudgetMode,
            currency: values.currency,
            fee: Number(values.fee) || 0
          });
          if (st !== eng.start) next.periods = rebuildPeriods(eng.periods, st);
          saveEngagement(c, next, { quota: false });
        }
        close();
        render();
        toast(isNew ? T('أُنشئ العقد كمسودة.', 'Contract created as a draft.') : T('حُفظ العقد.', 'Contract saved.'));
      } catch (err) {
        return err && err.errors ? engFormErrors(err.errors) : { fee: T('تعذّر الحفظ', 'Could not save') };
      }
    }
  });
}

/* ---------------- contract screen ---------------- */
function engSection(title, actions, body) {
  return `<section>
    <div class="row-between" style="gap:12px;flex-wrap:wrap;margin-block-end:10px">
      <h2 class="title" style="font-size:1.05rem">${esc(title)}</h2>
      <div class="row" style="gap:6px;flex-wrap:wrap">${actions || ''}</div>
    </div>
    ${body}
  </section>`;
}

function backIcon() {
  if (I18N.dir === 'rtl') return icon('arrow');
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H5"/><path d="m11 6-6 6 6 6"/></svg>`;
}

function phaseRow(period, phase) {
  const msLabel = phase.milestoneKey ? milestoneLabel(phase.milestoneKey) : T('محطة', 'Milestone');
  const states = ['planned', 'active', 'completed'];
  const btns = states.map(s =>
    `<button type="button" class="seg__b" data-act="phase-status" data-arg="${esc(period.id)}|${esc(phase.id)}" data-v="${s}"
      aria-pressed="${phase.status === s ? 'true' : 'false'}"
      style="min-height:44px;padding:0 10px;font-size:12px">${esc(phaseStatusLabel(s))}</button>`
  ).join('');
  const dateId = `ms-${period.ordinal}-${phase.ordinal}`;
  return `<div data-phase-row="${esc(period.id)}|${esc(phase.id)}"
    style="display:flex;flex-direction:column;gap:8px;padding-block:10px;border-block-start:1px solid var(--line)">
    <div class="row-between" style="gap:8px;flex-wrap:wrap">
      <b class="small" style="font-weight:600">${T('المرحلة', 'Phase')} ${phase.ordinal}</b>
      <span class="micro num">${dateShort(phase.start)} — ${dateShort(phase.end)}</span>
    </div>
    <div class="row" style="gap:10px;flex-wrap:wrap;justify-content:space-between">
      <span class="seg" role="group" aria-label="${esc(T('حالة المرحلة', 'Phase state'))} ${phase.ordinal}"
        style="padding:4px;background:var(--paper)">${btns}</span>
      <span class="row" style="gap:6px;flex-wrap:wrap">
        <label class="micro" for="${dateId}">${esc(msLabel)}</label>
        <input class="input num" id="${dateId}" type="date" dir="ltr"
          data-phase-date="${esc(period.id)}|${esc(phase.id)}"
          value="${esc(phase.milestoneDue || '')}"
          aria-label="${esc(msLabel)} — ${esc(T('المرحلة', 'Phase'))} ${phase.ordinal}"
          style="height:44px;width:150px;max-width:100%;padding-inline:8px;font-size:12.5px;border-radius:var(--r-s)">
      </span>
    </div>
  </div>`;
}

function periodBlock(period) {
  return `<div data-period="${period.ordinal}" style="flex:1 1 420px;min-width:0;border-radius:var(--r-l);background:var(--paper-2);padding:16px clamp(12px,2vw,18px)">
    <div class="row-between" style="gap:10px;flex-wrap:wrap">
      <span class="row" style="gap:8px">
        <span class="pill pill--sand num">${pad2(period.ordinal)}</span>
        <b class="small">${T('الفترة', 'Period')} ${period.ordinal}</b>
      </span>
      <span class="micro num">${dateShort(period.start)} — ${dateShort(period.end)}</span>
    </div>
    <div style="margin-block-start:6px">${(period.phases || []).map(ph => phaseRow(period, ph)).join('')}</div>
  </div>`;
}

VIEWS.engagement = function (route) {
  const wanted = (route && route.query && route.query.client) || STATE.clientId;
  const clients = Object.keys(CLIENTS).map(id => CLIENTS[id]).filter(x => x && x.status !== 'archived');
  const c = CLIENTS[wanted] || clients[0];
  if (!c) {
    return {
      html: `${pageHead({ title: T('العقد', 'Contract'), lead: T('لا عميل بعد، فلا عقد.', 'No client yet, so no contract.') })}
        <div class="empty"><div class="empty__t">${T('ابدأ بعميل.', 'Start with a client.')}</div><div class="empty__b">${T('العقد يُبنى داخل غرفة العميل.', 'The contract is built inside the client room.')}</div></div>`,
      next: { label: T('أنشئ أول عميل', 'Create the first client'), act: 'client-new' }
    };
  }
  STATE.clientId = c.id;
  const eng = c.engagement || {};

  if (!(eng.code && eng.start)) {
    return {
      html: `${pageHead({
        title: T('العقد', 'Contract'),
        lead: T(`${L(c.name)}. المدة والحصص والشروط تُكتب مرة واحدة، ثم تُقاس عليها السنة.`,
          `${L(c.name)}. Term, quota and rules are written once, then the year is measured against them.`),
        aside: headFigure('—', T('بلا عقد', 'No contract'))
      })}
      <div class="empty">
        <div class="empty__t">${T('لا عقد لهذا العميل بعد.', 'No contract for this client yet.')}</div>
        <div class="empty__b">${T('عقد واحد، سنة واحدة، ست فترات. الحصص والشروط تُضاف بعده.',
          'One contract, one year, six periods. Quota and rules follow.')}</div>
        <button type="button" class="btn btn--ghost" data-act="engagement-new">${T('أنشئ العقد', 'Create the contract')}</button>
      </div>`,
      next: { label: T('أنشئ العقد', 'Create the contract'), act: 'engagement-new' }
    };
  }

  const status = eng.status || 'draft';
  const rules = engagementRules(eng);
  const quotas = engagementQuotas(eng);
  const services = engagementServices(eng);
  const periods = Array.isArray(eng.periods) ? eng.periods : [];
  const start = eng.start;
  const end = eng.end || contractEnd(start);
  const cur = eng.currency || c.currency || 'USD';
  const missing = activationMissing(eng);

  const usedUnit = quotas.some(q => q.unit === 'post') ? 'post' : 'reel';
  const quotaCards = quotas.length ? quotas.map(q => {
    const used = q.unit === usedUnit ? (Number(eng.used) || 0) : 0;
    const pct = q.max ? clamp((used / q.max) * 100, 0, 100) : 0;
    const label = unitLabel(q.unit);
    return `<div class="metric" style="min-height:0;padding:14px 16px;gap:8px;flex:1 1 160px;min-width:0">
      <div class="row-between" style="align-items:baseline;gap:8px">
        <span class="stat__l">${esc(label)}</span>
        <span class="micro num" dir="ltr">${q.min}–${q.max}</span>
      </div>
      <span class="metric__v">${q.max}<span class="faint" style="font-size:.5em"> ${T('حد أقصى', 'max')}</span></span>
      <div class="bar" role="img" aria-label="${esc(T(`${label}: ${used} من ${q.max}`, `${label}: ${used} of ${q.max}`))}">
        <div class="bar__fill" style="width:${pct}%"></div>
      </div>
      <span class="micro">${q.unit === usedUnit
        ? T(`${used} مستهلك من ${q.max}`, `${used} of ${q.max} used`)
        : T('الاستهلاك لا يُتتبَّع لهذه الوحدة', 'consumption is not tracked for this unit')}</span>
    </div>`;
  }).join('')
    : `<p class="small muted" style="margin:0">${T('لا حصص بعد.', 'No quota yet.')}</p>`;

  const serviceRows = services.length ? services.map(s => `
    <button type="button" class="r r--link" data-act="service-open" data-arg="${esc(s.id)}"
      style="width:100%;background:none;border:0;text-align:start;font:inherit;color:inherit">
      <span class="r__main">
        <span class="r__title" style="font-size:.98rem">${esc(serviceLabel(s.serviceKey))}</span>
        <span class="r__meta">${esc(pricingLabel(s.pricingModel))} · ${s.inScope === false
          ? T('خارج النطاق', 'out of scope') : T('داخل النطاق', 'in scope')}${s.linePrice ? '' : ` · ${T('مشمول', 'included')}`}</span>
      </span>
      <span class="r__side">${s.linePrice ? `<span class="r__num">${money(s.linePrice)}</span>` : ''}</span>
    </button>`).join('')
    : `<p class="small muted" style="margin:0">${T('لا بنود في هذا العقد.', 'No line items in this contract.')}</p>`;

  const ruleRows = rules.map(r => {
    const d = ruleDef(r.code);
    const fixed = r.code === 'review_window_hours';
    const value = fixed ? 72 : r.value;
    return `<div class="r" data-rule-row="${r.code}" style="min-height:56px;padding:8px 12px">
      <span class="r__main">
        <span class="r__title" style="font-size:.95rem">${esc(ruleLabel(r.code))}</span>
        <span class="r__meta">${fixed
          ? T('ثابت في هذا الإصدار', 'fixed in this version')
          : esc(ruleUnitLabel(r.unit))}</span>
      </span>
      <span class="r__side">
        ${fixed
          ? `<span class="num strong">72</span><span class="micro">${T('ساعة', 'hours')}</span>`
          : `<span class="row" style="gap:0">
              <button type="button" class="f-step__b" data-act="rule-step" data-arg="${r.code}" data-v="-1"
                aria-label="${esc(T('إنقاص', 'Decrease'))} ${esc(ruleLabel(r.code))}"${value <= d.min ? ' disabled' : ''}>${stepGlyph('−')}</button>
              <span class="f-step__v num" data-rule-value aria-live="polite" style="min-width:54px">${esc(ruleDisplay(r))}</span>
              <button type="button" class="f-step__b" data-act="rule-step" data-arg="${r.code}" data-v="1"
                aria-label="${esc(T('زيادة', 'Increase'))} ${esc(ruleLabel(r.code))}"${value >= d.max ? ' disabled' : ''}>${stepGlyph('+')}</button>
            </span>`}
      </span>
    </div>`;
  }).join('');

  const transitions = [];
  if (status === 'active') {
    transitions.push(`<button type="button" class="btn btn--plain btn--sm" data-act="engagement-pause">${T('أوقف العقد', 'Pause contract')}</button>`);
    transitions.push(`<button type="button" class="btn btn--plain btn--sm f-text-danger" data-act="engagement-end">${T('أنهِ العقد', 'End contract')}</button>`);
  } else if (status === 'paused' || status === 'ended') {
    transitions.push(`<button type="button" class="btn btn--plain btn--sm" data-act="engagement-resume">${T('أعد التفعيل', 'Reactivate')}</button>`);
    if (status === 'paused') {
      transitions.push(`<button type="button" class="btn btn--plain btn--sm f-text-danger" data-act="engagement-end">${T('أنهِ العقد', 'End contract')}</button>`);
    }
  }

  return {
    html: `<div class="head">
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <a class="chip" href="#/clients/${c.id}" style="padding-inline:8px">${backIcon()} ${T('غرفة العميل','Client room')}</a>
        ${engPill(status)}
        <span class="micro num" dir="ltr">${esc(eng.code)}</span>
        <button type="button" class="btn btn--ghost btn--sm" data-act="engagement-edit">${icon('edit')} ${T('عدّل العقد', 'Edit contract')}</button>
      </div>
      <div class="head__row">
        <div class="stack-2" style="max-width:46ch">
          <h1 class="client__name">${esc(L(c.name))}</h1>
          <p class="lede">${esc(periodRangeText(start, end))} · ${T('التجديد', 'Renewal')} ${dateLong(end)}</p>
        </div>
        ${headFigure(money(eng.fee), T('القيمة الشهرية', 'monthly fee'))}
      </div>
      <div class="head__meta">
        <span>${T('النوع', 'Type')} ${esc(typeLabel(eng.type))}</span><span class="topbar__sep"></span>
        <span>${T('الإعلان', 'Ads')} ${esc(adModeLabel(eng.adBudgetMode))}</span><span class="topbar__sep"></span>
        <span class="num" dir="ltr">${esc(cur)}</span>
        ${missing.length ? `<span class="topbar__sep"></span><span style="color:var(--ink-soft)">${T('ينقص للتفعيل', 'missing to activate')}: ${esc(missing.join(' · '))}</span>` : ''}
      </div>
    </div>

    <div class="stack-6">
      ${engSection(T('الحصص', 'Quota'),
        `<button type="button" class="btn btn--ghost btn--sm" data-act="quota-open">${T('عدّل الحصص', 'Edit quota')}</button>`,
        `<div style="display:flex;flex-wrap:wrap;gap:10px">${quotaCards}</div>`)}

      ${engSection(T('بنود الخدمة', 'Line items'),
        `<button type="button" class="btn btn--ghost btn--sm" data-act="service-new">${icon('plus')} ${T('أضف بندًا', 'Add a line')}</button>`,
        `<div class="rows">${serviceRows}</div>`)}

      ${engSection(T('شروط العقد', 'Contract rules'), '',
        `<div class="rows" style="max-width:680px">${ruleRows}</div>`)}

      ${engSection(T('الفترات والمراحل', 'Periods & phases'), '',
        `<div style="display:flex;flex-wrap:wrap;gap:12px">${periods.map(periodBlock).join('')}</div>`)}

      ${QUALITY_ROLES.includes(STATE.role) ? engSection(T('الجودة', 'Quality'),
        `<span class="micro num">${defectsFor(c).length}</span>
         <button type="button" class="btn btn--ghost btn--sm" data-act="defect-new" data-arg="${esc(c.id)}">${icon('plus')} ${T('سجّل خللًا', 'Record a defect')}</button>`,
        defectsPanel(c)) : ''}

      <div class="row" style="gap:6px;flex-wrap:wrap;padding-block-start:6px">${transitions.join('')}</div>
    </div>`,
    next: status === 'draft'
      ? { label: T('فعّل العقد', 'Activate the contract'), act: 'engagement-activate' }
      : status === 'active'
        ? { label: T('افتح غرفة العميل', 'Open the client room'), to: '/clients/' + c.id }
        : { label: T('أعد تفعيل العقد', 'Reactivate the contract'), act: 'engagement-resume' }
  };
};

/* ---------------- contract actions ---------------- */
ACTIONS['engagement-new'] = () => {
  const c = CLIENTS[STATE.clientId];
  if (c) openEngagementForm(c);
};
ACTIONS['engagement-edit'] = () => {
  const c = CLIENTS[STATE.clientId];
  if (c) openEngagementForm(c);
};

function confirmActivation(c, eng, status) {
  const missing = activationMissing(eng);
  if (missing.length) {
    Form.confirm({
      title: T('العقد غير مكتمل', 'The contract is not complete'),
      body: T(`قبل التفعيل ينقص: ${missing.join(' · ')}. أضفها ثم عد.`,
        `Before activation: ${missing.join(' · ')}. Add them, then come back.`),
      confirmLabel: T('حسنًا', 'OK'),
      onConfirm() {}
    });
    return;
  }
  Form.confirm({
    title: status === 'draft' ? T('فعّل العقد؟', 'Activate this contract?') : T('أعد تفعيل العقد؟', 'Reactivate this contract?'),
    body: T('ست فترات وثلاث مراحل لكل فترة، وحصة، وستة شروط. التفعيل يفتح التسليم غرفة العميل.',
      'Six periods with three phases each, a quota, and six rules. Activation opens delivery and the client room.'),
    confirmLabel: T('فعّل', 'Activate'),
    onConfirm() {
      const next = cloneEng(c.engagement);
      next.status = 'active';
      saveEngagement(c, next, { quota: false });
      render();
      toast(T('العقد نشط. غرفة العميل مفتوحة.', 'Contract active. The client room is open.'));
    }
  });
}
ACTIONS['engagement-activate'] = () => {
  const c = CLIENTS[STATE.clientId];
  if (c) confirmActivation(c, c.engagement || {}, 'draft');
};
ACTIONS['engagement-resume'] = () => {
  const c = CLIENTS[STATE.clientId];
  if (c) confirmActivation(c, c.engagement || {}, 'resume');
};
ACTIONS['engagement-pause'] = () => {
  const c = CLIENTS[STATE.clientId];
  if (!c) return;
  Form.confirm({
    title: T('أوقف العقد؟', 'Pause this contract?'),
    body: T('التسليم يتوقف، ويبقى السجل والفترات. تستطيع إعادة التفعيل في أي وقت.',
      'Delivery pauses; the record and periods stay. You can reactivate at any time.'),
    confirmLabel: T('أوقف', 'Pause'),
    onConfirm() {
      const next = cloneEng(c.engagement);
      next.status = 'paused';
      saveEngagement(c, next, { quota: false });
      render();
      toast(T('أُوقف العقد.', 'Contract paused.'));
    }
  });
};
ACTIONS['engagement-end'] = () => {
  const c = CLIENTS[STATE.clientId];
  if (!c) return;
  Form.confirm({
    title: T('أنهِ العقد؟', 'End this contract?'),
    body: T('ينتهي العقد قبل نهايته المكتوبة. لا حذف للسجل، والفترات تبقى شاهدة.',
      'The contract ends before its written end. Nothing is deleted; the periods stay.'),
    confirmLabel: T('أنهِ', 'End'),
    danger: true,
    onConfirm() {
      const next = cloneEng(c.engagement);
      next.status = 'ended';
      saveEngagement(c, next, { quota: false });
      render();
      toast(T('انتهى العقد.', 'Contract ended.'));
    }
  });
};

ACTIONS['rule-step'] = el => {
  const c = CLIENTS[STATE.clientId];
  if (!c) return;
  const code = el.dataset.arg;
  const def = ruleDef(code);
  if (!def || def.fixed) return;
  const dir = Number(el.dataset.v) || 0;
  const eng = cloneEng(c.engagement);
  const rules = engagementRules(eng);
  const rule = rules.find(r => r.code === code);
  const next = clamp(rule.value + dir * def.step, def.min, def.max);
  if (next === rule.value) return;
  rule.value = next;
  eng.rules = rules;
  try {
    saveEngagement(c, eng, { quota: false });
  } catch (e) {
    toast(T('تعذّر الحفظ.', 'Could not save.'));
    return;
  }
  const row = el.closest('[data-rule-row]');
  if (row) {
    const out = row.querySelector('[data-rule-value]');
    if (out) out.textContent = ruleDisplay(rule);
    row.querySelectorAll('[data-act="rule-step"]').forEach(b => {
      b.disabled = Number(b.dataset.v) < 0 ? next <= def.min : next >= def.max;
    });
  }
};

function openServiceForm(c, service) {
  const isNew = !service;
  const eng = c.engagement || {};
  const fields = [
    Form.combo({
      name: 'serviceKey',
      label: T('الخدمة', 'Service'),
      value: service ? service.serviceKey : 'reels',
      searchable: false,
      required: true,
      options: SERVICE_PRESETS.map(s => ({ value:s.k, label:T(s.ar, s.en) }))
    }),
    Form.seg({
      name: 'pricingModel',
      label: T('التسعير', 'Pricing'),
      value: service ? service.pricingModel : 'retainer',
      required: true,
      options: PRICING_MODELS.map(p => ({ value:p.k, label:T(p.ar, p.en) }))
    }),
    Form.money({
      name: 'linePrice',
      label: T('سعر البند', 'Line price'),
      value: service ? (Number(service.linePrice) || 0) : 0,
      currency: eng.currency || c.currency || 'USD',
      hint: T('اختياري. اتركه صفرًا إذا كان شاملًا.', 'Optional. Leave zero when it is included.')
    }),
    Form.toggle({
      name: 'inScope',
      label: T('داخل النطاق', 'In scope'),
      value: service ? service.inScope !== false : true
    })
  ];

  Form.sheet({
    title: isNew ? T('بند خدمة جديد', 'New line item') : T('تعديل البند', 'Edit line item'),
    sub: L(c.name),
    fields,
    submitLabel: isNew ? T('أضف البند', 'Add line') : T('احفظ', 'Save'),
    onSubmit(values, { close }) {
      const engNow = cloneEng(c.engagement);
      const list = engagementServices(engNow).slice();
      const row = {
        id: isNew ? 'sv_' + Date.now().toString(36) : service.id,
        serviceKey: values.serviceKey,
        pricingModel: values.pricingModel,
        linePrice: Number(values.linePrice) || 0,
        inScope: !!values.inScope
      };
      if (isNew) list.push(row);
      else {
        const at = list.findIndex(s => s.id === service.id);
        if (at > -1) list[at] = row; else list.push(row);
      }
      engNow.services = list;
      try {
        saveEngagement(c, engNow, { quota: false });
      } catch (err) {
        return { serviceKey: T('تعذّر الحفظ', 'Could not save') };
      }
      close();
      render();
      toast(isNew ? T('أُضيف البند.', 'Line item added.') : T('حُفظ البند.', 'Line item saved.'));
    },
    onMount(layer, close) {
      if (isNew) return;
      const form = layer.querySelector('.f-form');
      if (!form) return;
      const before = engagementServices(c.engagement);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn--sm f-text-danger';
      del.style.alignSelf = 'flex-start';
      del.textContent = T('حذف البند', 'Delete line item');
      del.addEventListener('click', () => {
        close();
        setTimeout(() => Form.confirm({
          title: T('حذف البند؟', 'Delete this line item?'),
          body: T(`سيُحذف «${serviceLabel(service.serviceKey)}» من العقد. يمكن التراجع فورًا.`,
            `“${serviceLabel(service.serviceKey)}” leaves the contract. You can undo right away.`),
          confirmLabel: T('احذف', 'Delete'),
          danger: true,
          onConfirm() {
            const engNow = cloneEng(c.engagement);
            engNow.services = engagementServices(engNow).filter(s => s.id !== service.id);
            saveEngagement(c, engNow, { quota: false });
            render();
            Form.undo(T('حُذف البند.', 'Line item deleted.'), () => {
              const back = cloneEng(c.engagement);
              back.services = before;
              saveEngagement(c, back, { quota: false });
              render();
            });
          }
        }), 190);
      });
      form.appendChild(del);
    }
  });
}
ACTIONS['service-new'] = () => {
  const c = CLIENTS[STATE.clientId];
  if (c) openServiceForm(c, null);
};
ACTIONS['service-open'] = el => {
  const c = CLIENTS[STATE.clientId];
  if (!c) return;
  const s = engagementServices(c.engagement).find(x => x.id === el.dataset.arg);
  if (s) openServiceForm(c, s);
};

/* ---------------- quota sheet ---------------- */
function openQuotaSheet(c) {
  let rows = engagementQuotas(c.engagement).map(q => Object.assign({}, q));
  openSheet({
    title: T('حصص العقد', 'Contract quota'),
    sub: L(c.name),
    body: `<div class="stack-5">
      <p class="small muted" style="margin:0">${T('الوحدة ثابتة في كل صف. المستهلك يُحسب ولا يُعدَّل، والحد الأدنى لا يتجاوز الأقصى.',
        'The unit is fixed per row. Consumption is computed, never typed, and the minimum never passes the maximum.')}</p>
      <div class="stack-2" data-qrows></div>
      <div class="stack-2" data-qaddrow></div>
      <p class="small" data-qerr role="alert" style="color:var(--red);margin:0;display:none"></p>
    </div>`,
    foot: `<button type="button" class="btn" data-quota-close>${T('تم', 'Done')}</button>`,
    onMount(layer, close) {
      const rowsHost = layer.querySelector('[data-qrows]');
      const addHost = layer.querySelector('[data-qaddrow]');
      const errEl = layer.querySelector('[data-qerr]');
      let keepFocus = '';

      function fail(msg) {
        errEl.textContent = msg;
        errEl.style.display = 'block';
      }
      function ok() {
        errEl.textContent = '';
        errEl.style.display = 'none';
      }
      function persist() {
        const eng = cloneEng(c.engagement);
        eng.quotas = rows.map(r => ({ id:r.id, unit:r.unit, min:r.min, max:r.max }));
        saveEngagement(c, eng);
      }
      function paint() {
        rowsHost.innerHTML = rows.length ? rows.map(r => {
          const label = unitLabel(r.unit);
          const stepper = (axis, value, min, max) => `
            <span class="row" style="gap:2px">
              <button type="button" class="f-step__b" data-qstep="${r.unit}|${axis}|-1"
                aria-label="${esc(T('إنقاص', 'Decrease'))} ${esc(label)} ${axis === 'min' ? T('الأدنى', 'min') : T('الأقصى', 'max')}"${value <= min ? ' disabled' : ''}>${stepGlyph('−')}</button>
              <span class="f-step__v num" aria-live="polite" style="min-width:34px">${value}</span>
              <button type="button" class="f-step__b" data-qstep="${r.unit}|${axis}|1"
                aria-label="${esc(T('زيادة', 'Increase'))} ${esc(label)} ${axis === 'min' ? T('الأدنى', 'min') : T('الأقصى', 'max')}"${value >= max ? ' disabled' : ''}>${stepGlyph('+')}</button>
            </span>`;
          return `<div class="stack-2" data-qrow="${r.unit}" style="padding:12px 0;border-block-start:1px solid var(--line)">
            <div class="row-between" style="gap:8px;flex-wrap:wrap">
              <b class="small">${esc(label)}</b>
              <button type="button" class="btn btn--plain btn--sm" data-qremove="${r.unit}"
                style="min-height:44px;color:var(--ink-soft)">${T('أزل', 'Remove')}</button>
            </div>
            <div class="row" style="gap:22px;flex-wrap:wrap;align-items:flex-end">
              <span class="stack-1" style="gap:2px"><span class="micro">${T('الأدنى', 'Min')}</span>${stepper('min', r.min, 0, 999)}</span>
              <span class="stack-1" style="gap:2px"><span class="micro">${T('الأقصى', 'Max')}</span>${stepper('max', r.max, 1, 999)}</span>
            </div>
          </div>`;
        }).join('') : `<p class="small muted" style="margin:0">${T('لا حصص بعد. أضف وحدة.', 'No quota yet. Add a unit.')}</p>`;

        const missing = QUOTA_UNITS.filter(u => !rows.some(r => r.unit === u.k));
        addHost.innerHTML = missing.length
          ? `<span class="micro">${T('أضف وحدة', 'Add a unit')}</span>
            <div class="row" style="gap:6px;flex-wrap:wrap">${missing.map(u =>
              `<button type="button" class="btn btn--ghost btn--sm" data-qadd="${u.k}">${icon('plus')} ${esc(T(u.ar, u.en))}</button>`
            ).join('')}</div>`
          : `<span class="micro">${T('الوحدات الست كلها في العقد.', 'All six units are in the contract.')}</span>`;

        if (keepFocus) {
          const again = layer.querySelector(`[data-qstep="${keepFocus}"]`);
          if (again && !again.disabled) again.focus({ preventScroll: true });
          keepFocus = '';
        }
      }

      layer.addEventListener('click', e => {
        const step = e.target.closest('[data-qstep]');
        if (step) {
          const [unit, axis, dir] = step.dataset.qstep.split('|');
          const row = rows.find(r => r.unit === unit);
          if (!row) return;
          const d = Number(dir);
          const next = axis === 'min' ? row.min + d : row.max + d;
          if (axis === 'min' && next > row.max) {
            fail(T('الحد الأدنى لا يمكن أن يتجاوز الأقصى.', 'The minimum cannot pass the maximum.'));
            return;
          }
          if (axis === 'max' && next < row.min) {
            fail(T('الحد الأقصى لا يمكن أن ينزل تحت الأدنى.', 'The maximum cannot drop below the minimum.'));
            return;
          }
          if (axis === 'min' && next < 0) return;
          if (axis === 'max' && next < 1) return;
          row[axis] = next;
          ok();
          try {
            persist();
          } catch (err) {
            row[axis] = next - d;
            fail(T('تعذّر الحفظ.', 'Could not save.'));
            return;
          }
          keepFocus = `${unit}|${axis}|${dir}`;
          paint();
          return;
        }
        const add = e.target.closest('[data-qadd]');
        if (add) {
          const unit = add.dataset.qadd;
          if (rows.some(r => r.unit === unit)) return;
          rows.push({ id:'q_' + unit, unit, min:0, max:8 });
          ok();
          try { persist(); } catch (err) { rows = rows.filter(r => r.unit !== unit); fail(T('تعذّر الحفظ.', 'Could not save.')); return; }
          paint();
          return;
        }
        const rm = e.target.closest('[data-qremove]');
        if (rm) {
          const unit = rm.dataset.qremove;
          const backup = rows.slice();
          rows = rows.filter(r => r.unit !== unit);
          ok();
          try { persist(); } catch (err) { rows = backup; fail(T('تعذّر الحفظ.', 'Could not save.')); return; }
          paint();
        }
      });

      layer.querySelector('[data-quota-close]').addEventListener('click', () => {
        close();
        setTimeout(render, 200);
      });
      paint();
    }
  });
}
ACTIONS['quota-open'] = () => {
  const c = CLIENTS[STATE.clientId];
  if (c) openQuotaSheet(c);
};

/* ---------------- phases ---------------- */
ACTIONS['phase-status'] = el => {
  const c = CLIENTS[STATE.clientId];
  if (!c) return;
  const [pid, phid] = String(el.dataset.arg || '').split('|');
  const nextStatus = el.dataset.v;
  const eng = cloneEng(c.engagement);
  const period = (eng.periods || []).find(p => p.id === pid);
  const phase = period && (period.phases || []).find(p => p.id === phid);
  if (!period || !phase) return;
  if (nextStatus === 'active' && (period.phases || []).some(p => p.id !== phid && p.status === 'active')) {
    toast(T('مرحلة أخرى نشطة في هذه الفترة. أغلقها أولًا.', 'Another phase is active in this period. Close it first.'));
    return;
  }
  phase.status = nextStatus;
  try {
    saveEngagement(c, eng, { quota: false });
  } catch (e) {
    toast(T('تعذّر الحفظ.', 'Could not save.'));
    return;
  }
  const row = el.closest('[data-phase-row]');
  if (row) {
    row.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b === el ? 'true' : 'false'));
  }
};

function setPhaseMilestone(arg, value) {
  const c = CLIENTS[STATE.clientId];
  if (!c) return;
  const [pid, phid] = String(arg || '').split('|');
  const eng = cloneEng(c.engagement);
  const period = (eng.periods || []).find(p => p.id === pid);
  const phase = period && (period.phases || []).find(p => p.id === phid);
  if (!period || !phase) return;
  if (value !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return;
  if (value && (value < period.start || value > period.end)) {
    toast(T('تاريخ المحطة يجب أن يقع داخل الفترة.', 'The milestone date must sit inside the period.'));
    render();
    return;
  }
  phase.milestoneDue = value || '';
  try {
    saveEngagement(c, eng, { quota: false });
    toast(T('ثُبّت تاريخ المحطة.', 'Milestone date saved.'));
  } catch (e) {
    toast(T('تعذّر الحفظ.', 'Could not save.'));
  }
}
document.addEventListener('change', e => {
  const input = e.target.closest && e.target.closest('[data-phase-date]');
  if (input) setPhaseMilestone(input.dataset.phaseDate, input.value);
});

/* ---------------- client room plan: model helpers ---------------- */
const PLAN_FORMATS = [
  { k:'reel',     ar:'ريل',      en:'Reel' },
  { k:'post',     ar:'بوست',     en:'Post' },
  { k:'carousel', ar:'كاروسيل',  en:'Carousel' },
  { k:'story',    ar:'ستوري',    en:'Story' }
];
const PLAN_PILLARS = [
  { k:'education',          ar:'تعليم',   en:'Education' },
  { k:'offer',              ar:'عرض',     en:'Offer' },
  { k:'behind_the_scenes',  ar:'كواليس',  en:'Behind the scenes' },
  { k:'trust',              ar:'ثقة',     en:'Trust' },
  { k:'community',          ar:'مجتمع',   en:'Community' }
];
function pillarLabel(key) {
  const p = PLAN_PILLARS.find(x => x.k === key);
  return p ? T(p.ar, p.en) : key;
}
function planMonth() {
  return monthStart(DB.today);
}
function planFor(clientId, month) {
  return Store.list('plans').find(p =>
    p.clientId === clientId && p.type === 'monthly' && p.month === month && p.status !== 'archived'
  ) || null;
}

function openPlanItemForm(c, item) {
  const plan = planFor(c.id, planMonth());
  if (!plan) {
    toast(T('أنشئ خطة الشهر أولًا.', 'Create the month plan first.'));
    return;
  }
  const isNew = !item;
  const days = monthDays(plan.month);
  const defaultDate = `${plan.month.slice(0, 8)}${pad2(Math.min(DB.dayOfMonth || 1, days))}`;
  const fields = [
    Form.text({
      name: 'title',
      label: T('العنوان', 'Title'),
      value: item ? L(item.title) : '',
      required: true,
      maxlength: 160,
      autofocus: true
    }),
    Form.seg({
      name: 'format',
      label: T('الشكل', 'Format'),
      value: item ? (item.channel || 'reel') : 'reel',
      required: true,
      options: PLAN_FORMATS.map(f => ({ value:f.k, label:T(f.ar, f.en) }))
    }),
    Form.combo({
      name: 'pillar',
      label: T('الركيزة', 'Pillar'),
      value: item ? (item.pillar || 'education') : 'education',
      searchable: false,
      required: true,
      options: PLAN_PILLARS.map(p => ({ value:p.k, label:T(p.ar, p.en) }))
    }),
    Form.date({
      name: 'date',
      label: T('التاريخ', 'Date'),
      value: item ? item.date : defaultDate,
      required: true
    }),
    Form.text({
      name: 'goal',
      label: T('الهدف', 'Goal'),
      value: item ? (item.goal || '') : '',
      hint: T('اختياري. جملة واحدة تُقرأ في الإيجاز.', 'Optional. One line read in the brief.'),
      maxlength: 140
    })
  ];

  Form.sheet({
    title: isNew ? T('عنصر جديد', 'New item') : T('تعديل العنصر', 'Edit item'),
    sub: `${L(c.name)} · ${monthName(isoParts(plan.month).m - 1)}`,
    fields,
    submitLabel: isNew ? T('أضف العنصر', 'Add item') : T('احفظ', 'Save'),
    onSubmit(values, { close }) {
      const title = String(values.title || '').trim();
      const patch = {
        client: c.id,
        title: { ar: title, en: title },
        channel: values.format,
        pillar: values.pillar,
        date: values.date,
        goal: String(values.goal || '').trim(),
        status: item ? item.status : 'draft',
        version: item ? item.version : 1,
        assignee: item ? item.assignee : (c.owner || '')
      };
      try {
        if (isNew) {
          patch.planId = plan.id;
          patch.thumb = c.tag || (L(c.name) || '?').slice(0, 2);
          Store.create('items', patch);
        } else {
          Store.update('items', item.id, patch);
        }
        close();
        render();
        toast(isNew ? T('أُضيف العنصر إلى الخطة.', 'Item added to the plan.') : T('حُفظ العنصر.', 'Item saved.'));
      } catch (err) {
        return err && err.errors ? { title: err.errors['title.ar'] || err.errors.title || T('تعذّر الحفظ', 'Could not save') }
          : { title: T('تعذّر الحفظ', 'Could not save') };
      }
    },
    onMount(layer, close) {
      if (isNew) return;
      const form = layer.querySelector('.f-form');
      if (!form) return;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn--sm f-text-danger';
      del.style.alignSelf = 'flex-start';
      del.textContent = T('حذف العنصر', 'Delete item');
      del.addEventListener('click', () => {
        close();
        setTimeout(() => Form.confirm({
          title: T('حذف العنصر؟', 'Delete this item?'),
          body: T(`سيُحذف «${L(item.title)}» من الخطة. يمكن التراجع فورًا.`,
            `“${L(item.title)}” leaves the plan. You can undo right away.`),
          confirmLabel: T('احذف', 'Delete'),
          danger: true,
          onConfirm() {
            const undo = Store.remove('items', item.id);
            render();
            Form.undo(T('حُذف العنصر.', 'Item deleted.'), () => {
              if (typeof undo === 'function') undo();
              render();
            });
          }
        }), 190);
      });
      form.appendChild(del);
    }
  });
}

ACTIONS['plan-create'] = el => {
  const c = CLIENTS[el.dataset.arg] || CLIENTS[STATE.clientId];
  if (!c) return;
  const month = planMonth();
  if (planFor(c.id, month)) {
    STATE.planErr = { clientId: c.id, message: T('توجد خطة لهذا الشهر بالفعل.', 'A plan already exists for this month.') };
    render();
    return;
  }
  let rec;
  try {
    rec = Store.create('plans', {
      clientId: c.id,
      engagementId: c.id,
      month,
      type: 'monthly',
      version: 1,
      status: 'draft'
    });
  } catch (err) {
    STATE.planErr = { clientId: c.id, message: T('تعذّر إنشاء الخطة.', 'Could not create the plan.') };
    render();
    return;
  }
  /* adopt the month's unplanned items so the list does not vanish behind the new plan */
  ITEMS
    .filter(i => i.client === c.id && !i.planId && String(i.date).slice(0, 7) === month.slice(0, 7))
    .forEach(i => Store.update('items', i.id, { planId: rec.id }));
  STATE.planErr = null;
  render();
  toast(T('أُنشئت خطة الشهر.', 'Month plan created.'));
};
ACTIONS['plan-item-new'] = el => {
  const c = CLIENTS[STATE.clientId];
  if (c) openPlanItemForm(c, null);
};
ACTIONS['plan-item-open'] = el => {
  const c = CLIENTS[STATE.clientId];
  const item = Store.get('items', el.dataset.arg);
  if (!c || !item) return;
  const plan = planFor(c.id, planMonth());
  if (!plan && !item.planId) { go('/item/' + item.id); return; }
  openPlanItemForm(c, item);
};

/* ---------------- production ---------------- */
const PROD_STAGES = [
  { key:'todo', ar:'بالانتظار', en:'To do' },
  { key:'doing', ar:'قيد التنفيذ', en:'In progress' },
  { key:'blocked', ar:'متوقف', en:'Blocked' },
  { key:'delivered', ar:'مسلّم', en:'Delivered' },
  { key:'accepted', ar:'مقبول', en:'Accepted' }
];
const PROD_FILTER = { disc:'all', who:'' };
let prodMsg = '';

/* the queue speaks five states; older demo rows carry review/done */
function prodStageOf(t) {
  const s = String((t && t.status) || 'todo');
  if (s === 'review') return 'doing';
  if (s === 'done') return 'delivered';
  return PROD_STAGES.some(c => c.key === s) ? s : 'todo';
}
/* demo tasks predate the discipline column: read it from the work itself */
function prodDiscOf(t) {
  if (t && t.discipline) return t.discipline;
  const s = L(t && t.title) + ' ' + String((t && t.who) || '');
  if (/مونتاج|تصحيح|فيديو|رفع|ريل|edit|grade|video|upload|reel/i.test(s)) return 'edit';
  if (/كتاب|كابشن|copy|caption|write/i.test(s)) return 'copy';
  if (/جدول|نشر|schedule|publish/i.test(s)) return 'publish';
  if (/تصوير|موشن|shoot|motion/i.test(s)) return 'motion';
  if (/تصميم|كاروسيل|بوست|design|carousel|post/i.test(s)) return 'design';
  return 'design';
}
function prodDiscLabel(key) {
  const d = ITEM_DISCIPLINES.find(x => x.value === key);
  return d ? T(d.ar, d.en) : T('عام', 'General');
}
function prodDiscOptions() {
  return ITEM_DISCIPLINES.map(d => ({ value:d.value, label:T(d.ar, d.en) }));
}
function prodWhoOptions() {
  const out = [];
  const seen = {};
  const push = (v, meta) => {
    const s = String(v || '').trim();
    if (!s || seen[s]) return;
    seen[s] = 1;
    out.push({ value:s, label:s, meta:meta || '' });
  };
  itemWhoOptions().forEach(o => push(o.value, o.meta));
  Store.list('tasks').forEach(t => push(t.who));
  return out;
}
function prodClientOf(t) {
  const c = t && t.client ? CLIENTS[t.client] : null;
  return c ? L(c.name) : T('بلا عميل', 'No client');
}
function prodLead() { return ['team_lead', 'account_manager'].indexOf(STATE.role) > -1; }

/* the only transitions: buttons, never a free status field */
function prodVerbs(stage) {
  const out = [];
  if (stage === 'todo') out.push({ act:'task-doing', label:T('ابدأ', 'Start') });
  if (stage === 'doing') out.push({ act:'task-deliver', label:T('سلّم', 'Deliver') });
  if (stage === 'blocked') out.push({ act:'task-doing', label:T('أعدها للتنفيذ', 'Resume') });
  if (stage === 'delivered' && prodLead()) {
    out.push({ act:'task-doing', label:T('أعدها للتنفيذ', 'Resume') });
    out.push({ act:'task-accept', label:T('اقبل', 'Accept') });
  }
  return out.slice(0, 2);
}

/* ---------------- production · publisher ---------------- */
function prodDefaultPlatform() { return 'instagram'; }
function prodScheduledAt(variant, item) {
  const date = (variant && (variant.scheduledDate || variant.date)) || (item && item.date) || DB.today;
  const raw = String((variant && variant.scheduledTime) || '');
  const time = /^([01]?\d|2[0-3]):[0-5]\d$/.test(raw) ? (raw.length === 4 ? '0' + raw : raw) : '18:00';
  return date + 'T' + time + ':00';
}
function prodActiveRecord(itemId, platform, account, exceptId) {
  return Store.list('publishRecords').find(r => r && String(r.itemId) === String(itemId) &&
    String(r.platform || '') === String(platform || '') &&
    String(r.account || '') === String(account || '') &&
    ['scheduled', 'published'].indexOf(String(r.status)) > -1 &&
    String(r.id) !== String(exceptId || '')) || null;
}
function prodResolveVariant(arg) {
  const raw = String(arg || '');
  const cut = raw.indexOf(':');
  const itemId = cut < 0 ? raw : raw.slice(0, cut);
  const variantId = cut < 0 ? '' : raw.slice(cut + 1);
  const item = Store.get('items', itemId);
  if (!item) return null;
  const variant = (variantId && Store.get('variants', variantId)) || {
    id:'', itemId:item.id, platform:prodDefaultPlatform(), handle:'',
    scheduledDate:item.date || '', scheduledTime:''
  };
  return {
    item,
    variant,
    platform: variant.platform || prodDefaultPlatform(),
    account: String(variant.handle || '')
  };
}
function prodPubPill(status) {
  const map = {
    scheduled:{ label:T('مجدول', 'Scheduled'), tone:'amber' },
    published:{ label:T('منشور', 'Published'), tone:'green' },
    failed:{ label:T('فشل', 'Failed'), tone:'red' }
  };
  const m = map[String(status)] || { label:String(status || '—'), tone:'neutral' };
  return `<span class="pill pill--${m.tone}"><span class="dot"></span>${esc(m.label)}</span>`;
}
function prodStamp(v) {
  const s = String(v || '');
  if (!s) return '—';
  const t = s.length > 11 ? String(s).slice(11, 16) : '';
  return dateShort(s.slice(0, 10)) + (t ? ' · ' + t : '');
}
function prodPublish(item, platform, account, variantId, recordId) {
  if (!item) return { error:T('العنصر غير موجود.', 'Item not found.') };
  if (['approved', 'scheduled'].indexOf(String(item.status)) === -1) {
    return { error:T('النشر مرفوض — لا يخرج عنصر قبل اعتماد العميل.', 'Publish refused — nothing goes out before the client approves.') };
  }
  const rec = recordId ? Store.get('publishRecords', recordId) : prodActiveRecord(item.id, platform, account);
  if (rec && String(rec.status) === 'published') {
    return { error:T('النشر مرفوض — لهذه النسخة سجل منشور قائم.', 'Refused — this variant already has a published record.') };
  }
  const now = new Date().toISOString();
  const out = rec
    ? Store.update('publishRecords', rec.id, { status:'published', publishedAt:now })
    : Store.create('publishRecords', {
        itemId:item.id, variantId:String(variantId || ''), platform, account,
        scheduledAt:prodScheduledAt(null, item), status:'published', publishedAt:now
      });
  Store.update('items', item.id, { status:'published' });
  return { record:out };
}

function prodPublisherView() {
  const msg = prodMsg;
  prodMsg = '';
  const queue = ITEMS.filter(i => ['approved', 'scheduled'].indexOf(String(i.status)) > -1);
  const rows = [];
  queue.forEach(item => {
    const variants = Store.list('variants').filter(v => v && v.itemId === item.id);
    (variants.length ? variants : [null]).forEach(v => {
      const platform = (v && v.platform) || prodDefaultPlatform();
      const account = String((v && v.handle) || '');
      rows.push({
        item, platform, account,
        rec:prodActiveRecord(item.id, platform, account),
        key:item.id + ':' + (v ? v.id : '')
      });
    });
  });

  const rowHTML = row => `<div class="r">
      <span class="r__main">
        <span class="r__title">${esc(L(row.item.title))}</span>
        <span class="r__meta"><span>${esc(L(CLIENTS[row.item.client] ? CLIENTS[row.item.client].name : ''))}</span>
          <span>${esc(itemPlatformLabel(row.platform))}${row.account ? ` · <span dir="ltr" style="unicode-bidi:isolate">@${esc(row.account)}</span>` : ''}</span>
          ${row.rec ? prodPubPill(row.rec.status) : ''}
          <span class="micro">${esc(dateShort(row.item.date))}</span></span>
      </span>
      <span class="r__side" style="flex-wrap:wrap;justify-content:flex-end">
        <button type="button" class="btn btn--sm btn--plain" data-act="pub-schedule" data-arg="${esc(row.key)}">${T('جدوِل', 'Schedule')}</button>
        <button type="button" class="btn btn--sm btn--ghost" data-act="pub-now" data-arg="${esc(row.key)}">${T('انشر الآن', 'Publish now')}</button>
      </span>
    </div>`;

  const recs = Store.list('publishRecords').slice().reverse();
  const recRows = recs.map(r => {
    const item = Store.get('items', r.itemId);
    const when = String(r.status) === 'published' && r.publishedAt ? r.publishedAt : r.scheduledAt;
    const action = String(r.status) === 'failed'
      ? `<button type="button" class="btn btn--sm btn--ghost" data-act="pub-retry" data-arg="${esc(r.id)}">${T('أعد المحاولة', 'Retry')}</button>`
      : String(r.status) === 'scheduled'
        ? `<button type="button" class="btn btn--sm btn--ghost" data-act="pub-now-rec" data-arg="${esc(r.id)}">${T('انشر الآن', 'Publish now')}</button>`
        : '';
    return `<div class="r">
      <span class="r__main">
        <span class="r__title">${esc(item ? L(item.title) : String(r.itemId || ''))}</span>
        <span class="r__meta">${prodPubPill(r.status)}
          <span>${esc(itemPlatformLabel(r.platform))}${r.account ? ` · <span dir="ltr" style="unicode-bidi:isolate">@${esc(r.account)}</span>` : ''}</span>
          <span class="micro">${esc(prodStamp(when))}</span></span>
      </span>
      <span class="r__side">${action}</span>
    </div>`;
  }).join('');

  const empty = `<div class="empty">
      <div class="empty__t">${T('لا شيء معتمد اليوم.', 'Nothing approved today.')}</div>
      <div class="empty__b">${T('الناشر لا يرى المسودات؛ فقط ما اعتمده العميل.', 'The publisher never sees drafts; only what the client approved.')}</div>
    </div>`;

  return {
    html: `${pageHead({
      title: T('جاهز للنشر', 'Ready to publish'),
      lead: T('لا ترى مسودة قبل اعتمادها. هذا هو الجدار، لا تحذير.', 'You never see a draft before it is approved. That is the wall, not a warning.'),
      aside: headFigure(num2(rows.length), T('في الطابور', 'in the queue'))
    })}
    ${msg ? `<div style="margin-block-end:18px"><p class="f__err" role="alert">${icon('alert')}<span>${esc(msg)}</span></p></div>` : ''}
    ${rows.length ? `<div class="rows">${rows.map(rowHTML).join('')}</div>` : empty}
    ${recs.length ? `<section class="stack-3" style="margin-block-start:34px">
      <div class="row-between">
        <h2 class="title">${T('سجل النشر', 'Publish records')} <span class="micro">${esc(String(recs.length))}</span></h2>
      </div>
      <div class="rows">${recRows}</div>
    </section>` : ''}`,
    next: rows.length
      ? { label:T('انشر الأول', 'Publish the first'), act:'pub-now', arg:rows[0].key }
      : { label:T('افتح الاعتمادات', 'Open approvals'), to:'/approvals' }
  };
}

/* ---------------- production · the queue ---------------- */
VIEWS.production = function () {
  if (STATE.role === 'publisher') return prodPublisherView();

  const msg = prodMsg;
  prodMsg = '';
  const all = Store.list('tasks');
  const lead = prodLead();
  const shown = all.filter(t =>
    (PROD_FILTER.disc === 'all' || prodDiscOf(t) === PROD_FILTER.disc) &&
    (!PROD_FILTER.who || String(t.who || '') === PROD_FILTER.who));
  const byStage = k => shown.filter(t => prodStageOf(t) === k);
  const blocked = byStage('blocked');
  const delivered = byStage('delivered');
  const doing = byStage('doing');
  const todo = byStage('todo');
  const openCount = shown.filter(t => prodStageOf(t) !== 'accepted').length;

  const band = blocked.length ? blocked.map(t => `<div class="blocked-band">
      <span class="blocked-band__t">
        <b>${esc(L(t.title))}</b>
        <span>${esc(prodClientOf(t))} · ${esc(t.who || '—')}${t.blockedReason ? ' · ' + esc(t.blockedReason) : ''}</span>
      </span>
      <button type="button" class="btn btn--sm btn--ghost" data-act="task-open" data-arg="${esc(t.id)}">${T('افتحها', 'Open it')}</button>
    </div>`).join('') : '';

  const cardFor = t => {
    const stage = prodStageOf(t);
    const late = t.due && String(t.due) < DB.today && stage !== 'delivered' && stage !== 'accepted';
    return `<button type="button" class="tcard${stage === 'blocked' ? ' tcard--blocked' : ''}" style="align-items:stretch" data-act="task-open" data-arg="${esc(t.id)}">
      <span class="tcard__t">${esc(L(t.title))}</span>
      <span class="tcard__m">${esc(prodClientOf(t))} · ${esc(t.who || '—')}</span>
      <span class="tcard__m"><span class="pill pill--sand">${esc(prodDiscLabel(prodDiscOf(t)))}</span>${late
        ? `<span class="pill pill--red">${T('متأخر', 'late')}</span>`
        : `<span class="micro">${esc(t.due ? dateShort(t.due) : '—')}</span>`}</span>
    </button>`;
  };

  const cols = PROD_STAGES.map(col => {
    const list = byStage(col.key);
    return `<div class="col" style="flex:1 1 190px">
      <div class="col__h"><span>${esc(T(col.ar, col.en))}</span><span class="col__n">${list.length}</span></div>
      ${list.length ? list.map(cardFor).join('') : `<span class="micro">${T('لا شيء', 'Empty')}</span>`}
    </div>`;
  }).join('');

  const who = prodWhoOptions();
  const chips = [{ value:'all', label:T('الكل', 'All') }]
    .concat(ITEM_DISCIPLINES.map(d => ({ value:d.value, label:T(d.ar, d.en) })));

  let next;
  if (!shown.length) {
    next = all.length
      ? { label:T('أعد ضبط الفلتر', 'Reset the filter'), act:'prod-reset' }
      : { label:T('مهمة جديدة', 'New task'), act:'task-new' };
  } else if (blocked.length) {
    next = { label:T('حرّك المهمة المتوقفة', 'Unblock the stuck task'), act:'task-open', arg:blocked[0].id };
  } else if (lead && delivered.length) {
    next = { label:T('اقبل المسلّم', 'Accept what was delivered'), act:'task-open', arg:delivered[0].id };
  } else if (doing.length) {
    next = { label:T('افتح المهمة الجارية', 'Open the running task'), act:'task-open', arg:doing[0].id };
  } else if (todo.length) {
    next = { label:T('ابدأ التالي', 'Start the next one'), act:'task-open', arg:todo[0].id };
  } else {
    next = { label:T('مهمة جديدة', 'New task'), act:'task-new' };
  }

  return {
    html: `${pageHead({
      title: T('الإنتاج', 'Production'),
      lead: T('طابور واحد بخمس حالات. المتوقف يظهر أولًا، وكل انتقال زر لا حقل حر.', 'One queue, five states. The stuck work surfaces first and every move is a button.'),
      aside: `<div class="head__aside">
        ${shown.length ? `<button type="button" class="btn btn--sm btn--ghost" data-act="task-new">${T('مهمة جديدة', 'New task')}</button>` : ''}
        ${headFigure(num2(openCount), T('مفتوحة', 'open'))}
      </div>`
    })}
    ${msg ? `<div style="margin-block-end:16px"><p class="f__err" role="alert">${icon('alert')}<span>${esc(msg)}</span></p></div>` : ''}
    <div class="row row-wrap" style="gap:12px;margin-block-end:18px">
      <div class="f-chips" role="group" aria-label="${esc(T('التخصص', 'Discipline'))}">
        ${chips.map(c => `<button type="button" class="f-chip" data-act="prod-filter" data-arg="${esc(c.value)}" aria-pressed="${PROD_FILTER.disc === c.value}">${esc(c.label)}</button>`).join('')}
      </div>
      <label class="row" style="gap:8px;margin-inline-start:auto">
        <span class="micro">${T('المُكلَّف', 'Assignee')}</span>
        <select class="input" data-prod-who aria-label="${esc(T('فلتر المُكلَّف', 'Filter by assignee'))}"
          style="height:44px;width:auto;min-width:150px;max-width:100%;font-size:13.5px">
          <option value="">${T('الجميع', 'Everyone')}</option>
          ${who.map(o => `<option value="${esc(o.value)}"${PROD_FILTER.who === o.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
        </select>
      </label>
    </div>
    ${band}
    ${shown.length
      ? `<div style="display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start">${cols}</div>`
      : `<div class="empty">
          <div class="empty__t">${all.length ? T('لا مهام بهذا الفلتر.', 'Nothing matches this filter.') : T('لا مهام بعد.', 'No tasks yet.')}</div>
          <div class="empty__b">${all.length
            ? T('أعد الفلتر إلى «الكل» لترى الطابور كاملًا.', 'Reset the filter to “All” to see the whole queue.')
            : T('مهمة واحدة تكفي لتشغيل الطابور: عنوان، تخصص، مكلَّف، واستحقاق.', 'One task starts the queue: a title, a discipline, an assignee and a due date.')}</div>
        </div>`}`,
    next,
    mount(main) {
      const sel = main.querySelector('[data-prod-who]');
      if (!sel) return;
      sel.addEventListener('change', () => {
        PROD_FILTER.who = sel.value;
        render();
        const again = document.querySelector('[data-prod-who]');
        if (again) again.focus({ preventScroll:true });
      });
    }
  };
};

/* ---------------- actions ---------------- */
ACTIONS['prod-filter'] = el => {
  PROD_FILTER.disc = el.dataset.arg || 'all';
  prodMsg = '';
  render();
};
ACTIONS['prod-reset'] = () => {
  PROD_FILTER.disc = 'all';
  PROD_FILTER.who = '';
  prodMsg = '';
  render();
};

ACTIONS['task-open'] = el => {
  const t = Store.get('tasks', el.dataset.arg);
  if (!t) return;
  const stage = prodStageOf(t);
  const verbs = prodVerbs(stage);
  const body = `<div class="stack-4">
    <div class="kv">
      <div class="kv__row"><span class="kv__k">${T('الحالة', 'State')}</span><span class="kv__v">${statusPill(stage)}</span></div>
      <div class="kv__row"><span class="kv__k">${T('العميل', 'Client')}</span><span class="kv__v">${esc(prodClientOf(t))}</span></div>
      <div class="kv__row"><span class="kv__k">${T('المُكلَّف', 'Assignee')}</span><span class="kv__v">${esc(t.who || '—')}</span></div>
      <div class="kv__row"><span class="kv__k">${T('التخصص', 'Discipline')}</span><span class="kv__v">${esc(prodDiscLabel(prodDiscOf(t)))}</span></div>
      <div class="kv__row"><span class="kv__k">${T('الاستحقاق', 'Due')}</span><span class="kv__v num">${esc(t.due ? dateShort(t.due) : '—')}</span></div>
      ${stage === 'blocked' && t.blockedReason ? `<div class="kv__row"><span class="kv__k">${T('سبب الحجب', 'Blocked because')}</span><span class="kv__v">${esc(t.blockedReason)}</span></div>` : ''}
    </div>
    <button type="button" class="btn btn--sm btn--plain" style="align-self:flex-start" data-act="task-delete" data-arg="${esc(t.id)}">${icon('trash')}<span>${T('احذف المهمة', 'Delete the task')}</span></button>
  </div>`;
  const foot = `<button type="button" class="btn btn--plain" data-close>${T('إغلاق', 'Close')}</button>
    ${stage === 'todo' || stage === 'doing'
      ? `<button type="button" class="btn btn--ghost" data-act="task-block" data-arg="${esc(t.id)}">${T('احجب', 'Block')}</button>`
      : ''}
    ${verbs.map(v => `<button type="button" class="btn" data-act="${v.act}" data-arg="${esc(t.id)}">${esc(v.label)}</button>`).join('')}`;
  openSheet({ title: L(t.title), sub: `${prodDiscLabel(prodDiscOf(t))} · ${t.due ? dateShort(t.due) : '—'}`, body, foot });
};

function prodSetStage(id, status, patch, message) {
  const t = Store.get('tasks', id);
  if (!t) return;
  if (overlayCloser) overlayCloser();
  try {
    Store.update('tasks', id, Object.assign({ status }, patch || {}));
  } catch (err) {
    prodMsg = T('تعذّر تحديث المهمة.', 'Could not update the task.');
    render();
    return;
  }
  audit('update', 'production_task', id);
  render();
  toast(message);
}
ACTIONS['task-doing'] = el => {
  const t = Store.get('tasks', el.dataset.arg);
  if (!t) return;
  prodSetStage(t.id, 'doing', { blockedReason:'', late:false }, T('عادت المهمة إلى التنفيذ.', 'Task is moving again.'));
};
ACTIONS['task-deliver'] = el => {
  const t = Store.get('tasks', el.dataset.arg);
  if (!t) return;
  prodSetStage(t.id, 'delivered', { blockedReason:'', late:false }, T('سُلّمت المهمة.', 'Task delivered.'));
};
ACTIONS['task-accept'] = el => {
  if (!prodLead()) return;
  const t = Store.get('tasks', el.dataset.arg);
  if (!t || prodStageOf(t) !== 'delivered') return;
  prodSetStage(t.id, 'accepted', { acceptedAt:new Date().toISOString() }, T('قُبلت المهمة.', 'Task accepted.'));
};

ACTIONS['task-block'] = el => {
  const t = Store.get('tasks', el.dataset.arg);
  if (!t) return;
  if (overlayCloser) overlayCloser();
  setTimeout(() => Form.confirm({
    title: T('احجب المهمة', 'Block the task'),
    body: L(t.title),
    confirmLabel: T('احجب', 'Block'),
    danger: true,
    reason: {
      label: T('ما الذي يمنعها؟', 'What is blocking it?'), min: 6,
      placeholder: T('مثال: لم يصل ملف الشعار', 'e.g. the logo file has not arrived')
    },
    onConfirm(reason) {
      try {
        Store.update('tasks', t.id, { status:'blocked', blockedReason:String(reason || '').trim() });
      } catch (err) {
        prodMsg = T('تعذّر حجب المهمة.', 'Could not block the task.');
        render();
        return;
      }
      audit('update', 'production_task', t.id);
      render();
      setTimeout(() => toast(T('أُوقفت المهمة بسبب مسجَّل.', 'Task blocked, with a reason on record.')), 240);
    }
  }), 190);
};

ACTIONS['task-delete'] = el => {
  const t = Store.get('tasks', el.dataset.arg);
  if (!t) return;
  if (overlayCloser) overlayCloser();
  setTimeout(() => Form.confirm({
    title: T('احذف المهمة', 'Delete the task'),
    body: `${L(t.title)} — ${T('يمكن التراجع فورًا.', 'This can be undone right away.')}`,
    confirmLabel: T('احذف', 'Delete'),
    danger: true,
    onConfirm() {
      const undo = Store.remove('tasks', t.id);
      render();
      Form.undo(T('حُذفت المهمة.', 'Task deleted.'), () => {
        if (undo) undo();
        render();
      });
    }
  }), 190);
};

ACTIONS['task-new'] = () => {
  const c = CLIENTS[STATE.clientId] || null;
  const items = ITEMS.filter(i => (!c || i.client === c.id) && i.status !== 'archived');
  Form.sheet({
    title: T('مهمة جديدة', 'New task'),
    sub: c ? L(c.name) : T('طابور الوكالة', 'The agency queue'),
    fields: [
      Form.text({
        name:'title', label:T('العنوان', 'Title'), required:true, maxlength:120, autofocus:true,
        placeholder:T('ما المطلوب؟', 'What has to be done?')
      }),
      Form.seg({ name:'discipline', label:T('التخصص', 'Discipline'), value:'design', required:true, options:prodDiscOptions() }),
      Form.combo({
        name:'who', label:T('المُكلَّف', 'Assignee'), required:true,
        value:PROD_FILTER.who || '', options:prodWhoOptions(), allowCreate:true,
        placeholder:T('ابحث أو اكتب اسمًا', 'Search or type a name'),
        hint:T('اختر من القائمة أو أنشئ اسمًا', 'Pick from the list or create a name')
      }),
      Form.date({ name:'due', label:T('الاستحقاق', 'Due'), value:DB.today }),
      Form.combo({
        name:'itemId', label:T('العنصر', 'Item'), searchable:true, value:'',
        options:items.map(i => ({ value:i.id, label:L(i.title), meta:dateShort(i.date) })),
        hint:T('اختياري — يربط المهمة بعنصر', 'Optional — links the task to an item')
      })
    ],
    submitLabel: T('أنشئ المهمة', 'Create the task'),
    validate(values) {
      const errs = {};
      if (!String(values.who || '').trim()) errs.who = T('اختر مكلَّفًا', 'Choose an assignee');
      return errs;
    },
    onSubmit(values) {
      const item = values.itemId ? Store.get('items', values.itemId) : null;
      const title = String(values.title || '').trim();
      try {
        Store.create('tasks', {
          itemId: item ? item.id : '',
          client: item ? item.client : (c ? c.id : ''),
          title: { ar:title, en:title },
          discipline: values.discipline,
          who: values.who,
          due: values.due || '',
          status: 'todo',
          late: false,
          blockedReason: ''
        });
      } catch (err) {
        return { title: T('تعذّر إنشاء المهمة.', 'Could not create the task.') };
      }
      render();
      setTimeout(() => toast(T('أُضيفت المهمة إلى الطابور.', 'Task added to the queue.')), 240);
    }
  });
};

ACTIONS['pub-schedule'] = el => {
  const hit = prodResolveVariant(el.dataset.arg);
  if (!hit) return;
  prodMsg = '';
  if (['approved', 'scheduled'].indexOf(String(hit.item.status)) === -1) {
    prodMsg = T('الجدولة مرفوضة — لا يُجدول عنصر قبل اعتماد العميل.', 'Scheduling refused — nothing is scheduled before the client approves.');
    render();
    return;
  }
  if (prodActiveRecord(hit.item.id, hit.platform, hit.account)) {
    prodMsg = T('الجدولة مرفوضة — لهذه النسخة سجل نشط واحد فقط.', 'Scheduling refused — one active record per variant.');
    render();
    return;
  }
  try {
    const rec = Store.create('publishRecords', {
      itemId: hit.item.id,
      variantId: hit.variant.id || '',
      platform: hit.platform,
      account: hit.account,
      scheduledAt: prodScheduledAt(hit.variant, hit.item),
      status: 'scheduled'
    });
    audit('create', 'publish_record', rec.id);
    render();
    toast(T('جُدول النشر.', 'Publish scheduled.'));
  } catch (err) {
    prodMsg = T('تعذّرت الجدولة.', 'Could not schedule.');
    render();
  }
};

ACTIONS['pub-now'] = el => {
  const hit = prodResolveVariant(el.dataset.arg);
  if (!hit) return;
  prodMsg = '';
  const res = prodPublish(hit.item, hit.platform, hit.account, hit.variant.id || '', '');
  if (res.error) { prodMsg = res.error; render(); return; }
  audit('publish', 'content_item', hit.item.id);
  render();
  toast(T('نُشر. سُجّل في سجل النشر.', 'Published. Recorded in publish_record.'));
};

ACTIONS['pub-now-rec'] = el => {
  const rec = Store.get('publishRecords', el.dataset.arg);
  if (!rec) return;
  prodMsg = '';
  const res = prodPublish(Store.get('items', rec.itemId), rec.platform, rec.account, rec.variantId || '', rec.id);
  if (res.error) { prodMsg = res.error; render(); return; }
  audit('publish', 'content_item', rec.itemId);
  render();
  toast(T('نُشر. سُجّل في سجل النشر.', 'Published. Recorded in publish_record.'));
};

ACTIONS['pub-retry'] = el => {
  const rec = Store.get('publishRecords', el.dataset.arg);
  if (!rec) return;
  prodMsg = '';
  if (prodActiveRecord(rec.itemId, rec.platform, rec.account, rec.id)) {
    prodMsg = T('إعادة المحاولة مرفوضة — سجل نشط آخر لنفس النسخة.', 'Retry refused — another active record holds this variant.');
    render();
    return;
  }
  try {
    Store.update('publishRecords', rec.id, { status:'scheduled' });
  } catch (err) {
    prodMsg = T('تعذّرت إعادة المحاولة.', 'Could not retry.');
    render();
    return;
  }
  render();
  toast(T('أُعيدت المحاولة إلى الطابور.', 'Back in the queue.'));
};

/* ============================================================
   campaigns — client room · ad sets · daily metrics · ad budget
   ============================================================ */

const CAMPAIGN_OBJECTIVES = [
  { k:'awareness',    ar:'وعي',              en:'Awareness' },
  { k:'leads',        ar:'عملاء محتملون',    en:'Leads' },
  { k:'registration', ar:'تسجيل',            en:'Registration' },
  { k:'traffic',      ar:'زيارات',           en:'Traffic' }
];
const AD_AUDIENCES = [
  { k:'broad',     ar:'واسع',           en:'Broad' },
  { k:'interest',  ar:'اهتمام',         en:'Interest' },
  { k:'lookalike', ar:'مشابه',          en:'Lookalike' },
  { k:'retarget',  ar:'إعادة استهداف',  en:'Retarget' }
];
/* the default flight of a new campaign, in days */
const CAMPAIGN_WINDOW_DAYS = 30;

function plainLabel(v) { return typeof v === 'string' ? v : L(v); }
function campaignObjectiveLabel(key) {
  const o = CAMPAIGN_OBJECTIVES.find(x => x.k === key);
  return o ? T(o.ar, o.en) : String(key || '');
}
function audienceLabel(key) {
  const a = AD_AUDIENCES.find(x => x.k === key);
  return a ? T(a.ar, a.en) : String(key || '');
}
function clientCurrency(c) {
  return (c && c.currency) || (c && c.engagement && c.engagement.currency) || 'USD';
}
function campaignsOf(clientId) {
  return Store.list('campaigns').filter(x => x && x.clientId === clientId);
}
function campaignsFor(c) { return campaignsOf(c.id); }
function approvedItemsFor(c) {
  return Store.list('items').filter(i => i && i.client === c.id && i.status === 'approved');
}
function campaignSpent(campaignId) {
  return Store.list('adMetrics')
    .filter(m => m && m.campaignId === campaignId)
    .reduce((n, m) => n + (Number(m.spend) || 0), 0);
}
function campaignRange(cp) {
  const a = cp.start ? dateShort(cp.start) : '—';
  const b = cp.end ? dateShort(cp.end) : '—';
  return `${a} — ${b}`;
}
function campaignCreative(cp) {
  const item = cp.creativeItemId ? Store.get('items', cp.creativeItemId) : null;
  return item ? L(item.title) : '';
}
function adSetsFor(campaignId) {
  return Store.list('adSets').filter(s => s && s.campaignId === campaignId);
}
function metricsFor(campaignId) {
  return Store.list('adMetrics')
    .filter(m => m && m.campaignId === campaignId)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
function adSetLabel(campaignId, setId) {
  if (!setId) return T('على مستوى الحملة', 'Campaign level');
  const set = adSetsFor(campaignId).find(s => s.id === setId);
  return set ? audienceLabel(set.audience) : T('مجموعة غير موجودة', 'Missing ad set');
}
function adBudgetFor(clientId, month) {
  const key = String(month).slice(0, 7);
  return Store.list('adBudgets').find(b =>
    b && b.engagementId === clientId && String(b.month || '').slice(0, 7) === key
  ) || null;
}
function monthAdSpend(clientId, month) {
  const ids = new Set(campaignsOf(clientId).map(cp => cp.id));
  const key = String(month).slice(0, 7);
  return Store.list('adMetrics')
    .filter(m => m && ids.has(m.campaignId) && String(m.date || '').slice(0, 7) === key)
    .reduce((n, m) => n + (Number(m.spend) || 0), 0);
}

function campaignRow(cp) {
  const spent = campaignSpent(cp.id);
  return `<button type="button" class="r r--link" data-act="campaign-open" data-arg="${esc(cp.id)}"
    style="width:100%;background:none;border:0;text-align:start;font:inherit;color:inherit">
    <span class="r__main">
      <span class="r__title">${esc(plainLabel(cp.name))}</span>
      <span class="r__meta">
        <span>${esc(campaignObjectiveLabel(cp.objective))}</span>
        <span class="num">${esc(campaignRange(cp))}</span>
        <span>${T('صُرف', 'Spent')} <b class="num">${money(spent)}</b> · ${T('الميزانية', 'Budget')} <b class="num">${money(Number(cp.budget) || 0)}</b></span>
      </span>
    </span>
    <span class="r__side">${statusPill(cp.status)}<span class="r__arrow">${icon('arrow')}</span></span>
  </button>`;
}

function campaignsPanel(c) {
  const all = campaignsFor(c);
  const shown = all.slice(0, 4);
  const rest = all.length - shown.length;
  const month = planMonth();
  const budget = adBudgetFor(c.id, month);
  const allocated = budget ? Number(budget.allocated) || 0 : 0;
  const spent = monthAdSpend(c.id, month);
  const owner = STATE.role === 'owner';

  return `<section class="stack-3">
    <div class="row-between" style="gap:12px;flex-wrap:wrap">
      <span class="row" style="gap:8px;flex-wrap:wrap">
        <h2 class="title" style="font-size:1rem">${T('الحملات', 'Campaigns')}</h2>
        <span class="micro num">${all.length}</span>
        ${rest > 0 ? `<button type="button" class="btn btn--plain btn--sm" data-act="campaign-list" data-arg="${esc(c.id)}">${T('كل الحملات', 'All campaigns')}</button>` : ''}
      </span>
      <button type="button" class="btn btn--ghost btn--sm" data-act="campaign-new" data-arg="${esc(c.id)}">${icon('plus')} ${T('حملة جديدة', 'New campaign')}</button>
    </div>
    <div class="row-between" style="gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:var(--r-s);background:var(--paper-2)">
      <span class="row" style="gap:14px;flex-wrap:wrap;min-width:0">
        <span class="micro">${T('ميزانية الإعلان', 'Ad budget')} · ${monthYear(month)}</span>
        <span class="small">${T('المخصص', 'Allocated')} <b class="num">${money(allocated)}</b></span>
        <span class="small">${T('المصروف', 'Spent')} <b class="num">${money(spent)}</b></span>
      </span>
      ${owner ? `<button type="button" class="btn btn--plain btn--sm" data-act="adbudget-set" data-arg="${esc(c.id)}">${T('عدّل المخصص', 'Set allocation')}</button>` : ''}
    </div>
    ${all.length
      ? `<div class="rows">${shown.map(campaignRow).join('')}</div>`
      : `<p class="micro" style="margin:0">${T('لا حملات لهذا العميل بعد.', 'No campaigns for this client yet.')}</p>`}
  </section>`;
}

function openCampaignForm(c) {
  const approved = approvedItemsFor(c);
  const cur = clientCurrency(c);
  const start = DB.today;
  const end = addDaysIso(start, CAMPAIGN_WINDOW_DAYS);

  Form.sheet({
    title: T('حملة جديدة', 'New campaign'),
    sub: L(c.name),
    fields: [
      Form.text({
        name:'name', label:T('اسم الحملة', 'Campaign name'), required:true,
        maxlength:120, autofocus:true,
        placeholder:T('مثال: حملة الشتاء', 'e.g. Winter campaign')
      }),
      Form.seg({
        name:'objective', label:T('الهدف', 'Objective'), value:'awareness', required:true,
        options: CAMPAIGN_OBJECTIVES.map(o => ({ value:o.k, label:T(o.ar, o.en) }))
      }),
      Form.date({ name:'start', label:T('البداية', 'Start'), value:start, required:true }),
      Form.date({
        name:'end', label:T('النهاية', 'End'), value:end, required:true,
        hint:T('النهاية بعد البداية دائمًا.', 'The end always follows the start.')
      }),
      Form.money({ name:'budget', label:T('الميزانية', 'Budget'), value:0, currency:cur }),
      Form.combo({
        name:'creative', label:T('المادة الإبداعية', 'Creative'), value:'', required:true,
        options: approved.map(i => ({ value:i.id, label:L(i.title), meta:dateShort(i.date) })),
        hint: approved.length
          ? T('من عناصر هذا العميل المعتمدة فقط.', 'Only this client’s approved items.')
          : T('لا مادة معتمدة لهذا العميل. اعتمد عنصرًا أولًا.', 'No approved creative for this client. Approve an item first.')
      })
    ],
    submitLabel: T('أنشئ الحملة', 'Create campaign'),
    validate(values) {
      const errs = {};
      const item = values.creative ? Store.get('items', values.creative) : null;
      if (!item || item.client !== c.id || item.status !== 'approved') {
        errs.creative = approved.length
          ? T('اختر مادة معتمدة', 'Choose an approved creative')
          : T('لا مادة معتمدة لهذا العميل. اعتمد عنصرًا أولًا.', 'No approved creative for this client. Approve an item first.');
      }
      if (values.start && values.end && values.end <= values.start) {
        errs.end = T('النهاية يجب أن تأتي بعد البداية', 'The end must come after the start');
      }
      return errs;
    },
    onSubmit(values, { close }) {
      try {
        Store.create('campaigns', {
          clientId: c.id,
          engagementId: c.id,
          name: String(values.name || '').trim(),
          objective: values.objective,
          start: values.start,
          end: values.end,
          budget: Number(values.budget) || 0,
          creativeItemId: values.creative,
          currency: cur,
          status: 'draft'
        });
      } catch (err) {
        return { name: T('تعذّر إنشاء الحملة', 'Could not create the campaign') };
      }
      close();
      render();
      toast(T('أُنشئت الحملة كمسودة.', 'Campaign created as a draft.'));
    }
  });
}

function campaignFacts(cp) {
  const creative = campaignCreative(cp);
  return `<div class="kv">
    <div class="kv__row"><span class="kv__k">${T('الحالة', 'Status')}</span><span class="kv__v">${statusPill(cp.status)}</span></div>
    <div class="kv__row"><span class="kv__k">${T('الهدف', 'Objective')}</span><span class="kv__v">${esc(campaignObjectiveLabel(cp.objective))}</span></div>
    <div class="kv__row"><span class="kv__k">${T('الفترة', 'Period')}</span><span class="kv__v num">${esc(campaignRange(cp))}</span></div>
    <div class="kv__row"><span class="kv__k">${T('الميزانية', 'Budget')}</span><span class="kv__v num">${money(Number(cp.budget) || 0)}</span></div>
    <div class="kv__row"><span class="kv__k">${T('المصروف', 'Spent')}</span><span class="kv__v num">${money(campaignSpent(cp.id))}</span></div>
    <div class="kv__row"><span class="kv__k">${T('المادة الإبداعية', 'Creative')}</span><span class="kv__v">${creative ? esc(creative) : `<span class="faint">${T('غير محددة', 'Not set')}</span>`}</span></div>
  </div>`;
}

function adSetBlock(cp) {
  const sets = adSetsFor(cp.id);
  const rows = sets.map(s => `<div class="r" style="min-height:56px;padding:10px 12px">
    <span class="r__main">
      <span class="r__title" style="font-size:.95rem">${esc(audienceLabel(s.audience))}</span>
      <span class="r__meta">
        <span>${T('يوميًا', 'Daily')} <b class="num">${money(Number(s.dailyBudget) || 0)}</b></span>
        ${s.externalId
          ? `<span class="micro" dir="ltr">${esc(s.externalId)}</span>`
          : `<span class="micro">${T('بلا معرّف خارجي', 'No external id')}</span>`}
      </span>
    </span>
  </div>`).join('');
  return `<div class="stack-2">
    <div class="row-between" style="gap:10px;flex-wrap:wrap">
      <h3 class="title" style="font-size:.95rem">${T('المجموعات الإعلانية', 'Ad sets')}</h3>
      <button type="button" class="btn btn--ghost btn--sm" data-act="adset-new" data-arg="${esc(cp.id)}">${icon('plus')} ${T('أضف مجموعة', 'Add ad set')}</button>
    </div>
    ${sets.length ? `<div class="rows">${rows}</div>` : `<p class="micro" style="margin:0">${T('لا مجموعات بعد.', 'No ad sets yet.')}</p>`}
  </div>`;
}

function metricBlock(cp) {
  const list = metricsFor(cp.id);
  const rows = list.map(m => `<div class="r" style="min-height:56px;padding:10px 12px">
    <span class="r__main">
      <span class="r__title" style="font-size:.95rem"><span class="num">${esc(dateShort(m.date))}</span></span>
      <span class="r__meta">
        <span>${T('الصرف', 'Spend')} <b class="num">${money(Number(m.spend) || 0)}</b></span>
        <span>${T('نتائج', 'Results')} <b class="num">${Number(m.results) || 0}</b></span>
        <span>${T('نقرات', 'Clicks')} <b class="num">${Number(m.clicks) || 0}</b></span>
        <span>${T('ظهور', 'Impressions')} <b class="num">${Number(m.impressions) || 0}</b></span>
        <span class="micro">${esc(adSetLabel(cp.id, m.adSetId))}</span>
      </span>
    </span>
  </div>`).join('');
  return `<div class="stack-2">
    <div class="row-between" style="gap:10px;flex-wrap:wrap">
      <h3 class="title" style="font-size:.95rem">${T('القياسات', 'Metrics')}</h3>
      <button type="button" class="btn btn--ghost btn--sm" data-act="metric-new" data-arg="${esc(cp.id)}">${icon('plus')} ${T('أضف قياسًا', 'Add metric')}</button>
    </div>
    ${list.length ? `<div class="rows">${rows}</div>` : `<p class="micro" style="margin:0">${T('لا قياسات بعد.', 'No metrics yet.')}</p>`}
  </div>`;
}

function openCampaignSheet(c, cp) {
  const active = cp.status === 'active';
  openSheet({
    title: plainLabel(cp.name),
    sub: `${campaignObjectiveLabel(cp.objective)} · ${campaignRange(cp)}`,
    body: `<div class="stack-5">
      ${campaignFacts(cp)}
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <button type="button" class="btn btn--plain btn--sm" data-act="campaign-toggle" data-arg="${esc(cp.id)}">${active ? T('أوقف', 'Pause') : T('فعّل', 'Activate')}</button>
        <button type="button" class="btn btn--plain btn--sm" data-act="campaign-budget" data-arg="${esc(cp.id)}">${T('عدّل الميزانية', 'Edit budget')}</button>
      </div>
      ${adSetBlock(cp)}
      ${metricBlock(cp)}
    </div>`,
    foot: `<button type="button" class="btn btn--plain" data-close>${T('إغلاق', 'Close')}</button>`
  });
}

function openCampaignList(c) {
  const all = campaignsFor(c);
  openSheet({
    title: T('حملات العميل', 'Client campaigns'),
    sub: L(c.name),
    body: `<div class="rows">${all.map(campaignRow).join('')}</div>`,
    foot: `<button type="button" class="btn btn--plain" data-close>${T('إغلاق', 'Close')}</button>`
  });
}

function reopenCampaignLater(campaignId, delay) {
  setTimeout(() => {
    const cp = Store.get('campaigns', campaignId);
    const c = cp && CLIENTS[cp.clientId];
    if (cp && c) openCampaignSheet(c, cp);
  }, delay == null ? 240 : delay);
}

function openAdSetForm(c, cp) {
  Form.sheet({
    title: T('مجموعة إعلانية', 'Ad set'),
    sub: plainLabel(cp.name),
    fields: [
      Form.seg({
        name:'audience', label:T('الجمهور', 'Audience'), value:'broad', required:true,
        options: AD_AUDIENCES.map(a => ({ value:a.k, label:T(a.ar, a.en) }))
      }),
      Form.money({ name:'dailyBudget', label:T('الميزانية اليومية', 'Daily budget'), value:0, currency:clientCurrency(c) }),
      Form.text({
        name:'externalId', label:T('المعرّف الخارجي', 'External id'), value:'', dir:'ltr', maxlength:60,
        hint:T('اختياري. لا اتصال بمنصة إعلانية في هذا الإصدار.', 'Optional. No ad platform is connected in this version.')
      })
    ],
    submitLabel: T('أضف المجموعة', 'Add ad set'),
    onSubmit(values, { close }) {
      try {
        Store.create('adSets', {
          campaignId: cp.id,
          audience: values.audience,
          dailyBudget: Number(values.dailyBudget) || 0,
          externalId: String(values.externalId || '').trim()
        });
      } catch (err) {
        return { audience: T('تعذّر الحفظ', 'Could not save') };
      }
      close();
      render();
      toast(T('أُضيفت المجموعة.', 'Ad set added.'));
      reopenCampaignLater(cp.id);
    }
  });
}

function openMetricForm(c, cp) {
  const sets = adSetsFor(cp.id);
  const countField = (name, label) => Form.text({
    name, label, value:'0', dir:'ltr', maxlength:9
  });
  Form.sheet({
    title: T('قياس يومي', 'Daily metric'),
    sub: plainLabel(cp.name),
    fields: [
      Form.date({ name:'date', label:T('التاريخ', 'Date'), value:DB.today, required:true }),
      Form.money({ name:'spend', label:T('الصرف', 'Spend'), value:0, currency:clientCurrency(c) }),
      countField('results', T('النتائج', 'Results')),
      countField('clicks', T('النقرات', 'Clicks')),
      countField('impressions', T('الظهور', 'Impressions')),
      Form.combo({
        name:'adSetId', label:T('المجموعة', 'Ad set'), value:'', searchable:false,
        options: [{ value:'', label:T('على مستوى الحملة', 'Campaign level') }].concat(
          sets.map(s => ({ value:s.id, label:audienceLabel(s.audience) }))
        )
      })
    ],
    submitLabel: T('أضف القياس', 'Add metric'),
    validate(values) {
      const errs = {};
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(values.date || ''))) {
        errs.date = T('اختر تاريخًا', 'Pick a date');
      } else {
        const day = values.date;
        const setId = values.adSetId || '';
        const dup = Store.list('adMetrics').some(m =>
          m && m.campaignId === cp.id && m.date === day && (m.adSetId || '') === setId);
        if (dup) {
          errs.date = T('يوجد قياس لهذا اليوم وهذه المجموعة. عدّله بدل تكراره.', 'A metric already exists for that day and ad set. Edit it instead of repeating it.');
        }
      }
      ['results', 'clicks', 'impressions'].forEach(k => {
        const raw = String(values[k] == null ? '' : values[k]).replace(/,/g, '').trim();
        if (raw && !/^\d+$/.test(raw)) errs[k] = T('أرقام صحيحة فقط', 'Whole numbers only');
      });
      return errs;
    },
    onSubmit(values, { close }) {
      const numOf = k => {
        const raw = String(values[k] == null ? '' : values[k]).replace(/,/g, '').trim();
        return raw ? Math.max(0, Math.round(Number(raw) || 0)) : 0;
      };
      try {
        Store.create('adMetrics', {
          campaignId: cp.id,
          clientId: c.id,
          adSetId: values.adSetId || '',
          date: values.date,
          spend: Number(values.spend) || 0,
          results: numOf('results'),
          clicks: numOf('clicks'),
          impressions: numOf('impressions')
        });
      } catch (err) {
        return { date: T('تعذّر الحفظ', 'Could not save') };
      }
      close();
      render();
      toast(T('أُضيف القياس.', 'Metric added.'));
      reopenCampaignLater(cp.id);
    }
  });
}

function openCampaignBudget(c, cp) {
  Form.sheet({
    title: T('ميزانية الحملة', 'Campaign budget'),
    sub: plainLabel(cp.name),
    fields: [
      Form.money({
        name:'budget', label:T('الميزانية', 'Budget'),
        value:Number(cp.budget) || 0, currency:clientCurrency(c)
      })
    ],
    submitLabel: T('احفظ', 'Save'),
    onSubmit(values, { close }) {
      try {
        Store.update('campaigns', cp.id, { budget: Number(values.budget) || 0 });
      } catch (err) {
        return { budget: T('تعذّر الحفظ', 'Could not save') };
      }
      close();
      render();
      toast(T('حُدّثت ميزانية الحملة.', 'Campaign budget updated.'));
      reopenCampaignLater(cp.id);
    }
  });
}

function openAdBudgetSheet(c) {
  const month = planMonth();
  const current = adBudgetFor(c.id, month);
  const spent = monthAdSpend(c.id, month);
  Form.sheet({
    title: T('ميزانية الإعلان', 'Ad budget'),
    sub: `${L(c.name)} · ${monthYear(month)}`,
    fields: [
      Form.money({
        name:'allocated', label:T('المخصص الشهري', 'Monthly allocation'),
        value: current ? Number(current.allocated) || 0 : 0,
        currency: clientCurrency(c),
        hint: T(`المصروف حتى الآن ${money(spent)}.`, `${money(spent)} spent so far.`)
      })
    ],
    submitLabel: T('احفظ المخصص', 'Save allocation'),
    onSubmit(values, { close }) {
      const allocated = Number(values.allocated) || 0;
      try {
        if (current) Store.update('adBudgets', current.id, { allocated });
        else Store.create('adBudgets', {
          engagementId: c.id, month, allocated, currency:clientCurrency(c)
        });
      } catch (err) {
        return { allocated: T('تعذّر الحفظ', 'Could not save') };
      }
      close();
      render();
      toast(T('حُفظ مخصص الشهر.', 'Month allocation saved.'));
    }
  });
}

ACTIONS['campaign-new'] = el => {
  const c = CLIENTS[el.dataset.arg] || CLIENTS[STATE.clientId];
  if (c) openCampaignForm(c);
};
ACTIONS['campaign-list'] = el => {
  const c = CLIENTS[el.dataset.arg] || CLIENTS[STATE.clientId];
  if (c) openCampaignList(c);
};
ACTIONS['campaign-open'] = el => {
  const cp = Store.get('campaigns', el.dataset.arg);
  const c = cp && CLIENTS[cp.clientId];
  if (!cp || !c) return;
  if (overlayCloser) { overlayCloser(); setTimeout(() => openCampaignSheet(c, cp), 200); return; }
  openCampaignSheet(c, cp);
};
ACTIONS['campaign-toggle'] = el => {
  const cp = Store.get('campaigns', el.dataset.arg);
  if (!cp) return;
  const next = cp.status === 'active' ? 'paused' : 'active';
  try {
    Store.update('campaigns', cp.id, { status: next });
  } catch (err) {
    toast(T('تعذّر تغيير الحالة.', 'Could not change the status.'));
    return;
  }
  if (overlayCloser) overlayCloser();
  render();
  toast(next === 'active' ? T('الحملة نشطة.', 'Campaign is active.') : T('أُوقفت الحملة.', 'Campaign paused.'));
  reopenCampaignLater(cp.id, 220);
};
ACTIONS['campaign-budget'] = el => {
  const cp = Store.get('campaigns', el.dataset.arg);
  const c = cp && CLIENTS[cp.clientId];
  if (!cp || !c) return;
  if (overlayCloser) overlayCloser();
  setTimeout(() => openCampaignBudget(c, cp), 200);
};
ACTIONS['adset-new'] = el => {
  const cp = Store.get('campaigns', el.dataset.arg);
  const c = cp && CLIENTS[cp.clientId];
  if (!cp || !c) return;
  if (overlayCloser) overlayCloser();
  setTimeout(() => openAdSetForm(c, cp), 200);
};
ACTIONS['metric-new'] = el => {
  const cp = Store.get('campaigns', el.dataset.arg);
  const c = cp && CLIENTS[cp.clientId];
  if (!cp || !c) return;
  if (overlayCloser) overlayCloser();
  setTimeout(() => openMetricForm(c, cp), 200);
};
ACTIONS['adbudget-set'] = el => {
  const c = CLIENTS[el.dataset.arg] || CLIENTS[STATE.clientId];
  if (!c) return;
  if (STATE.role !== 'owner') {
    toast(T('تعديل مخصص الإعلان للمالك.', 'Only the owner sets the ad allocation.'));
    return;
  }
  openAdBudgetSheet(c);
};

/* ============================================================
   quality — defects and penalties on the contract screen
   ============================================================ */

const DEFECT_TYPES = [
  { k:'publish_gap',          ar:'فجوة في النشر',  en:'Publish gap' },
  { k:'missed_shoot',         ar:'تصوير فائت',     en:'Missed shoot' },
  { k:'late_report',          ar:'تقرير متأخر',    en:'Late report' },
  { k:'unauthorized_publish', ar:'نشر غير معتمد',  en:'Unauthorized publish' }
];
const DEFECT_STATUS = {
  open:     { ar:'مفتوح',       en:'Open',     tone:'amber' },
  accepted: { ar:'معتمد',       en:'Accepted', tone:'green' },
  disputed: { ar:'معترض عليه',  en:'Disputed', tone:'red' },
  voided:   { ar:'مبطل',        en:'Voided',   tone:'neutral' }
};
const QUALITY_ROLES = ['owner', 'account_manager'];

function defectTypeLabel(key) {
  if (key && typeof key === 'object') return L(key);
  const t = DEFECT_TYPES.find(x => x.k === key);
  return t ? T(t.ar, t.en) : String(key || '');
}
function defectEvidence(d) {
  if (!d) return '';
  return typeof d.evidence === 'string' ? d.evidence : L(d.evidence);
}
function defectDateOf(d) {
  return (d && (d.detectedAt || d.at)) || '';
}
function defectPill(key) {
  const s = DEFECT_STATUS[key] || DEFECT_STATUS.open;
  return `<span class="pill pill--${s.tone}"><span class="dot"></span>${esc(T(s.ar, s.en))}</span>`;
}
function defectPenalty(d) {
  if (!d) return 0;
  if (Number.isFinite(Number(d.penaltyAmount)) && Number(d.penaltyAmount) > 0) {
    return Number(d.penaltyAmount);
  }
  const row = Store.list('penalties').find(p => p && p.defectId === d.id);
  return row ? Number(row.amount) || 0 : 0;
}
function defectsFor(c) {
  return Store.list('defects')
    .filter(d => d && d.clientId === c.id)
    .sort((a, b) => String(defectDateOf(b)).localeCompare(String(defectDateOf(a))));
}

function defectRow(d) {
  const pen = defectPenalty(d);
  const day = defectDateOf(d);
  return `<button type="button" class="r r--link" data-act="defect-open" data-arg="${esc(d.id)}"
    style="width:100%;background:none;border:0;text-align:start;font:inherit;color:inherit">
    <span class="r__main">
      <span class="r__title">${esc(defectTypeLabel(d.type))}</span>
      <span class="r__meta">
        ${day ? `<span class="num">${esc(dateShort(day))}</span>` : ''}
        <span>${esc(defectEvidence(d))}</span>
        ${pen ? `<span>${T('جزاء', 'Penalty')} <b class="num">${money(pen)}</b></span>` : ''}
      </span>
    </span>
    <span class="r__side">${defectPill(d.status)}<span class="r__arrow">${icon('arrow')}</span></span>
  </button>`;
}

function defectsPanel(c) {
  const list = defectsFor(c);
  if (!list.length) {
    return `<p class="small muted" style="margin:0">${T('لا أعطال مسجلة على هذا العقد.', 'No defects recorded on this contract.')}</p>`;
  }
  return `<div class="rows">${list.map(defectRow).join('')}</div>`;
}

function openDefectForm(c) {
  const rules = engagementRules(c.engagement || {}).filter(r => r.active !== false);
  Form.sheet({
    title: T('تسجيل خلل', 'Record a defect'),
    sub: L(c.name),
    fields: [
      Form.seg({
        name:'type', label:T('النوع', 'Type'), value:'publish_gap', required:true,
        options: DEFECT_TYPES.map(t => ({ value:t.k, label:T(t.ar, t.en) }))
      }),
      Form.text({
        name:'evidence', label:T('الدليل', 'Evidence'), required:true,
        maxlength:160, autofocus:true,
        placeholder:T('سطر واحد: ما الذي حدث؟', 'One line: what happened?'),
        hint:T('الدليل مطلوب لكل خلل.', 'Evidence is required for every defect.')
      }),
      Form.combo({
        name:'ruleCode', label:T('شرط العقد', 'Contract rule'),
        value: rules[0] ? rules[0].code : '', searchable:false, required:true,
        options: rules.map(r => ({
          value:r.code,
          label:ruleLabel(r.code),
          meta:`${ruleDisplay(r)} ${ruleUnitLabel(r.unit)}`
        })),
        hint:T('الشروط السارية في هذا العقد فقط.', 'Only the rules active on this contract.')
      }),
      Form.date({ name:'detectedAt', label:T('تاريخ الرصد', 'Detected'), value:DB.today, required:true })
    ],
    submitLabel: T('سجّل الخلل', 'Record defect'),
    onSubmit(values, { close }) {
      try {
        Store.create('defects', {
          clientId: c.id,
          engagementId: c.id,
          type: values.type,
          evidence: String(values.evidence || '').trim(),
          ruleCode: values.ruleCode,
          detectedAt: values.detectedAt,
          status: 'open'
        });
      } catch (err) {
        return { evidence: T('تعذّر الحفظ', 'Could not save') };
      }
      close();
      render();
      toast(T('سُجّل الخلل.', 'Defect recorded.'));
    }
  });
}

function defectFacts(d) {
  const pen = defectPenalty(d);
  const rate = Number(d.penaltyRateBp) || 0;
  const day = defectDateOf(d);
  return `<div class="kv">
    <div class="kv__row"><span class="kv__k">${T('الحالة', 'Status')}</span><span class="kv__v">${defectPill(d.status)}</span></div>
    <div class="kv__row"><span class="kv__k">${T('النوع', 'Type')}</span><span class="kv__v">${esc(defectTypeLabel(d.type))}</span></div>
    <div class="kv__row"><span class="kv__k">${T('تاريخ الرصد', 'Detected')}</span><span class="kv__v num">${day ? esc(dateShort(day)) : '—'}</span></div>
    <div class="kv__row"><span class="kv__k">${T('شرط العقد', 'Contract rule')}</span><span class="kv__v">${d.ruleCode ? esc(ruleLabel(d.ruleCode)) : `<span class="faint">${T('غير محدد', 'Not set')}</span>`}</span></div>
    ${pen ? `<div class="kv__row"><span class="kv__k">${T('الجزاء', 'Penalty')}</span><span class="kv__v num">${money(pen)}${rate ? ` <span class="micro">${T(`${Math.round(rate / 100)}٪ من الفاتورة`, `${Math.round(rate / 100)}% of the invoice`)}</span>` : ''}</span></div>` : ''}
    ${d.reason ? `<div class="kv__row"><span class="kv__k">${T('السبب', 'Reason')}</span><span class="kv__v">${esc(d.reason)}</span></div>` : ''}
  </div>`;
}

function openDefectSheet(c, d) {
  const pen = defectPenalty(d);
  const canSettle = d.status !== 'voided';
  openSheet({
    title: defectTypeLabel(d.type),
    sub: defectEvidence(d),
    body: `<div class="stack-5">
      ${defectFacts(d)}
      <div class="row" style="gap:6px;flex-wrap:wrap">
        ${d.status !== 'accepted' ? `<button type="button" class="btn btn--plain btn--sm" data-act="defect-accept" data-arg="${esc(d.id)}">${T('اعتمد الخلل', 'Accept')}</button>` : ''}
        ${canSettle ? `<button type="button" class="btn btn--plain btn--sm" data-act="defect-dispute" data-arg="${esc(d.id)}">${T('اعترض', 'Dispute')}</button>` : ''}
        ${canSettle ? `<button type="button" class="btn btn--plain btn--sm f-text-danger" data-act="defect-void" data-arg="${esc(d.id)}">${T('أبطل', 'Void')}</button>` : ''}
        ${d.status === 'accepted' && !pen
          ? `<button type="button" class="btn btn--ghost btn--sm" data-act="penalty-new" data-arg="${esc(d.id)}">${icon('plus')} ${T('أضف جزاء', 'Add penalty')}</button>`
          : ''}
      </div>
    </div>`,
    foot: `<button type="button" class="btn btn--plain" data-close>${T('إغلاق', 'Close')}</button>`
  });
}

function reopenDefectLater(defectId, delay) {
  setTimeout(() => {
    const d = Store.get('defects', defectId);
    const c = d && CLIENTS[d.clientId];
    if (d && c) openDefectSheet(c, d);
  }, delay == null ? 240 : delay);
}

function openPenaltySheet(c, defect) {
  const invoices = Store.list('invoices')
    .filter(i => i && i.client === c.id && (Number(i.amount) || 0) - (Number(i.paid) || 0) > 0);
  const remaining = i => Math.max(0, (Number(i.amount) || 0) - (Number(i.paid) || 0));
  Form.sheet({
    title: T('جزاء على الخلل', 'Penalty on the defect'),
    sub: defectTypeLabel(defect.type),
    fields: [
      Form.combo({
        name:'invoiceId', label:T('الفاتورة', 'Invoice'),
        value: invoices[0] ? invoices[0].id : '', searchable:false, required:true,
        options: invoices.map(i => ({ value:i.id, label:i.number, meta:money(remaining(i)) })),
        hint: invoices.length
          ? T('الفواتير غير المسددة لهذا العميل.', 'The client’s unpaid invoices.')
          : T('لا فاتورة برصيد متبقٍ.', 'No invoice with a remaining balance.')
      }),
      Form.stepper({
        name:'rateBp', label:T('النسبة ٪', 'Rate %'),
        min:1, max:30, step:1, value:10,
        hint:T('عشرة بالمئة مُعبأة مبدئيًا. الجزاء يُسجَّل ولا يُضاف إلى الفاتورة.',
          'Ten percent is prefilled. The penalty is recorded, not added to the invoice.')
      })
    ],
    submitLabel: T('سجّل الجزاء', 'Record the penalty'),
    validate(values) {
      const inv = values.invoiceId ? Store.get('invoices', values.invoiceId) : null;
      if (!inv || inv.client !== c.id) {
        return { invoiceId: T('اختر فاتورة غير مسددة', 'Choose an unpaid invoice') };
      }
      if (defectPenalty(defect)) {
        return { invoiceId: T('لهذا الخلل جزاء مسجّل بالفعل', 'This defect already carries a penalty') };
      }
      return {};
    },
    onSubmit(values, { close }) {
      const inv = Store.get('invoices', values.invoiceId);
      const percent = Math.round(Number(values.rateBp) || 0);
      const rateBp = percent * 100;
      const amount = Math.round(((Number(inv.amount) || 0) * rateBp) / 10000);
      try {
        const pen = Store.create('penalties', {
          defectId: defect.id,
          invoiceId: inv.id,
          rateBp,
          amount
        });
        Store.update('defects', defect.id, {
          penaltyId: pen.id,
          penaltyAmount: amount,
          penaltyRateBp: rateBp
        });
      } catch (err) {
        return { invoiceId: T('تعذّر حفظ الجزاء', 'Could not save the penalty') };
      }
      close();
      render();
      toast(T('سُجّل الجزاء على الخلل.', 'Penalty recorded on the defect.'));
      reopenDefectLater(defect.id);
    }
  });
}

ACTIONS['defect-new'] = el => {
  const c = CLIENTS[el.dataset.arg] || CLIENTS[STATE.clientId];
  if (c) openDefectForm(c);
};
ACTIONS['defect-open'] = el => {
  const d = Store.get('defects', el.dataset.arg);
  const c = d && CLIENTS[d.clientId];
  if (d && c) openDefectSheet(c, d);
};
ACTIONS['defect-accept'] = el => {
  const d = Store.get('defects', el.dataset.arg);
  if (!d) return;
  try {
    Store.update('defects', d.id, { status:'accepted' });
  } catch (err) {
    toast(T('تعذّر اعتماد الخلل.', 'Could not accept the defect.'));
    return;
  }
  if (overlayCloser) overlayCloser();
  render();
  toast(T('اعتُمد الخلل.', 'Defect accepted.'));
  reopenDefectLater(d.id, 220);
};
ACTIONS['defect-dispute'] = el => {
  const d = Store.get('defects', el.dataset.arg);
  if (!d) return;
  if (overlayCloser) overlayCloser();
  setTimeout(() => Form.confirm({
    title: T('الاعتراض على الخلل', 'Dispute the defect'),
    body: T('الاعتراض يحتاج سببًا مكتوبًا. يبقى الدليل والسجل كما هما.',
      'A dispute needs a written reason. The evidence and record stay as they are.'),
    confirmLabel: T('اعترض', 'Dispute'),
    reason: {
      label: T('سبب الاعتراض', 'Reason'), min: 6,
      placeholder: T('ما الذي لا يطابق السجل؟', 'What does not match the record?')
    },
    onConfirm(reason) {
      try {
        Store.update('defects', d.id, { status:'disputed', reason:String(reason || '').trim() });
      } catch (err) {
        toast(T('تعذّر تسجيل الاعتراض.', 'Could not record the dispute.'));
        return;
      }
      render();
      toast(T('سُجّل الاعتراض.', 'Dispute recorded.'));
      reopenDefectLater(d.id);
    }
  }), 200);
};
ACTIONS['defect-void'] = el => {
  const d = Store.get('defects', el.dataset.arg);
  if (!d) return;
  if (overlayCloser) overlayCloser();
  setTimeout(() => Form.confirm({
    title: T('إبطال الخلل', 'Void the defect'),
    body: T('الإبطال يحتاج سببًا مكتوبًا. يبقى الخلل في السجل بحالته الجديدة.',
      'Voiding needs a written reason. The defect stays on record in its new state.'),
    confirmLabel: T('أبطل', 'Void'),
    danger: true,
    reason: {
      label: T('سبب الإبطال', 'Reason'), min: 6,
      placeholder: T('لماذا لا يُحتسب هذا الخلل؟', 'Why should this defect not count?')
    },
    onConfirm(reason) {
      try {
        Store.update('defects', d.id, { status:'voided', reason:String(reason || '').trim() });
      } catch (err) {
        toast(T('تعذّر إبطال الخلل.', 'Could not void the defect.'));
        return;
      }
      render();
      toast(T('أُبطل الخلل.', 'Defect voided.'));
      reopenDefectLater(d.id);
    }
  }), 200);
};
ACTIONS['penalty-new'] = el => {
  const d = Store.get('defects', el.dataset.arg);
  const c = d && CLIENTS[d.clientId];
  if (!d || !c) return;
  if (overlayCloser) overlayCloser();
  setTimeout(() => openPenaltySheet(c, d), 200);
};
