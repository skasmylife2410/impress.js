// Static checks: translation keys used vs defined, in both languages.
const fs = require('fs'); const s = fs.readFileSync(process.argv[2], 'utf8');
const body = s.slice(s.indexOf('</style>'));
// collect top-level keys of an object literal starting at "es: {" / "en: {" inside a given var
function keysOf(start) {
  let i = s.indexOf('{', start), depth = 0, keys = new Set(), tok = '';
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === "'" || c === '"' || c === '`') { const q = c; j++; while (j < s.length && s[j] !== q) { if (s[j] === '\\') j++; j++; } continue; }
    if (c === '{' || c === '[' || c === '(') depth++;
    else if (c === '}' || c === ']' || c === ')') { depth--; if (depth === 0) return keys; }
    else if (depth === 1) { const m = /^\s*([A-Za-z_$][\w$]*)\s*:/.exec(s.slice(j, j + 60)); if (m && /[{,\s]/.test(s[j - 1] || ',')) { keys.add(m[1]); j += m[0].length - 1; } }
  }
  return keys;
}
const sIdx = s.indexOf('var S = {'); const es = keysOf(s.indexOf('es: {', sIdx)), en = keysOf(s.indexOf('en: {', s.indexOf('es: {', sIdx) + 10));
const aIdx = s.indexOf('var AS = {'); if (aIdx > 0) { const ae = keysOf(s.indexOf('es: {', aIdx)), an = keysOf(s.indexOf('en: {', s.indexOf('es: {', aIdx) + 10)); console.log('AS es/en', ae.size, an.size, 'diff', [...ae].filter((k) => !an.has(k)).concat([...an].filter((k) => !ae.has(k))).join(',') || '-'); ae.forEach((k) => es.add(k)); an.forEach((k) => en.add(k)); }
console.log('S.es keys', es.size, 'S.en keys', en.size);
console.log('only in es:', [...es].filter((k) => !en.has(k)).join(', ') || '-');
console.log('only in en:', [...en].filter((k) => !es.has(k)).join(', ') || '-');
const used = new Set([...body.matchAll(/\bt\('([A-Za-z0-9_]+)'\)/g)].map((m) => m[1]).concat([...body.matchAll(/data-t="([A-Za-z0-9_]+)"/g)].map((m) => m[1])));
console.log('used but missing in es:', [...used].filter((k) => !es.has(k)).join(', ') || '-');
console.log('used but missing in en:', [...used].filter((k) => !en.has(k)).join(', ') || '-');
// chart text dictionary (tx)
const ti = s.indexOf('var TX = {'); if (ti > 0) { const a = keysOf(s.indexOf('es: {', ti)), b = keysOf(s.indexOf('en: {', s.indexOf('es: {', ti) + 10)); console.log('TX es/en', a.size, b.size, 'diff', [...a].filter((k) => !b.has(k)).concat([...b].filter((k) => !a.has(k))).join(',') || '-'); const usedTx = new Set([...body.matchAll(/\btx\('([A-Za-z0-9_]+)'\)/g)].map((m) => m[1])); console.log('tx used but missing:', [...usedTx].filter((k) => !a.has(k) || !b.has(k)).join(', ') || '-'); }
