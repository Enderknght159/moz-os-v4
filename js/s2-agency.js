/* ============================================================
   s2 — agency: approvals · shoots · billing · cash · pnl · settings
   ============================================================ */

/* ---------------- approvals ---------------- */
/* one queue over the same collections the item lens writes: items and their
   platform variants. The stage is the decision that is still owed, not a copy
   of the item page's chain logic. */
const AP_REJECT_MIN = 10;

function apRuleValue(clientId, code, fallback) {
  const client = CLIENTS[clientId];
  const rules = client && client.engagement && Array.isArray(client.engagement.rules)
    ? client.engagement.rules : [];
  const rule = rules.find(r => r && r.code === code && r.active !== false);
  const n = rule ? Number(rule.value) : 0;
  return n > 0 ? n : fallback;
}
function apCan(stage) {
  const role = ROLE[STATE.role];
  if (!role || !role.caps || typeof role.caps.has !== 'function') return false;
  return role.caps.has(stage === 'client' ? 'approval.client' : 'approval.internal');
}
function apRound(record) { return Number(record && record.roundNo) || 1; }
function apPlatform(v) {
  const label = typeof itemPlatformLabel === 'function' ? itemPlatformLabel(v.platform) : String(v.platform || '');
  return label + (v.handle ? ` · @${v.handle}` : '');
}
function apWaitHours(subject) {
  const stamp = subject.createdAt || subject.updatedAt;
  if (stamp) {
    const h = (Date.now() - new Date(stamp).getTime()) / 3600000;
    if (isFinite(h) && h >= 0) return h;
  }
  if (subject.kind === 'item') {
    const total = apRuleValue(subject.clientId, 'review_window_hours', 72);
    const left = Number(subject.hoursLeft);
    if (total > 0 && isFinite(left) && left >= 0 && left < total) return total - left;
  }
  return null;
}
function apAge(hours) {
  if (hours == null) return T('—', '—');
  if (hours < 1) return T('الآن', 'now');
  if (hours >= 48) return T(`${Math.round(hours / 24)} يومًا`, `${Math.round(hours / 24)}d`);
  return T(`${Math.round(hours)} ساعة`, `${Math.round(hours)}h`);
}
function apStageLabel(stage) {
  return stage === 'client' ? T('عند العميل', 'With client') : T('مراجعة داخلية', 'Internal review');
}
function apItemSubject(item, stage) {
  const client = CLIENTS[item.client];
  const subject = {
    key: 'item:' + item.id,
    kind: 'item',
    id: item.id,
    clientId: item.client,
    title: L(item.title),
    version: Number(item.version) || 1,
    round: apRound(item),
    stage,
    status: item.status,
    thumb: item.thumb || (client ? client.tag : ''),
    hoursLeft: Number(item.hoursLeft) || 0,
    createdAt: item.createdAt || item.updatedAt || ''
  };
  subject.waiting = apWaitHours(subject);
  return subject;
}
function apVariantSubject(variant, item) {
  const clientId = variant.clientId || item.client;
  const client = CLIENTS[clientId];
  const subject = {
    key: 'variant:' + variant.id,
    kind: 'variant',
    id: variant.id,
    itemId: item.id,
    clientId,
    title: `${L(item.title)} · ${apPlatform(variant)}`,
    version: Number(variant.version) || Number(item.version) || 1,
    round: Number(variant.roundNo) || apRound(item),
    stage: variant.status === 'client_review' ? 'client' : 'internal_lead',
    status: variant.status,
    thumb: client ? client.tag : '',
    hoursLeft: Number(item.hoursLeft) || 0,
    createdAt: variant.createdAt || variant.updatedAt || ''
  };
  subject.waiting = apWaitHours(subject);
  return subject;
}
function apSubjects() {
  const role = ROLE[STATE.role];
  const clientDoor = !!(role && role.door === 'client');
  const mine = item => !clientDoor || (item && item.client === STATE.clientId);
  const out = [];
  ITEMS.forEach(item => {
    if (!mine(item)) return;
    if (item.status === 'internal' || item.status === 'internal_review') {
      out.push(apItemSubject(item, 'internal_lead'));
    } else if (item.status === 'client_review') {
      out.push(apItemSubject(item, 'client'));
    }
  });
  Store.list('variants').forEach(variant => {
    if (!variant || (variant.status !== 'internal_review' && variant.status !== 'client_review')) return;
    const item = ITEMS.find(i => i.id === variant.itemId);
    if (!item || !mine(item)) return;
    out.push(apVariantSubject(variant, item));
  });
  return out;
}
function apSubjectByKey(key) {
  return apSubjects().find(s => s.key === key) || null;
}
function apVariantSync(itemId, status, all) {
  if (typeof itemSyncVariants === 'function') itemSyncVariants(itemId, status, all);
}
function apRecord(subject, decision, note) {
  Store.create('approvals', {
    subjectType: subject.kind === 'variant' ? 'content_variant' : 'content_item',
    subjectId: subject.id,
    subjectVersion: subject.version,
    stage: subject.stage,
    decision,
    roundNo: subject.round,
    note: note || '',
    actor: currentActor(),
    decidedAt: new Date().toISOString()
  });
}
function apApprove(subject) {
  if (!subject || !apCan(subject.stage)) return false;
  if (subject.kind === 'item') {
    const item = ITEMS.find(i => i.id === subject.id);
    if (!item) return false;
    if (subject.stage === 'internal_lead') {
      if (['client_review', 'approved', 'scheduled', 'published'].indexOf(item.status) > -1) return false;
      apRecord(subject, 'approved');
      Store.update('items', item.id, { status: 'client_review', roundNo: subject.round });
      apVariantSync(item.id, 'client_review');
      return true;
    }
    if (item.status !== 'client_review') return false;
    apRecord(subject, 'approved');
    Store.update('items', item.id, { status: 'approved' });
    apVariantSync(item.id, 'approved', true);
    return true;
  }
  const variant = Store.list('variants').find(v => v.id === subject.id);
  if (!variant) return false;
  const wanted = subject.stage === 'client' ? 'client_review' : 'internal_review';
  if (variant.status !== wanted) return false;
  apRecord(subject, 'approved');
  Store.update('variants', variant.id, {
    status: subject.stage === 'client' ? 'approved' : 'client_review',
    roundNo: subject.round
  });
  return true;
}
function apReject(subject, reason) {
  const note = String(reason || '').trim();
  if (!subject || !apCan(subject.stage) || note.length < AP_REJECT_MIN) return false;
  if (subject.kind === 'item') {
    const item = ITEMS.find(i => i.id === subject.id);
    if (!item || item.status === 'approved' || item.status === 'published') return false;
    apRecord(subject, 'rejected', note);
    Store.update('items', item.id, { status: 'changes', roundNo: subject.round + 1 });
    apVariantSync(item.id, 'changes');
    return true;
  }
  const variant = Store.list('variants').find(v => v.id === subject.id);
  if (!variant) return false;
  apRecord(subject, 'rejected', note);
  Store.update('variants', variant.id, { status: 'changes', roundNo: subject.round + 1 });
  return true;
}
function apRow(subject) {
  const client = CLIENTS[subject.clientId];
  const can = apCan(subject.stage);
  const statusKey = subject.status === 'internal_review' ? 'internal' : subject.status;
  return `<div class="ap-row">
    <span class="ap-row__th" aria-hidden="true">${esc(subject.thumb)}</span>
    <span class="ap-row__b">
      <span class="ap-row__t">${esc(subject.title)}</span>
      <span class="ap-row__m">
        ${statusPill(statusKey)}
        <span>${esc(client ? L(client.name) : subject.clientId)} · ${T('نسخة', 'v')} ${esc(String(subject.version))}</span>
        <span class="micro">${esc(apStageLabel(subject.stage))} · ${T('الجولة', 'R')} <span class="num">${esc(String(subject.round))}</span></span>
        <span class="micro">${T('العمر', 'Age')} ${esc(apAge(subject.waiting))}</span>
      </span>
    </span>
    <span class="ap-row__a">
      ${can ? `<button type="button" class="btn btn--sm btn--ghost" data-act="ap-approve" data-arg="${esc(subject.key)}">${T('اعتمد', 'Approve')}</button>
        <button type="button" class="btn btn--sm btn--plain" data-act="ap-reject" data-arg="${esc(subject.key)}">${T('ارفض', 'Reject')}</button>`
        : `<span class="micro">${subject.stage === 'client' ? T('بانتظار العميل', 'Waiting on the client') : T('قرار غيرك', 'Not yours to decide')}</span>`}
    </span>
  </div>`;
}
function apSection(titleKey, list, hint) {
  if (!list.length) return '';
  return `<section style="margin-block-start:26px">
    <div class="row-between" style="padding-block-end:8px">
      <h2 class="title">${esc(titleKey)} <span class="micro">${list.length}</span></h2>
      <span class="micro">${esc(hint)}</span>
    </div>
    <div class="rows">${list.map(apRow).join('')}</div>
  </section>`;
}

VIEWS.approvals = function () {
  const subjects = apSubjects();
  const internal = subjects.filter(s => s.stage === 'internal_lead');
  const client = subjects.filter(s => s.stage === 'client');
  const actionable = subjects.filter(s => apCan(s.stage));

  return {
    html: `${pageHead({
      title: T('الاعتمادات', 'Approvals'),
      lead: T('قرار واحد لكل نسخة: داخليًا قبل العميل، ثم العميل. كل ضغطة تُسجَّل باسم صاحبها ووقتها.',
        'One decision per version: internal before the client, then the client. Every press is logged with its actor and time.'),
      aside: headFigure(num2(subjects.length), T('في انتظار قرار', 'waiting on a decision')),
      meta: `<span>${T('داخلي', 'Internal')} <b class="num">${internal.length}</b></span>
        <span class="dot"></span>
        <span>${T('عند العميل', 'With client')} <b class="num">${client.length}</b></span>
        ${actionable.length ? `<span class="dot"></span><span>${T('قرارك أنت', 'Yours to decide')} <b class="num">${actionable.length}</b></span>` : ''}`
    })}
    ${actionable.length ? `<div class="approve-bar">
      <span class="stack-1">
        <b class="small strong">${T(`${actionable.length} قرارًا جاهزًا الآن`, `${actionable.length} ready to decide`)}</b>
        <span class="micro">${T('اعتماد الدفعة يكتب صفًا لكل موضوع ويمرّره بمرحلته. لا يعتمد ما لم يُقرأ.',
          'The batch writes one row per subject and moves it on its stage. It approves nothing it has not seen.')}</span>
      </span>
      <button type="button" class="btn btn--ghost" data-act="ap-batch" data-arg="${actionable.length}">${T('اعتمد الكل', 'Approve all')}</button>
    </div>` : ''}
    ${apSection(T('المراجعة الداخلية', 'Internal review'), internal, T('قبل أن يرى العميل', 'before the client sees it'))}
    ${apSection(T('عند العميل', 'With the client'), client, T('قرار العميل لا يُكتب نيابة عنه', 'the client’s decision is never written for them'))}
    ${subjects.length ? '' : `<div class="empty"><div class="empty__t">${T('الطابور فارغ.', 'The queue is empty.')}</div>
      <div class="empty__b">${T('لا شيء ينتظر قرارًا الآن.', 'Nothing awaits a decision right now.')}</div></div>`}`,
    next: actionable.length
      ? { label: T(`اعتماد ${actionable.length} عناصر`, `Approve ${actionable.length}`), act: 'ap-batch' }
      : { label: T('راجع الإنتاج', 'Review production'), to: '/production' }
  };
};

ACTIONS['ap-approve'] = el => {
  const subject = apSubjectByKey(el.dataset.arg);
  if (!subject || !apCan(subject.stage)) { toast(T('هذا القرار ليس لك.', 'That decision is not yours.')); return; }
  if (!apApprove(subject)) { toast(T('تغيّرت الحالة. أعد التحميل.', 'The state moved. Reload.')); return; }
  render();
  toast(subject.stage === 'client'
    ? T('اعتُمدت النسخة عند العميل.', 'The version is approved by the client.')
    : T('اعتُمد داخليًا — صار عند العميل.', 'Internally approved — now with the client.'));
};

ACTIONS['ap-reject'] = el => {
  const subject = apSubjectByKey(el.dataset.arg);
  if (!subject || !apCan(subject.stage)) return;
  Form.sheet({
    title: T('رفض بسبب', 'Reject with a reason'),
    sub: `${subject.title} · ${T('نسخة', 'v')} ${subject.version}`,
    fields: [
      Form.textarea({
        name: 'reason', label: T('السبب', 'Reason'), required: true, rows: 3, autofocus: true,
        placeholder: T('ما الذي يجب تغييره؟', 'What must change?'),
        hint: T(`الحد الأدنى ${AP_REJECT_MIN} أحرف. الجولة ترتفع واحدة.`, `At least ${AP_REJECT_MIN} characters. The round rises by one.`)
      })
    ],
    submitLabel: T('أرسل الرفض', 'Send rejection'),
    onSubmit(values, { close }) {
      const note = String(values.reason || '').trim();
      if (note.length < AP_REJECT_MIN) {
        return { reason: T(`اكتب ${AP_REJECT_MIN} أحرف على الأقل.`, `Write at least ${AP_REJECT_MIN} characters.`) };
      }
      if (!apReject(subject, note)) {
        return { reason: T('تغيّرت الحالة. أعد التحميل.', 'The state moved. Reload.') };
      }
      close(); render();
      toast(T('سُجّل الرفض. عاد الموضوع لجولة جديدة.', 'Rejection logged. The subject is back for a new round.'));
    }
  });
};

