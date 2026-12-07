/* ============================================================
   s3 — client: month · plan · published · reports · invoice · team
   ============================================================ */

function myClient() { return CLIENTS[STATE.clientId] || Object.values(CLIENTS)[0] || null; }
function noClientView() {
  return {
    html: `${pageHead({ title: T('لا مساحة بعد','No workspace yet'), lead: T('لا عميل في هذه المساحة. ابدأ من المحفظة.','There is no client in this space. Start from the portfolio.') })}
      <div class="empty"><div class="empty__t">${T('لا بيانات لعرضها.','Nothing to show yet.')}</div>
      <div class="empty__b">${T('أول عميل يفتح الشهر والخطة والفواتير.','The first client opens the month, the plan and the invoices.')}</div></div>`,
    next: { label: T('عد إلى المحفظة','Back to the portfolio'), to: '/portfolio' }
  };
}

/* ---------------- dashboard ---------------- */
VIEWS.dashboard = function () {
  const c = myClient();
  if (!c) return noClientView();
  const q = c.engagement;
  const mine = ITEMS.filter(i => i.client === c.id);
  const waiting = mine.filter(i => i.status === 'client_review');
  const published = mine.filter(i => i.status === 'published');
  const left = q.quota - q.used;
  const pctUsed = Math.round((q.used / q.quota) * 100);

  const html = `
  ${pageHead({
    title: T('هذا الشهر','This month'),
    lead: T(`${monthName(DB.month)} ${DB.period.en === 'December 2026' ? '2026' : ''}: ${q.quota} منشورًا، ${waiting.length} تنتظر قرارك.`, `December 2026: ${q.quota} posts, ${waiting.length} waiting for you.`),
    meta: `<span>${esc(L(c.name))}</span><span class="topbar__sep"></span><span>${T('الحصة','Quota')} ${q.used} ${T('من','of')} ${q.quota}</span>`
  })}
  <div class="month stagger">
    <div class="month__main" style="--i:0">
      <span class="stage__spectrum" aria-hidden="true"></span>
      <div class="row-between" style="align-items:flex-start">
        <div class="stack-2">
          <span class="stage__k">${T('بانتظار اعتمادك','Waiting on you')}</span>
          <div class="month__n">${waiting.length}</div>
        </div>
        <span class="pill pill--lime">${T(`${left} منشورًا متبقيًا`, `${left} posts left`)}</span>
      </div>
      <p class="stage__body">${T('ثلاث ضغطات: افتح، اعتمد الكل، أكّد. نافذة 72 ساعة.', 'Three presses: open, approve all, confirm. A 72-hour window.')}</p>
    </div>
    <div class="month__side" style="--i:1">
      <div class="metric">
        <span class="stat__l">${T('المستهلك من الشهر','Consumed this month')}</span>
        <span class="metric__v">${q.used}<span class="faint" style="font-size:.6em"> ${T('من','of')} ${q.quota}</span></span>
        <div class="bar"><div class="bar__fill" style="width:${pctUsed}%"></div></div>
        <span class="micro">${T(`تبقّى ${q.daysLeft} يومًا`, `${q.daysLeft} days left`)}</span>
      </div>
      <div class="metric">
        <span class="stat__l">${T('الحد الأدنى للريل','Reel minimum')}</span>
        <span class="metric__v">${q.reelsPlanned}<span class="faint" style="font-size:.6em"> ${T('من','of')} ${q.reelsMin}</span></span>
        <a class="chip" href="#/published" style="padding-inline:0;width:fit-content">${T('شاهد المنشور','See what ran')} ${icon('arrow')}</a>
      </div>
    </div>
  </div>

  <div class="row-between" style="margin-block:34px 12px">
    <h2 class="title">${T('آخر ما وصل','Latest arrivals')}</h2>
    <span class="micro">${mine.length} ${T('عناصر','items')}</span>
  </div>
  <div class="rows stagger">
    ${mine.slice(0, 4).map(i => `
      <a class="r r--link" href="#/item/${i.id}">
        <span class="r__main"><span class="r__title">${esc(L(i.title))}</span>
          <span class="r__meta">${statusPill(i.status)}<span>${channelLabel(i.channel)} · ${dateShort(i.date)}</span></span></span>
        <span class="r__side"><span class="r__arrow">${icon('arrow')}</span></span>
      </a>`).join('') || `<div class="empty"><div class="empty__t">${T('لا شيء بعد.','Nothing yet.')}</div><div class="empty__b">${T('أول دفعة تصل قبل اليوم الخامس.','The first batch lands before the fifth.')}</div></div>`}
  </div>`;

  return {
    html,
    next: waiting.length ? { label: T(`اعتمد ${waiting.length} عناصر`,`Approve ${waiting.length} items`), to: '/plan' }
      : { label: T('شاهد التقارير','Open reports'), to: '/reports' }
  };
};

/* ---------------- plan ---------------- */
/* ---------------- month calendar ---------------- */
const CAL_TONE = { client_review:'var(--amber)', approved:'var(--green)', published:'var(--ink)', changes:'var(--red)', production:'var(--violet)', internal:'var(--sand-2)' };

