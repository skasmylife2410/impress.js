/* ---------- v12 · the calendar: every day of a year, and what the day and post panels gained ---------- */
var CAL = { y: 2019, sel: '', evd: {} };
function calLevels(y) {
  var vs = [], k = y + '-';
  if (D.gday) for (var d in D.gday) if (d.indexOf(k) === 0 && D.gday[d][1]) vs.push(D.gday[d][1]);
  vs.sort(function (a, b) { return a - b; });
  var qt = function (p) { return vs.length ? vs[Math.min(vs.length - 1, Math.floor(p * vs.length))] : Infinity; };
  return [qt(0.5), qt(0.8), qt(0.95)];
}
function calLabel(ds) {
  var g = D.gday && D.gday[ds], ev = CAL.evd[ds];
  return dateLbl(ds) + ': ' + (g ? t('tmInter')(fmt(g[1])) : t('calNone')) + (PEAK[ds] ? ' · ' + PEAK[ds][lang === 'es' ? 0 : 1] : ev ? ' · ' + evTitle(ev[0]) : '');
}
function calBuild() {
  var y = CAL.y, lv = calLevels(y), evd = {}, loose = [], wd = t('wdays'), head = '', h = [], best = '', bv = -1;
  EV.forEach(function (e) { if (e.o || e.y !== y) return; if (evPrec(e) === 'd') { var k = e.dt.slice(0, 10); (evd[k] = evd[k] || []).push(e); } else loose.push(e); });
  CAL.evd = evd;
  $('#calSub').textContent = t('calSub')(y, inGroup(y));
  $('#calYear').textContent = y; $('#calPrev').disabled = y <= Y0; $('#calNext').disabled = y >= Y1;
  $('#calPrev').setAttribute('aria-label', t('calPrevL')); $('#calNext').setAttribute('aria-label', t('calNextL'));
  var mxE = 1; for (var yy = Y0; yy <= Y1; yy++) mxE = Math.max(mxE, (EVY[yy] || []).length);
  var strip = ''; for (yy = Y0; yy <= Y1; yy++) { var ne = (EVY[yy] || []).length; strip += '<button type="button" data-cal="' + yy + '" class="' + (yy === y ? 'on' : '') + (inGroup(yy) ? ' g' : '') + '" aria-label="' + yy + ': ' + ne + ' ' + esc(t('one')(ne, 'ev')) + '" title="' + yy + '"><i style="height:' + (ne ? Math.max(12, 100 * ne / mxE) : 4) + '%"></i></button>'; }
  $('#calStrip').innerHTML = strip; $('#calStrip').setAttribute('aria-label', t('calStripL'));
  for (var i = 1; i <= 7; i++) head += '<span>' + esc(wd[i % 7].charAt(0).toUpperCase()) + '</span>';
  for (var m = 0; m < 12; m++) {
    var ym = ymOf(y, m), nd = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), first = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, cells = '';
    for (var k2 = 0; k2 < first; k2++) cells += '<i></i>';
    for (var d = 1; d <= nd; d++) {
      var ds = ym + '-' + (d < 10 ? '0' : '') + d, g = D.gday && D.gday[ds], v = g ? g[1] : 0, l = !v ? 0 : v >= lv[2] ? 4 : v >= lv[1] ? 3 : v >= lv[0] ? 2 : 1, ev = evd[ds];
      if (v > bv) { bv = v; best = ds; }
      cells += '<button type="button" class="cd l' + l + (ev ? ' ev' : '') + '" data-cday="' + ds + '" tabindex="-1"' + (ev ? ' style="--c:' + gcol(ev[0].g) + '"' : '') + ' aria-label="' + esc(calLabel(ds)) + '">' + d + '</button>';
    }
    var gm = GMY[ym], mn = capf(t('months')[m]);
    h.push('<div class="cm"><div class="cmh">' + (gm ? '<button type="button" class="linkbtn" data-year="' + y + '" data-ym="' + ym + '">' + esc(mn) + '</button><span class="num">' + fmt(gm[2] + gm[3]) + '</span>' : '<b>' + esc(mn) + '</b>') + '</div><div class="cw" aria-hidden="true">' + head + '</div><div class="cg">' + cells + '</div></div>');
  }
  $('#calGrid').innerHTML = h.join('');
  $('#calLeg').innerHTML = '<span>' + esc(t('calLess')) + '</span><i class="cd l0"></i><i class="cd l1"></i><i class="cd l2"></i><i class="cd l3"></i><i class="cd l4"></i><span>' + esc(t('calMore')) + '</span><span class="calevl"><i class="cd l0 ev" style="--c:var(--t-paro)"></i>' + esc(t('calEv')) + '</span>';
  $('#calLoose').innerHTML = loose.length ? '<h3 class="apsub">' + esc(t('calLoose')(y)) + '</h3>' + loose.map(function (e) { return tmRow(e, evDate(e), gname(e.g), evMark(e), certMark(e.cert, 12)); }).join('') : '';
  if (!CAL.sel || CAL.sel.slice(0, 4) !== String(y)) CAL.sel = Object.keys(evd).sort()[0] && bv <= 0 ? Object.keys(evd).sort()[0] : (best || y + '-01-01');
  calMark(CAL.sel);
}
function calMark(ds) {
  CAL.sel = ds;
  each('#calGrid .cd', function (c) { var on = c.getAttribute('data-cday') === ds; c.classList.toggle('sel', on); c.tabIndex = on ? 0 : -1; });
  calSide(ds);
}
function calFocus(ds) { calMark(ds); var c = $('#calGrid .cd[data-cday="' + ds + '"]'); if (c) c.focus({ preventScroll: false }); }
function calSide(ds) {
  var el = $('#calSide'), g = D.gday && D.gday[ds], evs = CAL.evd[ds] || [], y = +ds.slice(0, 4), h = [];
  h.push('<span class="pdate dot">' + esc(dateLbl(ds)) + '</span><span class="cnts"><span>' + esc(capf(t('wdays')[new Date(dnum(ds) * 864e5).getUTCDay()])) + '</span><span>' + esc(eraOf(y)[lang]) + '</span></span>');
  if (PEAK[ds]) h.push('<h3>' + esc(PEAK[ds][lang === 'es' ? 0 : 1]) + '</h3>');
  if (evs.length) h.push(evs.map(function (e) { return tmRow(e, evDate(e), gname(e.g), evMark(e)); }).join(''));
  h.push('<p class="hint">' + esc(g ? t('calDay')(fmt(g[0]), fmt(g[1])) + (DAYRANK[ds] ? ' ' + t('dayRank')(DAYRANK[ds], DAYLIST.length) : '') : inGroup(y) ? t('calNone') + '.' : t('tmBefore')) + '</p>');
  h.push(dayYears(ds));
  h.push('<div class="btnrow"><button type="button" class="btn" data-day="' + ds + '">' + esc(t('calOpen')) + '</button></div>');
  el.innerHTML = h.join('');
}
$('#calGrid').addEventListener('click', function (e) { var c = e.target.closest('[data-cday]'); if (!c) return; var ds = c.getAttribute('data-cday'); calMark(ds); openDay(ds, c); });
$('#calGrid').addEventListener('pointerover', function (e) { var c = e.target.closest('[data-cday]'); if (c && e.pointerType === 'mouse') calSide(c.getAttribute('data-cday')); });
$('#calGrid').addEventListener('pointerleave', function () { if (CAL.sel) calSide(CAL.sel); });
$('#calGrid').addEventListener('focusin', function (e) { var c = e.target.closest('[data-cday]'); if (c) calMark(c.getAttribute('data-cday')); });
$('#calGrid').addEventListener('keydown', function (e) {
  var c = e.target.closest('[data-cday]'), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!c || !d) return;
  var n = dstr(dnum(c.getAttribute('data-cday')) + d); if (!validDay(n)) return;
  e.preventDefault(); e.stopPropagation();
  if (+n.slice(0, 4) !== CAL.y) { CAL.y = +n.slice(0, 4); CAL.sel = n; calBuild(); viewHash(); }
  calFocus(n);
});
$('#calPrev').addEventListener('click', function () { if (CAL.y > Y0) { CAL.y--; CAL.sel = ''; calBuild(); viewHash(); } });
$('#calNext').addEventListener('click', function () { if (CAL.y < Y1) { CAL.y++; CAL.sel = ''; calBuild(); viewHash(); } });
$('#calLucky').addEventListener('click', function () { var top = DAYLIST.filter(function (d) { return d.v > 0; }); if (!top.length) return; var ds = top[Math.floor(Math.random() * top.length)].d; CAL.y = +ds.slice(0, 4); CAL.sel = ds; calBuild(); viewHash(); calFocus(ds); });

