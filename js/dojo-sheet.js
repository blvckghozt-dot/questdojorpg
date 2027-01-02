/* QuestDojo RPG — printable worksheets (A4, with an answer page).
   Free account: 2 sets a month, counted by account.mathaday.app; QuestDojo Pro / Teacher plans: no limit.
   One set = one draw of questions. The same set again, as PDF, Word or print, is not counted again. */
var SHEET_ON = /(^|\.)mathaday\.app$/.test(location.hostname);       // elsewhere (local copy) nothing is counted
var SHEET_KEY = 'qd.sheet', SHEET_PAID = 'qd.sheetPaid';
var SHEET_COUNTS = [20, 30, 50, 100, 150, 200, 250];
var SHEET_DEF = { ops: ['mul'], tables: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], to50: false, bmax: 12, dmin: 1, dmax: 2, n: 50, cols: 3, title: '', foot: '', key: true, seed: 0 };
// long numbers need wide columns, or they run into each other
function sheetMaxCols(c) { return c.ops.every(Speed.timesOp) || c.dmax <= 2 ? 4 : c.dmax === 3 ? 3 : 2; }
function sheetClean(c) {
  c = Object.assign({}, SHEET_DEF, c || {});
  c.ops = (Array.isArray(c.ops) ? c.ops : []).filter(function (o) { return Speed.opById[o]; }); if (!c.ops.length) c.ops = ['mul'];
  c.tables = (Array.isArray(c.tables) ? c.tables : []).filter(function (t) { return Number.isInteger(t) && t >= 2 && t <= 50; });
  if ([12, 25, 50].indexOf(c.bmax) < 0) c.bmax = 12;
  c.dmin = Math.min(6, Math.max(1, c.dmin | 0)); c.dmax = Math.min(6, Math.max(c.dmin, c.dmax | 0));
  if (SHEET_COUNTS.indexOf(c.n) < 0) c.n = 50; if ([2, 3, 4].indexOf(c.cols) < 0) c.cols = 3; c.cols = Math.min(c.cols, sheetMaxCols(c));
  c.title = String(c.title || '').slice(0, 80); c.foot = String(c.foot || '').slice(0, 80); c.seed = c.seed >>> 0;
  return c;
}
var Sheet = (function () { var c = null; try { c = JSON.parse(Store.lsGet(SHEET_KEY) || 'null'); } catch (e) { } c = sheetClean(c); if (!c.seed) c.seed = localSeed(); return { cfg: c, info: null, why: '', busy: false }; })();
function sheetSet(patch) {
  Sheet.cfg = sheetClean(Object.assign({}, Sheet.cfg, patch));
  Store.lsSet(SHEET_KEY, JSON.stringify(Sheet.cfg)); uiEmit();
}
// a change to the questions is a new set; a change to the title or columns is not
function sheetNew(patch) { sheetSet(Object.assign({}, patch, { seed: localSeed() })); }
function openSheet(patch) { sheetNew(Object.assign({ to50: false }, patch)); if (UI.sprun) UI.sprun = null; setUI({ page: 'speed', spview: 'sheet' }); }

function sheetQuestions(c) {
  var tables = c.tables; if (c.to50) { tables = []; for (var t = 2; t <= 50; t++) tables.push(t); }
  var list = c.ops.map(function (op) { return Speed.timesOp(op) ? { op: op, tables: tables, a: [2, 12], b: [2, c.bmax] } : { op: op, d: [c.dmin, c.dmax] }; });
  return Speed.build({ list: list }, c.n, c.seed);
}
function sheetTitle(c) { return c.title || L('แบบฝึกหัดคิดเลขเร็ว: ', 'Speed worksheet: ') + c.ops.map(opName).join(' '); }
function sheetCode(c) { return c.seed.toString(36).toUpperCase(); }

