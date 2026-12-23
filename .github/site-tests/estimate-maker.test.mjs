// The estimate maker: sums worked by hand, the PDF read back, and proof that nothing typed leaves the phone.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { start } from './lib.mjs';
import { build } from '../estimate-maker/build.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const EN = '/estimate-maker/', ES = '/estimate-maker/es/', read = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const set = async (p, x) => { for (const [k, v] of Object.entries(x)) await p.fill('#' + k, String(v)); };
const total = (p) => p.textContent('#tot'), kept = (p) => p.evaluate(() => JSON.parse(localStorage.alhq_estimates));
// Catches what the page hands to the phone: the text, the shared file and print.
const hands = (share) => `window.out={sms:[],files:[],prints:0};window.print=()=>{out.prints++};
  navigator.canShare=()=>${share !== 'none'};navigator.share=async(d)=>{${share === 'abort' ? "throw new DOMException('x','AbortError')" : share === 'fail' ? "throw new DOMException('x','NotAllowedError')" : ''};const b=new Uint8Array(await d.files[0].arrayBuffer());out.files.push({name:d.files[0].name,type:d.files[0].type,b:Array.from(b)})};`;
async function open(path = EN, share = 'ok') { const w = await site.phone(); await w.ctx.addInitScript(hands(share)); const p = await w.open(path); return { w, p }; }
async function basic(p) { await set(p, { shop: 'Test Plumbing', sp: '3195550100', cn: 'Maria Lopez', cp: '319-555-0123', ca: '12 Oak St', d0: 'Water heater, installed', q0: 1, p0: '1,450.50' }); }
// The text goes to an sms: address, which a test browser refuses. The refused address is what we check.
async function text(p) { const got = p.waitForEvent('request', { predicate: (r) => r.url().startsWith('sms:'), timeout: 1500 }).then((r) => r.url()).catch(() => null); await p.click('#sms'); return got; }
const pdfPages = async (p) => { await p.waitForFunction(() => out.files.length); return p.evaluate(() => out.files.at(-1)); };
function pdfText(f, a = []) { return execFileSync('pdftotext', ['-layout', ...a, '-', '-'], { input: Buffer.from(f.b) }).toString(); }
let hasPdf = true; try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }); } catch { hasPdf = false; }

