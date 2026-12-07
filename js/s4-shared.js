/* ============================================================
   s4 — shared: item lens · account · invitation
   ============================================================ */

/* ---------------- item · helpers ---------------- */
const ITEM_PLATFORMS = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'snapchat', label: 'Snapchat' },
  { value: 'x', label: 'X' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'youtube', label: 'YouTube' }
];
function itemPlatformLabel(key) {
  const p = ITEM_PLATFORMS.find(x => x.value === key);
  return p ? p.label : String(key || '');
}

const ITEM_DISCIPLINES = [
  { value: 'copy', ar: 'كتابة', en: 'Copy' },
  { value: 'design', ar: 'تصميم', en: 'Design' },
  { value: 'motion', ar: 'موشن', en: 'Motion' },
  { value: 'edit', ar: 'مونتاج', en: 'Edit' },
  { value: 'publish', ar: 'نشر', en: 'Publish' }
];
function itemDisciplineLabel(key) {
  const d = ITEM_DISCIPLINES.find(x => x.value === key);
  return d ? T(d.ar, d.en) : String(key || '');
}

const ITEM_BRIEF_KINDS = [
  { value: 'design', ar: 'تصميم', en: 'Design' },
  { value: 'script', ar: 'نص', en: 'Script' },
  { value: 'shotlist', ar: 'لقطات', en: 'Shot list' }
];
function itemBriefKindLabel(key) {
  const k = ITEM_BRIEF_KINDS.find(x => x.value === key);
  return k ? T(k.ar, k.en) : String(key || '');
}

