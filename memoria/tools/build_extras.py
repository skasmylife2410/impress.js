"""Builds the extra data of the Memoria page from the CSV database of the group (posts-*.csv, comments-*.csv).
Usage: python3 -I build_extras.py <csv_dir> <out_dir>
Writes into <out_dir>:
  media.json     photo ids and formats per post, to link each post to its photo or video on Facebook
  hilos/*.json   the captured replies of each post, by month (large months in parts); see FILTER below
  words.json     how often each word of a 2,000-word vocabulary appears, month by month (posts + comments)
  extras.json    signature words per year and month, analysis per era and per year, thread file index
FILTER: replies are published without author names (the source has none), with tagged people, phone numbers,
emails and ID numbers removed. Replies that contain insults or accusations against people are left out and counted.
"""
import sys, os, re, csv, json, collections, unicodedata, math
from datetime import datetime

csv.field_size_limit(10 ** 9)
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(os.path.join(OUT, 'hilos'), exist_ok=True)

MENTION = re.compile(r"'?@\[\d+:\d+:[^\]]{1,120}\]")
RED = [
    (re.compile(r'(?:\+?57[\s.-]?)?\b3\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b'), '[teléfono retirado]'),
    (re.compile(r'[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63})*\.[A-Za-z]{2,24}'), '[correo retirado]'),
    (re.compile(r'\b(?:c\.\s?c\.?|cc|c[eé]dula(?: de ciudadan[ií]a)?|t\.\s?i\.?|tarjeta de identidad|pasaporte)\s*(?:n[oº°.]*\s*)?[:#]?\s*\d[\d.\s-]{4,16}\d', re.I), '[documento retirado]'),
    (re.compile(r'(?<![\w/=.-])\d{7,12}(?![\w/-])'), '[número retirado]'),
]
INSULT = re.compile(r'\b(hp|hpta|hijueputa\w*|hijo ?e ?puta|malparid\w*|gonorrea\w*|idiota\w*|estupid\w*|imbecil\w*|lacra\w*|rata|ratas|mamert\w*|paraco\w*|paramilitar\w*|guerriller\w*|basura|payas\w*|perr[oa]s?|put[ao]s?|mierda\w*|careverga|carechimba|cagad\w*|gueva\w*|huev[oó]n\w*|marica\w*|maric[oó]n\w*|pendej\w*|zorr[ao]s?|sapo|sapos|sapa|sapas|bobo|boba|bobos|bruto|bruta|brutos|ignorante\w*|inutil\w*|mediocre\w*|sinverguenza\w*|descarad\w*|vag[oa]s?|vagabund\w*|cerd[oa]s?|bestia\w*|animal|animales|asqueros\w*|ridicul\w*|verga|monda|culo\w*|coñ\w*)\b')
ACCUSE = re.compile(r'\b(corrupt\w*|ladron\w*|robo|robos|robar\w*|roban|robaron|robo|ratero\w*|delincuente\w*|bandid\w*|terrorist\w*|vandal\w*|mafia\w*|clan|violador\w*|violo|violacion\w*|acosador\w*|acosa|acoso|acosando|abusador\w*|abuso|abusa|asesin\w*|sicari\w*|narco\w*|estafador\w*|estafa\w*|pedofil\w*|morbos\w*|drogadict\w*|vicios[oa]s?|marihuaner\w*|infiel\w*|cachon\w*|cornud\w*|prostitu\w*|criminal\w*|cómplice\w*|complice\w*)\b')
LAUGH = re.compile(r'^(?:(?=[a-z]*(?:ja|ha|je|js|ji|aj|xd))[jahesixdk]{3,}|x+d+|lol|lmao)$')
STOP = set('''a al algo algun alguna algunas algunos ante antes aqui asi aun aunque bien cada casi como con contra cual cuales cuando de del desde donde dos el ella ellas ellos en entre era eran eres es esa esas ese eso esos esta estaba estaban estamos estan estar este esto estos fue fueron ha hace hacen hacer han hasta hay la las le les lo los mas me mi mis mismo mucho muy nada ni no nos nosotros o otra otras otro otros para pero poco por porque que quien quienes se sea ser si sido sin sobre solo son su sus tambien te tiene tienen todo todos tu tus un una uno unos usted ustedes va van ya yo esta estas hola buenas buenos dias tardes noches gracias favor alguien sabe saben puede pueden tengo tiene tienes quiero quiere pues entonces ahora siempre nunca tanto tan vez veces ahi alla aca cosa cosas dice dicen decir dijo creo cree verdad tambien igual toda todas hoy ayer manana cual esos esas aquel aquella mejor peor menos mayor parte tener hacer haber sera seria estoy estas estamos somos fui vamos voy vas ir van dar dan dio hizo hecho mismo misma mismos mismas donde quien cuales cuanto cuanta cuantos cuantas nuestra nuestro nuestras nuestros debe deben deberia tal tales segun mientras durante mediante ademas incluso apenas luego despues antes hacia aqui alli solo sola solos algun ningun ninguna ninguno cualquier cualquiera demas ambos sino pesar traves cuenta caso casos forma manera modo tipo vida gente persona personas mundo ano anos dia mes meses semana semanas hora horas momento tiempo lugar numero'''.split())
JUNK = set('http https www html htm mibextid blogspot link links wame bitly fbclid watch story stories permalink groups photo photos video videos share sharer utm source medium php index'.split())
STOP |= JUNK
# filler that says nothing about a period: kept out of the vocabulary. Names and nicknames of people who are not
# public figures are kept out too; that list is not in this repository: one word per line in <out_dir>/../drop.txt
DROP = set('uribestia mira cuidas vaina cule confirmo logrado celebralo buscas quinto puerta totalmente comienza respete'.split())
_private = os.path.join(OUT, os.pardir, 'drop.txt')
if os.path.exists(_private):
    with open(_private, encoding='utf-8') as _f: DROP |= set(w.strip().lower() for w in _f if w.strip() and not w.startswith('#'))
