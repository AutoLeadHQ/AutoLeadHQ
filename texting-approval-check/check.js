// Would a phone carrier turn this shop's website down for business texting?
// Plain rules, no network: the page and the tests hand in the text of the shop's pages.
// Rules checked against Twilio's own pages on December 22, 2026 (each result links the page it comes from).
const DOC = 'https://www.twilio.com/docs/';
const BUSINESS_INFO = DOC + 'messaging/compliance/a2p-10dlc/collect-business-info';
const err = (n) => DOC + 'api/errors/' + n;

const FREE_MAIL = /^(gmail|googlemail|yahoo|ymail|aol|hotmail|outlook|live|msn|icloud|me|mac|comcast|att|sbcglobal|bellsouth|verizon|charter|cox|frontier|centurylink|proton|protonmail|gmx|mail)\.(com|net|me)$/;
const SHARED_HOST = /(^|\.)(wixsite\.com|godaddysites\.com|squarespace\.com|square\.site|wordpress\.com|weebly\.com|webflow\.io|business\.site|sites\.google\.com|jimdosite\.com|vercel\.app|netlify\.app|pages\.dev|github\.io)$/;
const SOCIAL = /(^|\.)(facebook|instagram|linkedin|yelp|nextdoor|google|angi|thumbtack)\.com$/;

