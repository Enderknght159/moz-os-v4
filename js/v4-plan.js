/* ============================================================
   MOZ OS v4 — plan
   One destination, two scopes.
   All clients: a portfolio of contracts.
   One client: a year of six periods, three phases each, measured monthly.
   The contract vocabulary (quotas, periods, phases, rules) belongs to s1.
   ============================================================ */

const PLAN_TABS = ['year', 'commitments', 'contract'];

function planIsAgency() { return v4IsAgency(STATE.role); }
function planCanContract() { return planIsAgency() && V4.can('contract.read'); }
function planCanMoney() { return V4.can('finance.read'); }
function planCanAds() { return V4.can('ads.manage'); }

function planTabNow() {
  if (!planCanContract() && STATE.planTab === 'contract') return 'year';
  return PLAN_TABS.indexOf(STATE.planTab) > -1 ? STATE.planTab : 'year';
}

/* ---------------- contract reads ---------------- */
function planQuotaList(eng) {
  return typeof engagementQuotas === 'function' ? engagementQuotas(eng || {}) : [];
}
function planPrimaryQuota(eng) {
  const list = planQuotaList(eng);
  const withMax = list.filter(q => q.max > 0);
  return withMax.find(q => q.unit === 'post') ||
    withMax.find(q => q.unit === 'reel') ||
    withMax[0] || list[0] || null;
}
function planUsed(eng) { return Math.max(0, Number(eng && eng.used) || 0); }

