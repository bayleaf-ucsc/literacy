// Spin A for "unbundling": an instrument. Two bundles (a 1995 online service,
// a 2026 chat app) with the same three layers. Open each layer's note, drag
// the bundle apart, then mix layers and watch the count of working stacks.
import { Explorable, h } from '../js/kit.js';

const LAYERS = ['client', 'access', 'content'];

// Compatibility rules are deliberately simplified, scoped to this scenario, and
// labeled as such. Hosting weights and passing requests to someone's API are
// different things, so a reseller can offer a closed model it could never host.
const ERAS = {
  1995: {
    title: '1995: an online service',
    bundle: 'One icon, one monthly bill',
    names: { client: 'Client', access: 'Network access', content: 'Content' },
    notes: {
      client: 'The service shipped its own software on a floppy or CD. Later, a general web browser could reach any site, so the client stopped being tied to one company.',
      access: 'The service ran its own dial-up numbers. Once local ISPs sold plain internet access, the wire into your home no longer decided what you could read.',
      content: 'Member forums, news and chat lived inside the service. The open web put content on millions of servers, reachable from any browser over any ISP.',
    },
    options: {
      client: [['svc', 'The service’s own software'], ['browserA', 'A web browser'], ['browserB', 'A different web browser']],
      access: [['svc', 'The service’s dial-up'], ['isp', 'A local ISP'], ['campus', 'A campus modem pool']],
      content: [['svc', 'Members-only forums and chat'], ['web', 'The open web'], ['usenet', 'Usenet newsgroups']],
    },
    rules: [
      { tag: 'members-only content needs the service’s software', test: s => s.content === 'svc' && s.client !== 'svc',
        why: 'Members-only content opens only in the service’s own software.' },
      { tag: 'the service’s software logs in only over its own dial-up', test: s => s.client === 'svc' && s.access !== 'svc',
        why: 'In this simplified scenario, the service’s software logs in only over its own network.' },
    ],
    offBundle: s => s.client !== 'svc' && s.access !== 'svc' && s.content !== 'svc',
  },
  2026: {
    title: '2026: a chat app',
    bundle: 'One app, one subscription',
    names: { client: 'Client', access: 'Inference provider', content: 'Model' },
    notes: {
      client: 'The app is just a client. Clients such as Open WebUI (hosted) or OpenChamber (desktop) speak a common API, so they can talk to many providers. Where the client runs also matters. In this setup, a hosted client like Open WebUI lives on someone’s server and has no network path to your laptop, while a desktop client can reach it directly.',
      access: 'A provider runs the model on its machines. Marketplaces such as OpenRouter resell many providers; a campus service or your own laptop can be a provider too.',
      content: 'Closed models run only where their lab allows, though others may pass requests to the lab’s API. Open-weight models can be downloaded, so many providers (and you) can run the same one, within its license and your hardware.',
    },
    options: {
      client: [['lab', 'The lab’s own app'], ['owui', 'Open WebUI (hosted)'], ['desk', 'OpenChamber (desktop)']],
      access: [['lab', 'The lab’s own servers'], ['market', 'A marketplace'], ['campus', 'A campus service'], ['laptop', 'Your laptop']],
      content: [['closed', 'The lab’s closed model'], ['openL', 'Large open-weight model'], ['openS', 'Small open-weight model']],
    },
    rules: [
      { tag: 'the lab’s app reaches only the lab’s servers', test: s => s.client === 'lab' && s.access !== 'lab',
        why: 'In this simplified scenario, the lab’s app connects only to the lab’s servers.' },
      { tag: 'the lab serves only its closed model', test: s => s.access === 'lab' && s.content !== 'closed',
        why: 'In this simplified scenario, the lab serves only its own closed model.' },
      { tag: 'closed weights cannot run on your laptop', test: s => s.content === 'closed' && s.access === 'laptop',
        why: 'Closed weights are not handed out, so your laptop cannot host them. (Marketplaces and campus services reach them by passing requests to the lab’s API.)' },
      { tag: 'a large model does not fit a 16 GB laptop', test: s => s.access === 'laptop' && s.content === 'openL',
        why: 'This scenario’s laptop has 16 GB of memory; a large model does not fit.' },
      { tag: 'the hosted client cannot reach your laptop', test: s => s.client === 'owui' && s.access === 'laptop',
        why: 'In this simplified setup, the hosted client has no network path to your laptop.' },
    ],
    offBundle: s => s.client !== 'lab' && s.access !== 'lab' && s.content !== 'closed',
  },
};