function SheetPages(p) {
  var c = p.cfg, qs = p.qs, per = c.cols * 17, pages = [], i;
  for (i = 0; i < qs.length; i += per) pages.push(qs.slice(i, i + per).map(function (q, k) { return { q: q, no: i + k + 1 }; }));
  var wide = sheetMaxCols(c) === 2, keyPer = wide ? 150 : 250, keys = c.key ? Math.ceil(qs.length / keyPer) : 0;
  var foot = function (n) { return html`<footer><span>${c.foot}</span><span>${L('ชุด ', 'Set ')}${sheetCode(c)} • ${n}/${pages.length + keys} • questdojorpg.mathaday.app</span></footer>`; };
  return html`${pages.map(function (pg, n) {
    return html`<div key=${'p' + n} class="a4"><header><h2>${sheetTitle(c)}</h2>${n === 0 ? html`<div class="a4-name"><span>${L('ชื่อ', 'Name')} <i class="w3"></i> ${L('ชั้น', 'Class')} <i></i> ${L('เลขที่', 'No.')} <i></i></span><span>${L('คะแนน', 'Score')} <i></i>/${qs.length} ${L('เวลา', 'Time')} <i></i></span></div>` : null}</header>
      <div class=${'a4-grid c' + c.cols}>${pg.map(function (x) { return html`<div key=${x.no} class="a4-q"><small>${x.no}.</small><span class="x">${x.q.x}</span><span class="o">${Speed.opById[x.q.op].sym}</span><span class="y">${x.q.y}</span><span class="o">=</span><i></i></div>`; })}</div>${foot(n + 1)}</div>`; })}
    ${Array.from({ length: keys }).map(function (_, n) { return html`<div key=${'k' + n} class="a4"><header><h2>${L('เฉลย ', 'Answers: ')}${sheetTitle(c)}</h2></header>
      <div class=${'a4-key' + (wide ? ' wide' : '')}>${qs.slice(n * keyPer, (n + 1) * keyPer).map(function (q, i) { return html`<span key=${i}><small>${n * keyPer + i + 1}.</small> ${Speed.text(q)} = <b>${q.ans}</b></span>`; })}</div>${foot(pages.length + n + 1)}</div>`; })}`;
}

