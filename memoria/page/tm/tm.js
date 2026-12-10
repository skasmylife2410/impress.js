/* ---------- the time machine: one dial for 87 years; everything below follows the year ---------- */
var Y0 = 1939, Y1 = 2026, NY = Y1 - Y0 + 1;
var TM = { y: 2019, m: '', f: null, key: false, q: '', sort: 'i', n: 10, timer: 0, drag: 0, hashT: 0 };
var EVY = Object.create(null); EV.forEach(function (e) { (EVY[e.y] = EVY[e.y] || []).push(e); });
var GMY = Object.create(null); (D.gm || []).forEach(function (m) { GMY[m[0]] = m; });
var GMMAX = Math.max.apply(null, (D.gm || []).map(function (m) { return m[2] + m[3]; }).concat([1]));
var GY0 = D.grange ? +D.grange[0].slice(0, 4) : 9999, GY1 = D.grange ? +D.grange[1].slice(0, 4) : 0;
var dial = $('#dial'), dsvg = dial.querySelector('svg'), DL = { w: 0, sw: 0, pad: 10, axis: 0, h: 0 };
var ymOf = function (y, i) { return y + '-' + (i < 9 ? '0' : '') + (i + 1); };
var inGroup = function (y) { return y >= GY0 && y <= GY1; };
function tmMatch(e) { return (!TM.key || KEYS[e.id]) && (!TM.f || e.g === TM.f); }
function tmHasY(y) { return (EVY[y] || []).some(tmMatch) || (!TM.f && !TM.key && inGroup(y)); }
function tmStep(y, d) { for (var k = y + d; k >= Y0 && k <= Y1; k += d) if (tmHasY(k)) return k; return null; }
function chYears(c) {
  var out = Object.create(null), ys = (String(c.yrs || '').match(/\d{4}/g) || []).map(Number);
  if (ys.length) { var a = Math.min.apply(null, ys), b = Math.max.apply(null, ys) + (/\d{4}s$/.test(c.yrs) ? 9 : 0); for (var y = a; y <= b && y - a < 90; y++) out[y] = 1; }
  c.items.forEach(function (id) { var x = BY[id]; if (x && x.y) out[x.y] = 1; });
  return out;
}
var CHY = CH.map(function (c) { return { c: c, y: chYears(c) }; });
function busiestMonth(y) {
  var best = '', bv = -1;
  for (var i = 0; i < 12; i++) { var m = GMY[ymOf(y, i)]; if (m && m[2] + m[3] > bv) { bv = m[2] + m[3]; best = m[0]; } }
  return best;
}

