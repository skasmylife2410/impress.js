// Tests for patch 16: the Consejo Académico group across every month since June 2017.
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const D = __dirname, MOCK = fs.readFileSync(path.join(D, 'mock.js'), 'utf8'), page = fs.readFileSync(path.join(D, 'auditpage.html'));
let fetched = [];
const srv = http.createServer((q, r) => {
  const m = q.url.match(/^\/grupo\/(\d{4}-\d{2})\.json$/);
  if (m) { fetched.push(m[1]); const f = path.join(D, 'grupo', m[1] + '.json'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'application/json' }); return setTimeout(() => r.end(fs.readFileSync(f)), 250); }
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page);
});
const OPEN = (d) => { const b = document.createElement('button'); b.setAttribute('data-day', d); document.body.appendChild(b); b.click(); b.remove(); };
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const data = JSON.parse(page.toString().match(/<script type="application\/json" id="memoria-data">([\s\S]*?)<\/script>/)[1].replace(/<\\\//g, '</'));
srv.listen(0, async () => {
  const url = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch();
  const init = { content: 'window.__MOCK_CFG={uid:"u_owner",level:"owner",store:{}};window.__storeBlob=async()=>{};window.__delBlob=async()=>{};\n' + MOCK };
  let ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }); await ctx.addInitScript(init);
  let p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => document.querySelector('#c-gyears svg'), null, { timeout: 15000 }); const tl = Date.now() - t0;
  await p.waitForTimeout(800);
  ok(tl < 6000, 'page and charts ready in ' + tl + ' ms');
  const heads = await p.$$eval('#charts .w h3', (h) => h.map((x) => x.textContent));
  ok(heads.some((h) => /fue el mes más intenso del grupo/.test(h)), 'all-years chart headline: ' + heads.find((h) => /mes más intenso/.test(h)));
  ok(heads.some((h) => /el paro llegó al \d+% de lo que se escribió/.test(h)), 'topics-by-year headline: ' + heads.find((h) => /de lo que se escribió en el grupo/.test(h)));
  ok(/Oct 2019, día por día/.test(await p.textContent('#gDays')) && /Marcha de antorchas/.test(await p.textContent('#gDays')), 'the busiest month opens day by day, its peak labelled');
  ok((await p.$$('#c-gyears > svg rect.bar-m')).length === data.gm.length && data.gm.length === 113, 'one bar per month: ' + data.gm.length);
  const bars = await p.$$eval('.daybar', (x) => x.length), days = Object.keys(data.gday).length;
  ok(bars === days && days > 3000, 'timeline lane has a stroke for every day with posts (' + bars + ')');
  ok(/104\.060/.test(await p.textContent('#footer')) && /345\.368/.test(await p.textContent('#footer')), 'footer source table counts 104.060 posts and 345.368 comments');
  ok(fetched.length === 0, 'no month file is fetched until a day is opened');
  // a 2018 day
  const d18 = Object.keys(data.gday).filter((d) => d.startsWith('2018-03')).sort((a, c) => data.gday[c][1] - data.gday[a][1])[0];
  await p.evaluate(OPEN, d18); await p.waitForTimeout(60);
  ok(/Cargando las publicaciones/.test(await p.textContent('#pbody')), 'day view says it is loading the month');
  await p.waitForTimeout(900);
  const body = await p.textContent('#pbody');
  ok(fetched.includes('2018-03') && !/Cargando/.test(body), 'month file 2018-03 loaded and the view re-rendered');
  const n18 = data.gday[d18][0];
  ok(body.includes(n18 + ' publicaciones') || body.includes(n18 + ' publicación'), d18 + ': shows ' + n18 + ' posts');
  ok((await p.$$('#pbody .relrow[data-open^="g"]')).length >= Math.min(30, n18), 'lists the day’s posts');
  const first = await p.$eval('#pbody .relrow[data-open^="g"]', (x) => x.getAttribute('data-open'));
  await p.click('#pbody .relrow[data-open="' + first + '"]'); await p.waitForTimeout(400);
  const pb = await p.textContent('#pbody');
  ok(/Miembro del grupo/.test(pb) && (await p.$('#pbody a[href*="ConsejoAcademicoUnialtantico/permalink/"]')) !== null, 'a 2018 post opens with its Facebook link and no author name');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // inside the curated window: page posts and the month file merge without duplicates
  fetched = [];
  await p.evaluate(OPEN, '2019-10-31'); await p.waitForTimeout(1200);
  const ids = await p.$$eval('#pbody .relrow[data-open^="g"]', (x) => x.map((y) => y.getAttribute('data-open')));
  ok(ids.length === new Set(ids).size && ids.length > 0, '31 oct 2019: ' + ids.length + ' posts listed, no duplicates');
  ok(/Se muestran las 30 con más interacción de \d+/.test(await p.textContent('#pbody')), 'busy days say how many are shown');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // before the group existed
  fetched = [];
  await p.evaluate(OPEN, '1990-05-05'); await p.waitForTimeout(400);
  ok(/de jun 2017 a oct 2026/.test(await p.textContent('#pbody')) && fetched.length === 0, '1990: explains the group’s range, fetches nothing');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // the all-years chart opens a month’s busiest day
  await p.evaluate(() => document.getElementById('c-gyears').scrollIntoView()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('#c-gyears rect[data-gm="2021-05"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await p.waitForTimeout(1200);
  ok(/May 2021, día por día/.test(await p.textContent('#gDays')), 'tapping May 2021 shows it day by day');
  const d21 = await p.$eval('#gDays rect.bar-m[data-day]', (r) => r.getAttribute('data-day'));
  await p.evaluate((d) => document.querySelector('#gDays rect.bar-m[data-day="' + d + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })), d21); await p.waitForTimeout(1200);
  ok(/2021/.test(await p.textContent('#pbody')) && !(await p.isHidden('#panel')), 'tapping a day of that month opens it');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // search reaches the added posts
  await p.evaluate(() => document.getElementById('openSearch').click()); await p.fill('#q', 'Bloque E'); await p.waitForTimeout(600);
  ok((await p.textContent('#sres')).length > 20, 'search finds posts from other years');
  await p.keyboard.press('Escape');
  await p.evaluate(() => document.getElementById('grupo').scrollIntoView()); await p.waitForTimeout(1500);
  await p.screenshot({ path: path.join(D, 'shots/unslop/grupo-charts.png') });
  ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await ctx.close();
  ctx = await b.newContext({ ...devices['iPhone 13'], colorScheme: 'dark' }); await ctx.addInitScript(init); p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(url); await p.waitForTimeout(2000);
  await p.evaluate(() => document.getElementById('c-gyears').scrollIntoView()); await p.waitForTimeout(1200);
  await p.screenshot({ path: path.join(D, 'shots/unslop/grupo-phone.png') });
  ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'phone: no sideways overflow');
  ok(errs.length === 0, 'no page errors (phone) ' + JSON.stringify(errs));
  await b.close(); srv.close();
});
