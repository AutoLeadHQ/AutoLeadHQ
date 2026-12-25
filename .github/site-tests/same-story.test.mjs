// Every page tells the same story as the terms: price, refund, waiting time, how to reach us. And every page can be found.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { start } from './lib.mjs';

const ROOT = new URL('../../', import.meta.url).pathname, read = (p) => readFileSync(ROOT + p, 'utf8');
// The free contractor tools moved here on Dec 25, 2026 with their own head, footer and privacy page. They name other companies' prices too, so only the tests at the end read them.
const TOOLS = readdirSync(ROOT + 'tools', { recursive: true }).filter((f) => f.endsWith('/index.html')).map((f) => `tools/${f.slice(0, -10)}`);
// The state license pages came the same day, the same way. They quote license fees and refund rules of the states, so the plan-price tests don't read them.
const LICENSES = readdirSync(ROOT + 'licenses', { recursive: true }).filter((f) => f.endsWith('index.html')).map((f) => `licenses/${f.slice(0, -10)}`);
const PAGES = ['', ...readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'licenses' && existsSync(`${ROOT}${d.name}/index.html`)).map((d) => d.name + '/'), 'estimate-maker/es/'];
const html = Object.fromEntries([...PAGES, ...TOOLS, ...LICENSES].map((p) => [p, read(p + 'index.html')]));
const plain = (h) => h.replace(/<script(?! type="application\/ld)[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#8209;|‑/g, '-').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const hidden = (p) => /name="robots" content="noindex/.test(html[p]);
let site; before(async () => { site = await start(); }); after(() => site.stop());

test('a price for our plans is one of the three in the terms', () => {
  const ours = [...plain(html['terms/']).matchAll(/(?:Starter|Growth|Scale) (\$\d+)/g)].map((m) => m[1]); assert.equal(ours.length, 3);
  for (const p of PAGES) for (const m of plain(html[p]).matchAll(/(?:Starter|Growth|Scale)(?: is|:| at)? (\$\d+)|(\$\d+)(?:\/mo\b| a month for (?:Starter|one (?:phone|business) line))/g)) assert.ok(ours.includes(m[1] || m[2]), `${p}: ${m[0]}`);
});
test('waiting times and refund use the numbers in the terms', () => {
  for (const p of PAGES) {
    const t = plain(html[p]);
    for (const m of t.matchAll(/up to [^.,;]{0,12}weeks/g)) assert.match(m[0], /^up to (2-)?3 weeks$/, p);
    assert.doesNotMatch(t, /within a minute|1 to 2 weeks|live (today|within a day|in a day|in 24 hours)|money.back guarantee/i, p);
    for (const m of t.matchAll(/(\d+)[ -]days?\b[^.]{0,60}refund|refund[^.]{0,60}?(\d+)[ -]days?\b/g)) assert.equal(m[1] || m[2], '30', `${p}: ${m[0]}`);
  }
});
test('no page promises a day for the number, our answer or the carriers: a person sets up the number, and the emails after paying say "a few days"', () => {
  for (const p of PAGES) {
    const t = plain(html[p]);
    assert.doesNotMatch(t, /(?:within|in|after)(?: about)? (?:1|one|two|2) business days?|usually (?:takes )?a few business days|sometimes up to 2-3 weeks/i, p || 'home');
    if (/number comes by email|It comes by email/.test(t)) assert.match(t, /plan on a few days, more around a holiday/, p || 'home');
  }
  assert.equal(plain(html['']).split("payment comes before your texts can start, and you'd be one of our first shops").length, 2);
});
test('no page offers phone support, and the ways to reach us match the terms', () => {
  // The live alhq-twilio passes an owner's text on to the team. The older copy in the outreach repo's main does not: don't judge by that one.
  assert.match(plain(html['terms/']), /replying to any of our texts/); assert.match(plain(html['']), /Reply to any of our texts or email/); assert.match(plain(html['about/']), /reply to any of our texts/);
  for (const p of PAGES) assert.doesNotMatch(plain(html[p]), /call us (at|on)|phone support (is|at)|give us a call/i, p || 'home');
});
test('the number arrives by email: a text from a number the carriers have not approved yet is dropped', () => {
  for (const p of PAGES) assert.doesNotMatch(plain(html[p]), /(number|it) arrives by (email and )?text/i, p || 'home');
});
test('the privacy page says what the demo keeps: its internet address code is not the one that changes every day', () => {
  assert.match(plain(html['privacy/']), /demo messages you enter, with a scrambled form of your internet address that stays the same/);
});
test('titles and descriptions are there, short enough and not used twice', () => {
  const seen = new Map();
  for (const p of PAGES.filter((x) => !hidden(x))) {
    const de = (s) => s.replace(/&amp;/g, '&'), t = de(html[p].match(/<title>(.*?)<\/title>/)[1]), d = de(html[p].match(/name="description" content="(.*?)"/)[1]);
    assert.ok(t.length <= 65, `${p} title ${t.length}`); assert.ok(d.length >= 80 && d.length <= 165, `${p} description ${d.length}`);
    for (const x of [t, d]) { assert.ok(!seen.has(x), `${p} and ${seen.get(x)}`); seen.set(x, p); }
    assert.ok(html[p].includes(`<link rel="canonical" href="https://autoleadhq.com/${p}"`), p); assert.equal(html[p].match(/<h1[\s>]/g).length, 1, p);
  }
});
test('the sitemap lists every public page and nothing else, and each one is linked from another page', () => {
  const map = [...read('sitemap.xml').matchAll(/<loc>https:\/\/autoleadhq\.com\/(.*?)<\/loc>/g)].map((m) => m[1]).sort();
  const own = [...PAGES, ...TOOLS.filter((p) => !['tools/contact/', 'tools/privacy/', 'tools/terms/'].includes(p)), ...LICENSES];
  assert.deepEqual(map, own.filter((p) => !hidden(p)).sort());
  for (const p of map) assert.ok(own.some((o) => o !== p && !hidden(o) && html[o].includes(`href="/${p}"`)), `nothing links to /${p}`);
});
test('every link inside the site goes to a page and a spot that exist', () => {
  for (const [p, h] of [...Object.entries(html), ['404', read('404.html')]]) for (const [, to] of h.replace(/<script(?! type)[\s\S]*?<\/script>/g, '').matchAll(/href="((?:\/|#)[^"]*)"/g)) {
    const u = new URL(to, 'https://x.y/' + (p === '404' ? '' : p)), f = u.pathname.slice(1);
    assert.ok(existsSync(ROOT + f + (u.pathname.endsWith('/') ? 'index.html' : '')), `${p}: ${to}`);
    if (u.hash && u.pathname.endsWith('/')) assert.ok(html[f].includes(`id="${u.hash.slice(1)}"`), `${p}: ${to}`);
  }
});
test('the question list for Google is word for word the one on the page', () => {
  const words = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
  let n = 0;
  for (const p of PAGES) for (const [, j] of html[p].matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) for (const q of JSON.parse(j).mainEntity || []) {
    const t = words(html[p].replace(/<script[\s\S]*?<\/script>/g, ' ')); n++;
    assert.ok(t.includes(words(q.name)) && t.includes(words(q.acceptedAnswer.text)), `${p}: ${q.name}`);
  }
  assert.ok(n > 40);
});
test('headings never skip a level, on any page', async () => {
  for (const p of PAGES.filter((x) => x !== 'get-started/')) {
    const w = await site.phone(), h = await (await w.open('/' + p)).$$eval('h1,h2,h3,h4', (x) => x.filter((e) => e.offsetParent).map((e) => +e.tagName[1]));
    assert.equal(h[0], 1, p); h.forEach((x, i) => assert.ok(!i || x - h[i - 1] <= 1, `${p} heading ${i}`)); await w.ctx.close();
  }
});
test('the free tools: our own price and the wait for the carriers are the ones in the terms, and each page has its own address and title', () => {
  const ours = [...plain(html['terms/']).matchAll(/(?:Starter|Growth|Scale) (\$\d+)/g)].map((m) => m[1]), seen = new Set(); let prices = 0;
  assert.ok(TOOLS.length > 30);
  for (const p of TOOLS) {
    const t = plain(html[p]);
    for (const m of t.matchAll(/AutoLeadHQ(?:'s)?(?:,? Starter)?(?: \(ours\)|\(ours\))?(?: text-back)?(?: is| are)? (\$\d+)|(\$\d+) a month at AutoLeadHQ/g)) { prices++; assert.ok(ours.includes(m[1] || m[2]), `${p}: ${m[0]}`); }
    assert.doesNotMatch(t, /usually (?:takes )?a few business days/i, p);
    if (hidden(p)) continue;
    const title = html[p].match(/<title>(.*?)<\/title>/)[1]; assert.ok(!seen.has(title), p); seen.add(title);
    assert.ok(html[p].includes(`<link rel="canonical" href="https://autoleadhq.com/${p}"`), p);
  }
  assert.ok(prices >= 5, `${prices} prices found`);
});
test('the license pages: own address, own title and description, and a way to the privacy page and to the official source', () => {
  const seen = new Set(); assert.ok(LICENSES.length >= 68);
  for (const p of LICENSES) {
    const title = html[p].match(/<title>(.*?)<\/title>/)[1], d = html[p].match(/name="description" content="(.*?)"/)[1];
    for (const x of [title, d]) { assert.ok(!seen.has(x), `${p}: ${x}`); seen.add(x); }
    assert.ok(html[p].includes(`<link rel="canonical" href="https://autoleadhq.com/${p}"`), p);
    assert.equal(html[p].match(/<h1[\s>]/g).length, 1, p); assert.ok(html[p].includes('href="/tools/privacy/"'), `${p} privacy`);
    if (/-license\/[a-z-]+\/$/.test(p)) assert.match(html[p], /href="https:\/\/[^"]+"[^>]*>[^<]*(?:official|board|\.gov)/i, `${p} source`);
  }
});