function itemRoundOf(item) { return Number(item && item.roundNo) || 1; }
function itemApprovalsOf(itemId) {
  return Store.list('approvals').filter(a =>
    a && a.subjectType === 'content_item' && a.subjectId === itemId);
}
function itemStageDecision(itemId, stage) {
  const list = itemApprovalsOf(itemId).filter(a => a.stage === stage);
  return list.length ? list[list.length - 1] : null;
}
function itemBriefOf(variantId) {
  return Store.list('briefs').find(b => b && b.variantId === variantId) || null;
}
function itemScheduledLabel(v) {
  if (!v || !v.scheduledDate) return T('بلا موعد', 'No schedule');
  return dateShort(v.scheduledDate) + (v.scheduledTime ? ' · ' + String(v.scheduledTime) : '');
}
function itemWhoOptions() {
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
function itemDecisionPill(app) {
  return statusPill(app.decision === 'approved' ? 'approved' : 'changes');
}
function itemSyncVariants(itemId, status, all) {
  Store.list('variants')
    .filter(v => v && v.itemId === itemId && (all || v.status !== 'approved'))
    .forEach(v => Store.update('variants', v.id, { status }));
}

/* ---------------- item ---------------- */
VIEWS.item = function (route) {
  const item = ITEMS.find(i => i.id === (route.itemId || STATE.itemId)) || ITEMS[0];
  const c = CLIENTS[item.client];
  const role = ROLE[STATE.role];
  const isClient = role.door === 'client';
  const caps = role.caps;
  const agency = !isClient;
  const round = itemRoundOf(item);
  const internalApp = itemStageDecision(item.id, 'internal_lead');
  const clientApp = itemStageDecision(item.id, 'client');
  const internalDone = !!internalApp && internalApp.decision === 'approved' &&
    (Number(internalApp.roundNo) || 1) === round;
  const canInternal = agency && caps.has('approval.internal') && !internalDone &&
    ['approved', 'scheduled', 'published'].indexOf(item.status) === -1;
  const canClient = isClient && caps.has('approval.client') && item.status === 'client_review';
  const isLead = ['team_lead', 'account_manager'].indexOf(STATE.role) > -1;

  const variants = Store.list('variants').filter(v => v && v.itemId === item.id);
  const itemTasks = Store.list('tasks').filter(t => t && t.itemId === item.id);
  const versions = Store.list('assetVersions')
    .filter(v => v && v.itemId === item.id)
    .sort((a, b) => (Number(a.versionNo) || 0) - (Number(b.versionNo) || 0));
  const lastChange = itemApprovalsOf(item.id)
    .filter(a => a.stage === 'client' && a.decision === 'changes').pop() || null;

  const lens = isClient
    ? `<div class="kv">
        <div class="kv__row"><span class="kv__k">${T('النسخة','Version')}</span><span class="kv__v num">v${esc(String(item.version))}</span></div>
        <div class="kv__row"><span class="kv__k">${T('الوسيلة','Channel')}</span><span class="kv__v">${esc(channelLabel(item.channel))}</span></div>
        <div class="kv__row"><span class="kv__k">${T('تاريخ النشر','Publish date')}</span><span class="kv__v">${dateLong(item.date)}</span></div>
        <div class="kv__row"><span class="kv__k">${T('المهلة','Window')}</span><span class="kv__v">${item.hoursLeft ? T(`${item.hoursLeft} ساعة`, `${item.hoursLeft}h`) : T('منتهية','passed')}</span></div>
      </div>`
    : `<div class="kv">
        <div class="kv__row"><span class="kv__k">${T('المسؤول','Assignee')}</span><span class="kv__v">${esc(item.assignee)}</span></div>
        <div class="kv__row"><span class="kv__k">${T('النسخة','Version')}</span><span class="kv__v num">v${esc(String(item.version))}</span></div>
        <div class="kv__row"><span class="kv__k">${T('الوسيلة','Channel')}</span><span class="kv__v">${esc(channelLabel(item.channel))}</span></div>
        <div class="kv__row"><span class="kv__k">${T('تاريخ النشر','Publish date')}</span><span class="kv__v">${dateLong(item.date)}</span></div>
        <div class="kv__row"><span class="kv__k">${T('الجولة','Round')}</span><span class="kv__v num">R${esc(String(round))}</span></div>
      </div>`;

  const internal = agency ? `<div class="panel panel--paper">
      <div class="stack-2"><span class="panel__k">${T('ملاحظة داخلية — لا يعرف العميل أنها موجودة','Internal note — the client does not know it exists')}</span>
      <p class="small">${T('العميل يريد صوتًا أهدأ. لا تذكر الخصم في أول ثلاث ثوانٍ.','The client wants a quieter voice. Do not lead with the discount in the first three seconds.')}</p></div>
    </div>` : '';

  const chain = `<div class="kv" style="margin-block-start:4px">
      <div class="kv__row"><span class="kv__k">${T('الاعتماد الداخلي','Internal approval')}</span><span class="kv__v">${internalApp
        ? `${itemDecisionPill(internalApp)} <span class="micro num">R${esc(String(internalApp.roundNo || 1))}</span>`
        : `<span class="micro">${T('لم يُعتمد','Not yet')}</span>`}</span></div>
      <div class="kv__row"><span class="kv__k">${T('اعتماد العميل','Client approval')}</span><span class="kv__v">${clientApp
        ? `${itemDecisionPill(clientApp)} <span class="micro num">R${esc(String(clientApp.roundNo || 1))}</span>`
        : `<span class="micro">${T('لم يُعتمد','Not yet')}</span>`}</span></div>
    </div>`;

  let stateBody;
  if (item.status === 'client_review') {
    stateBody = T('العنصر عند العميل. لا فعل داخلي الآن.','The item is with the client. No internal action now.');
  } else if (item.status === 'changes') {
    stateBody = T('طلب العميل تعديلًا. النسخة التالية تعيد الجولة.','The client asked for a change. The next version restarts the round.');
  } else if (item.status === 'approved' || item.status === 'scheduled') {
    stateBody = T('معتمد. الجدولة تحدث خارج هذه الشاشة.','Approved. Scheduling happens outside this screen.');
  } else if (item.status === 'published') {
    stateBody = T('منشور. لا قرار هنا.','Published. No decision here.');
  } else {
    stateBody = T('الاعتماد الداخلي ينقل العنصر إلى العميل على هذه النسخة.','Internal approval moves the item to the client on this version.');
  }
  if (isClient) {
    stateBody = item.status === 'changes'
      ? T('بانتظار النسخة التالية من الفريق.','Waiting for the next version from the team.')
      : item.status === 'client_review'
        ? T('النسخة عندك. القرار في البطاقة أعلاه وفي الشريط السفلي.','The version is with you. The decision is above and in the dock.')
        : item.status === 'approved'
          ? T('اعتمدت هذه النسخة.','You approved this version.')
          : T('لا قرار مطلوب منك الآن.','No decision is asked of you now.');
  }

  const canDecide = canClient;
  const statePanel = `<div class="panel panel--paper">
      <div class="stack-2">
        <span class="panel__k">${T('سلسلة الاعتماد','Approval chain')}</span>
        <div class="title">${esc(L(st(item.status).t))}</div>
        <p class="small muted">${esc(stateBody)}</p>
        ${isClient && item.status === 'changes' && lastChange && lastChange.note
          ? `<p class="small">${T('ما طلبته','What you asked')}: ${esc(lastChange.note)}</p>` : ''}
        ${agency && lastChange && lastChange.note && item.status === 'changes'
          ? `<p class="small">${T('سبب العميل','Client reason')}: ${esc(lastChange.note)}</p>` : ''}
        ${chain}
      </div>
    </div>`;

  const decisionStage = canDecide ? `<div class="stage">
      <div class="stack-3">
        <span class="stage__k">${T('قرارك','Your decision')}</span>
        <div class="stage__title" style="font-size:1.5rem">${T('اعتمد هذه النسخة؟','Approve this version?')}</div>
        <p class="stage__body">${T('الاعتماد يسجّل موافقتك على ما تراه الآن، لا على نسخة لاحقة.','Approving records your consent to what you see now, not to a later version.')}</p>
        <div class="row row-wrap" style="gap:8px;margin-block-start:8px">
          <button class="btn btn--ghost" style="color:var(--on-dark);box-shadow:inset 0 0 0 1px rgba(241,240,236,.25)" data-act="item-client-changes" data-arg="${esc(item.id)}">${T('اطلب تعديلًا','Ask for a change')}</button>
        </div>
        <span class="micro" style="color:rgba(241,240,236,.55)">${T('الاعتماد هو الخطوة في الشريط السفلي.','Approval is the step in the dock.')}</span>
      </div>
    </div>` : '';

  const variantRows = variants.map(v => {
    const b = itemBriefOf(v.id);
    const head = `<span class="r__title">${v.handle
      ? `<span dir="ltr" style="unicode-bidi:isolate">${esc(itemPlatformLabel(v.platform))} · @${esc(v.handle)}</span>`
      : esc(itemPlatformLabel(v.platform))}</span>
        <span class="r__meta">${statusPill(v.status || 'draft')}<span>${esc(itemScheduledLabel(v))}</span></span>
        ${b ? `<span class="r__meta">${T('الموجز','Brief')} · ${esc(itemBriefKindLabel(b.kind))} · ${esc(L(b.title))}${b.due ? ` · <span class="micro">${dateShort(b.due)}</span>` : ''}</span>` : ''}`;
    const rowHead = agency
      ? `<button type="button" class="r__main" style="text-align:start" data-act="item-variant-edit" data-arg="${esc(v.id)}">${head}</button>`
      : `<span class="r__main">${head}</span>`;
    const rowSide = agency ? `<span class="r__side">
        <button type="button" class="btn btn--sm btn--plain" data-act="item-brief" data-arg="${esc(v.id)}">${T('الموجز','Brief')}</button>
        <button type="button" class="btn btn--sm btn--plain btn--icon" data-act="item-variant-delete" data-arg="${esc(v.id)}" aria-label="${T('احذف النسخة','Delete the variant')}">${icon('trash')}</button>
      </span>` : '';
    return `<div class="${agency ? 'r r--link' : 'r'}">${rowHead}${rowSide}</div>`;
  }).join('');

  const variantEmpty = `<div class="empty">
      <div class="empty__t">${T('لا نسخة منصة بعد.','No platform variant yet.')}</div>
      <div class="empty__b">${T('النسخة تحمل المنصة والحساب والموعد.','A variant carries the platform, the account and the slot.')}</div>
      <button class="btn btn--sm btn--ghost" data-act="item-variant-new" data-arg="${esc(item.id)}">${T('نسخة منصة','Platform copy')}</button>
    </div>`;

  const variantsSection = (agency || variants.length) ? `<section class="stack-3" style="margin-block-start:34px">
      <div class="row-between">
        <h2 class="title">${T('نسخ المنصات','Platform variants')} <span class="micro">${esc(String(variants.length))}</span></h2>
        ${agency && variants.length ? `<button class="btn btn--sm btn--ghost" data-act="item-variant-new" data-arg="${esc(item.id)}">${T('نسخة منصة','Platform copy')}</button>` : ''}
      </div>
      ${variants.length ? `<div class="rows">${variantRows}</div>` : variantEmpty}
    </section>` : '';

  const taskRows = itemTasks.map(t => {
    const disc = t.discipline ? itemDisciplineLabel(t.discipline) : T('عام','General');
    const acts = [];
    if (t.status !== 'delivered' && t.status !== 'accepted') {
      acts.push({ act: 'item-task-deliver', label: T('سلّم','Deliver') });
    }
    if (isLead && t.status === 'delivered') {
      acts.push({ act: 'item-task-accept', label: T('اقبل','Accept') });
    }
    if (t.status !== 'blocked') {
      acts.push({ act: 'item-task-block', label: T('احجب','Block') });
    }
    return `<div class="r">
      <span class="r__main">
        <span class="r__title">${esc(L(t.title))}</span>
        <span class="r__meta">${statusPill(t.status || 'todo')}<span>${esc(disc)}</span><span>${esc(t.who || '')}</span><span class="micro">${t.due ? dateShort(t.due) : ''}</span></span>
        ${t.status === 'blocked' && t.blockedReason ? `<span class="micro">${T('السبب','Reason')}: ${esc(t.blockedReason)}</span>` : ''}
      </span>
      <span class="r__side">${acts.slice(0, 2).map(a =>
        `<button type="button" class="btn btn--sm btn--ghost" data-act="${a.act}" data-arg="${esc(t.id)}">${esc(a.label)}</button>`
      ).join('')}</span>
    </div>`;
  }).join('');

  const taskEmpty = `<div class="empty">
      <div class="empty__t">${T('لا مهمة على هذا العنصر.','No task on this item.')}</div>
      <div class="empty__b">${T('التخصص والمكلَّف والاستحقاق تكفي.','Discipline, assignee and due date are enough.')}</div>
      <button class="btn btn--sm btn--ghost" data-act="item-task-new" data-arg="${esc(item.id)}">${T('مهمة','Task')}</button>
    </div>`;

  const tasksSection = agency ? `<section class="stack-3" style="margin-block-start:34px">
      <div class="row-between">
        <h2 class="title">${T('المهام','Tasks')} <span class="micro">${esc(String(itemTasks.length))}</span></h2>
        ${itemTasks.length ? `<button class="btn btn--sm btn--ghost" data-act="item-task-new" data-arg="${esc(item.id)}">${T('مهمة','Task')}</button>` : ''}
      </div>
      ${itemTasks.length ? `<div class="rows">${taskRows}</div>` : taskEmpty}
    </section>` : '';

  const versionRows = versions.map(av => {
    const state = av.reviewStatus || 'pending';
    return `<div class="r">
      <span class="r__main">
        <span class="r__title"><span dir="ltr" style="unicode-bidi:isolate;overflow-wrap:anywhere"><span class="num">v${esc(String(av.versionNo))}</span> · ${esc(av.fileName)}</span></span>
        <span class="r__meta">${statusPill(state)}<span>${av.kind === 'final' ? T('نهائي','Final') : T('خام','Raw')}</span>${av.consent ? `<span class="micro">${T('موافقة ظهور','Consent')}</span>` : ''}</span>
      </span>
      <span class="r__side">${agency ? `<div class="f-seg" role="group" aria-label="${esc(T('قرار المراجعة','Review decision'))}">
        <button type="button" class="f-seg__b" data-act="item-asset-decide" data-arg="${esc(av.id)}" data-val="approved" aria-pressed="${state === 'approved'}">${T('اعتمد','Approve')}</button>
        <button type="button" class="f-seg__b" data-act="item-asset-decide" data-arg="${esc(av.id)}" data-val="changes" aria-pressed="${state === 'changes'}">${T('تعديل','Changes')}</button>
      </div>` : ''}</span>
    </div>`;
  }).join('');

  const versionEmpty = `<div class="empty">
      <div class="empty__t">${T('لا نسخة مرفوعة.','No version uploaded.')}</div>
      <div class="empty__b">${T('بيانات الملف فقط — لا يُرفع شيء في النموذج.','File metadata only — nothing is uploaded in the prototype.')}</div>
      <button class="btn btn--sm btn--ghost" data-act="item-asset-new" data-arg="${esc(item.id)}">${T('ارفع نسخة','Upload a version')}</button>
    </div>`;

  const assetsSection = (agency || versions.length) ? `<section class="stack-3" style="margin-block-start:34px">
      <div class="row-between">
        <h2 class="title">${T('الأصول','Assets')} <span class="micro">${esc(String(versions.length))}</span></h2>
        ${agency && versions.length ? `<button class="btn btn--sm btn--ghost" data-act="item-asset-new" data-arg="${esc(item.id)}">${T('ارفع نسخة','Upload a version')}</button>` : ''}
      </div>
      ${versions.length ? `<div class="rows">${versionRows}</div>` : (agency ? versionEmpty : '')}
    </section>` : '';

  return {
    html: `${pageHead({
      title: L(item.title),
      lead: `${L(c.name)} · ${channelLabel(item.channel)} · ${dateLong(item.date)}`,
      meta: `${statusPill(item.status)}<span class="topbar__sep"></span><span>${T('نسخة','v')} ${esc(String(item.version))}</span><span class="topbar__sep"></span><span class="num">R${esc(String(round))}</span>`,
      aside: item.hoursLeft
        ? headFigure(String(item.hoursLeft), T('ساعة قبل المهلة','hours to the deadline'))
        : headFigure(`R${round}`, T('الجولة','round'))
    })}
    <div class="split split--flip">
      <div class="stack-4 sticky">
        <div class="poster" role="img" aria-label="${T('معاينة العنصر','Item preview')}: ${esc(L(item.title))}">
          <span class="poster__ghost" aria-hidden="true">${esc(item.thumb)}</span>
          <span class="poster__tag">${esc(CLIENTS[item.client].tag)} · ${esc(channelLabel(item.channel))}</span>
          <span class="poster__t">${esc(L(item.title))}</span>
          <span class="poster__m">${dateShort(item.date)} · ${T('نسخة','v')} ${esc(String(item.version))} · ${esc(item.assignee)}</span>
        </div>
        ${internal}
      </div>
      <div class="stack-5">
        ${lens}
        ${decisionStage}
        ${statePanel}
        ${variantsSection}
        ${tasksSection}
        ${assetsSection}
      </div>
    </div>`,
    next: canClient ? { label: T('اعتمد هذه النسخة','Approve this version'), act: 'item-client-approve', arg: item.id }
      : canInternal ? { label: T('اعتمد داخليًا','Approve internally'), act: 'item-internal-approve', arg: item.id }
      : { label: T('عد إلى الطابور','Back to the queue'), to: isClient ? '/plan' : '/production' }
  };
};

/* ---------------- item · variant sheet ---------------- */
function itemVariantSheet(variant, item) {
  if (!item) return;
  const editing = !!variant;
  Form.sheet({
    title: editing ? T('عدّل النسخة','Edit the variant') : T('نسخة منصة','Platform copy'),
    sub: L(item.title),
    fields: [
      Form.combo({
        name: 'platform', label: T('المنصة','Platform'), required: true, searchable: false,
        value: variant ? variant.platform : 'instagram',
        options: ITEM_PLATFORMS.map(p => ({ value: p.value, label: p.label }))
      }),
      Form.text({
        name: 'handle', label: T('الحساب','Account'), required: true, dir: 'ltr',
        maxlength: 60, value: variant && variant.handle ? '@' + variant.handle : '',
        placeholder: '@account'
      }),
      Form.textarea({
        name: 'caption', label: T('الكابشن','Caption'), maxlength: 2200, rows: 3,
        value: variant ? variant.caption : '',
        placeholder: T('نص المنشور — اختياري','Post copy — optional')
      }),
      Form.date({
        name: 'scheduledDate', label: T('الموعد','Scheduled at'),
        value: variant ? variant.scheduledDate : ''
      }),
      Form.text({
        name: 'scheduledTime', label: T('الوقت','Time'), dir: 'ltr', maxlength: 5,
        value: variant ? variant.scheduledTime : '',
        placeholder: '18:30',
        hint: T('اختياري — 24 ساعة','Optional — 24-hour')
      })
    ],
    validate(values) {
      const errs = {};
      const time = String(values.scheduledTime || '').trim();
      if (time && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(time)) {
        errs.scheduledTime = T('اكتب الوقت 18:30','Write the time as 18:30');
      }
      if (time && !values.scheduledDate) {
        errs.scheduledDate = T('اختر التاريخ مع الوقت','Pick the date for that time');
      }
      if (!String(values.handle || '').replace(/^@+/, '').trim()) {
        errs.handle = T('اكتب اسم الحساب','Write the account handle');
      }
      return errs;
    },
    submitLabel: editing ? T('احفظ','Save') : T('أضف النسخة','Add the variant'),
    onSubmit(values) {
      const patch = {
        itemId: item.id,
        clientId: item.client,
        platform: values.platform,
        handle: String(values.handle || '').replace(/^@+/, '').trim(),
        caption: values.caption || '',
        scheduledDate: values.scheduledDate || '',
        scheduledTime: String(values.scheduledTime || '').trim(),
        status: editing ? (variant.status || 'draft') : 'draft'
      };
      if (editing) Store.update('variants', variant.id, patch);
      else Store.create('variants', patch);
      render();
      setTimeout(() => toast(editing
        ? T('حُفظت النسخة.','Variant saved.')
        : T('أُضيفت نسخة المنصة.','Platform variant added.')), 240);
    }
  });
}

ACTIONS['item-variant-new'] = el => {
  itemVariantSheet(null, ITEMS.find(i => i.id === el.dataset.arg));
};
ACTIONS['item-variant-edit'] = el => {
  const v = Store.list('variants').find(x => x.id === el.dataset.arg);
  if (!v) return;
  itemVariantSheet(v, ITEMS.find(i => i.id === v.itemId));
};
ACTIONS['item-variant-delete'] = el => {
  const v = Store.list('variants').find(x => x.id === el.dataset.arg);
  if (!v) return;
  Form.confirm({
    title: T('احذف النسخة','Delete the variant'),
    body: `${itemPlatformLabel(v.platform)}${v.handle ? ' · @' + v.handle : ''} — ${T('يمكن التراجع فورًا.','This can be undone right away.')}`,
    confirmLabel: T('احذف','Delete'),
    danger: true,
    onConfirm() {
      const undoBrief = (() => {
        const b = itemBriefOf(v.id);
        return b ? Store.remove('briefs', b.id) : null;
      })();
      const undo = Store.remove('variants', v.id);
      render();
      Form.undo(T('حُذفت النسخة.','Variant deleted.'), () => {
        if (undo) undo();
        if (undoBrief) undoBrief();
        render();
      });
    }
  });
};

/* ---------------- item · brief sheet ---------------- */
ACTIONS['item-brief'] = el => {
  const v = Store.list('variants').find(x => x.id === el.dataset.arg);
  if (!v) return;
  const item = ITEMS.find(i => i.id === v.itemId);
  const existing = itemBriefOf(v.id);
  Form.sheet({
    title: existing ? T('عدّل الموجز','Edit the brief') : T('الموجز','The brief'),
    sub: `${itemPlatformLabel(v.platform)}${v.handle ? ' · @' + v.handle : ''}`,
    fields: [
      Form.seg({
        name: 'kind', label: T('النوع','Kind'), required: true,
        value: existing ? existing.kind : 'design',
        options: ITEM_BRIEF_KINDS.map(k => ({ value: k.value, label: T(k.ar, k.en) }))
      }),
      Form.text({
        name: 'title', label: T('العنوان','Title'), required: true, maxlength: 120,
        value: existing ? L(existing.title) : ''
      }),
      Form.textarea({
        name: 'notes', label: T('ملاحظات','Notes'), maxlength: 600, rows: 3,
        value: existing ? existing.notes : ''
      }),
      Form.text({
        name: 'refs', label: T('المراجع','References'),
        value: existing && existing.references ? existing.references.join(', ') : '',
        placeholder: 'https://…',
        hint: T('روابط مفصولة بفاصلة','Links separated by commas')
      }),
      Form.date({
        name: 'due', label: T('الاستحقاق','Due'),
        value: existing ? existing.due : ''
      })
    ],
    submitLabel: existing ? T('احفظ','Save') : T('أضف الموجز','Add the brief'),
    onSubmit(values) {
      const refs = String(values.refs || '').split(/[,،\n]/).map(s => s.trim()).filter(Boolean);
      const patch = {
        itemId: item.id,
        variantId: v.id,
        clientId: item.client,
        kind: values.kind,
        title: S(values.title, values.title),
        notes: values.notes || '',
        references: refs,
        due: values.due || ''
      };
      if (existing) Store.update('briefs', existing.id, patch);
      else Store.create('briefs', patch);
      render();
      setTimeout(() => toast(existing
        ? T('حُفظ الموجز.','Brief saved.')
        : T('أُضيف الموجز.','Brief added.')), 240);
    }
  });
};

/* ---------------- item · task sheet + transitions ---------------- */
ACTIONS['item-task-new'] = el => {
  const item = ITEMS.find(i => i.id === el.dataset.arg);
  if (!item) return;
  const variants = Store.list('variants').filter(v => v.itemId === item.id);
  const variantField = variants.length ? Form.combo({
    name: 'variantId', label: T('النسخة','Variant'), searchable: false, value: '',
    options: variants.map(v => ({
      value: v.id,
      label: itemPlatformLabel(v.platform) + (v.handle ? ' · @' + v.handle : '')
    }))
  }) : '';
  Form.sheet({
    title: T('مهمة','Task'),
    sub: L(item.title),
    fields: [
      Form.seg({
        name: 'discipline', label: T('التخصص','Discipline'), required: true, value: 'design',
        options: ITEM_DISCIPLINES.map(d => ({ value: d.value, label: T(d.ar, d.en) }))
      }),
      Form.combo({
        name: 'who', label: T('المُكلَّف','Assignee'), required: true, value: '',
        options: itemWhoOptions(),
        placeholder: T('ابحث باسم','Search a name')
      }),
      Form.date({ name: 'due', label: T('الاستحقاق','Due'), required: true, value: '' }),
      variantField
    ],
    validate(values) {
      const errs = {};
      if (!String(values.who || '').trim()) errs.who = T('اختر مكلَّفًا','Choose an assignee');
      return errs;
    },
    submitLabel: T('أضف المهمة','Add the task'),
    onSubmit(values) {
      const d = ITEM_DISCIPLINES.find(x => x.value === values.discipline) || ITEM_DISCIPLINES[0];
      const title = S(
        `${L(item.title)} — ${d.ar}`,
        `${L(item.title)} — ${d.en}`
      );
      Store.create('tasks', {
        itemId: item.id,
        variantId: values.variantId || '',
        client: item.client,
        title,
        discipline: values.discipline,
        who: values.who,
        due: values.due,
        status: 'todo',
        late: false
      });
      render();
      setTimeout(() => toast(T('أُضيفت المهمة.','Task added.')), 240);
    }
  });
};

ACTIONS['item-task-deliver'] = el => {
  const t = Store.list('tasks').find(x => x.id === el.dataset.arg);
  if (!t) return;
  Store.update('tasks', t.id, { status: 'delivered', blockedReason: '' });
  render();
  toast(T('سُلّمت المهمة.','Task delivered.'));
};

ACTIONS['item-task-accept'] = el => {
  if (['team_lead', 'account_manager'].indexOf(STATE.role) === -1) return;
  const t = Store.list('tasks').find(x => x.id === el.dataset.arg);
  if (!t || t.status !== 'delivered') return;
  Store.update('tasks', t.id, { status: 'accepted' });
  render();
  toast(T('قُبلت المهمة.','Task accepted.'));
};

ACTIONS['item-task-block'] = el => {
  const t = Store.list('tasks').find(x => x.id === el.dataset.arg);
  if (!t) return;
  Form.confirm({
    title: T('احجب المهمة','Block the task'),
    body: L(t.title),
    confirmLabel: T('احجب','Block'),
    danger: true,
    reason: {
      label: T('السبب','Reason'), min: 1,
      placeholder: T('ما الذي يمنع التسليم؟','What stops delivery?')
    },
    onConfirm(reason) {
      Store.update('tasks', t.id, { status: 'blocked', blockedReason: String(reason || '').trim() });
      render();
      setTimeout(() => toast(T('أُوقفت المهمة بسبب مسجَّل.','Task blocked, with a reason on record.')), 240);
    }
  });
};

/* ---------------- item · asset sheet + review ---------------- */
ACTIONS['item-asset-new'] = el => {
  const item = ITEMS.find(i => i.id === el.dataset.arg);
  if (!item) return;
  Form.sheet({
    title: T('ارفع نسخة','Upload a version'),
    sub: L(item.title),
    note: T('بيانات الملف فقط. لا يُرفع شيء ولا يُصنع رابط في النموذج.','File metadata only. Nothing uploads and no URL is invented in the prototype.'),
    fields: [
      Form.drop({
        name: 'file', label: T('الملف','File'),
        accept: 'video/*,image/*', hint: T('الفيديو أو الصورة','The video or the image')
      }),
      Form.seg({
        name: 'kind', label: T('النوع','Kind'), required: true, value: 'raw',
        options: [
          { value: 'raw', label: T('خام','Raw') },
          { value: 'final', label: T('نهائي','Final') }
        ]
      }),
      Form.toggle({
        name: 'consent', label: T('موافقة الظهور','Consent to appear'), value: false
      })
    ],
    validate(values) {
      const errs = {};
      if (!values.file || !values.file.name) errs.file = T('اختر ملفًا','Choose a file');
      return errs;
    },
    submitLabel: T('سجّل النسخة','Record the version'),
    onSubmit(values) {
      const file = values.file;
      const asset = Store.create('assets', {
        itemId: item.id,
        clientId: item.client,
        fileName: file.name,
        size: file.size || 0,
        mime: file.type || '',
        kind: values.kind,
        consent: !!values.consent
      });
      const versionNo = Store.list('assetVersions')
        .filter(x => x.itemId === item.id)
        .reduce((n, x) => Math.max(n, Number(x.versionNo) || 0), 0) + 1;
      Store.create('assetVersions', {
        itemId: item.id,
        assetId: asset.id,
        clientId: item.client,
        versionNo,
        fileName: file.name,
        kind: values.kind,
        consent: !!values.consent,
        reviewStatus: 'pending',
        decision: ''
      });
      render();
      setTimeout(() => toast(T('سُجّلت النسخة بانتظار المراجعة.','Version recorded, pending review.')), 240);
    }
  });
};

ACTIONS['item-asset-decide'] = el => {
  const av = Store.list('assetVersions').find(x => x.id === el.dataset.arg);
  const decision = el.dataset.val;
  if (!av || ['approved', 'changes'].indexOf(decision) === -1) return;
  if (ROLE[STATE.role].door === 'client') return;
  Store.update('assetVersions', av.id, {
    reviewStatus: decision,
    decision,
    decisionBy: currentActor(),
    decisionAt: new Date().toISOString()
  });
  render();
  toast(decision === 'approved'
    ? T('اعتُمدت النسخة.','Version approved.')
    : T('طُلب تعديل على النسخة.','Changes requested on the version.'));
};

/* ---------------- item · approval chain ---------------- */
ACTIONS['item-internal-approve'] = el => {
  const item = ITEMS.find(i => i.id === el.dataset.arg);
  if (!item) return;
  const role = ROLE[STATE.role];
  if (role.door === 'client' || !role.caps.has('approval.internal')) return;
  if (['approved', 'scheduled', 'published'].indexOf(item.status) > -1) return;
  const round = itemRoundOf(item);
  Store.create('approvals', {
    subjectType: 'content_item',
    subjectId: item.id,
    subjectVersion: item.version,
    stage: 'internal_lead',
    decision: 'approved',
    roundNo: round,
    note: '',
    actor: currentActor(),
    decidedAt: new Date().toISOString()
  });
  Store.update('items', item.id, { status: 'client_review', roundNo: round });
  itemSyncVariants(item.id, 'client_review');
  render();
  toast(T('اعتُمد داخليًا — صار عند العميل.','Internally approved — now with the client.'));
};

ACTIONS['item-client-approve'] = el => {
  const item = ITEMS.find(i => i.id === el.dataset.arg);
  if (!item) return;
  const role = ROLE[STATE.role];
  if (role.door !== 'client' || !role.caps.has('approval.client')) return;
  if (item.status !== 'client_review') return;
  const round = itemRoundOf(item);
  Store.create('approvals', {
    subjectType: 'content_item',
    subjectId: item.id,
    subjectVersion: item.version,
    stage: 'client',
    decision: 'approved',
    roundNo: round,
    note: '',
    actor: currentActor(),
    decidedAt: new Date().toISOString()
  });
  Store.update('items', item.id, { status: 'approved' });
  itemSyncVariants(item.id, 'approved', true);
  render();
  toast(T('اعتُمدت النسخة.','The version is approved.'));
};

ACTIONS['item-client-changes'] = el => {
  const item = ITEMS.find(i => i.id === el.dataset.arg);
  if (!item) return;
  const role = ROLE[STATE.role];
  if (role.door !== 'client' || !role.caps.has('approval.client')) return;
  if (item.status !== 'client_review') return;
  Form.confirm({
    title: T('اطلب تعديلًا','Ask for a change'),
    sub: `${L(item.title)} · ${T('نسخة','v')} ${item.version}`,
    body: T('سبب التعديل إلزامي، ويعيد العنصر إلى المسودة بجولة جديدة.','A reason is required; the item returns to draft for a new round.'),
    confirmLabel: T('أرسل الطلب','Send the request'),
    danger: true,
    reason: {
      label: T('السبب','Reason'), min: 10,
      placeholder: T('ما الذي يجب تغييره؟','What must change?')
    },
    onConfirm(reason) {
      const note = String(reason || '').trim();
      if (note.length < 10) return;
      const round = itemRoundOf(item);
      Store.create('approvals', {
        subjectType: 'content_item',
        subjectId: item.id,
        subjectVersion: item.version,
        stage: 'client',
        decision: 'changes',
        roundNo: round,
        note,
        actor: currentActor(),
        decidedAt: new Date().toISOString()
      });
      Store.update('items', item.id, { status: 'changes', roundNo: round + 1 });
      itemSyncVariants(item.id, 'changes');
      render();
      setTimeout(() => toast(T('أُعيد العنصر لجولة جديدة.','The item is back for a new round.')), 240);
    }
  });
};

/* ---------------- account ---------------- */
VIEWS.account = function () {
  const r = ROLE[STATE.role];
  const perms = [...r.caps];
  return {
    html: `${pageHead({ title: T('الحساب','Account'), lead: L(r.sees) })}
    <div class="split split--even">
      <div class="stack-5">
        <div class="panel panel--sand">
          <div class="stack-3">
            <span class="panel__k">${T('الدور الحالي','Current role')}</span>
            <div class="title">${esc(L(r))}</div>
            <p class="small muted">${esc(L(r.scope))}</p>
            <p class="small">${T('لا يرى: ','Never sees: ')}${esc(L(r.blocked))}</p>
            <button class="btn btn--sm" data-act="doors" style="width:fit-content">${T('بدّل الدور','Switch role')}</button>
          </div>
        </div>
        <div>
          <h2 class="title" style="margin-block-end:8px">${T('الصلاحيات الممنوحة','Granted capabilities')}</h2>
          <div class="row row-wrap" style="gap:6px">${perms.map(p => `<span class="pill">${p}</span>`).join('')}</div>
        </div>
      </div>
      <div class="stack-4">
        <div class="kv">
          <div class="kv__row"><span class="kv__k">${T('اللغة','Language')}</span><span class="kv__v"><button class="chip" data-act="lang">${T('English','العربية')}</button></span></div>
          <div class="kv__row"><span class="kv__k">${T('الجلسة','Session')}</span><span class="kv__v">${T('متصفح واحد','one browser')}</span></div>
          <div class="kv__row"><span class="kv__k">${T('آخر دخول','Last sign-in')}</span><span class="kv__v">${T('اليوم 08:12','today 08:12')}</span></div>
        </div>
        <button class="btn btn--ghost" data-act="logout" style="width:fit-content">${T('اخرج','Sign out')}</button>
        <p class="micro">${T('تغيير الدور أثناء الجلسة يطلب إعادة الدخول في النظام الحقيقي.','A mid-session role change asks for re-entry in the real system.')}</p>
      </div>
    </div>`,
    next: { label: T('ابدأ من المحفظة','Start from the portfolio'), to: '/portfolio' }
  };
};

/* ---------------- invitation (standalone) ---------------- */
function renderInvite(route) {
  const app = document.getElementById('main');
  const token = String(route.token || '');
  const inv = Store.list('invitations').find(i => i && String(i.token) === token) || null;
  const clientName = inv && CLIENTS[inv.clientId] ? L(CLIENTS[inv.clientId].name) : '';
  const brand = `<div class="invite__brand" style="--i:0">${mozWord(20)}<span class="micro" style="color:rgba(241,240,236,.5)">OS</span></div>`;
  const back = `<div style="--i:2"><a class="btn btn--light" href="#/login">${T('عد إلى الدخول','Back to sign-in')}</a></div>`;

  const closed = (heading, reason) => `<div class="invite">
    <div class="invite__card stagger">
      ${brand}
      <div class="stack-3" style="--i:1">
        <span class="stage__k">${T('دعوة','Invitation')}</span>
        <h1 class="invite__t">${esc(heading)}</h1>
        <p class="small" style="color:rgba(241,240,236,.62)">${esc(reason)}</p>
      </div>
      ${back}
    </div>
  </div>`;

  /* unknown, revoked — the link never reaches a name field */
  if (!inv || inv.status === 'revoked') {
    app.innerHTML = closed(
      T('الرابط غير معروف أو أُبطل','This link is unknown or was revoked'),
      T('كل دعوة تعمل مرة واحدة، وسبعة أيام فقط. اطلب رابطًا جديدًا من مدير الحساب.',
        'An invitation works once, for seven days. Ask the account manager for a fresh link.')
    );
    if (window.Mark3D) Mark3D.dispose();
    return;
  }

  const expired = inv.status === 'expired' ||
    (inv.status === 'pending' && !!inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now());

  /* accepted, expired — the reason, the client if the record still names it */
  if (inv.status === 'accepted' || expired) {
    const used = inv.status === 'accepted';
    app.innerHTML = closed(
      used ? T('هذه الدعوة مستخدمة','This invitation was already used')
        : T('انتهت صلاحية الدعوة','This invitation has expired'),
      used
        ? T(`الرابط يعمل مرة واحدة.${clientName ? ' أُكملت الدعوة إلى ' + clientName + '.' : ''}`,
            `One link, one use.${clientName ? ' It was already accepted for ' + clientName + '.' : ''}`)
        : T(`الرابط صالح سبعة أيام فقط${clientName ? ' — الدعوة إلى ' + clientName : ''}. اطلب رابطًا جديدًا.`,
            `The link lives seven days only${clientName ? ' — the invitation to ' + clientName : ''}. Ask for a new one.`)
    );
    if (window.Mark3D) Mark3D.dispose();
    return;
  }

  /* pending — the real invitation, one name field, one primary action */
  const role = roleName(inv.roleKey);
  const expiry = String(inv.expiresAt || '').slice(0, 10);
  app.innerHTML = `<div class="invite">
    <div class="invite__card stagger">
      ${brand}
      <div class="stack-3" style="--i:1">
        <span class="stage__k">${T('دعوة','Invitation')}</span>
        <h1 class="invite__t">${esc(clientName ? T(`انضم إلى ${clientName}.`, `Join ${clientName}.`) : T('انضم إلى المساحة.','Join the workspace.'))}</h1>
        <p class="small" style="color:rgba(241,240,236,.62)">${esc(T(`دعاك ${inv.invitedBy} بصفة ${role}.`, `${inv.invitedBy} invited you as ${role}.`))}</p>
        <div class="kv" style="--ink-soft:rgba(241,240,236,.62)">
          <div class="kv__row" style="border-color:rgba(241,240,236,.14)"><span class="kv__k" style="color:rgba(241,240,236,.62)">${T('العميل','Client')}</span><span class="kv__v">${esc(clientName || '—')}</span></div>
          <div class="kv__row" style="border-color:rgba(241,240,236,.14)"><span class="kv__k" style="color:rgba(241,240,236,.62)">${T('الداعي','Invited by')}</span><span class="kv__v">${esc(inv.invitedBy || '—')}</span></div>
          <div class="kv__row" style="border-color:rgba(241,240,236,.14)"><span class="kv__k" style="color:rgba(241,240,236,.62)">${T('الدور','Role')}</span><span class="kv__v">${esc(role)}</span></div>
          <div class="kv__row" style="border-color:rgba(241,240,236,.14)"><span class="kv__k" style="color:rgba(241,240,236,.62)">${T('تنتهي','Expires')}</span><span class="kv__v num">${esc(expiry ? dateShort(expiry) : '—')}</span></div>
        </div>
      </div>
      <form class="stack-3" id="inviteForm" novalidate style="--i:2">
        <label class="field">
          <span class="field__label" style="color:rgba(241,240,236,.72)">${T('اسمك','Your name')}</span>
          <input class="input input--dark input--filled" id="invite-name" name="name" type="text"
            autocomplete="name" required aria-required="true" autofocus maxlength="80" dir="auto"
            placeholder="${T('الاسم الكامل','Full name')}" style="text-align:start" />
        </label>
        <p class="small" id="inviteErr" role="alert" hidden style="color:#F2A594"></p>
        <button class="btn btn--light" type="submit">${T('اقبل الدعوة','Accept the invitation')}</button>
        <span class="micro" style="color:rgba(241,240,236,.45)">${T('الرابط صالح 7 أيام ويُستخدم مرة واحدة.','Valid 7 days, single use.')}</span>
      </form>
    </div>
  </div>`;

  const form = document.getElementById('inviteForm');
  const input = document.getElementById('invite-name');
  const errSlot = document.getElementById('inviteErr');

  function fail(message) {
    errSlot.hidden = false;
    errSlot.textContent = message;
    input.setAttribute('aria-invalid', 'true');
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    errSlot.hidden = true;
    errSlot.textContent = '';
    input.removeAttribute('aria-invalid');
    const name = input.value.trim();
    if (name.length < 2) {
      fail(T('اكتب اسمك كاملًا — حرفان على الأقل.','Write your full name — two characters at least.'));
      input.focus({ preventScroll: true });
      return;
    }
    const res = acceptInvitation(inv, name);
    if (res && res.error) {
      fail(res.error === 'expired' ? T('انتهت صلاحية هذه الدعوة.','This invitation has expired.')
        : res.error === 'used' ? T('استُخدمت هذه الدعوة من قبل.','This invitation was already used.')
        : res.error === 'name' ? T('الاسم قصير جدًا.','That name is too short.')
        : T('الرابط غير معروف أو أُبطل.','This link is unknown or was revoked.'));
      return;
    }
    audit('accept', 'invitation', `${inv.email} · ${inv.roleKey}`);
    go(ROLE[STATE.role] ? ROLE[STATE.role].first : '/dashboard');
    setTimeout(() => toast(T(`انضممت${clientName ? ' إلى ' + clientName : ''}.`, `You are in${clientName ? ' — ' + clientName : ''}.`)), 260);
  });

  requestAnimationFrame(() => input.focus({ preventScroll: true }));
  if (window.Mark3D) Mark3D.dispose();
}
