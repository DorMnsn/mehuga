/* Keeps every release open at its own address: versions/1/, versions/2/ and so on.
 *
 *   node tests/keep.js
 *
 * For every line of versions/versions.json it takes the files of that git tag and writes
 * them to versions/<n>/, unless the folder is already there, and rewrites the list page.
 * A copy saves its drawings and progress under names of its own, so opening an old version
 * never touches what the current one has saved.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'versions');
const SITE = 'https://dormnsn.github.io/mehuga/';
const SKIP = /^(README\.md|\.gitignore|\.nojekyll|tests\/|versions\/)/;
const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 1 << 26 });

const list = JSON.parse(fs.readFileSync(path.join(dir, 'versions.json'), 'utf8'));

for (const v of list) {
  const to = path.join(dir, String(v.n));
  if (fs.existsSync(to)) continue;
  for (const file of git('ls-tree', '-r', '--name-only', v.tag).toString('utf8').split('\n')) {
    if (!file || SKIP.test(file)) continue;
    let data = git('show', `${v.tag}:${file}`);
    if (file.endsWith('.js')) data = data.toString('utf8').replace(/(['"])mehuga\./g, `$1mehuga-${v.n}.`);
    if (file === 'index.html') {
      data = data.toString('utf8')
        .replace(/<title>[^<]*<\/title>/, `<title>מחוגה · גרסה ${v.n}</title>`)
        .split(SITE).join(`${SITE}versions/${v.n}/`);
    }
    const out = path.join(to, file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, data);
  }
  console.log(`versions/${v.n} written from ${v.tag}`);
}

const row = (href, name, date, what) => `  <li><a href="${href}">
    <b>${name}</b><time>${date}</time>
    <span>${what}</span>
  </a></li>`;
fs.writeFileSync(path.join(dir, 'index.html'), `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>מחוגה · גרסאות</title>
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600&family=Rubik:wght@400;600&display=swap">
<style>
:root { --bg: #fffaf0; --card: #fff; --ink: #2b2a33; --soft: #6d6a78; --line: #ece3cf; --go: #ffc933; }
@media (prefers-color-scheme: dark) { :root { --bg: #17312c; --card: #1f3f39; --ink: #f4f1e6; --soft: #b5c7bf; --line: #2f554d; } }
* { box-sizing: border-box; }
body { margin: 0; padding: 40px 20px 60px; background: var(--bg); color: var(--ink); font: 17px/1.5 Rubik, sans-serif; }
main { max-width: 620px; margin: 0 auto; }
h1 { margin: 0 0 6px; font: 600 34px/1.2 Fredoka, Rubik, sans-serif; }
p { margin: 0 0 24px; color: var(--soft); }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
a { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; padding: 14px 18px; border: 2px solid var(--line); border-radius: 18px; background: var(--card); color: inherit; text-decoration: none; }
a:hover, a:focus-visible { border-color: var(--go); outline: none; }
b { font: 600 20px/1.3 Fredoka, Rubik, sans-serif; }
time { color: var(--soft); font-size: 15px; align-self: center; }
span { grid-column: 1 / -1; color: var(--soft); font-size: 16px; }
li:first-child a { border-color: var(--go); }
</style>
</head>
<body>
<main>
<h1>גרסאות של מחוגה</h1>
<p>כל גרסה נפתחת כמו שהייתה, ושומרת ציורים והתקדמות בנפרד מהאחרות.</p>
<ul>
${[row('../', 'הגרסה הנוכחית', 'עכשיו', 'מה שמופיע באתר היום.')]
    .concat(list.slice().reverse().map((v) => row(`${v.n}/`, `גרסה ${v.n}`, v.date, v.what))).join('\n')}
</ul>
</main>
</body>
</html>
`);
console.log('versions/index.html written');