ACTIONS['ap-batch'] = () => {
  /* variants first: an item approval cascades to its variants, so deciding the
     variant rows first keeps one logged row and one transition per subject */
  const list = apSubjects()
    .filter(s => apCan(s.stage))
    .sort((a, b) => (a.kind === 'variant' ? 0 : 1) - (b.kind === 'variant' ? 0 : 1));
  if (!list.length) { toast(T('لا شيء جاهز للاعتماد.', 'Nothing is ready to approve.')); return; }
  openSheet({
    title: T('اعتماد الدفعة', 'Approve the batch'),
    sub: T(`${list.length} موضوعًا — صف واحد لكل موضوع`, `${list.length} subjects — one row each`),
    body: `<div class="stack-4">
      <div class="rows">${list.map(s => `<div class="r">
        <span class="r__main">
          <span class="r__title">${esc(s.title)}</span>
          <span class="r__meta">${esc(apStageLabel(s.stage))} · ${T('نسخة', 'v')} ${esc(String(s.version))} · ${T('الجولة', 'R')} <span class="num">${esc(String(s.round))}</span></span>
        </span>
      </div>`).join('')}</div>
      <p class="small muted">${T('بالضغط، تُسجَّل موافقتك على كل نسخة كما هي الآن، ويُمرَّر كل موضوع بمرحلته.',
        'Pressing records your consent to each version as it stands, and moves each subject on its stage.')}</p>
    </div>`,
    foot: `<button type="button" class="btn btn--ghost" data-close>${T('إلغاء', 'Cancel')}</button>
      <button type="button" class="btn" id="apBatchGo">${T('نعم، اعتمد', 'Yes, approve')}</button>`,
    onMount(layer, close) {
      layer.querySelector('#apBatchGo').addEventListener('click', () => {
        let done = 0;
        list.forEach(s => { if (apApprove(s)) done += 1; });
        close(); render();
        toast(T(`اعتُمد ${done} موضوعًا. سُجّل كل قرار على نسخته.`, `${done} approved, each on its own version.`));
      });
    }
  });
};

/* ---------------- shoots ---------------- */
function shootCrewOptions() {
  const out = [];
  const seen = {};
  const push = (name, meta) => {
    const label = String(name || '').trim();
    if (!label || seen[label]) return;
    seen[label] = true;
    out.push({ value: label, label, meta: meta || '' });
  };
  Store.list('memberships')
    .filter(m => m && m.status === 'active')
    .forEach(m => push(L(m.name), roleName(m.roleKey)));
  Store.list('people').forEach(p => push(L(p.name), roleName(p.role)));
  return out;
}
function shootLines(s) {
  if (s && Array.isArray(s.shots)) return s.shots.map(x => String(x || '').trim()).filter(Boolean);
  if (s && s.shotList) return String(s.shotList).split('\n').map(x => x.trim()).filter(Boolean);
  return [];
}
function shootNoticeHours(clientId) {
  return apRuleValue(clientId, 'shoot_notice_hours', 48);
}
function shootAt(s) {
  const p = dparts(s.date);
  const [h, m] = String(s.time || '00:00').split(':').map(Number);
  return new Date(p.y, p.m, p.d, h || 0, m || 0).getTime();
}
function protoNow() {
  return new Date(DB.today + 'T00:00:00').getTime();
}
function shootHoursAway(s) {
  return (shootAt(s) - protoNow()) / 3600000;
}
function shootFilter() {
  return ['planned', 'done', 'canceled'].indexOf(STATE.shootFilter) > -1 ? STATE.shootFilter : 'all';
}

VIEWS.shoots = function () {
  const all = Store.list('shoots').slice().sort((a, b) =>
    String(a.date || '').localeCompare(String(b.date || '')) ||
    String(a.time || '').localeCompare(String(b.time || '')));
  const filter = shootFilter();
  const list = filter === 'all' ? all : all.filter(s => s.status === filter);
  const planned = all.filter(s => s.status === 'planned');

  const days = Array.from({ length: 14 }, (_, i) => {
    const iso = isoAddDays(DB.today, i);
    const has = all.some(s => s.date === iso && s.status !== 'canceled');
    return `<div class="day ${has ? 'day--has' : ''} ${i === 0 ? 'day--today' : ''}">
      <span class="day__w">${dayInitial(iso)}</span>
      <span class="day__n">${dparts(iso).d}</span>
      ${has ? '<span class="day__d"></span>' : ''}
    </div>`;
  }).join('');

  const filters = ['all'].concat(['planned', 'done', 'canceled']).map(key => {
    const label = key === 'all' ? T('الكل', 'All') : L(st(key).t);
    return `<button type="button" class="f-seg__b" data-act="shoot-filter" data-arg="${key}" aria-pressed="${filter === key ? 'true' : 'false'}">${esc(label)}</button>`;
  }).join('');

  const rows = list.length ? list.map(s => {
    const client = CLIENTS[s.client];
    const lines = shootLines(s);
    const notice = s.noticeSentAt
      ? `<span class="pill pill--green">${T('أُشعر', 'Notified')}</span>`
      : `<span class="micro">${T('بلا إشعار', 'No notice')}</span>`;
    return `<button type="button" class="r r--link" data-act="shoot-open" data-arg="${esc(s.id)}" style="width:100%;text-align:start">
      <span class="r__main">
        <span class="r__title">${esc(client ? L(client.name) : s.client)} · ${esc(s.time || '')}</span>
        <span class="r__meta">${dateShort(s.date)} · ${esc(L(s.place))}</span>
        <span class="r__meta">
          ${s.crew && s.crew.length ? s.crew.map(c => `<span class="pill">${esc(c)}</span>`).join('') : `<span class="micro">${T('بلا فريق', 'No crew')}</span>`}
          <span class="micro">${lines.length ? T(`${lines.length} لقطة`, `${lines.length} shots`) : T('بلا لقطات', 'No shots')}</span>
          ${notice}
        </span>
      </span>
      <span class="r__side">
        ${statusPill(s.status)}
        <span class="r__arrow">${icon('arrow')}</span>
      </span>
    </button>`;
  }).join('') : `<div class="empty"><div class="empty__t">${T('لا زيارة بهذه الحالة.', 'No visit in this state.')}</div>
      <div class="empty__b">${T('أنشئ زيارة جديدة من الخطوة التالية.', 'Create a new visit from the next step.')}</div></div>`;

  return {
    html: `${pageHead({
      title: T('التصوير', 'Shoots'),
      lead: T('الموعد والمكان والفريق وقائمة اللقطات. الإشعار لا يُرسل داخل نافذة العميل.',
        'The slot, the place, the crew and the shot list. Notice never sends inside the client’s window.'),
      aside: headFigure(num2(planned.length), T('زيارات قادمة', 'upcoming visits')),
      meta: `<span>${T('الكل', 'All')} <b class="num">${all.length}</b></span>
        <span class="dot"></span>
        <span>${T('مخطط', 'Planned')} <b class="num">${planned.length}</b></span>
        <span class="dot"></span>
        <span>${T('مغلق', 'Done')} <b class="num">${all.filter(s => s.status === 'done').length}</b></span>`
    })}
    <div class="cal-strip stagger" style="grid-auto-columns:minmax(46px,1fr)">${days}</div>
    <div class="row-between row-wrap" style="margin-block-start:26px;margin-block-end:12px;gap:12px">
      <h2 class="title">${T('الزيارات', 'Visits')} <span class="micro">${list.length}</span></h2>
      <div class="f-seg" role="group" aria-label="${T('تصفية الحالة', 'Filter by status')}">${filters}</div>
    </div>
    <div class="rows">${rows}</div>`,
    next: { label: T('زيارة جديدة', 'New visit'), act: 'shoot-new' }
  };
};

ACTIONS['shoot-filter'] = el => {
  STATE.shootFilter = el.dataset.arg || 'all';
  render();
};

ACTIONS['shoot-new'] = () => {
  const clients = Object.keys(CLIENTS).map(id => ({ value: id, label: L(CLIENTS[id].name), meta: CLIENTS[id].tag }));
  const crew = shootCrewOptions();
  if (!clients.length) { toast(T('أضف عميلًا أولًا.', 'Add a client first.')); return; }
  Form.sheet({
    title: T('زيارة جديدة', 'New visit'),
    sub: T('الموعد والمكان والفريق واللقطات. الإشعار خطوة ثانية.', 'Slot, place, crew and shots. Notice is a second step.'),
    fields: [
      Form.combo({ name: 'client', label: T('العميل', 'Client'), value: clients[0].value, required: true, searchable: false, options: clients }),
      Form.date({ name: 'date', label: T('التاريخ', 'Date'), value: DB.today, required: true }),
      Form.text({ name: 'time', label: T('الوقت', 'Time'), value: '10:00', required: true, dir: 'ltr', maxlength: 5, placeholder: '10:00', hint: T('24 ساعة', '24-hour') }),
      Form.text({ name: 'place', label: T('المكان', 'Place'), required: true, placeholder: T('العيادة — الفرع', 'Clinic — branch') }),
      Form.chips({ name: 'crew', label: T('الفريق', 'Crew'), required: true, options: crew }),
      Form.textarea({ name: 'shots', label: T('قائمة اللقطات', 'Shot list'), required: true, rows: 3, placeholder: T('لقطة في كل سطر', 'One shot per line') })
    ],
    submitLabel: T('أنشئ الزيارة', 'Create the visit'),
    onSubmit(values, { close }) {
      const time = String(values.time || '').trim();
      if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(time)) return { time: T('اكتب الوقت 10:00', 'Write the time as 10:00') };
      const place = String(values.place || '').trim();
      if (place.length < 2) return { place: T('اكتب المكان', 'Write the place') };
      const shots = String(values.shots || '').split('\n').map(x => x.trim()).filter(Boolean);
      if (!shots.length) return { shots: T('لقطة واحدة على الأقل', 'At least one shot line') };
      const shoot = Store.create('shoots', {
        client: values.client,
        date: values.date,
        time,
        place: S(place, place),
        crew: values.crew,
        shots,
        status: 'planned',
        noticeSentAt: ''
      });
      audit('create', 'shoot_session', shoot.id);
      close(); render();
      toast(T(`أُنشئت الزيارة. أرسل الإشعار قبل ${shootNoticeHours(shoot.client)} ساعة من الموعد.`,
        `Visit created. Send notice at least ${shootNoticeHours(shoot.client)}h before the slot.`));
    }
  });
};

function shootReadForm(layer) {
  const values = Form.read(layer);
  return {
    date: values.date,
    time: String(values.time || '').trim(),
    place: String(values.place || '').trim(),
    shots: String(values.shots || '').split('\n').map(x => x.trim()).filter(Boolean)
  };
}
function shootFormErrors(values) {
  const errors = {};
  if (!values.date) errors.date = T('اختر التاريخ', 'Pick a date');
  if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(values.time)) errors.time = T('اكتب الوقت 10:00', 'Write the time as 10:00');
  if (values.place.length < 2) errors.place = T('اكتب المكان', 'Write the place');
  if (!values.shots.length) errors.shots = T('لقطة واحدة على الأقل', 'At least one shot line');
  return errors;
}
function shootSaveForm(shoot, values) {
  const changed = values.date !== shoot.date || values.time !== shoot.time || values.place !== L(shoot.place);
  const patch = {
    date: values.date,
    time: values.time,
    place: S(values.place, values.place),
    shots: values.shots
  };
  if (changed) patch.noticeSentAt = '';
  Store.update('shoots', shoot.id, patch);
  return changed;
}

