/* ============================================================
   MOZ OS v4 — money
   One destination. Invoices are the agency's working surface;
   the client door returns its single contract + invoice view.
   Cash and P&L live behind the owner's door, and the tab strip
   says so instead of hiding the fact.

   Loaded after s2-agency.js and s3-client.js: their views and
   actions (invoice-new, invoice-open, record-payment, ad-topup)
   are reused exactly, never redeclared.
   ============================================================ */

(function () {
  'use strict';

  /* ---------- v4 selectors ----------
     v4-core exposes most selectors on V4; the invoice helpers are
     plain globals. Prefer V4 when a later core adds them. */
  const liveInvoices = () => (V4 && typeof V4.invoicesLive === 'function')
    ? V4.invoicesLive()
    : v4Invoices().filter(v => v && v.status !== 'revoked');

  const moneyAmount = v => (V4 && typeof V4.invoiceAmount === 'function')
    ? V4.invoiceAmount(v)
    : (typeof v4InvoiceAmount === 'function' ? v4InvoiceAmount(v) : (Number(v && v.amount) || 0));

  const moneyPaid = v => (V4 && typeof V4.invoicePaid === 'function')
    ? V4.invoicePaid(v)
    : (typeof v4InvoicePaid === 'function' ? v4InvoicePaid(v) : (Number(v && v.paid) || 0));

  const moneyLeft = v => (V4 && typeof V4.invoiceLeft === 'function')
    ? V4.invoiceLeft(v)
    : (typeof v4InvoiceLeft === 'function'
      ? v4InvoiceLeft(v)
      : Math.max(0, moneyAmount(v) - moneyPaid(v)));

  const today = () => V4.today();
  const allScope = () => STATE.scope === 'all';
  const scopeLabel = () => allScope() ? T('كل العملاء', 'All clients') : V4.clientName(STATE.scope);

  /* bare icons default to 300×150 without a sized parent; size them here */
  const mIco = (name, size) => icon(name).replace('<svg ', `<svg width="${size || 16}" height="${size || 16}" `);

  function daysBetween(from, to) {
    const a = Date.parse(String(from || '') + 'T00:00:00Z');
    const b = Date.parse(String(to || '') + 'T00:00:00Z');
    if (isNaN(a) || isNaN(b)) return 0;
    return Math.max(0, Math.round((b - a) / 86400000));
  }

  /* status is computed, never trusted from a stale field: a sent
     invoice past its date is overdue even if nobody resaved it */
  function invoiceStatus(inv) {
    if (!inv) return 'sent';
    if (inv.status === 'revoked') return 'revoked';
    const amount = moneyAmount(inv);
    const paid = moneyPaid(inv);
    if (amount > 0 && paid >= amount) return 'paid';
    if (paid > 0) return 'partial';
    if (inv.due && String(inv.due) < today()) return 'overdue';
    return 'sent';
  }

  function clientTagText(clientId) {
    const c = CLIENTS[clientId];
    if (!c) return String(clientId || '');
    return `${c.tag || ''} · ${L(c.name)}`;
  }

  /* Arabic counts read as labels, never as "1 فواتير" */
  function invoicesWord(n) {
    if (n === 1) return T('فاتورة واحدة', '1 invoice');
    if (n === 2) return T('فاتورتان', '2 invoices');
    return `${num(n)} ${n >= 3 && n <= 10 ? T('فواتير', 'invoices') : T('فاتورة', 'invoices')}`;
  }
  function dayWord(n) {
    if (n === 1) return T('يوم واحد', '1 day');
    if (n === 2) return T('يومان', '2 days');
    return `${num(n)} ${n >= 3 && n <= 10 ? T('أيام', 'days') : T('يومًا', 'days')}`;
  }

  /* ---------- the one money strip ---------- */
  function tabButton(tab, label, active) {
    return `<button type="button" class="chip${active ? ' chip--solid' : ''}" data-money-tab="${tab}"
      aria-pressed="${active ? 'true' : 'false'}" style="height:44px">${esc(label)}</button>`;
  }

  function moneyTabs(active) {
    if (STATE.role !== 'owner') {
      return `<div class="v4-owner-strip">${mIco('lock', 15)}
        <span class="micro">${T('الخزينة والربحية للمالك فقط. ما تراه هنا هو فواتير نطاقك وحدها.','Cash and P&L belong to the owner. What you see here is your scope’s invoicing only.')}</span>
      </div>`;
    }
    return `<div class="v4-money-tabs" role="group" aria-label="${T('أقسام المال','Money sections')}">
      ${tabButton('invoices', T('الفواتير', 'Invoices'), active === 'invoices')}
      ${tabButton('cash', T('الخزينة', 'Daily cash'), active === 'cash')}
      ${tabButton('pnl', T('الربحية', 'Profitability'), active === 'pnl')}
      <span class="micro" style="margin-inline-start:auto">${T('الخزينة والربحية للمالك فقط.','Cash and P&L are owner-only.')}</span>
    </div>`;
  }

  function moneyMount(root) {
    if (!root) return;
    root.querySelectorAll('[data-money-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.moneyTab;
        if (['invoices', 'cash', 'pnl'].indexOf(tab) < 0) return;
        if (tab === STATE.moneyTab) return;
        if (tab !== 'invoices' && STATE.role !== 'owner') return;
        STATE.moneyTab = tab;
        /* go() keeps the tab in the URL, so a reload and a shared link
           land on the same segment instead of the last one */
        if (V4 && typeof V4.go === 'function') V4.go('/money?tab=' + tab);
        else render();
      });
    });
  }

  /* ---------- dark summary ---------- */
  function summaryHead(list) {
    const outstanding = V4.due();
    const issued = list.reduce((n, v) => n + moneyAmount(v), 0);
    const collected = list.reduce((n, v) => n + moneyPaid(v), 0);
    const open = list.filter(v => moneyLeft(v) > 0).length;
    const overdue = V4.overdue();
    const overdueDays = overdue ? daysBetween(overdue.due, today()) : 0;
    const debtors = debtorRows(list);

    return `<div class="v4-money-head">
      <div>
        <div class="v4-money-head__k">${T('المستحق في النطاق','Outstanding in scope')}</div>
        <div class="v4-money-head__n">${money(outstanding)}</div>
        <div class="v4-money-head__s">${invoicesWord(open)} · ${T('لم تُسدد بعد','not settled yet')} · ${esc(scopeLabel())}</div>
      </div>
      <div class="v4-money-head__s">${T('صادر','Issued')}<b>${money(issued)}</b></div>
      <div class="v4-money-head__s">${T('محصّل','Collected')}<b>${money(collected)}</b></div>
      <div class="v4-money-head__s">${T('أقدم تأخير','Oldest overdue')}<b>${overdue ? dayWord(overdueDays) : T('لا تأخير','none')}</b></div>
      ${allScope() ? `<div class="v4-money-head__s">${T('عملاء عليهم دين','Clients with debt')}<b>${num(debtors.length)}</b></div>` : ''}
    </div>`;
  }

  /* ---------- per-client debt, clickable scope ---------- */
  function debtorRows(list) {
    return V4.scopeClients().map(c => {
      const mine = list.filter(v => v.client === c.id && moneyLeft(v) > 0);
      const total = mine.reduce((n, v) => n + moneyLeft(v), 0);
      const oldest = mine.map(v => v.due || '').filter(Boolean).sort()[0] || '';
      return { client: c, count: mine.length, total, oldest };
    }).filter(d => d.total > 0).sort((a, b) => b.total - a.total);
  }

  function debtorsHTML(debtors) {
    if (!allScope() || !debtors.length) return '';
    const rows = debtors.map(d => `<button type="button" class="v4-crow" data-v4-scope="${esc(d.client.id)}"
      aria-label="${esc(`${L(d.client.name)} — ${money(d.total)} ${T('مستحق','outstanding')}`)}">
      <span class="v4-crow__t">${esc(d.client.tag || L(d.client.name).slice(0, 2))}</span>
      <span class="v4-crow__m">
        <b>${esc(L(d.client.name))}</b>
        <span>${invoicesWord(d.count)}${d.oldest ? ` · ${T('أقدمها','oldest')} ${dateShort(d.oldest)}` : ''}</span>
      </span>
      <span class="v4-crow__s"><span class="pill pill--red num">${money(d.total)}</span></span>
    </button>`).join('');

    return `<div class="v4-team-head">
      <h2>${T('عليهم دين','Carrying debt')}</h2>
      <span class="micro">${T('عملاء','clients')} · ${num(debtors.length)}</span>
    </div>
    <div class="rows">${rows}</div>`;
  }

  /* ---------- invoice rows ---------- */
  function invoiceRow(v) {
    const amount = moneyAmount(v);
    const paid = moneyPaid(v);
    const left = moneyLeft(v);
    const status = invoiceStatus(v);
    const late = status === 'overdue' ? daysBetween(v.due, today()) : 0;
    const issued = v.issued ? dateShort(v.issued) : '—';
    const due = v.due ? dateShort(v.due) : '—';
    const clientLine = allScope() ? `${esc(clientTagText(v.client))} · ` : '';

    /* the row stays a real button; the quick payment is a sibling,
       because a button may never contain another button */
    return `<div class="row">
      <button type="button" class="v4-inv-row" data-act="invoice-open" data-arg="${esc(v.id)}"
        style="flex:1;min-width:0">
        <span class="v4-inv-row__n">
          <b>${esc(v.number || '—')}</b>
          <span>${clientLine}${T('صدر','issued')} ${issued}</span>
          <span>${T('استحقاق','due')} ${due}${late ? ` · ${T('متأخرة','late')} ${dayWord(late)}` : ''}</span>
        </span>
        <span class="v4-inv-row__v">${money(left > 0 ? left : amount)}<small>${left > 0 ? `${T('متبقٍ من','left of')} ${money(amount)}` : T('مسددة','settled')}</small></span>
        <span class="v4-inv-row__v">${money(paid)}<small>${T('مدفوع','paid')}</small></span>
        <span>${statusPill(status)}</span>
      </button>
      ${left > 0 ? `<button type="button" class="btn btn--sm btn--ghost" data-act="record-payment"
        data-arg="${esc(v.id)}" style="flex:none"
        aria-label="${esc(T(`سجّل دفعة على ${v.number}`, `Record a payment on ${v.number}`))}">${T('سجّل دفعة','Record')}</button>` : ''}
    </div>`;
  }

  function invoicesHTML(list) {
    if (!list.length) {
      return `<div class="v4-empty">
        <b>${T('لا فواتير في هذا النطاق بعد.','No invoices in this scope yet.')}</b>
        <span>${T('الفاتورة تُصدر من العقد، والدفعة تُسجَّل عليها.','An invoice is issued from the contract; payments are recorded against it.')}</span>
        <button type="button" class="btn btn--sm" data-act="invoice-new">${icon('plus')} ${T('فاتورة جديدة','New invoice')}</button>
      </div>`;
    }
    const rows = list.slice().sort((a, b) => {
      const al = moneyLeft(a) > 0 ? 0 : 1;
      const bl = moneyLeft(b) > 0 ? 0 : 1;
      if (al !== bl) return al - bl;
      if (al === 0) return String(a.due || '').localeCompare(String(b.due || ''));
      return String(b.due || '').localeCompare(String(a.due || ''));
    }).map(invoiceRow).join('');

    return `<div class="v4-team-head">
      <h2>${T('الفواتير','Invoices')}</h2>
      <span class="micro">${T('غير المسددة أولًا','unsettled first')} · ${invoicesWord(list.length)}</span>
    </div>
    <div class="rows">${rows}</div>`;
  }

  /* ---------- ad budget for the month ---------- */
  function budgetOwner(b) {
    return String((b && (b.engagementId || b.clientId || b.client)) || '');
  }

  function adPanel() {
    const month = V4.monthKey(today());
    const clients = V4.scopeClients();
    const ids = clients.map(c => c.id);
    const budgets = Store.list('adBudgets').filter(b =>
      ids.indexOf(budgetOwner(b)) > -1 && String((b && b.month) || '').slice(0, 7) === month);
    const campaignIds = Store.list('campaigns')
      .filter(c => ids.indexOf(String((c && (c.clientId || c.engagementId)) || '')) > -1)
      .map(c => c.id);
    const spent = Store.list('adMetrics')
      .filter(m => m && campaignIds.indexOf(m.campaignId) > -1 && String(m.date || '').slice(0, 7) === month)
      .reduce((n, m) => n + (Number(m.spend) || 0), 0);
    const allocated = budgets.reduce((n, b) => n + (Number(b.allocated) || 0), 0);
    const left = Math.max(0, allocated - spent);
    const used = allocated > 0 ? Math.min(100, Math.round(spent / allocated * 100)) : 0;
    const topUp = budgets.some(b => b.topUpRequested);
    const over = spent > allocated;

    const head = `<div class="v4-team-head">
      <h2>${T('ميزانية الإعلانات','Ad budget')}</h2>
      <span class="micro">${esc(V4.monthLabel(month))}</span>
    </div>`;

    /* the request belongs to the client door only; the agency spends,
       the client asks. Rendered here defensively for a client_admin. */
    const ask = v4IsAgency(STATE.role) ? '' : `<div style="margin-block-start:12px">
      <button type="button" class="btn btn--sm btn--ghost" data-act="ad-topup"${topUp ? ' disabled' : ''}>
        ${topUp ? T('الطلب قائم','Request pending') : (allocated > 0 ? T('اطلب زيادة','Ask for more') : T('اطلب ميزانية','Ask for a budget'))}
      </button>
    </div>`;

    if (!budgets.length && !spent) {
      return `${head}<div class="v4-owner-strip">
        ${mIco('spark', 15)}
        <span class="micro">${T('لا ميزانية إعلانية مسجّلة لهذا الشهر في نطاقك.','No ad budget is recorded for this month in your scope.')}</span>
      </div>${ask}`;
    }

    const covered = clients.filter(c => budgets.some(b => budgetOwner(b) === c.id));
    const names = covered.map(c => L(c.name));
    const coverage = names.length
      ? `${T('يشمل','Covers')}: ${names.slice(0, 3).join('، ')}${names.length > 3 ? ` +${names.length - 3}` : ''}`
      : `${budgets.length} ${T('سجلات','records')}`;

    return `${head}
      <div class="grid grid--3">
        <div class="v4-kpi">
          <span class="v4-kpi__l">${T('المخصص','Allocated')}</span>
          <span class="v4-kpi__v">${money(allocated)}</span>
          <span class="v4-kpi__f">${esc(coverage)}</span>
        </div>
        <div class="v4-kpi">
          <span class="v4-kpi__l">${T('المُنفق','Spent')}</span>
          <span class="v4-kpi__v">${money(spent)}</span>
          <span class="v4-kpi__f">${num(used)}% ${T('من المخصص','of the allocation')}</span>
        </div>
        <div class="v4-kpi">
          <span class="v4-kpi__l">${T('المتبقي','Left')}</span>
          <span class="v4-kpi__v">${money(left)}</span>
          <span class="v4-kpi__f">${over ? T('تجاوز المخصص','over the allocation') : T('متاح للصرف','available to spend')}</span>
        </div>
      </div>${ask}`;
  }

  /* ---------- invoices tab ---------- */
  function invoicesView() {
    const list = liveInvoices();
    const overdue = V4.overdue();

    const next = overdue
      ? {
        label: T(`سوِّ ${overdue.number} · ${money(moneyLeft(overdue))}`, `Settle ${overdue.number} · ${money(moneyLeft(overdue))}`),
        act: 'record-payment',
        arg: overdue.id
      }
      : { label: T('فاتورة جديدة','New invoice'), act: 'invoice-new' };

    return {
      html: `${pageHead({
        title: T('المال','Money'),
        lead: T('ما صدر وما حُصّل وما تأخر، داخل نطاقك. التسوية تعيد التسليم في اللحظة نفسها.',
          'What was issued, collected and late, inside your scope. Settling an invoice resumes delivery the same moment.'),
        aside: v4Aside(
          `<button type="button" class="btn btn--ghost" data-act="invoice-new">${icon('plus')}<span>${T('فاتورة جديدة','New invoice')}</span></button>`,
          money(V4.due()),
          T('مستحق','outstanding')
        )
      })}
      ${moneyTabs('invoices')}
      ${summaryHead(list)}
      ${debtorsHTML(debtorRows(list))}
      ${invoicesHTML(list)}
      ${adPanel()}`,
      next,
      mount: moneyMount
    };
  }

  /* ---------- the one destination ---------- */
  VIEWS.money = function (route) {
    /* the client door gets its simple contract + invoice view, never cash/P&L */
    if (!v4IsAgency(STATE.role)) {
      if (STATE.moneyTab !== 'invoices') STATE.moneyTab = 'invoices';
      if (typeof VIEWS['billing-client'] === 'function') return VIEWS['billing-client'](route);
      return {
        html: pageHead({
          title: T('العقد والفاتورة','Contract & invoice'),
          lead: T('لا فاتورة بعد. تظهر فور إصدارها.','No invoice yet. It appears the moment it is issued.')
        }) + `<div class="v4-empty"><b>${T('لا فاتورة بعد.','No invoice yet.')}</b></div>`,
        next: { label: T('راجع الخطة','Review the plan'), to: '/plan' }
      };
    }

    /* a hand-typed ?tab= never leaves the segment strip without a state */
    if (['invoices', 'cash', 'pnl'].indexOf(STATE.moneyTab) < 0) STATE.moneyTab = 'invoices';

    /* cash and P&L are owner-only. The segment strip keeps a way back
       on those reused views, so Money is never a one-way door. */
    if (STATE.role === 'owner' && STATE.moneyTab === 'cash' && typeof VIEWS.cash === 'function') {
      const r = VIEWS.cash(route) || { html: '' };
      return {
        html: moneyTabs('cash') + (r.html || ''),
        next: r.next,
        mount: r.mount
          ? function (root) { moneyMount(root); r.mount(root); }
          : moneyMount
      };
    }
    if (STATE.role === 'owner' && STATE.moneyTab === 'pnl' && typeof VIEWS.pnl === 'function') {
      const r = VIEWS.pnl(route) || { html: '' };
      return {
        html: moneyTabs('pnl') + (r.html || ''),
        next: r.next,
        mount: r.mount
          ? function (root) { moneyMount(root); r.mount(root); }
          : moneyMount
      };
    }

    if (STATE.role !== 'owner' && STATE.moneyTab !== 'invoices') STATE.moneyTab = 'invoices';
    return invoicesView();
  };
})();