function monthCalendar(clientId) {
  const month = DB.month, year = 2026;
  const items = ITEMS.filter(i => i.client === clientId);
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const lead = first.getDay();
  const heads = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(year, month, 1 - lead + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return `<span class="cal__w">${dayInitial(iso)}</span>`;
  }).join('');

  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<span class="cal__d cal__d--out" aria-hidden="true"></span>';
  for (let d = 1; d <= days; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const list = items.filter(i => i.date === iso);
    const today = d === DB.dayOfMonth;
    const lines = list.slice(0, 2).map(i => `<span class="cal__i"><i class="cal__m" style="background:${CAL_TONE[i.status] || 'var(--ink-soft)'}"></i>${esc(L(i.title))}</span>`).join('');
    const more = list.length > 2 ? `<span class="cal__more">+${list.length - 2}</span>` : '';
    const label = list.length
      ? `${dateLong(iso)} — ${list.map(i => `${L(i.title)} (${L(st(i.status).t)})`).join('، ')}`
      : dateLong(iso);
    const inner = `<span class="cal__n">${d}</span><span class="cal__body">${lines}${more}</span>`;
    cells += list.length
      ? `<a class="cal__d cal__d--has ${today ? 'cal__d--today' : ''}" href="#/item/${list[0].id}" aria-label="${esc(label)}">${inner}</a>`
      : `<span class="cal__d ${today ? 'cal__d--today' : ''}" aria-label="${esc(label)}">${inner}</span>`;
  }

  return `<div class="cal-wrap">
    <div class="cal__head">
      <span class="title" style="font-size:1.1rem">${monthName(month)} ${year}</span>
      <span class="micro">${T(`${days} يومًا · ${items.length} عناصر`, `${days} days · ${items.length} items`)}</span>
    </div>
    <div class="cal" role="grid" aria-label="${T('تقويم الخطة الشهرية','Monthly plan')}">
      ${heads}${cells}
    </div>
    <div class="cal__legend">
      ${['client_review','approved','published','changes'].map(s => `<span class="cal__lg"><i class="cal__m" style="background:${CAL_TONE[s]}"></i>${esc(L(st(s).t))}</span>`).join('')}
    </div>
  </div>`;
}

VIEWS.plan = function () {
  const c = myClient();
  if (!c) return noClientView();
  const plan = Store.list('plans')
    .filter(p => p.clientId === c.id)
    .sort((a, b) => String(b.month).localeCompare(String(a.month)))[0] || null;
  const mine = ITEMS.filter(i => i.client === c.id && (!plan || i.planId === plan.id));
  const waiting = mine.filter(i => i.status === 'client_review');
  const decided = mine.filter(i => !['client_review','changes'].includes(i.status));

  const rows = waiting.map(i => `
    <div class="ap-row">
      <span class="ap-row__th" aria-hidden="true">${esc(i.thumb)}</span>
      <span class="ap-row__b">
        <span class="ap-row__t">${esc(L(i.title))}</span>
        <span class="ap-row__m"><span>${channelLabel(i.channel)} · ${dateShort(i.date)} · ${T('نسخة','v')} ${i.version}</span><span class="micro">${T(`تبقّى ${i.hoursLeft} ساعة`, `${i.hoursLeft}h left`)}</span></span>
      </span>
      <span class="ap-row__a">
        <button class="btn btn--sm btn--ghost" data-act="ap-approve" data-arg="item:${i.id}">${T('اعتمد','Approve')}</button>
        <button class="btn btn--sm btn--plain" data-act="ap-reject" data-arg="item:${i.id}">${T('تعديل','Change')}</button>
      </span>
    </div>`).join('');

  return {
    html: `${pageHead({
      title: T('الخطة','Plan'),
      lead: T('ثلاث ضغطات: افتح الخطة، اعتمد الكل، أكّد. لا أكثر.','Three presses: open the plan, approve all, confirm. No more.'),
      aside: headFigure(num2(waiting.length), T('تنتظر قرارك','awaiting you'))
    })}
    <div class="row row-between" style="margin-block-end:16px;gap:12px;flex-wrap:wrap">
      <div class="seg" role="group" aria-label="${T('طريقة العرض','View')}">
        <button class="seg__b" data-act="plan-view" data-arg="list" aria-pressed="${STATE.planView !== 'month'}">${T('قائمة','List')}</button>
        <button class="seg__b" data-act="plan-view" data-arg="month" aria-pressed="${STATE.planView === 'month'}">${T('شهر','Month')}</button>
      </div>
      <span class="micro">${monthName(DB.month)} · ${mine.length} ${T('عناصر','items')}${plan ? ` · ${T('نسخة','v')} ${plan.version}` : ''}</span>
    </div>
    ${STATE.planView === 'month' ? monthCalendar(c.id) : `${waiting.length ? `<div class="approve-bar">
      <span class="stack-1"><b class="small strong">${T(`${waiting.length} عناصر جاهزة`, `${waiting.length} ready`)}</b>
      <span class="micro">${T('لا يشمل ما طلبت تعديله. النافذة 72 ساعة ثم تصعيد.', 'Excludes what you asked to change. 72 hours, then escalation.')}</span></span>
      <button class="btn" data-act="ap-batch">${T('اعتماد الكل','Approve all')}</button>
    </div>
    <div class="rows">${rows}</div>`
    : `<div class="empty"><div class="empty__t">${T('لا شيء ينتظرك.','Nothing waits for you.')}</div><div class="empty__b">${T('كل ما وصل هذا الشهر قرّرته.','Everything that arrived this month is decided.')}</div></div>`}`}
    ${requestsPanel(c)}
    <div class="row row-wrap" style="margin-block-start:34px;gap:32px">
      <div class="stat"><span class="stat__v num">${decided.length}</span><span class="stat__l">${T('قرار محفوظ على نسخته','decisions kept on their version')}</span></div>
      <div class="stat"><span class="stat__v num">72h</span><span class="stat__l">${T('مهلة الاعتماد قبل التصعيد','window before escalation')}</span></div>
      <div class="stat"><span class="stat__v num">0</span><span class="stat__l">${T('اعتماد تلقائي عند انقضاء المهلة','auto-approvals when the window lapses')}</span></div>
    </div>`,
    next: waiting.length ? { label: T(`اعتماد ${waiting.length} عناصر`, `Approve ${waiting.length}`), act: 'ap-batch' }
      : { label: T('تابع المنشور','See what ran'), to: '/published' }
  };
};

ACTIONS['plan-view'] = el => {
  STATE.planView = el.dataset.arg === 'month' ? 'month' : 'list';
  render();
};

