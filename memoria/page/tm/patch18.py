# Patch 18: the time machine becomes the page's backbone (replaces hero, Línea, El grupo and Eras).
import re, sys, os
D = os.path.dirname(os.path.abspath(__file__)); P = os.path.dirname(D)
src = open(os.path.join(P, 'template.pre18.html'), encoding='utf-8').read()
s = src
def rep(a, b, n=1):
    global s
    c = s.count(a)
    if c != n: sys.exit('expected %d, found %d: %r' % (n, c, a[:90]))
    s = s.replace(a, b)
def cut(start, end, keep_end=True):
    """remove from start marker up to (not including) end marker"""
    global s
    i = s.index(start); j = s.index(end, i)
    removed = s[i:j]; s = s[:i] + s[j:]
    return removed

# ---------- head: what the page is, for search ----------
rep('<title>Memoria Uniatlántico</title>\n', '<title>Memoria Uniatlántico</title>\n<meta name="claude:search" content="A public memory of a Colombian university from 1939 to 2026, built around one year dial. Drag the orange needle through 87 years to see that year’s milestones, era and people and, from 2017, what the student group posted month by month and day by day, with search and a comment analysis. Dark navy page with dot-matrix year numerals; a timeline, archive or time machine.">\n')

# ---------- markup ----------
rep('<a href="#linea" data-t="navLine">Línea</a><a href="#grupo" data-t="navGroup">El grupo</a><a href="#eras" data-t="navEras">Eras</a><a href="#personas" data-t="navPeople">Personas</a>',
    '<a href="#viaje" data-t="navTrip">Viaje</a><a href="#personas" data-t="navPeople">Personas</a>')
i = s.index('  <section class="hero">'); j = s.index('  <section id="personas">')
s = s[:i] + open(os.path.join(D, 'markup.html'), encoding='utf-8').read() + '\n' + s[j:]

# ---------- CSS ----------
css_a = s.index('/* Layout:'); css_b = s.index('</style>')
css = s[css_a:css_b]
dead = ['.hero', '.glyphbox', '.glyphmeta', '.live {', '.tl {', '.tlscroll', '.track', '.axis', '.tick', '.ylab', '.eraband', '.ecard', '.stem', '.enode', '.daybar',
        '.vmark', '.lanelab', '.needle', '.readout', '.tlctl', '.mini', '.mwin', '.grid', '.w {', '.w.full', '.whead', '.w h3', '.w .sub', '.chart', '.facts', '.fact',
        'button.fact', '.unit', '.blist', '.brow', '.dbar', '.armed', '.play', '.m, .bar-m', '.bar-m', '.draw', '.keynums', '.tl.keyonly', '#keyOnly', '.ecol',
        '.erow', '.gdays', '.gdhead', '.cmx', '.cmr', '.cmh', '.cml', '.cmc', '.cmd', '.grid, .facts']
css = css.replace('.erow, .pline {', '.pline {').replace('.erow:hover h3, .pline:hover h3 {', '.pline:hover h3 {').replace('.erow p, .pline p {', '.pline p {').replace('.erow .cnts, .pline .cnts {', '.pline .cnts {')
css = css.replace('  .erow, .pline { grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 16px 0; }', '  .pline { grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 16px 0; }')
out = []
for line in css.split('\n'):
    st = line.strip()
    if any(st.startswith(d) for d in dead): continue
    out.append(line)
css = '\n'.join(out)
css = css.replace('/* timeline: the instrument */\n', '/* marks shared by lists */\n').replace('/* charts: ruled sections titled by their finding */\n', '/* legends and tables */\n')
css = re.sub(r'/\* chart reveal[^\n]*\*/\n', '', css)
css = re.sub(r'/\* (hero: the archive in numbers|eras carry their topic mix|month, day by day|what the comments are) \*/\n', '', css)
css = css.replace('/* key moments live on the timeline */', '/* key moments */')
# the dial's highlighted year: its own token, light enough in the light theme for orange and grey marks to keep 3:1
css = css.replace("--off: #0B2A55; --band: #01173A;", "--off: #0B2A55; --band: #01173A; --hl: #072448;", 1)
css = css.replace("--off: #D6DEEA; --band: #F9FAFC;", "--off: #D6DEEA; --band: #F9FAFC; --hl: #EEF2F8;", 1)
if css.count('--hl:') != 2: sys.exit('hl token')
css = css.replace('/* Layout: one instrument (the timeline) you travel through, findings as ruled sections, lists instead of card grids.', '/* Layout: one instrument (the year dial) drives the page; the year it points at fills the two columns below, as ruled lists.')
css = re.sub(r'@media \(max-width: 640px\) \{\n\}\n?', '', css)
css = css.rstrip('\n') + '\n' + open(os.path.join(D, 'tm.css'), encoding='utf-8').read()
s = s[:css_a] + css + s[css_b:]
for d in ['.ecard', '.tlscroll', '.glyphbox', '.keynums', '.cmr', '.facts', '.erow']:
    if d in s[s.index('/* Layout:'):s.index('</style>')]: sys.exit('dead css left: ' + d)

