// The quote follow-up list: who is due when, the words the customer gets, and proof that nothing typed leaves the phone.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const URL_ = '/estimate-maker/follow-up/', read = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const at = (d) => new Date(`${d}T15:00:00`);
async function open(day = '2027-01-15') { const w = await site.phone(), p = await w.ctx.newPage(); p.on('pageerror', (e) => w.errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') w.errors.push(m.text()); }); await p.clock.install({ time: at(day) }); await p.goto(site.base + URL_); return { w, p }; }
const go = async (p, day) => { await p.clock.setFixedTime(at(day)); await p.reload(); };
const set = async (p, x) => { for (const [k, v] of Object.entries(x)) k === 'lang' ? await p.selectOption('#lang', v) : await p.fill('#' + k, v); };
const add = async (p, x = {}) => { await set(p, { shop: 'Test Plumbing', name: 'Maria Lopez', phone: '319-555-0123', job: 'water heater', amt: '1,450.50', sent: '2027-01-15', ...x }); await p.click('#add'); };
// The text goes to an sms: address, which a test browser refuses. The refused address is what we check.
const tap = async (p) => { const got = p.waitForEvent('request', { predicate: (r) => r.url().startsWith('sms:'), timeout: 3000 }); await p.click('#due button:has-text("Text")'); return decodeURIComponent((await got).url()); };
const yes = (p) => p.click('text="Yes, sent"');

test('due 2, 7 and 14 days after the quote, three texts, then it asks to close', async () => {
  const { w, p } = await open(); await add(p); assert.equal(await p.locator('#due li').count(), 0); assert.match(await p.innerText('#later'), /Next follow-up January 17/); assert.match(await p.textContent('#none'), /1 open, \$1,450\.50 in all/);
  await go(p, '2027-01-16'); assert.equal(await p.locator('#due li').count(), 0);
  await go(p, '2027-01-17'); assert.equal(await tap(p), 'sms:+13195550123?&body=Hi Maria, this is Test Plumbing. We sent you a quote on January 15 (water heater). Do you have any questions about it? Just reply here.');
  await yes(p); assert.match(await p.innerText('#later'), /January 22/);
  await go(p, '2027-01-22'); assert.match(await tap(p), /again about the quote we sent on January 15 \(water heater\)\. Is it something you still want to do\?/); await yes(p); assert.match(await p.innerText('#later'), /January 29/);
  await go(p, '2027-01-29'); assert.match(await tap(p), /our last message/); await yes(p);
  await go(p, '2027-02-05'); assert.match(await p.innerText('#due'), /Time to close it/); assert.equal(await p.locator('#due button:has-text("Text")').count(), 0, 'no fourth text');
  await p.click('#due button:has-text("Won")'); assert.match(await p.textContent('#won'), /Won after a follow-up: 1, \$1,450\.50\. Some of these might have said yes anyway/); assert.deepEqual([w.errors.filter((e) => !/sms:/.test(e)), w.leaks], [[], []]);
});
test('a text counts only when the owner says it went out, also after a reload', async () => {
  const { p } = await open(); await add(p, { sent: '2027-01-10' }); await tap(p); await p.reload(); assert.match(await p.innerText('#due'), /Did you send the text\?/);
  await p.click('text="Not yet"'); assert.match(await p.innerText('#due'), /We sent you a quote/); assert.doesNotMatch(await p.innerText('#due'), /Followed up/);
});
test('an old quote never gets two texts within 2 days', async () => {
  const { p } = await open(); await add(p, { sent: '2026-11-01' }); await tap(p); await yes(p); assert.match(await p.innerText('#later'), /January 17/); await go(p, '2027-01-16'); assert.equal(await p.locator('#due li').count(), 0);
});
test('the second quote for the same person is its own line, and Lost never comes back by itself', async () => {
  const { p } = await open(); await add(p, { sent: '2027-01-10' }); await add(p, { sent: '2027-01-10', job: 'new sink', amt: '' }); assert.equal(await p.locator('#due li').count(), 2);
  await p.locator('#due li:has-text("water heater") button:has-text("Lost")').click(); await go(p, '2027-06-01'); assert.equal(await p.locator('#due li').count(), 1); assert.match(await p.innerText('#due'), /new sink/); assert.equal(await p.textContent('#won'), '', 'nothing was won');
  await p.click('#shut button:has-text("Reopen")'); assert.equal(await p.locator('#due li').count(), 2);
});
test('Spanish customer gets Spanish, and no name or job still reads right', async () => {
  const { p } = await open(); await add(p, { sent: '2027-01-10', lang: 'es', job: 'calentador' }); assert.match(await tap(p), /Hola Maria, le escribe Test Plumbing\. Le mandamos un estimado el 10 de enero \(calentador\)\./); await yes(p);
  await add(p, { sent: '2027-01-10', lang: 'en', name: '', job: '' }); assert.match(await tap(p), /body=Hi, this is Test Plumbing\. We sent you a quote on January 10\./);
});
test('estimates sent with the estimate maker come over once, with their total', async () => {
  const w = await site.phone(); await w.ctx.addInitScript('window.print=()=>{}'); const p = await w.open('/estimate-maker/');
  for (const [k, v] of Object.entries({ shop: 'Test Plumbing', cn: 'Maria Lopez', cp: '3195550123', d0: 'Water heater, installed', q0: '2', p0: '100', tax: '7' })) await p.fill('#' + k, v);
  await p.click('#print'); await p.click('#new'); await p.fill('#d0', 'Not sent'); await p.fill('#p0', '5'); await p.click('#new'); // filed but never sent
  await p.click('#oldbox a[href="/estimate-maker/follow-up/"]'); await p.waitForURL('**' + URL_); assert.equal(await p.textContent('#in'), 'Add 1 estimate you sent with the estimate maker');
  await p.click('#in'); assert.match(await p.innerText('#later'), /Maria Lopez · Water heater, installed · \$214/); assert.equal(await p.inputValue('#shop'), 'Test Plumbing'); assert.equal(await p.isVisible('#bring'), false);
  await p.reload(); assert.equal(await p.isVisible('#bring'), false); await p.click('#later button:has-text("Lost")'); await p.click('#shut button:has-text("Delete")'); await p.click('#shut button:has-text("Tap again")'); assert.equal(await p.locator('#shut li').count(), 0); await p.reload(); assert.equal(await p.isVisible('#bring'), false, 'deleted stays deleted'); assert.deepEqual(w.errors, []);
});
test('mistakes get a message and save nothing', async () => {
  const { w, p } = await open(); for (const [x, re] of [[{ shop: '' }, /shop's name/], [{ name: '', phone: '' }, /name or a number/], [{ phone: '555-0123' }, /10 digits/], [{ amt: '1.450' }, /Check the total/], [{ amt: '-5' }, /Check the total/], [{ sent: '2027-01-16' }, /today or earlier/], [{ sent: '' }, /today or earlier/]]) { await add(p, x); assert.match(await p.textContent('#err'), re, JSON.stringify(x)); }
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.alhq_quotes).rows.length), 0);
  for (const v of ['nope', '5', '{"rows":[null,{"sent":"x"},{"sent":"2027-01-01","n":99,"amt":"9","name":{"a":1}}]}']) { await p.evaluate((x) => { localStorage.alhq_quotes = x; }, v); await p.reload(); } assert.match(await p.innerText('#due'), /No name/); assert.deepEqual(w.errors, []);
});
test('nothing typed leaves the phone, code is shown as words, Erase needs two taps', async () => {
  const { w, p } = await open(), all = []; p.on('request', (r) => all.push(decodeURIComponent(r.url() + (r.postData() || '')))); await add(p, { sent: '2027-01-10', name: '<img src=x>' }); await p.reload(); assert.match(await p.innerText('#due'), /<img src=x>/); assert.equal(await p.locator('#due img').count(), 0);
  for (const r of all) assert.doesNotMatch(r, /3195550123|319-555|Test Plumbing|img src/); assert.equal(await p.evaluate(() => fetch('https://example.com/').then(() => 'sent', () => 'refused')), 'refused'); assert.deepEqual(w.leaks, []);
  for (const f of ['index.html', 'app.js']) assert.doesNotMatch(read('estimate-maker/follow-up/' + f), /supabase|\/a\.js|sendBeacon|XMLHttp/);
  await p.click('#wipe'); assert.equal(await p.locator('#due li').count(), 1); await p.click('#wipe'); assert.equal(await p.locator('#due li').count(), 0);
});
test('fits every phone, big enough to tap, every box named, opens without signal, no console error', async () => {
  const { w, p } = await open(); await add(p, { sent: '2027-01-10', name: 'W'.repeat(80), job: 'W'.repeat(80), amt: '99999999.99' }); await add(p, { name: 'W'.repeat(80) });
  for (const width of [320, 390, 430, 1200]) { await p.setViewportSize({ width, height: 844 }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width)); }
  await p.setViewportSize({ width: 390, height: 844 }); for (const a of await p.locator('input:visible, select:visible, button:visible, footer a, header a, .sell a').all()) { const b = await a.boundingBox(); assert.ok(b.height >= 44 && b.width >= 44, await a.evaluate((e) => e.outerHTML.slice(0, 90)) + JSON.stringify(b)); }
  for (const i of await p.locator('input, select').all()) assert.ok(await i.evaluate((e) => e.labels.length === 1));
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await w.ctx.setOffline(true); await p.reload(); assert.equal(await p.locator('#due li').count(), 1); await w.ctx.setOffline(false); assert.deepEqual([w.errors, w.leaks], [[], []]);
});
test('what the page says is what the code does, and the price is the Starter price', async () => {
  const h = read('estimate-maker/follow-up/index.html'), js = read('estimate-maker/follow-up/app.js'); assert.match(js, /DAYS = \[2, 7, 14\], GAP = 2,/); assert.match(h, /2 days after you sent the quote, then after 7 days, then after 14\. Three texts at most, and never two within 2 days/);
  const w = await site.phone(), p = await w.open('/'), price = (await p.locator('.plan:has([data-plan=starter]) .price').textContent()).split('/')[0]; assert.ok(h.includes(`for ${price} a month.`));
  const ics = read('estimate-maker/follow-up/reminder.ics'); assert.match(ics, /DTSTART:\d{8}T160000\r\n/); assert.match(ics, /BYDAY=MO,TU,WE,TH,FR/); assert.ok(ics.split('\r\n').every((l) => l.length <= 75)); assert.match(h, /4 PM weekday reminder/);
});
