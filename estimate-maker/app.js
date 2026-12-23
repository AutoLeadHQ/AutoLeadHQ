// The estimate maker. Everything stays in this browser: the page's security rule (connect-src 'self') blocks any other address.
(function () {
  var $ = function (i) { return document.getElementById(i); }, KEY = 'alhq_estimates', UI = document.documentElement.lang === 'es' ? 'es' : 'en', MAX = 30;
  // Words on the page
  var T = {
    en: { line: 'Line', what: 'What you will do or install', qty: 'Qty', price: 'Price each', tax: 'Taxable', rm: 'Remove', rmL: 'Remove line', noShop: 'Add your shop name.', noItem: 'Add at least one line with a price.', noDesc: 'Say what this line is for.', badPrice: 'Check this price.', minus: 'A price cannot be below zero. For a discount, lower the price of a line and say so in the notes.', badQty: 'Check this quantity.', badTax: 'Tax must be a percent from 0 to 30.', badDep: 'The deposit is not a number we can use, or it is more than the total.', badDays: 'Use 1 to 365 days.', badDate: 'Pick a date.', badPhone: 'The customer number needs 10 digits. Leave it blank to pick the person in your messages.',
      saved: 'Saved on this phone.', full: 'This phone is not letting the page save. Send or print before you close it.', badLogo: 'That file did not open as a picture. Try a JPG or PNG.', pdfSaved: 'PDF saved in your downloads.', shareNo: 'Your phone did not share the PDF, so it was saved in your downloads.', del: 'Delete', delL: 'Delete estimate', sure: 'Tap again to delete', wipeSure: 'Tap again to erase everything', wiped: 'Everything was erased from this phone.', offline: 'Ready to work without signal.', none: 'No name' },
    es: { line: 'Línea', what: 'Qué va a hacer o instalar', qty: 'Cant.', price: 'Precio c/u', tax: 'Con impuesto', rm: 'Quitar', rmL: 'Quitar línea', noShop: 'Ponga el nombre de su negocio.', noItem: 'Ponga al menos una línea con precio.', noDesc: 'Diga para qué es esta línea.', badPrice: 'Revise este precio.', minus: 'Un precio no puede ser menos de cero. Para un descuento, baje el precio de una línea y dígalo en las notas.', badQty: 'Revise esta cantidad.', badTax: 'El impuesto debe ser un porcentaje de 0 a 30.', badDep: 'El depósito no es un número válido o es más que el total.', badDays: 'Use de 1 a 365 días.', badDate: 'Escoja una fecha.', badPhone: 'El número del cliente necesita 10 dígitos. Déjelo vacío para escoger a la persona en sus mensajes.',
      saved: 'Guardado en este teléfono.', full: 'Este teléfono no deja guardar. Mande o imprima antes de cerrar la página.', badLogo: 'Ese archivo no abrió como imagen. Pruebe con JPG o PNG.', pdfSaved: 'El PDF está en sus descargas.', shareNo: 'Su teléfono no compartió el PDF, así que quedó en sus descargas.', del: 'Borrar', delL: 'Borrar estimado', sure: 'Toque otra vez para borrar', wipeSure: 'Toque otra vez para borrar todo', wiped: 'Se borró todo de este teléfono.', offline: 'Listo para trabajar sin señal.', none: 'Sin nombre' }
  }[UI];
  // Words the customer reads
  var C = {
    en: { loc: 'en-US', est: 'Estimate', date: 'Date', until: 'Good until', to: 'For', cols: ['Work and parts', 'Amount'], sub: 'Subtotal', tax: 'Sales tax', total: 'Total', dep: 'Deposit to start', rest: 'Due when the work is done', note: 'Notes', sign: ['Accepted by', 'Date'], lic: 'License',
      hi: 'Hi', from: 'this is', yours: 'Here is your estimate', more: 'more on the estimate', ask: 'Want to go ahead, or have a question? Just reply.' },
    es: { loc: 'es-US', est: 'Estimado', date: 'Fecha', until: 'Válido hasta', to: 'Para', cols: ['Trabajo y materiales', 'Importe'], sub: 'Subtotal', tax: 'Impuesto', total: 'Total', dep: 'Depósito para empezar', rest: 'Al terminar el trabajo', note: 'Notas', sign: ['Aceptado por', 'Fecha'], lic: 'Licencia',
      hi: 'Hola', from: 'le escribe', yours: 'Este es su estimado', more: 'más en el estimado', ask: '¿Quiere seguir adelante o tiene una pregunta? Conteste este mensaje.' }
  };
  // Lines to tap. Both languages, so a tapped line follows the customer's language.
  var P = {
    hvac: [['Diagnostic visit', 'Visita de diagnóstico'], ['Labor', 'Mano de obra'], ['Replace capacitor', 'Cambiar capacitor'], ['Replace blower motor', 'Cambiar motor del ventilador'], ['Refrigerant, per pound', 'Refrigerante, por libra'], ['New furnace, installed', 'Calefacción nueva, instalada'], ['New AC unit, installed', 'Aire acondicionado nuevo, instalado'], ['Permit', 'Permiso']],
    plumb: [['Service call', 'Visita de servicio'], ['Labor', 'Mano de obra'], ['Water heater, installed', 'Calentador de agua, instalado'], ['Replace toilet', 'Cambiar inodoro'], ['Replace faucet', 'Cambiar llave'], ['Clear drain', 'Destapar drenaje'], ['Repair leaking pipe', 'Reparar tubo con fuga'], ['Permit', 'Permiso']],
    elec: [['Service call', 'Visita de servicio'], ['Labor', 'Mano de obra'], ['Replace electrical panel', 'Cambiar panel eléctrico'], ['Add circuit', 'Agregar circuito'], ['Install outlet', 'Instalar enchufe'], ['Install light fixture', 'Instalar lámpara'], ['EV charger, installed', 'Cargador de auto eléctrico, instalado'], ['Permit', 'Permiso']],
    other: [['Labor', 'Mano de obra'], ['Materials', 'Materiales'], ['Haul away', 'Llevarse los escombros'], ['Permit', 'Permiso']]
  };

  // ---- Numbers. Money is whole cents and quantities are whole thousandths, so nothing drifts.
  // "1,450.50", "$1450" and "12,5" (a comma for decimals) all work. null = empty, NaN = not a number.
  // unit: the sign that may stand with it. "10%" as dollars or "$50" as a percent is a mistake, never a number.
  // One mark with three digits after it can mean two things ("1.450" as a price, "1,125" as a quantity): ask, never guess.
  function dec(s, places, unit) {
    s = String(s == null ? '' : s).replace(/\s/g, ''); if (unit) s = s.split(unit).join(''); if (!s) return null;
    if (places > 2 && /^0,\d{3}$/.test(s)) s = s.replace(',', '.');
    if (places > 2 ? /^\d+,\d{3}$/.test(s) : /^\d+\.\d{3}$/.test(s)) return NaN;
    if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s) || /^\d+,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/,/.test(s)) { if (!/^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s)) return NaN; s = s.replace(/,/g, ''); }
    if (!/^(\d{1,8}(\.\d*)?|\.\d+)$/.test(s)) return NaN;
    var p = s.split('.'), fr = ((p[1] || '') + '00000').slice(0, places + 1);
    return Math.round(((+p[0] || 0) * Math.pow(10, places + 1) + +fr) / 10);
  }
  function money(c) { return '$' + (Math.floor(c / 100)).toString().replace(/\B(?=(\d{3})+$)/g, ',') + '.' + ('0' + c % 100).slice(-2); }
  function blank(it) { return !it.d.trim() && !String(it.p).trim(); }
  function sums(e) {
    var r = { bad: [], sub: 0, taxed: 0, lines: [] };
    e.items.forEach(function (it, i) {
      if (blank(it)) { r.lines.push(null); return; }
      var p = dec(it.p, 2, '$'), q = String(it.q).trim() === '' ? 1000 : dec(it.q, 3);
      if (!it.d.trim()) r.bad.push(['d' + i, T.noDesc]);
      if (isNaN(q) || !q) { r.bad.push(['q' + i, T.badQty]); q = 0; }
      if (p === null || isNaN(p)) { r.bad.push(['p' + i, /[-\u2012\u2013\u2212]/.test(it.p) ? T.minus : T.badPrice]); p = 0; }
      var a = Math.round(q * p / 1000); if (a > 1e10) { r.bad.push(['p' + i, T.badPrice]); a = 0; } // over $100 million is a slip of the finger, and sums above it lose cents
      r.lines.push({ q: q, p: p, a: a }); r.sub += a; if (it.t) r.taxed += a;
    });
    var t = dec(e.tax, 4, '%'); if (isNaN(t) || t > 300000) { r.bad.push(['tax', T.badTax]); t = 0; } // ten-thousandths of a percent: some rates have four decimals
    r.rate = t || 0; r.tax = Math.round(r.taxed * r.rate / 1000000); r.total = r.sub + r.tax; r.dep = 0;
    if (e.dk !== 'no') {
      var d = dec(e.dv, 2, e.dk === 'pct' ? '%' : '$'), x = e.dk === 'pct' ? Math.round(r.total * (d || 0) / 10000) : d || 0;
      if (d === null || isNaN(d) || x > r.total) r.bad.push(['dv', T.badDep]); else r.dep = x;
    }
    return r;
  }
  function num(n, by) { return String(n / (by || 1000)); }
  function phone(s) { var d = String(s).replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? d : ''; }
  function nice(s) { var d = phone(s); return d ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : String(s).trim(); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function day(iso, add, loc) { var p = iso.split('-'); return new Date(+p[0], p[1] - 1, +p[2] + add).toLocaleDateString(loc, { year: 'numeric', month: 'long', day: 'numeric' }); }

  // ---- What is kept
  function fresh(no, s) { return { id: uid(), no: String(no), date: today(), lang: s.lang || 'en', name: '', phone: '', addr: '', items: [line()], tax: s.tax || '', dk: s.dk || 'no', dv: s.dv || '', days: s.days || '30', note: '', sent: 0 }; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); } // the number can be changed or used twice, this cannot
  function line() { return { d: '', q: '1', p: '', t: 1 }; }
  function str(v, d) { return typeof v === 'string' ? v : d; }
  function est(o) { // only what we know, whatever was in storage
    if (!o || typeof o !== 'object' || !Array.isArray(o.items)) return null;
    var e = fresh('', {}); ['id', 'no', 'date', 'name', 'phone', 'addr', 'tax', 'dv', 'days', 'note'].forEach(function (k) { e[k] = str(o[k], e[k]); });
    e.lang = o.lang === 'es' ? 'es' : 'en'; e.dk = ['no', 'pct', 'amt'].indexOf(o.dk) < 0 ? 'no' : o.dk; e.sent = o.sent ? 1 : 0; if (o.tot > 0) e.tot = o.tot;
    e.items = o.items.map(function (i) { i = i || {}; return { d: str(i.d, ''), q: str(i.q, '1'), p: str(i.p, ''), t: i.t ? 1 : 0 }; }); if (!e.items.length) e.items = [line()];
    return e;
  }
  var S, canSave = true;
  function load() {
    var o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch (x) {}
    o = o && typeof o === 'object' ? o : {}; var h = o.shop && typeof o.shop === 'object' ? o.shop : {};
    S = { shop: {}, trade: P[o.trade] ? o.trade : 'hvac', next: o.next > 0 ? Math.floor(o.next) : 1002, old: Array.isArray(o.old) ? o.old.map(est).filter(Boolean).slice(0, MAX) : [], keep: {} };
    ['name', 'phone', 'email', 'lic', 'terms'].forEach(function (k) { S.shop[k] = str(h[k], ''); });
    S.shop.logo = h.logo && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(h.logo.u) && h.logo.w > 0 && h.logo.h > 0 ? h.logo : null;
    var k = o.keep && typeof o.keep === 'object' ? o.keep : {}; ['tax', 'dk', 'dv', 'days', 'lang'].forEach(function (x) { if (typeof k[x] === 'string') S.keep[x] = k[x]; });
    S.cur = est(o.cur) || fresh(S.next - 1, S.keep);
  }
  function save() {
    // The next estimate starts with the same tax, days, language and percent deposit. Never the note or a dollar deposit: those belong to one customer.
    ['tax', 'days', 'lang'].forEach(function (x) { S.keep[x] = S.cur[x]; }); var pct = S.cur.dk === 'pct'; S.keep.dk = pct ? 'pct' : 'no'; S.keep.dv = pct ? S.cur.dv : '';
    try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch (x) { canSave = false; }
    $('kept').textContent = canSave ? '' : T.full;
  }
  function file() { // the current estimate goes to the top of the list on this phone
    S.cur.tot = sums(S.cur).total; // whole cents, read by the follow-up list
    S.old = [JSON.parse(JSON.stringify(S.cur))].concat(S.old.filter(function (e) { return e.id !== S.cur.id; })).slice(0, MAX); save(); list();
  }

  // ---- The estimate the customer sees: one model, drawn as page, PDF and text
  function model() {
    var e = S.cur, w = C[e.lang], r = sums(e), n = parseInt(e.days, 10), dated = /^\d{4}-\d\d-\d\d$/.test(e.date);
    if (!S.shop.name.trim()) r.bad.unshift(['shop', T.noShop]);
    if (!r.lines.some(Boolean)) r.bad.push(['d0', T.noItem]);
    if (!dated) r.bad.push(['date', T.badDate]);
    if (!/^\d{1,3}$/.test(e.days.trim()) || n < 1 || n > 365) { r.bad.push(['days', T.badDays]); n = 0; }
    var s = [];
    if (r.tax) s.push([w.sub, money(r.sub)], [w.tax + ' (' + num(r.rate, 10000) + '%)', money(r.tax)]);
    s.push([w.total, money(r.total), true]); if (r.dep) s.push([w.dep, money(r.dep)], [w.rest, money(r.total - r.dep)]);
    var sh = S.shop, items = [];
    e.items.forEach(function (it, i) { var l = r.lines[i]; if (l) items.push({ d: it.d.trim(), q: l.q === 1000 ? '' : num(l.q) + ' x ' + money(l.p), a: money(l.a) }); });
    return { bad: r.bad, total: r.total, tax: r.tax, dep: r.dep, lang: e.lang, shop: sh.name.trim(), contact: [[sh.phone.trim() ? nice(sh.phone) : '', sh.email.trim()].filter(Boolean).join('  |  '), sh.lic.trim() ? w.lic + ' ' + sh.lic.trim() : ''].filter(Boolean),
      title: w.est + ' ' + e.no.trim(), dates: dated ? [w.date + ': ' + day(e.date, 0, w.loc)].concat(n ? w.until + ': ' + day(e.date, n, w.loc) : []) : [], until: dated && n ? day(e.date, n, w.loc) : '', forWord: w.to,
      to: [e.name.trim(), e.addr.trim(), e.phone.trim() ? nice(e.phone) : ''].filter(Boolean), cols: w.cols, items: items, sums: s, noteWord: w.note, note: [e.note.trim(), sh.terms.trim()].filter(Boolean).join('\n'), sign: w.sign };
  }
  function message(m) {
    var w = C[m.lang], who = S.cur.name.trim().split(/\s+/)[0], l = m.items.slice(0, 4).map(function (i) { return '- ' + i.d.replace(/\s+/g, ' ') + ': ' + i.a; });
    if (m.items.length > 4) l.push('+ ' + (m.items.length - 4) + ' ' + w.more);
    return [w.hi + (who ? ' ' + who : '') + ', ' + w.from + ' ' + m.shop + '. ' + w.yours + (S.cur.no.trim() ? ' (' + S.cur.no.trim() + ')' : '') + ':'].concat(l, m.tax ? w.tax + ': ' + money(m.tax) : [], w.total + ': ' + money(m.total), m.dep ? w.dep + ': ' + money(m.dep) : [], w.until + ': ' + m.until, w.ask).join('\n');
  }

  // ---- Drawing
  function el(t, x, c) { var e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e; }
  function box(lab, id, val, on, a) {
    var l = el('label', lab), i = el('input'); i.id = id; i.value = val; i.autocomplete = 'off'; for (var k in a) i.setAttribute(k, a[k]);
    i.addEventListener('input', function () { on(i.value); changed(); }); l.appendChild(i); return l;
  }
  function rows() {
    var h = $('items'); h.textContent = '';
    S.cur.items.forEach(function (it, i) {
      var f = el('fieldset'), n = el('div', '', 'nums'), b = el('div', '', 'foot'), t = el('label', '', 'tick'), c = el('input'), x = el('button', T.rm, 'q'), a = el('div', '', 'amt');
      f.appendChild(el('legend', T.line + ' ' + (i + 1))); f.appendChild(box(T.what, 'd' + i, it.d, function (v) { it.d = v; }, { maxlength: 300 }));
      n.appendChild(box(T.qty, 'q' + i, it.q, function (v) { it.q = v; }, { inputmode: 'decimal', maxlength: 9 })); n.appendChild(box(T.price, 'p' + i, it.p, function (v) { it.p = v; }, { inputmode: 'decimal', maxlength: 13, placeholder: '0.00' }));
      a.id = 'a' + i; n.appendChild(a); f.appendChild(n);
      c.type = 'checkbox'; c.id = 't' + i; c.checked = !!it.t; c.addEventListener('change', function () { it.t = c.checked ? 1 : 0; changed(); }); t.appendChild(c); t.appendChild(document.createTextNode(T.tax)); t.className += ' taxed'; b.appendChild(t);
      x.type = 'button'; x.setAttribute('aria-label', T.rmL + ' ' + (i + 1)); x.addEventListener('click', function () { S.cur.items.splice(i, 1); if (!S.cur.items.length) S.cur.items.push(line()); rows(); changed(); ($('d' + Math.min(i, S.cur.items.length - 1))).focus(); }); b.appendChild(x);
      f.appendChild(b); h.appendChild(f);
    });
  }
  function chips() {
    var h = $('chips'); h.textContent = '';
    P[S.trade].forEach(function (p) {
      var b = el('button', p[UI === 'es' ? 1 : 0], 'q'); b.type = 'button';
      b.addEventListener('click', function () { var i = S.cur.items.findIndex(blank), n = line(); n.d = p[S.cur.lang === 'es' ? 1 : 0]; if (i < 0) i = S.cur.items.push(n) - 1; else S.cur.items[i] = n; rows(); changed(); $('p' + i).focus(); }); h.appendChild(b);
    });
  }
  function list() {
    var h = $('old'); h.textContent = ''; $('oldbox').hidden = !S.old.length;
    S.old.forEach(function (e) {
      var li = el('li'), o = el('button', e.no + ' · ' + (e.name.trim() || T.none) + ' · ' + money(sums(e).total), 'q open'), d = el('button', T.del, 'q'); o.type = d.type = 'button'; d.setAttribute('aria-label', T.delL + ' ' + e.no);
      o.addEventListener('click', function () { if (S.cur.id !== e.id) { if (busy()) file(); S.cur = JSON.parse(JSON.stringify(e)); save(); fill(); } $('mk').scrollIntoView(); $('cn').focus({ preventScroll: true }); });
      twice(d, T.sure, function () { S.old = S.old.filter(function (x) { return x !== e; }); if (S.cur.id === e.id) next(); else { save(); list(); } }); li.appendChild(o); li.appendChild(d); h.appendChild(li);
    });
  }
  function twice(b, ask, go) { var t, was = b.textContent, lab = b.getAttribute('aria-label'); function back() { t = 0; b.textContent = was; if (lab) b.setAttribute('aria-label', lab); } b.addEventListener('click', function () { if (t) { clearTimeout(t); back(); go(); return; } b.textContent = ask; b.removeAttribute('aria-label'); t = setTimeout(back, 4000); }); }
  function busy() { return S.cur.name.trim() || S.cur.items.some(function (i) { return !blank(i); }); }
  function sheet(m) {
    var h = $('sheet'), t = el('table'), r = el('tr'), p, s = el('div', '', 'sum'); h.textContent = ''; h.lang = m.lang;
    if (S.shop.logo) { p = el('img'); p.src = S.shop.logo.u; p.alt = ''; h.appendChild(p); }
    if (m.shop) h.appendChild(el('p', m.shop, 'big')); m.contact.forEach(function (c) { h.appendChild(el('p', c)); });
    p = el('div', '', 'to'); p.appendChild(el('p', m.title, 'big')); m.dates.forEach(function (c) { p.appendChild(el('p', c)); }); if (m.to.length) { p.appendChild(el('b', m.forWord)); m.to.forEach(function (c) { p.appendChild(el('p', c)); }); } h.appendChild(p);
    m.cols.forEach(function (c, i) { var x = el('th', c, i ? 'n' : ''); x.scope = 'col'; r.appendChild(x); }); t.appendChild(r);
    m.items.forEach(function (i) { r = el('tr'); var d = el('td', i.d); if (i.q) { d.appendChild(el('br')); d.appendChild(el('span', i.q)); } r.appendChild(d); r.appendChild(el('td', i.a, 'n')); t.appendChild(r); }); h.appendChild(t);
    m.sums.forEach(function (x) { p = el('p', '', x[2] ? 'big' : ''); p.appendChild(el('span', x[0])); p.appendChild(el('span', x[1])); s.appendChild(p); }); h.appendChild(s);
    if (m.note) { h.appendChild(el('b', m.noteWord)); h.appendChild(el('p', m.note)); }
    h.appendChild(el('p', m.sign[0] + ' ______________________   ' + m.sign[1] + ' ____________', 'sign'));
  }
  function draw() {
    var m = model(), r = sums(S.cur); S.cur.items.forEach(function (it, i) { $('a' + i).textContent = r.lines[i] ? money(r.lines[i].a) : ''; });
    $('tot').textContent = money(m.total); $('totd').textContent = m.dep ? C[UI].dep + ': ' + money(m.dep) : C[UI].total; $('dvbox').hidden = S.cur.dk === 'no'; $('items').classList.toggle('notax', !r.rate); $('txt').textContent = message(m); sheet(m); return m;
  }
  function changed() { save(); draw(); document.querySelectorAll('[aria-invalid]').forEach(function (i) { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }); $('err').textContent = ''; $('ok').textContent = ''; }
  var CUR = { cn: 'name', cp: 'phone', ca: 'addr', no: 'no', date: 'date', days: 'days', tax: 'tax', dk: 'dk', dv: 'dv', note: 'note', lang: 'lang' }, SHOP = { shop: 'name', sp: 'phone', se: 'email', sl: 'lic', st: 'terms' };
  function fill() {
    var k; for (k in CUR) $(k).value = S.cur[CUR[k]]; for (k in SHOP) $(k).value = S.shop[SHOP[k]];
    $('trade').value = S.trade; $('nologo').hidden = !S.shop.logo; $('after').hidden = true; rows(); chips(); list(); draw(); $('shopbox').open = !S.shop.name.trim();
  }

  // ---- Sending
  function check(extra) {
    var m = draw(), bad = m.bad.concat(extra || []); if (!bad.length) return m;
    $('ok').textContent = ''; $('err').textContent = bad[0][1]; bad.forEach(function (b) { var i = $(b[0]); i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'err'); });
    var f = $(bad[0][0]), d = f.closest('details'); if (d) d.open = true; f.focus(); f.scrollIntoView({ block: 'center' }); return null;
  }
  function sent(say) { S.cur.sent = 1; file(); $('ok').textContent = say || (canSave ? T.saved : ''); $('after').hidden = false; }
  function pdfFile(m) {
    if (S.shop.logo) m.logo = { w: S.shop.logo.w, h: S.shop.logo.h, data: atob(S.shop.logo.u.split(',')[1]) };
    var name = (m.title + ' ' + m.shop).normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/\s+/g, '-').slice(0, 60) + '.pdf';
    return new File([window.estimatePdf(m)], name, { type: 'application/pdf' });
  }
  function download(f) { var a = el('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
  $('sms').addEventListener('click', function () {
    var p = S.cur.phone.trim(), m = check(p && !phone(p) ? [['cp', T.badPhone]] : []); if (!m) return;
    sent(); location.href = 'sms:' + (p ? '+1' + phone(p) : '') + '?&body=' + encodeURIComponent(message(m));
  });
  $('pdf').addEventListener('click', function () {
    var m = check(); if (!m) return; var f = pdfFile(m), can = false; try { can = navigator.canShare && navigator.canShare({ files: [f] }); } catch (x) {}
    if (!can) { download(f); sent(T.pdfSaved); return; }
    navigator.share({ files: [f] }).then(function () { sent(); }, function (x) { if (x && x.name === 'AbortError') return; download(f); sent(T.shareNo); });
  });
  $('print').addEventListener('click', function () { if (check()) { window.print(); sent(); } });
  $('jump').addEventListener('click', function () { $('send').scrollIntoView(); $('sms').focus({ preventScroll: true }); });

  // ---- Boxes and buttons
  Object.keys(CUR).forEach(function (k) { $(k).addEventListener('input', function () {
    if (k === 'lang') S.cur.items.forEach(function (it) { var to = this.value === 'es' ? 1 : 0; for (var t in P) P[t].forEach(function (p) { if (it.d === p[1 - to]) it.d = p[to]; }); }, this);
    S.cur[CUR[k]] = this.value; if (k === 'lang') rows(); changed(); }); });
  Object.keys(SHOP).forEach(function (k) { $(k).addEventListener('input', function () { S.shop[SHOP[k]] = this.value; changed(); }); });
  $('trade').addEventListener('change', function () { S.trade = this.value; save(); chips(); });
  $('add').addEventListener('click', function () { S.cur.items.push(line()); rows(); changed(); $('d' + (S.cur.items.length - 1)).focus(); });
  function next() { // an empty estimate with the next free number
    var n = /^\d{1,9}$/.test(S.cur.no.trim()) ? Math.max(S.next, +S.cur.no + 1) : S.next; while (S.old.some(function (e) { return e.no.trim() === String(n); })) n++; // goes on from a number they typed, never one that is used
    S.cur = fresh(n, S.keep); S.next = n + 1; save(); fill();
  }
  $('new').addEventListener('click', function () { if (busy()) file(); next(); $('mk').scrollIntoView(); $('cn').focus({ preventScroll: true }); });
  twice($('wipe'), T.wipeSure, function () { try { localStorage.removeItem(KEY); } catch (x) {} load(); fill(); $('ok').textContent = T.wiped; });
  $('logo').addEventListener('change', function () {
    var f = this.files[0], box = this; if (!f) return; var u = URL.createObjectURL(f), i = new Image(); $('logomsg').textContent = '';
    i.onload = function () {
      URL.revokeObjectURL(u); var k = Math.min(1, 480 / i.naturalWidth, 240 / i.naturalHeight), c = el('canvas'), x; c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k)); x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
      S.shop.logo = { u: c.toDataURL('image/jpeg', .88), w: c.width, h: c.height }; box.value = ''; $('nologo').hidden = false; changed();
    };
    i.onerror = function () { URL.revokeObjectURL(u); box.value = ''; $('logomsg').textContent = T.badLogo; }; i.src = u;
  });
  $('nologo').addEventListener('click', function () { S.shop.logo = null; this.hidden = true; changed(); $('logo').focus(); });
  $('mk').addEventListener('submit', function (e) { e.preventDefault(); });
  addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) { load(); fill(); } }); // a second tab changed it: show the same thing

  load(); fill();
  // Which place sent them: only that one word goes along, and only when they tap the link.
  var src = (new URLSearchParams(location.search).get('src') || '').replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 10); if (src) $('try').href = '/try/?src=tool-estimate-' + src;
  if ('serviceWorker' in navigator) addEventListener('load', function () { navigator.serviceWorker.register('/estimate-maker/sw.js').then(function () { return navigator.serviceWorker.ready; }).then(function () { $('off').textContent = T.offline; }).catch(function () {}); });
})();
