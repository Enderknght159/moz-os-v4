/* ============================================================
   MOZ OS v4 — today
   One number, one queue, one week, one panel.
   Scope is the only axis: every selector is V4.*, never the raw array.
   ============================================================ */

/* ---------- local helpers (v4Tdy prefix, no globals touched) ---------- */

/* icon() renders an unsized svg; size it where no class rule exists */
function v4TdyIco(name, size) {
  const s = Number(size) || 15;
  return icon(name).replace('<svg', `<svg width="${s}" height="${s}" style="width:${s}px;height:${s}px;flex:none"`);
}

/* requests: open in scope. V4.openRequests is not exported, so build it. */
function v4TdyOpenRequests() {
  const live = ['open', 'received', 'in_progress'];
  return Store.list('requests')
    .filter(r => V4.inScope(r) && live.indexOf(r.status) > -1)
    .sort((a, b) => String(a.dueBy || a.at || '').localeCompare(String(b.dueBy || b.at || '')));
}

/* four weekly reports per client, every month */
function v4TdyReports(clients) {
  const key = V4.monthKey(V4.today());
  let count = 0;
  clients.forEach(c => {
    count += Store.list('reports').filter(r =>
      String(r.clientId || r.client || '') === c.id &&
      V4.monthKey(r.periodStart || r.date) === key
    ).length;
  });
  const target = 4 * Math.max(1, clients.length);
  return { count, target, gap: Math.max(0, target - count) };
}

/* one compact row in the right-hand panel */
function v4TdySideRow(o) {
  const tag = o.tag || '';
  return `<div class="v4-side-row" style="padding:0;gap:0">
    <a href="#${esc(o.href)}" style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;min-height:52px;padding:10px 8px;border-radius:12px">
      <span class="v4-side-row__d"${o.icon ? ' aria-hidden="true"' : ''}>${o.icon ? v4TdyIco(o.icon, 15) : esc(o.day)}</span>
      <span class="v4-side-row__m"><b>${esc(o.title)}</b><span>${esc(o.meta)}</span></span>
    </a>
    ${tag ? `<span class="v4-side-row__s">${tag}</span>` : ''}
  </div>`;
}

/* seven days, Saturday first, each with up to three entries */
function v4TdyWeek(days) {
  const all = STATE.scope === 'all';
  const today = V4.today();
  const items = V4.items();
  const shoots = V4.shoots();
  const tasks = V4.tasks();

  return `<div class="v4-week">${days.map(iso => {
    const month = V4.monthKey(iso);
    const isToday = iso === today;
    const d = dparts(iso).d;
    const dayShoots = shoots.filter(s => s.date === iso && s.status !== 'canceled');
    const dayItems = items.filter(i => i.date === iso && i.status !== 'published');
    const dayTasks = tasks.filter(t => (t.due || t.date) === iso && t.status !== 'done');

    const entries = []
      .concat(dayShoots.map(s => ({
        kind: 'shoot',
        label: `${s.time ? s.time + ' · ' : ''}${L(s.place)}`,
        client: s.client,
        href: `/calendar?month=${month}`
      })))
      .concat(dayItems.map(i => ({
        kind: 'item',
        label: L(i.title),
        client: i.client,
        href: `/item/${i.id}`
      })))
      .concat(dayTasks.map(t => ({
        kind: 'task',
        label: L(t.title),
        client: t.client,
        href: `/calendar?month=${month}`
      })));

    const shown = entries.slice(0, 3);
    const more = entries.length - shown.length;

    return `<div class="v4-wd${isToday ? ' is-today' : ''}" style="position:relative">
      <a href="#/calendar?month=${month}" aria-label="${esc(T('تقويم', 'Calendar') + ' · ' + dateLong(iso))}"
        style="position:absolute;inset:0;z-index:0;border-radius:12px"${isToday ? ' aria-current="date"' : ''}></a>
      <span class="v4-wd__h" style="position:relative;z-index:1;min-height:36px;align-items:center;pointer-events:none">
        <span>${esc(dayName(iso))}</span><b>${d}</b>
      </span>
      ${shown.map(e => {
        const c = all ? v4Client(e.client) : null;
        const tone = e.kind === 'shoot' ? ' v4-wd__e--shoot' : e.kind === 'task' ? ' v4-wd__e--task' : '';
        return `<button type="button" class="v4-wd__e${tone}" data-go="${esc(e.href)}"
          style="position:relative;z-index:1;display:flex;align-items:center;gap:4px;min-height:44px;padding-block:4px"
          title="${esc(e.label)}">
          ${c ? `<span style="flex:none;font-weight:700;color:var(--ink-faint);font-size:8px;letter-spacing:.02em">${esc(c.tag || '')}</span>` : ''}
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(e.label)}</span>
        </button>`;
      }).join('')}
      ${more > 0 ? `<span class="v4-wd__more" style="pointer-events:none">+${num(more)}</span>` : ''}
      ${!entries.length ? `<span class="v4-wd__more" aria-hidden="true" style="pointer-events:none">—</span>` : ''}
    </div>`;
  }).join('')}</div>`;
}

