// Distributions, spin B (role): be the model. For each context the learner
// spreads weight across candidate tokens, locks it in, and compares with a toy
// model's distribution and with the single answer a chat product would show.
import { Explorable, h } from '../js/kit.js';

// Illustrative numbers, not measured from any real model. "anything else"
// stands for the rest of the vocabulary.
const ROUNDS = [
  { ctx: 'I walked down to the bank to', cands: [[' deposit', .30], [' fish', .10], [' meet', .12], [' watch', .08], ['anything else', .40]],
    note: 'Two readings of "bank" stay alive at once: money and river. The model does not have to decide yet, so it keeps both.' },
  { ctx: 'My favorite color is', cands: [[' blue', .32], [' green', .14], [' red', .10], [' purple', .09], ['anything else', .35]],
    predicted: true,
    note: 'Nothing in the context settles this, so the spread is wide. Any single answer here is mostly an accident of sampling.' },
  { ctx: 'The capital of France is', cands: [[' Paris', .86], [' a', .05], [' the', .03], [' located', .02], ['anything else', .04]],
    note: 'Peaked, but not 100%: " a" (as in "a city of...") is a grammatical way to go on. The model scores continuations, not facts.' },
  { ctx: 'Review: "Cold food, but the staff were lovely." Positive, negative, or mixed? Answer:', cands: [[' mixed', .55], [' positive', .24], [' negative', .18], ['anything else', .03]],
    decision: true,
    note: 'Used as a decision model, these scores are the product: read them directly, no prose sampled. They are next-token scores, not a calibrated chance that the review is mixed; that would need checking against labeled examples. Still, they show the runner-up that a bare "mixed" hides.' },
];

const pct = x => `${Math.round(100 * x)}%`;
const show = t => t.replace(/^ /, '·');
const HIGH_T = 1.5;

// One simulated draw. Low temperature always takes the top listed token;
// high temperature reshapes the scores (p to the power 1/T) and samples.
function draw(model, topJ, temp) {
  if (temp === 'low') return topJ;
  const w = model.map(p => p ** (1 / HIGH_T));
  let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let j = 0; j < w.length; j++) { x -= w[j]; if (x <= 0) return j; }
  return w.length - 1;
}

class DistributionsB extends Explorable {
  static prediction = {
    question: 'A model trained only on lots of web text (no chatbot training yet) reads "My favorite color is". How much probability does it put on its single most likely next word?',
    options: [
      { label: 'Most of it, over 70%', correct: false,
        feedback: 'Millions of different people wrote that phrase online and finished it differently, so a model of web text spreads its probability across many colors, with the top one well under half. Chatbots can be more peaked: later training pushes them toward one favorite answer, a habit you will meet in this act.' },
      { label: 'Well under half', correct: true,
        feedback: 'Right. Millions of different people wrote that phrase online and finished it differently, so a model of web text spreads its probability across many colors. The toy model below follows the same idea, with illustrative numbers. A chat reply hides this either way: it shows one pick, not the spread.' },
    ],
    after: 'Be the model for four contexts: write the word you would put next, spread your weight across the candidates, lock it in and compare. Once, after a lock-in, also draw a simulated sample at low and at high temperature.',
  };

  static knowledge = {
    needs: {
      'dist-def': 'assumed', 'dist-sampler': 'assumed', 'dist-temperature': 'assumed',
      'dist-decision-model': 'assumed', 'tok-def': 'assumed', 'tok-dot-glyph': 'assumed',
      'dist-normalize': 'taught-here',
    },
    teaches: ['dist-def', 'dist-normalize', 'dist-temperature', 'dist-decision-model'],
  };

  static literacies = {
    read: 'You read each context for how much it settles about what comes next.',
    write: 'You write your own next word for each context, then see where the toy model puts it.',
    count: 'You estimate a probability for each candidate before the toy model\'s numbers are revealed, then see how much of your weight you share with it (a comparison, not a grade).',
  };

