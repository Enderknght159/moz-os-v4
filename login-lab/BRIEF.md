# Login Lab — shared brief

Five standalone samples of the MOZ OS login page. Each file is a complete page,
opens from `file://`, and is judged side by side. Nothing here touches the live
login or the v4 app.

## Shared content

- Wordmark: `MOZ` + `OS` (the OS can be small caps/micro).
- Arabic headline: `ادخل.` (the sample may make the wordmark the hero, but the
  Arabic line must remain present and readable).
- Email field, password field, one primary submit action.
- Three demo role choices: `مالك الوكالة`, `مدير الحساب`, `مدير الجهة`.
- Caption, small: `Unleashing potential. / Creating impact.`
- A small top-corner label: `01 / LETTERPRESS`, etc., and a link back to
  `./index.html` labelled `المعمل`.

## Tokens (must match v4)

```
--paper:#F1F0EC; --paper-2:#E8E7E1; --paper-3:#DEDDD6;
--sand:#C9CAD9; --ink:#0B0B0B; --ink-2:#141414;
--ink-soft:#57564F; --ink-faint:#6B6A63;
--on-dark:#F1F0EC; --on-dark-soft:#A9A8A2;
--line:rgba(11,11,11,.14);
--violet:#7546F0; --lime:#D8FB5A; --red:#C33A26;
--spectrum:linear-gradient(90deg,#1F6B5B 0%,#7FB03C 22%,#EFC53C 42%,#EF652F 62%,#DE3A6B 80%,#8457F5 100%);
--font-ar:'Alexandria',system-ui,sans-serif;
--font-num:'Poppins','Alexandria',system-ui,sans-serif;
```

Fonts: link `../fonts/fonts.css` (do not fetch Google Fonts).
No external network, no CDN, no build step.

## The one rule

**The spectrum belongs to the arrow.** No spectral borders, blobs, glows,
gradient headlines or coloured buttons. Everything else is paper, ink, sand,
graphite. If an effect needs a “filament” or “foil”, it is ink/sand until it
becomes the arrow.

## Login behaviour

- Real inputs with labels, `autocomplete`, focus-visible, Enter submits.
- Submit calls `preventDefault()`, plays the transition, then shows a small
  `تم الدخول — أعد المحاولة` replay control. No backend, no navigation.
- Role buttons are selectable and visibly pressed.
- The page must work at 1440×960 and 390×844 with no horizontal overflow.
- `prefers-reduced-motion: reduce`: all decorative motion stops; the form and
  submit still work; the transition becomes a short fade.
- If WebGL fails, the page must fall back to a static mark/layout.
- Keep total page weight low (no libraries except Three.js for the one 3D
  sample). Cap DPR at 2.

## File contract

Write only your assigned file under `docs/prototype-v4/login-lab/`.
Do not modify shared CSS, the v4 app, or another sample.

Test with Playwright at
`C:/Users/HADI/Work/MOZ/MOZ - OS/e2e/node_modules/@playwright/test`
against `file:///C:/Users/HADI/Work/MOZ/MOZ%20-%20OS/docs/prototype-v4/login-lab/<file>`.
Check: no console errors, no overflow, focus order, reduced motion, 390px,
submit transition, replay.
