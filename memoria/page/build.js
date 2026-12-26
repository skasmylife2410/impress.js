const fs = require('fs'), path = require('path');
// Personal data that slipped into source texts is removed before anything is embedded in the page or its month files.
const RED = [
  [/(?:\+?57[\s.-]?)?\b3\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b/g, '[teléfono retirado]'],
  [/[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63})*\.[A-Za-z]{2,24}/g, '[correo retirado]'],
  [/\b(?:c\.\s?c\.?|cc|c[eé]dula(?: de ciudadan[ií]a)?|t\.\s?i\.?|tarjeta de identidad|pasaporte)\s*(?:n[oº°.]*\s*)?[:#]?\s*\d[\d.\s-]{4,16}\d/gi, '[documento retirado]']
];
let n = 0;
const red = (s) => { RED.forEach(([re, to]) => { s = s.replace(re, () => { n++; return to; }); }); return s; };
const cut = (s, k) => (s.length > k ? s.slice(0, k - 1).replace(/\s+\S*$/, '') + '…' : s);
const TEXT = ['tx', 'ti', 'ses', 'sen', 'es', 'en', 'fEs', 'fEn', 'cEs', 'cEn', 'des', 'den', 'roleEs', 'roleEn'];
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'data.json'), 'utf8'));
['events', 'posts', 'docs', 'chars'].forEach((k) => data[k].forEach((x) => TEXT.forEach((f) => { if (typeof x[f] === 'string') x[f] = red(x[f]); })));
delete data.words; // the repeated-words chart was removed