ACTIONS['shoot-open'] = el => {
  const shoot = Store.get('shoots', el.dataset.arg);
  if (!shoot) { toast(T('الزيارة غير موجودة.', 'Visit not found.')); return; }
  const client = CLIENTS[shoot.client];
  const lines = shootLines(shoot);
  const hours = Math.round(shootHoursAway(shoot));
  const need = shootNoticeHours(shoot.client);

  openSheet({
    title: client ? L(client.name) : shoot.client,
    sub: `${dateLong(shoot.date)} · ${shoot.time}`,
    body: `<div class="stack-5">
      <div class="kv">
        <div class="kv__row"><span class="kv__k">${T('الحالة', 'Status')}</span><span class="kv__v">${statusPill(shoot.status)}</span></div>
        <div class="kv__row"><span class="kv__k">${T('الفريق', 'Crew')}</span><span class="kv__v">${esc((shoot.crew || []).join(' · ') || '—')}</span></div>
        <div class="kv__row"><span class="kv__k">${T('الإشعار', 'Notice')}</span><span class="kv__v">${shoot.noticeSentAt
          ? `<span class="pill pill--green">${T('أُرسل', 'Sent')}</span> <span class="micro num">${esc(dateShort(String(shoot.noticeSentAt).slice(0, 10)))}</span>`
          : `<span class="micro">${T('لم يُرسل', 'Not sent')}</span>`}</span></div>
        <div class="kv__row"><span class="kv__k">${T('اللقطات', 'Shots')}</span><span class="kv__v num">${lines.length}</span></div>
        ${shoot.note ? `<div class="kv__row"><span class="kv__k">${T('الملاحظة', 'Note')}</span><span class="kv__v">${esc(L(shoot.note))}</span></div>` : ''}
        ${shoot.cancelReason ? `<div class="kv__row"><span class="kv__k">${T('سبب الإلغاء', 'Cancel reason')}</span><span class="kv__v">${esc(shoot.cancelReason)}</span></div>` : ''}
      </div>
      <div class="stack-3">
        ${Form.date({ name: 'date', label: T('التاريخ', 'Date'), value: shoot.date, required: true })}
        ${Form.text({ name: 'time', label: T('الوقت', 'Time'), value: shoot.time || '', required: true, dir: 'ltr', maxlength: 5, placeholder: '10:00', hint: T('24 ساعة', '24-hour') })}
        ${Form.text({ name: 'place', label: T('المكان', 'Place'), value: L(shoot.place), required: true })}
        ${Form.textarea({ name: 'shots', label: T('قائمة اللقطات', 'Shot list'), value: lines.join('\n'), required: true, rows: 4, hint: T('لقطة في كل سطر. الإغلاق يحتاج سطرًا واحدًا.', 'One shot per line. Closing needs at least one.') })}
      </div>
      <div class="row row-wrap" style="gap:8px">
        <button type="button" class="btn btn--sm btn--ghost" id="shootSave">${T('احفظ التغيير', 'Save the change')}</button>
        ${shoot.status === 'planned' ? `<button type="button" class="btn btn--sm btn--ghost" id="shootNotice">${T('أرسل الإشعار', 'Send notice')}</button>` : ''}
        ${shoot.status === 'canceled' ? `<button type="button" class="btn btn--sm btn--plain f-ghost-danger" id="shootDelete">${T('احذف الزيارة', 'Delete the visit')}</button>` : ''}
        ${shoot.status !== 'canceled' && shoot.status !== 'done' ? `<button type="button" class="btn btn--sm btn--plain f-ghost-danger" id="shootCancel">${T('ألغِ الزيارة', 'Cancel the visit')}</button>` : ''}
      </div>
      <p class="micro">${T(`الإشعار يحتاج ${need} ساعة قبل الموعد. هذه الزيارة بعد ${Math.max(0, hours)} ساعة.`,
        `Notice needs ${need} hours before the slot. This visit is ${Math.max(0, hours)}h away.`)}</p>
    </div>`,
    foot: `<button type="button" class="btn btn--plain" data-close>${T('إغلاق', 'Close')}</button>
      ${shoot.status === 'planned' ? `<button type="button" class="btn" id="shootClose">${T('أغلق الزيارة', 'Close the visit')}</button>` : ''}`,
    onMount(layer, close) {
      const save = () => {
        const values = shootReadForm(layer);
        const errors = shootFormErrors(values);
        if (Object.keys(errors).length) { Form.errors(layer, errors); return null; }
        const changed = shootSaveForm(shoot, values);
        return { values, changed };
      };
      const saveBtn = layer.querySelector('#shootSave');
      if (saveBtn) saveBtn.addEventListener('click', () => {
        const result = save();
        if (!result) return;
        close(); render();
        toast(result.changed
          ? T('حُفظ الجدول وأُعيد عدّاد الإشعار.', 'The slot is saved and the notice clock restarted.')
          : T('حُفظت الزيارة.', 'Visit saved.'));
      });
      const noticeBtn = layer.querySelector('#shootNotice');
      if (noticeBtn) noticeBtn.addEventListener('click', () => {
        const result = save();
        if (!result) return;
        const away = shootHoursAway(shoot);
        const limit = shootNoticeHours(shoot.client);
        if (away < limit) {
          toast(T(`الزيارة بعد ${Math.max(0, Math.round(away))} ساعة — أقل من ${limit}. لم يُرسل الإشعار.`,
            `The visit is ${Math.max(0, Math.round(away))}h away — under ${limit}. Notice was not sent.`));
          return;
        }
        Store.update('shoots', shoot.id, { noticeSentAt: new Date().toISOString() });
        audit('update', 'shoot_session', shoot.id + ' · notice');
        close(); render();
        toast(T('أُرسل الإشعار وسُجّل وقته.', 'Notice sent and its time logged.'));
      });
      const closeBtn = layer.querySelector('#shootClose');
      if (closeBtn) closeBtn.addEventListener('click', () => {
        const result = save();
        if (!result) return;
        Store.update('shoots', shoot.id, { status: 'done', closedAt: DB.today });
        audit('update', 'shoot_session', shoot.id + ' · done');
        close(); render();
        toast(T('أُغلقت الزيارة. الحصة محررة.', 'Visit closed. The quota is released.'));
      });
      const cancelBtn = layer.querySelector('#shootCancel');
      if (cancelBtn) cancelBtn.addEventListener('click', () => {
        stackSheet();
        Form.confirm({
          title: T('ألغِ الزيارة', 'Cancel the visit'),
          sub: `${client ? L(client.name) : shoot.client} · ${dateLong(shoot.date)}`,
          body: T('تبقى الزيارة في السجل بحالة ملغاة. الحصة تُحرر.', 'The visit stays on the record as canceled. The quota is released.'),
          reason: { label: T('سبب الإلغاء', 'Reason'), min: 3, placeholder: T('مثال: اعتذر العميل', 'e.g. the client called it off') },
          confirmLabel: T('ألغِ', 'Cancel the visit'),
          danger: true,
          onConfirm(reason) {
            Store.update('shoots', shoot.id, { status: 'canceled', cancelReason: reason, canceledAt: DB.today });
            audit('update', 'shoot_session', shoot.id + ' · canceled');
            close(); render();
            toast(T('أُلغيت الزيارة. سجلها باقٍ.', 'Visit canceled. Its record stays.'));
          }
        });
      });
      const deleteBtn = layer.querySelector('#shootDelete');
      if (deleteBtn) deleteBtn.addEventListener('click', () => {
        stackSheet();
        Form.confirm({
          title: T('احذف الزيارة', 'Delete the visit'),
          sub: `${client ? L(client.name) : shoot.client} · ${dateLong(shoot.date)}`,
          body: T('الحذف نهائي إلا من زر التراجع. الزيارة ملغاة أصلًا.', 'Deleting is final except for undo. The visit is already canceled.'),
          confirmLabel: T('احذف', 'Delete'),
          danger: true,
          onConfirm() {
            const undo = Store.remove('shoots', shoot.id);
            audit('delete', 'shoot_session', shoot.id);
            close(); render();
            Form.undo(T('حُذفت الزيارة.', 'Visit deleted.'), () => {
              if (undo) undo();
              render();
            });
          }
        });
      });
    }
  });
};

/* ---------------- money helpers (billing + cash) ---------------- */
const PAY_METHOD_CODES = ['cash', 'bank_transfer', 'card', 'cheque', 'other'];
const CASH_CURRENCY_CODES = ['USD', 'SYP', 'SYP_NEW'];
const CASH_KIND_CODES = ['cash', 'bank', 'card'];

function methodLabel(v) {
  const map = {
    cash: T('نقدًا', 'Cash'),
    bank_transfer: T('تحويل بنكي', 'Bank transfer'),
    card: T('بطاقة', 'Card'),
    cheque: T('شيك', 'Cheque'),
    other: T('أخرى', 'Other')
  };
  return map[v] || String(v || '');
}
function payMethodOptions() {
  return PAY_METHOD_CODES.map(v => ({ value: v, label: methodLabel(v) }));
}
function cashCurrencyLabel(v) {
  const map = {
    USD: T('دولار', 'USD'),
    SYP: T('ليرة', 'SYP'),
    SYP_NEW: T('ليرة جديدة', 'New SYP')
  };
  return map[v] || String(v || '');
}
function cashCurrencyOptions() {
  return CASH_CURRENCY_CODES.map(v => ({ value: v, label: cashCurrencyLabel(v) }));
}
function cashKindLabel(v) {
  const map = {
    cash: T('صندوق', 'Cash'),
    bank: T('بنك', 'Bank'),
    card: T('بطاقة', 'Card')
  };
  return map[v] || String(v || '');
}
function cashKindOptions() {
  return CASH_KIND_CODES.map(v => ({ value: v, label: cashKindLabel(v) }));
}
function cashAmount(n, currency) {
  const v = Number(n) || 0;
  return currency && currency !== 'USD' ? `${num(v)} ${currency}` : money(v);
}
/* a prefilled amount carries thousands separators; strip them on mount so
   focusing the field (which re-writes the value) cannot eat a selection */
function stripMoneyCommas(layer) {
  if (!layer) return;
  layer.querySelectorAll('input[data-f-money]').forEach(i => {
    i.value = String(i.value || '').replace(/,/g, '');
  });
}
function accountName(a) {
  if (!a) return '';
  const raw = I18N.lang === 'en' ? (a.nameEn || a.name) : (a.name || a.nameEn);
  return raw && typeof raw === 'object' ? L(raw) : String(raw || '');
}
function isoAddDays(iso, n) {
  const p = dparts(iso || DB.today);
  const d = new Date(p.y, p.m, p.d + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function periodLabel(id) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(id || ''));
  if (!m) return '';
  return T(`${AR_MONTHS[+m[2] - 1]} ${m[1]}`, `${EN_MONTHS[+m[2] - 1]} ${m[1]}`);
}
function periodOptions() {
  const out = [];
  const p = dparts(DB.today);
  for (let i = 0; i < 6; i++) {
    const d = new Date(p.y, p.m - i, 1);
    const id = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    out.push({
      value: id,
      label: T(`${AR_MONTHS[d.getMonth()]} ${d.getFullYear()}`, `${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}`)
    });
  }
  return out;
}

/* ---------- invoices ---------- */
function invoicePayments(invId) {
  return Store.list('payments').filter(p => p && p.invoiceId === invId);
}
function invoiceAmount(inv) {
  return Number(inv && inv.amount) || 0;
}
function invoicePaid(inv) {
  if (!inv) return 0;
  const rows = invoicePayments(inv.id);
  if (!rows.length) return Number(inv.paid) || 0;
  return sum(rows.filter(p => !p.reversed), p => Number(p.amount) || 0);
}
function invoiceRemaining(inv) {
  return Math.max(0, invoiceAmount(inv) - invoicePaid(inv));
}
function invoiceStatusOf(inv) {
  if (!inv) return 'sent';
  if (inv.status === 'revoked') return 'revoked';
  const amount = invoiceAmount(inv);
  const paid = invoicePaid(inv);
  if (amount > 0 && paid >= amount) return 'paid';
  if (paid > 0) return 'partial';
  if (inv.due && inv.due < DB.today) return 'overdue';
  return inv.status && inv.status !== 'paid' ? inv.status : 'sent';
}
function syncInvoice(inv, paid) {
  if (!inv) return null;
  const amount = invoiceAmount(inv);
  const status = inv.status === 'revoked' ? 'revoked'
    : (amount > 0 && paid >= amount ? 'paid'
      : (paid > 0 ? 'partial' : (inv.due && inv.due < DB.today ? 'overdue' : 'sent')));
  return Store.update('invoices', inv.id, { paid, status });
}
function nextInvoiceNumber() {
  let max = 0;
  for (const inv of Store.list('invoices')) {
    const m = /(\d+)\s*$/.exec(String(inv.number || ''));
    if (m) max = Math.max(max, parseInt(m[1], 10) || 0);
  }
  return `INV-2026-${String(max + 1).padStart(3, '0')}`;
}

/* ---------- cash ---------- */
function cashAccountsList() {
  return Store.list('cashAccounts').filter(a => a && a.active !== false);
}
function movementAccountId(m) {
  if (!m) return '';
  if (m.accountId) return m.accountId;
  const first = Store.list('cashAccounts')[0];
  return first ? first.id : '';
}
function accountBalance(id) {
  const acc = Store.get('cashAccounts', id);
  if (!acc) return 0;
  let n = Number(acc.opening) || 0;
  for (const m of Store.list('movements')) {
    if (movementAccountId(m) !== id) continue;
    const amt = Number(m.amount) || 0;
    n += m.type === 'income' ? amt : -amt;
  }
  return n;
}
function cashTotalUsd() {
  return sum(cashAccountsList().filter(a => (a.currency || 'USD') === 'USD'), a => accountBalance(a.id));
}
function cashToday() {
  const usd = new Set(cashAccountsList()
    .filter(a => (a.currency || 'USD') === 'USD')
    .map(a => a.id));
  let inc = 0;
  let out = 0;
  for (const m of Store.list('movements')) {
    if (!m || m.date !== DB.today) continue;
    if (!usd.has(movementAccountId(m))) continue;
    const amt = Number(m.amount) || 0;
    if (m.type === 'income') inc += amt;
    else out += amt;
  }
  return { in: inc, out, net: inc - out };
}
function recentMovements(n) {
  return Store.list('movements').slice().sort((a, b) => {
    const d = String((b && b.date) || '').localeCompare(String((a && a.date) || ''));
    if (d) return d;
    return String((b && b.createdAt) || '').localeCompare(String((a && a.createdAt) || ''));
  }).slice(0, n || 14);
}
function cashClose() {
  const w = Store.list('workspaces')[0];
  const s = (w && w.settings) || {};
  return {
    closed: s.cashClosed || '',
    counts: s.cashCounts || {},
    note: s.cashNote || '',
    variance: typeof s.cashVariance === 'number' ? s.cashVariance : 0
  };
}
function cashDayClosed() {
  return cashClose().closed === DB.today;
}
function saveCashClose(counts, note, variance) {
  const w = getWorkspace();
  const settings = Object.assign({}, w.settings || {}, {
    cashClosed: DB.today,
    cashCounts: counts,
    cashNote: note || '',
    cashVariance: variance || 0
  });
  Store.update('workspaces', w.id, { settings });
  CASH.closed = DB.today;
  CASH.counts = counts;
  CASH.closeNote = note || '';
  CASH.closeVariance = variance || 0;
}