/* the dial */
function dialX(y) { return DL.pad + (y - Y0 + 0.5) * DL.sw; }
function dialYear(px) { return clamp(Y0 + Math.floor((px - DL.pad) / DL.sw), Y0, Y1); }
function drawDial() {
  var W = dial.clientWidth; if (!W) return;
  var phone = W < 600, H = phone ? 132 : 172, axis = phone ? 84 : 116, s = [];
  DL.w = W; DL.h = H; DL.axis = axis; DL.sw = (W - 2 * DL.pad) / NY;
  ERAS.forEach(function (er, i) { if (i % 2) s.push('<rect x="' + (dialX(er.a) - DL.sw / 2).toFixed(1) + '" y="0" width="' + ((er.b - er.a + 1) * DL.sw).toFixed(1) + '" height="' + (axis + 1) + '" fill="var(--card)"/>'); });
  s.push('<rect class="dhl" x="0" y="0" width="0" height="' + (axis + 1) + '" fill="var(--hl)"/>');
  var r = phone ? 1.8 : 2.8, gap = phone ? 4.6 : 7;
  Object.keys(EVY).forEach(function (y) {
    var evs = EVY[y], step = Math.min(gap, (axis - 14) / evs.length), cx = dialX(+y);
    evs.forEach(function (e, i) {
      var cy = axis - 8 - i * step, dim = tmMatch(e) ? '' : ' opacity=".16"';
      s.push(KEYS[e.id] ? '<rect x="' + (cx - r).toFixed(1) + '" y="' + (cy - r).toFixed(1) + '" width="' + (2 * r) + '" height="' + (2 * r) + '" transform="rotate(45 ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')" fill="none" stroke="var(--ink)" stroke-width="1.3"' + dim + '/>'
        : '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r + '" fill="' + gcol(e.g) + '"' + dim + '/>');
    });
  });
  AP.forEach(function (a) { if (a.y && a.tipo !== 'personal') s.push('<circle cx="' + dialX(a.y).toFixed(1) + '" cy="' + (axis - 4) + '" r="' + (r + 0.6) + '" fill="none" stroke="var(--ink)" stroke-width="1.2"/>'); });
  s.push('<line x1="' + DL.pad + '" x2="' + (W - DL.pad) + '" y1="' + axis + '" y2="' + axis + '" stroke="var(--line2)"/>');
  var gh = phone ? 18 : 26;
  (D.gm || []).forEach(function (m) {
    var y = +m[0].slice(0, 4), mo = +m[0].slice(5, 7) - 1, x = dialX(y) - DL.sw / 2 + mo * DL.sw / 12, h = Math.max(1, gh * (m[2] + m[3]) / GMMAX);
    s.push('<rect class="dgm" data-y="' + y + '" x="' + x.toFixed(2) + '" y="' + (axis + 3) + '" width="' + Math.max(0.8, DL.sw / 12 - 0.3).toFixed(2) + '" height="' + h.toFixed(1) + '" fill="var(--mid)"/>');
  });
  for (var d = 1940; d <= 2020; d += phone ? 20 : 10) s.push('<line x1="' + dialX(d).toFixed(1) + '" x2="' + dialX(d).toFixed(1) + '" y1="' + axis + '" y2="' + (axis + 4) + '" stroke="var(--line2)"/><text x="' + dialX(d).toFixed(1) + '" y="' + (H - 3) + '" text-anchor="middle">' + d + '</text>');
  dsvg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); dsvg.setAttribute('height', H);
  dsvg.innerHTML = s.join('') + '<g class="ddyn"></g>';
  dialDyn();
}
function dialDyn() {
  if (!DL.sw) return;
  var x = dialX(TM.y), hl = dsvg.querySelector('.dhl'), g = dsvg.querySelector('.ddyn');
  hl.setAttribute('x', (x - DL.sw / 2).toFixed(1)); hl.setAttribute('width', DL.sw.toFixed(1));
  g.innerHTML = '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="2" y2="' + (DL.axis + 30) + '" stroke="var(--acc)" stroke-width="2"/><circle cx="' + x.toFixed(1) + '" cy="' + DL.axis + '" r="8" fill="var(--acc)" stroke="var(--bg)" stroke-width="2"/>';
  Array.prototype.forEach.call(dsvg.querySelectorAll('.dgm'), function (r) { r.setAttribute('fill', +r.getAttribute('data-y') === TM.y ? 'var(--ink)' : 'var(--mid)'); });
  var n = (EVY[TM.y] || []).length, er = eraOf(TM.y);
  dial.setAttribute('aria-valuenow', TM.y);
  dial.setAttribute('aria-valuetext', TM.y + ', ' + er[lang] + ', ' + n + ' ' + t('one')(n, 'ev'));
}
function dialRead(px) {
  var y = dialYear(px), n = (EVY[y] || []).length, rd = $('#dread');
  rd.textContent = y + ' · ' + n + ' ' + t('one')(n, 'ev') + (inGroup(y) ? ' · ' + t('tmGrp') : '');
  rd.style.left = clamp(px, 60, DL.w - 60) + 'px'; rd.hidden = false;
}
dial.addEventListener('pointerdown', function (e) { if (e.button > 0) return; stopPlay(); TM.drag = 1; try { dial.setPointerCapture(e.pointerId); } catch (x) {} var r = dial.getBoundingClientRect(); tmSet(dialYear(e.clientX - r.left)); });
dial.addEventListener('pointermove', function (e) {
  var r = dial.getBoundingClientRect(), px = e.clientX - r.left;
  if (TM.drag) { var y = dialYear(px); if (y !== TM.y) tmSet(y); }
  if (e.pointerType === 'mouse') dialRead(px);
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (k) { dial.addEventListener(k, function () { TM.drag = 0; }); });
dial.addEventListener('pointerleave', function () { $('#dread').hidden = true; });
dial.addEventListener('keydown', function (e) {
  var d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
  if (e.key === 'Home') d = Y0 - TM.y; if (e.key === 'End') d = Y1 - TM.y;
  if (d) { e.preventDefault(); stopPlay(); tmSet(clamp(TM.y + d, Y0, Y1)); }
});

/* filters, eras, play */
function tmFilters() {
  var cnt = {}; EV.forEach(function (e) { cnt[e.g] = (cnt[e.g] || 0) + 1; });
  var nk = EV.filter(function (e) { return KEYS[e.id]; }).length;
  $('#tmPrev').setAttribute('aria-label', t('tmPrevL')); $('#tmNext').setAttribute('aria-label', t('tmNextL')); dial.setAttribute('aria-label', t('tmDialL'));
  $('#tmPlay span').textContent = TM.timer ? t('tmPause') : t('tmPlay');
  $('#tmTopics').setAttribute('aria-label', t('tmTopicsL'));
  $('#tmTopics').innerHTML = '<button type="button" class="tchip" data-tf="" aria-pressed="' + (!TM.f && !TM.key) + '">' + esc(t('tmAll')) + '</button>' +
    '<button type="button" class="tchip" data-tk aria-pressed="' + TM.key + '"><i class="kmark"></i>' + esc(t('keyMark')) + ' <span class="num">' + nk + '</span></button>' +
    ORDER.filter(function (g) { return cnt[g]; }).map(function (g) { return '<button type="button" class="tchip" data-tf="' + g + '" aria-pressed="' + (TM.f === g) + '"><i class="tdot" style="--c:' + gcol(g) + '"></i>' + esc(gname(g)) + ' <span class="num">' + cnt[g] + '</span></button>'; }).join('');
  $('#eraStrip').setAttribute('aria-label', t('tmErasL'));
  $('#eraStrip').innerHTML = ERAS.map(function (er) { return '<button type="button" class="erabtn" data-era="' + er.id + '" aria-pressed="false"><span class="num">' + er.a + '–' + er.b + '</span><b>' + esc(er[lang]) + '</b></button>'; }).join('');
  $('#dleg').innerHTML = '<span><svg width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="3.5" fill="var(--t-paro)"/></svg>' + esc(t('tmLegDot')) + '</span><span><i class="kmark"></i>' + esc(t('keyMark')) + '</span>' +
    '<span><svg width="12" height="10" aria-hidden="true"><rect x="1" y="3" width="2" height="7" fill="var(--mid)"/><rect x="5" y="6" width="2" height="4" fill="var(--mid)"/><rect x="9" y="0" width="2" height="10" fill="var(--mid)"/></svg>' + esc(t('tmLegGrp')) + '</span>' +
    (AP.some(function (a) { return a.y && a.tipo !== 'personal'; }) ? '<span><svg width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="3.5" fill="none" stroke="var(--ink)" stroke-width="1.2"/></svg>' + esc(t('tmLegVoz')) + '</span>' : '');
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-tf],[data-tk],[data-era],[data-year],[data-tm],[data-sort],#tmMore'); if (!b) return;
  if (b.hasAttribute('data-tf')) { TM.f = b.getAttribute('data-tf') || null; if (!TM.f) TM.key = false; tmFiltersChanged(); }
  else if (b.hasAttribute('data-tk')) { TM.key = !TM.key; tmFiltersChanged(); }
  else if (b.hasAttribute('data-era')) { stopPlay(); var er = ERAS.filter(function (x) { return x.id === b.getAttribute('data-era'); })[0]; if (er) { var y0 = er.a; for (var y = er.a; y <= er.b; y++) if (tmHasY(y)) { y0 = y; break; } tmSet(y0); } }
  else if (b.hasAttribute('data-year')) { stopPlay(); tmSet(+b.getAttribute('data-year'), b.getAttribute('data-ym') || ''); if (b.hasAttribute('data-scroll')) $('#viaje').scrollIntoView({ behavior: RM.matches ? 'auto' : 'smooth' }); }
  else if (b.hasAttribute('data-tm')) { TM.m = b.getAttribute('data-tm'); TM.n = 10; TM.seen = true; tmMonth(); tmHash(); }
  else if (b.hasAttribute('data-sort')) { TM.sort = b.getAttribute('data-sort'); TM.n = 10; tmPosts(); }
  else if (b.id === 'tmMore') { TM.n += 15; tmPosts(); }
});
function tmFiltersChanged() {
  tmFilters(); drawDial();
  if (!tmHasY(TM.y)) { var n = tmStep(TM.y, 1) || tmStep(TM.y, -1); if (n) { tmSet(n); return; } }
  tmLeft(); if (inGroup(TM.y)) tmPosts(); else tmRight();
}
function stopPlay() { if (!TM.timer) return; clearInterval(TM.timer); TM.timer = 0; $('#tmPlay span').textContent = t('tmPlay'); $('#tmPlayI').setAttribute('d', 'M3 2v10l9-5z'); }
$('#tmPlay').addEventListener('click', function () {
  if (TM.timer) return stopPlay();
  var first = tmStep(Y0 - 1, 1); if (!tmStep(TM.y, 1) && first) tmSet(first);
  $('#tmPlay span').textContent = t('tmPause'); $('#tmPlayI').setAttribute('d', 'M3 2h3v10H3zM8 2h3v10H8z');
  TM.timer = setInterval(function () { var n = tmStep(TM.y, 1); if (!n) return stopPlay(); tmSet(n); }, RM.matches ? 1600 : 1100);
});
$('#tmPrev').addEventListener('click', function () { stopPlay(); var n = tmStep(TM.y, -1); if (n) tmSet(n); });
$('#tmNext').addEventListener('click', function () { stopPlay(); var n = tmStep(TM.y, 1); if (n) tmSet(n); });

