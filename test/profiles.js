// Run: node test/profiles.js — profile lists are cleaned and combine the same way in any order; every topic has cover art.
const A = require('assert'), P = require('../js/profiles.js'), ART = require('../js/art.js'), T = require('../js/notes.js'), R = n => Math.floor(Math.random() * n);
A.deepEqual(P.clean(null), { main: { n: 'Me', a: 0, u: 0, x: 0 } }); A.equal(P.text(P.clean({})), '');
const c = P.clean({ main: { n: ' A\nB ', a: 99, u: -1, x: 1 }, '../x': { n: 'z' }, abcd: { n: 'x'.repeat(50), a: 2, u: 3, x: 1 }, efgh: 5 });
A.deepEqual(c, { main: { n: 'A B', a: 0, u: 0, x: 0 }, abcd: { n: 'x'.repeat(16), a: 2, u: 3, x: 1 } });
const rnd = () => P.clean(Object.fromEntries(['main', 'aaaa', 'bbbb', 'cccc'].filter(() => R(3)).map(k => [k, { n: 'N' + R(3), a: R(8), u: R(4), x: R(2) }])));
for (let i = 0; i < 20000; i++) { const [a, b, d] = [rnd(), rnd(), rnd()], m = P.merge(a, b); A.deepEqual(m, P.merge(b, a)); A.deepEqual(P.merge(m, b), m); A.deepEqual(P.merge(m, d), P.merge(a, P.merge(b, d))); }
for (const k of [...T.map(t => t.id), 'mock', 'mixed', 'weak', 'mistakes', 'paper']) { A.ok(ART.keys.includes(k), 'no cover art for ' + k); A.ok(!/undefined|NaN/.test(ART.svg(k)), k); }
A.equal(ART.avatars.length, 8); ART.avatars.forEach((_, i) => A.ok(!/undefined|NaN/.test(ART.avatar(i)))); console.log(`profiles ok; ${ART.keys.length} covers, ${ART.avatars.length} pictures`);