export const clean = (t) => String(t ?? '').replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015]/g, '-').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u200b\u00ad\ufeff]/g, '').replace(/[ \t]+/g, ' ');
const sentences = (t) => clean(t).split(/(?<=[.!?])["')\]]*\s+|\n+/).map((s) => s.trim()).filter(Boolean);
const short = (s) => (s.length > 220 ? s.slice(0, 217) + '...' : s);

export function hostOf(url) {
  try { return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(String(url).trim()) ? String(url).trim() : 'https://' + String(url).trim()).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; }
}
const validHost = (h) => /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(h);
const domainOf = (h) => (SHARED_HOST.test(h) ? h : h.split('.').slice(-2).join('.'));
export const sameDomain = (a, b) => { const x = hostOf(a), y = hostOf(b); return Boolean(x && y) && domainOf(x) === domainOf(y); };

// "Smith's Heating & Air, LLC" and "SMITHS HEATING AND AIR" are the same name to a person
const SUFFIX = /\b(llc|l l c|inc|incorporated|corp|corporation|co|company|ltd|limited|pllc|lp|llp|pc)\b/g;
const flat = (t) => ' ' + clean(t).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/'/g, '').replace(/&|\+/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const core = (n) => flat(n).replace(SUFFIX, ' ').replace(/\s+/g, ' ').trim();
const says = (text, name) => { const n = core(name); return n.length > 2 && flat(text).replace(SUFFIX, ' ').replace(/\s+/g, ' ').includes(` ${n} `); };

// ---------- What the carriers look for in the words ----------
const MOBILE = /\b(mobile|cell|cellular|phone numbers?|telephone numbers?|sms|text(ing)?[- ]messag\w*|text consent|texting|opt[- ]?in|messaging)\b/i;
const PASSES_ON = /\b(shar(e|es|ed|ing)|disclos(e|es|ed|ing)|transferr?(ed|ing)?|provided|given|passed)\b/i;
const NOT_SHARED = /\b(no|not|never|nor|neither|cannot|\w+n't)\b[^.]{0,140}?\b(shar(e|es|ed|ing)|disclos(e|es|ed|ing)|transferr?(ed|ing)?|provided|given|passed)\b/i;
const OUTSIDERS = /\b(third[- ]part(y|ies)|affiliates?|anyone|any ?one else|other (compan(y|ies)|business(es)?|organi[sz]ations?)|outside (compan|organi[sz]ation|part)\w*|external (organi[sz]ation|compan|part)\w*|lead generators?)\b/i;
const plainNo = (s) => s.replace(/\bnot limited to\b/gi, 'including');

// "We do not sell your data, but we share mobile numbers" is two statements: a "not" counts only in its own half.
const halves = (s) => s.split(/\s*;\s*|,?\s*\b(?:but|however|although|though|yet|while|and(?= (?:we|may|will|do|can)\b))\b\s*/i);
const MOBILE_NUMBER = /\b(mobile|cell|cellular|phone|telephone)( phone)? (numbers?|information|info|data)\b|\b(sms|text(ing)?|opt[- ]?in)( messag\w*)? (consent|opt[- ]?in|data|information)\b/i;
const GIVES = new RegExp(PASSES_ON.source + '|\\b(sell(s|ing)?|sold|rent(s|ed|ing)?|trad(e|es|ed|ing)|giv(e|es|en|ing)|releas(e|es|ed|ing))\\b', 'i');
const NOT_GIVEN = new RegExp("\\b(no|not|never|nor|neither|cannot|without|\\w+n't)\\b[^.]{0,140}?(" + GIVES.source + ')', 'i');
// Work a phone, payment or scheduling company does for the shop, or the law
const FOR_THE_WORK = /\b(deliver|provid(e|es|ing) (our|the|you|us|these|this|services?|support)|process|perform|help|assist|run|send|host|bill|pay|schedul|support|maintain|operat|complet|fulfil|law|legal|court|required|on our behalf|services? (to|for) us|work for us)\w*/i;
const FOR_ADS = /\b(market|promot|advertis|offer|sell)/i;
// "..., except mobile numbers" or "mobile numbers are excluded". Leaving out only some customers doesn't count.
const KEEPS_MOBILE_OUT = /\b(except|exclud\w*|other than|apart from)\b[^.]*\b(mobile|cell|phone|text|sms|opt[- ]?in)\b|\b(mobile|cell|phone|text|sms|opt[- ]?in)\b[^.]*\b(is|are) excluded\b/i;
// "We never share it, except for marketing" is a yes to marketing
const NO_BUT_ADS = /\b(except|unless|other than|apart from|aside from)\b(?:(?!\b(no|not|never|\w+n't)\b)[^.])*\b(market|promot|advertis|offer)/i;
// A plain statement that mobile numbers go to others: for ads, for their own use, or with no reason given ("... with affiliates."). Passing them to a payment or phone company is fine.
export const sharesMobile = (text) => sentences(text).find((raw) => halves(plainNo(raw)).some((h) => {
  const to = h.match(OUTSIDERS) ?? h.match(/\bpartners?\b/i);
  return to && MOBILE_NUMBER.test(h) && GIVES.test(h) && (NOT_GIVEN.test(h) ? NO_BUT_ADS.test(h) : !KEEPS_MOBILE_OUT.test(h))
    && (FOR_ADS.test(h) || !FOR_THE_WORK.test(h));
})) || null;

export function notSharedLine(text) {
  const all = sentences(text).map((s) => [s, plainNo(s)]);
  // The promise itself has to be about mobile numbers, or point back at them: "...; this information will not be shared"
  const promise = (h, i, hs) => NOT_SHARED.test(h) && OUTSIDERS.test(h) && (MOBILE.test(h) || (i > 0 && MOBILE.test(hs[i - 1]) && /\b(it|them|they|this|these|that|those)\b/i.test(h)));
  const hit = all.find(([raw, s]) => halves(s).some(promise) && !sharesMobile(raw));
  if (!hit) return null;
  return { text: hit[0], unlessConsent: /\b(without|unless|except with|absent)\b[^.]{0,40}\b(consent|permission|agree\w*)\b/i.test(hit[1].replace(/consent (is|are|will|and)/gi, '')) };
}
const generalNo = (text) => sentences(text).find((s) => /\b(no|not|never|\w+n't)\b[^.]{0,80}\b(shar|sell|sold|rent|disclos|trade)/i.test(plainNo(s)) && !MOBILE.test(s)) || null;
// "We may share your information with our partners to offer you promotions"
export const sharesForAds = (text) => sentences(text).find((raw) => {
  return halves(plainNo(raw)).some((s) => PASSES_ON.test(s) && !NOT_SHARED.test(s) && !/user content/i.test(s) && /\b(third[- ]part|partner|affiliate|sponsor|advertiser|other compan|group of compan)/i.test(s) && /\b(market|promot|advertis|offer you|group of compan)/i.test(s) && !/\bexcept\b[^.]*\b(mobile|text|sms|phone)/i.test(s));
}) || null;

const FREQUENCY = [/\b(messag(e|es|ing)|msgs?|texts?|sms)( messag(e|es|ing))? frequency\b/i, /\bfrequency of (our |the |these |your )?(messag|text|sms)/i,
  /\b\d+ ?(to|-)? ?\d* (text |sms )?(messages?|msgs?|texts?)\b[^.]{0,30}\b(per|a|each|every)\b/i, /\bhow (often|many) (we (will )?(text|message)|(texts|messages))\b/i, /\bnumber of (texts|messages|text messages)[^.]{0,40}\b(depends|varies|vary)\b/i];
const RATES = [/\b(messag(e|es|ing)|msgs?|texts?|sms)\s*(and|&|\/|or|\+)\s*data (rates?|charges?|fees?)\b/i, /\b(standard|normal|regular) (messag|text|sms|carrier)[^.]{0,40}\b(rates?|charges?|fees?)\b/i];
const STOP = /\b(reply|replying|text|texting|send|sending|respond|responding|type)\b[^.\n]{0,25}\bstop\b/i;
const HELP = /\b(reply|replying|text|texting|send|respond|type)\b[^.\n]{0,40}\bhelp\b/i;
const any = (list, t) => list.some((r) => r.test(clean(t)));
const LEFTOVER = /\[(your|insert|company|business|e-?mail\]|phone|address|name|date|website|state|city|shop)[^\]\n]{0,30}\]?|\{\{[^}]{1,30}\}\}|\blorem ipsum\b|\byour (company|business) name\b(?! and)|\bexample\.com\b/i;
const DEAD = /\b(under construction|coming soon|this domain (is|may be) for sale|buy this domain|domain (has )?expired|parked (free|domain)|site (is )?not published|account suspended|launching soon)\b/i;
const PHONE = /(?:\+?1[\s.-]*)?\(?[2-9]\d{2}\)?[\s.-]*\d{3}[\s.-]*\d{4}(?!\d)/;

// ---------- The check ----------
// shop: { legal, shown, site, email, phone, address }
// home, privacy, terms: { url, text, opened: true | false | null (not tried), landed (address after redirects), why }
// level: stop = likely turned down, fix = can slow it down, ok, ask = couldn't tell
export function checkSite({ shop = {}, home = {}, privacy = {}, terms = {} } = {}) {
  const out = [], add = (id, level, title, more = {}) => out.push({ id, level, title, ...more });
  const host = hostOf(shop.site || home.url), site = clean(home.text), name = shop.shown || shop.legal || 'your shop';
  // One page can hold both, whichever link it sits under
  if (!clean(privacy.text).trim() && privacy.opened !== false && /privacy (policy|notice)/i.test(clean(terms.text)) && /\b(collect|personal(ly)? )/i.test(terms.text)) privacy = { ...terms, both: true };
  if (!clean(terms.text).trim() && terms.opened !== false && !terms.url && /\bterms (and|&|of) \w+/i.test(clean(privacy.text)) && /(terms and|terms of|terms &)/i.test(clean(privacy.text).slice(0, 200))) terms = { ...privacy, both: true };
  const p = clean(privacy.text), t = clean(terms.text), hasP = p.trim().length > 60, hasT = t.trim().length > 60;

  // 1. The site opens and is a real site
  if (!validHost(host)) add('opens', 'stop', "There's no working website address", { why: 'The carriers open the website to see that the business is real.', how: 'Put up a simple site with your name, what you do, your phone number and your address. One page is enough to start.', doc: err(30891) });
  else if (home.opened === false) add('opens', 'stop', `${host} doesn't open`, { why: home.why || 'A site that is down, expired or behind a login is turned down.', how: 'Open it on a phone that is not on your Wi-Fi. If it fails, ask whoever hosts it to fix it before you register.', doc: err(30891) });
  else if (home.landed && !sameDomain(home.landed, host) && hostOf(home.landed)) add('opens', 'stop', `${host} sends people to ${hostOf(home.landed)}`, { why: 'A web address that ends up on another name is turned down.', how: `Give the carriers the address people really land on, or make ${host} open by itself.`, doc: BUSINESS_INFO });
  else if (DEAD.test(site)) add('opens', 'stop', 'The site looks unfinished or parked', { quote: site.match(DEAD)[0], why: 'Parked, for-sale and "coming soon" sites are turned down.', how: 'Publish the real site first.', doc: BUSINESS_INFO });
  else if (home.opened !== true) add('opens', 'ask', "We didn't open the site", { how: `Open ${host} in a private window, so you see what a stranger sees. It has to load without a password.`, doc: BUSINESS_INFO });
  else add('opens', 'ok', 'The site opens');
  if (validHost(host) && SOCIAL.test(host)) add('own-site', 'fix', 'This is a profile, not your own website', { why: "A public profile can work, but you can't add a privacy page and terms to it.", how: 'Set up a one-page site and put the two pages on it.', doc: 'https://www.twilio.com/en-us/blog/insights/best-practices/improving-your-chances-of-a2p10dlc-registration-approval' });

  // 2. The name on the site is the registered name
  const seen = site + '\n' + p + '\n' + t;
  if (!shop.legal) add('name', 'ask', "We don't have your legal name", { how: 'Take it word for word from the letter the IRS sent with your EIN (CP 575 or 147C), with the LLC or Inc. at the end.', doc: BUSINESS_INFO });
  else if (!site.trim()) add('name', 'ask', "We couldn't look for your legal name on the home page", { how: `Check that the bottom of your home page says "${shop.legal}".`, doc: BUSINESS_INFO });
  else if (flat(site).includes(flat(shop.legal))) add('name', 'ok', 'Your legal name is on the home page');
  else if (says(site, shop.legal)) add('name', 'fix', 'Your name is there, but not exactly as registered', { why: 'The reviewer compares the website with the name on your IRS letter.', how: `Put this in the footer: "© ${new Date().getFullYear()} ${shop.legal}".`, doc: BUSINESS_INFO });
  else if (says(seen, shop.legal)) add('name', 'fix', 'Your legal name is only on a policy page', { why: 'Reviewers start at the home page.', how: `Put this in the footer: "© ${new Date().getFullYear()} ${shop.legal}".`, doc: BUSINESS_INFO });
  else add('name', 'stop', "Your legal name isn't on the site", { why: 'The website has to belong to the business you register.', how: `If you go by another name, tie the two together in the footer: "${shop.shown && core(shop.shown) !== core(shop.legal) ? shop.shown + ' is a trade name of ' + shop.legal : '© ' + new Date().getFullYear() + ' ' + shop.legal}".`, doc: BUSINESS_INFO });

  // 3. Privacy page: there, open, names the shop
  const readP = () => add('privacy', 'ask', "We couldn't read your privacy page", { how: 'Paste its text and check again. If the page is empty for visitors, that has to be fixed first.', doc: err(30908) });
  if (privacy.opened === false) add('privacy', 'stop', "The privacy page doesn't open", { why: privacy.why || 'It has to open for anyone, without a login.', how: 'Fix the link in your footer, then open it in a private window.', doc: err(30908) });
  else if (!hasP) { if (privacy.url) readP(); else add('privacy', 'stop', 'There is no privacy page', { why: 'Every registration needs a link to one.', how: 'Post the privacy page below and link it in your footer.', doc: err(30908) }); }
  else if (!/privacy/i.test(p)) add('privacy', 'stop', "The page you gave doesn't look like a privacy policy", { why: 'A link that opens the home page or the terms is turned down.', how: 'Link the privacy page itself.', doc: err(30908) });
  else add('privacy', 'ok', privacy.both ? 'There is a privacy policy (on the same page as your terms)' : 'There is a privacy page');
  if (hasP) {
    if (![shop.legal, shop.shown].some((n) => n && says(p, n))) add('privacy-name', 'stop', "The privacy page doesn't name your business", { why: 'It has to name the business that registers, not only the company that built the site.', how: `Start it with: "This policy covers ${shop.legal || name}".`, doc: err(30981) });
    const line = notSharedLine(p), ads = sharesForAds(p), gives = sharesMobile(p), said = generalNo(p);
    if (line && !line.unlessConsent) add('not-shared', 'ok', "It says mobile numbers aren't shared", { quote: short(line.text) });
    else if (line) add('not-shared', 'fix', 'It says mobile numbers can be shared if people agree', { quote: short(line.text), why: 'Carriers want a plain no.', how: 'Take out the "without your consent" part, or use the sentence below.', doc: err(30932) });
    else add('not-shared', 'stop', "It doesn't say that mobile numbers aren't shared", { ...(said ? { quote: short(said) } : {}), why: said ? 'Your page has a general promise, but reviewers look for one that names mobile numbers and texting consent.' : 'Twilio calls this missing sentence a major reason for a no.', how: 'Add the text-message section below. It has the sentence.', doc: err(30932) });
    // Our own section can't make this right: the old sentence has to go
    if (gives) add('ads', 'stop', 'It says mobile numbers go to other companies', { quote: short(gives), why: 'One sentence like this undoes a good one somewhere else on the page.', how: "Delete it, if that's not what you do. If you do share numbers for ads, expect a no until you stop.", doc: err(30932) });
    else if (ads && !line) add('ads', 'stop', 'It says you share information with partners or for ads', { quote: short(ads), why: 'Without an exception for mobile numbers, this reads as if you pass them on.', how: "If it isn't true, delete the sentence. If it is, add: \"This never includes mobile numbers or consent to get texts.\"", doc: err(30932) });
    for (const [id, test, what, how] of [
      ['frequency', any(FREQUENCY, p), 'how often you text', 'Add: "Message frequency varies with your request."'],
      ['rates', any(RATES, p), 'that message and data rates may apply', 'Add: "Message and data rates may apply."'],
    ]) {
      if (test) add(id, 'ok', `It says ${what}`);
      else add(id, 'stop', `It doesn't say ${what}`, { why: any(id === 'rates' ? RATES : FREQUENCY, t) ? 'Your terms say it, but the privacy page has to say it too.' : 'The privacy page has to say it.', how, doc: BUSINESS_INFO });
    }
    if (STOP.test(p) && HELP.test(p)) add('stop-help', 'ok', 'It tells people about STOP and HELP');
    else add('stop-help', 'fix', `It doesn't tell people about ${STOP.test(p) ? 'HELP' : HELP.test(p) ? 'STOP' : 'STOP and HELP'}`, { why: 'People must know how to get out of your texts.', how: 'Add: "Reply STOP to stop. Reply HELP for help."', doc: err(30924) });
  }

  // 4. Terms: there, open, on the same website
  if (terms.opened === false) add('terms', 'stop', "The terms page doesn't open", { why: terms.why || 'It has to open for anyone, without a login.', how: 'Fix the link in your footer, then open it in a private window.', doc: err(30882) });
  else if (!hasT && !terms.url) add('terms', 'stop', 'There is no terms page', { why: 'Every registration needs a link to one, on the same website.', how: 'Post the terms page below and link it in your footer.', doc: BUSINESS_INFO });
  else {
    if (terms.url && validHost(host) && !sameDomain(terms.url, host)) add('terms', 'stop', `The terms are on ${hostOf(terms.url) || 'another site'}, not on ${host}`, { why: 'They have to be on the same website as the business.', how: `Post them on ${host} as a normal page.`, doc: BUSINESS_INFO });
    else if (!hasT) add('terms', 'ask', "We couldn't read your terms page", { how: 'Paste its text and check again.', doc: err(30882) });
    else add('terms', 'ok', terms.both ? 'There are terms (on the same page as your privacy policy)' : 'There is a terms page');
    if (hasT && !(any(RATES, t) && STOP.test(t))) add('terms-texting', 'fix', "The terms don't cover your texts", { why: 'Reviewers can ask for it: what you text about, how often, rates, STOP and HELP.', how: 'Add the text-message part of the terms below.', doc: err(30924) });
    const mob = hasT && !terms.both && sharesMobile(t);
    if (mob) add('terms-shared', 'stop', 'The terms say mobile numbers can be shared', { quote: short(mob), why: 'One sentence like this undoes a good privacy page.', how: 'Delete it.', doc: err(30932) });
  }

  // 5. Small things that make a reviewer doubt the business
  const left = [p, t].map((x) => x.match(LEFTOVER)?.[0]).find(Boolean);
  if (left) add('leftover', 'fix', 'A blank was never filled in', { quote: left, why: 'It shows the page was copied and never read.', how: 'Fill it in or delete it.', doc: BUSINESS_INFO });
  if (site.trim()) {
    const phone = PHONE.test(site), addr = /\b\d{5}(-\d{4})?\b/.test(site) || /\b(street|st|avenue|ave|road|rd|drive|dr|hwy|highway|blvd|lane|ln|way|suite|ste|po box)\b\.?/i.test(site);
    if (phone && addr) add('contact', 'ok', 'Your phone number and address are on the site');
    else add('contact', 'fix', `The site doesn't show ${phone ? 'an address' : addr ? 'a phone number' : 'a phone number or an address'}`, { why: 'Reviewers use it to match the site with your registration.', how: 'Put your phone number and mailing address in the footer.', doc: BUSINESS_INFO });
  }
  const mail = String(shop.email ?? '').trim().toLowerCase(), at = mail.split('@')[1] ?? '';
  if (!/^[^@\s]+@([a-z0-9-]+\.)+[a-z]{2,}$/.test(mail)) add('email', 'ask', "We don't have a work email", { how: `Best is one at your own website, like office@${validHost(host) && !SOCIAL.test(host) && !SHARED_HOST.test(host) ? domainOf(host) : 'yourshop.com'}.`, doc: err(30881) });
  else if (FREE_MAIL.test(at)) add('email', 'fix', `${at} is a free email address`, { why: "It isn't turned down every time for a small private company, but it's a weak spot, and some checks want an address at your own website.", how: `Make one at your own website${validHost(host) && !SOCIAL.test(host) && !SHARED_HOST.test(host) ? `, like office@${domainOf(host)}` : ''}, and check that it gets mail.`, doc: err(30800) });
  else if (validHost(host) && !sameDomain(at, host)) add('email', 'fix', `Your email is at ${at}, your website is ${host}`, { why: "A reviewer can't tell that both are yours.", how: `Use an address at ${domainOf(host)} if you can.`, doc: err(30800) });
  else add('email', 'ok', 'Your email is at your own website');

  const n = (l) => out.filter((r) => r.level === l).length;
  return { results: out, stops: n('stop'), fixes: n('fix'), asks: n('ask'), verdict: n('stop') ? 'stop' : n('ask') ? 'ask' : n('fix') ? 'fix' : 'ok' };
}

// ---------- The missing text ----------
// theyText, form, askOnCall, missedAsk, missed = the ways people come to get texts. ads = the site uses visitor counters or ads. via = texting company.
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' or ' + a.at(-1));
function facts(s) {
  const legal = String(s.legal || s.shown || '[your legal business name]').trim(), shown = String(s.shown || '').trim();
  const contact = [s.phone && `call ${s.phone}`, s.email && `email ${s.email}`].filter(Boolean).join(' or ') || '[your phone number or email]';
  const start = [s.theyText && 'text us first', s.form && 'tick the box for texts on our website form', s.askOnCall && 'say yes when we ask on the phone', s.missedAsk && 'call us, reach our greeting and say yes or press 1 when our greeting asks', s.missed && "call us and we can't pick up"].filter(Boolean);
  return { legal, who: shown && core(shown) !== core(legal) ? `${legal}, also known as ${shown},` : legal, shown: shown || legal, contact, start: list(start.length ? start : ['agree to get texts from us']), site: hostOf(s.site) || '[your website]' };
}
export function textSection(s) {
  const f = facts(s);
  return `Text messages

You get texts from ${f.shown} only if you ${f.start}. We text about the job you contacted us about: what's wrong, your address, when to call or visit, and updates on the work.

Message frequency varies with your request. Message and data rates may apply. Reply STOP to stop. Reply HELP for help, or ${f.contact}.

No mobile information will be shared with third parties or affiliates for marketing or promotional purposes. We never sell or share your mobile number, or your consent to get texts, with anyone for their own use. The companies that run our phones, texts and scheduling handle them only to do that work for us.`;
}
export function privacyPage(s, date = new Date()) {
  const f = facts(s), day = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  return `Privacy Policy

Last updated ${day}

This policy covers ${f.who} and the website ${f.site}. It says what we collect, why, and who sees it.

What we collect

When you call, text, email or fill in a form, we get what you tell us: your name, phone number, email, address and what you need done.${s.ads ? ' Our website also uses tools that count visits or show ads. They can use cookies and see your device and the pages you open.' : ' Like most websites, ours can also record basic details about a visit, such as the type of device and the pages opened.'}

How we use it

We use it to answer you, plan and do the work, send estimates and bills, and keep the records the law asks for.

Who sees it

We do not sell your information. We share it only with people and companies that help us do the work you asked for, such as our phone, scheduling and payment services, or when the law requires it.

${textSection(s)}

Your choices

You can ask us to show, correct or delete what we have about you. ${f.contact[0].toUpperCase() + f.contact.slice(1)}.${s.address ? `\n\nContact\n\n${f.legal}, ${s.address}` : ''}
`;
}
export function termsPart(s) {
  const f = facts(s);
  return `Text message terms

Who texts you: ${f.shown}.
What about: the job you contacted us about, such as questions about the problem, your address, scheduling and updates.
How it starts: you ${f.start}. Agreeing to texts is never required to hire us.
How often: message frequency varies with your request.
Cost: message and data rates may apply.
Stop: reply STOP at any time. You get one last text that confirms it.
Help: reply HELP, or ${f.contact}.
Phone carriers are not liable for texts that arrive late or not at all.
Our Privacy Policy on ${f.site} says how we handle your information. Mobile numbers are not shared for marketing.`;
}
export function termsPage(s, date = new Date()) {
  const f = facts(s), day = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  return `Terms and Conditions

Last updated ${day}

These terms cover the website ${f.site} and text messages from ${f.who.replace(/,$/, '')}.

Using this website

The website describes our services. Prices, dates and the exact work are agreed with you directly, not by this website. In an emergency, such as a gas smell, fire or a carbon monoxide alarm, leave the building and call 911.

${termsPart(s)}

Contact

${f.legal}${s.address ? ', ' + s.address : ''}. ${f.contact[0].toUpperCase() + f.contact.slice(1)}.
`;
}
