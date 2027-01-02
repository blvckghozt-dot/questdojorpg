/* QuestDojo RPG — speed training screens: chooser, sprint, exam room, practice, results, ranks.
   Rules and questions come from dojo-speed.js. Visitors without a character play the same runs, marked in the browser and not saved. */
UI.sprun = null;      // the run on screen: { board, k } or { practice: { op, tables | range }, k }
UI.spview = '';       // '' chooser | 'practice' | 'sheet'

var SpPref = { op: 'mul', mode: 's20', rng: { mul: 'a', div: 'a', add: 'a', sub: 'a' } };
try { var spSaved = JSON.parse(Store.lsGet('qd.speed') || 'null'); if (spSaved && Speed.opById[spSaved.op]) { SpPref.op = spSaved.op; SpPref.mode = spSaved.mode === 's60' ? 's60' : 's20'; Object.keys(SpPref.rng).forEach(function (k) { if (Speed.rangeOf(k, (spSaved.rng || {})[k])) SpPref.rng[k] = spSaved.rng[k]; }); } } catch (e) { }
function spSet(patch) { Object.assign(SpPref, patch); Store.lsSet('qd.speed', JSON.stringify(SpPref)); uiEmit(); }
function spGo(run) { audioCtx(); sfx('select'); setUI({ page: 'speed', sprun: Object.assign({ k: Date.now() }, run) }); }
function spLeave() { setUI({ sprun: null }); }

