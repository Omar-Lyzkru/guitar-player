// Puts the tab engine, its fonts and sounds, and the note-hearing model where the app can load them.
import { cpSync, mkdirSync } from 'node:fs';
const nm = 'node_modules/', at = nm + '@coderline/alphatab/dist/', to = 'public/engine/';
for (const d of ['font', 'soundfont']) mkdirSync(to + d, { recursive: true });
mkdirSync('public/model', { recursive: true });
cpSync(at + 'alphaTab.min.js', to + 'alphaTab.min.js');
for (const f of ['Bravura.woff2', 'Bravura.woff', 'Bravura.otf', 'Bravura-OFL.txt']) cpSync(at + 'font/' + f, to + 'font/' + f);
for (const f of ['sonivox.sf3', 'sonivox-LICENSE.txt']) cpSync(at + 'soundfont/' + f, to + 'soundfont/' + f);
for (const f of ['model.json', 'group1-shard1of1.bin']) cpSync(nm + '@spotify/basic-pitch/model/' + f, 'public/model/' + f);
