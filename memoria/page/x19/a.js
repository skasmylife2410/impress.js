/* ---------- v12 · views, the command bar, tours and the year game ---------- */
var X = D.x || {}, VIEWS = ['viaje', 'calendario', 'explorar', 'eras', 'personas', 'aportes'], VIEW = 'viaje';
var fnorm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
var pfmt = function (p) { return p.sh ? 3 : p.k === 'foto' ? 1 : p.k === 'video' ? 2 : 0; };
var each = function (sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); };
var dec1 = function (v) { return v.toFixed(1).replace('.', lang === 'es' ? ',' : '.'); };

/* one view at a time */
function setView(v, keep, nohash) {
  if (VIEWS.indexOf(v) < 0 || (v === 'aportes' && !CAP.db)) v = 'viaje';
  VIEW = v;
  VIEWS.forEach(function (k) { var el = document.getElementById(k); if (el) el.classList.toggle('off', k !== v); });
  each('#nav a[data-view]', function (a) { var on = a.getAttribute('data-view') === v; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  navKeep();
  if (v !== 'viaje') stopPlay();
  if (v === 'viaje') drawDial(); else if (v === 'calendario') calBuild(); else if (v === 'explorar') exBuild(); else if (v === 'eras') erBuild(); else if (v === 'personas') lifeDraw();
  if (!keep) window.scrollTo(0, 0);
  if (!nohash) viewHash();
}
function viewHash() {
  if (!panel.hidden) return;
  var h = VIEW === 'viaje' ? (TM.m ? 'm' + TM.m : 'y' + TM.y) : VIEW === 'calendario' ? 'calendario-' + CAL.y : VIEW === 'eras' ? 'eras-' + ER.a : VIEW;
  try { history.replaceState(null, '', '#' + h); } catch (e) {}
}
function goViaje() { if (VIEW !== 'viaje') setView('viaje', true); $('#viaje').scrollIntoView({ behavior: RM.matches ? 'auto' : 'smooth' }); }
function routeHash(h) {
  var m;
  if ((m = /^m(\d{4})-(\d{2})$/.exec(h)) && GMY[m[1] + '-' + m[2]]) { setView('viaje', true, true); tmSet(+m[1], m[1] + '-' + m[2]); }
  else if ((m = /^y(\d{4})$/.exec(h)) && +m[1] >= Y0 && +m[1] <= Y1) { setView('viaje', true, true); tmSet(+m[1]); }
  else if ((m = /^d(\d{4}-\d{2}-\d{2})$/.exec(h)) && validDay(m[1])) openDay(m[1]);
  else if ((m = /^calendario(?:-(\d{4}))?$/.exec(h))) { if (m[1] && +m[1] >= Y0 && +m[1] <= Y1) CAL.y = +m[1]; setView('calendario'); }
  else if ((m = /^eras(?:-(e\d))?$/.exec(h))) { if (m[1] && ERAS.some(function (er) { return er.id === m[1]; })) ER.a = m[1]; setView('eras'); }
  else if (VIEWS.indexOf(h) >= 0) setView(h);
  else if (own(BY, h)) openItem(h);
}
$('#nav').addEventListener('click', function (e) { var a = e.target.closest('a[data-view]'); if (!a) return; e.preventDefault(); setView(a.getAttribute('data-view')); });
window.addEventListener('hashchange', function () { routeHash((location.hash || '').slice(1)); });

/* the month files, raw: the explorer scans them without building a post for every row */
var RAWM = Object.create(null), RAWP = Object.create(null);
function loadRows(ym) {
  if (RAWM[ym]) return Promise.resolve(RAWM[ym]);
  if (RAWP[ym]) return RAWP[ym];
  if (!monthIn(ym) || !window.fetch) { RAWM[ym] = { rows: [] }; return Promise.resolve(RAWM[ym]); }
  return (RAWP[ym] = fetch('grupo/' + ym + '.json', { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (rows) { RAWM[ym] = { rows: (Array.isArray(rows) ? rows : []).slice(0, 1500) }; return RAWM[ym]; })
    .catch(function () { delete RAWP[ym]; return { rows: [], err: true }; }));
}

/* the command bar: a date, a year, an era, a word */
function parseWhen(raw) {
  var s = fnorm(raw).replace(/\b(de|del|el)\b|,/g, ' ').replace(/\s+/g, ' ').trim(), m;
  var names = [S.es.months, S.en.months, MON.es, MON.en];
  var mon = function (w) { w = w.replace(/\.$/, ''); for (var a = 0; a < names.length; a++) for (var i = 0; i < 12; i++) { var n = fnorm(names[a][i]); if (n === w || (a < 2 && w.length >= 3 && n.indexOf(w) === 0)) return i + 1; } return 0; };
  var mk = function (y, mo, d) {
    if (y < Y0 || y > Y1) return null; var o = { y: y };
    if (mo) { if (mo < 1 || mo > 12) return null; o.m = y + '-' + (mo < 10 ? '0' : '') + mo; }
    if (d) { var ds = o.m + '-' + (d < 10 ? '0' : '') + d; if (!validDay(ds)) return null; o.d = ds; }
    return o;
  };
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) return mk(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(s))) return mk(+m[3], +m[2], +m[1]);
  if ((m = /^(\d{4})-(\d{1,2})$/.exec(s))) return mk(+m[1], +m[2]);
  if ((m = /^(\d{4})$/.exec(s))) return mk(+m[1]);
  if ((m = /^(\d{1,2}) ([a-z]+\.?) (\d{4})$/.exec(s)) && mon(m[2])) return mk(+m[3], mon(m[2]), +m[1]);
  if ((m = /^([a-z]+\.?) (\d{1,2}) (\d{4})$/.exec(s)) && mon(m[1])) return mk(+m[3], mon(m[1]), +m[2]);
  if ((m = /^([a-z]+\.?) (\d{4})$/.exec(s)) && mon(m[1])) return mk(+m[2], mon(m[1]));
  return null;
}
function cmdHtml(raw) {
  var qv = String(raw || '').trim(), w = parseWhen(qv), nq = fnorm(qv), a = [];
  var act = function (attrs, label, sub) { a.push('<button type="button" class="cmd" ' + attrs + '><b>' + esc(label) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</button>'); };
  if (w && w.d) act('data-day="' + w.d + '"', t('cmdDay')(dateLbl(w.d)), DAYV[w.d] ? t('tmInter')(fmt(DAYV[w.d])) : '');
  if (w && w.m) act('data-year="' + w.y + '" data-ym="' + w.m + '" data-scroll', t('cmdMonth')(t('mname')(+w.m.slice(5) - 1, w.y)), GMY[w.m] ? t('tmInter')(fmt(GMY[w.m][2] + GMY[w.m][3])) : '');
  if (w) { var ne = (EVY[w.y] || []).length; act('data-year="' + w.y + '" data-scroll', t('cmdYear')(w.y), ne + ' ' + t('one')(ne, 'ev')); act('data-cal="' + w.y + '"', t('cmdCal')(w.y), ''); }
  if (!w && nq.length >= 3) ERAS.forEach(function (er) { if (fnorm(er.es + ' ' + er.en).indexOf(nq) >= 0) act('data-eraopen="' + er.id + '"', t('cmdEra')(er[lang]), er.a + '–' + er.b); });
  if (!w && qv.length >= 2) act('data-exq="' + esc(qv) + '"', t('cmdEx')(qv), t('cmdExSub')(fmt(D.gtotal || 0)));
  if (!qv) {
    act('data-lucky', t('cmdLucky'), t('cmdLuckySub')); act('data-today', t('cmdToday'), t('cmdTodaySub'));
    act('data-quiz', t('cmdQuiz'), t('cmdQuizSub'));
    TOURS.slice(0, 3).forEach(function (tr) { act('data-tour="' + tr.id + '"', t('cmdTour')(tr.name()), t('tourStops')(tr.stops.length)); });
  }
  return a.length ? '<div class="mono muted">' + esc(t('cmdH')) + '</div><div class="cmds">' + a.join('') + '</div>' : '';
}
function lucky() {
  var r = Math.random(), top;
  if (r < 0.5 && DAYLIST.length) { top = DAYLIST.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, 400); openDay(top[Math.floor(Math.random() * top.length)].d); }
  else if (r < 0.75) { top = EV.filter(function (e) { return !e.o; }); openItem(top[Math.floor(Math.random() * top.length)].id); }
  else { top = GA.filter(function (p) { return p.tx && p.tx.length > 60; }); if (top.length) openItem(top[Math.floor(Math.random() * top.length)].id); else lucky(); }
}
function today() { var d = new Date(), md = '-' + String(d.getMonth() + 101).slice(1) + '-' + String(d.getDate() + 100).slice(1), y = CAL.y >= GY0 && CAL.y <= GY1 ? CAL.y : 2019; return validDay(y + md) ? y + md : y + '-02-28'; }
document.addEventListener('click', function (e) {
  if (!e.target.closest) return;
  var b = e.target.closest('[data-cal],[data-eraopen],[data-exq],[data-lucky],[data-today],[data-quiz],[data-tour],[data-tourstep],[data-tourend],[data-quizgo]');
  var inCmd = !!e.target.closest('#cmdActs');
  if (b) {
    if (!panel.hidden && !b.hasAttribute('data-tourstep')) closePanel();
    if (b.hasAttribute('data-cal')) { CAL.y = +b.getAttribute('data-cal'); CAL.sel = ''; setView('calendario'); }
    else if (b.hasAttribute('data-eraopen')) { ER.a = b.getAttribute('data-eraopen'); if (ER.b === ER.a) ER.b = ''; setView('eras'); }
    else if (b.hasAttribute('data-exq')) exSearch(b.getAttribute('data-exq'));
    else if (b.hasAttribute('data-lucky')) lucky();
    else if (b.hasAttribute('data-today')) { var ds = today(); CAL.y = +ds.slice(0, 4); CAL.sel = ds; setView('calendario'); calFocus(ds); }
    else if (b.hasAttribute('data-quiz')) quizStart();
    else if (b.hasAttribute('data-tour')) tourStart(b.getAttribute('data-tour'));
    else if (b.hasAttribute('data-tourstep')) tourStep(+b.getAttribute('data-tourstep'));
    else if (b.hasAttribute('data-tourend')) tourEnd();
    else if (b.hasAttribute('data-quizgo')) quizGo(b.getAttribute('data-quizgo'));
  }
  if (inCmd) closeSearch(true);
});

/* tours: an era or a topic, stop by stop */
var TOURS = [], TOUR = null;
function buildTours() {
  TOURS = [];
  var uniq = function (arr) { return arr.filter(function (e, i) { return e && arr.indexOf(e) === i; }); };
  ERAS.forEach(function (er) {
    var evs = EV.filter(function (e) { return !e.o && e.y >= er.a && e.y <= er.b; }); if (evs.length < 3) return;
    var keys = evs.filter(function (e) { return KEYS[e.id]; }), rest = evs.filter(function (e) { return !KEYS[e.id]; }).sort(function (a, b) { return (LINK[b.id] || []).length - (LINK[a.id] || []).length; });
    TOURS.push({ id: 'era-' + er.id, name: function () { return er[lang]; }, sub: er.a + '–' + er.b, stops: uniq(keys.concat([evs[0], evs[evs.length - 1]], rest)).slice(0, 9).sort(byDt) });
  });
  ['paro', 'conf', 'den', 'fin'].forEach(function (g) {
    var evs = EV.filter(function (e) { return !e.o && e.g === g; }).sort(byDt);
    if (evs.length >= 4) TOURS.push({ id: 'tema-' + g, g: g, name: function () { return gname(g); }, sub: evs[0].y + '–' + evs[evs.length - 1].y, stops: evs.slice(0, 14) });
  });
  $('#tourRow').innerHTML = TOURS.map(function (tr) {
    return '<button type="button" class="tourcard" data-tour="' + tr.id + '"><span class="num">' + esc(tr.sub) + '</span><b>' + (tr.g ? '<i class="tdot" style="--c:' + gcol(tr.g) + '"></i>' : '') + esc(tr.name()) + '</b><span>' + esc(t('tourStops')(tr.stops.length)) + '</span></button>';
  }).join('') + '<button type="button" class="tourcard game" data-quiz><span class="num">' + esc(t('quizTag')) + '</span><b>' + esc(t('cmdQuiz')) + '</b><span>' + esc(t('cmdQuizSub')) + '</span></button>';
}
function tourStart(id) {
  var tr = TOURS.filter(function (x) { return x.id === id; })[0]; if (!tr) return;
  quizEnd(true); TOUR = { t: tr, i: 0 }; TM.f = null; TM.key = false;
  if (VIEW !== 'viaje') setView('viaje', true);
  $('#viaje').classList.add('touron'); tmFilters(); drawDial(); tourShow(true);
}
function tourShow(scroll) {
  if (!TOUR) return;
  var tr = TOUR.t, e = tr.stops[TOUR.i], last = TOUR.i === tr.stops.length - 1, bar = $('#tourBar');
  var ym = inGroup(e.y) && /^[dm]$/.test(evPrec(e)) && GMY[e.dt.slice(0, 7)] ? e.dt.slice(0, 7) : '';
  stopPlay(); tmSet(e.y, ym);
  bar.innerHTML = '<div class="tbhead"><span class="mono muted">' + esc(t('tourOf')(tr.name(), TOUR.i + 1, tr.stops.length)) + '</span><button type="button" class="linkbtn" data-tourend>' + esc(t('tourExit')) + '</button></div>' +
    '<div class="tbprog" aria-hidden="true">' + tr.stops.map(function (s, i) { return '<i class="' + (i <= TOUR.i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
    '<span class="num">' + esc(evDate(e)) + '</span><h3>' + evMark(e) + ' ' + esc(evTitle(e)) + '</h3><p>' + esc(evStory(e)) + '</p>' +
    '<div class="btnrow"><button type="button" class="pill icon" data-tourstep="-1" aria-label="' + esc(t('tourPrev')) + '"' + (TOUR.i ? '' : ' disabled') + '><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>' +
    (last ? '<button type="button" class="btn" data-tourend>' + esc(t('tourDone')) + '</button>' : '<button type="button" class="btn" data-tourstep="1">' + esc(t('tourNext')) + '</button>') +
    '<button type="button" class="btn ghost" data-open="' + e.id + '">' + esc(t('tourOpen')) + '</button></div>';
  bar.hidden = false;
  each('#tmLeft .tmrow', function (r) { r.classList.toggle('on', r.getAttribute('data-open') === e.id); });
  if (scroll) window.scrollTo(0, 0);
}
function tourStep(d) { if (!TOUR) return; var n = TOUR.i + d; if (n < 0 || n >= TOUR.t.stops.length) return; TOUR.i = n; tourShow(false); }
function tourEnd() { if (TOUR) drawDial(); TOUR = null; $('#viaje').classList.remove('touron'); $('#tourBar').hidden = true; each('#tmLeft .tmrow.on', function (r) { r.classList.remove('on'); }); }

/* the year game: drag the needle to the year you think it happened */
var QZ = null;
function quizStart() {
  var pool = EV.filter(function (e) { return !e.o && /^(acad|gob|fin|vida)$/.test(e.g); }), qs = [];
  while (qs.length < 5 && pool.length) qs.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  tourEnd(); QZ = { qs: qs, i: 0, score: 0, st: 'ask', log: [] }; TM.f = null; TM.key = false;
  if (VIEW !== 'viaje') setView('viaje', true);
  tmFilters(); drawDial(); $('#viaje').classList.add('quizon'); stopPlay(); tmSet(1983); quizShow();
  window.scrollTo(0, 0);
}
function quizShow() {
  if (!QZ) return;
  var el = $('#quiz'), e = QZ.qs[QZ.i], h;
  if (QZ.st === 'end') {
    var max = QZ.qs.length * 100;
    h = '<span class="mono muted">' + esc(t('quizTag')) + '</span><p class="qzbig dot">' + QZ.score + ' / ' + max + '</p><h3>' + esc(t('quizEnd')(QZ.score, max)) + '</h3>' +
      '<div class="qzlog">' + QZ.log.map(function (l) { return '<button type="button" class="tmrow" data-open="' + l.e.id + '"><span class="num">' + l.e.y + '</span><span class="tmw">' + evMark(l.e) + '<span><b>' + esc(evTitle(l.e)) + '</b><em>' + esc(t('quizLog')(l.g, l.p)) + '</em></span></span></button>'; }).join('') + '</div>' +
      '<div class="btnrow"><button type="button" class="btn" data-quiz>' + esc(t('quizAgain')) + '</button><button type="button" class="btn ghost" data-quizgo="exit">' + esc(t('quizExit')) + '</button></div>';
  } else {
    h = '<div class="tbhead"><span class="mono muted">' + esc(t('quizRound')(QZ.i + 1, QZ.qs.length, QZ.score)) + '</span><button type="button" class="linkbtn" data-quizgo="exit">' + esc(t('quizExit')) + '</button></div>' +
      '<h3>' + esc(t('quizAsk')) + '</h3><p class="qztitle">' + esc(evTitle(e)) + '</p><span class="cnts"><span><i class="tdot" style="--c:' + gcol(e.g) + ';vertical-align:-1px;margin-right:6px"></i>' + esc(gname(e.g)) + '</span></span>';
    if (QZ.st === 'ask') h += '<p class="hint">' + esc(t('quizHow')) + '</p><div class="btnrow"><button type="button" class="btn" data-quizgo="check">' + esc(t('quizCheck')) + ' <span class="num" id="qzYear">' + TM.y + '</span></button></div>';
    else { var l = QZ.log[QZ.log.length - 1]; h += '<p class="qzres"><b class="num">' + e.y + '</b> ' + esc(t('quizRes')(l.g, Math.abs(l.g - e.y), l.p)) + '</p><p class="hint">' + esc(evStory(e)) + '</p><div class="btnrow"><button type="button" class="btn" data-quizgo="next">' + esc(QZ.i === QZ.qs.length - 1 ? t('quizSee') : t('tourNext')) + '</button><button type="button" class="btn ghost" data-open="' + e.id + '">' + esc(t('tourOpen')) + '</button></div>'; }
  }
  el.innerHTML = h; el.hidden = false;
}
function quizGo(a) {
  if (!QZ) return;
  if (a === 'exit') return quizEnd();
  if (a === 'check' && QZ.st === 'ask') { var e = QZ.qs[QZ.i], g = TM.y, p = Math.max(0, 100 - Math.abs(g - e.y) * 5); QZ.score += p; QZ.log.push({ e: e, g: g, p: p }); QZ.st = 'res'; tmSet(e.y); quizShow(); }
  else if (a === 'next' && QZ.st === 'res') { if (QZ.i === QZ.qs.length - 1) QZ.st = 'end'; else { QZ.i++; QZ.st = 'ask'; } quizShow(); }
}
function quizEnd(quiet) { if (!QZ) return; QZ = null; $('#quiz').hidden = true; $('#viaje').classList.remove('quizon'); if (!quiet) { drawDial(); tmRender(); } }
function xAfterYear() { var q = $('#qzYear'); if (q && QZ && QZ.st === 'ask') q.textContent = TM.y; lifeNeedle(); }

document.addEventListener('keydown', function (e) {
  var el = document.activeElement, tag = el && el.tagName || '';
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (sheet.hidden) openSearch(); return; }
  if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  var d = e.key === 'ArrowRight' ? 1 : -1;
  if (!panel.hidden && CURDAY) { var n = dstr(dnum(CURDAY) + d); if (validDay(n)) { e.preventDefault(); openDay(n); } }
  else if (panel.hidden && sbox.hidden && sheet.hidden && TOUR && VIEW === 'viaje' && el !== dial) { e.preventDefault(); tourStep(d); }
});

/* small pieces the journey view borrows */
TM.fmt = -1;
function sigLine(label, ws) { if (!ws || !ws.length) return ''; return '<p class="tmsig">' + esc(label) + ' ' + ws.slice(0, 6).map(function (w) { var s = Array.isArray(w) ? w[0] : w; return '<button type="button" class="linkbtn" data-exq="' + esc(s) + '">' + esc(s) + '</button>'; }).join(', ') + '</p>'; }
function fmtLead(p) { var k = pfmt(p); return k ? t('fmt')[k] + ' · ' : ''; }
function tmFmtChips(ym) {
  var c = X.fmtM && X.fmtM[ym]; if (!c) return '';
  var F = t('fmt'), n = c[0] + c[1] + c[2] + c[3];
  return '<div class="tmchips" id="tmFmt"><button type="button" class="tchip" data-tmf="-1" aria-pressed="' + (TM.fmt < 0) + '">' + esc(t('all')) + ' <span class="num">' + fmt(n) + '</span></button>' + c.map(function (v, i) { return v ? '<button type="button" class="tchip" data-tmf="' + i + '" aria-pressed="' + (TM.fmt === i) + '">' + esc(F[i]) + ' <span class="num">' + fmt(v) + '</span></button>' : ''; }).join('') + '</div>';
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-tmf],[data-pf]'); if (!b) return;
  if (b.hasAttribute('data-tmf')) { TM.fmt = +b.getAttribute('data-tmf'); TM.n = 10; each('#tmFmt [data-tmf]', function (c) { c.setAttribute('aria-pressed', +c.getAttribute('data-tmf') === TM.fmt); }); tmPosts(); }
  else lifeDraw();
});
function xRender() { buildTours(); if (TOUR) tourShow(false); if (QZ) quizShow(); if (VIEW === 'calendario') calBuild(); else if (VIEW === 'explorar') exBuild(); else if (VIEW === 'eras') erBuild(); else if (VIEW === 'personas') lifeDraw(); }
