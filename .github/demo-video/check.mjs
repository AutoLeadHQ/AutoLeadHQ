// node check.mjs <out dir>   One picture near the end of every scene, and a check that no words are cut off.
import { mkdirSync } from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const { chromium } = createRequire(join(import.meta.dirname, '../site-tests/'))('playwright'); const out = process.argv[2]; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--allow-file-access-from-files'] }); let bad = 0;
for (const [f, w, h] of [['916', 1080, 1920], ['11', 1080, 1080], ['169', 1920, 1080]]) for (const v of ['now', 'ask']) for (const cut of ['full', 'short']) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); await p.goto(pathToFileURL(join(import.meta.dirname, 'index.html')) + `?f=${f}&v=${v}&cut=${cut}`); await p.evaluate(() => Promise.all(['600 20px B', '700 20px B', '800 20px C'].map((x) => document.fonts.load(x))));
  for (const [k, a, d] of await p.evaluate(() => SCENES)) {
    await p.evaluate((t) => seek(t), a + d - .05);
    const r = await p.evaluate(({ w, h }) => { const o = [], R = (e) => e.getBoundingClientRect(); const sc = [...document.querySelectorAll('.sc')].find((e) => e.style.display !== 'none');
      for (const e of sc.querySelectorAll('.cap b,.cap i,.tag,.end>:not(.rule),.phone .n,.phone .l,.miss,.key,svg text')) { const g = document.createRange(); g.selectNodeContents(e); const x = g.getBoundingClientRect(); if (x.left < 8 || x.right > w - 8 || x.top < 4 || x.bottom > h - 4) o.push([e.className.baseVal ?? e.className, e.textContent.slice(0, 30), Math.round(x.left), Math.round(x.right), Math.round(x.top), Math.round(x.bottom)]); }
      for (const e of sc.querySelectorAll('.vis svg text')) if (R(e).top < R(sc.querySelector('.vis')).top + 4) o.push(['cut by the caption', e.textContent]);
      const cap = sc.querySelector('.cap'), vis = sc.querySelector('.vis'); if (cap && matchMedia('(max-width:1100px)').matches && R(cap).bottom > R(vis).top) o.push(['caption over picture', R(cap).bottom, R(vis).top]);
      for (const [e, box] of [[sc.querySelector('.url'), sc.querySelector('.url')], ...[...sc.querySelectorAll('[data-say] text')].map((e) => [e, sc.querySelector('[data-say] rect')])]) if (e) { const g = document.createRange(); g.selectNodeContents(e); const a = g.getBoundingClientRect(), c = R(box); if (a.left < c.left + 14 || a.right > c.right - 14) o.push(['words wider than their box', e.textContent]); }
      const its = [...sc.querySelectorAll('[data-it]')]; if (its.some((n) => +n.style.opacity > 0 && +n.style.opacity < 1)) o.push(['half-faded message']); if (its.length) { const l = R(its.at(-1)); if (l.bottom > h) o.push(['last message cut', l.bottom]); if (l.top < R(sc.querySelector('.hd')).bottom) o.push(['last message under header']); }
      return o; }, { w, h });
    if (r.length) { bad++; console.log(f, v, cut, k, JSON.stringify(r)); }
    await p.screenshot({ path: `${out}/${cut}-${v}-${f}-${k}.jpg`, type: 'jpeg', quality: 85 });
  }
  await p.close();
}
await b.close(); console.log(bad ? bad + ' scenes with a problem' : 'all words fit'); process.exit(bad ? 1 : 0);