// Every rule a stack breaks, not just the first, so no reason hides behind another.
const failures = (era, s) => era.rules.filter(r => r.test(s));

function allStacks(era) {
  const o = era.options, out = [];
  for (const [c] of o.client) for (const [a] of o.access) for (const [m] of o.content)
    out.push({ client: c, access: a, content: m });
  return out;
}

const countWorking = era => allStacks(era).filter(s => !failures(era, s).length).length;

// How many of the combinations break each rule (a stack can break several).
const breakdown = era => era.rules.map(r => [r.tag, allStacks(era).filter(r.test).length]).filter(([, n]) => n);

class UnbundlingA extends Explorable {
  static prediction = {
    question: 'You leave a lab’s chat app for a different client. Do you have to give up the model you were using?',
    options: [
      { label: 'Yes, the model comes with the app', correct: false,
        feedback: 'The app is only the top layer. The same model is usually reachable through an API from other clients, and open-weight models can be run by many providers, including you.' },
      { label: 'Not necessarily, because the layers can be chosen separately', correct: true,
        feedback: 'Client, provider and model are separate layers joined by a common API. What limits your mix is mostly who may serve the model (open weights, licenses, API resale) and where it fits.' },
    ],
    after: 'In both eras, read all three layer notes, slide the bundle fully apart and estimate how many mixes work before the count shows; then build a working 2026 stack with no piece from the lab.',
  };

  // The 2026 model note is where closed models and API resale are taught;
  // building a stack with nothing from the lab practises the three layers.
  static knowledge = {
    needs: { 'unb-three-layers': 'assumed', 'unb-open-weights': 'assumed', 'unb-marketplace': 'assumed', 'unb-api-resale': 'taught-here' },
    teaches: ['unb-three-layers', 'unb-api-resale'],
  };

  static literacies = {
    read: 'You read how each layer of a 1995 online service and a 2026 chat app came apart.',
    write: 'You compose your own stack, layer by layer, until nothing in it comes from the lab.',
    count: 'Before the count appears, you estimate how many of the 27 or 36 possible mixes actually work.',
  };

  static css = `
    .eras { display: flex; gap: 0.4rem; margin-bottom: 0.6rem; }
    .eras button[aria-pressed="true"] { background: var(--lit-work-tint); border-color: var(--lit-work); font-weight: 600; }
    .stack { display: flex; flex-direction: column; border: 2px solid var(--lit-work); border-radius: var(--lit-radius); padding: 0.4rem; transition: gap 0.25s, border-color 0.25s; }
    .stack[data-apart] { border-color: transparent; padding: 0; }
    .layer { background: var(--lit-surface); border: 1px solid var(--lit-border); border-radius: var(--lit-radius); padding: 0.5rem 0.7rem; }
    .layer .head { display: flex; justify-content: space-between; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
    .layer h3 { margin: 0; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--lit-muted); }
    .layer .note { margin: 0.4rem 0 0; font-size: 0.9rem; }
    .layer button[aria-expanded="true"] { border-color: var(--lit-work); }
    .layer select { width: 100%; margin-top: 0.4rem; padding: 0.3rem; border: 1px solid var(--lit-border); border-radius: var(--lit-radius); background: var(--lit-bg); }
    .seen { color: var(--lit-work); font-size: 0.8rem; }
    .bundle-tag { text-align: center; font-weight: 600; color: var(--lit-work); padding: 0.25rem; }
    label.slide { display: block; margin: 0.8rem 0 0.2rem; font-weight: 600; }
    input[type=range] { display: block; margin: 0.2rem 0; }
    .ends { display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--lit-muted); }
    .readout { margin-top: 0.7rem; display: grid; gap: 0.5rem; grid-template-columns: auto 1fr; align-items: center; }
    .verdict { padding: 0.5rem 0.7rem; border-left: 3px solid var(--lit-border); background: var(--lit-surface); margin-top: 0.5rem; }
    .verdict[data-ok="true"] { border-color: var(--lit-good); }
    .verdict[data-ok="false"] { border-color: var(--lit-bad); }
    .estimate input { width: 5rem; padding: 0.3rem; border: 1px solid var(--lit-border); border-radius: var(--lit-radius); background: var(--lit-bg); }
  `;

