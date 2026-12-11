// Retention, spin A: an instrument. One message's data path, six hops, under
// three provider settings (ordinary, ZDR, ZOA), a client-history switch and a
// time scrubber. The learner reads every hop and watches which copies stay
// readable, by whom, and for how long. Retention and access are separate axes:
// ZOA (an access property) implies ZDR (a retention property), not the reverse.
import { Explorable, h } from '../js/kit.js';

const HOPS = [
  ['device', 'Your device'],
  ['client', 'Client app'],
  ['gateway', 'Provider gateway'],
  ['host', 'Model host'],
  ['logs', 'Logs'],
  ['train', 'Training pipeline'],
];

const SETTINGS = [
  ['ordinary', 'Ordinary', 'The provider handles plain text and keeps copies under its own terms. Content is already kept.'],
  ['zdr', 'ZDR', 'A promise, backed by contract and configuration. The provider still handles plain text, so a policy change or a logging build could start keeping it.'],
  ['zoa', 'ZOA', 'Hardware architecture, shown here in one form. Content is decrypted only inside attested hardware. Attestation proves which code is running, though confirming that the code keeps nothing still requires reviewing it. A build that logs would produce a different measurement, so a client checking against approved code would refuse to send to it.'],
];

const TIMES = [['while answering', 0], ['1 day later', 1], ['1 week later', 7], ['1 year later', 365]];

const BADGE = {
  yours: 'your copy', keeps: 'keeps content', maybe: 'may keep, by terms', sees: 'reads in flight', meta: 'metadata only',
  cipher: 'ciphertext only', enclave: 'sealed enclave', none: 'nothing',
};
const PAST = { sees: 'read in flight, now gone', cipher: 'carried ciphertext, now gone', enclave: 'sealed enclave, now gone' };

// Each hop: s (state), keep (days a readable copy lasts), text (what happens there).
function path(setting, history) {
  const device = { s: 'yours', keep: Infinity, text: setting === 'zoa'
    ? 'Before sending, your client checks an attestation (a hardware-signed proof of what code the enclave runs) against code it has approved, and encrypts your message to that enclave. Your own copy stays with you.'
    : 'Your message sits in your browser or app. You control this copy, as does anyone with your unlocked device.' };
  const clientKeeps = { s: 'keeps', keep: Infinity };
  const P = {
    ordinary: {
      client: history
        ? { ...clientKeeps, text: 'The client saves your conversation on its servers, unencrypted, so you can come back to it. Whoever administers that database can read it, until you delete it. (Some clients encrypt history with a key only you hold; this one does not.)' }
        : { s: 'sees', keep: 0, text: 'This client keeps no history. It passes your message along in plain text and discards it.' },
      gateway: { s: 'sees', keep: 0, text: 'The provider\'s front door receives your message in plain text, scans it (abuse filters) and counts tokens for billing.' },
      host: { s: 'sees', keep: 0, text: 'GPUs compute on your message in plain text. Staff with access to these machines could, in principle, inspect it.' },
      logs: { s: 'keeps', keep: 30, text: 'A copy of prompt and reply is logged, here for 30 days of abuse review (an illustrative window; some terms keep longer). Retained data can leak, be subpoenaed, or be read by staff.' },
      train: { s: 'maybe', keep: Infinity, text: 'Depending on the terms and your settings, the conversation may become training data, or may not, so this hop is not counted as a definite copy. If it is used, a copy may sit in a training corpus and the model\'s weights are shaped by it; someone recovering your exact words from the weights is a different, rarer thing. Either way you would be an unintended contributor to someone else\'s next model.' },
    },
    zdr: {
      client: history
        ? { ...clientKeeps, text: 'ZDR applies only to the provider. This client still saves your history unencrypted, so its administrator can read it. BayLeaf Chat works this way, with ZDR at the inference layer only.' }
        : { s: 'sees', keep: 0, text: 'This client passes your message on in plain text without saving it.' },
      gateway: { s: 'sees', keep: 0, text: 'Still receives plain text, and may still scan it as it passes. Keeps only metadata: model, token counts, timestamps.' },
      host: { s: 'sees', keep: 0, text: 'Still computes on plain text. ZDR covers only what is stored afterward; the provider can still see your message while answering it.' },
      logs: { s: 'meta', keep: 0, text: 'Metadata only. No prompt or completion content is written down, so stored content cannot leak later. The metadata itself (which model, when, how many tokens, often which account) is kept, and can be sensitive.' },
      train: { s: 'none', keep: 0, text: 'No content was kept, so there is no stored copy to train on.' },
    },
    zoa: {
      client: history
        ? { ...clientKeeps, text: 'This client decrypts your history and stores it readably, so the ZOA boundary stops here and whoever runs this client\'s database can read this copy. (A client could instead store history encrypted with a key only you hold; this one does not.)' }
        : { s: 'cipher', keep: 0, text: 'The client encrypted on your device and keeps nothing server-side, so it only ever relays ciphertext.' },
      gateway: { s: 'cipher', keep: 0, text: 'Carries ciphertext it cannot decrypt (BayLeaf Sealed works this way). It can still see metadata such as size and timing.' },
      host: { s: 'enclave', keep: 0, text: 'Decrypts only inside the attested enclave. The operator has no technical means to read memory there, as far as the hardware\'s guarantees hold.' },
      logs: { s: 'meta', keep: 0, text: 'Nothing readable can be logged, because the operator never held the plain text. Metadata such as size and timing is still visible and can be kept.' },
      train: { s: 'none', keep: 0, text: 'Nothing to train on.' },
    },
  };
  return { device, ...P[setting] };
}