test('the two pages are what the one source builds', () => { for (const [f, s] of Object.entries(build())) assert.equal(read('estimate-maker/' + f), s, f); });
for (const path of [EN, ES]) test(`${path}: small, fits every phone, big enough to tap, every box named`, async () => {
  const w = await site.phone(), p = await w.ctx.newPage(), got = []; p.on('request', (r) => got.push(new URL(r.url()).pathname)); p.on('pageerror', (e) => w.errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') w.errors.push(m.text()); });
  await p.goto(site.base + path); await set(p, { p0: '99999999.99', q0: '99999.999', d0: 'W'.repeat(300), cn: 'W'.repeat(80), tax: '8.25' });
  for (const width of [320, 390, 430, 1200]) { await p.setViewportSize({ width, height: 844 }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width)); }
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  for (const a of await p.locator('input:visible:not([type=checkbox]):not([type=file]), .tick, .file, select:visible, textarea:visible, button:visible, summary, footer a, header a').all()) { const b = await a.boundingBox(); assert.ok(b.height >= 44 && b.width >= 44, await a.evaluate((e) => e.outerHTML.slice(0, 90)) + JSON.stringify(b)); }
  for (const i of await p.locator('input, select, textarea').all()) assert.ok(await i.evaluate((e) => e.labels.length === 1), 'every box has a label');
  const files = [path, EN + 'app.css', EN + 'app.js', EN + 'pdf.js', '/fonts/barlow-400.woff2', '/fonts/barlow-700.woff2'];
  assert.deepEqual([...new Set(got)].filter((x) => !/favicon|apple|icon-|webmanifest|sw\.js/.test(x)).sort(), files.sort());
  assert.ok([path + 'index.html', EN + 'app.css', EN + 'app.js', EN + 'pdf.js'].reduce((n, f) => n + Buffer.byteLength(read(f.slice(1))), 0) < 56000); assert.deepEqual([w.errors, w.leaks], [[], []]);
});
test('sums: worked by hand, no lost cents', async () => {
  const { w, p } = await open(); await basic(p); assert.equal(await total(p), '$1,450.50');
  // 1450.50 + 2.5 x 95 = 237.50 -> 1688.00; tax 7% on 1450.50 only = 101.535 -> 101.54; total 1789.54; 30% deposit = 536.862 -> 536.86; rest 1252.68
  await p.click('#add'); await set(p, { d1: 'Labor', q1: '2.5', p1: '95', tax: '7' }); await p.uncheck('#t1'); await p.selectOption('#dk', 'pct'); await p.fill('#dv', '30');
  const s = await p.innerText('#sheet'); for (const x of ['$1,688.00', 'Sales tax (7%)', '$101.54', '$1,789.54', '$536.86', '$1,252.68', '2.5 x $95.00', '$237.50']) assert.ok(s.includes(x), x + '\n' + s);
  await p.selectOption('#dk', 'amt'); await p.fill('#dv', '500'); assert.match(await p.innerText('#sheet'), /Deposit to start\s+\$500\.00\s+Due when the work is done\s+\$1,289\.54/);
  await set(p, { tax: '', dv: '' }); await p.selectOption('#dk', 'no');
  for (const [q, a, want] of [['0,125', '80', '$10.00'], ['1.125', '80', '$90.00'], ['3', '0.35', '$1.05'], ['1.1', '1.15', '$1.27'], ['100', '1.10', '$110.00'], ['1', '1.234,56', '$1,234.56'], ['1', '12,5', '$12.50'], ['1', '1,450', '$1,450.00'], ['1', '$ 80', '$80.00'], ['0,5', '80', '$40.00'], ['', '80', '$80.00'], ['1', '0', '$0.00']]) { await set(p, { q0: q, p0: a, d1: '', p1: '' }); assert.equal(await total(p), want, `${q} x ${a}`); }
  assert.deepEqual(w.errors, []);
});
test('a wrong or missing box stops every way to send, says which one, and shows no offer', async () => {
  const { p } = await open(); const stop = async (x, id, re) => { await set(p, x); for (const b of ['#sms', '#pdf', '#print']) { await p.click(b); assert.match(await p.textContent('#err'), re, b + id); assert.equal(await p.evaluate(() => document.activeElement.id), id); assert.equal(await p.getAttribute('#' + id, 'aria-invalid'), 'true'); } };
  await stop({}, 'shop', /shop name/); await stop({ shop: 'A' }, 'd0', /at least one line/); await stop({ d0: 'Labor' }, 'p0', /price/);
  for (const v of ['abc', '1,45,0', '-5', '1.2.3']) await stop({ p0: v }, 'p0', /price/); await stop({ p0: '80', q0: '0' }, 'q0', /quantity/); await stop({ q0: '1', d0: '' }, 'd0', /what this line/);
  for (const v of ['1.450', '0,125']) await stop({ d0: 'Labor', p0: v }, 'p0', /price/); await stop({ p0: '80', q0: '1,125' }, 'q0', /quantity/); await set(p, { q0: '1' });
  await stop({ d0: 'Labor', tax: '45' }, 'tax', /0 to 30/); await set(p, { tax: '' }); await p.selectOption('#dk', 'amt'); await stop({ dv: '80.01' }, 'dv', /more than the total/); await stop({ dv: '' }, 'dv', /deposit/);
  await set(p, { dv: '80' }); await p.locator('details:has(#days)').evaluate((d) => { d.open = true; }); await stop({ days: '0' }, 'days', /1 to 365/); await set(p, { days: '30' }); await stop({ date: '' }, 'date', /date/); await set(p, { date: '2026-12-23', cp: '555' });
  await p.click('#sms'); assert.match(await p.textContent('#err'), /10 digits/); assert.equal(await p.isVisible('#after'), false); assert.deepEqual(await p.evaluate(() => [out.files.length, out.prints]), [0, 0]); assert.equal((await kept(p)).old.length, 0);
});
test('numbers that could be read two ways, slips of the finger, discounts and odd tax rates', async () => {
  const { w, p } = await open(); await basic(p); const bad = async (x, id, re) => { await set(p, x); await p.click('#print'); assert.match(await p.textContent('#err'), re, JSON.stringify(x)); assert.equal(await p.evaluate(() => document.activeElement.id), id); };
  await set(p, { q0: '1' }); for (const v of ['-50', '\u221250', '$-50']) await bad({ p0: v }, 'p0', /below zero.*discount/); for (const v of ['10%', '0,125', '1.234', '1,2345', '99999999.99.1']) await bad({ p0: v }, 'p0', /Check this price/);
  await bad({ p0: '99999999', q0: '99999' }, 'p0', /Check this price/); assert.equal(await total(p), '$0.00'); await set(p, { q0: '1' });
  // tax: 10,000.00 x 8.2375% = 823.75 (8.238% would be 823.80). 1.00 x 8.5% = 0.085 -> 0.09. 0.10 x 5% = 0.005 -> 0.01. 19.99 x 6.35% = 1.269365 -> 1.27
  for (const [price, tax, want] of [['10000', '8.2375', '$10,823.75'], ['1', '8.5', '$1.09'], ['0.10', '5%', '$0.11'], ['19.99', '6.35', '$21.26'], ['1.234,50', '0,125', '$1,236.04'], ['100', '8,25', '$108.25'], ['0.01', '4', '$0.01'], ['100', '0', '$100.00']]) { await set(p, { p0: price, tax }); assert.equal(await total(p), want, price + ' at ' + tax); }
  await set(p, { p0: '10000', tax: '8.2375' }); assert.match(await p.innerText('#sheet'), /Sales tax \(8\.2375%\)/); await bad({ tax: '8,125' }, 'tax', /percent/); await bad({ tax: '30.0001' }, 'tax', /percent/); await set(p, { tax: '', p0: '200' });
  await p.selectOption('#dk', 'amt'); await bad({ dv: '50%' }, 'dv', /not a number/); await p.selectOption('#dk', 'pct'); await bad({ dv: '$50' }, 'dv', /not a number/); await set(p, { dv: '50%' }); assert.match(await p.innerText('#sheet'), /Deposit to start\s+\$100\.00/);
  // a free line next to a paid one: shown at $0.00, and the text adds up line by line, tax too
  await p.selectOption('#dk', 'no'); await p.click('#add'); await set(p, { d1: 'Haul away', p1: '0', tax: '7' }); assert.match(await p.textContent('#txt'), /installed: \$200\.00\n- Haul away: \$0\.00\nSales tax: \$14\.00\nTotal: \$214\.00\n/);
  await p.locator('details:has(#no)').evaluate((d) => { d.open = true; }); await p.fill('#no', ''); assert.match(await p.textContent('#txt'), /your estimate:\n/); assert.deepEqual(w.errors, []);
});
test('an estimate saved by an older or cut-off copy opens with the same numbers', async () => {
  const { w, p } = await open(); await p.evaluate(() => { localStorage.alhq_estimates = JSON.stringify({ next: 1003, old: [{ no: '1001', date: '2026-11-02', name: 'Ada', items: [{ d: 'Labor', q: '2,5', p: '1.234,50', t: 1 }], tax: '8.875', dk: 'pct', dv: '10', days: '30' }, { items: 'x' }, { no: '1002', items: [{ d: 'Permit', p: '45' }] }] }); }); await p.reload();
  assert.deepEqual(await p.locator('#old .open').allTextContents(), ['1001 · Ada · $3,360.15', '1002 · No name · $45.00']); await p.locator('#old .open').first().click(); assert.equal(await total(p), '$3,360.15'); assert.match(await p.innerText('#sheet'), /November 2, 2026[\s\S]*\$336\.02/); assert.deepEqual(w.errors, []);
});
test('the longest names stay inside the paper', { skip: !hasPdf && 'no pdftotext here' }, async () => {
  const { p } = await open(); await basic(p); await set(p, { shop: 'W'.repeat(80), cn: 'Maximiliana '.repeat(6) + 'Ng', ca: 'W'.repeat(160), d0: 'W'.repeat(300), se: 'w'.repeat(80), sl: 'W'.repeat(50), tax: '8.2375', p0: '99999999.99' }); await p.click('#pdf'); const f = await pdfPages(p);
  const words = [...pdfText(f, ['-bbox']).matchAll(/xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</g)]; assert.ok(words.length > 30);
  for (const [, a, b, c, d, t] of words) assert.ok(+a >= 53 && +c <= 560 && +b >= 0 && +d <= 792, t + ' ' + [a, b, c, d]); assert.equal(words.map((x) => x[5]).join('').match(/W/g).length, 80 + 160 + 300 + 50 + 1); // the one in "Work and parts"
});
test('the text: right number, right words, then the one offer', async () => {
  const { w, p } = await open(EN + '?src=Joist-alt!'); await basic(p); await p.locator('details:has(#date)').evaluate((d) => { d.open = true; }); await p.fill('#date', '2026-12-23');
  await p.selectOption('#dk', 'amt'); await p.fill('#dv', '400'); assert.equal(await p.isVisible('#after'), false);
 const url = await text(p);
  const words = await p.textContent('#txt');
  assert.equal(words, 'Hi Maria, this is Test Plumbing. Here is your estimate (1001):\n- Water heater, installed: $1,450.50\nTotal: $1,450.50\nDeposit to start: $400.00\nGood until: January 22, 2027\nWant to go ahead, or have a question? Just reply.');
  assert.ok(url.startsWith('sms:+13195550123?&body=')); assert.equal(decodeURIComponent(url.split('body=')[1]), words);
  assert.equal(await p.isVisible('#after'), true); assert.equal(await p.locator('a[href^="/try/"]').count(), 1); assert.equal(await p.getAttribute('#try', 'href'), '/try/?src=tool-estimate-joistalt'); assert.deepEqual([w.errors, w.leaks], [[], []]);
});
test('the PDF says the same as the page, letter for letter, also in Spanish', { skip: !hasPdf && 'no pdftotext here' }, async () => {
  const { p } = await open(ES); await set(p, { shop: 'Plomería Núñez & Hijos (24h) \\ Co', sp: '3195550100', sl: 'PL-88', cn: 'José Peña', ca: '12 Oak St', d0: 'Destapar drenaje – baño “grande”', p0: '180', tax: '6', note: 'No incluye reparar la pared. ¿Dudas? Llámenos.', st: 'Garantía de 1 año' });
  await p.selectOption('#lang', 'es'); await p.click('#pdf'); const f = await pdfPages(p), t = pdfText(f).replace(/\s+/g, ' ');
  assert.equal(f.type, 'application/pdf'); assert.match(f.name, /^Estimado-1001-Plomeria-Nunez-Hijos-24h-Co\.pdf$/); assert.doesNotMatch(t, /\?(?! Llámenos)/);
  const seen = (await p.locator('#sheet p > span, #sheet p:not(:has(span)):not(.sign), #sheet td.n, #sheet th, #sheet b').allTextContents()).flatMap((x) => x.split('\n')); assert.ok(seen.length > 14);
  for (const x of seen) assert.ok(t.includes(x.replace(/\s+/g, ' ')), x + '\n' + t); assert.ok(t.includes('Destapar drenaje – baño “grande”')); assert.match(t, /Impuesto \(6%\) \$10\.80/); assert.match(t, /Total \$190\.80/);
});
test('a long estimate runs over pages without losing a line, and a picture logo is in it', { skip: !hasPdf && 'no pdftotext here' }, async () => {
  const { w, p } = await open(); await basic(p);
  await p.evaluate(() => { const o = JSON.parse(localStorage.alhq_estimates); o.cur.items = Array.from({ length: 60 }, (_, i) => ({ d: `Part number ${i + 1} ` + (i % 7 ? '' : 'long words '.repeat(20)), q: '2', p: String(i + 1), t: 0 })); o.cur.note = 'Q'.repeat(900) + ' \u4f60 \u0141ukasz'; localStorage.alhq_estimates = JSON.stringify(o); }); await p.reload();
  await p.setInputFiles('#logo', new URL('../../og.png', import.meta.url).pathname); await p.waitForSelector('#sheet img'); await p.click('#pdf'); const f = await pdfPages(p), t = pdfText(f);
  for (let i = 1; i <= 60; i++) assert.match(t, new RegExp(`Part number ${i}\\b`)); assert.match(t, /\$3,660\.00/); assert.equal((t.match(/Q/g) || []).length, 900); assert.match(t, /\? Lukasz/); const n = (t.match(/\f/g) || []).length; assert.ok(n > 2); assert.match(t, new RegExp(`${n} ?/ ?${n}`));
  const s = Buffer.from(f.b).toString('latin1'); assert.match(s, /\/Im1 Do/); assert.ok(s.length < 200000);
  const at = +s.match(/startxref\n(\d+)/)[1]; assert.equal(s.slice(at, at + 4), 'xref'); for (const [i, m] of [...s.slice(at).matchAll(/(\d{10}) 00000 n/g)].entries()) assert.ok(s.startsWith(`${i + 1} 0 obj`, +m[1])); assert.deepEqual(w.errors, []);
});
test('sharing: closing the share sheet changes nothing, a phone that cannot share gets the file', async () => {
  let { p } = await open(EN, 'abort'); await basic(p); await p.click('#pdf'); await p.waitForTimeout(100); assert.equal(await p.isVisible('#after'), false); assert.equal((await kept(p)).old.length, 0);
  for (const how of ['none', 'fail']) { ({ p } = await open(EN, how)); await basic(p); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#pdf')]); assert.equal(d.suggestedFilename(), 'Estimate-1001-Test-Plumbing.pdf'); await p.waitForSelector('#after:visible'); assert.match(await p.textContent('#ok'), /downloads/); }
});
test('the second estimate: new number, the shop stays, nothing of the first customer carries over', async () => {
  const { w, p } = await open(); await basic(p); await set(p, { tax: '7', note: 'Gate code 4411', st: 'One year warranty' }); await p.selectOption('#dk', 'amt'); await p.fill('#dv', '500'); await p.click('#print'); assert.equal(await p.evaluate(() => out.prints), 1); await p.click('#print');
  assert.equal((await kept(p)).old.length, 1, 'sent twice is one estimate'); await p.click('#new'); const s = await p.innerText('#sheet'); assert.match(s, /Test Plumbing/); assert.match(s, /Estimate 1002/); assert.match(s, /One year warranty/); assert.doesNotMatch(s, /Maria|Oak|heater|4411|500/); assert.equal(await p.inputValue('#tax'), '7'); assert.equal(await p.isVisible('#after'), false);
  await set(p, { cn: 'Bob', d0: 'Labor', p0: '90' }); await p.reload(); assert.equal(await p.inputValue('#cn'), 'Bob', 'a half-written one is still there'); await p.click('#new'); assert.match(await p.innerText('#sheet'), /Estimate 1003/); assert.deepEqual(await p.locator('#old .open').allTextContents(), ['1002 · Bob · $96.30', '1001 · Maria Lopez · $1,552.04']);
  await p.locator('#old .open').nth(1).click(); assert.equal(await p.inputValue('#cn'), 'Maria Lopez'); assert.match(await p.innerText('#sheet'), /Gate code 4411/);
  await p.click('#new'); assert.match(await p.innerText('#sheet'), /Estimate 1004/); const del = p.locator('#old li', { hasText: 'Bob' }).locator('button').last(); await del.click(); assert.equal(await p.locator('#old li').count(), 2, 'one tap only asks'); await del.click(); assert.equal(await p.locator('#old li').count(), 1);
  await p.click('#wipe'); await p.click('#wipe'); assert.equal(await p.evaluate(() => localStorage.getItem('alhq_estimates')), null); assert.equal(await p.inputValue('#shop'), ''); assert.doesNotMatch(await p.innerText('main'), /Maria|Test Plumbing/); assert.deepEqual(w.errors, []);
});
test('changing the estimate number never costs a saved estimate', async () => {
  const { w, p } = await open(); await p.locator('details:has(#no)').evaluate((d) => { d.open = true; }); const names = () => p.locator('#old .open').allTextContents();
  await basic(p); await p.fill('#no', '1002'); await p.click('#print'); await p.click('#new'); assert.equal(await p.inputValue('#no'), '1003'); await set(p, { cn: 'Bob', d0: 'Labor', p0: '90' }); await p.fill('#no', '1002'); await p.click('#print');
  assert.deepEqual(await names(), ['1002 · Bob · $90.00', '1002 · Maria Lopez · $1,450.50'], 'the same number twice keeps both'); await p.click('#new'); assert.equal(await p.inputValue('#no'), '1004'); await p.fill('#no', '2050'); await p.fill('#cn', 'Ann'); await p.click('#new'); assert.equal(await p.inputValue('#no'), '2051');
  await p.fill('#no', 'A-7'); await p.fill('#cn', 'Lee'); await p.click('#new'); assert.equal(await p.inputValue('#no'), '2052'); assert.equal((await names()).length, 4);
  await p.locator('#old .open').first().click(); await p.fill('#cn', 'Lee Jr'); await p.locator('#old .open').first().click(); assert.equal(await p.inputValue('#cn'), 'Lee Jr', 'opening the one on screen does not throw away changes'); assert.deepEqual(w.errors, []);
});
test('deleting the estimate on the screen takes it off the screen too, so it never comes back to the list', async () => {
  const { w, p } = await open(); await basic(p); await p.click('#print'); const del = p.locator('#old button').last(); await del.click(); await del.click();
  assert.equal(await p.inputValue('#cn'), ''); assert.equal(await p.inputValue('#shop'), 'Test Plumbing'); assert.match(await p.innerText('#sheet'), /Estimate 1002/); await p.click('#new'); await p.reload(); assert.doesNotMatch(await p.evaluate(() => localStorage.alhq_estimates), /Maria/); assert.deepEqual(w.errors, []);
});
test('work in Spanish, the customer reads English: tapped lines follow the customer', async () => {
  const { w, p } = await open(ES); await p.selectOption('#trade', 'plumb'); await p.click('#chips button:has-text("Destapar drenaje")'); assert.equal(await p.inputValue('#d0'), 'Clear drain'); assert.equal(await p.evaluate(() => document.activeElement.id), 'p0'); await p.fill('#p0', '180');
  await p.click('#add'); await p.fill('#d1', 'My own words'); await p.fill('#p1', '5'); await p.selectOption('#lang', 'es'); assert.equal(await p.inputValue('#d0'), 'Destapar drenaje'); assert.equal(await p.inputValue('#d1'), 'My own words'); assert.equal(await p.getAttribute('#sheet', 'lang'), 'es'); assert.match(await p.innerText('#sheet'), /Trabajo y materiales/);
  await p.selectOption('#lang', 'en'); assert.equal(await p.inputValue('#d0'), 'Clear drain'); assert.match(await p.innerText('#sheet'), /Good until: /); await p.click('header a[hreflang=en]'); await p.waitForURL('**' + EN); assert.equal(await p.inputValue('#d0'), 'Clear drain', 'the same estimate in the other language'); assert.deepEqual(w.errors, []);
});
test('without signal it opens in both languages and makes a PDF; the rest of the site is left alone', async () => {
  const { w, p } = await open(); await p.waitForFunction(() => document.getElementById('off').textContent); await w.ctx.setOffline(true);
  for (const path of [EN + '?src=x', ES]) { await p.goto(site.base + path); if (path !== ES) await p.fill('#shop', 'A'); await set(p, { d0: 'Labor', p0: '80' }); await p.click('#pdf'); await p.waitForFunction(() => out.files.length === 1); assert.equal(await p.evaluate(() => document.fonts.check('700 20px Barlow')), true); }
  await assert.rejects(p.goto(site.base + '/about/')); await w.ctx.setOffline(false); await p.goto(site.base + '/about/'); assert.equal(await p.evaluate(() => navigator.serviceWorker.controller), null); assert.deepEqual(w.leaks, []);
});
test('a page we take down is gone from phones that kept it', async () => {
  const { w, p } = await open(); await p.waitForFunction(() => document.getElementById('off').textContent); site.gone.add(EN + 'index.html');
  try { assert.equal((await p.goto(site.base + EN)).status(), 404); await p.goto(site.base + '/about/'); await w.ctx.setOffline(true); await assert.rejects(p.goto(site.base + EN)); } finally { site.gone.clear(); }
});
test('nothing typed leaves the phone: no request carries it, and the page refuses to call another address', async () => {
  const { w, p } = await open(); const all = []; p.on('request', (r) => all.push(r.method() + ' ' + r.url() + ' ' + (r.postData() || ''))); await basic(p); await p.click('#pdf'); await p.click('#print'); await p.reload(); await p.waitForTimeout(300);
  for (const r of all) { assert.match(r, /^GET (http:\/\/127\.0\.0\.1|blob:|data:)/); assert.doesNotMatch(decodeURIComponent(r), /Maria|3195550123|319-555|Oak St|Test Plumbing/); }
  const said = await p.evaluate(async () => { const o = []; for (const f of [() => fetch('https://qgwbrwqyeyvrilwemtvy.supabase.co/x'), () => fetch('https://example.com/')]) o.push(await f().then(() => 'sent', () => 'refused')); return o; }); assert.deepEqual(said, ['refused', 'refused']); assert.deepEqual(w.leaks, [], 'refused before it became a request');
  for (const f of ['index.html', 'es/index.html', 'app.js', 'pdf.js', 'sw.js']) assert.doesNotMatch(read('estimate-maker/' + f), /supabase|\/a\.js|sendBeacon|XMLHttp/, f);
});
test('broken or blocked storage does not break the page', async () => {
  const { w, p } = await open(); for (const v of ['nope', '5', '[]', '{"cur":{"items":[null,{"d":5}]},"old":[1,{}],"shop":{"logo":{"u":"javascript:1","w":1,"h":1}},"next":"x"}']) { await p.evaluate((x) => { localStorage.alhq_estimates = x; }, v); await p.reload(); await set(p, { d0: 'Labor', p0: '80' }); assert.match(await total(p), /^\$80\.00$/, v); assert.equal(await p.locator('#sheet img').count(), 0); }
  await p.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; }); await set(p, { shop: 'A' }); assert.match(await p.textContent('#kept'), /not letting the page save/); await p.click('#pdf'); await p.waitForFunction(() => out.files.length === 1); assert.deepEqual(w.errors, []);
});
test('words typed as code are shown as words, and only the sheet prints', async () => {
  const { w, p } = await open(); await basic(p); await set(p, { shop: '<img src=x onerror=alert(1)>', d0: '<b>x</b>' }); assert.ok((await p.innerText('#sheet')).includes('<img src=x onerror=alert(1)>')); assert.equal(await p.locator('#sheet img').count(), 0); await p.press('#d0', 'Enter'); assert.equal(await p.evaluate(() => out.prints), 0);
  await p.emulateMedia({ media: 'print' }); for (const s of ['h1', '#mk', 'footer', '#new', '#wipe', '.bar']) assert.equal(await p.isVisible(s), false, s); assert.equal(await p.isVisible('#sheet'), true); assert.deepEqual(w.errors, []);
});
test('the price in the offer is the Starter price, in both languages', async () => {
  const w = await site.phone(), p = await w.open('/'), price = (await p.locator('.plan:has([data-plan=starter]) .price').textContent()).split('/')[0]; assert.ok(read('estimate-maker/index.html').includes(`for ${price} a month.`)); assert.ok(read('estimate-maker/es/index.html').includes(`por ${price} al mes.`));
});
