/* ============================================================
   MOZ OS v3 — data
   Shapes mirror the 46 canonical tables. Every string is a pair.
   ============================================================ */

const CAPS = ['portfolio.read','client.read','client.write','plan.read','plan.write','content.write',
  'production.read','production.write','asset.upload','approval.internal','approval.client','publish.manage',
  'shoots.read','shoots.write','finance.read','finance.write','contract.read','billing.read',
  'members.read','members.write','roles.write','invite.create','audit.read','ads.manage'];

const ROLE_SEEDS = [
  { id:'RL1', key:'owner', door:'owner', initial:'م',
    ar:'مالك الوكالة', en:'Agency owner',
    scope:S('كل العملاء','all clients'), first:'/portfolio',
    caps:['portfolio.read','client.read','client.write','plan.read','plan.write','content.write','production.read','production.write','asset.upload','approval.internal','approval.client','publish.manage','shoots.read','shoots.write','finance.read','finance.write','contract.read','billing.read','members.read','members.write','roles.write','invite.create','audit.read','ads.manage'],
    sees:S('كل شيء: العملاء، الفريق، المال، الخزينة، الربحية','everything: clients, team, money, cash, P&L'),
    blocked:S('لا شيء','nothing') },
  { id:'RL2', key:'account_manager', door:'team', initial:'ن',
    ar:'مدير الحساب', en:'Account manager',
    scope:S('العملاء المُسندون','assigned clients'), first:'/portfolio',
    caps:['portfolio.read','client.read','client.write','plan.read','plan.write','content.write','production.read','production.write','approval.internal','publish.manage','shoots.read','shoots.write','contract.read','audit.read','ads.manage'],
    sees:S('العملاء، الخطة، الاعتمادات، الإنتاج، التصوير، العقد','clients, plan, approvals, production, shoots, contract'),
    blocked:S('الخزينة، الربحية، الرواتب، إعدادات الفريق','cash, P&L, payroll, team settings') },
  { id:'RL3', key:'team_lead', door:'team', initial:'ق',
    ar:'قائد الفريق', en:'Team lead',
    scope:S('العملاء المُسندون','assigned clients'), first:'/approvals',
    caps:['client.read','plan.read','plan.write','production.read','production.write','approval.internal','shoots.read'],
    sees:S('الطوابير، المراجعة الداخلية، توزيع المهام','queues, internal review, assignment'),
    blocked:S('المال كله','all money') },
  { id:'RL4', key:'designer_editor', door:'team', initial:'ت',
    ar:'مصمم / مونتير', en:'Designer / editor',
    scope:S('مهامه','own tasks'), first:'/production',
    caps:['plan.read','production.read','production.write','asset.upload'],
    sees:S('المهام، النسخ، الأصول','tasks, versions, assets'),
    blocked:S('كتابة المحتوى، المال، الاعتماد','content writing, money, approval') },
  { id:'RL5', key:'photographer', door:'team', initial:'ص',
    ar:'مصور', en:'Photographer',
    scope:S('جلساته','own shoots'), first:'/shoots',
    caps:['plan.read','production.read','production.write','asset.upload','shoots.read','shoots.write'],
    sees:S('جلسات التصوير، المهام، رفع الأصول','shoots, tasks, uploads'),
    blocked:S('المحتوى، المال، الاعتماد','content, money, approval') },
  { id:'RL6', key:'publisher', door:'team', initial:'ن',
    ar:'ناشر', en:'Publisher',
    scope:S('المعتمد فقط','approved only'), first:'/production',
    caps:['plan.read','publish.manage','production.read'],
    sees:S('المعتمد، المواعيد، النشر','approved, schedules, publishing'),
    blocked:S('المسودات، المال، الاعتماد','drafts, money, approval') },
  { id:'RL7', key:'client_admin', door:'client', initial:'م',
    ar:'مدير الجهة', en:'Client admin',
    scope:S('جهته','own workspace'), first:'/dashboard',
    caps:['client.read','plan.read','production.read','approval.client','shoots.read','billing.read','members.read','members.write','roles.write','invite.create'],
    sees:S('هذا الشهر، الخطة، المنشور، التقارير، الفاتورة، الفريق','month, plan, published, reports, invoice, team'),
    blocked:S('الهامش، الملاحظات الداخلية، الإنتاج الداخلي','margin, internal notes, internal production') },
  { id:'RL8', key:'client_staff', door:'client', initial:'ع',
    ar:'موظف الجهة', en:'Client staff',
    scope:S('جهته وخطته','own workspace and plan'), first:'/dashboard',
    caps:['client.read','plan.read','production.read','approval.client'],
    sees:S('هذا الشهر، الخطة، الاعتمادات، المنشور','month, plan, approvals, published'),
    blocked:S('أي رقم مالي','any money figure') },
  { id:'RL9', key:'field_team', door:'client', initial:'ف',
    ar:'فريق ميداني', en:'Field team',
    scope:S('مهامه','own tasks'), first:'/shoots',
    caps:['production.read','production.write','asset.upload','shoots.read'],
    sees:S('جلسات اليوم، المهام، رفع الأصول','today\'s shoots, tasks, uploads'),
    blocked:S('المحتوى، المال، الاعتماد','content, money, approval') }
];