const readableAt = (hop, days) => (hop.s === 'sees' && days === 0) || (hop.s === 'keeps' && hop.keep >= days);
// Conditional copies (training, if the terms allow it) are shown apart, never counted as definite.
const maybeAt = hop => hop.s === 'maybe';

// The hops whose story changes under each non-ordinary setting: reading them is part of the work.
const CHANGED = { zdr: ['logs', 'train'], zoa: ['gateway', 'host'] };

// The estimate: ordinary setting, history on, one week later.
const WEEK_COUNT = HOPS.filter(([id]) => id !== 'device' && readableAt(path('ordinary', true)[id], 7)).length;

// The privacy notice the learner composes, for ZDR providers plus saved history.
const NOTICE = [
  { id: 'a', options: [
    ['keep no copy of', null],
    ['never see', 'ZDR providers still receive and compute on plain text. They keep no copy; they do see it in flight.'],
    ['cannot read', 'Only a ZOA design removes the means to read. ZDR is about what is kept.'],
  ] },
  { id: 'b', options: [
    ['our administrator can read your saved history', null],
    ['nobody can read your saved history', 'The client keeps that history in plain text, and whoever runs its database can read it.'],
    ['your saved history falls under the same promise', 'ZDR applies only to the model providers. The client\'s saved history sits outside that promise.'],
  ] },
];

class RetentionA extends Explorable {
  static literacies = {
    read: 'Read what happens to one message at each of six hops, then at the hops that change under ZDR and ZOA.',
    write: 'Compose an honest one-sentence privacy notice for a service with ZDR providers and saved history.',
    count: 'Estimate how many hops still hold a readable copy a week later, then scrub time and count them.',
  };

  static prediction = {
    question: 'A model provider promises zero data retention (ZDR). While the model is answering your message, could the provider\'s staff read it?',
    options: [
      { label: 'No; ZDR means nobody sees it', correct: false,
        feedback: 'ZDR is a retention promise that nothing is stored. Your message still arrives in plain text and is computed on in plain text, so the provider could scan it in flight, or quietly start keeping it.' },
      { label: 'Yes; it still passes through their systems readably', correct: true,
        feedback: 'ZDR covers only what is kept afterward. Removing the operator\'s means to read content in flight requires a zero operator access (ZOA) design.' },
    ],
    after: 'Follow one message through six hops: make the estimate; read all six hops, including the ones marked "changed" while ZDR and then ZOA is selected; scrub time to a week or later; flip the client history switch; then publish an honest privacy notice.',
  };

  static knowledge = {
    needs: {
      'ret-zdr': 'assumed', 'ret-zoa': 'assumed', 'ret-metadata': 'assumed', 'ret-attestation': 'assumed',
      'ret-unintended-authorship': 'assumed', 'ret-bayleaf-chat': 'assumed',
      // Client and provider are separate parties: the whole history switch rests on it.
      'unb-three-layers': 'cue',
    },
    teaches: ['ret-client-history'],
  };

