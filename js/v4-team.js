/* ============================================================
   MOZ OS v4 — team
   One screen, two tabs, three faces: the agency roster, the
   client accounts, and one client's own people. Scope decides
   which face you get; nothing here crosses that line.
   ============================================================ */

(function () {
  'use strict';

  /* ---------- selectors ---------- */
  const isActive = m => !!m && m.status === 'active';

  function clientMembers(clientId) {
    return Store.list('memberships')
      .filter(m => m && m.clientId === clientId && m.status !== 'removed')
      .sort((a, b) => (isActive(a) ? 0 : 1) - (isActive(b) ? 0 : 1));
  }

  function pendingInvites(clientId) {
    return Store.list('invitations')
      .filter(i => i && i.status === 'pending' && String(i.clientId || '') === String(clientId || ''))
      .sort((a, b) => String(a.expiresAt || '').localeCompare(String(b.expiresAt || '')));
  }

  function allPending() {
    return Store.list('invitations')
      .filter(i => i && i.status === 'pending')
      .sort((a, b) => String(a.expiresAt || '').localeCompare(String(b.expiresAt || '')));
  }

  function inviteExpired(inv) {
    return !!inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now();
  }

  function expiryOf(inv) {
    const iso = String(inv.expiresAt || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? dateShort(iso) : '—';
  }

  /* Arabic initials drop the article on the second word: سارة العتيبي ← سع */
  function teamInitials(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    const letters = words.slice(0, 2).map((w, i) => {
      const bare = i > 0 && w.length > 2 && w.slice(0, 2) === 'ال' ? w.slice(2) : w;
      return bare.charAt(0);
    }).join('');
    return letters || '?';
  }

  /* ---------- small renderers ---------- */
  function plural(n, arOne, arMany, enOne, enMany) {
    return n === 1 ? T(arOne, enOne) : T(arMany, enMany);
  }
  const peopleWord = n => plural(n, 'عضو', 'أعضاء', 'person', 'people');
  const accountWord = n => plural(n, 'حساب', 'حسابات', 'account', 'accounts');
  const clientAccountWord = n => plural(n, 'حساب عميل', 'حسابات عملاء', 'client account', 'client accounts');
  const inviteWord = n => plural(n, 'دعوة', 'دعوات', 'invitation', 'invitations');
  const recordWord = n => plural(n, 'سجل', 'سجلات', 'record', 'records');
  const linkWord = n => plural(n, 'دعوة', 'دعوات', 'link', 'links');
  const activeWord = n => T(n === 1 ? 'عضو نشط' : 'أعضاء نشطون', n === 1 ? 'active member' : 'active members');

  function backIcon() {
    const d = I18N.dir === 'rtl' ? 'M20 12H4M14 6l6 6-6 6' : 'M4 12h16M10 6l-6 6 6 6';
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  }

  function tabsHTML(tab, extra) {
    const b = (k, label) => `<button type="button" class="seg__b" data-act="team-tab" data-arg="${k}" aria-pressed="${tab === k ? 'true' : 'false'}" style="height:44px">${esc(label)}</button>`;
    return `<div class="v4-toolbar">
      <div class="seg" role="group" aria-label="${esc(T('تبويبات الفريق','Team tabs'))}">
        ${b('people', T('الفريق','Team'))}
        ${b('settings', T('الإعدادات','Settings'))}
      </div>
      ${extra || ''}
    </div>`;
  }

  function backChip() {
    return `<button type="button" class="chip" data-go="/team?tab=people" style="min-height:44px">${backIcon()}<span>${esc(T('إلى الفريق','To the team'))}</span></button>`;
  }

  function sectionHead(id, label, count) {
    return `<div class="v4-team-head">
      <h2 id="${id}">${esc(label)}</h2>
      <span class="v4-count">${esc(count)}</span>
    </div>`;
  }

  function personRow(p) {
    return `<div class="v4-person">
      <span class="v4-person__av" aria-hidden="true">${esc(p.initials || teamInitials(L(p.name)))}</span>
      <span class="v4-person__m">
        <b>${esc(L(p.name))}</b>
        <span>${esc(roleName(p.role))} · <span dir="ltr">${esc(p.email)}</span></span>
      </span>
      <span class="v4-person__s">${statusPill(p.state || 'active')}</span>
    </div>`;
  }

  function memberRow(m) {
    return `<button type="button" class="v4-person" data-act="member-open" data-arg="${esc(m.id)}">
      <span class="v4-person__av" aria-hidden="true">${esc(teamInitials(L(m.name)))}</span>
      <span class="v4-person__m">
        <b>${esc(L(m.name))}</b>
        <span>${esc(roleName(m.roleKey))} · <span dir="ltr">${esc(m.email)}</span></span>
      </span>
      <span class="v4-person__s">${statusPill(m.status || 'active')}</span>
    </button>`;
  }

  function clientCell(inv) {
    if (!inv.clientId) return `<span>${esc(T('الوكالة','Agency'))}</span>`;
    return V4.clientTag(inv.clientId) || `<span>${esc(V4.clientName(inv.clientId))}</span>`;
  }

  function inviteRow(inv, withClient) {
    return `<div class="r">
      <span class="r__main">
        <span class="r__title" style="font-size:.95rem;overflow-wrap:anywhere"><span dir="ltr">${esc(inv.email)}</span></span>
        <span class="r__meta">
          <span>${esc(roleName(inv.roleKey))}</span>
          ${withClient ? clientCell(inv) : ''}
          <span>${T('تنتهي','Expires')} <span class="num">${esc(expiryOf(inv))}</span></span>
          ${inviteExpired(inv) ? statusPill('expired') : ''}
        </span>
      </span>
      <span class="r__side" style="flex-wrap:wrap;justify-content:flex-end">
        <button type="button" class="btn btn--sm btn--ghost" data-act="invite-link" data-arg="${esc(inv.id)}">${T('افتح الرابط','Open the link')}</button>
        <button type="button" class="btn btn--sm btn--plain" data-act="invite-revoke" data-arg="${esc(inv.id)}">${T('أبطل','Revoke')}</button>
      </span>
    </div>`;
  }

  function accountRow(c) {
    const members = clientMembers(c.id);
    const active = members.filter(isActive).length;
    const pending = pendingInvites(c.id).length;
    return `<div class="v4-crow">
      <span class="v4-crow__t" aria-hidden="true">${esc(c.tag || teamInitials(L(c.name)))}</span>
      <span class="v4-crow__m">
        <b>${esc(L(c.name))}</b>
        <span>${esc(L(c.sector))} · ${num(active)} ${T('نشط','active')}${pending ? ` · ${num(pending)} ${T('دعوة معلّقة','pending')}` : ''}</span>
      </span>
      <span class="v4-crow__s">
        <button type="button" class="btn btn--sm btn--ghost" data-act="team-invite" data-arg="${esc(c.id)}">${T('ادعُ','Invite')}</button>
        <button type="button" class="btn btn--sm" data-act="team-scope" data-arg="${esc(c.id)}">${T('الفريق','Team')}</button>
      </span>
    </div>`;
  }

  function emptyBlock(title, body, action) {
    return `<div class="v4-empty">
      <b>${esc(title)}</b><span>${esc(body)}</span>
      ${action ? `<button type="button" class="btn btn--sm" data-act="${action.act}"${action.arg ? ` data-arg="${esc(action.arg)}"` : ''} style="margin-block-start:12px;align-self:flex-start">${esc(action.label)}</button>` : ''}
    </div>`;
  }

  /* ---------- next ---------- */
  function nextFor(pending, tab, mode, clientId) {
    if (pending.length) {
      return { label: T('افتح رابط الدعوة المعلّقة','Open the pending invitation'), act: 'invite-link', arg: pending[0].id };
    }
    if (tab === 'people') {
      if (mode === 'agency') return { label: T('ادعُ عضوًا إلى الوكالة','Invite someone to the agency'), act: 'agency-invite' };
      if (mode === 'client' && clientId) return { label: T('ادعُ عضوًا إلى هذا الحساب','Invite someone to this account'), act: 'team-invite', arg: clientId };
    }
    return { label: T('راجع الخطة','Review the plan'), to: '/plan' };
  }

  /* ---------- invite created under an overlay: redraw once it clears ---------- */
  let overlayWatch = null;
  let scopeMoved = false;

  function inviteSignature() {
    const inv = Store.list('invitations').filter(i => i.status === 'pending').map(i => i.id).sort().join(',');
    const mb = Store.list('memberships').map(m => m.id).sort().join(',');
    return inv + '|' + mb;
  }

  function watchInvites() {
    const target = document.getElementById('overlayRoot');
    if (!target || typeof MutationObserver !== 'function') return;
    if (overlayWatch) { overlayWatch.disconnect(); overlayWatch = null; }
    const start = inviteSignature();
    let sawSheet = !!target.querySelector('.sheet');
    overlayWatch = new MutationObserver(() => {
      if (!STATE.route || STATE.route.name !== 'team') {
        overlayWatch.disconnect();
        overlayWatch = null;
        return;
      }
      if (target.querySelector('.sheet')) { sawSheet = true; return; }
      if (!sawSheet) return;
      const changed = inviteSignature() !== start;
      if (!changed && !scopeMoved) return;
      scopeMoved = false;
      overlayWatch.disconnect();
      overlayWatch = null;
      render();
    });
    overlayWatch.observe(target, { childList: true, subtree: true });
  }

  /* ---------- settings, client side only ---------- */
  function clientSettingsHTML(c, tab) {
    const active = clientMembers(c.id).filter(isActive).length;
    const row = (label, sub, control) => `<div class="set-row"><span class="set-row__t"><b>${esc(label)}</b><span>${esc(sub)}</span></span>${control}</div>`;
    return `${tabsHTML(tab)}
      ${pageHead({
        title: T('الإعدادات','Settings'),
        lead: T('اللغة والحركة وحسابك. ما يخصّ الوكالة يبقى عندها.','Language, motion, your account. What belongs to the agency stays with it.'),
        aside: v4Aside('', num(active), activeWord(active))
      })}
      <div class="grid grid--2 stagger">
        <div>
          ${row(T('اللغة','Language'), T('العربية أو الإنجليزية، فورًا','Arabic or English, at once'),
            `<button type="button" class="chip chip--solid" data-act="lang" style="min-height:44px">${T('English','العربية')}</button>`)}
          <button type="button" class="set-row" role="switch" aria-checked="${STATE.quiet ? 'true' : 'false'}" data-act="toggle-quiet" style="width:100%;text-align:start">
            <span class="set-row__t"><b>${T('الحركة','Motion')}</b><span>${T('تقليل الحركة إن طلب نظامك ذلك','Reduced when your system asks')}</span></span>
            <span class="switch" aria-hidden="true" aria-checked="${STATE.quiet ? 'true' : 'false'}"></span>
          </button>
        </div>
        <div class="panel panel--sand">
          <div class="stack-3">
            <span class="panel__k">${T('الحساب','Account')}</span>
            <div class="title">${esc(L(ROLE[STATE.role]))}</div>
            <p class="small muted">${esc(L(ROLE[STATE.role].sees))}</p>
            <p class="small muted">${T('النطاق: ','Scope: ')}${esc(L(c.name))}</p>
            <p class="small muted">${T('لا يرى: ','Never sees: ')}${esc(L(ROLE[STATE.role].blocked))}</p>
          </div>
        </div>
      </div>
      <p class="small muted" style="margin-block-start:24px">${T('العملة والمنطقة الزمنية وفريق الوكالة تُدار من الوكالة، وتُطلب من مدير حسابك. لا تُعدّل هنا.','Currency, timezone and the agency team are run by the agency. Ask your account manager; they are not edited here.')}</p>`;
  }

  /* ---------- client door: their own people ---------- */
  function clientTeamView(tab) {
    const c = V4.activeClient();
    if (!c) {
      return {
        html: `${pageHead({ title: T('لا مساحة بعد','No workspace yet'), lead: T('لا عميل في هذه المساحة. ابدأ من اليوم.','There is no client in this space. Start from today.') })}
          <div class="v4-empty"><b>${T('لا بيانات لعرضها.','Nothing to show yet.')}</b><span>${T('أول عميل يفتح الفريق والدعوات.','The first client opens the team and its invitations.')}</span></div>`,
        next: { label: T('عد إلى اليوم','Back to today'), to: '/today' }
      };
    }
    if (tab === 'settings') {
      return { html: clientSettingsHTML(c, tab), next: nextFor(pendingInvites(c.id), 'settings', 'client', c.id) };
    }
    if (STATE.clientId !== c.id) { STATE.clientId = c.id; v4SaveUI(); }
    const base = VIEWS.users();
    return { html: tabsHTML('people') + base.html, next: base.next, mount: watchInvites };
  }

  /* ---------- agency, all clients ---------- */
  function agencyAllView(tab) {
    const clients = V4.scopeClients();
    const people = Store.list('people');
    const activePeople = people.filter(p => (p.state || 'active') === 'active');
    const pending = allPending();

    if (tab === 'settings') {
      const base = VIEWS.settings();
      return { html: tabsHTML('settings', backChip()) + base.html, next: base.next, mount: base.mount };
    }

    const head = pageHead({
      title: T('الفريق','Team'),
      lead: T(
        `${num(activePeople.length)} ${peopleWord(activePeople.length)} في الوكالة، و${num(clients.length)} ${clientAccountWord(clients.length)}. لكل عضو دور واحد، ولكل دعوة سبعة أيام.`,
        `${num(activePeople.length)} ${peopleWord(activePeople.length)} at the agency, ${num(clients.length)} ${clientAccountWord(clients.length)}. One role each, seven days per invitation.`
      ),
      aside: v4Aside(
        `<button type="button" class="btn btn--sm" data-act="agency-invite">${icon('plus')} ${T('دعوة عضو','Invite a member')}</button>`,
        num(activePeople.length),
        activeWord(activePeople.length)
      ),
      meta: `<span>${num(clients.length)} ${clientAccountWord(clients.length)}</span>
        <span class="topbar__sep"></span>
        <span>${pending.length ? `${num(pending.length)} ${inviteWord(pending.length)} ${T('تنتظر القبول','waiting')}` : T('لا دعوات معلّقة','no pending invitations')}</span>`
    });

    const team = `<section aria-labelledby="team-agency">
      ${sectionHead('team-agency', T('فريق الوكالة','Agency team'), `${num(people.length)} ${peopleWord(people.length)}`)}
      ${people.length
        ? `<div class="rows">${people.map(personRow).join('')}</div>`
        : emptyBlock(T('لا أحد في الوكالة بعد.','No one at the agency yet.'), T('ادعُ أول عضو؛ الدور يحدّد ما يراه من أول يوم.','Invite the first person; their role decides what they see from day one.'), { act: 'agency-invite', label: T('دعوة عضو','Invite a member') })}
    </section>`;

    const accounts = `<section aria-labelledby="team-accounts">
      ${sectionHead('team-accounts', T('حسابات العملاء','Client accounts'), `${num(clients.length)} ${accountWord(clients.length)}`)}
      ${clients.length
        ? `<div class="rows">${clients.map(accountRow).join('')}</div>`
        : emptyBlock(T('لا حسابات عملاء.','No client accounts.'), T('العميل الأول يفتح فريقه ودعواته من هنا.','The first client opens its team and invitations from here.'))}
    </section>`;

    const invites = `<section aria-labelledby="team-invites">
      ${sectionHead('team-invites', T('دعوات تنتظر القبول','Invitations waiting'), `${num(pending.length)} ${linkWord(pending.length)}`)}
      ${pending.length
        ? `<div class="rows">${pending.map(inv => inviteRow(inv, true)).join('')}</div>`
        : emptyBlock(T('لا دعوات معلّقة.','No pending invitations.'), T('كل رابط أُنشئ إما قُبل أو انتهى. ادعُ عضوًا ليبدأ رابط جديد سبعة أيام.','Every link was accepted or lapsed. Invite someone to start a fresh seven-day link.'))}
    </section>`;

    return {
      html: `${tabsHTML('people')}${head}${team}${accounts}${invites}
        <p class="small muted" style="margin-block-start:24px">${T('الدور يحدّد ما يظهر داخل الشاشة، والنطاق يحدّد أي حساب. تغيير النطاق لا يغيّر دورك.','The role decides what appears inside the screen; the scope decides which account. Changing scope never changes your role.')}</p>`,
      next: nextFor(pending, 'people', 'agency'),
      mount: watchInvites
    };
  }

  /* ---------- agency, one client ---------- */
  function agencyClientView(tab) {
    const c = V4.activeClient();
    if (!c) return agencyAllView(tab);
    const members = clientMembers(c.id);
    const active = members.filter(isActive).length;
    const pending = pendingInvites(c.id);

    if (tab === 'settings') {
      const base = VIEWS.settings();
      return { html: tabsHTML('settings', backChip()) + base.html, next: base.next, mount: base.mount };
    }

    const head = pageHead({
      title: T('الفريق','Team'),
      lead: T(
        `${L(c.name)} · ${L(c.sector)}. ${num(active)} من الفريق على هذا الحساب${pending.length ? `، و${num(pending.length)} ${inviteWord(pending.length)} لم تُفتح` : ''}.`,
        `${L(c.name)} · ${L(c.sector)}. ${num(active)} on this account${pending.length ? `, ${num(pending.length)} ${inviteWord(pending.length)} not opened` : ''}.`
      ),
      aside: v4Aside(
        `<button type="button" class="btn btn--sm" data-act="team-invite" data-arg="${esc(c.id)}">${icon('plus')} ${T('دعوة عضو','Invite a member')}</button>`,
        num(active),
        activeWord(active)
      ),
      meta: `<span>${num(members.length)} ${recordWord(members.length)} ${T('على الحساب','on the account')}</span>
        <span class="topbar__sep"></span>
        <span>${pending.length ? `${num(pending.length)} ${inviteWord(pending.length)} ${T('تنتظر القبول','waiting')}` : T('لا دعوات معلّقة','no pending invitations')}</span>`
    });

    const roster = `<section aria-labelledby="team-members">
      ${sectionHead('team-members', T('أعضاء الحساب','On this account'), `${num(members.length)} ${recordWord(members.length)}`)}
      ${members.length
        ? `<div class="rows">${members.map(memberRow).join('')}</div>`
        : emptyBlock(T('لا أحد على هذا الحساب بعد.','No one on this account yet.'), T('ادعُ مدير الجهة أولًا؛ هو من يضيف بقية الفريق.','Invite the client admin first; they add the rest of the team.'), { act: 'team-invite', arg: c.id, label: T('ادعُ عضوًا','Invite someone') })}
    </section>`;

    const invites = `<section aria-labelledby="team-invites">
      ${sectionHead('team-invites', T('دعوات تنتظر القبول','Invitations waiting'), `${num(pending.length)} ${linkWord(pending.length)}`)}
      ${pending.length
        ? `<div class="rows">${pending.map(inv => inviteRow(inv, false)).join('')}</div>`
        : `<p class="small muted">${T('لا دعوات معلّقة لهذا الحساب.','No pending invitations for this account.')}</p>`}
    </section>`;

    return {
      html: `${tabsHTML('people')}${head}${roster}${invites}
        <p class="small muted" style="margin-block-start:24px">${T('العضو هنا يرى ما يخصّ جهته فقط: لا هامش، ولا ملاحظات داخلية، ولا إنتاج الوكالة.','A member here sees only what belongs to their account: no margin, no internal notes, no agency production.')}</p>`,
      next: nextFor(pending, 'people', 'client', c.id),
      mount: watchInvites
    };
  }

  /* ---------- the screen ---------- */
  VIEWS.team = function (route) {
    const tab = STATE.teamTab === 'settings' ? 'settings' : 'people';
    scopeMoved = false;
    if (!v4IsAgency(STATE.role)) return clientTeamView(tab);
    return STATE.scope === 'all' ? agencyAllView(tab) : agencyClientView(tab);
  };

  /* ---------- actions ---------- */
  Object.assign(ACTIONS, {
    'team-tab'(el) {
      const k = el && el.dataset && el.dataset.arg === 'settings' ? 'settings' : 'people';
      if (STATE.teamTab === k) return;
      STATE.teamTab = k;
      v4SaveUI();
      go('/team?tab=' + k);
    },
    'team-scope'(el) {
      const id = el && el.dataset && el.dataset.arg;
      if (!id) return;
      v4SetScope(id, { render: false });
      go('/team?tab=people');
    },
    'team-invite'(el) {
      const id = (el && el.dataset && el.dataset.arg) || STATE.scope;
      if (!id || id === 'all') return;
      const before = STATE.scope;
      v4SetScope(id, { render: false });
      scopeMoved = before !== STATE.scope;
      openInviteSheet({ clientId: id, roles: CLIENT_INVITE_ROLES });
    }
  });
})();
