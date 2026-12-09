/* ============================================================
   i18n — Arabic first, English on the same document
   Every visible string is written at the point of use: T('عربي','English')
   Data strings are pairs: S('عربي','English') and read with L(pair).
   ============================================================ */

const LANG_KEY = 'moz.v4.lang.v2';
const I18N = {
  lang: (function () {
    try { return localStorage.getItem(LANG_KEY) === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; }
  })(),
  dir: 'rtl'
};
I18N.dir = I18N.lang === 'ar' ? 'rtl' : 'ltr';

const T = (ar, en) => (I18N.lang === 'ar' ? ar : en);
const S = (ar, en) => ({ ar, en });
const L = v => {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  return v[I18N.lang] != null ? v[I18N.lang] : (v.ar || '');
};

const NF = new Intl.NumberFormat('en-US');
const num = n => NF.format(Math.round(n));
const money = n => (n < 0 ? '−' : '') + NF.format(Math.abs(Math.round(n))) + '$';
const pct = n => Math.round(n) + '%';

const AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const EN_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const AR_DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const EN_DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function dparts(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return { y, m: (m || 1) - 1, d: d || 1 };
}
const dateShort = iso => { const p = dparts(iso); return T(`${p.d} ${AR_MONTHS[p.m]}`, `${p.d} ${EN_MONTHS[p.m]}`); };
const dateLong = iso => { const p = dparts(iso); return T(`${p.d} ${AR_MONTHS[p.m]} ${p.y}`, `${p.d} ${EN_MONTHS[p.m]} ${p.y}`); };
const dayName = iso => { const p = dparts(iso); const dt = new Date(p.y, p.m, p.d); return T(AR_DAYS[dt.getDay()], EN_DAYS[dt.getDay()]); };
const AR_DAY_INIT = ['ح','ن','ث','ر','خ','ج','س'];
const EN_DAY_INIT = ['S','M','T','W','T','F','S'];
const dayInitial = iso => { const p = dparts(iso); const dt = new Date(p.y, p.m, p.d); return T(AR_DAY_INIT[dt.getDay()], EN_DAY_INIT[dt.getDay()]); };
const monthName = m => T(AR_MONTHS[m], EN_MONTHS[m]);

const WHEN = {
  today: () => T('اليوم', 'today'),
  tomorrow: () => T('غدًا', 'tomorrow'),
  inDays: n => T(`بعد ${n} أيام`, `in ${n} days`),
  left: n => T(`تبقّى ${n}`, `${n} left`),
  hours: n => T(`${n} ساعة`, `${n}h`)
};

function setLang(next) {
  I18N.lang = next === 'en' ? 'en' : 'ar';
  I18N.dir = I18N.lang === 'ar' ? 'rtl' : 'ltr';
  try { localStorage.setItem(LANG_KEY, I18N.lang); } catch (e) {}
  document.documentElement.lang = I18N.lang;
  document.documentElement.dir = I18N.dir;
  document.title = T('MOZ OS v4 — مساحة الحملة', 'MOZ OS v4 — the campaign workspace');
}
setLang(I18N.lang);
