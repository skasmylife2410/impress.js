"""Analyse every comment in the Consejo Académico workbook. Writes aggregates only (no comment text, no names).
Usage: python3 -I extract_comments.py <workbook.xlsx> <out_dir>
Each comment gets one kind (first rule that matches) plus independent flags.
"""
import sys, os, re, json, collections, unicodedata, openpyxl
from datetime import datetime

SRC, OUT = sys.argv[1], sys.argv[2]
MENTION = re.compile(r"'?@\[\d+:\d+:[^\]]{1,120}\]")
URL = re.compile(r'https?://|www\.', re.I)
LAUGH_TOK = re.compile(r'^(?:(?=[a-z]*(?:ja|ha|je|js|ji|aj|xd))[jahesixdk]{3,}|x+d+|v|lol|lmao)$', re.I)
LAUGH_EMO = set('😂🤣😹😆😅😁😄😃😀')
EMOJI = re.compile('[\U0001F000-\U0001FAFF☀-➿⬀-⯿️‍\U0001F3FB-\U0001F3FF♥❤]')
INSULT = re.compile(r'\b(hp|hpta|hijueputa|hijo ?e ?puta|malparid\w*|gonorrea\w*|idiota\w*|estupid\w*|imbecil\w*|lacra\w*|rata|ratas|mamert\w*|paraco\w*|basura|payas\w*|perr[oa]s?|put[ao]s?|mierda\w*|careverga|cagad\w*|gueva\w*|huevon\w*|pendej\w*|bruto|bruta|brutos|brutas|ignorante\w*)\b')
ACCUSE = re.compile(r'\b(corrupt\w*|ladron\w*|robo|robos|robar\w*|roban|robaron|delincuente\w*|bandid\w*|terrorist\w*|vandal\w*|mafia\w*|clan)\b')
SUPPORT = re.compile(r'\b(gracias|grax|felicitaciones|felicidades|bendicion\w*|de acuerdo|asi es|exacto|totalmente|apoyo|fuerza|exitos|bien dicho|tiene razon|tienes razon|x2|amen|dios te bendiga|orgullo|hermos[oa]|que bonito|que lindo|te quiero|te amo)\b')
FOLLOW = re.compile(r'^(?:[.·,\s]+|pendiente\w*|up|sigo|siguiendo|aqui|aki)$')
QWORD = re.compile(r'^(?:que|cuando|donde|como|cual|cuales|quien|quienes|por que|alguien sabe|saben|sabes)\b')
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
def parse(d):
    if hasattr(d, 'isoformat'): return d
    try: return datetime.fromisoformat(str(d))
    except Exception: return None

KINDS = ['vacio', 'seguir', 'etiqueta', 'risa', 'emoji', 'enlace', 'insulto', 'pregunta', 'apoyo', 'opinion', 'breve']
def classify(text):
    raw = text or ''
    ments = len(MENTION.findall(raw))
    rest = MENTION.sub(' ', raw).strip().strip("'")
    n = norm(rest)
    words = re.findall(r'[a-zñ0-9]+', n)
    emo = EMOJI.findall(rest)
    laughs = [w for w in words if LAUGH_TOK.match(w)] + [e for e in emo if e in LAUGH_EMO]
    flags = {'mencion': ments > 0, 'risa': bool(laughs), 'insulto': bool(INSULT.search(n)), 'acusa': bool(ACCUSE.search(n)), 'pregunta': '?' in rest or bool(QWORD.match(n)), 'enlace': bool(URL.search(rest))}
    if not raw.strip(): k = 'vacio'
    elif not words and not emo and not ments: k = 'seguir' if FOLLOW.match(n.strip()) or not n.strip() else 'breve'
    elif FOLLOW.match(n.strip()) and not ments: k = 'seguir'
    elif ments and len([w for w in words if not LAUGH_TOK.match(w)]) <= 6: k = 'etiqueta'
    elif laughs and len([w for w in words if not LAUGH_TOK.match(w)]) <= 3: k = 'risa'
    elif emo and not words: k = 'emoji'
    elif flags['enlace']: k = 'enlace'
    elif flags['insulto']: k = 'insulto'
    elif flags['pregunta']: k = 'pregunta'
    elif SUPPORT.search(n) and len(words) <= 12: k = 'apoyo'
    elif len(words) >= 12: k = 'opinion'
    else: k = 'breve'
    tp = None
    if k in ('opinion', 'pregunta', 'insulto', 'apoyo', 'breve', 'enlace'):
        tp = next((key for key, rx in TOPICS if rx.search(n)), 'campus')
    return k, flags, len(words), tp