/* ---------------- client requests ---------------- */
const REQUEST_KINDS = [
  { value:'access', ar:'وصول', en:'Access' },
  { value:'assets', ar:'مواد', en:'Assets' },
  { value:'budget', ar:'ميزانية', en:'Budget' },
  { value:'shoot', ar:'تصوير', en:'Shoot' }
];
const REQUEST_BLOCKS = [
  { value:'none', ar:'لا يمنع شيئًا', en:'Blocks nothing' },
  { value:'publishing', ar:'يمنع النشر', en:'Blocks publishing' },
  { value:'ads', ar:'يمنع الإعلانات', en:'Blocks ads' }
];
function requestKind(k) {
  const r = REQUEST_KINDS.find(x => x.value === k);
  return r ? T(r.ar, r.en) : T('طلب', 'Request');
}
function requestBlock(k) {
  const r = REQUEST_BLOCKS.find(x => x.value === k);
  return r ? T(r.ar, r.en) : '';
}
function requestsPanel(c) {
  const list = Store.list('requests').filter(r => r.client === c.id && r.status !== 'canceled');
  const rows = list.map(r => `
    <button type="button" class="r r--link" data-act="request-open" data-arg="${r.id}">
      <span class="r__main">
        <span class="r__title">${esc(L(r.title))}</span>
        <span class="r__meta">${esc(requestKind(r.kind))}${r.dueBefore ? ` · ${T('قبل','by')} ${dateShort(r.dueBefore)}` : ''}${r.blocks && r.blocks !== 'none' ? ` · ${esc(requestBlock(r.blocks))}` : ''}${r.at ? ` · ${T('أُرسل','Sent')} ${dateShort(r.at)}` : ''}</span>
      </span>
      <span class="r__side">${statusPill(r.status === 'resolved' ? 'done' : r.status)}</span>
    </button>`).join('');
  return `<section style="margin-block-start:34px">
    <div class="row-between" style="margin-block-end:10px">
      <h2 class="title" style="font-size:1.15rem">${T('طلباتي','My requests')}</h2>
      <button class="btn btn--ghost btn--sm" data-act="request-new">${icon('plus')} ${T('طلب جديد','New request')}</button>
    </div>
    ${list.length ? `<div class="rows">${rows}</div>` : `<p class="small muted">${T('لا طلبات. اطلب ما ينقصك ويصل للفريق مباشرة.','Nothing yet. Ask for what you need and it reaches the team.')}</p>`}
  </section>`;
}
function requestSheet(req, clientId) {
  const isNew = !req;
  const r = req || {};
  Form.sheet({
    title: isNew ? T('طلب جديد','New request') : T('تعديل الطلب','Edit request'),
    sub: isNew ? T('نوع وموعد. الباقي يُفهم من السياق.','A kind and a date. The rest is context.') : L(r.title),
    fields: [
      Form.seg({ name:'kind', label:T('النوع','Kind'), value:r.kind || 'assets', required:true, options:REQUEST_KINDS.map(k => ({ value:k.value, label:T(k.ar, k.en) })) }),
      Form.text({ name:'title', label:T('ما تحتاجه','What you need'), value:r.title ? L(r.title) : '', required:true, maxlength:200, autofocus:isNew }),
      Form.date({ name:'dueBefore', label:T('مطلوب قبل','Needed by'), value:r.dueBefore || '' }),
      Form.seg({ name:'blocks', label:T('هل يمنع شيئًا؟','Does it block anything?'), value:r.blocks || 'none', options:REQUEST_BLOCKS.map(b => ({ value:b.value, label:T(b.ar, b.en) })) })
    ],
    submitLabel: isNew ? T('أرسل الطلب','Send the request') : T('احفظ','Save'),
    onSubmit(v, { close }) {
      const patch = {
        kind: v.kind,
        title: { ar: String(v.title || '').trim(), en: String(v.title || '').trim() },
        dueBefore: v.dueBefore || '',
        blocks: v.blocks || 'none'
      };
      if (isNew) {
        Store.create('requests', Object.assign({
          client: clientId || myClient().id,
          at: DB.today,
          status: 'open',
          effect: { ar:'', en:'' }
        }, patch));
      } else {
        Store.update('requests', r.id, patch);
      }
      close(); render();
      toast(isNew ? T('أُرسل الطلب.','Request sent.') : T('حُفظ الطلب.','Request saved.'));
    },
    onMount(layer, close) {
      if (isNew) return;
      const form = layer.querySelector('.f-form');
      if (!form) return;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn--sm f-text-danger';
      del.style.alignSelf = 'flex-start';
      del.textContent = T('إلغاء الطلب','Cancel the request');
      del.addEventListener('click', () => {
        close();
        setTimeout(() => Form.confirm({
          title: T('إلغاء الطلب؟','Cancel this request?'),
          body: T('يبقى في السجل ويختفي من القائمة. يمكن التراجع.','It stays in the record, hidden from the list. You can undo.'),
          confirmLabel: T('ألغِ','Cancel it'),
          danger: true,
          onConfirm() {
            const prev = r.status;
            Store.update('requests', r.id, { status:'canceled' });
            render();
            Form.undo(T('أُلغي الطلب.','Request canceled.'), () => {
              Store.update('requests', r.id, { status: prev });
              render();
            });
          }
        }), 190);
      });
      form.appendChild(del);
    }
  });
}
ACTIONS['request-new'] = () => requestSheet(null, myClient().id);
ACTIONS['request-open'] = el => {
  const r = Store.get('requests', el.dataset.arg);
  if (r) requestSheet(r, r.client);
};

/* ---------------- published ---------------- */
VIEWS.published = function () {
  const c = myClient();
  if (!c) return noClientView();
  const rows = ITEMS.filter(i => i.client === c.id && i.status === 'published');
  const list = rows.length ? rows.map(i => `
    <div class="r">
      <span class="r__main"><span class="r__title">${esc(L(i.title))}</span>
        <span class="r__meta">${channelLabel(i.channel)} · ${dateShort(i.date)}</span></span>
      <span class="r__side">${statusPill(i.status)}<a class="btn btn--sm btn--ghost" href="#/item/${i.id}">${T('التفاصيل','Details')}</a></span>
    </div>`).join('')
    : `<div class="empty"><div class="empty__t">${T('لم يُنشر شيء هذا الشهر بعد.','Nothing has run this month yet.')}</div><div class="empty__b">${T('أول عنصر معتمد يظهر هنا فور نشره.','The first approved item appears here the moment it runs.')}</div></div>`;

  return {
    html: `${pageHead({
      title: T('المنشور','Published'),
      lead: T('ما خرج فعلًا، لا ما خططنا له. التاريخ والوسيلة فقط.','What actually ran, not what we planned. The date and the channel only.'),
      aside: headFigure(String(rows.length).padStart(2,'0'), T('هذا الشهر','this month'))
    })}<div class="rows stagger">${list}</div>`,
    next: { label: T('شاهد الأرقام','See the numbers'), to: '/reports' }
  };
};

