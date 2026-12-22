// The page is built from .github/first-48-hours/page.html and must match the terms on this branch.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { build, plain, versionOf } from '../first-48-hours/build.mjs';
import { start } from './lib.mjs';

const ROOT = new URL('../../', import.meta.url).pathname, read = (p) => readFileSync(ROOT + p, 'utf8'), P = 'first-48-hours/index.html';
let site; before(async () => { site = await start(); }); after(() => site.stop());

test('the page is the version that fits these terms. If this fails: node .github/first-48-hours/build.mjs', () => assert.equal(read(P), build(ROOT)));
test('it promises only what this version of the terms promises', () => {
  const t = plain(read(P)), now = versionOf(ROOT) === 'now';
  const NOW = [/pay securely with Stripe/, /first month starts the day you sign up/, /don't forward calls to it until we tell you/], LATER = [/\$0 today/, /charge nothing/, /press 1 when the greeting asks/, /email for each missed call/];
  for (const re of now ? NOW : LATER) assert.match(t, re);
  for (const re of now ? LATER : NOW) assert.doesNotMatch(t, re);
});
test('a sentence that is not on the quoted page stops the build', () => assert.throws(() => build(ROOT, versionOf(ROOT) === 'now' ? 'golive' : 'now'), /Not on the site word for word/));
test('fits a phone, small, private, real links, prints on two pages', async () => {
  const h = read(P), w = await site.phone(), p = await w.open('/first-48-hours/');
  assert.ok(h.length < 20000); assert.doesNotMatch(h, /supabase|a\.js|<script|\[\[|\{\{home/);
  for (const width of [320, 390, 430, 1200]) { await p.setViewportSize({ width, height: 844 }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width)); }
  await p.setViewportSize({ width: 390, height: 844 });
  for (const a of await p.locator('footer a, .top a, .sell a').all()) assert.ok((await a.boundingBox()).height >= 44);
  for (const [, u] of h.matchAll(/href="(\/[a-z0-9-]*\/)["?#]/g)) assert.ok(existsSync(ROOT + u + 'index.html'), u);
  assert.ok(read('index.html').includes('id="get-started"')); assert.ok(read('index.html').includes('href="/first-48-hours/"')); assert.ok(read('thanks/index.html').includes('href="/first-48-hours/"')); assert.ok(read('sitemap.xml').includes('/first-48-hours/</loc>'));
  await p.emulateMedia({ media: 'print' }); const pdf = (await p.pdf({ format: 'Letter', margin: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' } })).toString('latin1');
  assert.ok((pdf.match(/\/Type\s*\/Page\b/g) || []).length <= 2); assert.deepEqual([w.errors, w.leaks], [[], []]);
});
