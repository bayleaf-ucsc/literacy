---
name: writing-predictions
description: Use when writing, revising or auditing a prediction in this essay (an explorable's static prediction, or a <lit-predict> in index.html), or when a reader or playtester disputes an answer key. Five checks that keep a multiple-choice prediction honest, the ladder pattern for distractors, and what to verify before committing.
---

# Writing predictions

A prediction is the reader's first move in every exercise: a question, two (sometimes
three) options, feedback for each, and a task. It is also where trust is won or lost. A
careful reader marked "Not quite" for a defensible reading stops trusting the essay, and
the essay argues against single confident answers (see the distributions scene), so its
own verdicts have to earn their confidence.

Contract details (shape, `after`, completion) live in `SPINS.md`. This skill is about
the content.

## The five checks

Run every prediction through all five, in order.

1. **One construct, a firm key.** The question names exactly one quantity or fact, and
   the correct option is correct under every careful reading. Nothing later in the
   essay may contradict it. If the key needs "likely", "usually" or "here" to be true,
   the question is wrong: fix the framing, never soften the verdict.
2. **Distractors are rungs.** Each wrong option is *right under a simpler model* the
   reader plausibly holds at this point. Its feedback names that model and shows where
   it breaks. A distractor nobody at this point would pick is a strawman; replace it.
3. **The premise does work.** Put a detail in the question that makes the naive model
   tempting, or that pins the answer down. Both are fine; a question with no premise
   usually asks the reader to guess the author's story.
4. **A prediction, not a reading check.** If the lesson directly above states the
   answer, ask something it implies instead. Mild cases are tolerable; flag them.
5. **Answerable from what is given.** The reader can reason toward the key from the
   premise and earlier scenes. Scan ahead and behind: what do they know here, and what
   will they learn later that might contradict this key?

## Two options, sometimes three

Two is the default. A third earns its place only when it is a genuine intermediate rung,
a distinct simpler model, not a hedge. Count the reader's load too: the question's
words, the task's words, and any site conventions met here for the first time (the
`site-` knowledge components; see `js/kcs.js`). Early scenes and second exercises carry
more site load.

Labels state a claim, not its justification. "Most of it, over 70%: models answer
confidently" telegraphs; "Over 70%" does not.

## Worked examples from the history

**Prologue (acts versus authorship).** Before: "Of all the tokens it processes, what
share did it write itself?" with "About half" wrong. But re-read tokens the model wrote
earlier *are* its writing, so "about half" was defensible, and a later aside said so.
After: "For every token it writes, roughly how many does it read? Re-reading counts as
reading", with the premise "your messages and the replies you see are about the same
length". The ladder: *about one* (no re-reading, what the screen suggests), *about ten*
(re-reads the visible chat), *dozens, often hundreds* (every call re-reads everything,
tool loops included).

**Check numbers against real receipts.** The first rewrite said "a hundred or more".
The session that wrote it measured about 45:1 early and 82:1 later, so the key became
"dozens, often hundreds". When a key is a number, find a real measurement before
shipping it, and prefer a range the measurement cannot embarrass.

**Scope the premise instead of hedging.** `agents-b` asked what fills an agent's
context; the key (hidden instructions) held only for that trace, since real sessions are
usually dominated by tool results. Fix: the premise says this agent's tool results are
short, and the feedback says what happens when they are not.

**Ask about the mechanism, not the outcome.** `posttraining-m` asked what a base model
returns, but base models often do answer. It now asks what the model is *doing*
(continuing a page), which is firm.

**Replace strawmen with tempting wrong answers.** In `injection-b`, "the stars" was
replaced by "ask your agent to read it and flag anything risky", which is tempting and
wrong for exactly the reason the scene teaches.

## Verdicts and the no-tally promise

Predictions say "Good prediction." or "Not quite.": they are claims with answers, and
telling facts from stances is part of the literacy. But nothing is added up: the store
keeps the pick, never right or wrong. Do not add a tally, a score or a "you got N
right" anywhere. Stances have no answers at all.

The prologue's margin admits the form is a menu with a correct-smelling option and
invites readers to notice the smell. So every distractor must stay genuinely tempting:
a reader who has learned the smell will see through a lazy one.

## Before you commit

- Feedback explains *why* for every option, in Teach voice (plain, no sass).
- House style: no emdashes, no emoji.
- `after` still states the whole task, including every condition `complete()` waits on.
- Run `scripts/kt.mjs` (see its header). Never leave a FAIL.
- If the prediction references a number in the simulation, read the simulation and
  confirm it.
- If you change a key's claim, grep the essay for the same claim (glosses in
  `js/kcs.js`, asides, callbacks such as "Back to the prologue") and keep them in step.
