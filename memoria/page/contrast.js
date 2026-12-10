// Palette contrast test: text >= 4.5:1, marks >= 3:1, in both themes and on the dial's highlighted year.
const fs = require('fs'); const css = fs.readFileSync(__dirname + '/unslop.css', 'utf8');
const block = (re) => { const m = css.match(re); if (!m) throw new Error('missing ' + re); const o = {}; for (const x of m[1].matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) o[x[1]] = x[2]; return o; };
const dark = block(/:root \{([\s\S]*?)\}/), light = Object.assign({}, dark, block(/:root\[data-theme="light"\] \{([\s\S]*?)\}/));
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const x = [lum(a), lum(b)].sort((p, q) => q - p); return (x[0] + 0.05) / (x[1] + 0.05); };
let fail = 0, n = 0;
const chk = (theme, T, fg, bg, min) => { n++; const r = cr(T[fg], T[bg]); if (r < min) { fail++; console.log('FAIL', theme, fg, 'on', bg, r.toFixed(2), '<', min); } };
for (const [name, T] of [['dark', dark], ['light', light]]) {
  for (const bg of ['bg', 'card']) {
    ['ink', 'ink2', 'mid', 'bad'].forEach((fg) => chk(name, T, fg, bg, 4.5));
    ['acc', 't-gob', 't-paro', 't-conf', 't-acad', 't-den', 't-fin', 't-vida', 'line2'].forEach((fg) => chk(name, T, fg, bg, fg === 'line2' ? 1.3 : 3));
  }
  chk(name, T, 'on-acc', 'acc', 4.5);
}
// the dial: markers sit on alternating era bands (card) and on the highlighted year (hl)
for (const [name, T] of [['dark', dark], ['light', light]]) ['acc', 'ink', 'mid', 't-gob', 't-paro', 't-conf', 't-acad', 't-den', 't-fin', 't-vida'].forEach((fg) => chk(name + ' dial', T, fg, 'hl', 3));
console.log(fail ? fail + ' of ' + n + ' contrast checks fail' : 'PASS all ' + n + ' contrast checks');
process.exitCode = fail ? 1 : 0;
