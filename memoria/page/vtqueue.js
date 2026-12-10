// Review-queue test for the VirusTotal results: display, no fetch of a flagged file, publish gate, full-scan request, sender label.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http'), zlib = require('zlib'), crypto = require('crypto');
const D = __dirname, MOCK = fs.readFileSync(path.join(D, 'mock.js'), 'utf8');
function png(w, h) { // small solid PNG
  const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 0; raw[o + 1] = 55; raw[o + 2] = 137; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const id = (n) => n.padEnd(32, '0');
const blobs = { [id('a1')]: [png(64, 48), 'image/png'], [id('a2')]: [PDF, 'application/pdf'], [id('b1')]: [png(80, 60), 'image/png'], [id('b2')]: [PDF, 'application/pdf'], [id('o1')]: [PDF, 'application/pdf'] };
const rec = (k, tipo) => ({ id: id(k), tipo, bytes: blobs[id(k)][0].length, sha256: sha(blobs[id(k)][0]), sha256s: sha(blobs[id(k)][0]), nombre: k + (tipo === 'pdf' ? '.pdf' : '.png'), checks: [] });
const ap = (k, t, files) => ({ k, creado: '2026-11-20T10:00:00Z', titulo: t, historia: 'Una historia de prueba suficientemente larga para pasar la validación del formulario de aportes.', cuando: '2019-10-31', hito: '', cert: 'vivido', archivos: files, consent: true });
const quien = { nombre: 'Prueba', anon: false, rol: 'est', programa: 'Historia', desde: '2015', hasta: '2020' };
const store = {
  'envios/u_alice': { v: 1, quien, aportes: [ap('aalice0001', 'Aporte con archivo marcado', [rec('a1', 'foto'), rec('a2', 'pdf')])] },
  'estado/u_alice': { aportes: {}, vt: { [id('a1')]: { r: 'nuevo', m: 0, s: 0, n: 0, modo: 'huella', en: '2026-11-29T10:00:00Z' }, [id('a2')]: { r: 'alerta', m: 31, s: 2, n: 64, modo: 'huella', en: '2026-11-29T10:00:00Z' } } },
  'envios/u_bob': { v: 1, quien, aportes: [ap('abob000001', 'Aporte sin revisar del todo', [rec('b1', 'foto'), rec('b2', 'pdf')])] },
  'estado/u_bob': { aportes: {}, vt: { [id('b2')]: { r: 'nuevo', m: 0, s: 0, n: 0, modo: 'huella', en: '2026-11-29T10:00:00Z' } } },
  'envios/u_owner': { v: 1, quien, aportes: [ap('aowner0001', 'Mi propio aporte', [rec('o1', 'pdf')])] },
  'estado/u_owner': { aportes: {}, vt: { [id('o1')]: { r: 'limpio', m: 0, s: 0, n: 66, modo: 'huella', en: '2026-11-29T10:00:00Z' } } }
};
const page = fs.readFileSync(path.join(D, 'auditpage.html'));
const srv = http.createServer((q, r) => {
  const m = q.url.match(/^\/_blob\/([A-Za-z0-9_-]+)/);
  if (m) { const b = blobs[m[1]]; fetched.push(m[1]); if (!b) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': b[1] }); return r.end(b[0]); }
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page);
});
const fetched = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
srv.listen(0, async () => {
  const port = srv.address().port, b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
  await ctx.addInitScript({ content: 'window.__MOCK_CFG=' + JSON.stringify({ uid: 'u_owner', level: 'owner', store }) + ';window.__storeBlob=async(id,b64,type)=>{await fetch("/_put/"+id,{method:"POST",body:b64})};window.__delBlob=async()=>{};\n' + MOCK });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('http://127.0.0.1:' + port + '/'); await p.waitForTimeout(1500);
  await p.click('#openAporte'); await p.waitForTimeout(300);
  await p.click('[data-atab="mine"]'); await p.waitForTimeout(300);
  const mine = await p.textContent('#aMine'); ok(/Antivirus: sin alertas/.test(mine), 'sender sees "Antivirus: sin alertas" on a clean file');
  await p.click('[data-atab="rev"]'); await p.waitForTimeout(300);
  ok(/Claude corre el escaneo/.test(await p.textContent('#aRev')), 'review panel explains when scans run');
  await p.evaluate(() => document.querySelectorAll('details.qcard').forEach((d) => { d.open = true; })); await p.waitForTimeout(1500);
  const txt = await p.textContent('#aRev');
  ok(/31 de 64 antivirus lo marcan como malicioso/.test(txt), 'flagged file shows the detection count');
  ok(/VirusTotal: aún sin revisar/.test(txt), 'unchecked photo shows pending');
  ok(/VirusTotal no conoce este archivo/.test(txt), 'unknown file explained');
  ok(!fetched.includes(id('a2')), 'flagged file was never fetched by the browser (fetched: ' + fetched.map((x) => x.slice(0, 2)).join(',') + ')');
  ok(await p.$('.qfile.held') !== null && await p.$('.qfile.held img, .qfile.held video') === null, 'flagged file has no preview');
  ok(await p.$('[data-vtask="' + id('b2') + '"]') !== null, 'unknown PDF offers a full scan');
  ok(await p.$('[data-vtask="' + id('a1') + '"]') === null, 'photos never offer a full scan');
  await p.screenshot({ path: path.join(D, 'shots/unslop/vt-queue.png'), fullPage: false });
  await p.evaluate(() => document.querySelector('.qfile.held').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(D, 'shots/unslop/vt-card-flagged.png') });
  await p.evaluate((x) => document.querySelector('[data-vtask="' + x + '"]').scrollIntoView({ block: 'center' }), id('b2')); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(D, 'shots/unslop/vt-card-pending.png') });
  // publish gate: flagged
  ok(await p.$eval('[data-qact="pub"][data-k="aalice0001"]', (b) => b.disabled), 'Publicar is disabled on a flagged submission');
  ok(/No se puede publicar/.test(await p.textContent('[data-qmsg="aalice0001"]')), 'the reason is shown next to it');
  await p.evaluate(() => { const b = document.querySelector('[data-qact="pub"][data-k="aalice0001"]'); b.disabled = false; b.click(); }); await p.waitForTimeout(400);
  ok(/No se puede publicar/.test(await p.textContent('[data-qmsg="aalice0001"]')), 'a forced click is still refused by the gate');
  ok(/no lo descarga ni lo muestra/.test(await p.textContent('details[data-q="aalice0001"]')) && !/Revisando/.test(await p.textContent('[data-rv="' + id('a2') + '"]')), 'flagged file says it is not opened, no endless spinner');
  ok(!(await p.evaluate(() => 'publicado/aalice0001' in window.__mockStore)), 'nothing was written to publicado for the flagged one');
  // full-scan request
  await p.click('[data-vtask="' + id('b2') + '"]'); await p.waitForTimeout(100);
  await p.click('[data-vtask="' + id('b2') + '"]'); await p.waitForTimeout(500);
  const pide = await p.evaluate((x) => (window.__mockStore['estado/u_bob'].vtpide || {})[x], id('b2'));
  ok(!!pide, 'two taps record a full-scan request in estado/u_bob.vtpide');
  ok(/Análisis completo pedido/.test(await p.textContent('details[data-q="abob000001"]')), 'request shows as pending');
  // publish gate: pending, needs a second tap
  await p.evaluate(() => document.querySelectorAll('details.qcard').forEach((d) => { d.open = true; })); await p.waitForTimeout(300);
  await p.click('[data-qact="pub"][data-k="abob000001"]'); await p.waitForTimeout(300);
  ok(/Toca Publicar otra vez/.test(await p.textContent('[data-qmsg="abob000001"]')), 'pending check asks for a second tap');
  ok(!(await p.evaluate(() => 'publicado/abob000001' in window.__mockStore)), 'first tap does not publish');
  await p.click('[data-qact="pub"][data-k="abob000001"]'); await p.waitForTimeout(3000);
  const pub = await p.evaluate(() => window.__mockStore['publicado/abob000001']);
  ok(!!pub && pub.archivos.length === 2, 'second tap publishes (' + (pub ? pub.archivos.length : 0) + ' files)');
  const st = await p.evaluate(() => window.__mockStore['estado/u_bob']);
  ok(st.aportes.abob000001 && st.aportes.abob000001.s === 'publicado' && !(st.vt && st.vt[Object.keys(st.vt)[0]] && Object.keys(st.vt).length) && !(st.vtpide && Object.keys(st.vtpide).length), 'publish clears that submission\'s VirusTotal entries');
  ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); srv.close();
});
