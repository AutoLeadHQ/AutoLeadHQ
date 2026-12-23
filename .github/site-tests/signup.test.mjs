import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const ME = { name: 'Pat Test', company: 'Test Heating & Air', phone: '(319) 555-0100', email: 'pat@example.com', city: 'Solon' };
const CHECKOUT = 'https://checkout.stripe.test/pay/1';
const good = () => ({ body: { ok: true, url: CHECKOUT } });
const GO = '#lead-form button[type=submit]';
async function fill(p, x = {}) { if (await p.isVisible('#more')) await p.click('#more'); for (const [k, v] of Object.entries({ ...ME, ...x })) await p.fill(`#lead-form [name=${k}]`, v); await p.selectOption('#lead-form [name=trade]', 'Plumbing'); }
const has = async (p, x = {}) => { for (const [k, v] of Object.entries({ ...ME, ...x })) assert.equal(await p.inputValue(`#lead-form [name=${k}]`), v, k); };
const msg = (p) => p.textContent('#form-msg');
const clean = (w) => { assert.deepEqual(w.leaks, []); assert.deepEqual(w.errors, []); };

test('happy path: details reach the backend, Stripe opens', async () => {
  const w = await site.phone({ signup: good }), p = await w.open('/?r=lead1');
  await fill(p); await p.click('[data-plan=growth]'); await p.click(GO); await p.waitForURL(CHECKOUT);
  const b = w.signups()[0].body;
  assert.deepEqual([b.name, b.company, b.phone, b.email, b.plan, b.trade, b.ref, b.website], [ME.name, ME.company, ME.phone, ME.email, 'growth', 'Plumbing', 'lead1', '']);
  clean(w);
});

test('closed tab: a new tab has everything they typed, with a way to clear it', async () => {
  const w = await site.phone({ signup: good }), p = await w.open('/');
  await fill(p); await p.selectOption('[name=plan]', 'scale'); await p.close();
  const q = await w.open('/#get-started'); await has(q);
  assert.equal(await q.inputValue('[name=plan]'), 'scale'); assert.equal(await q.inputValue('[name=trade]'), 'Plumbing');
  await q.click('#kept button'); await has(q, { name: '', company: '', phone: '', email: '', city: '' });
  await q.close(); const r = await w.open('/'); await has(r, { name: '', company: '', phone: '', email: '', city: '' });
  assert.equal(await r.isVisible('#kept'), false); clean(w);
});

test('details older than 7 days are not shown', async () => {
  const w = await site.phone(), p = await w.open('/'); await fill(p);
  await p.evaluate(() => { const d = JSON.parse(localStorage.alhq_form); d.at -= 8 * 864e5; localStorage.alhq_form = JSON.stringify(d); });
  await p.reload(); assert.equal(await p.evaluate(() => localStorage.alhq_form), undefined); assert.equal(await p.isVisible('#kept'), false);
});

