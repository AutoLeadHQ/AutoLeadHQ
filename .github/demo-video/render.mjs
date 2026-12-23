// node render.mjs <out dir> [filter]   Steps the page frame by frame in Chromium and pipes the pictures to ffmpeg. Nothing is loaded from the internet.
import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const { chromium } = createRequire(join(import.meta.dirname, '../site-tests/'))('playwright');
const out = process.argv[2], only = process.argv[3] || '', FPS = 30, SIZE = { 916: [1080, 1920], 11: [1080, 1080], 169: [1920, 1080] }, NAME = { 916: '9x16', 11: '1x1', 169: '16x9' }, SCALE = { 916: '720:1280', 11: '1080:1080', 169: '1920:1080' };
mkdirSync(out, { recursive: true }); const jobs = [];
for (const cut of ['full', 'short']) for (const v of ['now', 'ask']) for (const f of ['916', '11', '169']) { const id = `${cut}-${v}-${NAME[f]}`; if (id.includes(only)) jobs.push({ id, cut, v, f }); }
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--allow-file-access-from-files'] });
async function one({ id, cut, v, f }) {
  const [w, h] = SIZE[f], p = await b.newPage({ viewport: { width: w, height: h } }); await p.goto(pathToFileURL(join(import.meta.dirname, 'index.html')) + `?f=${f}&v=${v}&cut=${cut}`); await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => Promise.all(['600 20px B', '700 20px B', '800 20px C'].map((x) => document.fonts.load(x))));
  const total = await p.evaluate(() => TOTAL), n = Math.round(total * FPS);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-vf', `scale=${SCALE[f]}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', '23', '-profile:v', 'high', '-level', '4.1', '-g', '90', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-an', '-movflags', '+faststart', '-map_metadata', '-1', `${out}/${id}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  let last = null, pic, shots = 0;
  for (let i = 0; i < n; i++) { const sig = await p.evaluate((t) => seek(t), (i + .01) / FPS); if (sig !== last) { pic = await p.screenshot({ type: 'jpeg', quality: 97 }); last = sig; shots++; } if (!ff.stdin.write(pic)) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end(); const code = await new Promise((r) => ff.on('close', r)); await p.close(); if (code) throw new Error('ffmpeg ' + id); console.log(id, total.toFixed(1) + 's', n + ' frames', shots + ' drawn');
}
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); })); await b.close();
