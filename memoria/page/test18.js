// Tests for patch 18: the time machine. The dial, its filters, the year's two columns, the month → day drill-down,
// the month's post list (search, sort, lazy month files), linked charts, deep links, language, and the day view.
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const D = __dirname, MOCK = fs.readFileSync(path.join(D, 'mock.js'), 'utf8'), page = fs.readFileSync(path.join(D, 'auditpage.html'));
let fetched = [];
const srv = http.createServer((q, r) => {
  const m = q.url.match(/^\/grupo\/(\d{4}-\d{2})\.json$/);
  if (m) { fetched.push(m[1]); const f = path.join(D, 'grupo', m[1] + '.json'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'application/json' }); return r.end(fs.readFileSync(f)); }
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page);
});
const OPEN = (d) => { const b = document.createElement('button'); b.setAttribute('data-day', d); document.body.appendChild(b); b.click(); b.remove(); };
const CLICK = (sel) => { const el = document.querySelector(sel); if (!el) return false; el.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; };
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const data = JSON.parse(page.toString().match(/<script type="application\/json" id="memoria-data">([\s\S]*?)<\/script>/)[1].replace(/<\\\//g, '</'));
const TG = { gobierno: 'gob', politica: 'gob', paro: 'paro', conflicto: 'conf', academia: 'acad', sedes: 'acad', fundacion: 'acad', grados: 'acad', finanzas: 'fin', denuncias: 'den', campus: 'vida', juegos: 'vida', personal: 'vida' };
srv.listen(0, async () => {
  const url = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch();
  const init = { content: 'window.__MOCK_CFG={uid:"u_owner",level:"owner",store:{}};window.__storeBlob=async()=>{};window.__delBlob=async()=>{};\n' + MOCK };
  let ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }); await ctx.addInitScript(init);
  let p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  const year = () => p.$eval('#dial', (d) => +d.getAttribute('aria-valuenow'));
  const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => document.querySelector('#dial svg circle'), null, { timeout: 15000 }); const tl = Date.now() - t0;
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; }); await p.waitForTimeout(900);
  ok(tl < 6000, 'page and dial ready in ' + tl + ' ms');
  ok((await year()) === 2019 && /Prasca y los paros/.test(await p.textContent('#tmEra')), 'opens on 2019, «Prasca y los paros»');
  ok(/17 hitos en 2019/.test(await p.textContent('#tmLeft h3')), 'left column: 17 milestones in 2019');
  const sumChips = await p.$$eval('#tmTopics [data-tf]:not([data-tf=""]) .num', (x) => x.reduce((s, y) => s + +y.textContent, 0));
  ok(sumChips === data.events.length && data.events.length === 133, 'topic chips count every milestone: ' + sumChips);
  ok((await p.$$('#eraStrip [data-era]')).length === 7, 'seven era chips');
  ok(/104\.060/.test(await p.textContent('#footer')) && /345\.368/.test(await p.textContent('#footer')), 'footer source table counts 104.060 posts and 345.368 comments');
  // the month and its posts
  ok((await p.getAttribute('#tmRight [data-tm="2019-10"]', 'aria-pressed')) === 'true', 'the busiest month (oct 2019) is selected');
  await p.waitForTimeout(800);
  ok(fetched.includes('2019-10') && /1\.000 publicaciones guardadas/.test(await p.textContent('#tmCount')), 'oct 2019 month file loaded: ' + await p.textContent('#tmCount'));
  ok((await p.$$('#tmList .tmrow')).length === 10, 'ten posts listed');
  ok(/31 oct 2019/.test(await p.textContent('.tmpeak')) && /Marcha de antorchas/.test(await p.textContent('.tmpeak')), 'peak day: 31 oct 2019, Marcha de antorchas');
  await p.evaluate(CLICK, '#tmRight [data-tm="2019-07"]'); await p.waitForTimeout(900);
  ok((await p.$$('#tmMonth .tmdays button')).length === 31 && /8 jul 2019/.test(await p.textContent('.tmpeak')) && /Bomba en el bloque D/.test(await p.textContent('.tmpeak')), 'July 2019: 31 days, peak 8 jul (bomb in block D)');
  ok(fetched.includes('2019-07') && /julio de 2019/.test(await p.textContent('#tmMonth')), 'July file fetched, month named in lower case mid-sentence');
  await p.fill('#tmQ', 'paro'); await p.waitForTimeout(500);
  const cnt = await p.textContent('#tmCount');
  ok(/^\d+ de 1\.000 publicaciones guardadas/.test(cnt), 'search inside the month narrows the list: ' + cnt);
  const qs = await p.$$eval('#tmList .tmrow', (x) => x.map((r) => r.getAttribute('data-open')));
  ok(qs.length > 0 && qs.length <= 10, 'matching posts listed (' + qs.length + ')');
  await p.fill('#tmQ', ''); await p.waitForTimeout(400);
  await p.evaluate(CLICK, '[data-sort="c"]'); await p.waitForTimeout(200);
  const cms = await p.$$eval('#tmList .tmrow em', (x) => x.map((e) => +(e.textContent.split('·').pop() || '').replace(/\D/g, '')));
  ok(cms.length > 2 && cms.every((v, i) => i === 0 || cms[i - 1] >= v), 'sort by comments: ' + cms.slice(0, 4).join(', '));
  await p.evaluate(CLICK, '#tmMore'); await p.waitForTimeout(200);
  ok((await p.$$('#tmList .tmrow')).length === 25, '«Ver más» adds 15 rows');
  // a day bar opens the day view
  await p.evaluate(CLICK, '#tmMonth .tmdays button[data-day="2019-07-08"]'); await p.waitForTimeout(600);
  ok(!(await p.isHidden('#panel')) && /8 jul 2019/.test(await p.textContent('#pbody')), 'tapping a day bar opens that day');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // drag the needle
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  const box = await (await p.$('#dial')).boundingBox(), sw = (box.width - 20) / 88, X = (y) => box.x + 10 + (y - 1939 + 0.5) * sw;
  fetched = [];
  await p.mouse.move(X(2019), box.y + 60); await p.mouse.down(); for (const y of [2015, 2008, 2001, 1998]) await p.mouse.move(X(y), box.y + 60, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300);
  ok((await year()) === 1998 && /5 hitos en 1998/.test(await p.textContent('#tmLeft h3')), 'dragging the needle to 1998 lists its 5 milestones');
  ok(/Los años del terror/.test(await p.textContent('#tmRight h3')) && fetched.length === 0, 'before 2017 the right column shows the era, and no month file is fetched');
  // keyboard
  await p.focus('#dial'); await p.keyboard.press('End'); ok((await year()) === 2026, 'End goes to 2026');
  for (let i = 0; i < 7; i++) await p.keyboard.press('ArrowLeft');
  ok((await year()) === 2019, 'seven ArrowLeft steps back to 2019');
  // topic filter: prev/next jump to the next year with a strike
  await p.evaluate(CLICK, '#tmTopics [data-tf="paro"]'); await p.waitForTimeout(200);
  const paroYears = [...new Set(data.events.filter((e) => TG[e.tp] === 'paro').map((e) => e.y))].sort((a, c) => a - c);
  const cur = await year(), nxt = paroYears.find((y) => y > cur);
  await p.evaluate(CLICK, '#tmNext'); await p.waitForTimeout(200);
  ok((await year()) === nxt, 'with «Paro y protesta» on, «next» jumps ' + cur + ' → ' + nxt);
  const fl = await p.textContent('#tmLeft h3');
  ok(/Paro y protesta/.test(fl), 'the year’s list says it is filtered: ' + fl);
  ok(await p.$eval('#dial svg', (s) => s.querySelectorAll('[opacity=".16"]').length > 50), 'other milestones are dimmed on the dial');
  await p.evaluate(CLICK, '#tmTopics [data-tf=""]'); await p.waitForTimeout(200);
  await p.evaluate(CLICK, '#tmTopics [data-tk]'); await p.waitForTimeout(200);
  ok((await p.getAttribute('#tmTopics [data-tk]', 'aria-pressed')) === 'true' && (await p.$$('#tmLeft .tmrow .kmark')).length === (await p.$$('#tmLeft .tmrow')).length, 'key moments only: every listed milestone is a key moment');
  await p.evaluate(CLICK, '#tmTopics [data-tk]'); await p.waitForTimeout(200);
  // eras
  await p.evaluate(CLICK, '#eraStrip [data-era="e2"]'); await p.waitForTimeout(200);
  ok((await year()) === 1946 && (await p.getAttribute('#eraStrip [data-era="e2"]', 'aria-pressed')) === 'true', 'era chip jumps to 1946 and stays pressed');
  // play
  await p.evaluate(CLICK, '#tmPlay'); await p.waitForTimeout(2500); await p.evaluate(CLICK, '#tmPlay'); const yp = await year();
  ok(yp > 1946 && /Reproducir/.test(await p.textContent('#tmPlay')), 'play moves forward and pauses (' + yp + ')');
  // milestone → panel → back to its year
  await p.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-year', '2006'); document.body.appendChild(b); b.click(); b.remove(); }); await p.waitForTimeout(200);
  await p.evaluate(CLICK, '#tmLeft .tmrow[data-open]'); await p.waitForTimeout(400);
  ok(!(await p.isHidden('#panel')) && (await p.$('#pbody [data-goto]')) !== null, 'a milestone opens its panel, with «Ver ese año»');
  await p.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-year', '2022'); document.body.appendChild(b); b.click(); b.remove(); }); await p.waitForTimeout(200);
  await p.evaluate(CLICK, '#pbody [data-goto]'); await p.waitForTimeout(500);
  ok((await p.isHidden('#panel')) && (await year()) === 2006, '«Ver ese año» closes the panel and moves the dial back to 2006');
  // the date picker drives the dial too
  await p.fill('#dayIn', '2018-03-06'); await p.evaluate(() => document.getElementById('dayForm').requestSubmit()); await p.waitForTimeout(1200);
  ok(!(await p.isHidden('#panel')) && (await year()) === 2018 && (await p.getAttribute('#tmRight [data-tm="2018-03"]', 'aria-pressed')) === 'true', 'picking 6 mar 2018 opens the day and sets the dial to march 2018');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // linked charts
  await p.evaluate(CLICK, '.tmcr rect[data-year="2025"]'); await p.waitForTimeout(300);
  ok((await year()) === 2025, 'tapping a comment sparkline jumps to that year');
  await p.evaluate(CLICK, '.tmmix [data-tf="gob"]'); await p.waitForTimeout(300);
  ok((await p.getAttribute('#tmTopics [data-tf="gob"]', 'aria-pressed')) === 'true', 'a topic in the year’s mix filters the dial');
  await p.evaluate(CLICK, '#tmTopics [data-tf=""]'); await p.waitForTimeout(200);
  await p.evaluate(CLICK, '#tmClk [data-ck="45"]'); await p.waitForTimeout(100);
  ok(/martes, de 21:00 a 22:00/.test(await p.textContent('#tmTip')), 'hour grid: ' + await p.textContent('#tmTip'));
  // the day view (from patch 16)
  fetched = [];
  const d18 = Object.keys(data.gday).filter((d) => d.startsWith('2018-05')).sort((a, c) => data.gday[c][1] - data.gday[a][1])[0];
  const loadingTxt = await p.evaluate((d) => { const b = document.createElement('button'); b.setAttribute('data-day', d); document.body.appendChild(b); b.click(); b.remove(); return document.getElementById('pbody').textContent; }, d18);
  ok(/Cargando las publicaciones/.test(loadingTxt), 'day view says it is loading the month');
  await p.waitForTimeout(1000);
  const body = await p.textContent('#pbody');
  ok(fetched.includes('2018-05') && !/Cargando las publicaciones/.test(body), 'month file 2018-05 loaded and the view re-rendered');
  const n18 = data.gday[d18][0];
  ok(body.includes(n18 + ' publicaciones') || body.includes(n18 + ' publicación'), d18 + ': shows ' + n18 + ' posts');
  const first = await p.$eval('#pbody .relrow[data-open^="g"]', (x) => x.getAttribute('data-open'));
  await p.click('#pbody .relrow[data-open="' + first + '"]'); await p.waitForTimeout(400);
  ok(/Miembro del grupo/.test(await p.textContent('#pbody')) && (await p.$('#pbody a[href*="ConsejoAcademicoUnialtantico/permalink/"]')) !== null, 'a 2018 post opens with its Facebook link and no author name');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.evaluate(OPEN, '2019-10-31'); await p.waitForTimeout(1200);
  const ids = await p.$$eval('#pbody .relrow[data-open^="g"]', (x) => x.map((y) => y.getAttribute('data-open')));
  ok(ids.length === new Set(ids).size && ids.length > 0, '31 oct 2019: ' + ids.length + ' posts listed, no duplicates');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  fetched = [];
  await p.evaluate(OPEN, '1990-05-05'); await p.waitForTimeout(400);
  ok(/de jun 2017 a oct 2026/.test(await p.textContent('#pbody')) && fetched.length === 0, '1990: explains the group’s range, fetches nothing');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // search
  await p.evaluate(() => document.getElementById('openSearch').click()); await p.fill('#q', 'Bloque E'); await p.waitForTimeout(600);
  ok((await p.textContent('#sres')).length > 20, 'search finds posts from other years');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // language
  await p.evaluate(CLICK, '#lang'); await p.waitForTimeout(400);
  ok(/milestones? in \d{4}|No milestones/.test(await p.textContent('#tmLeft h3')) && /Play/.test(await p.textContent('#tmPlay')) && /Journey/.test(await p.textContent('#nav')), 'English: ' + await p.textContent('#tmLeft h3'));
  await p.evaluate(CLICK, '#lang'); await p.waitForTimeout(300);
  ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await ctx.close();
  // deep links
  ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); await ctx.addInitScript(init); p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(url + '#y1998'); await p.waitForTimeout(900);
  ok((await p.$eval('#dial', (d) => d.getAttribute('aria-valuenow'))) === '1998', '#y1998 opens 1998');
  await p.goto(url + '#m2021-05'); await p.reload(); await p.waitForTimeout(900);
  ok((await p.$eval('#dial', (d) => d.getAttribute('aria-valuenow'))) === '2021' && (await p.getAttribute('#tmRight [data-tm="2021-05"]', 'aria-pressed')) === 'true', '#m2021-05 opens May 2021');
  await ctx.close();
  // phone: lazy month file, dial drag vs page scroll
  fetched = [];
  ctx = await b.newContext({ ...devices['iPhone 13'], colorScheme: 'dark' }); await ctx.addInitScript(init); p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(url); await p.waitForTimeout(1500);
  ok(fetched.length === 0, 'phone: no month file at load');
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('tmRight').scrollIntoView(); }); await p.waitForTimeout(1200);
  ok(fetched.includes('2019-10'), 'phone: the month file loads when its list comes into view');
  await p.evaluate(() => { document.getElementById('dial').scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(300);
  const cdp = await ctx.newCDPSession(p), m = await (await p.$('#dial')).boundingBox();
  const swipe = async (x, y, dx, dy) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i, y: y + dy * i }] }); await p.waitForTimeout(16); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(500); };
  const sy = await p.evaluate(() => scrollY), y0 = await p.$eval('#dial', (d) => +d.getAttribute('aria-valuenow'));
  await swipe(Math.round(m.x + m.width * 0.9), Math.round(m.y + m.height / 2), -14, 0);
  const sy2 = await p.evaluate(() => scrollY), y1 = await p.$eval('#dial', (d) => +d.getAttribute('aria-valuenow'));
  ok(y1 < y0 && Math.abs(sy2 - sy) < 40, 'phone: a sideways drag on the dial moves the year (' + y0 + ' → ' + y1 + '), not the page');
  await swipe(Math.round(m.x + m.width / 2), Math.round(m.y + m.height / 2), 0, -20);
  ok((await p.evaluate(() => scrollY)) > sy2 + 100, 'phone: a vertical swipe on the dial scrolls the page');
  ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'phone: no sideways overflow');
  ok(errs.length === 0, 'no page errors (phone) ' + JSON.stringify(errs));
  await b.close(); srv.close();
});
