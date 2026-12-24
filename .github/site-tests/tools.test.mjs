// Free tools for shop owners. Expected codes and numbers are typed in here from the source pages, not read from our own page.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const PAGES = ['rings-before-voicemail', 'call-forwarding-codes', 'on-call-pay-calculator', 'answering-service-minutes-calculator', 'after-hours-call-sheet'];
const read = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const codes = (p) => p.locator('#o code').allTextContents();

for (const slug of PAGES) test(`${slug}: small, private, fits a phone, ends with one tagged link to /try/`, async () => {
  const html = read(`${slug}/index.html`), w = await site.phone(), p = await w.ctx.newPage(), got = [];
  p.on('request', (r) => got.push(new URL(r.url()).pathname)); p.on('pageerror', (e) => w.errors.push(e.message));
  await p.goto(`${site.base}/${slug}/`);
  assert.ok(Buffer.byteLength(html) < 20000); assert.doesNotMatch(html, /supabase|a\.js/);
  assert.deepEqual(got.filter((x) => !/favicon|apple/.test(x)).sort(), [`/${slug}/`, '/fonts/barlow-400.woff2', '/fonts/barlow-700.woff2'].sort());
  for (const width of [320, 390, 430, 1200]) { await p.setViewportSize({ width, height: 844 }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width)); }
  await p.setViewportSize({ width: 390, height: 844 });
  for (const a of await p.locator('input:visible, select:visible, button:visible, footer a, .top a, .sell a').all()) assert.ok((await a.boundingBox()).height >= 44, await a.evaluate((e) => e.outerHTML.slice(0, 80)));
  for (const i of await p.locator('input, select, textarea').all()) assert.ok(await i.evaluate((e) => e.labels.length === 1), 'every box has a label');
  assert.equal(await p.locator('main > :last-child').getAttribute('class'), 'sell'); assert.equal(await p.locator('a[href^="/try/"]').count(), 1);
  const href = await p.getAttribute('.sell a', 'href'); assert.match(href, /^\/try\/\?src=[a-z0-9-]{1,24}$/);
  assert.match(html, new RegExp(`canonical" href="https://autoleadhq\\.com/${slug}/"`)); assert.ok(read('sitemap.xml').includes(`/${slug}/</loc>`)); assert.ok(read('index.html').includes(`href="/${slug}/"`));
  for (const [, u] of html.matchAll(/href="(\/[a-z-]+\/)["?#]/g)) assert.ok(existsSync(new URL('../..' + u + 'index.html', import.meta.url)), u);
  JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)[1]);
  await p.click('.sell a'); await p.waitForURL('**' + href); assert.deepEqual([w.errors, w.leaks], [[], []]);
});
test('the price in the last line is the Starter price on the home page', async () => {
  const w = await site.phone(), p = await w.open('/'), price = (await p.locator('.plan:has([data-plan=starter]) .price').textContent()).split('/')[0];
  for (const s of PAGES) assert.ok(read(`${s}/index.html`).includes(`for ${price} a month.`), s);
});

test('ring time: T-Mobile code is the one T-Mobile prints, at every delay', async () => {
  const w = await site.phone(), p = await w.open('/rings-before-voicemail/');
  assert.deepEqual(await codes(p), ['**61*18056377243**30#']);
  for (const s of ['5', '10', '15', '20', '25']) { await p.selectOption('#s', s); assert.deepEqual(await codes(p), [`**61*18056377243**${s}#`]); }
});
test('ring time: AT&T needs their own voicemail number, Verizon gets no made-up code', async () => {
  const w = await site.phone(), p = await w.open('/rings-before-voicemail/');
  await p.selectOption('#c', 'att'); assert.equal(await p.inputValue('#v'), '', "T-Mobile's number is not carried over"); assert.deepEqual(await codes(p), ['*#61#']);
  await p.fill('#v', '319555'); assert.equal(await p.isVisible('#e'), true); assert.deepEqual(await codes(p), ['*#61#']);
  for (const v of ['3195550100', '+1 (319) 555-0100', '1.319.555.0100']) { await p.fill('#v', v); assert.deepEqual(await codes(p), ['**61*+13195550100*11*30#'], v); }
  assert.match(await p.textContent('#n'), /does not publish/);
  await p.selectOption('#c', 'verizon'); assert.deepEqual(await codes(p), ['*71', '*73']); assert.equal(await p.isVisible('#v'), false); assert.match(await p.textContent('#o'), /800-922-0204/);
  await p.selectOption('#c', 'tmobile'); assert.deepEqual(await codes(p), ['**61*13195550100**30#'], 'a number they typed is kept'); assert.match(await p.textContent('#n'), /will go to 1\.319/); assert.deepEqual(w.errors, []);
});

