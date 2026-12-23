// Writes the estimate as a real PDF on the phone, no library and no server. Letter size, Helvetica, one JPEG logo.
(function () {
  // Widths of characters 32 to 255 (Windows-1252), in thousandths. "556*2" is 556 twice.
  var W = ['278*2 355 556*2 889 667 191 333*2 389 584 278 333 278*2 556*10 278*2 584*3 556 1015 667*2 722*2 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667*2 611 278*3 469 556 333 556*2 500 556*2 278 556*2 222*2 500 222 833 556*4 333 500 278 556 500 722 500*3 334 260 334 584 761 556 350 222 556 333 1000 556*2 333 1000 667 333 1000 350 611 350*2 222*2 333*2 350 556 1000 333 1000 500 333 944 350 500 667 278 333 556*4 260 556 333 737 370 556 584 333 737 333 400 584 333*3 556 537 278 333*2 365 556 834*3 611 667*6 1000 722 667*4 278*4 722*2 778*5 584 778 722*4 667*2 611 556*6 889 500 556*4 278*4 556*7 584 611 556*4 500 556 500',
    '278 333 474 556*2 889 722 238 333*2 389 584 278 333 278*2 556*10 333*2 584*3 611 975 722*4 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667*2 611 333 278 333 584 556 333 556 611 556 611 556 333 611*2 278*2 556 278 889 611*4 389 556 333 611 556 778 556*2 500 389 280 389 584 761 556 350 278 556 500 1000 556*2 333 1000 667 333 1000 350 611 350*2 278*2 500*2 350 556 1000 333 1000 556 333 944 350 500 667 278 333 556*4 280 556 333 737 370 556 584 333 737 333 400 584 333*3 611 556 278 333*2 365 556 834*3 611 722*6 1000 722 667*4 278*4 722*2 778*5 584 778 722*4 667*2 611 556*6 889 556*5 278*4 611*7 584 611*5 556 611 556'].map(function (s) {
    var o = []; s.split(' ').forEach(function (x) { var p = x.split('*'); for (var i = 0; i < (+p[1] || 1); i++) o.push(+p[0]); }); return o; });
  var HI = '€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ';
  // One byte per character. Letters Helvetica does not have lose their accent; anything else becomes "?".
  function bytes(s) {
    var o = '';
    Array.from(String(s).normalize('NFC').replace(/[\u00a0\u2000-\u200a\u202f\t]/g, ' ').replace(/[\u200b-\u200f\ufe0f\u2060]/g, '')).forEach(function (c) {
      var n = c.codePointAt(0), i = HI.indexOf(c);
      if ((n > 31 && n < 127) || (n > 160 && n < 256)) o += c; else if (i >= 0 && n > 255) o += String.fromCharCode(128 + i);
      else { var b = { 'Ł': 'L', 'ł': 'l', 'Đ': 'D', 'đ': 'd' }[c] || c.normalize('NFD')[0]; o += b !== c && b.charCodeAt(0) < 127 ? b : '?'; }
    });
    return o;
  }
  function width(b, size, bold) { var w = 0; for (var i = 0; i < b.length; i++) w += W[bold ? 1 : 0][b.charCodeAt(i) - 32] || 556; return w * size / 1000; }
  function wrap(text, size, bold, max) {
    var out = [];
    String(text).split(/\r?\n/).forEach(function (para) {
      var line = '';
      bytes(para).split(' ').forEach(function (word) {
        while (width(word, size, bold) > max) { // a word longer than the line is cut
          if (line) { out.push(line); line = ''; }
          var k = word.length; while (k > 1 && width(word.slice(0, k), size, bold) > max) k--;
          out.push(word.slice(0, k)); word = word.slice(k);
        }
        var t = line ? line + ' ' + word : word;
        if (width(t, size, bold) > max) { out.push(line); line = word; } else line = t;
      });
      out.push(line);
    });
    return out;
  }
  // m: see model() in app.js
  window.estimatePdf = function (m) {
    var L = 54, R = 558, BOTTOM = 60, pages = [], ops, y;
    function f(n) { return (Math.round(n * 100) / 100).toString(); }
    function page() { ops = []; pages.push(ops); y = 738; }
    function put(b, x, size, bold) { ops.push('BT /F' + (bold ? 2 : 1) + ' ' + size + ' Tf ' + f(x) + ' ' + f(y) + ' Td (' + b.replace(/[\\()]/g, '\\$&') + ') Tj ET'); }
    function right(s, size, bold) { var b = bytes(s); put(b, R - width(b, size, bold), size, bold); }
    function rule(w, x1, x2, yy) { ops.push(w + ' w ' + f(x1) + ' ' + f(yy) + ' m ' + f(x2) + ' ' + f(yy) + ' l S'); }
    function need(h) { if (y - h < BOTTOM) { page(); return true; } }
    function block(text, size, bold, x, max) { wrap(text, size, bold, max).forEach(function (b) { need(size); put(b, x, size, bold); y -= size * 1.35; }); }
    page();
    if (m.logo) {
      var s = Math.min(150 / m.logo.w, 64 / m.logo.h), lw = m.logo.w * s, lh = m.logo.h * s;
      ops.push('q ' + f(lw) + ' 0 0 ' + f(lh) + ' ' + L + ' ' + f(750 - lh) + ' cm /Im1 Do Q'); y = 750 - lh - 22;
    }
    block(m.shop, 17, true, L, R - L); m.contact.forEach(function (c) { block(c, 10.5, false, L, R - L); });
    y -= 4; rule(1.5, L, R, y + 4); y -= 16;
    block(m.title, 15, true, L, R - L); m.dates.forEach(function (c) { block(c, 10.5, false, L, R - L); });
    if (m.to.length) { y -= 6; block(m.forWord, 10.5, true, L, R - L); m.to.forEach(function (c) { block(c, 10.5, false, L, R - L); }); }
    function head() { y -= 14; put(bytes(m.cols[0]), L, 10.5, true); right(m.cols[1], 10.5, true); rule(1, L, R, y - 6); y -= 22; }
    y -= 4; need(60); head();
    m.items.forEach(function (it) {
      var d = wrap(it.d, 11, false, 370), q = it.q ? wrap(it.q, 9.5, false, 370) : [];
      if (need(Math.min(d.length * 15 + q.length * 13, 600))) head();
      d.forEach(function (b, i) { if (i && need(12)) head(); put(b, L, 11); if (!i) right(it.a, 11); y -= 15; });
      q.forEach(function (b) { put(b, L, 9.5); y -= 13; }); rule(0.4, L, R, y + 7); y -= 9;
    });
    need(m.sums.length * 18 + 10); y -= 4;
    m.sums.forEach(function (r) { var z = r[2] ? 14 : 11; if (r[2]) y -= 5; var lb = wrap(r[0], z, r[2], 250); right(r[1], z, r[2]); lb.forEach(function (b) { put(b, 300, z, r[2]); y -= z * 1.5; }); });
    if (m.note) { y -= 8; need(40); block(m.noteWord, 10.5, true, L, R - L); block(m.note, 10.5, false, L, R - L); }
    y -= 34; need(20); rule(0.8, L, 370, y + 12); rule(0.8, 400, R, y + 12); put(bytes(m.sign[0]), L, 9.5); put(bytes(m.sign[1]), 400, 9.5);

    var obj = [], n = pages.length, first = 6 + (m.logo ? 1 : 0), kids = pages.map(function (p, i) { return (first + i * 2) + ' 0 R'; }).join(' ');
    var hex = function (s) { var o = 'FEFF'; for (var i = 0; i < s.length; i++) o += ('000' + s.charCodeAt(i).toString(16)).slice(-4); return '<' + o + '>'; };
    obj.push('<</Type/Catalog/Pages 2 0 R/Lang(' + m.lang + ')/ViewerPreferences<</DisplayDocTitle true>>>>', '<</Type/Pages/Count ' + n + '/Kids[' + kids + ']>>',
      '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>', '<</Title ' + hex(m.title + ' - ' + m.shop) + '>>');
    if (m.logo) obj.push('<</Type/XObject/Subtype/Image/Width ' + m.logo.w + '/Height ' + m.logo.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + m.logo.data.length + '>>\nstream\n' + m.logo.data + '\nendstream');
    pages.forEach(function (p, i) {
      if (n > 1) { ops = p; y = 34; right((i + 1) + ' / ' + n, 9); }
      var s = p.join('\n');
      obj.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>' + (m.logo ? '/XObject<</Im1 6 0 R>>' : '') + '>>/Contents ' + (first + i * 2 + 1) + ' 0 R>>', '<</Length ' + s.length + '>>\nstream\n' + s + '\nendstream');
    });
    var out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', at = [];
    obj.forEach(function (o, i) { at.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var x = out.length; out += 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + at.map(function (a) { return ('000000000' + a).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size ' + (obj.length + 1) + '/Root 1 0 R/Info 5 0 R>>\nstartxref\n' + x + '\n%%EOF';
    var u = new Uint8Array(out.length); for (var i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255; return u;
  };
})();