/* ---------------- billing ---------------- */
VIEWS.billing = function () {
  const invoices = Store.list('invoices').slice().sort((a, b) =>
    String(b.issued || '').localeCompare(String(a.issued || '')) ||
    String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const live = invoices.filter(v => v.status !== 'revoked');
  const totalIssued = sum(live, invoiceAmount);
  const totalPaid = sum(live, invoicePaid);
  const outstanding = sum(live, v => Math.max(0, invoiceAmount(v) - invoicePaid(v)));
  const overdue = live
    .filter(v => invoiceStatusOf(v) === 'overdue' && invoiceRemaining(v) > 0)
    .sort((a, b) => String(a.due || '').localeCompare(String(b.due || '')))[0] || null;

  const rows = invoices.map(v => {
    const paid = invoicePaid(v);
    const left = invoiceRemaining(v);
    const st = invoiceStatusOf(v);
    const client = CLIENTS[v.client];
    return `<button type="button" class="r r--link" data-act="invoice-open" data-arg="${esc(v.id)}" style="width:100%;text-align:start">
      <span class="r__main">
        <span class="r__title">${esc(v.number || '—')} · ${esc(client ? L(client.name) : v.client)}</span>
        <span class="r__meta">
          <span>${T('المبلغ','Amount')} <b class="num">${money(invoiceAmount(v))}</b></span>
          <span>${T('المدفوع','Paid')} <b class="num">${money(paid)}</b></span>
          ${left > 0 ? `<span>${T('متبقٍ','Left')} <b class="num">${money(left)}</b></span>` : ''}
          <span>${T('الاستحقاق','Due')} <b class="num">${esc(v.due ? dateShort(v.due) : '—')}</b></span>
          ${v.periodId ? `<span class="micro">${esc(periodLabel(v.periodId))}</span>` : ''}
        </span>
      </span>
      <span class="r__side">
        ${statusPill(st)}
      </span>
    </button>`;
  }).join('');

  const latestPays = Store.list('payments').slice().sort((a, b) =>
    String(b.paidAt || '').localeCompare(String(a.paidAt || '')) ||
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 3);

  return {
    html: `${pageHead({
      title: T('المال','Money'),
      lead: T('فاتورة واحدة متأخرة توقف التسليم. التسوية تعيده في نفس اللحظة.','One late invoice pauses delivery. Settling it resumes delivery the same moment.'),
      aside: `<div class="head__aside">${headFigure(money(outstanding), T('مستحق','outstanding'))}
        ${overdue ? `<button class="btn btn--ghost btn--sm" data-act="invoice-new">${T('فاتورة جديدة','New invoice')}</button>` : ''}</div>`,
      meta: `<span>${invoices.length} ${T('فاتورة','invoices')}</span>
        <span class="dot"></span>
        <span>${T('صادر','issued')} <b class="num">${money(totalIssued)}</b></span>
        <span class="dot"></span>
        <span>${T('محصّل','collected')} <b class="num">${money(totalPaid)}</b></span>`
    })}
    <div class="row-between" style="padding-block-end:12px">
      <h2 class="title">${T('الفواتير','Invoices')}</h2>
      <span class="micro">${invoices.length}</span>
    </div>
    ${rows ? `<div class="rows">${rows}</div>` : `<div class="empty"><div class="empty__t">${T('لا فواتير بعد.','No invoices yet.')}</div>
      <div class="empty__b">${T('أنشئ الفاتورة الأولى من الخطوة التالية.','Create the first invoice from the next step.')}</div></div>`}
    <div class="grid grid--2" style="margin-block-start:30px">
      <div class="panel${overdue ? '' : ' panel--paper'}" style="padding:clamp(20px,2.6vw,28px)${overdue ? ';background:var(--red);color:#fff' : ''}">
        <div class="stack-2">
          <span class="panel__k"${overdue ? ' style="color:rgba(255,255,255,.72)"' : ''}>${T('أقدم تأخير','Oldest overdue')}</span>
          ${overdue ? `<div class="stat__v num">${Math.max(0, Math.round((new Date(DB.today) - new Date(overdue.due)) / 86400000))} ${T('يومًا','days')}</div>
            <p class="small" style="color:rgba(255,255,255,.82)">${esc(CLIENTS[overdue.client] ? L(CLIENTS[overdue.client].name) : overdue.client)} · ${overdue.number} · ${money(invoiceRemaining(overdue))}</p>`
            : `<div class="stat__v" style="font-size:1.6rem">${T('لا تأخير','Nothing late')}</div>
            <p class="small muted">${T('كل الفواتير داخل موعدها.','Every invoice is inside its date.')}</p>`}
        </div>
      </div>
      <div class="panel panel--paper" style="padding:clamp(20px,2.6vw,28px)">
        <div class="stack-3">
          <span class="panel__k">${T('آخر الدفعات','Latest payments')}</span>
          ${latestPays.length ? latestPays.map(p => {
            const inv = Store.get('invoices', p.invoiceId);
            return `<div class="row-between" style="gap:12px">
              <span class="small">${esc(inv ? inv.number : '')}${p.reversed ? ` · ${T('معكوسة','reversed')}` : (p.reconciled ? ` · ${T('مطابَقة','matched')}` : '')}</span>
              <span class="num small" style="${p.reversed ? 'text-decoration:line-through;color:var(--ink-faint)' : ''}">${money(Number(p.amount) || 0)}</span>
            </div>`;
          }).join('') : `<p class="small muted">${T('لا دفعات بعد.','No payments yet.')}</p>`}
        </div>
      </div>
    </div>`,
    next: overdue
      ? { label: T(`سوِّ ${overdue.number} · ${money(invoiceRemaining(overdue))}`, `Settle ${overdue.number} · ${money(invoiceRemaining(overdue))}`), act: 'record-payment', arg: overdue.id }
      : { label: T('فاتورة جديدة','New invoice'), act: 'invoice-new' }
  };
};

function openInvoiceCreate() {
  const clients = Object.keys(CLIENTS).map(id => ({ value: id, label: L(CLIENTS[id].name) }));
  const defClient = CLIENTS[STATE.clientId] ? STATE.clientId : (clients[0] ? clients[0].value : '');
  const fee = defClient ? Number(CLIENTS[defClient].engagement.fee) || 0 : 0;
  const periods = periodOptions();

  Form.sheet({
    title: T('فاتورة جديدة','New invoice'),
    sub: T('الرقم والفترة والسعر من العقد. لا شيء يُكتب مرتين.','Number, period and price come from the contract.'),
    fields: [
      Form.combo({ name:'client', label:T('العميل','Client'), value:defClient, required:true, options:clients }),
      Form.combo({ name:'period', label:T('الفترة','Period'), value:periods[0] ? periods[0].value : '', required:true, searchable:false, options:periods }),
      Form.date({ name:'issued', label:T('تاريخ الإصدار','Issue date'), value:DB.today, required:true }),
      Form.date({ name:'due', label:T('الاستحقاق','Due date'), value:isoAddDays(DB.today, 7), required:true }),
      Form.money({ name:'amount', label:T('المبلغ','Amount'), value:fee, required:true, allowZero:false })
    ],
    submitLabel: T('أنشئ الفاتورة','Create the invoice'),
    onMount(layer) {
      stripMoneyCommas(layer);
      const clientInput = layer.querySelector('.f-field[data-name="client"] [data-f-combo]');
      const amountInput = layer.querySelector('.f-field[data-name="amount"] [data-f-money]');
      if (!clientInput || !amountInput) return;
      clientInput.addEventListener('change', () => {
        const hidden = layer.querySelector('.f-field[data-name="client"] [data-f-val]');
        const c = hidden ? CLIENTS[hidden.value] : null;
        if (c && c.engagement) amountInput.value = String(Number(c.engagement.fee) || 0);
      });
    },
    onSubmit(v, { close }) {
      if (!(Number(v.amount) > 0)) return { amount: T('المبلغ يجب أن يكون أكبر من صفر.','Amount must be above zero.') };
      if (v.due < v.issued) return { due: T('الاستحقاق قبل الإصدار.','The due date is before the issue date.') };
      const inv = Store.create('invoices', {
        number: nextInvoiceNumber(),
        client: v.client,
        amount: Number(v.amount),
        paid: 0,
        status: 'sent',
        issued: v.issued,
        due: v.due,
        periodId: v.period
      });
      audit('create', 'invoice', inv.number);
      close(); render();
      toast(T(`أُنشئت ${inv.number}.`, `${inv.number} created.`));
    }
  });
}

let invoiceSheet = null;

function invoiceDetailBody(inv) {
  const paid = invoicePaid(inv);
  const left = invoiceRemaining(inv);
  const st = invoiceStatusOf(inv);
  const client = CLIENTS[inv.client];
  const pays = invoicePayments(inv.id).slice().sort((a, b) =>
    String(a.paidAt || '').localeCompare(String(b.paidAt || '')) ||
    String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

  const payRows = pays.length ? pays.map(p => {
    const rev = !!p.reversed;
    const state = rev
      ? `<span class="pill pill--red">${T('معكوسة','Reversed')}</span>`
      : (p.reconciled
        ? `<span class="pill pill--green">${T('مطابَقة','Matched')}</span>`
        : `<span class="pill pill--amber">${T('بانتظار المطابقة','Unmatched')}</span>`);
    return `<div class="r" style="grid-template-columns:minmax(0,1fr) auto;gap:10px;padding:12px 8px;min-height:56px">
      <span class="r__main">
        <span class="r__title" style="font-size:.95rem">${money(Number(p.amount) || 0)}</span>
        <span class="r__meta">${esc(dateShort(p.paidAt))} · ${esc(methodLabel(p.method))} ${state}</span>
      </span>
      <span class="r__side" style="gap:6px">
        ${rev ? '' : `<button type="button" class="btn btn--sm btn--ghost" data-act="payment-reconcile" data-arg="${esc(p.id)}">${p.reconciled ? T('فُكّ','Unmatch') : T('طابق','Match')}</button>
        <button type="button" class="btn btn--sm btn--ghost" data-act="payment-reverse" data-arg="${esc(p.id)}">${T('اعكس','Reverse')}</button>`}
      </span>
    </div>`;
  }).join('') : `<p class="small muted" style="padding-block:8px">${T('لا دفعات بعد.','No payments yet.')}</p>`;

  return `<div class="stack-5">
    <div class="kv">
      <div class="kv__row"><span class="kv__k">${T('العميل','Client')}</span><span class="kv__v">${esc(client ? L(client.name) : inv.client)}</span></div>
      <div class="kv__row"><span class="kv__k">${T('الفترة','Period')}</span><span class="kv__v">${esc(periodLabel(inv.periodId) || '—')}</span></div>
      <div class="kv__row"><span class="kv__k">${T('الإصدار','Issued')}</span><span class="kv__v num">${esc(inv.issued ? dateShort(inv.issued) : '—')}</span></div>
      <div class="kv__row"><span class="kv__k">${T('الاستحقاق','Due')}</span><span class="kv__v num">${esc(inv.due ? dateShort(inv.due) : '—')}</span></div>
      <div class="kv__row"><span class="kv__k">${T('المبلغ','Amount')}</span><span class="kv__v num">${money(invoiceAmount(inv))}</span></div>
      <div class="kv__row"><span class="kv__k">${T('المدفوع','Paid')}</span><span class="kv__v num">${money(paid)}</span></div>
      <div class="kv__row"><span class="kv__k">${T('المتبقي','Remaining')}</span><span class="kv__v num">${money(left)}</span></div>
      <div class="kv__row"><span class="kv__k">${T('الحالة','Status')}</span><span class="kv__v">${statusPill(st)}</span></div>
    </div>
    ${paid > 0 && st !== 'revoked' ? `<p class="small muted">${T('بعد أول دفعة، المبلغ والاستحقاق مقفلان. اعكس الدفعة لتعديلهما.','After the first payment, amount and due are locked. Reverse the payment to edit them.')}</p>` : ''}
    <div>
      <div class="row-between" style="padding-block-end:6px"><span class="small muted">${T('الدفعات','Payments')}</span><span class="micro">${pays.length}</span></div>
      <div class="rows">${payRows}</div>
    </div>
    ${st !== 'revoked' ? `<div><button type="button" class="btn btn--plain f-ghost-danger" style="min-height:44px" data-act="invoice-void" data-arg="${esc(inv.id)}">${T('ألغِ الفاتورة','Void the invoice')}</button></div>` : ''}
  </div>`;
}

function invoiceDetailFoot(inv) {
  const paid = invoicePaid(inv);
  const left = invoiceRemaining(inv);
  const st = invoiceStatusOf(inv);
  return `<button type="button" class="btn btn--plain" data-close>${T('إغلاق','Close')}</button>
    ${paid === 0 && st !== 'revoked' ? `<button type="button" class="btn btn--ghost" data-act="invoice-edit" data-arg="${esc(inv.id)}">${T('تعديل','Edit')}</button>` : ''}
    ${st !== 'revoked' && left > 0 ? `<button type="button" class="btn" data-act="payment-new" data-arg="${esc(inv.id)}">${T('سجّل دفعة','Record a payment')}</button>` : ''}`;
}

function openInvoiceDetail(id) {
  const inv = Store.get('invoices', id);
  if (!inv) { toast(T('الفاتورة غير موجودة.','Invoice not found.')); return; }
  const client = CLIENTS[inv.client];
  const api = openSheet({
    title: inv.number || T('فاتورة','Invoice'),
    sub: client ? L(client.name) : '',
    body: invoiceDetailBody(inv),
    foot: invoiceDetailFoot(inv)
  });
  invoiceSheet = { layer: api.layer, close: api.close, invId: inv.id };
}

function refreshInvoiceSheet() {
  const s = invoiceSheet;
  if (!s || !s.layer || !s.layer.isConnected) return;
  const inv = Store.get('invoices', s.invId);
  if (!inv) return;
  const body = s.layer.querySelector('.sheet__body');
  const foot = s.layer.querySelector('.sheet__foot');
  if (body) body.innerHTML = invoiceDetailBody(inv);
  if (foot) foot.innerHTML = invoiceDetailFoot(inv);
}

/* nested sheets share the id "sheetTitle"; rename the one underneath so
   each dialog keeps a unique accessible name */
function stackSheet() {
  document.querySelectorAll('#overlayRoot .sheet').forEach((s, i) => {
    const t = s.querySelector('.sheet__title');
    if (!t || t.id !== 'sheetTitle') return;
    const id = 'sheetTitle-' + i + '-' + Date.now().toString(36);
    t.id = id;
    s.setAttribute('aria-labelledby', id);
  });
}

function paymentAccountFor(method) {
  const list = cashAccountsList();
  const want = method === 'bank_transfer' ? 'bank' : (method === 'card' ? 'card' : 'cash');
  return list.find(a => a.kind === want) || list[0] || null;
}

function openPaymentSheet(inv) {
  if (!inv) return;
  const left = invoiceRemaining(inv);
  if (left <= 0) { toast(T('الفاتورة مسددة بالكامل.','The invoice is fully paid.')); return; }
  stackSheet();

  Form.sheet({
    title: T('تسجيل دفعة','Record a payment'),
    sub: `${inv.number} · ${T('المتبقي','remaining')} ${money(left)}`,
    fields: [
      Form.money({ name:'amount', label:T('المبلغ','Amount'), value:left, required:true, allowZero:false }),
      Form.seg({ name:'method', label:T('الطريقة','Method'), value:'bank_transfer', required:true, options:payMethodOptions() }),
      Form.date({ name:'paidAt', label:T('تاريخ الدفع','Paid on'), value:DB.today, required:true }),
      Form.drop({ name:'proof', label:T('الإثبات','Proof'), accept:'image/*,application/pdf', hint:T('اختياري. يلزم للمطابقة.','Optional. Needed to match.') })
    ],
    submitLabel: T('سجّل الدفعة','Record'),
    onMount(layer) { stripMoneyCommas(layer); },
    onSubmit(v, { close }) {
      const paidNow = invoicePaid(inv);
      const dueLeft = Math.max(0, invoiceAmount(inv) - paidNow);
      const amt = Number(v.amount) || 0;
      if (amt <= 0) return { amount: T('أدخل مبلغًا أكبر من صفر.','Enter an amount above zero.') };
      if (amt > dueLeft) return { amount: T(`لا يتجاوز المتبقي ${money(dueLeft)}.`, `Never above the balance, ${money(dueLeft)}.`) };
      if (v.paidAt > DB.today) return { paidAt: T('لا تاريخ في المستقبل.','No future date.') };
      if (cashDayClosed() && v.paidAt === DB.today) {
        return { paidAt: T('أُقفل صندوق اليوم. لا حركة بتاريخ اليوم.','Today’s cash is closed. No movement dated today.') };
      }

      const proofName = v.proof && v.proof.name ? String(v.proof.name) : '';
      const pay = Store.create('payments', {
        invoiceId: inv.id,
        amount: amt,
        method: v.method,
        paidAt: v.paidAt,
        proof: proofName,
        reconciled: false,
        reversed: false
      });
      const acc = paymentAccountFor(v.method);
      const mv = Store.create('movements', {
        date: v.paidAt,
        type: 'income',
        title: inv.number,
        amount: amt,
        accountId: acc ? acc.id : '',
        categoryId: '',
        currency: acc ? (acc.currency || 'USD') : 'USD',
        paymentId: pay.id
      });
      Store.update('payments', pay.id, { movementId: mv.id });

      const newPaid = paidNow + amt;
      syncInvoice(inv, newPaid);
      audit('create', 'payment', `${inv.number} · ${money(amt)}`);
      refreshInvoiceSheet();
      render();
      close();
      toast(T(`سُجّلت ${money(amt)}. ${newPaid >= invoiceAmount(inv) ? 'الفاتورة مسددة.' : 'الفاتورة ما زالت مفتوحة.'}`,
        `${money(amt)} recorded. ${newPaid >= invoiceAmount(inv) ? 'Invoice paid.' : 'Invoice still open.'}`));
    }
  });
}

function openProofSheet(p) {
  stackSheet();
  Form.sheet({
    title: T('إثبات المطابقة','Proof of match'),
    sub: T('اسم الإثبات أو رقمه. سطر واحد.','The proof name or reference. One line.'),
    fields: [
      Form.text({ name:'proof', label:T('اسم الإثبات','Proof name'), value:'', placeholder:'TRX-000', required:true, dir:'ltr' })
    ],
    submitLabel: T('طابق','Match'),
    onSubmit(v, { close }) {
      const name = String(v.proof || '').trim();
      if (!name) return { proof: T('الاسم مطلوب.','A name is required.') };
      Store.update('payments', p.id, { proof:name, reconciled:true, reconciledAt:DB.today });
      audit('update', 'payment', `${p.invoiceId} · matched`);
      refreshInvoiceSheet();
      render();
      close();
      toast(T('طوبقت الدفعة.','Payment matched.'));
    }
  });
}

ACTIONS['invoice-new'] = () => openInvoiceCreate();
ACTIONS['invoice-open'] = el => openInvoiceDetail(el.dataset.arg);
ACTIONS['payment-new'] = el => openPaymentSheet(Store.get('invoices', el.dataset.arg));

/* the client room still calls this with a client id */
ACTIONS['record-payment'] = el => {
  const arg = el && el.dataset ? el.dataset.arg : '';
  let inv = Store.get('invoices', arg);
  if (!inv) {
    const open = Store.list('invoices').filter(v =>
      v.client === arg && v.status !== 'revoked' && invoiceStatusOf(v) !== 'paid');
    inv = open[0] || Store.list('invoices').find(v => v.status !== 'revoked' && invoiceStatusOf(v) !== 'paid');
  }
  if (!inv) { toast(T('لا فاتورة مفتوحة.','No open invoice.')); return; }
  if (invoiceRemaining(inv) <= 0) { toast(T('الفاتورة مسددة بالكامل.','The invoice is fully paid.')); return; }
  openPaymentSheet(inv);
};

ACTIONS['invoice-edit'] = el => {
  const inv = Store.get('invoices', el.dataset.arg);
  if (!inv) return;
  if (invoicePaid(inv) > 0) {
    toast(T('بعد أول دفعة لا تعديل. اعكس الدفعة أولًا.','After the first payment nothing edits. Reverse the payment first.'));
    return;
  }
  stackSheet();
  Form.sheet({
    title: T('تعديل الفاتورة','Edit the invoice'),
    sub: inv.number,
    fields: [
      Form.date({ name:'due', label:T('الاستحقاق','Due date'), value:inv.due || isoAddDays(DB.today, 7), required:true }),
      Form.money({ name:'amount', label:T('المبلغ','Amount'), value:invoiceAmount(inv), required:true, allowZero:false })
    ],
    submitLabel: T('احفظ','Save'),
    onMount(layer) { stripMoneyCommas(layer); },
    onSubmit(v, { close }) {
      if (!(Number(v.amount) > 0)) return { amount: T('المبلغ يجب أن يكون أكبر من صفر.','Amount must be above zero.') };
      if (v.due < inv.issued) return { due: T('الاستحقاق قبل الإصدار.','The due date is before the issue date.') };
      Store.update('invoices', inv.id, { due:v.due, amount:Number(v.amount) });
      syncInvoice(inv, invoicePaid(inv));
      audit('update', 'invoice', inv.number);
      refreshInvoiceSheet();
      render();
      close();
      toast(T('حُفظت الفاتورة.','Invoice saved.'));
    }
  });
};

ACTIONS['invoice-void'] = el => {
  const inv = Store.get('invoices', el.dataset.arg);
  if (!inv || inv.status === 'revoked') return;
  if (invoicePaid(inv) > 0) {
    toast(T('لا إلغاء بعد تسجيل دفعة. اعكس الدفعات أولًا.','No void after a payment. Reverse the payments first.'));
    return;
  }
  stackSheet();
  Form.confirm({
    title: T('إلغاء الفاتورة','Void the invoice'),
    sub: `${inv.number} · ${money(invoiceAmount(inv))}`,
    body: T('تبقى الفاتورة في السجل بحالة ملغاة، ولا تُحذف.','The invoice stays on the record as void; nothing is deleted.'),
    reason: { label:T('سبب الإلغاء','Reason'), min:3, placeholder:T('مثال: صدرت بالخطأ','e.g. issued by mistake') },
    confirmLabel: T('ألغِ الفاتورة','Void'),
    danger: true,
    onConfirm(reason) {
      Store.update('invoices', inv.id, { status:'revoked', voidReason:reason, voidedAt:DB.today });
      audit('void', 'invoice', inv.number);
      refreshInvoiceSheet();
      render();
      toast(T('أُلغيت الفاتورة. سجلها باقٍ.','Invoice voided. Its record stays.'));
    }
  });
};

ACTIONS['payment-reconcile'] = el => {
  const p = Store.get('payments', el.dataset.arg);
  if (!p || p.reversed) return;
  if (p.reconciled) {
    Store.update('payments', p.id, { reconciled:false });
    audit('update', 'payment', `${p.invoiceId} · unmatched`);
    refreshInvoiceSheet(); render();
    toast(T('أُلغيت المطابقة.','Match removed.'));
    return;
  }
  if (p.proof) {
    Store.update('payments', p.id, { reconciled:true, reconciledAt:DB.today });
    audit('update', 'payment', `${p.invoiceId} · matched`);
    refreshInvoiceSheet(); render();
    toast(T('طوبقت الدفعة.','Payment matched.'));
    return;
  }
  openProofSheet(p);
};

ACTIONS['payment-reverse'] = el => {
  const p = Store.get('payments', el.dataset.arg);
  if (!p || p.reversed) return;
  if (cashDayClosed()) {
    toast(T('أُقفل صندوق اليوم. لا عكس قبل الغد.','Today’s cash is closed. No reversal until tomorrow.'));
    return;
  }
  const inv = Store.get('invoices', p.invoiceId);
  stackSheet();
  Form.confirm({
    title: T('عكس دفعة','Reverse a payment'),
    sub: `${inv ? inv.number : ''} · ${money(Number(p.amount) || 0)}`,
    body: T('تُنشأ حركة عكس، وتبقى الدفعة الأصلية في السجل.','A reversal movement is created; the original payment stays on the record.'),
    reason: { label:T('سبب العكس','Reason'), min:3, placeholder:T('مثال: تحويل مكرر','e.g. duplicate transfer') },
    confirmLabel: T('اعكس الدفعة','Reverse'),
    danger: true,
    onConfirm(reason) {
      const origin = p.movementId ? Store.get('movements', p.movementId) : null;
      const fallback = paymentAccountFor(p.method);
      const mv = Store.create('movements', {
        date: DB.today,
        type: 'expense',
        title: S(`عكس ${inv ? inv.number : ''}`, `Reversal ${inv ? inv.number : ''}`),
        amount: Number(p.amount) || 0,
        accountId: origin ? (origin.accountId || movementAccountId(origin)) : (fallback ? fallback.id : ''),
        categoryId: '',
        currency: origin ? (origin.currency || 'USD') : (fallback ? (fallback.currency || 'USD') : 'USD'),
        reversalOf: p.movementId || '',
        paymentId: p.id,
        reason
      });
      Store.update('payments', p.id, {
        reversed: true,
        reversedAt: DB.today,
        reverseReason: reason,
        reversalMovementId: mv.id
      });
      if (inv) syncInvoice(inv, invoicePaid(inv));
      audit('reverse', 'payment', `${inv ? inv.number : ''} · ${money(Number(p.amount) || 0)}`);
      refreshInvoiceSheet();
      render();
      toast(T('عُكست الدفعة. الفاتورة عادت مفتوحة.','Payment reversed. The invoice is open again.'));
    }
  });
};

/* ---------------- cash ---------------- */
function cashClosedPanel(accounts, closeState) {
  let varTotal = 0;
  const rows = accounts.map(a => {
    const expected = accountBalance(a.id);
    const raw = closeState.counts[a.id];
    const counted = raw == null ? expected : Number(raw) || 0;
    const diff = counted - expected;
    varTotal += Math.abs(diff);
    const diffText = diff > 0 ? '+' + cashAmount(diff, a.currency) : cashAmount(diff, a.currency);
    return `<div style="display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:10px;align-items:baseline;padding-block:10px;border-block-start:1px solid rgba(241,240,236,.14)">
      <span class="small" style="color:rgba(241,240,236,.66)">${esc(accountName(a))}</span>
      <span class="num small">${cashAmount(counted, a.currency)}</span>
      <span class="num small" style="color:${diff ? 'var(--lime)' : 'rgba(241,240,236,.5)'}">${diffText}</span>
    </div>`;
  }).join('');

  return `<div class="panel" style="margin-block-end:26px">
    <div class="row-between row-wrap" style="gap:16px;align-items:center">
      <div class="stack-2">
        <span class="panel__k">${T('أُقفل اليوم','Day closed')} · ${esc(dateShort(closeState.closed))}</span>
        <div class="stat__v num" style="font-size:clamp(1.6rem,2.6vw,2.2rem)">${money(varTotal)}</div>
        <span class="micro" style="color:rgba(241,240,236,.6)">${varTotal ? T('فرق جرد مُفسَّر','Explained count variance') : T('مطابق تمامًا','Exact match')}</span>
      </div>
      <span class="pill pill--lime">${icon('check')}${T('مقفل','Locked')}</span>
    </div>
    <div style="margin-block-start:12px">${rows}</div>
    ${closeState.note ? `<p class="small" style="color:rgba(241,240,236,.74);margin-block-start:12px">${esc(closeState.note)}</p>` : ''}
    <p class="micro" style="margin-block-start:10px">${T('لا حركة اليوم بعد الإقفال. أي تصحيح يُسجَّل غدًا.','No movement today after close. Corrections post tomorrow.')}</p>
  </div>`;
}

VIEWS.cash = function () {
  const accounts = cashAccountsList();
  const today = cashToday();
  const closed = cashDayClosed();
  const closeState = cashClose();
  const totalUsd = cashTotalUsd();
  const isOwner = STATE.role === 'owner';
  const moves = recentMovements(14);

  const cards = accounts.map(a => {
    const bal = accountBalance(a.id);
    return `<div class="panel panel--paper" style="padding:20px">
      <div class="stack-2">
        <div class="row-between" style="gap:10px"><b class="small">${esc(accountName(a))}</b><span class="pill pill--sand">${esc(cashKindLabel(a.kind))}</span></div>
        <div class="stat__v" style="font-size:clamp(1.45rem,2.2vw,1.9rem)">${cashAmount(bal, a.currency)}</div>
        <span class="micro">${esc(a.currency || 'USD')} · ${T('افتتاح','opening')} ${cashAmount(a.opening, a.currency)}</span>
      </div>
    </div>`;
  }).join('');

  const rates = Store.list('fxRates').slice().sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || '')));
  const latest = rates[0];
  const fxLine = `<div class="row row-wrap" style="gap:10px;margin-block-start:14px;align-items:center">
    <span class="micro">${T('سعر الصرف','FX')}</span>
    ${latest
      ? `<span class="pill pill--sand num">1 ${esc(latest.base)} = ${NF.format(Number(latest.rate) || 0)} ${esc(latest.quote)}</span><span class="micro">${esc(dateShort(latest.date))}</span>`
      : `<span class="micro">${T('لا سعر محفوظ بعد.','No rate saved yet.')}</span>`}
  </div>`;

  const accountField = accounts.length > 2
    ? Form.combo({
        name:'account', label:T('الصندوق','Account'), value:accounts[0] ? accounts[0].id : '',
        required:true, searchable:false,
        options:accounts.map(a => ({ value:a.id, label:accountName(a), meta:a.currency || 'USD' }))
      })
    : Form.seg({
        name:'account', label:T('الصندوق','Account'), value:accounts[0] ? accounts[0].id : '',
        required:true,
        options:accounts.map(a => ({ value:a.id, label:accountName(a) }))
      });

  const categoryOptions = Store.list('categories').map(c => ({ value:c.id, label:L(c.name) }));

  const entry = accounts.length ? `
    <form class="cash__line" id="cashForm" style="width:100%;max-width:980px;text-align:start;gap:14px">
      <div class="cash__entry" style="width:100%">
        <span aria-hidden="true">$</span>
        <input id="cashIn" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${T('المبلغ','Amount')}" aria-describedby="cashHint" />
      </div>
      <div class="row row-wrap" style="gap:14px;align-items:flex-end">
        <div style="flex:0 0 auto">${Form.seg({
          name:'type', label:T('النوع','Type'), value:'income', required:true,
          options:[{ value:'income', label:T('دخل','Income') }, { value:'expense', label:T('مصروف','Expense') }]
        })}</div>
        <div style="flex:1 1 190px;min-width:170px">${accountField}</div>
        <div style="flex:1 1 190px;min-width:170px">${Form.combo({
          name:'category', label:T('التصنيف','Category'), value:'',
          placeholder:T('بدون تصنيف','No category'), options:categoryOptions
        })}</div>
        <div style="flex:1 1 210px;min-width:170px">${Form.text({
          name:'note', label:T('ملاحظة','Note'), placeholder:T('مثال: وقود، ضيافة','e.g. fuel, hospitality')
        })}</div>
        <button class="btn btn--ghost" type="submit" style="height:52px;flex:0 0 auto">${T('أضف الحركة','Add')}</button>
      </div>
      <p class="micro" id="cashHint" style="text-align:start">${closed
        ? T('اليوم مقفل — الإضافة ممنوعة.','The day is closed — adding is blocked.')
        : T('Enter يُسجّل الحركة. الرصيد يُحسب من الحركات.','Enter records it. The balance is computed from movements.')}</p>
    </form>` : `<div class="empty" style="width:100%;max-width:520px;text-align:start">
      <div class="empty__t">${T('لا صناديق بعد.','No accounts yet.')}</div>
      <div class="empty__b">${T('أضف صندوقًا لتبدأ تسجيل الحركات.','Add an account to start recording movements.')}</div>
      <button class="btn btn--sm" data-act="cash-account-new">${T('أضف صندوقًا','Add an account')}</button>
    </div>`;

  const moveRows = moves.length ? moves.map(m => {
    const acc = Store.get('cashAccounts', movementAccountId(m));
    const cat = m.categoryId ? Store.get('categories', m.categoryId) : null;
    const catLabel = cat ? L(cat.name) : (m.cat ? L(m.cat) : '');
    const showCat = catLabel && L(m.title) !== catLabel ? catLabel : '';
    const noteLabel = m.note && catLabel ? String(m.note) : '';
    const reversed = !!m.reversedBy || !!m.reversalOf;
    const canReverse = !reversed;
    return `<div class="r" style="padding:14px 10px;min-height:64px">
      <span class="r__main">
        <span class="r__title" style="font-size:.95rem">${esc(L(m.title))}</span>
        <span class="r__meta">${esc(dateShort(m.date))}${acc ? ' · ' + esc(accountName(acc)) : ''}${showCat ? ' · ' + esc(showCat) : ''}${noteLabel ? ' · ' + esc(noteLabel) : ''}${m.reversalOf ? ` <span class="pill pill--red">${T('عكس','Reversal')}</span>` : ''}</span>
      </span>
      <span class="r__side">
        <span class="r__num" style="color:${m.type === 'income' ? 'var(--green)' : 'var(--ink)'}">${m.type === 'income' ? '+' : '−'}${money(m.amount)}</span>
        ${canReverse ? `<button type="button" class="btn btn--sm btn--ghost" data-act="movement-reverse" data-arg="${esc(m.id)}">${T('اعكس','Reverse')}</button>` : ''}
      </span>
    </div>`;
  }).join('') : `<p class="small muted">${T('لا حركات بعد.','No movements yet.')}</p>`;

  const primary = !accounts.length
    ? { label: T('أضف صندوقًا','Add an account'), act: 'cash-account-new' }
    : closed
      ? { label: T('راجع الربحية','Review profitability'), to: '/pnl' }
      : { label: T('أقفل اليوم','Close the day'), act: 'close-day' };

  return {
    html: `${pageHead({
      title: T('الخزينة','Daily cash'),
      lead: T('سطر واحد للحركة، ورصيد يُحسب من الحركات لا من رقم مكتوب.','One line per movement; the balance comes from movements, not a typed number.'),
      aside: headFigure(money(totalUsd), T('في الصناديق','across accounts'))
    })}
    ${closed ? cashClosedPanel(accounts, closeState) : ''}
    <div class="panel" style="padding:clamp(20px,3vw,32px);margin-block-end:26px">
      <div class="row-between row-wrap" style="gap:24px;align-items:flex-end">
        <div class="stack-2">
          <span class="panel__k">${T('في الصناديق','Across accounts')} · USD</span>
          <div class="stat__v num">${money(totalUsd)}</div>
          <span class="micro" style="color:rgba(241,240,236,.6)">${accounts.length} ${T('صناديق','accounts')}</span>
        </div>
        <div class="row row-wrap" style="gap:28px">
          <div class="stack-1"><span class="panel__k">${T('داخل اليوم','In today')}</span><span class="num" style="color:var(--lime)">+${money(today.in)}</span></div>
          <div class="stack-1"><span class="panel__k">${T('خارج اليوم','Out today')}</span><span class="num">−${money(today.out)}</span></div>
          <div class="stack-1"><span class="panel__k">${T('صافي اليوم','Net today')}</span><span class="num">${money(today.net)}</span></div>
        </div>
      </div>
    </div>
    <div class="row-between row-wrap" style="margin-block-end:12px">
      <h2 class="title">${T('الصناديق','Accounts')}</h2>
      <div class="row row-wrap" style="gap:8px">
        ${isOwner ? `<button class="btn btn--ghost btn--sm" data-act="fx-new">${T('سعر صرف','FX rate')}</button>` : ''}
        <button class="btn btn--ghost btn--sm" data-act="cash-account-new">${T('أضف صندوقًا','Add an account')}</button>
      </div>
    </div>
    ${accounts.length ? `<div class="grid grid--3">${cards}</div>` : ''}
    ${fxLine}
    <div class="cash" style="padding-block:clamp(24px,4vw,40px) 0">
      ${entry}
      <div class="cash__history" style="text-align:start">
        <div class="row-between" style="padding-block-end:6px"><span class="small muted">${T('الحركات','Movements')}</span><span class="micro">${moves.length}</span></div>
        <div class="rows">${moveRows}</div>
      </div>
    </div>`,
    next: primary
  };
};

