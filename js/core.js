// Literacy core: the course shell and its three threads.
//
//   <lit-course>   shell: top bar, thread toggles, ladder, TOC, routing, progress
//   <lit-scene>    one scene; shown one at a time, routed by #id
//   <lit-teach>    thread 1, direct teaching (plain light-DOM prose)
//   <lit-explore>  thread 2, a prediction gate in front of an explorable
//   <lit-predict>  thread 2, a prediction with no explorable behind it
//   <lit-argue>    thread 3, the mounting argument (with <lit-quote>)
//   <lit-meta>     disciplines, further reading, as-of date
//   <lit-ladder>   the argument's spine: Consumer to Operator
//   <lit-specimen> an illustration from images/specimens/, pasted inline
//
// Explorables are separate custom elements (explorables/*.js) built on
// js/kit.js. A <lit-explore spins="x-tokens-a x-tokens-b"> lazily imports
// explorables/tokens-a.js etc., so each design spin is one file.

import { KCS, withSite, STANCE_NEEDS } from './kcs.js';

const STORE = 'literacy.progress.v1';
const progress = {
  all() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } },
  get(key) { return this.all()[key]; },
  set(key, value) { const p = this.all(); p[key] = value; localStorage.setItem(STORE, JSON.stringify(p)); },
  clear() { localStorage.removeItem(STORE); },
};

// ---- Knowledge tracing, for the reader -----------------------------------
// The model scripts/kt.mjs runs over the essay, run over this reader's actual
// path instead. Evidence is only what they did: marking a lesson read, or
// finishing an exercise (practising what it teaches, using what it needs).
// Nothing about how well they did. It lives in the progress store, so
// "forget my progress" forgets it too:
//   kt:path    content-scene ids, in the order the reader worked them
//   kt:events  [{ kc, kind: 'read'|'practised'|'used', scene, at, step }]
//   kt:mine    { [kc]: { v: 'known'|'faded', at } }, the reader's own word
// The reader's rule is gentler than scripts/kt.mjs on purpose. The lint is a
// worst-case proxy for authors (DECAY = 3: 1 back known, 2 shaky, 3+ forgotten,
// even in one sitting), so the essay reminds early. A reader told "probably
// faded" half an hour after reading something is being insulted, not helped,
// so here faded needs scenes AND time: (3+ scenes back and a day old) or a
// month old; fading is 2+ scenes back or a week old. Leave the lint as it is.
const KT_RULES = { fadingScenes: 2, fadedScenes: 3, fadedSceneDays: 1, fadingDays: 7, fadedDays: 30, keep: 2000 };
const DAY = 864e5;
const KT_LABEL = { new: 'not met yet', fresh: 'fresh', fading: 'fading', faded: 'probably faded' };
const KT_DID = { read: 'read it', practised: 'practised it', used: 'used it' };

// What a scene's prose teaches, as the lint reads it (never from <lit-human>).
function sceneTeaches(scene) {
  return [...new Set([...scene.querySelectorAll('lit-teach[kc], lit-aside[kc]')]
    .filter(t => !t.closest('lit-human'))
    .flatMap(t => t.getAttribute('kc').split(/\s+/).filter(Boolean)))];
}
const spinURL = tag => new URL(`../explorables/${tag.replace(/^x-/, '')}.js`, import.meta.url).href;
async function knowledgeOf(tag) {
  try { await import(spinURL(tag)); } catch { return null; }
  return customElements.get(tag)?.knowledge || null;
}
const sceneTitle = id => document.getElementById(id)?.getAttribute('title') || id;

const kt = {
  snapshot() {
    const last = {};
    for (const e of progress.get('kt:events') || []) last[e.kc] = e;
    return { path: progress.get('kt:path') || [], last, mine: progress.get('kt:mine') || {}, now: Date.now() };
  },
  // Record now; kt.record (below) waits for the one-time backfill first.
  recordNow(scene, entries) {
    if (!entries.length) return;
    const path = progress.get('kt:path') || [];
    if (path.at(-1) !== scene) path.push(scene);
    const at = Date.now(), step = path.length - 1;
    const events = [...(progress.get('kt:events') || []), ...entries.map(([kc, kind]) => ({ kc, kind, scene, at, step }))];
    progress.set('kt:path', path);
    progress.set('kt:events', events.slice(-KT_RULES.keep));
    document.dispatchEvent(new Event('lit-kt'));
  },
  record(scene, entries) { return ktReady.then(() => kt.recordNow(scene, entries)); },
  completed(scene, k) {
    if (!k) return;
    return kt.record(scene, [...(k.teaches || []).map(id => [id, 'practised']), ...Object.keys(k.needs || {}).map(id => [id, 'used'])]);
  },
  // The reader's word; null clears it.
  say(kc, v) {
    const mine = progress.get('kt:mine') || {};
    if (v) mine[kc] = { v, at: Date.now() }; else delete mine[kc];
    progress.set('kt:mine', mine);
    document.dispatchEvent(new Event('lit-kt'));
  },
  // The page's guess for one KC, as seen from scene `here`. The reader's word
  // wins while it is newer than the last evidence; new evidence overrules it.
  guess(kc, snap, here) {
    const last = snap.last[kc], mine = snap.mine[kc];
    const word = mine && (!last || mine.at > last.at) ? mine.v : null;
    const overruled = mine && !word ? mine : null;
    if (!last) return { state: 'new', word, overruled };
    // Distinct scenes worked since, plus the one being read now, not counting
    // the scene where it was met (the lint's "content scenes back").
    const since = new Set(snap.path.slice(last.step + 1).concat(here ? [here] : []));
    since.delete(last.scene); since.delete(null);
    const days = (snap.now - last.at) / DAY;
    const state = (since.size >= KT_RULES.fadedScenes && days >= KT_RULES.fadedSceneDays) || days >= KT_RULES.fadedDays ? 'faded'
      : since.size >= KT_RULES.fadingScenes || days >= KT_RULES.fadingDays ? 'fading' : 'fresh';
    return { state, word, overruled, last, since: since.size, days };
  },
};

