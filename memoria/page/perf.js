const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const D = __dirname, MOCK = fs.readFileSync(path.join(D, 'mock.js'), 'utf8');
const skel = fs.readFileSync(path.join(D, 'testpage.js'), 'utf8').match(/const skel = ('[^\n]*');/)[1];
const page = eval(skel) + fs.readFileSync(path.join(D, process.argv[2]), 'utf8') + '</body></html>';
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page); });
srv.listen(0, async () => {
  const b = await chromium.launch();
  for (const dev of [null, devices['iPhone SE']]) {
    const ctx = await b.newContext(dev || { viewport: { width: 1440, height: 900 } }); await ctx.addInitScript({ content: 'window.__MOCK_CFG={uid:"u",level:"view",store:{}};\n' + MOCK });
    const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); if (dev) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t0 = Date.now(); await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'load' }); const tl = Date.now() - t0;
    const m = await p.evaluate(() => ({ nodes: document.getElementsByTagName('*').length, long: performance.getEntriesByType('longtask') ? 0 : 0 }));
    const tr = await p.evaluate(() => { const t = performance.now(); window.dispatchEvent(new Event('resize')); return new Promise((r) => setTimeout(() => r(performance.now() - t), 600)); });
    console.log(dev ? 'phone x4 cpu' : 'desktop', 'load', tl, 'ms; DOM nodes', m.nodes);
    await ctx.close();
  }
  await b.close(); srv.close();
});
