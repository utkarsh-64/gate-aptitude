// Run: node test/pyq.js — checks the previous year questions: labels, topics, options, figures, answers, and that they stay out of generated sets.
const fs = require('fs'), path = require('path'), G = require('../js/gen.js'), T = require('../js/notes.js'), P = require('../js/pyq.js'); G.addBank(require('../js/bank.js')); P.add(G);
let bad = 0, n = 0; const fail = (...x) => { bad++; console.log('FAIL', ...x); }, root = path.join(__dirname, '..'), used = new Set();
const text = s => s.replace(/<sup>(.*?)<\/sup>/g, '^$1').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[\s,.'"₹%()]/g, '').replace(/^Rs/, '').toLowerCase();
const years = [...new Set(P.map(p => p.y))]; if (years.join() !== Array.from({ length: 17 }, (_, i) => 2010 + i).join()) fail('years', years);
for (const p of P) {
  if (!new RegExp(`^GATE ${p.y} CS(, Set [123])?$`).test(p.name) || p.k.slice(0, 4) !== String(p.y)) fail(p.k, 'name', p.name);
  if (p.ids.length !== 10 && !(p.ids.length === 9 && /left out/.test(p.note))) fail(p.k, 'has', p.ids.length);
  p.Q.forEach(([no, t, q, o, a, s]) => {
    n++; const id = `pyq-${p.k}-${no}`, e = G.T[id], m = G.make(id, 5);
    if (!T.some(x => x.id === t)) fail(id, 'topic', t); if (e.m !== (no > 5 ? 2 : 1) || !e.src.startsWith(p.name)) fail(id, 'marks or label');
    if (o.length !== 4 || new Set(o).size !== 4 || !(a in o) || o.some(x => !x.trim())) fail(id, 'options'); if (m.a !== a || m.o.join() !== o.join()) fail(id, 'options must keep their original order');
    if (/undefined|NaN|\\|\[IMG\]|\{[^}]*\||\^\{|_\{/.test(q + o + s)) fail(id, 'leftover markup'); if (s.length < 25) fail(id, 'explanation');
    for (const x of [q, s, ...o]) for (const g of ['b', 'u', 'i', 'span', 'sup', 'sub', 'table', 'p']) if ((x.match(new RegExp(`<${g}[ >]`, 'g')) || []).length !== (x.match(new RegExp(`</${g}>`, 'g')) || []).length) fail(id, 'unclosed', g);
    (q.match(/<img[^>]*>/g) || []).forEach(i => { const f = i.match(/src="([^"]+)"/)[1]; used.add(path.basename(f)); if (!fs.existsSync(path.join(root, f))) fail(id, 'missing', f); if (!/alt="[^"]{15,}"/.test(i)) fail(id, 'alt text'); });
    // the bold part of the explanation must name the answer, and no other option
    const B = (s.match(/<b>.*?<\/b>/g) || []).map(text), L = 'abcd'; if (!B.length) return fail(id, 'no bold answer');
    if (process.argv[2] && !B.some(b => b === L[a] || b === text(o[a]) || b.length > 3 && text(o[a]).includes(b) || text(o[a]).length > 1 && b.includes(text(o[a])))) console.log(id, L[a], '|', o[a].replace(/<[^>]+>/g, ''), '|', B.join(' ; '));
    if (B.some(b => 'abcd'.includes(b) && b.length === 1 && b !== L[a] && !/^[a-d]$/.test(text(o[a])))) fail(id, 'explanation names another option');
  });
}
fs.readdirSync(path.join(root, 'img/pyq')).forEach(f => { if (!used.has(f)) fail('unused figure', f); });
for (let i = 0; i < 300; i++) for (const [id] of G.draw(T.map(t => t.id), 10)) if (G.T[id].py) fail('real question in a generated set', id);
console.log(`${P.length} papers, ${n} questions, ${used.size} figures, ${bad} problems`); process.exit(bad ? 1 : 0);
