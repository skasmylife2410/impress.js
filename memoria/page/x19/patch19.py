# Patch 19 (v12): views, command bar, calendar, explorer, eras, lifelines, tours, the year game, threads.
# Applies the files in this folder to template.pre19.html and writes template.html and unslop.css.
import re, sys, os
D = os.path.dirname(os.path.abspath(__file__)); P = os.path.dirname(D)
rd = lambda n: open(os.path.join(D, n), encoding='utf-8').read()
src = open(os.path.join(P, 'template.pre19.html'), encoding='utf-8').read()
s = src
def rep(a, b, n=1):
    global s
    c = s.count(a)
    if c != n: sys.exit('expected %d, found %d: %r' % (n, c, a[:100]))
    s = s.replace(a, b)
def line(prefix, fn):
    """replace the one line that starts with prefix (after indentation) with fn(line)"""
    global s
    ls = s.split('\n'); hit = [i for i, l in enumerate(ls) if l.lstrip().startswith(prefix)]
    if len(hit) != 1: sys.exit('line: expected 1, found %d: %r' % (len(hit), prefix[:80]))
    ls[hit[0]] = fn(ls[hit[0]]); s = '\n'.join(ls)

# ---------- head ----------
i = s.index('<meta name="claude:search"'); j = s.index('>', i)
s = s[:i] + '<meta name="claude:search" content="A public memory of a Colombian university, 1939 to 2026, that works like an app. Travel with a year dial, open any day on a calendar, search every post of the student group and see words rise and fall over time, compare seven eras, take guided tours or play guess the year. Dark navy with dot-matrix numerals; a timeline, archive explorer or time machine."' + s[j:]

# ---------- markup ----------
rep('<a href="#viaje" data-t="navTrip">Viaje</a><a href="#personas" data-t="navPeople">Personas</a><a href="#aportes" data-t="navAportes" hidden>Aportes</a>',
    '<a href="#viaje" data-view="viaje" data-t="navTrip">Viaje</a><a href="#calendario" data-view="calendario" data-t="navCal">Calendario</a><a href="#explorar" data-view="explorar" data-t="navEx">Explorar</a><a href="#eras" data-view="eras" data-t="navEras">Eras</a><a href="#personas" data-view="personas" data-t="navPeople">Personas</a><a href="#aportes" data-view="aportes" data-t="navAportes" hidden>Aportes</a>')
rep('      <div class="tmbody">\n', rd('viaje-extra.html') + '      <div class="tmbody">\n')
rep('  <section id="personas">', rd('sections.html') + '  <section id="personas" class="off">')
rep('      <div class="rows" id="peopleCards"></div>', rd('personas-extra.html') + '      <div class="rows" id="peopleCards"></div>')
rep('<section id="aportes" hidden>', '<section id="aportes" class="off" hidden>')
rep('<div class="sres" id="sres"><div class="wrap" id="sresIn"></div></div>', '<div class="sres" id="sres"><div class="wrap" id="cmdActs"></div><div class="wrap" id="sresIn"></div></div>')

# ---------- CSS ----------
a = s.index('/* Layout:'); b = s.index('</style>')
s = s[:b].rstrip('\n') + '\n' + rd('x.css') + s[b:]

