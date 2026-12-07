/* ============================================================
   MOZ OS v4 — calendar
   One calendar over content items, shoot visits and tasks.
   All clients → week lanes, one row per client.
   One client  → month grid plus the day panel.
   Classic script: no modules, no build. VIEWS.calendar + ACTIONS.
   ============================================================ */

(function () {
  'use strict';

  /* 44px targets, RTL-first, no new colours. */
  const V4_CAL_CSS = `
.v4-cal-tools{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-block:4px 16px}
.v4-cal-tools__end{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.v4-cal__nav{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.v4-cal__nav .btn{height:44px;min-width:44px;padding:0 12px;font-size:12px}
.v4-cal__nav .btn--icon{width:44px;padding:0;border-radius:50%}
.v4-cal-flip{transform:scaleX(-1)}
.v4-cal-label{font-size:13.5px;font-weight:600;min-width:150px;text-align:center;font-variant-numeric:tabular-nums}
.v4-cal-tools .seg__b{height:44px}
.v4-cal-chips{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-block-end:14px}
.v4-cal-chips .v4-ctag{height:44px;padding:0 12px 0 6px;font-size:12px}
.v4-cal-chips .v4-ctag__t{width:26px;height:26px;font-size:9px}
.v4-cal-chips .v4-ctag__n{max-width:170px}
.v4-cal-chips .chip{height:44px;background:var(--paper-2)}
.v4-cal-note{display:flex;align-items:flex-start;gap:8px;font-size:12px;line-height:1.5;color:var(--ink-soft);max-width:76ch;margin:0 0 14px}
.v4-cal-note svg{width:15px;height:15px;flex:none;margin-block-start:2px}
.v4-lane__k{margin-inline-start:auto;font-size:10px;color:var(--ink-faint);font-variant-numeric:tabular-nums}
.v4-lane__c{min-height:44px}
.v4-lanes__h b{display:block;font-family:var(--font-num);font-size:12px;font-weight:500;color:var(--ink);margin-block-start:2px}
.v4-lanes__h.is-today{color:var(--violet)}
.v4-lanes__h.is-today b{color:var(--violet)}
.v4-lane__d{gap:4px}
.v4-lane__d .v4-ev{flex-direction:column;align-items:flex-start;justify-content:center;gap:1px;min-height:44px;padding:5px 7px;border-radius:8px;width:100%;background:transparent;text-align:start}
.v4-lane__d .v4-ev:hover{background:var(--paper-3)}
.v4-ev__k{display:flex;align-items:center;gap:4px;width:100%;font-size:9px;color:var(--ink-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v4-ev__t{width:100%;font-size:10.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v4-cal-more,.v4-cal-addday{min-height:44px;border-radius:8px;font-size:10.5px;color:var(--ink-soft);display:flex;align-items:center;justify-content:center;gap:4px;width:100%;background:rgba(11,11,11,.03)}
.v4-cal-addday{flex:1}
.v4-cal-more:hover,.v4-cal-addday:hover{background:var(--paper-3);color:var(--ink)}
.v4-cal-addday svg{width:15px;height:15px}
.v4-cal-dayadd{display:flex;gap:8px;flex-wrap:wrap;margin-block-start:12px}
.v4-cal-row{min-height:44px;align-items:center}
.v4-cal-row .r__arrow{opacity:1;transform:none;margin-inline-start:auto}
.v4-cal-row .pill{flex:none}
.v4-cal-row .v4-day__t{flex:1}
.v4-cal-tagtext{font-size:8.5px;font-weight:700;color:var(--ink-faint);letter-spacing:.04em;margin-inline-end:4px;flex:none}
.cal__d{text-align:start}
.cal__d:hover{background:var(--paper-3)}
.cal__d--out:hover{background:transparent}
.cal__d.is-sel{outline:2px solid var(--ink);outline-offset:-2px}
.cal__i{min-width:0}
.cal__i>.cal__m{flex:none}
.cal__i-t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.v4-cal-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.v4-cal-sum>div{display:flex;flex-direction:column;gap:3px;padding:10px;border-radius:10px;background:var(--paper)}
.v4-cal-sum b{font-family:var(--font-num);font-size:1.25rem;font-weight:500;line-height:1}
.v4-cal-sum span{font-size:10.5px;color:var(--ink-soft)}
.v4-cal-choice{display:flex;align-items:center;gap:14px;width:100%;min-height:68px;padding:12px 8px;border-radius:14px;text-align:start}
.v4-cal-choice:hover{background:var(--paper-2)}
.v4-cal-choice__i{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--sand);flex:none}
.v4-cal-choice__i svg{width:19px;height:19px}
.v4-cal-choice__t{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
.v4-cal-choice__t b{font-size:14.5px;font-weight:600}
.v4-cal-choice__t span{font-size:12px;color:var(--ink-soft)}
.v4-cal-choice .r__arrow{opacity:1;transform:none}
`;

  /* ---------- state ---------- */
  let v4CalModeChosen = false;
  let v4CalModeScope = null;

  const v4CalPad = n => (n < 10 ? '0' : '') + n;
  const v4CalDayNum = iso => Number(String(iso).slice(8, 10)) || 1;

  function v4CalParse(iso) {
    const [y, m, d] = String(iso || '').split('-').map(Number);
    return new Date(y || 2026, (m || 1) - 1, d || 1);
  }

  function v4CalDate(v) {
    const s = String(v || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  }

  const V4_CAL_TASK_KINDS = [
    { value: 'meeting', ar: 'اجتماع', en: 'Meeting' },
    { value: 'shoot', ar: 'تصوير', en: 'Shoot' },
    { value: 'delivery', ar: 'تسليم', en: 'Delivery' },
    { value: 'task', ar: 'مهمة', en: 'Task' },
    { value: 'call', ar: 'اتصال', en: 'Call' },
    { value: 'other', ar: 'أخرى', en: 'Other' }
  ];
  const V4_CAL_SHOOT_STATUS = ['planned', 'done', 'canceled'];

  function v4CalTaskKind(key) {
    const k = V4_CAL_TASK_KINDS.find(x => x.value === key) || V4_CAL_TASK_KINDS[3];
    return T(k.ar, k.en);
  }
  function v4CalChannel(key) {
    return {
      reel: T('ريل', 'Reel'), carousel: T('كاروسيل', 'Carousel'),
      post: T('بوست', 'Post'), story: T('ستوري', 'Story')
    }[key] || T('منشور', 'Post');
  }
  function v4CalStatusText(key) {
    const s = STATUS[key];
    if (s) return L(s.t);
    /* local task columns that never made it into the shared status table */
    if (key === 'review') return T('مراجعة', 'Review');
    return '';
  }
  function v4CalColor(e) {
    if (e.late) return 'var(--red)';
    if (e.kind === 'shoot') return 'var(--amber)';
    if (e.kind === 'task') return 'var(--green)';
    return 'var(--violet)';
  }

  /* ---------- state defaults ---------- */
  function v4CalPickDay(month) {
    const today = V4.today();
    return V4.monthKey(today) === month ? today : `${month}-01`;
  }
  function v4CalMonthOfWeek(ws) {
    return V4.monthKey(V4.addDays(ws, 3));
  }
  function v4CalEnsure(route) {
    const today = V4.today();
    if (!STATE.calWeek) STATE.calWeek = V4.weekStart(today);
    if (!STATE.calMonth) STATE.calMonth = V4.monthKey(today);
    if (!STATE.calDay) STATE.calDay = today;

    /* a deep link picks the view, and keeps it until the user chooses again */
    const q = (route && route.query) || (STATE.route && STATE.route.query) || {};
    if (!v4CalModeChosen && q.mode) {
      STATE.calMode = q.mode === 'month' ? 'month' : 'week';
      v4CalModeChosen = true;
      v4CalModeScope = STATE.scope;
    }

    if (!v4CalModeChosen && v4CalModeScope !== STATE.scope) {
      STATE.calMode = STATE.scope === 'all' ? 'week' : 'month';
      v4CalModeScope = STATE.scope;
      if (STATE.calMode === 'week') STATE.calWeek = V4.weekStart(STATE.calDay || today);
    }
    if (STATE.calMode === 'week') {
      STATE.calMonth = v4CalMonthOfWeek(STATE.calWeek);
    } else if (V4.monthKey(STATE.calDay) !== STATE.calMonth) {
      STATE.calDay = v4CalPickDay(STATE.calMonth);
    }
  }
  function v4CalSaveUI() {
    if (typeof v4SaveUI === 'function') v4SaveUI();
  }

  /* ---------- entries: one shape for three records ---------- */
  function v4CalEntries() {
    const today = V4.today();
    const out = [];

    V4.items().forEach(i => {
      const date = v4CalDate(i.date);
      if (!date) return;
      out.push({
        kind: 'item', id: i.id, client: i.client, date, time: '',
        title: L(i.title) || T('عنصر', 'Item'),
        status: i.status, channel: i.channel || 'post',
        late: date < today && ['published', 'approved', 'scheduled'].indexOf(i.status) < 0
      });
    });

    V4.shoots().forEach(s => {
      const date = v4CalDate(s.date);
      if (!date) return;
      out.push({
        kind: 'shoot', id: s.id, client: s.client, date, time: s.time || '',
        title: L(s.place) || T('زيارة تصوير', 'Shoot visit'),
        status: s.status || 'planned', place: L(s.place) || '',
        late: date < today && (s.status === 'planned' || !s.status)
      });
    });

    V4.tasks().forEach(t => {
      const date = v4CalDate(t.date || t.due);
      if (!date) return;
      out.push({
        kind: 'task', id: t.id, client: t.client, date, time: '',
        title: L(t.title) || T('مهمة', 'Task'),
        status: t.status || 'todo', taskKind: t.kind || 'task',
        late: date < today && t.status !== 'done'
      });
    });

    return out;
  }

  function v4CalSort(a, b) {
    const ta = a.time || '99:99';
    const tb = b.time || '99:99';
    if (ta !== tb) return ta < tb ? -1 : 1;
    const rank = { shoot: 0, item: 1, task: 2 };
    if (rank[a.kind] !== rank[b.kind]) return rank[a.kind] - rank[b.kind];
    return String(a.title).localeCompare(String(b.title), 'ar');
  }

  function v4CalGroup(entries) {
    const map = {};
    entries.forEach(e => {
      if (!map[e.date]) map[e.date] = [];
      map[e.date].push(e);
    });
    Object.keys(map).forEach(k => map[k].sort(v4CalSort));
    return map;
  }

  function v4CalScopeLabel() {
    return STATE.scope === 'all' ? T('كل العملاء', 'All clients') : V4.clientName(STATE.scope);
  }

  function v4CalClientShort(id) {
    const c = typeof CLIENTS !== 'undefined' ? CLIENTS[id] : null;
    if (!c) return '—';
    return c.tag || String(L(c.name) || '—').slice(0, 2);
  }

  function v4CalMeta(e) {
    const bits = [];
    if (e.kind === 'shoot' && e.time) bits.push(e.time);
    if (e.kind === 'item') bits.push(v4CalChannel(e.channel));
    if (e.kind === 'task') bits.push(v4CalTaskKind(e.taskKind));
    if (e.late) bits.push(T('متأخر', 'Late'));
    return bits.filter(Boolean).join(' · ');
  }

  function v4CalPill(e) {
    if (STATUS[e.status]) return statusPill(e.status);
    if (e.status === 'review') {
      return `<span class="pill pill--violet"><span class="dot"></span>${T('مراجعة', 'Review')}</span>`;
    }
    return '';
  }

  /* ---------- shared bits ---------- */
  function v4CalLegend() {
    const row = (colour, label) => `<span class="cal__lg"><i class="cal__m" style="background:${colour}"></i>${esc(label)}</span>`;
    return `<div class="cal__legend" style="margin-block-start:16px">
      ${row('var(--violet)', T('منشور', 'Post'))}
      ${row('var(--amber)', T('تصوير', 'Shoot'))}
      ${row('var(--green)', T('مهمة', 'Task'))}
      ${row('var(--red)', T('متأخر', 'Late'))}
    </div>`;
  }

  function v4CalChips(clients) {
    if (!clients.length) return '';
    return `<div class="v4-cal-chips">
      ${V4.clientPicker({ value: STATE.scope })}
      <span class="micro">${T('اختر عميلًا لعرض شهره الكامل.', 'Pick a client for its full month.')}</span>
    </div>`;
  }

  function v4CalEmptyClients() {
    return `<div class="empty">
      <div class="empty__t">${T('لا عميل في هذا النطاق.', 'No client in this scope.')}</div>
      <div class="empty__b">${T('أضف عميلًا أولًا، ثم يعود التقويم ليعمل.', 'Add a client first, then the calendar has work to hold.')}</div>
      ${V4.clientPicker({ value: STATE.scope })}
    </div>`;
  }

  /* ---------- week lanes (all clients) ---------- */
  function v4CalLaneEvent(e) {
    const meta = e.kind === 'shoot'
      ? (e.time || T('تصوير', 'Shoot'))
      : e.kind === 'item' ? v4CalChannel(e.channel) : v4CalTaskKind(e.taskKind);
    const inner = `<span class="v4-ev__k"><i class="v4-ev__m"></i>${esc(meta)}</span>
      <span class="v4-ev__t">${esc(e.title)}</span>`;
    const cls = `v4-ev v4-ev--${e.kind}${e.late ? ' v4-ev--late' : ''}`;
    if (e.kind === 'item') {
      return `<a class="${cls}" href="#/item/${esc(e.id)}" title="${esc(e.title)}">${inner}</a>`;
    }
    return `<button type="button" class="${cls}" data-act="v4-cal-${e.kind}-edit" data-arg="${esc(e.id)}" title="${esc(e.title)}">${inner}</button>`;
  }

  function v4CalLaneCell(iso, client, list, today) {
    const more = Math.max(0, list.length - 2);
    return `<div class="v4-lane__d${list.length ? '' : ' is-empty'}${iso === today ? ' is-today' : ''}">
      ${list.slice(0, 2).map(v4CalLaneEvent).join('')}
      ${more ? `<button type="button" class="v4-cal-more" data-act="v4-cal-day-sheet" data-arg="${iso}" data-client="${esc(client.id)}" aria-label="${esc(T('اعرض اليوم كاملًا', 'Show the whole day'))}">+${more}</button>` : ''}
      ${list.length ? '' : `<button type="button" class="v4-cal-addday" data-act="v4-cal-day-sheet" data-arg="${iso}" data-client="${esc(client.id)}" aria-label="${esc(T('أضف في هذا اليوم', 'Add on this day'))}">${icon('plus')}</button>`}
    </div>`;
  }

  function v4CalWeekView(byDate, clients) {
    const days = Array.from({ length: 7 }, (_, i) => V4.addDays(STATE.calWeek, i));
    const today = V4.today();
    const countFor = id => days.reduce((n, iso) =>
      n + (byDate[iso] || []).filter(e => e.client === id).length, 0);
    const withEntries = clients.filter(c => countFor(c.id) > 0);
    let rowClients;
    if (STATE.scope === 'all') {
      rowClients = clients.length > 12
        ? withEntries.slice(0, 12)
        : (withEntries.length ? withEntries : clients.slice(0, 12));
    } else {
      rowClients = clients.slice(0, 1);
    }

    const head = `<div class="v4-lanes__head">
      <div class="v4-lanes__h v4-lanes__h--c">${T('العميل', 'Client')}</div>
      ${days.map(iso => `<div class="v4-lanes__h${iso === today ? ' is-today' : ''}">
        ${esc(dayInitial(iso))}<b>${v4CalDayNum(iso)}</b>
      </div>`).join('')}
    </div>`;

    const rows = rowClients.map(c => `<div class="v4-lanes__row">
      <button type="button" class="v4-lane__c" data-v4-scope="${esc(c.id)}" title="${esc(L(c.name))}">
        <span class="v4-lane__t" aria-hidden="true">${esc(v4CalClientShort(c.id))}</span>
        <span class="v4-lane__n">${esc(L(c.name))}</span>
        <span class="v4-lane__k">${countFor(c.id)}</span>
      </button>
      ${days.map(iso => v4CalLaneCell(iso, c, (byDate[iso] || []).filter(e => e.client === c.id), today)).join('')}
    </div>`).join('');

    if (!rows) {
      return `<div class="empty">
        <div class="empty__t">${T('لا شيء في هذا الأسبوع.', 'Nothing this week.')}</div>
        <div class="empty__b">${T('أضف زيارة أو مهمة، أو تحرك أسبوعًا.', 'Add a visit or a task, or move a week.')}</div>
      </div>`;
    }

    return `<div class="v4-lanes">
      ${head}${rows}
      <div class="v4-lanes__legend">
        <span>${T('صف لكل عميل، سبعة أيام من السبت إلى الجمعة.', 'One row per client, seven days from Saturday to Friday.')}</span>
      </div>
    </div>`;
  }

  /* ---------- month grid (one client, or all clients) ---------- */
  function v4CalMonthCell(iso, day, list) {
    const items = list.filter(e => e.kind === 'item');
    const shoots = list.filter(e => e.kind === 'shoot');
    const tasks = list.filter(e => e.kind === 'task');
    const today = V4.today();
    const sel = iso === STATE.calDay;
    const shownItems = items.slice(0, 2);
    const shownShoots = shoots.slice(0, 3);
    const shownTasks = tasks.slice(0, 3);
    const hidden = list.length - shownItems.length - shownShoots.length - shownTasks.length;
    const prefix = e => STATE.scope === 'all'
      ? `<b class="v4-cal-tagtext">${esc(v4CalClientShort(e.client))}</b>`
      : '';

    const itemLines = shownItems.map(e =>
      `<span class="cal__i"><i class="cal__m" style="background:${v4CalColor(e)}"></i>${prefix(e)}<span class="cal__i-t">${esc(e.title)}</span></span>`
    ).join('');
    const marks = shownShoots.concat(shownTasks).map(e =>
      `<i class="cal__m" title="${esc((STATE.scope === 'all' ? v4CalClientShort(e.client) + ' · ' : '') + e.title)}" style="background:${v4CalColor(e)}"></i>`
    ).join('');
    const body = `${itemLines}${marks ? `<span class="cal__marks">${marks}</span>` : ''}${hidden > 0 ? `<span class="cal__more">+${hidden}</span>` : ''}`;

    const label = list.length
      ? `${dateLong(iso)} — ${list.slice(0, 4).map(e => e.title).join('، ')}${list.length > 4 ? ` +${list.length - 4}` : ''}`
      : dateLong(iso);

    return `<button type="button" class="cal__d${list.length ? ' cal__d--has' : ''}${iso === today ? ' cal__d--today' : ''}${sel ? ' is-sel' : ''}"
      data-v4-cal-day="${iso}" aria-pressed="${sel ? 'true' : 'false'}"${iso === today ? ' aria-current="date"' : ''}
      aria-label="${esc(label)}">
      <span class="cal__n">${day}</span>
      <span class="cal__body">${body}</span>
    </button>`;
  }

  function v4CalMonthView(byDate, month) {
    const [y, m] = String(month).split('-').map(Number);
    const firstIso = `${month}-01`;
    const days = new Date(y, m, 0).getDate();
    const lead = (v4CalParse(firstIso).getDay() + 1) % 7;
    const total = Math.max(35, Math.ceil((lead + days) / 7) * 7);
    const week0 = V4.weekStart(firstIso);
    const heads = Array.from({ length: 7 }, (_, i) =>
      `<span class="cal__w">${esc(dayInitial(V4.addDays(week0, i)))}</span>`
    ).join('');

    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span class="cal__d cal__d--out" aria-hidden="true"></span>';
    for (let d = 1; d <= days; d++) {
      const iso = `${month}-${v4CalPad(d)}`;
      cells += v4CalMonthCell(iso, d, byDate[iso] || []);
    }
    const tail = total - lead - days;
    for (let i = 0; i < tail; i++) cells += '<span class="cal__d cal__d--out" aria-hidden="true"></span>';

    const count = Object.keys(byDate).reduce((n, iso) =>
      n + (V4.monthKey(iso) === month ? byDate[iso].length : 0), 0);

    return `<div class="cal-wrap" id="v4CalGrid">
      <div class="cal__head">
        <span class="title" style="font-size:1.1rem">${esc(V4.monthLabel(month))}</span>
        <span class="micro">${count} ${T('مدخلًا', 'entries')} · ${T('اختر يومًا لتفاصيله', 'Pick a day for its detail')}</span>
      </div>
      <div class="cal" role="group" aria-label="${esc(T('تقويم الشهر', 'Month calendar'))}">
        ${heads}${cells}
      </div>
    </div>`;
  }

  /* ---------- day rows + panel ---------- */
  function v4CalDayEntries(iso, clientId) {
    return v4CalEntries()
      .filter(e => e.date === iso && (!clientId || e.client === clientId))
      .sort(v4CalSort);
  }

  function v4CalDayRows(iso, clientId) {
    const list = v4CalDayEntries(iso, clientId);
    if (!list.length) {
      return `<p class="small muted" style="padding:8px 6px">${T('لا شيء في هذا اليوم.', 'Nothing on this day.')}</p>`;
    }
    return list.map(e => {
      const tag = STATE.scope === 'all'
        ? `<span class="v4-cal-tagtext">${esc(v4CalClientShort(e.client))}</span>`
        : '';
      const metaText = v4CalMeta(e);
      const metaLine = `${tag}${tag && metaText ? ' · ' : ''}${esc(metaText)}`;
      const inner = `<i class="v4-day__m" style="background:${v4CalColor(e)}"></i>
        <span class="v4-day__t"><b>${esc(e.title)}</b><span>${metaLine}</span></span>
        ${v4CalPill(e)}
        <span class="r__arrow">${icon('arrow')}</span>`;
      if (e.kind === 'item') {
        return `<a class="v4-day__r v4-cal-row" href="#/item/${esc(e.id)}">${inner}</a>`;
      }
      if (e.kind === 'shoot') {
        const s = Store.get('shoots', e.id);
        if (V4.canShoots()) {
          return `<button type="button" class="v4-day__r v4-cal-row" data-act="v4-cal-shoot-edit" data-arg="${esc(e.id)}">${inner}</button>`;
        }
        if (V4.isClientDoor() && s && s.status === 'planned' && !s.confirmedAt) {
          return `<div class="v4-day__r v4-cal-row">${inner}<button type="button" class="btn btn--sm" data-act="shoot-confirm" data-arg="${esc(e.id)}">${T('أكّد', 'Confirm')}</button></div>`;
        }
        return `<div class="v4-day__r v4-cal-row">${inner}</div>`;
      }
      return V4.canProduction()
        ? `<button type="button" class="v4-day__r v4-cal-row" data-act="v4-cal-task-edit" data-arg="${esc(e.id)}">${inner}</button>`
        : `<div class="v4-day__r v4-cal-row">${inner}</div>`;
    }).join('');
  }

  function v4CalDayPanel(iso) {
    const list = v4CalDayEntries(iso);
    const today = V4.today();
    return `<div class="v4-day">
      <div class="v4-day__h">
        <b>${esc(dayName(iso))} · ${esc(dateShort(iso))}</b>
        <span class="micro">${list.length ? `${list.length} ${T('مدخلات', 'entries')}` : T('فارغ', 'Empty')}</span>
      </div>
      ${iso === today ? `<span class="pill pill--violet" style="margin-block-end:8px">${T('اليوم', 'Today')}</span>` : ''}
      <div class="v4-day__list">${v4CalDayRows(iso)}</div>
      ${(V4.canShoots() || V4.canProduction()) ? `<div class="v4-cal-dayadd">
        ${V4.canShoots() ? `<button type="button" class="btn btn--sm btn--ghost" data-act="v4-cal-shoot-new" data-date="${iso}">${icon('calendar')} ${T('زيارة', 'Visit')}</button>` : ''}
        ${V4.canProduction() ? `<button type="button" class="btn btn--sm btn--ghost" data-act="v4-cal-task-new" data-date="${iso}">${icon('check')} ${T('مهمة', 'Task')}</button>` : ''}
      </div>` : ''}
    </div>`;
  }

  function v4CalMonthSummary(month) {
    const list = v4CalEntries().filter(e => V4.monthKey(e.date) === month);
    const n = kind => list.filter(e => e.kind === kind).length;
    return `<div class="v4-day">
      <div class="v4-day__h">
        <b>${T('هذا الشهر', 'This month')}</b>
        <span class="micro">${esc(V4.monthLabel(month))}</span>
      </div>
      <div class="v4-cal-sum">
        <div><b>${n('item')}</b><span>${T('منشور', 'Posts')}</span></div>
        <div><b>${n('shoot')}</b><span>${T('تصوير', 'Shoots')}</span></div>
        <div><b>${n('task')}</b><span>${T('مهام', 'Tasks')}</span></div>
      </div>
      <a class="btn btn--sm btn--ghost" data-go="/content" href="#/content" style="margin-block-start:12px;width:100%">${T('افتح المحتوى', 'Open content')}</a>
    </div>`;
  }

  function v4CalSideHTML() {
    return `${v4CalDayPanel(STATE.calDay)}${v4CalMonthSummary(STATE.calMonth)}`;
  }

  /* ---------- next ---------- */
  function v4CalNext(entries) {
    const today = V4.today();
    const todays = entries.filter(e => e.date === today).sort(v4CalSort);
    if (todays.length) {
      const e = todays[0];
      if (e.kind === 'item') {
        return { label: e.title, to: '/item/' + e.id };
      }
      if (e.kind === 'shoot') {
        const s = Store.get('shoots', e.id);
        if (V4.isClientDoor() && s && s.status === 'planned' && !s.confirmedAt) {
          return { label: `${dateShort(s.date)} · ${s.place ? L(s.place) : T('تصوير', 'Shoot')}`, act: 'shoot-confirm', arg: s.id };
        }
        if (V4.canShoots()) return { label: `${dateShort(s.date)} · ${s.place ? L(s.place) : T('تصوير', 'Shoot')}`, act: 'v4-cal-shoot-edit', arg: s.id };
        return { label: T('افتح اليوم', 'Open Today'), to: '/today' };
      }
      if (V4.canProduction()) return { label: `${e.time ? e.time + ' · ' : ''}${e.title}`, act: 'v4-cal-task-edit', arg: e.id };
      return { label: T('افتح اليوم', 'Open Today'), to: '/today' };
    }
    const shoot = entries
      .filter(e => e.kind === 'shoot' && e.date > today && e.status !== 'canceled' && e.status !== 'done')
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))[0];
    if (shoot) {
      const s = Store.get('shoots', shoot.id);
      if (V4.isClientDoor() && s && s.status === 'planned' && !s.confirmedAt) {
        return { label: `${dateShort(shoot.date)} · ${shoot.title}`, act: 'shoot-confirm', arg: shoot.id };
      }
      if (V4.canShoots()) return { label: `${dateShort(shoot.date)} · ${shoot.title}`, act: 'v4-cal-shoot-edit', arg: shoot.id };
    }
    if (V4.canProduction()) return { label: T('أضف مهمة لهذا اليوم', 'Add a task for today'), act: 'v4-cal-task-new' };
    return { label: T('افتح اليوم', 'Open Today'), to: '/today' };
  }

  /* ---------- toolbar ---------- */
  function v4CalNavHTML(entries) {
    const mode = STATE.calMode;
    const rtl = I18N.dir === 'rtl';
    const weekEnd = V4.addDays(STATE.calWeek, 6);
    const visible = entries.filter(e => mode === 'week'
      ? (e.date >= STATE.calWeek && e.date <= weekEnd)
      : V4.monthKey(e.date) === STATE.calMonth).length;
    const label = mode === 'month'
      ? V4.monthLabel(STATE.calMonth)
      : `${dateShort(STATE.calWeek)} — ${dateShort(weekEnd)}`;
    const prevLabel = mode === 'month' ? T('الشهر السابق', 'Previous month') : T('الأسبوع السابق', 'Previous week');
    const nextLabel = mode === 'month' ? T('الشهر التالي', 'Next month') : T('الأسبوع التالي', 'Next week');

    return `<div class="v4-cal-tools">
      <div class="v4-cal__nav">
        <button type="button" class="btn btn--ghost btn--icon" data-act="v4-cal-prev" aria-label="${esc(prevLabel)}" title="${esc(prevLabel)}">
          ${icon('arrow', rtl ? '' : 'v4-cal-flip')}
        </button>
        <span class="v4-cal-label">${esc(label)}</span>
        <button type="button" class="btn btn--ghost btn--icon" data-act="v4-cal-next" aria-label="${esc(nextLabel)}" title="${esc(nextLabel)}">
          ${icon('arrow', rtl ? 'v4-cal-flip' : '')}
        </button>
        <button type="button" class="btn btn--sm btn--ghost" data-act="v4-cal-today">${T('اليوم', 'Today')}</button>
        <div class="seg" role="group" aria-label="${esc(T('عرض التقويم', 'Calendar view'))}">
          <button type="button" class="seg__b" data-act="v4-cal-mode" data-arg="week" aria-pressed="${mode === 'week' ? 'true' : 'false'}">${T('أسبوع', 'Week')}</button>
          <button type="button" class="seg__b" data-act="v4-cal-mode" data-arg="month" aria-pressed="${mode === 'month' ? 'true' : 'false'}">${T('شهر', 'Month')}</button>
        </div>
      </div>
      <div class="v4-cal-tools__end">
        <span class="micro">${visible} ${mode === 'week' ? T('هذا الأسبوع', 'this week') : T('هذا الشهر', 'this month')}</span>
        ${(V4.canContent() || V4.canShoots() || V4.canProduction())
          ? `<button type="button" class="btn" data-act="v4-cal-add">${icon('plus')} ${T('إضافة', 'Add')}</button>`
          : `<span class="micro">${T('عرض للقراءة', 'Read-only')}</span>`}
      </div>
    </div>`;
  }

  /* ============================================================
     the screen
     ============================================================ */
  VIEWS.calendar = function (route) {
    v4CalEnsure(route);

    const entries = v4CalEntries();
    const byDate = v4CalGroup(entries);
    const clients = V4.scopeClients();
    const mode = STATE.calMode;
    const month = STATE.calMonth;
    const monthEntries = entries.filter(e => V4.monthKey(e.date) === month);
    const monthCount = kind => monthEntries.filter(e => e.kind === kind).length;

    const head = pageHead({
      title: T('التقويم', 'Calendar'),
      lead: T('المحتوى والتصوير والمهام على تقويم واحد. الأسبوع يبدأ السبت، والعميل نطاق لا غرفة.',
        'Content, shoots and tasks on one calendar. Weeks start on Saturday, and a client is a scope, not a room.'),
      meta: `<span>${esc(v4CalScopeLabel())}</span>
        <span class="dot"></span>
        <span>${T('منشور', 'Posts')} <b class="num">${monthCount('item')}</b></span>
        <span>${T('تصوير', 'Shoots')} <b class="num">${monthCount('shoot')}</b></span>
        <span>${T('مهام', 'Tasks')} <b class="num">${monthCount('task')}</b></span>`,
      aside: v4Aside('', String(monthEntries.length), T('مدخلًا في هذا الشهر', 'entries this month'))
    });

    const note = mode === 'month' && STATE.scope === 'all'
      ? `<p class="v4-cal-note">${icon('alert')}<span>${T('عرض الشهر عبر كل العملاء يعمل، لكن خطوط الأسبوع أوضح: صف لكل عميل، وسبعة أيام في نظرة واحدة.',
        'A month across all clients works, but week lanes read clearer: one row per client, seven days in one look.')}</span></p>`
      : '';

    let body;
    if (!clients.length) {
      body = v4CalEmptyClients();
    } else if (mode === 'week') {
      body = v4CalWeekView(byDate, clients);
    } else {
      body = `<div class="v4-cal-shell">
        ${v4CalMonthView(byDate, month)}
        <aside class="v4-cal-side" id="v4CalSide">${v4CalSideHTML()}</aside>
      </div>`;
    }

    return {
      html: `<style>${V4_CAL_CSS}</style>
        ${head}
        ${v4CalNavHTML(entries)}
        ${v4CalChips(clients)}
        ${note}
        ${body}
        ${v4CalLegend()}`,
      next: v4CalNext(entries),
      mount(root) {
        const grid = root.querySelector('#v4CalGrid');
        const side = root.querySelector('#v4CalSide');
        if (!grid || !side) return;
        grid.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-v4-cal-day]');
          if (!btn) return;
          STATE.calDay = btn.dataset.v4CalDay;
          grid.querySelectorAll('[data-v4-cal-day]').forEach(b => {
            const on = b.dataset.v4CalDay === STATE.calDay;
            b.classList.toggle('is-sel', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          side.innerHTML = v4CalSideHTML();
          if (typeof bindNav === 'function') bindNav(side);
        });
      }
    };
  };

  /* ============================================================
     actions
     ============================================================ */
  ACTIONS['v4-cal-prev'] = function () {
    if (STATE.calMode === 'month') {
      STATE.calMonth = v4CalShiftMonth(STATE.calMonth, -1);
      STATE.calDay = v4CalPickDay(STATE.calMonth);
    } else {
      STATE.calWeek = V4.addDays(STATE.calWeek, -7);
      STATE.calMonth = v4CalMonthOfWeek(STATE.calWeek);
      v4CalKeepDayInWeek();
    }
    render();
  };

  ACTIONS['v4-cal-next'] = function () {
    if (STATE.calMode === 'month') {
      STATE.calMonth = v4CalShiftMonth(STATE.calMonth, 1);
      STATE.calDay = v4CalPickDay(STATE.calMonth);
    } else {
      STATE.calWeek = V4.addDays(STATE.calWeek, 7);
      STATE.calMonth = v4CalMonthOfWeek(STATE.calWeek);
      v4CalKeepDayInWeek();
    }
    render();
  };

  function v4CalKeepDayInWeek() {
    const last = V4.addDays(STATE.calWeek, 6);
    if (!STATE.calDay || STATE.calDay < STATE.calWeek || STATE.calDay > last) {
      STATE.calDay = STATE.calWeek;
    }
  }

  ACTIONS['v4-cal-today'] = function () {
    const today = V4.today();
    STATE.calWeek = V4.weekStart(today);
    STATE.calMonth = V4.monthKey(today);
    STATE.calDay = today;
    render();
  };

  ACTIONS['v4-cal-mode'] = function (el) {
    const mode = el && el.dataset && el.dataset.arg === 'month' ? 'month' : 'week';
    STATE.calMode = mode;
    v4CalModeChosen = true;
    if (mode === 'month') {
      STATE.calMonth = V4.monthKey(STATE.calDay);
      STATE.calDay = v4CalPickDay(STATE.calMonth);
    } else {
      STATE.calWeek = V4.weekStart(STATE.calDay);
      STATE.calMonth = v4CalMonthOfWeek(STATE.calWeek);
    }
    v4CalSaveUI();
    render();
  };

  function v4CalShiftMonth(key, delta) {
    const [y, m] = String(key).split('-').map(Number);
    const d = new Date(y, (m - 1) + delta, 1);
    return `${d.getFullYear()}-${v4CalPad(d.getMonth() + 1)}`;
  }

  /* ---------- add: one choice, three kinds ---------- */
  ACTIONS['v4-cal-add'] = function () {
    if (!(V4.canContent() || V4.canShoots() || V4.canProduction())) {
      toast(T('الإضافة ليست في نطاقك.', 'Adding is outside your grant.'));
      return;
    }
    const choice = (key, ic, title, sub) => `<button type="button" class="v4-cal-choice" data-choice="${key}">
      <span class="v4-cal-choice__i">${icon(ic)}</span>
      <span class="v4-cal-choice__t"><b>${esc(title)}</b><span>${esc(sub)}</span></span>
      <span class="r__arrow">${icon('arrow')}</span>
    </button>`;

    const body = `<div class="rows">
      ${V4.canContent() ? choice('item', 'layers', T('منشور', 'A post'), T('عنصر محتوى بموعد نشر، من شاشة المحتوى.', 'A content item with a publish date, from Content.')) : ''}
      ${V4.canShoots() ? choice('shoot', 'calendar', T('زيارة تصوير', 'A shoot visit'), T('موعد ومكان وفريق. الإشعار خطوة ثانية.', 'Slot, place and crew. Notice comes after.')) : ''}
      ${V4.canProduction() ? choice('task', 'check', T('مهمة', 'A task'), T('اجتماع أو تسليم أو اتصال، بلا محتوى.', 'A meeting, a delivery or a call, without content.')) : ''}
    </div>`;

    openSheet({
      title: T('إضافة', 'Add'),
      sub: T('ثلاثة أنواع فقط، على هذا اليوم.', 'Three kinds only, on this day.'),
      body,
      foot: `<button type="button" class="btn btn--ghost" data-close>${T('إغلاق', 'Close')}</button>`,
      onMount(layer, close) {
        layer.querySelectorAll('[data-choice]').forEach(b => b.addEventListener('click', () => {
          const kind = b.dataset.choice;
          close();
          setTimeout(() => {
            if (kind === 'shoot') { ACTIONS['v4-cal-shoot-new']({ dataset: {} }); return; }
            if (kind === 'task') { ACTIONS['v4-cal-task-new']({ dataset: {} }); return; }
            if (typeof ACTIONS['v4-item-new'] === 'function') ACTIONS['v4-item-new']({ dataset: {} });
            else V4.go('/content');
          }, 190);
        }));
      }
    });
  };

  /* ---------- day sheet (week lanes) ---------- */
  ACTIONS['v4-cal-day-sheet'] = function (el) {
    const ds = (el && el.dataset) || {};
    const iso = ds.arg || STATE.calDay;
    const clientId = ds.client || '';
    const body = `<div class="v4-day__list">${v4CalDayRows(iso, clientId)}</div>`;
    openSheet({
      title: `${dayName(iso)} · ${dateShort(iso)}`,
      sub: clientId ? `${V4.clientName(clientId)} · ${dateLong(iso)}` : `${v4CalScopeLabel()} · ${dateLong(iso)}`,
      body,
      foot: `${V4.canShoots() ? `<button type="button" class="btn btn--sm btn--ghost" data-day-act="shoot">${icon('calendar')} ${T('زيارة تصوير', 'Shoot visit')}</button>` : ''}
        ${V4.canProduction() ? `<button type="button" class="btn btn--sm btn--ghost" data-day-act="task">${icon('check')} ${T('مهمة', 'Task')}</button>` : ''}`,
      onMount(layer, close) {
        layer.querySelectorAll('[data-day-act]').forEach(b => b.addEventListener('click', () => {
          const act = b.dataset.dayAct === 'shoot' ? 'v4-cal-shoot-new' : 'v4-cal-task-new';
          close();
          setTimeout(() => ACTIONS[act]({ dataset: { date: iso, client: clientId } }), 190);
        }));
      }
    });
  };

  /* ---------- pair + crew helpers ---------- */
  function v4CalPair(original, text) {
    const out = { ar: '', en: '' };
    if (original && typeof original === 'object') {
      out.ar = original.ar || '';
      out.en = original.en || '';
    } else if (typeof original === 'string') {
      out.ar = original;
      out.en = original;
    }
    if (I18N.lang === 'en') out.en = text; else out.ar = text;
    if (!out.ar) out.ar = text;
    if (!out.en) out.en = text;
    return out;
  }

  function v4CalCrew(raw) {
    return String(raw || '').split(/[،,·/]+/).map(s => s.trim()).filter(Boolean);
  }

  function v4CalClientOptions() {
    return V4.scopeClients().map(c => ({ value: c.id, label: L(c.name), meta: c.tag || '' }));
  }

  function v4CalFixedClient() {
    if (STATE.scope !== 'all') return STATE.scope;
    const active = V4.activeClient();
    return (active && active.id) || (V4.scopeClients()[0] && V4.scopeClients()[0].id) || '';
  }

  function v4CalShootOptions(current) {
    const out = V4_CAL_SHOOT_STATUS.map(key => ({ value: key, label: v4CalStatusText(key) || key }));
    if (current && !out.some(o => o.value === current)) {
      out.push({ value: current, label: v4CalStatusText(current) || current });
    }
    return out;
  }

  function v4CalSheetDelete(layer, close, kind, id) {
    const foot = layer.querySelector('.sheet__foot');
    if (!foot) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn--sm btn--plain f-ghost-danger';
    b.style.marginInlineEnd = 'auto';
    b.textContent = T('احذف', 'Delete');
    b.addEventListener('click', () => {
      close();
      setTimeout(() => v4CalDelete(kind, id), 190);
    });
    foot.prepend(b);
  }

  function v4CalDelete(kind, id) {
    const coll = kind === 'shoot' ? 'shoots' : 'tasks';
    const rec = Store.get(coll, id);
    if (!rec) return;
    const label = kind === 'shoot' ? (L(rec.place) || T('زيارة تصوير', 'Shoot visit')) : L(rec.title);
    const when = dateShort(rec.date || rec.due || V4.today());
    Form.confirm({
      title: kind === 'shoot' ? T('احذف الزيارة', 'Delete the visit') : T('احذف المهمة', 'Delete the task'),
      sub: `${V4.clientName(rec.client)} · ${when}`,
      body: T(`سيُزال «${label}» من التقويم. يمكنك التراجع فورًا.`,
        `“${label}” leaves the calendar. You can undo straight away.`),
      confirmLabel: T('احذف', 'Delete'),
      danger: true,
      onConfirm() {
        const undo = Store.remove(coll, id);
        render();
        if (typeof undo === 'function') {
          Form.undo(kind === 'shoot' ? T('حُذفت الزيارة.', 'Visit deleted.') : T('حُذفت المهمة.', 'Task deleted.'), () => {
            undo();
            render();
          });
        }
      }
    });
  }

  /* ---------- shoot sheet: create + edit ---------- */
  function v4CalShootSheet(existing, preset) {
    const isEdit = !!existing;
    const all = STATE.scope === 'all';
    const pre = preset || {};
    const fields = [];

    if (all && !isEdit) {
      fields.push(Form.combo({
        name: 'client', label: T('العميل', 'Client'), required: true,
        value: pre.client || v4CalFixedClient(), searchable: false, options: v4CalClientOptions()
      }));
    }
    fields.push(Form.date({
      name: 'date', label: T('التاريخ', 'Date'), required: true,
      value: isEdit ? (existing.date || '') : (pre.date || STATE.calDay || V4.today())
    }));
    fields.push(Form.text({
      name: 'time', label: T('الوقت', 'Time'), required: true, dir: 'ltr',
      maxlength: 5, placeholder: '10:00', value: isEdit ? (existing.time || '') : '10:00',
      hint: T('24 ساعة', '24-hour')
    }));
    fields.push(Form.text({
      name: 'place', label: T('المكان', 'Place'), required: true,
      value: isEdit ? L(existing.place) : '',
      placeholder: T('الفرع — المدخل', 'Branch — entrance')
    }));
    fields.push(Form.text({
      name: 'crew', label: T('الفريق', 'Crew'),
      value: isEdit ? (existing.crew || []).join(' · ') : '',
      placeholder: T('اسم أو اسمان', 'One or two names'),
      hint: T('افصل بالفاصلة', 'Separate with a comma')
    }));
    fields.push(Form.seg({
      name: 'status', label: T('الحالة', 'Status'), required: true,
      value: isEdit ? (existing.status || 'planned') : 'planned',
      options: v4CalShootOptions(isEdit ? existing.status : '')
    }));
    if (isEdit) {
      fields.push(Form.textarea({
        name: 'note', label: T('الملاحظة', 'Note'), rows: 2,
        value: L(existing.note) || '', maxlength: 240
      }));
    }

    Form.sheet({
      title: isEdit ? T('زيارة تصوير', 'Shoot visit') : T('زيارة تصوير جديدة', 'New shoot visit'),
      sub: isEdit
        ? `${V4.clientName(existing.client)} · ${dateLong(existing.date)}`
        : T('الموعد والمكان والفريق. الإشعار خطوة ثانية.', 'Slot, place and crew. Notice is a second step.'),
      fields,
      submitLabel: isEdit ? T('احفظ التغيير', 'Save the change') : T('أنشئ الزيارة', 'Create the visit'),
      validate(values) {
        const errs = {};
        if (!/^\d{1,2}:\d{2}$/.test(String(values.time || ''))) {
          errs.time = T('الوقت على صيغة 10:00', 'Use 10:00');
        }
        if (!String(values.place || '').trim()) errs.place = T('المكان مطلوب', 'The place is required');
        return errs;
      },
      onSubmit(values) {
        const client = values.client || (isEdit ? existing.client : pre.client || v4CalFixedClient());
        if (!client) return { client: T('اختر عميلًا', 'Choose a client') };
        const payload = {
          date: values.date,
          time: values.time,
          place: v4CalPair(isEdit ? existing.place : null, String(values.place || '').trim()),
          crew: v4CalCrew(values.crew),
          status: values.status || 'planned'
        };
        if (isEdit) {
          payload.note = v4CalPair(existing.note, String(values.note || '').trim());
          Store.update('shoots', existing.id, payload);
        } else {
          payload.client = client;
          payload.note = v4CalPair(null, '');
          payload.noticeSentAt = '';
          Store.create('shoots', payload);
        }
        STATE.calDay = values.date;
        STATE.calMonth = V4.monthKey(values.date);
        STATE.calWeek = V4.weekStart(values.date);
        render();
        setTimeout(() => toast(isEdit
          ? T('حُفظت الزيارة.', 'Visit saved.')
          : T('أُنشئت الزيارة. أرسل الإشعار قبل 48 ساعة.', 'Visit created. Send notice 48 hours ahead.')), 240);
        return true;
      },
      onMount(layer, close) {
        if (isEdit) v4CalSheetDelete(layer, close, 'shoot', existing.id);
      }
    });
  }

  ACTIONS['v4-cal-shoot-new'] = function (el) {
    if (!V4.canShoots()) return;
    const ds = (el && el.dataset) || {};
    if (ds.date) STATE.calDay = ds.date;
    if (!V4.scopeClients().length) { toast(T('أضف عميلًا أولًا.', 'Add a client first.')); return; }
    v4CalShootSheet(null, { client: ds.client || '', date: ds.date || '' });
  };

  ACTIONS['v4-cal-shoot-edit'] = function (el) {
    if (!V4.canShoots()) return;
    const id = el && el.dataset && el.dataset.arg;
    const shoot = id ? Store.get('shoots', id) : null;
    if (!shoot) { toast(T('الزيارة غير موجودة.', 'Visit not found.')); return; }
    v4CalShootSheet(shoot);
  };

  /* ---------- task sheet: create + edit ---------- */
  function v4CalTaskSheet(existing, preset) {
    const isEdit = !!existing;
    const all = STATE.scope === 'all';
    const pre = preset || {};
    const fields = [];

    if (all) {
      fields.push(Form.combo({
        name: 'client', label: T('العميل', 'Client'), required: true,
        value: isEdit ? existing.client : (pre.client || v4CalFixedClient()),
        searchable: false, options: v4CalClientOptions()
      }));
    }
    fields.push(Form.date({
      name: 'date', label: T('التاريخ', 'Date'), required: true,
      value: isEdit ? (existing.date || existing.due || '') : (pre.date || STATE.calDay || V4.today())
    }));
    fields.push(Form.text({
      name: 'title', label: T('العنوان', 'Title'), required: true, maxlength: 120,
      value: isEdit ? L(existing.title) : '',
      placeholder: T('مراجعة النسخة الثانية', 'Review the second version')
    }));
    fields.push(Form.seg({
      name: 'kind', label: T('النوع', 'Type'), required: true,
      value: isEdit ? (existing.kind || 'task') : 'task',
      options: V4_CAL_TASK_KINDS.map(k => ({ value: k.value, label: T(k.ar, k.en) }))
    }));
    fields.push(Form.toggle({
      name: 'done', label: T('منجزة', 'Done'),
      value: isEdit ? existing.status === 'done' : false
    }));
    fields.push(Form.textarea({
      name: 'notes', label: T('ملاحظات', 'Notes'), rows: 2, maxlength: 240,
      value: isEdit ? L(existing.notes) : ''
    }));

    Form.sheet({
      title: isEdit ? T('المهمة', 'The task') : T('مهمة جديدة', 'New task'),
      sub: isEdit
        ? `${V4.clientName(existing.client)} · ${dateLong(existing.date || existing.due || V4.today())}`
        : T('اجتماع أو تسليم أو اتصال. التاريخ هو ما يراه التقويم.', 'A meeting, a delivery or a call. The date is what the calendar sees.'),
      fields,
      submitLabel: isEdit ? T('احفظ التغيير', 'Save the change') : T('أضف المهمة', 'Add the task'),
      onSubmit(values) {
        const client = values.client || (isEdit ? existing.client : pre.client || v4CalFixedClient());
        if (!client) return { client: T('اختر عميلًا', 'Choose a client') };
        const title = String(values.title || '').trim();
        if (!title) return { title: T('العنوان مطلوب', 'The title is required') };
        let status = 'todo';
        if (values.done) status = 'done';
        else if (isEdit && existing.status && existing.status !== 'done') status = existing.status;
        const payload = {
          client,
          title: v4CalPair(isEdit ? existing.title : null, title),
          date: values.date,
          due: values.date,
          status,
          kind: values.kind || 'task',
          notes: String(values.notes || '').trim()
        };
        if (isEdit) Store.update('tasks', existing.id, payload);
        else Store.create('tasks', payload);

        STATE.calDay = values.date;
        STATE.calMonth = V4.monthKey(values.date);
        STATE.calWeek = V4.weekStart(values.date);
        render();
        setTimeout(() => toast(isEdit
          ? T('حُفظت المهمة.', 'Task saved.')
          : T('أُضيفت المهمة.', 'Task added.')), 240);
        return true;
      },
      onMount(layer, close) {
        if (isEdit) v4CalSheetDelete(layer, close, 'task', existing.id);
      }
    });
  }

  ACTIONS['v4-cal-task-new'] = function (el) {
    if (!V4.canProduction()) return;
    const ds = (el && el.dataset) || {};
    if (ds.date) STATE.calDay = ds.date;
    if (!V4.scopeClients().length) { toast(T('أضف عميلًا أولًا.', 'Add a client first.')); return; }
    v4CalTaskSheet(null, { client: ds.client || '', date: ds.date || '' });
  };

  ACTIONS['v4-cal-task-edit'] = function (el) {
    if (!V4.canProduction()) return;
    const id = el && el.dataset && el.dataset.arg;
    const task = id ? Store.get('tasks', id) : null;
    if (!task) { toast(T('المهمة غير موجودة.', 'Task not found.')); return; }
    v4CalTaskSheet(task);
  };
})();
