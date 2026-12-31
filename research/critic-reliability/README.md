# Who can judge the critics?

30 December 2026 · [Cross-domain field guide and pilot](field-guide.md) · [Codex, Claude and Gemini on existing plans](orchestration.md)

**Research broadly, validate one decision at a time.** The reusable part is the experimental method. The result you can trust is much narrower. It applies to a particular task, population, model version, input format and cost of being wrong.

**Start with source-backed B2B product demos.** Keep the product brief fixed and follow one claim from script to board to finished shot. This puts a verifiable promise, a creative treatment and an audience outcome in the same small experiment. It also gives the founder an immediate use for the answer.

This is a research proposal. No critics have been benchmarked, no film has been judged and no software has been built.

| Decision | Recommendation |
|---|---|
| Scope | Product claims in demo scripts first. Captions and continuity next. Then support replies from an unrelated domain. |
| Comparison | One strong critic, three independent runs of that critic on a subset, and three different families on the same material. |
| First study | [Eight paired briefs plus two incomplete cases](field-guide.md#proposed-0-pilot). Up to 98 short responses across diagnosis, repeats, order tests and revisions. |
| Review policy | Score the 3/3 rule in parallel with the single-critic and majority alternatives. Preserve the founder's final decision while validating. |
| Operating model | [Codex and official CLIs](orchestration.md) within included usage. Halt when evidence, access or quota is missing. |

## The central question

When a critic rejects a candidate, **does following its advice improve an outcome we can measure independently?**

A reviewer can sound insightful, give stable scores, agree with two other reviewers and still recommend a harmful edit. I would measure five different things.

| Question | Evidence | Typical failure |
|---|---|---|
| Can it observe the evidence? | Blind check that depends on the exact page, frame, data point or sound | Inferring a soundtrack from subtitles |
| Does it repeat itself? | Same case, fresh context, varied order | Approving a sentence, then rejecting it unchanged |
| Is it judging the intended property? | A real defect, a harmless change and a verified clean case | Rewarding confidence or polish over accuracy |
| Does it add anything to the panel? | Cases caught uniquely, new false alarms and shared misses | Three explanations of the same mistake |
| Does the work improve? | Blind comparison after an equal-budget revision, checked against an external outcome | Better internal score, worse customer understanding |

The practical output is a record of **which decisions each critic has earned the right to block**. A reviewer may qualify to flag factual errors and remain advisory on humor. For a new domain or a changed model, carry over the test and recheck performance.

## Why this matters for a film

[Timeline-Bench's validation study](https://timelinebench.tensortest.com/docs/verifier-validation) reports a Spearman rank correlation of **0.93** across 16 editing setups when comparing resolution rate with human win-or-tie rate. On individual cuts, agreement between the quality panel and the editor majority was **κ = 0.15**. One editor against the others scored **κ = 0.14**. The statistics measure different things. Spearman measures rank order. Kappa measures how much agreement exceeds chance.

The [human study](https://timelinebench.tensortest.com/docs/human-study) involved 43 editors and 2,582 assessable judgments. Their disagreement matters. A universal label for “best cut” is a poor target when qualified viewers split. The [paper](https://arxiv.org/abs/2609.35143) concerns editing assignments with reference edits. Its numbers do not predict this project's performance.

For Bloody Bun, ask three questions separately.

- **Fact.** Can the product claim be traced to the supplied brief and evidence? A material unsupported claim blocks the edit.
- **Craft.** Does the frame show the intended object in the right orientation? Does the press impact align with the chosen contact marker? Use the actual image or signal.
- **Outcome.** Can a fresh developer explain the transformation unaided? Does the joke make the promise more memorable? Preserve audience disagreement and record meaningful alternatives.

Three critics can review the same cut. They cannot supply three new first-time customers.

## What to test before assigning permanent roles

1. **Separate models from roles.** Give each model the same blind cases and identical criteria first. Then rotate the three roles across models. A permanent Claude director, GPT cinematographer and Gemini editor confounds the model, prompt and evidence supplied.
2. **Compare against a cheap control.** Measure the strongest single critic, independent repeats of that same critic and the three-family panel. Use equal case sets, a common output limit and comparable effort. Record elapsed time and quota use. Three full reviewers versus one short answer measures extra work as well as diversity.
3. **Measure marginal value.** For each added reviewer count severe misses it alone caught, clean items it alone blocked, unverified items and extra review minutes. Inspect the shared misses. If every reviewer missed the same defect, change the evidence or add a deterministic check.
4. **Keep first votes private.** Capture each verdict before sharing objections. If discussion is allowed, log who changed their answer, which new evidence caused it and whether the change helped. Preserve the initial result.
5. **Test advice causally.** Start two copies from the same draft. Give the same editor the same budget, once with a generic second pass and once with the critic's feedback. Hide branch labels from the evaluator. Compare new defects, corrected defects, audience outcome and effort. An outcome test can also include the untouched original.
6. **Protect a fresh test set.** Split by underlying product, source or project. Keep all versions of the same example together. Save unseen naturally occurring defects. Repeatedly optimizing the same examples can improve the dashboard without improving the work.

## When is an extra veto worthwhile?

Keep the user's three approvals on the same revision as the proposed release rule. Score other rules offline so the policy can be tested without weakening it.

**Illustration only.** Use the [field guide's example](field-guide.md#what-does-a-third-veto-buy) of three equally accurate, independent critics. Each misses 20% of defects and falsely rejects 10% of clean items. Assume no abstentions and a shared binary question. What happens as production improves and true defects become rarer?

| Actual defect rate | Additional clean holds per extra defect caught by unanimity versus majority | Interpretation |
|---|---:|---:|
| 20% | 10.1 | Early process with frequent mistakes |
| 10% | 22.8 | Baseline illustration |
| 5% | 48.1 | More selective review becomes attractive |
| 1% | 250.6 | Reserve costly investigation for severe consequences |

The stricter rule adds 24.3 percentage points to clean holds and prevents an extra 9.6 percentage points of bad releases among defective cases. Multiply those differences by the clean and faulty shares respectively, then divide. At 5% prevalence, one bad release must cost about 48 clean investigations to justify the exchange, before extra review effort. Replace the assumptions with observed joint votes. With perfectly identical votes neither rule changes any decision. Different specialists reviewing different properties require separate measurements.

One safeguard against an endless loop is to require every blocker to include evidence, a predicted consequence and a test for resolution. A change needs fresh approval. Repeating the identical request until it gets three yeses selects for luck.

**Small pilots find failures.** With zero misses in 30 independent known-bad cases the one-sided 95% upper bound on miss probability is still about 9.5%. With 299 it is just under 1%. For zero events the exact binomial bound is `1 − 0.05^(1/n)`. [Hanley and Lippman-Hand](https://jhanley.biostat.mcgill.ca/c607/ch08/zero_numerator.pdf#page=2) describe the approximate rule of three. Thirty frames of one incident represent one incident.

## Five papers that change the design

| Evidence | What to borrow | What remains open |
|---|---|---|
| [JUDGE-BENCH](https://arxiv.org/abs/2406.18403) compared 11 models over 20 language datasets. Results varied by model and task. | Keep a separate record for each decision type. | Whether a great fact checker can judge continuity or persuasive writing. |
| [A Judge Should Know What Changed](https://arxiv.org/abs/2608.24419), a preprint, reports high stability on harmless changes alongside much lower sensitivity to meaningful changes. | Pair a controlled defect with a placebo change. Count misses and false alarms separately. | Whether the affected property was actually observable in the supplied artifact. |
| [PoLL](https://arxiv.org/abs/2404.18796) found advantages to mixed-family panels. [Nine Judges, Two Effective Votes](https://arxiv.org/abs/2605.29800), a preprint, found strong shared errors even across seven families on inference tasks. | Benchmark panel composition, including repeated single-model controls. | The value of one additional seat on this specific workload. |
| [Pride and Prejudice](https://aclanthology.org/2024.acl-long.826/) found increased self-bias during refinement. | Retain blind first-round votes and use a fresh final evaluation. | Whether revisions improve the real deliverable or merely satisfy its original judges. |

## Where I would take the research

**First niche.** Test the relationship between a product claim and the evidence shown in a demo. Example defect classes include a promised feature never shown, a success state presented too early and a qualifier silently lost. A new shot that demonstrates the claim and a script revision that narrows the claim can both be valid repairs.

**Transfer test.** Move to captions and continuity in the same demo. Then move to support answers for an unrelated product. The first move changes the medium while preserving the subject. The second changes the subject while preserving the evidence task. Lock the original rubric before transfer and measure how much accuracy and useful coverage survive.

**Product hypothesis.** The strongest initial buyer is someone who owns the cost of an incorrect claim after recording or localization. Measure avoidable retake minutes and false-alarm review minutes. If a simple checklist performs as well as the panel, use the checklist. Repeated advantage across customers would support a separate project around evaluating reviewers. Demand has yet to be measured.

[Read the proposed pilot](field-guide.md) · [Compare subscription routes and automation limits](orchestration.md)
