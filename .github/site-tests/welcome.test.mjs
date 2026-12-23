import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const ID = '11111111-2222-4333-8444-555555555555', URL_ = '/welcome/?s=' + ID, SAVE = '#ob button';
const known = (x = {}) => () => ({ body: { name: 'Pat', shop: 'Test Heating', cell: '+13195550100', paid: true, done: false, ...x } });
const good = () => ({ body: { ok: true } });
const FULL = { hours: 'Mon-Fri 7-5', legal_name: 'Test Heating LLC', ein: '12-3456789', address: '1 Main St, Solon, IA', never_say: 'no same-day promises' };
const fill = async (p, x = FULL) => { for (const [k, v] of Object.entries(x)) await p.fill(`[name=${k}]`, v); };
const until = (p, re) => p.waitForFunction((r) => new RegExp(r).test(document.getElementById('msg').textContent), re.source);

test('all filled in: saved, then the plain thank-you page', async () => {
  const w = await site.phone({ onboard_get: known(), onboard: good }), p = await w.open(URL_); await fill(p); await p.click(SAVE); await p.waitForURL('**/thanks/');
  const b = w.sent.at(-1).body; assert.deepEqual([b.s, b.text_name, b.ein, b.legal_name], [ID, 'Test Heating', FULL.ein, FULL.legal_name]);
  assert.equal(await p.isVisible('#need'), false); assert.equal(await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('alhq_shop')).length), 0); assert.deepEqual([w.errors, w.leaks], [[], []]);
});
test('legal name or address skipped: the thank-you page says so and links back', async () => {
  const w = await site.phone({ onboard_get: known(), onboard: good }), p = await w.open(URL_); await fill(p, { hours: '7-5' }); await p.click(SAVE); await p.waitForURL('**/thanks/?need=legal*');
  assert.equal(await p.isVisible('#need'), true); assert.doesNotMatch(await p.innerText('main'), /done for today|all set/i); await p.click('#need a'); await p.waitForURL('**' + URL_);
});
test('details sent before: no false "missing" note', async () => {
  const w = await site.phone({ onboard_get: known({ done: true }), onboard: good }), p = await w.open(URL_); await until(p, /leave empty stays/); await p.click(SAVE); await p.waitForURL('**/thanks/');
});
test('a slow answer never overwrites what they already typed', async () => {
  const w = await site.phone({ onboard_get: () => ({ ...known()(), delay: 600 }) }), p = await w.open(URL_); await fill(p, { text_name: 'My Own Name' });
  await p.waitForFunction(() => document.getElementById('who').textContent.includes('Pat')); assert.equal(await p.inputValue('[name=text_name]'), 'My Own Name'); assert.equal(await p.inputValue('[name=alert_cell]'), '(319) 555-0100');
});
test('closed tab: everything is back except the EIN, which is never stored', async () => {
  const w = await site.phone({ onboard_get: known(), onboard: good }), p = await w.open(URL_); await fill(p); await p.selectOption('[name=phone_provider]', 'Google Voice');
  assert.doesNotMatch(await p.evaluate(() => JSON.stringify({ ...localStorage })), /3456789/); await p.close();
  const q = await w.open(URL_); for (const [k, v] of Object.entries(FULL)) assert.equal(await q.inputValue(`[name=${k}]`), k === 'ein' ? '' : v, k);
  assert.equal(await q.isVisible('#gvnote'), true); assert.match(await q.textContent('#msg'), /except the EIN/);
  const other = await w.open('/welcome/?s=' + ID.replace('1', '9')); assert.equal(await other.inputValue('[name=legal_name]'), '');
});
for (const [what, a, says] of [
  ['server error', () => ({ status: 500, body: { error: 'x' } }), /couldn't save this.*still here/],
  ['no connection', () => null, /couldn't save this.*still here/],
  ['sign-up not matched', () => ({ status: 404, body: { error: 'Sign-up not found' } }), /couldn't match.*payment is not affected/],
]) test(`${what}: everything stays, and the next try works`, async () => {
  const w = await site.phone({ onboard_get: known(), onboard: a }), p = await w.open(URL_); await fill(p); await p.click(SAVE); await until(p, says);
  assert.equal(await p.inputValue('[name=ein]'), FULL.ein); assert.doesNotMatch(await p.getAttribute('#msg a', 'href'), /3456789/); w.api.onboard = good; await p.click(SAVE); await p.waitForURL('**/thanks/');
});
test('Back from the thank-you page (frozen page): Save works', async () => {
  const w = await site.phone({ onboard_get: known(), onboard: good }), p = await w.open(URL_); await p.evaluate(() => { document.querySelector('#ob button').disabled = true; dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }); assert.equal(await p.isEnabled(SAVE), true);
});
test('a wrong alert cell is caught before it is sent', async () => {
  const w = await site.phone({ onboard_get: known(), onboard: good }), p = await w.open(URL_); await fill(p, { ...FULL, alert_cell: '555-0100' }); await p.click(SAVE); await until(p, /10 digits/); assert.equal(w.sent.length, 0);
  await p.fill('[name=alert_cell]', '(119) 555-0100'); await p.click(SAVE); await until(p, /isn't a US phone number/); assert.equal(w.sent.length, 0);
});
test('typing on while it saves: nothing is lost, and Save sends the rest', async () => {
  const w = await site.phone({ onboard_get: known(), onboard: () => ({ ...good(), delay: 500 }) }), p = await w.open(URL_); await fill(p, { hours: '7-5' }); await p.click(SAVE);
  await fill(p, { legal_name: FULL.legal_name, address: FULL.address }); await until(p, /changed something while it was saving/); assert.equal(await p.inputValue('[name=legal_name]'), FULL.legal_name);
  await p.click(SAVE); await p.waitForURL('**/thanks/'); assert.equal(w.sent.at(-1).body.legal_name, FULL.legal_name);
});