// Readers from before kt:path existed: replay what the store says they did,
// in essay order, once. Their dates are unknown, so they count as today.
async function ktBackfill() {
  if (progress.get('kt:path') != null) return;
  const p = progress.all();
  if (Object.keys(p).some(k => /:read$|:explore(:\d+)?:done$/.test(k))) {
    for (const s of document.querySelectorAll('lit-scene')) {
      if (p[`${s.id}:read`]) kt.recordNow(s.id, sceneTeaches(s).map(id => [id, 'read']));
      for (const [i, x] of [...s.querySelectorAll('lit-explore')].entries()) {
        const key = `${s.id}:explore${i ? `:${i}` : ''}`;
        if (!p[`${key}:done`]) continue;
        const spins = (x.getAttribute('spins') || '').split(/\s+/).filter(Boolean);
        const declared = await knowledgeOf(spins.find(t => t.endsWith(`-${p[`${key}:spin`]}`)) || spins[0]);
        const k = declared && withSite(declared, i);
        if (k) kt.recordNow(s.id, [...k.teaches.map(id => [id, 'practised']), ...Object.keys(k.needs).map(id => [id, 'used'])]);
      }
      if (p[`${s.id}:stance`]) kt.recordNow(s.id, STANCE_NEEDS.map(id => [id, 'used']));
    }
  }
  if (progress.get('kt:path') == null) progress.set('kt:path', []);
}
// Test seam for playtests: ?kt-arrive=home&kt-days=8 on a fresh origin acts as
// if every earlier content scene was read and worked, N days ago (default 0),
// so a tester arrives with a history. It never touches an existing record.
function ktArrive() {
  const q = new URLSearchParams(location.search);
  const target = q.get('kt-arrive');
  if (!target || Object.keys(progress.all()).length) return 0;
  for (const s of document.querySelectorAll('lit-scene')) {
    if (s.id === target) break;
    if (s.querySelector('lit-readcheck, lit-teach')) progress.set(`${s.id}:read`, true);
    [...s.querySelectorAll('lit-explore')].forEach((_, i) => progress.set(`${s.id}:explore${i ? `:${i}` : ''}:done`, true));
  }
  return Number(q.get('kt-days')) || 0;
}
const ktDays = ktArrive();
const ktReady = ktBackfill().then(() => {
  if (!ktDays) return;
  progress.set('kt:events', (progress.get('kt:events') || []).map(e => ({ ...e, at: e.at - ktDays * 864e5 })));
}).catch(e => console.warn('kt backfill', e));

// Where each KC is first taught: prose first, else the first explorable.
let ktProseHomes;
function ktTeachHomes() {
  if (!ktProseHomes) {
    ktProseHomes = {};
    for (const s of document.querySelectorAll('lit-scene')) for (const id of sceneTeaches(s)) ktProseHomes[id] ??= s.id;
  }
  return ktProseHomes;
}
let ktAllHomes;
function ktHomes() {
  return ktAllHomes ??= (async () => {
    const home = { ...ktTeachHomes() };
    for (const s of document.querySelectorAll('lit-scene')) for (const x of s.querySelectorAll('lit-explore')) {
      for (const tag of (x.getAttribute('spins') || '').split(/\s+/).filter(Boolean)) {
        for (const id of (await knowledgeOf(tag))?.teaches || []) home[id] ??= s.id;
      }
    }
    return home;
  })();
}

export const RUNGS = [
  ['consumer', 'Consumer'],
  ['chooser', 'Chooser'],
  ['author', 'Author'],
  ['publisher', 'Publisher'],
  ['operator', 'Operator'],
];

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter(k => k != null));
  return n;
};

// ---- Prediction gate (shared by lit-predict and lit-explore) -------------
// prediction: { question, options: [{ label, correct, feedback }], after? }
function renderPrediction(host, prediction, key, onAnswered) {
  const saved = progress.get(key);
  const box = el('div');
  const q = el('p', { class: 'lit-q' }, prediction.question);
  const opts = el('div', { class: 'lit-options', role: 'group', 'aria-label': 'Your prediction' });
  const fb = el('div', { class: 'lit-feedback', tabindex: '-1', hidden: true });
  // The task outlives the feedback: it is what to do next, not a verdict on the guess.
  const task = prediction.after
    ? el('p', { class: 'lit-task', hidden: true }, el('strong', {}, 'Your task: '), prediction.after)
    : null;
  let answered = false;
  const answer = (i, silent) => {
    const o = prediction.options[i];
    [...opts.children].forEach((b, j) => {
      b.setAttribute('aria-pressed', String(j === i));
      b.toggleAttribute('data-picked', j === i);
    });
    fb.hidden = false;
    fb.replaceChildren(
      el('strong', { 'data-right': String(!!o.correct) }, o.correct ? 'Good prediction. ' : 'Not quite. '),
      o.feedback || '',
    );
    if (task) task.hidden = false;
    // Only the pick: the verdict comes from the key each time, so there is no
    // stored tally of right and wrong for anyone to add up later.
    if (!silent) progress.set(key, { pick: i });
    // Unlock once: revisiting a prediction must not remount the exercise.
    if (!answered) { answered = true; onAnswered?.(i, !!o.correct); }
    if (!silent) fb.focus();
  };
  prediction.options.forEach((o, i) => opts.append(el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => answer(i) }, o.label)));
  box.append(...[q, opts, fb, task].filter(Boolean));
  host.append(box);
  if (saved && Number.isInteger(saved.pick) && prediction.options[saved.pick]) answer(saved.pick, true);
}

// ---- Read / Write / Count explanations -----------------------------------
// UNESCO's literacy is to "identify, understand, interpret, create,
// communicate and compute". Every explorable declares, on its class,
// where the learner reads, writes (even just by clicking) and counts:
//   static literacies = { read: '...', write: '...', count: '...' }
// A missing entry shows as dimmed text, which makes gaps visible.
export const LITERACIES = [['read', 'Read'], ['write', 'Write'], ['count', 'Count']];
literacyExplanations.n = 0;
function literacyExplanations(lits = {}) {
  // Stack all explanations in one grid cell to reserve the tallest one's space,
  // including when none is visible, at any viewport width.
  const detail = el('div', { class: 'lit-acts-detail', 'aria-live': 'polite' });
  let hovered = null;
  let focused = null;
  const show = () => {
    [...detail.children].forEach(p => {
      const active = p.dataset.act === (hovered || focused);
      p.toggleAttribute('data-active', active);
      p.setAttribute('aria-hidden', String(!active));
    });
  };
  const lead = el('span', { class: 'lit-acts-lead', id: `lit-acts-${++literacyExplanations.n}` }, 'This exercise asks you to');
  const row = el('div', { class: 'lit-acts', role: 'group', 'aria-labelledby': lead.id }, lead, ' ');
  LITERACIES.forEach(([id, label], i) => {
    const descriptionId = `${lead.id}-${id}`;
    detail.append(el('p', { id: descriptionId, 'data-act': id, 'aria-hidden': 'true' },
      lits[id] ? `${label}: ${lits[id]}` : `${label}: not yet part of this exercise.`));
    if (i) row.append(i === LITERACIES.length - 1 ? ', and ' : ', ');
    // Native buttons retain keyboard and touch access, styled as inline links.
    row.append(el('button', {
      type: 'button', 'data-act': id, 'data-has': String(!!lits[id]), 'aria-describedby': descriptionId,
      onmouseenter: () => { hovered = id; show(); },
      onmouseleave: () => { hovered = null; show(); },
      onfocus: () => { focused = id; show(); },
      onblur: () => { focused = null; show(); },
      onclick: e => e.currentTarget.focus(),
    }, label.toLowerCase()));
  });
  row.append('.');
  return el('div', {}, row, detail);
}

// ---- ?kt: an author's view of what each explorable needs and teaches ------
// The full ledger (taught where, decayed or not) comes from scripts/kt.mjs.
const KT = new URLSearchParams(location.search).has('kt');
function knowledgeView(k) {
  if (!k) return el('p', { class: 'lit-kt' }, 'knowledge: not declared');
  const needs = Object.entries(k.needs || {}).map(([id, how]) => `${id} (${how})`).join(', ') || 'none';
  return el('p', { class: 'lit-kt' }, `needs: ${needs}. teaches: ${(k.teaches || []).join(', ') || 'none'}.`);
}

