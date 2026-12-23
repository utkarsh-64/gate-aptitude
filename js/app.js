(function () {
  const $ = s => document.querySelector(s), app = $('#app'), KEY = 'gate-ga-v1', EXAMS = ['2027-02-06', '2027-02-07', '2027-02-13', '2027-02-14', '2027-02-20', '2027-02-21'];
  const MOCK_MIN = 18, LET = 'ABCD', byId = Object.fromEntries(TOPICS.map(t => [t.id, t]));
  const fresh = () => ({ exam: EXAMS[0], stats: {}, done: {}, log: {}, wrong: {}, seen: {}, mocks: [], live: null });
  let S = fresh(), timer = null, onKey = null;
  try { S = clean(JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  // Accept only expected shapes, so a pasted backup cannot inject markup.
  function clean(o) {
    const r = fresh(), n = x => Math.max(0, Number(x) || 0), day = d => /^\d{4}-\d\d-\d\d$/.test(d), ob = x => Object.entries(x && typeof x === 'object' ? x : {});
    if (EXAMS.includes(o.exam)) r.exam = o.exam;
    ob(o.stats).forEach(([k, v]) => { if (byId[k] && v) r.stats[k] = { n: n(v.n), c: n(v.c), t: n(v.t) }; });
    ob(o.done).forEach(([k, v]) => { if (byId[k] && day(v)) r.done[k] = v; });
    ob(o.log).forEach(([k, v]) => { if (day(k) && Array.isArray(v)) r.log[k] = v.filter(x => /^[a-z:]+$/.test(x)); });
    ob(o.wrong).forEach(([k, v]) => { if (Gen.T[k] && v && day(v.due)) r.wrong[k] = { s: n(v.s), b: Math.min(2, n(v.b)), due: v.due }; });
    ob(o.seen).forEach(([k, v]) => { if (Gen.T[k]) r.seen[k] = n(v); });
    if (Array.isArray(o.mocks)) r.mocks = o.mocks.filter(m => m && day(m.d)).map(m => ({ d: m.d, s: Number(m.s) || 0, c: n(m.c), a: n(m.a) }));
    const l = o.live; if (l && Array.isArray(l.q) && l.q.length && l.q.every(x => Array.isArray(x) && Gen.T[x[0]])) r.live = { q: l.q.map(x => [x[0], n(x[1])]), a: l.q.map((_, i) => { const v = l.a && l.a[i]; return [0, 1, 2, 3].includes(v) ? v : null; }), mk: l.q.map((_, i) => !!(l.mk && l.mk[i])), end: n(l.end), i: Math.min(n(l.i), l.q.length - 1) };
    return r;
  }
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
      else { const z = c++ % 3; T.push(z === 1 ? ['weak', 'Weak-topic practice', '#/practice/weak'] : ['mock', 'Timed mock', '#/mock'], ['mixed', 'Mixed practice', '#/practice/mixed']); }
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
      const nx = T.find(x => !ok(x)), wk = p.slice(1, 8);
      html(`<h1>${left} day${left === 1 ? '' : 's'} to your exam</h1><p class="mut">${TOPICS.filter(t => S.done[t.id]).length} of ${TOPICS.length} topics covered. Miss a day and the plan spreads the work over the days left.</p>
      ${S.live ? '<p class="card row sp"><span>You have a mock in progress.</span><a class="btn pri" href="#/mock">Resume mock</a></p>' : ''}
      <h2>Today, ${nice(today())}</h2>${list(T.map(x => `<a href="${x[2]}"><span class="tick ${ok(x) ? 'on' : ''}">${ok(x) ? '✓' : ''}</span>${x[1]}<span class="r">${ok(x) ? 'Done' : x[0] === 'mock' ? MOCK_MIN + ' min' : x[0].startsWith('topic') ? 'Notes + 10 questions' : ''}</span></a>`))}
      ${nx ? `<p style="margin-top:14px"><a class="btn pri" href="${nx[2]}">Start: ${nx[1]}</a></p>` : '<p style="margin-top:14px"><b>Today’s work is done.</b> <a href="#/practice/mixed">Do extra mixed practice</a></p>'}
      ${wk.length ? `<h2>Next ${wk.length} day${wk.length > 1 ? 's' : ''}</h2>${list(wk.map(x => `<div class="it"><span>${x.T.map(t => t[1]).join('; ')}</span><span class="r">${nice(x.d)}</span></div>`))}` : ''}${examPick()}`, bindExam);
    },
    topics: () => html(`<h1>Topics</h1><p class="mut">Listed in study order. A topic counts as covered after one 10-question set.</p>${list(TOPICS.map(t => `<a href="#/topic/${t.id}"><span class="tick ${S.done[t.id] ? 'on' : ''}">${S.done[t.id] ? '✓' : ''}</span><span>${t.name}<br><span class="mut" style="font-size:.88rem">${t.area}</span></span><span class="r">${acc(t.id) === null ? 'Not started' : pct(acc(t.id)) + ' correct'}</span></a>`))}<p style="margin-top:16px"><a class="btn" href="#/practice/mixed">Mixed practice, all topics</a></p>`),
    topic: id => { const t = byId[id]; if (!t) return V.topics(); html(`<h1>${t.name}</h1><p class="mut">${t.area}${acc(id) === null ? '' : ` · ${S.stats[id].n} answered, ${pct(acc(id))} correct, ${Math.round(S.stats[id].t / S.stats[id].n)} s each`}</p><div class="card"><ul class="notes" style="margin:0 0 12px;padding-left:20px">${t.notes.map(n => `<li>${n}</li>`).join('')}</ul><p style="margin:0"><b>Common trap:</b> ${t.trap}</p></div><a class="btn pri" href="#/practice/${id}">Practise 10 questions</a>`); },
    practice: id => {
      const w = weak(), T = byId[id] ? [id] : id === 'weak' && w.length ? w : TOPICS.map(t => t.id);
      quiz(byId[id] ? byId[id].name : id === 'weak' && w.length ? 'Weak topics' : 'Mixed practice', Gen.draw(T, 10, { seen: S.seen }), full => { if (!full) return; if (byId[id]) { S.done[id] = S.done[id] || today(); log('topic:' + id); } else log(id === 'weak' ? 'weak' : 'mixed'); }, '#/practice/' + id);
    },
    mistakes: () => {
      const n = due().length, all = Object.keys(S.wrong).length;
      html(`<h1>Mistakes</h1><p>Every question you get wrong returns here with new numbers. Answer it correctly 3 times, 1, 3 and 7 days apart, and it leaves the list.</p><div class="card row sp"><span><b>${n}</b> due now, <b>${all}</b> on the list</span>${n ? '<button class="pri" id="go">Redo due mistakes</button>' : ''}</div>${all ? '' : '<p class="mut">Nothing here yet. Wrong answers from practice and mocks are added automatically.</p>'}`, () => { if (n) $('#go').onclick = () => quiz('Mistakes', due().slice(0, 15).map(k => [k, Math.floor(Math.random() * 2 ** 31)]), full => { if (full) log('mistakes'); }, '#/mistakes'); });
    },
    mock: () => S.live ? exam() : html(`<h1>Timed mock</h1><p>Same structure as the GATE General Aptitude section.</p><div class="card"><table style="margin-top:0"><tr><th>Questions</th><th>Marks each</th><th>Wrong answer</th></tr><tr><td>1 to 5</td><td>1</td><td>−1/3</td></tr><tr><td>6 to 10</td><td>2</td><td>−2/3</td></tr></table><p style="margin:0">15 marks in ${MOCK_MIN} minutes. Unanswered questions score 0. The real paper has one 3-hour clock for everything, so finishing aptitude in 15 to 20 minutes leaves time for your subject.</p></div><button class="pri" id="go">Start mock</button>${S.mocks.length ? `<h2>Past mocks</h2>${mockList()}` : ''}`, () => $('#go').onclick = () => {
      const A = a => TOPICS.filter(t => t.area === a).map(t => t.id), q = [], add = (T, m, n) => q.push(...Gen.draw(T, n, { m, seen: S.seen, not: q.map(x => x[0]) }));
      add(['vocab', 'grammar'], 1, 2); add(A('Quant'), 1, 1); add(A('Analytical'), 1, 1); add(A('Spatial'), 1, 1); add(['reading'], 2, 1); add(A('Quant'), 2, 2); add(A('Analytical'), 2, 1); add(['folding', 'data', 'counting', 'geometry'], 2, 1);
      S.live = { q, a: q.map(() => null), mk: q.map(() => false), end: Date.now() + MOCK_MIN * 6e4, i: 0 }; save(); exam();
    }),
    progress: () => {
      const tot = Object.values(S.stats).reduce((a, x) => [a[0] + x.n, a[1] + x.c], [0, 0]);
      html(`<h1>Progress</h1>${tot[0] ? `<p><span class="big">${pct(tot[1] / tot[0])}</span> correct over ${tot[0]} questions</p>` : '<p class="mut">Answer some questions to see your accuracy here.</p>'}
      <h2>By topic</h2>${list(TOPICS.map(t => `<a href="#/topic/${t.id}">${t.name}<span class="r">${acc(t.id) === null ? '–' : `${pct(acc(t.id))} of ${S.stats[t.id].n}`}</span><span class="meter"><i style="width:${(acc(t.id) || 0) * 100}%"></i></span></a>`))}
      ${S.mocks.length ? `<h2>Mocks</h2>${mockList()}` : ''}
      <h2>Move to another device</h2><p>Progress is saved in this browser only. Copy the backup here, then paste and restore it on the other device.</p><div class="card"><label for="bk">Backup text</label><textarea id="bk" spellcheck="false"></textarea><div class="row" style="margin-top:10px"><button id="cp">Copy my progress</button><button id="rs">Restore from text</button><span id="msg" role="status"></span></div></div>`, () => {
        $('#cp').onclick = async () => { const b = $('#bk'); b.value = JSON.stringify(S); b.select(); try { await navigator.clipboard.writeText(b.value); $('#msg').textContent = 'Copied.'; } catch (e) { $('#msg').textContent = 'Text selected. Copy it now.'; } };
        $('#rs').onclick = () => { let o; try { o = JSON.parse($('#bk').value); if (!o || !o.stats || !o.log) throw 0; } catch (e) { return $('#msg').textContent = 'That is not a valid backup. Paste the whole text.'; } if (!confirm('Replace the progress on this device with the backup?')) return; S = clean(o); save(); V.progress(); $('#msg').textContent = 'Restored.'; };
      });
    }
  };
  const list = a => `<ul class="list">${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const mockList = () => list(S.mocks.slice(-10).reverse().map(m => `<div class="it">${nice(m.d)}<span class="r">${m.c} of ${m.a} attempted correct</span><b>${m.s.toFixed(2)} / 15</b></div>`));
  const examPick = () => `<h2>Exam date</h2><p class="mut">Set the date on your admit card. The earliest GATE 2027 date is the default.</p><select id="ex" aria-label="Exam date">${EXAMS.map(d => `<option value="${d}" ${d === S.exam ? 'selected' : ''}>${nice(d)} 2027</option>`).join('')}</select>`;
  const bindExam = () => $('#ex').onchange = e => { S.exam = e.target.value; save(); V[''](); };
  function html(h, f) { clearInterval(timer); onKey = null; app.innerHTML = h; if (f) f(); }
  function record(q, ok, sec) {
    const s = S.stats[q.t] = S.stats[q.t] || { n: 0, c: 0, t: 0 }; s.n++; s.c += ok ? 1 : 0; s.t += Math.min(300, sec); S.seen[q.id] = (S.seen[q.id] || 0) + 1;
    const w = S.wrong[q.id];
    if (!ok) S.wrong[q.id] = { s: q.seed, b: 0, due: plus(today(), 1) };
    else if (w && w.due <= today()) { if (w.b >= 2) delete S.wrong[q.id]; else { w.b++; w.due = plus(today(), [1, 3, 7][w.b]); } }
  }
  const opts = (q, f) => `<div class="opts ${q.pic ? 'pic' : ''}">${q.o.map((o, i) => `<button class="opt ${f(i)}" data-i="${i}"><span class="k">${LET[i]}</span><span>${o}</span></button>`).join('')}</div>`;

  function quiz(name, refs, finish, again) {
    let i = 0, right = 0, t0; const miss = [];
    const show = () => {
      const q = Gen.make(...refs[i]); t0 = Date.now(); let done = false;
      html(`<div class="row sp mut"><span>${name}</span><span>Question ${i + 1} of ${refs.length} · ${q.m} mark${q.m > 1 ? 's' : ''}</span></div><div class="card" style="margin-top:10px"><div class="q">${q.q}</div>${opts(q, () => '')}<div id="sol" aria-live="polite"></div></div><button id="skip">I don’t know, show me</button>`, () => {
        const ans = k => {
          if (done) return; done = true; const ok = k === q.a; if (ok) right++; else miss.push(q.t); record(q, ok, (Date.now() - t0) / 1000); save();
          app.querySelectorAll('.opt').forEach((b, j) => { b.disabled = true; if (j === q.a) b.classList.add('ok'); else if (j === k) b.classList.add('no'); });
          $('#skip').remove(); $('#sol').innerHTML = `<div class="sol"><p class="v ${ok ? 'g' : 'b'}">${ok ? 'Correct' : `Answer: ${LET[q.a]}`}</p><p>${q.s}</p><button class="pri" id="nx">${i + 1 < refs.length ? 'Next question' : 'See result'}</button></div>`;
          $('#nx').onclick = next; $('#nx').focus();
        };
        app.querySelectorAll('.opt').forEach(b => b.onclick = () => ans(+b.dataset.i)); $('#skip').onclick = () => ans(-1);
        onKey = e => { const k = 'abcd'.indexOf(e.key.toLowerCase()), n = '1234'.indexOf(e.key); if (Math.max(k, n) >= 0) ans(Math.max(k, n)); };
      });
    };
    const next = () => { if (++i < refs.length) { show(); scrollTo(0, 0); } else { finish(true); save(); const m = [...new Set(miss)]; html(`<h1>${right} of ${refs.length} correct</h1><p>${miss.length ? 'The ones you missed are on your mistakes list and come back tomorrow.' : 'Clean set.'}</p>${m.length ? `<h2>Reread</h2>${list(m.map(t => `<a href="#/topic/${t}">${byId[t].name}</a>`))}` : ''}<p class="row" style="margin-top:18px"><a class="btn pri" href="#/">Back to today</a>${again === '#/mistakes' ? '' : '<button id="ag">Another 10</button>'}</p>`, () => { if ($('#ag')) $('#ag').onclick = route; }); } };
    show();
  }

  function exam() {
    const L = S.live, Q = L.q.map(x => Gen.make(...x)); let since = Date.now(); const spent = Q.map(() => 0);
    const tick = () => { if (!S.live) return clearInterval(timer); const s = Math.max(0, Math.round((L.end - Date.now()) / 1000)), e = $('#tm'); if (e) { e.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); e.classList.toggle('low', s < 120); } if (s <= 0) submit(); };
    const go = i => { spent[L.i] += (Date.now() - since) / 1000; since = Date.now(); L.i = i; save(); draw(); };
    const draw = () => {
      const i = L.i, q = Q[i];
      html(`<div class="row sp"><span class="mut">Question ${i + 1} of ${Q.length} · ${q.m} mark${q.m > 1 ? 's' : ''}</span><span class="time" id="tm" role="timer"></span></div><div class="pal">${Q.map((_, j) => `<button data-j="${j}" class="${L.a[j] !== null ? 'an' : ''} ${L.mk[j] ? 'mk' : ''} ${j === i ? 'cur' : ''}" aria-label="Question ${j + 1}${L.a[j] !== null ? ', answered' : ''}${L.mk[j] ? ', marked for review' : ''}">${j + 1}</button>`).join('')}</div>
      <div class="card"><div class="q">${q.q}</div>${opts(q, k => L.a[i] === k ? 'sel' : '')}<div class="row"><button id="cl" ${L.a[i] === null ? 'disabled' : ''}>Clear answer</button><button id="mk" aria-pressed="${L.mk[i]}">${L.mk[i] ? 'Unmark' : 'Mark for review'}</button></div></div>
      <div class="row sp"><button id="pv" ${i ? '' : 'disabled'}>Previous</button>${i + 1 < Q.length ? '<button class="pri" id="nx">Next</button>' : ''}<button id="sb" class="${i + 1 < Q.length ? '' : 'pri'}">Submit mock</button></div>`, () => {
        app.querySelectorAll('.opt').forEach(b => b.onclick = () => { L.a[i] = +b.dataset.i; go(i); }); app.querySelectorAll('.pal button').forEach(b => b.onclick = () => go(+b.dataset.j));
        $('#cl').onclick = () => { L.a[i] = null; go(i); }; $('#mk').onclick = () => { L.mk[i] = !L.mk[i]; go(i); }; $('#pv').onclick = () => go(i - 1); if ($('#nx')) $('#nx').onclick = () => go(i + 1);
        $('#sb').onclick = () => { const u = L.a.filter(x => x === null).length; if (confirm(u ? `Submit with ${u} unanswered?` : 'Submit the mock?')) { go(i); submit(); } };
        timer = setInterval(tick, 500); tick();
      });
    };
    const submit = () => {
      clearInterval(timer); let sc = 0, c = 0, a = 0; Q.forEach((q, i) => { if (L.a[i] === null) return; a++; const ok = L.a[i] === q.a; c += ok; sc += ok ? q.m : -q.m / 3; record(q, ok, spent[i]); });
      const A = L.a; S.live = null; S.mocks.push({ d: today(), s: Math.round(sc * 100) / 100, c, a }); log('mock'); save(); scrollTo(0, 0);
      html(`<h1>Mock result</h1><p><span class="big">${sc.toFixed(2)}</span> out of 15</p><p>${c} correct, ${a - c} wrong, ${Q.length - a} unanswered. Wrong answers cost ${Q.reduce((s, q, i) => s + (A[i] !== null && A[i] !== q.a ? q.m / 3 : 0), 0).toFixed(2)} marks.</p><h2>Solutions</h2>${Q.map((q, i) => `<div class="card"><p class="mut">Question ${i + 1} · ${byId[q.t].name} · <b class="v ${A[i] === q.a ? 'g' : A[i] === null ? '' : 'b'}">${A[i] === q.a ? 'Correct, +' + q.m : A[i] === null ? 'Unanswered, 0' : 'Wrong, −' + q.m + '/3'}</b></p><div class="q">${q.q}</div>${opts(q, k => k === q.a ? 'ok' : k === A[i] ? 'no' : '').replace(/<button /g, '<button disabled ')}<div class="sol">${q.s}</div></div>`).join('')}<a class="btn pri" href="#/">Back to today</a>`);
    };
    draw();
  }
  function route() { const [a, b] = location.hash.replace(/^#\/?/, '').split('/'), v = Object.hasOwn(V, a) ? a : ''; document.querySelectorAll('nav a').forEach(x => { const h = x.getAttribute('href').slice(2); if (h === (['topic', 'practice'].includes(v) ? 'topics' : v)) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); V[v](b); scrollTo(0, 0); }
  addEventListener('hashchange', route); addEventListener('keydown', e => { if (onKey && !e.ctrlKey && !e.metaKey && !e.altKey) onKey(e); });
  route();
})();