const ROLES = ROLE_SEEDS.map(r => ({ ...r, caps: new Set(r.caps) }));
const ROLE = Object.fromEntries(ROLES.map(r => [r.key, r]));

const DOORS = {
  owner: { ar:'باب المالك', en:'Owner door', hint:S('المالك وحده يرى المال كله.','The owner alone sees all the money.') },
  team: { ar:'باب الفريق', en:'Team door', hint:S('ما تراه يتحدّد بنطاقك، لا بمزاجك.','What you see is set by your scope.') },
  client: { ar:'باب العميل', en:'Client door', hint:S('لا أرقام داخلية، ولا ملاحظات عنك.','No internal numbers, no notes about you.') }
};

/* ---------- screens ---------- */
const SCREENS = [
  { id:'portfolio', path:'/portfolio', door:'agency', icon:'grid', group:S('الوكالة','Agency'),
    title:S('المحفظة','Portfolio'), roles:['owner','account_manager'] },
  { id:'client', path:'/clients/c1', door:'agency', icon:'building', group:S('الوكالة','Agency'),
    title:S('غرفة العميل','Client room'), roles:['owner','account_manager','team_lead'], hidden:true },
  { id:'engagement', path:'/engagement', door:'agency', icon:'file', group:S('الوكالة','Agency'),
    title:S('العقد والحصص','Contract & quota'), roles:['owner','account_manager','team_lead'] },
  { id:'production', path:'/production', door:'agency', icon:'layers', group:S('الوكالة','Agency'),
    title:S('الإنتاج','Production'), roles:['owner','account_manager','team_lead','designer_editor','photographer','publisher'] },
  { id:'approvals', path:'/approvals', door:'agency', icon:'check', group:S('الوكالة','Agency'),
    title:S('الاعتمادات','Approvals'), roles:['owner','account_manager','team_lead'] },
  { id:'shoots', path:'/shoots', door:'agency', icon:'calendar', group:S('الوكالة','Agency'),
    title:S('التصوير','Shoots'), roles:['owner','account_manager','photographer'] },
  { id:'billing', path:'/billing', door:'agency', icon:'wallet', group:S('المال','Money'),
    title:S('المال','Money'), roles:['owner','account_manager'] },
  { id:'cash', path:'/cash', door:'agency', icon:'coins', group:S('المال','Money'),
    title:S('الخزينة','Daily cash'), roles:['owner'] },
  { id:'pnl', path:'/pnl', door:'agency', icon:'trend', group:S('المال','Money'),
    title:S('الربحية','Profitability'), roles:['owner'] },

  { id:'dashboard', path:'/dashboard', door:'client', icon:'grid', group:S('شهري','This month'),
    title:S('هذا الشهر','This month'), roles:['client_admin','client_staff','field_team'] },
  { id:'plan', path:'/plan', door:'client', icon:'check', group:S('شهري','This month'),
    title:S('الخطة والاعتمادات','Plan & approvals'), roles:['client_admin','client_staff'] },
  { id:'published', path:'/published', door:'client', icon:'play', group:S('شهري','This month'),
    title:S('المنشور','Published'), roles:['client_admin','client_staff'] },
  { id:'reports', path:'/reports', door:'client', icon:'trend', group:S('شهري','This month'),
    title:S('التقارير','Reports'), roles:['client_admin','client_staff'] },
  { id:'shoots-client', path:'/shoots', door:'client', icon:'calendar', group:S('حسابك','Your account'),
    title:S('التصوير','Shoots'), roles:['client_admin','client_staff','field_team'] },
  { id:'billing-client', path:'/billing', door:'client', icon:'wallet', group:S('حسابك','Your account'),
    title:S('العقد والفاتورة','Contract & invoice'), roles:['client_admin'] },
  { id:'users', path:'/users', door:'client', icon:'users', group:S('حسابك','Your account'),
    title:S('فريقك','Your team'), roles:['client_admin'] },

  { id:'settings', path:'/settings', door:'both', icon:'settings', group:S('عام','General'),
    title:S('الإعدادات','Settings'), roles:['*'] },
  { id:'account', path:'/account', door:'both', icon:'account', group:S('عام','General'),
    title:S('الحساب','Account'), roles:['*'], hidden:true },
  { id:'item', path:'/item/i01', door:'both', icon:'file', group:S('عام','General'),
    title:S('لوحة العنصر','Item'), roles:['*'], hidden:true },
  { id:'invite', path:'/invite/8f3a2c', door:'both', icon:'mail', group:S('عام','General'),
    title:S('الدعوة','Invitation'), roles:['*'], hidden:true },

  /* v4 — one shell, eight destinations. The old entries above stay only so
     the reused deep views and their actions keep a stable vocabulary. */
  { id:'today', path:'/today', door:'both', icon:'grid', group:S('العمل','Work'),
    title:S('اليوم','Today'), roles:['owner','account_manager','team_lead','designer_editor','photographer','publisher','client_admin','client_staff','field_team'] },
  { id:'content', path:'/content', door:'both', icon:'layers', group:S('العمل','Work'),
    title:S('المحتوى','Content'), roles:['owner','account_manager','team_lead','designer_editor','photographer','publisher','client_admin','client_staff','field_team'] },
  { id:'calendar', path:'/calendar', door:'both', icon:'calendar', group:S('العمل','Work'),
    title:S('التقويم','Calendar'), roles:['owner','account_manager','team_lead','designer_editor','photographer','publisher','client_admin','client_staff','field_team'] },
  { id:'plan', path:'/plan', door:'both', icon:'file', group:S('التخطيط','Planning'),
    title:S('الخطة','Plan'), roles:['owner','account_manager','team_lead','client_admin','client_staff'] },
  { id:'reports', path:'/reports', door:'both', icon:'trend', group:S('المتابعة','Tracking'),
    title:S('التقارير','Reports'), roles:['owner','account_manager','team_lead','client_admin','client_staff'] },
  { id:'requests', path:'/requests', door:'both', icon:'mail', group:S('المتابعة','Tracking'),
    title:S('الطلبات','Requests'), roles:['owner','account_manager','team_lead','client_admin','client_staff'] },
  { id:'money', path:'/money', door:'both', icon:'wallet', group:S('المال','Money'),
    title:S('المال','Money'), roles:['owner','client_admin'] },
  { id:'team', path:'/team', door:'both', icon:'users', group:S('النظام','System'),
    title:S('الفريق','Team'), roles:['owner','client_admin'] },
  { id:'clients', path:'/clients', door:'both', icon:'building', group:S('العملاء','Clients'),
    title:S('العملاء','Clients'), roles:['owner','account_manager'], hidden:true }
];
const SCREEN = Object.fromEntries(SCREENS.map(s => [s.id, s]));
const screenRoles = s => (s.roles[0] === '*' ? ROLES.map(r => r.key) : s.roles);
function canSee(roleKey, screenId) {
  const s = SCREEN[screenId], r = ROLE[roleKey];
  if (!s || !r) return false;
  if (s.door === 'agency' && r.door === 'client') return false;
  if (s.door === 'client' && r.door !== 'client') return false;
  return screenRoles(s).includes(roleKey);
}