// ---- The reader's view of the guess: rows shared by strip and ledger -----
const sceneLink = id => el('a', { href: '#' + id }, sceneTitle(id));
// "met in X" names where the evidence is, which readers took for where it was
// taught; so it becomes "last met in X" when X is not the KC's home scene.
// ctx.here: the scene the strip sits in ("in the lesson above", no self-link).
// ctx.group: the epilogue heading it sits under (its own scene goes unsaid).
function ktWhere(g, home, ctx) {
  if (!g.last) return [];
  const s = g.last.scene;
  if (s === ctx.here) return ['in the lesson above'];
  if (s === ctx.group) return [];
  return [s === home ? 'met in ' : 'last met in ', sceneLink(s)];
}
function ktPhrase(g, home, ctx) {
  const where = ktWhere(g, home, ctx);
  if (g.word) return [g.word === 'known' ? 'you said you know this' : 'you said this has faded', ...(where.length ? ['; ', ...where] : [])];
  if (g.state === 'new') return ['not met yet', ...(home && home !== ctx.group ? ['; taught in ', sceneLink(home)] : [])];
  const ago = [g.since >= KT_RULES.fadingScenes ? `${g.since} scenes ago` : null,
    g.days >= 1 ? `${plural(Math.floor(g.days), 'day')} ago` : null].filter(Boolean);
  const tail = [...where, ...(ago.length ? [`${where.length ? ', ' : ''}${ago.join(', ')}`] : [])];
  return [KT_LABEL[g.state], ...(tail.length ? [': ', ...tail] : [])];
}
// A row shows the guess and "Remind me"; the gloss and the reader's own word
// open together under it, since saying "I know this" follows from rereading.
// A word already given stays visible, pressed.
ktRow.n = 0;
function ktRow(id, g, ui) {
  const kc = KCS[id] || { name: id, gloss: '' };
  const n = ++ktRow.n, glossId = `lit-kt-gloss-${n}`, sayId = `lit-kt-say-${n}`;
  const open = ui.remind.has(id);
  const gloss = el('p', { class: 'lit-kt-gloss', id: glossId, hidden: !open }, kc.gloss);
  const say = (v, label) => el('button', { type: 'button', 'aria-pressed': String(g.word === v), 'data-kt-focus': `${id}:${v}`,
    onclick: () => kt.say(id, g.word === v ? null : v) }, label);
  const words = el('div', { class: 'lit-kt-actions', id: sayId, role: 'group', 'aria-label': `Your word on ${kc.name}`, hidden: !(open || g.word) },
    say('known', 'I know this'), say('faded', "It's faded"));
  const remind = el('button', { type: 'button', 'aria-expanded': String(open), 'aria-controls': `${glossId} ${sayId}`, 'data-kt-focus': `${id}:remind`,
    onclick: e => {
      gloss.hidden = !gloss.hidden;
      words.hidden = gloss.hidden && !g.word;
      e.currentTarget.setAttribute('aria-expanded', String(!gloss.hidden));
      gloss.hidden ? ui.remind.delete(id) : ui.remind.add(id);
    } }, 'Remind me');
  return el('li', { class: 'lit-kt-row', 'data-state': g.word ? `said-${g.word}` : g.state },
    el('div', { class: 'lit-kt-head' }, el('span', {}, el('strong', {}, kc.name), ' ', el('span', { class: 'lit-kt-state' }, ...ktPhrase(g, ui.home?.[id], ui))), remind),
    g.overruled ? el('p', { class: 'lit-kt-note' },
      `You said ${g.overruled.v === 'known' ? 'you knew this' : 'this had faded'}; since then you ${KT_DID[g.last.kind] || 'met it'}, so this is the page's guess again.`) : null,
    gloss, words);
}
// Re-render in place without losing keyboard focus or what the reader opened.
function ktRerender(host, kids) {
  const a = document.activeElement;
  const focus = host.contains(a) ? a.getAttribute('data-kt-focus') : null;
  const opened = Object.fromEntries([...host.querySelectorAll('details[data-kt-open]')].map(d => [d.dataset.ktOpen, d.open]));
  host.replaceChildren(...kids);
  for (const d of host.querySelectorAll('details[data-kt-open]')) if (d.dataset.ktOpen in opened) d.open = opened[d.dataset.ktOpen];
  if (focus) host.querySelector(`[data-kt-focus="${CSS.escape(focus)}"]`)?.focus();
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---- <lit-predict> -------------------------------------------------------
// Inline prediction defined in markup:
//   <lit-predict question="...">
//     <option correct feedback="...">Label</option> ...
//   </lit-predict>
class LitPredict extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    const options = [...this.querySelectorAll('option')].map(o => ({
      label: o.textContent.trim(), correct: o.hasAttribute('correct'), feedback: o.getAttribute('feedback') || '',
    }));
    const after = this.getAttribute('after');
    const scene = this.closest('lit-scene');
    this.replaceChildren();
    const card = el('div', { class: 'lit-work' }, el('div', { class: 'label' }, el('span', {}, 'Predict')));
    this.append(card);
    renderPrediction(card, { question: this.getAttribute('question'), options, after }, `${scene?.id}:predict`, () => {
      this.done = true;
      this.dispatchEvent(new CustomEvent('lit-worked', { bubbles: true }));
    });
  }
}

