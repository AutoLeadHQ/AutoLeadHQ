// The demo video on /try/ (try/demo-1.mp4). The words and the timing: change them here only.
// After a change: node render.mjs <dir> full-now-9x16 (about 1 minute; first npm install in .github/site-tests), look at it, copy it to try/demo-1.mp4. demo-2 is full-ask-9x16.
// The first text must be the one alhq-twilio sends: offer.test.mjs compares it with the pages.
// v = 'now' (what the product says today) or 'ask' (the greeting that asks first, site PR 28).
// To swap the greeting: render with v=ask. Only the scenes marked ASK differ.
window.STORY = {
  shop: 'Smith Heating', num: '(319) 555-0111', price: '$149', url: 'autoleadhq.com/try',
  tag: 'Example. Made-up shop and caller.',
  // Sources: alhq-twilio firstText() in daytime; /try/ on main (now) and on claude/first-shop-wording (ask).
  text: ["Hi, this is Smith Heating. Sorry we missed your call. ", "What's going on, and what's the address?", " We'll get back to you. If anyone's in danger, call 911. Reply STOP to opt out."],
  chat: [['them', 'Water heater is making a loud banging noise. Still have hot water'], ['us', "Banging in the water heater, got it. What's the address?"], ['them', '1420 Example St']],
  greeting: 'Thanks for calling Smith Heating. Sorry we missed you. … Can we text you at this number about your call? Say yes or press 1.',
  alert: { now: 'Missed call from (319) 555-0111 - AutoLeadHQ texted them back. Their replies will come to you here.',
           ask: 'Missed call from (319) 555-0111. Please call them back. We asked if we may text them. If they say yes, their answers come to you here.' },
};
// [scene, seconds, options]
window.CUTS = {
  full: {
    now: [['house', 4], ['ring', 3.6], ['text', 6.4], ['chat', 7], ['owner', 7], ['back', 4], ['price', 4.5], ['wait', 4.5], ['end', 3]],
    ask: [['house', 3.2], ['ring', 3], ['ask', 5.8], ['text', 5], ['chat', 6.4], ['owner', 6.6], ['back', 3.4], ['price', 4.2], ['wait', 4.4], ['end', 3]],
  },
  short: {
    now: [['house', 2.2, { short: 1 }], ['text', 3.2, { short: 1 }], ['owner', 4, { short: 1 }], ['back', 1.9, { short: 1 }], ['end', 3.7, { short: 1 }]],
    ask: [['house', 1.8, { short: 1 }], ['ask', 3.3, { short: 1 }], ['text', 2.1, { short: 1 }], ['owner', 3, { short: 1 }], ['back', 1.6, { short: 1 }], ['end', 3.2, { short: 1 }]],
  },
};
// Big line, small line. Written to be enough on their own, with the sound off.
window.CAP = {
  house: ["You're under a house.", 'Your phone rings.'], ring: ["You can't pick up.", 'It rings out.'],
  ask: ['We ask the caller:', 'can we text you?'], text: ['The caller gets', 'a text.'],
  chat: ['They text back.', 'Not everyone does.'], owner: ['The job lands', 'on your phone.'],
  back: ['You call back', 'and book the job.'],
};
window.CAPSHORT = { house: ["You can't pick up", 'the phone.'] };
window.POSTER = { now: ['Missed a call?', 'We text them back.'], ask: ['Missed a call?', 'We offer a text.'] };
