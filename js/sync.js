/* Keeps this profile's progress file and profiles.json (branch "progress" of the repo) in step with this browser. Reading is public; saving needs a token kept only in this browser. */
(function (root) {
  const REPO = 'utkarsh-64/gate-aptitude', BRANCH = 'progress', API = `https://api.github.com/repos/${REPO}/contents/`, TK = 'gate-ga-v1-token', WAIT = 15000;
  let token = null, all = true, timer = null, busy = null, H = null; try { token = localStorage.getItem(TK); } catch (e) { }
  const st = { msg: '', bad: false };
  const canon = x => Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canon(x[k])])) : x;
  const text = s => { const { live, stats, seen, ...o } = s; return JSON.stringify(canon(o), null, 1) + '\n'; };
  const say = (msg, bad) => { st.msg = msg; st.bad = !!bad; H.status(); };
  const fail = (m, code) => Object.assign(Error(m), { code });
  // one entry per file. sha and last describe the copy on GitHub; body is ours; take merges theirs in and returns the text it had.
  const mine = { path: Profiles.file, sha: null, last: null, body: () => text(H.get()), take: o => { const c = State.clean(o.by ? o : { ...o, by: {} }); H.merge(c); return text(c); } };
  const people = { path: 'profiles.json', sha: null, last: null, body: () => Profiles.text(), take: o => { const x = Profiles.take(o); if (x.changed) H.people(); return x.was; } };
  const enc = s => { let o = ''; new TextEncoder().encode(s).forEach(c => o += String.fromCharCode(c)); return btoa(o); }, dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
  const call = (f, o = {}, auth = token) => fetch(API + f.path + (o.method ? '' : '?ref=' + BRANCH), { cache: 'no-store', ...o, headers: { Accept: 'application/vnd.github+json', ...(auth ? { Authorization: 'Bearer ' + auth } : {}) } });
  async function pull(f) {
    let r = await call(f); if (r.status === 401 && token) { st.expired = true; r = await call(f, {}, null); }
    // Anonymous API reads are capped per network, so without a token fall back to the raw file (up to 5 minutes old).
    if ((r.status === 403 || r.status === 429) && (!token || st.expired)) { const w = await fetch(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/${f.path}`, { cache: 'no-store' }); if (w.ok) { f.last = f.take(await w.json()); return; } if (w.status === 404) return; }
    if (r.status === 404) { f.sha = null; f.last = ''; return; } if (!r.ok) throw fail(r.status === 403 || r.status === 429 ? 'GitHub is limiting requests. It will retry later.' : 'GitHub did not answer (' + r.status + ').', r.status);
    const j = await r.json(); f.sha = j.sha; f.last = f.take(JSON.parse(dec(j.content)));
  }
  const put = (f, body, x) => call(f, { method: 'PUT', body: JSON.stringify({ message: f === mine ? 'Update progress' : 'Update profiles', branch: BRANCH, content: enc(body), ...(f.sha ? { sha: f.sha } : {}) }), ...x });
  async function one(f) {
    for (let i = 0; i < 4; i++) {
      await pull(f); if (st.expired) throw fail('Your GitHub token is wrong or has expired.', 401); if (!token) return;
      const body = f.body(); if (!body || body === f.last) return;
      const r = await put(f, body); if (r.status === 409 || r.status === 422) continue; if (r.status === 401) throw fail('Your GitHub token is wrong or has expired.', 401); if (r.status === 403 || r.status === 404) throw fail('This token cannot save to the repo. It needs “Contents: Read and write” for gate-aptitude.', 403); if (!r.ok) throw fail('GitHub could not save (' + r.status + ').', r.status);
      f.sha = (await r.json()).content.sha; f.last = body; return;
    }
    throw fail('Another device is saving at the same time. It will retry.', 409);
  }
  // the profile list is read once per visit and after it changes; one file at a time, as GitHub rejects two saves at once
  async function run() {
    clearTimeout(timer); st.expired = false; const full = all; all = false;
    try { if (full) await one(people); await one(mine); } catch (e) { all = all || full; throw e; }
    say(token ? 'Saved to GitHub at ' + new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
  }
  function sync() { return busy = busy || run().catch(e => { say(e.code ? e.message : 'Offline. Progress is safe here and will be saved to GitHub later.', true); return e; }).finally(() => { busy = null; }); }
  const Sync = {
    st, on: () => !!token, sync,
    init(h) { H = h; sync(); addEventListener('online', sync); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') return sync(); if (!token || mine.last === null || busy) return; const b = mine.body(); if (b !== mine.last) { clearTimeout(timer); put(mine, b, { keepalive: true }).then(async r => { if (r.ok) { mine.sha = (await r.json()).content.sha; mine.last = b; } }).catch(() => { }); } }); },
    changed() { if (!token || !H) return; clearTimeout(timer); timer = setTimeout(sync, WAIT); },
    // profiles changed: wait for a save already under way, then save the list too
    async people() { all = true; if (!token) return; await busy; return sync(); },
    async connect(t) { t = t.trim(); if (!/^(github_pat_|ghp_)\w{20,}$/.test(t)) return 'That does not look like a GitHub token. It starts with github_pat_.'; await busy; token = t; all = true; const e = await sync(); if (e && (e.code === 401 || e.code === 403)) { token = null; return e.message; } try { localStorage.setItem(TK, t); } catch (x) { } return ''; },
    forget() { token = null; clearTimeout(timer); try { localStorage.removeItem(TK); } catch (e) { } say(''); }
  };
  root.Sync = Sync;
})(self);
