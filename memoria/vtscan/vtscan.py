#!/usr/bin/env python3
"""VirusTotal scan for Memoria Uniatlántico contributions (aportes).

Run in three steps around the artifact tools:
  1. ArtifactData list  envios + estado  --out_dir DUMP           (as the archive admin)
     python3 -I vtscan.py plan DUMP > plan.json                    (prints the asset ids to fetch)
  2. Artifact read  paths=[asset ids]  out_dir=BLOBS              (fetches the stored copies)
     python3 -I vtscan.py scan plan.json BLOBS OUT                 (hashes the real bytes, asks VirusTotal)
  3. ArtifactData batch: for each OUT/<uid>.json, update estado/<uid> (if_version from OUT/manifest.json)

Privacy: by default only SHA-256 fingerprints go to VirusTotal. A whole file is uploaded only when the
admin pressed "Analizar el archivo completo" on the page (estado/<uid>.vtpide), and only for PDFs and videos.
The API key is never read here: the session's network proxy adds it to requests for www.virustotal.com.
Free public API: 4 requests a minute, 500 a day, non-commercial use. This script waits 15.5 s between calls.
"""
import glob, hashlib, json, os, re, subprocess, sys, time
from datetime import datetime, timedelta, timezone

VT = 'https://www.virustotal.com/api/v3'
GAP = 15.5            # seconds between VirusTotal calls (4 a minute)
MAX_CALLS = 120       # per run, well under the 500-a-day quota
RECHECK_DAYS = 3      # re-ask about files VirusTotal did not know, in case someone uploaded them since
ID_RE = re.compile(r'^[A-Za-z0-9_-]{8,80}$')
SHA_RE = re.compile(r'^[0-9a-f]{64}$')
UID_RE = re.compile(r'^[A-Za-z0-9_\-.~:@+]{1,200}$')
_last = [0.0]
calls = [0]


def now():
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def load_doc(path):
    """ArtifactData out_dir files: accept a bare document or a {data, version} wrapper."""
    with open(path, encoding='utf-8') as f:
        d = json.load(f)
    if isinstance(d, dict) and isinstance(d.get('data'), dict) and ('version' in d or 'id' in d):
        return d['data'], d.get('version')
    return (d if isinstance(d, dict) else {}), None


def load_col(dump, name):
    out = {}
    for p in glob.glob(os.path.join(dump, name, '*.json')):
        uid = os.path.basename(p)[:-5]
        if UID_RE.match(uid):
            out[uid] = load_doc(p)
    return out


def older(stamp, days):
    try:
        t = datetime.strptime(str(stamp)[:19], '%Y-%m-%dT%H:%M:%S').replace(tzinfo=timezone.utc)
    except ValueError:
        return True
    return datetime.now(timezone.utc) - t > timedelta(days=days)


def plan(dump):
    envios, estado = load_col(dump, 'envios'), load_col(dump, 'estado')
    items = []
    for uid, (env, _) in sorted(envios.items()):
        st = estado.get(uid, ({}, None))[0]
        sts, vt, pide = st.get('aportes') or {}, st.get('vt') or {}, st.get('vtpide') or {}
        for ap in env.get('aportes') or []:
            if not isinstance(ap, dict):
                continue
            s = (sts.get(ap.get('k')) or {}).get('s', 'revision')
            if s != 'revision':
                continue
            for rec in ap.get('archivos') or []:
                fid = rec.get('id') if isinstance(rec, dict) else None
                if not fid or not ID_RE.match(fid):
                    continue
                tipo = rec.get('tipo')
                full = fid in pide and tipo in ('pdf', 'video')
                have = vt.get(fid) if isinstance(vt.get(fid), dict) else None
                need = (have is None
                        or (full and have.get('modo') != 'archivo')
                        or (have.get('r') in ('nuevo', 'error') and older(have.get('en'), RECHECK_DAYS)))
                if need:
                    items.append({'uid': uid, 'k': ap.get('k'), 'id': fid, 'tipo': tipo, 'full': full,
                                  'sha256': rec.get('sha256') if SHA_RE.match(str(rec.get('sha256') or '')) else '',
                                  'sha256s': rec.get('sha256s') if SHA_RE.match(str(rec.get('sha256s') or '')) else ''})
    return {'dump': os.path.abspath(dump), 'items': items, 'fetch': sorted({i['id'] for i in items})}


def curl(args, timeout=120):
    """One VirusTotal call through the proxy, paced to the free-tier rate."""
    wait = _last[0] + GAP - time.time()
    if wait > 0:
        time.sleep(wait)
    calls[0] += 1
    r = subprocess.run(['curl', '-sS', '-m', str(timeout), '-w', '\n%{http_code}'] + args, capture_output=True, text=True)
    _last[0] = time.time()
    body, _, code = r.stdout.rpartition('\n')
    try:
        return int(code), (json.loads(body) if body.strip() else {})
    except ValueError:
        return int(code or 0), {}