const N = '3195550100';
for (const [k, want] of Object.entries({ vz: ['*71' + N, '*73'], tm: [`**61*1${N}#`, `**67*1${N}#`, `**62*1${N}#`, '##004#'], xm: ['*71' + N, '*73'],
  ap: [`*92${N}#`, `*90${N}#`, '*93#', '*91#'], 
  // Older landlines: the phone company sets the number, so the code must never carry one (Frontier's guide, pages 9 and 10).
  vh: ['(319) 555-0100', '*92', '*93'], fr: ['(319) 555-0100', '*92', '*93'],
  // Spectrum's sheet gives the code only; Comcast's VoiceEdge guides give code, then number as a second step.
  sb: ['(319) 555-0100', '*92', '*93'], ce: ['*92', N, '*93'],
  att: ['(319) 555-0100'], ao: ['(319) 555-0100'], xv: ['(319) 555-0100'], gv: ['(319) 555-0100'], no: ['(319) 555-0100'] })) test(`forwarding: ${k}`, async () => {
  const w = await site.phone(), p = await w.open('/call-forwarding-codes/'); await p.selectOption('#c', k);
  assert.deepEqual(await codes(p), []); await p.fill('#v', '(319) 555-0100'); assert.deepEqual(await codes(p), want);
  assert.doesNotMatch((await codes(p)).join(' '), /\*72|\*\*21/, 'never forwards every call');
  if (k === 'gv' || k === 'xv') assert.match(await p.textContent('#o'), /(both phones ring at the same time|rings your phones together).*ring along with/); else assert.match(await p.textContent('#o'), /should ring next/);
  if (k === 'sb') assert.match(await p.textContent('#o'), /First turn on Call Forwarding No Answer in Spectrum's online voice portal/); // footnote 1 on its sheet
  await p.fill('#v', '911'); assert.deepEqual(await codes(p), []); assert.equal(await p.isVisible('#e'), true); assert.deepEqual(w.errors, []);
});
test('forwarding: every company in the list is tested, and Copy copies the code', async () => {
  const w = await site.phone(); await w.ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const p = await w.open('/call-forwarding-codes/'); assert.equal(await p.locator('#c option').count(), 13);
  await p.fill('#v', N); await p.locator('#o button').first().click(); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '*71' + N);
});