/* the same calendar date across the years of the group */
function dayYears(ds) {
  var rows = [], mx = 1, cur = ds.slice(0, 4);
  for (var y = GY0; y <= GY1; y++) { var d2 = y + ds.slice(4); if (!validDay(d2)) continue; var v = DAYV[d2] || 0; if (v > mx) mx = v; rows.push({ d: d2, y: y, v: v }); }
  if (!rows.some(function (r) { return r.v > 0; })) return '';
  return '<div><div class="mono muted">' + esc(t('dayYears')((+ds.slice(8)) + ' ' + MON[lang][+ds.slice(5, 7) - 1])) + '</div><div class="dyr">' + rows.map(function (r) {
    var lab = PEAK[r.d] ? PEAK[r.d][lang === 'es' ? 0 : 1] : '';
    return '<button type="button" data-day="' + r.d + '"' + (String(r.y) === cur ? ' aria-current="date"' : '') + (r.v ? '' : ' disabled') + '><span class="num">' + r.y + '</span><span class="dyb"><i style="width:' + (r.v ? Math.max(2, 100 * r.v / mx) : 0).toFixed(1) + '%"></i></span><span class="num">' + (r.v ? fmt(r.v) : '—') + '</span>' + (lab ? '<em>' + esc(lab) + '</em>' : '') + '</button>';
  }).join('') + '</div></div>';
}
/* a day, hour by hour */
function dayHours(ps) {
  if (ps.length < 4) return '';
  var hs = new Array(24).fill(0), mx = 1; ps.forEach(function (p) { var hr = +String(p.dt).slice(11, 13); if (hr >= 0 && hr < 24) hs[hr]++; });
  hs.forEach(function (v) { if (v > mx) mx = v; });
  var pk = hs.indexOf(mx);
  return '<div><div class="mono muted">' + esc(t('dayHoursH')(pk)) + '</div><div class="dhr" role="img" aria-label="' + esc(t('dayHoursH')(pk)) + '">' + hs.map(function (v, i) { return '<span title="' + i + ' h: ' + v + '"><i style="height:' + (v ? Math.max(6, 100 * v / mx) : 0).toFixed(0) + '%"' + (i === pk ? ' class="pk"' : '') + '></i></span>'; }).join('') + '</div><div class="tmdax"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>23 h</span></div></div>';
}
/* the day's posts, by format, as many as you ask for */
var DAYF = null, DAYN = 30;
function dayList(ps, extra) {
  if (!ps.length && !extra.length) return '';
  var c = [0, 0, 0, 0], F = t('fmt'); ps.forEach(function (p) { c[pfmt(p)]++; });
  var list = DAYF == null ? ps : ps.filter(function (p) { return pfmt(p) === DAYF; });
  var chips = ps.length > 3 ? '<div class="tmchips"><button type="button" class="tchip" data-dayf="" aria-pressed="' + (DAYF == null) + '">' + esc(t('all')) + ' <span class="num">' + ps.length + '</span></button>' + c.map(function (n, i) { return n ? '<button type="button" class="tchip" data-dayf="' + i + '" aria-pressed="' + (DAYF === i) + '">' + esc(F[i]) + ' <span class="num">' + n + '</span></button>' : ''; }).join('') + '</div>' : '';
  return '<div><div class="mono muted">' + esc(t('dayPosts')(ps.length + extra.length)) + '</div>' + chips + relRows(list.slice(0, DAYN).concat(DAYF == null ? extra : [])) +
    (list.length > DAYN ? '<button type="button" class="btn ghost" data-daymore style="margin-top:12px">' + esc(t('dayMore')(list.length - DAYN)) + '</button>' : '') + '</div>';
}
function reDay() { if (!CURDAY || panel.hidden) return; var pb = $('#pbody'), st = pb.scrollTop; pb.innerHTML = dayHtml(CURDAY); pb.scrollTop = st; }
$('#pbody').addEventListener('click', function (e) {
  var b = e.target.closest('[data-dayf],[data-daymore],[data-hilomore]'); if (!b) return;
  if (b.hasAttribute('data-dayf')) { var v = b.getAttribute('data-dayf'); DAYF = v === '' ? null : +v; DAYN = 30; reDay(); }
  else if (b.hasAttribute('data-daymore')) { DAYN += 60; reDay(); }
  else if (HILO.x) { HILO.n += 40; hiloPaint(); }
});