// ---- <lit-explore> -------------------------------------------------------
class LitExplore extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    this.spins = (this.getAttribute('spins') || '').split(/\s+/).filter(Boolean);
    const scene = this.closest('lit-scene');
    // A scene may sequence several explorables; each keeps its own progress.
    const idx = scene ? [...scene.querySelectorAll('lit-explore')].indexOf(this) : 0;
    this.key = `${scene?.id}:explore${idx > 0 ? `:${idx}` : ''}`;
    this.nth = Math.max(idx, 0);
    // Sequenced explorables open in order: a later prediction often builds on
    // (or would give away) the earlier exercise.
    this.prev = idx > 0 ? scene.querySelectorAll('lit-explore')[idx - 1] : null;
    const url = new URL(location.href);
    const wanted = url.searchParams.get(`spin-${scene?.id}`) || progress.get(`${this.key}:spin`);
    this.current = this.spins.find(s => s.endsWith(`-${wanted}`)) || this.spins[0];
    this.done = !!progress.get(`${this.key}:done`);
    this.card = el('div', { class: 'lit-work' });
    this.append(this.card);
    document.addEventListener('lit-kt', () => ktReady.then(() => this.renderBuilds()));
    // Load the explorable module only once its scene is first shown.
    if (scene && !scene.hasAttribute('active')) scene.addEventListener('lit-activate', () => this.render(), { once: true });
    else this.render();
  }

  async render() {
    const tag = this.current;
    const letter = tag.split('-').pop();
    const spinPicker = this.spins.length > 1
      ? el('span', { class: 'lit-spins', role: 'group', 'aria-label': 'Design spin (an authoring aid)' },
          'design spin:',
          ...this.spins.map(s => el('button', {
            type: 'button', 'aria-pressed': String(s === tag),
            onclick: () => { this.current = s; progress.set(`${this.key}:spin`, s.split('-').pop()); this.render(); },
          }, s.split('-').pop().toUpperCase())))
      : null;
    const status = el('div', { class: 'lit-status', 'aria-live': 'polite' });
    const stage = el('div', { class: 'lit-stage' });
    this.card.replaceChildren(el('div', { class: 'label' }, el('span', {}, 'Work it'), spinPicker));
    if (this.prev && !this.prev.done && !this.done) {
      this.card.append(el('p', { class: 'lit-placeholder' }, 'Opens when you finish the exercise above.'));
      this.prev.addEventListener('lit-worked', () => this.render(), { once: true });
      return;
    }

    const file = new URL(`../explorables/${tag.replace(/^x-/, '')}.js`, import.meta.url).href;
    try { await import(file); } catch (e) {
      this.card.append(el('div', { class: 'lit-placeholder' }, `Spin ${letter.toUpperCase()} (${tag}) is not built yet.`));
      console.warn(`lit-explore: could not load ${file}`, e);
      return;
    }
    const Ctor = customElements.get(tag);
    const lits = literacyExplanations(Ctor?.literacies);
    this.card.querySelector('.label').after(lits);
    // The essay's own conventions count too: what reading this page asks of
    // an exercise is folded into what the spin declares (see siteNeeds).
    this.knowledge = Ctor?.knowledge ? withSite(Ctor.knowledge, this.nth) : null;
    if (KT && Ctor) this.card.querySelector('.label').after(knowledgeView(this.knowledge));
    // A scene's second exercise re-cues how it got here.
    if (this.nth) lits.after(el('p', { class: 'lit-cue' }, el('strong', {}, 'Remember: '), KCS['site-second'].gloss));
    this.builds = null;
    if (Object.keys(this.knowledge?.needs || {}).length) {
      this.builds = el('div', { class: 'lit-builds-host' });
      lits.after(this.builds);
      this.remind ??= new Set();
      ktReady.then(() => this.renderBuilds());
    }
    const mount = () => {
      const x = document.createElement(tag);
      // Work state persists beside the rest of the reader's progress, so
      // "forget my progress" forgets it too.
      const stateKey = `${this.key}:${tag}:state`;
      x.store = { get: () => progress.get(stateKey), set: v => progress.set(stateKey, v) };
      x.addEventListener('lit-progress', e => {
        if (this.done) return;
        const { done, total, note } = e.detail || {};
        const left = note || (total ? `${done} of ${total}` : '');
        // Real text, not CSS content: every reader and tool should get the label.
        status.replaceChildren(...(left ? [el('strong', {}, 'Left to do: '), left] : []));
      });
      x.addEventListener('lit-complete', e => {
        status.setAttribute('data-done', '');
        status.replaceChildren(el('strong', {}, 'Done: '), e.detail?.note || 'Worked. You can continue.');
        if (!this.done) { this.done = true; progress.set(`${this.key}:done`, true); kt.completed(this.closest('lit-scene')?.id, this.knowledge); }
        this.dispatchEvent(new CustomEvent('lit-worked', { bubbles: true }));
      });
      stage.replaceChildren(x);
      if (this.done) { status.setAttribute('data-done', ''); status.replaceChildren(el('strong', {}, 'Done: '), 'Already worked. Explore again as you like.'); }
    };
    if (Ctor?.prediction) {
      const gate = el('div');
      this.card.append(gate, stage, status);
      renderPrediction(gate, Ctor.prediction, `${this.key}:${tag}:predict`, mount);
    } else {
      this.card.append(stage, status);
      mount();
    }
  }

  // What this exercise builds on, as the page guesses the reader holds it.
  async renderBuilds() {
    if (!this.builds?.isConnected) return;
    const home = await ktHomes();
    if (!this.builds?.isConnected) return;
    const needs = Object.entries(this.knowledge.needs);
    const prior = needs.filter(([, how]) => how !== 'taught-here').map(([id]) => id);
    const fresh = needs.filter(([, how]) => how === 'taught-here').map(([id]) => id);
    const snap = kt.snapshot();
    const here = this.closest('lit-scene')?.id;
    const gs = prior.map(id => [id, kt.guess(id, snap, here)]);
    // What the lesson above just taught folds into one line; only what is
    // carried over from earlier, or not met yet, gets a row.
    const above = gs.filter(([, g]) => !g.word && g.last?.scene === here);
    const carried = gs.filter(([, g]) => !above.some(([, a]) => a === g));
    const unmet = carried.filter(([, g]) => !g.word && g.state === 'new');
    const earlier = carried.filter(([, g]) => g.word || g.state !== 'new');
    const name = id => KCS[id]?.name || id;
    // Lead with what needs attention: named; the rest counted.
    const bucket = g => g.word ? `said-${g.word}` : g.state;
    const named = { faded: 'probably faded', fading: 'fading', 'said-faded': 'faded, by your word' };
    const counted = { fresh: 'fresh', 'said-known': 'known, by your word' };
    const parts = [
      ...Object.entries(named).map(([b, w]) => [earlier.filter(([, g]) => bucket(g) === b), w])
        .filter(([xs]) => xs.length).map(([xs, w]) => `${w}: ${xs.map(([id]) => name(id)).join(', ')}`),
      ...Object.entries(counted).map(([b, w]) => [earlier.filter(([, g]) => bucket(g) === b).length, w])
        .filter(([k]) => k).map(([k, w]) => k === earlier.length ? (k === 1 ? w : `all ${w}`) : `${k} ${w}`),
    ];
    const clauses = [
      earlier.length ? [earlier.length, `from earlier (${parts.join('; ')})`] : null,
      unmet.length ? [unmet.length, `you have not met yet (${unmet.map(([id]) => name(id)).join(', ')})`] : null,
      above.length ? [above.length, 'from the lesson above'] : null,
    ].filter(Boolean).map(([k, what], i) => `${i ? k : plural(k, 'thing')} ${what}`);
    const list = clauses.length > 1 ? `${clauses.slice(0, -1).join(', ')} and ${clauses.at(-1)}` : clauses[0];
    const summary = prior.length
      ? `Builds on ${list}${fresh.length ? `; explains ${fresh.length} itself` : ''}.`
      : `Introduces ${plural(fresh.length, 'new thing')}.`;
    // Opens when something carried over needs a look. The reader's own toggle
    // holds until that advice changes (say, once the lesson above is read).
    const want = carried.some(([, g]) => !g.word && (g.state === 'faded' || g.state === 'new'));
    const was = this.builds.querySelector('details.lit-builds');
    const open = was && this.buildsWant === want ? was.open : want;
    this.buildsWant = want;
    const details = el('details', { class: 'lit-builds', open },
      el('summary', { 'data-kt-focus': 'summary' }, summary),
      carried.length ? el('ul', { class: 'lit-kt-list' }, ...carried.map(([id, g]) => ktRow(id, g, { remind: this.remind, home, here }))) : null,
      above.length ? el('p', { class: 'lit-kt-above' }, `From the lesson above: ${above.map(([id]) => name(id)).join(', ')}.`) : null,
      fresh.length ? el('p', { class: 'lit-kt-new' }, `Explained in this exercise: ${fresh.map(id => KCS[id]?.name || id).join(', ')}.`) : null,
      el('p', { class: 'lit-kt-fine' }, 'A guess from what you did on this page, kept only in this browser. Nothing is added up, and your word overrides it. ',
        el('a', { href: '#roots' }, 'The whole record is at the end.')));
    ktRerender(this.builds, [details]);
  }
}