/* the rail keeps four destinations; the rest arrive through content */
const NAV = {
  owner: ['portfolio','approvals','billing','cash','pnl'],
  account_manager: ['portfolio','production','approvals','shoots','billing'],
  team_lead: ['portfolio','approvals','production','shoots','engagement'],
  designer_editor: ['production','approvals'],
  photographer: ['shoots','production'],
  publisher: ['production','approvals'],
  client_admin: ['dashboard','plan','published','reports','users'],
  client_staff: ['dashboard','plan','published','reports'],
  field_team: ['shoots','production']
};

/* v4: one shell, destination × scope. The rail is the same eight ids for
   every role; canSee decides which ones exist for that role. */
const V4_NAV = ['today','content','calendar','plan','reports','requests','money','team'];
const V4_AGENCY_ROLES = ['owner','account_manager','team_lead','designer_editor','photographer','publisher'];
function v4IsAgency(roleKey) { return V4_AGENCY_ROLES.indexOf(roleKey) > -1; }
function v4NavFor(roleKey) { return V4_NAV.filter(id => canSee(roleKey, id)); }

/* ---------- status ---------- */
const STATUS = {
  draft:{ t:S('مسودة','Draft'), tone:'neutral' },
  writing:{ t:S('كتابة','Writing'), tone:'neutral' },
  production:{ t:S('إنتاج','Production'), tone:'neutral' },
  internal:{ t:S('مراجعة داخلية','Internal review'), tone:'violet' },
  client_review:{ t:S('عند العميل','With client'), tone:'amber' },
  approved:{ t:S('معتمد','Approved'), tone:'green' },
  scheduled:{ t:S('مجدول','Scheduled'), tone:'neutral' },
  published:{ t:S('منشور','Published'), tone:'green' },
  changes:{ t:S('يحتاج تعديل','Changes'), tone:'amber' },
  rejected:{ t:S('مرفوض','Rejected'), tone:'red' },
  blocked:{ t:S('متوقف','Blocked'), tone:'red' },
  todo:{ t:S('بالانتظار','To do'), tone:'neutral' },
  doing:{ t:S('قيد التنفيذ','In progress'), tone:'violet' },
  delivered:{ t:S('مسلّم','Delivered'), tone:'neutral' },
  accepted:{ t:S('مقبول','Accepted'), tone:'green' },
  planned:{ t:S('مخطط','Planned'), tone:'neutral' },
  done:{ t:S('تم','Done'), tone:'green' },
  sent:{ t:S('مرسلة','Sent'), tone:'neutral' },
  partial:{ t:S('مدفوعة جزئيًا','Part paid'), tone:'amber' },
  paid:{ t:S('مسددة','Paid'), tone:'green' },
  overdue:{ t:S('متأخرة','Overdue'), tone:'red' },
  active:{ t:S('نشط','Active'), tone:'green' },
  paused:{ t:S('موقوف','Paused'), tone:'red' },
  open:{ t:S('مفتوح','Open'), tone:'amber' },
  resolved:{ t:S('مغلق','Resolved'), tone:'neutral' },
  pending:{ t:S('بانتظار القبول','Pending'), tone:'amber' },
  invited:{ t:S('مدعو','Invited'), tone:'amber' },
  suspended:{ t:S('موقوف','Suspended'), tone:'red' },
  archived:{ t:S('مؤرشف','Archived'), tone:'neutral' },
  expired:{ t:S('منتهٍ','Expired'), tone:'neutral' },
  revoked:{ t:S('ملغى','Revoked'), tone:'red' },
  removed:{ t:S('مُزال','Removed'), tone:'neutral' },
  received:{ t:S('مستلم','Received'), tone:'amber' },
  in_progress:{ t:S('قيد التنفيذ','In progress'), tone:'violet' },
  declined:{ t:S('مرفوض','Declined'), tone:'red' },
  canceled:{ t:S('ملغى','Canceled'), tone:'neutral' }
};