else: print('note: no private word list at', os.path.normpath(_private), '- names that are not public may reach the word lists', file=sys.stderr)
PUBLIC = set('prasca esmad petro uribe duque santos barranquilla atlantico colombia uniatlantico udea icetex sicvi mineducacion ministerio soledad cartagena bogota caribe facebook whatsapp instagram google zoom meet teams covid coronavirus pandemia bienestar admisiones dared ciudadela bellas artes sede norte centro sur suan sabanalarga char verano pumarejo elsa noguera icfes saber pro colciencias minciencias fecode aspu sintraunicol consejo superior academico virtual moodle classroom youtube twitter tiktok semana heraldo zonacero tropel junior carnaval navidad'.split())
TOPICS = [
    ('paro', r'\b(paro|paros|asamblea|asambleas|tropel|tropeles|capucho|capuchos|esmad|marcha|marchas|protesta|bloqueo|cese|huelga|toma|planton|movilizaci)'),
    ('gobierno', r'\b(rector|rectora|rectoria|consejo superior|decano|decana|vicerrector|estatuto|representante estudiantil|consulta|designacion)'),
    ('finanzas', r'\b(presupuesto|recursos|financiacion|deuda|matricula|gratuidad|millones|pago|pagar|recibo|volante|reembolso|subsidio|beca|becas|plata)'),
    ('politica', r'\b(petro|uribe|duque|gobernador|gobernacion|alcalde|alcaldia|senador|congreso|candidato|ministro|ministra|izquierda|derecha)'),
    ('grados', r'\b(grado|grados|graduacion|toga|diploma|egresado|egresados)\b'),
    ('academia', r'\b(semestre|clase|clases|profesor|profesora|profesores|docente|docentes|nota|notas|parcial|parciales|examen|horario|inscripcion|calendario|materia|materias|campus|admision|cupos|programa)'),
]
TOPICS = [(k, re.compile(r)) for k, r in TOPICS]

def norm(s):
    s = unicodedata.normalize('NFD', s.lower())
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn')
def red(s):
    for rx, to in RED: s = rx.sub(to, s)
    return s
def rows(names):
    for n in names:
        with open(os.path.join(SRC, n), newline='', encoding='utf-8-sig') as f:
            for r in csv.DictReader(f): yield r
def dt(s):
    try: return datetime.fromisoformat(s)
    except Exception: return None
def fmt_kind(mt):
    mt = (mt or '').strip()
    if not mt: return 0
    if 'photo' in mt: return 1
    if 'video' in mt: return 2
    return 3  # shared content and the few questions, files and albums, as in the page's month files
TOKEN = re.compile(r'[a-zñ]{4,}')
def tokens(text):
    out = set()
    for w in TOKEN.findall(norm(text)):
        if w in STOP or LAUGH.match(w) or len(w) > 18: continue
        out.add(w)
    return out