ACTIONS['cash-account-new'] = () => {
  Form.sheet({
    title: T('صندوق جديد','New account'),
    sub: T('اسم وعملة ونوع ورصيد افتتاحي.','Name, currency, kind and an opening balance.'),
    fields: [
      Form.text({ name:'name', label:T('الاسم','Name'), required:true, autofocus:true }),
      Form.seg({ name:'currency', label:T('العملة','Currency'), value:'USD', required:true, options:cashCurrencyOptions() }),
      Form.seg({ name:'kind', label:T('النوع','Kind'), value:'cash', required:true, options:cashKindOptions() }),
      Form.money({ name:'opening', label:T('رصيد الافتتاح','Opening balance'), value:0, required:true, hint:T('بعملة الصندوق.','In the account’s currency.') })
    ],
    submitLabel: T('أضف الصندوق','Add the account'),
    onSubmit(v, { close }) {
      const name = String(v.name || '').trim();
      if (name.length < 2) return { name: T('الاسم من حرفين على الأقل.','At least two characters.') };
      Store.create('cashAccounts', {
        name,
        nameEn: name,
        currency: v.currency,
        kind: v.kind,
        opening: Number(v.opening) || 0,
        active: true
      });
      audit('create', 'cash_account', name);
      close(); render();
      toast(T('أُضيف الصندوق.','Account added.'));
    }
  });
};

