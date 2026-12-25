// Reading check · tools/check.js — a quick structural check, run before committing:  node assess/tools/check.js
// All the js files share one global scope (loaded in order by index.html), so the same top-level name in two files
// either stops a script loading (let/const) or silently replaces a function. This lists any such clash, any
// $('#id') that no element has, and any id used twice in index.html.
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);
const seen = new Map(), problems = [];
for (const f of files) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of src.matchAll(/^(?:async\s+)?(?:function\s+([A-Za-z_$][\w$]*)|(?:const|let|var|class)\s+([A-Za-z_$][\w$]*))/gm)) {
    const name = m[1] || m[2];
    // a top-level `const a = 1, b = 2` declares more names on the same line
    const line = src.slice(m.index, src.indexOf('\n', m.index));
    const more = /^(?:const|let|var)\s/.test(line) ? [...line.matchAll(/,\s*([A-Za-z_$][\w$]*)\s*=/g)].map(x => x[1]) : [];
    for (const n of [name, ...more]) { if (seen.has(n) && seen.get(n) !== f) problems.push(`"${n}" is declared in ${seen.get(n)} and ${f}`); else seen.set(n, f); }
  }
}
const allJs = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const ids = new Set([...(html + allJs).matchAll(/id="([\w-]+)"|\.id = '([\w-]+)'|headId: '([\w-]+)'/g)].map(m => m[1] || m[2] || m[3]));
for (const m of allJs.matchAll(/\$\('#([\w-]+)'\)/g)) if (!ids.has(m[1])) problems.push(`$('#${m[1]}') has no element`);
const htmlIds = [...html.matchAll(/id="([\w-]+)"/g)].map(m => m[1]);
for (const id of new Set(htmlIds)) if (htmlIds.filter(x => x === id).length > 1 && id !== 'sheetPrint') problems.push(`id="${id}" is used twice in index.html`);
console.log(problems.length ? [...new Set(problems)].join('\n') : `✓ ${files.length} scripts, ${seen.size} top-level names, no clashes`);
process.exit(problems.length ? 1 : 0);
