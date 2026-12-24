// /missed-call-options/ compares five ways, ours included. It has to stay true and fair.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const words = async (w, path) => (await (await w.open(path)).textContent('body')).replace(/\s+/g, ' ');

test('our price, wait and limits are the ones on the home page and in the terms', async () => {
  const w = await site.phone(), h = await w.open('/'), price = (await h.locator('.plan:has([data-plan=starter]) .price').textContent()).split('/')[0].trim();
  const t = await words(w, '/missed-call-options/'), terms = await words(w, '/terms/');
  assert.ok(t.includes(`${price} a month with us`)); for (const m of t.matchAll(/our (\$\d+)/g)) assert.equal(m[1], price);
  for (const re of [/few business days, but plan on up to 2-3 weeks/, /not an emergency service/]) { assert.match(t, re); assert.match(terms, re); }
});
test('other companies cost what the home page says they cost', async () => {
  const w = await site.phone(), t = await words(w, '/missed-call-options/'), home = await words(w, '/');
  for (const [here, there] of [[/From \$49 a month plus \$2\.99 a minute, or \$99 with 50 minutes/, /\$49 a month plus \$2\.99 a minute/], [/PATLive lists 50 minutes for \$99 a month/, /PATLive \$99 a month for 50 minutes/], [/Ruby starts at about \$250 for 50 minutes/, /Ruby from about \$250 a month for 50 minutes/], [/Smith\.ai at \$300 for 30 calls/, /Smith\.ai from \$300 a month for 30 calls/], [/checked December 21, 2026/, /checked December 21, 2026/]]) { assert.match(t, here); assert.match(home, there); }
});
test('the sums are right', async () => {
  const t = await words(await site.phone(), '/missed-call-options/');
  assert.match(t, /Twenty calls of two minutes are 40 minutes/); assert.ok(20 * 2 <= 50);
  for (const m of t.matchAll(/\$3,120/g)) assert.equal(Math.round(40 * 18 * 52 / 12), 3120, m[0]); assert.match(t, /40 of the 168 hours/); assert.equal(24 * 7, 168);
});
test('each of the other four is called better than ours for someone, and our weak spots are listed', async () => {
  const p = await (await site.phone()).open('/missed-call-options/');
  assert.equal(await p.getByText('Better than ours when').count(), 4); assert.ok(await p.locator('#loses li').count() >= 6); assert.equal(await p.locator('tbody tr').count(), 5);
});
test('fits a phone, readable without scripts, links are big enough, nothing is sent', async () => {
  const w = await site.phone(), p = await w.open('/missed-call-options/');
  for (const width of [320, 390, 430, 1200]) { await p.setViewportSize({ width, height: 844 }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width)); }
  await p.setViewportSize({ width: 390, height: 844 }); for (const a of await p.locator('footer a, .top a, .sell a').all()) assert.ok((await a.boundingBox()).height >= 44);
  assert.equal(await p.locator('script').count(), 0); assert.deepEqual([w.sent, w.leaks, w.errors], [[], [], []]);
});
test('cheaper apps: our price, their extras, and a message that fits the shortest limit', async () => {
  const w = await site.phone(), p = await w.open('/missed-call-options/'), t = (await p.locator('#apps').textContent()).replace(/\s+/g, ' ');
  for (const re of [/From \$15 a person a month, paid yearly, plus \$19\.50 once/, /From \$14 a month, paid yearly/, /\$99 a month on top of most plans for 100 conversations, then \$0\.79 each/]) assert.match(t, re);
  assert.match(await words(w, '/missed-call-options/'), /Quo, Grasshopper and Jobber: their own pages, read December 23, 2026/);
  const home = await w.open('/'), price = (await home.locator('.plan:has([data-plan=starter]) .price').textContent()).split('/')[0].trim();
  assert.ok(t.includes(`still worth ${price}`));
  const msg = (await p.locator('#paste').textContent()).trim(); assert.ok(msg.replace('[shop]', 'x'.repeat(27)).length <= 160, String(msg.length)); assert.match(msg, /911/); assert.match(msg, /STOP/);
  for (const a of await p.locator('a[href^="#"]').all()) assert.equal(await p.locator(await a.getAttribute('href')).count(), 1);
});