  static css = `
    .ctx { font-family: var(--lit-font-body); font-size: 1.1rem; }
    .ctx .slot { font-family: var(--lit-font-mono); color: var(--lit-work); border-bottom: 2px solid var(--lit-work); padding: 0 0.4rem; }
    .mine input { width: 9rem; padding: 0.25rem 0.4rem; border: 1px solid var(--lit-border); border-radius: var(--lit-radius); background: var(--lit-surface); font-family: var(--lit-font-mono); }
    .alloc { display: grid; grid-template-columns: 7.5rem 1fr 3rem; gap: 0.35rem 0.6rem; align-items: center; }
    .alloc .t, .cmp .t { font-family: var(--lit-font-mono); white-space: pre; overflow-wrap: anywhere; }
    .cmp { display: grid; grid-template-columns: 7.5rem 1fr 6.5rem; gap: 0.15rem 0.6rem; align-items: center; font-size: 0.9rem; }
    .pair { display: grid; gap: 2px; }
    .bar.you { background: var(--lit-teach); }
    .bar.model { background: var(--lit-work); }
    .bar { min-width: 1px; transition: width 0.3s; }
    .key { display: inline-block; width: 0.8rem; height: 0.6rem; border-radius: 2px; margin: 0 0.25rem 0 0.6rem; }
    .shown { padding: 0.5rem 0.7rem; background: var(--lit-surface-2); border-radius: var(--lit-radius); }
    .steps { display: flex; gap: 0.3rem; }
    .steps span { width: 1.6rem; height: 0.35rem; border-radius: 2px; background: var(--lit-border); }
    .steps span[data-on] { background: var(--lit-work); }
    .summary { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    .summary th, .summary td { text-align: left; padding: 0.3rem 0.4rem; border-bottom: 1px solid var(--lit-border); vertical-align: top; }
    .stack > * + * { margin-top: 0.75rem; }
    .label { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--lit-muted); margin-bottom: 0.25rem; }
  `;

  // Work state: i (current context), locked ([{ word, w }] per finished
  // context), draft ({ word, w, touched } for the current one), sampled.
  mount(root) {
    const s = this.state;
    s.i ??= 0; s.locked ??= []; s.sampled ??= { low: false, high: false };
    this.box = h('div', { class: 'stack' });
    root.append(this.box);
    this.renderRound();
  }

  // Comparison figures, recomputed from what the reader locked in.
  get results() {
    return this.state.locked.map(({ w }, j) => {
      const r = ROUNDS[j], model = r.cands.map(c => c[1]);
      const z = w.reduce((a, b) => a + b, 0) || 1;
      const mine = w.map(x => x / z);
      const topJ = model.indexOf(Math.max(...model.slice(0, -1)));
      return { r, mine, model, topJ, top: r.cands[topJ][0], topP: model[topJ],
        overlap: mine.reduce((sum, p, k) => sum + Math.min(p, model[k]), 0) };
    });
  }

  // What is left, in order: the current context in full, later ones by number.
  report() {
    const s = this.state, n = s.locked.length;
    const ctx = j => ({ done: j < n, label: j !== n ? `context ${j + 1}`
      : `${s.i < n ? 'press Next context, then ' : ''}write your next word for context ${j + 1}, spread your weight and lock it in` });
    this.steps([ctx(0),
      { label: 'draw a sample at low temperature', done: s.sampled.low },
      { label: 'draw one at high temperature', done: s.sampled.high },
      ...ROUNDS.slice(1).map((_, j) => ctx(j + 1))]);
  }