/* ---------------- reports ---------------- */
function latestReport(clientId) {
  return Store.list('reports')
    .filter(r => r.clientId === clientId && r.status !== 'draft')
    .sort((a, b) => String(b.periodEnd).localeCompare(String(a.periodEnd)))[0] || null;
}
function reportKpis(rep) {
  if (rep) {
    return Store.list('reportItems')
      .filter(i => i.reportId === rep.id && i.kind === 'metric')
      .map(i => ({ label:i.label, now:i.valueNum || 0, prev:i.prevNum || 0, unit:i.unit || '' }));
  }
  return REPORTS.map(r => ({ label:r.v, now:r.now, prev:r.prev, unit:r.unit }));
}
function downloadCsv(name, rows) {
  const text = '\ufeff' + rows.map(r => r.map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const blob = new Blob([text], { type:'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
}

VIEWS.reports = function () {
  const c = myClient();
  if (!c) return noClientView();
  const canExport = STATE.role === 'client_admin';
  const reports = Store.list('reports')
    .filter(r => r.clientId === c.id && r.status !== 'draft')
    .sort((a, b) => String(b.periodEnd).localeCompare(String(a.periodEnd)));
  const latest = reports[0] || null;
  const kpisData = reportKpis(latest);
  const max = Math.max(...CHART.map(x => x.v));
  const kpis = kpisData.map(r => {
    const delta = r.prev ? Math.round(((r.now - r.prev) / r.prev) * 100) : 0;
    return `<div class="panel panel--paper" style="padding:20px">
      <div class="stat"><span class="stat__l">${esc(L(r.label))}</span>
      <span class="stat__v num">${num(r.now)}</span>
      <span class="stat__f">${delta >= 0 ? '↑' : '↓'} ${Math.abs(delta)}% ${T('عن الشهر الماضي','vs last month')}</span></div>
    </div>`;
  }).join('');
  const list = reports.map(r => `
    <button type="button" class="r r--link" data-act="report-open" data-arg="${r.id}">
      <span class="r__main"><span class="r__title">${T('تقرير','Report')} ${esc(monthName(new Date(r.periodStart).getMonth()))}</span>
        <span class="r__meta">${dateShort(r.periodStart)} — ${dateShort(r.periodEnd)} · ${T('أُرسل','Sent')} ${dateShort(String(r.sentAt).slice(0,10))}</span></span>
      <span class="r__side">${statusPill(r.status === 'acknowledged' ? 'done' : r.status)}</span>
    </button>`).join('');

  return {
    html: `${pageHead({
      title: T('التقارير','Reports'),
      lead: T('أربعة أرقام تُقرأ في ثانيتين، وتُسلَّم قبل اليوم الرابع عشر.','Four numbers read in two seconds, delivered before the fourteenth.'),
      aside: headFigure(latest ? num2(new Date(latest.periodEnd).getMonth() + 1) : '00', T('شهر التقرير','report month'))
    })}
    ${reports.length ? `<div class="rows" style="margin-block-end:22px">${list}</div>` : ''}
    <div class="rep__kpis stagger">${kpis}</div>
    <div class="chartbox" style="margin-block-start:22px">
      <div class="row-between"><span class="title" style="font-size:1rem">${T('الوصول — ستة أشهر','Reach — six months')}</span><span class="micro">${T('بالآلاف','thousands')}</span></div>
      <div class="chart" role="img" aria-label="${T('الوصول يتصاعد من 38 إلى 83 ألفًا','Reach rising from 38k to 83k')}">
        ${CHART.map((x, i) => `<div class="chart__b ${i === CHART.length - 1 ? 'chart__b--now' : ''}" style="height:${Math.round((x.v / max) * 100)}%"><span>${x.v}</span></div>`).join('')}
      </div>
      <div class="row-between">${CHART.map(x => `<span class="micro" style="flex:1;text-align:center">${esc(L(x.m))}</span>`).join('')}</div>
    </div>
    <div class="panel panel--sand" style="margin-block-start:22px">
      <div class="row-between row-wrap" style="gap:16px">
        <div class="stack-2"><span class="panel__k">${T('التقرير القادم','Next report')}</span>
        <div class="title">${dateLong('2026-12-14')}</div>
        <span class="small muted">${T('يُسلَّم تلقائيًا، ويبقى هنا للرجوع.','Delivered automatically, kept here for reference.')}</span></div>
        ${latest ? `<div class="row" style="gap:8px">
          ${latest.status === 'sent' ? `<button class="btn btn--sm" data-act="report-ack" data-arg="${latest.id}">${T('أقرّ الاستلام','Acknowledge')}</button>` : ''}
          ${canExport ? `<button class="btn btn--sm btn--ghost" data-act="report-csv" data-arg="${latest.id}">${T('صدّر CSV','Export CSV')}</button>` : ''}
        </div>` : `<button class="btn btn--sm btn--ghost" disabled>${T('لا تقرير بعد','No report yet')}</button>`}
      </div>
    </div>`,
    next: latest && latest.status === 'sent'
      ? { label: T('أقرّ استلام التقرير','Acknowledge the report'), act:'report-ack', arg:latest.id }
      : { label: T('راجع الفاتورة','Review the invoice'), to: '/billing?role=client_admin' }
  };
};

ACTIONS['report-open'] = el => {
  const rep = Store.get('reports', el.dataset.arg);
  if (!rep) return;
  const items = Store.list('reportItems').filter(i => i.reportId === rep.id);
  const rows = items.map(i => `<div class="r">
      <span class="r__main"><span class="r__title">${esc(L(i.label))}</span>
        <span class="r__meta">${esc(i.sourceRef || T('بلا مصدر','No source'))}${i.metricClass === 'financial' ? ` · ${T('مالي','financial')}` : ''}</span></span>
      <span class="r__side num">${i.valueNum != null ? num(i.valueNum) : esc(i.valueText || '')}</span>
    </div>`).join('');
  openSheet({
    title: T('تقرير الفترة','Period report'),
    sub: `${dateShort(rep.periodStart)} — ${dateShort(rep.periodEnd)}`,
    body: `<div class="stack-4">${rows || `<p class="small muted">${T('لا بنود.','No items.')}</p>`}</div>`,
    foot: `<button class="btn btn--ghost" data-close>${T('إغلاق','Close')}</button>
      ${rep.status === 'sent' ? `<button class="btn" id="repAck">${T('أقرّ الاستلام','Acknowledge')}</button>` : ''}`,
    onMount(layer, close) {
      const b = layer.querySelector('#repAck');
      if (!b) return;
      b.addEventListener('click', () => {
        Store.update('reports', rep.id, { status:'acknowledged', ackAt:new Date().toISOString() });
        close(); render(); toast(T('أُقرّ الاستلام.','Acknowledged.'));
      });
    }
  });
};

ACTIONS['report-ack'] = el => {
  const rep = Store.get('reports', el.dataset.arg);
  if (!rep) return;
  Store.update('reports', rep.id, { status:'acknowledged', ackAt:new Date().toISOString() });
  render();
  toast(T('أُقرّ الاستلام.','Acknowledged.'));
};

ACTIONS['report-csv'] = el => {
  const rep = Store.get('reports', el.dataset.arg);
  if (!rep) return;
  const rows = [['label','value','source']].concat(
    Store.list('reportItems')
      .filter(i => i.reportId === rep.id && i.metricClass !== 'financial')
      .map(i => [L(i.label), i.valueNum != null ? i.valueNum : i.valueText, i.sourceRef || ''])
  );
  downloadCsv(`report-${String(rep.periodStart).slice(0, 7)}.csv`, rows);
  audit('export', 'report', `${String(rep.periodStart).slice(0, 7)}.csv`);
  toast(T('نُزّل الملف.','File downloaded.'));
};

/* ---------------- shoots (client) ---------------- */
VIEWS['shoots-client'] = function () {
  const c = myClient();
  if (!c) return noClientView();
  const list = Store.list('shoots')
    .filter(s => s.client === c.id)
    .slice()
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const next = list.find(s => s.status === 'planned');
  const rows = list.length ? list.map(s => {
    const confirmed = !!s.confirmedAt;
    return `<div class="r">
      <span class="r__main">
        <span class="r__title">${dateLong(s.date)} · <span class="num" dir="ltr">${esc(s.time || '')}</span></span>
        <span class="r__meta">${esc(s.place || '')}${confirmed ? ` · ${T('مؤكَّد','Confirmed')}` : ''}</span>
      </span>
      <span class="r__side">${statusPill(s.status)}${s.status === 'planned' && !confirmed
        ? `<button class="btn btn--sm btn--ghost" data-act="shoot-confirm" data-arg="${s.id}">${T('أكّد الحضور','Confirm')}</button>` : ''}</span>
    </div>`;
  }).join('') : `<div class="empty"><div class="empty__t">${T('لا زيارات بعد.','No visits yet.')}</div><div class="empty__b">${T('تُجدول الزيارة من فريقك، وتصلك هنا.','Your team schedules the visit; it lands here.')}</div></div>`;

  return {
    html: `${pageHead({
      title: T('التصوير','Shoots'),
      lead: T('مواعيدك فقط. لا فريق ولا قائمة لقطات داخلية.','Only your slots. No crew, no internal shot list.'),
      aside: headFigure(num2(list.filter(s => s.status === 'planned').length), T('زيارات قادمة','upcoming'))
    })}
    <div class="rows stagger">${rows}</div>`,
    next: next && !next.confirmedAt
      ? { label: T('أكّد حضورك','Confirm your attendance'), act: 'shoot-confirm', arg: next.id }
      : { label: T('تابع المنشور','See what ran'), to: '/published' }
  };
};

ACTIONS['shoot-confirm'] = el => {
  const s = Store.get('shoots', el.dataset.arg);
  if (!s) return;
  Store.update('shoots', s.id, { confirmedAt: new Date().toISOString() });
  render();
  toast(T('تأكّد حضورك.','Your attendance is confirmed.'));
};

/* ---------------- contract & invoice (client) ---------------- */
VIEWS['billing-client'] = function () {
  const c = myClient();
  if (!c) return noClientView();
  const mine = Store.list('invoices')
    .filter(v => v.client === c.id && v.status !== 'revoked')
    .sort((a, b) => String(a.due).localeCompare(String(b.due)));
  const inv = mine.find(v => invoiceRemaining(v) > 0) || mine[0] || INVOICES.find(v => v.client === c.id) || INVOICES[0];
  if (!inv) {
    return {
      html: `${pageHead({ title: T('العقد والفاتورة','Contract & invoice'), lead: T('لا فاتورة بعد. تظهر فور إصدارها.','No invoice yet. It appears the moment it is issued.') })}
        <div class="empty"><div class="empty__t">${T('لا فاتورة بعد.','No invoice yet.')}</div>
        <div class="empty__b">${T('العقد ساري، والفاتورة تُصدر مع بداية الفترة.','The contract stands; the invoice is issued with the period.')}</div></div>`,
      next: { label: T('راجع الخطة','Review the plan'), to: '/plan' }
    };
  }
  const left = invoiceRemaining(inv);
  const month = DB.today.slice(0, 7) + '-01';
  const ab = Store.list('adBudgets').find(b => b.engagementId === c.id && b.month === month) || null;
  const camps = Store.list('campaigns').filter(x => x.clientId === c.id).map(x => x.id);
  const adSpent = Store.list('adMetrics')
    .filter(m => camps.indexOf(m.campaignId) > -1 && String(m.date).slice(0, 7) === month.slice(0, 7))
    .reduce((n, m) => n + (Number(m.spend) || 0), 0);
  const adPanel = ab ? `<div class="panel panel--paper" style="margin-block-start:16px">
      <div class="stack-2">
        <span class="panel__k">${T('ميزانية الإعلانات','Ads budget')}</span>
        <div class="kv">
          <div class="kv__row"><span class="kv__k">${T('المخصص','Allocated')}</span><span class="kv__v num">${money(ab.allocated)}</span></div>
          <div class="kv__row"><span class="kv__k">${T('المُنفق','Spent')}</span><span class="kv__v num">${money(adSpent)}</span></div>
          <div class="kv__row"><span class="kv__k">${T('المتبقي','Left')}</span><span class="kv__v num">${money(Math.max(0, (Number(ab.allocated) || 0) - adSpent))}</span></div>
        </div>
        <button class="btn btn--sm btn--ghost" data-act="ad-topup"${ab.topUpRequested ? ' disabled' : ''}>${ab.topUpRequested ? T('الطلب قائم','Request pending') : T('اطلب زيادة','Ask for more')}</button>
      </div>
    </div>` : '';

  return {
    html: `${pageHead({
      title: T('العقد والفاتورة','Contract & invoice'),
      lead: T('ما دفعتَه، وما بقي، وما يشمل. لا شيء عن هامش الوكالة.','What you paid, what is left, what it covers. Nothing about the agency’s margin.'),
      aside: headFigure(money(left), T('المتبقي','remaining'))
    })}
    <div class="inv">
      <div class="stack-5">
        <div class="panel panel--paper">
          <div class="stack-3">
            <span class="panel__k">${inv.number}</span>
            <div class="inv__n">${money(inv.amount)}</div>
            <div class="row" style="gap:8px">${statusPill(inv.status)}<span class="micro">${T('استحقاق','due')} ${dateShort(inv.due)}</span></div>
            <div class="inv__rows" style="margin-block-start:14px">
              <div class="inv__row"><span class="small">${T('مدفوع','Paid')}</span><span class="num small">${money(inv.paid)}</span></div>
              <div class="inv__row"><span class="small">${T('متبقٍ','Remaining')}</span><span class="num small">${money(left)}</span></div>
              <div class="inv__row"><span class="small">${T('يشمل','Includes')}</span><span class="small">${T(`إدارة شهر + ${c.engagement.quota || 0} منشورًا`, `One month + ${c.engagement.quota || 0} posts`)}</span></div>
            </div>
          </div>
        </div>
        ${left ? `<div class="panel panel--sand">
          <div class="stack-2"><span class="panel__k">${T('للتحويل','To pay')}</span>
          <div class="title">${T('تحويل بنكي — بنك الرياض','Bank transfer — Riyad Bank')}</div>
          <p class="small muted">IBAN SA00 0000 0000 0000 0000 0000<br/>${T('المرجع','Reference')}: ${inv.number}</p>
          <button class="btn btn--sm" data-act="copy-iban" style="width:fit-content;margin-block-start:6px">${T('انسخ الآيبان','Copy IBAN')}</button></div>
        </div>` : ''}
      </div>
      <aside class="stack-4">
        <div class="stage">
          <div class="stack-3">
            <span class="stage__k">${T('عقدك','Your contract')}</span>
            <div class="stage__title" style="font-size:1.4rem">${T(`${c.engagement.quota || 0} منشورًا شهريًا`, `${c.engagement.quota || 0} posts a month`)}</div>
            <div class="kv" style="--ink-soft:rgba(241,240,236,.6)">
              <div class="kv__row" style="border-color:rgba(241,240,236,.14)"><span class="kv__k" style="color:rgba(241,240,236,.6)">${T('القيمة','Fee')}</span><span class="kv__v num">${money(c.engagement.fee)}</span></div>
              <div class="kv__row" style="border-color:rgba(241,240,236,.14)"><span class="kv__k" style="color:rgba(241,240,236,.6)">${T('الإشعار','Notice')}</span><span class="kv__v">${T('30 يومًا','30 days')}</span></div>
              <div class="kv__row" style="border-color:rgba(241,240,236,.14)"><span class="kv__k" style="color:rgba(241,240,236,.6)">${T('الدفع','Payment')}</span><span class="kv__v">${T('7 أيام','7 days')}</span></div>
            </div>
          </div>
        </div>
        <a class="btn btn--ghost btn--block" href="#/users">${T('فريقك على الحساب','Your people on this account')}</a>
        ${adPanel}
      </aside>
    </div>`,
    next: left ? { label: T('انسخ مرجع التحويل','Copy the reference'), act: 'copy-iban' } : { label: T('افتح التقارير','Open reports'), to: '/reports' }
  };
};

ACTIONS['copy-iban'] = () => {
  const text = 'SA0000000000000000000000';
  if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
  toast(T('نُسخ الآيبان. اذكر المرجع مع التحويل.','IBAN copied. Put the reference on the transfer.'));
};

ACTIONS['ad-topup'] = () => {
  const c = myClient();
  if (!c) return;
  const month = DB.today.slice(0, 7) + '-01';
  const ab = Store.list('adBudgets').find(b => b.engagementId === c.id && b.month === month);
  if (!ab) return;
  const open = Store.list('requests').find(r =>
    r.client === c.id && r.kind === 'budget' &&
    ['open', 'received', 'in_progress'].indexOf(r.status) > -1);
  if (open) { toast(T('طلب زيادة قائم بالفعل.','A top-up request is already open.')); return; }
  Store.create('requests', {
    client: c.id, kind: 'budget', at: DB.today, status: 'open', blocks: 'ads',
    title: { ar: 'زيادة ميزانية الإعلانات', en: 'Raise the ads budget' },
    effect: { ar: '', en: '' }
  });
  Store.update('adBudgets', ab.id, { topUpRequested: true });
  render();
  toast(T('أُرسل طلب الزيادة.','Top-up request sent.'));
};

/* ---------------- team ---------------- */
const CLIENT_SEATS = 8;

function clientTeam() {
  return Store.list('memberships')
    .filter(m => m.clientId === STATE.clientId && m.status !== 'removed');
}
function clientInvites() {
  return Store.list('invitations')
    .filter(i => i.clientId === STATE.clientId && i.status === 'pending');
}
function memberInitials(m) {
  const name = String(L(m.name) || '').trim();
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w.charAt(0)).join('');
  return letters || String(m.email || '?').charAt(0).toUpperCase();
}
function inviteExpired(inv) {
  return !!inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now();
}
function inviteExpiry(inv) {
  const iso = String(inv.expiresAt || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? dateShort(iso) : '—';
}
/* the invite sheet floats over the page: redraw /users once the overlay clears */
function refreshUnderOverlay() {
  const root = document.getElementById('overlayRoot');
  if (!root || typeof MutationObserver !== 'function') return;
  const obs = new MutationObserver(() => {
    if (root.querySelector('.sheet')) return;
    obs.disconnect();
    if (STATE.route && STATE.route.name === 'users') render();
  });
  obs.observe(root, { childList: true, subtree: true });
}

function openMemberSheet(m) {
  const admin = m.roleKey === 'client_admin';
  const suspended = m.status === 'suspended';

  const switchRow = (key, label, hint) => `
    <button type="button" class="set-row" role="switch" aria-checked="${m[key] ? 'true' : 'false'}"
      data-m-switch="${key}" style="width:100%;text-align:start">
      <span class="set-row__t"><b>${esc(label)}</b><span>${esc(hint)}</span></span>
      <span class="switch" aria-hidden="true" aria-checked="${m[key] ? 'true' : 'false'}"></span>
    </button>`;

  const grants = admin
    ? `<div class="stack-2">
        ${switchRow('canApprove', T('يعتمد','Approves'), T('يستطيع اعتماد المحتوى','Can approve content'))}
        ${switchRow('billingVisible', T('يرى الفاتورة','Sees the bill'), T('الفاتورة والعقد، لا أكثر','The invoice and contract, no more'))}
      </div>`
    : `<p class="small muted">${m.roleKey === 'field_team'
        ? T('الفريق الميداني يرى جلساته فقط. لا اعتماد، ولا فاتورة.','The field team sees its shoots only. No approval, no bill.')
        : T('الاعتماد والفاتورة محجوزان لمدير الجهة.','Approval and billing belong to the client admin.')}</p>`;

  const body = `<div class="stack-5">
    <div class="stack-2">
      <div class="title">${esc(L(m.name))}</div>
      <span class="small muted" style="text-align:start;overflow-wrap:anywhere"><span dir="ltr">${esc(m.email)}</span></span>
    </div>
    <div class="kv">
      <div class="kv__row"><span class="kv__k">${T('الدور','Role')}</span><span class="kv__v">${esc(roleName(m.roleKey))}</span></div>
      <div class="kv__row"><span class="kv__k">${T('الحالة','State')}</span><span class="kv__v">${suspended
        ? `<span class="pill pill--red">${T('موقوف','Suspended')}</span>`
        : `<span class="pill pill--green">${T('نشط','Active')}</span>`}</span></div>
      <div class="kv__row"><span class="kv__k">${T('على الحساب منذ','On the account since')}</span><span class="kv__v">${esc(monthYear(m.since))}</span></div>
    </div>
    ${grants}
  </div>`;

  openSheet({
    title: T('عضو الفريق','Team member'),
    sub: T('الدور للقراءة فقط. الصلاحيات تُحفظ فورًا.','The role is read-only. Grants save the moment you flip them.'),
    body,
    foot: `<button type="button" class="btn btn--plain" data-close>${T('إغلاق','Close')}</button>
      <button type="button" class="btn btn--ghost f-ghost-danger" data-m-remove>${T('إزالة','Remove')}</button>
      <button type="button" class="btn" data-m-status>${suspended ? T('فعّل','Activate') : T('أوقف','Suspend')}</button>`,
    onMount(layer, close) {
      layer.querySelectorAll('[data-m-switch]').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.mSwitch;
          if (key === 'billingVisible' && m.roleKey === 'field_team') return;
          const next = btn.getAttribute('aria-checked') !== 'true';
          try {
            Store.update('memberships', m.id, { [key]: next });
          } catch (err) {
            toast(T('تعذّر الحفظ.','Could not save.'));
            return;
          }
          btn.setAttribute('aria-checked', next ? 'true' : 'false');
          const track = btn.querySelector('.switch');
          if (track) track.setAttribute('aria-checked', next ? 'true' : 'false');
          toast(next ? T('فُعّل.','On.') : T('أُوقف.','Off.'));
        });
      });

      layer.querySelector('[data-m-status]').addEventListener('click', () => {
        const next = m.status === 'suspended' ? 'active' : 'suspended';
        try {
          Store.update('memberships', m.id, { status: next });
        } catch (err) {
          toast(T('تعذّر التغيير.','Could not change it.'));
          return;
        }
        close();
        render();
        toast(next === 'suspended'
          ? T('أُوقفت العضوية. لا وصول حتى إعادة التفعيل.','Membership suspended. No access until it is turned back on.')
          : T('عادت العضوية إلى العمل.','The membership is active again.'));
      });

      layer.querySelector('[data-m-remove]').addEventListener('click', () => {
        close();
        setTimeout(() => removeMember(m), 190);
      });
    }
  });
}

