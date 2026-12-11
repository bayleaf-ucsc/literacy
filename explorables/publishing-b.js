// Publishing, spin B: "Which door?" (role play).
// The learner works the front desk of a fictional makerspace website. Visitors
// arrive one at a time (crawlers, agents, plain programs, people), and each must
// be sent to the door built for them: robots.txt, llms.txt, openapi.json or the
// HTML page. Every door can be peeked into; wrong doors explain themselves.
import { Explorable, h } from '../js/kit.js';

const DOORS = [
  { id: 'robots', file: 'robots.txt', since: 'about 1994', for: 'crawlers: where the site asks them not to go',
    peek: `User-agent: *
Disallow: /members/

User-agent: ExampleTrainingBot
Disallow: /

Sitemap: https://makerspace.example.edu/sitemap.xml` },
  { id: 'llms', file: 'llms.txt', since: '2024, a proposed convention', for: 'language models that look for it: what the site is, in plain text',
    peek: `# Example University Makerspace

> Tools, training and a community of makers.

## Hours
- Laser cutter: Mon–Thu 10am–6pm

## For agents and programs
- [API description](/api/openapi.json): availability
  and reservations. Requires an API key.` },
  { id: 'openapi', file: 'openapi.json', since: '2010s', for: 'programs: exact operations, no reading required',
    peek: `{
  "openapi": "3.1.0",
  "info": { "title": "Makerspace API" },
  "paths": {
    "/equipment/{id}/availability": { "get": { ... } },
    "/reservations": { "post": { ... } }
  },
  "security": [{ "apiKey": [] }]
}` },
  { id: 'html', file: 'index.html', since: '1990s', for: 'people: layout, photos, buttons',
    peek: `<header class="site-header" data-sticky="true">
  <nav class="primary-nav">... 14 menu links ...</nav>
</header>
<div class="cookie-banner">We use cookies ...</div>
<section class="hero"><h1>Make something.</h1>
<section class="carousel" data-autoplay="6000">
  <img srcset="...640w, ...1280w" alt="Students at the embroidery machine">
...` },
];

const VISITORS = [
  { kind: 'search crawler', who: 'SearchBot', says: 'May I index the pages under /members/?', door: 'robots',
    right: 'robots.txt answers this. The site asks all crawlers to stay out of /members/, though honoring the request is up to the crawler.',
    wrong: { llms: 'llms.txt describes the site for models; it does not say where crawlers may go.',
      openapi: 'openapi.json lists API operations rather than crawl permissions.',
      html: 'The crawler can already reach the page. The question is whether it should, and that answer is in robots.txt.' } },
  { kind: 'student\'s agent', who: 'An agent working for a first-year', says: 'Summarize what this makerspace offers and how to get started.', door: 'llms',
    right: 'llms.txt is a summary written for a model, taking a few hundred tokens instead of a page of markup. It is a convention, so only agents that look for it will find it.',
    wrong: { robots: 'robots.txt says where crawlers may go; it does not describe the makerspace.',
      openapi: 'The API can check availability, but "what is this place" is prose, which is what llms.txt holds.',
      html: 'It would work eventually, but the agent pays for menus, banners and scripts to find a few lines. The next exercise measures how much.' } },
  { kind: 'plain program', who: 'A Discord bot script with no LLM inside', says: 'Every five minutes, check if the laser cutter is free and post it to our club server.', door: 'openapi',
    right: 'openapi.json gives exact endpoints and fields. A plain program can call /equipment/{id}/availability with no model involved.',
    wrong: { robots: 'robots.txt asks crawlers to stay out of some paths; it cannot answer whether a machine is free.',
      llms: 'A program with no model inside can fetch the text but cannot reliably interpret free-form prose. It needs exact paths and fields.',
      html: 'Scraping the page breaks whenever the design changes, and the page lists opening hours rather than live availability.' } },
  { kind: 'person', who: 'A transfer student on their phone', says: 'I want to see what the space looks like before I visit.', door: 'html',
    right: 'The HTML page is the door for people: photos, layout, buttons, and (when built well) structure that screen readers can use.',
    wrong: { robots: 'robots.txt is for automated visitors; a person gets nothing from it.',
      llms: 'llms.txt has no photos and is not laid out for people.',
      openapi: 'A person on a phone wants photos and a readable page rather than a list of API endpoints.' } },
  { kind: 'training crawler', who: 'ExampleTrainingBot, collecting text for an AI company', says: 'May I copy the whole site to train a model?', door: 'robots',
    right: 'robots.txt refuses this bot with "Disallow: /", but the file is only a request. Well-behaved crawlers honor it, while nothing stops others from ignoring it.',
    wrong: { llms: 'llms.txt invites agents to read the site; it does not grant or refuse permission to collect it.',
      openapi: 'openapi.json describes the API; it says nothing about copying pages.',
      html: 'Pages do not carry crawl permissions. That is robots.txt\'s job, voluntary as it is.' } },
  { kind: 'your agent', who: 'Your own agent, asked to act for you', says: 'Reserve a 3D printer for me on Friday at 2pm.', door: 'openapi',
    right: 'To act, the agent needs the reservation operation in openapi.json, which it may find through llms.txt if it checks for one. Acting on your behalf also requires a credential you grant, usually an API key or a scoped token rather than your own password.',
    wrong: { robots: 'robots.txt only governs crawling; it cannot make a reservation.',
      llms: 'Close. llms.txt points to the API, but reading about reservations cannot submit one. The agent needs the operation in openapi.json.',
      html: 'Clicking through a booking form as a person would is fragile, and handing an agent your password gives it everything you can do. An API key or scoped token limits it to what you allow.' } },
];