ACTIONS['fx-new'] = () => {
  if (STATE.role !== 'owner') { toast(T('المالك وحده يضبط سعر الصرف.','Only the owner sets the rate.')); return; }
  Form.sheet({
    title: T('سعر صرف','FX rate'),
    sub: T('زوج واحد، سعر واحد، وتاريخ سريانه.','One pair, one rate, one effective date.'),
    fields: [
      Form.seg({ name:'base', label:T('من','Base'), value:'USD', required:true, options:cashCurrencyOptions() }),
      Form.seg({ name:'quote', label:T('إلى','Quote'), value:'SYP', required:true, options:cashCurrencyOptions() }),
      Form.text({ name:'rate', label:T('السعر','Rate'), value:'', placeholder:'0.000', required:true, dir:'ltr' }),
      Form.date({ name:'date', label:T('تاريخ السريان','Effective date'), value:DB.today, required:true })
    ],
    submitLabel: T('احفظ السعر','Save the rate'),
    onSubmit(v, { close }) {
      if (v.base === v.quote) return { quote: T('اختر عملتين مختلفتين.','Choose two different currencies.') };
      const rate = Number(String(v.rate || '').replace(/,/g, ''));
      if (!(rate > 0)) return { rate: T('السعر يجب أن يكون أكبر من صفر.','The rate must be above zero.') };
      Store.create('fxRates', { base:v.base, quote:v.quote, rate, date:v.date });
      audit('create', 'fx_rate', `${v.base}/${v.quote} ${rate}`);
      close(); render();
      toast(T('حُفظ سعر الصرف.','Rate saved.'));
    }
  });
};

ACTIONS['close-day'] = () => {
  const accounts = cashAccountsList();
  if (!accounts.length) { toast(T('أضف صندوقًا أولًا.','Add an account first.')); return; }
  if (cashDayClosed()) { toast(T('اليوم مقفل أصلًا.','The day is already closed.')); return; }

  const fields = accounts.map(a => {
    const expected = accountBalance(a.id);
    return Form.money({
      name: 'a_' + a.id,
      label: `${accountName(a)} · ${T('المعدود','counted')}`,
      value: expected,
      currency: a.currency || 'USD',
      hint: `${T('المتوقع','expected')} ${cashAmount(expected, a.currency)}`
    });
  });
  fields.push(Form.text({
    name:'note', label:T('ملاحظة الفرق','Variance note'),
    placeholder:T('مطلوب عند وجود فرق','Required when a variance exists')
  }));

  Form.sheet({
    title: T('إقفال اليوم','Close the day'),
    sub: T('جرد كل صندوق. الفرق غير المفسَّر يمنع الإقفال.','Count every account. An unexplained variance blocks the close.'),
    fields,
    submitLabel: T('أقفل اليوم','Close the day'),
    onMount(layer) { stripMoneyCommas(layer); },
    onSubmit(v, { close }) {
      const counts = {};
      let varTotal = 0;
      for (const a of accounts) {
        const counted = Number(v['a_' + a.id]) || 0;
        const expected = accountBalance(a.id);
        counts[a.id] = counted;
        varTotal += Math.abs(counted - expected);
      }
      const note = String(v.note || '').trim();
      if (varTotal !== 0 && !note) {
        return { note: T('الفرق يحتاج سببًا مكتوبًا.','A variance needs a written reason.') };
      }
      saveCashClose(counts, note, varTotal);
      audit('close', 'cash_account', `${money(varTotal)} · ${note || 'exact'}`);
      close(); render();
      toast(varTotal
        ? T(`أُقفل اليوم بفرق ${money(varTotal)}.`, `Day closed with a ${money(varTotal)} variance.`)
        : T('أُقفل اليوم مطابقًا.','Day closed exactly.'));
    }
  });
};

function reversalTitle(t) {
  if (t && typeof t === 'object') return S(`عكس: ${t.ar || ''}`, `Reversal: ${t.en || t.ar || ''}`);
  return S(`عكس: ${String(t || '')}`, `Reversal: ${String(t || '')}`);
}

function addCashMovement(form) {
  if (cashDayClosed()) {
    const hint = form.querySelector('#cashHint');
    const msg = T('أُقفل صندوق اليوم. لا حركة قبل الغد.','Today’s cash is closed. No movement until tomorrow.');
    if (hint) { hint.textContent = msg; hint.style.color = 'var(--red)'; }
    toast(msg);
    return;
  }
  const input = form.querySelector('#cashIn');
  const amount = Number(String(input ? input.value : '').replace(/,/g, '').replace(/[^\d.]/g, '')) || 0;
  if (!(amount > 0)) {
    const hint = form.querySelector('#cashHint');
    if (hint) { hint.textContent = T('أدخل مبلغًا أكبر من صفر.','Enter an amount above zero.'); hint.style.color = 'var(--red)'; }
    if (input) input.focus();
    return;
  }
  const v = Form.read(form);
  const acc = Store.get('cashAccounts', v.account) || cashAccountsList()[0];
  if (!acc) { toast(T('أضف صندوقًا أولًا.','Add an account first.')); return; }
  const cat = v.category ? Store.get('categories', v.category) : null;
  const note = String(v.note || '').trim();
  const title = cat ? cat.name : (note ? S(note, note) : S('حركة نقدية','Cash movement'));
  const mv = Store.create('movements', {
    date: DB.today,
    type: v.type === 'expense' ? 'expense' : 'income',
    title,
    amount,
    accountId: acc.id,
    categoryId: cat ? cat.id : '',
    currency: acc.currency || 'USD',
    note
  });
  audit('create', 'movement', `${mv.type} ${money(amount)}`);
  render();
  const again = document.getElementById('cashIn');
  if (again) again.focus();
  toast(mv.type === 'income'
    ? T(`أُضيف ${money(amount)} دخلًا.`, `${money(amount)} in.`)
    : T(`أُضيف ${money(amount)} مصروفًا.`, `${money(amount)} out.`));
}

ACTIONS['movement-reverse'] = el => {
  const m = Store.get('movements', el.dataset.arg);
  if (!m) return;
  if (m.reversalOf || m.reversedBy) { toast(T('الحركة معكوسة أصلًا.','Already reversed.')); return; }
  if (cashDayClosed()) {
    toast(T('أُقفل صندوق اليوم. لا عكس قبل الغد.','Today’s cash is closed. No reversal until tomorrow.'));
    return;
  }
  Form.confirm({
    title: T('عكس حركة','Reverse a movement'),
    sub: `${L(m.title)} · ${money(Number(m.amount) || 0)}`,
    body: T('تُنشأ حركة عكس، وتبقى الحركة الأصلية في السجل.','A reversal movement is created; the original stays on the record.'),
    reason: { label:T('سبب العكس','Reason'), min:3, placeholder:T('مثال: سُجّلت مرتين','e.g. entered twice') },
    confirmLabel: T('اعكس الحركة','Reverse'),
    danger: true,
    onConfirm(reason) {
      const rev = Store.create('movements', {
        date: DB.today,
        type: m.type === 'income' ? 'expense' : 'income',
        title: reversalTitle(m.title),
        amount: Number(m.amount) || 0,
        accountId: movementAccountId(m),
        categoryId: m.categoryId || '',
        currency: m.currency || 'USD',
        reversalOf: m.id,
        reason
      });
      Store.update('movements', m.id, { reversedBy: rev.id });
      audit('reverse', 'movement', money(Number(m.amount) || 0));
      render();
      toast(T('أُنشئت حركة عكس. الأصل باقٍ.','Reversal created. The original stays.'));
    }
  });
};

