// Run: node test/state.js — combining devices must lose nothing, count nothing twice, and not depend on order.
const A = require('assert'), G = require('../js/gen.js'); G.addBank(require('../js/bank.js')); const S = require('../js/state.js'), T = require('../js/notes.js');
const ids = Object.keys(G.T), R = n => Math.floor(Math.random() * n), same = (a, b, m) => A.deepStrictEqual({ ...a, live: null }, { ...b, live: null }, m); let clock = 1;
function act(s, dev) { const id = ids[R(12)], t = G.T[id].t, ok = R(2), d = `2027-01-${10 + R(9)}`; const x = (s.by[dev] ||= {})[t] ||= { n: 0, c: 0, t: 0 }; x.n++; x.c += ok; x.t += 9; clock++;
  if (!ok) { s.wrong[id] = { b: 0, due: d, u: clock }; delete s.gone[id]; } else if (s.wrong[id]) { delete s.wrong[id]; s.gone[id] = clock; }
  if (!R(5)) { s.mocks.push({ d, s: R(15), c: 1, a: 2, k: dev + clock }); s.mocks.sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : x.k < y.k ? -1 : 1); } if (!R(4)) { s.log[d] = [...new Set([...(s.log[d] || []), 'mixed'])]; s.done[t] ||= d; } if (!R(9)) { s.exam = S.EXAMS[R(6)]; s.examAt = clock; } S.total(s); }
(async () => {
  for (let r = 0; r < 400; r++) {
    const D = ['devaa', 'devbb', 'devcc'].map(() => S.fresh()), N = ['devaa', 'devbb', 'devcc']; let acts = 0;
    for (let i = 0; i < 40; i++) { const k = R(3); if (R(4)) { act(D[k], N[k]); acts++; } else D[k] = S.merge(D[k], S.clean(D[R(3)])); }
    const [a, b, c] = D, m = S.merge(S.merge(a, b), c); same(m, S.merge(c, S.merge(b, a)), 'order'); same(m, S.merge(m, a), 'repeat'); same(S.clean(m), m, 'clean');
    A.equal(Object.values(m.stats).reduce((x, v) => x + v.n, 0), acts, 'every answer counted once');
    if (r < 40) { const u = await S.unpack('https://x.io/#/load/' + await S.pack(m)); A.deepStrictEqual({ ...u, seen: {} }, { ...m, seen: {}, live: null }); }
  }
  const old = { exam: S.EXAMS[2], stats: { percent: { n: 10, c: 4, t: 99.5 } }, done: {}, log: {}, wrong: { 'pc-price': { s: 1, b: 1, due: '2027-01-01' } }, mocks: [{ d: '2027-01-01', s: 0, c: 0, a: 0 }, { d: '2027-01-01', s: 0, c: 0, a: 0 }] };
  const o = S.clean(old, 'devaa'); A.equal(o.stats.percent.n, 10); A.equal(o.mocks.length, 2); A.equal(o.exam, S.EXAMS[2]); A.ok(o.wrong['pc-price']); A.equal((await S.unpack(JSON.stringify(old))).stats.percent.c, 4);
  const evil = S.clean({ exam: '<img>', by: { __proto__: null, '<b>': { percent: { n: 1 } }, okok: { percent: { n: '<img>', c: 1 }, constructor: { n: 1 } } }, log: { '2027-01-01': ['<img>'] }, mocks: [{ d: '2027-01-01', s: '<img>', k: '<img>' }] }); A.ok(!JSON.stringify(evil).includes('<')); A.ok(!Object.hasOwn(evil.by.okok, 'constructor'));
  for (const bad of ['', 'junk', '{}', 'zAAAA', 'https://x.io/#/load/z123']) await A.rejects(S.unpack(bad));
  const big = S.fresh(); big.by = Object.fromEntries(['devaa', 'devbb'].map(d => [d, Object.fromEntries(T.map(t => [t.id, { n: 90 + R(50), c: R(90), t: R(9999) }]))])); T.forEach(t => big.done[t.id] = '2027-01-01'); for (let i = 10; i < 55; i++) big.log['2027-01-' + i] = ['mixed', 'mock', 'topic:' + T[i % 21].id]; for (let i = 0; i < 40; i++) big.mocks.push({ d: '2027-01-11', s: R(1500) / 100, c: R(9), a: 9, k: 'devaa' + 17e11 + R(1e9) }); ids.slice(0, 90).forEach(k => big.wrong[k] = { b: R(3), due: '2027-01-1' + R(9), u: 17e11 + R(1e10) });
  // previous year questions: mistakes, a timed paper in progress and its result all survive saving
  const py = S.clean(JSON.parse(JSON.stringify({ seen: { 'pyq-2024a-3': 2 }, wrong: { 'pyq-2024a-3': { b: 0, due: '2027-01-02', u: 5 } }, log: { '2027-01-01': ['paper', 'past'] }, mocks: [{ d: '2027-01-01', s: 13, c: 9, a: 9, k: 'devaa123-2024a' }], live: { q: [['pyq-2023-1', 0], ['pyq-2023-2', 0]], a: [1, null], mk: [], end: 9, i: 1 } }))); A.deepStrictEqual([py.seen['pyq-2024a-3'], py.wrong['pyq-2024a-3'].due, py.log['2027-01-01'].length, py.mocks[0].k, py.live.q.length, py.live.a[0]], [2, '2027-01-02', 2, 'devaa123-2024a', 2, 1]);
  console.log('state ok; link length after heavy use:', (await S.pack(big)).length);
})().catch(e => { console.error(e); process.exit(1); });