// ---- <lit-quote cite="Author, Title (year)" href="..."> ------------------
class LitQuote extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    const body = [...this.childNodes];
    const href = this.getAttribute('href');
    const cite = this.getAttribute('cite') || '';
    this.replaceChildren(
      el('figure', { style: 'margin:0' },
        el('blockquote', {}, ...body),
        el('figcaption', {}, href ? el('a', { href }, cite) : cite)),
    );
  }
}

// ---- <lit-meta disciplines="A; B" asof="2026-11"> ------------------------
class LitMeta extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    const ds = (this.getAttribute('disciplines') || '').split(';').map(s => s.trim()).filter(Boolean);
    const kids = [...this.childNodes];
    this.replaceChildren(
      el('div', { class: 'disciplines', 'aria-label': 'Disciplines in play' },
        el('strong', { style: 'margin-right:.25rem' }, 'Disciplines in play:'),
        ...ds.map(d => el('span', {}, d))),
      ...kids,
      this.hasAttribute('asof') ? el('p', { class: 'asof' }, `Claims here are current as of ${this.getAttribute('asof')}.`) : null,
    );
  }
}

// ---- <lit-ladder current="author"> ---------------------------------------
class LitLadder extends HTMLElement {
  static observedAttributes = ['current'];
  connectedCallback() { this.render(); }
  attributeChangedCallback() { this.render(); }
  render() {
    const cur = RUNGS.findIndex(([id]) => id === this.getAttribute('current'));
    this.setAttribute('aria-label', 'Where the argument has brought you');
    this.replaceChildren(...RUNGS.flatMap(([id, label], i) => [
      i ? el('span', { class: 'sep', 'aria-hidden': 'true' }, '›') : null,
      el('span', { class: 'rung', 'data-state': i < cur ? 'past' : i === cur ? 'current' : 'future' }, label),
    ]).filter(Boolean));
  }
}

// ---- <lit-course> --------------------------------------------------------
class LitCourse extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    this.scenes = [...this.querySelectorAll(':scope > lit-scene')];
    const ladder = el('lit-ladder');
    const saved = progress.get('toc');
    const tocOpen = saved ?? matchMedia('(min-width: 901px)').matches;
    this.tocToggle = el('button', { type: 'button', class: 'lit-toc-toggle', 'aria-controls': 'lit-toc',
      onclick: () => this.setToc(this.getAttribute('data-toc') !== 'open', true) }, 'Contents');
    const top = el('header', { class: 'lit-top' },
      this.tocToggle,
      el('a', { class: 'brand', href: '#' + this.scenes[0].id }, this.getAttribute('title') || 'Literacy', ' ', el('span', {}, this.getAttribute('subtitle') || '')),
      ladder,
      el('button', { type: 'button', title: 'Forget all predictions and progress in this browser', onclick: () => {
        if (confirm('Forget your predictions and progress in this browser?')) { progress.clear(); location.reload(); }
      } }, 'Reset'),
    );
    this.ladder = ladder;
    // Scroll targets clear the sticky top bar, whose height varies as it wraps.
    new ResizeObserver(() => document.documentElement.style.setProperty('--lit-top-h', `${top.offsetHeight}px`)).observe(top);
    this.toc = el('nav', { class: 'lit-toc', id: 'lit-toc', 'aria-label': 'Scenes' });
    this.setToc(tocOpen, false);
    // On a narrow screen, picking a scene from the contents gets out of the way.
    this.toc.addEventListener('click', e => {
      if (e.target.closest('a') && !matchMedia('(min-width: 901px)').matches) this.setToc(false, false);
    });
    const main = el('main', { class: 'lit-main' }, ...this.scenes);
    this.replaceChildren(top, el('div', { class: 'lit-shell' }, this.toc, main));

    this.scenes.forEach((s, i) => s.append(this.nextBar(s, this.scenes[i + 1])));
    this.addEventListener('lit-worked', () => { this.renderToc(); this.updateNext(); });
    addEventListener('hashchange', () => this.route());
    this.route();
  }

  setToc(open, remember) {
    this.setAttribute('data-toc', open ? 'open' : 'closed');
    this.tocToggle.setAttribute('aria-expanded', String(open));
    if (remember) progress.set('toc', open);
  }

  // A scene is worked when every gate in all three threads is done:
  // the lesson marked read, every exercise worked, the stance taken.
  worked(scene) {
    return [...scene.querySelectorAll('lit-readcheck, lit-explore, lit-predict, lit-stance')].every(x => x.done);
  }

  nextBar(scene, next) {
    const bar = el('div', { class: 'lit-next' });
    if (!next) { bar.append(el('small', {}, 'The end. Thank you for reading, and for writing.')); return bar; }
    const btn = el('button', { type: 'button', onclick: () => {
      const pending = this.pending(scene);
      if (pending.length) return this.nudge(pending);
      if (this.argueWaiting(scene)) this.revealArgue(scene);
      else location.hash = next.id;
    } }, scene.getAttribute('continue-label') || `Continue: ${next.getAttribute('title')}`);
    const hint = el('small', { 'aria-live': 'polite' });
    bar.append(btn, hint);
    scene._next = { btn, hint };
    return bar;
  }

  // What still needs the reader before Continue works, in reading order. Only
  // things they can see: exercises hide behind an unread lesson, and a late
  // argument's stance does not count until the argument has interjected.
  pending(scene) {
    const gates = [...scene.querySelectorAll('lit-readcheck, lit-explore, lit-predict, lit-stance')].filter(x => !x.done);
    if (gates.some(x => x.matches('lit-readcheck'))) return gates.filter(x => x.matches('lit-readcheck'));
    if (this.argueWaiting(scene)) return gates.filter(x => !x.matches('lit-stance'));
    return gates;
  }

  // The pending gates in words, so a blocked Continue says what is left.
  todo(scene) {
    const xs = [...scene.querySelectorAll('lit-explore')];
    const name = x => x.matches('lit-readcheck') ? 'mark the lesson read'
      : x.matches('lit-predict') ? 'make the prediction'
      : x.matches('lit-stance') ? 'take a stance'
      : xs.length > 1 ? `finish exercise ${xs.indexOf(x) + 1} of ${xs.length}` : 'finish the exercise';
    return this.pending(scene).map(name).join(', ');
  }

  // A disabled-looking Continue still takes clicks: it wiggles what is left to do.
  nudge(items) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    items[0].scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
    for (const x of items) {
      x.classList.remove('lit-wiggle');
      void x.offsetWidth; // restart the animation on repeated clicks
      x.classList.add('lit-wiggle');
      x.addEventListener('animationend', () => x.classList.remove('lit-wiggle'), { once: true });
    }
  }

  // Progressive reveal: a scene with argue="late" keeps its argument out of
  // sight until the reader first tries to continue. Then the margin interjects,
  // and its stance becomes one more thing to do before moving on.
  argueWaiting(scene) {
    return scene.getAttribute('argue') === 'late' && !scene.hasAttribute('data-argue-shown');
  }

  revealArgue(scene) {
    scene.setAttribute('data-argue-shown', '');
    progress.set(`${scene.id}:argue-shown`, true);
    this.toggleAttribute('data-argue-hidden', false);
    const argue = scene.querySelector(':scope > lit-argue');
    if (argue) {
      argue.classList.add('interject');
      argue.tabIndex = -1;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const sticky = getComputedStyle(argue).position === 'sticky';
      const target = sticky ? scene.querySelector(':scope > lit-teach') || argue : argue;
      target.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
      argue.focus({ preventScroll: true });
    }
    this.updateNext();
  }

  updateNext() {
    for (const s of this.scenes) {
      if (!s._next) continue;
      const { btn, hint } = s._next;
      if (this.argueWaiting(s)) {
        const ready = [...s.querySelectorAll('lit-readcheck, lit-explore, lit-predict')].every(x => x.done);
        btn.setAttribute('aria-disabled', String(!ready));
        hint.textContent = 'Work this scene to continue in order, or jump anywhere from the contents.';
        hint.hidden = ready;
        continue;
      }
      const ok = this.worked(s);
      btn.setAttribute('aria-disabled', String(!ok));
      const stanceLeft = [...s.querySelectorAll('lit-readcheck, lit-explore, lit-predict')].every(x => x.done);
      hint.textContent = stanceLeft
        ? 'One more thing: the argument wants your stance before you move on.'
        : `Still to do: ${this.todo(s)}. Or jump anywhere from the contents.`;
      hint.hidden = ok;
    }
  }

  renderToc() {
    const groups = [];
    for (const s of this.scenes) {
      const act = s.getAttribute('act') || '';
      if (!groups.length || groups.at(-1).act !== act) groups.push({ act, scenes: [] });
      groups.at(-1).scenes.push(s);
    }
    const cur = this.current?.id;
    this.toc.replaceChildren(...groups.flatMap(g => {
      const opening = g.scenes.find(s => s.hasAttribute('interstitial'));
      return [
      g.act ? el('h2', {}, opening
        ? el('a', { href: '#' + opening.id, 'aria-current': opening.id === cur ? 'page' : false }, g.act)
        : g.act) : null,
      el('ol', {}, ...g.scenes.filter(s => !s.hasAttribute('interstitial')).map(s => el('li', {},
        el('a', { href: '#' + s.id, 'aria-current': s.id === cur ? 'page' : false, 'data-state': this.worked(s) ? 'worked' : 'open' },
          el('span', { class: 'mark', 'aria-hidden': 'true' }, this.worked(s) ? '●' : '○'),
          s.getAttribute('title'))))),
      ];
    }).filter(Boolean));
  }

  observeReveal(scene) {
    if (scene._revealing) return;
    scene._revealing = true;
    const kids = [...scene.children].filter(k => !k.matches('header, .lit-titlecard'));
    if (!('IntersectionObserver' in window)) { kids.forEach(k => k.setAttribute('data-seen', '')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.setAttribute('data-seen', ''); io.unobserve(e.target); }
    }), { threshold: 0.25 });
    kids.forEach(k => io.observe(k));
  }

  route() {
    const wasInterstitial = this.current?.hasAttribute('interstitial');
    const id = location.hash.slice(1);
    const scene = this.scenes.find(s => s.id === id) || this.scenes[0];
    this.scenes.forEach(s => s.toggleAttribute('active', s === scene));
    scene.dispatchEvent(new Event('lit-activate'));
    const wasBare = this.hasAttribute('data-bare');
    const bare = scene.getAttribute('chrome') === 'none';
    this.toggleAttribute('data-bare', bare);
    this.toggleAttribute('data-interstitial', scene.hasAttribute('interstitial'));
    if (wasBare && !bare) {
      this.classList.add('lit-unfurl');
      setTimeout(() => this.classList.remove('lit-unfurl'), 1200);
    }
    if (bare) this.observeReveal(scene);
    this.current = scene;
    // The ladder belongs to the argument: hide it wherever the argument is not on stage yet.
    this.toggleAttribute('data-argue-hidden', !scene.querySelector(':scope > lit-argue') || this.argueWaiting(scene));
    this.ladder.setAttribute('current', scene.getAttribute('rung') || 'consumer');
    const rungLabel = (RUNGS.find(([r]) => r === scene.getAttribute('rung')) || RUNGS[0])[1];
    scene.querySelectorAll('lit-argue').forEach(a => a.setAttribute('data-rung-label', ` · ${rungLabel}`));
    document.title = `${scene.getAttribute('title')} · ${this.getAttribute('title') || 'Literacy'}`;
    this.renderToc();
    this.updateNext();
    if (id) scrollTo({ top: 0 });
    if (id && (scene.hasAttribute('interstitial') || wasInterstitial)) {
      const heading = scene.querySelector('header h1');
      heading?.setAttribute('tabindex', '-1');
      // Let native fragment navigation finish before placing keyboard focus.
      requestAnimationFrame(() => {
        if (this.current === scene) heading?.focus({ preventScroll: true });
      });
    }
  }
}