function removeMember(m) {
  Form.confirm({
    title: T('إزالة العضو؟','Remove this member?'),
    body: T(`يفقد ${L(m.name)} الوصول فورًا. يبقى في السجل، ويمكن التراجع.`,
      `${L(m.name)} loses access right away. The record is kept, and you can undo it.`),
    confirmLabel: T('أزِل','Remove'),
    danger: true,
    onConfirm() {
      const undo = Store.remove('memberships', m.id);
      render();
      if (undo) {
        Form.undo(T('أُزيل العضو من الفريق.','Member removed from the team.'), () => {
          undo();
          render();
        });
      }
    }
  });
}

VIEWS.users = function () {
  const c = myClient();
  if (!c) return noClientView();
  const members = clientTeam();
  const invites = clientInvites();
  const used = num2(members.length);
  const total = num2(CLIENT_SEATS);

  const inviteCard = `<button class="person person--new" data-act="invite-open">
      <span class="person__av" style="background:var(--ink);color:var(--on-dark)">${icon('plus')}</span>
      <span class="stack-1" style="text-align:start"><b class="small">${T('ادعُ عضوًا','Invite someone')}</b><span class="micro">${T('رابط ينتهي بعد 7 أيام','link expires in 7 days')}</span></span>
    </button>`;

  const inviteRows = invites.map(inv => {
    const late = inviteExpired(inv);
    return `<div class="r">
      <span class="r__main">
        <span class="r__title" style="font-size:.95rem;text-align:start;overflow-wrap:anywhere"><span dir="ltr">${esc(inv.email)}</span></span>
        <span class="r__meta">
          <span>${esc(roleName(inv.roleKey))}</span>
          <span>${T('تنتهي','Expires')} <span class="num">${esc(inviteExpiry(inv))}</span></span>
          ${late ? `<span class="pill pill--red">${T('انتهت','Expired')}</span>` : ''}
        </span>
      </span>
      <span class="r__side" style="flex-wrap:wrap;justify-content:flex-end">
        <button type="button" class="btn btn--sm btn--ghost" data-act="invite-link" data-arg="${inv.id}">${T('افتح الرابط','Open the link')}</button>
        <button type="button" class="btn btn--sm btn--plain" data-act="invite-revoke" data-arg="${inv.id}">${T('إبطال','Revoke')}</button>
      </span>
    </div>`;
  }).join('');

  const waiting = invites.length ? `
    <section aria-labelledby="invites-waiting">
      <div class="row-between" style="margin-block:30px 10px">
        <h2 class="title" id="invites-waiting" style="font-size:1.1rem">${T('بانتظار القبول','Waiting to accept')}</h2>
        <span class="micro">${T(`${invites.length} دعوة لم تُفتح بعد`, `${invites.length} link${invites.length > 1 ? 's' : ''} not opened yet`)}</span>
      </div>
      <div class="rows stagger">${inviteRows}</div>
    </section>` : '';

  const team = members.map(m => `
    <button type="button" class="person" data-act="member-open" data-arg="${m.id}">
      <span class="person__av">${esc(memberInitials(m))}</span>
      <span class="stack-1" style="text-align:start;min-width:0">
        <b class="small">${esc(L(m.name))}</b>
        <span class="row" style="gap:8px;flex-wrap:wrap">
          <span class="micro">${esc(roleName(m.roleKey))}</span>
          ${m.status === 'suspended' ? `<span class="pill pill--red">${T('موقوف','Suspended')}</span>` : ''}
        </span>
      </span>
      <span class="micro" style="text-align:start;overflow-wrap:anywhere"><span dir="ltr">${esc(m.email)}</span></span>
    </button>`).join('');

  const roster = members.length
    ? `${invites.length ? `<div class="row-between" style="margin-block:30px 10px">
        <h2 class="title" style="font-size:1.1rem">${T('على هذا الحساب','On this account')}</h2>
        <span class="micro">${T(`${members.length} أعضاء`, `${members.length} members`)}</span>
      </div>` : ''}
      <div class="people stagger">${team}${inviteCard}</div>`
    : `<div class="empty" style="margin-block-start:10px">
        <div class="empty__t">${T('لا أحد على هذا الحساب بعد.','No one on this account yet.')}</div>
        <div class="empty__b">${T('ادعُ مدير الجهة أولًا؛ هو من يضيف بقية الفريق.','Invite the client admin first; they add the rest of the team.')}</div>
      </div>
      <div class="people" style="margin-block-start:16px">${inviteCard}</div>`;

  return {
    html: `${pageHead({
      title: T('فريقك','Your team'),
      lead: T(
        `${members.length} مقاعد محجوزة من ${total}${invites.length ? `، و${invites.length} دعوة تنتظر القبول` : ''}. لكل مقعد دور، ولكل دور ما يراه فقط.`,
        `${members.length} of ${total} seats taken${invites.length ? `, ${invites.length} invitation waiting to be accepted` : ''}. Each seat has a role, and each role has only what it sees.`
      ),
      aside: headFigure(`${used} <span style="color:var(--ink-faint);font-size:.5em">${T('من','of')} ${total}</span>`, T('مقاعد مستخدمة','seats used'))
    })}
    ${waiting}
    ${roster}
    <p class="micro" style="margin-block-start:20px">${T('العضو الجديد يبدأ بأقل صلاحية. لا يرى المال ولا الملاحظات الداخلية.','A new member starts with the fewest grants. No money, no internal notes.')}</p>`,
    next: members.length
      ? { label: T('راجع الخطة','Review the plan'), to: '/plan' }
      : { label: T('ادعُ أول عضو','Invite the first member'), act: 'invite-open' }
  };
};