  mount(root) {
    // Restored from saved work state; see persist().
    const st = this.state;
    this.era = st.era ?? '1995';
    this.apart = st.apart ?? { 1995: 0, 2026: 0 };
    this.pick = st.pick ?? {
      1995: { client: 'svc', access: 'svc', content: 'svc' },
      2026: { client: 'lab', access: 'lab', content: 'closed' },
    };
    this.opened = new Set(st.opened);       // `${era}:${layer}`
    this.unbundled = new Set(st.unbundled); // eras pulled fully apart
    this.freed = !!st.freed;                // built a working off-bundle 2026 stack
    this.est = st.est ?? {};                // era -> estimated count of working stacks
    this.draft = st.draft ?? {};            // era -> estimate typed but not yet checked
    this.openNote = null;

    this.tabs = h('div', { class: 'eras', role: 'group', 'aria-label': 'Era' },
      ...Object.keys(ERAS).map(k => h('button', { type: 'button', 'data-era': k, onclick: () => { this.era = k; this.openNote = null; this.render(); } }, ERAS[k].title)));
    this.stack = h('div', { class: 'stack' });
    this.slider = h('input', { type: 'range', min: 0, max: 100, step: 1, id: 'apart', 'aria-label': 'Pull the bundle apart',
      oninput: e => { this.apart[this.era] = +e.target.value; if (+e.target.value === 100) this.unbundled.add(this.era); this.render(); } });
    this.readout = h('div');
    root.append(this.tabs, this.stack,
      h('label', { class: 'slide', for: 'apart' }, 'Pull the bundle apart'),
      this.slider, h('div', { class: 'ends', 'aria-hidden': 'true' }, h('span', {}, 'one bundle'), h('span', {}, 'three separate layers')),
      this.readout);
    this.render();
  }

  // Re-rendering replaces controls, so carry keyboard focus across by key.
  render() {
    const focusKey = this.root.activeElement?.dataset?.key;
    this.draw();
    this.persist();
    if (focusKey) this.root.querySelector(`[data-key="${focusKey}"]`)?.focus();
  }

  persist() {
    Object.assign(this.state, { era: this.era, apart: this.apart, pick: this.pick, opened: [...this.opened],
      unbundled: [...this.unbundled], freed: this.freed, est: this.est, draft: this.draft });
    this.save();
  }

