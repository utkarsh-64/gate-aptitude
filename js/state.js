/* Saved progress: validation, combining two devices, and packing into a link. */
(function (root) {
  const node = typeof module !== 'undefined', G = node ? require('./gen.js') : root.Gen, TP = node ? require('./notes.js') : TOPICS, PQ = node && require('./pyq.js').add(G), isTopic = Object.fromEntries(TP.map(t => [t.id, 1]));
  const EXAMS = ['2027-02-06', '2027-02-07', '2027-02-13', '2027-02-14', '2027-02-20', '2027-02-21'];
  // by: answer counts per device, so combining never counts the same answers twice. stats: their total.
  const fresh = () => ({ exam: EXAMS[0], examAt: 0, by: {}, stats: {}, done: {}, log: {}, wrong: {}, gone: {}, seen: {}, mocks: [], live: null });
  const n = x => { x = Number(x); return x > 0 && isFinite(x) ? x : 0; }, day = d => /^\d{4}-\d\d-\d\d$/.test(d), ob = x => Object.entries(x && typeof x === 'object' ? x : {}), q = k => Object.hasOwn(G.T, k), top = k => Object.hasOwn(isTopic, k);
  function total(s) { s.stats = {}; Object.values(s.by).forEach(b => ob(b).forEach(([k, v]) => { const t = s.stats[k] = s.stats[k] || { n: 0, c: 0, t: 0 }; t.n += v.n; t.c += v.c; t.t += v.t; })); return s; }
  // Accept only expected shapes, so a link or pasted text cannot inject markup.
  function clean(o, dev) {
    const r = fresh(); o = o && typeof o === 'object' ? o : {};
    if (EXAMS.includes(o.exam)) { r.exam = o.exam; r.examAt = n(o.examAt); }
    ob(o.by || { [dev]: o.stats }).forEach(([d, b]) => { if (/^[a-z0-9]{4,12}$/.test(d)) { r.by[d] = {}; ob(b).forEach(([k, v]) => { if (top(k) && v) r.by[d][k] = { n: n(v.n), c: n(v.c), t: Math.round(n(v.t)) }; }); } });
    ob(o.done).forEach(([k, v]) => { if (top(k) && day(v)) r.done[k] = v; });
    ob(o.log).forEach(([k, v]) => { if (day(k) && Array.isArray(v)) r.log[k] = v.filter(x => /^[a-z:]+$/.test(x)); });
    ob(o.wrong).forEach(([k, v]) => { if (q(k) && v && day(v.due)) r.wrong[k] = { b: Math.min(2, n(v.b)), due: v.due, u: n(v.u) }; });
    ob(o.gone).forEach(([k, v]) => { if (q(k)) r.gone[k] = n(v); });
    ob(o.seen).forEach(([k, v]) => { if (q(k)) r.seen[k] = n(v); });
    const dup = {}; if (Array.isArray(o.mocks)) o.mocks.forEach(m => { if (!m || !day(m.d)) return; const x = { d: m.d, s: Number(m.s) || 0, c: n(m.c), a: n(m.a) }, z = [x.d, x.s, x.c, x.a].join('_'); dup[z] = (dup[z] || 0) + 1; x.k = /^[\w.-]{1,60}$/.test(m.k) ? String(m.k) : z + '_' + dup[z]; r.mocks.push(x); });
    const l = o.live; if (l && Array.isArray(l.q) && l.q.length && l.q.every(x => Array.isArray(x) && q(x[0]))) r.live = { q: l.q.map(x => [x[0], n(x[1])]), a: l.q.map((_, i) => { const v = l.a && l.a[i]; return [0, 1, 2, 3].includes(v) ? v : null; }), mk: l.q.map((_, i) => !!(l.mk && l.mk[i])), end: n(l.end), i: Math.min(n(l.i), l.q.length - 1) };
    return total(r);
  }
  // Combine two clean states. Order does not matter and repeating it changes nothing. A mock in progress stays on its own device (a).
  function merge(a, b) {
    const r = fresh(), B = b.examAt > a.examAt ? b : a; r.exam = B.exam; r.examAt = B.examAt; r.live = a.live;
    [a, b].forEach(s => {
      ob(s.by).forEach(([d, t]) => { const x = r.by[d] = r.by[d] || {}; ob(t).forEach(([k, v]) => { if (!x[k] || v.n > x[k].n) x[k] = { ...v }; }); });
      ob(s.done).forEach(([k, v]) => { if (!r.done[k] || v < r.done[k]) r.done[k] = v; });
      ob(s.log).forEach(([k, v]) => { r.log[k] = [...new Set([...(r.log[k] || []), ...v])].sort(); });
      ob(s.seen).forEach(([k, v]) => { r.seen[k] = Math.max(r.seen[k] || 0, v); });
      ob(s.gone).forEach(([k, v]) => { r.gone[k] = Math.max(r.gone[k] || 0, v); });
      ob(s.wrong).forEach(([k, v]) => { const w = r.wrong[k]; if (!w || v.u > w.u || v.u === w.u && (v.due < w.due || v.due === w.due && v.b < w.b)) r.wrong[k] = { ...v }; });
      s.mocks.forEach(m => { if (!r.mocks.some(x => x.k === m.k)) r.mocks.push({ ...m }); });
    });
    // the latest event wins: answered wrong again, or cleared from the list
    Object.keys(r.gone).forEach(k => { if (r.wrong[k]) { if (r.gone[k] >= r.wrong[k].u) delete r.wrong[k]; else delete r.gone[k]; } });
    r.mocks.sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : x.k < y.k ? -1 : 1);
    return total(r);
  }
  const b64 = u => { let s = ''; u.forEach(c => s += String.fromCharCode(c)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const pipe = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
  async function pack(s) { const { live, stats, seen, ...o } = s, u = new TextEncoder().encode(JSON.stringify(o)); return typeof CompressionStream === 'undefined' ? 'j' + b64(u) : 'z' + b64(await pipe(u, new CompressionStream('deflate'))); }
  // Reads a code, a whole link, or an older JSON backup.
  async function unpack(t) {
    t = String(t).trim(); let o; if (t[0] === '{') o = JSON.parse(t);
    else { const c = (t.match(/#\/load\/([\w-]+)/) || [, t])[1], u = un(c.slice(1)); o = JSON.parse(new TextDecoder().decode(c[0] === 'z' ? await pipe(u, new DecompressionStream('deflate')) : u)); }
    if (!o || typeof o !== 'object' || !o.log || !(o.by || o.stats)) throw Error('not a backup'); return clean(o, 'import');
  }
  const api = { EXAMS, fresh, clean, merge, total, pack, unpack }; if (node) module.exports = api; else root.State = api;
})(typeof self !== 'undefined' ? self : this);