def stats_of(attrs):
    st = (attrs or {}).get('last_analysis_stats') or (attrs or {}).get('stats') or {}
    m, s = int(st.get('malicious', 0)), int(st.get('suspicious', 0))
    n = m + s + int(st.get('undetected', 0)) + int(st.get('harmless', 0))
    return m, s, n


def lookup(sha):
    code, j = curl([VT + '/files/' + sha])
    if code == 200:
        return ('found',) + stats_of(j.get('data', {}).get('attributes'))
    if code == 404:
        return ('unknown', 0, 0, 0)
    return ('error', 0, 0, 0)


def upload(path):
    code, j = curl(['-F', 'file=@' + path, VT + '/files'], timeout=300)
    aid = (j.get('data') or {}).get('id') if code == 200 else None
    if not aid:
        return ('error', 0, 0, 0)
    for _ in range(8):
        code, j = curl([VT + '/analyses/' + aid])
        a = (j.get('data') or {}).get('attributes') or {}
        if code == 200 and a.get('status') == 'completed':
            return ('found',) + stats_of(a)
    return ('error', 0, 0, 0)


def verdict(res):
    kind, m, s, n = res
    if kind == 'found':
        return 'alerta' if m else 'sosp' if s else 'limpio'
    return 'nuevo' if kind == 'unknown' else 'error'


RANK = {'alerta': 5, 'sosp': 4, 'distinto': 3, 'error': 2, 'nuevo': 1, 'limpio': 0}


def scan(plan_path, blobs, out):
    P = json.load(open(plan_path, encoding='utf-8'))
    estado = load_col(P['dump'], 'estado')
    os.makedirs(out, exist_ok=True)
    found = {os.path.basename(p).split('.')[0]: p for p in glob.glob(os.path.join(blobs, '**', '*'), recursive=True) if os.path.isfile(p)}
    results, done_full, log = {}, {}, []
    for it in P['items']:
        if calls[0] >= MAX_CALLS:
            log.append('stopped: call budget for this run reached'); break
        path = found.get(it['id'])
        if not path:
            log.append('%s %s: stored file not found, skipped' % (it['uid'], it['id'][:8])); continue
        data = open(path, 'rb').read()
        actual = hashlib.sha256(data).hexdigest()
        res = lookup(actual)
        modo = 'huella'
        if it['full'] and res[0] == 'unknown':
            res, modo = upload(path), 'archivo'
            done_full.setdefault(it['uid'], []).append(it['id'])
        elif it['full']:
            done_full.setdefault(it['uid'], []).append(it['id'])
            modo = 'archivo' if res[0] == 'found' else 'huella'
        r, m, s, n = verdict(res), res[1], res[2], res[3]
        # photos are stored redrawn, so also ask about the original the sender picked (fingerprint only)
        if it['tipo'] == 'foto' and it['sha256'] and it['sha256'] != actual:
            o = lookup(it['sha256']); ro = verdict(o)
            if RANK[ro] > RANK[r] and ro in ('alerta', 'sosp'):
                r, m, s, n = ro, o[1], o[2], o[3]
        if it['sha256s'] and it['sha256s'] != actual and RANK[r] < RANK['distinto']:
            r = 'distinto'
        entry = {'r': r, 'm': m, 's': s, 'n': n, 'modo': modo, 'sha': actual, 'en': now()}
        results.setdefault(it['uid'], {})[it['id']] = entry
        log.append('%s %s %s: %s (%d malicious, %d suspicious, %d engines)%s' % (it['uid'], it['tipo'], it['id'][:8], r, m, s, n, ' full file' if modo == 'archivo' else ''))
    manifest = []
    for uid, new in results.items():
        cur, ver = estado.get(uid, ({}, None))
        vt = dict(cur.get('vt') or {}); vt.update(new)
        pide = {k: v for k, v in (cur.get('vtpide') or {}).items() if k not in done_full.get(uid, [])}
        doc = {'vt': vt, 'vtpide': pide if pide else {'__delete__': True}}
        if ver is None and not cur:
            doc = {'aportes': {}, 'vt': vt}
        p = os.path.join(out, uid + '.json')
        json.dump(doc, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        manifest.append({'op': 'update' if (ver is not None or cur) else 'set', 'collection': 'estado', 'doc_id': uid, 'file_path': os.path.abspath(p), 'if_version': ver})
    json.dump(manifest, open(os.path.join(out, 'manifest.json'), 'w'), indent=1)
    print('\n'.join(log) or 'nothing to scan')
    print('VirusTotal calls this run:', calls[0])
    print('writes:', json.dumps(manifest))


if __name__ == '__main__':
    if len(sys.argv) >= 3 and sys.argv[1] == 'plan':
        print(json.dumps(plan(sys.argv[2]), indent=1))
    elif len(sys.argv) >= 5 and sys.argv[1] == 'scan':
        scan(sys.argv[2], sys.argv[3], sys.argv[4])
    else:
        print(__doc__); sys.exit(2)
