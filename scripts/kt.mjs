// Knowledge-tracing lint: does each exercise demand only what the essay has
// already taught, recently enough to remember? Text output only.
//
//   python3 -m http.server 8811 &          (from the repo root)
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/kt.mjs
//   ... node scripts/kt.mjs --seeds home   (a playtester's seed for one scene)
//
// Walks the content scenes in order. A knowledge component (js/kcs.js) is
// taught by <lit-teach kc="..."> or <lit-aside kc="...">, or by an explorable's
// static knowledge.teaches, and refreshed whenever an exercise uses it. For
// each need an explorable declares:
//   FAIL untaught      never taught before this point (or only later)
//   FAIL missing cue   declared 'cue' but the code never calls this.cue(id)
//   WARN decayed       'assumed', but last taught or used 3+ content scenes back
//   WARN unknown id    not in js/kcs.js
// An explorable with no static knowledge is a WARN. Exit status 1 on any FAIL.
// Reading the essay is traced too: siteNeeds() in js/kcs.js adds the site-
// ids each exercise and stance relies on, from where it sits in its scene.
//
// Arrival states (for --seeds): taught or used in the previous content scene:
// known; two back: shaky; three or more: forgotten; never: unknown.

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE || 'http://localhost:8811/index.html';
const DECAY = 3;
const seedsFor = process.argv.includes('--seeds') ? process.argv[process.argv.indexOf('--seeds') + 1] : null;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(BASE);
const { KCS, scenes } = await page.evaluate(async () => {
  const { KCS, withSite, STANCE_NEEDS } = await import(new URL('js/kcs.js', location.href).href);
  const scenes = [];
  for (const s of document.querySelectorAll('lit-scene:not([interstitial])')) {
    const teach = [...s.querySelectorAll('lit-teach[kc], lit-aside[kc]')]
      .filter(t => !t.closest('lit-human'))
      .flatMap(t => t.getAttribute('kc').split(/\s+/).filter(Boolean));
    const explorables = [];
    for (const [nth, x] of [...s.querySelectorAll('lit-explore')].entries()) {
      const tag = (x.getAttribute('spins') || '').split(/\s+/)[0];
      const file = new URL(`explorables/${tag.replace(/^x-/, '')}.js`, location.href).href;
      await import(file);
      const source = await (await fetch(file)).text();
      const cued = [...source.matchAll(/\.cue\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
      // The shell cues site-second itself, above a scene's later exercises.
      if (nth) cued.push('site-second');
      const declared = customElements.get(tag)?.knowledge;
      explorables.push({ tag, knowledge: declared ? withSite(declared, nth) : null, cued });
    }
    // A stance is an exercise in reading the essay, with needs and no spin.
    if (s.querySelector('lit-stance')) {
      explorables.push({ tag: 'lit-stance', knowledge: { needs: Object.fromEntries(STANCE_NEEDS.map(id => [id, 'assumed'])), teaches: [] }, cued: [] });
    }
    if (teach.length || explorables.length) scenes.push({ id: s.id, teach, explorables });
  }
  return { KCS, scenes };
});
await browser.close();

// First scene that teaches each KC anywhere, to tell "never" from "only later".
const firstTaught = {};
scenes.forEach((s, i) => {
  for (const id of [...s.teach, ...s.explorables.flatMap(x => x.knowledge?.teaches || [])]) firstTaught[id] ??= i;
});

const last = {};          // KC id -> index of the content scene that last taught or used it
const lines = [];
const seeds = {};
let fails = 0, warns = 0;
const report = (level, scene, msg) => {
  if (level === 'FAIL') fails++; else if (level === 'WARN') warns++;
  lines.push(`${level.padEnd(4)}  ${scene.padEnd(14)} ${msg}`);
};
const arrival = (seen, i) => {
  if (seen === undefined) return 'unknown';
  const d = i - seen;
  return d <= 1 ? 'known' : d < DECAY ? 'shaky' : 'forgotten';
};

scenes.forEach((s, i) => {
  const seed = seeds[s.id] = [];
  for (const id of s.teach) {
    if (!KCS[id]) report('WARN', s.id, `teach kc="${id}": unknown id`);
  }
  // What the reader brings into the scene, before it teaches anything.
  const before = { ...last };
  for (const id of s.teach) last[id] = i;
  for (const x of s.explorables) {
    const k = x.knowledge;
    if (!k) { report('WARN', s.id, `${x.tag}: no static knowledge`); continue; }
    for (const [id, how] of Object.entries(k.needs || {})) {
      if (!KCS[id]) report('WARN', s.id, `${x.tag} needs ${id}: unknown id`);
      const here = last[id] === i ? ', taught earlier in this scene' : '';
      seed.push(`${id}: ${arrival(before[id], i)}${here} (${how})`);
      if (how === 'taught-here') continue;
      if (last[id] === undefined) {
        const later = firstTaught[id] !== undefined ? `; first taught in ${scenes[firstTaught[id]].id}` : '';
        report('FAIL', s.id, `${x.tag} needs ${id}: untaught${later}`);
      } else if (how === 'cue') {
        if (!x.cued.includes(id)) report('FAIL', s.id, `${x.tag} needs ${id} as a cue, but never calls this.cue('${id}')`);
      } else if (how === 'assumed' && i - last[id] >= DECAY) {
        report('WARN', s.id, `${x.tag} needs ${id}: decayed, last in ${scenes[last[id]].id} (${i - last[id]} scenes back); cue it?`);
      } else if (how !== 'assumed') {
        report('WARN', s.id, `${x.tag} needs ${id}: unknown mode "${how}"`);
      }
    }
    for (const id of k.teaches || []) if (!KCS[id]) report('WARN', s.id, `${x.tag} teaches ${id}: unknown id`);
    // Using or teaching a KC in an exercise refreshes it.
    for (const id of [...Object.keys(k.needs || {}), ...(k.teaches || [])]) last[id] = i;
  }
});

if (seedsFor) {
  if (!seeds[seedsFor]) { console.error(`no content scene "${seedsFor}"`); process.exit(2); }
  console.log(`seed for a reader arriving at ${seedsFor} after every earlier scene, in one sitting:`);
  console.log(seeds[seedsFor].map(l => `  ${l}`).join('\n') || '  (no declared needs)');
} else {
  console.log(lines.join('\n'));
  const spins = scenes.flatMap(s => s.explorables).filter(x => x.tag !== 'lit-stance');
  const declared = spins.filter(x => x.knowledge).length;
  const total = spins.length;
  console.log(`${declared} of ${total} explorables declare knowledge; ${Object.keys(KCS).length} KCs; ${fails} FAIL, ${warns} WARN`);
}
process.exit(fails ? 1 : 0);
