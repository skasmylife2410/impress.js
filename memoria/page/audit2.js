// Full runtime audit: languages × themes × widths. Usage: node audit2.js <page.html> <prefix> [shots]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const D = __dirname, MOCK = fs.readFileSync(path.join(D, 'mock.js'), 'utf8');
const skel = fs.readFileSync(path.join(D, 'testpage.js'), 'utf8').match(/const skel = ('[^\n]*');/)[1];
const page = eval(skel) + fs.readFileSync(path.join(D, process.argv[2] || 'Memoria.html'), 'utf8') + '</body></html>';
const prefix = process.argv[3] || 'aud', shots = process.argv[4] === 'shots';
const srv = require('./serve.js')(D, page);
const issues = [];
const note = (ctx, m) => { issues.push(ctx + ': ' + m); };
srv.listen(0, async () => {
  const url = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch();
  const combos = [];
  for (const lang of ['es', 'en']) for (const theme of ['dark', 'light']) for (const vp of [[1440, 900], [393, 852], [375, 667], [360, 740]]) combos.push({ lang, theme, vp });
  for (const c of combos) {
    const ctx0 = c.lang + '/' + c.theme + '/' + c.vp[0];
    const mob = c.vp[0] < 500;
    const ctx = await b.newContext({ viewport: { width: c.vp[0], height: c.vp[1] }, deviceScaleFactor: 1, isMobile: mob, hasTouch: mob, colorScheme: c.theme });
    await ctx.addInitScript({ content: 'window.__MOCK_CFG={uid:"u_owner",level:"owner",store:{}};window.__storeBlob=async()=>{};window.__delBlob=async()=>{};\n' + MOCK });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.goto(url); await p.waitForTimeout(900);
    if (c.lang === 'en') { await p.click('#lang'); await p.waitForTimeout(500); }
    if ((await p.evaluate(() => document.documentElement.getAttribute('data-theme'))) !== c.theme && (await p.evaluate(() => getComputedStyle(document.body).backgroundColor)) !== (c.theme === 'light' ? 'rgb(244, 246, 250)' : 'rgb(0, 19, 46)')) { await p.click('#theme'); await p.waitForTimeout(300); }
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const sweep = async (where) => {
      await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } window.scrollTo(0, 0); });
      await p.waitForTimeout(350);
      const r = await p.evaluate(() => {
        const out = { overflow: document.documentElement.scrollWidth - innerWidth, bad: [], clipped: [] };
        const txt = document.body.innerText; ['undefined', 'NaN', '[object', 'null '].forEach((w) => { const i = txt.indexOf(w); if (i >= 0) out.bad.push(w + ' … ' + txt.slice(Math.max(0, i - 40), i + 30).replace(/\s+/g, ' ')); });
        document.querySelectorAll('h1,h2,h3,h4,p,span,b,a,button,li,dt,dd,label,td,th').forEach((el) => {
          if (!el.offsetParent || el.closest('.tlscroll,.nav,.mini,#sheet,#panel,.sres,svg,.vh,.tourrow,.tmeras,.tmtops,.calstrip,.mstrip,.ertab') || el.classList.contains('vh')) return;
          const cs = getComputedStyle(el); if (cs.textOverflow === 'ellipsis' || cs.overflow === 'visible' && el.scrollWidth <= el.clientWidth + 1) return;
          if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll' && el.children.length === 0) out.clipped.push(el.tagName + '.' + el.className + ': ' + el.textContent.slice(0, 40));
        });
        const r2 = []; document.querySelectorAll('section, .w, .shead, .wrap > *').forEach((el) => { if (!el.offsetParent) return; const bb = el.getBoundingClientRect(); if (bb.right > innerWidth + 1) r2.push((el.id || el.className) + ' right=' + Math.round(bb.right)); });
        out.wide = r2.slice(0, 5);
        // text sitting on top of other text in the same row (labels that collide)
        const tx = [...document.querySelectorAll('.lifeax span, .mstax span, .ert td, .ert th, .ernums li, .cmh > *, .tbhead > *, .erb > *')].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && e.textContent.trim());
        out.hit = [];
        for (let a = 0; a < tx.length; a++) for (let c = a + 1; c < Math.min(tx.length, a + 4); c++) { if (tx[a].parentNode !== tx[c].parentNode) continue; const A = tx[a].getBoundingClientRect(), B = tx[c].getBoundingClientRect(); const ox = Math.min(A.right, B.right) - Math.max(A.left, B.left), oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); if (ox > 3 && oy > 3 && out.hit.length < 4) out.hit.push(tx[a].textContent.trim().slice(0, 18) + ' × ' + tx[c].textContent.trim().slice(0, 18)); }
        return out;
      });
      if (r.overflow > 0) note(ctx0, where + ': page overflows sideways by ' + r.overflow + 'px');
      r.bad.forEach((x) => note(ctx0, where + ': text shows ' + x));
      r.clipped.slice(0, 6).forEach((x) => note(ctx0, where + ': clipped ' + x));
      r.wide.forEach((x) => note(ctx0, where + ': wider than screen ' + x));
      r.hit.forEach((x) => note(ctx0, where + ': labels collide ' + x));
    };
    for (const h of ['y2019', 'calendario-2019', 'calendario-1971', 'explorar', 'eras-e6', 'eras-e2', 'personas', 'aportes']) {
      await p.evaluate((x) => { location.hash = '#' + x; }, h); await p.waitForTimeout(400);
      if (h === 'explorar') { await p.fill('#exQ', 'esmad'); await p.evaluate(() => document.getElementById('exForm').requestSubmit()); await p.waitForFunction(() => document.querySelector('#exProg').hidden && document.querySelectorAll('#exList .tmrow').length > 0, null, { timeout: 60000 }); await p.waitForTimeout(500); }
      await sweep(h);
    }
    await p.evaluate(() => { location.hash = '#y2019'; }); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('[data-tour="era-e6"]').click()); await p.waitForTimeout(400); await sweep('tour');
    await p.evaluate(() => document.querySelector('[data-quiz]').click()); await p.waitForTimeout(400); await sweep('quiz');
    await p.evaluate(() => document.querySelector('[data-quizgo="exit"]').click()); await p.waitForTimeout(300);
    // open one of each kind of panel
    const ids = await p.evaluate(() => { const pick = (s) => { const e = document.querySelector(s); return e && e.getAttribute('data-open'); }; return [pick('[data-open^="h"]'), pick('[data-open^="g"]'), pick('[data-open^="post-"]'), pick('[data-open^="doc"]'), pick('.pline[data-open]'), 'day:2018-03-06', 'day:1999-08-10', 'day:2019-10-31', 'thread'].filter(Boolean); });
    for (const id of ids) {
      if (id === 'thread') { await p.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-day', '2019-10-31'); document.body.appendChild(b); b.click(); b.remove(); }); await p.waitForTimeout(700); await p.evaluate(() => document.querySelector('#pbody .relrow[data-open^="g"]').click()); await p.waitForTimeout(1100); }
      else await p.evaluate((x) => { const b = document.createElement('button'); if (x.startsWith('day:')) b.setAttribute('data-day', x.slice(4)); else b.setAttribute('data-open', x); document.body.appendChild(b); b.click(); b.remove(); }, id);
      await p.waitForTimeout(id.startsWith('day:') ? 700 : 250);
      const pr = await p.evaluate(() => { const pb = document.getElementById('pbody'); const t = pb ? pb.innerText : ''; return { len: t.length, bad: ['undefined', 'NaN', '[object'].filter((w) => t.includes(w)), over: pb ? pb.scrollWidth - pb.clientWidth : 0 }; });
      if (pr.len < 20) note(ctx0, 'panel ' + id + ' is empty');
      pr.bad.forEach((w) => note(ctx0, 'panel ' + id + ' shows ' + w));
      if (pr.over > 2) note(ctx0, 'panel ' + id + ' overflows by ' + pr.over);
      if (shots && c.theme === 'dark' && (c.vp[0] === 1440 || c.vp[0] === 375) && c.lang === 'es' && id === 'day:2018-03-06') await p.screenshot({ path: path.join(D, 'shots/' + prefix + '-day-' + c.vp[0] + '.png') });
      await p.keyboard.press('Escape'); await p.waitForTimeout(150); if (id === 'thread') { await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
    }
    if (shots && c.theme === 'dark' && c.lang === 'es' && (c.vp[0] === 1440 || c.vp[0] === 375)) await p.screenshot({ path: path.join(D, 'shots/' + prefix + '-full-' + c.vp[0] + '.png'), fullPage: true });
    errs.forEach((e) => note(ctx0, 'error ' + e.slice(0, 200)));
    const h = await p.evaluate(() => document.body.scrollHeight); if (c.lang === 'es' && c.theme === 'dark') console.log(ctx0, 'page height', h);
    await ctx.close();
  }
  console.log(issues.length ? issues.join('\n') : 'no issues');
  await b.close(); srv.close();
});
