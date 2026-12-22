// A tap on a link in one of our emails, on a phone with a slow connection: does it land where the link says?
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const top = (p, s) => p.evaluate((s) => Math.round(document.querySelector(s).getBoundingClientRect().top), s);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
// The fonts come late, one after the other, as on a weak signal
async function slow(w, path, first = 1200) {
  const p = await w.ctx.newPage(); let n = 0; p.on('pageerror', (e) => w.errors.push(e.message)); await p.setViewportSize({ width: 390, height: 664 });
  await p.route('**/fonts/**', async (r) => { await wait(first + 400 * n++); await r.continue().catch(() => {}); });
  await p.goto(site.base + path, { waitUntil: 'commit' }); return p;
}
const fontsIn = (p) => p.evaluate(() => document.fonts.ready.then(() => new Promise((ok) => setTimeout(ok, 400))));

for (const id of ['demo', 'get-started', 'pricing']) test(`a link to #${id} ends at that section when the fonts are late`, async () => {
  const w = await site.phone(), p = await slow(w, `/?r=lead-1#${id}`); await p.waitForLoadState('load'); await fontsIn(p);
  const y = await top(p, '#' + id); assert.ok(Math.abs(y) <= 2, `section top at ${y}px`); assert.deepEqual(w.errors, []);
});
test('someone who scrolls while it loads is not pulled back', async () => {
  const w = await site.phone(), p = await slow(w, '/?r=lead-1#demo', 2500); await p.waitForSelector('#sticky', { state: 'attached' }); await wait(500);
  await p.evaluate(() => { dispatchEvent(new Event('touchstart')); scrollTo({ top: 300, behavior: 'instant' }); }); await fontsIn(p); await wait(300);
  assert.ok(await p.evaluate(() => scrollY) < 700, 'still near where they scrolled');
});
test('no section in the link, or one that does not exist: the page starts at the top', async () => {
  const w = await site.phone();
  for (const q of ['/', '/?r=lead-1', '/#nope', '/#']) { const p = await slow(w, q, 200); await p.waitForLoadState('load'); await fontsIn(p); assert.equal(await p.evaluate(() => scrollY), 0, q); await p.close(); }
  assert.deepEqual(w.errors, []);
});
test('the first box is on the first screen of the sign-up form, and the wait is said above it', async () => {
  const w = await site.phone(), p = await slow(w, '/?r=lead-1#get-started', 0); await p.waitForLoadState('load'); await fontsIn(p);
  const b = await p.locator('[name=name]').boundingBox(); assert.ok(b.y + b.height < 664, `first box ends at ${b.y + b.height}`);
  assert.match(await p.textContent('#get-started .sub'), /up to 2-3 weeks/); assert.ok(await top(p, '#get-started .sub') < b.y);
  assert.match(await p.textContent('#get-started .steps'), /EIN if you have one/);
});
test('trade and city wait behind one tap, and are sent when filled in', async () => {
  const w = await site.phone({ signup: () => ({ body: { url: 'https://checkout.stripe.test/x' } }) }), p = await w.open('/#get-started');
  assert.equal(await p.isVisible('[name=trade]'), false); assert.equal(await p.locator('#lead-form label:visible:not(.hp)').count(), 5);
  await p.click('#more'); assert.equal(await p.isVisible('[name=city]'), true); assert.equal(await p.isVisible('#more'), false);
  await p.selectOption('[name=trade]', 'Plumbing'); await p.fill('[name=city]', 'Solon'); await p.fill('[name=name]', 'Pat'); await p.fill('[name=company]', 'Hill'); await p.fill('[name=phone]', '3195550100'); await p.fill('[name=email]', 'p@example.com');
  await p.click('#lead-form button[type=submit]'); await p.waitForURL('https://checkout.stripe.test/**'); assert.deepEqual([w.signups()[0].body.trade, w.signups()[0].body.city], ['Plumbing', 'Solon']);
  const q = await w.open('/#get-started'); assert.equal(await q.isVisible('[name=city]'), true, 'open again when it was filled in');
});
test('nothing scrolls sideways, and on a laptop the steps sit beside the form', async () => {
  const w = await site.phone(), p = await w.open('/#get-started');
  for (const width of [320, 390, 768, 1280]) { await p.setViewportSize({ width, height: 800 }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width)); }
  const s = await p.locator('#get-started .steps').boundingBox(), f = await p.locator('#lead-form').boundingBox(); assert.ok(s.x + s.width <= f.x && s.y < f.y + f.height);
});
