/* ============================================================
   lock.js — a view lock for the published prototype.
   Runs before the body paints, hides the app until the password
   matches, and remembers the unlock for the tab only.
   Not a security boundary: a static build ships its source.
   ============================================================ */
(function () {
  const host = location.hostname;
  if (location.protocol === 'file:' || host === 'localhost' || host === '127.0.0.1' || host === '') return;

  const KEY = 'moz-v4-unlocked';
  const SHA = 'b3a07f7d1c4399ca947dd88e1052d2c98652fe22fcdd77d3f13d944696a162c2';
  const FNV = 'e8dae058';
  const root = document.documentElement;

  let open = false;
  try { open = sessionStorage.getItem(KEY) === '1'; } catch (e) {}
  if (open) return;

  root.classList.add('is-locked');
  const style = document.createElement('style');
  style.textContent = `
    html.is-locked{overflow:hidden;background:#F1F0EC}
    html.is-locked body{visibility:hidden}
    html.is-locked .lock{visibility:visible}
    .lock{
      position:fixed;inset:0;z-index:9999;display:grid;place-items:center;
      background:#F1F0EC;color:#0B0B0B;padding:24px;
      font-family:'Alexandria',system-ui,-apple-system,'Segoe UI',sans-serif;
      -webkit-font-smoothing:antialiased;
    }
    .lock *{box-sizing:border-box}
    .lock__in{width:100%;max-width:392px}
    .lock__mark{display:flex;align-items:baseline;gap:8px;margin-block-end:52px}
    .lock__mark b{font-size:19px;font-weight:800;letter-spacing:-.02em;line-height:1}
    .lock__mark span{font-family:'Poppins',system-ui,sans-serif;font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:#6B6B6B}
    .lock__h{font-size:clamp(28px,4vw,36px);font-weight:600;letter-spacing:-.03em;line-height:1.1;margin:0 0 10px}
    .lock__p{font-size:14px;line-height:1.7;color:#3A3A3A;margin:0 0 28px;max-width:34ch}
    .lock__row{display:flex;gap:8px;align-items:stretch}
    .lock__f{
      flex:1;min-width:0;height:52px;padding:0 14px;border-radius:10px;
      background:#fff;border:1px solid #D8D6CF;color:#0B0B0B;
      font:400 15px/1 'Alexandria',system-ui,sans-serif;outline:none;direction:ltr;
    }
    .lock__f:focus-visible{border-color:#8457F5;box-shadow:0 0 0 3px rgba(132,87,245,.16)}
    .lock__b{
      flex:none;height:52px;padding:0 20px;border:0;border-radius:10px;cursor:pointer;
      background:#0B0B0B;color:#F1F0EC;font:600 14px/1 'Alexandria',system-ui,sans-serif;
      transition:background-color .16s ease,transform .16s ease;
    }
    .lock__b:hover{background:#1d1d1d}
    .lock__b:active{transform:translateY(1px)}
    .lock__e{margin:12px 0 0;min-height:18px;font-size:12.5px;color:#DE3A6B}
    .lock__f:dir(ltr){font-family:'Poppins',system-ui,sans-serif;letter-spacing:.02em}
    .lock__foot{margin-block-start:44px;display:flex;justify-content:space-between;gap:16px;
      font-family:'Poppins',system-ui,sans-serif;font-size:10.5px;letter-spacing:.06em;color:#6B6B6B}
    .lock__s{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%)}
    @media (max-width:420px){.lock__foot{flex-direction:column;gap:6px}}
  `;
  root.appendChild(style);

  function render() {
    const el = document.createElement('div');
    el.className = 'lock';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'lockTitle');
    el.innerHTML = `
      <form class="lock__in" novalidate>
        <div class="lock__mark"><b>MOZ</b><span>OS · v4</span></div>
        <h1 class="lock__h" id="lockTitle">هذا النموذج محمي.</h1>
        <p class="lock__p">أدخل كلمة المرور لفتح العرض. تبقى مفتوحة في هذا التاب فقط حتى تُغلقه.</p>
        <label class="lock__s" for="lockPass">كلمة المرور</label>
        <div class="lock__row">
          <input class="lock__f" id="lockPass" type="password" autocomplete="current-password" placeholder="Password" dir="ltr" spellcheck="false" autofocus />
          <button class="lock__b" type="submit">افتح</button>
        </div>
        <p class="lock__e" role="status" aria-live="polite"></p>
        <div class="lock__foot"><span>Prototype · demo data only</span><span>MOZ Agency · 2026</span></div>
      </form>`;
    document.body.appendChild(el);

    const form = el.querySelector('form');
    const input = el.querySelector('#lockPass');
    const err = el.querySelector('.lock__e');
    setTimeout(() => input.focus(), 30);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const v = input.value;
      const ok = await matches(v);
      if (!ok) {
        err.textContent = 'كلمة المرور غير صحيحة.';
        input.select();
        el.animate(
          [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }],
          { duration: 220, easing: 'ease-out' }
        );
        return;
      }
      try { sessionStorage.setItem(KEY, '1'); } catch (e2) {}
      root.classList.remove('is-locked');
      el.remove();
    });
  }

  function matches(v) {
    if (!v) return Promise.resolve(false);
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))
        .then(buf => hex(new Uint8Array(buf)) === SHA)
        .catch(() => fnv(v) === FNV);
    }
    return Promise.resolve(fnv(v) === FNV);
  }
  function hex(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
    return s;
  }
  function fnv(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16);
  }

  if (document.body) render();
  else document.addEventListener('DOMContentLoaded', render);
})();