// ---- the Consejo Académico group, every month since June 2017 (workbook extracted by tools/extract_consejo.py) ----
const SRC = path.join(__dirname, '..', 'consejo', 'out', 'posts.jsonl');
const MONTHS_DIR = path.join(__dirname, 'grupo');
if (fs.existsSync(SRC)) {
  const TPS = ['campus', 'paro', 'academia', 'finanzas', 'gobierno', 'politica', 'grados'];
  const KS = ['texto', 'foto', 'video', 'share'];
  const inWindow = (ym) => ym >= '2019-04' && ym <= '2020-01'; // already in the page, curated: the top 100 of each month
  const have = new Set(data.posts.map((p) => p.id));
  const OUTD = path.join(__dirname, '..', 'consejo', 'out');
  const MEDIA = fs.existsSync(path.join(OUTD, 'media.json')) ? JSON.parse(fs.readFileSync(path.join(OUTD, 'media.json'), 'utf8')) : {}; // photo ids, from tools/build_extras.py
  const byMonth = new Map(), gday = {}, gclockY = {};
  for (const line of fs.readFileSync(SRC, 'utf8').split('\n')) {
    if (!line) continue;
    const p = JSON.parse(line), ym = p.dt.slice(0, 7), day = p.dt.slice(0, 10);
    p.tx = red(p.tx || '');
    if (!byMonth.has(ym)) byMonth.set(ym, []);
    byMonth.get(ym).push(p);
    const g = gday[day] || (gday[day] = [0, 0]); g[0]++; g[1] += p.lk + p.cm;
    const ck = gclockY[day.slice(0, 4)] || (gclockY[day.slice(0, 4)] = new Array(168).fill(0)); // the posting clock of each year, Monday first
    ck[((new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10))).getUTCDay() + 6) % 7) * 24 + +p.dt.slice(11, 13)]++;
  }
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const STOP = new Set('universidad atlantico estudiantes estudiante porque tambien siempre cuando donde puede pueden tienen tenemos hacer todos todas nuestra nuestro ustedes nosotros'.split(' '));
  const toks = (s) => new Set((norm(s).match(/[a-z]{6,}/g) || []).filter((w) => !STOP.has(w)));
  const dnum = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  const EVD = data.events.filter((e) => !e.o && /^\d{1,2}[ –-]/.test(e.des || '')).map((e) => ({ id: e.id, d: dnum(e.dt), t: toks(e.es + ' ' + (e.ses || '')) }));
  const linkEv = (p) => {
    const d = dnum(p.dt), pt = toks(p.tx); if (!pt.size) return '';
    const hit = EVD.filter((e) => d - e.d >= 0 && d - e.d <= 2 && [...e.t].some((w) => pt.has(w))).sort((a, b) => b.d - a.d)[0];
    return hit ? hit.id : '';
  };
  fs.mkdirSync(MONTHS_DIR, { recursive: true });
  const gm = [], extra = [];
  let fileBytes = 0;
  [...byMonth.keys()].sort().forEach((ym) => {
    const ps = byMonth.get(ym).sort((a, b) => (b.lk + b.cm) - (a.lk + a.cm));
    const tp = TPS.map(() => 0), tt = TPS.map(() => 0), ks = KS.map(() => 0); let lk = 0, cm = 0;
    ps.forEach((p) => { tp[Math.max(0, TPS.indexOf(p.tp))]++; if ((p.tx || '').length >= 40) tt[Math.max(0, TPS.indexOf(p.tp))]++; ks[p.sh ? 3 : Math.max(0, KS.indexOf(p.k))]++; lk += p.lk; cm += p.cm; });
    gm.push([ym, ps.length, lk, cm, tp, ks, tt]); // tt: topics of the posts with real text (40+ characters)
    // the whole month, for the day view: [permalink id, "DD HH:MM", reactions, comments, format, topic, text]
    const rows = ps.map((p) => { const r = [p.id.slice(1), p.dt.slice(8, 16), p.lk, p.cm, p.sh ? 3 : Math.max(0, KS.indexOf(p.k)), Math.max(0, TPS.indexOf(p.tp)), cut(p.tx, 400)]; if (MEDIA[p.id.slice(1)]) r.push(MEDIA[p.id.slice(1)]); return r; });
    const body = JSON.stringify(rows);
    fs.writeFileSync(path.join(MONTHS_DIR, ym + '.json'), body); fileBytes += body.length;
    if (inWindow(ym)) return;
    ps.slice(0, 20).forEach((p, i) => {
      if (have.has(p.id)) return;
      const o = { id: p.id, dt: p.dt, y: +ym.slice(0, 4), src: 'grupo', tp: p.tp, k: p.k, lk: p.lk, cm: p.cm, rk: i + 1, url: p.url, au: 'Miembro del grupo', ua: 0 };
      if (p.sh) o.sh = true;
      if (p.tx) { o.tx = cut(p.tx, 1200); o.ti = cut(p.tx.replace(/\s+/g, ' '), 90); }
      const ev = linkEv(p); if (ev) o.ev = ev;
      extra.push(o);
    });
  });
  data.posts = data.posts.concat(extra);
  data.posts.forEach((p) => { if (p.src === 'grupo' && MEDIA[p.id.slice(1)]) p.fb = MEDIA[p.id.slice(1)]; });
  data.gm = gm; data.gday = gday; data.gclockY = gclockY; data.gtotal = gm.reduce((s, m) => s + m[1], 0); data.grange = [gm[0][0], gm[gm.length - 1][0]];
  console.log('group: months', gm.length, 'posts', data.gtotal, 'added to page', extra.length, 'linked to events', extra.filter((p) => p.ev).length, 'month files', (fileBytes / 1048576).toFixed(1), 'MB');
}
// ---- what the comments are (tools/extract_comments.py: aggregates only, no text, no names) ----
const CM = path.join(__dirname, '..', 'consejo', 'out', 'comments_agg.json');
if (fs.existsSync(CM)) {
  const c = JSON.parse(fs.readFileSync(CM, 'utf8'));
  data.cm = { t: c.total, p: c.posts_with_comments, kinds: c.kinds, y: {} };
  Object.keys(c.years).forEach((y) => { const v = c.years[y]; data.cm.y[y] = [v.n, v.k, v.f, v.words_avg, v.within_1h, v.delay_median_min]; });
  console.log('comments:', c.total, 'on', c.posts_with_comments, 'posts');
}
// ---- v12 extras (tools/build_extras.py): signature words, era and year analysis, thread index; thread files and the word file sit next to the page ----
const XD = path.join(__dirname, '..', 'consejo', 'out');
if (fs.existsSync(path.join(XD, 'extras.json'))) {
  const x = JSON.parse(fs.readFileSync(path.join(XD, 'extras.json'), 'utf8'));
  Object.keys(x.year || {}).forEach((y) => { delete x.year[y].top; delete x.year[y].tp; });
  data.x = x;
  fs.mkdirSync(path.join(__dirname, 'hilos'), { recursive: true });
  let nb = 0; fs.readdirSync(path.join(XD, 'hilos')).forEach((f) => { fs.copyFileSync(path.join(XD, 'hilos', f), path.join(__dirname, 'hilos', f)); nb += fs.statSync(path.join(XD, 'hilos', f)).size; });
  fs.copyFileSync(path.join(XD, 'words.json'), path.join(__dirname, 'words.json'));
  console.log('extras: thread files', Object.values(x.hilos).reduce((a, b) => a + b, 0), (nb / 1048576).toFixed(1), 'MB; replies shown', x.cm.kept, 'left out', x.cm.hidden, 'vocabulary', x.vocab);
}
const d = JSON.stringify(data).replace(/<\//g, '<\\/');
const t = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
fs.writeFileSync(path.join(__dirname, 'Memoria.html'), t.replace('__DATA__', () => d));
console.log('redacted', n, 'bytes', fs.statSync(path.join(__dirname, 'Memoria.html')).size);
