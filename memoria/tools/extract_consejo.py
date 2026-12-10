"""Extract the Consejo Académico group workbook (all years) into compact JSON for Memoria.
Usage: python3 -I extract_consejo.py <workbook.xlsx> <out_dir>
Writes: posts.jsonl (every post, cleaned), months.json (monthly totals). No author or commenter names exist in the source;
tagged people (@[id:..:Name]) are replaced with "[mención]". Phone/email/ID redaction happens later in build.js.
"""
import sys, os, re, json, collections, openpyxl, unicodedata

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
MENTION = re.compile(r'@\[\d+:\d+:[^\]]{1,120}\]')
PERMA = re.compile(r'/permalink/(\d+)')
LAUGH = re.compile(r'\b(?:a?ja(?:ja)+j?|je(?:je)+|xd+|jsjs\w*)\b', re.I)

def norm(s):
    s = unicodedata.normalize('NFD', s.lower())
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn')

# topic by keywords, first match wins (protest before governance before money before academics)
TOPICS = [
    ('paro', r'\b(paro|paros|asamblea|asambleas|tropel|tropeles|capucho|capuchos|esmad|marcha|marchas|protesta|bloqueo|cese de actividades|huelga|toma de|tomaron|plantón|planton|movilizaci)'),
    ('gobierno', r'\b(rector|rectora|rectoria|consejo superior|consejo academico|decano|decana|vicerrector|estatuto|eleccion de rector|designacion|representante estudiantil|consulta)'),
    ('finanzas', r'\b(presupuesto|recursos|financiacion|deuda|matricula cero|gratuidad|millones|pago|pagar|recibo|volante|reembolso|subsidio|beca|becas)'),
    ('politica', r'\b(petro|uribe|duque|gobernador|gobernacion|alcalde|alcaldia|senador|congreso|candidato|campana|ministro|ministra|presidente de la republica)'),
    ('grados', r'\b(grado|grados|graduacion|graduandos|toga|diploma|egresado|egresados)\b'),
    ('academia', r'\b(semestre|clase|clases|profesor|profesora|profesores|docente|docentes|nota|notas|parcial|parciales|examen|horario|horarios|inscripcion|inscripciones|calendario|materia|materias|campus virtual|sicvi|admision|admitidos|cupos|programa)'),
]
TOPICS = [(k, re.compile(r)) for k, r in TOPICS]
def topic(text):
    t = norm(text or '')
    for k, rx in TOPICS:
        if rx.search(t): return k
    return 'campus'

KIND = {'': ('texto', False), 'entshare': ('texto', True), 'entfbgrouppostvideo': ('video', False)}
def kind(mt):
    mt = (mt or '').strip()
    if mt in KIND: return KIND[mt]
    if 'photo' in mt: return ('foto', False)
    if 'video' in mt: return ('video', False)
    return ('texto', mt not in ('', None))

def clean(s):
    if not isinstance(s, str): return ''
    s = MENTION.sub('[mención]', s)
    s = re.sub(r'[ \t]+', ' ', s).strip()
    return s

wb = openpyxl.load_workbook(SRC, read_only=True, data_only=True)
MON = {m: i + 1 for i, m in enumerate(['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'])}
agg = collections.defaultdict(lambda: {'n': 0, 'lk': 0, 'cm': 0, 'tp': collections.Counter(), 'k': collections.Counter(), 'laugh': 0, 'text': 0, 'hw': collections.Counter()})
seen, out, bad = set(), open(os.path.join(OUT, 'posts.jsonl'), 'w', encoding='utf-8'), 0
for ws in wb.worksheets:
    if ws.title.endswith('comments'): continue
    rows = ws.iter_rows(values_only=True); head = next(rows)
    H = {h: i for i, h in enumerate(head)}
    for r in rows:
        try:
            d = r[H['date_user_local']]
            ds = d.isoformat() if hasattr(d, 'isoformat') else str(d)
            m = PERMA.search(str(r[H['post_url']] or ''))
            if not m or not re.match(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}', ds): bad += 1; continue
            pid = 'g' + m.group(1)
            if pid in seen: continue
            seen.add(pid)
            tx = clean(r[H['content']]); k, sh = kind(r[H['media_type']])
            lk, cm = int(r[H['react_count']] or 0), int(r[H['comment_count']] or 0)
            p = {'id': pid, 'dt': ds[:10] + ' ' + ds[11:16], 'lk': lk, 'cm': cm, 'rk': int(r[H['rank']] or 0), 'k': k, 'sh': sh, 'tp': topic(tx), 'tx': tx, 'url': 'https://www.facebook.com/groups/ConsejoAcademicoUnialtantico/permalink/' + m.group(1) + '/'}
            out.write(json.dumps(p, ensure_ascii=False) + '\n')
            a = agg[ds[:7]]; a['n'] += 1; a['lk'] += lk; a['cm'] += cm; a['tp'][p['tp']] += 1; a['k'][('share' if sh else k)] += 1
            if tx: a['text'] += 1
            if tx and LAUGH.search(tx): a['laugh'] += 1
        except Exception as e:
            bad += 1
out.close()
months = {m: {'n': a['n'], 'lk': a['lk'], 'cm': a['cm'], 'tp': dict(a['tp']), 'k': dict(a['k']), 'laugh': a['laugh'], 'text': a['text']} for m, a in sorted(agg.items())}
json.dump(months, open(os.path.join(OUT, 'months.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('posts', len(seen), 'skipped', bad, 'months', len(months), 'from', min(months), 'to', max(months))
