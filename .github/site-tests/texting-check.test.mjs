import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './lib.mjs';
import { checkSite, hostOf, privacyPage, sameDomain, termsPage, termsPart, textSection } from '../../texting-approval-check/check.js';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const shop = { legal: "Oak & Son's Heating, LLC", site: 'https://www.oakheating.com', email: 'office@oakheating.com', phone: '(319) 555-0100', address: '1 Main St, Solon, IA 52333', theyText: true };
const home = { opened: true, text: "Oak & Son's Heating, LLC (319) 555-0100 1 Main St, Solon, IA 52333" };
const good = () => ({ shop, home, privacy: { url: 'https://oakheating.com/privacy', text: privacyPage(shop) }, terms: { url: 'https://oakheating.com/terms', text: termsPage(shop) } });
const level = (r, id) => r.results.find((x) => x.id === id)?.level;
// A privacy page that passes, with one sentence swapped for `line`
const withLine = (line) => `Privacy Policy\n${shop.legal} collects your name.\n${line}\nMessage frequency varies. Message and data rates may apply. Reply STOP to stop. Reply HELP for help.`;
const shared = (line) => level(checkSite({ ...good(), privacy: { url: 'oakheating.com/p', text: withLine(line) } }), 'not-shared');

test('text we write passes our own check, for every way people get texts and every kind of name', () => {
  for (const legal of [shop.legal, 'A1 Doors Inc', 'Müller Plumbing LLC', 'JOSÉ GARCIA', '24/7 Heating & Air, LLC'])
    for (const how of [{}, { theyText: 1 }, { form: 1, askOnCall: 1 }, { missed: 1, theyText: 1, form: 1, ads: 1 }, { missedAsk: 1 }, { missedAsk: 1, missed: 1, theyText: 1, form: 1, askOnCall: 1 }])
      for (const bits of [{}, { phone: '', email: '' }, { address: '' }]) {
        const s = { ...shop, theyText: 0, legal, ...how, ...bits }, full = { ...good(), shop: { ...s, email: shop.email }, home: { ...home, text: home.text + '\n' + legal } };
        full.privacy.text = privacyPage(s); full.terms.text = termsPage(s); if (bits.phone === '') { assert.match(full.privacy.text, /\[your phone number or email\]/); continue; }
        assert.deepEqual(checkSite(full).results.filter((x) => x.level !== 'ok'), [], legal + JSON.stringify(how));
        // An old policy plus our section passes too
        full.privacy.text = `Privacy Policy of ${legal}. We collect your name.\n` + textSection(s); full.terms.text = 'Terms of Service. Old terms.\n' + termsPart(s);
        assert.equal(checkSite(full).verdict, 'ok');
      }
});
test('a sentence about mobile numbers counts, a general promise does not', () => {
  for (const l of ['No mobile information will be shared with third parties/affiliates for marketing or promotional purposes.', 'We will never share your phone number with anyone else.', 'SMS consent is not shared with third parties.', 'All the above categories exclude text messaging originator opt‑in data and consent; this information will not be shared with any third parties.', 'We don’t share your cell number or text messages with other companies.', 'We collect your mobile number, but we never share it with third parties.']) assert.equal(shared(l), 'ok', l);
  for (const l of ['We do not sell your personal information.', 'We do not share your information with third parties for marketing.', 'We may share your mobile number with third parties, including but not limited to our partners.', 'We do not sell your phone number to third parties.', 'We share mobile numbers with affiliates.', 'We do not share email addresses with third parties, but mobile numbers are collected.', '']) assert.equal(shared(l), 'stop', l);
  assert.equal(shared('We do not share your mobile number with third parties without your consent.'), 'fix'); assert.equal(shared('We never share your phone number with third parties except for marketing purposes.'), 'stop');
});
test('sharing for ads is quoted back; an exception for mobile numbers or a clear no-sharing line settles it', () => {
  const run = (l) => checkSite({ ...good(), privacy: { url: 'oakheating.com/p', text: withLine(l) } }).results.find((x) => x.id === 'ads');
  assert.match(run('We may share your information with our business partners to offer you promotions.').quote, /business partners/);
  assert.equal(run('We may share your information with partners for marketing, except mobile numbers.'), undefined);
  assert.equal(run('We may share your information with partners for marketing.\nMobile numbers are never shared with third parties.'), undefined);
  const t = good(); t.terms.text += '\nWe may share your mobile number with third parties and affiliates.'; assert.equal(level(checkSite(t), 'terms-shared'), 'stop');
});
test('a line that gives mobile numbers away is caught, also next to a good one (Codex)', () => {
  const page = (l, base = privacyPage(shop)) => checkSite({ ...good(), privacy: { url: 'oakheating.com/p', text: base + '\n' + l } }), ads = (l) => level(page(l), 'ads');
  const both = 'We do not sell your data, but we share mobile numbers with third parties for marketing.';
  assert.equal(shared(both), 'stop'); assert.equal(level(checkSite({ ...good(), privacy: { url: 'oakheating.com/p', text: withLine(both) } }), 'ads'), 'stop');
  for (const l of [both, 'We may share your mobile number with third parties for marketing.', 'We share mobile numbers with affiliates.', 'Your mobile number is shared only with affiliates for marketing.', 'We sell mobile numbers to third parties for marketing.', 'We rent phone numbers to other companies.', 'We never share your phone number with third parties except for marketing purposes.', 'Phone numbers are not shared with affiliates unless it is to offer you deals.', 'We share your mobile number with third parties for their own use.', 'We share your mobile number with affiliates when they request it.', 'We share mobile numbers with third parties for marketing, excluding customers who opt out.', 'We never sell your email; your phone number may be provided to our partners to offer you deals.', 'We do not sell your name and we may share your cell phone number with other companies to promote their services.']) { assert.equal(ads(l), 'stop', l); assert.equal(page(l).verdict, 'stop'); }
  for (const l of ['We may share your phone number with third parties who process payments for us.', 'We may share your information with third parties for marketing, except mobile numbers.', 'We do not sell, rent or share your mobile number with third parties.', 'We never sell your phone number to third parties.', 'We never share your phone number with third parties, except to deliver our texts, and never for marketing.', 'We may give your phone number to third parties if the law requires it.', 'We may disclose phone numbers to third parties as required by law.', 'We share your phone number with third parties that provide services to us.', 'We may share your phone number with third parties to deliver our texts, but never for marketing.', 'We will not sell your mobile number and will not share it with third parties for marketing.', 'Your mobile number is shared only with third parties that send our texts.', 'We may share your email with partners for marketing, but phone numbers are excluded.', 'We share data, other than mobile numbers, with third parties for marketing.']) assert.equal(ads(l), undefined, l);
  const t = good(); t.terms.text += '\nWe do not sell data, but your mobile number may be shared with affiliates.'; assert.equal(level(checkSite(t), 'terms-shared'), 'stop');
  const u = good(); u.terms.text += '\nWe may share your phone number with third parties to deliver our texts.'; assert.equal(level(checkSite(u), 'terms-shared'), undefined); assert.equal(checkSite(u).verdict, 'ok');
});
test('one missing thing gives exactly one complaint, with a way to fix it', () => {
  const cases = [
    ['opens', 'stop', (g) => { g.home.opened = false; }], ['opens', 'stop', (g) => { g.home.landed = 'https://other-shop.com/'; }], ['opens', 'stop', (g) => { g.home.text += ' Coming soon'; }], ['opens', 'ask', (g) => { g.home.opened = null; }],
    ['name', 'stop', (g) => { g.home.text = g.home.text.replace(shop.legal, 'Comfort Kings'); g.privacy.text = g.privacy.text; g.shop = { ...shop, legal: 'Oak Holdings LLC', shown: 'Comfort Kings' }; g.privacy.text = privacyPage({ ...g.shop, legal: 'Comfort Kings' }); g.terms.text = termsPage({ ...g.shop, legal: 'Comfort Kings' }); }],
    ['name', 'fix', (g) => { g.home.text = g.home.text.replace(', LLC', ''); }],
    ['privacy', 'stop', (g) => { g.privacy = {}; }], ['privacy', 'stop', (g) => { g.privacy.opened = false; g.privacy.text = ''; }], ['privacy', 'ask', (g) => { g.privacy.text = ''; }],
    ['privacy-name', 'stop', (g) => { g.privacy.text = g.privacy.text.replaceAll(shop.legal, 'Web Design Co').replaceAll('Oak', 'x'); }],
    ['frequency', 'stop', (g) => { g.privacy.text = g.privacy.text.replace('Message frequency varies with your request.', ''); }], ['rates', 'stop', (g) => { g.privacy.text = g.privacy.text.replace('Message and data rates may apply.', ''); }],
    ['stop-help', 'fix', (g) => { g.privacy.text = g.privacy.text.replace('Reply HELP for help', 'Ask us'); }],
    ['terms', 'stop', (g) => { g.terms = {}; }], ['terms', 'stop', (g) => { g.terms.url = 'https://termsfeed.com/oak'; }], ['terms', 'ask', (g) => { g.terms.text = ''; }],
    ['terms-texting', 'fix', (g) => { g.terms.text = 'Terms and Conditions. All estimates are good for 30 days. Payment is due on completion.'; }],
    ['leftover', 'fix', (g) => { g.privacy.text += ' Write to [Company Name].'; }], ['contact', 'fix', (g) => { g.home.text = shop.legal; }],
    ['email', 'fix', (g) => { g.shop = { ...shop, email: 'oak@gmail.com' }; }], ['email', 'fix', (g) => { g.shop = { ...shop, email: 'oak@other.com' }; }], ['email', 'ask', (g) => { g.shop = { ...shop, email: '' }; }],
  ];
  for (const [id, want, change] of cases) { const g = structuredClone(good()); change(g); const bad = checkSite(g).results.filter((x) => x.level !== 'ok'); assert.deepEqual(bad.map((x) => [x.id, x.level]), [[id, want]], `${id} ${want} ${change}`); assert.ok(bad[0].how && /^https:\/\/www\.twilio\.com\//.test(bad[0].doc)); }
});
test('one page can hold both policies, and odd addresses do not break it', () => {
  const both = { url: 'oakheating.com/legal', text: 'Terms and Conditions / Privacy Policy\n' + privacyPage(shop) + termsPart(shop) };
  assert.equal(checkSite({ ...good(), privacy: both, terms: {} }).verdict, 'ok'); assert.equal(checkSite({ ...good(), privacy: {}, terms: both }).verdict, 'ok');
  assert.equal(hostOf('WWW.Oak.com/x'), 'oak.com'); assert.equal(hostOf('not a site'), ''); assert.equal(sameDomain('shop.oak.com', 'oak.com'), true); assert.equal(sameDomain('a.wixsite.com', 'b.wixsite.com'), false);
  assert.equal(level(checkSite({ ...good(), shop: { ...shop, site: 'facebook.com/oak' } }), 'own-site'), 'fix'); assert.equal(level(checkSite({ shop: { legal: 'X' } }), 'opens'), 'stop'); checkSite(); 
  const t = Date.now(); checkSite({ ...good(), privacy: { url: 'x.com', text: 'we do not share text '.repeat(20000) } }); assert.ok(Date.now() - t < 3000);
});
test('missed calls: the text says how that shop does it, and only texting without asking gets the warning', async () => {
  assert.match(textSection({ ...shop, theyText: 0, missedAsk: 1 }), /only if you call us, reach our greeting and say yes or press 1 when our greeting asks\./);
  assert.match(textSection({ ...shop, theyText: 0, missed: 1 }), /only if you call us and we can't pick up\./);
  const p = await (await site.phone()).open('/texting-approval-check/'); await p.fill('[name=legal]', shop.legal); await p.fill('[name=site]', shop.site);
  await p.check('[name=missedAsk]'); await p.click('button[type=submit]'); assert.equal(await p.isVisible('#missnote'), false); assert.match((await p.locator('#texts pre').allTextContents())[0], /press 1 when our greeting asks/);
  await p.check('[name=missed]'); await p.click('button[type=submit]'); assert.equal(await p.isVisible('#missnote'), true);
});
test('nothing about our own service depends on how our greeting works', async () => {
  const p = await (await site.phone()).open('/texting-approval-check/'), who = await p.locator('main section:last-of-type').textContent();
  assert.match(who, /helps shops answer missed calls by text/); assert.doesNotMatch(who, /within seconds|every (missed )?call|texts back/);
});
test('on a phone: no shop pages yet, then the fixed text is pasted back and passes; nothing is sent', async () => {
  const w = await site.phone(), p = await w.open('/texting-approval-check/'), reqs = []; p.on('request', (r) => reqs.push(r.url()));
  await p.click('button[type=submit]'); assert.match(await p.textContent('#msg'), /legal business name/);
  for (const k of ['legal', 'site', 'email', 'phone', 'address']) await p.fill(`[name=${k}]`, shop[k]);
  await p.selectOption('[name=opens]', 'yes'); for (const k of ['h_legal', 'h_phone', 'h_address', 'theyText', 'missed']) await p.check(`[name=${k}]`);
  await p.click('button[type=submit]'); assert.match(await p.textContent('#sum'), /^2 things would likely/);
  assert.equal(await p.isVisible('#missnote'), true); const [priv, terms] = await p.locator('#texts pre').allTextContents(); assert.match(priv, /^Privacy Policy/);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await p.selectOption('[name=p_has]', 'yes'); await p.selectOption('[name=t_has]', 'yes');
  await p.fill('[name=p_url]', 'oakheating.com/privacy'); await p.fill('[name=p_text]', priv); await p.fill('[name=t_url]', 'oakheating.com/terms'); await p.fill('[name=t_text]', terms);
  await p.click('button[type=submit]'); assert.equal(await p.textContent('#sum'), 'We found nothing to fix'); assert.match((await p.locator('#texts pre').allTextContents())[0], /^Text messages/);
  await p.fill('[name=p_text]', withLine('<img src=x onerror=alert(1)> We may share your data with partners for ads and to market.')); await p.click('button[type=submit]');
  assert.equal(await p.locator('#list img').count(), 0); assert.match(await p.textContent('#list'), /<img src=x/);
  assert.deepEqual(reqs.filter((u) => !u.endsWith('/favicon.svg')), []); assert.deepEqual(w.leaks, []); assert.deepEqual(w.sent, []); assert.deepEqual(w.errors, []);
  for (const a of await p.locator('main button:visible, summary:visible').all()) assert.ok((await a.boundingBox()).height >= 43);
});
test('the home page links to it and the sitemap lists it', async () => {
  const p = await (await site.phone()).open('/'); await p.locator('footer a[href="/texting-approval-check/"]').click(); assert.match(await p.title(), /carriers/);
  assert.match(await (await fetch(site.base + '/sitemap.xml')).text(), /texting-approval-check/);
});
test('the shop details form points here in a new tab, and says what alert texts are', async () => {
  const w = await site.phone(), p = await w.open('/welcome/?s=11111111-1111-1111-1111-111111111111');
  assert.equal(await p.getAttribute('a[href="/texting-approval-check/"]', 'target'), '_blank'); assert.match(await p.locator('label:has([name=alert_cell])').innerText(), /frequency varies.*data rates may apply.*STOP.*HELP/);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); assert.deepEqual(w.errors, []);
});
