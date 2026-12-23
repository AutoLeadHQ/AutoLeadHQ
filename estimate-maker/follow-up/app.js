// The quote follow-up list. Everything stays in this browser. It never sends anything: it opens the phone's own message app with the text filled in.
(function () {
  var $ = function (i) { return document.getElementById(i); }, KEY = 'alhq_quotes', MAKER = 'alhq_estimates', DAYS = [2, 7, 14], GAP = 2, MAX = 300, S;
  // The words the customer gets: first, second and last follow-up. {n} name, {s} shop, {d} day it was sent, {j} the job in brackets or nothing.
  var W = {
    en: { loc: 'en-US', hi: 'Hi', t: ['{n}, this is {s}. We sent you a quote on {d}{j}. Do you have any questions about it? Just reply here.', '{n}, this is {s} again about the quote we sent on {d}{j}. Is it something you still want to do? A yes or no is fine.', '{n}, this is {s}. This is our last message about the quote we sent on {d}{j}. If you went another way, no problem. If you still want it done, just reply.'] },
    es: { loc: 'es-US', hi: 'Hola', t: ['{n}, le escribe {s}. Le mandamos un estimado el {d}{j}. ¿Tiene alguna pregunta? Conteste este mensaje.', '{n}, le escribe {s} otra vez por el estimado del {d}{j}. ¿Todavía quiere hacerlo? Con un sí o un no basta.', '{n}, le escribe {s}. Este es nuestro último mensaje sobre el estimado del {d}{j}. Si escogió a otro, no hay problema. Si todavía quiere hacerlo, conteste este mensaje.'] }
  };
  function str(v, n) { return typeof v === 'string' ? v.slice(0, n || 80) : ''; }
  function isDay(v) { return typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function plus(day, n) { var p = day.split('-'); return iso(new Date(+p[0], p[1] - 1, +p[2] + n)); }
  function today() { return iso(new Date()); }
  function nice(day, loc) { var p = day.split('-'); return new Date(+p[0], p[1] - 1, +p[2]).toLocaleDateString(loc || 'en-US', { month: 'long', day: 'numeric' }); }
  function tel(s) { var d = String(s).replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? d : ''; }
  // whole cents. '' = none, NaN = not a number. "1.450" can mean two things: ask, never guess.
  function cents(s) { s = String(s).replace(/[\s$]/g, ''); if (!s) return ''; if (!/^(\d{1,3}(,\d{3})+|\d{1,8})(\.\d{1,2})?$/.test(s)) return NaN; return Math.round(+s.replace(/,/g, '') * 100); }
  function money(c) { return '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function row(o) { // only what we know, whatever was in storage
    if (!o || typeof o !== 'object' || !isDay(o.sent)) return null;
    return { id: str(o.id) || uid(), eid: str(o.eid), name: str(o.name), phone: str(o.phone, 24), job: str(o.job), amt: Number.isInteger(o.amt) && o.amt >= 0 ? o.amt : '', sent: o.sent, lang: o.lang === 'es' ? 'es' : 'en',
      n: [1, 2, 3].indexOf(o.n) < 0 ? 0 : o.n, last: isDay(o.last) ? o.last : '', ask: o.ask ? 1 : 0, st: o.st === 'won' || o.st === 'lost' ? o.st : 'open' };
  }
  function read(k) { try { var o = JSON.parse(localStorage.getItem(k)); return o && typeof o === 'object' ? o : {}; } catch (x) { return {}; } }
  function load() { var o = read(KEY); S = { shop: str(o.shop), rows: Array.isArray(o.rows) ? o.rows.map(row).filter(Boolean) : [], gone: Array.isArray(o.gone) ? o.gone.filter(function (x) { return typeof x === 'string'; }) : [] }; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (x) { $('err').textContent = 'This phone is not letting the page save. The list will be gone when you close it.'; return false; } }
  function dueOn(r) { if (r.n >= DAYS.length) return plus(r.last || r.sent, DAYS[1]); var a = plus(r.sent, DAYS[r.n]), b = r.last ? plus(r.last, GAP) : a; return a > b ? a : b; }
  function words(r) {
    var w = W[r.lang], who = r.name.trim().split(/\s+/)[0], v = { n: w.hi + (who ? ' ' + who : ''), s: S.shop.trim(), j: r.job.trim() ? ' (' + r.job.trim() + ')' : '', d: nice(r.sent, w.loc) };
    return w.t[Math.min(r.n, 2)].replace(/\{([nsjd])\}/g, function (m, k) { return v[k]; });
  }

  function el(t, x, c) { var e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e; }
  function btn(x, q, go) { var b = el('button', x, q ? 'q' : ''); b.type = 'button'; b.addEventListener('click', go); return b; }
  function title(r) { return [r.name.trim() || 'No name', r.job.trim(), r.amt === '' ? '' : money(r.amt)].filter(Boolean).join(' · '); }
  function set(r, x, say) { for (var k in x) r[k] = x[k]; save(); draw(); $('ok').textContent = say || ''; }
  function shopSet() { if (S.shop.trim()) return true; bad('shop', "Add your shop's name first. It goes in the text."); return false; }
  function card(r) {
    var li = el('li', '', 'card'), go = el('div', '', 'chips'), last = r.n >= DAYS.length; li.appendChild(el('b', title(r)));
    li.appendChild(el('p', 'Sent ' + nice(r.sent) + (r.n ? '. Followed up ' + r.n + (r.n > 1 ? ' times' : ' time') : ''), 'muted'));
    if (r.ask) {
      li.appendChild(el('p', 'Did you send the text?'));
      go.appendChild(btn('Yes, sent', 0, function () { set(r, { ask: 0, n: r.n + 1, last: today() }, 'Noted.'); })); go.appendChild(btn('Not yet', 1, function () { set(r, { ask: 0 }); }));
    } else if (last) li.appendChild(el('p', 'Three follow-ups and no answer. Time to close it.'));
    else {
      li.appendChild(el('p', words(r), 'pre'));
      if (tel(r.phone)) go.appendChild(btn('Text ' + (r.name.trim().split(/\s+/)[0] || 'them'), 0, function () { if (!shopSet()) return; var u = 'sms:+1' + tel(r.phone) + '?&body=' + encodeURIComponent(words(r)); set(r, { ask: 1 }); location.href = u; }));
      go.appendChild(btn('Copy the text', 1, function () { if (!shopSet()) return; var no = function () { $('err').textContent = 'Your phone did not copy it. Press and hold the text to copy it.'; };
        if (!navigator.clipboard) return no(); navigator.clipboard.writeText(words(r)).then(function () { set(r, { ask: 1 }, 'Copied.'); }, no); }));
    }
    go.appendChild(btn('Won', 1, function () { set(r, { st: 'won', ask: 0 }, 'Marked won.'); })); go.appendChild(btn('Lost', 1, function () { set(r, { st: 'lost', ask: 0 }, 'Marked lost. It won\'t come up again.'); }));
    li.appendChild(go); return li;
  }
  function small(r, say, buttons) { var li = el('li'), d = el('div', '', 'open'); d.appendChild(el('span', title(r))); d.appendChild(el('br')); d.appendChild(el('small', say)); li.appendChild(d); buttons.forEach(function (b) { li.appendChild(b); }); return li; }
  function twice(b, ask, go) { var t, was = b.textContent; b.addEventListener('click', function () { if (t) { clearTimeout(t); t = 0; b.textContent = was; go(); return; } b.textContent = ask; t = setTimeout(function () { t = 0; b.textContent = was; }, 4000); }); return b; }
  function drop(r) { var b = el('button', 'Delete', 'q'); b.type = 'button'; return twice(b, 'Tap again', function () { if (r.eid) S.gone.push(r.eid); S.rows = S.rows.filter(function (x) { return x !== r; }); save(); draw(); }); }
  function news() { // estimates sent from the estimate maker on this phone that are not on the list yet and were not deleted from it
    var o = read(MAKER), have = {}; S.rows.forEach(function (r) { have[r.eid] = 1; }); S.gone.forEach(function (x) { have[x] = 1; });
    return (Array.isArray(o.old) ? o.old : []).filter(function (e) { return e && e.sent && str(e.id) && !have[e.id] && isDay(e.date); });
  }
  function draw() {
    var now = today(), open = S.rows.filter(function (r) { return r.st === 'open'; }).sort(function (a, b) { return dueOn(a) < dueOn(b) ? -1 : dueOn(a) > dueOn(b) ? 1 : 0; });
    var due = open.filter(function (r) { return r.ask || dueOn(r) <= now; }), later = open.filter(function (r) { return due.indexOf(r) < 0; }), shut = S.rows.filter(function (r) { return r.st !== 'open'; });
    ['due', 'later', 'shut'].forEach(function (k) { $(k).textContent = ''; }); $('err').textContent = ''; $('ok').textContent = '';
    due.forEach(function (r) { $('due').appendChild(card(r)); });
    later.forEach(function (r) { $('later').appendChild(small(r, 'Next follow-up ' + nice(dueOn(r)), [btn('Won', 1, function () { set(r, { st: 'won' }, 'Marked won.'); }), btn('Lost', 1, function () { set(r, { st: 'lost' }, 'Marked lost. It won\'t come up again.'); })])); });
    shut.forEach(function (r) { $('shut').appendChild(small(r, r.st === 'won' ? 'Won' : 'Lost', [btn('Reopen', 1, function () { set(r, { st: 'open' }); }), drop(r)])); });
    var sum = function (l) { return l.reduce(function (a, r) { return a + (r.amt || 0); }, 0); }, won = shut.filter(function (r) { return r.st === 'won' && r.n; });
    $('none').textContent = (due.length ? '' : S.rows.length ? 'Nobody is due today. ' : 'Nothing here yet. Add a quote below. ') + (open.length ? open.length + ' open' + (sum(open) ? ', ' + money(sum(open)) + ' in all.' : '.') : '');
    $('laterbox').hidden = !later.length; $('shutbox').hidden = !shut.length;
    $('won').textContent = won.length ? 'Won after a follow-up: ' + won.length + (sum(won) ? ', ' + money(sum(won)) : '') + '. Some of these might have said yes anyway.' : '';
    var n = news().length; $('bring').hidden = !n; $('in').textContent = 'Add ' + n + (n === 1 ? ' estimate' : ' estimates') + ' you sent with the estimate maker';
  }
  function bad(id, say) { $('ok').textContent = ''; $('err').textContent = say; var i = $(id); i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'err'); i.focus(); i.scrollIntoView({ block: 'center' }); }
  function clear() { document.querySelectorAll('[aria-invalid]').forEach(function (i) { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }); }

  $('f').addEventListener('submit', function (e) {
    e.preventDefault(); clear(); var v = {}; ['name', 'phone', 'job', 'amt', 'sent', 'lang'].forEach(function (k) { v[k] = $(k).value.trim(); });
    if (!S.shop.trim()) return bad('shop', "Add your shop's name. It goes in the text.");
    if (!v.name && !v.phone) return bad('name', 'Add a name or a number, so you know who it is.');
    if (v.phone && !tel(v.phone)) return bad('phone', 'The number needs 10 digits. Leave it blank to copy the text instead.');
    var c = cents(v.amt); if (c !== '' && isNaN(c)) return bad('amt', 'Check the total. Type it like 1,450 or 1450.50.');
    if (!isDay(v.sent) || v.sent > today()) return bad('sent', 'Pick the day you sent it, today or earlier.');
    if (S.rows.length >= MAX) return bad('name', 'The list is full. Delete some closed quotes first.');
    v.amt = c; v.id = uid(); var r = row(v); S.rows.push(r); var ok = save(); draw(); ['name', 'phone', 'job', 'amt'].forEach(function (k) { $(k).value = ''; }); $('sent').value = today();
    if (ok) $('ok').textContent = 'Added. ' + (dueOn(r) <= today() ? 'It is due now.' : 'Next follow-up ' + nice(dueOn(r)) + '.'); $('ok').scrollIntoView({ block: 'center' });
  });
  $('shop').addEventListener('input', function () { S.shop = this.value; clear(); save(); draw(); });
  $('in').addEventListener('click', function () {
    var o = read(MAKER), h = o.shop && typeof o.shop === 'object' ? o.shop : {}, l = news().slice(0, Math.max(0, MAX - S.rows.length)); if (!S.shop.trim()) { S.shop = str(h.name); $('shop').value = S.shop; }
    l.forEach(function (e) { var i = Array.isArray(e.items) && e.items[0] ? e.items[0] : {}; S.rows.push(row({ eid: e.id, name: e.name, phone: tel(e.phone || '') ? e.phone : '', job: str(i.d), amt: e.tot, sent: e.date > today() ? today() : e.date, lang: e.lang })); });
    var ok = save(); draw(); if (ok) $('ok').textContent = 'Added ' + l.length + '.';
  });
  twice($('wipe'), 'Tap again to erase the list', function () { try { localStorage.removeItem(KEY); } catch (x) {} load(); $('shop').value = ''; draw(); $('ok').textContent = 'The list was erased. Estimates in the estimate maker are still there.'; });
  function fresh() { load(); if (document.activeElement !== $('shop')) $('shop').value = S.shop; draw(); }
  addEventListener('storage', function (e) { if (e.key === KEY || e.key === MAKER || e.key === null) fresh(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) fresh(); }); // the phone was left open overnight: a new day, new people due
  $('sent').value = today(); fresh();
  if ('serviceWorker' in navigator) addEventListener('load', function () { navigator.serviceWorker.register('/estimate-maker/sw.js').catch(function () {}); });
})();