# ---------- JS: remove the timeline, the charts and the eras ----------
tl = cut('/* ---------- timeline track ---------- */', '/* ---------- charts ---------- */')
keep = [l for l in tl.split('\n') if l.startswith('var DAYS = {};') or l.startswith('GA.forEach(function (p) { var d = p.dt.slice(0, 10); (DAYS[d]') or l.startswith('// every day since June 2017') or l.startswith('var DAYLIST = ')]
if len(keep) != 4: sys.exit('timeline keep lines: %d' % len(keep))
ch = cut('/* ---------- charts ---------- */', '/* ---------- eras, people, key moments ---------- */')
keep2 = [l for l in ch.split('\n') if l.startswith('var ORDER = ') or l.startswith('var CMK = ') or l.startswith('function cmShare(')]
if len(keep2) != 3: sys.exit('charts keep lines: %d' % len(keep2))
rep('/* ---------- eras, people, key moments ---------- */', '/* ---------- the group by day, topics and comment kinds ---------- */\n' + '\n'.join(keep + keep2) + '\n\n/* ---------- people ---------- */')
# eras list and its click handler
i = s.index('function eraBar(er, evs) {'); j = s.index('var pFilter = ')
s = s[:i] + s[j:]
# the time machine, before the panel
rep('/* ---------- panel ---------- */', open(os.path.join(D, 'tm.js'), encoding='utf-8').read() + '\n/* ---------- panel ---------- */')

# rewire: "see on the timeline" → the dial
i = s.index("document.addEventListener('click', function (e) {\n  var b = e.target.closest && e.target.closest('[data-goto]');")
j = s.index('/* ---------- search ---------- */')
s = s[:i] + """document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-goto]'); if (!b) return;
  var id = b.getAttribute('data-goto'), x = own(BY, id) ? BY[id] : null, ds = x && x.dt ? x.dt : id;
  if (!/^\\d{4}/.test(ds || '')) return;
  closePanel(); closeSearch(true);
  tmSet(+ds.slice(0, 4), ds.slice(0, 7));
  $('#viaje').scrollIntoView({ behavior: RM.matches ? 'auto' : 'smooth' });
});

""" + s[j:]
rep("  dayIn.value = ds; openItem('day:' + ds, from); dayOpen = true;\n  if (T.ax) centerOn(xOfDate(dnum(ds)));",
    "  dayIn.value = ds; openItem('day:' + ds, from); dayOpen = true;\n  if (+ds.slice(0, 4) !== TM.y || ds.slice(0, 7) !== TM.m) tmSet(+ds.slice(0, 4), ds.slice(0, 7));")
rep("  if (T.ax) { var keep = sc.scrollLeft; buildTrack(); sc.scrollLeft = keep; focusId = null; update(); }", "  if (DL.sw) { tmFilters(); drawDial(); tmLeft(); }")
i = s.index('function voiceMarks(h, laneTop, laneH) {'); j = s.index('function mediaHtml(files) {')
s = s[:i] + s[j:]

