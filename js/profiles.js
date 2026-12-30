/* Profiles: a name and a picture each, with separate progress. The first one ("main") keeps the original storage key, so earlier progress stays with it.
   There are no passwords; this only keeps people's progress apart. */
const Profiles = (() => {
  const BASE = 'gate-ga-v1', LIST = BASE + '-profiles', WHO = BASE + '-who', MAX = 5, PICS = 8, isId = k => /^[a-z0-9]{4,12}$/.test(k);
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } }, del: k => { try { localStorage.removeItem(k); } catch (e) { } } };
  const name = x => typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').trim().slice(0, 16).trim() : '';
  // n: name, a: picture, u: time of the last change (the latest wins when devices are combined), x: 1 once removed
  const clean = o => { const r = {}; Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 60).forEach(([k, v]) => { if (!isId(k) || !v || typeof v !== 'object') return; const u = Number(v.u); r[k] = { n: name(v.n) || 'Me', a: Number.isInteger(v.a) && v.a >= 0 && v.a < PICS ? v.a : 0, u: u > 0 && isFinite(u) ? u : 0, x: v.x && k !== 'main' ? 1 : 0 }; }); if (!r.main) r.main = { n: 'Me', a: 0, u: 0, x: 0 }; return r; };
  const key = v => JSON.stringify([v.u, v.x, v.a, v.n]), merge = (a, b) => { const r = { ...a }; Object.keys(b).forEach(k => { if (!r[k] || b[k].u > r[k].u || b[k].u === r[k].u && key(b[k]) > key(r[k])) r[k] = b[k]; }); return r; };
  // empty until someone names or adds a profile, so an untouched list is never uploaded
  const text = o => Object.values(o).some(v => v.u) ? JSON.stringify(Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]])), null, 1) + '\n' : '';
  if (typeof document === 'undefined') return { clean, merge, text };
  let P = clean((() => { try { return JSON.parse(ls.get(LIST)); } catch (e) { return null; } })()), picked = false; try { picked = !!sessionStorage.getItem(BASE + '-picked'); } catch (e) { }
  const live = k => Object.hasOwn(P, k) && !P[k].x, saved = ls.get(WHO), cur = saved && live(saved) ? saved : 'main', keyOf = k => k === 'main' ? BASE : `${BASE}@${k}`, keep = () => ls.set(LIST, JSON.stringify(P));
  const list = () => Object.keys(P).filter(live).sort((a, b) => (b === 'main') - (a === 'main') || (a < b ? -1 : 1)).map(id => ({ id, ...P[id] }));
  return {
    MAX, cur, key: keyOf(cur), file: cur === 'main' ? 'progress.json' : `progress-${cur}.json`, list, text: () => text(P), me: () => ({ id: cur, ...P[cur] }), gone: () => !live(cur), picked: () => picked,
    pick(id) { picked = true; try { sessionStorage.setItem(BASE + '-picked', '1'); } catch (e) { } ls.set(WHO, id); return id !== cur; },
    // new ids start with the time, so profiles keep the order they were added in
    save(id, n, a) { id = id || ('p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)).slice(0, 12); P = clean({ ...P, [id]: { n, a, u: Date.now() } }); keep(); return id; },
    remove(id) { if (id === 'main') return; P[id] = { ...P[id], x: 1, u: Date.now() }; keep(); ['', '-runs', '-last'].forEach(x => ls.del(keyOf(id) + x)); if (ls.get(WHO) === id) ls.del(WHO); },
    take(o) { const c = clean(o), b = text(P); P = merge(P, c); keep(); return { was: text(c), changed: text(P) !== b }; }
  };
})();
if (typeof module !== 'undefined') module.exports = Profiles;