// Visitors with a language model inside: only the two agents. The crawlers are
// plain programs, even if a training crawler's haul later feeds a model.
const MODEL_VISITORS = 2;

// The robots.txt group the learner writes once the desk closes.
const ARCHIVE_BOT = 'ExampleArchiveBot';
function checkRule(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.some(l => /user-agent:.*\S\s+(dis)?allow:/i.test(l))) return 'Put the user-agent and the rule on separate lines, the rule under it.';
  // Crawlers match their name case-insensitively (RFC 9309).
  const ua = lines.findIndex(l => /^user-agent:/i.test(l) && l.replace(/^user-agent:\s*/i, '').toLowerCase() === ARCHIVE_BOT.toLowerCase());
  if (ua < 0) return `Start a group with "User-agent: ${ARCHIVE_BOT}" (exact name, so the rule applies to that bot only).`;
  const rules = lines.slice(ua + 1).filter(l => /^(dis)?allow:/i.test(l)).map(l => l.toLowerCase().replace(/\s+/g, ''));
  if (rules.includes('disallow:/')) return '"Disallow: /" shuts the archive out of the whole site, but it may keep the public pages.';
  if (!rules.some(l => /^disallow:\/members\/?\*?$/.test(l))) return 'Add a line under it: "Disallow: /members/".';
  return null;
}

class PublishingB extends Explorable {
  static literacies = {
    read: 'Read each visitor\'s request and peek inside the four files to decide which one answers it.',
    write: 'Write a robots.txt rule that keeps a new archive crawler out of the members area only.',
    count: 'Read the six visitor briefs, estimate how many will read the site through a language model before the desk opens, then check.',
  };

  static prediction = {
    question: 'A short script with no language model inside wants to know whether the laser cutter is free right now. Which file helps it most?',
    options: [
      { label: 'llms.txt, the plain-text summary of the site',
        feedback: 'llms.txt is plain text, but it is prose written for a model to read. A script without a model can fetch it but cannot reliably interpret free-form prose; it needs exact paths, parameters and fields.' },
      { label: 'openapi.json, the formal description of the site\'s API', correct: true,
        feedback: 'Right. openapi.json is precise enough that ordinary code can use it directly, no model required. llms.txt is a proposed convention for briefing language models, and it can link to openapi.json.' },
    ],
    after: 'Below, you work the front desk: estimate how many visitors read through a language model, send each of the six to the door built for them (peek inside any door first), then answer a letter that arrives after closing by writing a robots.txt rule.',
  };

