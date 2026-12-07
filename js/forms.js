/* ============================================================
   MOZ OS v3 — forms
   Form.* primitives: field strings + sheets, wired by delegation.
   Classic script. Global `Form`. No modules, no build.

   Doctrine (CRUD-MATRIX §2): choose, don't type · 6 fields max ·
   one column · validate on submit · never disable the submit.
   ============================================================ */

const Form = (() => {
  'use strict';

  /* ---------------- internals ---------------- */
  let _seq = 0;
  const nid = p => p + '-' + (++_seq).toString(36);
  const has = v => v !== undefined && v !== null && String(v) !== '';
  const rtl = () => I18N.dir === 'rtl';
  const hue = (n, a, b) => Math.min(b, Math.max(a, n));
  const sv = d => `<svg class="f-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    chev: sv('<path d="m6 9 6 6 6-6"/>'),
    back: sv('<path d="m14 6-6 6 6 6"/>'),
    fwd: sv('<path d="m10 6 6 6-6 6"/>'),
    minus: sv('<path d="M5 12h14"/>'),
    plus: sv('<path d="M12 5v14M5 12h14"/>'),
    x: sv('<path d="m6 6 12 12M18 6 6 18"/>'),
    cal: sv('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    up: sv('<path d="M12 16V5"/><path d="m7 9.5 5-5 5 5"/><path d="M4.5 15.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>')
  };

  /* live config per rendered control (options, accept, thresholds) */
  const REG = new Map();   // control id -> combo/date config
  const INL = new Map();   // inline id -> inline config
  const EMP = new Map();   // empty id -> empty config
  const POPS = new Set();  // open listboxes + calendars

  /* ---------------- field scaffold ---------------- */
  const errP = id => `<p class="f__err" id="${id}-err" role="alert" hidden></p>`;
  const hintP = (id, hint) => (hint ? `<p class="f-hint" id="${id}-hint">${esc(hint)}</p>` : '');
  const descOf = (id, hint) => (hint ? id + '-hint ' : '') + id + '-err';

  function lab(id, label, required, asSpan) {
    const opt = required ? '' : `<span class="f-label__opt">${T('اختياري', 'optional')}</span>`;
    const body = `${esc(label || '')}${opt}`;
    return asSpan
      ? `<span class="f-label" id="${id}-lab">${body}</span>`
      : `<label class="f-label" for="${id}">${body}</label>`;
  }

  /* ---------------- primitives ---------------- */

  /* one-line text */
  function text(o) {
    o = o || {};
    const id = nid('ft');
    const nm = o.name || id;
    const ltr = o.dir === 'ltr';
    const val = has(o.value) ? String(o.value) : '';
    const attrs = [
      `id="${id}"`, `name="${esc(nm)}"`, 'type="text"',
      `value="${esc(val)}"`,
      `placeholder="${esc(o.placeholder || '')}"`,
      `aria-describedby="${descOf(id, o.hint)}"`,
      o.required ? 'aria-required="true"' : '',
      has(o.maxlength) ? `maxlength="${Number(o.maxlength)}"` : '',
      o.autofocus ? 'autofocus' : '',
      ltr ? 'dir="ltr"' : '',
      'data-f-control'
    ].filter(Boolean).join(' ');
    const input = `<input class="f-ctl${ltr ? ' f-ltr' : ''}${o.prefix ? ' f-ctl--pre' : ''}" ${attrs}>`;
    const body = o.prefix
      ? `<div class="f-wrap"><span class="f-wrap__pre" aria-hidden="true">${esc(o.prefix)}</span>${input}</div>`
      : input;
    return `<div class="f-field" data-f="text" data-name="${esc(nm)}"${o.required ? ' data-req="1"' : ''}>
  ${lab(id, o.label, o.required)}
  ${body}
  ${hintP(id, o.hint)}
  ${errP(id)}
</div>`;
  }

  /* long text, with counter when a cap exists */
  function textarea(o) {
    o = o || {};
    const id = nid('fa');
    const nm = o.name || id;
    const val = has(o.value) ? String(o.value) : '';
    const max = has(o.maxlength) ? Number(o.maxlength) : 0;
    const count = o.counter || max
      ? `<div class="f-meta f-meta--end"><span class="f-meta__n" data-f-count>${val.length}${max ? '/' + max : ''}</span></div>`
      : '';
    return `<div class="f-field" data-f="textarea" data-name="${esc(nm)}"${o.required ? ' data-req="1"' : ''}>
  ${lab(id, o.label, o.required)}
  <textarea class="f-ctl f-ctl--ta" id="${id}" name="${esc(nm)}" rows="${o.rows || 4}"
    placeholder="${esc(o.placeholder || '')}" aria-describedby="${descOf(id, o.hint)}"
    ${o.required ? 'aria-required="true"' : ''}${max ? ` maxlength="${max}"` : ''} data-f-control>${esc(val)}</textarea>
  ${count}
  ${hintP(id, o.hint)}
  ${errP(id)}
</div>`;
  }

  /* enum, all options visible */
  function seg(o) {
    o = o || {};
    const id = nid('fs');
    const nm = o.name || id;
    const cur = has(o.value) ? String(o.value) : '';
    const btns = (o.options || []).map(op =>
      `<button type="button" class="f-seg__b" data-value="${esc(op.value)}" aria-pressed="${String(op.value) === cur ? 'true' : 'false'}">${esc(op.label)}</button>`
    ).join('');
    return `<div class="f-field" data-f="seg" data-name="${esc(nm)}"${o.required ? ' data-req="1"' : ''}>
  ${lab(id, o.label, o.required, true)}
  <div class="f-seg" role="group" aria-labelledby="${id}-lab" tabindex="-1" data-f-control data-f-seg>${btns}</div>
  ${hintP(id, o.hint)}
  ${errP(id)}
</div>`;
  }

  /* real combobox: input + listbox */
  function combo(o) {
    o = o || {};
    const id = nid('fc');
    const nm = o.name || id;
    const opts = (o.options || []).map(x => ({ value: x.value, label: x.label, meta: x.meta }));
    const cur = has(o.value) ? String(o.value) : '';
    const picked = opts.find(x => String(x.value) === cur);
    REG.set(id, {
      kind: 'combo', options: opts,
      allowCreate: !!o.allowCreate, onCreate: o.onCreate,
      searchable: o.searchable !== false,
      empty: o.empty, label: o.label
    });
    return `<div class="f-field" data-f="combo" data-name="${esc(nm)}"${o.required ? ' data-req="1"' : ''}>
  ${lab(id, o.label, o.required)}
  <div class="f-combo">
    <input class="f-ctl" id="${id}" name="${esc(nm)}" type="text"
      role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list"
      autocomplete="off" spellcheck="false"
      aria-describedby="${descOf(id, o.hint)}"${o.required ? ' aria-required="true"' : ''}
      value="${esc(picked ? picked.label : cur)}"
      placeholder="${esc(o.placeholder || '')}"
      ${o.searchable === false ? 'readonly ' : ''}data-f-control data-f-combo>
    <button type="button" class="f-combo__btn" tabindex="-1" aria-hidden="true" data-f-combobtn>${IC.chev}</button>
    <input type="hidden" data-f-val value="${esc(cur)}">
  </div>
  ${hintP(id, o.hint)}
  ${errP(id)}
</div>`;
  }

  /* calendar popover, one month */
  function date(o) {
    o = o || {};
    const id = nid('fd');
    const nm = o.name || id;
    const v = /^\d{4}-\d{2}-\d{2}$/.test(String(o.value || '')) ? String(o.value) : '';
    REG.set(id, {
      kind: 'date', min: o.min || '', max: o.max || '',
      presets: o.presets === undefined ? true : o.presets,
      label: o.label
    });
    return `<div class="f-field" data-f="date" data-name="${esc(nm)}"${o.required ? ' data-req="1"' : ''}>
  ${lab(id, o.label, o.required)}
  <div class="f-combo f-date">
    <input class="f-ctl" id="${id}" name="${esc(nm)}" type="text" readonly
      role="combobox" aria-expanded="false" aria-haspopup="dialog"
      value="${esc(v ? dateShort(v) : '')}"
      placeholder="${esc(T('اختر تاريخًا', 'Pick a date'))}"
      aria-describedby="${descOf(id, o.hint)}"${o.required ? ' aria-required="true"' : ''}
      data-f-control data-f-date>
    <span class="f-date__ico" aria-hidden="true">${IC.cal}</span>
    <input type="hidden" data-f-val value="${esc(v)}">
  </div>
  ${hintP(id, o.hint)}
  ${errP(id)}
</div>`;
  }

  /* amount + implied currency */
  function money(o) {
    o = o || {};
    const id = nid('fm');
    const nm = o.name || id;
    const cur = o.currency || 'USD';
    const n = typeof o.value === 'number' ? o.value
      : (has(o.value) ? parseFloat(String(o.value).replace(/,/g, '')) : null);
    const quick = (o.quick || []).map(q =>
      `<button type="button" class="f-quick__b" data-f-quick data-v="${esc(q.value)}">${esc(q.label)}</button>`
    ).join('');
    return `<div class="f-field" data-f="money" data-name="${esc(nm)}"
  data-allow-zero="${o.allowZero === false ? '0' : '1'}"${o.required ? ' data-req="1"' : ''}>
  ${lab(id, o.label, o.required)}
  <div class="f-combo f-money">
    <input class="f-ctl f-ltr" id="${id}" name="${esc(nm)}" type="text" inputmode="decimal" autocomplete="off"
      value="${esc(n == null || isNaN(n) ? '' : moneyFmt(n))}" placeholder="0"
      aria-describedby="${descOf(id, o.hint)}"${o.required ? ' aria-required="true"' : ''}
      data-f-control data-f-money>
    <span class="f-money__cur">${esc(cur)}</span>
  </div>
  ${quick ? `<div class="f-quick">${quick}</div>` : ''}
  ${hintP(id, o.hint)}
  ${errP(id)}
</div>`;
  }

  /* counter */
  function stepper(o) {
    o = o || {};
    const id = nid('fst');
    const nm = o.name || id;
    const min = o.min == null ? 0 : +o.min;
    const max = o.max == null ? 999 : +o.max;
    const step = o.step == null ? 1 : +o.step;
    let v = o.value == null ? min : +o.value;
    if (isNaN(v)) v = min;
    v = hue(v, min, max);
    return `<div class="f-field" data-f="stepper" data-name="${esc(nm)}"
  data-min="${min}" data-max="${max}" data-step="${step}"${o.required ? ' data-req="1"' : ''}>
  ${lab(id, o.label, o.required, true)}
  <div class="f-stepper-wrap">
    <div class="f-stepper" role="group" aria-labelledby="${id}-lab" tabindex="-1" data-f-control>
      <button type="button" class="f-step__b" data-f-step="-1" aria-label="${esc(T('إنقاص', 'Decrease'))}"${v <= min ? ' disabled' : ''}>${IC.minus}</button>
      <span class="f-step__v" data-f-stepv aria-live="polite">${v}</span>
      <button type="button" class="f-step__b" data-f-step="1" aria-label="${esc(T('زيادة', 'Increase'))}"${v >= max ? ' disabled' : ''}>${IC.plus}</button>
    </div>
    <input type="hidden" data-f-val value="${v}">
  </div>
  ${hintP(id, o.hint)}
  ${errP(id)}
</div>`;
  }

  /* multi-select chips, order preserved */
  function chips(o) {
    o = o || {};
    const id = nid('fh');
    const nm = o.name || id;
    const sel = (Array.isArray(o.value) ? o.value : []).map(String);
    const max = o.max ? +o.max : 0;
    const btns = (o.options || []).map(op => {
      const v = String(op.value);
      const on = sel.indexOf(v) > -1;
      const av = op.initial
        ? `<span class="f-chip__av" aria-hidden="true">${esc(typeof op.initial === 'string' ? op.initial : initials(op.label))}</span>`
        : '';
      return `<button type="button" class="f-chip" data-value="${esc(v)}" aria-pressed="${on ? 'true' : 'false'}">${av}<span>${esc(op.label)}</span></button>`;
    }).join('');
    const counter = max
      ? `<div class="f-meta f-meta--end"><span class="f-meta__n" data-f-chipc>${sel.length}/${max}</span></div>`
      : '';
    return `<div class="f-field" data-f="chips" data-name="${esc(nm)}" data-max="${max}"${o.required ? ' data-req="1"' : ''}>
  ${lab(id, o.label, o.required, true)}
  <div class="f-chips" role="group" aria-labelledby="${id}-lab" tabindex="-1" data-f-control data-f-chips>${btns}</div>
  ${counter}
  ${hintP(id, o.hint)}
  ${errP(id)}
  <input type="hidden" data-f-val value="${esc(JSON.stringify(sel))}">
</div>`;
  }

  /* boolean, switch semantics */
  function toggle(o) {
    o = o || {};
    const id = nid('fw');
    const nm = o.name || id;
    const on = !!o.value;
    return `<div class="f-field" data-f="toggle" data-name="${esc(nm)}">
  ${lab(id, o.label, true)}
  <button type="button" class="f-toggle" id="${id}" role="switch" aria-checked="${on ? 'true' : 'false'}"
    aria-describedby="${descOf(id, o.hint)}" data-f-control data-f-toggle>
    <span class="f-toggle__s" data-f-tstate>${on ? T('مفعّل', 'On') : T('متوقف', 'Off')}</span>
    <span class="f-toggle__track" aria-hidden="true"></span>
  </button>
  ${hintP(id, o.hint)}
  ${errP(id)}
</div>`;
  }

  /* dropzone: one file, name/size/type only, no upload */
  function drop(o) {
    o = o || {};
    const id = nid('fz');
    const nm = o.name || id;
    return `<div class="f-field" data-f="drop" data-name="${esc(nm)}">
  ${lab(id, o.label, true)}
  <input class="sr" type="file" id="${id}" accept="${esc(o.accept || '')}" tabindex="-1" data-f-file>
  <div class="f-drop" role="button" tabindex="0" data-f-drop
    aria-label="${esc(o.label || T('ملف', 'File'))}" aria-describedby="${descOf(id, o.hint)}" data-f-control>
    <span class="f-drop__ico" aria-hidden="true">${IC.up}</span>
    <span class="f-drop__t" data-f-dropt>${esc(T('اسحب ملفًا هنا أو اختر', 'Drag a file here or choose'))}</span>
  </div>
  <input type="hidden" data-f-val value="">
  ${hintP(id, o.hint)}
  ${errP(id)}
</div>`;
  }

  /* ---------------- sheet ---------------- */
  function chunk(arr, n) {
    const out = [];
    for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
    return out;
  }
  const stepLabelHTML = (i, n) =>
    `${T('الخطوة', 'Step')} <span class="num">${i + 1}</span> ${T('من', 'of')} <span class="num">${n}</span>`;

  function sheet(o) {
    o = o || {};
    rootEl('overlayRoot');
    const fields = (o.fields || []).filter(Boolean);
    const groups = fields.length > 6 ? chunk(fields, 6) : [fields];
    const stepped = groups.length > 1;

    const body = stepped
      ? `<div class="f-steps">
          <p class="f-steps__label" data-f-steplabel>${stepLabelHTML(0, groups.length)}</p>
          ${groups.map((g, i) => `
            <div class="f-step" data-step${i ? ' hidden' : ''}>
              <div class="f-form">${g.join('')}</div>
              <div class="f-stepnav">
                <button type="button" class="btn btn--sm btn--plain" data-f-back${i ? '' : ' hidden'}>${T('رجوع', 'Back')}</button>
                <button type="button" class="btn btn--sm btn--ghost" data-f-next${i < groups.length - 1 ? '' : ' hidden'}>${T('التالي', 'Next')}</button>
              </div>
            </div>`).join('')}
        </div>`
      : `<div class="f-form">${fields.join('')}</div>`;

    const note = o.note ? `<p class="f-note">${esc(o.note)}</p>` : '';
    const cancelLabel = esc(o.cancelLabel || T('إلغاء', 'Cancel'));
    const submitLabel = esc(o.submitLabel || T('حفظ', 'Save'));
    const foot = `<button type="button" class="btn btn--plain" data-close>${cancelLabel}</button>
      <button type="button" class="btn${o.danger ? ' f-ghost-danger' : ''}" data-f-submit>${submitLabel}</button>`;

    return openSheet({
      title: o.title,
      sub: o.sub,
      body: body + note,
      foot,
      wide: o.size === 'wide',
      onMount(layer, close) {
        if (o.size && o.size !== 'wide') layer.classList.add('f-sheet--' + o.size);
        if (typeof o.size === 'number') layer.style.width = `min(92vw,${o.size}px)`;
        wireSheet(layer, close, o, groups.length);
        if (typeof o.onMount === 'function') o.onMount(layer, close);
      }
    });
  }

  function wireSheet(layer, close, o, total) {
    const steps = [...layer.querySelectorAll('[data-step]')];
    const label = layer.querySelector('[data-f-steplabel]');
    const submitBtn = layer.querySelector('[data-f-submit]');
    let idx = 0;
    let busy = false;

    function showStep(i) {
      idx = hue(i, 0, Math.max(0, total - 1));
      steps.forEach((s, k) => { s.hidden = k !== idx; });
      if (label) label.innerHTML = stepLabelHTML(idx, total);
      if (submitBtn) submitBtn.hidden = idx < total - 1;
      const first = steps[idx] &&
        steps[idx].querySelector('input:not([type=hidden]),button,select,textarea,[tabindex="-1"]');
      if (first) first.focus({ preventScroll: true });
    }
    layer._fShowStep = showStep;

    function run() {
      if (busy) return;
      const values = read(layer);
      const errs = Object.assign(requiredErrors(layer, values),
        safe(o.validate, values) || {});
      const keys = Object.keys(errs);
      if (keys.length) { errors(layer, errs); return; }
      clearErrors(layer);
      if (typeof o.onSubmit !== 'function') { close(); return; }
      busy = true;
      let res;
      try {
        res = o.onSubmit(values, { close, layer });
      } catch (err) {
        busy = false;
        throw err;
      }
      Promise.resolve(res).then(fin => {
        busy = false;
        if (fin === false) return;
        if (fin && typeof fin === 'object') { errors(layer, fin); return; }
        close();
      }, err => { busy = false; console.error(err); });
    }

    if (total > 1) showStep(0);

    layer.addEventListener('click', e => {
      if (e.target.closest('[data-f-submit]')) { e.preventDefault(); run(); return; }
      if (e.target.closest('[data-f-next]')) { showStep(idx + 1); return; }
      if (e.target.closest('[data-f-back]')) { showStep(idx - 1); return; }
    });

    layer.addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(); return; }
      if (e.key !== 'Enter') return;
      const t = e.target;
      if (!t || t.tagName !== 'INPUT') return;
      if (['hidden', 'checkbox', 'radio', 'file'].indexOf(t.type) > -1 || t.readOnly) return;
      if (t.getAttribute('role') === 'combobox' && t.getAttribute('aria-expanded') === 'true') return;
      e.preventDefault();
      if (total > 1 && idx < total - 1) showStep(idx + 1);
      else run();
    });
  }

  /* ---------------- confirm ---------------- */
  function confirmSheet(o) {
    o = o || {};
    rootEl('overlayRoot');
    const rid = nid('fcr');
    const min = o.reason ? Math.max(0, +(o.reason.min || 0)) : 0;
    const need = o.reason ? min : 0;

    const reason = o.reason ? `
      <div class="f-field" data-f="text" data-name="reason">
        <label class="f-label" for="${rid}">${esc(o.reason.label || T('السبب', 'Reason'))}${min ? '' : `<span class="f-label__opt">${T('اختياري', 'optional')}</span>`}</label>
        <textarea class="f-ctl f-ctl--ta" id="${rid}" rows="3"
          placeholder="${esc(o.reason.placeholder || '')}"
          aria-describedby="${rid}-hint ${rid}-err"${min ? ' aria-required="true"' : ''}
          data-f-control data-f-reason></textarea>
        <p class="f-hint" id="${rid}-hint" data-f-reasonhint>${reasonHint(min, 0)}</p>
        <p class="f__err" id="${rid}-err" role="alert" hidden></p>
      </div>` : '';

    const body = `<p class="f-confirm__b">${esc(o.body || '')}</p>${reason}`;
    const foot = `<button type="button" class="btn btn--plain" data-close>${esc(o.cancelLabel || T('إلغاء', 'Cancel'))}</button>
      <button type="button" class="btn f-ghost-danger" data-f-confirm${need ? ' disabled' : ''}>${esc(o.confirmLabel || T('تأكيد', 'Confirm'))}</button>`;

    let done = false;
    let layer = null;

    const api = openSheet({
      title: o.title,
      sub: o.sub,
      body,
      foot,
      wide: o.size === 'wide',
      onMount(l, close) {
        layer = l;
        const btn = l.querySelector('[data-f-confirm]');
        const ta = l.querySelector('[data-f-reason]');
        const hint = l.querySelector('[data-f-reasonhint]');
        if (ta) {
          const sync = () => {
            const n = ta.value.trim().length;
            if (hint) hint.innerHTML = reasonHint(min, n);
            if (btn) btn.disabled = n < need;
          };
          ta.addEventListener('input', sync);
          sync();
          requestAnimationFrame(() => ta.focus({ preventScroll: true }));
        }
        btn.addEventListener('click', () => {
          if (need && (ta ? ta.value.trim().length : 0) < need) return;
          done = true;
          const value = ta ? ta.value.trim() : '';
          if (typeof o.onConfirm === 'function') o.onConfirm(value);
          close();
        });
      }
    });

    const obs = new MutationObserver(() => {
      if (layer && !layer.isConnected) {
        obs.disconnect();
        if (!done && typeof o.onCancel === 'function') o.onCancel();
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });

    return api;
  }

  function reasonHint(min, n) {
    if (!min) return T('يمكنك إضافة سبب للمراجعة.', 'You may add a note for the audit trail.');
    return `${T('الحد الأدنى', 'At least')} <span class="num">${min}</span> ${T('حرفًا', 'characters')} · <span class="num">${n}/${min}</span>`;
  }

  /* ---------------- inline editor ---------------- */
  function inline(o) {
    o = o || {};
    const id = nid('fin');
    INL.set(id, o);
    const w = has(o.width) ? ` style="width:${/^\d+$/.test(String(o.width)) ? o.width + 'px' : o.width}"` : '';
    const aria = o.label ? ` aria-label="${esc(o.label)}"` : '';
    if (o.type === 'select') {
      return `<select class="f-inline" id="${id}" data-fi="${id}"${w}${aria}>${
        (o.options || []).map(op =>
          `<option value="${esc(op.value)}"${String(op.value) === String(o.value) ? ' selected' : ''}>${esc(op.label)}</option>`
        ).join('')}</select>`;
    }
    const num = o.type === 'number' || o.type === 'money';
    return `<input class="f-inline${num ? ' f-inline--num' : ''}" id="${id}" type="text"
      ${num ? 'inputmode="decimal"' : ''} value="${esc(has(o.value) ? o.value : '')}"
      data-fi="${id}"${w}${aria}>`;
  }

  /* ---------------- undo toast ---------------- */
  function undo(message, onUndo) {
    const root = rootEl('toastRoot');
    const el = document.createElement('div');
    el.className = 'toast f-undo';
    el.innerHTML = `<span>${esc(message)}</span><button type="button" class="f-undo__b">${T('تراجع', 'Undo')}</button>`;
    root.appendChild(el);
    document.body.classList.add('f-undo-on');
    let closed = false;
    const done = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      document.body.classList.remove('f-undo-on');
      el.style.transition = 'opacity 180ms ease';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 200);
    };
    const timer = setTimeout(done, 6000);
    el.querySelector('button').addEventListener('click', () => {
      done();
      if (typeof onUndo === 'function') onUndo();
    });
    return { dismiss: done };
  }

  /* ---------------- bulk bar ---------------- */
  function bulkBar(o) {
    o = o || {};
    const host = typeof o.mount === 'string' ? document.querySelector(o.mount) : (o.mount || document.body);
    if (!host) return { update() {}, remove() {} };
    const el = document.createElement('div');
    el.className = 'f-bulk';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', T('تحديد', 'Selection'));

    const state = {
      count: o.count || 0,
      actions: (o.actions || []).slice(0, 2)
    };

    function render() {
      el.innerHTML = `
        <span class="f-bulk__n">${T('محدد', 'Selected')} <b>${state.count}</b></span>
        <span class="f-bulk__acts">${state.actions.map((a, i) =>
          `<button type="button" class="f-bulk__b${a.danger ? ' f-bulk__b--danger' : ''}" data-i="${i}">${esc(a.label)}</button>`
        ).join('')}</span>
        <button type="button" class="f-bulk__x" data-clear aria-label="${esc(T('إلغاء التحديد', 'Clear selection'))}">${IC.x}</button>`;
    }

    el.addEventListener('click', e => {
      const b = e.target.closest('[data-i]');
      if (b) {
        const a = state.actions[+b.dataset.i];
        if (a && typeof a.onClick === 'function') a.onClick();
        return;
      }
      if (e.target.closest('[data-clear]') && typeof o.onClear === 'function') o.onClear();
    });

    host.appendChild(el);
    if (!o.mount) document.body.classList.add('f-bulk-on');
    render();

    return {
      update(next) {
        if (typeof next === 'number') state.count = next;
        else if (next) {
          if (next.count != null) state.count = next.count;
          if (next.actions) state.actions = next.actions.slice(0, 2);
        }
        render();
      },
      remove() {
        el.remove();
        if (!o.mount) document.body.classList.remove('f-bulk-on');
      }
    };
  }

  /* ---------------- empty (create state) ---------------- */
  function empty(o) {
    o = o || {};
    const id = nid('femp');
    EMP.set(id, o);
    return `<div class="f-empty">
  <div class="f-empty__t">${esc(o.title || '')}</div>
  ${o.body ? `<div class="f-empty__b">${esc(o.body)}</div>` : ''}
  ${o.actionLabel ? `<button type="button" class="btn btn--sm" data-f-emp="${id}">${esc(o.actionLabel)}</button>` : ''}
</div>`;
  }

  /* ---------------- read / errors ---------------- */
  function read(root) {
    const out = {};
    if (!root) return out;
    root.querySelectorAll('.f-field[data-name]').forEach(f => {
      const n = f.dataset.name;
      if (n) out[n] = readOne(f);
    });
    return out;
  }

  function readOne(f) {
    const t = f.dataset.f;
    const hidden = f.querySelector('[data-f-val]');
    const ctl = f.querySelector('[data-f-control]');
    switch (t) {
      case 'text':
      case 'textarea':
        return ctl ? ctl.value : '';
      case 'seg': {
        const b = f.querySelector('.f-seg__b[aria-pressed="true"]');
        return b ? b.dataset.value : '';
      }
      case 'combo':
      case 'date':
        return hidden ? hidden.value : '';
      case 'money':
        return moneyNum(ctl ? ctl.value : '');
      case 'stepper':
        return hidden ? Number(hidden.value || 0) : 0;
      case 'chips':
        try { return JSON.parse(hidden ? hidden.value : '[]') || []; } catch (e) { return []; }
      case 'toggle': {
        const b = f.querySelector('[data-f-toggle]');
        return b ? b.getAttribute('aria-checked') === 'true' : false;
      }
      case 'drop':
        try {
          const v = JSON.parse(hidden ? hidden.value : 'null');
          return v && typeof v === 'object' ? v : null;
        } catch (e) { return null; }
      default:
        return ctl ? ctl.value : null;
    }
  }

  function clearFieldErr(f) {
    if (!f) return;
    f.classList.remove('is-err');
    const ctl = f.querySelector('[data-f-control]');
    if (ctl) ctl.removeAttribute('aria-invalid');
    const slot = f.querySelector('.f__err');
    if (slot) { slot.hidden = true; slot.textContent = ''; }
  }

  function clearErrors(root) {
    if (!root) return;
    root.querySelectorAll('.f-field').forEach(clearFieldErr);
  }

  function errors(root, map) {
    if (!root) return;
    clearErrors(root);
    if (!map) return;
    let first = null;
    root.querySelectorAll('.f-field').forEach(f => {
      const msg = map[f.dataset.name];
      if (msg == null || msg === '') return;
      f.classList.add('is-err');
      const ctl = f.querySelector('[data-f-control]') || f.querySelector('input,textarea,select,button');
      if (ctl) {
        ctl.setAttribute('aria-invalid', 'true');
        if (!first) first = { ctl, f };
      }
      const slot = f.querySelector('.f__err');
      if (slot) {
        slot.hidden = false;
        slot.innerHTML = (typeof icon === 'function' ? icon('alert') : '') + `<span>${esc(msg)}</span>`;
      }
    });
    if (!first) return;
    const step = first.f.closest('[data-step]');
    if (step && step.hidden && typeof root._fShowStep === 'function') {
      root._fShowStep([...root.querySelectorAll('[data-step]')].indexOf(step));
    }
    if (typeof first.ctl.focus === 'function') first.ctl.focus({ preventScroll: false });
  }

  function requiredErrors(root, values) {
    const errs = {};
    root.querySelectorAll('.f-field[data-req="1"]').forEach(f => {
      const n = f.dataset.name;
      if (!n) return;
      const v = values[n];
      let empty = false;
      if (f.dataset.f === 'money') {
        const ctl = f.querySelector('[data-f-control]');
        empty = ctl ? ctl.value.trim() === '' : !(typeof v === 'number');
      }
      else if (f.dataset.f === 'stepper') empty = false;
      else if (Array.isArray(v)) empty = !v.length;
      else empty = v == null || String(v).trim() === '';
      if (empty) errs[n] = T('هذا الحقل مطلوب', 'This field is required');
    });
    return errs;
  }

  /* ---------------- popover geometry ---------------- */
  function place(node, anchor, p) {
    const r = anchor.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const w = p.fit ? Math.max(180, r.width) : node.offsetWidth;
    if (p.fit) node.style.width = w + 'px';
    const start = rtl() ? (r.right - w) : r.left;
    const left = Math.max(8, Math.min(start, vw - w - 8));
    const h = node.offsetHeight;
    let top = r.bottom + 6;
    if (top + h > vh - 8) {
      const up = r.top - 6 - h;
      top = up > 8 ? up : Math.max(8, vh - 8 - h);
    }
    node.style.left = Math.round(left) + 'px';
    node.style.top = Math.round(top) + 'px';
  }

  function track(p) {
    let last = '';
    const tick = () => {
      if (!p.node.isConnected || !p.anchor.isConnected) { p.close(); return; }
      const r = p.anchor.getBoundingClientRect();
      const k = r.left.toFixed(1) + '|' + r.top.toFixed(1) + '|' + r.width.toFixed(1);
      if (k !== last) { last = k; place(p.node, p.anchor, p); }
      p.raf = requestAnimationFrame(tick);
    };
    p.raf = requestAnimationFrame(tick);
  }

  function closeAllPops() {
    if (!POPS.size) return false;
    [...POPS].forEach(p => p.close());
    return true;
  }

  /* ---------------- combo: open / render / keys ---------------- */
  function comboOpen(input) {
    const cfg = REG.get(input.id);
    if (!cfg || input._fPop) return;
    const field = input.closest('.f-field');
    const pop = document.createElement('div');
    pop.className = 'f-pop';
    const list = document.createElement('ul');
    list.className = 'f-list';
    list.id = input.getAttribute('aria-controls');
    list.setAttribute('role', 'listbox');
    if (cfg.label) list.setAttribute('aria-label', cfg.label);
    pop.appendChild(list);
    document.body.appendChild(pop);

    const api = {
      kind: 'combo', input, list, pop, node: pop, anchor: input, cfg,
      hidden: field.querySelector('[data-f-val]'),
      rows: [], active: -1, typed: false, fit: true,
      close() {
        if (!pop.isConnected) return;
        cancelAnimationFrame(api.raf);
        pop.remove();
        POPS.delete(api);
        input._fPop = null;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
      }
    };

    input._fPop = api;
    pop._fApi = api;
    input.setAttribute('aria-expanded', 'true');
    POPS.add(api);
    comboRender(api);
    place(pop, input, api);
    track(api);
  }

  function comboClose(api, restore) {
    const inp = api.input;
    if (restore) {
      const known = api.cfg.options.find(o => String(o.value) === String(inp._fValue));
      inp.value = known ? known.label : (inp._fValue != null ? String(inp._fValue) : '');
    }
    api.close();
  }

  function comboRender(api) {
    const cfg = api.cfg;
    const q = api.typed ? api.input.value.trim() : '';
    const ql = q.toLowerCase();
    const sel = api.input._fValue != null ? String(api.input._fValue) : '';
    const opts = cfg.options.filter(o =>
      !ql ||
      String(o.label).toLowerCase().indexOf(ql) > -1 ||
      String(o.meta || '').toLowerCase().indexOf(ql) > -1);
    const exact = cfg.options.some(o => String(o.label).toLowerCase() === ql);
    const rows = opts.map(o => ({ kind: 'opt', value: String(o.value), label: o.label, meta: o.meta }));
    if (cfg.allowCreate && q && !exact) rows.push({ kind: 'create', text: q });
    api.rows = rows;

    if (!rows.length) {
      api.list.innerHTML = `<li class="f-list__empty" role="presentation">${esc(cfg.empty || T('لا نتائج', 'No matches'))}</li>`;
      api.active = -1;
      api.input.removeAttribute('aria-activedescendant');
    } else {
      api.list.innerHTML = rows.map((r, i) => {
        if (r.kind === 'create') {
          return `<li class="f-opt f-opt--create" role="option" id="${api.list.id}-${i}" data-i="${i}" aria-selected="false">
            ${IC.plus}<span>${T('أنشئ', 'Create')} «${esc(r.text)}»</span></li>`;
        }
        return `<li class="f-opt" role="option" id="${api.list.id}-${i}" data-i="${i}" aria-selected="${r.value === sel ? 'true' : 'false'}">
          <span class="f-opt__l">${esc(r.label)}</span>${r.meta ? `<span class="f-opt__meta">${esc(r.meta)}</span>` : ''}</li>`;
      }).join('');
      const at = rows.findIndex(r => r.kind === 'opt' && r.value === sel);
      api.active = at > -1 ? at : 0;
      comboActive(api);
    }
    place(api.pop, api.anchor, api);
  }

  function comboActive(api) {
    const nodes = [...api.list.querySelectorAll('.f-opt')];
    nodes.forEach(n => n.classList.toggle('is-active', +n.dataset.i === api.active));
    if (api.active < 0 || !nodes.length) {
      api.input.removeAttribute('aria-activedescendant');
      return;
    }
    const row = api.list.querySelector('[data-i="' + api.active + '"]');
    api.input.setAttribute('aria-activedescendant', api.list.id + '-' + api.active);
    if (row) {
      const top = row.offsetTop - api.list.offsetTop;
      const bot = top + row.offsetHeight;
      if (top < api.list.scrollTop) api.list.scrollTop = top;
      else if (bot > api.list.scrollTop + api.list.clientHeight) api.list.scrollTop = bot - api.list.clientHeight;
    }
  }

  function comboPick(api, i) {
    const row = api.rows[i];
    if (!row) return;
    const inp = api.input;
    if (row.kind === 'create') {
      let res = null;
      try { res = api.cfg.onCreate ? api.cfg.onCreate(row.text) : null; } catch (e) { res = null; }
      let value = row.text;
      let label = row.text;
      if (res && typeof res === 'object') {
        value = res.value != null ? res.value : row.text;
        label = res.label != null ? res.label : row.text;
      } else if (typeof res === 'string') {
        value = res;
        label = row.text;
      }
      api.cfg.options.push({ value, label });
      inp._fValue = value;
      inp.value = label;
    } else {
      inp._fValue = row.value;
      inp.value = row.label;
    }
    api.hidden.value = inp._fValue;
    api.close();
    inp.focus({ preventScroll: true });
    clearFieldErr(inp.closest('.f-field'));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function comboKey(e, input) {
    const api = input._fPop;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopPropagation();
      if (!api) { comboOpen(input); return; }
      const n = api.rows.length;
      if (!n) return;
      api.active = (api.active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      comboActive(api);
      return;
    }
    if (e.key === 'Enter') {
      if (!api) return; // let the sheet submit
      e.preventDefault(); e.stopPropagation();
      comboPick(api, api.active);
      return;
    }
    if (e.key === 'Escape') {
      if (!api) return;
      e.preventDefault(); e.stopPropagation();
      comboClose(api, true);
      input.focus({ preventScroll: true });
      return;
    }
    if (e.key === 'Tab') { if (api) comboClose(api, true); }
  }

  /* ---------------- date: open / paint / pick / keys ---------------- */
  const DAY_INIT_AR = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
  const DAY_INIT_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const pad2 = n => String(n).padStart(2, '0');
  const isoOf = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
  function todayISO() {
    const d = new Date();
    return isoOf(d.getFullYear(), d.getMonth(), d.getDate());
  }
  function addDays(iso, n) {
    const p = dparts(iso);
    const d = new Date(p.y, p.m, p.d + n);
    return isoOf(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function dateOpen(input) {
    const cfg = REG.get(input.id);
    if (!cfg || input._fPop) return;
    const field = input.closest('.f-field');
    const hidden = field.querySelector('[data-f-val]');
    const cur = /^\d{4}-\d{2}-\d{2}$/.test(hidden.value) ? hidden.value : todayISO();
    const pop = document.createElement('div');
    pop.className = 'f-cal';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', T('اختر تاريخًا', 'Pick a date'));
    document.body.appendChild(pop);

    const p = dparts(cur);
    const api = {
      kind: 'date', input, hidden, cfg, pop, node: pop, anchor: input,
      view: { y: p.y, m: p.m }, focusIso: cur, fit: false,
      close() {
        if (!pop.isConnected) return;
        cancelAnimationFrame(api.raf);
        pop.remove();
        POPS.delete(api);
        input._fPop = null;
        input.setAttribute('aria-expanded', 'false');
      }
    };

    pop._fApi = api;
    input._fPop = api;
    input.setAttribute('aria-expanded', 'true');
    POPS.add(api);
    datePaint(api);
    place(pop, input, api);
    track(api);
    calFocus(api, cur);
  }

  function datePaint(api) {
    const cfg = api.cfg;
    const y = api.view.y;
    const m = api.view.m;
    const first = new Date(y, m, 1).getDay();
    const dim = new Date(y, m + 1, 0).getDate();
    const sel = api.hidden.value;
    const today = todayISO();
    const inits = DAY_INIT_AR.map((d, i) => T(d, DAY_INIT_EN[i]));

    let cells = '';
    for (let i = 0; i < first; i++) cells += `<span class="f-cal__d f-cal__d--out" aria-hidden="true"></span>`;
    for (let d = 1; d <= dim; d++) {
      const iso = isoOf(y, m, d);
      const off = (cfg.min && iso < cfg.min) || (cfg.max && iso > cfg.max);
      const c = 'f-cal__d' + (iso === sel ? ' f-cal__d--sel' : '') + (iso === today ? ' f-cal__d--today' : '');
      cells += `<button type="button" class="${c}" data-iso="${iso}" tabindex="-1"
        aria-pressed="${iso === sel ? 'true' : 'false'}"${iso === today ? ' aria-current="date"' : ''}
        ${off ? 'disabled' : ''}>${d}</button>`;
    }
    const pad = (7 - ((first + dim) % 7)) % 7;
    for (let i = 0; i < pad; i++) cells += `<span class="f-cal__d f-cal__d--out" aria-hidden="true"></span>`;

    const presets = datePresets(cfg);
    api.pop.innerHTML = `
      <div class="f-cal__head">
        <button type="button" class="f-cal__nav" data-f-calnav="-1" aria-label="${esc(T('الشهر السابق', 'Previous month'))}">${IC.back}</button>
        <div class="f-cal__m">${esc(monthName(m))} <span class="num">${y}</span></div>
        <button type="button" class="f-cal__nav" data-f-calnav="1" aria-label="${esc(T('الشهر التالي', 'Next month'))}">${IC.fwd}</button>
      </div>
      <div class="f-cal__grid" role="presentation">
        ${inits.map(d => `<span class="f-cal__w">${esc(d)}</span>`).join('')}
        ${cells}
      </div>
      ${presets ? `<div class="f-presets">${presets.map(pr =>
        `<button type="button" class="f-preset" data-f-preset="${pr.value}">${esc(pr.label)}</button>`).join('')}</div>` : ''}`;
  }

  function datePresets(cfg) {
    if (!cfg.presets) return null;
    if (Array.isArray(cfg.presets)) return cfg.presets;
    const t = todayISO();
    return [
      { label: T('اليوم', 'Today'), value: t },
      { label: T('غدًا', 'Tomorrow'), value: addDays(t, 1) },
      { label: T('بعد أسبوع', 'In a week'), value: addDays(t, 7) }
    ];
  }

  function calFocus(api, iso) {
    api.focusIso = iso;
    const btns = [...api.pop.querySelectorAll('.f-cal__d[data-iso]')];
    if (!btns.length) return;
    btns.forEach(b => { b.tabIndex = -1; });
    let target = api.pop.querySelector('[data-iso="' + iso + '"]');
    if (!target || target.disabled) target = btns.find(b => !b.disabled) || btns[0];
    if (!target) return;
    api.focusIso = target.dataset.iso;
    target.tabIndex = 0;
    target.focus({ preventScroll: true });
  }

  function dateNav(api, delta) {
    let y = api.view.y;
    let m = api.view.m + delta;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    api.view = { y, m };
    const day = Math.min(dparts(api.focusIso).d, new Date(y, m + 1, 0).getDate());
    api.focusIso = isoOf(y, m, day);
    datePaint(api);
    calFocus(api, api.focusIso);
  }

  function datePick(api, iso) {
    api.hidden.value = iso;
    api.input.value = dateShort(iso);
    api.close();
    api.input.focus({ preventScroll: true });
    clearFieldErr(api.input.closest('.f-field'));
    api.hidden.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function dateKey(e, input) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault(); e.stopPropagation();
      dateOpen(input);
      return;
    }
    if (e.key === 'Escape' && input._fPop) {
      e.preventDefault(); e.stopPropagation();
      input._fPop.close();
      input.focus({ preventScroll: true });
    }
  }

  function calKey(e, btn) {
    const pop = btn.closest('.f-cal');
    const api = pop && pop._fApi;
    if (!api) return;

    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      api.close();
      api.input.focus({ preventScroll: true });
      return;
    }
    if (e.key === 'Tab') {
      const f = [...api.pop.querySelectorAll('button:not([disabled])')].filter(n => n.tabIndex >= 0 || n.tagName === 'BUTTON');
      const i = f.indexOf(btn);
      if (i > -1 && f.length) {
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
      return;
    }

    const iso = btn.dataset.iso;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); e.stopPropagation();
      datePick(api, iso);
      return;
    }

    const mul = rtl() ? -1 : 1;
    let next = null;
    if (e.key === 'ArrowLeft') next = addDays(iso, -mul);
    else if (e.key === 'ArrowRight') next = addDays(iso, mul);
    else if (e.key === 'ArrowUp') next = addDays(iso, -7);
    else if (e.key === 'ArrowDown') next = addDays(iso, 7);
    else if (e.key === 'PageUp') next = addDays(iso, -30);
    else if (e.key === 'PageDown') next = addDays(iso, 30);
    else return;

    if ((api.cfg.min && next < api.cfg.min) || (api.cfg.max && next > api.cfg.max)) return;
    e.preventDefault(); e.stopPropagation();
    const p = dparts(next);
    api.view = { y: p.y, m: p.m };
    api.focusIso = next;
    datePaint(api);
    calFocus(api, next);
  }

  /* ---------------- money / stepper / chips / drop wiring ---------------- */
  function moneyNum(s) {
    const v = parseFloat(String(s == null ? '' : s).replace(/,/g, '').replace(/[^\d.\-]/g, ''));
    return isNaN(v) ? 0 : v;
  }
  function moneyFmt(n) {
    if (n == null || n === '' || isNaN(n)) return '';
    const neg = n < 0;
    const s = String(Math.abs(n));
    const parts = s.split('.');
    const g = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + g + (parts[1] != null ? '.' + parts[1] : '');
  }
  function moneyBlur(input) {
    const field = input.closest('.f-field');
    const raw = input.value.replace(/,/g, '').trim();
    if (!raw) { input.value = ''; return; }
    const n = moneyNum(raw);
    if (!n && field && field.dataset.allowZero === '0') { input.value = ''; return; }
    input.value = moneyFmt(n);
  }

  function stepSet(btn, hold) {
    const field = btn.closest('.f-field');
    if (!field) return;
    const hidden = field.querySelector('[data-f-val]');
    const out = field.querySelector('[data-f-stepv]');
    const min = +field.dataset.min;
    const max = +field.dataset.max;
    const step = +field.dataset.step || 1;
    let v = parseFloat(hidden.value);
    if (isNaN(v)) v = min;
    v = hue(v + (+btn.dataset.fStep) * step, min, max);
    hidden.value = v;
    if (out) out.textContent = v;
    field.querySelectorAll('[data-f-step]').forEach(b => {
      b.disabled = +b.dataset.fStep < 0 ? v <= min : v >= max;
    });
  }

  let holdTimer = null;
  let holdRepeat = null;
  function stopHold() {
    clearTimeout(holdTimer);
    clearInterval(holdRepeat);
    holdTimer = holdRepeat = null;
  }

  function chipToggle(chip) {
    const wrap = chip.closest('[data-f-chips]');
    if (!wrap) return;
    const field = chip.closest('.f-field');
    const hidden = field.querySelector('[data-f-val]');
    const max = +field.dataset.max || 0;
    let sel = [];
    try { sel = JSON.parse(hidden.value) || []; } catch (e) { sel = []; }
    const v = chip.dataset.value;
    const on = chip.getAttribute('aria-pressed') === 'true';
    if (on) {
      chip.setAttribute('aria-pressed', 'false');
      sel = sel.filter(x => x !== v);
    } else {
      if (max && sel.length >= max) return;
      chip.setAttribute('aria-pressed', 'true');
      sel.push(v);
    }
    hidden.value = JSON.stringify(sel);
    syncChips(field, sel, max);
    clearFieldErr(field);
    hidden.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function syncChips(field, sel, max) {
    const counter = field.querySelector('[data-f-chipc]');
    if (counter) counter.textContent = sel.length + '/' + max;
    if (!max) return;
    field.querySelectorAll('.f-chip').forEach(c => {
      const on = c.getAttribute('aria-pressed') === 'true';
      c.setAttribute('aria-disabled', !on && sel.length >= max ? 'true' : 'false');
    });
  }

  function dropSet(field, file) {
    if (!field || !file) return;
    const data = { name: file.name, size: file.size, type: file.type };
    field.querySelector('[data-f-val]').value = JSON.stringify(data);
    const zone = field.querySelector('[data-f-drop]');
    const row = field.querySelector('[data-f-droprow]');
    const t = field.querySelector('[data-f-dropt]');
    zone.classList.add('is-filled');
    if (t) t.textContent = T('استبدل الملف', 'Replace file');
    if (!row) {
      const r = document.createElement('div');
      r.className = 'f-drop__f';
      r.setAttribute('data-f-droprow', '');
      r.innerHTML = `<span class="f-drop__n"></span><span class="f-drop__s"></span>
        <button type="button" class="f-drop__x" data-f-droprm aria-label="${esc(T('إزالة', 'Remove'))}">${IC.x}</button>`;
      zone.parentNode.insertBefore(r, zone.nextSibling);
    }
    const out = field.querySelector('[data-f-droprow]');
    out.hidden = false;
    out.querySelector('.f-drop__n').textContent = data.name;
    out.querySelector('.f-drop__s').textContent = bytes(data.size);
    clearFieldErr(field);
  }

  function dropClear(field) {
    const hidden = field.querySelector('[data-f-val]');
    if (hidden) hidden.value = '';
    const zone = field.querySelector('[data-f-drop]');
    const row = field.querySelector('[data-f-droprow]');
    const t = field.querySelector('[data-f-dropt]');
    if (zone) zone.classList.remove('is-filled');
    if (row) row.hidden = true;
    if (t) t.textContent = T('اسحب ملفًا هنا أو اختر', 'Drag a file here or choose');
    const file = field.querySelector('[data-f-file]');
    if (file) file.value = '';
  }

  function bytes(n) {
    if (!n) return '0 B';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(0) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }

  /* ---------------- inline ---------------- */
  function commitInline(el) {
    const cfg = INL.get(el.dataset.fi);
    if (!cfg) return;
    let v = el.value;
    if (cfg.type === 'number' || cfg.type === 'money') v = v === '' ? null : Number(v);
    if (v === el._fCommitted) return;
    el._fCommitted = v;
    if (typeof cfg.onCommit === 'function') cfg.onCommit(v, el);
  }

  /* ---------------- delegated wiring ---------------- */
  document.addEventListener('click', e => {
    const t = e.target;
    if (!t || !t.closest) return;

    const segB = t.closest('.f-seg__b');
    if (segB) {
      const grp = segB.closest('.f-seg');
      grp.querySelectorAll('.f-seg__b').forEach(b =>
        b.setAttribute('aria-pressed', b === segB ? 'true' : 'false'));
      clearFieldErr(segB.closest('.f-field'));
      return;
    }

    const chip = t.closest('[data-f-chips] .f-chip');
    if (chip) {
      if (chip.getAttribute('aria-disabled') === 'true') return;
      chipToggle(chip);
      return;
    }

    const tog = t.closest('[data-f-toggle]');
    if (tog) {
      const on = tog.getAttribute('aria-checked') === 'true';
      tog.setAttribute('aria-checked', on ? 'false' : 'true');
      const s = tog.querySelector('[data-f-tstate]');
      if (s) s.textContent = on ? T('متوقف', 'Off') : T('مفعّل', 'On');
      return;
    }

    const stepB = t.closest('[data-f-step]');
    if (stepB) {
      if (stepB._fSkip) { stepB._fSkip = false; return; }
      stepSet(stepB);
      return;
    }

    const quick = t.closest('[data-f-quick]');
    if (quick) {
      const field = quick.closest('.f-field');
      const input = field.querySelector('[data-f-money]');
      let v = String(quick.dataset.v || '');
      if (v.indexOf('%') > -1) v = String(moneyNum(input.value) * parseFloat(v) / 100);
      input.value = moneyFmt(moneyNum(v));
      clearFieldErr(field);
      input.focus({ preventScroll: true });
      return;
    }

    const cbo = t.closest('[data-f-combo]');
    if (cbo) { comboOpen(cbo); return; }

    const dIn = t.closest('[data-f-date]');
    if (dIn) { dateOpen(dIn); return; }

    const cbBtn = t.closest('[data-f-combobtn]');
    if (cbBtn) {
      const input = cbBtn.closest('.f-combo').querySelector('[data-f-combo]');
      if (input) { comboOpen(input); input.focus({ preventScroll: true }); }
      return;
    }

    const opt = t.closest('.f-opt[data-i]');
    if (opt) {
      const pop = opt.closest('.f-pop');
      const api = pop && pop._fApi;
      if (api) comboPick(api, +opt.dataset.i);
      return;
    }

    const calDay = t.closest('.f-cal__d[data-iso]');
    if (calDay) {
      const api = calDay.closest('.f-cal')._fApi;
      if (api) datePick(api, calDay.dataset.iso);
      return;
    }
    const calNav = t.closest('[data-f-calnav]');
    if (calNav) {
      const api = calNav.closest('.f-cal')._fApi;
      if (api) dateNav(api, +calNav.dataset.fCalnav);
      return;
    }
    const preset = t.closest('[data-f-preset]');
    if (preset) {
      const api = preset.closest('.f-cal')._fApi;
      if (api) datePick(api, preset.dataset.fPreset);
      return;
    }

    const dropZone = t.closest('[data-f-drop]');
    if (dropZone) {
      const file = dropZone.closest('.f-field').querySelector('[data-f-file]');
      if (file) file.click();
      return;
    }
    const dropRm = t.closest('[data-f-droprm]');
    if (dropRm) { dropClear(dropRm.closest('.f-field')); return; }

    const empBtn = t.closest('[data-f-emp]');
    if (empBtn) {
      const cfg = EMP.get(empBtn.dataset.fEmp);
      if (cfg && typeof cfg.onAction === 'function') cfg.onAction();
      return;
    }
  });

  document.addEventListener('input', e => {
    const t = e.target;
    if (!t || !t.matches) return;

    if (t.tagName === 'TEXTAREA') {
      const f = t.closest('.f-field');
      const c = f && f.querySelector('[data-f-count]');
      if (c) c.textContent = t.value.length + (t.maxLength > 0 ? '/' + t.maxLength : '');
    }

    if (t.matches('[data-f-combo]')) {
      const cfg = REG.get(t.id);
      if (!cfg) return;
      if (!t._fPop) comboOpen(t);
      if (cfg.searchable && t._fPop) { t._fPop.typed = true; comboRender(t._fPop); }
    }

    if (t.matches('.f-ctl, .f-chip, .f-inline')) clearFieldErr(t.closest('.f-field'));
  });

  document.addEventListener('focusin', e => {
    const t = e.target;
    if (!t || !t.matches) return;
    if (t.matches('[data-f-money]')) t.value = t.value.replace(/,/g, '');
    if (t.matches('[data-fi]') && t._fCommitted === undefined) t._fCommitted = t.value;
  });

  document.addEventListener('focusout', e => {
    const t = e.target;
    if (!t || !t.matches) return;
    if (t.matches('[data-f-money]')) moneyBlur(t);
    if (t.matches('[data-fi]')) commitInline(t);
  });

  /* file pickers */
  document.addEventListener('change', e => {
    const t = e.target;
    if (t && t.matches && t.matches('[data-f-file]')) {
      const f = t.files && t.files[0];
      if (f) dropSet(t.closest('.f-field'), f);
    }
  });

  /* drag + drop, one target at a time */
  document.addEventListener('dragover', e => {
    const z = e.target.closest && e.target.closest('[data-f-drop]');
    if (!z) return;
    e.preventDefault();
    z.classList.add('is-over');
  });
  document.addEventListener('dragleave', e => {
    const z = e.target.closest && e.target.closest('[data-f-drop]');
    if (!z) return;
    if (!z.contains(e.relatedTarget)) z.classList.remove('is-over');
  });
  document.addEventListener('drop', e => {
    const z = e.target.closest && e.target.closest('[data-f-drop]');
    if (!z) return;
    e.preventDefault();
    z.classList.remove('is-over');
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) dropSet(z.closest('.f-field'), f);
  });

  /* long press on the stepper */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('[data-f-step]');
    if (!b || b.disabled) return;
    stopHold();
    holdTimer = setTimeout(() => {
      b._fSkip = true;
      holdRepeat = setInterval(() => stepSet(b, true), 90);
    }, 450);
  }, true);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev =>
    document.addEventListener(ev, stopHold, true));
  window.addEventListener('blur', stopHold);

  /* close popovers on an outside press */
  document.addEventListener('pointerdown', e => {
    if (!POPS.size) return;
    [...POPS].forEach(p => {
      if (!p.pop.contains(e.target) && !p.anchor.contains(e.target)) p.close();
    });
  }, true);

  /* keep focus in the listbox while clicking an option */
  document.addEventListener('mousedown', e => {
    if (e.target.closest && e.target.closest('.f-pop,.f-cal')) e.preventDefault();
  }, true);

  /* one capture-phase keymap so a popover wins over the sheet */
  document.addEventListener('keydown', e => {
    const t = e.target;
    if (!t || !t.matches) return;

    if (t.matches('[data-f-combo]')) { comboKey(e, t); return; }
    if (t.matches('[data-f-date]')) { dateKey(e, t); return; }
    if (t.matches('.f-cal__d[data-iso]')) { calKey(e, t); return; }

    if (t.matches('[data-fi]')) {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitInline(t);
        t.blur();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        t.value = t._fCommitted == null ? '' : t._fCommitted;
        t.blur();
        return;
      }
    }

    if (t.matches('[data-f-drop]') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      t.click();
      return;
    }

    if (e.key === 'Escape' && closeAllPops()) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  /* ---------------- small shared utils ---------------- */
  function initials(s) {
    return String(s || '').trim().split(/\s+/).slice(0, 2).map(w => w.charAt(0)).join('');
  }
  function safe(fn, arg) {
    if (typeof fn !== 'function') return {};
    try { return fn(arg) || {}; } catch (e) { console.error(e); return {}; }
  }
  function rootEl(id) {
    let el = document.getElementById(id);
    if (el) return el;
    el = document.createElement('div');
    el.id = id;
    if (id === 'overlayRoot') el.className = 'overlay';
    else {
      el.className = 'toasts';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
    }
    document.body.appendChild(el);
    return el;
  }

  /* ---------------- public ---------------- */
  return {
    text, textarea, seg, combo, date, money, stepper, chips, toggle, drop,
    sheet, confirm: confirmSheet, inline, undo, bulkBar, empty,
    errors, clearErrors, read
  };
})();
