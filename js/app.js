(function () {
  const $ = s => document.querySelector(s), app = $('#app'), KEY = 'gate-ga-v1', EXAMS = State.EXAMS;
  const MOCK_MIN = 18, LET = 'ABCD', byId = Object.fromEntries(TOPICS.map(t => [t.id, t]));
  let DEV = Math.random().toString(36).slice(2, 10).padEnd(8, '0'), S = State.fresh(), view = null, timer = null, onKey = null, area = 'All', group = 'year', runs = {}, last = null;
  try { DEV = localStorage.getItem(KEY + '-dev') || DEV; localStorage.setItem(KEY + '-dev', DEV); S = State.clean(JSON.parse(localStorage.getItem(KEY)), DEV); } catch (e) { }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function save() { store(); Sync.changed(); }
  /* Practice sets in progress and the last mock stay on this device, so Back, reload and closing the tab lose nothing. */
  const okQ = x => Array.isArray(x) && Object.hasOwn(Gen.T, x[0]) && Number.isFinite(x[1]), okA = v => [-1, 0, 1, 2, 3].includes(v) ? v : null, papers = Object.fromEntries(PYQ.map(p => [p.k, p])), okPaper = k => k[0] === 'y' && Object.hasOwn(papers, k.slice(1)) ? papers[k.slice(1)] : null, okPast = k => k.startsWith('p-') && Object.hasOwn(byId, k.slice(2)) ? byId[k.slice(2)] : null,
    okId = (k = '') => Object.hasOwn(byId, k) || ['mixed', 'weak', 'mistakes'].includes(k) || !!(okPaper(k) || okPast(k)), read = k => { try { return JSON.parse(localStorage.getItem(KEY + k)) || null; } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { } };
  Object.entries(read('-runs') || {}).forEach(([k, v]) => { if (okId(k) && v && Array.isArray(v.q) && v.q.length && v.q.every(okQ)) runs[k] = { q: v.q, a: v.q.map((_, i) => okA((v.a || [])[i])), sp: v.q.map((_, i) => Number((v.sp || [])[i]) || 0), i: Math.min(Math.max(0, v.i | 0), v.q.length - 1), end: !!v.end, logged: !!v.logged }; });
  { const v = read('-last'); if (v && Array.isArray(v.q) && v.q.length && v.q.every(okQ)) last = { q: v.q, a: v.q.map((_, i) => okA((v.a || [])[i])), sp: v.q.map((_, i) => Number((v.sp || [])[i]) || 0) }; }
  const keep = () => write('-runs', runs), left_ = r => r.a.filter(x => x === null).length, open_ = k => runs[k] && !runs[k].end && runs[k].a.some(x => x !== null) ? runs[k] : null;
  const setName = k => byId[k] ? byId[k].name : okPaper(k) ? okPaper(k).name : okPast(k) ? okPast(k).name + ', previous years' : { weak: 'Weak topics', mistakes: 'Mistakes', mixed: 'Mixed practice' }[k];
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = () => iso(new Date()), at = s => new Date(s + 'T12:00:00'), plus = (s, n) => { const d = at(s); d.setDate(d.getDate() + n); return iso(d); }, gap = (a, b) => Math.round((at(b) - at(a)) / 864e5);
  const nice = s => at(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const logged = (d, k) => (S.log[d] || []).includes(k), log = k => { const d = today(); if (!logged(d, k)) (S.log[d] = S.log[d] || []).push(k); };
  const due = () => Object.keys(S.wrong).filter(k => S.wrong[k].due <= today());
  const acc = t => S.stats[t] && S.stats[t].n ? S.stats[t].c / S.stats[t].n : null;
  const weak = () => TOPICS.filter(t => acc(t.id) !== null).sort((a, b) => acc(a.id) - acc(b.id)).slice(0, 4).map(t => t.id);
  const pct = x => x === null ? '–' : Math.round(x * 100) + '%';

  /* Plan: unfinished topics are spread over the first 55% of the days left, then mocks and revision. Recomputed daily. */
  function plan() {
    const t0 = today(), left = gap(t0, S.exam), out = []; if (left <= 0) return out;
    const pend = TOPICS.filter(t => !S.done[t.id] || S.done[t.id] === t0), LD = Math.max(1, Math.floor(left * .55)), per = Math.max(1, Math.ceil(pend.length / LD));
    // topics finished today come first so today's list stays put
    pend.sort((a, b) => (S.done[b.id] === t0) - (S.done[a.id] === t0));
    let c = 0; for (let i = 0; i < left; i++) {
      const T = [], d = plus(t0, i), k = at(d).getDay();
      if (i === left - 1) { T.push(['read', 'Reread the notes for your weakest topics', '#/topics'], ['mistakes', 'Clear your mistakes list', '#/mistakes']); out.push({ d, T }); break; }
      if (pend.length) { for (let j = 0; j < per && pend.length; j++) { const t = pend.shift(); T.push(['topic:' + t.id, t.name, '#/topic/' + t.id]); } if (k === 0) T.push(['mock', 'Timed mock', '#/mock']); }
      else { const z = c++ % 3; T.push(z === 1 ? ['weak', 'Weak-topic practice', '#/practice/weak'] : z === 2 ? ['paper', 'Previous year paper', '#/papers'] : ['mock', 'Timed mock', '#/mock'], ['mixed', 'Mixed practice', '#/practice/mixed']); }
      out.push({ d, T });
    }
    return out;
  }

  const V = {
    '': () => {
      const p = plan(), left = gap(today(), S.exam), n = due().length;
      if (!p.length) return html(`<h1>${left === 0 ? 'Exam day. Good luck.' : 'This exam date has passed.'}</h1><p>Topic practice and mocks remain open.</p>${examPick()}`, bindExam);
      const T = p[0].T.slice(); if (n || logged(today(), 'mistakes')) if (!T.some(x => x[0] === 'mistakes')) T.push(['mistakes', `Redo ${n || ''} due mistake${n === 1 ? '' : 's'}`, '#/mistakes']);
      const ok = x => x[0] === 'mistakes' ? !n && logged(today(), 'mistakes') : x[0] === 'read' ? false : logged(today(), x[0]);
      const nx = T.find(x => !ok(x)), wk = p.slice(1);
      const cov = TOPICS.filter(t => S.done[t.id]).length, tot = Object.values(S.stats).reduce((a, x) => [a[0] + x.n, a[1] + x.c], [0, 0]), st = streak(), go = Object.keys(runs).filter(open_), dn = T.filter(ok).length;
      html(`<section class="hero"><div><h1>${left} day${left === 1 ? '' : 's'} to your exam</h1><label class="mut">Exam date <select id="ex">${dates()}</select></label></div>${ring(cov / TOPICS.length, cov, 'of ' + TOPICS.length + ' topics')}</section>
      <div class="tiles"><div><b>${st}</b><span>day streak</span></div><div><b>${tot[0]}</b><span>questions done</span></div><div><b>${tot[0] ? pct(tot[1] / tot[0]) : '–'}</b><span>correct</span></div></div>
      ${S.live ? `<div class="card row sp go"><span><b>${paperOf(S.live.q) ? paperOf(S.live.q).name + ' in progress' : 'Mock in progress'}</b><br><span class="mut">The clock is still running.</span></span><a class="btn pri" href="#/mock">Resume</a></div>` : ''}
      ${go.map(k => `<div class="card row sp go"><span><b>${setName(k)}</b><br><span class="mut">${runs[k].q.length - left_(runs[k])} of ${runs[k].q.length} answered</span></span><a class="btn pri" href="#/practice/${k}">Continue</a></div>`).join('')}
      <div class="row sp hd"><h2>Today, ${nice(today())}</h2><span class="mut">${dn} of ${T.length} done</span></div>${list(T.map(x => `<a href="${x[2]}"><span class="tick ${ok(x) ? 'on' : ''}">${ok(x) ? '✓' : ''}</span>${x[1]}<span class="r">${ok(x) ? 'Done' : x[0] === 'mock' ? MOCK_MIN + ' min' : x[0].startsWith('topic') ? 'Notes + 10 questions' : x[0] === 'paper' ? '10 questions' : ''}</span>${arrow}</a>`))}
      ${nx ? (S.live || go.length ? '' : `<p style="margin-top:14px"><a class="btn pri wide" href="${nx[2]}">Start: ${nx[1]}</a></p>`) : '<p style="margin-top:14px"><b>Today’s work is done.</b> <a href="#/practice/mixed">Do extra mixed practice</a></p>'}
      <a class="card row sp lk" href="#/papers"><span><b>Previous year questions</b><br><span class="mut">Real GATE aptitude questions, 2010 to 2026</span></span>${arrow}</a>
      ${wk.length ? `<h2>Coming up</h2>${days(wk.slice(0, 3))}${p.length > 4 ? `<details><summary>Show the full plan to ${nice(S.exam)}</summary>${days(p.slice(4))}</details>` : ''}` : ''}
      <p class="mut" style="margin-top:20px"><span class="sync" role="status">${note()}</span> ${Sync.on() ? '' : '<a href="#/progress">Save progress to GitHub from this device</a>'}</p>`, bindExam);
    },
    topics: () => {
      const A = ['All', 'Quant', 'Verbal', 'Analytical', 'Spatial'], L = TOPICS.filter(t => area === 'All' || t.area === area);
      html(`<h1>Topics</h1><p class="mut">Listed in study order. A topic is covered once you answer every question in a set.</p><div class="chips" role="group" aria-label="Filter topics">${A.map(a => `<button data-a="${a}" aria-pressed="${a === area}">${a}</button>`).join('')}</div>${list(L.map(t => `<a href="#/topic/${t.id}"><span class="tick ${S.done[t.id] ? 'on' : ''}">${S.done[t.id] ? '✓' : ''}</span><span>${t.name}<br><span class="mut sm">${open_(t.id) ? `Set in progress, ${runs[t.id].q.length - left_(runs[t.id])} of ${runs[t.id].q.length} answered` : tag(t.area)}</span></span><span class="r">${acc(t.id) === null ? 'Not started' : pct(acc(t.id)) + ' correct'}</span>${arrow}</a>`))}<p class="row" style="margin-top:16px"><a class="btn" href="#/papers">Previous year questions</a><a class="btn" href="#/practice/mixed">Mixed practice</a>${weak().length ? '<a class="btn" href="#/practice/weak">Weakest topics</a>' : ''}</p>`, () => app.querySelectorAll('.chips button').forEach(b => b.onclick = () => { area = b.dataset.a; V.topics(); $(`[data-a="${area}"]`).focus(); }));
    },
    topic: id => {
      const t = byId[id]; if (!t) return V.topics(); const k = TOPICS.indexOf(t), a = TOPICS[k - 1], b = TOPICS[k + 1], o = open_(id), n = S.stats[id];
      const go = `<a class="btn pri wide" href="#/practice/${id}">${o ? `Continue your set, ${o.q.length - left_(o)} of ${o.q.length} answered` : 'Practise 10 questions'}</a>`, pq = pastOf(id), po = open_('p-' + id), past = pq.length ? `<a class="btn wide mt" href="#/practice/p-${id}">${po ? 'Continue previous year questions' : `Previous year questions (${pq.length})`}</a>` : '';
      html(`${back('#/topics', 'Topics')}<h1>${t.name}</h1><p class="mut row">${tag(t.area)} Topic ${k + 1} of ${TOPICS.length}</p><p class="lead">${t.about}</p>${n ? `<div class="tiles"><div><b>${pct(acc(id))}</b><span>correct</span></div><div><b>${n.n}</b><span>answered</span></div><div><b>${Math.round(n.t / n.n)} s</b><span>per question</span></div></div>` : ''}
      ${go}${past}${full(t)}${go}${past}
      <nav class="pn" aria-label="Other topics">${a ? `<a href="#/topic/${a.id}"><span class="mut sm">‹ Previous topic</span>${a.name}</a>` : '<span></span>'}${b ? `<a class="nxt" href="#/topic/${b.id}"><span class="mut sm">Next topic ›</span>${b.name}</a>` : ''}</nav>`);
    },
    practice: id => {
      if (!okId(id)) id = 'mixed';
      if (!runs[id]) {
        const w = weak(); let q; if (id === 'mistakes') { q = due().slice(0, 15).map(k => [k, Math.floor(Math.random() * 2 ** 31)]); if (!q.length) return location.replace('#/mistakes'); }
        else if (okPaper(id)) q = okPaper(id).ids.map(k => [k, 0]);
        // least seen first, then newest paper first
        else if (okPast(id)) q = pastOf(okPast(id).id).sort((a, b) => (S.seen[a] || 0) - (S.seen[b] || 0)).slice(0, 10).map(k => [k, 0]);
        else q = Gen.draw(byId[id] ? [id] : id === 'weak' && w.length ? w : TOPICS.map(t => t.id), 10, { seen: S.seen });
        runs[id] = { q, a: q.map(() => null), sp: q.map(() => 0), i: 0, end: false, logged: false }; keep();
      }
      runs[id].end ? result(id) : quiz(id);
    },
    mistakes: () => {
      const n = due().length, K = Object.keys(S.wrong), o = open_('mistakes'), by = TOPICS.map(t => [t, K.filter(k => Gen.T[k].t === t.id)]).filter(x => x[1].length), when = d => d <= today() ? 'Due now' : gap(today(), d) === 1 ? 'Due tomorrow' : 'Due ' + nice(d);
      html(`<h1>Mistakes</h1><p>Every question you get wrong returns here, with new numbers where possible. Real GATE questions return unchanged. Answer it correctly 3 times, 1, 3 and 7 days apart, and it leaves the list.</p><div class="tiles"><div><b>${n}</b><span>due now</span></div><div><b>${K.length}</b><span>on the list</span></div></div>${o ? '<a class="btn pri wide" href="#/practice/mistakes">Continue your mistakes set</a>' : n ? '<a class="btn pri wide" id="go" href="#/practice/mistakes">Redo due mistakes</a>' : ''}${K.length ? `<h2>By topic</h2>${list(by.map(([t, k]) => `<a href="#/topic/${t.id}"><span>${t.name}<br><span class="mut sm">${when(k.map(x => S.wrong[x].due).sort()[0])}</span></span><span class="r">${k.length} question${k.length > 1 ? 's' : ''}</span>${arrow}</a>`))}` : '<p class="mut">Nothing here yet. Wrong answers from practice and mocks are added automatically.</p>'}`);
    },
    mock: () => S.live ? exam() : html(`<h1>Timed mock</h1><p>Same structure as the GATE General Aptitude section.</p><div class="card"><table style="margin-top:0"><tr><th>Questions</th><th>Marks each</th><th>Wrong answer</th></tr><tr><td>1 to 5</td><td>1</td><td>−1/3</td></tr><tr><td>6 to 10</td><td>2</td><td>−2/3</td></tr></table><p style="margin:0">15 marks in ${MOCK_MIN} minutes. Unanswered questions score 0. The real paper has one 3-hour clock for everything, so finishing aptitude in 15 to 20 minutes leaves time for your subject.</p></div><div class="row"><button class="pri" id="go">Start mock</button>${last ? '<a class="btn" href="#/review">Review last mock</a>' : ''}</div>${S.mocks.length ? `<h2>Past mocks</h2>${mockList()}` : ''}`, () => $('#go').onclick = () => {
      const A = a => TOPICS.filter(t => t.area === a).map(t => t.id), q = [], add = (T, m, n) => q.push(...Gen.draw(T, n, { m, seen: S.seen, not: q.map(x => x[0]) }));
      add(['vocab', 'grammar'], 1, 2); add(A('Quant'), 1, 1); add(A('Analytical'), 1, 1); add(A('Spatial'), 1, 1); add(['reading'], 2, 1); add(A('Quant'), 2, 2); add(A('Analytical'), 2, 1); add(['folding', 'data', 'counting', 'geometry'], 2, 1);
      start(q); exam();
    }),
    papers: () => {
      const n = PYQ.reduce((a, p) => a + p.ids.length, 0), done = p => p.ids.filter(k => S.seen[k]).length, ys = [...new Set(PYQ.map(p => p.y))].reverse(), row = (h, a, b, k, m) => `<a href="${h}"><span class="tick ${k >= m ? 'on' : ''}">${k >= m ? '✓' : ''}</span><span>${a}<br><span class="mut sm">${b}</span></span><span class="r nw">${k ? `${k} of ${m} done` : `${m} questions`}</span>${arrow}</a>`;
      html(`${back('#/topics', 'Topics')}<h1>Previous year questions</h1><p>${n} real General Aptitude questions from ${PYQ.length} GATE Computer Science papers, 2010 to 2026. Each one shows its year, set and question number.</p><div class="chips" role="group" aria-label="Group questions"><button data-g="year" aria-pressed="${group === 'year'}">By year</button><button data-g="topic" aria-pressed="${group === 'topic'}">By topic</button></div>
      ${group === 'year' ? ys.map(y => `<h2>${y}</h2>${list(PYQ.filter(p => p.y === y).map(p => row('#/paper/' + p.k, p.name, open_('y' + p.k) ? 'In progress' : p.ids.length < 10 ? 'One question left out' : 'Full aptitude section', done(p), p.ids.length)))}`).join('') : list(TOPICS.map(t => { const k = pastOf(t.id); return row('#/practice/p-' + t.id, t.name, open_('p-' + t.id) ? 'In progress' : tag(t.area), k.filter(x => S.seen[x]).length, k.length); }))}
      <p class="mut sm" style="margin-top:20px">Questions are from the GATE papers set by the organising IITs and IISc. The explanations were written for this site.</p>`, () => app.querySelectorAll('.chips button').forEach(b => b.onclick = () => { group = b.dataset.g; V.papers(); $(`[data-g="${group}"]`).focus(); }));
    },
    paper: k => {
      const p = okPaper('y' + k); if (!p) return location.replace('#/papers'); const o = open_('y' + k), n = p.ids.length, seen = p.ids.filter(x => S.seen[x]).length, past = S.mocks.filter(m => mockPaper(m) === p);
      html(`${back('#/papers', 'Previous year questions')}<h1>${p.name}</h1><p>General Aptitude, ${n} questions. ${seen ? `You have answered ${seen} of them.` : 'You have not answered any of them yet.'}</p>${p.note ? `<p>${p.note}</p>` : ''}
      <div class="card"><h3>Practise</h3><p>See the answer and explanation after each question.</p><a class="btn pri wide" href="#/practice/y${k}">${o ? `Continue, ${n - left_(o)} of ${n} answered` : 'Practise this paper'}</a></div>
      ${n === 10 ? `<div class="card"><h3>Timed</h3><p>${MOCK_MIN} minutes, 15 marks, with negative marking. Answers are shown at the end.</p>${S.live ? '<a class="btn wide" href="#/mock">Resume the test in progress first</a>' : '<button class="wide" id="tp">Start timed paper</button>'}</div>` : ''}
      ${past.length ? `<h2>Your timed attempts</h2>${mockList(past)}` : ''}
      <p class="mut sm">${p.key ? 'Answers are from the official GATE answer key.' : 'No official answer key was available for this paper. Each answer was worked out separately and agrees with a public archive of GATE papers.'}</p>`, () => { if ($('#tp')) $('#tp').onclick = () => { start(p.ids.map(x => [x, 0])); location.hash = '#/mock'; }; });
    },
    progress: () => {
      const tot = Object.values(S.stats).reduce((a, x) => [a[0] + x.n, a[1] + x.c], [0, 0]);
      html(`<h1>Progress</h1>${tot[0] ? `<p><span class="big">${pct(tot[1] / tot[0])}</span> correct over ${tot[0]} questions</p>` : '<p class="mut">Answer some questions to see your accuracy here.</p>'}
      <h2>By topic</h2>${list(TOPICS.map(t => `<a href="#/topic/${t.id}">${t.name}<span class="r">${acc(t.id) === null ? '–' : `${pct(acc(t.id))} of ${S.stats[t.id].n}`}</span><span class="meter"><i style="width:${(acc(t.id) || 0) * 100}%"></i></span></a>`))}
      ${S.mocks.length ? `<h2>Mocks</h2>${mockList()}` : ''}
      <h2>Save to GitHub</h2><div class="card">${Sync.on() ? `<p><span class="sync" role="status">${note()}</span></p><p>This device loads and saves <code>progress.json</code> in your repo by itself.</p><div class="row"><button id="sy">Sync now</button><button id="fg">Remove token from this device</button></div>` : `<p>This device loads your progress from the repo. To save from it too, add a GitHub token once.</p><ol style="padding-left:22px"><li><a href="https://github.com/settings/personal-access-tokens/new?name=GATE+progress&target_name=utkarsh-64&expires_in=90&contents=write" target="_blank" rel="noopener">Create a token on GitHub</a>.</li><li>Under Repository access, choose <b>Only select repositories</b>, then <b>gate-aptitude</b>.</li><li>Check that Contents is set to <b>Read and write</b>, generate the token and copy it.</li></ol><label for="tk">Token</label><div class="row"><input id="tk" type="password" autocomplete="off" spellcheck="false"><button class="pri" id="cn">Start saving</button></div><p id="m3" role="status" style="margin:10px 0 0"></p><p class="mut" style="margin:10px 0 0">The token stays in this browser. Do not paste it anywhere else.</p>`}</div>
      <details><summary>Move progress with a link instead</summary><div class="card" style="margin-top:10px"><p><b>1. On this device:</b> make a link and send it to yourself.</p><p class="row"><button class="pri" id="sh">Share my progress</button><span id="m1" role="status"></span></p><p><b>2. On the other device:</b> open that link. Its progress is added to what is already there.</p><label for="bk">If the link opens in the wrong browser, paste it here instead:</label><textarea id="bk" spellcheck="false" style="min-height:60px"></textarea><div class="row" style="margin-top:10px"><button id="rs">Add progress</button><span id="m2" role="status"></span></div></div></details>`, () => {
        if ($('#sy')) { $('#sy').onclick = () => Sync.sync(); $('#fg').onclick = () => { Sync.forget(); V.progress(); }; }
        if ($('#cn')) $('#cn').onclick = async () => { const m = $('#m3'); $('#cn').disabled = true; m.textContent = 'Checking…'; const e = await Sync.connect($('#tk').value); if (!e) { if (view === 'progress') V.progress(); return; } m.textContent = e; $('#cn').disabled = false; };
        let url = null; State.pack(S).then(c => url = location.href.split('#')[0] + '#/load/' + c); // ready before the tap, as sharing must start at once
        $('#sh').onclick = async () => { if (!url) return; const m = $('#m1'); if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ title: 'My GATE progress', url }); return; } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); m.textContent = 'Link copied. Send it to your other device.'; } catch (e) { $('#bk').value = url; $('#bk').select(); m.textContent = 'Copy the link selected below.'; } };
        $('#rs').onclick = async () => { let o; try { o = await State.unpack($('#bk').value); } catch (e) { return $('#m2').textContent = 'That link is incomplete or not from this site. Copy the whole link again.'; } S = State.merge(S, o); save(); V.progress(); $('#m2').textContent = 'Progress added.'; };
      });
    },
    review: () => {
      if (!last) return location.replace('#/mock');
      const Q = last.q.map(x => Gen.make(...x)), A = last.a, sc = Q.reduce((s, q, i) => s + (A[i] === null ? 0 : A[i] === q.a ? q.m : -q.m / 3), 0), kind = (q, i) => A[i] === null ? 'Unanswered' : A[i] === q.a ? 'Correct' : 'Wrong', n = k => Q.filter((q, i) => kind(q, i) === k).length; let f = 'All';
      const lp = paperOf(last.q); html(`${lp ? back('#/paper/' + lp.k, 'Paper') : back('#/mock', 'Mock')}<section class="hero"><div><h1>${lp ? lp.name : 'Mock result'}</h1><p style="margin:0">${n('Correct')} correct, ${n('Wrong')} wrong, ${n('Unanswered')} unanswered. Wrong answers cost ${Q.reduce((s, q, i) => s + (kind(q, i) === 'Wrong' ? q.m / 3 : 0), 0).toFixed(2)} marks.</p></div>${ring(Math.max(0, sc) / 15, sc.toFixed(2).replace('-', '−'), 'out of 15')}</section>
      <h2>Solutions</h2><div class="chips" role="group" aria-label="Filter solutions">${['All', 'Wrong', 'Unanswered', 'Correct'].map(k => `<button data-f="${k}" aria-pressed="${k === 'All'}">${k}${k === 'All' ? '' : ' ' + n(k)}</button>`).join('')}</div>
      ${Q.map((q, i) => `<details class="card sum" data-k="${kind(q, i)}"><summary>${mark(A[i] === null ? null : A[i] === q.a)}<span>Question ${i + 1}<br><span class="mut sm">${byId[q.t].name}</span></span><span class="r">${{ Correct: '+' + q.m, Wrong: '−' + q.m + '/3', Unanswered: '0' }[kind(q, i)]}</span></summary>${src(q)}<div class="q">${q.q}</div>${opts(q, k => k === q.a ? 'ok' : k === A[i] ? 'no' : '', true)}<div class="sol">${q.s}${last.sp[i] >= 1 ? `<p class="mut" style="margin:10px 0 0">You spent ${clock(last.sp[i])}.</p>` : ''}</div></details>`).join('')}<p id="none" class="mut" hidden>No questions here.</p><p style="margin-top:16px"><a class="btn pri" href="#/">Back to today</a></p>`, () => app.querySelectorAll('.chips button').forEach(b => b.onclick = () => { f = b.dataset.f; app.querySelectorAll('.chips button').forEach(x => x.setAttribute('aria-pressed', x === b)); let c = 0; app.querySelectorAll('.sum').forEach(d => { d.hidden = f !== 'All' && d.dataset.k !== f; c += !d.hidden; }); $('#none').hidden = c > 0; }));
    },
    load: async code => {
      let o; html('<p>Reading the link…</p>'); const h = location.hash; try { o = await State.unpack(code || ''); } catch (e) { if (location.hash === h) html('<h1>This link did not work</h1><p>It may have been cut short when it was sent. On the other device, share your progress again and copy the whole link.</p><a class="btn" href="#/">Go to today</a>'); return; } if (location.hash !== h) return;
      const c = s => Object.values(s.stats).reduce((a, v) => a + v.n, 0), m = State.merge(S, o);
      html(`<h1>Add progress from your other device?</h1><div class="card"><table style="margin:0"><tr><th></th><th>Questions</th><th>Topics</th><th>Mocks</th></tr>${[['This device now', S], ['From the link', o], ['Combined', m]].map(([l, s]) => `<tr><td>${l}</td><td>${c(s)}</td><td>${Object.keys(s.done).length}</td><td>${s.mocks.length}</td></tr>`).join('')}</table></div><div class="row"><button class="pri" id="ad">Add progress</button><a class="btn" href="#/">Cancel</a></div>`, () => $('#ad').onclick = () => { S = State.merge(S, o); save(); location.replace('#/progress'); });
    }
  };
  const note = () => Sync.st.msg, arrow = '<span class="ar" aria-hidden="true">›</span>', back = (h, t) => `<a class="back" href="${h}">‹ ${t}</a>`, clock = s => s < 60 ? Math.round(s) + ' s' : Math.floor(s / 60) + ' min ' + Math.round(s % 60) + ' s';
  const ring = (f, big, small) => `<div class="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" class="tr"/>${f > 0 ? `<circle cx="50" cy="50" r="44" class="va" pathLength="100" stroke-dasharray="${Math.min(100, f * 100)} 100"/>` : ''}</svg><div><b>${big}</b><span>${small}</span></div></div>`;
  const mark = ok => `<span class="mk ${ok === null ? '' : ok ? 'g' : 'b'}" aria-label="${ok === null ? 'Not answered' : ok ? 'Correct' : 'Wrong'}" role="img">${ok === null ? '–' : ok ? '✓' : '✕'}</span>`;
  const word = t => t.area === 'Verbal' || t.id === 'arrange' || t.id === 'folding' ? 'Key rules' : t.id === 'logic' || t.id === 'relations' || t.id === 'coding' ? 'Key rules and patterns' : 'Formulas', tag = a => `<span class="tag ${a.toLowerCase()}">${a}</span>`;
  const traps = t => `<ul class="plain">${t.trap.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const notes = t => `<div class="fl short">${t.key.map(k => `<div><h3>${k[0]}</h3><p class="fm">${k[1]}</p><p>${k[2]}</p></div>`).join('')}</div><h3>Common mistakes</h3>${traps(t)}<p style="margin:0"><a href="#/topic/${t.id}">Open the full notes with examples</a></p>`;
  const full = t => `<h2>${word(t)}</h2><div class="fl">${t.key.map(k => `<section class="card"><h3>${k[0]}</h3><p class="fm">${k[1]}</p><p>${k[2]}</p><p class="eg"><b>Example</b> ${k[3]}</p></section>`).join('')}</div>${t.fig ? `<figure class="card">${FIGS[t.fig][0]}<figcaption>${FIGS[t.fig][1]}</figcaption></figure>` : ''}
      <h2>How to solve these questions</h2><ol class="card steps">${t.steps.map(x => `<li>${x}</li>`).join('')}</ol>
      <h2>Worked examples</h2><p class="mut">Try each one yourself before opening the solution.</p>${t.ex.map((e, i) => `<div class="card"><p><b>Example ${i + 1}.</b> ${e[0]}</p><details class="show"><summary>Show solution</summary><ol class="steps">${e[1].map(x => `<li>${x}</li>`).join('')}</ol><p class="eg"><b>Answer</b> ${e[2]}</p></details></div>`).join('')}
      <h2>Common mistakes</h2><div class="card warn">${traps(t)}</div>`;
  const days = a => list(a.map(x => `<div class="it"><span>${x.T.map(t => t[1]).join('; ')}</span><span class="r">${nice(x.d)}</span></div>`));
  const streak = () => { const on = d => (S.log[d] || []).length > 0; let d = on(today()) ? today() : plus(today(), -1), n = 0; while (on(d)) { n++; d = plus(d, -1); } return n; };
  function ask(title, body, yes, no) { return new Promise(res => { const d = document.createElement('dialog'); d.innerHTML = `<h2>${title}</h2><p>${body}</p><div class="row"><button class="pri" value="y" id="dy">${yes}</button><button value="n">${no}</button></div>`; d.querySelectorAll('button').forEach(b => b.onclick = () => d.close(b.value)); d.onclose = () => { d.remove(); res(d.returnValue === 'y'); }; document.body.append(d); d.showModal(); }); }
  const list = a => `<ul class="list">${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
  // the paper key is kept at the end of a timed attempt's id
  const mockPaper = m => { const x = /-(\d{4}[abc]?)$/.exec(m.k); return x && Object.hasOwn(papers, x[1]) ? papers[x[1]] : null; }, paperOf = q => { const k = Gen.T[q[0][0]].py; return k && q.every(x => Gen.T[x[0]].py === k) ? papers[k] : null; };
  const pastOf = t => PYQ.slice().reverse().flatMap(p => p.ids).filter(k => Gen.T[k].t === t), src = q => Gen.T[q.id].src ? `<p class="src">${Gen.T[q.id].src}</p>` : '';
  const start = q => { S.live = { q, a: q.map(() => null), mk: q.map(() => false), end: Date.now() + MOCK_MIN * 6e4, i: 0 }; save(); };
  const mockList = (M = S.mocks) => list(M.slice(-10).reverse().map(m => `<div class="it"><span>${mockPaper(m) ? mockPaper(m).name + '<br><span class="mut sm">' + nice(m.d) + '</span>' : nice(m.d)}</span><span class="r">${m.c} of ${m.a} attempted correct</span><b>${m.s.toFixed(2).replace('-', '−')} / 15</b></div>`));
  const dates = () => EXAMS.map(d => `<option value="${d}" ${d === S.exam ? 'selected' : ''}>${nice(d)} 2027</option>`).join('');
  const examPick = () => `<h2>Exam date</h2><p class="mut">Set the date on your admit card.</p><select id="ex" aria-label="Exam date">${dates()}</select>`;
  const bindExam = () => $('#ex').onchange = e => { S.exam = e.target.value; S.examAt = Date.now(); save(); V[''](); };
  // focus: question screens hide the tab bar on phones and show Previous / Next instead
  function html(h, f, focus) { clearInterval(timer); onKey = null; const d = $('dialog'); if (d) d.close('n'); document.body.classList.toggle('focus', !!focus); app.innerHTML = h; if (f) f(); }
  function record(q, ok, sec) {
    const D = S.by[DEV] = S.by[DEV] || {}, s = D[q.t] = D[q.t] || { n: 0, c: 0, t: 0 }; s.n++; s.c += ok ? 1 : 0; s.t += Math.round(Math.min(300, sec)); State.total(S); S.seen[q.id] = (S.seen[q.id] || 0) + 1;
    const w = S.wrong[q.id];
    if (!ok) { S.wrong[q.id] = { b: 0, due: plus(today(), 1), u: Date.now() }; delete S.gone[q.id]; }
    else if (w && w.due <= today()) { if (w.b >= 2) { delete S.wrong[q.id]; S.gone[q.id] = Date.now(); } else { w.b++; w.u = Date.now(); w.due = plus(today(), [1, 3, 7][w.b]); } }
  }
  const opts = (q, f, off) => `<div class="opts ${q.pic ? 'pic' : ''}">${q.o.map((o, i) => `<button class="opt ${f(i)}" data-i="${i}" ${off ? 'disabled' : ''}><span class="k">${LET[i]}</span><span>${o}</span></button>`).join('')}</div>`;

  const typed = e => { if (Calc.busy()) return -1; const k = 'abcd'.indexOf(e.key.toLowerCase()); return e.key.length === 1 ? Math.max(k, '1234'.indexOf(e.key)) : -1; };
  function quiz(id) {
    view = null; const r = runs[id], from = byId[id] ? ['#/topic/' + id, 'Notes'] : id === 'mistakes' ? ['#/mistakes', 'Mistakes'] : okPaper(id) ? ['#/paper/' + id.slice(1), 'Paper'] : okPast(id) ? ['#/topic/' + id.slice(2), 'Notes'] : ['#/topics', 'Topics']; let t0 = Date.now(), made = {};
    const Q = j => made[r.q[j]] = made[r.q[j]] || Gen.make(...r.q[j]);
    const go = j => { if (r.a[r.i] === null) r.sp[r.i] += Math.min(300, (Date.now() - t0) / 1000); r.i = j; t0 = Date.now(); keep(); draw(); scrollTo(0, 0); $('#qh').focus({ preventScroll: true }); };
    const next = () => { if (r.i + 1 < r.q.length) return go(r.i + 1); go(r.i); if (!left_(r)) { r.end = true; keep(); } result(id); scrollTo(0, 0); };
    const ans = k => {
      const i = r.i, q = Q(i); if (r.a[i] !== null) return; r.sp[i] += Math.min(300, (Date.now() - t0) / 1000); r.a[i] = k; record(q, k === q.a, r.sp[i]);
      if (!left_(r) && !r.logged) { r.logged = true; if (byId[id]) { S.done[id] = S.done[id] || today(); log('topic:' + id); } else log(okPaper(id) ? 'paper' : okPast(id) ? 'past' : id); }
      keep(); save(); draw(true); $('#nx').focus({ preventScroll: true }); $('#sol').scrollIntoView({ block: 'nearest' });
    };
    const similar = () => { r.q.splice(r.i + 1, 0, [r.q[r.i][0], Math.floor(Math.random() * 2 ** 31)]); r.a.splice(r.i + 1, 0, null); r.sp.splice(r.i + 1, 0, 0); go(r.i + 1); };
    const draw = now => {
      const i = r.i, q = Q(i), a = r.a[i], done = a !== null, ok = a === q.a, end = i + 1 === r.q.length;
      html(`<div class="row sp">${back(...from)}<span class="mut">${r.a.filter((x, j) => x !== null && x === Q(j).a).length} correct, ${left_(r)} left</span></div>
      <div class="pal" role="group" aria-label="Questions">${r.q.map((_, j) => { const x = r.a[j], g = x === Q(j).a; return `<button data-j="${j}" class="${x === null ? '' : g ? 'g' : 'b'}" ${j === i ? 'aria-current="true"' : ''} aria-label="Question ${j + 1}${x === null ? '' : g ? ', correct' : ', wrong'}">${j + 1}<i aria-hidden="true">${x === null ? '' : g ? '✓' : '✕'}</i></button>`; }).join('')}</div>
      <div class="card ${now ? ok ? 'yes' : 'nope' : ''}"><div class="row sp mut sm"><h1 id="qh" tabindex="-1">Question ${i + 1} of ${r.q.length}</h1><span>${byId[id] ? '' : byId[q.t].name + ', '}${q.m} mark${q.m > 1 ? 's' : ''}</span></div>${src(q)}<div class="q">${q.q}</div>${opts(q, k => !done ? '' : k === q.a ? 'ok' : k === a ? 'no' : '', done)}
      <div id="sol">${done ? `<div class="sol"><p id="vd" class="v ${ok ? 'g' : 'b'}">${ok ? '✓ Correct' : a === -1 ? `The answer is ${LET[q.a]}` : `✕ The answer is ${LET[q.a]}`}<span class="mut"> in ${clock(r.sp[i])}</span></p><p>${q.s}</p>${!ok && !Gen.T[q.id].bank && r.q.length < 25 ? '<button id="sm">Try a similar one</button>' : ''}</div>` : '<button id="skip" class="quiet">Show me the answer</button>'}</div></div>
      <details class="fx"><summary>Formulas and tips: ${byId[q.t].name}</summary><div class="card">${notes(byId[q.t])}</div></details>
      <div class="bar"><button id="pv" ${i ? '' : 'disabled'}>‹ Previous</button><button id="nx" class="${done ? 'pri' : ''}" ${done ? 'aria-describedby="vd"' : ''}>${end ? left_(r) ? 'Finish' : 'See result' : done ? 'Next ›' : 'Skip ›'}</button></div>`, () => {
        app.querySelectorAll('.opt').forEach(b => b.onclick = () => ans(+b.dataset.i)); app.querySelectorAll('.pal button').forEach(b => b.onclick = () => go(+b.dataset.j));
        if ($('#skip')) $('#skip').onclick = () => ans(-1); if ($('#sm')) $('#sm').onclick = similar; $('#pv').onclick = () => go(i - 1); $('#nx').onclick = next;
        onKey = e => { if (e.key === 'ArrowLeft' && i) go(i - 1); else if (e.key === 'ArrowRight' && !end) go(i + 1); else if (typed(e) >= 0) ans(typed(e)); };
      }, true);
    };
    draw();
  }
  function result(id) {
    view = null; const r = runs[id], Q = r.q.map(x => Gen.make(...x)), c = Q.filter((q, i) => r.a[i] === q.a).length, l = left_(r), miss = [...new Set(Q.filter((q, i) => r.a[i] !== null && r.a[i] !== q.a).map(q => q.t))], more = id !== 'mistakes' || due().length;
    html(`<section class="hero"><div><h1>${l ? `${l} question${l > 1 ? 's' : ''} left` : c === Q.length ? 'All correct' : 'Set finished'}</h1><p style="margin:0">${setName(id)}. ${l ? 'Answer them all to finish this set.' : miss.length ? 'The ones you missed are on your mistakes list and come back tomorrow.' : ''}</p></div>${ring(c / Q.length, c, 'of ' + Q.length + ' correct')}</section>
    <p class="row">${l ? '<button class="pri" id="rest">Answer the rest</button>' : `${more ? `<button class="pri" id="ag">${id === 'mistakes' ? 'Redo more mistakes' : okPaper(id) ? 'Do this paper again' : okPast(id) ? 'More previous year questions' : 'Another 10'}</button>` : ''}${okPaper(id) || okPast(id) ? '<a class="btn" href="#/papers">All previous years</a>' : ''}<a class="btn ${more ? '' : 'pri'}" href="#/">Back to today</a>`}</p>
    <h2>Your answers</h2><p class="mut">Tap a question to see it again with its solution.</p>${list(Q.map((q, i) => `<button data-j="${i}">${mark(r.a[i] === null ? null : r.a[i] === q.a)}<span>Question ${i + 1}<br><span class="mut sm">${byId[q.t].name}${byId[id] || okPaper(id) || !Gen.T[q.id].src ? '' : ', ' + Gen.T[q.id].src}</span></span><span class="r">${r.a[i] === null ? '' : clock(r.sp[i])}</span>${arrow}</button>`))}
    ${miss.length ? `<h2>Reread the notes</h2>${list(miss.map(t => `<a href="#/topic/${t}">${byId[t].name}${arrow}</a>`))}` : ''}`, () => {
      app.querySelectorAll('.list button').forEach(b => b.onclick = () => { r.i = +b.dataset.j; quiz(id); scrollTo(0, 0); });
      if ($('#ag')) $('#ag').onclick = () => { delete runs[id]; keep(); V.practice(id); scrollTo(0, 0); }; if ($('#rest')) $('#rest').onclick = () => { r.i = r.a.indexOf(null); quiz(id); scrollTo(0, 0); };
    });
  }

  function exam() {
    view = null;
    const L = S.live, Q = L.q.map(x => Gen.make(...x)), lp = paperOf(L.q); let since = Date.now(); const spent = Q.map(() => 0);
    const tick = () => { if (!S.live) return clearInterval(timer); const s = Math.max(0, Math.round((L.end - Date.now()) / 1000)), e = $('#tm'); if (e) { e.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); e.classList.toggle('low', s < 120); } if (s <= 0) submit(); };
    const go = i => { spent[L.i] += (Date.now() - since) / 1000; since = Date.now(); L.i = i; save(); draw(); scrollTo(0, 0); $('#qh').focus({ preventScroll: true }); };
    const pal = () => Q.map((_, j) => `<button data-j="${j}" class="${L.a[j] !== null ? 'an' : ''} ${L.mk[j] ? 'mkd' : ''}" ${j === L.i ? 'aria-current="true"' : ''} aria-label="Question ${j + 1}${L.a[j] !== null ? ', answered' : ''}${L.mk[j] ? ', marked for review' : ''}">${j + 1}<i aria-hidden="true">${L.mk[j] ? '★' : ''}</i></button>`).join('');
    const send = async () => { const u = L.a.filter(x => x === null).length, m = L.mk.filter(Boolean).length; if (await ask(lp ? 'Submit this paper?' : 'Submit this mock?', `${Q.length - u} answered, ${u} unanswered${m ? `, ${m} marked for review` : ''}. You cannot change answers after submitting.`, 'Submit', 'Keep working') && S.live) submit(); };
    const draw = () => {
      const i = L.i, q = Q[i], end = i + 1 === Q.length;
      const paint = () => { app.querySelectorAll('.opt').forEach((b, k) => { b.classList.toggle('sel', L.a[i] === k); b.setAttribute('aria-pressed', L.a[i] === k); }); $('.pal').innerHTML = pal(); app.querySelectorAll('.pal button').forEach(b => b.onclick = () => go(+b.dataset.j)); $('#cl').disabled = L.a[i] === null; $('#mk').textContent = L.mk[i] ? '★ Marked' : '☆ Mark for review'; $('#mk').setAttribute('aria-pressed', L.mk[i]); }, set = k => { L.a[i] = k; save(); paint(); };
      html(`<div class="row sp">${back('#/', 'Today')}<span class="row"><span class="time" id="tm" role="timer"></span><button id="sb">Submit</button></span></div><div class="pal" role="group" aria-label="Questions"></div>
      <div class="card"><div class="row sp mut sm"><h1 id="qh" tabindex="-1">Question ${i + 1} of ${Q.length}</h1><span>${q.m} mark${q.m > 1 ? 's' : ''}, −${q.m}/3 if wrong</span></div>${src(q)}<div class="q">${q.q}</div>${opts(q, () => '')}<div class="row"><button id="mk" class="quiet"></button><button id="cl" class="quiet">Clear answer</button></div></div>
      <div class="bar"><button id="pv" ${i ? '' : 'disabled'}>‹ Previous</button><button id="nx" class="pri">${end ? 'Submit' : 'Next ›'}</button></div>`, () => {
        paint(); app.querySelectorAll('.opt').forEach(b => b.onclick = () => set(+b.dataset.i)); $('#cl').onclick = () => { set(null); $('#mk').focus(); }; $('#mk').onclick = () => { L.mk[i] = !L.mk[i]; save(); paint(); };
        $('#pv').onclick = () => go(i - 1); $('#nx').onclick = () => end ? send() : go(i + 1); $('#sb').onclick = send;
        onKey = e => { if ($('dialog')) return; if (e.key === 'ArrowLeft' && i) go(i - 1); else if (e.key === 'ArrowRight' && !end) go(i + 1); else if (typed(e) >= 0) set(typed(e)); };
        timer = setInterval(tick, 500); tick();
      }, true);
    };
    const submit = () => {
      clearInterval(timer); spent[L.i] += (Date.now() - since) / 1000; let sc = 0, c = 0, a = 0; Q.forEach((q, i) => { if (L.a[i] === null) return; a++; const ok = L.a[i] === q.a; c += ok; sc += ok ? q.m : -q.m / 3; record(q, ok, spent[i]); });
      last = { q: L.q, a: L.a, sp: spent }; write('-last', last); S.live = null; S.mocks.push({ d: today(), s: Math.round(sc * 100) / 100, c, a, k: DEV + Date.now() + (lp ? '-' + lp.k : '') }); log('mock'); if (lp) log('paper'); save(); location.replace('#/review');
    };
    draw();
  }
  function route() { const [a, b] = location.hash.replace(/^#\/?/, '').split('/'), v = Object.hasOwn(V, a) ? a : ''; view = v; const tab = v === 'practice' && b === 'mistakes' ? 'mistakes' : v === 'review' ? 'mock' : ['topic', 'practice', 'papers', 'paper'].includes(v) ? 'topics' : v; document.querySelectorAll('#tabs a').forEach(x => { if (x.getAttribute('href').slice(2) === tab) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); V[v](b); scrollTo(0, 0); }
  addEventListener('hashchange', route);
  // a link to practice starts a new set if the last one is finished; the browser's Back button returns to its result
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#/practice/"]'); if (!a) return; const k = a.getAttribute('href').slice(11); if (Object.hasOwn(runs, k) && runs[k].end) { delete runs[k]; keep(); } }); addEventListener('keydown', e => { if (onKey && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) onKey(e); });
  addEventListener('storage', e => { if (e.key === KEY && e.newValue) try { S = State.merge(S, State.clean(JSON.parse(e.newValue), DEV)); } catch (x) { } });
  const TH = document.documentElement, isDark = () => TH.dataset.theme ? TH.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches, lab = () => $('#theme').setAttribute('aria-label', isDark() ? 'Switch to light colours' : 'Switch to dark colours');
  $('#theme').onclick = () => { TH.dataset.theme = isDark() ? 'light' : 'dark'; try { localStorage.setItem(KEY + '-theme', TH.dataset.theme); } catch (e) { } lab(); }; lab();
  route(); Calc.init($('#cb'));
  Sync.init({
    get: () => S,
    merge: o => { const b = JSON.stringify(S); S = State.merge(S, o); if (JSON.stringify(S) === b) return; store(); if (['', 'topics', 'mistakes', 'progress'].includes(view) && !$('details[open]') && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) && !($('#tk') && $('#tk').value)) V[view](); },
    status: () => document.querySelectorAll('.sync').forEach(e => { e.textContent = Sync.st.msg; })
  });
})();