function planMonthAt(start, offset) {
  const parts = String(start || V4.today()).split('-').map(Number);
  const d = new Date(parts[0], (parts[1] || 1) - 1 + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function planMonthIndex(iso) { return Number(String(iso).split('-')[1]) - 1; }

function planPeriodName(p) {
  return `${monthName(planMonthIndex(p.start))} — ${monthName(planMonthIndex(p.end))}`;
}
function planPeriodState(p) {
  const t = V4.today();
  if (String(p.end || '') < t) return 'past';
  if (String(p.start || '') > t) return 'next';
  return 'current';
}
function planStateLabel(key) {
  if (key === 'past') return T('سابقة', 'Past');
  if (key === 'current') return T('الحالية', 'Current');
  return T('قادمة', 'Next');
}
function planPeriodItems(c, p) {
  return V4.items().filter(i =>
    i && i.client === c.id && i.date &&
    String(i.date) >= p.start && String(i.date) <= p.end);
}
function planSpanMonths(p) {
  return Math.max(1, ((planMonthIndex(p.end) - planMonthIndex(p.start)) + 12) % 12 + 1);
}
function planPeriodGoal(c, p) {
  const q = planPrimaryQuota(c.engagement || {});
  if (!q || !q.max) return T('الهدف: ثلاث مراحل حتى إغلاق الفترة.', 'Goal: three phases to close the period.');
  const target = q.max * planSpanMonths(p);
  return T(`هدف الفترة: ${num(target)} ${unitLabel(q.unit)} على ثلاث مراحل.`,
    `Period goal: ${num(target)} ${unitLabel(q.unit)} across three phases.`);
}

function planPhaseTitle(ph) {
  const o = Number(ph.ordinal) || 1;
  if (o === 1) return T('التأسيس', 'Set-up');
  if (o === 2) return T('الإنتاج', 'Production');
  return T('الإطلاق', 'Launch');
}
function planPhaseBody(ph) {
  const o = Number(ph.ordinal) || 1;
  if (o === 1) return T('الإعلان عن الفترة وفتح التوقعات مع العميل.', 'Announce the period and open expectations with the client.');
  if (o === 2) return T('المحتوى الأساسي وجلسات التصوير والمراجعة.', 'Core content, shoot days and review.');
  return T('الحملة وذروة الفترة والمحطة الأخيرة.', 'The campaign, the period peak and the last milestone.');
}
function planPhasePill(ph) {
  const tone = ph.status === 'completed' ? 'pill--green' : ph.status === 'active' ? 'pill--violet' : '';
  return `<span class="pill ${tone}" style="height:22px;font-size:10.5px">${esc(phaseStatusLabel(ph.status))}</span>`;
}

/* ---------------- risk & money ---------------- */
function planRisk(c) {
  const t = V4.today();
  const latePay = Store.list('invoices').some(v =>
    v && v.client === c.id && v.status !== 'revoked' &&
    String(v.due || '') < t &&
    Math.max(0, (Number(v.amount) || 0) - (Number(v.paid) || 0)) > 0);
  const ph = V4.currentPhase(c);
  const latePhase = !!(ph && String(ph.end || '') < t && ph.status !== 'completed');
  if (latePay && latePhase) return T('دفع متأخر ومرحلة متأخرة', 'late payment and late phase');
  if (latePay) return T('دفع متأخر', 'late payment');
  if (latePhase) return T('مرحلة متأخرة', 'late phase');
  return '';
}
function planOutstanding(clientId) {
  return Store.list('invoices').reduce((n, v) => {
    if (!v || v.client !== clientId || v.status === 'revoked') return n;
    return n + Math.max(0, (Number(v.amount) || 0) - (Number(v.paid) || 0));
  }, 0);
}

/* ---------------- monthly commitments ---------------- */
function planMonthItems(c, key) {
  return V4.items().filter(i => i.client === c.id && V4.monthKey(i.date) === key);
}
function planMonthShoots(c, key) {
  return V4.shoots().filter(s => s.client === c.id && V4.monthKey(s.date) === key);
}
function planMonthReports(c, key) {
  return V4.reports().filter(r =>
    (r.clientId || r.client) === c.id && V4.monthKey(r.periodStart || r.date) === key);
}
function planAdLine(c, key) {
  if (!planCanAds()) return null;
  const b = Store.list('adBudgets').find(x =>
    x && x.engagementId === c.id && V4.monthKey(x.month) === key);
  if (!b) return null;
  const allocated = Number(b.allocated) || 0;
  const spent = typeof monthAdSpend === 'function' ? monthAdSpend(c.id, key) : 0;
  return { allocated, spent };
}

function planCommitRow(c, key, q) {
  const published = planMonthItems(c, key).filter(i => i.status === 'published').length;
  const target = q && q.max ? q.max : 0;
  const shots = planMonthShoots(c, key)
    .filter(s => s.status === 'done' || s.status === 'delivered').length;
  const reports = planMonthReports(c, key).length;
  const ads = planAdLine(c, key);
  const pct = target ? Math.min(100, Math.round(published / target * 100)) : 0;
  const now = V4.monthKey(V4.today()) === key;
  const bits = [
    `${T('منشورات', 'posts')} ${num(published)} / ${target ? num(target) : '—'}`,
    `${T('تصوير', 'shoots')} ${num(shots)} / 2`,
    `${T('تقارير', 'reports')} ${num(reports)} / 4`
  ];
  if (planCanAds()) {
    bits.push(ads
      ? `${T('إعلان', 'ads')} ${money(ads.allocated)} · ${T('صرف', 'spent')} ${money(ads.spent)}`
      : `${T('إعلان', 'ads')} —`);
  }
  const label = V4.monthLabel(key);
  return `<div class="v4-commit">
    <div class="v4-commit__m">
      <b>${esc(label)}${now ? ` <span class="micro">${T('· هذا الشهر', '· this month')}</span>` : ''}</b>
      <span>${esc(bits.join(' · '))}</span>
    </div>
    <span class="v4-commit__bar" role="img" aria-label="${esc(T(`${num(published)} منشورًا من ${num(target)}`, `${num(published)} of ${num(target)} posts`))}">
      <i style="width:${pct}%"></i>
    </span>
    <span class="v4-commit__n">${num(pct)}%</span>
  </div>`;
}

/* ---------------- hero ---------------- */
function planFact(label, value) {
  return `<div style="display:flex;flex-direction:column;gap:3px;min-width:0">
    <span style="font-size:10.5px;color:rgba(241,240,236,.55)">${esc(label)}</span>
    <span style="font-family:var(--font-num);font-size:1.1rem;color:var(--on-dark)">${value}</span>
  </div>`;
}
function planHeroPill(status) {
  const s = ENG_STATUS[status] || ENG_STATUS.draft;
  const dot = s.tone === 'green' ? 'var(--lime)' : s.tone === 'red' ? 'var(--red)' : 'rgba(241,240,236,.55)';
  return `<span class="pill" style="background:rgba(241,240,236,.12);color:var(--on-dark)">
    <span class="dot" style="background:${dot}"></span>${esc(T(s.ar, s.en))}
  </span>`;
}

function planHero(c, contract) {
  const eng = c.engagement || {};
  const per = V4.currentPeriod(c);
  const ph = V4.currentPhase(c);
  const q = planPrimaryQuota(eng);
  const used = planUsed(eng);
  const qPct = q && q.max ? Math.min(100, Math.round(used / q.max * 100)) : 0;
  const status = eng.status || 'draft';
  const title = per ? T(`الفترة ${num(per.ordinal)}`, `Period ${num(per.ordinal)}`) : T('بلا فترات', 'No periods');
  const range = `${dateLong(contract.start)} — ${dateLong(contract.end)}`;
  const quotaTxt = q ? `${num(used)} / ${num(q.max)}` : '—';
  const quotaAria = q
    ? T(`${num(used)} من ${num(q.max)} ${unitLabel(q.unit)}`, `${num(used)} of ${num(q.max)} ${unitLabel(q.unit)}`)
    : T('لا حصة بعد', 'No quota yet');
  const facts = [
    planFact(T('المرحلة الحالية', 'Current phase'), ph ? `${num(ph.ordinal)} · ${esc(phaseStatusLabel(ph.status))}` : '—'),
    planFact(T('التجديد', 'Renewal'), dateLong(contract.end))
  ];
  if (planCanContract()) facts.push(planFact(T('القيمة الشهرية', 'Monthly fee'), money(eng.fee)));

  return `<section class="stage">
    <span class="stage__spectrum" aria-hidden="true"></span>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:clamp(18px,3vw,44px);align-items:start">
      <div class="stack-3">
        <div class="row" style="gap:10px;flex-wrap:wrap;align-items:center">
          ${planHeroPill(status)}
          <span class="micro num" dir="ltr" style="color:var(--on-dark-soft)">${esc(eng.code)}</span>
        </div>
        <div class="stack-2">
          <div class="stage__title">${esc(title)}</div>
          <p class="stage__body" style="font-size:13.5px;margin:0">${esc(range)}</p>
        </div>
        <div class="stack-2" style="max-width:460px">
          <div class="row-between" style="gap:10px">
            <span class="micro" style="color:var(--on-dark-soft)">${T('استهلاك الحصة', 'Quota used')}</span>
            <span class="micro num" style="color:var(--on-dark-soft)">${esc(quotaTxt)}</span>
          </div>
          <div class="bar bar--dark" role="img" aria-label="${esc(quotaAria)}">
            <div class="bar__fill" style="width:${qPct}%"></div>
          </div>
        </div>
      </div>
      <div class="stack-1" style="text-align:end">
        <span style="font-size:10.5px;color:rgba(241,240,236,.55)">${T('متبقٍ من العقد', 'Left on the contract')}</span>
        <span style="font-family:var(--font-num);font-size:clamp(2.6rem,5vw,4rem);line-height:.95">${num(contract.left)}</span>
        <span style="font-size:10.5px;color:rgba(241,240,236,.55)">${T('يوم', 'days')}</span>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px 20px;border-block-start:1px solid rgba(241,240,236,.16);margin-block-start:clamp(18px,3vw,30px);padding-block-start:16px">
      ${facts.join('')}
    </div>
  </section>`;
}

/* ---------------- tabs ---------------- */
function planTabs(active) {
  const tabs = [
    { k: 'year', t: T('السنة', 'Year') },
    { k: 'commitments', t: T('الالتزامات', 'Commitments') }
  ];
  if (planCanContract()) tabs.push({ k: 'contract', t: T('العقد', 'Contract') });
  return `<div class="seg" role="group" aria-label="${esc(T('أقسام الخطة', 'Plan sections'))}">
    ${tabs.map(x => `<button type="button" class="seg__b" data-act="plan-tab" data-arg="${x.k}"
      aria-pressed="${active === x.k ? 'true' : 'false'}" style="height:44px">${esc(x.t)}</button>`).join('')}
  </div>`;
}

/* ---------------- year ---------------- */
function planPhaseRow(ph) {
  const t = V4.today();
  const done = ph.status === 'completed';
  const now = !done && (ph.status === 'active' ||
    (String(ph.start || '') <= t && String(ph.end || '') >= t));
  const cls = done ? ' is-done' : now ? ' is-now' : '';
  const ms = ph.milestoneKey ? milestoneLabel(ph.milestoneKey) : T('محطة', 'Milestone');
  return `<div class="v4-phase${cls}">
    <span class="v4-phase__m" aria-hidden="true"></span>
    <div class="v4-phase__t">
      <b>${num(ph.ordinal)}. ${esc(planPhaseTitle(ph))}</b>
      <span>${esc(planPhaseBody(ph))}</span>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-block-start:4px">
        ${planPhasePill(ph)}
        <span class="pill pill--sand" style="height:22px;font-size:10.5px">${esc(ms)}${ph.milestoneDue ? ` · ${dateShort(ph.milestoneDue)}` : ''}</span>
        ${now ? `<span class="micro">${T('الآن', 'now')}</span>` : ''}
      </div>
    </div>
    <span class="v4-phase__d">${dateShort(ph.start)}<br>${dateShort(ph.end)}</span>
  </div>`;
}

function planPhasePanel(c, p) {
  const items = planPeriodItems(c, p);
  const phases = Array.isArray(p.phases) ? p.phases : [];
  return `<div class="stack-4" style="border-radius:var(--r-l);background:var(--paper-2);padding:clamp(14px,2vw,22px)">
    <div class="row-between" style="gap:10px;flex-wrap:wrap;align-items:flex-start">
      <div class="stack-2" style="min-width:0">
        <span class="micro">${T('الفترة', 'Period')} ${num(p.ordinal)} · ${esc(dateLong(p.start))} — ${esc(dateLong(p.end))}</span>
        <p class="small" style="margin:0">${esc(planPeriodGoal(c, p))}</p>
      </div>
      <span class="pill pill--sand">${num(items.length)} ${T('عناصر', 'items')}</span>
    </div>
    <div>
      ${phases.map(planPhaseRow).join('') || `<p class="small muted" style="margin:0">${T('لا مراحل في هذه الفترة.', 'No phases in this period.')}</p>`}
    </div>
  </div>`;
}

function planYearTab(c) {
  const periods = Array.isArray((c.engagement || {}).periods) ? c.engagement.periods : [];
  if (!periods.length) {
    return `<div class="empty"><div class="empty__t">${T('لا فترات بعد.', 'No periods yet.')}</div>
      <div class="empty__b">${T('الفترات تُبنى مع العقد: ست فترات، كل واحدة ثلاث مراحل.', 'Periods are built with the contract: six periods, three phases each.')}</div></div>`;
  }
  const current = V4.currentPeriod(c) || periods[0];
  const strip = periods.map(p => {
    const state = planPeriodState(p);
    const on = p.id === current.id;
    return `<button type="button" class="v4-period${on ? ' is-on' : ''}"
      data-plan-period="${esc(p.id)}" aria-pressed="${on ? 'true' : 'false'}">
      <span class="v4-period__n">${T('فترة', 'Period')} ${num(p.ordinal)}</span>
      <span class="v4-period__t">${esc(planPeriodName(p))}</span>
      <span class="v4-period__d">${dateShort(p.start)} — ${dateShort(p.end)}</span>
      <span class="v4-period__d" style="margin-block-start:2px">${esc(planStateLabel(state))}</span>
    </button>`;
  }).join('');
  return `<section class="stack-4">
    <div class="v4-periods">${strip}</div>
    <div id="planPhasePanel" aria-live="polite">${planPhasePanel(c, current)}</div>
  </section>`;
}

/* ---------------- commitments ---------------- */
function planCommitmentsTab(c) {
  const eng = c.engagement || {};
  const q = planPrimaryQuota(eng);
  const months = [];
  for (let i = 0; i < 12; i++) months.push(planMonthAt(eng.start, i));
  return `<section class="stack-4">
    <div class="stack-2">
      <div class="row" style="gap:12px;flex-wrap:wrap">
        <h2 class="title" style="font-size:1.05rem">${T('الالتزامات الشهرية', 'Monthly commitments')}</h2>
        ${planCanContract()
          ? `<button type="button" class="btn btn--ghost btn--sm" data-act="plan-tab" data-arg="contract" style="min-height:44px">${icon('edit')} ${T('عدّل الحصص', 'Edit quota')}</button>`
          : `<span class="micro">${T('للقراءة فقط', 'Read only')}</span>`}
      </div>
      <p class="micro" style="margin:0">${T('كل شهر يُقاس على حصته: منشورات، تصوير، تقارير، وإعلان.', 'Each month is measured against its quota: posts, shoots, reports and ads.')}</p>
    </div>
    <div>${months.map(key => planCommitRow(c, key, q)).join('')}</div>
  </section>`;
}

/* ---------------- portfolio ---------------- */
function planPortfolioRow(c) {
  const eng = c.engagement || {};
  const contract = V4.contract(c);
  const risk = planRisk(c);
  const riskDot = risk
    ? `<span class="dot" role="img" aria-label="${esc(risk)}" title="${esc(risk)}" style="background:var(--red);margin-inline-start:6px"></span>`
    : '';

  if (!contract) {
    return `<div class="v4-port__row" style="min-height:56px">
      <button type="button" class="v4-port__n" data-v4-scope="${esc(c.id)}"
        style="display:flex;background:none;border:0;padding:0;text-align:start;font:inherit;color:inherit;min-height:44px;justify-content:center">
        <b>${esc(L(c.name))}${riskDot}</b>
        <span>${esc(L(c.sector))}</span>
      </button>
      <span class="v4-port__c">${T('بلا عقد', 'No contract')}</span>
      <span class="v4-port__c" aria-hidden="true"></span>
      <span class="v4-port__num" style="display:flex;justify-content:flex-end">
        ${planCanContract()
          ? `<button type="button" class="btn btn--ghost btn--sm" data-act="plan-contract-new" data-arg="${esc(c.id)}" style="min-height:44px">${icon('plus')} ${T('أنشئ العقد', 'Create contract')}</button>`
          : `<span class="micro">${T('قيد الإعداد', 'In progress')}</span>`}
      </span>
    </div>`;
  }

  const per = V4.currentPeriod(c);
  const ph = V4.currentPhase(c);
  const q = planPrimaryQuota(eng);
  const used = q ? planUsed(eng) : 0;
  const out = planCanMoney() ? planOutstanding(c.id) : 0;
  const status = eng.status || 'draft';
  const periodCell = per
    ? `${T('فترة', 'Period')} ${num(per.ordinal)} · ${esc(planPeriodName(per))}`
    : T('بلا فترات', 'No periods');
  const phaseCell = ph ? `${T('مرحلة', 'Phase')} ${num(ph.ordinal)} · ${esc(phaseStatusLabel(ph.status))}` : '';
  const daysTxt = T(`${num(contract.passed)} من ${num(contract.total)} يوم`, `${num(contract.passed)} of ${num(contract.total)} days`);
  const quotaTxt = q ? `${num(used)} / ${num(q.max)} ${esc(unitLabel(q.unit))}` : '—';

  return `<button type="button" class="v4-port__row" data-v4-scope="${esc(c.id)}" style="min-height:56px;text-align:start">
    <span class="v4-port__n">
      <b>${esc(L(c.name))}${riskDot}</b>
      <span>${esc(L(c.sector))}</span>
    </span>
    <span class="v4-port__c">
      <span style="display:flex;flex-direction:column;gap:4px;white-space:normal">
        <span>${periodCell}</span>
        <span class="row" style="gap:6px;flex-wrap:wrap">
          ${engPill(status)}
          ${phaseCell ? `<span class="micro">${phaseCell}</span>` : ''}
        </span>
      </span>
    </span>
    <span class="v4-port__c">
      <span style="display:flex;flex-direction:column;gap:4px;white-space:normal">
        <span class="v4-port__bar" style="display:block;margin-block-start:0" aria-hidden="true"><i style="width:${contract.pct}%"></i></span>
        <span class="micro">${esc(daysTxt)}</span>
      </span>
    </span>
    <span class="v4-port__num">
      <span style="display:block">${quotaTxt}</span>
      <span style="display:block;color:${out ? 'var(--red)' : 'var(--ink-faint)'}">${planCanMoney() ? (out ? money(out) : T('لا مستحق', 'nothing due')) : ''}</span>
    </span>
  </button>`;
}

function planKpis(clients) {
  const active = clients.filter(c => (c.engagement || {}).status === 'active' && V4.contract(c)).length;
  const paused = clients.filter(c => (c.engagement || {}).status === 'paused').length;
  const soon = clients.filter(c => {
    const k = V4.contract(c);
    return k && k.end >= V4.today() && k.end <= V4.addDays(V4.today(), 60);
  }).length;
  const due = planCanMoney() ? V4.due() : 0;
  const card = (label, value, foot) => `<div class="v4-kpi">
    <span class="v4-kpi__l">${esc(label)}</span>
    <span class="v4-kpi__v">${value}</span>
    ${foot ? `<span class="v4-kpi__f">${esc(foot)}</span>` : ''}
  </div>`;
  return `<div class="v4-kpis">
    ${card(T('عقود نشطة', 'Active contracts'), num(active), T('التسليم مفتوح', 'delivery open'))}
    ${card(T('عقود موقوفة', 'Paused contracts'), num(paused), paused ? T('تحتاج قرارًا', 'need a decision') : T('لا شيء موقوف', 'nothing paused'))}
    ${card(T('تجديد خلال ٦٠ يومًا', 'Renewals in 60 days'), num(soon), soon ? T('افتح العقد وجدّد', 'open the contract') : T('لا تجديد قريب', 'nothing soon'))}
    ${card(T('إجمالي المستحق', 'Total outstanding'), planCanMoney() ? money(due) : '—', planCanMoney() ? T('على كل العملاء', 'across all clients') : T('للمالك فقط', 'owner only'))}
  </div>`;
}

/* ---------------- all clients ---------------- */
function planAllView() {
  const clients = V4.scopeClients();
  const active = clients.filter(c => (c.engagement || {}).status === 'active' && V4.contract(c)).length;
  const total = clients.filter(c => V4.contract(c)).length;
  const aside = v4Aside(
    `<button type="button" class="btn btn--ghost btn--sm" data-act="client-new" style="min-height:44px">${icon('plus')} ${T('عميل جديد', 'New client')}</button>`,
    `${num(active)} <span class="faint" dir="ltr" style="font-size:.42em">/ ${num(total)}</span>`,
    T('عقود نشطة / الإجمالي', 'active / total')
  );
  const head = pageHead({
    title: T('الخطة', 'Plan'),
    lead: T('عقد واحد لكل عميل. السنة هنا، والتنفيذ في المحتوى.',
      'One contract per client. The year lives here; delivery lives in content.'),
    aside
  });

  if (!clients.length) {
    return {
      html: `${head}<div class="empty">
        <div class="empty__t">${T('لا عملاء بعد.', 'No clients yet.')}</div>
        <div class="empty__b">${T('ابدأ بعميل، ثم اكتب عقدًا واحدًا: سنة، ست فترات، وحصة.', 'Start with a client, then write one contract: a year, six periods, a quota.')}</div>
        <button type="button" class="btn btn--ghost" data-act="client-new" style="min-height:44px">${T('عميل جديد', 'New client')}</button>
      </div>`,
      next: typeof ACTIONS['client-new'] === 'function'
        ? { label: T('أنشئ أول عميل', 'Create the first client'), act: 'client-new' }
        : null
    };
  }

  const headRow = `<div class="v4-port__head" aria-hidden="true">
    <span>${T('العميل', 'Client')}</span>
    <span class="v4-port__c" style="font-size:10.5px;color:var(--ink-faint)">${T('الفترة والمرحلة', 'Period & phase')}</span>
    <span class="v4-port__c" style="font-size:10.5px;color:var(--ink-faint)">${T('العقد', 'Contract')}</span>
    <span style="text-align:end">${T('الحصة / المستحق', 'Quota / due')}</span>
  </div>`;
  const rows = clients.map(planPortfolioRow).join('');
  const picked = clients.find(c => (c.engagement || {}).status === 'paused' || !!planRisk(c)) || clients[0];

  return {
    html: `${head}
      ${planKpis(clients)}
      <section class="stack-3">
        <div class="row-between" style="gap:10px;flex-wrap:wrap">
          <h2 class="title" style="font-size:1.05rem">${T('العقود', 'Contracts')}</h2>
          <span class="micro num">${num(clients.length)}</span>
        </div>
        ${headRow}
        <div class="v4-port">${rows}</div>
      </section>`,
    next: picked
      ? {
          label: T(`راجع عقد ${L(picked.name)}`, `Review ${L(picked.name)}`),
          to: `/plan?tab=year&scope=${encodeURIComponent(picked.id)}`
        }
      : null
  };
}

/* ---------------- one client ---------------- */
function planContractEmpty(mode) {
  const draft = mode === 'draft';
  return `<div class="empty">
    <div class="empty__t">${draft
      ? T('العقد قيد الإعداد.', 'The contract is being prepared.')
      : T('لا عقد لهذا العميل بعد.', 'No contract for this client yet.')}</div>
    <div class="empty__b">${draft
      ? T('تظهر الخطة هنا عند التفعيل.', 'The plan appears here once the contract is active.')
      : T('عقد واحد، سنة واحدة، ست فترات. الحصص والشروط تُضاف بعده.',
        'One contract, one year, six periods. Quota and rules follow.')}</div>
    ${draft
      ? ''
      : (planCanContract()
        ? `<button type="button" class="btn btn--ghost" data-act="engagement-new" style="min-height:44px">${T('أنشئ العقد', 'Create the contract')}</button>`
        : `<span class="micro">${T('العقد قيد الإعداد. تظهر الخطة هنا عند التفعيل.', 'The contract is being prepared. The plan appears here once it is active.')}</span>`)}
  </div>`;
}

function planClientNext(c) {
  const eng = c.engagement || {};
  const contract = V4.contract(c);
  const agency = planCanContract();
  const status = eng.status || 'draft';
  if (!contract) {
    return agency && typeof ACTIONS['engagement-new'] === 'function'
      ? { label: T('أنشئ العقد', 'Create the contract'), act: 'engagement-new' }
      : null;
  }
  if (status === 'draft') {
    if (!agency) return null;
    if (typeof ACTIONS['engagement-activate'] === 'function') {
      return { label: T('فعّل العقد', 'Activate the contract'), act: 'engagement-activate' };
    }
    return { label: T('أكمل العقد', 'Finish the contract'), to: '/plan?tab=contract' };
  }
  if (status === 'paused') {
    if (!agency) return null;
    if (typeof ACTIONS['engagement-resume'] === 'function') {
      return { label: T('أعد تفعيل العقد', 'Reactivate the contract'), act: 'engagement-resume' };
    }
    return { label: T('راجع العقد', 'Review the contract'), to: '/plan?tab=contract' };
  }
  if (status === 'ended') {
    return agency
      ? { label: T('راجع العقد', 'Review the contract'), to: '/plan?tab=contract' }
      : null;
  }
  const ph = V4.currentPhase(c);
  if (ph && ph.status === 'active') {
    return { label: T('افتح المحتوى', 'Open content'), to: '/content' };
  }
  const first = (Array.isArray(eng.periods) ? eng.periods : [])[0];
  return {
    label: first
      ? T(`راجع الفترة ${num(first.ordinal)}`, `Review period ${num(first.ordinal)}`)
      : T('راجع السنة', 'Review the year'),
    to: '/plan?tab=year'
  };
}

function planContractTab(c) {
  const res = VIEWS.engagement({ name: 'engagement', query: { client: c.id } }) || { html: '' };
  const back = `<div style="margin-block-end:4px">
    <button type="button" class="chip" data-go="/plan?tab=year" style="height:44px">${backIcon()} ${T('الخطة', 'Plan')}</button>
  </div>`;
  return { html: back + (res.html || ''), next: res.next, mount: res.mount };
}

function planClientView(tab) {
  const c = V4.activeClient();
  const eng = c ? (c.engagement || {}) : {};
  const contract = c ? V4.contract(c) : null;
  const status = eng.status || 'draft';
  const ready = !!contract && (planIsAgency() || status !== 'draft');

  if (!c) {
    return {
      html: `${pageHead({
        title: T('الخطة', 'Plan'),
        lead: T('لا عميل بعد، فلا عقد.', 'No client yet, so no contract.')
      })}<div class="empty">
        <div class="empty__t">${T('ابدأ بعميل.', 'Start with a client.')}</div>
        <div class="empty__b">${T('العقد يُبنى داخل العميل، ثم تُقاس عليه السنة.', 'The contract is built on the client, then the year is measured against it.')}</div>
        <button type="button" class="btn btn--ghost" data-act="client-new" style="min-height:44px">${T('عميل جديد', 'New client')}</button>
      </div>`,
      next: { label: T('أنشئ أول عميل', 'Create the first client'), act: 'client-new' }
    };
  }

  const head = pageHead({
    title: L(c.name),
    lead: ready
      ? `${L(c.sector)} · ${T('سنة واحدة، ست فترات، وثلاث مراحل لكل فترة.',
        'One year, six periods, three phases in each.')}`
      : contract
        ? `${L(c.sector)} · ${T('العقد قيد الإعداد، والخطة تظهر عند التفعيل.',
          'The contract is being prepared; the plan appears once it is active.')}`
        : `${L(c.sector)} · ${T('لا عقد بعد، فلا خطة بعد.', 'No contract yet, so no plan yet.')}`
  });

  if (!ready) {
    return {
      html: `${head}<div class="stack-5">${planContractEmpty(contract ? 'draft' : 'none')}</div>`,
      next: planClientNext(c)
    };
  }

  if (tab === 'contract') return planContractTab(c);

  const body = tab === 'commitments' ? planCommitmentsTab(c) : planYearTab(c);

  return {
    html: `${head}
      <div class="stack-5">
        ${planHero(c, contract)}
        <div class="stack-5">
          ${planTabs(tab)}
          ${body}
        </div>
      </div>`,
    next: planClientNext(c),
    mount(root) {
      if (tab !== 'year') return;
      const live = V4.activeClient();
      if (!live) return;
      const periods = Array.isArray((live.engagement || {}).periods) ? live.engagement.periods : [];
      root.querySelectorAll('[data-plan-period]').forEach(btn => {
        btn.addEventListener('click', () => {
          const p = periods.find(x => x.id === btn.dataset.planPeriod);
          if (!p) return;
          root.querySelectorAll('[data-plan-period]').forEach(b => {
            const on = b === btn;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          const panel = root.querySelector('#planPhasePanel');
          if (panel) panel.innerHTML = planPhasePanel(live, p);
        });
      });
    }
  };
}

/* ---------------- route ---------------- */
VIEWS.plan = function () {
  const tab = planTabNow();
  STATE.planTab = tab;
  const single = !planIsAgency() || STATE.scope !== 'all';
  return single ? planClientView(tab) : planAllView();
};

/* ---------------- actions ---------------- */
ACTIONS['plan-tab'] = el => {
  const raw = el && el.dataset ? el.dataset.arg : 'year';
  const next = !planIsAgency() && raw === 'contract'
    ? 'year'
    : (PLAN_TABS.indexOf(raw) > -1 ? raw : 'year');
  STATE.planTab = next;
  v4SaveUI();
  const rawHash = String(location.hash || '').replace(/^#/, '');
  const [path, query] = rawHash.split('?');
  if (path === '/plan') {
    const params = new URLSearchParams(query || '');
    if (params.get('tab') !== next) {
      params.set('tab', next);
      try { history.replaceState(null, '', '#/plan?' + params.toString()); } catch (e) {}
    }
  }
  render();
};

ACTIONS['plan-contract-new'] = el => {
  const id = el && el.dataset ? el.dataset.arg : '';
  if (!id) return;
  V4.setScope(id);
  setTimeout(() => {
    if (typeof ACTIONS['engagement-new'] === 'function') ACTIONS['engagement-new']();
  }, 240);
};
