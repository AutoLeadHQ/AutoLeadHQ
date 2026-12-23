// Serves the site on this machine with a fake backend and a fake Stripe page. No request leaves the machine:
// the backend address is swapped before a page is served, and every other address is blocked and listed in `leaks`.
import http from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const ROOT = resolve(process.env.SITE || join(import.meta.dirname, '../..'));
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', woff2: 'font/woff2', png: 'image/png', ico: 'image/x-icon', jpg: 'image/jpeg', mp4: 'video/mp4' };
const BACKEND = /https:\/\/[a-z]+\.supabase\.co/g;

export async function start() {
  const late = [], gone = new Set(); // gone: files that answer 404, as if taken down
  const server = http.createServer((q, a) => {
    // Tracking sent while a page closes skips the browser's request hooks and lands here.
    if (q.method === 'POST' && q.url.startsWith('/__api')) { let t = ''; q.on('data', (d) => { t += d; }).on('end', () => { try { late.push(JSON.parse(t)); } catch {} a.writeHead(204); a.end(); }); return; }
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = join(ROOT, p);
    if (gone.has(p) || !f.startsWith(ROOT) || !existsSync(f) || statSync(f).isDirectory()) { a.writeHead(404, { 'content-type': 'text/html' }); return a.end('Not found'); }
    a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'text/plain' });
    const body = readFileSync(f);
    a.end(/\.(html|js)$/.test(f) ? body.toString().replace(BACKEND, `http://127.0.0.1:${server.address().port}/__api`) : body);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'] });
  const base = `http://127.0.0.1:${server.address().port}`;
  // api(route, body) answers { status, body, delay }, or null for "no connection"
  async function phone(api = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const w = { ctx, sent: [], leaks: [], errors: [], stripe: 0, api };
    await ctx.route((u) => u.hostname !== '127.0.0.1' || u.pathname.startsWith('/__api'), async (r) => {
      const u = new URL(r.request().url());
      if (u.hostname === 'checkout.stripe.test') { w.stripe++; return r.fulfill({ contentType: 'text/html', body: '<h1>Stripe</h1>' }); }
      if (!u.pathname.startsWith('/__api')) { w.leaks.push(u.href); return r.abort(); }
      const route = u.searchParams.get('route'), f = w.api[route];
      if (!f) return r.fulfill({ status: 200, contentType: 'application/json', body: '{}', headers: { 'access-control-allow-origin': '*' } });
      const body = JSON.parse(r.request().postData() || 'null'); if (r.request().method() === 'POST') w.sent.push({ route, body });
      const x = await f(body); if (!x) return r.abort();
      if (x.delay) await new Promise((ok) => setTimeout(ok, x.delay));
      return r.fulfill({ status: x.status || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x.body) }).catch(() => {});
    });
    w.open = async (path) => { const p = await ctx.newPage(); p.on('pageerror', (e) => w.errors.push(e.message)); await p.goto(base + path); return p; };
    w.signups = () => w.sent.filter((x) => x.route === 'signup');
    return w;
  }
  return { base, phone, late, gone, stop: async () => { await browser.close(); server.close(); } };
}