  // The guess turns on which visitors have a model inside, so agent-def is
  // re-cued at the guess; the robots.txt syntax is taught by the letter's own copy.
  static knowledge = {
    needs: { 'pub-robots': 'assumed', 'pub-llmstxt': 'assumed', 'pub-openapi': 'assumed', 'pub-html-markup': 'assumed',
      'agent-def': 'cue', 'pub-robots-syntax': 'taught-here' },
    teaches: ['pub-robots', 'pub-llmstxt', 'pub-openapi', 'pub-robots-syntax'],
  };

  static css = `
    .visitor { border-left: 4px solid var(--lit-teach); }
    .visitor .kind { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--lit-muted); }
    .visitor .who { font-weight: 600; }
    .visitor q { display: block; margin-top: 0.25rem; font-style: italic; }
    .doors { display: grid; gap: 0.5rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); margin-top: 0.6rem; }
    .door { display: flex; flex-direction: column; gap: 0.35rem; }
    .door .file { font: 600 0.95rem var(--lit-font-mono); }
    .door .for { font-size: 0.82rem; }
    .door[data-state="wrong"] { border-color: var(--lit-bad); }
    .door[data-state="right"] { border-color: var(--lit-good); background: var(--lit-work-tint); }
    .door button { align-self: flex-start; }
    details summary { cursor: pointer; font-size: 0.82rem; color: var(--lit-muted); }
    details summary:focus-visible { outline: 3px solid var(--lit-work); outline-offset: 2px; }
    details pre { margin: 0.3rem 0 0; font: 0.72rem/1.4 var(--lit-font-mono); white-space: pre-wrap; word-break: break-word;
      background: var(--lit-bg); border: 1px solid var(--lit-border); border-radius: 4px; padding: 0.4rem; }
    .fb { margin-top: 0.6rem; }
    .fb .right { color: var(--lit-good); font-weight: 600; }
    .fb .wrong { color: var(--lit-bad); font-weight: 600; }
    .log { list-style: none; padding: 0; margin: 0.6rem 0 0; font-size: 0.85rem; display: grid; gap: 0.2rem; }
    .log .mono { font-size: 0.8rem; }
    .guess button[aria-pressed="true"] { border-color: var(--lit-work); background: var(--lit-work-tint); font-weight: 600; }
    textarea { width: 100%; min-height: 4.5rem; margin-top: 0.4rem; font: 0.85rem/1.4 var(--lit-font-mono); padding: 0.4rem; border-radius: 4px;
      border: 1px solid var(--lit-border); background: var(--lit-bg); color: var(--lit-fg); }
    textarea:focus-visible { outline: 3px solid var(--lit-work); outline-offset: 2px; }
  `;

  mount(root) {
    // Saved work: the guess, the visitor at the desk, the doors tried for them,
    // first-try marks for the visitors served, and the robots.txt draft.
    const s = this.state;
    this.i = s.i ?? 0;
    this.tried = new Set(s.tried || []);
    this.log = (s.firsts || []).map((first, k) => [VISITORS[k], DOORS.find(d => d.id === VISITORS[k].door).file, first]);
    this.firstTry = this.log.filter(l => l[2]).length;
    this.solved = this.log.length > this.i;
    this.guess = s.guess ?? null;
    this.ruleOk = !!s.ruleOk;
    this.guessBox = h('div', { class: 'card guess', 'aria-live': 'polite' });
    this.writeBox = h('div');
    this.visitorBox = h('div', { class: 'card visitor', 'aria-live': 'polite' });
    this.fb = h('div', { class: 'fb', 'aria-live': 'polite' });
    this.doorBox = h('div', { class: 'doors' });
    this.logBox = h('ul', { class: 'log', 'aria-label': 'Visitors served' });
    this.doorEls = DOORS.map(d => {
      const btn = h('button', { type: 'button', onclick: () => this.send(d.id) }, `Send to ${d.file}`);
      const el = h('div', { class: 'card door' },
        h('div', { class: 'file' }, d.file),
        h('div', { class: 'for muted' }, `For ${d.for}. Since ${d.since}.`),
        h('details', {}, h('summary', {}, 'Peek inside (sample)'), h('pre', {}, d.peek)),
        btn);
      return { d, el, btn };
    });
    this.doorBox.append(...this.doorEls.map(x => x.el));
    root.append(
      h('p', { class: 'muted', style: { margin: '0 0 0.5rem', fontSize: '0.85rem' } }, 'You run the front desk of a fictional makerspace website. Simulated visitors.'),
      this.guessBox, this.visitorBox, this.fb, this.doorBox, this.logBox, this.writeBox);
    this.renderGuess();
    if (this.solved) this.showRight(false);
    this.render();
    this.renderWrite(false);
    this.finish();
  }