class LitScene extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    const head = el('header', {},
      el('div', { class: 'act' }, this.hasAttribute('interstitial')
        ? (this.getAttribute('act') || '').split(' · ')[0]
        : this.getAttribute('act') || ''),
      el('h1', {}, this.getAttribute('title')),
      this.getAttribute('dek') ? el('p', { class: 'dek' }, this.getAttribute('dek')) : null);
    const specimen = this.querySelector(':scope > lit-specimen');
    if (specimen) head.prepend(specimen);
    this.prepend(head);
    if (progress.get(`${this.id}:argue-shown`)) this.setAttribute('data-argue-shown', '');
    // Teach gate: the work thread waits behind "I've read this".
    const firstWork = this.querySelector(':scope > lit-explore, :scope > lit-predict');
    if (firstWork && this.querySelector(':scope > lit-teach')) firstWork.before(el('lit-readcheck'));
    // A lesson with no exercise has no "I've read it" gate (the coda, the
    // epilogue): for knowledge tracing, opening it counts as reading it, once.
    else if (sceneTeaches(this).length) this.addEventListener('lit-activate', () => ktReady.then(() => {
      if ((progress.get('kt:events') || []).some(e => e.scene === this.id && e.kind === 'read')) return;
      kt.recordNow(this.id, sceneTeaches(this).map(id => [id, 'read']));
    }));
  }
}

// ---- <lit-specimen>: an illustration, pasted inline --------------------
// Not an <img>: CSS can't reach inside an image, and inline the drawing takes
// the theme's inks. width and height reserve its box before the file arrives,
// as they do for <img>. A file that fails to load leaves the box empty.
class LitSpecimen extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    const w = this.getAttribute('width'), h = this.getAttribute('height');
    if (w && h) this.style.aspectRatio = `${w} / ${h}`;
    fetch(this.getAttribute('src'))
      .then(r => r.ok ? r.text() : Promise.reject(r.status))
      .then(text => {
        const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
        if (doc.querySelector('parsererror')) return;
        this.replaceChildren(document.importNode(doc.documentElement, true));
      })
      .catch(() => {});
  }
}