  static css = `
    .seg { display: inline-flex; border: 1px solid var(--lit-border); border-radius: var(--lit-radius); overflow: hidden; }
    .seg button { border: 0; border-radius: 0; }
    .seg button + button { border-left: 1px solid var(--lit-border); }
    .seg button[aria-pressed=true] { background: var(--lit-work); color: var(--lit-bg); font-weight: 600; }
    .flow { display: grid; gap: 0.4rem; grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr)); margin: 0.75rem 0; }
    .hop { display: flex; flex-direction: column; align-items: flex-start; gap: 0.15rem; text-align: left; padding: 0.45rem 0.55rem; position: relative; }
    .hop .n { font-size: 0.75rem; color: var(--lit-muted); }
    .hop .name { font-weight: 600; line-height: 1.2; }
    .hop .badge { font-size: 0.75rem; }
    .hop[data-s=keeps] .badge { color: var(--lit-bad); font-weight: 600; }
    .hop[data-s=sees] .badge, .hop[data-s=maybe] .badge { color: var(--lit-argue); }
    .hop[data-s=meta] .badge, .hop[data-s=cipher] .badge, .hop[data-s=enclave] .badge, .hop[data-s=none] .badge { color: var(--lit-good); }
    .hop.past { opacity: 0.6; }
    .hop.hot { background: var(--lit-argue-tint); border-color: var(--lit-argue); }
    .hop[aria-pressed=true] { outline: 2px solid var(--lit-work); outline-offset: 1px; }
    .hop .seen { position: absolute; top: 0.3rem; right: 0.4rem; font-size: 0.7rem; color: var(--lit-muted); }
    .detail { min-height: 4.5rem; }
    .detail h3 { margin: 0 0 0.25rem; font-size: 1rem; }
    .readout { display: grid; gap: 0.5rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); margin-top: 0.75rem; }
    .readout .card p { margin: 0.2rem 0 0; }
    label.check { display: inline-flex; gap: 0.4rem; align-items: center; cursor: pointer; }
    .controls { display: grid; gap: 0.6rem; }
    .timeLabel { font-weight: 600; }
    .est button { min-width: 2.2rem; }
    .notice { margin-top: 0.75rem; }
    .notice select { margin: 0.15rem 0.1rem; padding: 0.2rem; border: 1px solid var(--lit-border); border-radius: 4px; background: var(--lit-bg); max-width: 100%; }
    .notice .ok { color: var(--lit-good); font-weight: 600; }
    .notice .no { color: var(--lit-bad); font-weight: 600; }
  `;