# ---------- posts ----------
posts = {}; media = {}; months = sorted(set())
mset = set()
fmt_m = collections.defaultdict(lambda: [0, 0, 0, 0])
df = collections.defaultdict(collections.Counter)   # term -> month -> texts that mention it
texts_m = collections.Counter()                     # texts (posts with text + comments with words) per month
caps = collections.Counter(); low = collections.Counter()
PROPER = re.compile(r'(?<![.!?¿¡\n]\s)(?<!^)\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{3,})\b')
WORDRAW = re.compile(r'\b([a-záéíóúñ]{4,})\b')
def count_case(text):
    for w in PROPER.findall(text): caps[norm(w)] += 1
    for w in WORDRAW.findall(text): low[norm(w)] += 1
for r in rows(['posts-1.csv', 'posts-2.csv']):
    pid = r['post_id']; ym = r['month_iso']; mset.add(ym)
    d = dt(r['date_user_local']); k = fmt_kind(r['media_type'])
    posts[pid] = {'ym': ym, 'd': d, 'k': k, 'v': int(r['total_interactions'] or 0), 'cm': int(r['comment_count'] or 0), 'tx': r['content'] or ''}
    fmt_m[ym][k] += 1
    m = re.search(r'[?&]fbid=(\d{5,25})', r['media_link'] or '')
    if m: media[pid] = m.group(1)
    tx = MENTION.sub(' ', r['content'] or '')
    if tx.strip():
        tk = tokens(tx)
        if tk:
            texts_m[ym] += 1
            for w in tk: df[w][ym] += 1
        count_case(tx)
months = sorted(mset)
json.dump(media, open(os.path.join(OUT, 'media.json'), 'w'))
print('posts', len(posts), 'photo links', len(media), 'months', len(months))

