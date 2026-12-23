import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const ID = '3f2b8c1e-5a4d-4e6f-9b7a-0c1d2e3f4a5b';
const words = async (w, path) => { const p = await w.open(path); return (await p.textContent('body')).replace(/\s+/g, ' '); };

test('what the page says about the service is also what the home page or the terms say', async () => {
  const w = await site.phone(), page = await words(w, '/agencies/'), rest = await words(w, '/') + await words(w, '/terms/');
  for (const [here, there] of [
    [/If they say yes, they get a text/, /If they say yes or press 1, they get a text within seconds/],
    [/what's wrong, the address and a good time to call back/, /asks for the problem, address and a good callback time/],
    [/Every reply goes to the owner's cell/, /Every reply comes straight to your phone/],
    [/keeps its number/, /Your number stays the same/],
    [/If someone answers the phone, nothing happens/, /If you answer the phone, it does nothing at all/],
    [/never quotes a price or promises an arrival time/, /never quotes prices or promises an arrival time/],
    [/it says it's the shop's text assistant/, /it says it's your shop's text assistant/],
    [/No setup fee, no contract, no per-text fees/, /No contracts, no setup fee, no hidden per-text charges/],
    [/pays nothing until its texts are live\. If it doesn't text back a single missed caller in the 30 days after that, we refund the month/, /You pay nothing until your texts are live\. 30-day promise: if it doesn't text back a single missed caller in the 30 days after that, we refund the month/],
    [/usually a few business days, sometimes up to 2-3 weeks/, /usually a few business days, sometimes up to 2-3 weeks/],
    [/landline can't get the text\. The owner still gets an alert/, /A landline can't receive the text\..{0,120}you still get the alert/],
    [/Google Voice, email us first/, /Google Voice is the exception:.{0,120}email us first/],
    [/not an emergency service/, /not an emergency service/],
    [/no customer reviews to show yet/, /no customer reviews or logos on this page yet/],
    [/no sign-up/, /Live demo · no sign-up/],
  ]) { assert.match(page, here); assert.match(rest, there); }
});
test('prices follow the plan cards, and the 25% example is 25% of the Starter price', async () => {
  const w = await site.phone(), p = await w.open('/'), price = async (k) => (await p.locator(`.plan:has([data-plan=${k}]) .price`).textContent()).split('/')[0].trim();
  const one = await price('starter'), three = await price('growth'), page = await words(w, '/agencies/');
  assert.ok(page.includes(`${one} a month for one phone line`)); assert.ok(page.includes(`Up to 3 lines or locations is ${three} a month.`));
  assert.ok(page.includes(`$${(Number(one.slice(1)) / 4).toFixed(2)} a month for a ${one} shop`)); assert.ok(page.includes(`pay ${one} a month per shop`));
  // Never more than we take in: a share of money we received and kept, 25% only, and not on top of a resold shop.
  assert.deepEqual([...new Set(page.match(/\d+(\.\d+)?%/g))], ['25%']); assert.match(page, /25% of each monthly payment we receive/); assert.match(page, /If we refund a payment, there is no share of it/); assert.match(page, /no 25% on a shop you resell/); assert.doesNotMatch(page, /every payment|lifetime|guarantee/i);
  assert.deepEqual([...new Set(page.match(/\$[\d.,]*\d/g))].sort(), [one, three, `$${Number(one.slice(1)) / 4}`].sort());
});
test("a partner's id goes along to the demo page; anything else is dropped", async () => {
  const w = await site.phone(), p = await w.open(`/agencies/?r=${ID}`);
  for (const a of await p.locator('a[data-ref]').all()) assert.equal(await a.getAttribute('href'), `/?src=agencies&r=${ID}#demo`);
  await p.locator('a[data-ref]').first().click(); await p.waitForURL('**/?src=agencies&r=*'); assert.equal(await p.evaluate(() => window.alhq.ref), ID); assert.equal(await p.isVisible('#d-shop'), true);
  for (const bad of ['', '?r=', '?r=abc', `?r=${ID}%22%3E%3Cimg%20src=x%3E`, '?r=javascript:alert(1)']) {
    const q = await (await site.phone()).open('/agencies/' + bad);
    for (const a of await q.locator('a[data-ref]').all()) assert.equal(await a.getAttribute('href'), '/?src=agencies#demo');
  }
});
test("a partner's id also survives the plain links, and a bad one is never kept", async () => {
  const w = await site.phone(), p = await w.open(`/agencies/?r=${ID}`); await p.click('header a'); await p.waitForURL((u) => u.pathname === '/'); assert.equal(await p.evaluate(() => window.alhq.ref), ID);
  const q = await (await site.phone()).open('/agencies/?r=abc'); assert.equal(await q.evaluate(() => localStorage.getItem('alhq_r')), null);
});
test('it fits a phone, taps are big enough, links work and it calls no backend', async () => {
  const w = await site.phone(), p = await w.open('/agencies/');
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  for (const a of await p.locator('.cta, header a, footer a').all()) assert.ok((await a.boundingBox()).height >= 44, await a.textContent());
  for (const h of await p.$$eval('a[href^="/"]', (x) => x.map((a) => a.getAttribute('href')))) assert.equal((await fetch(site.base + h)).status, 200, h);
  assert.equal(await p.locator('h1').count(), 1); assert.deepEqual([w.leaks, w.sent, w.errors], [[], [], []]);
  assert.equal(await (await w.open('/')).locator('footer a[href="/agencies/"]').count(), 1);
});
