// A local server for the tests: the page, its month files (grupo/), thread files (hilos/) and the word file.
const fs = require('fs'), path = require('path'), http = require('http');
module.exports = function (dir, page, log) {
  return http.createServer((q, r) => {
    const u = q.url.split('?')[0], m = u.match(/^\/(grupo|hilos)\/(\d{4}-\d{2}(?:-\d)?)\.json$/) || (u === '/words.json' ? [0, '', 'words'] : null);
    if (m) {
      const f = m[1] ? path.join(dir, m[1], m[2] + '.json') : path.join(dir, 'words.json');
      if (log) log.push((m[1] ? m[1] + '/' : '') + m[2]);
      if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': 'application/json' }); return r.end(fs.readFileSync(f));
    }
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(typeof page === 'function' ? page() : page);
  });
};