// ---- <lit-readcheck>: self-certify the teaching prose ------------------
class LitReadcheck extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    this.scene = this.closest('lit-scene');
    this.key = `${this.scene?.id}:read`;
    this.done = !!progress.get(this.key);
    this.render();
  }
  render() {
    this.scene?.toggleAttribute('data-read', this.done);
    if (this.done) { this.replaceChildren(el('p', { class: 'lit-readcheck-done', tabindex: '-1' }, 'You marked the lesson as read. The work is below.')); return; }
    this.replaceChildren(el('div', { class: 'lit-readcheck' },
      el('p', {}, 'Read the lesson above, then open the exercises.'),
      el('button', { type: 'button', onclick: () => {
        this.done = true; progress.set(this.key, true); this.render();
        if (this.scene) kt.record(this.scene.id, sceneTeaches(this.scene).map(id => [id, 'read']));
        this.firstElementChild.focus();
        this.dispatchEvent(new CustomEvent('lit-worked', { bubbles: true }));
      } }, "I've read it: show me the work")));
  }
}

// ---- <lit-stance stem="When a chatbot ..., I"> ---------------------------
// The argument's self-assessment. Any answer is fine, including your own
// words; answering is what lets you continue. Each option completes the
// stem, so answers assemble into the epilogue's manifesto.
//   <option>...</option>
class LitStance extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    const scene = this.closest('lit-scene');
    this.key = `${scene?.id}:stance`;
    this.stem = this.getAttribute('stem') || '';
    this.options = [...this.querySelectorAll('option')].map(o => ({ label: o.textContent.trim() }));
    this.render();
  }
  get answer() { return progress.get(this.key); }
  choose(answer) {
    const first = !this.answer;
    progress.set(this.key, answer);
    // Taking a stance uses what the prologue taught about the argument.
    const scene = this.closest('lit-scene');
    if (first && scene) kt.record(scene.id, STANCE_NEEDS.map(id => [id, 'used']));
    this.render();
    this.dispatchEvent(new CustomEvent('lit-worked', { bubbles: true }));
  }
  render() {
    const saved = this.answer;
    this.done = !!saved;
    const other = el('input', { class: 'lit-stance-input', type: 'text', placeholder: 'finish the sentence yourself',
      'aria-label': `${this.stem} (in your own words)`, value: saved?.pick === 'other' ? saved.label : '' });
    // Readers often retype the stem's last word ("…, I" + "I ask …"); drop the repeat.
    const last = this.stem.trim().split(/\s+/).pop() || '';
    const tidy = t => t.toLowerCase().startsWith(last.toLowerCase() + ' ') ? t.slice(last.length + 1).trim() : t;
    const saveOther = () => { const t = tidy(other.value.trim()); if (t) this.choose({ pick: 'other', label: t }); };
    other.addEventListener('keydown', e => { if (e.key === 'Enter') saveOther(); });
    this.replaceChildren(el('div', { class: 'lit-stance' },
      el('p', { class: 'lit-stance-q' }, 'Where do you stand? ', el('span', { class: 'stem' }, `${this.stem} …`)),
      el('div', { class: 'lit-stance-options', role: 'group', 'aria-label': this.stem },
        ...this.options.map((o, i) => el('button', {
          type: 'button', 'aria-pressed': String(saved?.pick === i),
          onclick: () => this.choose({ pick: i, label: o.label }),
        }, `… ${o.label}`))),
      el('div', { class: 'lit-stance-other' }, other, el('button', { type: 'button', onclick: saveOther }, 'Use my words')),
      // The first stance in the essay explains where answers go, once,
      // below the options so the stem and its endings stay together.
      document.querySelector('lit-stance') === this
        ? el('p', { class: 'lit-stance-intro' }, 'Your answers are saved only in this browser and never sent anywhere. You will get a chance to reflect on your choices at the end of the essay.')
        : null,
      saved ? el('p', { class: 'lit-stance-noted', 'aria-live': 'polite' },
        'Noted. Every answer is fine here, and you can change it any time; it lives only in this browser.') : null));
  }
}

// ---- <lit-roots>: the epilogue's record of what you said -----------------
// Descriptive, not scored: it shows each stance you took, scene by scene, and
// lets you choose (opt-in, per line) which ones become an AGENTS.md preamble.
// Nothing becomes an instruction to your agents unless you tick it.
class LitRoots extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    this.closest('lit-scene')?.addEventListener('lit-activate', () => this.render());
    this.render();
  }
  stances() {
    return [...document.querySelectorAll('lit-scene')].flatMap(s => [...s.querySelectorAll('lit-stance')].map(st => ({
      id: s.id, title: s.getAttribute('title'), stem: st.stem || st.getAttribute('stem'), answer: progress.get(`${s.id}:stance`),
    })));
  }
  render() {
    const all = this.stances();
    const answered = all.filter(s => s.answer);
    const own = answered.filter(s => s.answer.pick === 'other').length;
    const chosen = new Set(progress.get('roots:include') || []);
    const line = s => `- ${s.stem} ${s.answer.label.replace(/[.\s]+$/, '')}.`;

    const name = el('input', { type: 'text', class: 'lit-stance-input', 'aria-label': 'Your name (optional)',
      placeholder: 'your name (optional, stays in this browser)', value: progress.get('roots:name') || '' });
    const draft = () => {
      const picked = answered.filter(s => chosen.has(s.id));
      return [
        '# What my agents should know about me',
        '',
        picked.length
          ? 'I worked through an argument about AI literacy and chose these statements as my own. Take them into account when you work with me, and ask me when they conflict with a request.'
          : 'Tick statements above to include them here.',
        '',
        ...picked.map(line),
        '',
        name.value.trim() ? `Signed, ${name.value.trim()}` : '',
      ].join('\n').trim() + '\n';
    };
    const text = el('textarea', { class: 'lit-roots-text', rows: 12, 'aria-label': 'Your AGENTS.md preamble' });
    const saved = progress.get('roots:text');
    text.value = saved ?? draft();
    const stale = el('p', { class: 'lit-roots-stale', 'aria-live': 'polite' });
    const checkStale = () => {
      const current = progress.get('roots:text');
      const edited = current != null && current !== progress.get('roots:basis');
      stale.textContent = edited && progress.get('roots:basis') !== draft()
        ? 'Your stances or choices changed since you edited this. "Rebuild" refreshes it (your edits will be replaced).' : '';
    };
    const rebuild = () => {
      text.value = draft();
      progress.set('roots:text', text.value); progress.set('roots:basis', text.value);
      stale.textContent = ''; status.textContent = 'Rebuilt from your chosen statements.';
    };
    text.addEventListener('input', () => progress.set('roots:text', text.value));
    name.addEventListener('change', () => { progress.set('roots:name', name.value); checkStale(); });
    const status = el('span', { class: 'lit-roots-status', 'aria-live': 'polite' });
    const download = () => {
      const a = el('a', { href: URL.createObjectURL(new Blob([text.value], { type: 'text/markdown' })), download: 'AGENTS.md' });
      a.click(); URL.revokeObjectURL(a.href); status.textContent = 'Downloaded AGENTS.md.';
    };

    const record = el('ol', { class: 'lit-roots-list' }, ...all.map(s => {
      const box = s.answer ? el('input', { type: 'checkbox', id: `roots-${s.id}`, checked: chosen.has(s.id),
        onchange: e => {
          e.target.checked ? chosen.add(s.id) : chosen.delete(s.id);
          progress.set('roots:include', [...chosen]);
          if (progress.get('roots:text') == null || progress.get('roots:text') === progress.get('roots:basis')) rebuild();
          else checkStale();
        } }) : null;
      return el('li', {},
        el('div', { class: 'lit-roots-item' },
          box,
          el('label', { for: box ? `roots-${s.id}` : false },
            s.stem, ' ', s.answer
              ? el('strong', {}, s.answer.label, s.answer.pick === 'other' ? el('span', { class: 'mine' }, ' (your words)') : null)
              : el('span', { class: 'muted' }, '(not answered yet)'))),
        el('a', { class: 'revisit', href: '#' + s.id }, `${s.title}: revisit`));
    }));

    this.replaceChildren(
      el('div', { class: 'lit-roots-stats' },
        el('div', {}, el('strong', {}, `${answered.length} of ${all.length}`), ' stances taken'),
        el('div', {}, el('strong', {}, String(own)), ' in your own words')),
      el('p', {}, 'This record carries no score. Agreeing, disagreeing and declining all count as taking part. Each line links back to its scene if you want to revise an answer you have outgrown.'),
      record,
      el('h2', {}, 'Write it down, if you want to'),
      el('p', {}, 'Tick the statements you want your own agents to know. Only ticked lines go into the AGENTS.md below, and you can edit it freely. It never leaves this browser unless you copy or download it.'),
      name, text, stale,
      el('div', { class: 'lit-roots-actions' },
        el('button', { type: 'button', onclick: async () => { await navigator.clipboard.writeText(text.value); status.textContent = 'Copied.'; } }, 'Copy'),
        el('button', { type: 'button', onclick: download }, 'Download AGENTS.md'),
        el('button', { type: 'button', onclick: rebuild }, 'Rebuild from my ticks'),
        status),
    );
    if (saved == null) progress.set('roots:basis', text.value);
    checkStale();
  }
}