const set = async (p, x) => { for (const [k, v] of Object.entries(x)) await p.fill('#' + k, String(v)); };
const text = (p, id) => p.textContent('#' + id);
test("on-call pay: the government's example comes out at $13 an hour and $637", async () => {
  const w = await site.phone(), p = await w.open('/on-call-pay-calculator/'); await p.click('#ex');
  assert.equal(await text(p, 'tot'), '$637.00'); assert.equal(await text(p, 'reg'), '$13.00 an hour'); assert.equal(await text(p, 'ot'), '$39.00'); assert.match(await text(p, 'miss'), /\$3\.00 short/);
});
test('on-call pay: worked by hand', async () => {
  const w = await site.phone(), p = await w.open('/on-call-pay-calculator/');
  // 45 h x $30 = 1350, + 100 = 1450, / 45 = 32.2222, half x 5 h = 80.56
  assert.deepEqual([await text(p, 'tot'), await text(p, 'reg'), await text(p, 'ot')], ['$1,530.56', '$32.22 an hour', '$80.56']);
  assert.match(await text(p, 'miss'), /\$5\.56 short/); assert.match(await text(p, 'yr'), /\$330\.56.*\$17,188\.89/);
  // 3 calls at $50 on top: 1350 + 250 = 1600, / 45 = 35.5556, half x 5 = 88.89
  await set(p, { k: 3, b: 50 }); assert.equal(await text(p, 'tot'), '$1,688.89');
  // under 40 hours there is no overtime
  await set(p, { h: 30, x: 5, k: 0, b: 0 }); assert.equal(await text(p, 'tot'), '$1,150.00'); assert.match(await text(p, 'miss'), /No overtime/);
  // no hours worked at all: only the on-call pay
  await set(p, { h: 0, x: 0 }); assert.equal(await text(p, 'tot'), '$100.00'); assert.deepEqual(w.errors, []);
});
test('on-call pay: impossible numbers get a message, not a result', async () => {
  const w = await site.phone(), p = await w.open('/on-call-pay-calculator/');
  for (const x of [{ r: -1 }, { r: 501 }, { h: 160, x: 20 }]) { await set(p, { r: 30, h: 40, x: 5, ...x }); assert.equal(await p.isVisible('#e'), true, JSON.stringify(x)); assert.equal(await p.isVisible('#a'), false); }
  await set(p, { h: 40, x: 5 }); assert.equal(await p.isVisible('#a'), true);
});
test('on-call pay: an empty box is empty, not 0; no calls and no bonus may stay empty', async () => {
  const w = await site.phone(), p = await w.open('/on-call-pay-calculator/');
  for (const k of ['r', 'h', 'w', 'x']) { const was = await p.inputValue('#' + k); await p.fill('#' + k, ''); assert.equal(await p.isVisible('#a'), false, k); assert.match(await text(p, 'e'), /is empty\. Type 0/); await p.fill('#' + k, '0'); assert.equal(await p.isVisible('#a'), true, k); await p.fill('#' + k, was); }
  await set(p, { k: '', b: '' }); assert.equal(await text(p, 'tot'), '$1,530.56');
  // the largest numbers allowed: 168 h x $500 = 84,000, + 10,000 + 100 x 5,000 = 594,000, / 168 = 3,535.71, half x 128 h = 226,285.71
  await set(p, { r: 500, h: 168, w: 10000, x: 0, k: 100, b: 5000 }); assert.equal(await text(p, 'tot'), '$820,285.71'); assert.deepEqual(w.errors, []);
});