/* ---------------- pnl ---------------- */
function pnlWritable() {
  const role = ROLE[STATE.role];
  return STATE.role === 'owner' && !!role && !!role.caps && role.caps.has('finance.write');
}
function monthKey(offset) {
  const p = dparts(DB.today);
  const d = new Date(p.y, p.m + (offset || 0), 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function monthOptionsForward(count) {
  const out = [];
  for (let i = 0; i < (count || 12); i++) {
    const key = monthKey(i);
    const p = dparts(key + '-01');
    out.push({
      value: key,
      label: T(`${AR_MONTHS[p.m]} ${p.y}`, `${EN_MONTHS[p.m]} ${p.y}`)
    });
  }
  return out;
}
function debtPlanOf(id) {
  return Store.list('debtPlans').find(p => p && p.debtId === id) || null;
}
function debtCurrency(d) { return (d && d.currency) || 'USD'; }
function debtRemaining(d) {
  const n = d && d.left != null ? d.left : (d ? d.principal : 0);
  return Math.max(0, Number(n) || 0);
}
function debtStatus(d) {
  if (d && d.status) return d.status;
  return debtRemaining(d) <= 0 ? 'paid' : 'active';
}
function debtScopePill(d) {
  return d.scope === 'work'
    ? `<span class="pill pill--amber">${T('عمل', 'Work')}</span>`
    : `<span class="pill pill--violet">${T('شخصي', 'Personal')}</span>`;
}
function debtorName(d) {
  if (!d) return '';
  if (d.counterpartyId) {
    const cp = Store.get('counterparties', d.counterpartyId);
    if (cp) return L(cp.name);
  }
  return L(d.name);
}
function categoryName(id) {
  const c = Store.get('categories', id);
  return c ? L(c.name) : '';
}
function counterpartyOptions() {
  return Store.list('counterparties').map(c => ({ value: c.id, label: L(c.name), meta: String(c.type || '') }));
}
function payableBeneficiary(p) {
  if (!p) return '';
  if (p.counterpartyId) {
    const cp = Store.get('counterparties', p.counterpartyId);
    if (cp) return L(cp.name);
  }
  return L(p.beneficiary);
}
function payableStatus(p) {
  return (p && p.status) || 'open';
}

VIEWS.pnl = function () {
  const pnlRows = PNL.filter(r => CLIENTS[r.client]);
  const totalRev = sum(pnlRows, r => r.revenue);
  const totalCost = sum(pnlRows, r => r.cost);
  const margin = totalRev - totalCost;
  const writable = pnlWritable();
  const rows = pnlRows.map(r => {
    const m = r.revenue - r.cost;
    const share = r.revenue ? (m / r.revenue) * 100 : 0;
    return `<div class="pnl__row">
      <div><b>${esc(L(CLIENTS[r.client].name))}</b><div class="pnl__bar"><i style="width:${Math.max(0, Math.min(100, Math.round(share)))}%"></i></div></div>
      <span class="pnl__v">${money(r.revenue)}</span>
      <span class="pnl__v">${money(r.cost)}</span>
      <span class="pnl__v" style="color:${share < 30 ? 'var(--red)' : 'inherit'}">${money(m)}</span>
    </div>`;
  }).join('');

  const debts = Store.list('debts');
  const debtRows = debts.length ? debts.map(d => {
    const plan = debtPlanOf(d.id);
    const cur = debtCurrency(d);
    return `<button type="button" class="r r--link" data-act="debt-open" data-arg="${esc(d.id)}" style="width:100%;text-align:start">
      <span class="r__main">
        <span class="r__title">${esc(debtorName(d))}</span>
        <span class="r__meta">
          ${debtScopePill(d)}
          <span class="micro">${T('من أصل', 'of')} <span class="num">${cashAmount(d.principal, cur)}</span></span>
          ${plan
            ? `<span class="micro">${T('الخطة', 'Plan')} <span class="num">${cashAmount(plan.monthly, cur)}</span> · ${esc(periodLabel(plan.startMonth))} · ${T('أولوية', 'P')} <span class="num">${esc(String(plan.priority || 1))}</span></span>`
            : `<span class="micro">${T('بلا خطة سداد', 'No repayment plan')}</span>`}
        </span>
      </span>
      <span class="r__side">
        <span class="r__num">${cashAmount(debtRemaining(d), cur)}</span>
        <span class="r__arrow">${icon('arrow')}</span>
      </span>
    </button>`;
  }).join('') : `<p class="small muted">${T('لا دين مسجّل.', 'No debt recorded.')}</p>`;

  const budget = Store.list('budgetLines').slice().sort((a, b) =>
    String(a.client || '').localeCompare(String(b.client || '')) ||
    String(b.periodId || '').localeCompare(String(a.periodId || '')));
  const budgetRows = budget.length ? budget.map(line => {
    const client = CLIENTS[line.client];
    return `<div class="r">
      <span class="r__main">
        <span class="r__title">${esc(client ? L(client.name) : line.client)} · ${esc(periodLabel(line.periodId))}</span>
        <span class="r__meta">
          <span>${esc(categoryName(line.categoryId) || T('بلا تصنيف', 'No category'))}</span>
          ${line.note ? `<span class="micro">${esc(line.note)}</span>` : ''}
        </span>
        ${writable ? `<span class="r__meta">
          <button type="button" class="btn btn--sm btn--plain" data-act="budget-edit" data-arg="${esc(line.id)}">${T('عدّل', 'Edit')}</button>
          <button type="button" class="btn btn--sm btn--plain f-ghost-danger" data-act="budget-delete" data-arg="${esc(line.id)}">${T('احذف', 'Delete')}</button>
        </span>` : ''}
      </span>
      <span class="r__side"><span class="r__num">${money(Number(line.expected) || 0)}</span></span>
    </div>`;
  }).join('') : `<p class="small muted">${T('لا بند ميزانية بعد.', 'No budget line yet.')}</p>`;

  const payables = Store.list('payables').slice().sort((a, b) =>
    String(a.due || '').localeCompare(String(b.due || '')));
  const payableRows = payables.length ? payables.map(p => {
    const client = CLIENTS[p.client];
    const state = payableStatus(p);
    const open = state === 'open' || state === 'pending';
    return `<div class="r">
      <span class="r__main">
        <span class="r__title">${esc(payableBeneficiary(p))}</span>
        <span class="r__meta">
          <span>${esc(client ? L(client.name) : p.client)}</span>
          <span>${T('الاستحقاق', 'Due')} <span class="num">${esc(p.due ? dateShort(p.due) : '—')}</span></span>
          ${statusPill(state)}
          ${writable && open ? `<button type="button" class="btn btn--sm btn--ghost" data-act="payable-paid" data-arg="${esc(p.id)}">${T('سُدِّد', 'Mark paid')}</button>
          <button type="button" class="btn btn--sm btn--plain f-ghost-danger" data-act="payable-void" data-arg="${esc(p.id)}">${T('ألغِ', 'Void')}</button>` : ''}
        </span>
      </span>
      <span class="r__side"><span class="r__num">${money(Number(p.amount) || 0)}</span></span>
    </div>`;
  }).join('') : `<p class="small muted">${T('لا مستحق بعد.', 'No payable yet.')}</p>`;

  const createButton = (act, label) => writable
    ? `<button type="button" class="btn btn--ghost btn--sm" data-act="${act}">${T(label[0], label[1])}</button>` : '';

  return {
    html: `${pageHead({
      title: T('الربحية', 'Profitability'),
      lead: T('المالك وحده يرى هذا. العميل يرى ما دفع، لا ما بقي.', 'The owner alone sees this. A client sees what they paid, never what is left.'),
      aside: headFigure(money(margin), T('هامش هذا الشهر', 'margin this month')),
      meta: writable ? '' : `<span class="micro">${T('قراءة فقط', 'Read only')}</span>`
    })}
    <div class="grid grid--3 stagger" style="margin-block-end:26px">
      <div class="panel panel--paper" style="padding:24px"><div class="stat"><span class="stat__v num">${money(totalRev)}</span><span class="stat__l">${T('الإيراد', 'Revenue')}</span></div></div>
      <div class="panel panel--paper" style="padding:24px"><div class="stat"><span class="stat__v num">${money(totalCost)}</span><span class="stat__l">${T('التكلفة', 'Cost')}</span></div></div>
      <div class="panel" style="padding:24px"><div class="stat"><span class="stat__v num">${pct(totalRev ? (margin / totalRev) * 100 : 0)}</span><span class="stat__l" style="color:rgba(241,240,236,.6)">${T('هامش', 'Margin')}</span></div></div>
    </div>
    <div class="pnl__head"><span>${T('العميل', 'Client')}</span><span>${T('إيراد', 'Revenue')}</span><span>${T('تكلفة', 'Cost')}</span><span>${T('هامش', 'Margin')}</span></div>
    <div class="rows">${rows}</div>

    <section style="margin-block-start:34px">
      <div class="row-between" style="margin-block-end:10px">
        <h2 class="title">${T('الديون', 'Debt')} <span class="micro">${debts.length}</span></h2>
        ${createButton('debt-new', ['دين جديد', 'New debt'])}
      </div>
      <div class="rows">${debtRows}</div>
      <p class="micro" style="margin-block-start:10px">${T('الالتزام الشخصي لا يدخل أي تجميع آخر، ولا يظهر لأي دور غير المالك.', 'A personal commitment enters no other total and appears to no role but the owner.')}</p>
    </section>

    <section style="margin-block-start:30px">
      <div class="row-between" style="margin-block-end:10px">
        <h2 class="title">${T('بنود الميزانية', 'Budget lines')} <span class="micro">${budget.length}</span></h2>
        ${createButton('budget-new', ['بند ميزانية', 'Budget line'])}
      </div>
      <div class="rows">${budgetRows}</div>
    </section>

    <section style="margin-block-start:30px">
      <div class="row-between" style="margin-block-end:10px">
        <h2 class="title">${T('المستحقات', 'Payables')} <span class="micro">${payables.length}</span></h2>
        ${createButton('payable-new', ['مستحق', 'Payable'])}
      </div>
      <div class="rows">${payableRows}</div>
    </section>`,
    next: writable
      ? { label: T('دين جديد', 'New debt'), act: 'debt-new' }
      : { label: T('راجع فواتير الشهر', 'Review this month’s invoices'), to: '/billing' }
  };
};

/* ---------- debt ---------- */
ACTIONS['debt-new'] = () => {
  if (!pnlWritable()) { toast(T('المالك وحده يكتب المال.', 'Only the owner writes money.')); return; }
  const counterparties = counterpartyOptions();
  Form.sheet({
    title: T('دين جديد', 'New debt'),
    sub: T('النطاق والطرف والأصل والعملة وتاريخ الفتح.', 'Scope, counterparty, principal, currency and open date.'),
    fields: [
      Form.seg({ name: 'scope', label: T('النطاق', 'Scope'), value: 'work', required: true, options: [
        { value: 'work', label: T('عمل', 'Work') },
        { value: 'personal', label: T('شخصي', 'Personal') }
      ] }),
      Form.combo({
        name: 'counterparty', label: T('الطرف', 'Counterparty'), required: true,
        options: counterparties, allowCreate: true,
        onCreate(name) {
          const cp = Store.create('counterparties', { type: 'vendor', name: S(name, name), engagementId: '' });
          return { value: cp.id, label: name };
        }
      }),
      Form.money({ name: 'principal', label: T('الأصل', 'Principal'), required: true, allowZero: false }),
      Form.seg({ name: 'currency', label: T('العملة', 'Currency'), value: 'USD', required: true, options: cashCurrencyOptions() }),
      Form.date({ name: 'opened', label: T('تاريخ الفتح', 'Open date'), value: DB.today, required: true })
    ],
    submitLabel: T('أضف الدين', 'Add the debt'),
    onMount(layer) { stripMoneyCommas(layer); },
    onSubmit(values, { close }) {
      const principal = Number(values.principal) || 0;
      if (!(principal > 0)) return { principal: T('الأصل أكبر من صفر.', 'Principal must be above zero.') };
      if (values.opened > DB.today) return { opened: T('لا تاريخ في المستقبل.', 'No future date.') };
      const cp = Store.get('counterparties', values.counterparty);
      const name = cp && cp.name ? cp.name : S(T('دين', 'Debt'), T('دين', 'Debt'));
      const debt = Store.create('debts', {
        name,
        scope: values.scope,
        counterpartyId: values.counterparty,
        principal,
        left: principal,
        monthly: 0,
        currency: values.currency,
        opened: values.opened,
        status: 'active'
      });
      audit('create', 'debt', debt.id);
      close(); render();
      toast(T('أُضيف الدين. خطته من صفحته.', 'Debt added. Its plan lives on its page.'));
    }
  });
};

ACTIONS['debt-open'] = el => {
  const debt = Store.get('debts', el.dataset.arg);
  if (!debt) return;
  const plan = debtPlanOf(debt.id);
  const cur = debtCurrency(debt);
  const writable = pnlWritable();
  const priority = plan ? Number(plan.priority) || 1 : Store.list('debtPlans').length + 1;

  openSheet({
    title: debtorName(debt),
    sub: `${debt.scope === 'work' ? T('عمل', 'Work') : T('شخصي', 'Personal')} · ${cashAmount(Number(debt.principal) || 0, cur)}`,
    body: `<div class="stack-5">
      <div class="kv">
        <div class="kv__row"><span class="kv__k">${T('الحالة', 'Status')}</span><span class="kv__v">${statusPill(debtStatus(debt))}</span></div>
        <div class="kv__row"><span class="kv__k">${T('المتبقي', 'Remaining')}</span><span class="kv__v num">${cashAmount(debtRemaining(debt), cur)}</span></div>
        <div class="kv__row"><span class="kv__k">${T('الأصل', 'Principal')}</span><span class="kv__v num">${cashAmount(Number(debt.principal) || 0, cur)}</span></div>
        <div class="kv__row"><span class="kv__k">${T('العملة', 'Currency')}</span><span class="kv__v">${esc(cur)}</span></div>
        <div class="kv__row"><span class="kv__k">${T('تاريخ الفتح', 'Opened')}</span><span class="kv__v num">${esc(debt.opened ? dateShort(debt.opened) : '—')}</span></div>
      </div>
      <div class="stack-3">
        <div class="row-between"><span class="small muted">${T('خطة السداد', 'Repayment plan')}</span>${plan ? `<span class="pill pill--sand">${T('محفوظة', 'Saved')}</span>` : ''}</div>
        ${Form.money({
          name: 'monthly', label: T('القسط الشهري', 'Monthly'), value: plan ? Number(plan.monthly) || 0 : Number(debt.monthly) || 0,
          currency: cur, required: true
        })}
        ${Form.combo({
          name: 'startMonth', label: T('البداية', 'Start'), value: plan ? plan.startMonth : monthKey(0),
          required: true, searchable: false, options: monthOptionsForward(12)
        })}
        ${Form.stepper({ name: 'priority', label: T('الأولوية', 'Priority'), value: priority, min: 1, max: 9 })}
        ${writable ? `<div class="row row-wrap" style="gap:8px">
          <button type="button" class="btn btn--sm" id="debtPlanSave">${T('احفظ الخطة', 'Save the plan')}</button>
        </div>` : `<p class="micro">${T('قراءة فقط.', 'Read only.')}</p>`}
      </div>
    </div>`,
    foot: `<button type="button" class="btn btn--plain" data-close>${T('إغلاق', 'Close')}</button>`,
    onMount(layer, close) {
      stripMoneyCommas(layer);
      const btn = layer.querySelector('#debtPlanSave');
      if (!btn) return;
      btn.addEventListener('click', () => {
        const values = Form.read(layer);
        const monthly = Number(values.monthly) || 0;
        const errors = {};
        if (!(monthly > 0)) errors.monthly = T('القسط أكبر من صفر.', 'Monthly must be above zero.');
        if (!values.startMonth) errors.startMonth = T('اختر الشهر.', 'Pick the month.');
        if (Object.keys(errors).length) { Form.errors(layer, errors); return; }
        const patch = {
          debtId: debt.id,
          monthly,
          startMonth: values.startMonth,
          priority: Number(values.priority) || 1,
          status: 'active'
        };
        const existing = debtPlanOf(debt.id);
        if (existing) Store.update('debtPlans', existing.id, patch);
        else Store.create('debtPlans', patch);
        Store.update('debts', debt.id, { monthly });
        audit(existing ? 'update' : 'create', 'debt_plan', debt.id + ' · ' + monthly);
        close(); render();
        toast(T('حُفظت خطة السداد.', 'Repayment plan saved.'));
      });
    }
  });
};

/* ---------- budget lines ---------- */
function openBudgetSheet(line) {
  if (!pnlWritable()) { toast(T('المالك وحده يكتب المال.', 'Only the owner writes money.')); return; }
  const clients = Object.keys(CLIENTS).map(id => ({ value: id, label: L(CLIENTS[id].name) }));
  if (!clients.length) { toast(T('أضف عميلًا أولًا.', 'Add a client first.')); return; }
  const categories = Store.list('categories').map(c => ({ value: c.id, label: L(c.name) }));
  const periods = periodOptions();
  Form.sheet({
    title: line ? T('بند الميزانية', 'Budget line') : T('بند ميزانية جديد', 'New budget line'),
    sub: T('العميل والفترة والتصنيف والمتوقع.', 'Client, period, category and what is expected.'),
    fields: [
      Form.combo({ name: 'client', label: T('العميل', 'Client'), value: line ? line.client : clients[0].value, required: true, searchable: false, options: clients }),
      Form.combo({ name: 'period', label: T('الفترة', 'Period'), value: line ? line.periodId : periods[0].value, required: true, searchable: false, options: periods }),
      Form.combo({ name: 'category', label: T('التصنيف', 'Category'), value: line ? line.categoryId : (categories[0] ? categories[0].value : ''), required: true, searchable: false, options: categories }),
      Form.money({ name: 'expected', label: T('المتوقع', 'Expected'), value: line ? Number(line.expected) || 0 : 0, required: true, allowZero: false }),
      Form.text({ name: 'note', label: T('ملاحظة قصيرة', 'Short note'), value: line ? line.note || '' : '', maxlength: 80 })
    ],
    submitLabel: line ? T('احفظ', 'Save') : T('أضف البند', 'Add the line'),
    onMount(layer) { stripMoneyCommas(layer); },
    onSubmit(values, { close }) {
      const expected = Number(values.expected) || 0;
      if (!(expected > 0)) return { expected: T('المتوقع أكبر من صفر.', 'Expected must be above zero.') };
      const patch = {
        client: values.client,
        periodId: values.period,
        categoryId: values.category,
        expected,
        note: String(values.note || '').trim(),
        status: 'active'
      };
      if (line) {
        Store.update('budgetLines', line.id, patch);
        audit('update', 'budget_line', line.id);
      } else {
        const created = Store.create('budgetLines', patch);
        audit('create', 'budget_line', created.id);
      }
      close(); render();
      toast(line ? T('حُفظ البند.', 'Line saved.') : T('أُضيف بند الميزانية.', 'Budget line added.'));
    }
  });
}
ACTIONS['budget-new'] = () => openBudgetSheet(null);
ACTIONS['budget-edit'] = el => {
  const line = Store.get('budgetLines', el.dataset.arg);
  if (line) openBudgetSheet(line);
};
ACTIONS['budget-delete'] = el => {
  if (!pnlWritable()) return;
  const line = Store.get('budgetLines', el.dataset.arg);
  if (!line) return;
  Form.confirm({
    title: T('احذف البند', 'Delete the line'),
    sub: `${CLIENTS[line.client] ? L(CLIENTS[line.client].name) : line.client} · ${periodLabel(line.periodId)}`,
    body: T('يمكن التراجع فورًا من الشريط.', 'It can be undone right away from the bar.'),
    confirmLabel: T('احذف', 'Delete'),
    danger: true,
    onConfirm() {
      const undo = Store.remove('budgetLines', line.id);
      audit('delete', 'budget_line', line.id);
      render();
      Form.undo(T('حُذف البند.', 'Line deleted.'), () => {
        if (undo) undo();
        render();
      });
    }
  });
};

/* ---------- payables ---------- */
ACTIONS['payable-new'] = () => {
  if (!pnlWritable()) { toast(T('المالك وحده يكتب المال.', 'Only the owner writes money.')); return; }
  const clients = Object.keys(CLIENTS).map(id => ({ value: id, label: L(CLIENTS[id].name) }));
  if (!clients.length) { toast(T('أضف عميلًا أولًا.', 'Add a client first.')); return; }
  const counterparties = counterpartyOptions();
  Form.sheet({
    title: T('مستحق جديد', 'New payable'),
    sub: T('العميل والمستفيد والمبلغ والاستحقاق.', 'Client, beneficiary, amount and due date.'),
    fields: [
      Form.combo({ name: 'client', label: T('العميل', 'Client'), value: clients[0] ? clients[0].value : '', required: true, searchable: false, options: clients }),
      Form.combo({
        name: 'beneficiary', label: T('المستفيد', 'Beneficiary'), required: true,
        options: counterparties, allowCreate: true,
        onCreate(name) {
          const cp = Store.create('counterparties', { type: 'vendor', name: S(name, name), engagementId: '' });
          return { value: cp.id, label: name };
        }
      }),
      Form.money({ name: 'amount', label: T('المبلغ', 'Amount'), required: true, allowZero: false }),
      Form.date({ name: 'due', label: T('الاستحقاق', 'Due'), value: isoAddDays(DB.today, 7), required: true })
    ],
    submitLabel: T('أضف المستحق', 'Add the payable'),
    onMount(layer) { stripMoneyCommas(layer); },
    onSubmit(values, { close }) {
      const amount = Number(values.amount) || 0;
      if (!(amount > 0)) return { amount: T('المبلغ أكبر من صفر.', 'Amount must be above zero.') };
      const cp = Store.get('counterparties', values.beneficiary);
      const payable = Store.create('payables', {
        client: values.client,
        counterpartyId: values.beneficiary,
        beneficiary: cp && cp.name ? cp.name : S('', ''),
        amount,
        currency: 'USD',
        due: values.due,
        status: 'open'
      });
      audit('create', 'payable', payable.id);
      close(); render();
      toast(T('أُضيف المستحق.', 'Payable added.'));
    }
  });
};
ACTIONS['payable-paid'] = el => {
  if (!pnlWritable()) return;
  const payable = Store.get('payables', el.dataset.arg);
  if (!payable || (payable.status && payable.status !== 'open' && payable.status !== 'pending')) return;
  Store.update('payables', payable.id, { status: 'paid', paidAt: new Date().toISOString() });
  audit('update', 'payable', payable.id + ' · paid');
  render();
  toast(T('سُدِّد المستحق.', 'Payable marked paid.'));
};
ACTIONS['payable-void'] = el => {
  if (!pnlWritable()) return;
  const payable = Store.get('payables', el.dataset.arg);
  if (!payable || (payable.status && payable.status !== 'open' && payable.status !== 'pending')) return;
  Form.confirm({
    title: T('ألغِ المستحق', 'Void the payable'),
    sub: `${payableBeneficiary(payable)} · ${money(Number(payable.amount) || 0)}`,
    body: T('يبقى الصف في السجل بحالة ملغاة، ولا يُحذف.', 'The row stays on the record as void; nothing is deleted.'),
    confirmLabel: T('ألغِ', 'Void'),
    danger: true,
    onConfirm() {
      Store.update('payables', payable.id, { status: 'revoked', voidedAt: new Date().toISOString() });
      audit('update', 'payable', payable.id + ' · void');
      render();
      toast(T('أُلغي المستحق. سجله باقٍ.', 'Payable voided. Its record stays.'));
    }
  });
};

/* ---------------- settings ---------------- */
const CURRENCY_OPTIONS = [
  { value:'USD', label:T('دولار','USD') },
  { value:'SYP', label:T('ليرة','SYP') },
  { value:'SYP_NEW', label:T('ليرة جديدة','New SYP') }
];
const TIMEZONE_OPTIONS = [
  { value:'Asia/Beirut', label:T('بيروت','Beirut'), meta:'UTC+2' },
  { value:'Asia/Riyadh', label:T('الرياض','Riyadh'), meta:'UTC+3' },
  { value:'Asia/Dubai', label:T('دبي','Dubai'), meta:'UTC+4' },
  { value:'UTC', label:'UTC', meta:'UTC+0' }
];

function getWorkspace() {
  let w = Store.list('workspaces')[0];
  if (!w) {
    w = Store.create('workspaces', {
      kind:'agency', slug:'moz', status:'active',
      timezone:'Asia/Beirut', currency:'USD', settings:{}
    });
  }
  return w;
}

VIEWS.settings = function () {
  const row = (label, sub, control) => `<div class="set-row"><span class="set-row__t"><b>${esc(label)}</b><span>${esc(sub)}</span></span>${control}</div>`;
  const sw = (on, act) => `<button class="switch" role="switch" aria-checked="${on}" aria-label="${T('تبديل','Toggle')}" data-act="${act}"></button>`;
  const isOwner = STATE.role === 'owner';
  const w = isOwner ? getWorkspace() : null;
  const team = PEOPLE.map(p => `<div class="r">
      <span class="r__main"><span class="r__title">${esc(L(p.name))}</span>
        <span class="r__meta">${esc(roleName(p.role))} · <span dir="ltr">${esc(p.email)}</span></span></span>
      <span class="r__side">${statusPill(p.state || 'active')}</span>
    </div>`).join('');

  return {
    html: `${pageHead({ title: T('الإعدادات','Settings'), lead: T('ثلاثة قرارات فقط. ما عداها يعيش داخل الشاشة التي يخصّها.','Three decisions only. Everything else lives inside the screen it belongs to.') })}
    <div class="grid grid--2 stagger">
      <div>
        ${row(T('اللغة','Language'), T('العربية أو الإنجليزية، فورًا','Arabic or English, at once'),
          `<button class="chip chip--solid" data-act="lang">${T('English','العربية')}</button>`)}
        ${row(T('الحركة','Motion'), T('تقليل الحركة إن طلب نظامك ذلك','Reduced when your system asks'), sw(!!STATE.quiet, 'toggle-quiet'))}
        ${row(T('مراجعة النموذج','Prototype review'), T('التغطية والجدران والقواعد','Coverage, walls, rules'), `<button class="btn btn--sm btn--ghost" data-act="review">${T('افتح','Open')}</button>`)}
      </div>
      <div class="panel panel--sand">
        <div class="stack-3">
          <span class="panel__k">${T('الحساب','Account')}</span>
          <div class="title">${esc(L(ROLE[STATE.role]))}</div>
          <p class="small muted">${esc(L(ROLE[STATE.role].sees))}</p>
          <p class="small muted">${T('لا يرى: ','Never sees: ')}${esc(L(ROLE[STATE.role].blocked))}</p>
          <a class="btn btn--sm" href="#/account" style="width:fit-content;margin-block-start:6px">${T('افتح الحساب','Open account')}</a>
        </div>
      </div>
    </div>
    ${isOwner ? `
    <section style="margin-block-start:34px">
      <div class="row-between" style="margin-block-end:10px">
        <h2 class="title">${T('المساحة','Workspace')}</h2>
        <button class="btn btn--ghost btn--sm" data-act="workspace-edit">${T('عدّل','Edit')}</button>
      </div>
      <div class="kv">
        <div class="kv__row"><span class="kv__k">${T('العملة','Currency')}</span><span class="kv__v num">${w.currency}</span></div>
        <div class="kv__row"><span class="kv__k">${T('المنطقة الزمنية','Timezone')}</span><span class="kv__v" dir="ltr">${w.timezone}</span></div>
        <div class="kv__row"><span class="kv__k">${T('الحالة','Status')}</span><span class="kv__v">${statusPill(w.status)}</span></div>
      </div>
    </section>
    <section style="margin-block-start:30px">
      <div class="row-between" style="margin-block-end:10px">
        <h2 class="title">${T('فريق الوكالة','Agency team')}</h2>
        <button class="btn btn--ghost btn--sm" data-act="agency-invite">${T('دعوة عضو','Invite a member')}</button>
      </div>
      <div class="rows">${team}</div>
    </section>` : ''}`,
    next: { label: T('ابدأ من المحفظة','Start from the portfolio'), to: '/portfolio' }
  };
};

ACTIONS['workspace-edit'] = () => {
  const w = getWorkspace();
  Form.sheet({
    title: T('إعدادات المساحة','Workspace settings'),
    sub: T('العملة والمنطقة والحالة. لا شيء آخر.','Currency, timezone, status. Nothing else.'),
    fields: [
      Form.seg({ name:'currency', label:T('العملة','Currency'), value:w.currency, required:true, options:CURRENCY_OPTIONS }),
      Form.combo({ name:'timezone', label:T('المنطقة الزمنية','Timezone'), value:w.timezone, searchable:false, required:true, options:TIMEZONE_OPTIONS }),
      Form.seg({ name:'status', label:T('الحالة','Status'), value:w.status, required:true, options:[
        { value:'active', label:T('نشطة','Active') },
        { value:'paused', label:T('موقوفة','Paused') },
        { value:'archived', label:T('مؤرشفة','Archived') }
      ] })
    ],
    submitLabel: T('احفظ','Save'),
    onSubmit(v, { close }) {
      Store.update('workspaces', w.id, { currency:v.currency, timezone:v.timezone, status:v.status });
      close(); render(); toast(T('حُفظت المساحة.','Workspace saved.'));
    }
  });
};

ACTIONS['agency-invite'] = () => openInviteSheet({
  workspace: 'agency',
  roles: AGENCY_INVITE_ROLES,
  title: T('دعوة إلى الوكالة','Invite to the agency'),
  sub: T('دور واحد ونطاق واحد. الباقي يُضاف لاحقًا.','One role, one scope. The rest can be added later.')
});

ACTIONS['toggle-quiet'] = () => { STATE.quiet = !STATE.quiet; render(); };

/* cash quick entry: amount, Enter, done */
document.addEventListener('submit', e => {
  if (!e.target || e.target.id !== 'cashForm') return;
  e.preventDefault();
  addCashMovement(e.target);
});