  renderRound() {
    const s = this.state;
    const r = ROUNDS[s.i];
    const saved = s.locked[s.i] || (s.draft?.i === s.i ? s.draft : null);
    this.next = null;
    const w = saved ? [...saved.w] : r.cands.map(() => 20);
    let touched = saved ? saved.touched ?? true : false;
    const keep = () => { s.draft = { i: s.i, word: word.value, w: [...w], touched }; this.save(); };
    const outs = r.cands.map(() => h('output', { class: 'num' }));
    const lock = h('button', { type: 'button', class: 'primary', disabled: true }, 'Lock in my distribution');
    const hint = h('span', { class: 'muted', style: { fontSize: '0.85rem' } }, 'Move at least one slider.');
    const word = h('input', { type: 'text', maxlength: 24, autocomplete: 'off', 'aria-label': 'The next word you would write', oninput: () => { refresh(); keep(); } });
    word.value = saved?.word || '';
    const norm = () => { const z = w.reduce((a, b) => a + b, 0) || 1; return w.map(x => x / z); };
    const refresh = () => {
      norm().forEach((p, j) => { outs[j].textContent = pct(p); sliders[j].setAttribute('aria-valuetext', `weight ${w[j]}, ${pct(p)} after scaling`); });
      const ok = touched && w.some(x => x > 0) && word.value.trim();
      lock.disabled = !ok;
      hint.textContent = ok ? 'Your weights are scaled to add up to 100%.' : !word.value.trim() ? 'Write your next word, and move at least one slider.' : 'Move at least one slider.';
    };
    const sliders = r.cands.map(([t], j) => h('input', { type: 'range', min: 0, max: 100, step: 1, value: w[j],
      'aria-label': `Weight for ${t.trim()}`, oninput: e => { w[j] = +e.target.value; touched = true; refresh(); keep(); } }));
    const alloc = h('div', { class: 'alloc' }, r.cands.flatMap(([t], j) => [h('span', { class: 't' }, show(t)), sliders[j], outs[j]]));
    const reveal = h('div', { 'aria-live': 'polite' });
    const freeze = () => {
      sliders.forEach(x => { x.disabled = true; });
      word.disabled = true;
      lock.disabled = true; lock.textContent = 'Locked in';
    };
    lock.addEventListener('click', () => {
      s.locked[s.i] = { word: word.value.trim(), w: [...w] };
      delete s.draft;
      this.save();
      freeze();
      this.reveal(reveal);
    });
    refresh();
    this.box.replaceChildren(
      this.stepper(),
      h('div', { class: 'card' },
        h('div', { class: 'label' }, `Context ${s.i + 1} of ${ROUNDS.length}`,
          r.decision ? ': a decision' : r.predicted ? ': the one you predicted' : ''),
        r.decision ? h('p', { class: 'muted', style: { margin: '0 0 0.5rem', fontSize: '0.85rem' } },
          'Read this one as a decision model would (see the decision-models aside above): only the scores for a fixed set of labels matter.') : null,
        h('p', { class: 'ctx', style: { margin: '0 0 0.75rem' } }, r.ctx, ' ', h('span', { class: 'slot' }, '?')),
        h('label', { class: 'row mine', style: { marginBottom: '0.75rem' } }, h('span', {}, 'You write next:'), word),
        h('div', { class: 'label' }, 'You are the model: how likely is each next token?'),
        h('p', { class: 'muted', style: { margin: '0 0 0.5rem', fontSize: '0.85rem' } },
          'Sliders set relative weights, not percentages: each share beside a slider is its weight scaled so all the shares add up to 100%. Lower the others to make one dominate. "anything else" lumps together every other token in the vocabulary.'),
        alloc,
        h('div', { class: 'row', style: { marginTop: '0.75rem' } }, lock, hint)),
      reveal);
    if (s.locked[s.i]) { freeze(); this.reveal(reveal); } else this.report();
  }