/* ---------- clients ---------- */
const DB = {
  today:'2026-12-02',
  period:S('ديسمبر 2026','December 2026'),
  month:11,
  dayOfMonth:2,
  daysInMonth:31
};

const CLIENTS = {
  c1:{ id:'c1', name:S('النادي الصيفي','Summer Club'), tag:'SC', sector:S('رياضة وترفيه','Sport & leisure'),
    engagement:{ status:'active', fee:2400, quota:31, used:21, reelsMin:8, reelsPlanned:7, daysLeft:5 },
    waitingUs:5, waitingThem:0, risk:'low',
    owner:'نورة', contact:S('سارة العتيبي','Sara Alotaibi'), since:'2025-03',
    note:S('الحملة الصيفية توقفت أسبوعًا بسبب فيديو واحد.','The summer campaign stalled a week over one video.'),
    payment:{ status:'sent', amount:180, days:9 } },
  c2:{ id:'c2', name:S('عيادة ريف','Reef Clinic'), tag:'RF', sector:S('صحة','Health'),
    engagement:{ status:'active', fee:3000, quota:24, used:18, reelsMin:4, reelsPlanned:4, daysLeft:12 },
    waitingUs:0, waitingThem:1, risk:'low',
    owner:'نورة', contact:S('د. ليان','Dr. Layan'), since:'2025-08',
    note:S('مواعيد التصوير هي العنق الوحيد.','Shoot slots are the only bottleneck.'),
    payment:{ status:'sent', amount:300, days:2 } },
  c3:{ id:'c3', name:S('مطعم بيت الياسمين','Jasmine House'), tag:'JH', sector:S('مطاعم','Food'),
    engagement:{ status:'paused', fee:1800, quota:20, used:12, reelsMin:6, reelsPlanned:2, daysLeft:9 },
    waitingUs:0, waitingThem:0, risk:'high',
    owner:'نورة', contact:S('أبو ياسر','Abu Yaser'), since:'2025-11',
    note:S('فاتورة متأخرة 9 أيام — التسليم موقوف حتى التسوية.','Invoice 9 days late — delivery paused until it clears.'),
    payment:{ status:'overdue', amount:180, days:9 } },
  c4:{ id:'c4', name:S('متجر لونا','Luna Store'), tag:'LU', sector:S('تجارة','Retail'),
    engagement:{ status:'active', fee:1200, quota:16, used:9, reelsMin:2, reelsPlanned:2, daysLeft:18 },
    waitingUs:2, waitingThem:0, risk:'low',
    owner:'نورة', contact:S('لينا','Lina'), since:'2026-06',
    note:S('أول شهر مستقر بعد نقل الخدمة.','First steady month since the handover.'),
    payment:{ status:'paid', amount:0, days:0 } }
};
const CLIENT_ORDER = ['c1','c2','c3','c4'];