  persist() {
    Object.assign(this.state, { guess: this.guess, i: this.i, tried: [...this.tried], firsts: this.log.map(l => l[2]) });
    this.save();
  }

  renderGuess() {
    const list = h('ol', { style: { margin: '0.3rem 0 0', paddingLeft: '1.4rem', fontSize: '0.88rem' } }, VISITORS.map(v => h('li', {}, `${v.who} (${v.kind})`)));
    if (this.guess == null) {
      this.guessBox.replaceChildren(
        h('div', {}, h('strong', {}, 'Before the desk opens: '), 'today\'s six visitors sent ahead who they are.'),
        list,
        h('div', { style: { marginTop: '0.3rem' } }, 'How many of them will read your site through a language model?'),
        this.cue('agent-def'),
        h('div', { class: 'row', role: 'group', 'aria-label': 'Your guess', style: { marginTop: '0.4rem' } },
          [0, 1, 2, 3, 4, 5, 6].map(n => h('button', { type: 'button', onclick: () => { this.guess = n; this.persist(); this.renderGuess(); this.render(); } }, String(n)))));
      return;
    }
    const done = this.i >= VISITORS.length, off = Math.abs(this.guess - MODEL_VISITORS);
    this.guessBox.replaceChildren(list, h('div', { style: { marginTop: '0.3rem' } }, `Your guess: ${this.guess} of 6 read through a language model. `,
      done ? h('span', {}, h('strong', {}, `Actual: ${MODEL_VISITORS}, the two agents. ${off ? `Off by ${off}.` : 'Spot on.'} `),
        'The crawlers, the bot and the person read no prose through a model (a training crawler only collects text for a model built later), so llms.txt is one door among four.')
        : h('span', { class: 'muted' }, 'Checked when the desk closes.')));
  }

  renderWrite(focus = true) {
    if (this.i < VISITORS.length || this.writeBox.firstChild) return;
    const ta = h('textarea', { 'aria-label': 'Your robots.txt lines', spellcheck: 'false',
      oninput: () => { this.state.rule = ta.value; this.save(); } });
    ta.value = this.state.rule ?? 'User-agent: ';
    const msg = h('div', { 'aria-live': 'polite', style: { marginTop: '0.4rem' } });
    const accept = () => {
      ta.readOnly = true; btn.disabled = true;
      msg.replaceChildren(h('span', { class: 'right' }, 'Added to robots.txt. '), 'A well-behaved archive will now skip /members/. The rule is still only a request, and nothing stops a crawler that ignores it.');
    };
    const btn = h('button', { type: 'button', class: 'primary', onclick: () => {
      const err = checkRule(ta.value);
      if (err) { msg.replaceChildren(h('span', { class: 'wrong' }, 'Not yet. '), err); return; }
      this.ruleOk = true; this.state.ruleOk = true; this.state.rule = ta.value; this.save();
      accept();
      this.finish();
    } }, 'Add to robots.txt');
    this.writeBox.replaceChildren(h('div', { class: 'card fb' },
      h('div', {}, h('strong', {}, 'A letter arrives after closing. '), `${ARCHIVE_BOT}, a library's web archive, asks to save your public pages. Members were never asked about archiving their profile pages, so you agree to the public pages only, not /members/. Write its robots.txt lines.`),
      h('div', { class: 'muted', style: { fontSize: '0.85rem', marginTop: '0.3rem' } }, 'A group is two lines, as in the robots.txt sample above: a User-agent line naming the bot, then a Disallow line under it with the path to keep out. For example:'),
      h('pre', { class: 'mono', style: { margin: '0.3rem 0 0', fontSize: '0.8rem' } }, 'User-agent: ExampleTrainingBot\nDisallow: /'),
      ta, h('div', { class: 'row', style: { marginTop: '0.4rem' } }, btn), msg));
    if (this.ruleOk) accept();
    // "Desk closed" reads like an ending; this last step is not optional.
    else if (focus) ta.focus();
  }