# ---------- JS: hooks in the existing code ----------
line("dialDyn(); tmLeft(); tmRight();", lambda l: l.replace('dialDyn(); tmLeft(); tmRight();', 'dialDyn(); tmLeft(); tmRight(); xAfterYear();'))
line("h.push('<p class=\"hint\">' + esc(t('tmMonthsHint')) + '</p>');", lambda l: l + "\n  if (X.sigY && X.sigY[y]) h.push(sigLine(t('tmWordsY')(y), X.sigY[y]));")
line("if (pk && pk.v) h.push('<p class=\"tmpeak\">'", lambda l: l + "\n  if (X.sigM && X.sigM[ym]) h.push(sigLine(t('tmWordsM'), X.sigM[ym]));")
line("h.push('<p class=\"hint\" id=\"tmCount\" role=\"status\"></p>", lambda l: "  h.push(tmFmtChips(ym));\n" + l)
line("ps = ps.filter(function (p) { return (!TM.f || p.g === TM.f)", lambda l: l.replace("(!TM.f || p.g === TM.f) &&", "(!TM.f || p.g === TM.f) && (TM.fmt < 0 || pfmt(p) === TM.fmt) &&"))
line("list.innerHTML = shown.map(function (p) { return tmRow(p,", lambda l: l.replace("t('tmReact')(fmt(p.lk || 0), fmt(p.cm || 0))", "fmtLead(p) + t('tmReact')(fmt(p.lk || 0), fmt(p.cm || 0))"))
line("else if (b.hasAttribute('data-year')) { stopPlay(); tmSet(", lambda l: re.sub(r"if \(b\.hasAttribute\('data-scroll'\)\) \$\('#viaje'\)\.scrollIntoView\(\{[^}]*\}\);", "if (VIEW !== 'viaje' || b.hasAttribute('data-scroll')) goViaje(); if (!panel.hidden) closePanel();", l))
if "goViaje(); if (!panel.hidden) closePanel();" not in s: sys.exit('data-year hook')
rep("  $('#viaje').scrollIntoView({ behavior: RM.matches ? 'auto' : 'smooth' });\n});", "  goViaje();\n});")
rep("TM.hashT = setTimeout(function () { if (!panel.hidden) return;", "TM.hashT = setTimeout(function () { if (!panel.hidden || VIEW !== 'viaje') return;")
line("var raw = q.value.trim(), nq = norm(raw), toks =", lambda l: "  $('#cmdActs').innerHTML = cmdHtml(q.value);\n" + l)
rep("  if (r[4] === 3) p.sh = true;", "  if (r[4] === 3) p.sh = true;\n  if (typeof r[7] === 'string' && /^\\d{5,25}$/.test(r[7])) p.fb = r[7];")
i = s.index('function loadMonth(ym) {'); j = s.index('function dayPosts(ds) {')
s = s[:i] + """function loadMonth(ym) {
  if (GMON[ym]) return Promise.resolve(GMON[ym]);
  if (GMON_P[ym]) return GMON_P[ym];
  return (GMON_P[ym] = loadRows(ym).then(function (R) { GMON[ym] = R.rows.map(function (r) { return rowPost(ym, r); }).filter(Boolean); if (R.err) GMON[ym].err = true; return GMON[ym]; }));
}
""" + s[j:]
rep("  h.push(weekStrip(ds));", "  h.push(weekStrip(ds));\n  h.push(dayHours(dayPosts(ds)));")
line("if (ps.length || extra.length) h.push('<div><div class=\"mono muted\">' + esc(t('dayPosts')", lambda l: "  h.push(dayList(ps, extra));")
line("if (aps.length) h.push('<div><div class=\"mono muted\">' + esc(t('dayVoces'))", lambda l: "  h.push(dayYears(ds));\n" + l)
rep("  dayIn.value = ds; openItem('day:' + ds, from); dayOpen = true;", "  if (CURDAY !== ds) { DAYF = null; DAYN = 30; }\n  dayIn.value = ds; openItem('day:' + ds, from); dayOpen = true;")
rep("    } else if (x.kind === 'ch') {", "      html += postExtras(x);\n    } else if (x.kind === 'ch') {")
rep("  $('#pclose').focus({ preventScroll: true });\n}", "  $('#pclose').focus({ preventScroll: true });\n  if (x && x.kind === 'po') postAfter(x);\n}")
rep("  applyCopy(); buildPeople(); renderVoces(); tmBuild();", "  applyCopy(); buildPeople(); renderVoces(); tmBuild(); xRender();")
rep("glyph.size(); glyph.set(String(TM.y));\nrenderAll();\nif (location.hash && own(BY, location.hash.slice(1))) openItem(location.hash.slice(1));",
    "var h0 = (location.hash || '').slice(1);\nglyph.size(); glyph.set(String(TM.y));\nrenderAll();\nsetView('viaje', true, true);\nif (h0 && !/^[ym]\\d/.test(h0)) routeHash(h0);")
# the nav follows the view now, not the scroll position
i = s.index("var navIo = 'IntersectionObserver' in window"); j = s.index('\n', i); s = s[:i] + s[j + 1:]
i = s.index("if (navIo) ['viaje', 'personas', 'aportes']"); j = s.index('\n', i); s = s[:i] + s[j + 1:]
if 'navIo' in s: sys.exit('navIo left')

# the new code goes just before the static copy, after everything it calls is defined
rep('/* ---------- static copy, hero, footer ---------- */', rd('a.js') + '\n' + rd('b.js') + '\n' + rd('c.js') + '\n/* ---------- static copy, hero, footer ---------- */')

# ---------- strings ----------
es = []; en = []; cur = None
for l in rd('strings.txt').split('\n'):
    if l.startswith('ES:'): cur = es; l = l[3:]
    elif l.startswith('EN:'): cur = en; l = l[3:]
    if cur is not None and l.strip(): cur.append(l)
