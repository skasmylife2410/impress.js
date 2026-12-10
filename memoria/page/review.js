// Viewport shots of named parts of a page. Usage: node review.js <page.html> <prefix> <desk|phone> name=selector[@dy][!action] ...
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const D = __dirname, MOCK = fs.readFileSync(path.join(D, 'mock.js'), 'utf8');
const skel = fs.readFileSync(path.join(D, 'testpage.js'), 'utf8').match(/const skel = ('[^\n]*');/)[1];
const [file, prefix, mode, ...targets] = process.argv.slice(2);
const page = eval(skel) + fs.readFileSync(path.join(D, file), 'utf8') + '</body></html>';
const srv = http.createServer((q, r) => {
  const m = q.url.match(/^\/grupo\/(\d{4}-\d{2})\.json$/);
  if (m) { const f = path.join(D, 'grupo', m[1] + '.json'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'application/json' }); return r.end(fs.readFileSync(f)); }
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page);
});
srv.listen(0, async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(mode === 'phone' ? { ...devices['iPhone SE'], deviceScaleFactor: 2, colorScheme: 'dark' } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  await ctx.addInitScript({ content: 'window.__MOCK_CFG={uid:"u_owner",level:"owner",store:{}};window.__storeBlob=async()=>{};window.__delBlob=async()=>{};\n' + MOCK });
  const p = await ctx.newPage(); await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { document.documentElement.style.scrollBehavior = 'auto'; for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } });
  for (const tgt of targets) {
    const [name, rest] = tgt.split('='); const [selDy, action] = rest.split('!'); const [sel, dy] = selDy.split('@');
    const ok = await p.evaluate(([s, d]) => { const el = document.querySelector(s); if (!el) return false; window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 64 + (+d || 0)); return true; }, [sel, dy]);
    if (!ok) { console.log('missing', name, sel); continue; }
    if (action) { await p.evaluate((a) => { const el = document.querySelector(a); if (el) el.click(); }, action); }
    await p.waitForTimeout(1400);
    await p.screenshot({ path: path.join(D, 'shots/rv-' + prefix + '-' + name + '.png') });
    if (action) { await p.evaluate((a) => { const el = document.querySelector(a); if (el) el.click(); }, action); await p.waitForTimeout(200); }
  }
  console.log('done', prefix); await b.close(); srv.close();
});
