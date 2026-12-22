/* Puts a content stamp on every local script and stylesheet in index.html
 * (js/app.js?v=1a2b3c4d), so a browser never mixes cached old files with new ones.
 *
 *   node tests/stamp.js           update index.html (run before every upload)
 *   node tests/stamp.js --check   only verify; exits with 1 when a stamp is out of date
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const page = path.join(root, 'index.html');
const html = fs.readFileSync(page, 'utf8');

const stamped = html.replace(/(src|href)="((?:js|css)\/[\w.-]+)(?:\?v=\w+)?"/g, (_, attr, file) => {
  // line endings differ between checkouts, so they don't count
  const text = fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
  const hash = crypto.createHash('sha256').update(text).digest('hex').slice(0, 8);
  return `${attr}="${file}?v=${hash}"`;
});

if (stamped === html) console.log('index.html is up to date');
else if (process.argv.includes('--check')) {
  console.log('index.html has old stamps: run  node tests/stamp.js');
  process.exit(1);
} else {
  fs.writeFileSync(page, stamped);
  console.log('index.html stamped');
}