// ---------- access ----------
async function sheetSdk() {
  if (!window.MathADay) await new Promise(function (ok) { var s = document.createElement('script'); s.src = ACCOUNT_URL + '/sdk.js'; s.onload = ok; s.onerror = function () { s.remove(); ok(); }; document.head.appendChild(s); });
  return window.MathADay;
}
async function sheetInfo(fresh) {
  if (!SHEET_ON) return;
  var sdk = await sheetSdk(), x = sdk && await sdk.entitlements(fresh);
  if (x) { Sheet.info = x; var a = x.apps && x.apps.questdojo; if (a && (a.paid || (x.signedIn && a.free && a.free.left > 0))) Sheet.why = ''; }
  uiEmit();
}
function sheetCounted() { try { return JSON.parse(Store.lsGet(SHEET_PAID) || '[]'); } catch (e) { return []; } }
// the set's identity: everything that decides its questions
function sheetId(c) { return [c.seed, c.ops, c.to50 ? 50 : c.tables, c.bmax, c.dmin, c.dmax, c.n].join('|'); }
async function sheetAllow(c) {
  if (!SHEET_ON) return true;
  var id = sheetId(c), had = sheetCounted(); if (had.indexOf(id) >= 0) return true;
  var sdk = await sheetSdk(), r = sdk ? await sdk.useQuota('questdojo') : null;
  if (r && r.ok) {
    Store.lsSet(SHEET_PAID, JSON.stringify(had.concat([id]).slice(-20))); Sheet.why = '';
    if (!r.unlimited && r.paywall) toast(L('ใช้สิทธิ์ฟรี 1 ชุด เหลือ ', '1 free set used, left: ') + r.free.left);
    // not mode:'no-cors': this site sends no referrer, so that mode would send "Origin: null" and be refused
    fetch(ACCOUNT_URL + '/api/made/questdojo', { method: 'POST', credentials: 'include', keepalive: true, body: JSON.stringify({ title: sheetTitle(c) + ' • ' + c.n + ' ข้อ • ' + sheetCode(c) }) }).catch(function () { });
    sheetInfo(true); return true;
  }
  Sheet.why = r && r.reason === 'signin' ? 'signin' : r && (r.reason === 'quota' || r.reason === 'locked') ? 'quota' : 'net';
  setUI({ modal: 'sheetlock' }); return false;
}
async function sheetPrint() {
  if (Sheet.busy) return; Sheet.busy = true; uiEmit();
  try { if (await sheetAllow(Sheet.cfg)) window.print(); } finally { Sheet.busy = false; uiEmit(); }
}
async function sheetFile(kind) {
  if (Sheet.busy) return; Sheet.busy = kind; uiEmit();
  try {
    var c = Sheet.cfg; if (!await sheetAllow(c)) return;
    var blob = await SheetFile[kind](c, sheetQuestions(c)), a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = L('แบบฝึกหัด', 'Worksheet') + '-' + c.ops.map(opName).join('-') + '-' + sheetCode(c) + '.' + kind;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  } catch (e) { console.error(e); toast(L('สร้างไฟล์ไม่สำเร็จ ลองอีกครั้ง', 'Could not make the file. Try again.'), 'err'); }
  finally { Sheet.busy = false; uiEmit(); }
}
function SheetLock() {
  var back = encodeURIComponent(location.origin + '/#worksheet'), close = function () { setUI({ modal: null }); }, net = Sheet.why === 'net', signin = Sheet.why === 'signin';
  return html`<${Modal} title=${net ? L('ตรวจสิทธิ์ไม่ได้', 'Could not check your access') : signin ? L('เข้าสู่ระบบเพื่อดาวน์โหลดหรือพิมพ์', 'Sign in to download or print') : L('ใช้สิทธิ์ฟรีของเดือนนี้ครบแล้ว', 'No free sets left this month')} onClose=${close}
    footer=${html`<button class="btn ghost" onClick=${close}>${L('ปิด', 'Close')}</button>${net ? null : html`<a class="btn" href=${ACCOUNT_URL + '/pricing?return=' + back}>${L('ดูราคาสมาชิก', 'Membership prices')}</a>`}${signin ? html`<a class="btn gold" href=${ACCOUNT_URL + '/?return=' + back}>${L('เข้าสู่ระบบ', 'Sign in')}</a>` : null}`}>
    <p>${net ? L('ต่ออินเทอร์เน็ตแล้วลองอีกครั้ง', 'Connect to the internet and try again.') : signin ? L('บัญชีฟรีดาวน์โหลดหรือพิมพ์แบบฝึกหัดได้เดือนละ 2 ชุด ชุดที่ตั้งไว้จะยังอยู่เมื่อกลับมา', 'A free account downloads or prints 2 sets a month. This set will still be here when you come back.')
      : L('สมาชิกดาวน์โหลดและพิมพ์ได้ไม่จำกัดชุด ชุดที่ใช้สิทธิ์ไปแล้วยังโหลดหรือพิมพ์ซ้ำได้ในเครื่องนี้ เกมและอันดับเล่นฟรีเหมือนเดิม', 'Members download and print without a limit. Sets already counted can be used again on this device. The game stays free.')}</p></${Modal}>`;
}

