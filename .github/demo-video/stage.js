(function () {
const q = new URLSearchParams(location.search), F = q.get('f') || '916', V = q.get('v') || 'now', CUT = q.get('cut') || 'full';
const S = document.getElementById('s'), T = STORY, esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;');
S.className = 'f' + F;
const nb = (x) => esc(x).replace(/\(319\) 555-0111/g, '<span style="white-space:nowrap">(319) 555-0111</span>');
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
const HOUSE = `<svg viewBox="0 0 1080 900" width="100%" height="100%" style="overflow:visible;position:absolute;inset:0">
<rect x="-900" y="-900" width="2900" height="1170" fill="#f0dfbd"/>
${Array.from({ length: 16 }, (_, i) => `<rect x="-900" y="${-880 + i * 72}" width="2900" height="5" fill="#d9c49a"/>`).join('')}
<rect x="600" y="-150" width="300" height="290" fill="#fff"/><rect x="622" y="-128" width="256" height="246" fill="#7fb2d6"/><rect x="744" y="-128" width="12" height="246" fill="#fff"/><rect x="622" y="-12" width="256" height="12" fill="#fff"/>
<rect x="130" y="-230" width="230" height="480" fill="#8c3b21"/><circle cx="325" cy="30" r="13" fill="#ffd54a"/>
<rect x="-900" y="232" width="2900" height="70" fill="#7a5230"/><rect x="-900" y="302" width="2900" height="470" fill="#2b2522"/>
${Array.from({ length: 14 }, (_, i) => `<rect x="${-600 + i * 170}" y="302" width="34" height="56" fill="#9b6b40"/>`).join('')}
<rect x="-900" y="768" width="2900" height="1000" fill="#5d4431"/><rect x="-900" y="768" width="2900" height="14" fill="#7b5b41"/>
${[[60, 860], [330, 905], [620, 850], [880, 930], [1010, 850], [190, 1010], [520, 1040], [800, 1070]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="26" ry="11" fill="#7b5b41"/>`).join('')}
<path d="M452 628 L330 408 L760 408 Z" fill="#ffe38a" opacity=".34"/>
<rect x="-900" y="392" width="2900" height="34" fill="#d98245"/><rect x="560" y="380" width="80" height="58" rx="8" fill="#f0a066"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M735 712 L880 600 L960 735" stroke="#23405f" stroke-width="66"/><path d="M745 730 L900 660 L1010 742" stroke="#2d5177" stroke-width="62"/>
<path d="M540 700 L745 712" stroke="#e2662a" stroke-width="112"/>
</g>
<path d="M985 758 h66 q18 -46 -20 -52 l-46 -4z" fill="#14181e"/><path d="M930 758 h60 q14 -40 -16 -48 l-44 -6z" fill="#14181e"/>
<circle cx="432" cy="694" r="56" fill="#c98d63"/><path d="M432 632 q-70 4 -74 72 l24 12 q4 -40 60 -60z" fill="#ffd54a"/><path d="M432 632 q-88 2 -80 86 l18 2 q0 -70 66 -76z" fill="#ffd54a"/><rect x="424" y="612" width="54" height="34" rx="9" fill="#fff" stroke="#14181e" stroke-width="7"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M566 672 L640 560" stroke="#c4501b" stroke-width="58"/><path d="M640 560 L604 470" stroke="#c98d63" stroke-width="42"/></g>
<g transform="rotate(8 604 470)" stroke="#14181e" stroke-width="6" stroke-linejoin="round"><rect x="586" y="420" width="34" height="160" rx="14" fill="#d3301f"/><path d="M572 428 v-72 h26 v40 h22 v-52 h-62 v-26 h90 v84 q0 26 -28 26z" fill="#c9d1db"/></g><circle cx="606" cy="482" r="31" fill="#c98d63"/>
<path data-drop d="M690 440 q-16 26 0 36 q16 -10 0 -36z" fill="#8fd0ff"/>
<g data-ph><g data-shake><rect x="112" y="536" width="136" height="236" rx="24" fill="#05070a" stroke="#fff" stroke-width="9"/><rect x="128" y="556" width="104" height="196" rx="10" fill="#1f8a4c"/><path d="M158 622 q-6 60 52 74 l12 -24 -20 -14 -10 8 q-16 -10 -16 -28 l12 -6 -8 -24z" fill="#fff"/></g>
<g data-arcs fill="none" stroke="#ffd54a" stroke-width="13" stroke-linecap="round"><path d="M80 590 q-26 62 0 124"/><path d="M280 590 q26 62 0 124"/><path d="M46 560 q-44 92 0 184"/><path d="M314 560 q44 92 0 184"/></g>
<text x="176" y="508" text-anchor="middle" font-size="112" fill="#ffd54a" data-ring>RING!</text></g></svg>`;
const BACK = `<svg viewBox="0 -90 1080 960" width="100%" height="100%" style="overflow:visible;position:absolute;inset:0">
<rect x="-900" y="-900" width="2900" height="1600" fill="#a9d2ec"/><rect x="-900" y="690" width="2900" height="1300" fill="#5f6b74"/><rect x="-900" y="690" width="2900" height="26" fill="#d8dde2"/>
<rect x="-900" y="560" width="2900" height="132" fill="#6fa35a"/>
<path d="M430 300 h470 q50 0 78 48 l74 126 q28 10 28 50 v158 q0 22 -22 22 h-628 q-22 0 -22 -22 v-360 q0 -22 22 -22z" fill="#fff" stroke="#14181e" stroke-width="9"/>
<path d="M866 344 h42 q28 0 44 28 l58 104 h-144z" fill="#7fb2d6" stroke="#14181e" stroke-width="7"/>
<rect x="408" y="610" width="672" height="22" fill="#e2662a"/>
<text x="634" y="450" text-anchor="middle" font-size="104" fill="#14181e">SMITH</text><text x="634" y="552" text-anchor="middle" font-size="104" fill="#c2410c">HEATING</text>
${[560, 930].map((x) => `<circle cx="${x}" cy="700" r="74" fill="#14181e"/><circle cx="${x}" cy="700" r="32" fill="#c9d1db"/>`).join('')}
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M190 560 L176 770" stroke="#23405f" stroke-width="66"/><path d="M244 560 L262 770" stroke="#2d5177" stroke-width="66"/><path d="M216 400 L216 540" stroke="#e2662a" stroke-width="136"/>
<path d="M156 392 L112 500 L150 590" stroke="#c4501b" stroke-width="50"/></g>
<circle cx="150" cy="600" r="26" fill="#c98d63"/>
<path d="M130 806 h84 v-22 q-40 -26 -84 -14z M226 806 h84 v-22 q-40 -26 -84 -14z" fill="#14181e"/>
<rect x="196" y="300" width="42" height="50" fill="#b57a52"/><circle cx="216" cy="262" r="62" fill="#c98d63"/><path d="M150 254 q0 -72 66 -72 q62 0 66 60 l44 12 v12 h-110z" fill="#ffd54a"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M276 392 L336 420 L262 306" stroke="#c4501b" stroke-width="50"/></g>
<rect x="222" y="236" width="38" height="92" rx="9" fill="#05070a" stroke="#fff" stroke-width="5" transform="rotate(-14 241 282)"/><circle cx="258" cy="296" r="24" fill="#c98d63"/>
<g data-say><path d="M330 226 l-46 34 l90 -8z" fill="#fff"/><rect x="316" y="-70" width="740" height="306" rx="44" fill="#fff"/>
<text x="686" y="58" text-anchor="middle" font-size="98" fill="#14181e">You called about</text><text x="686" y="176" text-anchor="middle" font-size="98" fill="#14181e">your water heater?</text></g></svg>`;
const icon = (c, r) => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${c}"/><path transform="rotate(${r} 50 50)" d="M32 26 q-8 34 16 50 q14 8 22 2 l4 -12 -16 -9 -8 6 q-10 -8 -11 -20 l8 -5 -5 -17z" fill="#fff"/></svg>`;
const head = (l) => `<div class="hd"><span>${l}</span></div>`;
const cap = (k, o) => { const c = o.poster ? POSTER[V] : (o.short && CAPSHORT[k]) || CAP[k]; return `<div class="cap"><b>${esc(c[0])}</b><i>${esc(c[1])}</i></div>`; };
const story = (k, o, vis) => `<div class="tag"><span>${T.tag.replace('-', '&#8209;').replace('. ', F === '169' ? '.<br>' : '. ')}</span></div>${cap(k, o)}<div class="vis">${vis}</div>`;
const mine = `<div class="m us" data-it>${esc(T.text[0])}<span class="hl">${esc(T.text[1])}</span>${esc(T.text[2])}</div>`;
// Every item: seconds after the scene starts. 0 = there from its first frame.
// 'ask' is the start from release day on: $0 at sign-up, first charge the day the texts go live.
const PAY = V === 'ask' ? '<p>You pay $0 at sign-up. Your first month starts the day your texts go live.</p>' : '<p>Your paid month starts the day you sign up.</p>';
const SC = {
  house: { html: (o) => story('house', o, HOUSE), at: [] },
  ring: { html: (o) => story('ring', o, `<div class="phone" data-buzz><div><div class="l">Incoming call</div><div class="n">${T.num}</div></div><div class="dots" data-dots>${icon('#c62828', 135)}${icon('#1f8a4c', 0)}</div><div class="miss" data-miss>Missed call</div></div>`), at: [] },
  ask: { html: (o) => story('ask', o, `<div class="panel">${head("Caller's phone")}<div class="roll"><div class="hear" data-it><small>The caller hears:</small>${o.short ? '“… Can we text you at this number about your call? Say yes or press 1.”' : '“' + esc(T.greeting) + '”'}</div><div class="key" data-it><span>1</span>Caller presses 1.</div></div></div>`), at: (d, o) => [0, o.short ? 1.5 : 3.4] },
  text: { html: (o) => story('text', o, `<div class="panel">${head("Caller's phone")}<div class="roll">${mine}</div></div>`), at: () => [.25] },
  chat: { html: (o) => story('chat', o, `<div class="panel">${head("Caller's phone")}<div class="roll">${mine}${T.chat.map(([w, t]) => `<div class="m ${w}" data-it>${esc(t)}</div>`).join('')}</div></div>`), at: (d) => [0, .3, d * .36, d * .62] },
  owner: { html: (o) => story('owner', o, `<div class="panel owner">${head('Your phone')}<div class="roll">${(o.short ? [] : [T.alert[V]]).concat([`Text from ${T.num}: ${T.chat[0][1]}`, `Text from ${T.num}: ${T.chat[2][1]}`]).map((t) => `<div class="al" data-it>${nb(t).replace(/^Text from .*?<\/span>:/, (m) => `<em>${m}</em><br>`)}</div>`).join('')}</div></div>`), at: (d, o) => o.short ? [.1, d * .4] : [.2, d * .34, d * .62] },
  back: { html: (o) => story('back', o, BACK), at: [] },
  price: { html: () => `<div class="end"><div class="pr">${T.price}<small>a month</small></div><p>No setup fee. No contract.</p><div class="rule"></div><p>If no missed caller gets a text in your first 30 days, <span class="o">we refund the month.</span></p></div>`, at: [] },
  card: { html: () => `<div class="end"><div class="pr">${T.price}<small>a month</small></div><p>No setup fee. No contract. If no missed caller gets a text in your first 30 days, <span class="o">we refund the month.</span></p><div class="rule"></div><p>It can't text on day one. The phone companies have to approve your shop first: a few days, or up to 3 weeks.</p>${PAY}<div class="url">${T.url}</div></div>`, at: [] },
  wait: { html: () => `<div class="end"><div class="h">It can't text<br>on day one.</div><p>The phone companies have to approve your shop first. <span class="o">A few days, or up to 3 weeks.</span></p><div class="rule"></div>${PAY}</div>`, at: [] },
  end: { html: (o) => `<div class="end"><div class="h">${V === 'ask' ? 'Missed a call?<br><span class="o">We pick up and <span style="white-space:nowrap">offer a text.</span></span>' : 'Missed a call?<br><span class="o">We text them back.</span>'}</div>${o.short ? `<p>${T.price} a month. Texts start once the phone companies approve your shop.</p>` : "<p>See it with your shop's name:</p>"}<div class="url">${T.url}</div></div>`, at: [] },
};
const list = q.get('still') ? [[q.get('still'), 1, { still: 1, poster: q.get('poster'), short: q.get('still') === 'owner' }]] : CUTS[CUT][V];
if (q.get('still') && !q.get('poster')) { S.classList.add('still'); if (q.get('still') !== 'card') S.insertAdjacentHTML('beforeend', `<div class="foot">${T.url}</div>`); }
let t0 = 0; const scenes = list.map(([k, d, o]) => {
  o = o || {}; const el = document.createElement('div'); el.className = 'sc'; el.innerHTML = SC[k].html(o); S.appendChild(el);
  const its = [...el.querySelectorAll('[data-it]')], at = typeof SC[k].at === 'function' ? SC[k].at(d, o) : its.map(() => 0), x = { k, d, o, el, its, at: o.still ? its.map(() => 0) : at, a: t0 }; t0 += d; return x;
});
window.TOTAL = t0; window.SCENES = scenes.map((x) => [x.k, x.a, x.d]);
const $ = (e, s) => e.querySelector(s);
// Draws second t. Returns a text that is the same whenever the picture is the same, so still frames are not taken twice.
window.seek = function (t) {
  let sig = '';
  scenes.forEach((x, i) => {
    const on = t >= x.a && t < x.a + x.d || (i === scenes.length - 1 && t >= x.a + x.d); x.el.style.display = on ? '' : 'none'; if (!on) return;
    const u = t - x.a; sig += x.k;
    const roll = $(x.el, '.roll');
    if (roll) {
      const H = roll.parentElement.clientHeight - roll.offsetTop - 12; let y = 0;
      x.its.forEach((n, j) => {
        const p = x.at[j] === 0 ? 1 : ease((u - x.at[j]) / .3), need = Math.max(0, n.offsetTop + n.offsetHeight - H);
        n.style.opacity = p > 0 ? 1 : 0; n.style.transform = p < 1 ? `translateY(${((1 - p) * 60).toFixed(1)}px)` : '';
        if (need > y) { if (p > 0) x.its.slice(0, j).forEach((m) => { if (m.offsetTop < need - 1) m.style.opacity = Math.min(+m.style.opacity, 1 - p).toFixed(2); }); y += (need - y) * p; } sig += '|' + p.toFixed(3);
      });
      roll.style.transform = `translateY(${-y.toFixed(1)}px)`;
      // A message that would be cut by the header fades out whole (above), so nobody sees half a line.
    }
    const sh = $(x.el, '[data-shake]');
    if (sh) { // rings for .9 s, rests for .6 s; drawn at 10 steps a second
      const s = Math.floor(u * 10 + 1e-6) , r = s % 15 < 9; sh.setAttribute('transform', `rotate(${r ? (s % 2 ? 5 : -5) : 0} 180 654)`);
      $(x.el, '[data-arcs]').style.opacity = r ? 1 : .25; sig += 'h' + (r ? s % 2 : 'x');
      const dr = (s % 15) / 15; $(x.el, '[data-drop]').setAttribute('transform', `translate(0 ${(dr * dr * 290).toFixed(0)})`); sig += s % 15;
    }
    const bz = $(x.el, '[data-buzz]');
    if (bz) {
      const over = u > x.d * .52, s = Math.floor(u * 15 + 1e-6), r = !over && s % 18 < 12; bz.style.transform = r ? `translateX(${s % 2 ? 7 : -7}px) rotate(${s % 2 ? .6 : -.6}deg)` : '';
      const p = over ? ease((u - x.d * .52) / .2) : 0; $(x.el, '[data-miss]').style.cssText = `opacity:${p > 0 ? 1 : 0};transform:scale(${(1.15 - .15 * p).toFixed(3)})`;
      $(x.el, '[data-dots]').style.opacity = over ? 0 : 1; $(x.el, '.l').textContent = over ? '1:42 PM' : 'Incoming call'; sig += r ? s % 2 : 'z'; sig += p.toFixed(2);
    }
    const say = $(x.el, '[data-say]'); if (say) { const p = x.o.still ? 1 : ease((u - (x.o.short ? .1 : .5)) / .25); say.style.opacity = p > 0 ? 1 : 0; say.setAttribute('transform', `translate(0 ${((1 - p) * 40).toFixed(1)})`); sig += p.toFixed(2); }
  });
  return sig;
};
seek(0);
})();
