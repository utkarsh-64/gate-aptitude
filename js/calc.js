// On-screen calculator in the style of the one in the GATE exam. The first half is the arithmetic (also used by test/calc.js), the second half is the window.
const Calc = (() => {
  const D = Math.PI / 180, bad = () => { throw 0; }, ok = x => Number.isFinite(x) ? x : bad(), cut = x => Number(x.toPrecision(14));
  const show = x => { x = cut(x); return String(Object.is(x, -0) ? 0 : x); };
  const whole = x => Math.abs(x - Math.round(x)) < 1e-10;
  // exact values at multiples of 90 degrees, where floating point would leave a tiny remainder
  const trig = (f, x, deg) => { const q = deg ? x / 90 : x / (Math.PI / 2), r = deg ? (x % 360) * D : x; if (whole(q)) { const k = ((Math.round(q) % 4) + 4) % 4; return f === 'sin' ? [0, 1, 0, -1][k] : f === 'cos' ? [1, 0, -1, 0][k] : k % 2 ? bad() : 0; } return Math[f](r); };
  const fact = n => { if (n < 0 || n > 170 || n % 1) bad(); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
  // one-number keys act on the number already showing: [text, value]
  const ONE = {
    sinh: [t => `sinh(${t})`, Math.sinh], cosh: [t => `cosh(${t})`, Math.cosh], tanh: [t => `tanh(${t})`, Math.tanh], asinh: [t => `asinh(${t})`, Math.asinh], acosh: [t => `acosh(${t})`, Math.acosh], atanh: [t => `atanh(${t})`, Math.atanh],
    log2: [t => `log2(${t})`, Math.log2], ln: [t => `ln(${t})`, Math.log], log: [t => `log(${t})`, Math.log10], fact: [t => `fact(${t})`, fact], ex: [t => `e^(${t})`, Math.exp], tenx: [t => `10^(${t})`, x => 10 ** x],
    sin: [t => `sin(${t})`, (x, d) => trig('sin', x, d)], cos: [t => `cos(${t})`, (x, d) => trig('cos', x, d)], tan: [t => `tan(${t})`, (x, d) => trig('tan', x, d)],
    asin: [t => `asin(${t})`, (x, d) => Math.asin(x) / (d ? D : 1)], acos: [t => `acos(${t})`, (x, d) => Math.acos(x) / (d ? D : 1)], atan: [t => `atan(${t})`, (x, d) => Math.atan(x) / (d ? D : 1)],
    cube: [t => `cube(${t})`, x => x ** 3], sqr: [t => `sqr(${t})`, x => x * x], cbrt: [t => `cuberoot(${t})`, Math.cbrt], abs: [t => `abs(${t})`, Math.abs], sqrt: [t => `sqrt(${t})`, Math.sqrt], inv: [t => `reciproc(${t})`, x => 1 / x], pct: [t => `${t}%`, x => x / 100]
  };
  // two-number keys: [text, rank, value]
  const TWO = {
    add: ['+', 1, (a, b) => a + b], sub: ['-', 1, (a, b) => a - b], mul: ['*', 2, (a, b) => a * b], div: ['/', 2, (a, b) => a / b], mod: ['mod', 2, (a, b) => a % b],
    pow: ['^', 3, (a, b) => a < 0 && b % 1 && whole(1 / b) && Math.round(1 / b) % 2 ? -((-a) ** b) : a ** b], root: ['yroot', 3, (a, b) => a < 0 && b % 2 ? -((-a) ** (1 / b)) : a ** (1 / b)], logy: ['logbase', 3, (a, b) => Math.log(a) / Math.log(b)]
  };
  const solve = a => { a = a.slice(); for (let r = 3; r; r--) for (let i = 1; i < a.length;) if (TWO[a[i]][1] === r) a.splice(i - 1, 3, ok(TWO[a[i]][2](a[i - 1], a[i + 1]))); else i += 2; return a[0]; };
  function machine() {
    // open: one list per open bracket; ex: text already fixed; x: number showing; t: its text once a function made it; st: typing, need (after an operator), or done
    const s = { deg: true, mem: 0, has: false }, clear = () => Object.assign(s, { open: [[]], at: [], ex: '', x: '0', v: null, t: '', st: 'need', eq: false, err: '' });
    clear();
    const val = () => s.st === 'typing' || s.v === null ? Number(s.x) : s.v, text = () => s.t || (s.x.startsWith('-') && s.ex ? `(${show(val())})` : show(val())), top = () => s.open[s.open.length - 1];
    const begin = () => { if (s.eq) { s.ex = ''; s.eq = false; } s.t = ''; };
    const put = (v, t) => { s.x = show(ok(v)); s.v = v; s.t = t; s.st = 'done'; };
    const close = () => { const v = solve([...top(), val()]); s.open.pop(); const p = s.at.pop(), t = s.ex.slice(p) + text() + ')'; s.ex = s.ex.slice(0, p); put(v, t); };
    const hold = () => { if (s.st === 'typing') { s.v = Number(s.x); s.st = 'done'; } };
    const run = k => {
      if (/^\d$/.test(k)) { if (s.st !== 'typing') { begin(); s.x = '0'; s.st = 'typing'; } const m = s.x.split('e'); if (m[0].replace(/\D/g, '').length >= 16 && m.length < 2) return; s.x = m.length > 1 ? m[0] + 'e' + (m[1].slice(1) === '0' ? m[1][0] + k : m[1].length < 3 ? m[1] + k : m[1]) : s.x === '0' ? k : s.x === '-0' ? '-' + k : s.x + k; }
      else if (k === 'dot') { if (s.st !== 'typing') { begin(); s.x = '0'; s.st = 'typing'; } if (!/[.e]/.test(s.x)) s.x += '.'; }
      else if (k === 'exp') { if (s.st === 'typing' && !s.x.includes('e')) s.x += 'e+0'; }
      else if (k === 'back') { if (s.st === 'typing') { s.x = /e[+-]\d$/.test(s.x) ? /e[+-]0$/.test(s.x) ? s.x.slice(0, -3) : s.x.slice(0, -1) + '0' : s.x.slice(0, -1); if (!s.x || s.x === '-') s.x = '0'; } }
      else if (k === 'neg') { if (s.st === 'typing') s.x = s.x.includes('e') ? s.x.replace(/e([+-])/, (_, c) => 'e' + (c === '+' ? '-' : '+')) : s.x.startsWith('-') ? s.x.slice(1) : '-' + s.x; else { const t = text(); begin(); put(-val(), `negate(${t})`); } }
      else if (k === 'pi' || k === 'e') { begin(); put(k === 'e' ? Math.E : Math.PI, k === 'e' ? 'e' : 'pi'); }
      else if (ONE[k]) { const t = text(), v = ok(ONE[k][1](val(), s.deg)); begin(); put(v, ONE[k][0](t)); }
      else if (TWO[k]) { if (s.eq) { s.ex = ''; s.eq = false; s.t = ''; } if (s.st === 'need' && top().length) { top()[top().length - 1] = k; s.ex = s.ex.replace(/ \S+ $/, ` ${TWO[k][0]} `); } else { s.ex += `${text()} ${TWO[k][0]} `; const v = val(); top().push(v, k); s.v = v; s.t = ''; s.st = 'need'; } }
      else if (k === 'lp') { begin(); s.at.push(s.ex.length); s.ex += '('; s.open.push([]); s.x = '0'; s.v = null; s.st = 'need'; }
      else if (k === 'rp') { if (s.open.length > 1) close(); }
      else if (k === 'eq') { while (s.open.length > 1) close(); const v = solve([...top(), val()]), t = (s.eq ? '' : s.ex) + text(); put(v, ''); s.ex = t; s.open = [[]]; s.at = []; s.eq = true; }
      else if (k === 'mc') { s.mem = 0; s.has = false; } else if (k === 'mr') { if (s.has) { begin(); put(s.mem, ''); } } else if (k === 'ms') { s.mem = val(); s.has = true; hold(); }
      else if (k === 'mp' || k === 'mm') { s.mem = cut(s.mem + (k === 'mp' ? 1 : -1) * val()); s.has = true; hold(); }
    };
    return { s, line: () => s.eq ? s.ex : s.ex + s.t, press(k) { if (k === 'deg' || k === 'rad') { s.deg = k === 'deg'; return; } if (k === 'c') return clear(); if (s.err) { if (k === 'mc') run(k); return; } try { run(k); } catch (e) { s.err = 'Math error'; } } };
  }
  if (typeof document === 'undefined') return { machine };

  // the window: science keys on the left and number keys on the right, as in the exam; phones show the number keys and fold the rest away
  const SCI = [['mod', 'mod'], ['', ''], ['sinh', 'sinh'], ['cosh', 'cosh'], ['tanh', 'tanh'], ['exp', 'Exp', 'times ten to the power'], ['lp', '(', 'open bracket'], ['rp', ')', 'close bracket'],
    ['asinh', 'sinh<sup>-1</sup>', 'inverse sinh'], ['acosh', 'cosh<sup>-1</sup>', 'inverse cosh'], ['atanh', 'tanh<sup>-1</sup>', 'inverse tanh'], ['log2', 'log<sub>2</sub>x', 'log base 2'], ['ln', 'ln', 'natural log'], ['log', 'log', 'log base 10'],
    ['pi', 'π', 'pi'], ['e', 'e'], ['fact', 'n!', 'factorial'], ['logy', 'log<sub>y</sub>x', 'log of x to base y'], ['ex', 'e<sup>x</sup>', 'e to the power x'], ['tenx', '10<sup>x</sup>', '10 to the power x'],
    ['sin', 'sin'], ['cos', 'cos'], ['tan', 'tan'], ['pow', 'x<sup>y</sup>', 'x to the power y'], ['cube', 'x<sup>3</sup>', 'cube'], ['sqr', 'x<sup>2</sup>', 'square'],
    ['asin', 'sin<sup>-1</sup>', 'inverse sin'], ['acos', 'cos<sup>-1</sup>', 'inverse cos'], ['atan', 'tan<sup>-1</sup>', 'inverse tan'], ['root', '<sup>y</sup>√x', 'y-th root of x'], ['cbrt', '<sup>3</sup>√x', 'cube root'], ['abs', '|x|', 'absolute value']];
  const NUM = [['mc', 'MC', 'memory clear'], ['mr', 'MR', 'memory recall'], ['ms', 'MS', 'memory store'], ['mp', 'M+', 'add to memory'], ['mm', 'M-', 'subtract from memory'],
    ['back', '←', 'backspace', 'w2 red'], ['c', 'C', 'clear', 'red'], ['neg', '+/-', 'change sign', 'red'], ['sqrt', '√', 'square root'],
    ['7', '7'], ['8', '8'], ['9', '9'], ['div', '/', 'divide'], ['pct', '%', 'percent'], ['4', '4'], ['5', '5'], ['6', '6'], ['mul', '*', 'multiply'], ['inv', '1/x', 'one over x'],
    ['1', '1'], ['2', '2'], ['3', '3'], ['sub', '-', 'minus'], ['eq', '=', 'equals', 'h2 eq'], ['0', '0', '', 'w2'], ['dot', '.', 'decimal point'], ['add', '+', 'plus']];
  const key = ([k, t, l, c]) => k ? `<button type="button" data-k="${k}" class="${c || ''}" ${l ? `aria-label="${l}"` : ''}>${t}</button>` : '<span class="ang" role="radiogroup" aria-label="Angle unit"><label><input type="radio" name="ang" value="deg" checked>Deg</label><label><input type="radio" name="ang" value="rad">Rad</label></span>';
  const HELP = [['Work out 15% of 240', '15 % * 240 ='], ['Square root of 1764', '1764 √'], ['2 to the power 10', '2 x<sup>y</sup> 10 ='], ['Cube root of 729', '729 <sup>3</sup>√x'], ['Log of 32 to base 2', '32 log<sub>y</sub>x 2 ='], ['5 factorial', '5 n!'], ['Sin of 30 degrees', '30 sin']];
  let el, btn, m = machine(), pos = null;
  const $ = q => el.querySelector(q), wide = () => matchMedia('(min-width:641px)').matches;
  const paint = () => { const l = $('.cl'), v = $('.cx'); l.textContent = m.s.err ? 'Press C to start again' : m.line(); l.scrollLeft = l.scrollWidth; v.textContent = m.s.err || m.s.x; v.classList.toggle('long', v.textContent.length > 16); $('.cm').textContent = m.s.has ? 'M' : ''; };
  const place = () => { if (!pos || !wide()) { el.style.left = el.style.top = ''; return; } pos = [Math.max(0, Math.min(pos[0], innerWidth - el.offsetWidth)), Math.max(0, Math.min(pos[1], innerHeight - 48))]; el.style.left = pos[0] + 'px'; el.style.top = pos[1] + 'px'; };
  const room = () => { document.body.style.paddingBottom = isOpen() && !wide() ? el.offsetHeight + 'px' : ''; }, isOpen = () => !!el && !el.hidden;
  const min = on => { el.classList.toggle('min', on); const b = $('.cmin'); b.textContent = on ? '+' : '–'; b.setAttribute('aria-label', on ? 'Expand calculator' : 'Minimise calculator'); place(); room(); };
  const toggle = on => { el.hidden = !on; btn.setAttribute('aria-expanded', on); if (on) { min(false); el.focus({ preventScroll: true }); } else { room(); btn.focus({ preventScroll: true }); } };
  function build() {
    el = document.createElement('section'); el.id = 'calc'; el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Scientific calculator');
    el.innerHTML = `<div class="ct"><b>Scientific Calculator</b><button type="button" class="chelp" aria-expanded="false">Help</button><button type="button" class="cmin"></button><button type="button" class="ccl" aria-label="Close calculator">✕</button></div>
      <div class="cb"><div class="cs"><div class="cl" aria-label="Expression"></div><div class="cv"><span class="cm"></span><output class="cx"></output></div></div>
      <div class="ch" hidden><p>Type the number first, then press the function. Brackets first, then powers, then * and /, then + and -. C clears the sum but keeps the memory.</p><dl>${HELP.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>
      <button type="button" class="cf" aria-expanded="false">Show scientific keys</button><div class="ck"><div class="ks">${SCI.map(key).join('')}</div><div class="kn">${NUM.map(key).join('')}</div></div></div>`;
    document.body.append(el);
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { m.press(b.dataset.k); paint(); }); el.querySelectorAll('[name=ang]').forEach(r => r.onchange = () => m.press(r.value));
    $('.ccl').onclick = () => toggle(false); $('.cmin').onclick = () => min(!el.classList.contains('min'));
    $('.chelp').onclick = e => { if (el.classList.contains('min')) min(false); const h = $('.ch'); h.hidden = !h.hidden; e.target.setAttribute('aria-expanded', !h.hidden); place(); room(); };
    $('.cf').onclick = e => { const on = el.classList.toggle('sci'); e.target.textContent = on ? 'Hide scientific keys' : 'Show scientific keys'; e.target.setAttribute('aria-expanded', on); room(); };
    el.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
    const bar = $('.ct'); let from = null; bar.onpointerdown = e => { if (e.target.closest('button') || !wide()) return; const r = el.getBoundingClientRect(); from = [e.clientX - r.left, e.clientY - r.top]; bar.setPointerCapture(e.pointerId); };
    bar.onpointermove = e => { if (from) { pos = [e.clientX - from[0], e.clientY - from[1]]; place(); } }; bar.onpointerup = bar.onpointercancel = () => { from = null; };
    addEventListener('resize', () => { if (isOpen()) { place(); room(); } }); paint();
  }
  // busy: the calculator is in use, so number keys must not pick an answer
  return { machine, init(b) { btn = b; build(); btn.onclick = () => toggle(el.hidden); }, busy: () => isOpen() && !el.classList.contains('min') };
})();
if (typeof module !== 'undefined') module.exports = Calc;