// ================= PAGE =================
function SheetPage() {
  var c = Sheet.cfg, key = JSON.stringify(c) + UI.lang, qs = useMemo(function () { return sheetQuestions(c); }, [key]);
  var wrap = useRef(null), ws = useState(0.4), scale = ws[0], setScale = ws[1];
  useEffect(function () {
    sheetInfo();
    var fit = function () { if (wrap.current) setScale(Math.min(1, wrap.current.clientWidth / 794)); };   // 210 mm = 794 px
    fit(); window.addEventListener('resize', fit); return function () { window.removeEventListener('resize', fit); };
  }, []);
  // what gets printed lives outside the app, so the app's own layout cannot cut it
  useEffect(function () {
    var root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); wrap.printRoot = root;
    return function () { render(null, root); root.remove(); };
  }, []);
  useEffect(function () { render(html`<${SheetPages} cfg=${c} qs=${qs} />`, document.getElementById('print-root')); }, [key]);
  var times = c.ops.some(Speed.timesOp), plus = c.ops.some(function (o) { return !Speed.timesOp(o); }), empty = times && !c.to50 && !c.tables.length;
  var seg = function (items, val, on) { return html`<div class="seg sm" role="group">${items.map(function (o) { return html`<button key=${o[0]} class=${val === o[0] ? 'on' : ''} aria-pressed=${val === o[0]} onClick=${function () { on(o[0]); }}>${o[1]}</button>`; })}</div>`; };
  var span = function (a, b) { var r = []; for (var t = a; t <= b; t++) r.push(t); return r; };
  var acc = Sheet.info && Sheet.info.apps && Sheet.info.apps.questdojo, on = Sheet.info && Sheet.info.paywall && Sheet.info.paywall.on;
  var pages = Math.ceil(c.n / (c.cols * 17)) + (c.key ? Math.ceil(c.n / (sheetMaxCols(c) === 2 ? 150 : 250)) : 0);
  return html`<section class="page sheet-page">
    <div class="panel pad stack sheet-form">
      <div class="row between"><h1 class="h2">${L('สร้างแบบฝึกหัด', 'Worksheets')}</h1><button class="btn sm ghost" onClick=${function () { setUI({ spview: '' }); }}>${L('กลับ', 'Back')}</button></div>
      <div class="row gap wrap"><button class="btn sm" onClick=${function () { sheetNew({ ops: ['mul'], to50: true, bmax: 50, n: 30, cols: 2 }); }}>${L('แนวสูตรคูณไว 30 ข้อ', 'Speed contest, 30')}</button>
        <button class="btn sm" onClick=${function () { sheetNew({ ops: ['mul'], to50: false, tables: span(2, 25), bmax: 12, n: 200, cols: 3 }); }}>${L('แม่ 2–25 200 ข้อ', 'Tables 2–25, 200')}</button>
        <button class="btn sm" onClick=${function () { sheetNew({ ops: ['add', 'sub'], dmin: 1, dmax: 3, n: 30, cols: 2 }); }}>${L('บวก–ลบ 30 ข้อ', 'Add/subtract, 30')}</button></div>
      <div class="field"><span>${L('เครื่องหมาย (เลือกได้หลายแบบ)', 'Operations')}</span><div class="sp-ops sm">${Speed.OPS.map(function (o) { var on_ = c.ops.indexOf(o.id) >= 0; return html`<button key=${o.id} class=${'sp-op' + (on_ ? ' on' : '')} aria-pressed=${on_} onClick=${function () { var n = on_ ? c.ops.filter(function (x) { return x !== o.id; }) : Speed.OPS.map(function (x) { return x.id; }).filter(function (x) { return x === o.id || c.ops.indexOf(x) >= 0; }); if (n.length) sheetNew({ ops: n }); }}><i>${o.sym}</i><b>${L(o.th, o.en)}</b></button>`; })}</div></div>
      ${times ? html`<div class="field"><span>${L('แม่ (สำหรับคูณและหาร)', 'Tables (× and ÷)')}</span>
        <div class="row gap wrap">${[['2–12', span(2, 12)], ['13–25', span(13, 25)], ['2–25', span(2, 25)]].map(function (r) { return html`<button key=${r[0]} class="btn xs" onClick=${function () { sheetNew({ to50: false, tables: r[1] }); }}>${r[0]}</button>`; })}<button class=${'btn xs' + (c.to50 ? ' gold' : '')} aria-pressed=${c.to50} onClick=${function () { sheetNew({ to50: !c.to50 }); }}>2–50</button></div>
        ${c.to50 ? null : html`<${TablePick} value=${c.tables} onChange=${function (t) { sheetNew({ tables: t }); }} />`}</div>
        <div class="field"><span>${L('ตัวคูณ', 'Multiplier')}</span>${seg([[12, '2–12'], [25, '2–25'], [50, '2–50']], c.bmax, function (v) { sheetNew({ bmax: v }); })}</div>` : null}
      ${plus ? html`<div class="field"><span>${L('จำนวนหลัก (สำหรับบวกและลบ)', 'Digits (+ and −)')}</span><div class="row gap wrap">${L('ตั้งแต่', 'From')} ${seg([1, 2, 3, 4, 5, 6].map(function (d) { return [d, d]; }), c.dmin, function (d) { sheetNew({ dmin: d, dmax: Math.max(d, c.dmax) }); })} ${L('ถึง', 'to')} ${seg([1, 2, 3, 4, 5, 6].map(function (d) { return [d, d]; }), c.dmax, function (d) { sheetNew({ dmax: d, dmin: Math.min(d, c.dmin) }); })}</div></div>` : null}
      <div class="field"><span>${L('จำนวนข้อ', 'Questions')}</span>${seg(SHEET_COUNTS.map(function (n) { return [n, n]; }), c.n, function (n) { sheetNew({ n: n }); })}</div>
      <div class="field"><span>${L('คอลัมน์', 'Columns')}</span>${seg([[2, 2], [3, 3], [4, 4]].slice(0, sheetMaxCols(c) - 1), c.cols, function (n) { sheetSet({ cols: n }); })}</div>
      <label class="field"><span>${L('หัวกระดาษ', 'Title')}</span><input type="text" maxlength="80" value=${c.title} placeholder=${sheetTitle(Object.assign({}, c, { title: '' }))} onInput=${function (e) { sheetSet({ title: e.target.value }); }} /></label>
      <label class="field"><span>${L('ท้ายกระดาษ เช่น ชื่อโรงเรียน', 'Footer, e.g. your school')}</span><input type="text" maxlength="80" value=${c.foot} onInput=${function (e) { sheetSet({ foot: e.target.value }); }} /></label>
      <label class="switch"><input type="checkbox" checked=${c.key} onChange=${function (e) { sheetSet({ key: e.target.checked }); }} />${L('ใส่หน้าเฉลยต่อท้าย', 'Include the answer page')}</label>
      <div class="row gap wrap">${[['pdf', 'PDF'], ['docx', 'Word']].map(function (k) { return html`<button key=${k[0]} class="btn gold big" disabled=${empty || Sheet.busy} onClick=${function () { sheetFile(k[0]); }}>${Sheet.busy === k[0] ? L('กำลังสร้าง…', 'Making…') : L('ดาวน์โหลด ', 'Download ') + k[1]}</button>`; })}</div>
      <div class="row gap wrap"><button class="btn" disabled=${empty || Sheet.busy} onClick=${sheetPrint}>${L('พิมพ์', 'Print')}</button><button class="btn" disabled=${empty || Sheet.busy} onClick=${function () { sheetNew({}); sfx('blip'); }}>${L('สุ่มโจทย์ใหม่', 'New questions')}</button></div>
      <p class="small muted">${empty ? L('เลือกอย่างน้อย 1 แม่', 'Pick at least one table') : acc && acc.paid ? L('สมาชิก: ไม่จำกัดจำนวนชุด', 'Member: no limit') : on && Sheet.info.signedIn && acc && acc.free ? L('ฟรีเดือนนี้เหลือ ', 'Free sets left: ') + acc.free.left + '/' + acc.free.limit + L(' ชุด นับตอนดาวน์โหลดหรือพิมพ์ ชุดเดิมโหลดซ้ำหรือโหลดทั้ง PDF และ Word นับครั้งเดียว', '. Counted when you download or print; the same set again, in any format, is free.') : L('บัญชีฟรีดาวน์โหลดหรือพิมพ์ได้เดือนละ 2 ชุด สมาชิกไม่จำกัด', 'Free account: 2 sets a month. Members: no limit.')}</p>
    </div>
    <div class="sheet-view" ref=${wrap}><p class="small muted">${L('ตัวอย่าง ', 'Preview: ')}${pages} ${L('หน้า', 'pages')}</p>${empty ? null : html`<div class="sheet-scale" style=${'zoom:' + scale}><${SheetPages} cfg=${c} qs=${qs} /></div>`}</div>
  </section>`;
}
