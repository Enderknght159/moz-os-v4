/* ============================================================
   v4-auth — Paper Iris login
   The finished login-lab/05-paper-iris direction, wired to
   v4's real gate: STATE.role, v4EnterRole, audit, i18n and the
   #/login route. This module owns the login DOM and every
   listener that render creates; v4-core just delegates to it.
   ============================================================ */
(function () {
  'use strict';

  /* demo credentials, prefilled on every fresh mount */
  const DEMO = { email: 'noura@moz-agency.com', password: 'moz-demo-2026' };
  const DOORS = ['owner', 'account_manager', 'client_admin'];

  /* module-level draft: survives the language rebuild (and only that) */
  const draft = { email: DEMO.email, password: DEMO.password };

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* the v4 mark at the 05 angle: blackened steel, macro lens, and a little
     scale given back while the pointer turns it so nothing is cropped */
  const MARK_CFG = {
    x: -0.90, y: -0.14, z: -0.26,
    gain: 2.5,
    frame: 1.29,
    ox: 0.13,
    /* the turned geometry sits a touch low in its centred box; lift it so the
       ring's centre lands on the stage centre, not 50px under it */
    oy: 0.19,
    surface: 'metal',
    bevel: 0.07,
    bevelSegments: 4,
    bevelEnabled: true,
    crease: 40,
    turnShrink: 0.28,
    dof: { on: true, focus: 0.16, range: 0.5, strength: 0.7, maxBlur: 7 }
  };

  /* the live render: one object, replaced on every mount */
  let live = null;
  let lastMove = 0;

  function activeDoor(role) {
    if (DOORS.indexOf(role) > -1) return role;
    if (typeof v4IsAgency === 'function' && v4IsAgency(role)) return 'owner';
    return 'client_admin';
  }

  function roleCopy(key) {
    if (key === 'account_manager') {
      return { idx: 'ACCOUNT', label: T('مدير الحساب', 'Account lead') };
    }
    if (key === 'client_admin') {
      return { idx: 'CLIENT', label: T('مدير الجهة', 'Client lead') };
    }
    return { idx: 'OWNER', label: T('مالك الوكالة', 'Agency owner') };
  }

  function wordmark() {
    return `<div class="v4-auth__word" role="img" aria-label="MOZ OS">
      <svg viewBox="0 0 176 76" fill="currentColor" aria-hidden="true">
        <polygon points="${BRAND.M}"/><path d="${BRAND.O}" fill-rule="evenodd"/><polygon points="${BRAND.Z}"/>
      </svg>
      <span>OS</span>
    </div>`;
  }

  function roleButton(key, n, active) {
    const c = roleCopy(key);
    return `<button class="v4-auth__role" type="button" data-v4-demo-role="${key}" aria-pressed="${active ? 'true' : 'false'}">
      <span class="v4-auth__punch" aria-hidden="true"><span class="v4-auth__n num">${n}</span></span>
      <span class="v4-auth__roletext">
        <span class="v4-auth__idx num" dir="ltr">${c.idx}</span>
        <span class="v4-auth__rolelabel">${c.label}</span>
      </span>
    </button>`;
  }

  function shell(active) {
    const lede = T(
      '<b>MOZ</b> وكالة تشغّل حملات عملائها من مساحة واحدة: اليوم، المحتوى، الخطة، التقارير، والمال — <b>والنطاق بيدك.</b>',
      '<b>MOZ</b> runs client campaigns from one space: the day, the content, the plan, the reports, the money — <b>scope is yours.</b>'
    );
    return `<div class="v4-auth" id="v4auth">
      <div class="v4-auth__glows" aria-hidden="true">
        <span class="v4-auth__glow v4-auth__glow--violet"></span>
        <span class="v4-auth__glow v4-auth__glow--violet-b"></span>
        <span class="v4-auth__glow v4-auth__glow--sand"></span>
        <span class="v4-auth__glow v4-auth__glow--lime"></span>
      </div>
      <div class="v4-auth__wash" aria-hidden="true"></div>

      <div class="v4-auth__stage" aria-hidden="true">
        <div class="v4-auth__well">
          <div class="v4-auth__mark" id="v4AuthMark">
            <canvas id="markCanvas" aria-hidden="true"></canvas>
            <div class="auth__stagefallback" aria-hidden="true">${mozO(320)}</div>
          </div>
        </div>
      </div>

      <a class="v4-auth__skip" href="#email">${T('تخطَّ إلى النموذج', 'Skip to the form')}</a>

      <header class="v4-auth__folio">
        ${wordmark()}
        <div class="v4-auth__meta">
          <span class="v4-auth__tag"><b class="num">05</b><i>/</i>PAPER IRIS</span>
          <button class="v4-auth__lang" type="button" data-v4-lang aria-label="${T('English', 'العربية')}">
            <span>${T('EN', 'AR')}</span>
          </button>
        </div>
      </header>

      <div class="v4-auth__sheet">
        <div class="v4-auth__col">
          <p class="v4-auth__kicker">${T('مساحة الوكالة', 'Agency space')}</p>
          <h1 class="v4-auth__h1" id="v4AuthTitle">${T('ادخل.', 'Enter.')}</h1>
          <p class="v4-auth__lede">${lede}</p>

          <form class="v4-auth__form" id="loginForm" aria-labelledby="v4AuthTitle" novalidate>
            <div class="v4-auth__fields">
              <div class="v4-auth__field">
                <label class="v4-auth__label" for="email">${T('البريد', 'Email')}</label>
                <input id="email" name="email" type="email" inputmode="email" required
                       autocomplete="username" autocapitalize="off" spellcheck="false"
                       dir="ltr" aria-describedby="formHint" value="${esc(draft.email)}" />
              </div>
              <div class="v4-auth__field">
                <label class="v4-auth__label" for="password">${T('كلمة المرور', 'Password')}</label>
                <input id="password" name="password" type="password" required
                       autocomplete="current-password" spellcheck="false"
                       dir="ltr" aria-describedby="formHint" value="${esc(draft.password)}" />
              </div>
            </div>

            <div class="v4-auth__actions">
              <button class="v4-auth__go" id="v4AuthGo" type="submit" aria-label="${T('دخول', 'Sign in')}">
                ${specArrow(26)}
              </button>
              <div class="v4-auth__note" id="formHint">
                <span class="v4-auth__note-t">${T('دخول تجريبي', 'Demo sign-in')}</span>
                <span class="v4-auth__note-s">${T('بلا كلمة مرور حقيقية — بلا خادم.', 'No real password — no server.')}</span>
              </div>
            </div>

            <div class="v4-auth__roles" role="group" aria-label="${T('اختر دورًا تجريبيًا', 'Choose a demo role')}">
              ${roleButton('owner', '01', active === 'owner')}
              ${roleButton('account_manager', '02', active === 'account_manager')}
              ${roleButton('client_admin', '03', active === 'client_admin')}
            </div>
          </form>

          <p class="v4-auth__caption"><span>Unleashing potential.</span><span>Creating impact.</span></p>
        </div>
      </div>
    </div>`;
  }

  /* ---------- ambient light ---------- */
  function calm(root) {
    root = root || (live && live.root);
    if (!root) return;
    root.style.setProperty('--px', '0px');
    root.style.setProperty('--py', '0px');
    ['--g1x', '--g1y', '--g2x', '--g2y', '--g3x', '--g3y', '--g4x', '--g4y']
      .forEach(k => root.style.setProperty(k, '0px'));
  }

  function onPointer(e) {
    const s = live;
    if (!s || !s.root.isConnected || s.busy) return;
    if (reduceMQ.matches) return;
    if (e.pointerType && e.pointerType !== 'mouse') return;
    if (s.root.classList.contains('is-focus')) return;
    const now = performance.now();
    if (now - lastMove < 28) return;
    lastMove = now;
    const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
    const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
    const set = (k, v) => s.root.style.setProperty(k, v.toFixed(1) + 'px');
    set('--px', nx * -7);
    set('--py', ny * -5);
    set('--g1x', nx * -78); set('--g1y', ny * -52);
    set('--g2x', nx * 46); set('--g2y', ny * -34);
    set('--g3x', nx * -104); set('--g3y', ny * 62);
    set('--g4x', nx * 58); set('--g4y', ny * 44);
  }

  /* one document listener for the module's whole life; it no-ops off-login */
  document.addEventListener('focusin', e => {
    const s = live;
    if (!s || !s.root.isConnected) return;
    const inField = !!e.target && e.target.tagName === 'INPUT' && s.form.contains(e.target);
    s.root.classList.toggle('is-focus', inField);
    if (inField) calm(s.root);
  });

  document.addEventListener('pointerleave', () => {
    if (live && live.root.isConnected && !live.busy) calm();
  });

  /* ---------- mounting ---------- */
  function mountMark() {
    if (!window.Mark3D) return;
    window.requestAnimationFrame(() => {
      const canvas = document.getElementById('markCanvas');
      if (!canvas || !canvas.isConnected) return;
      Mark3D.mount(MARK_CFG);
    });
  }

  function syncDraft(root) {
    const e = root.querySelector('#email');
    const p = root.querySelector('#password');
    if (e) draft.email = e.value;
    if (p) draft.password = p.value;
  }

  function renderAuth(opts) {
    const main = document.getElementById('main');
    if (!main) return;

    if (window.Mark3D) Mark3D.dispose();
    document.querySelectorAll('.v4-auth-veil').forEach(n => n.remove());
    const oldLive = document.getElementById('v4AuthLive');
    if (oldLive) oldLive.remove();

    const active = activeDoor(STATE.role);
    main.innerHTML = shell(active);

    const root = document.getElementById('v4auth');
    const form = document.getElementById('loginForm');
    const toggles = root.querySelectorAll('[data-v4-demo-role]');
    live = { root, form, busy: false };

    toggles.forEach(btn => {
      btn.addEventListener('click', () => {
        if (live.busy) return;
        const key = btn.getAttribute('data-v4-demo-role');
        if (!ROLE[key]) return;
        v4EnterRole(key, { navigate: false });
        toggles.forEach(x => x.setAttribute('aria-pressed', x === btn ? 'true' : 'false'));
      });
    });

    root.querySelector('[data-v4-lang]').addEventListener('click', () => {
      if (live.busy) return;
      syncDraft(root);
      setLang(I18N.lang === 'ar' ? 'en' : 'ar');
      renderAuth({ focusLang: true });
    });

    /* the skip link must move focus, not the hash: this app routes on hash */
    const skip = root.querySelector('.v4-auth__skip');
    if (skip) {
      skip.addEventListener('click', e => {
        e.preventDefault();
        const email = root.querySelector('#email');
        if (email) email.focus({ preventScroll: true });
      });
    }

    form.addEventListener('submit', e => {
      e.preventDefault();
      startEnter();
    });

    /* keep the draft current without re-rendering */
    root.querySelectorAll('input').forEach(inp => {
      inp.addEventListener('input', () => syncDraft(root));
    });

    mountMark();

    if (opts && opts.focusLang) {
      window.requestAnimationFrame(() => {
        const btn = root.querySelector('[data-v4-lang]');
        if (btn && btn.isConnected) btn.focus({ preventScroll: true });
      });
    }
  }

  /* ---------- the iris ---------- */
  function markCentre(root) {
    const well = root.querySelector('.v4-auth__well');
    const r = well ? well.getBoundingClientRect() : null;
    if (!r || !r.width) {
      return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    }
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function makeTrail(root) {
    if (!window.Mark3D) return;
    const well = root.querySelector('.v4-auth__well');
    if (!well) return;
    let shot = '';
    try { shot = Mark3D.snapshot(); } catch (e) { shot = ''; }
    if (!shot) return;
    const trail = document.createElement('div');
    trail.className = 'v4-auth__trail';
    trail.setAttribute('aria-hidden', 'true');
    trail.style.backgroundImage = 'url("' + shot + '")';
    well.appendChild(trail);
  }

  function announce(text) {
    let el = document.getElementById('v4AuthLive');
    if (!el) {
      el = document.createElement('p');
      el.id = 'v4AuthLive';
      el.className = 'sr';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = '';
    window.setTimeout(() => { el.textContent = text; }, 40);
  }

  function revealWorkspace(veil, reduce) {
    announce(T('تم الدخول. مساحة MOZ OS جاهزة.', 'Signed in. Your MOZ OS space is ready.'));
    if (reduce) { veil.remove(); return; }
    veil.classList.remove('is-open');
    veil.classList.add('is-closing');
    window.setTimeout(() => veil.remove(), 940);
  }

  function waitForWorkspace(veil, reduce) {
    const t0 = performance.now();
    (function poll() {
      const authGone = !document.querySelector('.v4-auth');
      const view = document.querySelector('#main > .view');
      if ((authGone && view) || performance.now() - t0 > 3200) {
        revealWorkspace(veil, reduce);
        return;
      }
      window.requestAnimationFrame(poll);
    })();
  }

  function startEnter() {
    const s = live;
    if (!s || s.busy) return;
    s.busy = true;
    const reduce = reduceMQ.matches;
    const roleKey = ROLE[STATE.role] ? STATE.role : 'owner';
    const centre = markCentre(s.root);

    if (!reduce) makeTrail(s.root);
    calm(s.root);
    s.root.classList.remove('is-focus');
    s.root.classList.add('is-entered');
    s.form.setAttribute('aria-busy', 'true');
    const go = s.root.querySelector('.v4-auth__go');
    if (go) go.setAttribute('aria-disabled', 'true');

    if (typeof audit === 'function') audit('login', 'session', ROLE[roleKey].id);

    const veil = document.createElement('div');
    veil.className = 'v4-auth-veil is-open' + (reduce ? ' no-anim' : '');
    veil.setAttribute('aria-hidden', 'true');
    veil.style.setProperty('--cx', centre.x + 'px');
    veil.style.setProperty('--cy', centre.y + 'px');
    document.body.appendChild(veil);

    window.setTimeout(() => {
      v4EnterRole(roleKey);
      waitForWorkspace(veil, reduce);
    }, reduce ? 30 : 1320);
  }

  window.addEventListener('pointermove', onPointer, { passive: true });

  window.renderAuth = renderAuth;
})();