/* ---------- content items ---------- */
const ITEMS = [
  { id:'i01', client:'c1', title:S('ريل: يوم في النادي','Reel: a day at the club'), channel:'reel', date:'2026-12-04',
    status:'client_review', version:3, assignee:'سامي', hoursLeft:41, thumb:'SC' },
  { id:'i02', client:'c1', title:S('كاروسيل: برنامج الصباح','Carousel: morning programme'), channel:'carousel', date:'2026-12-05',
    status:'client_review', version:2, assignee:'هند', hoursLeft:41, thumb:'AM' },
  { id:'i03', client:'c2', title:S('ريل: تبييض الأسنان','Reel: whitening'), channel:'reel', date:'2026-12-06',
    status:'client_review', version:1, assignee:'سامي', hoursLeft:64, thumb:'TE' },
  { id:'i04', client:'c2', title:S('بوست: ساعات العمل','Post: opening hours'), channel:'post', date:'2026-12-03',
    status:'internal', version:2, assignee:'هند', hoursLeft:0, thumb:'OP' },
  { id:'i05', client:'c1', title:S('ستوري: عرض الجمعة','Story: Friday offer'), channel:'story', date:'2026-12-03',
    status:'changes', version:2, assignee:'سامي', hoursLeft:12, thumb:'FR' },
  { id:'i06', client:'c3', title:S('ريل: طبق الشيف','Reel: chef’s plate'), channel:'reel', date:'2026-12-08',
    status:'production', version:1, assignee:'ليلى', hoursLeft:0, thumb:'CH' },
  { id:'i07', client:'c4', title:S('بوست: وصل الجديد','Post: new drop'), channel:'post', date:'2026-12-07',
    status:'approved', version:1, assignee:'هند', hoursLeft:0, thumb:'ND' },
  { id:'i08', client:'c1', title:S('ريل: المدرب الجديد','Reel: the new coach'), channel:'reel', date:'2026-11-28',
    status:'published', version:4, assignee:'سامي', hoursLeft:0, thumb:'CO' },
  { id:'i09', client:'c4', title:S('ستوري: خصم 20%','Story: 20% off'), channel:'story', date:'2026-11-30',
    status:'published', version:1, assignee:'ليلى', hoursLeft:0, thumb:'20' }
];