const bill = async (p) => Object.fromEntries((await p.locator('#b tr').all()).length ? await Promise.all((await p.locator('#b tr').all()).map(async (r) => { const [a, b, c] = await r.locator('td').allTextContents(); return [a, [b, c]]; })) : []);
test("billed minutes: Moneypenny's own example, 1:05, and PATLive's rule", async () => {
  const w = await site.phone(), p = await w.open('/answering-service-minutes-calculator/');
  // 12 calls in 365 days is one a month, so the table shows one call.
  await set(p, { c: Array(12).fill('1:05').join('\n'), d: 365, p: 10, m: 0, x: 1 });
  assert.deepEqual(await bill(p), { 'By the second': ['1.1', '$11.08'], 'First minute, then 6 seconds': ['1.1', '$11.10'], '30-second steps': ['1.5', '$11.50'], 'Full minutes': ['2.0', '$12.00'] });
  assert.equal(await text(p, 'gap'), '$0.92');
  await set(p, { c: Array(12).fill('0:20').join(', ') }); const b = await bill(p);
  assert.deepEqual([b['First minute, then 6 seconds'][0], b['30-second steps'][0], b['Full minutes'][0]], ['1.0', '0.5', '1.0']);
  await set(p, { m: 5 }); assert.equal((await bill(p))['Full minutes'][1], '$10.00', 'inside the plan costs the plan'); assert.deepEqual(w.errors, []);
});
test('billed minutes: length formats people paste, and unclear ones are asked about', async () => {
  const w = await site.phone(), p = await w.open('/answering-service-minutes-calculator/'); await set(p, { d: 365, m: 0, x: 1, p: 0 });
  for (const v of ['2:10', '02:10', '0:02:10', '2m 10s', '2 min 10 sec', '130s']) { await p.fill('#c', Array(12).fill(v).join('\n')); assert.equal((await bill(p))['By the second'][1], '$2.17', v); }
  for (const v of ['130', 'abc', '1:75', '', '0:00']) { await p.fill('#c', v); assert.equal(await p.isVisible('#e'), true, v); assert.equal(await p.isVisible('#a'), false); }
  await p.fill('#c', '1:00'); await p.fill('#d', '0'); assert.equal(await p.isVisible('#e'), true); await p.fill('#d', ''); assert.equal(await p.isVisible('#e'), true);
});
test('call sheet: choices show on the sheet, stay after a reload, and Start over clears them', async () => {
  const w = await site.phone(), p = await w.open('/after-hours-call-sheet/'), s = p.locator('#sheet');
  for (const [k, re] of [['hvac', /CO alarm.*Smells gas/s], ['plumb', /main shutoff/], ['door', /springs or cables/]]) { await p.selectOption('#k', k); assert.match(await s.innerText(), re); }
  await p.selectOption('#k', 'plumb'); await set(p, { s: '<b>Test</b> & Sons', w: 'Sam 319-555-0100', o: 'Plan members' }); assert.match(await s.innerText(), /<b>Test<\/b> & Sons: after-hours calls/);
  const under = (h) => p.locator(`#sheet h4:text-is("${h}") + ul li`).allTextContents();
  assert.ok((await under('Book for the morning')).includes('No hot water')); await p.selectOption('#q label:has-text("No hot water") select', '0');
  assert.ok((await under('Send someone tonight')).includes('No hot water')); assert.ok(!(await under('Book for the morning')).includes('No hot water')); assert.ok((await under('Send someone tonight')).includes('Plan members'));
  await p.reload(); assert.equal(await p.inputValue('#k'), 'plumb'); assert.ok((await under('Send someone tonight')).includes('No hot water')); assert.match(await s.innerText(), /Sam 319-555-0100/);
  await p.click('#r'); assert.ok((await under('Book for the morning')).includes('No hot water')); assert.doesNotMatch(await s.innerText(), /Sam|Plan members/);
  await p.evaluate(() => { localStorage.alhq_sheet = '{"k":"nope","act":5}'; }); await p.reload(); assert.equal(await p.inputValue('#k'), 'hvac'); assert.deepEqual([w.errors, w.leaks], [[], []]);
});
test('call sheet: only the sheet prints, on one page for every trade', async () => {
  const w = await site.phone(), p = await w.open('/after-hours-call-sheet/');
  await p.evaluate(() => { window.prints = 0; window.print = () => { prints++; }; }); await p.fill('#s', 'Test'); await p.press('#s', 'Enter'); assert.equal(await p.evaluate(() => prints), 0, 'Enter does not print'); await p.click('#pr'); assert.equal(await p.evaluate(() => prints), 1);
  await set(p, { w: 'W'.repeat(80), b: 'W'.repeat(80), f: 'W'.repeat(80), o: 'W'.repeat(90) }); await p.emulateMedia({ media: 'print' });
  for (const id of ['#t', 'h1', 'footer', '.sell']) assert.equal(await p.isVisible(id), false, id); assert.equal(await p.isVisible('#sheet'), true);
  for (const k of ['hvac', 'plumb', 'door']) { await p.evaluate((v) => { const e = document.getElementById('k'); e.value = v; e.dispatchEvent(new Event('change')); }, k); const pdf = (await p.pdf({ format: 'Letter', margin: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' } })).toString('latin1'); assert.equal((pdf.match(/\/Type\s*\/Page\b/g) || []).length, 1, k); }
});
