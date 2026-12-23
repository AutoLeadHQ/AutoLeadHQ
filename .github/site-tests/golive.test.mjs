import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { start } from './lib.mjs';
const ID = '2ccf841f-fc69-4439-b8c7-a9d1f73bb67a', ROOT = new URL('../../', import.meta.url);
let site; before(async () => { site = await start(); }); after(() => site.stop());

test('no page still says you pay on the day you sign up', () => {
  for (const d of ['', ...readdirSync(ROOT, { withFileTypes: true }).filter((x) => x.isDirectory() && !x.name.startsWith('.') && x.name !== 'pilot').map((x) => x.name + '/')]) {
    let t; try { t = readFileSync(new URL(d + 'index.html', ROOT), 'utf8'); } catch { continue; }
    assert.doesNotMatch(t, /\$\d{3} today|pay securely|Payment received|starts the day you sign up|You pay before|in your first 30 days, we refund the month\.(?! Your first 30 days start)|before you pay\./i, d || 'home');
  }
});
test('welcome: $0 straight from Stripe, nothing about it from an email link, and a new card gets its own line', async () => {
  const w = await site.phone(), p = await w.open(`/welcome/?s=${ID}&golive=1`), who = () => p.textContent('#who');
  assert.match(await who(), /paid \$0 today/); await p.goto(`${site.base}/welcome/?s=${ID}`); assert.doesNotMatch(await who(), /\$0|Payment/);
  await p.goto(`${site.base}/welcome/?s=${ID}&golive=1&card=1`); assert.match(await who(), /new card is saved/); assert.doesNotMatch(await who(), /\$0/);
});
test('card page: a whole link goes to our own function, a broken one says so', async () => {
  const w = await site.phone(), p = await w.open('/card/'); assert.match(await p.textContent('#m'), /not complete/); await p.goto(`${site.base}/card/?s=<script>`); assert.match(await p.textContent('#m'), /not complete/);
  assert.match(readFileSync(new URL('card/index.html', ROOT), 'utf8'), /functions\/v1\/alhq-onboard\?route=card&s='/);
});
test('the form tells the backend what it promised', () => assert.match(readFileSync(new URL('index.html', ROOT), 'utf8'), /body\.terms = 'golive'/));
test('no page promises a text to a caller who was not asked first', () => {
  for (const d of ['', ...readdirSync(ROOT, { withFileTypes: true }).filter((x) => x.isDirectory() && !x.name.startsWith('.') && x.name !== 'pilot').map((x) => x.name + '/')]) {
    let t; try { t = readFileSync(new URL(d + 'index.html', ROOT), 'utf8'); } catch { continue; }
    assert.equal(/texts the caller back from your shop|texts a missed caller within seconds|what your missed callers would get|the caller gets one text in your shop's name within seconds|texts (them|that caller|(your )?missed callers)( back)? within seconds|you pay from the day you sign up|the day (you sign|it signs) up\.? (That pays|It can)|pay the first \$\d+ the day you sign up/i.exec(t)?.[0], undefined, d || 'home');
  }
});