rep("var AS = {\n  es: {\n", "var AS = {\n  es: {\n" + '\n'.join(es) + '\n')
ei = s.index('\n  en: {\n', s.index('var AS = {'))
s = s[:ei] + '\n  en: {\n' + '\n'.join(en) + s[ei + len('\n  en: {'):]
rep("sNote: 'La búsqueda cubre hitos, publicaciones, menciones (@nombre), personas y documentos. Los comentarios de cada publicación se sumarán cuando lleguen sus exportaciones.'",
    "sNote: 'También puedes escribir una fecha («31 oct 2019», «octubre 2019», «1998») para ir a ese día, mes o año, o una palabra para buscarla en todas las publicaciones del grupo.'")
rep("sNote: 'Search covers milestones, posts, mentions (@name), people and documents. Each post’s comments will be added when their exports arrive.'",
    "sNote: 'You can also type a date (“31 oct 2019”, “October 2019”, “1998”) to go to that day, month or year, or a word to search it across every post of the group.'")
rep("Los autores aparecen como «Miembro del grupo», las etiquetas a personas se cambian por «[mención]» y se retiran teléfonos, correos y números de documento.'",
    "Los autores aparecen como «Miembro del grupo», las etiquetas a personas se cambian por «[mención]» y se retiran teléfonos, correos y números de documento. Las respuestas a cada publicación se muestran sin nombres; no se muestran las que contienen insultos o acusaciones a personas. Las fotos y los videos no están en el archivo: cada publicación enlaza a Facebook.'")
rep("Authors appear as “Group member”, tagged people become “[mention]” and phone numbers, emails and ID numbers are removed.'",
    "Authors appear as “Group member”, tagged people become “[mention]” and phone numbers, emails and ID numbers are removed. Replies to each post are shown without names; those with insults or accusations against people are left out. Photos and videos are not in the archive: each post links to Facebook.'")
rep("footMissT: 'Los comentarios del grupo, los meses de 2015–2018 y de 2020 en adelante, y el texto completo de varias notas de prensa que hoy se citan desde resúmenes de búsqueda.'",
    "footMissT: 'Las fotos y los videos del grupo (solo hay enlaces a Facebook), las respuestas que pasan de 100 por publicación o que ya fueron borradas, lo que se publicó en el grupo antes de junio de 2017 y el texto completo de varias notas de prensa.'")
rep("footMissT: 'The group’s comments, the months from 2015–2018 and from 2020 onwards, and the full text of several press articles now quoted from search summaries.'",
    "footMissT: 'The group’s photos and videos (only links to Facebook), replies beyond 100 per post or already deleted, what the group posted before June 2017, and the full text of several press articles.'")
rep("dayRank: function (r, n) { return 'Fue el día ' + r + ' de ' + n + ' por interacción en el grupo.'; }", "dayRank: function (r, n) { return 'Fue el día ' + fmt(r) + ' de ' + fmt(n) + ' por interacción en el grupo.'; }")
rep("dayRank: function (r, n) { return 'Day ' + r + ' of ' + n + ' by engagement in the group.'; }", "dayRank: function (r, n) { return 'Day ' + fmt(r) + ' of ' + fmt(n) + ' by engagement in the group.'; }")
s = s.replace(' No se publica ningún texto ni nombre.', '').replace(' No comment text or names are published.', '')
rep("lede: function () { return 'La Universidad del Atlántico de 1939 a hoy. Arrastra la aguja naranja por los años o dale a reproducir: abajo aparecen los hitos de ese año, sus personas y, desde 2017, lo que se publicó en el grupo, mes a mes y día por día.'",
    "lede: function () { return 'La Universidad del Atlántico de 1939 a hoy. Arrastra la aguja naranja por los años, abre cualquier día en el calendario, busca en todas las publicaciones del grupo o compara sus siete eras.'")
rep("lede: function () { return 'The Universidad del Atlántico from 1939 to today. Drag the orange needle through the years or press play: below you get that year’s milestones, its people and, from 2017, what the group posted, month by month and day by day.'",
    "lede: function () { return 'The Universidad del Atlántico from 1939 to today. Drag the orange needle through the years, open any day on the calendar, search every post of the group or compare its seven eras.'")

open(os.path.join(P, 'template.html'), 'w', encoding='utf-8').write(s)
open(os.path.join(P, 'unslop.css'), 'w', encoding='utf-8').write(s[s.index('/* Layout:'):s.index('</style>')])
print('patched: template', len(src), '->', len(s))
