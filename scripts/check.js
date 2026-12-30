const fs = require('fs');
const html = fs.readFileSync('www/index.html', 'utf8');
const js = html.match(/<script>([\s\S]*)<\/script>/);
if (!js) throw new Error('No script found');
new Function(js[1]); // syntax check only
if (/<(script|link)[^>]*(src|href)=["']https?:/.test(html)) throw new Error('External resource found');
if (!html.includes('Content-Security-Policy')) throw new Error('CSP missing');
for (const [, f] of html.matchAll(/<script src="([^"]+)"/g))
  if (!fs.existsSync('www/' + f)) throw new Error('Missing file: ' + f);
console.log('Web checks passed');
