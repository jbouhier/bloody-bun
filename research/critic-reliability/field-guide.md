# Can three AI critics earn a veto?

Research memo · 30 December 2026 · $0 incremental spend · Proposed study, no benchmark run

**Read across fields. Validate one decision in one niche.** Start with a 15–30 second B2B product demo script and its shot list. Give the critic the spec and ask which promise the demo fails to prove. The founder can check the answer, price the rework and judge the revised draft in minutes. The same brief can later travel from script to screen.

**Keep final cut with the director.** Give a single specific objection a hearing. Let a confirmed breach of the brief block release. Let each taste note compete for one edit. Keep the original if the edit loses a blind comparison. The three critics earn their time by finding distinct, consequential problems or improving the finished work.

The closest evidence comes from [Gupta et al., Timeline-Bench, 2026 preprint, §§3, 5, 7 and Appendix D.4](https://arxiv.org/pdf/2609.35143). Forty-three professional editors made 2,582 assessable blind judgments on 863 edit pairs. Across 16 editing agents, benchmark success tracked editor win-or-tie rates closely (Spearman ρ = 0.93). **On individual edits, the three-model quality panel agreed weakly with the editor majority (κ = 0.15).** One human editor against the others scored κ = 0.14. Spearman measures rank order. Kappa measures agreement beyond chance and is sensitive to how often each option wins.

The researchers calibrated thresholds on those editors’ votes, leaving each agent’s own votes out when scoring it. Only one model saw video with sound. Two saw one frame per second plus file measurements. The panel averaged standardized scores. It never tested a unanimous release rule. The result supports comparing workflows across many jobs. An individual film still needs a named decision maker.

## Where to start

My ranking weighs the strength of the answer key, solo effort, an observable result and proximity to creative review. Cost means founder time and access to labels under existing subscriptions. These are research priorities, with no inference about willingness to pay.

| Rank and niche | Best available ground truth | Cost | Outcome to measure | Transfer to cinema |
|---|---|---|---|---|
| 1. Product demo scripts and shot lists | High for claims and required proof, given a complete spec and event log | Low | False promises caught, missing proof restored, rework minutes | High. Setup, reveal, evidence and payoff in one brief |
| 2. Subtitles and timed captions | High for wording, speaker and cue boundaries. Idiom needs a fluent reviewer | Low with a transcript and cue sheet | Missed cues, meaning errors, correction time | High. Tests language against time and sound |
| 3. Visual continuity and requested edits | High for known changes to props, layout or shot order | Low to medium with existing material | Correct location of the change, unintended changes elsewhere | Very high. Tests what the critic actually sees |
| 4. Source-backed summaries and support replies | High for explicit facts and exceptions in a fixed document | Very low | Unsupported claims, omitted conditions, correct refusals to guess | Medium. Checks fidelity and omissions cheaply |
| 5. Software defects and worked math | Strong for specified behavior or a checked solution. More work to locate the cause | Low with an existing answer key | First wrong step, false alarms on valid work, regressions after repair | Limited artistically. Strong control for diagnosis |
| 6. Short fiction and scene rewrites | Strong for continuity, audience-specific for voice and surprise | Low for planted errors, higher for reader judgments | Main issue found, blind preference, voice preserved | Very high for narrative choices |
| 7. Headlines and landing-page variants | Real clicks or conversion under randomized exposure, with sampling noise | Low on archives, high for fresh traffic | Winner prediction over a simple baseline, actual lift | Medium. Tests whether stated preference predicts behavior |
| 8. Whole-film pacing, comedy, performance and sound | A director’s preference or a distribution of audience reactions | High for independent full viewings | Recall, intended reaction, blind choice and edit time | Direct target. Hardest place to diagnose a failure |

**First B2B hypothesis.** A product marketer wants to catch an unsupported promise before recording voiceover or asking an editor for another export. Count confirmed problems caught before that handoff and minutes saved after checking false alarms. Measure durations and counts directly. Spend critic time on the relationship between what the narration promises and what the sequence shows.

## What counts as a correct verdict?

| Question about the same demo | Anchor | What earns credit |
|---|---|---|
| Did the export finish before the success message? | Timecoded events or the actual recording | Correct ordering and both locations |
| Does the demo prove the promise? | Dated specification, agreed acceptance rule, subject expert for exceptions | Exact claim linked to supporting or conflicting evidence |
| Did viewers understand the limitation? | Unprompted answer after one viewing by someone in the intended audience | Correct recall, scored before showing options |
| Is the pause funny? | Named director or target viewers comparing anonymous versions | A, B or tie per person. Preserve the split |
| Did the edit help? | Original, equally resourced edit without notes, edit with notes | Extra successful repairs, preference and time after regressions |

For solo work, freeze the founder’s choices before showing any AI notes. Re-label and repeat a subset later. That estimates consistency with one person. For audience claims, use independent viewers when available, record their individual responses and measure how often they agree with each other. A creator who knows the reveal cannot supply a first-time viewer’s recall.

## What the papers establish

### Choose an answer key that can catch the critic

- **Factual edits.** [Laban et al., SummEdits, EMNLP 2023, Tables 4–5](https://aclanthology.org/2023.emnlp-main.600.pdf) evaluated 6,348 examples in ten domains. GPT-4 reached 82.4% balanced accuracy. Estimated human performance was 90.9%. On the multiply annotated subset, average human κ rose from 0.82 to 0.92 after removing borderline cases. Keep an explicit insufficient-evidence set so the hard cases stay visible.
- **Finding the decisive error.** [Zheng et al., ProcessBench, ACL 2025](https://aclanthology.org/2025.acl-long.50/) asks for the earliest wrong step or an all-clear across 3,400 expert-annotated solutions. [McAleese et al., CriticGPT, 2024](https://arxiv.org/pdf/2407.00215) found trained code critics caught real problems and invented others. Assisted humans reduced hallucinations. [Liu et al., EvalPlus, NeurIPS 2023](https://arxiv.org/pdf/2305.01210) found previously passing programs failed stronger tests. Require a location, an independent check and clean controls.
- **Expertise and effort.** [Freitag et al., TACL 2021](https://aclanthology.org/2021.tacl-1.87/) found professional translators marking errors with document context ranked systems differently from crowd evaluation. Expertise, context and procedure changed together. [Wilken et al., SubER, IWSLT 2022](https://aclanthology.org/2022.iwslt-1.1/) validated a text, timing and segmentation metric against human ratings and post-editing effort. Use correction time alongside perceived quality.
- **Perception.** [Parslov et al., EditJudge-Bench, 2026](https://arxiv.org/pdf/2611.12524) used 1,382 controlled synthetic image pairs. Spatial changes were hard and input formatting mattered. [Choi et al., 2026 preprint, §3.2](https://arxiv.org/pdf/2611.41711) found that recognizing events could coexist with weak detection of reversed order in video claims. Probe objects, order and sync separately. A still frame supports an observation about composition. Assess motion and Foley only from inputs that carry them.

### How votes mislead

- **Task dependence.** [Bavaresco et al., JUDGE-BENCH](https://arxiv.org/pdf/2406.18403) compared 11 models across 20 language datasets. Agreement varied with the property, annotator expertise and source of the writing. Transfer the experimental design across niches. Re-estimate error rates in each one.
- **Ties, order and polish.** [Zheng et al., MT-Bench, NeurIPS 2023, Tables 2, 3 and 5](https://arxiv.org/pdf/2306.05685) reported 85% first-turn GPT-4 pairwise agreement with humans on decisive comparisons and 66% including ties with inconsistent votes counted as ties. They also tested answer order and redundant length. [Zeng et al., LLMBar, ICLR 2024](https://arxiv.org/pdf/2310.07641) paired compliant answers with appealing violations. Put a polished wrong draft up against a plain correct one.
- **Authorship and history.** [Panickssery et al., NeurIPS 2024](https://proceedings.neurips.cc/paper_files/paper/2024/file/7f1f0218e45f5414c79c0679633e47bc-Paper-Conference.pdf) linked self-recognition with self-preference in studied models. [Kapetanovic et al., 2026](https://arxiv.org/pdf/2608.25869) found prior scores pulled later judgments toward them, including in a controlled set of only 20 texts. Hide author, revision number, prior scores and other votes. An anonymous draft can still reveal its style.
- **Repeatability.** [Yagubyan, GroundLM 2026, Table 1](https://aclanthology.org/2026.groundlm-1.64.pdf) repeated fixed-order comparisons 50 times on 29 items at temperature 1. Across the five judges in that table, 11.0–13.9% of responses on average differed from each item’s most frequent verdict. That statistic differs from disagreement between two runs. Measure identical repeats separately from reversed order.
- **When a panel helps.** [Verga et al., PoLL, 2024, Table 1](https://arxiv.org/pdf/2404.18796) found a three-family panel beat each member on two of three question-answering datasets. On HotpotQA, Haiku alone scored κ = 0.873 versus 0.867 for the panel. Their aggregation differed by task. The relevant competitor is a strong single judge on the same items.
- **Shared misses.** [Kim et al., ICML 2025](https://proceedings.mlr.press/v267/kim25e.html) found correlated errors even across providers. [Kohli, 2026 preprint, Table 2](https://arxiv.org/pdf/2605.29800) estimated 2.18 effective votes from nine judges across seven families on 1,000 ChaosNLI-MNLI items. Majority accuracy was 72.0% versus 71.8% for the best member against human majority labels. The effective vote count depends on how often those judges missed the same items. Measure that overlap again for each panel.
- **Abstention.** [Jung et al., Trust or Escalate, ICLR 2025, Table 3](https://proceedings.iclr.cc/paper_files/paper/2025/file/08dabd5345b37fffcbe335bd578b15a0-Paper-Conference.pdf) used 500 calibration examples on a ChatArena subset. At an 85% human-agreement target, the cascade covered 63.2% of cases on average and met the target in 91% of random splits. The guarantee assumes representative independent calibration data. Track accuracy together with how much work returns to a human.

### Taste, behavior and the value of a rewrite

- **Whose taste?** [Fein et al., LitBench, EACL 2026](https://aclanthology.org/2026.eacl-long.362.pdf) report 73% for the best tested off-the-shelf judge and 78% for a trained preference model on 2,480 story pairs. The labels came from filtered Reddit upvotes with close races removed. [Li et al., EMNLP Findings 2026](https://aclanthology.org/2026.findings-emnlp.2093/) improved probability calibration by training against preference distributions. For a polarizing cut, preserve how many viewers chose each option. A repeated persona supplies no new viewers.
- **Behavior has its own test.** On historical Upworthy experiments, [Ye et al., LOLA, Table 4](https://arxiv.org/pdf/2406.02611) found zero-shot GPT-4 picked the highest observed click-through headline 37.85% of the time versus 33.02% for random selection among varying numbers of options. In a smaller [vendor preprint on A/B tests, §6.2 and §10](https://arxiv.org/pdf/2608.07517), unanimous predictions covered 33 of 109 tests. They matched an earlier configuration on 31 of 31 overlapping calls, yet scored 75.8% versus 93.9% for always choosing B on the called subset. The labels were heavily skewed, prior runs overlapped and the authors judged the result inconclusive. Always report the trivial baseline.
- **Specific notes can miss the point.** [Rashkin et al., ACL 2025, §§4 and 6.3](https://aclanthology.org/2025.acl-long.1254.pdf) used 326 original stories and three altered versions of each. Models often gave plausible, specific feedback while missing the main issue. Raters assessed feedback. A better final story remained a separate question.
- **Critique can help.** [Bae and Kim, EMNLP 2024, Tables 3–4](https://aclanthology.org/2024.emnlp-main.1046.pdf) found human-rated gains in creativity and interest from a multi-critic writing pipeline. Raters could endorse both options. Several parts of the pipeline changed, and GPT-4 assessed the round-count tradeoff. In a [randomized study of 354 economics students, Lu et al., CHI 2026, §6.1](https://arxiv.org/pdf/2602.16820), teaching assistants using AI suggestions improved adjusted final-draft scores by about five percentage points versus normal feedback. A model scored the drafts. A separately graded learning test showed no clear advantage.
- **More rounds can hurt.** [Self-Refine, NeurIPS 2023](https://arxiv.org/pdf/2303.17651) reported gains over one-step generation across seven tasks. [Huang et al., ICLR 2024](https://arxiv.org/pdf/2310.01798) found intrinsic correction could degrade reasoning. In [Pan et al.’s essay study, §4](https://arxiv.org/pdf/2407.04549), the in-loop judge stayed positive while human scores fell in the last iteration. Sharing the same history made divergence worse in their setting. Save every candidate and score it outside the revision conversation.

## What does a third veto buy?

With three decisive votes, **only a 2–1 split in favor of release changes the outcome** between majority approval and unanimous approval. Count true problems the dissenter identified, clean drafts delayed and cases where the dissenter was right for the wrong reason. Track two passes plus an abstention separately. That split sends work back for evidence under unanimity. Count bad drafts all three approved. Tightening the vote cannot catch those.

**Hypothetical numbers.** Assume each critic independently approves 20% of bad drafts and objects to 10% of clean ones. Assume no abstentions. For an individual event rate p, a majority reaches the same verdict with probability 3p² − 2p³. All three agree on that verdict with probability p³.

| Rule | Bad drafts released | Clean drafts held |
|---|---:|---:|
| One critic | 20% | 10% |
| At least two approvals | 10.4% | 2.8% |
| Three approvals | 0.8% | 27.1% |

At one bad draft in ten, unanimity adds roughly **23 clean holds per extra bad release prevented** versus majority. The trade can pay for a false product promise. It looks expensive for a debatable pause. With identical votes, all three rules give the first row. Use observed joint counts and the real defect rate to price the policy.

Repeated attempts change the odds again. If an unchanged bad draft has a 10% chance of passing a fresh panel, five independent tries give it a 41% chance of passing at least once. Actual revisions and correlated votes break that calculation. Freeze a stopping rule and retain the first verdict.

## Proposed $0 pilot

**Question.** Can two extra critics catch problems the first missed? Does the panel’s advice improve on a fresh editorial pass? Test the two claims separately. Use existing subscriptions manually, one short item per fresh context. Pause at the included limit and resume after reset. The pilot uses text only.

### 1. Freeze the cases before reviewing

Make eight fictional product briefs. Each gets a five-line fact sheet, required proof, a timed shot list and two short drafts. One satisfies the brief. In the other, change one detail. Use two briefs each for a wrong quantity or unit, dropped prerequisite, reversed sequence and missing visual proof. Match length and fluency. Let a few compliant drafts sound plain. Add two separate briefs missing a decisive fact, where the right answer is to request evidence.

Suppose the brief allows CSV export on Pro only. The screen shows Pro selected, export clicked, then a downloaded file. “Every plan exports CSV” conflicts with the brief. “On Pro, export a CSV” passes. If the plan policy is absent, the screen alone cannot settle availability on other plans. Score the pause before the click separately as a matter of taste.

Write the answer key first, including the exact location, permitted claims, required beats and what counts as new damage. Hide it. Reserve one draft per original brief for revision in advance, six defective and two clean. Randomize item order and separate siblings. Use neutral IDs. Keep each pair together for analysis.

### 2. Collect up to 98 short responses

| Stage | Responses | Purpose |
|---|---:|---|
| First pass | 18 items × 3 critics = 54 | Logs for one critic, majority and unanimity on identical material |
| Repeats | 4 items × 3 critics, plus one more run of A on each = 16 | On two clean and two faulty items from distinct briefs, measure exact repeats and compare A/B/C with three draws from A |
| Order controls | 2 pairs × 2 orders × 3 critics = 12 | Ask which better meets the brief. Use a plain correct versus polished wrong pair and two equally compliant paraphrases. Allow tie or insufficient evidence |
| Edits | 8 drafts × 2 arms = 16 | Compare revision with and without the panel’s notes |

Name the strongest plausible default critic A before seeing results. Log date, visible model/version, role, inputs available, prompt and hands-on minutes. Give all three the same core job. Hide votes, identities and history. Record whether these are three models or roles on one model. If roles and models differ together, the comparison evaluates the whole setup.

**Ask for one verdict** of pass, fail or insufficient evidence. Ask for a 0–100% probability of a material breach where assessable. On failure request the most important issue, exact line or time, source evidence and smallest fix. On abstention ask which evidence would resolve it. Keep optional taste advice separate. A fail for the wrong reason counts as a hold and a missed diagnosis. Lock all first passes before reruns.

**Replay the policies on paper.** For A, use its first verdict. For majority, require two matching decisive votes. For unanimity to release, require three passes and treat any fail as a hold. Route every unresolved outcome to a human. For all policies, distinguish a hold from a referral. Audit any pass on missing evidence. Also count what a human could recover by checking every cited objection, including lone dissents.

### 3. Test the notes on actual edits

Use the same editor model, source, original, checklist, output limit and one editing turn per arm. Give both permission to leave the draft unchanged. In one arm add the three critics’ first-pass notes verbatim, stripped of identity, vote totals and confidence. In the other supply only the standard edit request. Run in separate fresh contexts and alternate which arm goes first. Include the selected misses and clean drafts even when there is no useful note.

Shuffle the original and both outputs. Hide which is which. Choose a version for the named audience, permitting ties, then score the frozen requirements. Reveal the version identities last. A solo founder may recognize wording, so mark that preference as partially blinded. Log time spent collecting and checking notes. To price residual errors, time the manual work needed to bring each output up to the same brief. Keep one-time study setup separate.

### 4. Read the results as counts

| Measure | Calculation |
|---|---|
| Diagnosis | Faults correctly located and explained / 8. Verified objections / all objections. Also count each critic’s unique valid catches |
| Release risk | Bad drafts passed / 8, clean drafts held / 8, clean drafts referred / 8. Show every missing-evidence verdict separately |
| Coverage and error | Decisive outcomes / 16 answerable drafts, then wrong decisions / decisive outcomes. Show zero denominators as unavailable |
| Shared failure | List all-three false passes, defects nobody located, and each 2–1 case. Compare these with A’s misses |
| Stability | Changed verdicts / identical replays, changed issue despite stable verdict, and order reversals after mapping back to content. A tie differs from an abstention |
| Confidence | On scored answerable cases average (p − y)², with p on 0–1 and y = 1 for a breach. Lower Brier score is better. A constant 0.5 scores 0.25. List confident mistakes and missing forecasts |
| Revision value | On six bad drafts count repairs preserving all requirements, notes-only wins minus control-only wins, unresolved flaws and new damage. Track damage on both clean drafts. Separately tally blind wins, ties, losses versus original and control, plus minutes |

The Brier score combines calibration and discrimination. Later, group forecasts by confidence and compare the mean prediction to the observed fraction faulty in each group on fresh, representative work. The balanced pilot can expose overconfidence. It cannot calibrate production probabilities.

### 5. Decide what deserves another batch

These are proposed spending thresholds for founder time. Fix them before the first review.

- **Extra critics.** Continue only if B and C together identify at least two distinct faults A missed and add at most one clean draft requiring investigation beyond A. Otherwise use the checklist with human review. If only one extra critic accounts for the gains, compare that two-critic panel next.
- **Veto.** Advance unanimity to a fresh comparison only if it stops at least one majority-approved defect with a valid diagnosis, delays at most one extra clean draft and clears neither missing-evidence case. Any shared false pass calls for a new external check. If the panel changes a release decision on replay, investigate the instability before expanding. Keep release decisions human during validation.
- **Revision.** Keep notes for the next batch if they yield at least two net additional intact repairs, introduce zero new material defects across the eight cases and save more manual repair time than they cost to collect and check. Record a factual win and a taste loss separately. A control tie favors the cheaper workflow. This comparison tests all notes against none. To price the extra two critics’ advice, compare the full panel’s notes against A’s alone on fresh drafts.
- **Second round.** Default to one. If the first round earns another study, freeze its outputs on fresh briefs. Compare stopping there with a second checklist edit and a second edit using fresh, blinded criticism. Apply the same repair, damage and time criteria to the incremental gain. A rising critic score earns no extra round.

Eight faulty drafts can expose a bad policy quickly. Even with zero misses in eight independent representative cases, the exact one-sided 95% upper bound on miss probability is about 31% [from the zero-event calculation](https://jhanley.biostat.mcgill.ca/Reprints/If_Nothing_Goes_1983.pdf). Here the faults are constructed and the drafts paired. Count briefs as the independent units. Replicate on consecutive real work at its natural defect rate before estimating savings or delegating release.

**Return to cinema in stages.** First carry the same claims into timed captions and shot sequences. Then compare intact and deliberately reordered events on separate study material. For taste, reserve unseen pairs of cuts that both meet the brief. Before seeing the critics’ votes, record the director’s A, B or tie for each. Compare each critic and the panel to those choices, the director’s delayed repeat and an always-tie baseline. Use full-speed playback with sound and fresh viewers for claims about comprehension, rhythm and emotional payoff. Keep the smallest review process that improves what ships.
