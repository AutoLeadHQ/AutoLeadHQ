// One source, two versions of /first-48-hours/. Which one is right depends on the terms on this branch:
//   now     you pay when you sign up, forwarding starts when the texts go live
//   golive  callers are asked first, emails from day one, you pay when the texts go live (PR 33)
// Every {{page|sentence}} must stand word for word on that page of this site, or nothing is written.
// node .github/first-48-hours/build.mjs            write first-48-hours/index.html for the terms on this branch
// node .github/first-48-hours/build.mjs OUT.html   write it somewhere else
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const HERE = import.meta.dirname, FILE = { home: 'index.html', terms: 'terms/index.html', thanks: 'thanks/index.html', welcome: 'welcome/index.html' };
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', rsquo: '’' };
export const plain = (h) => h.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<\/?(a|b|strong|em|span|i)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m).replace(/\s+/g, ' ').trim();
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function versionOf(site) {
  const t = plain(readFileSync(join(site, FILE.terms), 'utf8'));
  const later = t.includes('we save your card and charge nothing'), asks = /If they say yes or press 1, AutoLeadHQ texts them/.test(t);
  if (later !== asks) throw new Error(`The terms changed only one of the two things (asks callers first: ${asks}, pay when texts go live: ${later}). This page has no version for that yet: add one to page.html.`);
  return later ? 'golive' : 'now';
}
export function build(site, version = versionOf(site)) {
  const text = Object.fromEntries(Object.entries(FILE).map(([k, f]) => [k, plain(readFileSync(join(site, f), 'utf8'))])), bad = [];
  let h = readFileSync(join(HERE, 'page.html'), 'utf8').replace('{{version}}', version);
  h = h.replace(/\[\[(now|golive)\]\]([\s\S]*?)\[\[\/\1\]\]\n?/g, (m, v, inner) => v === version ? inner + '\n' : '');
  h = h.replace(/\{\{(\w+)\|([^{}]+)\}\}/g, (m, page, s) => { if (!text[page]?.includes(s)) bad.push(`${page}: ${s}`); return esc(s); });
  if (bad.length) throw new Error(`Not on the site word for word (${version}):\n` + bad.join('\n'));
  if (/\[\[|\]\]|\{\{|\}\}/.test(h.split('</style>')[1])) throw new Error('A mark is left over in page.html');
  return h;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const site = resolve(HERE, '../..'), out = resolve(process.argv[2] || join(site, 'first-48-hours/index.html')), h = build(site);
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, h); console.log(versionOf(site), out, h.length);
}