/* ---------- production tasks ---------- */
const TASKS = [
  { id:'t1', title:S('مونتاج ريل النادي','Edit the club reel'), client:'c1', status:'doing', who:'سامي', due:'2026-12-03', late:false },
  { id:'t2', title:S('تصميم كاروسيل الصباح','Design morning carousel'), client:'c1', status:'doing', who:'هند', due:'2026-12-03', late:false },
  { id:'t3', title:S('تصحيح ألوان الياسمين','Colour grade Jasmine'), client:'c3', status:'blocked', who:'ليلى', due:'2026-12-01', late:true },
  { id:'t4', title:S('تصوير عيادة ريف','Reef clinic shoot'), client:'c2', status:'todo', who:'فهد', due:'2026-12-05', late:false },
  { id:'t5', title:S('كتابة كابشن لونا','Write Luna captions'), client:'c4', status:'todo', who:'هند', due:'2026-12-06', late:false },
  { id:'t6', title:S('رفع أصول الجمعة','Upload Friday assets'), client:'c1', status:'todo', who:'سامي', due:'2026-12-04', late:false },
  { id:'t7', title:S('مراجعة داخلية للبوست','Internal post review'), client:'c2', status:'review', who:'نورة', due:'2026-12-02', late:false },
  { id:'t8', title:S('جدولة المنشور المعتمد','Schedule approved post'), client:'c4', status:'review', who:'ريم', due:'2026-12-02', late:false },
  { id:'t9', title:S('تسليم ريل المدرب','Deliver coach reel'), client:'c1', status:'done', who:'سامي', due:'2026-11-28', late:false }
];
const TASK_COLS = [
  { key:'todo', t:S('بالانتظار','To do') },
  { key:'doing', t:S('قيد التنفيذ','In progress') },
  { key:'review', t:S('مراجعة','Review') },
  { key:'done', t:S('تم','Done') }
];

/* ---------- shoots ---------- */
const SHOOTS = [
  { id:'s1', client:'c2', date:'2026-12-02', time:'10:00', place:S('عيادة ريف — الرياض','Reef Clinic, Riyadh'),
    crew:['فهد','ليلى'], status:'planned', note:S('3 مشاهد، ساعة ونصف.','3 scenes, 90 minutes.') },
  { id:'s2', client:'c1', date:'2026-12-04', time:'16:30', place:S('النادي الصيفي — المسبح','Summer Club, pool'),
    crew:['فهد'], status:'planned', note:S('تصوير خارجي، الإضاءة طبيعية.','Outdoor, natural light.') },
  { id:'s3', client:'c4', date:'2026-12-07', time:'12:00', place:S('متجر لونا — الفرع الجديد','Luna Store, new branch'),
    crew:['فهد','سامي'], status:'planned', note:S('وصل جديد، 12 قطعة.','New drop, 12 pieces.') }
];

/* ---------- invoices ---------- */
const INVOICES = [
  { id:'v1', number:'INV-2026-041', client:'c3', amount:180, paid:0, status:'overdue', due:'2026-11-23', issued:'2026-11-09' },
  { id:'v2', number:'INV-2026-044', client:'c1', amount:180, paid:0, status:'sent', due:'2026-12-11', issued:'2026-11-27' },
  { id:'v3', number:'INV-2026-045', client:'c2', amount:300, paid:0, status:'sent', due:'2026-12-04', issued:'2026-11-20' },
  { id:'v4', number:'INV-2026-039', client:'c4', amount:1200, paid:1200, status:'paid', due:'2026-11-15', issued:'2026-11-01' }
];

const MOVEMENTS = [
  { id:'m1', date:'2026-12-02', type:'income', title:S('تحصيل لونا','Luna collection'), amount:1200, cat:S('تحصيل','Collection') },
  { id:'m2', date:'2026-12-02', type:'expense', title:S('معدات تصوير','Camera rental'), amount:320, cat:S('إنتاج','Production') },
  { id:'m3', date:'2026-12-01', type:'expense', title:S('اشتراك برامج','Software'), amount:210, cat:S('تشغيل','Ops') },
  { id:'m4', date:'2026-12-01', type:'income', title:S('دفعة عيادة ريف','Reef payment'), amount:900, cat:S('تحصيل','Collection') },
  { id:'m5', date:'2026-11-30', type:'expense', title:S('فريلانسر مونتاج','Freelance edit'), amount:600, cat:S('إنتاج','Production') }
];

const CASH = { opening:3200, todayIn:2100, todayOut:1130 };

const PNL = [
  { client:'c2', revenue:3000, cost:2100, period:S('ديسمبر','Dec') },
  { client:'c3', revenue:1800, cost:1500, period:S('ديسمبر','Dec') },
  { client:'c1', revenue:2400, cost:1350, period:S('ديسمبر','Dec') },
  { client:'c4', revenue:1200, cost:520, period:S('ديسمبر','Dec') }
];

const DEBTS = [
  { name:S('قرض معدات','Equipment loan'), scope:'work', principal:120000, left:75000, monthly:15000 },
  { name:S('التزام شخصي','Personal commitment'), scope:'personal', principal:50000, left:20000, monthly:5000 }
];

