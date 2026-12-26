/* QuestDojo RPG — speed training rules shared by the web page and the server (pure functions, no DOM).
   A "board" id names one kind of run and also its ranking table:
     s20.<op>.<range>   Sprint: 20 questions against the clock
     s60.<op>.<range>   Sprint: as many as possible in 60 seconds
     ex.<exam>          exam room: contest rules, all questions on one page
     mr.<op>.<count>    marathon: 200 / 250 questions in 30 minutes (our own drill, not a contest rule)
   Browser: defines the global Speed (needs QC). Server: import Speed from './dojo-speed.js'. */
(function (root, factory) {
  var QCref = typeof QC !== 'undefined' ? QC : (typeof require === 'function' ? require('./qc-core.js') : null);
  var Speed = factory(QCref);
  if (typeof module !== 'undefined' && module.exports) module.exports = Speed;
  else root.Speed = Speed;
})(typeof self !== 'undefined' ? self : this, function (QC) {
  'use strict';

  var OPS = [
    { id: 'mul', sym: '×', th: 'คูณ', en: 'Multiply' }, { id: 'div', sym: '÷', th: 'หาร', en: 'Divide' },
    { id: 'add', sym: '+', th: 'บวก', en: 'Add' }, { id: 'sub', sym: '−', th: 'ลบ', en: 'Subtract' }
  ];
  var opById = Object.create(null); OPS.forEach(function (o) { opById[o.id] = o; });
  var TIMES = [
    { id: 'a', th: 'แม่ 2–12', en: 'Tables 2–12', sub: '2–12', a: [2, 12], b: [2, 12] },
    { id: 'b', th: 'แม่ 13–25', en: 'Tables 13–25', sub: '2–12', a: [13, 25], b: [2, 12] },
    { id: 'c', th: 'โจทย์ยาก', en: 'Hard', sub: '13–50', a: [13, 50], b: [13, 50] }
  ];
  var DIGITS = [
    { id: 'a', th: '1–2 หลัก', en: '1–2 digits', d: [1, 2] },
    { id: 'b', th: '2–3 หลัก', en: '2–3 digits', d: [2, 3] },
    { id: 'c', th: '3–4 หลัก', en: '3–4 digits', d: [3, 4] }
  ];
  function timesOp(op) { return op === 'mul' || op === 'div'; }
  function ranges(op) { return timesOp(op) ? TIMES : DIGITS; }
  function rangeOf(op, id) { return ranges(op).filter(function (r) { return r.id === id; })[0] || null; }

  var MIN = 60000, BONUS = 3;
  // Contest rules of the association that runs the T.MODEX events (MATH QUICK and V-UP documents, read 26 Dec 2026):
  // 1 point each, no penalty; all correct = +3 for each full minute left; equal points = faster hand-in wins.
  // The V-UP document does not state its time limit in its rules, so 15 minutes there is ours (timeNote).
  var EXAMS = [
    { id: 'mul', op: 'mul', n: 30, limit: 15 * MIN, a: [2, 50], b: [2, 50], th: 'สูตรคูณไว', en: 'Speed multiplication', sub: { th: 'แม่ 2–50 × 2–50', en: '2–50 × 2–50' } },
    { id: 'as1', op: 'addsub', n: 30, limit: 15 * MIN, d: [1, 3], timeNote: true, th: 'บวก–ลบ ป.1–4', en: 'Add/subtract, grades 1–4', sub: { th: 'ตัวเลข 1–3 หลัก', en: '1–3 digits' } },
    { id: 'as2', op: 'addsub', n: 30, limit: 15 * MIN, d: [1, 4], timeNote: true, th: 'บวก–ลบ ป.1–6', en: 'Add/subtract, grades 1–6', sub: { th: 'ตัวเลข 1–4 หลัก', en: '1–4 digits' } },
    { id: 'as3', op: 'addsub', n: 40, limit: 15 * MIN, d: [1, 6], timeNote: true, th: 'บวก–ลบ มัธยม', en: 'Add/subtract, secondary', sub: { th: 'ตัวเลข 1–6 หลัก', en: '1–6 digits' } }
  ];
  var MARATHON = [200, 250];
  var WRONG_MS = 5000;             // Sprint 20: each wrong answer adds 5 seconds to the ranked time
  var MAX60 = 150;                 // questions prepared for a 60-second run

  // board id → what to play, or null when the id is not one of ours
  function spec(board) {
    var p = String(board || '').split('.'), r;
    if ((p[0] === 's20' || p[0] === 's60') && p.length === 3 && opById[p[1]] && (r = rangeOf(p[1], p[2])))
      return { board: p.join('.'), kind: p[0], op: p[1], range: r, n: p[0] === 's20' ? 20 : MAX60, limit: p[0] === 's20' ? 10 * MIN : MIN, a: r.a, b: r.b, d: r.d };
    if (p[0] === 'ex' && p.length === 2) {
      var x = EXAMS.filter(function (e) { return e.id === p[1]; })[0];
      return x ? { board: p.join('.'), kind: 'ex', op: x.op, exam: x, n: x.n, limit: x.limit, a: x.a, b: x.b, d: x.d } : null;
    }
    if (p[0] === 'mr' && p.length === 3 && opById[p[1]] && MARATHON.indexOf(+p[2]) >= 0 && String(+p[2]) === p[2])
      return { board: p.join('.'), kind: 'mr', op: p[1], n: +p[2], limit: 30 * MIN, a: timesOp(p[1]) ? [2, 25] : null, b: timesOp(p[1]) ? [2, 12] : null, d: timesOp(p[1]) ? null : [1, 3] };
    return null;
  }

  function rint(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function digits(rng, d) { return d === 1 ? rint(rng, 1, 9) : rint(rng, Math.pow(10, d - 1), Math.pow(10, d) - 1); }
  // o: { op, a:[lo,hi], b:[lo,hi], tables:[…] (instead of a), d:[lo,hi] digits } or { list: [o, …] } to mix several
  function one(rng, o) {
    if (o.list) o = o.list[Math.floor(rng() * o.list.length)];
    var op = o.op === 'addsub' ? (rng() < 0.5 ? 'add' : 'sub') : o.op, a, b;
    if (timesOp(op)) {
      a = o.tables && o.tables.length ? o.tables[Math.floor(rng() * o.tables.length)] : rint(rng, o.a[0], o.a[1]);
      b = rint(rng, o.b[0], o.b[1]);
      return op === 'mul' ? { op: op, x: a, y: b, ans: a * b } : { op: op, x: a * b, y: a, ans: b };
    }
    var d = rint(rng, o.d[0], o.d[1]);
    a = digits(rng, d); b = digits(rng, d);
    if (op === 'add') return { op: op, x: a, y: b, ans: a + b };
    if (a === b) a = a % 10 === 9 ? a - 1 : a + 1;
    return { op: op, x: Math.max(a, b), y: Math.min(a, b), ans: Math.abs(a - b) };
  }
  function keyOf(q) { return q.op + q.x + ',' + q.y; }
  // no question repeats until the range runs out, and never twice in a row
  function build(o, n, seed) {
    var rng = QC.mulberry32(seed >>> 0), out = [], seen = {}, last = '';
    for (var i = 0; i < n; i++) {
      var q, k, t = 0;
      do { q = one(rng, o); k = keyOf(q); t++; } while (t < 300 && (seen[k] || k === last));
      if (seen[k]) seen = {};
      seen[k] = 1; last = k; out.push(q);
    }
    return out;
  }
  function questions(board, seed) { var s = spec(board); return s ? build(s, s.n, seed) : null; }
  function text(q) { return q.x + ' ' + opById[q.op].sym + ' ' + q.y; }

  // ---------- marking ----------
  // answers: numbers (null = not answered); ms: time spent on each question; total: the whole time used (exam room only)
  // points: what the ranking sorts by (higher first), then time (lower first). exp: before the daily cap.
  function mark(s, qs, answers, ms, total) {
    var n = s.n, ok = 0, tried = 0, combo = 0, best = 0, sum = 0, lastOk = 0, right = [];
    for (var i = 0; i < n; i++) {
      var has = i < answers.length && answers[i] !== null && answers[i] !== undefined;
      if (s.kind === 's60') { if (i >= answers.length || sum + ms[i] > s.limit) break; }
      var good = has && answers[i] === qs[i].ans;
      if (has) tried++;
      sum += ms[i] || 0;
      right.push(good);
      if (good) { ok++; combo++; best = Math.max(best, combo); lastOk = sum; } else combo = 0;
    }
    var of = s.kind === 's60' ? tried : n, acc = of ? ok / of : 0, r = { ok: ok, n: of, tried: tried, acc: acc, combo: best, right: right, bonus: 0 };
    if (s.kind === 's20') { r.time = sum; r.points = -(sum + (n - ok) * WRONG_MS); r.ranked = acc >= 0.8; r.exp = r.ranked ? 1 : 0; }
    else if (s.kind === 's60') { r.time = lastOk; r.points = ok; r.ranked = ok >= 10 && acc >= 0.8; r.exp = r.ranked ? 1 : 0; }
    else {
      r.time = Math.min(s.limit, total);
      if (ok === n) r.bonus = Math.floor((s.limit - r.time) / MIN) * BONUS;
      r.points = ok + r.bonus; r.ranked = ok > 0;
      r.exp = ok === n ? 5 : acc >= 0.8 ? 4 : acc >= 0.6 ? 3 : 0;
    }
    return r;
  }
  var EXP_DAY = 10;                // most EXP a day from speed training
  function dayKey(ms) { return QC.bangkokDate(new Date(ms == null ? Date.now() : ms)); }

  // Is this result believable? elapsed = server clock from handing out the questions to receiving the answers.
  // Returns '' when fine, or a reason. SLACK covers the network; claimed time is raised to the server's when it is lower.
  var SLACK = 2500, FASTEST = 400;
  function check(s, answers, ms, total, elapsed) {
    if (!Array.isArray(answers) || !Array.isArray(ms) || answers.length !== ms.length || answers.length > s.n) return 'shape';
    if (s.kind !== 's60' && answers.length !== s.n) return 'shape';
    var sum = 0, tried = 0;
    for (var i = 0; i < ms.length; i++) {
      if (!(typeof ms[i] === 'number' && ms[i] >= 0 && ms[i] <= 60 * MIN)) return 'shape';
      if (answers[i] !== null && !(Number.isSafeInteger(answers[i]) && answers[i] >= 0)) return 'shape';
      if (answers[i] !== null) tried++;
      sum += ms[i];
    }
    if (s.kind === 'ex' || s.kind === 'mr') {
      if (!(typeof total === 'number' && total >= 0)) return 'shape';
      if (elapsed > s.limit + 20000) return 'late';
    } else if (s.kind === 's60') { if (elapsed > s.limit + 5000) return 'late'; }   // tight: a longer wait could hide extra answering time
    else if (elapsed > s.limit + 20000) return 'late';
    if (tried && elapsed < tried * FASTEST) return 'fast';
    if (sum > elapsed + 2000) return 'clock';
    return '';
  }

  // the times tables that cost the most time: [{ t, avg }] slowest first (a wrong answer counts as 5 s more)
  function slowTables(qs, right, ms) {
    var g = {};
    qs.forEach(function (q, i) {
      if (i >= right.length || !timesOp(q.op)) return;
      var a = q.op === 'mul' ? q.x : q.y, b = q.op === 'mul' ? q.y : q.ans, v = (ms[i] || 0) + (right[i] ? 0 : WRONG_MS);
      (a === b ? [a] : [a, b]).forEach(function (t) { (g[t] = g[t] || []).push(v); });
    });
    return Object.keys(g).map(function (t) { return { t: +t, avg: g[t].reduce(function (x, y) { return x + y; }, 0) / g[t].length }; })
      .filter(function (x) { return x.t >= 2; }).sort(function (x, y) { return y.avg - x.avg; });
  }

  return { OPS: OPS, opById: opById, EXAMS: EXAMS, MARATHON: MARATHON, WRONG_MS: WRONG_MS, EXP_DAY: EXP_DAY, SLACK: SLACK, timesOp: timesOp, ranges: ranges, rangeOf: rangeOf,
    spec: spec, build: build, questions: questions, text: text, mark: mark, check: check, dayKey: dayKey, slowTables: slowTables };
});
