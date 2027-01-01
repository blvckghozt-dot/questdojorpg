// node test/speed-api.mjs — the speed routes on a local worker (fresh players each run; about 20 s because the anti-cheat clock is real)
// Needs, from server/: npx wrangler dev --local --port 8798   (tables: schema.sql, or old tables + migrations/002-speed.sql). Other address: API=http://…
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const S = createRequire(import.meta.url)('../js/dojo-speed.js');
const B = process.env.API || 'http://127.0.0.1:8798', wait = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0, bad = 0;
const ok = (c, name, x) => { c ? n++ : bad++; console.log((c ? '  ✔ ' : '  ✘ ') + name + (c ? '' : '  → ' + JSON.stringify(x))); };
const call = async (tok, path, body) => { const r = await fetch(B + '/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(tok ? { 'x-dojo-token': tok } : {}) }, body: body && JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
const player = async () => { const r = await call(null, 'player', { nick: 'T' + Math.random().toString(36).slice(2, 9), race: 'human', element: 'fire' }); assert.ok(r.token, JSON.stringify(r)); return { tok: r.token, id: r.player.id }; };
// plays a board for `sec` real seconds; wrong = how many answers are wrong; claim = time sent instead of the real one
async function play(p, board, sec, { wrong = 0, count, claim, seed } = {}) {
  const st = await call(p.tok, 'speed/start', { board }); assert.ok(st.run, JSON.stringify(st));
  const qs = S.questions(board, seed ?? st.seed), k = count ?? S.spec(board).n; await wait(sec * 1000);
  const answers = qs.slice(0, k).map((q, i) => q.ans + (i < wrong ? 1 : 0)), each = (claim ?? sec * 1000 - 50) / k;
  return { run: st.run, answers, ms: answers.map(() => each), r: await call(p.tok, 'speed/finish', { run: st.run, answers, ms: answers.map(() => each), total: claim ?? sec * 1000 }) };
}
const [a, b, c, d, e] = await Promise.all([1, 2, 3, 4, 5].map(player));
const b20 = 's20.mul.a';
ok((await call(null, 'speed/start', { board: b20 })).status === 401, 'ไม่มีตัวละครขอโจทย์ไม่ได้');
ok((await call(a.tok, 'speed/start', { board: 's20.mul.zz' })).status === 400, 'โหมดที่ไม่มีจริงถูกปฏิเสธ');
const [fast, slow, bot, fewer, lie, short] = await Promise.all([
  play(a, b20, 10), play(b, b20, 14, { wrong: 1 }), play(c, b20, 1), play(d, b20, 9, { wrong: 6 }), play(e, b20, 12, { claim: 2000 }), play(c, 's60.add.b', 8, { count: 12 })
]);
ok(fast.r.counted && fast.r.ok === 20 && fast.r.exp === 1 && fast.r.record && fast.r.player.exp === 1, 'Sprint 20 ถูกหมด ได้ +1 EXP และเป็นสถิติ', fast.r);
ok(slow.r.points <= -(14000 - S.SLACK + 5000) && slow.r.ok === 19, 'ผิด 1 ข้อ บวก 5 วินาที', slow.r);
ok(bot.r.counted === false && bot.r.why === 'fast', 'ตอบ 20 ข้อใน 1 วินาที ไม่นับ', bot.r);
ok(fewer.r.counted && !fewer.r.ranked && fewer.r.exp === 0 && fewer.r.rank === null, 'ถูก 14/20 ไม่ได้ EXP ไม่ติดอันดับ', fewer.r);
ok(lie.r.counted && lie.r.time >= 12000 - S.SLACK - 5, 'โกงเวลาว่า 2 วินาที ถูกปรับตามนาฬิกาเซิร์ฟเวอร์', lie.r);
ok(short.r.counted && short.r.points === 12 && short.r.exp === 1, 'Sprint 60 นับจำนวนข้อที่ถูก', short.r);
ok((await call(a.tok, 'speed/finish', { run: fast.run, answers: fast.answers, ms: fast.ms })).status === 404, 'ส่งผลรอบเดิมซ้ำไม่ได้');
const st = await call(a.tok, 'speed/start', { board: b20 });
ok((await call(b.tok, 'speed/finish', { run: st.run, answers: [], ms: [] })).status === 404, 'ส่งผลรอบของคนอื่นไม่ได้');
const bd = await call(b.tok, 'speed/board?board=' + b20 + '&period=this'), at = (p) => bd.top.findIndex((x) => x.id === p.id);
ok(at(a) >= 0 && at(a) < at(b) && at(e) < at(b) && at(c) < 0 && at(d) < 0 && bd.me.rank === at(b) + 1, 'อันดับเรียงถูก คนที่ไม่ผ่านเกณฑ์ไม่ติด', bd);
ok((await call(null, 'speed/board?board=' + b20 + '&period=all')).top.some((x) => x.id === a.id), 'อันดับตลอดกาลดูได้โดยไม่ล็อกอิน');
ok(!(await call(null, 'speed/board?board=' + b20 + '&period=last')).top.some((x) => x.id === a.id), 'ผลสัปดาห์นี้ไม่โผล่ในสัปดาห์ที่แล้ว');
// EXP cap: three perfect exams at once = 15 wanted, 9 left today after the first sprint
const ex = await Promise.all(['ex.mul', 'ex.as1', 'ex.as2'].map((x) => play(a, x, 13))), me = await call(a.tok, 'me');
ok(ex.every((x) => x.r.counted && x.r.points === 30 + 14 * 3 && x.r.want === 5), 'สนามสอบถูกหมด: 30 + โบนัส 14 นาที × 3', ex.map((x) => x.r));
ok(me.player.exp === S.EXP_DAY && me.player.speed.exp === S.EXP_DAY && ex.reduce((s, x) => s + x.r.exp, 0) === 9, 'EXP ฝึกเร็วไม่เกินวันละ 10 แม้ส่งพร้อมกัน', me);
ok(Object.keys((await call(a.tok, 'speed/me')).best).length === 4, 'สถิติของฉันครบ 4 โหมด');
console.log(`ผ่าน ${n} · ไม่ผ่าน ${bad}`); process.exit(bad ? 1 : 0);