wb = openpyxl.load_workbook(SRC, read_only=True, data_only=True)
PERMA = re.compile(r'/permalink/(\d+)')
Y = collections.defaultdict(lambda: {'n': 0, 'k': collections.Counter(), 'f': collections.Counter(), 'tp': collections.Counter(), 'delay': [], 'hour': collections.Counter(), 'words': 0})
M = collections.Counter(); per_post = collections.Counter(); post_kinds = collections.defaultdict(collections.Counter); post_insult = collections.Counter()
late = 0; total = 0; bad = 0
for ws in wb.worksheets:
    if not ws.title.endswith('comments'): continue
    rows = ws.iter_rows(values_only=True); head = next(rows); H = {h: i for i, h in enumerate(head)}
    for r in rows:
        pd, cd = parse(r[H['post_date']]), parse(r[H['comment_date']])
        m = PERMA.search(str(r[H['post_url']] or ''))
        if not pd or not cd or not m: bad += 1; continue
        pid = 'g' + m.group(1); total += 1
        k, flags, nw, tp = classify(r[H['comment_text']] if isinstance(r[H['comment_text']], str) else '')
        y = Y[cd.strftime('%Y')]; y['n'] += 1; y['k'][k] += 1; y['words'] += nw
        for f, v in flags.items():
            if v: y['f'][f] += 1
        if tp: y['tp'][tp] += 1
        dmin = (cd - pd).total_seconds() / 60
        if dmin >= 0: y['delay'].append(dmin)
        if dmin > 60 * 24 * 365: late += 1
        y['hour'][cd.hour] += 1
        M[cd.strftime('%Y-%m')] += 1
        per_post[pid] += 1; post_kinds[pid][k] += 1
        if flags['insulto']: post_insult[pid] += 1

def pct(a, q):
    if not a: return None
    a = sorted(a); return round(a[min(len(a) - 1, int(len(a) * q))], 1)
out = {'total': total, 'skipped': bad, 'late_over_1y': late, 'kinds': KINDS, 'years': {}, 'months': dict(sorted(M.items())), 'posts_with_comments': len(per_post)}
for yk, y in sorted(Y.items()):
    d = y['delay']
    out['years'][yk] = {'n': y['n'], 'k': dict(y['k']), 'f': dict(y['f']), 'tp': dict(y['tp']), 'words_avg': round(y['words'] / max(1, y['n']), 1),
        'delay_median_min': pct(d, .5), 'delay_p90_min': pct(d, .9), 'within_1h': round(sum(1 for x in d if x <= 60) / max(1, len(d)), 3), 'within_1d': round(sum(1 for x in d if x <= 1440) / max(1, len(d)), 3),
        'hour': [y['hour'][h] for h in range(24)]}
# posts that drew the most insults (share of their comments), with at least 30 comments analysed
hot = sorted(((pid, post_insult[pid] / per_post[pid], per_post[pid]) for pid in post_insult if per_post[pid] >= 30), key=lambda x: -x[1])[:15]
out['insult_posts'] = [{'id': p, 'share': round(s, 3), 'n': n} for p, s, n in hot]
# posts whose comments are mostly tags (people calling friends to see it)
tagged = sorted(((pid, post_kinds[pid]['etiqueta'] / per_post[pid], per_post[pid]) for pid in per_post if per_post[pid] >= 30), key=lambda x: -x[1])[:15]
out['tag_posts'] = [{'id': p, 'share': round(s, 3), 'n': n} for p, s, n in tagged]
argued = sorted(((pid, (post_kinds[pid]['opinion'] + post_kinds[pid]['pregunta']) / per_post[pid], per_post[pid]) for pid in per_post if per_post[pid] >= 50), key=lambda x: -x[1])[:15]
out['argued_posts'] = [{'id': p, 'share': round(s, 3), 'n': n} for p, s, n in argued]
os.makedirs(OUT, exist_ok=True)
json.dump(out, open(os.path.join(OUT, 'comments_agg.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('comments', total, 'skipped', bad, 'years', list(out['years']))
