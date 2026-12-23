import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { start } from './lib.mjs';
const ROOT = new URL('../../', import.meta.url);

let site; before(async () => { site = await start(); }); after(() => site.stop());
const due = (p) => p.textContent('#due');

test('the price by the button and in step 1 follows the plan, and matches the plan cards', async () => {
  const w = await site.phone(), p = await w.open('/');
  assert.match(await due(p), /^Starter: \$0 today\. \$149 the day your texts go live, then \$149 a month/);
  for (const [k, name] of [['growth', 'Growth'], ['scale', 'Scale'], ['starter', 'Starter']]) {
    const card = (await p.locator(`.plan:has([data-plan=${k}]) .price`).textContent()).split('/')[0];
    await p.click(`[data-plan=${k}]`);
    assert.equal(await due(p), `${name}: $0 today. ${card} the day your texts go live, then ${card} a month until you cancel. No setup fee, no contract.`); assert.equal(await p.textContent('#step-price'), `${card}/mo for ${name}`);
    assert.ok((await p.locator(`#lead-form option[value=${k}]`).textContent()).includes(card + '/mo'));
  }
  await p.selectOption('[name=plan]', 'growth'); await p.reload(); assert.match(await due(p), /^Growth: \$0 today\. \$297/);
  assert.deepEqual(w.errors, []);
});
test('who sells it, how refunds work and how to ask are one tap from the button', async () => {
  const w = await site.phone(), p = await w.open('/'), f = p.locator('#lead-form');
  assert.match(await f.innerText(), /buying from AutoLeadHQ in Solon, Iowa/); assert.equal(await f.locator('a[href="/about/"]').count(), 1);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  for (const a of await f.locator('.nocharge a').all()) assert.ok((await a.boundingBox()).height >= 44);
  await f.locator('a[href="/terms/#refund"]').click(); await p.waitForURL('**/terms/#refund'); assert.match(await p.textContent('#refund'), /we refund the month/);
});
test('the demo shows the next step after a real answer, not before and not when it is down', async () => {
  const w = await site.phone({ webdemo: () => null }), p = await w.open('/');
  const send = async (re) => { await p.fill('#d-msg', 'No heat'); await p.click('#d-form button'); await p.waitForFunction((r) => new RegExp(r).test(document.getElementById('d-log').textContent), re); };
  assert.equal(await p.isVisible('#after-demo'), false); await send("isn't answering"); assert.equal(await p.isVisible('#after-demo'), false);
  w.api.webdemo = () => ({ body: { reply: 'What is the address?' } }); await send('What is the address'); assert.equal(await p.isVisible('#after-demo'), true);
  await p.click('#after-demo .more'); assert.equal(await p.evaluate(() => location.hash), '#pricing');
  await p.click('#demo-start'); assert.equal(await p.evaluate(() => location.hash), '#get-started');
});
test('the shop name from the demo goes along to the form, never over a name that is already there', async () => {
  const w = await site.phone({ webdemo: () => ({ body: { reply: 'What is the address?' } }) }), p = await w.open('/#demo');
  const go = async () => { await p.click('[data-try]'); await p.waitForSelector('#after-demo:not([hidden])'); await p.click('#demo-start'); };
  await p.fill('#d-shop', 'Hawkeye Heating'); await go(); assert.equal(await p.inputValue('[name=company]'), 'Hawkeye Heating');
  await p.reload(); assert.equal(await p.inputValue('[name=company]'), 'Hawkeye Heating');
  await p.fill('#d-shop', 'Other Name'); await go(); assert.equal(await p.inputValue('[name=company]'), 'Hawkeye Heating'); assert.deepEqual(w.errors, []);
});
test('the first text is the same everywhere we show it, and the one alhq-twilio sends (firstText in its index.ts)', () => {
  const SENT = "Sorry we missed your call. What's going on, and what's the address? We'll get back to you. If anyone's in danger, call 911. Reply STOP to opt out.";
  const home = readFileSync(new URL('index.html', ROOT), 'utf8'), tryIt = readFileSync(new URL('try/index.html', ROOT), 'utf8');
  assert.equal(home.split(SENT).length - 1, 2); assert.equal(tryIt.split(SENT).length - 1, 1); for (const h of [home, tryIt]) assert.doesNotMatch(h, /probably on a job/);
  const agencies = readFileSync(new URL('agencies/index.html', ROOT), 'utf8'); assert.equal(agencies.split(SENT).length - 1, 1);
  for (const h of [home, tryIt, agencies]) assert.doesNotMatch(h, /Sorry we missed you at/);
  // The words the demo video is made from. The video itself is made by hand from this file (.github/demo-video).
  const story = readFileSync(new URL('.github/demo-video/story.js', ROOT), 'utf8'), said = JSON.parse(story.match(/^\s*text: (\[".*"\]),$/m)[1]).join('');
  assert.equal(said, `Hi, this is Smith Heating. ${SENT}`);
});
test('one tap on an example sends it, and a tap while the answer is on its way sends nothing', async () => {
  const w = await site.phone({ webdemo: () => ({ body: { reply: 'What is the address?' }, delay: 400 }) }), p = await w.open('/#demo');
  await p.evaluate(() => { const b = document.querySelectorAll('[data-try]'); b[0].click(); b[1].click(); });
  await p.waitForSelector('#after-demo:not([hidden])'); const t = await p.textContent('#d-log');
  assert.match(t, /Furnace stopped working/); assert.doesNotMatch(t, /Water heater/); assert.equal(await p.inputValue('#d-msg'), '');
  assert.equal(w.sent.filter((x) => x.route === 'webdemo').length, 1); assert.deepEqual(w.errors, []);
});
test('the total, the first charge and how to cancel stand in one place, and every page that sells links to it', async () => {
  const w = await site.phone(), p = await w.open('/#what-you-pay'), t = (await p.textContent('#what-you-pay')).replace(/\s+/g, ' ');
  for (const re of [/\$149 a month for Starter, \$297 for Growth, \$597 for Scale/, /First charge\s*The day your texts go live/, /How to cancel\s*Before your texts are live: email team@autoleadhq\.com and you pay nothing\. After that: on your billing page/, /up to 2-3 weeks/, /30 days after that first charge, we refund the month/]) assert.match(t, re);
  assert.equal(await p.locator('#what-you-pay a[href^="https://billing.stripe.com/"]').count(), 1);
  for (const x of ['commercial-hvac-service', 'electrical-contractors', 'garage-door-repair', 'plumbing-companies', 'roofing-companies', 'water-damage-restoration', 'hvac-no-heat-calls', 'agencies', 'try', 'chimney-sweeps', 'lawn-irrigation']) { await p.goto(`${site.base}/${x}/`); assert.ok(await p.locator('a[href="/#what-you-pay"]').count(), x); }
});
test('no page calls our price cheap', () => {
  for (const d of ['', ...readdirSync(ROOT, { withFileTypes: true }).filter((x) => x.isDirectory() && !x.name.startsWith('.')).map((x) => x.name + '/')]) {
    let t; try { t = readFileSync(new URL(d + 'index.html', ROOT), 'utf8').replace(/<[^>]+>/g, ''); } catch { continue; }
    assert.doesNotMatch(t, /affordable|bargain|inexpensive|low (price|cost)|pays for itself|(only|just) \$\d|\bcheap\b/i, d || 'home');
  }
});
// Links in our emails open /?r=...#demo, so this is the first screen a shop sees, never the top of the page.
test('a shop that comes from our email reads what it does, the price and what happens next, and can tap an example, without scrolling', async () => {
  const w = await site.phone(), p = await w.open('/?r=lead-1#demo'); await p.setViewportSize({ width: 390, height: 664 }); await p.reload(); await p.waitForTimeout(1300);
  const t = await p.innerText('.demo-what'), b = await p.locator('.demo-what').boundingBox(), top = await p.locator('header.nav, nav, .nav').first().boundingBox(), tap = await p.locator('[data-try]').first().boundingBox();
  assert.match(t, /asks the caller if it can text them/); assert.match(t, /\$0 until your texts are live/); assert.match(t, /usually a few business days, sometimes up to 2-3 weeks/);
  assert.ok(b.y >= (top ? top.y + top.height : 0) && b.y + b.height < 664 && tap.y + tap.height < 664, JSON.stringify([top, b, tap]));
  // The price is the one on the Starter plan and in the form, not a copy that can go stale.
  const price = (await p.textContent('#due')).match(/\$[1-9]\d*/)[0]; assert.ok(t.includes(`${price} a month, no setup fee`), t);
  assert.deepEqual(w.errors, []);
});
