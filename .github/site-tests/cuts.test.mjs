// Test "site_cuts": a shorter home page. Off until the backend sends the arm.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const arm = (on) => ({ arms: () => ({ body: { arms: on ? { site_cuts: { name: 'short', config: { short: true } } } : {} } }), track: () => ({ body: { ok: true } }) });
const height = (p) => p.evaluate(() => document.documentElement.scrollHeight);
const open = async (on, path = '/') => { const w = await site.phone(arm(on)), p = await w.open(path); await p.evaluate(() => alhq.ready); await p.waitForTimeout(100); return { w, p }; };

test('without the arm the page is as it was', async () => {
  const { p } = await open(false); assert.equal(await p.evaluate(() => document.documentElement.classList.contains('short')), false); assert.equal(await p.isVisible('#how'), true); assert.equal(await p.locator('[data-cut]:not(:visible)').count(), 0);
});
test('with the arm the repeats are gone, the page is much shorter, and what a buyer must know is still there', async () => {
  const a = await open(false), b = await open(true), full = await height(a.p), short = await height(b.p);
  assert.ok(short < full * 0.88, `${short} of ${full}`); assert.equal(await b.p.locator('[data-cut]:visible').count(), 0);
  assert.equal(await b.p.locator('details[data-cut]').count(), 6);
  for (const s of ['#example', '#cost', '#setup', '#demo', '#pricing', '#lead-form', '.refund', '.timeline', 'a[href="/missed-call-options/"]', '#faq']) assert.equal(await b.p.locator(s).first().isVisible(), true, s);
  const t = await b.p.innerText('body'); for (const re of [/\$149/, /we refund the month/, /up to 2-3 weeks/, /no customer reviews/, /Many of our answers are written by an AI assistant/, /Google Voice is|cancel/i]) assert.match(t, re);
  assert.equal(await b.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); assert.deepEqual(b.w.errors, []);
});
test('links to a hidden part still work, and the arm is on every counted event (human can come before the arm; it is matched by visitor)', async () => {
  const { p, w } = await open(true); assert.equal(await p.locator('a[href="#how"]').count(), 0);
  await p.evaluate(() => alhq.flush()); await p.waitForTimeout(200); const ev = w.sent.filter((x) => x.route === 'track').flatMap((x) => x.body.events); assert.ok(ev.length); assert.deepEqual(ev.filter((e) => e.event !== 'human' && e.props.ab_site_cuts !== 'short').map((e) => e.event), []);
  const q = await open(true, '/#how'); assert.equal(await q.p.isVisible('#how'), true);
});
