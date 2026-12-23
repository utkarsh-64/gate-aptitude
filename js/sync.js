/* Keeps progress.json (branch "progress" of the repo) in step with this browser. Reading is public; saving needs a token kept only in this browser. */
(function (root) {
  const REPO = 'utkarsh-64/gate-aptitude', BRANCH = 'progress', URL_ = `https://api.github.com/repos/${REPO}/contents/progress.json`, TK = 'gate-ga-v1-token', WAIT = 15000;
  let token = null, sha = null, last = null, timer = null, busy = null, H = null; try { token = localStorage.getItem(TK); } catch (e) { }
  const st = { msg: '', bad: false };
  const canon = x => Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canon(x[k])])) : x;
  const text = s => { const { live, stats, seen, ...o } = s; return JSON.stringify(canon(o), null, 1) + '\n'; };
  const say = (msg, bad) => { st.msg = msg; st.bad = !!bad; H.status(); };
  const fail = (m, code) => Object.assign(Error(m), { code });
  const call = (o = {}, auth = token) => fetch(URL_ + (o.method ? '' : '?ref=' + BRANCH), { cache: 'no-store', ...o, headers: { Accept: 'application/vnd.github+json', ...(auth ? { Authorization: 'Bearer ' + auth } : {}) } });
  async function pull() {
    let r = await call(); if (r.status === 401 && token) { st.expired = true; r = await call({}, null); }
    // Anonymous API reads are capped per network, so without a token fall back to the raw file (up to 5 minutes old).
    if ((r.status === 403 || r.status === 429) && (!token || st.expired)) { const f = await fetch(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/progress.json`, { cache: 'no-store' }); if (f.ok) return take(await f.json()); }
    if (r.status === 404) { sha = null; last = ''; return; } if (!r.ok) throw fail(r.status === 403 || r.status === 429 ? 'GitHub is limiting requests. It will retry later.' : 'GitHub did not answer (' + r.status + ').', r.status);
    const j = await r.json(); sha = j.sha; take(JSON.parse(atob(j.content.replace(/\s/g, ''))));
  }
  function take(o) { const c = State.clean(o.by ? o : { ...o, by: {} }); last = text(c); H.merge(c); }
  const put = (body, x) => call({ method: 'PUT', body: JSON.stringify({ message: 'Update progress', branch: BRANCH, content: btoa(body), ...(sha ? { sha } : {}) }), ...x });
  async function run() {
    clearTimeout(timer); st.expired = false;
    for (let i = 0; i < 4; i++) {
      await pull(); if (st.expired) throw fail('Your GitHub token is wrong or has expired.', 401); if (!token) return say('');
      const body = text(H.get()); if (body !== last) { const r = await put(body); if (r.status === 409 || r.status === 422) continue; if (r.status === 401) throw fail('Your GitHub token is wrong or has expired.', 401); if (r.status === 403 || r.status === 404) throw fail('This token cannot save to the repo. It needs “Contents: Read and write” for gate-aptitude.', 403); if (!r.ok) throw fail('GitHub could not save (' + r.status + ').', r.status); sha = (await r.json()).content.sha; last = body; }
      return say('Saved to GitHub at ' + new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }));
    }
    throw fail('Another device is saving at the same time. It will retry.', 409);
  }
  function sync() { return busy = busy || run().catch(e => { say(e.code ? e.message : 'Offline. Progress is safe here and will be saved to GitHub later.', true); return e; }).finally(() => { busy = null; }); }
  const Sync = {
    st, on: () => !!token, sync,
    init(h) { H = h; sync(); addEventListener('online', sync); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') return sync(); if (!token || last === null || busy) return; const b = text(H.get()); if (b !== last) { clearTimeout(timer); put(b, { keepalive: true }).then(async r => { if (r.ok) { sha = (await r.json()).content.sha; last = b; } }).catch(() => { }); } }); },
    changed() { if (!token || !H) return; clearTimeout(timer); timer = setTimeout(sync, WAIT); },
    async connect(t) { t = t.trim(); if (!/^(github_pat_|ghp_)\w{20,}$/.test(t)) return 'That does not look like a GitHub token. It starts with github_pat_.'; await busy; token = t; const e = await sync(); if (e && (e.code === 401 || e.code === 403)) { token = null; return e.message; } try { localStorage.setItem(TK, t); } catch (x) { } return ''; },
    forget() { token = null; clearTimeout(timer); try { localStorage.removeItem(TK); } catch (e) { } say(''); }
  };
  root.Sync = Sync;
})(self);