/* the year: header, then two columns */
function tmSet(y, ym) {
  var changed = y !== TM.y; TM.y = clamp(y, Y0, Y1);
  if (ym && GMY[ym] && +ym.slice(0, 4) === TM.y) TM.m = ym;
  else if (changed || !TM.m || +TM.m.slice(0, 4) !== TM.y) TM.m = inGroup(TM.y) ? busiestMonth(TM.y) : '';
  if (changed) { TM.n = 10; TM.q = ''; }
  tmRender(); tmHash();
}
function tmHash() {
  clearTimeout(TM.hashT);
  TM.hashT = setTimeout(function () { if (!panel.hidden) return; try { history.replaceState(null, '', '#' + (TM.m ? 'm' + TM.m : 'y' + TM.y)); } catch (e) {} }, 400);
}
function tmRender() {
  var y = TM.y, er = eraOf(y);
  glyph.set(String(y));
  $('#tmEraY').textContent = er.a + '–' + er.b;
  $('#tmEra').textContent = er[lang];
  $('#tmEraD').textContent = lang === 'es' ? er.des : er.den;
  Array.prototype.forEach.call(document.querySelectorAll('#eraStrip [data-era]'), function (b) { var on = b.getAttribute('data-era') === er.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('#tmPrev').disabled = !tmStep(y, -1); $('#tmNext').disabled = !tmStep(y, 1);
  dialDyn(); tmLeft(); tmRight();
  syncDay(TM.m ? (D.gday && Object.keys(D.gday).filter(function (d) { return d.slice(0, 7) === TM.m; }).sort(function (a, b) { return D.gday[b][1] - D.gday[a][1]; })[0]) || TM.m + '-01' : y + '-01-01');
}
function tmRow(x, when, sub, mark, extra) {
  return '<button type="button" class="tmrow" data-open="' + esc(x.id) + '"><span class="num">' + esc(when) + '</span><span class="tmw">' + mark + '<span><b>' + esc(titleOf(x)) + '</b>' + (sub ? '<em>' + esc(sub) + '</em>' : '') + '</span></span>' + (extra || '') + '</button>';
}
function evMark(e) { return KEYS[e.id] ? '<i class="kmark" aria-label="' + esc(t('keyMark')) + '"></i>' : '<i class="tdot" style="--c:' + gcol(e.g) + '"></i>'; }
function tmLeft() {
  var y = TM.y, all = EVY[y] || [], evs = all.filter(tmMatch), h = [];
  var flt = TM.f || TM.key ? (TM.key ? t('keyMark') : '') + (TM.key && TM.f ? ' · ' : '') + (TM.f ? gname(TM.f) : '') : '';
  h.push('<h3><span>' + esc(evs.length ? t('tmHitos')(evs.length, y) : t('tmNone')(y)) + '</span>' + (flt ? '<span class="num">' + esc(t('tmOf')(all.length, flt)) + '</span>' : '') + '</h3>');
  if (evs.length) h.push(evs.map(function (e) { return tmRow(e, evDate(e), gname(e.g) + (e.o ? ' · ' + t('kOfi') : ''), evMark(e), certMark(e.cert, 12)); }).join(''));
  else {
    var p = tmStep(y, -1), n = tmStep(y, 1), btn = function (k, dir) { var e = (EVY[k] || []).filter(tmMatch)[0]; return '<button type="button" class="btn ghost" data-year="' + k + '">' + (dir < 0 ? '← ' : '') + k + (e ? ' · ' + esc(evTitle(e)) : '') + (dir > 0 ? ' →' : '') + '</button>'; };
    if (p || n) h.push('<div class="tmnear">' + (p ? btn(p, -1) : '') + (n ? btn(n, 1) : '') + '</div>');
  }
  var ppl = CHY.filter(function (o) { return o.y[y]; }).map(function (o) { return o.c; });
  if (ppl.length) h.push('<h4>' + esc(t('tmPeople')(y)) + '</h4><div class="tmchips">' + ppl.map(function (c) { return '<button type="button" class="tchip" data-open="' + c.id + '"><i class="pm"></i>' + esc(c.name) + '</button>'; }).join('') + '</div>');
  var docs = DC.filter(function (d) { return d.y === y; }), other = PO.filter(function (p) { return p.src !== 'grupo' && p.y === y; }).sort(byReach).slice(0, 6);
  if (docs.length) h.push('<h4>' + esc(t('tmDocs')) + '</h4>' + docs.map(function (d) { return tmRow(d, dateLbl(d.dt), '', '<i class="pm"></i>'); }).join(''));
  if (other.length) h.push('<h4>' + esc(t('tmOther')) + '</h4>' + other.map(function (p) { return tmRow(p, dateLbl(p.dt), D.sources[p.src] ? D.sources[p.src][lang] : '', '<i class="tdot" style="--c:' + gcol(p.g) + '"></i>'); }).join(''));
  var aps = AP.filter(function (a) { return a.y === y; });
  if (aps.length) h.push('<h4>' + esc(t('tmVoces')) + '</h4>' + aps.map(function (a) { return tmRow(a, apDate(a), whoLine(a), '<i class="vdia"></i>'); }).join(''));
  if (CAP.db) h.push('<div class="btnrow" style="margin-top:20px"><button type="button" class="btn ghost" data-aportar>' + esc(t('tmAportar')(y)) + '</button></div>');
  $('#tmLeft').innerHTML = h.join('');
}
function tmRight() { if (inGroup(TM.y)) tmGroup(); else tmEra(); }
function tmEra() {
  var y = TM.y, er = eraOf(y), evs = EV.filter(function (e) { return e.y >= er.a && e.y <= er.b; }), c = {}, doc = 0;
  evs.forEach(function (e) { c[e.g] = (c[e.g] || 0) + 1; if (e.cert === 'hecho') doc++; });
  var gs = ORDER.filter(function (g) { return c[g]; }), keys = evs.filter(function (e) { return KEYS[e.id]; });
  var h = ['<h3><span>' + esc(er[lang]) + '</span><span class="num">' + er.a + '–' + er.b + '</span></h3>'];
  h.push('<p class="hint">' + esc(t('tmEraSub')(evs.length, doc)) + '</p>');
  if (gs.length) h.push('<div class="tmmix"><div class="tbar" role="img" aria-label="' + esc(gs.map(function (g) { return gname(g) + ' ' + c[g]; }).join(', ')) + '">' + gs.map(function (g) { return '<i style="flex:' + c[g] + ';--c:' + gcol(g) + '"></i>'; }).join('') + '</div>' +
    '<div class="tmchips">' + gs.map(function (g) { return '<button type="button" class="tchip" data-tf="' + g + '" aria-pressed="' + (TM.f === g) + '"><i class="tdot" style="--c:' + gcol(g) + '"></i>' + esc(gname(g)) + ' <span class="num">' + c[g] + '</span></button>'; }).join('') + '</div></div>');
  if (keys.length) h.push('<h4>' + esc(t('tmEraKeys')) + '</h4>' + keys.map(function (e) { return '<button type="button" class="tmrow" data-year="' + e.y + '"><span class="num">' + esc(evDate(e)) + '</span><span class="tmw"><i class="kmark"></i><span><b>' + esc(evTitle(e)) + '</b></span></span></button>'; }).join(''));
  h.push('<p class="hint" style="margin-top:20px">' + esc(t('tmBefore')) + ' <button type="button" class="linkbtn" data-year="' + GY0 + '">' + esc(t('tmToGroup')(GY0)) + '</button></p>');
  $('#tmRight').innerHTML = h.join('');
}
function tmGroup() {
  var y = TM.y, ms = [], sum = 0, mx = 1;
  for (var i = 0; i < 12; i++) { var m = GMY[ymOf(y, i)] || null; ms.push(m); if (m) { sum += m[2] + m[3]; mx = Math.max(mx, m[2] + m[3]); } }
  var cm = D.cm && D.cm.y[y];
  var h = ['<h3><span>' + esc(t('tmGroup')(y)) + '</span><span class="num">' + esc(t('tmInter')(fmt(sum))) + '</span></h3>'];
  h.push('<p class="hint">' + esc(t('tmMonthsHint')) + '</p>');
  h.push('<div class="tmmb" role="group" aria-label="' + esc(t('tmGroup')(y)) + '">' + ms.map(function (m, i) {
    var k = ymOf(y, i), lbl = MON[lang][i];
    return '<button type="button"' + (m ? ' data-tm="' + k + '" aria-pressed="' + (k === TM.m) + '" aria-label="' + esc(capf(lbl) + ' ' + y + ': ' + t('tmInter')(fmt(m[2] + m[3]))) + '"' : ' disabled aria-label="' + esc(capf(lbl) + ' ' + y) + '"') + '><i style="height:' + (m ? Math.max(2, 100 * (m[2] + m[3]) / mx).toFixed(1) : 0) + '%"></i><span>' + esc(lbl.charAt(0).toUpperCase()) + '</span></button>';
  }).join('') + '</div>');
  h.push('<div id="tmMonth"></div>');
  if (cm) h.push(tmCmts(y, cm));
  h.push(tmTopicMix(y));
  if (D.gclockY && D.gclockY[y]) h.push('<h4>' + esc(t('tmClockH')(y)) + '</h4><div class="tmclk" id="tmClk">' + tmClock(D.gclockY[y]) + '</div><p class="tmtip" id="tmTip" aria-live="polite"></p>');
  $('#tmRight').innerHTML = h.join('');
  if (D.gclockY && D.gclockY[y]) tmClockTip(-1);
  tmMonth();
}
function tmMonth() {
  var ym = TM.m, el = $('#tmMonth'); if (!el) return;
  Array.prototype.forEach.call(document.querySelectorAll('.tmmb [data-tm]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tm') === ym); });
  if (!ym) { el.innerHTML = ''; return; }
  var y = +ym.slice(0, 4), mi = +ym.slice(5, 7) - 1, nd = new Date(Date.UTC(y, mi + 1, 0)).getUTCDate(), days = [], mx = 1, pk = null;
  for (var d = 1; d <= nd; d++) { var ds = ym + '-' + (d < 10 ? '0' : '') + d, v = D.gday && D.gday[ds] ? D.gday[ds][1] : 0; days.push({ d: ds, v: v }); if (v > mx) mx = v; if (!pk || v > pk.v) pk = { d: ds, v: v }; }
  var evd = Object.create(null); EV.forEach(function (e) { if (!e.o && evPrec(e) === 'd' && e.dt.slice(0, 7) === ym) evd[e.dt.slice(0, 10)] = e; });
  var mname = t('mname')(mi, y), h = [];
  h.push('<h4>' + esc(capf(t('tmDaysH')(mname))) + '</h4>');
  h.push('<div class="tmdays" role="group" aria-label="' + esc(capf(t('tmDaysH')(mname))) + '">' + days.map(function (x) {
    var lab = dateLbl(x.d) + ': ' + t('tmInter')(fmt(x.v)) + (PEAK[x.d] ? ' · ' + PEAK[x.d][lang === 'es' ? 0 : 1] : evd[x.d] ? ' · ' + evTitle(evd[x.d]) : '');
    return '<button type="button" data-day="' + x.d + '" class="' + (pk && x.d === pk.d ? 'pk' : '') + (evd[x.d] || PEAK[x.d] ? ' ev' : '') + '" aria-label="' + esc(lab) + '" title="' + esc(lab) + '"><i style="height:' + (x.v ? Math.max(3, 100 * x.v / mx) : 0).toFixed(1) + '%"></i></button>';
  }).join('') + '</div><div class="tmdax"><span>1</span><span>' + Math.ceil(nd / 2) + '</span><span>' + nd + '</span></div>');
  if (pk && pk.v) h.push('<p class="tmpeak">' + esc(t('tmPeak')) + ' <button type="button" class="linkbtn" data-day="' + pk.d + '">' + esc(dateLbl(pk.d)) + (PEAK[pk.d] ? ' · ' + esc(PEAK[pk.d][lang === 'es' ? 0 : 1]) : evd[pk.d] ? ' · ' + esc(evTitle(evd[pk.d])) : '') + '</button> · ' + esc(t('tmInter')(fmt(pk.v))) + '</p>');
  h.push('<h4>' + esc(t('tmPostsH')(mname)) + '</h4>');
  h.push('<div class="tmpctl"><label class="tmq"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="vh">' + esc(t('tmSearchL')(mname)) + '</span><input id="tmQ" type="search" autocomplete="off" placeholder="' + esc(t('tmSearchPh')) + '" value="' + esc(TM.q) + '"></label>' +
    '<div class="tmsort" role="group" aria-label="' + esc(t('tmSortL')) + '"><span class="tmsl" aria-hidden="true">' + esc(t('tmSortL')) + '</span>' + [['i', t('tmSortI')], ['c', t('tmSortC')], ['r', t('tmSortR')]].map(function (s) { return '<button type="button" class="tchip" data-sort="' + s[0] + '" aria-pressed="' + (TM.sort === s[0]) + '">' + esc(s[1]) + '</button>'; }).join('') + '</div></div>');
  h.push('<p class="hint" id="tmCount" role="status"></p><div id="tmList"></div><button type="button" class="btn ghost" id="tmMore" hidden>' + esc(t('tmMore')) + '</button>');
  el.innerHTML = h.join('');
  $('#tmQ').addEventListener('input', function () { var v = this.value; clearTimeout(TM.qT); TM.qT = setTimeout(function () { TM.q = v; TM.n = 10; tmPosts(); }, 140); });
  tmPosts();
}
function tmPosts() {
  var ym = TM.m, list = $('#tmList'); if (!list || !ym) return;
  Array.prototype.forEach.call(document.querySelectorAll('[data-sort]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-sort') === TM.sort); });
  var mname = t('mname')(+ym.slice(5, 7) - 1, ym.slice(0, 4));
  if (!GMON[ym]) {
    $('#tmCount').textContent = t('tmLoading')(mname); list.innerHTML = ''; $('#tmMore').hidden = true;
    if (!TM.seen) { tmWatch(); return; } // the month file (about 100 KB) loads only once the list is in sight
    clearTimeout(TM.lT); // while the dial is being dragged or played, fetch only the month it stops on
    TM.lT = setTimeout(function () { if (TM.m !== ym) return; if (TM.drag) { tmPosts(); return; } loadMonth(ym).then(function () { if (TM.m === ym) tmPosts(); }); }, TM.drag || TM.timer ? 450 : 0);
    return;
  }
  var all = GMON[ym], q = norm(TM.q.trim()), seen = Object.create(null);
  var ps = all.concat(GA.filter(function (p) { return p.dt.slice(0, 7) === ym; })).filter(function (p) { if (seen[p.id]) return false; seen[p.id] = 1; return true; });
  var total = ps.length;
  ps = ps.filter(function (p) { return (!TM.f || p.g === TM.f) && (!q || norm((p.ti || '') + ' ' + (p.tx || '')).indexOf(q) >= 0); });
  ps.sort(TM.sort === 'c' ? function (a, b) { return (b.cm || 0) - (a.cm || 0); } : TM.sort === 'r' ? byDt : byReach);
  var shown = ps.slice(0, TM.n);
  $('#tmCount').textContent = all.err ? t('tmLoadErr') : t('tmCount')(shown.length, ps.length, total, TM.f ? gname(TM.f) : '');
  list.innerHTML = shown.map(function (p) { return tmRow(p, +p.dt.slice(8, 10) + ' ' + MON[lang][+p.dt.slice(5, 7) - 1] + ' · ' + p.dt.slice(11, 16), t('tmReact')(fmt(p.lk || 0), fmt(p.cm || 0)), '<i class="tdot" style="--c:' + gcol(p.g) + '"></i>'); }).join('');
  $('#tmMore').hidden = ps.length <= TM.n;
}
function tmWatch() {
  if (TM.io) return;
  if (!('IntersectionObserver' in window)) { TM.seen = true; tmPosts(); return; }
  TM.io = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { TM.seen = true; TM.io.disconnect(); tmPosts(); } }, { rootMargin: '200px 0px' });
  TM.io.observe($('#tmRight'));
}
function tmCmts(y, row) {
  var ys = Object.keys(D.cm.y).sort(), W = 160, H = 28, n = ys.length, lb = t('cmk');
  var px = function (i) { return 4 + i * (W - 8) / Math.max(1, n - 1); };
  var rows = CMK.map(function (k) {
    var vals = ys.map(function (yy) { return cmShare(D.cm.y[yy], k); }), mx = Math.max.apply(null, vals.concat([0.01])), py = function (v) { return H - 4 - (H - 8) * v / mx; };
    var i0 = ys.indexOf(String(y)), pts = vals.map(function (v, i) { return px(i).toFixed(1) + ',' + py(v).toFixed(1); }).join(' ');
    var hits = ys.map(function (yy, i) { return '<rect data-year="' + yy + '" x="' + (px(i) - W / n / 2).toFixed(1) + '" y="0" width="' + (W / n).toFixed(1) + '" height="' + H + '" fill="transparent"><title>' + yy + ': ' + Math.round(vals[i] * 100) + '%</title></rect>'; }).join('');
    return '<div class="tmcr"><span>' + esc(lb[k]) + '</span><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="var(--ink2)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>' +
      (i0 >= 0 ? '<line x1="' + px(i0).toFixed(1) + '" x2="' + px(i0).toFixed(1) + '" y1="0" y2="' + H + '" stroke="var(--line2)" vector-effect="non-scaling-stroke"/><circle cx="' + px(i0).toFixed(1) + '" cy="' + py(vals[i0]).toFixed(1) + '" r="3.5" fill="var(--acc)" stroke="var(--bg)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>' : '') + hits + '</svg><span class="num">' + Math.round(cmShare(row, k) * 100) + '%</span></div>';
  }).join('');
  return '<h4>' + esc(t('tmCmH')(y, fmt(row[0]))) + '</h4><p class="hint">' + esc(t('tmCmSub')) + '</p><div class="tmcm">' + rows + '</div>' +
    '<p class="hint">' + esc(t('tmCmNote')(Math.round((row[4] || 0) * 100), Math.round(row[3] || 0))) + '</p>';
}
function tmTopicMix(y) {
  var c = {}, tot = 0;
  for (var i = 0; i < 12; i++) { var m = GMY[ymOf(y, i)]; if (m) m[6].forEach(function (v, j) { var g = TG[TPC[j]] || 'vida'; c[g] = (c[g] || 0) + v; tot += v; }); }
  var gs = ORDER.filter(function (g) { return c[g]; }); if (!tot) return '';
  return '<h4>' + esc(t('tmMixH')(y)) + '</h4><p class="hint">' + esc(t('tmMixSub')) + '</p><div class="tmmix"><div class="tbar" role="img" aria-label="' + esc(gs.map(function (g) { return gname(g) + ' ' + Math.round(c[g] / tot * 100) + '%'; }).join(', ')) + '">' + gs.map(function (g) { return '<i style="flex:' + c[g] + ';--c:' + gcol(g) + '"></i>'; }).join('') + '</div>' +
    '<div class="tmchips">' + gs.map(function (g) { return '<button type="button" class="tchip" data-tf="' + g + '" aria-pressed="' + (TM.f === g) + '"><i class="tdot" style="--c:' + gcol(g) + '"></i>' + esc(gname(g)) + ' <span class="num">' + Math.round(c[g] / tot * 100) + '%</span></button>'; }).join('') + '</div></div>';
}
function tmClock(ck) {
  var mx = Math.max.apply(null, ck.concat([1])), wd = t('wdays'), h = [];
  for (var d = 0; d < 7; d++) { h.push('<b>' + esc(wd[(d + 1) % 7].charAt(0).toUpperCase()) + '</b>'); for (var hr = 0; hr < 24; hr++) { var v = ck[d * 24 + hr]; h.push('<span data-ck="' + (d * 24 + hr) + '" style="opacity:' + (0.06 + 0.94 * v / mx).toFixed(3) + '"></span>'); } }
  h.push('<div class="hx"><em>0 h</em><em>6 h</em><em>12 h</em><em>18 h</em><em>23 h</em></div>');
  return h.join('');
}
function tmClockTip(i) {
  var ck = D.gclockY && D.gclockY[TM.y], tip = $('#tmTip'); if (!ck || !tip) return;
  var peak = i < 0; if (peak) i = ck.indexOf(Math.max.apply(null, ck));
  var d = Math.floor(i / 24), hr = i % 24;
  tip.innerHTML = (peak ? esc(t('tmClockPeak')) + ' ' : '') + '<b>' + esc(t('tmClockCell')(t('wdays')[(d + 1) % 7], hr)) + '</b> · ' + esc(t('posts')(ck[i]));
}
$('#tmRight').addEventListener('pointerover', function (e) { var c = e.target.closest && e.target.closest('[data-ck]'); if (c) tmClockTip(+c.getAttribute('data-ck')); });
$('#tmRight').addEventListener('click', function (e) { var c = e.target.closest && e.target.closest('[data-ck]'); if (c) tmClockTip(+c.getAttribute('data-ck')); });
function tmBuild() { if (!TM.m && inGroup(TM.y)) TM.m = busiestMonth(TM.y); tmFilters(); drawDial(); tmRender(); }
new ResizeObserver(function () { if (Math.abs(dial.clientWidth - DL.w) > 1) drawDial(); }).observe(dial);