const DEFECTS = [
  { type:S('نشر خارج الموعد','Published off-schedule'), at:'2026-11-19', evidence:S('منشوران تأخرا 6 ساعات','two posts 6h late'), status:'resolved' },
  { type:S('اعتماد بلا نسخة','Approval without a version'), at:'2026-10-28', evidence:S('نسخة v2 نُشرت بدل v3','v2 went out instead of v3'), status:'open' }
];

const REQUESTS = [
  { id:'r1', client:'c1', title:S('إضافة ستوري الخميس','Add Thursday story'), at:'2026-12-01', status:'open',
    effect:S('يستهلك 1 من الحصة ويؤخر ريل الجمعة.','Costs 1 quota and delays Friday’s reel.') },
  { id:'r2', client:'c2', title:S('تغيير موعد التصوير','Move the shoot'), at:'2026-12-02', status:'open',
    effect:S('يفتح 48 ساعة إشعار جديدة.','Restarts the 48-hour notice.') },
  { id:'r3', client:'c4', title:S('رفع سعر الخصم إلى 25%','Raise the discount to 25%'), at:'2026-11-29', status:'resolved',
    effect:S('تم، ونُشر في ستوري الأحد.','Done, ran in Sunday’s story.') }
];

const PEOPLE = [
  { name:S('نورة الحربي','Noura Alharbi'), role:'owner', email:'noura@moz-agency.com', initials:'نح', state:'active' },
  { name:S('سامي القحطاني','Sami Alqahtani'), role:'designer_editor', email:'sami@moz-agency.com', initials:'سق', state:'active' },
  { name:S('هند العمري','Hind Alamri'), role:'designer_editor', email:'hind@moz-agency.com', initials:'هع', state:'active' },
  { name:S('ليلى ناصر','Layla Nasser'), role:'designer_editor', email:'layla@moz-agency.com', initials:'لن', state:'active' },
  { name:S('فهد الشمري','Fahd Alshammari'), role:'photographer', email:'fahd@moz-agency.com', initials:'فش', state:'active' },
  { name:S('ريم سعد','Reem Saad'), role:'publisher', email:'reem@moz-agency.com', initials:'رس', state:'active' }
];

const REPORTS = [
  { k:'reach', v:S('الوصول','Reach'), now:184000, prev:151000, unit:'' },
  { k:'saves', v:S('الحفظ','Saves'), now:2140, prev:1680, unit:'' },
  { k:'replies', v:S('الردود','Replies'), now:326, prev:288, unit:'' },
  { k:'follows', v:S('متابعون جدد','New followers'), now:940, prev:612, unit:'' }
];
const CHART = [
  { m:S('يوليو','Jul'), v:38 }, { m:S('أغسطس','Aug'), v:52 }, { m:S('سبتمبر','Sep'), v:47 },
  { m:S('أكتوبر','Oct'), v:61 }, { m:S('نوفمبر','Nov'), v:74 }, { m:S('ديسمبر','Dec'), v:83 }
];

const NOTIFS = [
  { t:S('5 عناصر تنتظر اعتمادك','5 items wait for your approval'), meta:S('تبقّى 41 ساعة','41 hours left'), route:'/plan', tone:'amber' },
  { t:S('فاتورة INV-2026-045 مستحقة بعد يومين','INV-2026-045 due in two days'), meta:'300$', route:'/billing?role=client_admin', tone:'neutral' },
  { t:S('جلسة تصوير اليوم 10:00','Shoot today at 10:00'), meta:S('عيادة ريف','Reef Clinic'), route:'/shoots', tone:'neutral' }
];

/* ---------- walls, rules, decisions, tables ---------- */
const WALLS = [
  { r:'RL2', out:S('عميل غير مُسند','client not assigned'), how:S('404 بلا هيكل','404, no shell') },
  { r:'RL6', out:S('مسودة قبل الاعتماد','draft before approval'), how:S('غياب من الطابور','absent from the queue') },
  { r:'RL8', out:S('أي رقم مالي','any money figure'), how:S('لا حقل ولا مجموع','no field, no total') },
  { r:'RL7', out:S('الهامش والملاحظات الداخلية','margin and internal notes'), how:S('لا عنصر في الصفحة','no element at all') },
  { r:'RL4', out:S('كتابة المحتوى','content writing'), how:S('زر غير موجود','button does not exist') },
  { r:'RL9', out:S('الخطة والمال','plan and money'), how:S('مسار خارج الشجرة','route outside the tree') }
];