ACTIONS['member-open'] = el => {
  const m = Store.get('memberships', el.dataset.arg);
  if (m) openMemberSheet(m);
};

ACTIONS['invite-link'] = el => {
  const inv = Store.get('invitations', el.dataset.arg);
  if (inv) showInviteLink(inv);
};

ACTIONS['invite-revoke'] = el => {
  const inv = Store.get('invitations', el.dataset.arg);
  if (!inv || inv.status !== 'pending') return;
  Form.confirm({
    title: T('إبطال الدعوة؟','Revoke this invitation?'),
    body: T(`لن يعمل الرابط المرسل إلى ${inv.email} بعد الآن. يمكن التراجع فورًا.`,
      `The link sent to ${inv.email} stops working. You can undo it right away.`),
    confirmLabel: T('أبطل','Revoke'),
    danger: true,
    onConfirm() {
      Store.update('invitations', inv.id, { status: 'revoked' });
      render();
      Form.undo(T('أُبطلت الدعوة. الرابط لم يعد يعمل.','Invitation revoked. The link no longer works.'), () => {
        Store.update('invitations', inv.id, { status: 'pending' });
        render();
      });
    }
  });
};

ACTIONS['invite-open'] = () => {
  openInviteSheet({
    clientId: STATE.clientId,
    roles: CLIENT_INVITE_ROLES,
    onCreated: () => refreshUnderOverlay()
  });
};