  draw() {
    const era = ERAS[this.era], apart = this.apart[this.era], s = this.pick[this.era];
    const loose = apart >= 100;
    for (const b of this.tabs.children) b.setAttribute('aria-pressed', String(b.dataset.era === this.era));
    this.slider.value = apart;
    this.slider.setAttribute('aria-valuetext', loose ? 'fully apart' : apart === 0 ? 'bundled' : `${apart} percent apart`);
    this.stack.toggleAttribute('data-apart', loose);
    this.stack.style.gap = `${0.15 + apart / 100 * 0.85}rem`;

    const layers = LAYERS.map(L => {
      const key = `${this.era}:${L}`, open = this.openNote === key;
      const select = loose ? h('select', { 'data-key': `sel-${L}`, 'aria-label': `Choose ${era.names[L].toLowerCase()}`,
        onchange: e => { s[L] = e.target.value; this.render(); } },
        ...era.options[L].map(([v, label]) => h('option', { value: v, selected: s[L] === v }, label))) : null;
      return h('div', { class: 'layer' },
        h('div', { class: 'head' },
          h('h3', {}, era.names[L]),
          h('span', { class: 'row' },
            this.opened.has(key) ? h('span', { class: 'seen' }, 'read') : null,
            h('button', { type: 'button', 'data-key': `note-${L}`, 'aria-expanded': String(open),
              'aria-label': `${open ? 'Hide note' : 'How it came apart'}: ${era.names[L].toLowerCase()}`,
              onclick: () => { this.openNote = open ? null : key; this.opened.add(key); this.render(); } }, open ? 'Hide note' : 'How it came apart'))),
        loose ? select : h('div', { class: 'muted' }, era.options[L].find(([v]) => v === s[L])[1]),
        open ? h('p', { class: 'note' }, era.notes[L]) : null);
    });
    this.stack.replaceChildren(...(apart < 100 ? [h('div', { class: 'bundle-tag' }, era.bundle)] : []), ...layers);
    if (apart < 100) this.stack.firstChild.style.opacity = String(1 - apart / 100);

    const total = era.options.client.length * era.options.access.length * era.options.content.length;
    const working = loose ? countWorking(era) : 1;
    const why = loose ? failures(era, s).map(r => r.why) : [];
    if (loose && !why.length && this.era === '2026' && era.offBundle(s)) this.freed = true;
    const guess = this.est[this.era];
    const count = !loose
      ? h('div', { class: 'readout' }, h('span', { class: 'big num' }, '1'), h('span', {}, 'working stack (the one the bundle sells you)'))
      : guess == null ? this.estimateBox(total)
      : h('div', {},
        h('div', { class: 'readout' },
          h('span', { class: 'big num' }, String(working)),
          h('span', {}, `working stacks out of ${total} combinations (simplified rules)`)),
        h('div', { class: 'muted' }, `You estimated ${guess} (${guess === working ? 'exactly right' : `off by ${Math.abs(guess - working)}`}).`),
        h('div', { class: 'muted' }, `Why the other ${total - working} fail${breakdown(era).reduce((t, [, n]) => t + n, 0) > total - working ? ' (some break more than one rule)' : ''}: `,
          breakdown(era).map(([tag, n]) => `${tag} (${n})`).join('; '), '.'));
    this.readout.replaceChildren(count,
      loose ? h('div', { class: 'verdict', 'data-ok': String(!why.length), role: 'status' },
        why.length ? `Will not work: ${why.join(' ')}` : era.offBundle(s)
          ? 'Works, and nothing in this stack comes from the original bundle.'
          : 'Works. Try swapping every layer away from the original company.') : '');

    const done = this.opened.size + this.unbundled.size + Object.keys(this.est).length + (this.freed ? 1 : 0);
    if (done >= 11) {
      this.complete('Once the layers come apart, a common API lets you swap client and provider, and open weights (within their license and your hardware) let others host the model. That depends on weight licensing and hardware rather than the open network protocols that separated ISPs from online services.');
    } else {
      // Name each remaining step, era by era, so nothing hides behind a count.
      const eras = Object.keys(ERAS);
      this.steps([
        ...eras.map(k => {
          const unread = LAYERS.filter(L => !this.opened.has(`${k}:${L}`)).map(L => ERAS[k].names[L].toLowerCase());
          return { label: `read the ${k} note${unread.length > 1 ? 's' : ''} on ${unread.join(', ')}`, done: !unread.length };
        }),
        ...eras.map(k => ({ label: `slide ${k} fully apart`, done: this.unbundled.has(k) })),
        ...eras.map(k => ({ label: `estimate the working ${k} stacks`, done: this.est[k] != null })),
        { label: 'build a working 2026 stack with no piece from the lab', done: this.freed },
      ]);
    }
  }

  // Asked once per era, the moment the layers come loose and before the count shows.
  estimateBox(total) {
    const era = this.era;
    const input = h('input', { type: 'number', min: 0, max: total, step: 1, inputmode: 'numeric', 'data-key': 'est',
      'aria-label': `Estimated working stacks out of ${total}`, value: this.draft[era] ?? '',
      oninput: e => { this.draft[era] = e.target.value; this.persist(); } });
    const commit = () => {
      const n = Math.round(Number(input.value));
      if (input.value === '' || !(n >= 0 && n <= total)) { input.focus(); return; }
      this.est[era] = n;
      this.render();
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') commit(); });
    return h('div', { class: 'estimate' },
      h('p', { style: { margin: '0 0 0.3rem' } }, `Before the count appears, the layers now offer ${total} combinations. Roughly how many do you think work?`),
      h('div', { class: 'row' }, input, h('button', { type: 'button', 'data-key': 'est-go', onclick: commit }, 'Check my estimate')));
  }
}

customElements.define('x-unbundling-a', UnbundlingA);
