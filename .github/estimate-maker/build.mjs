// One page.html, two pages: [[English||Spanish]]. Writes estimate-maker/index.html and estimate-maker/es/index.html, their app files and the icon list.
// node .github/estimate-maker/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const HERE = import.meta.dirname, OUT = resolve(HERE, '../../estimate-maker');
export function build() {
  const t = readFileSync(join(HERE, 'page.html'), 'utf8'), out = {};
  for (const [i, dir] of [[0, ''], [1, 'es/']]) {
    out[dir + 'index.html'] = t.replace(/\[\[([\s\S]*?)\|\|([\s\S]*?)\]\]/g, (m, en, es) => (i ? es : en));
    if (/\[\[|\|\||\]\]/.test(out[dir + 'index.html'])) throw new Error('A mark is left over in page.html');
    out[dir + 'app.webmanifest'] = JSON.stringify({ name: i ? 'Estimados gratis' : 'Estimate maker', short_name: i ? 'Estimados' : 'Estimates', lang: i ? 'es' : 'en', id: `/estimate-maker/${dir}`, start_url: `/estimate-maker/${dir}`, scope: '/estimate-maker/', display: 'standalone', background_color: '#12161c', theme_color: '#12161c', icons: [192, 512].map((n) => ({ src: `/estimate-maker/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })) }) + '\n';
  }
  return out;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) for (const [f, s] of Object.entries(build())) writeFileSync(join(OUT, f), s);