const RULES = [
  { id:'R1', t:S('الحصة الشهرية تُحسب مرة واحدة','Monthly quota counts once') },
  { id:'R2', t:S('الحد الأدنى للريل يمنع إغلاق الشهر','Reel minimum blocks month close') },
  { id:'R3', t:S('فجوة 4 أيام تحتاج سببًا مكتوبًا','A 4-day gap needs a written reason') },
  { id:'R4', t:S('الاعتماد في 3 ضغطات','Approval in three presses') },
  { id:'R5', t:S('الرفض يحتاج سببًا','Rejection needs a reason') },
  { id:'R6', t:S('72 ساعة تصعيد بلا اعتماد تلقائي','72 hours escalate, never auto-approve') },
  { id:'R7', t:S('90% من ميزانية الإعلان قرار','90% of ad budget is a decision') },
  { id:'R8', t:S('الدفع المتأخر يوقف التسليم','Late payment pauses delivery') },
  { id:'R9', t:S('3 أخطاء في شهرين = حق فسخ','3 defects in two months = exit right') },
  { id:'R10', t:S('إشعار التصوير 48 ساعة','Shoot notice: 48 hours') },
  { id:'R11', t:S('كل قرار على نسخة محددة','Every decision names its version') },
  { id:'R12', t:S('تجاوز البند يمنع صرفًا جديدًا','Overrun blocks new spend') },
  { id:'R13', t:S('فرق غير مفسَّر يمنع إقفال اليوم','Unexplained variance blocks close') },
  { id:'R14', t:S('لا إقفال مشروع بمستحق معلّق','No project close with a payable') }
];

const TABLES = [
  'workspace','user','membership','role_grant','client','engagement','quota','period','phase','plan',
  'content_item','content_variant','brief','production_task','asset','asset_version','approval','publish_record',
  'shoot_session','campaign','ad_budget','report','report_item','defect','penalty','client_request','cash_account',
  'movement','invoice','payment','budget_line','payable','audit_log','notification','invitation','portal_link',
  'brand_kit','template','comment','mention','attachment','consent','sla_event','export_job','webhook_event','metric_snapshot'
];
const SUPPORT_TABLES = ['job','job_run','email_log','upload_session','search_index','feature_flag','rate_limit','session','device','file_scan','backup','schema_version','audit_archive'];

const EDGE = [
  S('رفض عنصر واحد لا يوقف بقية الدفعة','One rejection never blocks the rest of the batch'),
  S('اعتماد بعد تغيير النسخة يطلب إعادة القراءة','Approval on a new version forces a re-read'),
  S('انقضاء النافذة يصعّد ولا يعتمد','A lapsed window escalates, never approves'),
  S('دفعة بعد إقفال اليوم تعيد فتحه','A payment after close re-opens the day'),
  S('تجاوز الحصة يوقف الجدولة لا الكتابة','Quota overrun stops scheduling, not writing'),
  S('حذف عضو يحفظ منشوره ومهامه','Removing a member keeps their posts and tasks'),
  S('تغيير دور أثناء الجلسة يطلب إعادة الدخول','A role change mid-session asks for re-entry'),
  S('رفع أصل بلا موافقة يبقى داخليًا','An unapproved asset stays internal'),
  S('فاتورة جزئية تحفظ الرصيد','A part payment keeps the balance visible'),
  S('جلسة تصوير ملغاة تحرر الحصة','A cancelled shoot releases the quota'),
  S('طلبان متعارضان يطلبان قرارًا واحدًا','Two conflicting requests ask for one decision'),
  S('تصدير بلا صلاحية يعيد 404','Export without the grant returns 404')
];

const LIFECYCLES = [
  S('عنصر: مسودة ← مراجعة ← عميل ← معتمد ← مجدول ← منشور','Item: draft → review → client → approved → scheduled → published'),
  S('فاتورة: مرسلة ← جزئية ← مسددة','Invoice: sent → part → paid'),
  S('عقد: نشط ← موقوف ← نشط','Engagement: active → paused → active'),
  S('مهمة: انتظار ← تنفيذ ← مراجعة ← تم','Task: todo → doing → review → done'),
  S('طلب: مفتوح ← قيد التنفيذ ← منجز أو مرفوض','Request: open → in progress → done or declined'),
  S('جلسة: مخطط ← منفذ ← مسلّم','Shoot: planned → done → delivered'),
  S('دعوة: مرسلة ← مقبولة ← منتهية','Invite: sent → accepted → expired'),
  S('صندوق: مفتوح ← مقفل (بعد تفسير الفرق)','Cash: open → closed (after explaining variance)')
];