function opName(op) { return op === 'addsub' ? L('บวก–ลบ', 'Add/subtract') : L(Speed.opById[op].th, Speed.opById[op].en); }
function boardName(id) {
  var s = Speed.spec(id); if (!s) return '';
  if (s.kind === 'ex') return L('สนามสอบ ', 'Exam: ') + L(s.exam.th, s.exam.en);
  if (s.kind === 'mr') return L('มาราธอน ', 'Marathon ') + opName(s.op) + ' ' + s.n + L(' ข้อ', ' questions');
  return (s.kind === 's20' ? L('Sprint 20 ข้อ', 'Sprint 20') : L('Sprint 60 วินาที', 'Sprint 60 s')) + ' • ' + opName(s.op) + ' ' + L(s.range.th, s.range.en);
}
function clockTxt(ms) { var t = Math.max(0, Math.round(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
function secTxt(ms) { return (ms / 1000).toFixed(1); }
// one line for a saved result; x: { points, ms, ok, n }
function scoreTxt(id, x) {
  var kind = Speed.spec(id).kind;
  if (kind === 's20') return secTxt(-x.points) + L(' วิ', ' s');
  if (kind === 's60') return x.points + L(' ข้อ', ' right');
  return x.points + L(' คะแนน', ' pts');
}
function spMonster(s) {
  var mode = s.kind === 'ex' || s.kind === 'mr' ? 'natural-3' : Speed.timesOp(s.op) ? 'natural-mul' : 'natural-add';
  var diff = s.range ? { a: 'easy', b: 'medium', c: 'hard' }[s.range.id] : 'medium';
  return Dojo.DUNGEONS.filter(function (d) { return d.mode === mode && d.diff === diff; })[0];
}
function guestHero() { return me() || { race: 'human', element: 'fire', nick: L('ผู้มาเยือน', 'Visitor') }; }
function localSeed() { return crypto.getRandomValues(new Uint32Array(1))[0]; }

// ---------- my best results (server for players, this device for visitors) ----------
var SpBest = { of: null, map: {} };
function loadBest() {
  var p = Store.get();
  if (!p) { try { SpBest.map = JSON.parse(Store.lsGet('qd.speedBest') || '{}') || {}; } catch (e) { SpBest.map = {}; } SpBest.of = 'guest'; return; }
  if (SpBest.of === p.id) return;
  SpBest.of = p.id; SpBest.map = {};
  Store.speedMe().then(function (r) { if (SpBest.of === p.id) { SpBest.map = r.best || {}; uiEmit(); } }).catch(function () { SpBest.of = null; });
}
function noteBest(id, r) {
  var x = { points: r.points, ms: Math.round(r.time), ok: r.ok, n: r.n }, old = SpBest.map[id];
  var better = !old || x.points > old.points || (x.points === old.points && x.ms < old.ms);
  if (better && r.ranked) { SpBest.map[id] = x; if (!Store.get()) Store.lsSet('qd.speedBest', JSON.stringify(SpBest.map)); }
  return better && r.ranked;
}

// ================= CHOOSER =================
function SpeedPage() {
  useEffect(loadBest, [Store.get() && Store.get().id]);
  if (UI.spview === 'practice') return html`<${PracticePage} />`;
  if (UI.spview === 'sheet') return html`<${SheetPage} />`;
  var p = Store.get(), op = SpPref.op, rng = SpPref.rng[op], mode = SpPref.mode, board = mode + '.' + op + '.' + rng, best = SpBest.map[board];
  var day = p && p.speed && p.speed.day === Speed.dayKey() ? p.speed.exp : 0;
  var start = function () { spGo({ board: board }); };
  return html`<section class="page speed">
    <header class="sp-head"><div><h1 class="h2">${L('ฝึกคิดเลขเร็ว', 'Speed training')}</h1><p class="muted small">${L('คูณเร็ว หารเร็ว บวกเร็ว ลบเร็ว แล้วดูว่าข้อไหนยังช้า', 'Multiply, divide, add and subtract fast, then see what slows you down')}</p></div>
      ${p ? html`<span class="pill" title=${L('EXP จากการฝึกเร็ววันนี้', 'Speed EXP today')}>${L('วันนี้ ', 'Today ')}+${day}/${Speed.EXP_DAY} EXP</span>` : null}</header>
    <div class="sp-ops" role="group" aria-label=${L('เลือกเครื่องหมาย', 'Operation')}>${Speed.OPS.map(function (o) {
      return html`<button key=${o.id} class=${'sp-op' + (op === o.id ? ' on' : '')} aria-pressed=${op === o.id} onClick=${function () { spSet({ op: o.id }); sfx('blip'); }}><i>${o.sym}</i><b>${L(o.th, o.en)}</b></button>`;
    })}</div>
    <div class="sp-grid">
      <div class="panel pad stack sp-sprint">
        <div class="row between wrap gap"><h2 class="h2">Sprint</h2><div class="seg" role="group">${[['s20', L('20 ข้อ จับเวลา', '20 questions')], ['s60', L('60 วินาที', '60 seconds')]].map(function (m) {
          return html`<button key=${m[0]} class=${mode === m[0] ? 'on' : ''} aria-pressed=${mode === m[0]} onClick=${function () { spSet({ mode: m[0] }); sfx('blip'); }}>${m[1]}</button>`; })}</div></div>
        <div class="sp-ranges" role="group">${Speed.ranges(op).map(function (r) {
          return html`<button key=${r.id} class=${'sp-range' + (rng === r.id ? ' on' : '')} aria-pressed=${rng === r.id} onClick=${function () { var m = Object.assign({}, SpPref.rng); m[op] = r.id; spSet({ rng: m }); sfx('blip'); }}><b>${L(r.th, r.en)}</b>${r.sub ? html`<small>${op === 'mul' ? '× ' + r.sub : L('ผลหาร ', 'answer ') + r.sub}</small>` : null}</button>`; })}</div>
        <button class="btn gold big sp-start" onClick=${start}>${L('เริ่ม Sprint', 'Start sprint')}</button>
        <p class="small center-txt">${best ? L('ดีที่สุดของคุณ ', 'Your best ') + scoreTxt(board, best) + ' (' + best.ok + '/' + best.n + ')' : mode === 's20' ? L('ผิดข้อละ +5 วินาที ต้องถูกอย่างน้อย 16 ข้อจึงติดอันดับ', '+5 s for each miss. Get 16 right to be ranked.') : L('ต้องถูก 10 ข้อขึ้นไป และแม่นยำ 80% จึงติดอันดับ', 'Get 10 right with 80% accuracy to be ranked')}</p>
      </div>
      <div class="stack">
        <div class="panel pad stack"><h2 class="h3">${L('สนามสอบ', 'Exam room')} <small class="muted">${L('ตามเกณฑ์แข่งจริง', 'contest rules')}</small></h2>
          ${Speed.EXAMS.map(function (x) { var b = SpBest.map['ex.' + x.id]; return html`<button key=${x.id} class="sp-row" onClick=${function () { setUI({ modal: 'exam:ex.' + x.id }); }}><span><b>${L(x.th, x.en)}</b><small>${L(x.sub.th, x.sub.en)} • ${x.n} ${L('ข้อ', 'questions')} • ${x.limit / 60000} ${L('นาที', 'min')}</small></span><em>${b ? scoreTxt('ex.' + x.id, b) : '›'}</em></button>`; })}</div>
        <div class="sp-more">
          <button class="sp-card" onClick=${function () { setUI({ spview: 'practice' }); }}><b>${L('ฝึกทีละแม่', 'Practice')}</b><small>${L('ไม่จับเวลา', 'No clock')}</small></button>
          ${Speed.MARATHON.map(function (n) { return html`<button key=${n} class="sp-card" onClick=${function () { setUI({ modal: 'exam:mr.' + op + '.' + n }); }}><b>${L('มาราธอน ', 'Marathon ')}${n}</b><small>${opName(op)} • 30 ${L('นาที', 'min')}</small></button>`; })}
          <button class="sp-card" onClick=${function () { setUI({ spview: 'sheet' }); }}><b>${L('สร้างแบบฝึกหัด', 'Worksheets')}</b><small>${L('ไฟล์ Word / PDF พร้อมเฉลย', 'Word / PDF files with answers')}</small></button>
        </div>
      </div>
    </div>
    ${UI.modal && String(UI.modal).indexOf('exam:') === 0 ? html`<${ExamModal} board=${UI.modal.slice(5)} />` : null}
    ${p ? null : html`<div class="panel pad sp-join"><span class="sp-join-art"><${Hero} student=${{ race: 'human', element: 'fire' }} level=${35} size=${84} idle=${true} /></span><div class="stack"><b>${L('สร้างตัวละครเพื่อเก็บ EXP และขึ้นอันดับ', 'Create a character to earn EXP and join the ranks')}</b><div class="row gap wrap"><button class="btn gold" onClick=${function () { setUI({ page: 'create' }); }}>${L('สร้างตัวละคร (ฟรี)', 'Create a character (free)')}</button></div></div></div>`}
    <${Credit} /></section>`;
}
function ExamModal(p) {
  var s = Speed.spec(p.board), close = function () { setUI({ modal: null }); };
  var ex = s.kind === 'ex';
  return html`<${Modal} title=${boardName(p.board)} onClose=${close} footer=${html`<button class="btn ghost" onClick=${close}>${L('ยังก่อน', 'Not yet')}</button><button class="btn gold" onClick=${function () { setUI({ modal: null }); spGo({ board: p.board }); }}>${L('เริ่มสอบ', 'Start')}</button>`}>
    <ul class="sp-rules">
      <li>${s.n} ${L('ข้อ เติมคำตอบ เวลา', 'questions, typed answers,')} ${s.limit / 60000} ${L('นาที', 'minutes')} ${ex ? '• ' + L(s.exam.sub.th, s.exam.sub.en) : ''}</li>
      <li>${L('ถูกข้อละ 1 คะแนน ผิดหรือไม่ตอบไม่หักคะแนน ข้ามข้อได้ ส่งก่อนเวลาได้', '1 point each, nothing off for a miss. You can skip around and hand in early.')}</li>
      <li>${L('ถ้าถูกครบทุกข้อ ได้โบนัสนาทีที่เหลือ นาทีละ 3 คะแนน (ไม่นับเศษนาที)', 'All correct: +3 points for each full minute left')}</li>
      <li>${L('คะแนนเท่ากัน คนที่ส่งก่อนได้อันดับดีกว่า', 'Equal points: the faster hand-in ranks higher')}</li></ul>
    <p class="muted small">${!ex ? L('มาราธอนเป็นชุดฝึกความอึดของ QuestDojo ไม่ใช่เกณฑ์ของสนามใด', 'The marathon is a QuestDojo endurance drill, not a contest format.')
      : L('อ้างอิงเกณฑ์ของสมาคมผู้ฝึกสอน นักต่อคำศัพท์ และสมการฯ ที่เผยแพร่ในปี 2569 แต่ละสนามอาจใช้เกณฑ์ต่างกัน ตรวจกับผู้จัดก่อนแข่ง', 'Based on the 2026 rules published by the association running the contest. Check with your organiser.') + (s.exam.timeNote ? L(' (เอกสารบวก–ลบไม่ได้ระบุเวลา แอปใช้ 15 นาทีเท่ากับสูตรคูณไว)', ' (The add/subtract rules do not state a time limit; we use 15 minutes.)') : '')}</p></${Modal}>`;
}

// ================= RUN =================
function SpeedRun(p) {
  var run = p.run;
  if (run.practice) return html`<${SprintRun} practice=${run.practice} />`;
  var s = Speed.spec(run.board);
  return s.kind === 'ex' || s.kind === 'mr' ? html`<${ExamRun} s=${s} />` : html`<${SprintRun} s=${s} />`;
}
// asks the server for questions (players) or makes them here (visitors)
async function spBegin(s) {
  if (!Store.get()) return { id: null, qs: Speed.questions(s.board, localSeed()) };
  var r = await Store.speedStart(s.board);
  return { id: r.run, qs: Speed.questions(s.board, r.seed) };
}
async function spFinish(s, run, answers, ms, total) {
  if (run.id) {
    var r = await Store.speedFinish(run.id, answers, ms, total);
    if (r.counted) { noteBest(s.board, r); announceLevelUps([{ from: r.from, to: r.to }]); }
    return r;
  }
  var m = Speed.mark(s, run.qs, answers, ms, total);
  return Object.assign(m, { counted: true, guest: true, record: noteBest(s.board, m), exp: 0 });
}

function RunClock(p) {   // redraws by itself so the rest of the screen does not have to
  var f = useState(0)[1];
  useEffect(function () { var t = setInterval(function () { f(function (n) { return n + 1; }); }, 100); return function () { clearInterval(t); }; }, []);
  var used = performance.now() - p.from, v = p.limit ? Math.max(0, p.limit - used) : used;
  return html`<span class=${'pill sp-clock' + (p.limit && v < (p.limit > 60000 ? 60000 : 10000) ? ' low' : '')}>${p.limit > 60000 ? clockTxt(v) : secTxt(v)}</span>`;
}

function SprintRun(p) {
  var s = p.s, pr = p.practice, force = useState(0)[1], redraw = function () { force(function (n) { return n + 1; }); };
  var ref = useRef(null);
  if (!ref.current) ref.current = { phase: pr ? 'loading' : 'countdown', i: 0, buf: '', answers: [], ms: [], right: [], combo: 0, t0: 0, tq: 0, dead: false, last: null, anim: {} };
  var g = ref.current, timers = useRef([]);
  var later = function (f, ms) { timers.current.push(setTimeout(f, ms)); };
  var setP = function (ph) { g.phase = ph; redraw(); };
  var begin = async function () {
    setP('loading');
    try {
      if (pr) { var o = { op: pr.op, tables: pr.tables, a: [2, 12], b: [2, 12], d: pr.range ? pr.range.d : [1, 2] }; g.run = { id: null, qs: Speed.build(o, 20, localSeed()) }; }
      else g.run = await spBegin(s);
      if (g.dead) return;
      g.t0 = g.tq = performance.now(); setP('play');
      if (s && s.kind === 's60') later(end, s.limit);
    } catch (e) { if (!g.dead) { failApi(e); spLeave(); } }
  };
  var end = async function () {
    if (g.phase !== 'play') return;
    if (pr) { g.res = { practice: true, ok: g.right.filter(Boolean).length, n: g.run.qs.length, right: g.right }; sfx('victory'); g.endAt = Date.now(); setP('done'); return; }
    g.total = Math.round(performance.now() - g.t0);
    setP('saving'); sfx('timeup');
    await save();
  };
  var save = async function () {
    try { g.res = await spFinish(s, g.run, g.answers, g.ms.slice(), g.total); if (g.dead) return; g.endAt = Date.now(); if (g.res.record) sfx('fanfare'); else sfx('victory'); setP('done'); }
    catch (e) { if (!g.dead) { failApi(e); setP('unsaved'); } }
  };
  var next = function () { g.buf = ''; g.i++; g.tq = performance.now(); if (g.i >= g.run.qs.length) end(); else setP('play'); };
  var submit = function () {
    if (g.phase === 'miss') { g.phase = 'play'; next(); return; }
    if (g.phase !== 'play' || !g.buf) return;
    var q = g.run.qs[g.i], v = +g.buf, good = v === q.ans, now = performance.now();
    g.answers.push(v); g.ms.push(Math.max(1, Math.round(now - g.tq))); g.right.push(good); g.combo = good ? g.combo + 1 : 0;
    g.last = { q: q, good: good, v: v };
    g.anim = good ? { hero: 'attack', mon: 'hit', k: Date.now() } : { mon: 'attack', hero: 'hit', k: Date.now() };
    sfx(good ? 'hit' : 'wrong'); var k = g.anim.k; later(function () { if (g.anim.k === k) { g.anim = {}; redraw(); } }, 420);
    if (pr && !good) { setP('miss'); return; }
    next();
  };
  var press = function (c) {
    if (g.phase !== 'play') return;
    if (c === 'back') g.buf = g.buf.slice(0, -1); else if (g.buf.length < 7) g.buf = (g.buf === '0' ? '' : g.buf) + c;
    redraw();
  };
  var api = useRef({}); api.current = { press: press, submit: submit };
  useEffect(function () {
    var h = function (e) {
      if (UI.confirm || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) { api.current.press(e.key); e.preventDefault(); }
      else if (e.key === 'Backspace') { api.current.press('back'); e.preventDefault(); }
      else if (e.key === 'Enter' && !e.repeat && (g.phase === 'play' || g.phase === 'miss')) { api.current.submit(); e.preventDefault(); }
    };
    document.addEventListener('keydown', h);
    if (pr) begin();
    return function () { g.dead = true; document.removeEventListener('keydown', h); timers.current.forEach(clearTimeout); };
  }, []);

  if (g.phase === 'done') return html`<${SpeedResult} s=${s} practice=${pr} qs=${g.run.qs} answers=${g.answers} ms=${g.ms} res=${g.res} endAt=${g.endAt} />`;
  if (g.phase === 'unsaved') return html`<${Unsaved} retry=${function () { setP('saving'); save(); }} />`;
  var hero = guestHero(), lv = myLevel(), mon = pr ? spMonster({ op: pr.op, range: { id: 'a' } }) : spMonster(s), q = g.run && g.run.qs[g.i];
  var right = g.right.filter(Boolean).length, n = pr ? 20 : s.n, size = Math.min(150, Math.round((window.innerHeight || 700) * 0.17));
  var hpMax = s && s.kind === 's60' ? 10 : n, hpNow = s && s.kind === 's60' ? 10 - right % 10 : n - right;
  return html`<section class="page battle-page sp-run">
    <div class="battle-top row between"><span class="pill">${s && s.kind === 's60' ? L('ถูก ', 'Right ') + right : L('ข้อ ', 'Q ') + Math.min(g.i + 1, n) + '/' + n}</span>
      ${pr ? html`<span class="muted small">${L('ฝึก ไม่จับเวลา', 'Practice')}</span>` : g.phase === 'play' ? html`<${RunClock} from=${g.t0} limit=${s.kind === 's60' ? s.limit : 0} />` : html`<span class="pill sp-clock">${s.kind === 's60' ? '60.0' : '0.0'}</span>`}
      <div class="row gap">${g.combo > 1 ? html`<span class="pill gold">${L('คอมโบ ', 'Combo ')}${g.combo}</span>` : null}<button class="btn sm ghost" onClick=${spLeave}>${L('ออก', 'Leave')}</button></div></div>
    <div class="stage arena-stage painted" style=${'--spr:' + size + 'px;--stage-bg:' + Scenes.battle(mon.mode)}>
      <div class="fighter left"><${Hero} student=${hero} level=${lv} size=${size} anim=${g.anim.hero || ''} idle=${!g.anim.hero} fx=${fxOf(hero, lv)} fxColor=${QC.elemById[hero.element].color} /></div>
      <div class="fighter right"><${Monster} id=${mon.id} size=${size} face="left" anim=${g.anim.mon || ''} idle=${!g.anim.mon} />
        ${g.anim.mon === 'hit' ? html`<${HitFx} k=${g.anim.k} kind=${fxOf(hero, lv)} el=${hero.element} />` : null}
        <div class="hp boss dg-hp"><i style=${'width:' + (hpNow / hpMax * 100) + '%'}></i></div></div>
      ${g.phase === 'countdown' ? html`<${Countdown} onDone=${begin} />` : null}
    </div>
    <div class="panel pad battle-main sp-main">
      <div class="sp-q"><span class="qtext">${q && (g.phase === 'play' || g.phase === 'miss') ? Speed.text(q) + ' =' : g.phase === 'saving' ? L('กำลังตรวจ…', 'Marking…') : L('เตรียมตัว', 'Get ready')}</span>
        <span class=${'sp-ans' + (g.phase === 'miss' ? ' bad' : '')}>${g.phase === 'miss' ? g.last.q.ans : g.buf || html`<i>?</i>`}</span></div>
      <p class=${'sp-last small ' + (g.last ? (g.last.good ? 'good-text' : 'bad-text') : '')} aria-live="polite">${!g.last ? '\u00a0' : g.last.good ? '✔ ' + Speed.text(g.last.q) + ' = ' + g.last.q.ans : '✖ ' + Speed.text(g.last.q) + ' = ' + g.last.q.ans + L(' (ตอบ ', ' (you: ') + g.last.v + ')'}</p>
      <div class="sp-keys">${['7', '8', '9', '4', '5', '6', '1', '2', '3'].map(function (c) { return html`<button key=${c} class="sp-key" onPointerDown=${function (e) { e.preventDefault(); press(c); }}>${c}</button>`; })}
        <button class="sp-key alt" aria-label=${L('ลบตัวเลข', 'Delete')} onPointerDown=${function (e) { e.preventDefault(); press('back'); }}>⌫</button><button class="sp-key" onPointerDown=${function (e) { e.preventDefault(); press('0'); }}>0</button><button class="sp-key go" onPointerDown=${function (e) { e.preventDefault(); submit(); }}>${g.phase === 'miss' ? L('ต่อไป', 'Next') : L('ส่ง', 'OK')}</button></div>
    </div></section>`;
}
function Unsaved(p) {
  return html`<section class="page duel-wait"><div class="panel pad stack center"><${TeacherSay} kind="warn">${L('ส่งผลไม่สำเร็จ คำตอบยังอยู่ในหน้านี้ ลองส่งอีกครั้งทันทีเมื่ออินเทอร์เน็ตกลับมา', 'The result was not sent. Your answers are still here; try again as soon as you are online.')}</${TeacherSay}>
    <div class="row gap"><button class="btn ghost" onClick=${spLeave}>${L('กลับ', 'Back')}</button><button class="btn gold" onClick=${p.retry}>${L('ส่งอีกครั้ง', 'Send again')}</button></div></div></section>`;
}

// all questions on one page, like the paper; time per question = how long its box had the focus
function ExamRun(p) {
  var s = p.s, force = useState(0)[1], redraw = function () { force(function (n) { return n + 1; }); };
  var ref = useRef(null), box = useRef(null);
  if (!ref.current) ref.current = { phase: 'countdown', vals: [], ms: [], cur: -1, since: 0, dead: false };
  var g = ref.current, timer = useRef(0);
  var setP = function (ph) { g.phase = ph; redraw(); };
  var tick = function (i) { var now = performance.now(); if (g.cur >= 0) g.ms[g.cur] += now - g.since; g.cur = i; g.since = now; };
  var begin = async function () {
    setP('loading');
    try {
      g.run = await spBegin(s); if (g.dead) return;
      g.vals = g.run.qs.map(function () { return ''; }); g.ms = g.run.qs.map(function () { return 0; });
      g.t0 = performance.now(); setP('play'); timer.current = setTimeout(function () { setUI({ confirm: null }); submit(); }, s.limit);
      setTimeout(function () { var el = box.current && box.current.querySelector('input'); if (el) el.focus(); }, 30);
    } catch (e) { if (!g.dead) { failApi(e); spLeave(); } }
  };
  var submit = async function () {
    if (g.phase !== 'play') return;
    clearTimeout(timer.current); tick(-1); g.total = Math.round(performance.now() - g.t0);
    g.answers = g.vals.map(function (v) { return v === '' ? null : +v; }); g.ms = g.ms.map(Math.round);
    setP('saving'); await save();
  };
  var save = async function () {
    try { g.res = await spFinish(s, g.run, g.answers, g.ms.slice(), g.total); if (g.dead) return; g.endAt = Date.now(); sfx(g.res.record ? 'fanfare' : 'victory'); setP('done'); }
    catch (e) { if (!g.dead) { failApi(e); setP('unsaved'); } }
  };
  var ask = async function () {
    var left = g.vals.filter(function (v) { return v === ''; }).length;
    if (await askConfirm({ title: L('ส่งคำตอบ?', 'Hand in?'), body: left ? L('ยังไม่ได้ตอบ ' + left + ' ข้อ', left + ' not answered') : L('ตอบครบทุกข้อแล้ว', 'All answered'), ok: L('ส่งเลย', 'Hand in') })) submit();
  };
  var leave = async function () { if (g.phase !== 'play' || await askConfirm({ title: L('ออกจากสนามสอบ?', 'Leave the exam?'), body: L('คำตอบรอบนี้จะหายไป', 'This attempt will be lost'), ok: L('ออก', 'Leave'), danger: true })) spLeave(); };
  useEffect(function () {
    var warn = function (e) { if (g.phase === 'play') { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return function () { g.dead = true; clearTimeout(timer.current); window.removeEventListener('beforeunload', warn); };
  }, []);
  // the question list is drawn once: typing must stay light with 250 boxes
  var list = useMemo(function () {
    if (!g.run) return null;
    return g.run.qs.map(function (q, i) {
      return html`<label key=${i} class="ex-q"><small>${i + 1}.</small><span>${Speed.text(q)} =</span><input type="text" inputmode="numeric" enterkeyhint="next" autocomplete="off" maxlength="8" aria-label=${L('คำตอบข้อ ', 'Answer ') + (i + 1)}
        onFocus=${function () { tick(i); }} onInput=${function (e) { var v = e.target.value.replace(/[^0-9]/g, ''); if (v !== e.target.value) e.target.value = v; var was = g.vals[i]; g.vals[i] = v; if (!was !== !v) redraw(); }}
        onKeyDown=${function (e) { if (e.key !== 'Enter') return; e.preventDefault(); var all = box.current.querySelectorAll('input'); if (all[i + 1]) all[i + 1].focus(); else ask(); }} /></label>`;
    });
  }, [g.run]);
  if (g.phase === 'done') return html`<${SpeedResult} s=${s} qs=${g.run.qs} answers=${g.answers} ms=${g.ms} res=${g.res} endAt=${g.endAt} />`;
  if (g.phase === 'unsaved') return html`<${Unsaved} retry=${function () { setP('saving'); save(); }} />`;
  var done = g.vals.filter(Boolean).length;
  return html`<section class="page ex-run">
    <div class="ex-top panel"><b>${boardName(s.board)}</b><span class="pill">${L('ตอบแล้ว ', 'Done ')}${done}/${s.n}</span>${g.phase === 'play' ? html`<${RunClock} from=${g.t0} limit=${s.limit} />` : html`<span class="pill sp-clock">${clockTxt(s.limit)}</span>`}
      <button class="btn sm ghost" onClick=${leave}>${L('ออก', 'Leave')}</button><button class="btn sm gold" disabled=${g.phase !== 'play'} onClick=${ask}>${L('ส่งคำตอบ', 'Hand in')}</button></div>
    ${g.phase === 'countdown' ? html`<div class="panel ex-wait"><${Countdown} onDone=${begin} /></div>` : g.phase === 'play' ? html`<div class="panel pad ex-list" ref=${box}>${list}</div>` : html`<${Loading} text=${g.phase === 'saving' ? L('กำลังตรวจ…', 'Marking…') : ''} />`}
  </section>`;
}

// ================= RESULT =================
function SpeedResult(p) {
  var s = p.s, r = p.res, pr = p.practice, qs = p.qs, sel = useState(-1), pickI = sel[0], setPick = sel[1];
  var again = function () { spGo(pr ? { practice: pr } : { board: s.board }); };
  useEnterKey(true, function () { if (Date.now() - p.endAt > 900) again(); });
  if (!r.counted && !r.practice) return html`<section class="page duel-wait"><div class="panel pad stack center"><${TeacherSay} kind="warn">${r.why === 'late' ? L('ผลมาถึงช้าเกินเวลาที่กำหนด รอบนี้จึงไม่นับ', 'The result arrived too late, so this run does not count.') : L('เวลาของรอบนี้ไม่ตรงกับเซิร์ฟเวอร์ จึงไม่นับ ลองใหม่อีกครั้ง', 'The timing did not match the server, so this run does not count. Please try again.')}</${TeacherSay}>
    <div class="row gap"><button class="btn ghost" onClick=${spLeave}>${L('กลับ', 'Back')}</button><button class="btn gold" onClick=${again}>${L('เล่นอีกรอบ', 'Again')}</button></div></div></section>`;
  var sprint = s && (s.kind === 's20' || s.kind === 's60'), seen = sprint || pr ? r.right.length : qs.length;
  var ms = p.ms.slice(0, seen), max = Math.max.apply(null, ms.concat([1])), slowI = ms.indexOf(max);
  var op = pr ? pr.op : s.op, slow = Speed.timesOp(op) ? Speed.slowTables(qs.slice(0, seen), r.right, ms).slice(0, 3).map(function (x) { return x.t; }) : [];
  var tables = slow.filter(function (t) { return t <= 50; });
  var wrong = []; for (var i = 0; i < seen; i++) if (!r.right[i]) wrong.push(i);
  var show = pickI >= 0 ? pickI : slowI, chart = !pr && seen > 0 && seen <= 60 && max > 1;
  var tone_ = function (i) { return !r.right[i] ? 'bad' : ms[i] > 5000 ? 'slow' : ms[i] > 3000 ? 'mid' : 'fast'; };
  var big = pr ? r.ok + '/' + r.n : s.kind === 's20' ? secTxt(-r.points) : String(r.points), unit = pr ? L('ข้อ', 'right') : s.kind === 's20' ? L('วินาที', 'seconds') : s.kind === 's60' ? L('ข้อ ใน 60 วินาที', 'right in 60 s') : L('คะแนน', 'points');
  var copy = function () {
    var t = 'QuestDojo: ' + boardName(s.board) + '\n' + big + ' ' + unit + ' (' + L('ถูก ', 'right ') + r.ok + '/' + r.n + ')\nhttps://questdojorpg.mathaday.app/';
    try { navigator.clipboard.writeText(t).then(function () { toast(L('คัดลอกแล้ว', 'Copied')); }, function () { toast(L('คัดลอกไม่ได้', 'Could not copy'), 'err'); }); } catch (e) { toast(L('คัดลอกไม่ได้', 'Could not copy'), 'err'); }
  };
  var tile = function (label, val) { return html`<div class="tile"><small>${label}</small><b>${val}</b></div>`; };
  return html`<section class="page sp-result"><div class="panel pad stack">
    <div class="row between wrap gap"><span class="muted">${pr ? L('ฝึก ', 'Practice ') + opName(op) : boardName(s.board)}</span>${r.record ? html`<span class="pill gold">${L('สถิติใหม่!', 'New record!')}</span>` : null}</div>
    <div class="sp-big"><b>${big}</b> <span>${unit}</span></div>
    ${!pr && s.kind === 's20' && wrong.length ? html`<p class="small muted">${L('เวลาจริง ', 'Time ')}${secTxt(r.time)}${L(' วิ + โทษข้อผิด ', ' s + penalty ')}${wrong.length * 5}${L(' วิ', ' s')}</p>` : null}
    ${pr ? null : html`<div class="sp-tiles">${tile(L('แม่นยำ', 'Accuracy'), Math.round(r.acc * 100) + '%')}
      ${sprint ? tile(L('วิ/ข้อ', 'Sec/question'), seen ? secTxt(ms.reduce(function (a, b) { return a + b; }, 0) / seen) : '–') : tile(L('เวลาที่ใช้', 'Time used'), clockTxt(r.time))}
      ${sprint ? tile(L('คอมโบ', 'Combo'), r.combo) : tile(L('โบนัสเวลา', 'Time bonus'), '+' + r.bonus)}
      ${tile('EXP', '+' + r.exp)}</div>`}
    ${!pr && !r.guest && r.want > r.exp ? html`<p class="small muted">${L('EXP จากการฝึกเร็ววันนี้ครบ ' + Speed.EXP_DAY + ' แล้ว อันดับยังนับตามปกติ', 'Speed EXP is full for today (' + Speed.EXP_DAY + '). Ranks still count.')}</p>` : null}
    ${!pr && !r.ranked ? html`<p class="small muted">${s.kind === 's20' ? L('ต้องถูกอย่างน้อย 16 ข้อจึงได้ EXP และติดอันดับ', 'Get at least 16 right for EXP and a rank') : s.kind === 's60' ? L('ต้องถูก 10 ข้อขึ้นไป และแม่นยำ 80% จึงได้ EXP และติดอันดับ', '10 right and 80% accuracy are needed for EXP and a rank') : ''}</p>` : null}
    ${chart ? html`<div><div class="row between wrap small"><b>${L('เวลาแต่ละข้อ', 'Time per question')}</b><span class="bad-text">${(pickI >= 0 ? L('ข้อ ', 'Q') : L('ช้าสุด ข้อ ', 'Slowest: Q')) + (show + 1) + ': ' + Speed.text(qs[show]) + ' = ' + qs[show].ans + ' • ' + secTxt(ms[show]) + L(' วิ', ' s')}</span></div>
      <div class="sp-chart">${ms.map(function (v, i) { return html`<button key=${i} class=${tone_(i) + (i === show ? ' on' : '')} style=${'--h:' + Math.max(4, v / max * 100) + '%'} aria-label=${L('ข้อ ', 'Q') + (i + 1) + ' ' + secTxt(v) + L(' วินาที', ' s')} onClick=${function () { setPick(i); }}><i></i></button>`; })}</div>
      <div class="sp-key-line tiny muted"><span class="fast">${L('ไม่เกิน 3 วิ', 'up to 3 s')}</span><span class="mid">3–5 ${L('วิ', 's')}</span><span class="slow">${L('เกิน 5 วิ', 'over 5 s')}</span><span class="bad">${L('ผิด/ไม่ตอบ', 'wrong')}</span></div></div>` : null}
    ${slow.length && (!pr || wrong.length) ? html`<p>${L('แม่ที่ควรฝึกต่อ ', 'Tables to work on ')}${slow.map(function (t) { return html`<span key=${t} class="mu-chip bad">${t}</span>`; })}</p>` : null}
    ${wrong.length ? html`<details class="small"><summary>${L('ข้อที่ผิดหรือไม่ได้ตอบ ', 'Wrong or skipped: ')}${wrong.length}</summary><div class="sp-wrong">${wrong.slice(0, 60).map(function (i) { return html`<span key=${i}>${i + 1}) ${Speed.text(qs[i])} = <b>${qs[i].ans}</b></span>`; })}</div></details>` : null}
    <div class="sp-actions"><button class="btn gold big" onClick=${again}>${L('เล่นอีกรอบ', 'Play again')}</button>
      ${tables.length ? html`<button class="btn" onClick=${function () { spGo({ practice: { op: op, tables: tables } }); }}>${L('ฝึกแม่ ', 'Practise ')}${tables.join(', ')}</button><button class="btn" onClick=${function () { openSheet({ ops: [op], tables: tables }); }}>${L('พิมพ์แบบฝึกแม่เหล่านี้', 'Print a worksheet')}</button>` : null}
      ${pr ? null : html`<button class="btn" onClick=${copy}>${L('คัดลอกผล', 'Copy result')}</button>`}<button class="btn ghost" onClick=${spLeave}>${L('กลับ', 'Back')}</button></div>
    ${r.guest ? html`<p class="small">${L('รอบนี้ไม่ได้เก็บ EXP ', 'No EXP this time. ')}<button class="link" onClick=${function () { setUI({ page: 'create', sprun: null }); }}>${L('สร้างตัวละครฟรี', 'Create a free character')}</button></p>`
      : r.rank ? html`<p class="small">${L('อันดับสัปดาห์นี้ ', 'Rank this week ')}<b>#${r.rank}</b> <button class="link" onClick=${function () { UI.spboard = s.board; setUI({ page: 'board', sprun: null }); }}>${L('ดูอันดับ', 'See the ranks')}</button></p>` : null}
  </div></section>`;
}

// ================= PRACTICE CHOOSER =================
function PracticePage() {
  var op = SpPref.op, ts = useState([2]), tables = ts[0], setT = ts[1], rs = useState('a'), rng = rs[0], setR = rs[1];
  var times = Speed.timesOp(op), back = function () { setUI({ spview: '' }); };
  return html`<section class="page sp-narrow"><div class="panel pad stack">
    <div class="row between"><h1 class="h2">${L('ฝึกไม่จับเวลา', 'Practice')}</h1><button class="btn sm ghost" onClick=${back}>${L('กลับ', 'Back')}</button></div>
    <div class="seg">${Speed.OPS.map(function (o) { return html`<button key=${o.id} class=${op === o.id ? 'on' : ''} aria-pressed=${op === o.id} onClick=${function () { spSet({ op: o.id }); }}>${o.sym} ${L(o.th, o.en)}</button>`; })}</div>
    ${times ? html`<p class="small">${L('เลือกแม่ (เลือกได้หลายแม่)', 'Pick one or more tables')}</p><${TablePick} value=${tables} onChange=${setT} />`
      : html`<div class="sp-ranges">${Speed.ranges(op).map(function (r) { return html`<button key=${r.id} class=${'sp-range' + (rng === r.id ? ' on' : '')} aria-pressed=${rng === r.id} onClick=${function () { setR(r.id); }}><b>${L(r.th, r.en)}</b></button>`; })}</div>`}
    <button class="btn gold big" disabled=${times && !tables.length} onClick=${function () { spGo({ practice: times ? { op: op, tables: tables } : { op: op, range: Speed.rangeOf(op, rng) } }); }}>${L('เริ่มฝึก 20 ข้อ', 'Start 20 questions')}</button>
    <p class="muted small">${L('ตอบผิดจะเห็นเฉลยก่อนไปต่อ การฝึกนี้ไม่ได้ EXP', 'A miss shows the answer before you go on. No EXP here.')}</p></div></section>`;
}
function TablePick(p) {
  var all = []; for (var t = 2; t <= 25; t++) all.push(t);
  return html`<div class="tb-pick">${all.map(function (t) { var on = p.value.indexOf(t) >= 0; return html`<button key=${t} class=${on ? 'on' : ''} aria-pressed=${on} onClick=${function () { p.onChange(on ? p.value.filter(function (x) { return x !== t; }) : p.value.concat([t]).sort(function (a, b) { return a - b; })); }}>${t}</button>`; })}</div>`;
}

// ================= RANKS =================
function SpeedBoard() {
  var b0 = Speed.spec(UI.spboard) ? UI.spboard : SpPref.mode + '.' + SpPref.op + '.' + SpPref.rng[SpPref.op];
  var bs = useState(b0), board = bs[0], setB = bs[1], ps = useState('this'), period = ps[0], setPeriod = ps[1], ds = useState(null), data = ds[0], setData = ds[1];
  var s = Speed.spec(board), kind = s.kind, op = s.op === 'addsub' ? 'add' : s.op, me_ = Store.get();
  useEffect(function () {
    var alive = true; UI.spboard = board; setData(null);
    Store.speedBoard(board, period).then(function (d) { if (alive) setData(d); }).catch(function (e) { if (alive) setData({ error: apiErr(e) }); });
    return function () { alive = false; };
  }, [board, period]);
  var seg = function (items, val, on) { return html`<div class="seg sm" role="group">${items.map(function (o) { return html`<button key=${o[0]} class=${val === o[0] ? 'on' : ''} aria-pressed=${val === o[0]} onClick=${function () { on(o[0]); }}>${o[1]}</button>`; })}</div>`; };
  var toKind = function (k) { setB(k === 'ex' ? 'ex.mul' : k === 'mr' ? 'mr.' + op + '.200' : k + '.' + op + '.a'); };
  var toOp = function (o) { setB(kind === 'mr' ? 'mr.' + o + '.' + s.n : kind + '.' + o + '.' + s.range.id); };
  return html`<div class="stack">
    ${seg([['s20', '20 ' + L('ข้อ', 'Q')], ['s60', '60 ' + L('วินาที', 's')], ['ex', L('สนามสอบ', 'Exam')], ['mr', L('มาราธอน', 'Marathon')]], kind, toKind)}
    ${kind === 'ex' ? seg(Speed.EXAMS.map(function (x) { return ['ex.' + x.id, L(x.th, x.en)]; }), board, setB) : seg(Speed.OPS.map(function (o) { return [o.id, o.sym + ' ' + L(o.th, o.en)]; }), op, toOp)}
    ${kind === 'mr' ? seg(Speed.MARATHON.map(function (n) { return [String(n), n + L(' ข้อ', ' Q')]; }), String(s.n), function (n) { setB('mr.' + op + '.' + n); }) : kind === 'ex' ? null : seg(Speed.ranges(op).map(function (r) { return [r.id, L(r.th, r.en)]; }), s.range.id, function (r) { setB(kind + '.' + op + '.' + r); })}
    ${seg([['this', L('สัปดาห์นี้', 'This week')], ['last', L('สัปดาห์ที่แล้ว', 'Last week')], ['all', L('ตลอดกาล', 'All time')]], period, setPeriod)}
    ${!data ? html`<${Loading} />` : data.error ? html`<p class="err">${data.error}</p>` : html`
      <table class="grid lb"><thead><tr><th>#</th><th>${L('ผู้เล่น', 'Player')}</th><th>${L('ผล', 'Result')}</th></tr></thead><tbody>
        ${data.top.length ? data.top.map(function (r, i) { return html`<tr key=${r.id} class=${me_ && r.id === me_.id ? 'me' : ''}><td class="num">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td>
          <td><span class="who"><${Hero} student=${{ race: r.race, element: r.element }} level=${r.level} size=${28} mode="portrait" /><span class="sp-who"><b>${r.nick}</b><small class="muted">Lv.${r.level} • ${r.ok}/${r.n}${kind === 'ex' || kind === 'mr' ? ' • ' + clockTxt(r.ms) : ''}</small></span></span></td><td class="num">${scoreTxt(board, r)}</td></tr>`; })
          : html`<tr><td colspan="3" class="muted">${L('ยังไม่มีใครติดอันดับ เป็นคนแรกเลย!', 'No one here yet. Be the first!')}</td></tr>`}</tbody></table>
      <p class="small">${L('อันดับของคุณ: ', 'Your rank: ')}<b>${data.me ? '#' + data.me.rank : '–'}</b>${data.me ? ' (' + scoreTxt(board, data.me) + ')' : ''}</p>`}
    <button class="btn gold" onClick=${function () { if (kind === 'ex' || kind === 'mr') setUI({ page: 'speed', spview: '', modal: 'exam:' + board }); else spGo({ board: board }); }}>${L('เล่นโหมดนี้', 'Play this')}</button></div>`;
}
