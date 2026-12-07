/* ============================================================
   access — invitations, memberships, roles over the store
   One link, one grant, seven days. No email is sent.
   ============================================================ */

const ROLE_ORDER = ['owner','account_manager','team_lead','designer_editor','photographer','publisher','client_admin','client_staff','field_team'];
const CLIENT_INVITE_ROLES = ['client_admin','client_staff','field_team'];
const AGENCY_INVITE_ROLES = ['owner','account_manager','team_lead','designer_editor','photographer','publisher'];

function roleName(key) { return ROLE[key] ? L(ROLE[key]) : key; }
function roleInitial(key) {
  const r = ROLE[key];
  return r ? roleInit(r) : String(key || '?').slice(0, 2).toUpperCase();
}
function currentActor() {
  if (STATE && STATE.userName) return STATE.userName;
  const m = Store.list('memberships').find(x =>
    x.clientId === STATE.clientId && x.roleKey === STATE.role && x.status === 'active');
  if (m && m.name) return L(m.name);
  return STATE.role === 'owner' ? T('فريق MOZ', 'The MOZ team') : roleName(STATE.role);
}
function inviteLink(token) {
  return location.origin + location.pathname + '#/invite/' + token;
}
function inviteToken() {
  return Math.random().toString(16).slice(2, 8).padEnd(6, '0');
}
function pendingInvite(email, clientId) {
  const e = String(email || '').trim().toLowerCase();
  return Store.list('invitations').find(i =>
    i.status === 'pending' &&
    String(i.email || '').toLowerCase() === e &&
    String(i.clientId || '') === String(clientId || '')
  );
}
function createInvitation({ email, roleKey, clientId, workspace }) {
  const clean = String(email || '').trim();
  if (pendingInvite(clean, clientId)) {
    const err = new Error('duplicate'); err.errors = { email: T('دعوة قائمة لهذا البريد', 'An invitation is already pending for this email') };
    throw err;
  }
  return Store.create('invitations', {
    email: clean,
    roleKey,
    clientId: clientId || '',
    workspace: workspace || (clientId ? 'client' : 'agency'),
    scopeType: clientId ? 'client' : 'all',
    scopeIds: clientId ? [clientId] : [],
    token: inviteToken(),
    invitedBy: currentActor(),
    fullName: '',
    status: 'pending',
    expiresAt: new Date(Date.now() + 7 * 86400000).toISOString()
  });
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}
function fallbackCopy(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

function showInviteLink(inv) {
  if (!inv) return;
  const url = inviteLink(inv.token);
  openSheet({
    title: T('الدعوة جاهزة', 'The invitation is ready'),
    sub: T('أرسل الرابط. صالح سبعة أيام ولمرة واحدة.', 'Send the link. Valid seven days, once.'),
    body: `<div class="stack-5">
      <div class="kv">
        <div class="kv__row"><span class="kv__k">${T('البريد','Email')}</span><span class="kv__v" style="direction:ltr;unicode-bidi:isolate">${esc(inv.email)}</span></div>
        <div class="kv__row"><span class="kv__k">${T('الدور','Role')}</span><span class="kv__v">${esc(roleName(inv.roleKey))}</span></div>
      </div>
      <div class="panel panel--paper" style="padding:16px">
        <code dir="ltr" style="display:block;font-family:var(--font-num);font-size:12.5px;overflow-wrap:anywhere">${esc(url)}</code>
      </div>
      <p class="small muted">${T('لا يُرسل بريد في النموذج. انسخ الرابط وافتحه في تبويب آخر لتجربة القبول.', 'No email is sent in the prototype. Copy the link and open it in another tab to try acceptance.')}</p>
    </div>`,
    foot: `<button type="button" class="btn btn--ghost" data-close>${T('إغلاق','Close')}</button>
      <button type="button" class="btn" id="copyInvite">${T('انسخ الرابط','Copy the link')}</button>`,
    onMount(layer) {
      const b = layer.querySelector('#copyInvite');
      if (!b) return;
      b.addEventListener('click', async () => {
        const ok = await copyText(url);
        toast(ok ? T('نُسخ الرابط.','Link copied.') : T('انسخه يدويًا.','Copy it by hand.'));
      });
    }
  });
}

function openInviteSheet(opts) {
  opts = opts || {};
  const roles = opts.roles || CLIENT_INVITE_ROLES;
  const isClient = !!opts.clientId;
  const many = roles.length > 5;
  const roleField = many
    ? Form.combo({
        name: 'role', label: T('الدور','Role'),
        value: roles[0], searchable: false, required: true,
        options: roles.map(k => ({ value:k, label: roleName(k) }))
      })
    : Form.seg({
        name: 'role', label: T('الدور','Role'),
        value: roles[0], required: true,
        options: roles.map(k => ({ value:k, label: roleName(k) }))
      });

  Form.sheet({
    title: opts.title || (isClient ? T('دعوة إلى مساحة العميل','Invite to the client space') : T('دعوة إلى الوكالة','Invite to the agency')),
    sub: opts.sub || T('صلاحية واحدة، ورابط واحد، وسبعة أيام.','One grant, one link, seven days.'),
    fields: [
      Form.text({
        name: 'email', label: T('البريد','Email'), value: '',
        placeholder: 'name@company.com', required: true, dir: 'ltr', autofocus: true
      }),
      roleField
    ],
    submitLabel: T('أنشئ الرابط','Create the link'),
    onSubmit(values, { close }) {
      try {
        const inv = createInvitation({
          email: values.email, roleKey: values.role,
          clientId: opts.clientId || '', workspace: opts.workspace
        });
        close();
        showInviteLink(inv);
        if (typeof opts.onCreated === 'function') opts.onCreated(inv);
      } catch (err) {
        return err && err.errors ? err.errors : { email: T('تعذّر إنشاء الدعوة','Could not create the invitation') };
      }
    }
  });
}

function acceptInvitation(inv, fullName) {
  if (!inv) return { error: 'not_found' };
  if (inv.status !== 'pending') return { error: 'used' };
  if (inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now()) {
    Store.update('invitations', inv.id, { status: 'expired' });
    return { error: 'expired' };
  }
  const name = String(fullName || '').trim();
  if (name.length < 2) return { error: 'name' };

  const mb = Store.create('memberships', {
    clientId: inv.clientId || STATE.clientId,
    name: { ar: name, en: name },
    email: inv.email,
    roleKey: inv.roleKey,
    status: 'active',
    canApprove: inv.roleKey !== 'field_team',
    billingVisible: inv.roleKey === 'client_admin',
    financeVisible: false,
    since: DB.today.slice(0, 7)
  });
  Store.create('roleGrants', {
    membership: mb.id,
    roleKey: inv.roleKey,
    scopeType: inv.scopeType || 'client',
    scopeIds: (inv.scopeIds && inv.scopeIds.length) ? inv.scopeIds : (inv.clientId ? [inv.clientId] : [])
  });
  Store.update('invitations', inv.id, {
    status: 'accepted',
    acceptedAt: new Date().toISOString(),
    fullName: name
  });

  STATE.role = inv.roleKey;
  STATE.clientId = inv.clientId || STATE.clientId;
  return { membership: mb };
}