# copy, startup
rep("""  var kn = t('kn'), kv = [[2026 - 1939, kn.years, '#linea'], [EV.length, kn.ev, '#linea'], [D.gtotal || GA.length, kn.po, '#grupo'], [D.cm ? D.cm.t : 0, kn.cm, '#w-cmts'], [CH.length, kn.ch, '#personas']];\n""", '')
rep("""  $('#keyNums').innerHTML = kv.filter(function (x) { return x[0]; }).map(function (x) { return '<li><a href="' + x[2] + '"><b class="num">' + fmt(x[0]) + '</b><span>' + esc(x[1]) + '</span></a></li>'; }).join('');\n""", '')
rep("""  $('[data-t="lineSub"]').textContent = t('lineSub')(EV.length);\n""", '')
i = s.index("  $('#tlLegend').innerHTML = "); j = s.index('\n', i)
s = s[:i] + s[j + 1:]
i = s.index('function renderAll(keepDate) {'); j = s.index("$('#lang').addEventListener('click'", i)
s = s[:i] + """function renderAll() {
  TIPS = {};
  applyCopy(); buildPeople(); renderVoces(); tmBuild();
  if (!sbox.hidden) runSearch();
}
""" + s[j:]
rep("renderAll(true); });\nvar themes", "renderAll(); });\nvar themes")
i = s.index("window.addEventListener('resize', function () { clearTimeout(rT);"); j = s.index('\n', i)
s = s[:i] + "window.addEventListener('resize', function () { clearTimeout(rT); rT = setTimeout(function () { glyph.size(); }, 160); });" + s[j:]
rep("if (navIo) ['linea', 'grupo', 'eras', 'personas', 'aportes'].forEach", "if (navIo) ['viaje', 'personas', 'aportes'].forEach")
rep("""glyph.size(); glyph.set('1939');
renderAll(false);
if (location.hash && own(BY, location.hash.slice(1))) openItem(location.hash.slice(1));""",
"""(function () { // #y1998 opens a year, #m2019-10 a month
  var h = (location.hash || '').slice(1), m = /^m(\\d{4})-(\\d{2})$/.exec(h), y = /^y(\\d{4})$/.exec(h);
  if (m && GMY[m[1] + '-' + m[2]]) { TM.y = +m[1]; TM.m = m[1] + '-' + m[2]; } else if (y && +y[1] >= Y0 && +y[1] <= Y1) TM.y = +y[1];
  if (!TM.m && inGroup(TM.y)) TM.m = busiestMonth(TM.y);
})();
glyph.size(); glyph.set(String(TM.y));
renderAll();
if (location.hash && own(BY, location.hash.slice(1))) openItem(location.hash.slice(1));""")
rep("var KEYONLY = false, KEYS = Object.create(null);", "var KEYS = Object.create(null);")
rep("var GP = GA.filter(function (p) { var m = p.dt.slice(0, 7); return m >= '2019-04' && m <= '2020-01'; });\n", '')

# ---------- strings ----------
lines = open(os.path.join(D, 'strings.txt'), encoding='utf-8').read().split('\n')
es = []; en = []; cur = None
for l in lines:
    if l.startswith('ES:'): cur = es; l = l[3:]
    elif l.startswith('EN:'): cur = en; l = l[3:]
    if cur is not None and l.strip(): cur.append(l)
ai = s.index('var AS = {')
rep("var AS = {\n  es: {\n", "var AS = {\n  es: {\n" + '\n'.join(es) + '\n')
ei = s.index('\n  en: {\n', s.index('var AS = {'))
s = s[:ei] + '\n  en: {\n' + '\n'.join(en) + s[ei + len('\n  en: {'):]
rep("lede: function () { return 'La Universidad del Atlántico de 1939 a hoy: lo que guardan el archivo y la prensa, lo que publicó y comentó su comunidad, y las personas que se repiten. Lo bueno y lo difícil.'",
    "lede: function () { return 'La Universidad del Atlántico de 1939 a hoy. Arrastra la aguja naranja por los años o dale a reproducir: abajo aparecen los hitos de ese año, sus personas y, desde 2017, lo que se publicó en el grupo, mes a mes y día por día.'")
rep("lede: function () { return 'The Universidad del Atlántico from 1939 to today: what archives and the press keep, what its community posted and commented, and the people who keep coming up. The good and the hard.'",
    "lede: function () { return 'The Universidad del Atlántico from 1939 to today. Drag the orange needle through the years or press play: below you get that year’s milestones, its people and, from 2017, what the group posted, month by month and day by day.'")
rep("showOnLine: 'Ver en la línea'", "showOnLine: 'Ver ese año'")
rep("showOnLine: 'Show on the timeline'", "showOnLine: 'See that year'")

open(os.path.join(P, 'template.html'), 'w', encoding='utf-8').write(s)
open(os.path.join(P, 'unslop.css'), 'w', encoding='utf-8').write(s[s.index('/* Layout:'):s.index('</style>')])
print('patched: template', len(src), '->', len(s))
