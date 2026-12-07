/* ============================================================
   MOZ OS v4 — reports
   One scope, one month, one weekly ledger.
   The month is a lens; the ledger is the work surface.
   ============================================================ */

(function () {
  'use strict';

  /* ---------- month state ---------- */
  let v4RepMonth = '';
  let v4RepScope = '';

  /* the weekly numbers a report carries, in ledger order */
  const REP_CELLS = [
    { k: 'reach', ar: 'الوصول', en: 'Reach' },
    { k: 'impressions', ar: 'الظهور', en: 'Impressions' },
    { k: 'engagement', ar: 'التفاعل', en: 'Engagement' },
    { k: 'followers', ar: 'المتابعون', en: 'Followers' },
    { k: 'signups', ar: 'التسجيلات', en: 'Signups' },
    { k: 'spend', ar: 'الإنفاق', en: 'Spend' }
  ];

  /* ---------- small helpers ---------- */
  const repNum = v => {
    const s = String(v == null ? '' : v).replace(/,/g, '').trim();
    const n = Number(s || 0);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  const repValid = v => {
    const s = String(v == null ? '' : v).replace(/,/g, '').trim();
    if (s === '') return true;
    const n = Number(s);
    return Number.isFinite(n) && n >= 0;
  };
  const repCost = (spend, signups) => (Number(signups) > 0 ? money(Number(spend) / Number(signups)) : '—');
  const repMonth = () => v4RepMonth || V4.monthKey(V4.today());
  const repDay = iso => {
    const s = String(iso || '');
    const d = s.slice(8, 10);
    const m = s.slice(5, 7);
    return d && m ? `${Number(d)}/${Number(m)}` : '—';
  };
  const repCompact = n => {
    const v = Number(n) || 0;
    if (v >= 1000000) return (v / 1000000).toFixed(v % 1000000 ? 1 : 0) + 'M';
    if (v >= 1000) return (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'k';
    return num(v);
  };
  function repShift(key, n) {
    const [y, m] = String(key).split('-').map(Number);
    const d = new Date(y, (m || 1) - 1 + Number(n || 0), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  function repMonthEnd(key) {
    const [y, m] = String(key).split('-').map(Number);
    const dim = new Date(y, m, 0).getDate();
    return `${key}-${String(dim).padStart(2, '0')}`;
  }
  function repLatestMonth(rows) {
    const keys = (rows || []).map(r => V4.monthKey(r.periodStart)).filter(Boolean).sort();
    return keys.length ? keys[keys.length - 1] : V4.monthKey(V4.today());
  }
  function repTotals(rows) {
    return (rows || []).reduce((a, r) => {
      a.reach += Number(r.reach) || 0;
      a.impressions += Number(r.impressions) || 0;
      a.engagement += Number(r.engagement) || 0;
      a.followers += Number(r.followers) || 0;
      a.signups += Number(r.signups) || 0;
      a.spend += Number(r.spend) || 0;
      return a;
    }, { reach: 0, impressions: 0, engagement: 0, followers: 0, signups: 0, spend: 0 });
  }
  function repDelta(now, prev) {
    const a = Number(now) || 0;
    const b = Number(prev) || 0;
    if (!a && !b) return '—';
    if (!b) return T('جديد', 'new');
    const d = Math.round(((a - b) / b) * 100);
    if (!d) return T('بلا تغيير', 'flat');
    return `${d > 0 ? '▲' : '▼'} ${Math.abs(d)}%`;
  }
  function repChev(back) {
    const right = I18N.dir === 'rtl' ? back : !back;
    const d = right ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7';
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  }
  function repKpi(label, value, foot) {
    return `<div class="v4-kpi">
      <span class="v4-kpi__l">${esc(label)}</span>
      <div class="v4-kpi__v num">${value}</div>
      <span class="v4-kpi__f">${foot || ''}</span>
    </div>`;
  }
  const repMonthRows = (rows, month) => (rows || []).filter(r => V4.monthKey(r.periodStart) === month);
  const repWeekly = rows => (rows || []).filter(r => r && (r.type === 'weekly' || !r.type));
  const repSortNewest = (a, b) =>
    String(b.periodStart || '').localeCompare(String(a.periodStart || '')) ||
    V4.clientName(a.clientId).localeCompare(V4.clientName(b.clientId));

  /* ---------- screen ---------- */
  VIEWS.reports = function () {
    const scoped = repWeekly(V4.reports());
    const scopeKey = STATE.scope;

    /* a scope switch with no rows in the month lands on that scope's latest month */
    if (!v4RepMonth || (v4RepScope !== scopeKey && !scoped.some(r => V4.monthKey(r.periodStart) === v4RepMonth))) {
      v4RepMonth = repLatestMonth(scoped);
    }
    v4RepScope = scopeKey;

    const month = repMonth();
    const prevKey = repShift(month, -1);
    const all = STATE.scope === 'all';
    const write = V4.canPlan();
    const monthRows = repMonthRows(scoped, month);
    const prevRows = repMonthRows(scoped, prevKey);
    const now = repTotals(monthRows);
    const before = repTotals(prevRows);
    const scopeArg = all ? null : STATE.scope;
    const reach = V4.reportReach(scopeArg, month);
    const spendNow = V4.reportSpend(scopeArg, month);
    const signupsNow = V4.reportSignups(scopeArg, month);
    const spendPrev = V4.reportSpend(scopeArg, prevKey);
    const signupsPrev = V4.reportSignups(scopeArg, prevKey);
    const latest = scoped.slice().sort((a, b) =>
      String(b.periodEnd || b.periodStart).localeCompare(String(a.periodEnd || a.periodStart)))[0] || null;

    /* ---------- head ---------- */
    const monthBar = `<div class="row" style="gap:4px" role="group" aria-label="${T('اختيار الشهر', 'Month')}">
      <button type="button" class="btn btn--ghost btn--icon" data-act="v4-report-month" data-arg="-1" aria-label="${T('الشهر السابق', 'Previous month')}">${repChev(true)}</button>
      <span class="small strong" aria-live="polite" style="min-width:8.5em;text-align:center">${esc(V4.monthLabel(month))}</span>
      <button type="button" class="btn btn--ghost btn--icon" data-act="v4-report-month" data-arg="1" aria-label="${T('الشهر التالي', 'Next month')}">${repChev(false)}</button>
    </div>`;

    const headActions = `<div class="row row-wrap" style="gap:8px">
      ${monthBar}
      <button type="button" class="btn btn--sm btn--ghost" data-act="v4-report-csv">${icon('file')} ${T('CSV', 'CSV')}</button>
      ${write ? `<button type="button" class="btn btn--sm" data-act="v4-report-new">${icon('plus')} ${T('تقرير أسبوع', 'Weekly report')}</button>` : ''}
    </div>`;

    const head = pageHead({
      title: T('التقارير', 'Reports'),
      lead: T('الوصول والتفاعل والنتائج والإنفاق — أسبوعًا بأسبوع، والشهر مقابل سابقه.',
        'Reach, engagement, results and spend — week by week, and the month against the one before.'),
      aside: v4Aside(headActions, num(reach), T('وصولاً هذا الشهر', 'reach this month'))
    });

    /* ---------- KPIs ---------- */
    const kpis = `<div class="v4-kpis">
      ${repKpi(T('الوصول', 'Reach'), num(reach),
        `${repDelta(reach, before.reach)} ${T('عن الشهر الماضي', 'vs last month')}`)}
      ${repKpi(T('التفاعل', 'Engagement'), num(now.engagement),
        `${repDelta(now.engagement, before.engagement)} ${T('عن الشهر الماضي', 'vs last month')}`)}
      ${repKpi(T('تسجيلات واستفسارات', 'Signups & enquiries'), num(signupsNow),
        `${repDelta(signupsNow, signupsPrev)} ${T('عن الشهر الماضي', 'vs last month')}`)}
      ${repKpi(T('الإنفاق', 'Spend'), money(spendNow),
        `${repDelta(spendNow, spendPrev)} ${T('عن الشهر الماضي', 'vs last month')} · ${T('تكلفة النتيجة', 'cost per result')} ${repCost(spendNow, signupsNow)}`)}
    </div>`;

    /* ---------- trend: the last eight weeks up to this month ---------- */
    let trend = '';
    const byWeek = new Map();
    const end = repMonthEnd(month);
    scoped.forEach(r => {
      const start = String(r.periodStart || '');
      if (!start || start > end) return;
      byWeek.set(start, (byWeek.get(start) || 0) + (Number(r.reach) || 0));
    });
    const weeks = [...byWeek.keys()].sort().slice(-8).map(k => ({ start: k, reach: byWeek.get(k) }));
    if (weeks.length >= 2) {
      const top = Math.max(...weeks.map(w => w.reach), 1);
      const bars = weeks.map(w => {
        const h = Math.max(2, Math.round((w.reach / top) * 100));
        const nowBar = V4.monthKey(w.start) === month;
        return `<div class="v4-spark__b${nowBar ? ' is-now' : ''}" style="height:${h}%" title="${esc(`${dateShort(w.start)} — ${num(w.reach)}`)}"><span>${repCompact(w.reach)}</span></div>`;
      }).join('');
      const labels = weeks.map(w => `<span>${esc(repDay(w.start))}</span>`).join('');
      trend = `<section class="v4-trend" aria-label="${T('الوصول الأسبوعي', 'Weekly reach')}">
        <div class="v4-trend__head">
          <span>${T('الوصول — آخر ثمانية أسابيع', 'Reach — last eight weeks')}</span>
          <span>${esc(V4.monthLabel(month))}</span>
        </div>
        <div class="v4-spark" role="img" aria-label="${T(`الوصول الأسبوعي، آخر ${weeks.length} أسابيع`, `Weekly reach, last ${weeks.length} weeks`)}">
          ${bars}
        </div>
        <div class="v4-spark__labels" aria-hidden="true">${labels}</div>
      </section>`;
    }

    /* ---------- all scope: one row per client, before the ledger ---------- */
    let summary = '';
    if (all && monthRows.length) {
      const rows = V4.scopeClients().map(c => {
        const mine = monthRows.filter(r => r.clientId === c.id);
        return { c, n: mine.length, t: repTotals(mine) };
      }).filter(x => x.n > 0);
      if (rows.length) {
        summary = `<section style="margin-block:4px 18px" aria-labelledby="repByClient">
          <div class="row-between" style="margin-block-end:8px">
            <h2 class="title" id="repByClient" style="font-size:1rem">${T('بالعميل', 'By client')}</h2>
            <span class="micro">${esc(V4.monthLabel(month))}</span>
          </div>
          <div class="v4-table-wrap">
            <table class="table">
              <thead><tr>
                <th scope="col">${T('العميل', 'Client')}</th>
                <th scope="col" class="num">${T('الوصول', 'Reach')}</th>
                <th scope="col" class="num">${T('الإنفاق', 'Spend')}</th>
                <th scope="col" class="num">${T('التسجيلات', 'Signups')}</th>
                <th scope="col" class="num">${T('تكلفة النتيجة', 'Cost/result')}</th>
                <th scope="col" class="num">${T('التقارير', 'Reports')}</th>
              </tr></thead>
              <tbody>
                ${rows.map(x => `<tr data-v4-scope="${esc(x.c.id)}" style="cursor:pointer">
                  <td>${V4.clientTag(x.c.id)}</td>
                  <td class="num">${num(x.t.reach)}</td>
                  <td class="num">${money(x.t.spend)}</td>
                  <td class="num">${num(x.t.signups)}</td>
                  <td class="num">${repCost(x.t.spend, x.t.signups)}</td>
                  <td class="num">${num(x.n)}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </section>`;
      }
    }

    /* ---------- ledger ---------- */
    let ledger = '';
    if (monthRows.length) {
      const rows = monthRows.slice().sort(repSortNewest).map(r => {
        const label = `${dateShort(r.periodStart)}${all ? ' — ' + V4.clientName(r.clientId) : ''}`;
        const cells = REP_CELLS.map(c => {
          const field = T(c.ar, c.en);
          if (!write) return `<td class="num" data-rep="${esc(r.id)}" data-field="${c.k}">${num(r[c.k])}</td>`;
          return `<td><input class="cell" type="number" inputmode="decimal" min="0" step="${c.k === 'spend' ? 'any' : '1'}"
            value="${repNum(r[c.k])}" data-rep="${esc(r.id)}" data-field="${c.k}"
            aria-label="${esc(`${field} — ${label}`)}" style="height:44px"></td>`;
        }).join('');
        return `<tr data-report="${esc(r.id)}">
          <td>
            <div class="stack-1">
              <span class="small" style="font-size:11.5px;white-space:nowrap">${dateShort(r.periodStart)} — ${dateShort(r.periodEnd)}</span>
              ${all ? V4.clientTag(r.clientId, { plain: true }) : ''}
            </div>
          </td>
          ${cells}
          <td class="num" data-cost="${esc(r.id)}">${repCost(r.spend, r.signups)}</td>
          <td>
            <div class="row" style="gap:4px;justify-content:flex-end">
              ${write ? `<button type="button" class="btn btn--icon btn--ghost" data-act="v4-report-edit" data-arg="${esc(r.id)}" aria-label="${esc(`${T('عدّل التقرير', 'Edit report')} — ${label}`)}">${icon('edit')}</button>
              <button type="button" class="btn btn--icon btn--ghost" data-act="v4-report-del" data-arg="${esc(r.id)}" aria-label="${esc(`${T('احذف التقرير', 'Delete report')} — ${label}`)}">${icon('trash')}</button>` : ''}
              ${!write && r.status === 'sent' ? `<button type="button" class="btn btn--sm btn--ghost" data-act="report-ack" data-arg="${esc(r.id)}">${T('أقرّ', 'Acknowledge')}</button>` : ''}
            </div>
          </td>
        </tr>`;
      }).join('');

      const foot = `<tfoot><tr>
        <td>${T('الإجمالي', 'Total')}</td>
        <td class="num" data-total="reach">${num(now.reach)}</td>
        <td class="num" data-total="impressions">${num(now.impressions)}</td>
        <td class="num" data-total="engagement">${num(now.engagement)}</td>
        <td class="num" data-total="followers">${num(now.followers)}</td>
        <td class="num" data-total="signups">${num(now.signups)}</td>
        <td class="num" data-total="spend">${money(now.spend)}</td>
        <td class="num" data-total="cost">${repCost(now.spend, now.signups)}</td>
        <td></td>
      </tr></tfoot>`;

      ledger = `<section aria-labelledby="repLedgerTitle">
        <div class="row-between row-wrap" style="margin-block-end:8px">
          <h2 class="title" id="repLedgerTitle" style="font-size:1rem">${T('سجل الأسابيع', 'Weekly ledger')}</h2>
          <span class="micro">${T('عدّل أي رقم في مكانه؛ يُحفظ عند الخروج من الحقل.', 'Edit any number in place; it saves when you leave the field.')}</span>
        </div>
        <div class="v4-ledger" data-rep-ledger>
          <table>
            <caption class="sr">${T('تقارير الأسابيع لهذا الشهر — نتائج قابلة للتعديل', 'Weekly reports for this month — editable results')}</caption>
            <thead><tr>
              <th scope="col">${T('الأسبوع', 'Week')}</th>
              ${REP_CELLS.map(c => `<th scope="col">${T(c.ar, c.en)}</th>`).join('')}
              <th scope="col">${T('تكلفة النتيجة', 'Cost/result')}</th>
              <th scope="col">${T('إجراءات', 'Actions')}</th>
            </tr></thead>
            <tbody>${rows}</tbody>
            ${foot}
          </table>
        </div>
      </section>`;
    } else {
      ledger = `<div class="v4-empty">
        <b>${T('لا تقارير لهذا الشهر.', 'No reports this month.')}</b>
        <span>${all
          ? T('لم يُسلَّم تقرير أسبوعي من أي عميل في هذا الشهر.', 'No client has a weekly report in this month.')
          : T('لم يُسلَّم تقرير أسبوعي لهذا العميل في هذا الشهر.', 'This client has no weekly report in this month.')}</span>
        ${write ? `<button type="button" class="btn" data-act="v4-report-new">${icon('plus')} ${T('أنشئ تقرير الأسبوع', 'Create the weekly report')}</button>` : ''}
      </div>`;
    }

    /* ---------- client scope: ads budget + owner-only quality ---------- */
    let panels = '';
    if (!all) {
      const client = V4.activeClient();
      const cid = STATE.scope;
      const budgetMonth = V4.monthKey(V4.today());
      const budget = Store.list('adBudgets').find(b =>
        String(b.month || '').slice(0, 7) === budgetMonth &&
        (b.clientId === cid || b.engagementId === cid));
      const budgetSpend = V4.reportSpend(cid, budgetMonth);

      let budgetBody = `<p class="small muted">${T('لا ميزانية محددة لهذا الشهر.', 'No budget set for this month.')}</p>`;
      if (budget) {
        const allocated = Number(budget.allocated) || Number(budget.amount) || 0;
        const left = allocated - budgetSpend;
        const pct = allocated > 0 ? Math.min(100, Math.round((budgetSpend / allocated) * 100)) : 0;
        budgetBody = `<div class="kv">
          <div class="kv__row"><span class="kv__k">${T('المخصص', 'Allocated')}</span><span class="kv__v num">${money(allocated)}</span></div>
          <div class="kv__row"><span class="kv__k">${T('المنفق', 'Spent')}</span><span class="kv__v num">${money(budgetSpend)}</span></div>
          <div class="kv__row"><span class="kv__k">${T('المتبقي', 'Remaining')}</span><span class="kv__v num">${money(left)}</span></div>
        </div>
        <div class="bar" aria-hidden="true" style="margin-block-start:10px"><span class="bar__fill" style="width:${pct}%"></span></div>
        <div class="row-between" style="margin-block-start:8px">
          <span class="micro">${pct}% ${T('من الميزانية', 'of budget')}</span>
          ${left < 0 ? `<span class="pill pill--red">${T('تجاوز', 'Over')} ${money(Math.abs(left))}</span>` : ''}
        </div>`;
      }

      const adsPanel = `<section class="v4-day" aria-labelledby="repAdsTitle">
        <div class="v4-day__h">
          <b id="repAdsTitle">${T('ميزانية الإعلان', 'Ad budget')}</b>
          <span class="micro">${esc(V4.monthLabel(budgetMonth))}</span>
        </div>
        ${budgetBody}
      </section>`;

      let qualityPanel = '';
      if (STATE.role === 'owner' && client) {
        const allDefects = Store.list('defects');
        const anyTagged = allDefects.some(d => d.client || d.clientId || d.engagementId);
        const defects = (anyTagged
          ? allDefects.filter(d => d.client === cid || d.clientId === cid || d.engagementId === cid)
          : allDefects
        ).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));

        const penOf = d => {
          const own = Number(d.penalty) || Number(d.penalties) || 0;
          const linked = Store.list('penalties')
            .filter(p => p.defectId === d.id || (p.clientId === cid && !p.defectId))
            .reduce((n, p) => n + (Number(p.amount) || Number(p.value) || 0), 0);
          return own + linked;
        };
        const totalPenalty = defects.reduce((n, d) => n + penOf(d), 0);

        const rows = defects.map(d => `<div class="kv__row">
          <span class="kv__k" style="display:flex;flex-direction:column;gap:2px">
            <span class="small strong">${esc(L(d.type) || '—')}</span>
            <span class="micro">${d.at ? dateShort(d.at) : '—'}${d.evidence ? ' · ' + esc(L(d.evidence)) : ''}</span>
          </span>
          <span class="kv__v" style="display:flex;align-items:center;gap:6px">
            ${statusPill(d.status || 'open')}
            ${penOf(d) ? `<span class="pill pill--red">${money(penOf(d))}</span>` : ''}
          </span>
        </div>`).join('');

        qualityPanel = `<section class="v4-day" aria-labelledby="repQualityTitle">
          <div class="v4-day__h">
            <b id="repQualityTitle">${T('الجودة', 'Quality')}</b>
            ${totalPenalty ? `<span class="pill pill--red">${money(totalPenalty)}</span>` : `<span class="micro">${T('للقراءة فقط', 'Read-only')}</span>`}
          </div>
          ${defects.length ? `<div class="kv">${rows}</div>` : `<p class="small muted">${T('لا ملاحظات جودة مسجّلة لهذا العميل.', 'No quality notes recorded for this client.')}</p>`}
          ${!anyTagged && defects.length ? `<p class="micro" style="margin-block-start:8px">${T('ملاحظات غير مسندة لعميل بعد.', 'Notes are not yet assigned to a client.')}</p>` : ''}
        </section>`;
      }

      panels = `<div class="grid${qualityPanel ? ' grid--2' : ''}" style="margin-block-start:16px">${adsPanel}${qualityPanel}</div>`;
    }

    /* ---------- next ---------- */
    const next = scoped.length
      ? { label: T('راجع آخر تقرير', 'Review the latest report'), act: 'v4-report-view', arg: latest.id }
      : { label: T('أنشئ أول تقرير أسبوعي', 'Create the first weekly report'), act: 'v4-report-new' };

    return {
      html: `${head}${kpis}${trend}${summary}${ledger}${panels}`,
      next,
      mount(root) {
        const table = root.querySelector('[data-rep-ledger]');
        if (!table) return;

        /* live cost/result + totals while typing, save + render on change */
        table.addEventListener('input', e => {
          if (!e.target.closest('input.cell')) return;
          v4RepSyncLedger(table);
        });
        table.addEventListener('change', e => {
          const input = e.target.closest('input.cell');
          if (!input) return;
          const rec = Store.get('reports', input.dataset.rep);
          const field = input.dataset.field;
          if (!rec || !field) return;
          const n = Number(input.value);
          if (!Number.isFinite(n) || n < 0) {
            input.value = repNum(rec[field]);
            v4RepSyncLedger(table);
            return;
          }
          if (repNum(rec[field]) === n) { v4RepSyncLedger(table); return; }
          try {
            Store.update('reports', rec.id, { [field]: n });
          } catch (err) {
            input.value = repNum(rec[field]);
            v4RepSyncLedger(table);
            toast(T('تعذّر الحفظ. أُعيد الرقم السابق.', 'Could not save. The previous number is back.'));
            return;
          }
          render();
        });
      }
    };
  };

  /* recompute the two derived numbers in the DOM, no re-render */
  function v4RepSyncLedger(table) {
    const sums = { reach: 0, impressions: 0, engagement: 0, followers: 0, signups: 0, spend: 0 };
    table.querySelectorAll('tr[data-report]').forEach(tr => {
      const vals = {};
      tr.querySelectorAll('input.cell').forEach(input => {
        const n = repNum(input.value);
        vals[input.dataset.field] = n;
        if (sums[input.dataset.field] != null) sums[input.dataset.field] += n;
      });
      const cost = tr.querySelector('[data-cost]');
      if (cost) cost.textContent = repCost(vals.spend, vals.signups);
    });
    Object.keys(sums).forEach(k => {
      const cell = table.querySelector(`[data-total="${k}"]`);
      if (!cell) return;
      cell.textContent = k === 'spend' ? money(sums[k]) : num(sums[k]);
    });
    const totalCost = table.querySelector('[data-total="cost"]');
    if (totalCost) totalCost.textContent = repCost(sums.spend, sums.signups);
  }

  /* ---------- sheet: create / edit ---------- */
  function v4RepSheet(rec) {
    const all = STATE.scope === 'all';
    const clients = V4.scopeClients();
    if (!clients.length) {
      toast(T('لا عميل في نطاقك.', 'No client in your scope.'));
      return;
    }

    const clientId = rec ? rec.clientId : (all ? (V4.activeClient() || clients[0]).id : STATE.scope);
    const start = rec ? rec.periodStart : V4.weekStart(V4.today());
    const fields = [];

    if (all) {
      fields.push(Form.combo({
        name: 'client',
        label: T('العميل', 'Client'),
        value: clientId,
        required: true,
        options: clients.map(c => ({ value: c.id, label: L(c.name), meta: L(c.sector) }))
      }));
    }
    fields.push(Form.date({
      name: 'weekStart',
      label: T('بداية الأسبوع', 'Week start'),
      value: start,
      required: true,
      hint: T('النهاية تلقائيًا بعد ستة أيام.', 'The end follows six days later.')
    }));
    fields.push(Form.text({
      name: 'reach',
      label: T('الوصول', 'Reach'),
      value: rec ? repNum(rec.reach) : '',
      placeholder: '0',
      dir: 'ltr'
    }));
    fields.push(Form.text({
      name: 'engagement',
      label: T('التفاعل', 'Engagement'),
      value: rec ? repNum(rec.engagement) : '',
      placeholder: '0',
      dir: 'ltr'
    }));
    fields.push(Form.text({
      name: 'signups',
      label: T('تسجيلات واستفسارات', 'Signups & enquiries'),
      value: rec ? repNum(rec.signups) : '',
      placeholder: '0',
      dir: 'ltr'
    }));
    fields.push(Form.money({
      name: 'spend',
      label: T('الإنفاق', 'Spend'),
      value: rec ? repNum(rec.spend) : '',
      currency: 'USD'
    }));
    fields.push(Form.textarea({
      name: 'notes',
      label: T('ملاحظات', 'Notes'),
      value: rec ? String(rec.notes || '') : '',
      rows: 3,
      maxlength: 280,
      placeholder: T('ما يحتاج سياقًا الأسبوع القادم.', 'What needs context next week.')
    }));

    Form.sheet({
      title: rec ? T('عدّل تقرير الأسبوع', 'Edit the weekly report') : T('تقرير أسبوع', 'Weekly report'),
      sub: rec
        ? `${V4.clientName(rec.clientId)} · ${dateShort(rec.periodStart)} — ${dateShort(rec.periodEnd)}`
        : (all
          ? T('نتائج أسبوع واحد لعميل واحد. الظهور والمتابعون من السجل.', 'One week for one client. Impressions and followers live in the ledger.')
          : `${V4.clientName(STATE.scope)} · ${T('الظهور والمتابعون يُعدّلان في السجل.', 'Impressions and followers are edited in the ledger.')}`),
      fields,
      submitLabel: rec ? T('احفظ التعديل', 'Save changes') : T('احفظ التقرير', 'Save the report'),
      validate(values) {
        const errs = {};
        ['reach', 'engagement', 'signups'].forEach(k => {
          if (!repValid(values[k])) errs[k] = T('أدخل رقمًا غير سالب.', 'Enter a non-negative number.');
        });
        return errs;
      },
      onSubmit(values) {
        const targetClient = all ? values.client : (STATE.scope !== 'all' ? STATE.scope : clientId);
        const weekStart = values.weekStart;
        if (!targetClient || !weekStart) return false;

        const clash = Store.list('reports').find(r =>
          r.type === 'weekly' &&
          r.clientId === targetClient &&
          r.periodStart === weekStart &&
          (!rec || r.id !== rec.id));
        if (clash) {
          return { weekStart: T('يوجد تقرير لهذا الأسبوع بالفعل.', 'A report already exists for this week.') };
        }

        const spend = repNum(values.spend);
        const patch = {
          clientId: targetClient,
          periodStart: weekStart,
          periodEnd: V4.addDays(weekStart, 6),
          type: 'weekly',
          status: rec ? (rec.status || 'sent') : 'sent',
          reach: repNum(values.reach),
          engagement: repNum(values.engagement),
          signups: repNum(values.signups),
          spend,
          notes: String(values.notes || '').trim()
        };

        try {
          if (rec) {
            Store.update('reports', rec.id, patch);
            toast(T('حُفظ التعديل.', 'Changes saved.'));
          } else {
            Store.create('reports', Object.assign({}, patch, {
              impressions: 0,
              followers: 0,
              sentAt: new Date().toISOString(),
              campaigns: spend ? 1 : 0
            }));
            toast(T('أُضيف تقرير الأسبوع.', 'Weekly report added.'));
          }
        } catch (err) {
          return { weekStart: T('تعذّر الحفظ. تحقق من التاريخ.', 'Could not save. Check the date.') };
        }

        v4RepMonth = V4.monthKey(weekStart);
        render();
        return true;
      }
    });
  }

  /* ---------- actions ---------- */
  Object.assign(ACTIONS, {
    'v4-report-month'(el) {
      const step = Number(el.dataset.arg) || 0;
      if (!step) return;
      v4RepMonth = repShift(repMonth(), step);
      render();
    },

    'v4-report-new'() {
      if (!V4.canPlan()) return;
      v4RepSheet(null);
    },

    'v4-report-edit'(el) {
      if (!V4.canPlan()) return;
      const rec = Store.get('reports', el && el.dataset ? el.dataset.arg : '');
      if (!rec) return;
      v4RepSheet(rec);
    },

    'v4-report-view'(el) {
      const r = Store.get('reports', el && el.dataset ? el.dataset.arg : '');
      if (!r) return;
      const rows = [
        [T('الأسبوع', 'Week'), `${dateLong(r.periodStart)} — ${dateLong(r.periodEnd)}`],
        [T('الوصول', 'Reach'), num(repNum(r.reach))],
        [T('الظهور', 'Impressions'), num(repNum(r.impressions))],
        [T('التفاعل', 'Engagement'), num(repNum(r.engagement))],
        [T('المتابعون', 'Followers'), num(repNum(r.followers))],
        [T('تسجيلات واستفسارات', 'Signups & enquiries'), num(repNum(r.signups))],
        [T('الإنفاق', 'Spend'), money(repNum(r.spend))],
        [T('تكلفة النتيجة', 'Cost/result'), repCost(r.spend, r.signups)]
      ];
      openSheet({
        title: T('تقرير الأسبوع', 'Weekly report'),
        sub: `${V4.clientName(r.clientId)} · ${V4.monthLabel(V4.monthKey(r.periodStart))}`,
        body: `<div class="stack-4">
          <div class="kv">${rows.map(x => `<div class="kv__row"><span class="kv__k">${esc(x[0])}</span><span class="kv__v num">${x[1]}</span></div>`).join('')}</div>
          ${r.notes ? `<div class="stack-2"><span class="micro">${T('ملاحظات', 'Notes')}</span><p class="small">${esc(r.notes)}</p></div>` : ''}
          <div class="row row-wrap" style="gap:8px">
            ${statusPill(r.status || 'sent')}
            ${r.sentAt ? `<span class="micro">${T('أُرسل', 'Sent')} ${dateShort(String(r.sentAt).slice(0, 10))}</span>` : ''}
          </div>
        </div>`,
        foot: `<button type="button" class="btn btn--ghost" data-close>${T('إغلاق', 'Close')}</button>
          ${V4.canPlan()
            ? `<button type="button" class="btn" id="repSheetEdit">${icon('edit')} ${T('عدّل', 'Edit')}</button>`
            : (r.status === 'sent' ? `<button type="button" class="btn" id="repSheetAck">${T('أقرّ الاستلام', 'Acknowledge')}</button>` : '')}`,
        onMount(layer, close) {
          const edit = layer.querySelector('#repSheetEdit');
          if (edit) {
            edit.addEventListener('click', () => {
              close();
              setTimeout(() => ACTIONS['v4-report-edit']({ dataset: { arg: r.id } }), 180);
            });
          }
          const ack = layer.querySelector('#repSheetAck');
          if (ack) ack.addEventListener('click', () => {
            Store.update('reports', r.id, { status: 'acknowledged', ackAt: new Date().toISOString() });
            close(); render(); toast(T('أُقرّ الاستلام.', 'Acknowledged.'));
          });
        }
      });
    },

    'v4-report-del'(el) {
      if (!V4.canPlan()) return;
      const r = Store.get('reports', el && el.dataset ? el.dataset.arg : '');
      if (!r) return;
      const label = `${dateShort(r.periodStart)} — ${V4.clientName(r.clientId)}`;
      const undo = Store.remove('reports', r.id);
      if (!undo) return;
      render();
      Form.undo(T(`حُذف تقرير ${label}`, `Deleted ${label}`), () => {
        undo();
        render();
        toast(T('أُعيد التقرير.', 'Report restored.'));
      });
    },

    'v4-report-csv'() {
      const month = repMonth();
      const rows = repMonthRows(repWeekly(V4.reports()), month).slice().sort(repSortNewest);
      if (!rows.length) {
        toast(T('لا تقارير في هذا الشهر للتصدير.', 'No reports in this month to export.'));
        return;
      }
      const csv = typeof downloadCsv === 'function' ? downloadCsv : null;
      if (!csv) {
        toast(T('التصدير غير متاح.', 'Export is not available.'));
        return;
      }
      const header = [
        T('العميل', 'Client'), T('بداية الأسبوع', 'Week start'), T('نهاية الأسبوع', 'Week end'),
        T('الوصول', 'Reach'), T('الظهور', 'Impressions'), T('التفاعل', 'Engagement'),
        T('المتابعون', 'Followers'), T('التسجيلات', 'Signups'), T('الإنفاق', 'Spend'),
        T('تكلفة النتيجة', 'Cost/result'), T('ملاحظات', 'Notes')
      ];
      const body = rows.map(r => [
        V4.clientName(r.clientId), r.periodStart, r.periodEnd,
        repNum(r.reach), repNum(r.impressions), repNum(r.engagement),
        repNum(r.followers), repNum(r.signups), repNum(r.spend),
        repCost(r.spend, r.signups), r.notes || ''
      ]);
      const t = repTotals(rows);
      body.push([
        T('الإجمالي', 'Total'), '', '',
        t.reach, t.impressions, t.engagement, t.followers, t.signups, t.spend,
        repCost(t.spend, t.signups), ''
      ]);
      csv(`moz-reports-${month}.csv`, [header].concat(body));
      if (typeof audit === 'function') audit('export', 'reports', `${month}.csv`);
      toast(T('نُزّل ملف التقارير.', 'Reports file downloaded.'));
    }
  });
})();