  mount(root) {
    const s = this.state;
    this.setting = s.setting ?? 'ordinary';
    this.history = s.history ?? true;
    this.t = s.t ?? 0;
    this.sel = s.sel ?? null;
    this.read = new Set(s.read);
    this.readChanged = new Set(s.readChanged);
    this.movedTime = !!s.movedTime;
    this.flippedHistory = !!s.flippedHistory;
    this.guess = s.guess ?? null;
    this.noticePicks = s.noticePicks ?? ['', ''];
    this.noticeOk = !!s.noticeOk;

    this.segBtns = SETTINGS.map(([id, label]) => h('button', { type: 'button', onclick: () => this.setSetting(id) }, label));
    const histBox = h('input', { type: 'checkbox', checked: this.history, onchange: e => { this.history = e.target.checked; this.flippedHistory = true; this.persist(); this.update(); } });
    this.timeIn = h('input', { type: 'range', min: 0, max: TIMES.length - 1, step: 1, value: this.t, disabled: this.guess == null, 'aria-label': 'Time since you sent the message',
      oninput: e => { this.t = +e.target.value; if (this.t >= 2) this.movedTime = true; this.persist(); this.update(); } });
    this.timeLabel = h('span', { class: 'timeLabel' });

    this.hopBtns = HOPS.map(([id, name], i) => h('button', { type: 'button', class: 'hop', onclick: () => this.pick(id) },
      h('span', { class: 'n' }, `hop ${i + 1}`), h('span', { class: 'name' }, name), h('span', { class: 'badge' }), h('span', { class: 'seen' })));
    this.detail = h('div', { class: 'card detail', 'aria-live': 'polite' });
    this.copies = h('div', { class: 'card' });
    this.rule = h('div', { class: 'card' });
    this.est = h('div', { class: 'card est', 'aria-live': 'polite' });
    this.notice = h('div', { class: 'card notice' });

    root.append(
      this.est,
      h('div', { class: 'controls', style: { marginTop: '0.6rem' } },
        h('div', { class: 'row' }, h('span', { class: 'muted' }, 'Provider setting:'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Provider setting' }, this.segBtns)),
        h('label', { class: 'check' }, histBox, 'The client app saves your conversation history'),
        this.cue('unb-three-layers'),
        h('div', {}, h('div', { class: 'row' }, h('span', { class: 'muted' }, 'Time since sending:'), this.timeLabel), this.timeIn)),
      h('div', { class: 'flow', role: 'group', 'aria-label': 'Data path, one button per hop' }, this.hopBtns),
      this.detail,
      h('div', { class: 'readout' }, this.copies, this.rule),
      this.notice,
      h('p', { class: 'muted', style: { fontSize: '0.8rem', margin: '0.5rem 0 0' } }, 'Simplified and illustrative. Real retention windows and settings vary by provider and product.'),
    );
    this.renderEst();
    this.renderNotice();
    this.update();
  }

  renderEst() {
    if (this.guess == null) {
      this.est.replaceChildren(
        h('div', {}, h('strong', {}, 'Estimate first: '), 'ordinary setting, history on. One week after you send, how many of the five hops beyond your device definitely still hold a readable copy?'),
        h('div', { class: 'row', role: 'group', 'aria-label': 'Your estimate', style: { marginTop: '0.4rem' } },
          [0, 1, 2, 3, 4, 5].map(n => h('button', { type: 'button', onclick: () => { this.guess = n; this.timeIn.disabled = false; this.persist(); this.renderEst(); this.update(); } }, String(n)))));
      return;
    }
    const off = Math.abs(this.guess - WEEK_COUNT);
    this.est.replaceChildren(h('div', {}, `You estimated ${this.guess}. Actual: `, h('strong', {}, String(WEEK_COUNT)),
      ` definite (client history, logs), plus the training pipeline as a possible third, depending on terms and settings. ${off ? `Off by ${off}.` : 'Spot on.'} `,
      h('span', { class: 'muted' }, 'Scrub to a week on Ordinary to watch the two in-flight hops go quiet.')));
  }

  renderNotice() {
    const sels = NOTICE.map(({ id, options }, i) => h('select', { 'aria-label': `Notice blank ${id === 'a' ? 1 : 2}`,
      onchange: e => { this.noticePicks[i] = e.target.value; this.persist(); } },
      h('option', { value: '' }, 'choose...'), options.map(([text], k) => h('option', { value: String(k), selected: this.noticePicks[i] === String(k) }, text))));
    const msg = h('div', { 'aria-live': 'polite', style: { marginTop: '0.4rem' } });
    const check = () => {
      if (sels.some(s => !s.value)) { msg.replaceChildren('Fill both blanks.'); return; }
      const errs = sels.map((s, i) => NOTICE[i].options[+s.value][1]).filter(Boolean);
      if (errs.length) { msg.replaceChildren(h('span', { class: 'no' }, 'Not honest yet. '), errs.join(' ')); return; }
      this.noticeOk = true;
      this.persist();
      sels.forEach(s => { s.disabled = true; });
      btn.disabled = true;
      msg.replaceChildren(h('span', { class: 'ok' }, 'Honest. '), 'This is close to how BayLeaf Chat describes itself, with ZDR at the inference layer only and saved history that the administrator can read. A fuller notice would also say the providers see your messages in flight.');
      this.update();
    };
    const btn = h('button', { type: 'button', class: 'primary', onclick: check }, 'Publish notice');
    this.notice.replaceChildren(
      h('div', {}, h('strong', {}, 'Write the notice. '), 'A chat service uses ZDR model providers and saves conversation history. Complete its one-line privacy notice so it is true.'),
      h('p', { style: { margin: '0.4rem 0 0' } }, '"Our model providers ', sels[0], ' your messages (they keep only metadata, such as timestamps and token counts), and ', sels[1], '."'),
      h('div', { class: 'row', style: { marginTop: '0.4rem' } }, btn), msg);
    if (this.noticeOk) check();
  }

  persist() {
    Object.assign(this.state, {
      setting: this.setting, history: this.history, t: this.t, sel: this.sel,
      read: [...this.read], readChanged: [...this.readChanged], movedTime: this.movedTime,
      flippedHistory: this.flippedHistory, guess: this.guess, noticePicks: this.noticePicks, noticeOk: this.noticeOk,
    });
    this.save();
  }

  setSetting(id) { this.setting = id; this.persist(); this.update(); }
  pick(id) {
    this.sel = id; this.read.add(id);
    if (CHANGED[this.setting]?.includes(id)) this.readChanged.add(`${this.setting}:${id}`);
    this.persist();
    this.update();
  }

  update() {
    const p = path(this.setting, this.history);
    const [tLabel, days] = TIMES[this.t];
    this.segBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(SETTINGS[i][0] === this.setting)));
    this.timeLabel.textContent = tLabel;
    this.timeIn.setAttribute('aria-valuetext', tLabel);

    const hot = [], maybe = [];
    HOPS.forEach(([id, name], i) => {
      const hop = p[id], b = this.hopBtns[i];
      const isHot = id !== 'device' && readableAt(hop, days);
      if (isHot) hot.push(name);
      if (maybeAt(hop)) maybe.push(name);
      const changed = CHANGED[this.setting]?.includes(id);
      b.dataset.s = hop.s;
      b.classList.toggle('hot', isHot);
      b.setAttribute('aria-pressed', String(this.sel === id));
      // Once the answer is done, in-flight hops hold nothing: say so rather than keep their live label.
      const past = days > 0 && PAST[hop.s];
      b.classList.toggle('past', !!past);
      b.querySelector('.badge').textContent = past || BADGE[hop.s] + (isHot ? ', readable now' : '');
      b.querySelector('.seen').textContent = changed && !this.readChanged.has(`${this.setting}:${id}`) ? 'changed'
        : this.read.has(id) ? 'read' : '';
    });

    if (this.sel) {
      const name = HOPS.find(([id]) => id === this.sel)[1];
      this.detail.replaceChildren(h('h3', {}, `${name}, ${SETTINGS.find(s => s[0] === this.setting)[1]}`), h('p', { style: { margin: 0 } }, p[this.sel].text));
    } else {
      this.detail.replaceChildren(h('p', { class: 'muted', style: { margin: 0 } }, 'Select a hop to see what happens to your message there.'));
    }

    this.copies.replaceChildren(
      h('strong', {}, `Readable by someone else, ${tLabel}: `), h('span', { class: 'big', style: { display: 'block' } }, String(hot.length)),
      h('p', { class: 'muted' }, hot.length ? hot.join(', ') : 'No hop beyond your device holds readable content.'),
      maybe.length ? h('p', { class: 'muted' }, `Possibly also: ${maybe.join(', ')} (only if the terms and your settings allow training).`) : '');
    this.rule.replaceChildren(
      h('strong', {}, 'What stops this from changing tomorrow?'),
      h('p', {}, SETTINGS.find(s => s[0] === this.setting)[2]),
      this.setting !== 'ordinary' && this.history ? h('p', { class: 'muted' }, 'Except the client\'s saved history, which sits outside the provider\'s promise.') : '');

    // Reading the changed hops under ZDR and ZOA implies trying every setting, so settings are not a separate goal.
    // Each changed hop is read under its setting, so only the other hops need a step of their own.
    const hopName = id => HOPS.find(([x]) => x === id)[1];
    const list = [{ label: 'make the estimate', done: this.guess != null }];
    for (const [s, ids] of Object.entries(CHANGED)) {
      const left = ids.filter(id => !this.readChanged.has(`${s}:${id}`));
      list.push({ label: `under ${SETTINGS.find(x => x[0] === s)[1]}, read ${left.map(hopName).join(' and ')}`, done: !left.length });
    }
    const changedIds = new Set(Object.values(CHANGED).flat());
    const unread = HOPS.filter(([id]) => !changedIds.has(id) && !this.read.has(id)).map(([, name]) => name);
    list.push(
      { label: `read ${unread.join(', ')} (any setting)`, done: !unread.length },
      { label: 'scrub time to a week or later', done: this.movedTime },
      { label: 'flip the client history switch', done: this.flippedHistory },
      { label: 'publish an honest notice', done: this.noticeOk });
    if (list.every(x => x.done)) {
      this.complete('In this model, ZDR empties the stored content copies (not the metadata) but not the in-flight ones; the attested enclave removes the operator\'s means to read in flight, as far as the hardware and the approved code hold; possible training depends on terms; and a client that saves unencrypted history keeps a readable copy outside both.');
    } else {
      this.steps(list);
    }
  }
}

customElements.define('x-retention-a', RetentionA);