test('Back from Stripe (page loads again): details kept, same checkout reopened, one sign-up', async () => {
  const w = await site.phone({ signup: good }), p = await w.open('/');
  await fill(p); await p.click(GO); await p.waitForURL(CHECKOUT);
  await p.goto(site.base + '/#get-started');   // Stripe's own back link
  await has(p); assert.match(await msg(p), /weren't charged/);
  await p.click(GO); await p.waitForURL(CHECKOUT);
  assert.equal(w.signups().length, 1);
  await p.goto(site.base + '/#get-started'); await p.selectOption('[name=plan]', 'growth'); await p.click(GO); await p.waitForURL(CHECKOUT);
  assert.equal(w.signups().length, 2); assert.equal(w.signups()[1].body.plan, 'growth'); clean(w);
});

test('Back from Stripe (frozen page comes back): the button works again', async () => {
  const w = await site.phone({ signup: () => ({ body: { ok: true, url: '#stay' } }) }), p = await w.open('/');
  await fill(p); await p.click(GO); await p.waitForFunction(() => location.hash === '#stay');
  await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  assert.equal(await p.isEnabled(GO), true); assert.match(await msg(p), /Continue when you're ready/); clean(w);
});

test('Stripe does not open: after 8 seconds there is a link and a working button', async () => {
  const w = await site.phone({ signup: () => ({ body: { ok: true, url: '#stay' } }) }), p = await w.open('/');
  await fill(p); await p.clock.install(); await p.click(GO); await p.waitForFunction(() => location.hash === '#stay'); await p.clock.runFor(9000);
  assert.equal(await p.getAttribute('#form-msg a', 'href'), '#stay'); assert.equal(await p.isEnabled(GO), true);
});

test('double tap makes one sign-up', async () => {
  const w = await site.phone({ signup: () => ({ ...good(), delay: 300 }) }), p = await w.open('/');
  await fill(p); await p.evaluate(() => { const f = document.getElementById('lead-form'); f.requestSubmit(); f.requestSubmit(); });
  await p.waitForURL(CHECKOUT); assert.equal(w.signups().length, 1);
});

for (const [what, answer, says] of [
  ['no connection', () => null, /Nothing was charged.*still here/],
  ['server error', () => ({ status: 500, body: { error: 'x' } }), /Nothing was charged.*still here/],
  ['too many tries', () => ({ status: 429, body: { error: 'Sign-ups are busy right now. Please try again in a few minutes.' } }), /busy right now.*still here/],
  ['4th try within an hour', () => ({ status: 429, body: { error: 'We already have your sign-up. Check your email, or contact team@autoleadhq.com.' } }), /only charged if you finished paying/],
  ['Stripe down, sign-up saved', () => ({ body: { ok: true, queued: true } }), /checkout didn't open.*pat@example\.com/],
]) test(`${what}: says so, keeps everything, offers a filled-in email, and the next try works`, async () => {
  const w = await site.phone({ signup: answer }), p = await w.open('/');
  await fill(p); await p.click(GO); await p.waitForFunction((r) => new RegExp(r).test(document.getElementById('form-msg').textContent), says.source);
  await has(p); assert.ok(new URL(await p.getAttribute('#form-msg a', 'href')).searchParams.get('body').includes('Cell: ' + ME.phone));
  await p.close(); const q = await w.open('/'); await has(q);
  w.api.signup = good; await q.click(GO); await q.waitForURL(CHECKOUT); clean(w);
});

test('offline: says it is the phone', async () => {
  const w = await site.phone({ signup: () => null }), p = await w.open('/'); await fill(p); await w.ctx.setOffline(true); await p.click(GO);
  await p.waitForFunction(() => /offline/.test(document.getElementById('form-msg').textContent)); await has(p); assert.equal(await p.isEnabled(GO), true);
});

for (const [k, v, says] of [
  ['phone', '555-0100', /too short/], ['phone', '319-555-0100 x12', /too long/], ['phone', '', /10-digit/],
  ['phone', '(119) 555-0100', /isn't a US phone number/], ['phone', '319-055-0100', /isn't a US phone number/], ['email', 'pat@example..com', /not complete/],
  ['email', 'pat@shop', /not complete/], ['email', 'pat', /not complete/], ['email', 'pat@gmail', /Did you mean pat@gmail\.com/], ['company', ' ', /shop's name/],
]) test(`${k} "${v}": the message is at the box, nothing is sent, fixing it works`, async () => {
  const w = await site.phone({ signup: good }), p = await w.open('/'); await fill(p, { [k]: v }); await p.click(GO);
  const box = p.locator(`#lead-form label:has([name=${k}])`);
  assert.match(await box.locator('.ferr').textContent(), says); assert.equal(await p.getAttribute(`[name=${k}]`, 'aria-invalid'), 'true');
  assert.equal(await p.locator('.ferr').count(), 1); assert.equal(w.signups().length, 0);
  await p.waitForFunction((n) => { const b = document.querySelector(`#lead-form [name=${n}]`).parentNode.getBoundingClientRect(); return b.top > 60 && b.bottom < innerHeight; }, k, { timeout: 5000 });
  await p.fill(`[name=${k}]`, ME[k]); assert.equal(await p.locator('.ferr').count(), 0); await p.click(GO); await p.waitForURL(CHECKOUT); clean(w);
});

test('phone formats people use all go through', async () => {
  for (const phone of ['3195550100', '+1 319 555 0100', '1-319-555-0100', '319.555.0100']) {
    const w = await site.phone({ signup: good }), p = await w.open('/'); await fill(p, { phone }); await p.click(GO); await p.waitForURL(CHECKOUT);
  }
});

test('likely email slip: one tap fixes it, or a second tap goes on with theirs', async () => {
  let w = await site.phone({ signup: good }), p = await w.open('/'); await fill(p, { email: 'pat@gmial.com' }); await p.click(GO);
  await p.click('.ferr button'); assert.equal(await p.inputValue('[name=email]'), 'pat@gmail.com'); await p.click(GO); await p.waitForURL(CHECKOUT);
  assert.equal(w.signups()[0].body.email, 'pat@gmail.com');
  w = await site.phone({ signup: good }); p = await w.open('/'); await fill(p, { email: 'pat@shop.con' }); await p.click(GO); assert.equal(w.signups().length, 0);
  await p.click(GO); await p.waitForURL(CHECKOUT); assert.equal(w.signups()[0].body.email, 'pat@shop.con');
});

test('real addresses are not questioned', async () => {
  const w = await site.phone(), p = await w.open('/');
  assert.deepEqual(await p.evaluate(() => ['a@gmail.com', 'a@yahoo.com', 'a@yahoo.co.uk', 'a@gmx.com', 'a@ymail.com', 'a@mail.com', 'a@comcast.net', 'a@me.com', 'a@smithhvac.co', 'Al@Smith-Air.com', 'a@hotmail.co.uk', 'a@outlook.com', 'a@icloud.com', 'a@live.com', 'a@gmail.example.com'].filter(betterEmail)), []);
});

test('one-tap autofill counts, and cannot fill the hidden spam trap', async () => {
  const w = await site.phone({ signup: good }), p = await w.open('/');
  await p.evaluate((me) => { for (const [k, v] of Object.entries(me)) { const e = document.querySelector(`#lead-form [name=${k}]`); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); } }, ME);
  assert.equal(await p.getAttribute('#lead-form [name=website]', 'readonly'), '');
  await p.reload(); await has(p);
  await p.click(GO); await p.waitForURL(CHECKOUT);
});

test('kept details sent right after a reload are not mistaken for a bot (backend drops anything under 3 seconds)', async () => {
  const w = await site.phone({ signup: good }), p = await w.open('/'); await fill(p);
  await p.evaluate(() => { const d = JSON.parse(localStorage.alhq_form); d.first -= 60000; localStorage.alhq_form = JSON.stringify(d); });
  await p.reload(); await p.click(GO); await p.waitForURL(CHECKOUT); assert.ok(w.signups()[0].body.t > 3000);
});

test('after payment the kept details are gone', async () => {
  const w = await site.phone({ signup: good }), p = await w.open('/'); await fill(p); await p.click(GO); await p.waitForURL(CHECKOUT);
  await p.goto(site.base + '/welcome/?s=x'); assert.deepEqual(await p.evaluate(() => [localStorage.alhq_form, sessionStorage.alhq_pay]), [undefined, undefined]);
});

test('browser storage blocked: the form still works', async () => {
  const w = await site.phone({ signup: good });
  await w.ctx.addInitScript(() => { for (const s of ['localStorage', 'sessionStorage']) Object.defineProperty(window, s, { get() { throw new Error('blocked'); } }); });
  const p = await w.open('/'); await fill(p); await p.click(GO); await p.waitForURL(CHECKOUT); clean(w);
});
