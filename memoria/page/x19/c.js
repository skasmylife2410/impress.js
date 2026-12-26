/* ---------- v12 · the explorer (every post, every month), the eras side by side, and the lifelines ---------- */
var EX = { q: '', years: {}, tp: '', f: -1, sort: 'i', n: 20, m: '', token: 0, res: [], hist: {}, done: 0, total: 0, last: 0, live: false, built: false, ran: false };
var WORDS = null, WORDP = null;
var EXG = ['gob', 'paro', 'acad', 'fin', 'vida'];
function loadWords() {
  if (WORDS) return Promise.resolve(WORDS);
  return WORDP || (WORDP = fetch('words.json', { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (o) { if (!o || !Array.isArray(o.months) || !Array.isArray(o.texts) || !o.w) throw new Error('shape'); WORDS = o; return o; }).catch(function () { WORDP = null; return null; }));
}
function wordSeries(w) { var s = WORDS && own(WORDS.w, w) ? WORDS.w[w] : null; return typeof s === 'string' ? s.split(',').map(function (v) { return +v || 0; }) : null; }
/* a strip of bars, one per month of the group; a tap narrows the list to that month */
function monthStrip(vals, label) {
  var ms = D.gm.map(function (m) { return m[0]; }), mx = 1, h = '', ax = '', seen = {}, starts = [];
  ms.forEach(function (ym) { if ((vals[ym] || 0) > mx) mx = vals[ym]; });
  ms.forEach(function (ym, i) {
    var v = vals[ym] || 0, y = ym.slice(0, 4);
    h += '<button type="button" data-xm="' + ym + '" class="' + (EX.m === ym ? 'sel' : '') + '" aria-label="' + esc(mlbl(ym) + ': ' + label(v)) + '" title="' + esc(mlbl(ym) + ': ' + label(v)) + '"' + (v ? '' : ' tabindex="-1"') + '><i style="height:' + (v ? Math.max(3, 100 * v / mx) : 0).toFixed(1) + '%"></i></button>';
    if (!seen[y]) { seen[y] = 1; starts.push([i, y]); }
  });
  starts.forEach(function (s, k) {
    var nx = starts[k + 1]; if (nx && nx[0] - s[0] < 9) return;
    ax += '<span style="left:' + (100 * s[0] / ms.length).toFixed(2) + '%">’' + s[1].slice(2) + '</span>';
  });
  return '<div class="mstrip">' + h + '</div><div class="mstax" aria-hidden="true">' + ax + '</div>';
}
function exBuild() {
  var F = t('fmt');
  $('#exSub').textContent = t('exSub')(fmt(D.gtotal || 0));
  $('#exQ').placeholder = t('exPh');
  $('#exYears').setAttribute('aria-label', t('exYearsL')); $('#exTopics').setAttribute('aria-label', t('tmTopicsL')); $('#exFmt').setAttribute('aria-label', t('exFmtL')); $('#exSort').setAttribute('aria-label', t('tmSortL'));
  var ys = []; for (var y = GY0; y <= GY1; y++) ys.push(y);
  var anyY = Object.keys(EX.years).length > 0;
  $('#exYears').innerHTML = '<button type="button" class="tchip" data-exy="" aria-pressed="' + !anyY + '">' + esc(t('exAllY')) + '</button>' + ys.map(function (yy) { return '<button type="button" class="tchip" data-exy="' + yy + '" aria-pressed="' + !!EX.years[yy] + '"><span class="num">' + yy + '</span></button>'; }).join('');
  $('#exTopics').innerHTML = '<button type="button" class="tchip" data-ext="" aria-pressed="' + !EX.tp + '">' + esc(t('tmAll')) + '</button>' + EXG.map(function (g) { return '<button type="button" class="tchip" data-ext="' + g + '" aria-pressed="' + (EX.tp === g) + '"><i class="tdot" style="--c:' + gcol(g) + '"></i>' + esc(gname(g)) + '</button>'; }).join('');
  $('#exFmt').innerHTML = '<button type="button" class="tchip" data-exf="-1" aria-pressed="' + (EX.f < 0) + '">' + esc(t('exAllF')) + '</button>' + F.map(function (n, i) { return '<button type="button" class="tchip" data-exf="' + i + '" aria-pressed="' + (EX.f === i) + '">' + esc(n) + '</button>'; }).join('');
  $('#exSort').innerHTML = '<span class="tmsl" aria-hidden="true">' + esc(t('tmSortL')) + '</span>' + [['i', t('tmSortI')], ['c', t('tmSortC')], ['n', t('exNew')], ['o', t('exOld')]].map(function (s) { return '<button type="button" class="tchip" data-exs="' + s[0] + '" aria-pressed="' + (EX.sort === s[0]) + '">' + esc(s[1]) + '</button>'; }).join('');
  $('#exTry').innerHTML = esc(t('try')) + ': ' + ['paro', 'esmad', 'matrícula', 'virtual', 'grados', 'bienestar', 'tesis'].map(function (c) { return '<button type="button" data-exq="' + esc(c) + '">' + esc(c) + '</button>'; }).join(', ') + '.';
  var sig = X.sigY || {};
  $('#exSig').innerHTML = Object.keys(sig).length ? '<h3 class="apsub">' + esc(t('exSigH')) + '</h3><p class="hint">' + esc(t('exSigSub')) + '</p><div class="sigs">' + Object.keys(sig).sort().map(function (yy) {
    return '<div class="sig"><button type="button" class="num linkbtn" data-year="' + yy + '">' + yy + '</button><div class="tmchips">' + sig[yy].slice(0, 6).map(function (w) { return '<button type="button" class="tchip" data-exq="' + esc(w[0]) + '">' + esc(w[0]) + '</button>'; }).join('') + '</div></div>';
  }).join('') + '</div>' : '';
  if (!EX.ran) { $('#exStatus').textContent = t('exIdle'); $('#exList').innerHTML = ''; $('#exTrend').innerHTML = ''; $('#exWord').innerHTML = ''; $('#exMore').hidden = true; }
  else exPaint(true);
  EX.built = true; loadWords();
}
function exSearch(qv) { EX.q = qv; EX.m = ''; if (VIEW !== 'explorar') setView('explorar'); $('#exQ').value = qv; exRun(); }
function exRun() {
  var tok = ++EX.token, terms = fnorm(EX.q.trim()).split(/\s+/).filter(function (s) { return s.length >= 2; });
  var ms = D.gm.map(function (m) { return m[0]; }).filter(function (ym) { return !Object.keys(EX.years).length || EX.years[ym.slice(0, 4)]; });
  EX.res = []; EX.hist = {}; EX.done = 0; EX.total = ms.length; EX.n = 20; EX.ran = true; EX.terms = terms; EX.err = 0;
  $('#exProg').hidden = false; exPaint(false, true);
  var i = 0, active = 0;
  var step = function () {
    if (tok !== EX.token) return;
    while (active < 4 && i < ms.length) (function (ym) {
      active++;
      loadRows(ym).then(function (R) {
        active--; if (tok !== EX.token) return;
        if (R.err) EX.err++;
        exScan(ym, R, terms); EX.done++;
        if (EX.done >= EX.total) { EX.live = true; exPaint(true); } else { exPaint(false); step(); }
      });
    })(ms[i++]);
  };
  if (!ms.length) exPaint(true); else step();
}
function exScan(ym, R, terms) {
  var rows = R.rows, n = 0;
  if (terms.length && !R.nt) R.nt = rows.map(function (r) { return fnorm(r[6]); });
  for (var j = 0; j < rows.length; j++) {
    var r = rows[j]; if (!Array.isArray(r)) continue;
    if (EX.f >= 0 && r[4] !== EX.f) continue;
    if (EX.tp && (TG[TPC[r[5]] || 'campus'] || 'vida') !== EX.tp) continue;
    if (terms.length) { var tx = R.nt[j], ok = true; for (var k = 0; k < terms.length; k++) if (tx.indexOf(terms[k]) < 0) { ok = false; break; } if (!ok) continue; }
    EX.res.push([ym, j, (+r[2] || 0) + (+r[3] || 0), +r[3] || 0, ym + '-' + r[1]]); n++;
  }
  if (n) EX.hist[ym] = n;
}
function exPaint(final, force) {
  var now = Date.now(); if (!final && !force && now - EX.last < 280) return; EX.last = now;
  var prog = $('#exProg'); prog.firstChild.style.width = (EX.total ? 100 * EX.done / EX.total : 100).toFixed(1) + '%'; if (final) prog.hidden = true;
  var list = EX.m ? EX.res.filter(function (r) { return r[0] === EX.m; }) : EX.res.slice();
  list.sort(EX.sort === 'c' ? function (a, b) { return b[3] - a[3]; } : EX.sort === 'n' ? function (a, b) { return a[4] < b[4] ? 1 : -1; } : EX.sort === 'o' ? function (a, b) { return a[4] < b[4] ? -1 : 1; } : function (a, b) { return b[2] - a[2]; });
  var qv = EX.q.trim();
  $('#exStatus').textContent = (final ? t('exDone')(fmt(EX.res.length), fmt(D.gtotal || 0), qv) : t('exScan')(EX.done, EX.total, fmt(EX.res.length))) + (EX.m ? ' ' + t('exInMonth')(mlbl(EX.m), fmt(list.length)) : '') + (EX.err ? ' ' + t('exErr')(EX.err) : '');
  $('#exTrend').innerHTML = EX.res.length ? '<h4>' + esc(t('exTrendH')) + '</h4><p class="hint">' + esc(t('exTrendSub')) + '</p>' + monthStrip(EX.hist, function (v) { return t('posts')(v); }) : '';
  var toks = EX.terms || [], F = t('fmt');
  $('#exList').innerHTML = list.slice(0, EX.n).map(function (r) {
    var p = rowPost(r[0], RAWM[r[0]].rows[r[1]]); if (!p) return '';
    var body = p.tx || '', k = pfmt(p);
    return '<button type="button" class="tmrow" data-open="' + esc(p.id) + '"><span class="num">' + esc(dateLbl(p.dt)) + '</span><span class="tmw"><i class="tdot" style="--c:' + gcol(p.g) + '"></i><span><b>' + (toks.length && p.ti ? hl(poTitle(p), toks) : esc(poTitle(p))) + '</b>' +
      (toks.length && body.length > 90 ? '<em>' + snippet(body, toks) + '</em>' : '') + '<em>' + esc((k ? F[k] + ' · ' : '') + t('tmReact')(fmt(p.lk || 0), fmt(p.cm || 0))) + '</em></span></span></button>';
  }).join('') || (final ? '<p class="hint">' + esc(t('exNone')) + '</p>' : '');
  $('#exMore').hidden = list.length <= EX.n;
  each('#exSort [data-exs]', function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-exs') === EX.sort); });
  if (final || force) exWord();
}
function exWord() {
  var el = $('#exWord'), terms = EX.terms || [];
  if (terms.length !== 1) { el.innerHTML = ''; return; }
  loadWords().then(function (W) {
    if (!W || (EX.terms || [])[0] !== terms[0]) return;
    var s = wordSeries(terms[0]);
    if (!s) { el.innerHTML = '<h4>' + esc(t('exWordH')(terms[0])) + '</h4><p class="hint">' + esc(t('exWordNo')(fmt(X.vocab || 0))) + '</p>'; return; }
    var rate = {}, tot = 0, pk = '', pv = -1;
    W.months.forEach(function (ym, i) { rate[ym] = 1000 * s[i] / (W.texts[i] + 400); tot += s[i]; if (s[i] > pv && s[i] >= 3) { pv = s[i]; pk = ym; } }); // +400 texts: a quiet month with two mentions does not tower over the rest
    el.innerHTML = '<h4>' + esc(t('exWordH')(terms[0])) + '</h4><p class="hint">' + esc(t('exWordSub')(fmt(tot), pk ? mlbl(pk) : '', fmt(pv))) + '</p>' + monthStrip(rate, function (v) { return t('exRate')(dec1(v)); });
  });
}
$('#exForm').addEventListener('submit', function (e) { e.preventDefault(); EX.q = $('#exQ').value; EX.m = ''; exRun(); });
var exT = 0;
$('#exQ').addEventListener('input', function () { if (!EX.live) return; var v = this.value; clearTimeout(exT); exT = setTimeout(function () { EX.q = v; EX.m = ''; exRun(); }, 220); });
$('#exLucky').addEventListener('click', function () { var ys = Object.keys(X.sigY || {}); if (!ys.length) return; var ws = X.sigY[ys[Math.floor(Math.random() * ys.length)]]; exSearch(ws[Math.floor(Math.random() * Math.min(6, ws.length))][0]); });
$('#exMore').addEventListener('click', function () { EX.n += 30; exPaint(true); });
$('#explorar').addEventListener('click', function (e) {
  var b = e.target.closest('[data-exy],[data-ext],[data-exf],[data-exs],[data-xm]'); if (!b) return;
  if (b.hasAttribute('data-exy')) { var y = b.getAttribute('data-exy'); if (!y) EX.years = {}; else if (EX.years[y]) delete EX.years[y]; else EX.years[y] = 1; EX.m = ''; exBuild(); exRun(); }
  else if (b.hasAttribute('data-ext')) { EX.tp = b.getAttribute('data-ext'); exBuild(); exRun(); }
  else if (b.hasAttribute('data-exf')) { EX.f = +b.getAttribute('data-exf'); exBuild(); exRun(); }
  else if (b.hasAttribute('data-exs')) { EX.sort = b.getAttribute('data-exs'); EX.n = 20; if (EX.ran) exPaint(true); else exRun(); }
  else if (b.hasAttribute('data-xm')) { var ym = b.getAttribute('data-xm'); EX.m = EX.m === ym ? '' : ym; EX.n = 20; if (EX.ran) exPaint(true); }
});

/* the seven eras, measured the same way */
var ER = { a: 'e6', b: 'e7', sort: 'a', dir: 1 };
function eraStats(er) {
  var evs = EV.filter(function (e) { return e.y >= er.a && e.y <= er.b; }), c = {}, cert = { hecho: 0, version: 0, rumor: 0 }, yc = {};
  evs.forEach(function (e) { c[e.g] = (c[e.g] || 0) + 1; cert[e.cert] = (cert[e.cert] || 0) + 1; yc[e.y] = (yc[e.y] || 0) + 1; });
  var gs = ORDER.filter(function (g) { return c[g]; }).sort(function (a, b) { return c[b] - c[a]; }), yrs = er.b - er.a + 1, top = Object.keys(yc).sort(function (a, b) { return yc[b] - yc[a]; })[0];
  return { er: er, evs: evs, n: evs.length, yrs: yrs, per: evs.length / yrs, c: c, gs: gs, dom: gs[0] || '', domShare: evs.length && gs[0] ? c[gs[0]] / evs.length : 0, cert: cert, doc: evs.length ? cert.hecho / evs.length : 0,
    keys: evs.filter(function (e) { return KEYS[e.id]; }), ppl: CHY.filter(function (o) { for (var y = er.a; y <= er.b; y++) if (o.y[y]) return true; return false; }).map(function (o) { return o.c; }), yc: yc, top: top ? +top : 0, g: (X.era && X.era[er.id]) || null };
}
function eraTone(er) {
  if (!D.cm) return null; var n = 0, k = {}, w = 0, h = 0;
  for (var y = er.a; y <= er.b; y++) { var r = D.cm.y[y]; if (!r) continue; n += r[0]; Object.keys(r[1]).forEach(function (kk) { k[kk] = (k[kk] || 0) + r[1][kk]; }); w += r[0] * (r[3] || 0); h += r[0] * (r[4] || 0); }
  return n ? { row: [n, k], words: w / n, hour: h / n } : null;
}
function erBuild() {
  var all = ERAS.map(eraStats), avg = EV.length / (Y1 - Y0 + 1), mxPer = Math.max.apply(null, all.map(function (s) { return s.per; }));
  var cols = [['a', t('erCEra')], ['y', t('erCYears')], ['n', t('erCEv')], ['p', t('erCPer')], ['d', t('erCDoc')], ['t', t('erCTopic')], ['k', t('erCKeys')], ['c', t('erCPpl')]];
  var val = { a: function (s) { return s.er.a; }, y: function (s) { return s.yrs; }, n: function (s) { return s.n; }, p: function (s) { return s.per; }, d: function (s) { return s.doc; }, t: function (s) { return s.domShare; }, k: function (s) { return s.keys.length; }, c: function (s) { return s.ppl.length; } };
  var rows = all.slice().sort(function (x, y) { return (val[ER.sort](x) - val[ER.sort](y)) * ER.dir; });
  $('#erTable').innerHTML = '<table class="ert stack"><thead><tr>' + cols.map(function (c) { return '<th scope="col"' + (ER.sort === c[0] ? ' aria-sort="' + (ER.dir > 0 ? 'ascending' : 'descending') + '"' : '') + '><button type="button" data-ersort="' + c[0] + '">' + esc(c[1]) + (ER.sort === c[0] ? '<span aria-hidden="true">' + (ER.dir > 0 ? ' ↑' : ' ↓') + '</span>' : '') + '</button></th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (s) {
    return '<tr class="' + (s.er.id === ER.a ? 'on' : '') + '"><th scope="row"><button type="button" class="linkbtn" data-erpick="' + s.er.id + '">' + esc(s.er[lang]) + '</button><span class="num">' + s.er.a + '–' + s.er.b + '</span></th>' +
      '<td data-l="' + esc(cols[1][1]) + '" class="num">' + s.yrs + '</td><td data-l="' + esc(cols[2][1]) + '" class="num">' + s.n + '</td>' +
      '<td data-l="' + esc(cols[3][1]) + '"><span class="erbar"><i style="width:' + (100 * s.per / mxPer).toFixed(1) + '%"></i></span><span class="num">' + dec1(s.per) + '</span></td>' +
      '<td data-l="' + esc(cols[4][1]) + '" class="num">' + Math.round(s.doc * 100) + '%</td>' +
      '<td data-l="' + esc(cols[5][1]) + '" class="ertp">' + (s.dom ? '<i class="tdot" style="--c:' + gcol(s.dom) + '"></i> ' + esc(gname(s.dom)) + ' <span class="num">' + Math.round(s.domShare * 100) + '%</span>' : '—') + '</td>' +
      '<td data-l="' + esc(cols[6][1]) + '" class="num">' + s.keys.length + '</td><td data-l="' + esc(cols[7][1]) + '" class="num">' + s.ppl.length + '</td></tr>';
  }).join('') + '</tbody></table>';
  var strip = function (cur, attr, none) { return (none ? '<button type="button" class="erabtn' + (!cur ? ' on' : '') + '" ' + attr + '="" aria-pressed="' + !cur + '"><span class="num">—</span><b>' + esc(t('erNone')) + '</b></button>' : '') + ERAS.map(function (er) { return '<button type="button" class="erabtn' + (cur === er.id ? ' on' : '') + '" ' + attr + '="' + er.id + '" aria-pressed="' + (cur === er.id) + '"><span class="num">' + er.a + '–' + er.b + '</span><b>' + esc(er[lang]) + '</b></button>'; }).join(''); };
  $('#erStripA').innerHTML = strip(ER.a, 'data-erpick', false); $('#erStripB').innerHTML = strip(ER.b, 'data-ercmp', true);
  var sa = all.filter(function (s) { return s.er.id === ER.a; })[0] || all[0], sb = ER.b && ER.b !== ER.a ? all.filter(function (s) { return s.er.id === ER.b; })[0] : null;
  $('#erA').innerHTML = eraPanel(sa, sb, avg); $('#erB').innerHTML = sb ? eraPanel(sb, sa, avg) : ''; $('#erB').hidden = !sb;
  $('.ergrid').classList.toggle('one', !sb);
}
function eraPanel(s, o, avg) {
  var er = s.er, g = s.g, h = [], F = t('fmt'), pc = function (v) { return Math.round(v * 100) + '%'; };
  h.push('<span class="num">' + er.a + '–' + er.b + '</span><h3>' + esc(er[lang]) + '</h3><p class="erdes">' + esc(lang === 'es' ? er.des : er.den) + '</p>');
  h.push('<ul class="ernums"><li><b class="num">' + s.n + '</b><span>' + esc(t('one')(s.n, 'ev')) + '</span></li><li><b class="num">' + dec1(s.per) + '</b><span>' + esc(t('erPerL')) + '</span></li><li><b class="num">' + pc(s.doc) + '</b><span>' + esc(t('erDocL')) + '</span></li><li><b class="num">' + s.ppl.length + '</b><span>' + esc(t('one')(s.ppl.length, 'ch')) + '</span></li></ul>');
  var rd = [];
  if (s.dom) rd.push(t('erDom')(gname(s.dom), pc(s.domShare)));
  rd.push(t('erDense')(dec1(s.per), dec1(avg), s.per >= avg));
  if (s.top) rd.push(t('erPeak')(s.top, s.yc[s.top]));
  rd.push(s.cert.version + s.cert.rumor ? t('erCert')(s.cert.version, s.cert.rumor) : t('erAllDoc'));
  if (g) { rd.push(t('erGroup')(fmt(g.n), fmt(g.v), g.days[0] ? dateLbl(g.days[0][0]) : '')); rd.push(t('erShare')(pc(g.f[3] / Math.max(1, g.n)), o && o.g ? pc(o.g.f[3] / Math.max(1, o.g.n)) : '')); }
  else rd.push(t('tmBefore'));
  h.push('<h4>' + esc(t('erRead')) + '</h4><ul class="erread">' + rd.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>');
  if (s.gs.length) h.push('<h4>' + esc(t('erTopics')) + '</h4><div class="tmmix"><div class="tbar" role="img" aria-label="' + esc(s.gs.map(function (x) { return gname(x) + ' ' + s.c[x]; }).join(', ')) + '">' + s.gs.map(function (x) { return '<i style="flex:' + s.c[x] + ';--c:' + gcol(x) + '"></i>'; }).join('') + '</div><div class="tmchips">' + s.gs.map(function (x) { return '<button type="button" class="tchip" data-ertopic="' + x + '" data-erfrom="' + er.id + '"><i class="tdot" style="--c:' + gcol(x) + '"></i>' + esc(gname(x)) + ' <span class="num">' + s.c[x] + '</span></button>'; }).join('') + '</div></div>');
  var mxY = 1; for (var y = er.a; y <= er.b; y++) mxY = Math.max(mxY, s.yc[y] || 0);
  var yb = ''; for (y = er.a; y <= er.b; y++) { var n = s.yc[y] || 0; yb += '<button type="button" data-year="' + y + '" aria-label="' + y + ': ' + n + ' ' + esc(t('one')(n, 'ev')) + '" title="' + y + ': ' + n + '"><i style="height:' + (n ? Math.max(8, 100 * n / mxY) : 0) + '%"></i></button>'; }
  h.push('<h4>' + esc(t('erYears')) + '</h4><div class="eryrs" style="--n:' + s.yrs + '">' + yb + '</div><div class="tmdax"><span>' + er.a + '</span><span>' + er.b + '</span></div>');
  if (s.keys.length) h.push('<h4>' + esc(t('tmEraKeys')) + '</h4>' + s.keys.map(function (e) { return tmRow(e, evDate(e), '', '<i class="kmark"></i>'); }).join(''));
  if (s.ppl.length) h.push('<h4>' + esc(t('erPpl')) + '</h4><div class="tmchips">' + s.ppl.map(function (c) { return '<button type="button" class="tchip" data-open="' + c.id + '"><i class="pm"></i>' + esc(c.name) + '</button>'; }).join('') + '</div>');
  if (g) {
    h.push('<h4>' + esc(t('erFmtH')) + '</h4><p class="hint">' + esc(t('erFmtSub')(fmt(g.n), g.months)) + '</p><div class="erbars">' + [3, 0, 1, 2].map(function (i) {
      var v = g.f[i] / Math.max(1, g.n), ov = o && o.g ? o.g.f[i] / Math.max(1, o.g.n) : -1;
      return '<div class="erb"><span>' + esc(F[i]) + '</span><span class="erbar"><i style="width:' + (100 * v).toFixed(1) + '%"></i>' + (ov >= 0 ? '<s style="left:' + Math.min(99.5, 100 * ov).toFixed(1) + '%"></s>' : '') + '</span><span class="num">' + pc(v) + '</span></div>';
    }).join('') + '</div>');
    var tn = eraTone(er), to = o ? eraTone(o.er) : null;
    if (tn) h.push('<h4>' + esc(t('erToneH')(fmt(tn.row[0]))) + '</h4><div class="erbars">' + CMK.map(function (k) {
      var v = cmShare(tn.row, k), ov = to ? cmShare(to.row, k) : -1;
      return '<div class="erb"><span>' + esc(t('cmk')[k]) + '</span><span class="erbar"><i style="width:' + Math.min(100, 200 * v).toFixed(1) + '%"></i>' + (ov >= 0 ? '<s style="left:' + Math.min(99.5, 200 * ov).toFixed(1) + '%"></s>' : '') + '</span><span class="num">' + pc(v) + '</span></div>';
    }).join('') + '</div><p class="hint">' + esc(t('tmCmNote')(Math.round(tn.hour * 100), Math.round(tn.words))) + (o && o.g ? ' ' + esc(t('erMark')(o.er[lang])) : '') + '</p>');
    if (g.words && g.words.length) h.push('<h4>' + esc(t('erWordsH')) + '</h4><p class="hint">' + esc(t('erWordsSub')) + '</p><div class="tmchips">' + g.words.slice(0, 12).map(function (w) { return '<button type="button" class="tchip" data-exq="' + esc(w[0]) + '">' + esc(w[0]) + '</button>'; }).join('') + '</div>');
    var mxH = Math.max.apply(null, g.hours.concat([1])), pkH = g.hours.indexOf(mxH);
    h.push('<h4>' + esc(t('erClockH')(pkH)) + '</h4><div class="dhr" role="img" aria-label="' + esc(t('erClockH')(pkH)) + '">' + g.hours.map(function (v, i) { return '<span title="' + i + ' h: ' + fmt(v) + '"><i style="height:' + Math.max(4, 100 * v / mxH).toFixed(0) + '%"' + (i === pkH ? ' class="pk"' : '') + '></i></span>'; }).join('') + '</div><div class="tmdax"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>23 h</span></div>');
    if (g.days.length) h.push('<h4>' + esc(t('erDaysH')) + '</h4>' + g.days.map(function (d) { return '<button type="button" class="tmrow" data-day="' + d[0] + '"><span class="num">' + esc(dateLbl(d[0])) + '</span><span class="tmw"><span><b>' + esc(PEAK[d[0]] ? PEAK[d[0]][lang === 'es' ? 0 : 1] : t('dayHead').posts) + '</b><em>' + esc(t('tmInter')(fmt(d[1]))) + '</em></span></span></button>'; }).join(''));
    var tops = (g.top || []).map(function (id) { return own(BY, id) ? BY[id] : null; }).filter(Boolean);
    if (tops.length) h.push('<h4>' + esc(t('erTopH')) + '</h4>' + tops.map(function (p) { return tmRow(p, dateLbl(p.dt), t('tmReact')(fmt(p.lk || 0), fmt(p.cm || 0)), '<i class="tdot" style="--c:' + gcol(p.g) + '"></i>'); }).join(''));
  }
  return h.join('');
}
$('#eras').addEventListener('click', function (e) {
  var b = e.target.closest('[data-ersort],[data-erpick],[data-ercmp],[data-ertopic]'); if (!b) return;
  if (b.hasAttribute('data-ersort')) { var c = b.getAttribute('data-ersort'); if (ER.sort === c) ER.dir = -ER.dir; else { ER.sort = c; ER.dir = c === 'a' ? 1 : -1; } erBuild(); }
  else if (b.hasAttribute('data-erpick')) { ER.a = b.getAttribute('data-erpick'); if (ER.b === ER.a) ER.b = ''; erBuild(); viewHash(); $('#erA').scrollIntoView({ behavior: RM.matches ? 'auto' : 'smooth', block: 'nearest' }); }
  else if (b.hasAttribute('data-ercmp')) { var v = b.getAttribute('data-ercmp'); ER.b = v === ER.a ? '' : v; erBuild(); }
  else if (b.hasAttribute('data-ertopic')) { var er = ERAS.filter(function (x) { return x.id === b.getAttribute('data-erfrom'); })[0]; TM.f = b.getAttribute('data-ertopic'); TM.key = false; setView('viaje', true); tmFilters(); drawDial(); var y0 = er.a; for (var y = er.a; y <= er.b; y++) if (tmHasY(y)) { y0 = y; break; } tmSet(y0); goViaje(); }
});

/* lifelines: every person as a bar across the years they appear */
function lifeDraw() {
  var el = $('#life'); if (!el) return;
  var rows = CHY.filter(function (o) { return pFilter === 'all' || o.c.g === pFilter; }).map(function (o) { var ys = Object.keys(o.y).map(Number).sort(function (a, b) { return a - b; }); return { c: o.c, a: ys[0] || Y0, b: ys[ys.length - 1] || Y0, ys: ys }; }).sort(function (p, q) { return p.a - q.a || p.b - q.b; });
  var pos = function (y) { return (100 * (y - Y0) / (Y1 - Y0 + 1)).toFixed(2); }, ax = '';
  for (var d = 1940; d <= 2020; d += 10) ax += '<span style="left:' + pos(d) + '%">' + d + '</span>';
  el.innerHTML = '<div class="lifeax" aria-hidden="true"><span></span><div>' + ax + '</div></div>' + rows.map(function (r) {
    var items = r.c.items.map(function (id) { return BY[id]; }).filter(function (x) { return x && x.y; });
    return '<button type="button" class="lifer" data-open="' + r.c.id + '" aria-label="' + esc(r.c.name + ', ' + r.c.yrs) + '"><span class="lifen">' + esc(r.c.name) + '</span><span class="lifet"><i class="lifeb" style="left:' + pos(r.a) + '%;width:' + Math.max(1.2, 100 * (r.b - r.a + 1) / (Y1 - Y0 + 1)).toFixed(2) + '%"></i>' +
      items.map(function (x) { return '<i class="lifed" style="left:' + pos(x.y + 0.5) + '%"></i>'; }).join('') + '</span></button>';
  }).join('') + '<div class="lifeneedle" id="lifeNeedle" aria-hidden="true"><span class="num"></span></div>';
  lifeNeedle();
}
function lifeNeedle() {
  var n = $('#lifeNeedle'), tr = $('#life .lifet'); if (!n || !tr || VIEW !== 'personas') return;
  var host = $('#life').getBoundingClientRect(), r = tr.getBoundingClientRect(); if (!r.width) return;
  var x = r.width * (TM.y - Y0 + 0.5) / (Y1 - Y0 + 1), flip = x > r.width - 40;
  n.style.left = (r.left - host.left + x).toFixed(1) + 'px'; n.firstChild.textContent = TM.y; n.classList.toggle('flip', flip);
  var lo = flip ? x - 40 : x - 34, hi = flip ? x + 2 : x + 36;
  each('#life .lifeax div span', function (sp) { var sx = r.width * parseFloat(sp.style.left) / 100; sp.style.visibility = sx > lo && sx < hi ? 'hidden' : ''; });
}
