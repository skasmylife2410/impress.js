// Labelled before/after review board. Usage: node boards.js spec.json out.png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), out = process.argv[3], W = spec.colWidth;
  const img = (f) => (f ? '<img src="data:image/png;base64,' + fs.readFileSync(path.join(__dirname, 'shots', f)).toString('base64') + '" style="width:' + W + 'px;display:block;border:1px solid #2a3b5c">' : '<div class="none" style="width:' + W + 'px">' + (spec.noneText || '') + '</div>');
  let html = '<!doctype html><meta charset=utf-8><style>body{margin:0;padding:32px;background:#0d0f14;color:#e9edf5;font:15px/1.4 system-ui,sans-serif}h1{font-size:22px;margin:0 0 6px}p.s{margin:0 0 24px;color:#9aa6bd}' +
    '.g{display:grid;grid-template-columns:180px ' + W + 'px ' + W + 'px;gap:16px 24px;align-items:start}.h{font-weight:600;color:#9aa6bd;text-transform:none}.cap{font-weight:600;padding-top:4px}.cap small{display:block;font-weight:400;color:#9aa6bd;margin-top:4px}' +
    '.none{height:120px;display:flex;align-items:center;justify-content:center;border:1px dashed #3a4660;color:#7d8aa3;font-size:14px;text-align:center;padding:0 16px;box-sizing:border-box}</style>' +
    '<h1>' + spec.title + '</h1><p class="s">' + spec.sub + '</p><div class="g"><div></div><div class="h">' + spec.cols[0] + '</div><div class="h">' + spec.cols[1] + '</div>';
  spec.rows.forEach((r) => { html += '<div class="cap">' + r[0] + (r[3] ? '<small>' + r[3] + '</small>' : '') + '</div>' + img(r[1]) + img(r[2]); });
  html += '</div>';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 180 + W * 2 + 48 + 64, height: 800 } });
  await p.setContent(html); await p.waitForTimeout(500); await p.screenshot({ path: out, fullPage: true }); await b.close(); console.log('board', out);
})();
