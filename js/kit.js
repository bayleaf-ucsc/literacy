// Explorable kit: the contract every explorable spin builds on.
//
//   import { Explorable, h } from '../js/kit.js';
//   class TokensA extends Explorable {
//     static prediction = { question, options: [{ label, correct, feedback }], after };
//     static css = `...`;                 // extra styles for this spin's shadow root
//     mount(root) { ... }                 // build UI into the shadow root
//   }
//   customElements.define('x-tokens-a', TokensA);
//
// Call this.progress(done, total, note) as the learner works, and
// this.complete(note) once they have genuinely worked it (not on first click).
// Theme tokens (--lit-*) inherit into the shadow root; use them, not raw colors.
//
// Knowledge tracing: what must the reader already know, and will they still?
//   static knowledge = {
//     needs: { 'param-bits': 'cue', 'tok-def': 'assumed' },  // ids from js/kcs.js
//     teaches: ['param-fit'],                                 // practised to completion here
//   };
// A need is 'assumed' (taught earlier; the lint warns when that was 3+ content
// scenes ago), 'cue' (this exercise calls this.cue(id) to re-cue it), or
// 'taught-here' (its own copy teaches it before demanding it). Every id in
// teaches should match a step in this.steps(), so finishing means practising.
// `node scripts/kt.mjs` checks all of this against the order of the essay.
//
// Work state: this.state is a plain object that survives reloads once you call
// this.save(). Restore the UI from it in mount(). this.steps([{ label, done }])
// reports progress by naming what is left (the shell prints "Left to do: ...").

import { KCS } from './kcs.js';

export const baseCSS = `
:host { display: block; font: 0.95rem/1.5 var(--lit-font-ui); color: var(--lit-fg); }
* { box-sizing: border-box; }
button, select, input { font: inherit; color: inherit; }
button {
  cursor: pointer; padding: 0.35rem 0.75rem; border-radius: var(--lit-radius);
  border: 1px solid var(--lit-border); background: var(--lit-surface);
}
button:hover:not(:disabled) { border-color: var(--lit-work); }
button.primary { background: var(--lit-work); border-color: var(--lit-work); color: var(--lit-bg); font-weight: 600; }
button:disabled { opacity: 0.55; cursor: default; }
button:focus-visible, input:focus-visible, select:focus-visible, [tabindex]:focus-visible { outline: 3px solid var(--lit-work); outline-offset: 2px; }
input[type=range] { width: 100%; accent-color: var(--lit-work); }
.card { background: var(--lit-surface); border: 1px solid var(--lit-border); border-radius: var(--lit-radius); padding: 0.75rem 0.9rem; }
.row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.grid2 { display: grid; gap: 0.75rem; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); }
.muted { color: var(--lit-muted); }
.mono { font-family: var(--lit-font-mono); }
.big { font-size: 1.6rem; font-weight: 650; font-variant-numeric: tabular-nums; }
.num { font-variant-numeric: tabular-nums; }
/* A token chip: shows leading spaces as a visible dot. */
.tok {
  display: inline-flex; align-items: baseline; gap: 0.3rem;
  font-family: var(--lit-font-mono); white-space: pre;
  padding: 0.1rem 0.4rem; border-radius: 4px; border: 1px solid var(--lit-border);
  background: var(--lit-teach-tint);
}
.tok .id { font-size: 0.7em; color: var(--lit-muted); }
.bar { height: 0.8rem; border-radius: 3px; background: var(--lit-work); }
/* Visually hidden, still read aloud: state that is otherwise only a color or a mark. */
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: pre; }
.debrief { margin-top: 0.75rem; padding: 0.6rem 0.8rem; border-left: 3px solid var(--lit-work); background: var(--lit-surface); }
/* A re-cue of something taught earlier, in the Teach thread's colors. */
.cue { margin: 0.5rem 0; padding: 0.35rem 0.7rem; border-left: 3px solid var(--lit-teach); background: var(--lit-teach-tint); font-size: 0.9em; }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;

// ?light in the URL mounts explorables in the light DOM instead of a shadow
// root: a testing aid for agent browsers that cannot see into shadow roots.
// Styles are fenced with @scope, so the page's own styles may bleed in a little.
const LIGHT = new URLSearchParams(location.search).has('light');

export class Explorable extends HTMLElement {
  static prediction = null;
  static knowledge = null;
  static css = '';
  connectedCallback() {
    if (this.root) return;
    const style = document.createElement('style');
    const css = baseCSS + this.constructor.css;
    if (LIGHT) {
      this.root = document.createElement('div');
      // Explorables restore focus through root.activeElement, as on a shadow root.
      Object.defineProperty(this.root, 'activeElement', {
        get: () => this.root.contains(document.activeElement) ? document.activeElement : null,
      });
      style.textContent = `@scope (${this.localName}) { ${css.replaceAll(':host', ':scope')} }`;
      this.append(this.root);
    } else {
      this.root = this.attachShadow({ mode: 'open' });
      style.textContent = css;
    }
    this.root.append(style);
    this.mount(this.root);
  }
  mount(_root) {}
  progress(done, total, note) {
    this.dispatchEvent(new CustomEvent('lit-progress', { bubbles: true, composed: true, detail: { done, total, note } }));
  }
  // Progress as a checklist: the shell shows the labels of the steps not done.
  steps(list) {
    const left = list.filter(s => !s.done).map(s => s.label);
    this.progress(list.length - left.length, list.length, left.join('; '));
  }
  // "Remember: ..." for a knowledge component taught earlier (see js/kcs.js).
  cue(id) {
    const kc = KCS[id];
    if (!kc) console.warn(`${this.localName}: unknown knowledge component "${id}"`);
    return h('p', { class: 'cue', 'data-kc': id }, h('strong', {}, 'Remember: '), kc ? kc.gloss : id);
  }
  // Work state that survives reloads. The shell supplies this.store; without
  // one (a bare test page) state lives only in memory.
  get state() {
    if (!this._state) {
      const saved = this.store?.get();
      this._state = saved && typeof saved === 'object' ? saved : {};
    }
    return this._state;
  }
  save() { this.store?.set(this.state); }
  complete(note) {
    if (this._completed) return;
    this._completed = true;
    this.dispatchEvent(new CustomEvent('lit-complete', { bubbles: true, composed: true, detail: { note } }));
  }
}

// Tiny hyperscript: h('button', { class: 'primary', onclick }, 'Go').
// Attributes starting with "on" become listeners; "style" may be an object.
export function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else if (v === true) n.setAttribute(k, '');
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  n.append(...kids.flat(Infinity).filter(k => k != null && k !== false));
  return n;
}

// Format helpers shared by numeric explorables.
export const fmt = {
  n(x, digits = 2) {
    const units = [[1e15, ' quadrillion'], [1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million'], [1e3, ' thousand']];
    for (const [v, s] of units) if (Math.abs(x) >= v) return (x / v).toPrecision(digits + 1).replace(/\.0+$/, '') + s;
    return String(Math.round(x));
  },
  usd(x) { return x < 0.01 ? `$${x.toFixed(4)}` : `$${x.toFixed(2)}`; },
};
