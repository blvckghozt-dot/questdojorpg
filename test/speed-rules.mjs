// node test/speed-rules.mjs — question generator, marking and the anti-cheat check
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const S = createRequire(import.meta.url)('../js/dojo-speed.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('  ✔ ' + name); };
const boards = [...['s20', 's60'].flatMap(k => S.OPS.flatMap(o => ['a', 'b', 'c'].map(r => `${k}.${o.id}.${r}`))), ...S.EXAMS.map(x => 'ex.' + x.id), ...S.OPS.flatMap(o => S.MARATHON.map(c => `mr.${o.id}.${c}`))];
const calc = { mul: (x, y) => x * y, div: (x, y) => x / y, add: (x, y) => x + y, sub: (x, y) => x - y };

t(boards.length + ' boards: right answers, whole numbers, in range, no repeat in a row', () => {
  for (const b of boards) for (let seed = 1; seed <= 25; seed++) {
    const s = S.spec(b), qs = S.questions(b, seed); assert.equal(qs.length, s.n);
    qs.forEach((q, i) => {
      assert.equal(calc[q.op](q.x, q.y), q.ans, b); assert.ok(Number.isInteger(q.ans) && q.ans > 0, b + S.text(q));
      if (i) assert.notEqual(S.text(q), S.text(qs[i - 1]));
      if (q.op === 'mul') assert.ok(q.x >= s.a[0] && q.x <= s.a[1] && q.y >= s.b[0] && q.y <= s.b[1]);
      if (q.op === 'div') assert.ok(q.y >= s.a[0] && q.y <= s.a[1] && q.ans >= s.b[0] && q.ans <= s.b[1]);
      if (s.d) for (const v of [q.x, q.y]) assert.ok(String(v).length >= s.d[0] && String(v).length <= s.d[1], b + ' ' + S.text(q));
    });
    if (s.n <= 40) assert.equal(new Set(qs.map(S.text)).size, s.n, b);
  }
});
t('the same seed gives the same questions', () => assert.deepEqual(S.questions('ex.mul', 77), S.questions('ex.mul', 77)));
t('unknown boards are refused', () => { for (const b of ['', null, 's20.mul', 's20.mul.z', 's20.pow.a', 'ex.zzz', 'mr.mul.20', 'mr.mul.0200', 'mr.mul.200.1', 'ex.mul.x', 's20.constructor.a']) assert.equal(S.spec(b), null, String(b)); });
const qs = S.questions('ex.mul', 5), all = qs.map(q => q.ans), z = qs.map(() => 1000), ex = S.spec('ex.mul'), M = 60000;
t('contest example: 30 right with 5.23 minutes left = 45 points', () => { const r = S.mark(ex, qs, all, z, 15 * M - (5 * M + 23000)); assert.equal(r.bonus, 15); assert.equal(r.points, 45); assert.equal(r.exp, 5); });
t('one wrong answer = no time bonus', () => { const a = all.slice(); a[3]++; const r = S.mark(ex, qs, a, z, M); assert.equal(r.points, 29); assert.equal(r.bonus, 0); });
const s20 = S.spec('s20.mul.a'), q2 = S.questions('s20.mul.a', 9), a2 = q2.map(q => q.ans), m2 = q2.map(() => 2000);
t('sprint 20: 5 s for each miss; under 16 right is not ranked', () => {
  const a = a2.slice(); a[0]++; a[1]++; assert.equal(S.mark(s20, q2, a, m2).points, -50000);
  for (let i = 2; i < 5; i++) a[i]++; const r = S.mark(s20, q2, a, m2); assert.equal(r.ranked, false); assert.equal(r.exp, 0);
});
t('sprint 60: answers after 60 s are ignored', () => { const s = S.spec('s60.add.a'), q = S.questions('s60.add.a', 3).slice(0, 40), r = S.mark(s, S.questions('s60.add.a', 3), q.map(x => x.ans), q.map(() => 2000)); assert.equal(r.ok, 30); assert.equal(r.points, 30); });
t('timing check', () => {
  assert.equal(S.check(s20, a2, m2, 0, 40500), ''); assert.equal(S.check(s20, a2, m2, 0, 30000), 'clock'); assert.equal(S.check(s20, a2, a2.map(() => 100), 0, 2100), 'fast');
  assert.equal(S.check(s20, a2.slice(1), m2.slice(1), 0, 40000), 'shape'); assert.equal(S.check(s20, a2.map(String), m2, 0, 40000), 'shape'); assert.equal(S.check(s20, a2, a2.map(() => NaN), 0, 40000), 'shape');
  assert.equal(S.check(ex, all, z, 16 * M, 15 * M + 30000), 'late');
});
t('slow tables: the slowest first', () => { const q = [{ op: 'mul', x: 7, y: 8, ans: 56 }, { op: 'mul', x: 2, y: 3, ans: 6 }, { op: 'div', x: 36, y: 12, ans: 3 }]; assert.deepEqual(S.slowTables(q, [true, true, false], [3000, 1000, 4000]).map(x => x.t).slice(0, 2), [12, 3]); });
console.log('ผ่าน ' + n);
