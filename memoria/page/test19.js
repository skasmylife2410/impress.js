// Tests for patch 19 (v12): one view at a time, the command bar, the calendar, the explorer of every saved post,
// the eras side by side, lifelines, tours, the year game, and what the day and post panels gained (threads, formats).
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const D = __dirname, MOCK = fs.readFileSync(path.join(D, 'mock.js'), 'utf8'), page = fs.readFileSync(path.join(D, 'auditpage.html'));
const fetched = [], srv = require('./serve.js')(D, page, fetched);
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const data = JSON.parse(page.toString().match(/<script type="application\/json" id="memoria-data">([\s\S]*?)<\/script>/)[1].replace(/<\\\//g, '</'));
const rows = JSON.parse(fs.readFileSync(path.join(D, 'grupo/2019-10.json'), 'utf8'));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// a photo post and a video post of October 2019 that have saved replies
const thr = (ym, pid) => { const parts = +data.x.hilos[ym] || 1; let mod = 0; if (parts > 1) for (const ch of pid) mod = (mod * 10 + (+ch)) % parts; return JSON.parse(fs.readFileSync(path.join(D, 'hilos', ym + (parts > 1 ? '-' + mod : '') + '.json'), 'utf8'))[pid]; };
const withThread = (pred) => rows.filter(pred).map((r) => ({ r, th: thr('2019-10', String(r[0])) })).filter((o) => o.th && o.th.length > 4).sort((a, b) => b.th.length - a.th.length)[0];
const PHOTO = withThread((r) => r[7] && r[3] > 5), VIDEO = withThread((r) => r[4] === 2 && r[3] > 5);

srv.listen(0, async () => {
  const url = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch();
  const init = { content: 'window.__MOCK_CFG={uid:"u_owner",level:"owner",store:{}};window.__storeBlob=async()=>{};window.__delBlob=async()=>{};\n' + MOCK };
  let ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }); await ctx.addInitScript(init);
  let p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  const year = () => p.$eval('#dial', (d) => +d.getAttribute('aria-valuenow'));
  const vis = () => p.$$eval('main > section, body > section, section', (ss) => ss.filter((s) => /^(viaje|calendario|explorar|eras|personas|aportes)$/.test(s.id) && s.offsetParent !== null).map((s) => s.id));
  const hash = (h) => p.evaluate((x) => { location.hash = '#' + x; }, h).then(() => p.waitForTimeout(350));
  const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
  const panelOpen = () => p.$eval('#panel', (x) => !x.hidden);
  const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(250); };
  await p.goto(url); await p.waitForFunction(() => document.querySelector('#dial svg circle'), null, { timeout: 15000 });
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; }); await p.waitForTimeout(900);

  // ---- views
  ok(JSON.stringify(await vis()) === '["viaje"]', 'only the journey is on screen at load');
  ok((await p.getAttribute('#nav a[data-view="viaje"]', 'aria-current')) === 'page', 'nav marks the current view');
  const loadFetch = fetched.filter((f) => !/^grupo\/2019-10$/.test(f));
  ok(!fetched.some((f) => /^hilos|words/.test(f)) && loadFetch.length === 0, 'no thread, word or extra month file at load ' + JSON.stringify(fetched));
  await p.click('#nav a[data-view="calendario"]'); await p.waitForTimeout(300);
  ok(JSON.stringify(await vis()) === '["calendario"]' && (await p.evaluate(() => location.hash)) === '#calendario-2019', 'nav → calendar, and the address says #calendario-2019');
  for (const [h, v] of [['explorar', 'explorar'], ['eras-e4', 'eras'], ['personas', 'personas'], ['aportes', 'aportes']]) { await hash(h); ok(JSON.stringify(await vis()) === JSON.stringify([v]), '#' + h + ' shows only «' + v + '»'); }
  await hash('y1998'); ok(JSON.stringify(await vis()) === '["viaje"]' && (await year()) === 1998, '#y1998 comes back to the journey at 1998');
  await hash('nope-nope'); ok(JSON.stringify(await vis()) === '["viaje"]', 'an unknown address changes nothing');

  // ---- command bar
  const when = [];
  await p.keyboard.press('/'); await p.waitForTimeout(250);
  for (const q of ['31 oct 2019', '31/10/2019', '2019-10-31', 'octubre de 2019', 'Oct 31, 2019', 'October 2019', '1939', '32 oct 2019', '29 feb 2019', '1900', 'paro']) {
    await p.fill('#q', q); await p.waitForTimeout(260);
    when.push(await p.evaluate(() => { const c = document.querySelector('#cmdActs .cmd'); return c ? c.getAttribute('data-day') || c.getAttribute('data-ym') || c.getAttribute('data-year') : null; }));
  }
  ok(JSON.stringify(when) === JSON.stringify(['2019-10-31', '2019-10-31', '2019-10-31', '2019-10', '2019-10-31', '2019-10', '1939', null, null, null, null]), 'dates are read in Spanish and English, and impossible ones refused: ' + JSON.stringify(when));
  await p.fill('#q', ''); await esc();
  await p.keyboard.press('Control+k'); await p.waitForTimeout(300);
  ok(await p.isVisible('#q'), 'Ctrl+K opens the command bar');
  const idle = await p.$$eval('#cmdActs .cmd b', (x) => x.map((e) => e.textContent));
  ok(idle.length >= 5 && /suerte/i.test(idle[0]), 'empty bar offers shortcuts: ' + idle.slice(0, 3).join(' · '));
  await p.fill('#q', '31 oct 2019'); await p.waitForTimeout(350);
  const acts = await p.$$eval('#cmdActs .cmd b', (x) => x.map((e) => e.textContent));
  ok(acts.length === 4 && /Abrir el 31 oct 2019/.test(acts[0]) && /octubre de 2019/.test(acts[1]) && /Viajar a 2019/.test(acts[2]) && /calendario de 2019/.test(acts[3]), 'a date gives four actions: ' + acts.join(' · '));
  await click('#cmdActs .cmd[data-day]'); await p.waitForTimeout(900);
  ok((await panelOpen()) && /31 oct 2019/.test(await p.textContent('#pbody')) && !(await p.isVisible('#q')), 'the first action opens that day and closes the bar');
  await esc();
  await p.keyboard.press('/'); await p.waitForTimeout(250); await p.fill('#q', 'terror'); await p.waitForTimeout(350);
  ok((await p.$('#cmdActs .cmd[data-eraopen="e4"]')) !== null, 'an era’s name offers to analyse that era');
  await click('#cmdActs .cmd[data-eraopen="e4"]'); await p.waitForTimeout(400);
  ok(JSON.stringify(await vis()) === '["eras"]' && /Los años del terror/.test(await p.textContent('#erA h3')), 'the era action opens «Los años del terror» in Eras');
  await p.keyboard.press('/'); await p.waitForTimeout(250); await p.fill('#q', 'prasca'); await p.waitForTimeout(350);
  await click('#cmdActs .cmd[data-exq]'); await p.waitForTimeout(600);
  ok(JSON.stringify(await vis()) === '["explorar"]' && (await p.inputValue('#exQ')) === 'prasca', 'a word offers to search every post, and the explorer takes it');
  await p.waitForFunction(() => document.querySelector('#exProg').hidden && document.querySelectorAll('#exList .tmrow').length > 0, null, { timeout: 60000 });

  // ---- explorer
  const months = data.gm.length;
  ok(fetched.filter((f) => /^grupo\//.test(f)).length >= months, 'the explorer read every month file (' + fetched.filter((f) => /^grupo\//.test(f)).length + ' requests for ' + months + ' months)');
  await p.fill('#exQ', 'esmad'); await click('#exGo'); await p.waitForFunction(() => document.querySelector('#exProg').hidden && /esmad/.test(document.querySelector('#exStatus').textContent), null, { timeout: 60000 });
  const st = await p.textContent('#exStatus'), nEs = +(st.match(/^([\d.]+) de/) || [0, '0'])[1].replace(/\./g, '');
  let want = 0; for (const f of fs.readdirSync(path.join(D, 'grupo'))) for (const r of JSON.parse(fs.readFileSync(path.join(D, 'grupo', f), 'utf8'))) if (norm(r[6]).includes('esmad')) want++;
  ok(nEs === want && want > 20, '«esmad»: ' + nEs + ' posts, the same as a direct count of the files (' + want + ')');
  ok((await p.$$('#exTrend .mstrip button')).length === months, 'the trend has one bar per month (' + months + ')');
  ok((await p.$$eval('#exList .tmrow', (x) => x.length && x.every((r) => /esmad/i.test(r.textContent)))) && (await p.$$('#exList mark')).length > 0, 'every result contains the word, highlighted');
  await p.waitForFunction(() => document.querySelector('#exWord .mstrip'), null, { timeout: 15000 });
  const wsub = await p.textContent('#exWord .hint');
  const W = JSON.parse(fs.readFileSync(path.join(D, 'words.json'), 'utf8')), ws = W.w.esmad.split(',').map((x) => +x || 0), pkI = ws.indexOf(Math.max(...ws));
  ok(new RegExp('\\(' + Math.max(...ws) + '\\)').test(wsub) && W.months[pkI] === '2019-10' && /oct 2019/.test(wsub), 'word trend names the month with most mentions: ' + wsub.slice(0, 90));
  await click('#exYears [data-exy="2019"]'); await p.waitForTimeout(700);
  const n19 = +((await p.textContent('#exStatus')).match(/^([\d.]+)/) || [0, '0'])[1].replace(/\./g, '');
  ok(n19 > 0 && n19 < nEs && (await p.$$eval('#exList .tmrow .num', (x) => x.every((e) => /2019/.test(e.textContent)))), 'year filter 2019: ' + n19 + ' posts, all dated 2019');
  await click('#exFmt [data-exf="2"]'); await p.waitForTimeout(700);
  const nV = +((await p.textContent('#exStatus')).match(/^([\d.]+)/) || [0, '0'])[1].replace(/\./g, '');
  ok(nV > 0 && nV < n19 && (await p.$$eval('#exList .tmrow em:last-child', (x) => x.length > 0 && x.every((e) => /^Video/.test(e.textContent)))), 'format filter: ' + nV + ' videos, and only videos listed');
  await click('#exFmt [data-exf="-1"]'); await click('#exYears [data-exy=""]'); await p.waitForTimeout(700);
  await click('#exSort [data-exs="o"]'); await p.waitForTimeout(400);
  const first = await p.$eval('#exList .tmrow .num', (e) => e.textContent);
  ok(/2017/.test(first), 'oldest first starts in 2017: ' + first);
  await click('#exTrend .mstrip button[data-xm="2019-11"]'); await p.waitForTimeout(600);
  ok(await p.$$eval('#exList .tmrow .num', (x) => x.length > 0 && x.every((e) => /nov\S* 2019/.test(e.textContent))), 'tapping a bar keeps only that month');
  await click('#exList .tmrow'); await p.waitForTimeout(700);
  ok((await panelOpen()) && /Publicación/.test(await p.textContent('#ptype, #panel')), 'a result opens the post');
  await esc();
  const sigYears = await p.$$eval('#exSig .sig > .num', (x) => x.map((e) => e.textContent));
  ok(sigYears.length === 10 && sigYears[0] === '2017' && sigYears[9] === '2026', 'words of each year: 2017 to 2026');
  const bad = (await p.textContent('#exSig')).match(/https?|www|\.com|\d{7,}/);
  ok(!bad, 'no links or long numbers among the year words');
  await click('#exSig .sig .tchip'); await p.waitForTimeout(900);
  ok((await p.inputValue('#exQ')).length > 2 && /coinciden/.test(await p.textContent('#exStatus')), 'a year word runs its search: «' + (await p.inputValue('#exQ')) + '»');
  await p.fill('#exQ', 'zzqxv'); await click('#exGo'); await p.waitForTimeout(900);
  ok(/Ninguna|No hay|0 de/.test(await p.textContent('#exStatus')) && (await p.$$('#exList .tmrow')).length === 0, 'a word nobody wrote gives an honest empty state: ' + (await p.textContent('#exStatus')).slice(0, 60));

  // ---- calendar
  await hash('calendario-2019');
  const cells = await p.$$eval('#calGrid .cd', (x) => x.length);
  ok(cells === 365 && (await p.textContent('#calYear')).trim() === '2019', '2019 has 365 day cells');
  const top = Object.keys(data.gday).filter((d) => d.startsWith('2019-')).sort((a, c) => data.gday[c][1] - data.gday[a][1])[0];
  ok((await p.getAttribute('#calGrid .cd[data-cday="' + top + '"]', 'class')).includes('l4') && /sel/.test(await p.getAttribute('#calGrid .cd[data-cday="' + top + '"]', 'class')), 'the busiest day (' + top + ') is the strongest cell and starts selected');
  ok(/Marcha de antorchas/.test(await p.textContent('#calSide')), 'the side panel previews it: «Marcha de antorchas»');
  const lv = await p.$$eval('#calGrid .cd', (x) => [0, 1, 2, 3, 4].map((l) => x.filter((c) => c.classList.contains('l' + l)).length));
  ok(lv[4] > 5 && lv[4] < lv[3] && lv[3] < lv[2] && lv[1] > 100, 'five intensity levels, fewer cells the stronger: ' + lv.join(', '));
  await p.focus('#calGrid .cd[data-cday="2019-10-31"]'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150);
  const f1 = await p.evaluate(() => document.activeElement.getAttribute('data-cday'));
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150);
  const f2 = await p.evaluate(() => document.activeElement.getAttribute('data-cday'));
  ok(f1 === '2019-11-01' && f2 === '2019-11-08', 'arrow keys walk the days across months: → ' + f1 + ', ↓ ' + f2);
  await p.focus('#calGrid .cd[data-cday="2019-12-31"]'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  ok((await p.textContent('#calYear')).trim() === '2020' && (await p.evaluate(() => document.activeElement.getAttribute('data-cday'))) === '2020-01-01' && (await p.$$('#calGrid .cd')).length === 366, '→ on 31 Dec turns the page to 2020 (366 days)');
  await p.keyboard.press('Enter'); await p.waitForTimeout(900);
  ok((await panelOpen()) && /1 ene 2020/.test(await p.textContent('#pbody')), 'Enter opens the day');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(900);
  ok(/2 ene 2020/.test(await p.textContent('#pbody')), '→ in the day panel steps to the next day');
  await esc();
  await hash('calendario-1971');
  ok(/todavía no existía el grupo/.test(await p.textContent('#calSub')) && (await p.$$('#calGrid .cd.l0')).length === 365, '1971: says the group did not exist, all cells empty');
  const evDays = data.events.filter((e) => !e.o && String(e.dt || '').slice(0, 4) === '1971' && /^\d{4}-\d{2}-\d{2}/.test(e.dt || ''));
  ok((await p.$$('#calGrid .cd.ev')).length <= evDays.length && (await p.$$('#calGrid .cd.ev, #calLoose .tmrow')).length > 0, '1971 still marks its milestones (' + (await p.$$('#calGrid .cd.ev')).length + ' dated, ' + (await p.$$('#calLoose .tmrow')).length + ' without a day)');
  await click('#calStrip [data-cal="2021"]'); await p.waitForTimeout(300);
  ok((await p.textContent('#calYear')).trim() === '2021' && (await p.evaluate(() => location.hash)) === '#calendario-2021', 'the year strip jumps to 2021');
  await click('#calLucky'); await p.waitForTimeout(300);
  const lk = await p.evaluate(() => document.activeElement.getAttribute('data-cday'));
  ok(/^\d{4}-\d{2}-\d{2}$/.test(lk || '') && data.gday[lk] && data.gday[lk][1] > 0, 'a random day lands on a day with activity: ' + lk);
  await click('#calGrid .cmh [data-ym]'); await p.waitForTimeout(500);
  ok(JSON.stringify(await vis()) === '["viaje"]' && (await p.$('#tmRight [data-tm][aria-pressed="true"]')) !== null, 'a month name goes to that month in the journey');

  // ---- day panel
  await p.evaluate(() => { const x = document.createElement('button'); x.setAttribute('data-day', '2019-10-31'); document.body.appendChild(x); x.click(); x.remove(); }); await p.waitForTimeout(1200);
  const yrs = await p.$$eval('#pbody .dyr button', (x) => x.map((e) => e.querySelector('.num').textContent + (e.getAttribute('aria-current') ? '*' : '')));
  ok(yrs.length === 10 && yrs.includes('2019*'), 'the same date in every year of the group: ' + yrs.join(' '));
  ok((await p.$$('#pbody .dhr span')).length === 24, 'the day hour by hour: 24 bars');
  const chips = await p.$$eval('#pbody [data-dayf]', (x) => x.map((e) => e.textContent.trim()));
  await click('#pbody [data-dayf="1"]'); await p.waitForTimeout(300);
  const nPh = +(chips.find((c) => /^Foto/.test(c)) || '').replace(/\D/g, '');
  ok(nPh > 0 && (await p.$$('#pbody .relrow[data-open^="g"]')).length === Math.min(30, nPh), 'format chips filter the day’s posts: ' + chips.join(' · '));
  await click('#pbody [data-dayf=""]'); await p.waitForTimeout(200);
  if (await p.$('#pbody [data-daymore]')) { const n0 = (await p.$$('#pbody .relrow[data-open^="g"]')).length; await click('#pbody [data-daymore]'); await p.waitForTimeout(300); ok((await p.$$('#pbody .relrow[data-open^="g"]')).length > n0, '«ver más» lists the rest of the day (' + n0 + ' → ' + (await p.$$('#pbody .relrow[data-open^="g"]')).length + ')'); }
  await click('#pbody .dyr button:not([aria-current]):not([disabled])'); await p.waitForTimeout(900);
  ok(/31 oct 20(1[78]|2\d)/.test(await p.textContent('#pbody .pdate, #pbody')), 'a year in that list opens the same date there');
  await esc();

  // ---- post panel: format, photo and video links, thread, neighbours
  const open = async (id) => { await p.evaluate((i) => { const x = document.createElement('button'); x.setAttribute('data-open', i); document.body.appendChild(x); x.click(); x.remove(); }, id); await p.waitForTimeout(400); };
  ok(!!PHOTO && !!VIDEO, 'test data: a photo post and a video post with saved replies');
  await p.evaluate(() => { const x = document.createElement('button'); x.setAttribute('data-day', '2019-10-31'); document.body.appendChild(x); x.click(); x.remove(); }); await p.waitForTimeout(900);
  await open('g' + PHOTO.r[0]); await p.waitForFunction(() => document.querySelector('#hilo .cmt') || /No se pudo|couldn/.test((document.querySelector('#hilo') || {}).textContent || ''), null, { timeout: 15000 });
  const ph = await p.getAttribute('#pbody .pfmt a', 'href');
  ok(ph === 'https://www.facebook.com/photo.php?fbid=' + PHOTO.r[7] + '&set=gm.' + PHOTO.r[0] && (await p.getAttribute('#pbody .pfmt a', 'rel')) === 'noopener noreferrer', 'a photo post links to its photo on Facebook, in a new tab without referrer');
  const kept = PHOTO.th.slice(2).length, htxt = await p.textContent('#hilo');
  ok(new RegExp('^\\D*' + kept + ' respuestas? guardadas?').test(htxt.replace(/^Lo que respondieron/, '')) && (await p.$$('#hilo .cmt')).length === Math.min(12, kept), 'the thread loads: ' + kept + ' saved replies, 12 at a time');
  ok(!/\[mención\]/.test(htxt) && !/\b\d{7,}\b/.test(htxt) && !/@\w+\.\w+/.test(htxt), 'replies show no raw mention tags, long numbers or e-mail addresses');
  if (kept > 12) { await click('#hilo [data-hilomore]'); await p.waitForTimeout(250); ok((await p.$$('#hilo .cmt')).length === Math.min(52, kept), '«ver más» shows more replies'); }
  ok(fetched.filter((f) => /^hilos\/2019-10/.test(f)).length === 1, 'one thread file fetched for the post: ' + fetched.filter((f) => /^hilos/.test(f)).join(', '));
  const nav = await p.textContent('#poNav');
  ok(new RegExp('Publicación \\d+ de \\d+ del ' + (+PHOTO.r[1].slice(0, 2)) + ' oct 2019').test(nav), 'the post knows its place in the day: ' + nav.slice(0, 44));
  const pos0 = (nav.match(/Publicación (\d+)/) || [])[1]; await click('#poNav [data-open]:not([disabled])'); await p.waitForFunction(() => /Publicación \d+ de/.test((document.querySelector('#poNav') || {}).textContent || ''), null, { timeout: 8000 });
  const pos1 = ((await p.textContent('#poNav')).match(/Publicación (\d+)/) || [])[1];
  ok(pos1 && pos1 !== pos0 && (await panelOpen()), 'previous / next moves to another post of the day (' + pos0 + ' → ' + pos1 + ')');
  await open('g' + VIDEO.r[0]); await p.waitForTimeout(600);
  ok(/facebook\.com/.test(await p.getAttribute('#pbody .pfmt a', 'href')) && /Video/.test(await p.textContent('#pbody .pfmt')), 'a video post says so and links to the video');
  await esc(); await esc();

  // ---- month list: format chips
  await hash('m2019-10'); await p.evaluate(() => document.getElementById('tmRight').scrollIntoView()); await p.waitForFunction(() => document.querySelectorAll('#tmList .tmrow').length > 0, null, { timeout: 15000 });
  const fm = data.x.fmtM['2019-10'];
  ok((await p.$$('#tmFmt [data-tmf]')).length === 1 + fm.filter(Boolean).length && new RegExp(String(fm[1]).replace(/\B(?=(\d{3})+(?!\d))/g, '.')).test(await p.textContent('#tmFmt [data-tmf="1"]')), 'October 2019 lists its formats with counts (' + fm.join(', ') + ')');
  await click('#tmFmt [data-tmf="1"]'); await p.waitForTimeout(300);
  ok(await p.$$eval('#tmList .tmrow em', (x) => x.length > 0 && x.every((e) => /^Foto/.test(e.textContent))), 'choosing «Foto» lists only photos');
  await click('#tmFmt [data-tmf="-1"]');
  ok(/Palabras/.test(await p.textContent('#tmRight')) && (await p.$$('#tmRight .tmsig [data-exq]')).length > 0, 'the month and year show their own words');

  // ---- eras
  await hash('eras-e6');
  ok((await p.$$('#erTable tbody tr')).length === 7 && /on/.test(await p.getAttribute('#erTable tbody tr:nth-child(6)', 'class')), 'seven eras in the table, the chosen one marked');
  await click('#erTable [data-ersort="n"]'); await p.waitForTimeout(200);
  const c1 = await p.$$eval('#erTable tbody tr td:nth-child(3)', (x) => x.map((e) => +e.textContent));
  await click('#erTable [data-ersort="n"]'); await p.waitForTimeout(200);
  const c2 = await p.$$eval('#erTable tbody tr td:nth-child(3)', (x) => x.map((e) => +e.textContent));
  const sorted = (a, d) => a.every((v, i) => i === 0 || (a[i - 1] - v) * d >= 0);
  ok((sorted(c1, 1) && sorted(c2, -1)) || (sorted(c1, -1) && sorted(c2, 1)), 'the «Hitos» header sorts, and flips on a second tap: ' + c1.join(',') + ' / ' + c2.join(','));
  ok((await p.$('#erTable th[aria-sort]')) !== null, 'the sorted column is announced (aria-sort)');
  const e6 = data.x.era.e6, dot = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  ok(new RegExp(dot(e6.n || e6[0] || 36023)).test(await p.textContent('#erA')) && /Lectura/.test(await p.textContent('#erA')), 'the era panel reads the group’s numbers for 2017–2020 and writes its «Lectura»');
  ok(await p.isVisible('#erB') && /La disputa por la rectoría/.test(await p.textContent('#erB h3')), 'it opens compared with the next era');
  await click('#erStripB [data-ercmp=""]'); await p.waitForTimeout(250);
  ok(!(await p.isVisible('#erB')) && (await p.getAttribute('.ergrid', 'class')).includes('one'), '«Ninguna» leaves a single panel');
  await click('#erStripA [data-erpick="e1"]'); await p.waitForTimeout(250);
  ok(/Los cimientos/.test(await p.textContent('#erA h3')) && (await p.evaluate(() => location.hash)) === '#eras-e1', 'picking another era updates the panel and the address');
  await click('#erA .eryrs button'); await p.waitForTimeout(500);
  ok(JSON.stringify(await vis()) === '["viaje"]' && (await year()) >= 1939 && (await year()) <= 1945, 'a year bar in the era travels there (' + (await year()) + ')');

  // ---- people
  await hash('personas');
  ok((await p.$$('#life .lifer')).length === data.chars.length, 'one lifeline per person (' + data.chars.length + ')');
  const nx = async () => parseFloat(await p.$eval('#lifeNeedle', (n) => n.style.left));
  await hash('y2019'); await hash('personas'); const x0 = await nx(); await hash('y1975'); await hash('personas'); const x1 = await nx();
  ok(x1 < x0 && (await p.textContent('#lifeNeedle')).trim() === '1975', 'the orange line follows the year of the journey (1975)');
  await click('#life .lifer'); await p.waitForTimeout(500);
  ok(await panelOpen(), 'a lifeline opens the person');
  await esc();

  // ---- tours
  await hash('y2019');
  const cards = await p.$$eval('#tourRow .tourcard', (x) => x.map((c) => c.getAttribute('data-tour') || 'quiz'));
  ok(cards.length >= 9 && cards.includes('tema-paro') && cards[cards.length - 1] === 'quiz', 'tour gallery: ' + cards.join(', '));
  await click('#tourRow [data-tour="tema-paro"]'); await p.waitForTimeout(500);
  const paro = data.events.filter((e) => !e.o && ({ paro: 1 })[TGof(e)]);
  const tb = () => p.textContent('#tourBar .tbhead');
  ok(await p.isVisible('#tourBar') && /parada 1 de \d+/.test(await tb()) && (await p.getAttribute('#viaje', 'class')).includes('touron') && !(await p.isVisible('#toursBox')), 'a tour starts at stop 1 and clears the stage: ' + (await tb()).slice(0, 48));
  const y1 = await year(); await click('#tourBar [data-tourstep="1"]'); await p.waitForTimeout(400);
  ok(/parada 2 de/.test(await tb()) && (await year()) >= y1, '«Siguiente» moves the needle to stop 2 (' + y1 + ' → ' + (await year()) + ')');
  await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  ok(/parada 3 de/.test(await tb()), '→ on the keyboard also advances the tour');
  ok((await p.$$('#tourBar .tbprog i.on')).length === 3, 'the progress marks three stops done');
  await click('#tourBar [data-open]'); await p.waitForTimeout(400); ok(await panelOpen(), '«Abrir el hito» opens the stop’s milestone'); await esc();
  ok(/parada 3 de/.test(await tb()), 'the tour is still there after closing the panel');
  await click('#tourBar [data-tourend]'); await p.waitForTimeout(300);
  ok(!(await p.isVisible('#tourBar')) && await p.isVisible('#toursBox') && !(await p.getAttribute('#viaje', 'class')).includes('touron'), '«Salir» brings the journey back');

  // ---- the year game
  await click('#tourRow [data-quiz]'); await p.waitForTimeout(400);
  ok(await p.isVisible('#quiz') && /ronda 1 de 5 · 0 puntos/.test(await p.textContent('#quiz')) && !(await p.isVisible('#tmLeft')), 'the game starts: round 1 of 5, the year’s answers hidden');
  let total = 0;
  for (let i = 0; i < 5; i++) {
    if (i === 0) { await p.focus('#dial'); for (let k = 0; k < 3; k++) await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(200); ok((await p.textContent('#qzYear')).trim() === String(await year()) && (await year()) === 1980, 'the button shows the year under the needle (' + (await year()) + ')'); }
    const guess = await year();
    await click('#quiz [data-quizgo="check"]'); await p.waitForTimeout(250);
    const ans = +(await p.textContent('#quiz .qzres b'));
    total += Math.max(0, 100 - Math.abs(guess - ans) * 5);
    if (i === 1) ok(ans >= 1939 && ans <= 2026 && (await year()) === ans, 'checking reveals the year (' + ans + ') and moves the needle to it');
    await click('#quiz [data-quizgo="next"]'); await p.waitForTimeout(200);
  }
  ok(new RegExp(total + ' / 500').test(await p.textContent('#quiz .qzbig')) && (await p.$$('#quiz .qzlog .tmrow')).length === 5, 'five rounds add up: ' + total + ' / 500, with the five answers listed');
  await click('#quiz [data-quizgo="exit"]'); await p.waitForTimeout(300);
  ok(!(await p.isVisible('#quiz')) && await p.isVisible('#tmLeft'), 'leaving the game restores the journey');

  // ---- English, and nothing broke
  await p.click('#lang'); await p.waitForTimeout(500);
  const navE = await p.$$eval('#nav a[data-view]', (x) => x.map((a) => a.textContent.trim()));
  ok(navE.join(',') === 'Journey,Calendar,Explore,Eras,People,Contributions', 'English nav: ' + navE.join(', '));
  await hash('calendario-2019'); ok(/Day by day/.test(await p.textContent('#calendario h2')) && /Torch march/.test(await p.textContent('#calSide')), 'English calendar and its preview');
  await hash('eras-e6'); ok(/Reading/.test(await p.textContent('#erA')) && /Prasca and the strikes|Prasca/.test(await p.textContent('#erA h3')), 'English era panel');
  await hash('explorar'); ok(/Explore every post/.test(await p.textContent('#explorar h2')), 'English explorer');
  const leak = await p.evaluate(() => [...document.querySelectorAll('#calendario, #explorar, #eras, #personas')].map((s) => s.textContent).join(' ').match(/undefined|\[object|NaN/));
  ok(!leak, 'no «undefined», «NaN» or «[object» in the new views');
  ok(errs.length === 0, 'no page errors (desktop) ' + JSON.stringify(errs.slice(0, 3)));
  await ctx.close();

  // ---- phone
  for (const [name, dev] of [['iPhone SE', { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['360 px', { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
    ctx = await b.newContext({ ...dev, colorScheme: 'dark' }); await ctx.addInitScript(init); p = await ctx.newPage(); const pe = []; p.on('pageerror', (e) => pe.push(String(e)));
    await p.goto(url); await p.waitForTimeout(1300); await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const over = [];
    for (const h of ['y2019', 'calendario-2019', 'explorar', 'eras-e6', 'personas', 'aportes']) {
      await p.evaluate((x) => { location.hash = '#' + x; }, h); await p.waitForTimeout(450);
      if (h === 'explorar') { await p.fill('#exQ', 'paro'); await p.evaluate(() => document.getElementById('exForm').requestSubmit()); await p.waitForFunction(() => document.querySelector('#exProg').hidden && document.querySelectorAll('#exList .tmrow').length > 0, null, { timeout: 60000 }); }
      const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) over.push(h + ':' + o);
    }
    ok(over.length === 0, name + ': no sideways overflow in any view ' + JSON.stringify(over));
    await p.evaluate(() => { location.hash = '#calendario-2019'; }); await p.waitForTimeout(400);
    const small = await p.$$eval('#calGrid .cd', (x) => x.filter((c) => { const r = c.getBoundingClientRect(); return r.width < 40 || r.height < 40; }).length);
    ok(small === 0, name + ': every calendar day is at least 40 px to tap');
    await p.evaluate(() => { location.hash = '#y2019'; }); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('[data-tour="tema-paro"]').click()); await p.waitForTimeout(500);
    const tby = await p.$eval('#tourBar', (e) => e.getBoundingClientRect().top), vh = dev.viewport.height;
    ok(tby < vh * 0.8, name + ': the tour card starts on the first screen (top at ' + Math.round(tby) + ' of ' + vh + ' px)');
    ok(pe.length === 0, name + ': no page errors ' + JSON.stringify(pe.slice(0, 2)));
    await ctx.close();
  }
  await b.close(); srv.close();
});
function TGof(e) { const TG = { gobierno: 'gob', politica: 'gob', paro: 'paro', conflicto: 'conf', academia: 'acad', sedes: 'acad', fundacion: 'acad', grados: 'acad', finanzas: 'fin', denuncias: 'den', campus: 'vida', juegos: 'vida', personal: 'vida' }; return TG[e.topic] || TG[(e.tags || [])[0]] || ''; }
