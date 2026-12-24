// The roofing and water damage pages: every number has a source, nothing is promised that the home page doesn't promise.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { start } from './lib.mjs';

let site; before(async () => { site = await start(); }); after(() => site.stop());
const read = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const text = (h) => h.replace(/<(script|style)\b.*?<\/\1>/gs, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const FACTS = {   // number on the page -> the source link that must stand in the same paragraph
  'roofing-companies': { 'three written estimates': 'ag.ks.gov', 'established local contractors': 'illinoisattorneygeneral.gov', '27%': 'invoca.com', '3%': 'invoca.com' },
  'water-damage-restoration': { '24 to 48 hours to prevent': 'epa.gov', '32%': 'cleanfax.com', '95%': 'survey', '68%': 'survey', 'one in 70': 'iii.org', '3%': 'invoca.com' },
  'chimney-sweeps': { 'Level 2 inspection is needed when a property is sold': 'csia.org/inspections', 'at least once a year': 'csia.org/faq', 'peak in January': 'usfa.fema.gov', '3%': 'invoca.com' },
  'lawn-irrigation': { '25,000 gallons': 'epa.gov', 'burst pipes and fittings': 'extension.colostate.edu', 'tested every year': 'cityofsalem.net', '3%': 'invoca.com' },
};
for (const [slug, facts] of Object.entries(FACTS)) {
  const html = read(slug + '/index.html');
  test(`${slug}: facts stand next to their source, and no other percentages`, () => {
    const why = html.match(/<section id="why">.*?<\/section>/s)[0], ps = why.split('</p>');
    for (const [f, src] of Object.entries(facts)) assert.ok(ps.some((p) => p.includes(f) && p.includes(src)), f);
    const pct = [...text(html).matchAll(/\d+%/g)].map((m) => m[0]); for (const x of pct) assert.ok(x in facts, x);
    const list = html.match(/<section id="sources">.*?<\/section>/s)[0]; for (const u of why.matchAll(/href="(https:[^"]+)"/g)) assert.ok(list.includes(u[1]), u[1]);
    assert.deepEqual([...new Set(text(html).match(/\$1\d\d\b(?!,)/g))], ['$149']);
    assert.doesNotMatch(text(html), /guarantee|our customers|shops use|#1|best in/i);
  });
  test(`${slug}: search data matches the page, address is right, linked from the home page and sitemap`, () => {
    const ld = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1]), t = text(html);
    assert.ok(ld.mainEntity.length >= 5); for (const q of ld.mainEntity) { assert.ok(t.includes(q.name), q.name); assert.ok(t.includes(q.acceptedAnswer.text), q.name); }
    assert.match(html, new RegExp(`canonical" href="https://autoleadhq\\.com/${slug}/"`)); assert.match(html, new RegExp(`og:url" content="https://autoleadhq\\.com/${slug}/"`));
    assert.ok(read('sitemap.xml').includes(`/${slug}/</loc>`)); assert.ok(read('index.html').includes(`href="/${slug}/"`)); assert.ok(html.match(/<title>(.*?)<\/title>/)[1].length <= 65);
    assert.match(t, /up to 2-3 weeks/); assert.match(t, /If it doesn't text back a single missed caller in your first 30 days, we refund the month/);
  });
  test(`${slug}: works on a phone`, async () => {
    const w = await site.phone(), p = await w.open(`/${slug}/`);
    for (const width of [320, 390, 1280]) { await p.setViewportSize({ width, height: 800 }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width)); }
    await p.setViewportSize({ width: 390, height: 664 }); assert.ok((await p.locator('.cta').first().boundingBox()).y < 664, 'button on the first screen');
    await p.fill('#m', '10'); assert.equal(await p.textContent('#r'), '$3,467');
    for (const a of await p.locator('.cta, .copy button, footer a').all()) assert.ok((await a.boundingBox()).height >= 44);
    for (const h of await p.$$eval('a[href^="/"]', (l) => l.map((a) => a.getAttribute('href').split('#')[0]))) assert.ok(h === '/' || read(h.slice(1) + 'index.html'), h);
    assert.deepEqual(w.errors, []); assert.deepEqual(w.leaks, []);
  });
}
// Every page with a missed-call calculator, found by its boxes, so a new trade page is covered too.
const CALC = readdirSync(new URL('../../', import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name).filter((d) => { try { return /id="calc"/.test(read(d + '/index.html')) && /id="m" type="number"/.test(read(d + '/index.html')); } catch { return false; } });
test('missed-call calculators: an empty box is empty, not 0; a typed 0 is 0', async () => {
  assert.ok(CALC.length >= 9, CALC.join());
  for (const slug of CALC) {
    const w = await site.phone(), p = await w.open(`/${slug}/`), first = await p.textContent('#r'); assert.ok(await p.isVisible('#r'), slug);
    for (const box of ['m', 't', 'n', 'b']) {
      const was = await p.inputValue('#' + box);
      await p.fill('#' + box, ''); assert.equal(await p.isVisible('#r'), false, `${slug} ${box}`); assert.match(await p.textContent('#v'), /^Fill in all four boxes/);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await p.fill('#' + box, '0'); assert.equal(await p.textContent('#r'), '$0'); assert.ok(await p.isVisible('#r')); assert.doesNotMatch(await p.textContent('#v'), /Fill in/);
      await p.fill('#' + box, was); assert.equal(await p.textContent('#r'), first);
    }
    assert.deepEqual(w.errors, []); await w.ctx.close();
  }
});
test('missed-call calculators: a number outside the limits is asked about, never swapped for another one', async () => {
  for (const slug of CALC) {
    const w = await site.phone(), p = await w.open(`/${slug}/`), first = await p.textContent('#r');
    for (const [box, wrong, most] of [['m', '500', '200'], ['t', '250000', '100000'], ['n', '400', '100'], ['b', '1e9', '100'], ['m', '-3', '200']]) {
      const was = await p.inputValue('#' + box);
      await p.fill('#' + box, wrong); assert.equal(await p.isVisible('#r'), false, `${slug} ${box} ${wrong}`); assert.match(await p.textContent('#v'), /^Check your numbers/);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await p.fill('#' + box, most); assert.ok(await p.isVisible('#r'), `${slug} ${box} ${most}`);
      await p.fill('#' + box, was); assert.equal(await p.textContent('#r'), first);
    }
    assert.deepEqual(w.errors, []); await w.ctx.close();
  }
});
