// Cut a full-page screenshot into N columns side by side. Usage: node board.js in.png out.png cols scale
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const [inp, out, cols = 4, scale = 0.5] = process.argv.slice(2); const n = +cols, k = +scale;
  const b64 = fs.readFileSync(inp).toString('base64');
  const b = await chromium.launch(), p = await b.newPage();
  await p.setContent('<img id=i src="data:image/png;base64,' + b64 + '">'); const [W, H] = await p.$eval('#i', (i) => [i.naturalWidth, i.naturalHeight]);
  const seg = Math.ceil(H / n), w = Math.round(W * k), h = Math.round(seg * k), gap = 24;
  let html = '<body style="margin:0;background:#333;display:flex;gap:' + gap + 'px;width:' + (w * n + gap * (n - 1)) + 'px">';
  for (let i = 0; i < n; i++) html += '<div style="width:' + w + 'px;height:' + h + 'px;background:url(data:image/png;base64,' + b64 + ') 0 ' + (-i * h) + 'px/' + w + 'px ' + Math.round(H * k) + 'px no-repeat"></div>';
  await p.setViewportSize({ width: w * n + gap * (n - 1), height: h }); await p.setContent(html + '</body>'); await p.waitForTimeout(300);
  await p.screenshot({ path: out }); await b.close(); console.log(W, H, '->', w * n + gap * (n - 1), h);
})();
