/* ============================================================
   MOZ OS v4 — fallback
   Loaded last. A missing screen never becomes a white page or a 404:
   it renders a quiet, honest empty state instead. Real modules win.
   ============================================================ */
(function () {
  const names = ['today','content','calendar','plan','reports','requests','money','team'];
  names.forEach(name => {
    if (VIEWS[name]) return;
    VIEWS[name] = function () {
      const s = SCREEN[name];
      return {
        html: `${pageHead({
          title: s ? L(s.title) : name,
          lead: T('هذه الشاشة قيد التركيب. بقية المساحة تعمل.','This screen is still being assembled. The rest of the space works.')
        })}
        <div class="v4-empty">
          <b>${T('لا شيء لعرضه بعد.','Nothing to show yet.')}</b>
          <span>${T('جرّب شاشة أخرى أو بدّل النطاق.','Try another screen or switch scope.')}</span>
          <div class="row row-wrap" style="gap:8px;margin-block-start:8px">
            <a class="btn btn--sm" href="#/today">${T('اليوم','Today')}</a>
            <button class="btn btn--sm btn--ghost" data-act="scope">${T('بدّل النطاق','Switch scope')}</button>
          </div>
        </div>`
      };
    };
  });
})();
