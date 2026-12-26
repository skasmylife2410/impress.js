// Tests for patch 15 (updated for patch 18): page scrolling over the dial, inferred titles, Líneas personales, the story-kind field, text hardening.
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const D = __dirname, MOCK = fs.readFileSync(path.join(D, 'mock.js'), 'utf8'), page = fs.readFileSync(path.join(D, 'auditpage.html'));
const pub = (k, o) => ['publicado/' + k, Object.assign({ nombre: '', rol: 'egr', programa: '', desde: '', hasta: '', titulo: 'T', historia: 'Historia de prueba.', cuando: '', hito: '', cert: 'vivido', revisado: false, archivos: [], en: '2026-11-20T10:00:00Z' }, o)];
const store = Object.fromEntries([
  pub('apers00001', { tipo: 'personal', nombre: 'Rosa M.', rol: 'egr', programa: 'Química y Farmacia', desde: '1982', hasta: '1987', titulo: 'El laboratorio sin agua', cuando: '1984-03' }),
  pub('apers00002', { tipo: 'personal', nombre: '', rol: 'doc', programa: 'Ingeniería Química', desde: '1986', hasta: '', titulo: 'Treinta años de clases', cuando: '1999' }),
  pub('apers00003', { tipo: 'personal', nombre: 'Kevin P.', rol: 'est', programa: 'Derecho', desde: '2016', hasta: '2021', titulo: 'Mi primer paro', cuando: '2018-10-11' }),
  pub('apers00004', { tipo: 'personal', nombre: 'Sin año', rol: 'otro', titulo: 'Un recuerdo sin fecha' }),
  pub('ahist00001', { tipo: 'historia', nombre: 'Luis', titulo: 'La marcha de las antorchas', cuando: '2019-10-31' })
]);
const srv = http.createServer((q, r) => { if (q.url.startsWith('/_blob/')) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page); });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
srv.listen(0, async () => {
  const url = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch();
  const init = (lvl) => ({ content: 'window.__MOCK_CFG=' + JSON.stringify({ uid: 'u_owner', level: lvl || 'owner', store: JSON.parse(JSON.stringify(store)) }) + ';window.__storeBlob=async()=>{};window.__delBlob=async()=>{};\n' + MOCK });
  // ---- desktop ----
  let ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }); await ctx.addInitScript(init());
  let p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(url); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('dial').scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(200);
  const box = await (await p.$('#dial')).boundingBox(), y0 = await p.evaluate(() => scrollY), yr0 = await p.$eval('#dial', (d) => d.getAttribute('aria-valuenow'));
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(60); }
  await p.waitForTimeout(400);
  ok((await p.evaluate(() => scrollY)) > y0 + 200, 'vertical wheel over the dial scrolls the page');
  ok((await p.$eval('#dial', (d) => d.getAttribute('aria-valuenow'))) === yr0, 'the wheel does not move the year');
  // inferred titles
  const body = await p.evaluate(() => document.body.innerText);
  ok(!/(Publicación|Foto|Video|Contenido compartido) sin texto/.test(body), 'no "publicación sin texto" labels left on the page');
  await p.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-open', 'g2688684377883925'); document.body.appendChild(b); b.click(); b.remove(); }); await p.waitForTimeout(400);
  ok(/Hilo de debate sobre «Asambleas, golpes y fin del paro»/.test(await p.textContent('#pbody')), 'a text-less post gets an inferred title: "Hilo de debate sobre «Asambleas, golpes y fin del paro»"');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(/Arrastra la aguja naranja/.test(body), 'the intro says how to use the dial');
  // Líneas personales
  await p.evaluate(() => { location.hash = '#aportes'; }); await p.waitForTimeout(400);
  ok(await p.isVisible('#linWrap') && await p.isVisible('a[href="#aportes"]') && !(await p.isVisible('#apEmpty')), 'Líneas personales sit inside Aportes, with its nav link');
  const gens = await p.$$eval('#linBody .lgen > h3', (h) => h.map((x) => x.textContent));
  ok(gens.length === 3 && /los 80/.test(gens[0]) && /2010/.test(gens[1]) && /Sin año/.test(gens[2]), 'three generation groups in order: ' + JSON.stringify(gens));
  ok((await p.$$('#vozCards .vcard')).length === 1, 'Voces shows only the historical contribution');
  await p.evaluate(() => document.getElementById('aportes').scrollIntoView()); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(D, 'shots/unslop/lineas-desk.png') });
  await p.click('[data-open="ap-apers00001"]'); await p.waitForTimeout(500);
  const pt = await p.textContent('#pbody');
  ok(/El laboratorio sin agua/.test(pt) && !(await p.$('#pbody [data-goto]')), 'a line opens its story, with no "show on the line" button');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // text-less post panel says the title is inferred
  await p.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-open', 'g2688684377883925'); document.body.appendChild(b); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); b.remove(); }); await p.waitForTimeout(500);
  ok(/se infiere de la fecha/.test(await p.textContent('#pbody')), 'post panel explains the inferred title');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // the form: kind of story, generation year required, hardening
  await p.evaluate(() => document.querySelector('#aportes [data-aportar][data-tipo="personal"]').click()); await p.waitForTimeout(500);
  ok(await p.isChecked('input[name="tipo"][value="personal"]'), '"Agregar mi línea" opens the form on "Mi línea personal"');
  ok(!(await p.isVisible('#aHitoF')), 'the milestone picker is hidden for personal lines');
  await p.fill('input[name="nombre"]', 'Ana‮gnp.exe​'); await p.fill('input[name="titulo"]', 'Mi primer día en el bloque D');
  await p.fill('textarea[name="historia"]', 'Llegué un lunes de lluvia y nadie sabía dónde quedaba el salón. Terminamos en la cafetería hablando hasta tarde.');
  for (let i = 0; i < 4; i++) { const c = await p.$('input[name="c' + i + '"]'); if (c) await c.check(); }
  await p.fill('input[name="desde"]', ''); await p.click('#aSend'); await p.waitForTimeout(300);
  ok(/desde qué año/.test(await p.textContent('#aMsg')), 'a personal line without a start year is refused with a clear message');
  await p.fill('input[name="desde"]', '1991'); await p.click('#aSend'); await p.waitForTimeout(1200);
  const env = await p.evaluate(() => window.__mockStore['envios/u_owner']); const last = env && env.aportes[env.aportes.length - 1];
  ok(last && last.tipo === 'personal' && last.hito === '', 'the stored contribution is marked personal with no milestone');
  ok(env && env.quien.nombre === 'Anagnp.exe', 'direction-override and zero-width characters are stripped (' + JSON.stringify(env && env.quien.nombre) + ')');
  // review + publish keeps the kind
  await p.click('[data-atab="rev"]'); await p.waitForTimeout(400);
  ok(/Mi línea personal/.test(await p.textContent('#aRev')), 'review card shows the kind of story');
  const k = last.k; await p.evaluate((kk) => { const d = document.querySelector('details[data-q="' + kk + '"]'); d.open = true; }, k); await p.waitForTimeout(300);
  await p.click('[data-qact="pub"][data-k="' + k + '"]'); await p.waitForTimeout(400);
  if (!(await p.evaluate((kk) => 'publicado/' + kk in window.__mockStore, k))) { await p.click('[data-qact="pub"][data-k="' + k + '"]'); await p.waitForTimeout(800); }
  const pd = await p.evaluate((kk) => window.__mockStore['publicado/' + kk], k);
  ok(pd && pd.tipo === 'personal', 'publishing keeps the story personal');
  ok(errs.length === 0, 'no page errors (desktop) ' + JSON.stringify(errs));
  await ctx.close();
  // ---- phone ----
  ctx = await b.newContext({ ...devices['iPhone 13'], colorScheme: 'dark' }); await ctx.addInitScript(init()); p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(url); await p.waitForTimeout(1500);
  await p.evaluate(() => document.getElementById('aportes').scrollIntoView()); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(D, 'shots/unslop/lineas-phone.png') });
  ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'phone: no sideways page overflow');
  ok(errs.length === 0, 'no page errors (phone) ' + JSON.stringify(errs));
  await b.close(); srv.close();
});