/* a post: its format and photo, its place in the day, and what people replied */
var THR = Object.create(null), HILO = { x: null, th: null, n: 12 }, PCUR = null;
function postExtras(x) {
  if (x.src !== 'grupo' || !/^g\d{5,25}$/.test(x.id)) return '';
  var k = pfmt(x), pid = x.id.slice(1), h = [];
  h.push('<div class="pfmt"><span class="mono muted">' + esc(t('poFmt')) + '</span><span>' + esc(t('fmt')[k]) + '</span>' +
    (k === 1 && /^\d{5,25}$/.test(x.fb || '') ? '<a class="linkbtn" href="https://www.facebook.com/photo.php?fbid=' + x.fb + '&amp;set=gm.' + pid + '" target="_blank" rel="noopener noreferrer">' + esc(t('poPhoto')) + '</a>' : '') +
    (k === 2 && x.url ? '<a class="linkbtn" href="' + esc(safeHref(x.url)) + '" target="_blank" rel="noopener noreferrer">' + esc(t('poVideo')) + '</a>' : '') + '</div>');
  h.push('<div id="poNav"></div>');
  if (X.hilos && X.hilos[x.dt.slice(0, 7)] && x.cm > 0) h.push('<div id="hilo"><div class="mono muted">' + esc(t('hiloH')) + '</div><p class="hint" role="status">' + esc(t('hiloLoading')) + '</p></div>');
  return h.join('');
}
function thrFile(ym, pid) { var parts = +X.hilos[ym] || 1, mod = 0; if (parts > 1) for (var i = 0; i < pid.length; i++) mod = (mod * 10 + (pid.charCodeAt(i) - 48)) % parts; return 'hilos/' + ym + (parts > 1 ? '-' + mod : '') + '.json'; }
function postAfter(x) {
  HILO.x = null; PCUR = x;
  if (x.src !== 'grupo' || !x.dt) return;
  var ym = x.dt.slice(0, 7), ds = x.dt.slice(0, 10), pid = x.id.slice(1);
  loadMonth(ym).then(function () {
    var el = $('#poNav'); if (!el || panel.hidden || PCUR !== x) return;
    var list = dayPosts(ds).slice().sort(byDt), i = list.indexOf(x); if (i < 0 || list.length < 2) return;
    el.innerHTML = '<div class="mono muted">' + esc(t('poOf')(i + 1, list.length, dateLbl(ds))) + '</div><div class="btnrow"><button type="button" class="btn ghost"' + (i ? ' data-open="' + list[i - 1].id + '"' : ' disabled') + '>' + esc(t('poPrev')) + '</button><button type="button" class="btn ghost"' + (i < list.length - 1 ? ' data-open="' + list[i + 1].id + '"' : ' disabled') + '>' + esc(t('poNext')) + '</button><button type="button" class="btn ghost" data-day="' + ds + '">' + esc(t('poDay')) + '</button></div>';
  });
  if (!X.hilos || !X.hilos[ym] || !(x.cm > 0) || !window.fetch) return;
  var f = thrFile(ym, pid);
  if (!THR[f]) THR[f] = fetch(f, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { delete THR[f]; return null; });
  HILO.x = x; HILO.th = null; HILO.n = 12;
  THR[f].then(function (o) { if (HILO.x !== x) return; HILO.th = o ? (own(o, pid) && Array.isArray(o[pid]) ? o[pid] : [0, 0]) : false; hiloPaint(); });
}
function ago(m) { return m < 0 ? '' : m < 1 ? t('agoNow') : m < 60 ? t('agoMin')(m) : m < 1440 ? t('agoH')(Math.round(m / 60)) : t('agoD')(Math.round(m / 1440)); }
function hiloPaint() {
  var el = $('#hilo'), x = HILO.x, th = HILO.th; if (!el || !x || th == null) return;
  if (th === false) { el.innerHTML = '<div class="mono muted">' + esc(t('hiloH')) + '</div><p class="hint">' + esc(t('hiloErr')) + '</p>'; return; }
  var hidden = +th[0] || 0, tag = +th[1] || 0, cs = th.slice(2).filter(function (c) { return Array.isArray(c) && typeof c[1] === 'string'; }), h = [];
  h.push('<div class="mono muted">' + esc(t('hiloH')) + '</div><p class="hint">' + esc(t('hiloCount')(cs.length, x.cm)) + (hidden ? ' ' + esc(t('hiloHidden')(hidden)) : '') + (tag ? ' ' + esc(t('hiloTag')(tag)) : '') + '</p>');
  h.push(cs.slice(0, HILO.n).map(function (c) { return '<div class="cmt"><span class="num">' + esc(ago(+c[0])) + '</span><p>' + esc(c[1].slice(0, 700)).replace(/\[mención\]/g, '<span class="muted">@…</span>') + '</p></div>'; }).join(''));
  if (cs.length > HILO.n) h.push('<button type="button" class="btn ghost" data-hilomore style="margin-top:12px">' + esc(t('dayMore')(cs.length - HILO.n)) + '</button>');
  el.innerHTML = h.join('');
}
