// Puts the tab engine, its fonts and sounds, and the note-hearing model where the app can load them.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
const nm = 'node_modules/', at = nm + '@coderline/alphatab/dist/', to = 'public/engine/';
for (const d of ['font', 'soundfont']) mkdirSync(to + d, { recursive: true });
mkdirSync('public/model', { recursive: true });
cpSync(at + 'alphaTab.min.js', to + 'alphaTab.min.js');
for (const f of ['Bravura.woff2', 'Bravura.woff', 'Bravura.otf', 'Bravura-OFL.txt']) cpSync(at + 'font/' + f, to + 'font/' + f);
for (const f of ['sonivox.sf3', 'sonivox-LICENSE.txt']) cpSync(at + 'soundfont/' + f, to + 'soundfont/' + f);
for (const f of ['model.json', 'group1-shard1of1.bin']) cpSync(nm + '@spotify/basic-pitch/model/' + f, 'public/model/' + f);

// Everyone else's code that ends up in the app, with the licenses it came under.
const seen = new Map(), read = (f) => readFileSync(f, 'utf8');
const visit = (name, from) => {
  let dir = '';
  for (let base = from; ; base = base.slice(0, base.lastIndexOf('node_modules/') )) { const d = `${base}node_modules/${name}`; if (existsSync(d + '/package.json')) { dir = d; break; } if (!base.includes('node_modules/')) return; }
  if (seen.has(dir) || name.startsWith('@types/')) return;
  const p = JSON.parse(read(dir + '/package.json')), files = readdirSync(dir).filter((f) => /^(licen[sc]e|notice|copying)/i.test(f) && !/header/i.test(f));
  seen.set(dir, `${p.name} ${p.version} (${typeof p.license === 'string' ? p.license : 'see below'})\n${p.repository?.url ?? p.repository ?? p.homepage ?? ''}\n\n${files.map((f) => read(`${dir}/${f}`).trim()).join('\n\n') || 'No license file came with this package. Its license is the one named above.'}`);
  Object.keys(p.dependencies ?? {}).forEach((d) => visit(d, dir + '/'));
};
Object.keys(JSON.parse(read('package.json')).dependencies).forEach((d) => visit(d, ''));
writeFileSync('public/licenses.txt', `Guitar Player is built with these. Thank you.\n\n${[...seen.values()].sort().join(`\n\n${'='.repeat(78)}\n\n`)}\n`);