// ---- <lit-knowledge>: the epilogue's record of what you met ----------------
// The reader-facing side of knowledge tracing: every KC, grouped by the scene
// that first teaches it, with the page's guess and the reader's word.
class LitKnowledge extends HTMLElement {
  connectedCallback() {
    if (this._built) return; this._built = true;
    this.scene = this.closest('lit-scene');
    this.remind = new Set();
    this.scene?.addEventListener('lit-activate', () => this.render());
    document.addEventListener('lit-kt', () => this.render());
    this.render();
  }
  async render() {
    if (this.scene && !this.scene.hasAttribute('active')) return;
    await ktReady;
    const home = await ktHomes();
    // Reading the record does not age what it records: its own scene is not
    // counted as a scene since.
    const snap = kt.snapshot();
    snap.path = snap.path.map(id => id === this.scene?.id ? null : id);
    const gs = Object.keys(KCS).map(id => [id, kt.guess(id, snap, null)]);
    const bucket = g => g.word ? 'word' : g.state;
    const counts = [['fresh', 'Fresh'], ['fading', 'Fading'], ['faded', 'Probably faded'], ['word', 'Your word'], ['new', 'Not met yet']]
      .map(([b, label]) => el('div', {}, el('strong', {}, String(gs.filter(([, g]) => bucket(g) === b).length)), ' ', label.toLowerCase()));
    const scenes = [...document.querySelectorAll('lit-scene')].map(s => s.id);
    const groups = [...scenes, null].map(sid => {
      const ui = { remind: this.remind, home, group: sid };
      const mine = gs.filter(([id]) => (home[id] ?? null) === sid);
      if (!mine.length) return null;
      const met = mine.filter(([, g]) => g.word || g.state !== 'new');
      const unmet = mine.filter(([, g]) => !g.word && g.state === 'new');
      const tally = [['fresh', 'fresh'], ['fading', 'fading'], ['faded', 'probably faded'], ['word', 'by your word'], ['new', 'not met yet']]
        .map(([b, w]) => [mine.filter(([, g]) => bucket(g) === b).length, w]).filter(([k]) => k).map(([k, w]) => `${k} ${w}`);
      return el('section', { class: 'lit-knowledge-scene' },
        el('h3', {}, sid ? sceneLink(sid) : 'Not taught in any scene'),
        el('p', { class: 'lit-knowledge-count' }, `${plural(mine.length, 'thing')}: ${tally.join(', ')}.`),
        met.length ? el('ul', { class: 'lit-kt-list' }, ...met.map(([id, g]) => ktRow(id, g, ui))) : null,
        unmet.length ? el('details', { 'data-kt-open': `unmet-${sid}` },
          el('summary', { 'data-kt-focus': `unmet-${sid}` }, `${unmet.length} not met yet`),
          el('ul', { class: 'lit-kt-list' }, ...unmet.map(([id, g]) => ktRow(id, g, ui)))) : null);
    });
    ktRerender(this, [
      el('h2', {}, 'What you met here, as this page guesses it'),
      el('p', {}, 'Everything you met on the way, from tokens to trust roots, including how to read this page itself. Each item carries the page\'s guess at how fresh it is for you, made only from what you did here, never from how well you did, and kept only in this browser. Your word overrides the guess.'),
      el('p', {}, 'Keeping a record like this is called ',
        el('a', { href: 'https://en.wikipedia.org/wiki/Bayesian_knowledge_tracing' }, 'knowledge tracing'),
        '; this page uses a far simpler rule than the Bayesian kind. Looking it over and deciding what you really know is ',
        el('a', { href: 'https://en.wikipedia.org/wiki/Metacognition' }, 'metacognition'),
        ', thinking about your own thinking. It is also a job you can hand an agent: ask it to trace what readers of your own writing, lessons or instructions must already know, and where they first learn it. A machine that reads at length is good at noticing what a reader has not been told yet. The editors of this essay ask theirs to, every time an exercise changes.'),
      el('div', { class: 'lit-knowledge-stats' }, ...counts),
      ...groups.filter(Boolean),
    ]);
  }
}

// Order matters: children upgrade before the course reads their state.
customElements.define('lit-readcheck', LitReadcheck);
customElements.define('lit-stance', LitStance);
customElements.define('lit-roots', LitRoots);
customElements.define('lit-knowledge', LitKnowledge);
customElements.define('lit-specimen', LitSpecimen);
customElements.define('lit-scene', LitScene);
customElements.define('lit-predict', LitPredict);
customElements.define('lit-explore', LitExplore);
customElements.define('lit-quote', LitQuote);
customElements.define('lit-meta', LitMeta);
customElements.define('lit-ladder', LitLadder);
// <lit-dissent>: the strongest counterargument, so the argument models arguing back.
// <lit-human>: text written by a named person, not by AI; shown as such.
for (const t of ['lit-teach', 'lit-argue', 'lit-aside', 'lit-dissent', 'lit-human']) customElements.define(t, class extends HTMLElement {});
customElements.define('lit-term', class extends HTMLElement { connectedCallback() { this.tabIndex = 0; } });
customElements.define('lit-course', LitCourse);
