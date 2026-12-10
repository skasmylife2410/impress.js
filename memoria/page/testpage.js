// Wraps a built page in a plain document for the Playwright tests (test15, test16, vtqueue). Usage: node testpage.js [Memoria.html]
const fs = require('fs'), path = require('path');
const D = __dirname;
const skel = '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>';
fs.writeFileSync(path.join(D, 'auditpage.html'), skel + fs.readFileSync(path.join(D, process.argv[2] || 'Memoria.html'), 'utf8') + '</body></html>');
console.log('wrote auditpage.html');