  reveal(host) {
    const s = this.state;
    const { r, mine, model, topJ, top, overlap } = this.results[s.i];
    const word = s.locked[s.i].word;
    const wj = r.cands.slice(0, -1).findIndex(([t]) => t.trim().toLowerCase() === word.toLowerCase().replace(/[.,!?"]+$/, ''));
    const yours = wj >= 0
      ? `You wrote "${word}": the toy model gives it ${pct(model[wj])}.`
      : `You wrote "${word}": in this toy model it is folded into "anything else" (${pct(model.at(-1))} together).`;
    const last = s.locked.length === ROUNDS.length;
    host.replaceChildren(h('div', { class: 'stack' },
      h('div', { class: 'card' },
        h('div', { class: 'label' }, 'You vs. the toy model ',
          h('span', { class: 'key', style: { background: 'var(--lit-teach)' } }), 'you',
          h('span', { class: 'key', style: { background: 'var(--lit-work)' } }), 'model'),
        h('div', { class: 'cmp' }, r.cands.flatMap(([t, p], j) => [
          h('span', { class: 't' }, show(t)),
          h('div', { class: 'pair', 'aria-label': `${t.trim()}: you ${pct(mine[j])}, model ${pct(p)}` },
            h('div', { class: 'bar you', style: { width: pct(mine[j]), height: '0.5rem' } }),
            h('div', { class: 'bar model', style: { width: pct(p), height: '0.5rem' } })),
          h('span', { class: 'num' }, `${pct(mine[j])} / ${pct(p)}`)])),
        h('p', { style: { margin: '0.6rem 0 0' } }, h('strong', {}, `Comparison: you share ${pct(overlap)} of your weight with the toy model. `), r.note),
        h('p', { class: 'muted', style: { margin: '0.4rem 0 0', fontSize: '0.85rem' } },
          'Shared weight is where the two bar sets overlap: for each token take the smaller of your share and the model\'s, then add them up. 100% would mean identical spreads.'),
        r.predicted ? h('p', { style: { margin: '0.4rem 0 0' } }, `This is the context you predicted: its top word, "${top.trim()}", gets ${pct(model[topJ])}.`) : null,
        h('p', { style: { margin: '0.4rem 0 0' } }, yours, ' Your word is one pick, like one word of a chat reply.'),
        h('p', { class: 'muted', style: { margin: '0.4rem 0 0', fontSize: '0.85rem' } }, 'Toy numbers, illustrative only. Disagreeing with them is not an error: they are not a gold standard.')),
      h('div', { class: 'shown' },
        r.decision ? [h('strong', {}, 'A decision model reads off: '), r.cands.slice(0, -1).map(([t, p]) => `${t.trim()} ${pct(p)}`).join(', '),
             `. The other ${pct(r.cands.at(-1)[1])} fell outside the three labels and is usually set aside before the scores are compared.`]
          : [h('strong', {}, 'A chat product at low temperature shows only: '), h('span', { class: 'mono' }, `"${r.ctx}${top}"`),
             ` The other ${pct(1 - r.cands[topJ][1])} of the next-token distribution never reaches you.`,
             model.at(-1) > model[topJ] ? ` "anything else" (${pct(model.at(-1))}) adds up to more than "${top.trim()}", but it is thousands of different tokens lumped together, and none of them alone comes close.` : null]),
      r.decision ? null : this.sampler(r, model, topJ),
      last ? this.summary() : h('div', {}, this.next = h('button', { type: 'button', class: 'primary', onclick: () => { s.i++; this.save(); this.renderRound(); } }, 'Next context')),
    ));
    if (last) {
      this.complete('Some contexts are nearly settled and some are wide open, but a chat reply sounds equally sure in both. Each word of a reply is one draw (or, at low temperature, the top pick) from a spread like these, and the reply hides the spread. Next-token scores are not calibrated confidence in a whole answer, but they are evidence the interface usually leaves out.');
    } else {
      this.afterLock();
    }
  }

  // Simulated sampling: the first round must try both temperatures before moving on.
  sampler(r, model, topJ) {
    const draws = { low: [], high: [] };
    const outs = { low: h('span', { class: 'mono' }), high: h('span', { class: 'mono' }) };
    const go = temp => {
      const j = draw(model, topJ, temp);
      draws[temp].push(j === model.length - 1 ? '(some other token)' : r.cands[j][0].trim());
      outs[temp].textContent = draws[temp].slice(-6).join(', ');
      this.state.sampled[temp] = true;
      this.save();
      this.afterLock();
    };
    return h('div', { class: 'card' },
      h('div', { class: 'label' }, 'Sample from the toy model (simulated)'),
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => go('low') }, 'Draw at low temperature'), outs.low),
      h('div', { class: 'row', style: { marginTop: '0.4rem' } }, h('button', { type: 'button', onclick: () => go('high') }, `Draw at high temperature (${HIGH_T})`), outs.high),
      h('p', { class: 'muted', style: { margin: '0.5rem 0 0', fontSize: '0.85rem' } },
        'Low temperature takes the top listed token every time. High temperature flattens the scores, so the tail gets drawn more often. Draw a few times and compare.'));
  }

  afterLock() {
    const { low, high } = this.state.sampled;
    if (this.next) this.next.disabled = !(low && high);
    this.report();
  }

  summary() {
    return h('div', { class: 'card' },
      h('div', { class: 'label' }, 'All four contexts'),
      h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'summary' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Context'), h('th', {}, 'Top token'), h('th', { class: 'num' }, 'Its share'), h('th', { class: 'num' }, 'Shared with toy'))),
        h('tbody', {}, this.results.map(x => h('tr', {},
          h('td', {}, x.r.ctx.length > 34 ? x.r.ctx.slice(0, 32) + '...' : x.r.ctx),
          h('td', { class: 'mono' }, x.top.trim()),
          h('td', { class: 'num' }, pct(x.topP)),
          h('td', { class: 'num' }, pct(x.overlap))))))),
      h('div', { class: 'row', style: { marginTop: '0.6rem' } },
        h('button', { type: 'button', onclick: () => { Object.assign(this.state, { i: 0, locked: [] }); this.save(); this.renderRound(); } }, 'Play again')));
  }

  stepper() {
    return h('div', { class: 'steps', 'aria-hidden': 'true' }, ROUNDS.map((_, j) => h('span', { 'data-on': j <= this.state.i ? '' : false })));
  }
}

customElements.define('x-distributions-b', DistributionsB);