/* ---------- the screen ---------- */
VIEWS.today = function () {
  const today = V4.today();
  const clients = V4.scopeClients();
  const items = V4.items();
  const shoots = V4.shoots();
  const tasks = V4.tasks();

  /* ---------- no client: the one legitimate dead end ---------- */
  if (!clients.length) {
    return {
      html: `${pageHead({
        title: T('اليوم', 'Today'),
        lead: T('لا عميل في نطاقك بعد.', 'There is no client in your scope yet.')
      })}
      <div class="v4-empty">
        <b>${T('أول عميل يفتح اليوم والمحتوى والتقارير.', 'The first client opens today, content and reports.')}</b>
        <span>${T('أنشئ عميلًا واحدًا؛ بقية الشاشات تتبع.', 'Create one client; the rest of the screens follow.')}</span>
        <button type="button" class="btn" data-act="client-new" style="width:fit-content;margin-block-start:8px">${icon('plus')} ${T('عميل جديد', 'New client')}</button>
      </div>`,
      next: { label: T('أضف أول عميل', 'Add the first client'), act: 'client-new' }
    };
  }

  /* ---------- no work yet ---------- */
  if (!items.length && !shoots.length && !tasks.length) {
    return {
      html: `${pageHead({
        title: T('اليوم', 'Today'),
        lead: T('النطاق جاهز، والعمل لم يبدأ.', 'The scope is ready; the work has not started.'),
        meta: `<span>${esc(dateLong(today))}</span><span class="topbar__sep"></span><span>${esc(V4.clientName(clients[0].id))}</span>`
      })}
      <div class="v4-empty">
        <b>${T('لا محتوى ولا تصوير ولا مهام بعد.', 'No content, no shoots, no tasks yet.')}</b>
        <span>${T('ابدأ بعنصر واحد أو جلسة؛ اليوم يتبع الخطة، لا العكس.', 'Start with one item or one shoot; the day follows the plan, not the other way round.')}</span>
        <a class="btn" href="#/content" style="width:fit-content;margin-block-start:8px">${icon('layers')} ${T('افتح المحتوى', 'Open content')}</a>
      </div>`,
      next: { label: T('افتح المحتوى', 'Open content'), to: '/content' }
    };
  }

  /* ---------- numbers ---------- */
  const waiting = V4.waiting().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const review = waiting.filter(i => i.status === 'client_review');
  const changes = waiting.filter(i => i.status === 'changes');
  const late = V4.late().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const openReqs = v4TdyOpenRequests();
  const nextShoot = V4.nextShoot();
  const reports = v4TdyReports(clients);

  /* ---------- hero sentence ---------- */
  const sentence = waiting.length
    ? (T(`${num(waiting.length)} ${waiting.length === 1 ? 'عنصر' : 'عناصر'} تنتظر قرارك`,
        `${num(waiting.length)} ${waiting.length === 1 ? 'item waits' : 'items wait'} on your decision`) +
      (changes.length ? T(`، ${num(changes.length)} عادت للتعديل`, `, ${num(changes.length)} back for changes`) : '') +
      (STATE.scope === 'all' ? T(`، عبر ${num(clients.length)} ${clients.length === 1 ? 'عميل' : 'عملاء'}`, `, across ${num(clients.length)} clients`) : '') +
      (late.length ? T(`، و${num(late.length)} متأخرة`, `, ${num(late.length)} past their date`) : '') + '.')
    : (STATE.scope === 'all'
      ? T(`لا شيء ينتظر قرارك عبر ${num(clients.length)} ${clients.length === 1 ? 'عميل' : 'عملاء'}.`,
        `Nothing waits on you across ${num(clients.length)} clients.`)
      : T('لا شيء ينتظر قرارك الآن.', 'Nothing waits on you right now.'));

  /* ---------- hero ---------- */
  const heroRows = [
    `<div class="v4-today-hero__row"><span>${T('تصوير قادم', 'Next shoot')}${nextShoot && nextShoot.time ? ` · ${esc(nextShoot.time)}` : ''}</span>
      <b>${nextShoot ? esc(dateShort(nextShoot.date)) : esc(T('لا شيء', 'None'))}</b></div>`,
    `<div class="v4-today-hero__row"><span>${T('طلبات مفتوحة', 'Open requests')}</span><b>${num(openReqs.length)}</b></div>`,
    `<div class="v4-today-hero__row"><span>${T(`تقارير هذا الشهر · من ${num(reports.target)}`, `Reports this month · of ${num(reports.target)}`)}</span><b>${num(reports.count)}</b></div>`
  ].join('');

  const hero = `<section class="v4-today-hero">
    <div class="stack-3">
      <span class="v4-today-hero__k">${T('بانتظار قرارك', 'Waiting on you')}</span>
      <div class="v4-today-hero__n">${num(waiting.length)}</div>
      <p class="v4-today-hero__b">${esc(sentence)}</p>
      <a class="btn btn--light btn--sm" href="#/content?filter=client_review" style="width:fit-content;margin-block-start:6px">${T('افتح الطابور', 'Open the queue')}</a>
    </div>
    <div class="v4-today-hero__side">${heroRows}</div>
  </section>`;

  /* ---------- queue: four doors out ---------- */
  const queue = [
    { n: review.length, label: T('بانتظار الموافقة', 'Awaiting approval'), hint: T('عند العميل الآن', 'with the client now'), ico: 'eye', to: '/content?filter=client_review' },
    { n: changes.length, label: T('بحاجة تعديل', 'Needs changes'), hint: T('عادت من العميل', 'back from the client'), ico: 'edit', to: '/content?filter=changes' },
    { n: late.length, label: T('متأخرة', 'Late'), hint: T('فات موعدها', 'past their date'), ico: 'clock', to: '/content?filter=late' },
    { n: reports.gap, label: T('تقارير ناقصة', 'Reports missing'), hint: T(`من ${num(reports.target)} هذا الشهر`, `of ${num(reports.target)} this month`), ico: 'trend', to: '/reports' }
  ];
  const queueHTML = `<div class="v4-queue">${queue.map(q => {
    const tone = q.n === 0 ? 'clear' : (q.ico === 'clock' || q.ico === 'trend' ? 'urgent' : 'warn');
    return `<button type="button" class="v4-q v4-q--${tone}" data-go="${esc(q.to)}">
      <span class="v4-q__t">${v4TdyIco(q.ico, 15)}${esc(q.label)}</span>
      <span class="v4-q__n">${num(q.n)}</span>
      <span class="v4-q__h">${esc(q.hint)}</span>
    </button>`;
  }).join('')}</div>`;

  /* ---------- week ---------- */
  const weekStart = V4.weekStart(today);
  const days = [0, 1, 2, 3, 4, 5, 6].map(n => V4.addDays(weekStart, n));

  /* ---------- side panel ---------- */
  const waitingRows = waiting.slice(0, 5).map(i => v4TdySideRow({
    href: `/item/${i.id}`,
    day: dparts(i.date || today).d,
    title: L(i.title),
    meta: `${L(st(i.status).t)} · ${dateShort(i.date || today)}`,
    tag: STATE.scope === 'all' ? V4.clientTag(i.client) : ''
  })).join('');

  const shootRows = shoots
    .filter(s => s.status !== 'canceled' && s.status !== 'done' && String(s.date || '') >= today)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 3)
    .map(s => v4TdySideRow({
      href: `/calendar?month=${V4.monthKey(s.date)}`,
      day: dparts(s.date).d,
      title: L(s.place),
      meta: `${dateShort(s.date)}${s.time ? ' · ' + s.time : ''}`,
      tag: STATE.scope === 'all' ? V4.clientTag(s.client) : ''
    })).join('');

  const requestRows = openReqs.slice(0, 5).map(r => v4TdySideRow({
    href: '/requests',
    icon: 'mail',
    title: L(r.title),
    meta: `${dateShort(r.at || today)}${r.dueBy ? ` · ${T('مستحق', 'due')} ${dateShort(r.dueBy)}` : ''}`,
    tag: STATE.scope === 'all' ? V4.clientTag(r.client) : ''
  })).join('');

  const panelHead = (title, n) => `<div class="row" style="gap:8px;margin-block-end:6px">
    <h2 class="title" style="font-size:.95rem">${title}</h2>
    <span class="micro">${num(n)}</span>
  </div>`;

  const panel = `<aside class="stack-5">
    <section>
      ${panelHead(T('بانتظار قرارك', 'Waiting on you'), waiting.length)}
      <div class="v4-side-list">${waitingRows || `<p class="small muted">${T('لا شيء ينتظرك.', 'Nothing waits on you.')}</p>`}</div>
    </section>
    <section>
      ${panelHead(T('تصوير قادم', 'Upcoming shoots'), shoots.filter(s => String(s.date || '') >= today && s.status !== 'canceled').length)}
      <div class="v4-side-list">${shootRows || `<p class="small muted">${T('لا جلسات مجدولة.', 'No shoots scheduled.')}</p>`}</div>
    </section>
    <section>
      ${panelHead(T('طلبات مفتوحة', 'Open requests'), openReqs.length)}
      <div class="v4-side-list">${requestRows || `<p class="small muted">${T('لا طلبات مفتوحة.', 'No open requests.')}</p>`}</div>
    </section>
  </aside>`;

  /* ---------- head ---------- */
  const scopeMeta = STATE.scope === 'all'
    ? `<span>${num(clients.length)} ${T('عملاء', 'clients')}</span>`
    : `<span>${esc(V4.clientName(clients[0].id))}</span>`;

  const html = `
    ${pageHead({
      title: T('اليوم', 'Today'),
      lead: T('سؤال واحد: ما الخطوة الآن؟', 'One question: what is the next move?'),
      meta: `<span>${esc(dateLong(today))}</span><span class="topbar__sep"></span>${scopeMeta}`
    })}
    ${hero}
    ${queueHTML}
    <div class="v4-today-grid">
      <div class="stack-4">
        <div class="row-between">
          <h2 class="title" style="font-size:1.05rem">${T('هذا الأسبوع', 'This week')}</h2>
          <span class="micro">${esc(dateShort(weekStart))} — ${esc(dateShort(V4.addDays(weekStart, 6)))}</span>
        </div>
        ${v4TdyWeek(days)}
      </div>
      ${panel}
    </div>`;

  /* ---------- next ---------- */
  let next;
  if (waiting.length) next = { label: T(`افتح «${L(waiting[0].title)}»`, `Open “${L(waiting[0].title)}”`), to: '/item/' + waiting[0].id };
  else if (openReqs.length) next = { label: T(`راجع «${L(openReqs[0].title)}»`, `Review “${L(openReqs[0].title)}”`), to: '/requests' };
  else if (nextShoot) next = { label: T('جلسة التصوير القادمة', 'The next shoot'), to: '/calendar' };
  else next = { label: T('افتح المحتوى', 'Open content'), to: '/content' };

  return { html, next };
};