  finish() {
    if (this.i >= VISITORS.length && this.ruleOk && this.guess != null) {
      this.complete('One site, four doors: robots.txt asks crawlers to stay out (honoring it is voluntary), llms.txt briefs agents that look for it, openapi.json lets programs act with credentials you grant, and the HTML page is for people. Which doors to open, and to whom, is a publisher\'s decision.');
    }
  }

  send(id) {
    const v = VISITORS[this.i];
    if (this.solved || this.tried.has(id)) return;
    this.tried.add(id);
    const door = DOORS.find(d => d.id === id);
    if (id === v.door) {
      this.solved = true;
      if (this.tried.size === 1) this.firstTry++;
      this.log.push([v, door.file, this.tried.size === 1]);
      this.showRight(true);
    } else {
      this.fb.replaceChildren(h('div', { class: 'card' }, h('span', { class: 'wrong' }, `Not ${door.file}. `), v.wrong[id], ' Try another door.'));
    }
    this.persist();
    this.render();
  }

  showRight(focus) {
    const v = VISITORS[this.i], door = DOORS.find(d => d.id === v.door);
    this.fb.replaceChildren(h('div', { class: 'card' }, h('span', { class: 'right' }, `${door.file}. `), v.right,
      h('div', { class: 'row', style: { marginTop: '0.5rem' } },
        h('button', { type: 'button', class: 'primary', onclick: () => this.next() },
          this.i === VISITORS.length - 1 ? 'Close the desk' : 'Next visitor'))));
    if (focus) this.fb.querySelector('button.primary').focus();
  }

  next() {
    this.i++;
    this.tried = new Set();
    this.solved = false;
    this.persist();
    this.fb.replaceChildren();
    this.renderGuess();
    this.render();
    this.renderWrite();
    this.finish();
  }

  render() {
    const done = this.i >= VISITORS.length;
    if (done) {
      this.visitorBox.replaceChildren(h('div', { class: 'who' }, `Desk closed. ${this.firstTry} of ${VISITORS.length} visitors sent to the right door on the first try.`),
        h('div', { class: 'muted', style: { fontSize: '0.88rem' } }, 'Each door is a plain file at a predictable URL. Publishing for agents mostly means writing one more of them.'));
    } else {
      const v = VISITORS[this.i];
      this.visitorBox.replaceChildren(
        h('div', { class: 'kind' }, `Visitor ${this.i + 1} of ${VISITORS.length}: ${v.kind}`),
        h('div', { class: 'who' }, v.who), h('q', {}, v.says));
    }
    const v = VISITORS[this.i];
    for (const { d, el, btn } of this.doorEls) {
      el.dataset.state = done ? '' : this.solved && d.id === v.door ? 'right' : this.tried.has(d.id) ? 'wrong' : '';
      btn.disabled = done || this.solved || this.tried.has(d.id) || this.guess == null;
    }
    this.logBox.replaceChildren(...this.log.map(([lv, file, first]) =>
      h('li', {}, h('span', { class: 'mono' }, file), ` for ${lv.kind}`, first ? '' : h('span', { class: 'muted' }, ' (after a wrong door)'))));
    this.status();
  }

  // Named items left; a visitor counts as served the moment the right door opens.
  status() {
    if (this.ruleOk && this.guess != null && this.i >= VISITORS.length) return;
    const rest = VISITORS.slice(this.log.length).map(v => v.kind);
    this.steps([
      { label: 'guess how many visitors read through a language model', done: this.guess != null },
      { label: rest.length > 1 ? `send the remaining visitors to their doors (${rest.join(', ')})`
          : rest.length ? `send the last visitor to their door (${rest[0]})` : 'close the desk',
        done: this.i >= VISITORS.length },
      { label: `write the robots.txt lines for ${ARCHIVE_BOT}, whose letter arrives after closing`, done: this.ruleOk },
    ]);
  }
}

customElements.define('x-publishing-b', PublishingB);
