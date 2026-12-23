// Run: node test/test.js — checks every template on many seeds, and re-solves many of them independently from the question text.
const G = require('../js/gen.js'), B = require('../js/bank.js'), T = require('../js/notes.js'); G.addBank(B);
const strip = s => s.replace(/<svg.*?<\/svg>/g, '').replace(/<sup>(.*?)<\/sup>/g, '^$1 ').replace(/<sub>.*?<\/sub>/g, '').replace(/<[^>]+>/g, ' ').replace(/(\d),(?=\d\d\d?(\D|$|,))/g, '$1');
const nums = s => (strip(s).match(/\d+(\.\d+)?/g) || []).map(Number);
const val = o => { const s = o.replace(/<[^>]+>/g, '').replace(/,/g, '').replace(/[₹°]/g, ''); const m = s.match(/^(\d+)\/(\d+)$/); return m ? m[1] / m[2] : parseFloat(s); };
const f = n => n < 2 ? 1 : n * f(n - 1), C = (n, r) => f(n) / f(r) / f(n - r);
const perms = w => { const S = new Set(); (function r(p, l) { if (!l.length) return S.add(p); [...new Set(l)].forEach(c => { const i = l.indexOf(c); r(p + c, l.slice(0, i) + l.slice(i + 1)); }); })('', w); return S; };
const cache = {}, pw = w => cache[w] ||= [...perms(w)];
const count = (a, b, p) => { let c = 0; for (let i = a; i <= b; i++)if (p(i)) c++; return c; };
const modp = (b, e, m) => { let r = 1; for (let i = 0; i < e; i++)r = r * b % m; return r; };
const V = {
  'pc-price': ([r]) => 100 - 100 / (1 + r / 100), 'pc-markup': ([m, d]) => 100 * (1 + m / 100) * (1 - d / 100) - 100,
  'pc-election': ([p, w]) => w / (p / 100 - (100 - p) / 100), 'pc-cisi': ([, r, d]) => { r = r / 100; return d / ((1 + r) ** 2 - 1 - 2 * r); },
  'ra-divide': ([t, a, b, c]) => t * c / (a + b + c) - t * a / (a + b + c), 'ra-replace': ([n, d, o]) => o + n * d,
  'ra-mix': ([t, a, b]) => t * a / (a + b) - t * b / (a + b), 'ra-ages': ([k, y, s]) => (s - 2 * y) / (k + 1), 'ra-dilute': ([v, r]) => { let m = v; m -= r * m / v; m -= r * m / v; return m; },
  'wo-leave': ([a, b, d]) => (1 - d / a - d / b) * b, 'wo-pipes': ([a, b, c]) => 1 / (1 / a + 1 / b - 1 / c), 'wo-men': ([m, d, , m2]) => m * d / m2, 'wo-pairs': ([a, b, c]) => 2 / (1 / a + 1 / b + 1 / c),
  'sp-platform': ([l, p, t]) => (l + p) / t * 3.6, 'sp-avg': ([a, b]) => 2 / (1 / a + 1 / b), 'sp-opp': ([l, m, a, b]) => (l + m) / ((a + b) / 3.6), 'sp-boat': ([d, t, u, v]) => (d / t - u / v) / 2, 'sp-late': ([a, l, b, e]) => (l + e) / 60 / (1 / a - 1 / b),
  'nu-rem': ([b, e, m]) => modp(b, e, m), 'nu-unit': ([b, e]) => modp(b, e, 10), 'nu-zeros': ([n]) => { let x = 1n; for (let i = 2n; i <= n; i++)x *= i; return String(x).match(/0*$/)[0].length; }, 'nu-factors': ([n]) => count(1, n, i => n % i === 0),
  'nu-lcm': ([r, , a, b, c]) => { for (let x = r + 1; ; x++)if ([a, b, c].every(d => x % d === r)) return x; }, 'nu-hcf': ([x, y, L]) => L / (x * y),
  'se-divis': ([a, b, k]) => count(a, b, i => i % k === 0), 'se-apterm': ([p, x, q, y, r]) => x + (r - p) * (y - x) / (q - p), 'se-apsum': ([n, a, b]) => { let s = 0; for (let i = 0; i < n; i++)s += a + i * (b - a); return s; }, 'se-gpinf': ([a, b]) => { let s = 0, t = a; for (let i = 0; i < 400; i++) { s += t; t *= b / a; } return s; }, 'se-telescope': n => { let s = 0, N = n[n.length - 2]; for (let i = 1; i <= N; i++)s += 1 / i / (i + 1); return s; },
  'ge-path': ([l, b, w]) => (l + 2 * w) * (b + 2 * w) - l * b, 'ge-tri': ([a, b, c]) => { const s = (a + b + c) / 2; return Math.sqrt(s * (s - a) * (s - b) * (s - c)); }, 'ge-melt': ([R, r]) => R ** 3 / r ** 3,
  'co-word': (n, q) => pw(q.match(/word ([A-Z]+)/)[1]).length, 'co-vowels': (n, q) => pw(q.match(/of ([A-Z]+)/)[1]).filter(w => /^[^AEIOU]*[AEIOU]+[^AEIOU]*$/.test(w)).length,
  'co-committee': ([k, m, w]) => { let c = 0; for (let b = 0; b < 1 << (m + w); b++) { let n = 0; for (let i = 0; i < m + w; i++)n += b >> i & 1; if (n === k && b >> m) c++; } return c; },
  'co-hand': ([h]) => { for (let n = 2; ; n++)if (n * (n - 1) / 2 === h) return n; }, 'co-digits': ([, ...d]) => count(100, 998, x => { const s = [...'' + x]; return x % 2 === 0 && new Set(s).size === 3 && s.every(c => d.includes(+c)); }),
  'co-paths': n => { const [a, b] = n.slice(-2), g = (x, y) => x && y ? g(x - 1, y) + g(x, y - 1) : 1; return g(a, b); },
  'pr-dice': ([s], q) => { let c = 0; for (let i = 1; i < 7; i++)for (let j = 1; j < 7; j++)if (q.includes('at least') ? i + j >= s : i + j === s) c++; return c / 36; },
  'pr-balls': ([r, b]) => C(r, 2) / C(r + b, 2), 'pr-diff': ([r, b]) => r * b / C(r + b, 2), 'pr-solve': n => { const [, a, , b, , c] = n; return 1 - (1 - 1 / a) * (1 - 1 / b) * (1 - 1 / c); },
  'pr-coins': ([n, k]) => { let c = 0; for (let b = 0; b < 1 << n; b++)if ([...b.toString(2)].filter(x => x === '1').length === k) c++; return c / 2 ** n; }, 'pr-bayes': ([a, x, y]) => a * x / (a * x + (100 - a) * y),
  'st-venn': ([t, a, b, c]) => t - (a + b - c), 'st-median': n => { n = n.slice().sort((a, b) => a - b); return (n[2] + n[3]) / 2; }, 'st-wrong': ([n, m, r, w]) => (n * m - w + r) / n, 'st-three': ([a, b, c, x, y, z, g]) => a + b + c - x - y - z + g,
  'da-table': n => { const [a, p, b, q, c, r] = n; return (a * p + b * q + c * r) / (a + b + c); },
  'cu-paint': ([, ], q) => { const N = Math.round(Math.cbrt(+strip(q).match(/into (\d+)/)[1])), k = /no painted/.test(q) ? 0 : +q.match(/exactly (\d)/)[1]; let c = 0; for (let x = 0; x < N; x++)for (let y = 0; y < N; y++)for (let z = 0; z < N; z++)if ([x, y, z].reduce((s, v) => s + (v === 0) + (v === N - 1), 0) === k) c++; return c; },
  'cu-squares': ([n], q) => { let s = 0; for (let w = 1; w <= n; w++)for (let h = 1; h <= n; h++)if (/rectangles/.test(q) || w === h) s += (n - w + 1) * (n - h + 1); return s; },
  'cu-angle': ([h, m]) => { const a = Math.abs((h % 12 + m / 60) / 12 - m / 60) * 360; return Math.min(a, 360 - a); },
  're-walk': ([a, b, c]) => Math.hypot(a - c, b)
};
let n = 0, v = 0, bad = 0; const fail = (id, s, q, why) => { if (bad++ < 15) console.log('FAIL', id, s, why, '\n ', strip(q.q).slice(0, 200), '\n ', q.o.map(strip), q.a); };
for (const id in G.T) for (let s = 1; s <= (G.T[id].bank ? 3 : 400); s++) {
  let q; try { q = G.make(id, s * 7919); } catch (e) { console.log('THROW', id, s, e.message); bad++; break; } n++;
  if (q.o.length !== 4 || new Set(q.o).size !== 4 || !(q.a in q.o)) fail(id, s, q, 'options');
  if (/undefined|NaN|Infinity/.test(JSON.stringify([q.q, q.o, q.s]))) fail(id, s, q, 'bad text');
  if (/\d\.\d{5}/.test(strip(q.q + q.s))) fail(id, s, q, 'float noise: ' + strip(q.s));
  if (JSON.stringify(G.make(id, s * 7919)) !== JSON.stringify(q)) fail(id, s, q, 'not reproducible');
  if (V[id]) { v++; const want = V[id](nums(q.q), q.q); if (!(Math.abs(want - val(q.o[q.a])) < .006)) fail(id, s, q, 'expected ' + want); q.o.forEach((o, i) => { if (i !== q.a && Math.abs(want - val(o)) < 1e-6) fail(id, s, q, 'two right answers'); }); }
  if (q.chk && q.chk.cl) { const all = [...perms('01234')].map(p => [...p].map(i => q.chk.names[i])); const ok = all.filter(p => q.chk.cl.every(c => c[1](p))); if (ok.length !== 1 || ok[0].join() !== q.chk.sol.join()) fail(id, s, q, 'not unique'); }
}
for (const t of T) { const k = Object.values(G.T).filter(x => x.t === t.id); if (k.length < 2) { console.log('thin topic', t.id, k.length); bad++; } }
Object.keys(G.T).forEach(i => { if (!T.some(t => t.id === G.T[i].t)) { console.log('no topic for', i); bad++; } });
console.log(`${Object.keys(G.T).length} templates, ${n} questions checked, ${v} re-solved independently, ${bad} problems`);
process.exit(bad ? 1 : 0);
