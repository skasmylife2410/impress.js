// Full runtime audit: languages × themes × widths. Usage: node audit2.js <page.html> <prefix> [shots]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const D = __dirname, MOCK = fs.readFileSync(path.join(D, 'mock.js'), 'utf8');
const skel = fs.readFileSync(path.join(D, 'testpage.js'), 'utf8').match(/const skel = ('[^\n]*');/)[1];
const page = eval(skel) + fs.readFileSync(path.join(D, process.argv[2] || 'Memoria.html'), 'utf8') + '</body></html>';
const prefix = process.argv[3] || 'aud', shots = process.argv[4] === 'shots';
const srv = http.createServer((q, r) => {
  const m = q.url.match(/^\/grupo\/(\d{4}-\d{2})\.json$/);
  if (m) { const f = path.join(D, 'grupo', m[1] + '.json'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'application/json' }); return r.end(fs.readFileSync(f)); }
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page);
});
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
    await p.evaluate(async () => { document.documentElement.style.scrollBehavior = 'auto'; for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } window.scrollTo(0, 0); });
    await p.waitForTimeout(600);
    const r = await p.evaluate(() => {
      const out = { overflow: document.documentElement.scrollWidth - innerWidth, bad: [], clipped: [] };
      const txt = document.body.innerText; ['undefined', 'NaN', '[object', 'null '].forEach((w) => { const i = txt.indexOf(w); if (i >= 0) out.bad.push(w + ' … ' + txt.slice(Math.max(0, i - 40), i + 30).replace(/\s+/g, ' ')); });
      document.querySelectorAll('h1,h2,h3,p,span,b,a,button,li,dt,dd,label').forEach((el) => {
        if (!el.offsetParent || el.closest('.tlscroll,.nav,.mini,#sheet,#panel,.sres,svg,.vh') || el.classList.contains('vh')) return;
        const cs = getComputedStyle(el); if (cs.textOverflow === 'ellipsis' || cs.overflow === 'visible' && el.scrollWidth <= el.clientWidth + 1) return;
        if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll' && el.children.length === 0) out.clipped.push(el.tagName + '.' + el.className + ': ' + el.textContent.slice(0, 40));
      });
      const r2 = []; document.querySelectorAll('section, .w, .shead').forEach((el) => { const bb = el.getBoundingClientRect(); if (bb.right > innerWidth + 1) r2.push((el.id || el.className) + ' right=' + Math.round(bb.right)); });
      out.wide = r2.slice(0, 5);
      return out;
    });
    if (r.overflow > 0) note(ctx0, 'page overflows sideways by ' + r.overflow + 'px');
    r.bad.forEach((x) => note(ctx0, 'text shows ' + x));
    r.clipped.slice(0, 6).forEach((x) => note(ctx0, 'clipped ' + x));
    r.wide.forEach((x) => note(ctx0, 'wider than screen ' + x));
    // open one of each kind of panel
    const ids = await p.evaluate(() => { const pick = (s) => { const e = document.querySelector(s); return e && e.getAttribute('data-open'); }; return [pick('[data-open^="h"]'), pick('[data-open^="g"]'), pick('[data-open^="post-"]'), pick('[data-open^="doc"]'), pick('.pline[data-open]'), 'day:2018-03-06', 'day:1999-08-10'].filter(Boolean); });
    for (const id of ids) {
      await p.evaluate((x) => { const b = document.createElement('button'); if (x.startsWith('day:')) b.setAttribute('data-day', x.slice(4)); else b.setAttribute('data-open', x); document.body.appendChild(b); b.click(); b.remove(); }, id);
      await p.waitForTimeout(id.startsWith('day:') ? 700 : 250);
      const pr = await p.evaluate(() => { const pb = document.getElementById('pbody'); const t = pb ? pb.innerText : ''; return { len: t.length, bad: ['undefined', 'NaN', '[object'].filter((w) => t.includes(w)), over: pb ? pb.scrollWidth - pb.clientWidth : 0 }; });
      if (pr.len < 20) note(ctx0, 'panel ' + id + ' is empty');
      pr.bad.forEach((w) => note(ctx0, 'panel ' + id + ' shows ' + w));
      if (pr.over > 2) note(ctx0, 'panel ' + id + ' overflows by ' + pr.over);
      if (shots && c.theme === 'dark' && (c.vp[0] === 1440 || c.vp[0] === 375) && c.lang === 'es' && id === 'day:2018-03-06') await p.screenshot({ path: path.join(D, 'shots/' + prefix + '-day-' + c.vp[0] + '.png') });
      await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    }
    if (shots && c.theme === 'dark' && c.lang === 'es' && (c.vp[0] === 1440 || c.vp[0] === 375)) await p.screenshot({ path: path.join(D, 'shots/' + prefix + '-full-' + c.vp[0] + '.png'), fullPage: true });
    errs.forEach((e) => note(ctx0, 'error ' + e.slice(0, 200)));
    const h = await p.evaluate(() => document.body.scrollHeight); if (c.lang === 'es' && c.theme === 'dark') console.log(ctx0, 'page height', h);
    await ctx.close();
  }
  console.log(issues.length ? issues.join('\n') : 'no issues');
  await b.close(); srv.close();
});
