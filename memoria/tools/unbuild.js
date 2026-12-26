// Recovers page/data.json (the curated timeline, documents, people and posts) from a built or published page,
// so the archive can be rebuilt even if the local copy is lost. Read the live page with the artifact tools first.
// The group statistics and the posts that build.js adds from the workbook are dropped: build.js adds them again.
// Usage: node tools/unbuild.js <Memoria.html> <data.json>
const fs = require('fs');
const [inp, out] = process.argv.slice(2);
if (!inp || !out) throw new Error('usage: node tools/unbuild.js <Memoria.html> <data.json>');
const html = fs.readFileSync(inp, 'utf8'), tag = 'id="memoria-data">';
const a = html.indexOf(tag), b = html.indexOf('</script>', a);
if (a < 0 || b < 0) throw new Error('no memoria-data block in ' + inp);
const d = JSON.parse(html.slice(a + tag.length, b));
['gm', 'gday', 'gclock', 'gclockY', 'gtotal', 'grange', 'cm', 'x'].forEach((k) => delete d[k]);
d.posts.forEach((p) => { delete p.fb; }); // photo ids are added by build.js
const inWindow = (ym) => ym >= '2019-04' && ym <= '2020-01'; // same window as build.js
const added = (p) => p.src === 'grupo' && p.au === 'Miembro del grupo' && p.dt && !inWindow(p.dt.slice(0, 7));
let n = d.posts.length;
while (n > 0 && added(d.posts[n - 1])) n--; // build.js appends its posts after the curated ones
const dropped = d.posts.length - n;
d.posts = d.posts.slice(0, n);
fs.writeFileSync(out, JSON.stringify(d));
console.log('events', d.events.length, 'posts', d.posts.length, '(dropped', dropped, 'added by build.js)', 'docs', d.docs.length, 'people', d.chars.length);
