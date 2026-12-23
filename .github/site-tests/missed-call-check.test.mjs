// "Who did you miss last week?": the owner's own count, a text from his own phone, and honest arithmetic.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const read = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), html = read('missed-call-check/index.html');
const track = { track: () => ({ body: { ok: true } }) };
const out = (p) => p.innerText('#out');
const fill = async (p, v) => { for (const [k, x] of Object.entries(v)) await p.fill('#' + k, x); };
// A tap on Call or Text leaves the page for another app. The address is caught in a frame-less way: the browser logs the request it refuses.
const link = async (w, p, button) => { const c = await w.ctx.newCDPSession(p); await c.send('Page.enable'); const got = new Promise((ok) => c.on('Page.frameRequestedNavigation', (e) => ok(e.url))); await p.click(button); return Promise.race([got, new Promise((ok) => setTimeout(() => ok(null), 700))]); };

test('the sums: every count gives the right answer, and it says so when we are not worth it', async () => {
  const w = await site.phone(), p = await w.open('/missed-call-check/');
  for (const [v, want, not] of [
    [{}, /Start with the count/],
    [{ n: '0' }, /missed nobody[\s\S]*don't need us/],
    [{ n: '6' }, /6 missed calls[\s\S]*Type 0 if none/],
    [{ n: '6', g: '2' }, /4 callers never got you/], [{ n: '3', g: '2' }, /1 caller never got you/], [{ n: '3', g: '3' }, /got back to everybody/],
    [{ n: '3', g: '4' }, /Check the count/], [{ n: '3', g: '0', j: '4', a: '350' }, /Check the jobs/], [{ n: 'x' }, /Numbers only/], [{ n: '-3' }, /Numbers only/],
    [{ n: '6', g: '2', j: '0', a: '350' }, /No job lost/, /149/],
    [{ n: '6', g: '2', j: '2', a: '$1,350' }, /\$2,700 went somewhere else[\s\S]*2 jobs × \$1,350[\s\S]*\$11,700 a month[\s\S]*save 1 job like/],
    [{ n: '6', g: '2', j: '2', a: '100' }, /\$200 went[\s\S]*\$867 a month[\s\S]*save 2 jobs like/],
    [{ n: '6', g: '2', j: '1', a: '30' }, /\$30 went[\s\S]*\$130 a month[\s\S]*less than our \$149[\s\S]*don't buy/, /has to save/],
    [{ n: '6', g: '2', j: '1', a: '0' }, /4 callers never got you/],
  ]) { await fill(p, { n: '', g: '', j: '', a: '', ...v }); const t = await out(p); assert.match(t, want, JSON.stringify(v)); assert.doesNotMatch(t, not || /NaN|undefined|Infinity/, JSON.stringify(v)); }
  assert.deepEqual(w.errors, []);
});
test('the text opens in his own phone with his shop in it, to the right number, and never half filled in', async () => {
  const w = await site.phone(), p = await w.open('/missed-call-check/');
  assert.equal(await link(w, p, '#text'), null); assert.match(await p.innerText('#e'), /shop's name/);
  await p.fill('#s', 'Miller & Sons'); assert.match(await p.inputValue('#x'), /^Hi, this is Miller & Sons\. Sorry we missed your call\./);
  for (const bad of ['', '555-0111', '0195550111', '319 555 01112']) { await p.fill('#p', bad); assert.equal(await link(w, p, '#text'), null, bad); assert.match(await p.innerText('#e'), /10-digit/); }
  await p.fill('#p', '1 (319) 555-0111'); const u = await link(w, p, '#text');
  assert.equal(u, 'sms:+13195550111?&body=' + encodeURIComponent(await p.inputValue('#x'))); assert.equal(await link(w, p, '#call'), 'tel:+13195550111');
  await p.fill('#x', 'My own words'); await p.fill('#s', 'Zebra'); assert.equal(await p.inputValue('#x'), 'My own words', 'his own words are not written over');
});
test('switching to the call list and back keeps the counts, never a caller; erase and 7 days empty it', async () => {
  const w = await site.phone(), p = await w.open('/missed-call-check/');
  await fill(p, { n: '6', g: '2', s: 'Zebra', p: '3195550111' }); await p.reload();
  assert.deepEqual([await p.inputValue('#n'), await p.inputValue('#s'), await p.inputValue('#p')], ['6', 'Zebra', '']); assert.match(await out(p), /4 callers/); assert.match(await p.inputValue('#x'), /Zebra/);
  assert.doesNotMatch(await p.evaluate(() => JSON.stringify(localStorage)), /5550111/);
  await p.evaluate(() => { const o = JSON.parse(localStorage.alhq_check); o.at -= 7 * 864e5 + 1; localStorage.alhq_check = JSON.stringify(o); }); await p.reload(); assert.equal(await p.inputValue('#n'), '');
  await fill(p, { n: '6', s: 'Zebra' }); await p.click('#clear'); assert.equal(await p.evaluate(() => localStorage.alhq_check), undefined); assert.equal(await p.inputValue('#n'), ''); assert.match(await p.inputValue('#x'), /\[your shop\]/);
});
test('we learn that the page was used and where the visitor came from, never what was typed', async () => {
  const w = await site.phone(track), p = await w.open('/missed-call-check/?src=demo');
  await fill(p, { n: '77', g: '66', s: 'Zebra', p: '3195550111', j: '55', a: '4444' }); await link(w, p, '#call'); await p.click('#copy'); await p.click('#clear');
  await p.evaluate(() => alhq.flush()); await p.waitForTimeout(200);
  const ev = w.sent.flatMap((x) => x.body.events); assert.equal(ev.filter((e) => e.event === 'calc_use').length, 1); assert.equal(ev.find((e) => e.event === 'pageview').props.src, 'demo');
  assert.doesNotMatch(JSON.stringify(ev.map((e) => ({ ...e, props: { ...e.props, ms: 0, w: 0 } }))), /zebra|5550111|4444|77|66|55/i); assert.deepEqual(w.leaks, []);
});
test('someone who opens a link from our email (/?r=...#demo) sees the way here on the first screen, and still counts as that shop', async () => {
  const w = await site.phone(track), p = await w.open('/?r=lead-1#demo'); await p.waitForTimeout(1300);
  const a = p.locator('#demo a[href="/missed-call-check/?src=demo"]'), b = await a.boundingBox(); assert.ok(b.y > 0 && b.y + b.height < 844 && b.height >= 44, JSON.stringify(b));
  await a.click(); await p.waitForURL('**/missed-call-check/?src=demo'); await p.evaluate(() => alhq.flush()); await p.waitForTimeout(200);
  assert.ok(w.sent.some((x) => x.body.path === '/missed-call-check/' && x.body.ref === 'lead-1'));
  for (const s of ['cost', 'after-demo', 'footer']) assert.ok(read('index.html').includes(`/missed-call-check/?src=${s}`), s); assert.ok(read('try/index.html').includes('/missed-call-check/?src=try'));
});
test('small, fits every phone, big enough to tap, and names who we are', async () => {
  const w = await site.phone(), p = await w.open('/missed-call-check/'); assert.ok(Buffer.byteLength(html) < 18000);
  await fill(p, { s: 'W'.repeat(60), n: '999', g: '0', j: '999', a: '9999999' });
  for (const width of [320, 390, 430, 1200]) { await p.setViewportSize({ width, height: 700 }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width)); }
  for (const a of await p.locator('button, input, textarea, .t a, footer a, .logo').all()) assert.ok((await a.boundingBox()).height >= 44, await a.evaluate((e) => e.outerHTML.slice(0, 80)));
  for (const i of await p.locator('input, textarea').all()) assert.equal(await i.evaluate((e) => e.labels.length), 1);
  assert.match(html, /223 South Market Street, Solon, IA 52333/); for (const u of ['about', 'terms', 'privacy']) assert.ok(html.includes(`href="/${u}/"`)); assert.match(html, /content="noindex"/);
});
test('the price is the Starter price on the home page', async () => {
  const w = await site.phone(), p = await w.open('/'), price = (await p.locator('.plan:has([data-plan=starter]) .price').textContent()).split('/')[0];
  assert.equal('$' + html.match(/PRICE = (\d+)/)[1], price); assert.ok(html.includes(`we sell, ${price} a month`));
});
test('the home page and this page give both published voicemail numbers, not only the scary one', () => {
  for (const f of ['index.html', 'missed-call-check/index.html']) { const t = read(f).replace(/<[^>]+>/g, ''); for (const n of [/fewer than 3% of callers sent to voicemail leave a message/i, /42% said they leave one/, /82%/, /1,000 US consumers/]) assert.match(t, n, f); }
});
