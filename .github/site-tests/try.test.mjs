// The page for people who were sent a link: autoleadhq.com/try
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const html = readFileSync(new URL('../../try/index.html', import.meta.url), 'utf8');
const names = (p) => p.locator('[data-shop]').allTextContents();
const D = 'Smith Heating';

test('the shop name in the link fills the example, however the link was typed', async () => {
  const w = await site.phone();
  for (const [q, want] of [['shop=Miller+Plumbing', 'Miller Plumbing'], ['shop=Miller%20Plumbing&src=t1', 'Miller Plumbing'], ['src=t1&shop=Miller_Plumbing', 'Miller Plumbing'],
    ['shop=Miller+&+Sons&src=t1', 'Miller & Sons'], ['shop=Miller+%26+Sons&utm_source=x', 'Miller & Sons'], ["shop=O'Brien's+Wright-Way+HVAC", "O'Brien's Wright-Way HVAC"]]) {
    const p = await w.open('/try/?' + q); assert.deepEqual(await names(p), [want, want], q);
    assert.equal(await p.isVisible('#from'), true); assert.equal(await p.isVisible('#name'), false); await p.close();
  }
  assert.deepEqual(w.errors, []);
});
test('no name, or something that is not a name, shows the made up shop and the box', async () => {
  const w = await site.phone();
  for (const q of ['', '?shop=', '?shop=%', '?shop=<img src=x onerror=alert(1)>', '?shop=Call+3195550111', '?shop=win.example.com', '?shop=www.x', '?shop=' + 'a'.repeat(61), '?myshop=Miller']) {
    const p = await w.open('/try/' + q); assert.deepEqual(await names(p), [D, D], q);
    assert.equal(await p.isVisible('#from'), false); assert.equal(await p.isVisible('#name'), true); await p.close();
  }
  assert.deepEqual(w.errors, []);
});
test('typing a name fills the example, is counted once, and the name never leaves the page', async () => {
  const w = await site.phone({ track: () => ({ body: { ok: true } }) }), p = await w.open('/try/?src=t7');
  await p.locator('#shop').pressSequentially('Zebra & Co'); assert.deepEqual(await names(p), ['Zebra & Co', 'Zebra & Co']); assert.equal(await p.isVisible('#made'), false);
  await p.fill('#shop', ''); assert.deepEqual(await names(p), [D, D]); assert.equal(await p.isVisible('#made'), true);
  await p.evaluate(() => alhq.flush()); await p.waitForTimeout(200);
  const ev = w.sent.flatMap((x) => x.body.events);
  assert.equal(ev.filter((e) => e.event === 'demo_try').length, 1);
  const v = ev.find((e) => e.event === 'pageview'); assert.equal(v.props.src, 't7'); assert.equal(w.sent[0].body.path, '/try/');
  assert.doesNotMatch(JSON.stringify(w.sent), /zebra/i); assert.deepEqual(w.leaks, []);
});
test('the button opens the sign-up form, the click is counted, and the shop name is not passed on', async () => {
  const w = await site.phone({ track: () => ({ body: { ok: true } }) }), p = await w.open('/try/?shop=Zebra+Heating&src=t7'), vid = await p.evaluate(() => alhq.vid);
  assert.equal(await p.locator('.btn').count(), 1); assert.ok((await p.locator('.btn').boundingBox()).y < 844, 'on the first screen');
  await p.click('.btn'); await p.waitForURL('**/#get-started'); assert.equal(await p.locator('#lead-form').count(), 1);
  await p.evaluate(() => alhq.flush()); await p.waitForTimeout(200);
  const all = [...w.sent.map((x) => x.body), ...site.late].filter((b) => b.visitor_id === vid);
  assert.ok(all.some((b) => b.path === '/try/' && b.events.some((e) => e.event === 'cta_click' && e.props.href === '/#get-started')));
  assert.ok(all.some((b) => b.path === '/' && b.events.some((e) => e.event === 'pageview')), 'same visitor on the next page');
  assert.doesNotMatch(JSON.stringify(all), /zebra/i);
});
test('everything but the name box works with scripts off', async () => {
  const w = await site.phone(), c = await w.ctx.browser().newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } }), p = await c.newPage();
  await p.goto(site.base + '/try/?shop=Miller', { waitUntil: 'load' });
  for (const s of ['h1', '#example ol', '#setup', '#new', '.btn']) assert.equal(await p.isVisible(s), true, s);
  assert.equal(await p.isVisible('#name'), false); assert.deepEqual(await names(p), [D, D]); await c.close();
});
test('shown before the tracking script arrives, and small', async () => {
  const w = await site.phone(), p = await w.ctx.newPage(), got = [];
  p.on('request', (r) => got.push(new URL(r.url()).pathname));
  let go; await p.route('**/a.js', async (r) => { await new Promise((ok) => { go = ok; }); await r.continue(); });
  await p.goto(site.base + '/try/?shop=Miller', { waitUntil: 'commit' });
  await p.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length, null, { timeout: 5000 });
  assert.deepEqual(await names(p), ['Miller', 'Miller']); while (!go) await p.waitForTimeout(20); go();
  assert.deepEqual(got.filter((x) => !/favicon|apple/.test(x)), ['/try/', '/a.js']); assert.ok(Buffer.byteLength(html) < 14000);
});
test('fits small and large phones, with links big enough to tap', async () => {
  const w = await site.phone(), p = await w.open('/try/?shop=' + 'W'.repeat(60));
  for (const width of [320, 390, 430]) { await p.setViewportSize({ width, height: 700 }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width)); }
  for (const a of await p.locator('footer a, .d a, .btn, .logo').all()) assert.ok((await a.boundingBox()).height >= 44, await a.textContent());
});
test('price, refund and setup times match the home page and the terms', async () => {
  const w = await site.phone(), p = await w.open('/'), t = html.replace(/<[^>]+>/g, '');
  const price = (await p.locator('.plan:has([data-plan=starter]) .price').textContent()).split('/')[0];
  assert.deepEqual([...new Set(t.match(/\$\d+/g))].sort(), ['$0', price]);
  assert.match(t, /If no missed caller gets a text in the 30 days after that, we refund the month/); await p.goto(site.base + '/terms/'); assert.match(await p.textContent('#refund'), /first 30 days, we refund the month\. Your first 30 days start on the day of your first payment/);
  assert.match(t, /usually a few business days, sometimes up to 2-3 weeks/); assert.match(await p.textContent('body'), /usually takes a few business days, sometimes up to 2-3 weeks/);
});
test('the picture for text messages is there and the size it says', () => {
  const b = readFileSync(new URL('../../try/preview-2.png', import.meta.url));
  assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [1200, 630]); assert.ok(b.length < 100000); assert.match(html, /og:image" content="https:\/\/autoleadhq\.com\/try\/preview-2\.png"/);
});
const VIDEO = html.match(/id="watch" href="([^"]+)"/)[1];
test('the video is not fetched until it is tapped, then plays in the page and is counted without the shop name', async () => {
  const w = await site.phone({ track: () => ({ body: { ok: true } }) }), p = await w.ctx.newPage(), got = [], hit = () => got.filter((x) => /demo-/.test(x)).sort();
  p.on('pageerror', (e) => w.errors.push(e.message)); p.on('request', (r) => got.push(new URL(r.url()).pathname));
  await p.addInitScript(() => { HTMLMediaElement.prototype.canPlayType = () => 'maybe'; });
  await p.goto(site.base + '/try/?shop=Zebra+Heating&src=t9'); await p.locator('footer').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  assert.deepEqual(hit(), []); assert.equal(await p.locator('video').count(), 0);
  await p.click('#watch'); await p.waitForSelector('video'); await p.waitForTimeout(300);
  assert.deepEqual([...new Set(hit())], [VIDEO.replace('.mp4', '.jpg'), VIDEO]); assert.equal(await p.isVisible('#watch'), false); assert.match(p.url(), /\/try\/\?/);
  const v = await p.locator('video').evaluate((x) => [x.controls, x.muted, x.playsInline, x.clientHeight > x.clientWidth, x === document.activeElement]); assert.deepEqual(v, [true, true, true, true, true]);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  const at = await p.locator('video').boundingBox(), bar = await p.locator('.go').boundingBox(); assert.ok(at.y >= 0 && at.y + at.height <= bar.y, 'all of it is on the screen');
  await p.evaluate(() => alhq.flush()); await p.waitForTimeout(200);
  const ev = w.sent.flatMap((x) => x.body.events); assert.equal(ev.filter((e) => e.event === 'cta_click' && e.props.href === VIDEO).length, 1);
  assert.doesNotMatch(JSON.stringify(w.sent), /zebra/i); assert.deepEqual(w.errors, []); assert.deepEqual(w.leaks, []);
});
test('a browser that cannot play it, or has scripts off, gets a plain link to the video', async () => {
  const w = await site.phone(), p = await w.ctx.newPage(); await p.addInitScript(() => { HTMLMediaElement.prototype.canPlayType = () => ''; });
  await p.goto(site.base + '/try/'); await p.evaluate(() => addEventListener('click', (e) => { window.kept = !e.defaultPrevented; e.preventDefault(); }));
  await p.click('#watch'); assert.equal(await p.evaluate(() => kept), true); assert.equal(await p.locator('video').count(), 0); assert.ok((await p.locator('#watch').boundingBox()).height >= 44);
});
test('the video tells the same story as the page: demo-2 is the one where the greeting asks first', () => {
  assert.equal(VIDEO, /<h1>[^<]*offer a text/.test(html) ? '/try/demo-2.mp4' : '/try/demo-1.mp4');
});
test('the video file is small, silent, upright, starts before it has fully arrived, and is as long as the page says', () => {
  const b = readFileSync(new URL('../..' + VIDEO, import.meta.url)), at = (x) => b.indexOf(x);
  assert.ok(b.length < 3e6); assert.ok(at('moov') > 0 && at('moov') < at('mdat')); assert.ok(at('vide') > 0); assert.equal(at('soun'), -1);
  const h = at('mvhd'), secs = b.readUInt32BE(h + 20) / b.readUInt32BE(h + 16); assert.equal(Math.round(secs), Number(html.match(/(\d+) seconds, no sound/)[1]));
  const k = at('tkhd'); assert.deepEqual([b.readUInt32BE(k + 80) >> 16, b.readUInt32BE(k + 84) >> 16], [720, 1280]);
  assert.ok(readFileSync(new URL('../..' + VIDEO.replace('.mp4', '.jpg'), import.meta.url)).length < 100000);
});