# ---------- comments: threads, words, tone ----------
threads = collections.defaultdict(dict)   # ym -> post_id -> [hidden, tagonly, [mins, text], ...]
tone = collections.defaultdict(lambda: collections.Counter())  # year -> counters
n_all = n_keep = n_hidden = n_tag = n_empty = 0
for r in rows(['comments-%d.csv' % i for i in range(1, 7)]):
    n_all += 1
    pid = r['post_id']; p = posts.get(pid)
    if not p: continue
    ym = p['ym']; raw = r['comment_text'] or ''
    body = MENTION.sub(' ', raw); nb = norm(body)
    words = re.findall(r'[a-zñ0-9]+', nb)
    tk = tokens(body)
    if tk:
        texts_m[ym] += 1
        for w in tk: df[w][ym] += 1
    count_case(body)
    y = ym[:4]; tone[y]['n'] += 1
    th = threads[ym].setdefault(pid, [0, 0])
    if not raw.strip(): n_empty += 1; continue
    if INSULT.search(nb) or ACCUSE.search(nb): th[0] += 1; n_hidden += 1; tone[y]['hidden'] += 1; continue
    if not words and not re.search(r'[^\s\W]|[\U0001F000-\U0001FAFF☀-➿]', body): th[1] += 1; n_tag += 1; continue
    text = re.sub(r'[ \t]+', ' ', MENTION.sub('[mención]', raw).replace('\ufffd', '')).strip().strip("'").strip()  # U+FFFD: a character the export could not read
    text = red(text)
    if len(text) > 600: text = text[:599].rsplit(' ', 1)[0] + '…'
    cd = dt(r['comment_date']); mins = -1
    if cd and p['d']: mins = max(0, int((cd - p['d']).total_seconds() // 60))
    th.append([mins, text]); n_keep += 1
print('comments', n_all, 'kept', n_keep, 'hidden (insults/accusations)', n_hidden, 'tag only', n_tag, 'empty', n_empty)

# thread files: months above ~380 KB are split in parts by post id
idx = {}; total = 0; nfiles = 0
for ym in months:
    th = threads.get(ym, {})
    for pid in th: th[pid] = th[pid][:2] + sorted(th[pid][2:], key=lambda c: (c[0] < 0, c[0]))
    blob = json.dumps(th, ensure_ascii=False, separators=(',', ':'))
    parts = max(1, math.ceil(len(blob.encode('utf-8')) / 380000))
    idx[ym] = parts
    for i in range(parts):
        sub = {pid: v for pid, v in th.items() if int(pid) % parts == i}
        b = json.dumps(sub, ensure_ascii=False, separators=(',', ':'))
        open(os.path.join(OUT, 'hilos', '%s%s.json' % (ym, '' if parts == 1 else '-%d' % i)), 'w', encoding='utf-8').write(b)
        total += len(b.encode('utf-8')); nfiles += 1
print('thread files', nfiles, '%.1f MB' % (total / 1048576))

# ---------- words: vocabulary and signature words ----------
tot = collections.Counter({w: sum(c.values()) for w, c in df.items()})
def proper(w):  # a word that is nearly always capitalised mid-sentence is a name; only public ones stay
    c, l = caps[w], low[w]
    return c >= 5 and c > 2.5 * l and w not in PUBLIC
vocab = [w for w, n in tot.most_common(6000) if n >= 60 and w not in DROP and not proper(w) and not INSULT.search(w) and not ACCUSE.search(w)][:2000]
allt = sum(texts_m.values())
words = {'months': months, 'texts': [texts_m[m] for m in months], 'w': {w: ','.join(str(df[w][m]) if df[w][m] else '' for m in months) for w in vocab}}
json.dump(words, open(os.path.join(OUT, 'words.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)  # sorted: the same input gives the same file
print('vocabulary', len(vocab), 'file %.0f KB' % (os.path.getsize(os.path.join(OUT, 'words.json')) / 1024))
years = sorted(set(m[:4] for m in months))
ty = collections.Counter();
for m in months: ty[m[:4]] += texts_m[m]
def signature(period_months, period_total, min_n, k):
    out = []
    for w in vocab:
        n = sum(df[w][m] for m in period_months)
        if n < min_n: continue
        rate = n / max(1, period_total); base = (tot[w] - n) / max(1, allt - period_total)
        out.append((math.log((rate + 1e-6) / (base + 1e-6)) * math.sqrt(n), w, n))
    out.sort(reverse=True)
    return [[w, n] for _, w, n in out[:k]]
sig_y = {y: signature([m for m in months if m[:4] == y], ty[y], 40, 8) for y in years}
sig_m = {m: [w for w, _ in signature([m], texts_m[m], 10, 4)] for m in months}

# ---------- analysis per year and per era ----------
ERAS = {'e6': ('2017', '2020'), 'e7': ('2021', '2026')}
def analyse(ms):
    ps = [p for p in posts.values() if p['ym'] in ms]
    f = [0, 0, 0, 0]; hours = [0] * 24; wd = [0] * 7; tp = collections.Counter(); withtx = 0
    days = collections.Counter()
    for p in ps:
        f[p['k']] += 1
        if p['d']: hours[p['d'].hour] += 1; wd[p['d'].weekday()] += 1; days[p['d'].strftime('%Y-%m-%d')] += p['v']
        if len(p['tx'].strip()) >= 40:
            withtx += 1; n = norm(p['tx']); t = 'campus'
            for k, rx in TOPICS:
                if rx.search(n): t = k; break
            tp[t] += 1
    vs = sorted(p['v'] for p in ps)
    top = sorted(((pid, p) for pid, p in posts.items() if p['ym'] in ms and p['tx'].strip()), key=lambda x: -x[1]['v'])[:6]
    ys = sorted(set(m[:4] for m in ms)); tn = collections.Counter()
    for y in ys: tn.update(tone[y])
    return {'n': len(ps), 'months': len(ms), 'v': sum(vs), 'med': vs[len(vs) // 2] if vs else 0, 'f': f, 'withtx': withtx, 'tp': dict(tp), 'hours': hours, 'wd': wd,
            'days': [[d, v] for d, v in days.most_common(5)], 'top': ['g' + pid for pid, _ in top], 'cmn': tn['n'], 'cmh': tn['hidden'],
            'photos': sum(1 for pid, p in posts.items() if p['ym'] in ms and pid in media), 'videos': f[2]}
era = {}
for e, (a, b) in ERAS.items():
    ms = [m for m in months if a <= m[:4] <= b]
    era[e] = analyse(set(ms)); era[e]['words'] = signature(ms, sum(texts_m[m] for m in ms), 80, 14)
year = {y: analyse(set(m for m in months if m[:4] == y)) for y in years}
extras = {'hilos': idx, 'sigY': sig_y, 'sigM': sig_m, 'era': era, 'year': year, 'fmtM': {m: fmt_m[m] for m in months},
          'cm': {'all': n_all, 'kept': n_keep, 'hidden': n_hidden, 'tag': n_tag}, 'vocab': len(vocab)}
json.dump(extras, open(os.path.join(OUT, 'extras.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('extras %.0f KB' % (os.path.getsize(os.path.join(OUT, 'extras.json')) / 1024))
for y in years: print(y, ' '.join(w for w, _ in sig_y[y]))
for e in era: print(e, ' '.join(w for w, _ in era[e]['words']))
