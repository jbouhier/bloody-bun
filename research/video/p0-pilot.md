# Video 2.0 | Options and pilot design

[Rankings, methods and annotated sources](p0-research.md) · [Production priorities](priorities.md)

**Pick A. The cap is $0 in new spending.** Use existing subscriptions within their included allowance, local tools and owned assets. Check access, usage limits and export rights before relying on a hosted feature. Treat separately billed APIs, credits and overages as outside the budget.

## Next decision · Which ending makes the product memorable?

Assume the audience is a developer seeing Bloody Bun for the first time. The proposed takeaway is “Bloody Bun bundles TypeScript files into one JavaScript file.” Keep that promise fixed across treatments.

1. **Start with one page.** In the production session, propose one premise and three endings. For each, state what Frank wants, what he does, what changes on screen and why the ending is funny. Give each ending a silent reading. This is the first deliverable once work starts.
2. **Compare the endings.** Use an included AI session for a separate editorial pass. Have it identify the exact beat where the causal link breaks and suggest one cut. Pick the clearest version on paper if volunteer time is scarce.
3. **Time the boards.** Reuse the same opening drawings and vary only the ending. Show each selected version once to five fresh volunteer developers. Keep AI critiques separate from audience results. With five volunteers total, screen just the strongest version and report comprehension only. With 15, compare all three.
4. **Advance one eight-second shot** after the story clears the test below. Spend the first animation effort on Frank's choice, physical contact and reaction.

## Budget comparison

Only A is in scope. B and C preserve the research estimates for comparison.

| Option | Modeled spend | Covers | Best use |
|---|---:|---|---|
| **A · Founder-led** | **$0 incremental** | Included AI access, owned equipment, Fountain, Blender, scratch voice, local prop recordings, an unscored edit and volunteer developers | Screen the story. Track founder time and included usage. |
| B · Focused reviews | $170.86–274.86 | A plus two hours of script review, four hours of animation direction or rig review, 15 paid first-view respondents | Find the expensive creative problems before funding final production. |
| C · Directed sound | $834.86–1,113.86 | B plus a $350–525 actor, $89 machinery library and $225 REAPER license | When the board works and voice materially helps. With the eligible $60 license, subtract $165. |

**Price model.** [Screenwriting](https://www.upwork.com/hire/screenwriters/cost/) at $30–56/hour × 2, [animation](https://www.upwork.com/en-us/hire/3d-animators/cost/) at $17–30/hour × 4, plus 15 × $2 × 1.42857 = $42.86 using [Prolific's corporate fee](https://researcher-help.prolific.com/en/articles/445239-what-is-your-pricing). Assume up to eight minutes per first-view response, or $15/hour at eight minutes. Direct costs for C use the [explainer guide](https://www.voicecrafters.com/wp-content/uploads/2026/12/Voice-Crafters-Voice-Over-Rates-2026.pdf#page=1), [Machinery](https://www.prosoundeffects.com/libraries/machinery) and [REAPER](https://www.reaper.fm/purchase.php).

These are planning scenarios for specific purchases. Founder labor, a custom model or rig, final animation, any extra panel, screened-out respondents, specialist minimums, marketplace fees, tax, render hardware, paid media rights and additional software are outside the totals. The price of a complete film is open. No purchase or recruitment has been made.

## Separate research and production

Keep **Video 2.0** for evidence, comparisons, budget and decision logs. Keep **Video** for the earlier cuts. Use **Video 2.0 · Production** for the following work only after a brief is approved. One production session keeps timing changes visible to everyone working on a shot.

| Group | Decisions owned together | Handoff to the next group |
|---|---|---|
| 1 · Story and editorial | Audience, single promise, screenplay, visual payoff, boards, scratch sound, timing | Approved timed board, intended inference per beat, camera side and provisional sound cues |
| 2 · Character and camera | Model, expressions, silhouette, rig, pose changes, gaze, prop contact, continuity | Editable source, low-cost moving preview, frame numbers for every contact and reaction |
| 3 · Performance and sound | Directed read, final mouth timing, Foley, machinery, score, mix | Chosen takes, separate tracks, exact start offsets, usage record and approved master |

Record final dialogue before polishing lip sync. Return changed contact frames to sound. Track editorial versions so a new timing decision explicitly reopens affected cues. Keep typography, final rendering, mix checks and a future TS + Bun runner under P1. Split out a new software project once three films and a second product show the same repeatable need.

## Proposed experiment

The primary endpoint for an acquisition film is accurate unaided explanation of the product after one viewing. A correct answer identifies the intended transformation in the approved brief. Brand recall, character intent, humor and preference are secondary. A brand-only film needs a different primary endpoint set in advance.

### Stage 1 · Screen the premise

- Compare three endings, six panels each, using the same premise, target duration, product information and scratch mix. Change the cause of the payoff. Keep art effort equal.
- For a three-way comparison, randomly assign five fresh volunteer developers to each version. One view, no hints and no second version before recall. Record answers to “What happened?”, “What does the product do?”, “Who benefited?” and “What name do you remember?” in that order.
- Predefine acceptable paraphrases and likely wrong answers. Two readers score the anonymized explanations independently. Record disagreements. Keep raw counts and objections.
- Advance a cut when at least 4/5 explain the transformation and 4/5 identify the intended consequence. On a tie, take the simpler cut forward. If all miss, revise the inference that failed. Test a new set of viewers.
- Treat 4/5 as a rule for advancing to animation. Its approximate [95% Wilson interval](https://www.itl.nist.gov/div898/software/dataplot/refman1/auxillar/propconf.htm) is 38–96%. To estimate lift, compare the winner with a prespecified alternative on fresh viewers. Choose confirmation sample size from the minimum useful lift and observed baseline.

### Stage 2 · Isolate the performance

Use the winning board to pick one eight-second excerpt containing intention, contact and reaction. At 24 fps it has 192 frames. At 48 kHz each frame covers 2,000 samples. The excerpt tests craft. Only the full board can answer the product question.

In the revision drill, a six-frame delay moves the contact by 250 ms or 12,000 samples. The latch, impact and their tails move together if they follow that contact. The motor bed keeps its phase. The rest of the edit keeps its timing. This is a concrete test of what the agent can safely change.

| Question | Controlled comparison | Measure | Initial decision rule |
|---|---|---|---|
| Does the pause land? | Three holds at 6, 12 and 18 frames. Same reveal, voice, cut length. | Recognition of the reversal, then timing preference | Keep the shortest hold that preserves understanding and earns preference. |
| Can Frank act? | Three stepped performances. Same model, camera, prop and duration. Show muted. | Free description of intention, contact drift, visible gaps, gaze and orientation | At least 4/5 fresh viewers identify intent. Zero unexplained reversals. Review planted slip over 2 px at 1080p relative to the surface. |
| Which effects feel real? | Six actions × three performed takes. Compare the best recording, a layered edit of owned sounds and a muted-cue control. Same motor and room. | Material identification, believability 1–5, distraction, onset error, minutes per accepted cue | Median ≥4/5 for believability, all designated hard contacts within one frame. Log deliberate offsets. |
| Who carries the joke? | Wordless, founder read and an included or local synthetic read if available. Three takes per speaking source. Same line and final mix context. | Exact product-term transcription on phone, unaided punchline recall, timing preference, retake count | At least 4/5 recognize the product term. Keep speech only if it adds meaning or improves the joke without losing product understanding. |
| Does music help? | No score, sparse and full versions of one original cue. Same picture, voice and effects. | Interpretation of the ending, dialogue errors, preference and perceived distraction | Prefer the simplest version with intact interpretation and intelligibility. Silence wins a tie. |

**Controls.** Hide supplier names and randomize order. Use different viewers for first-view recall. A listener may compare multiple versions only for preference or defect detection after recall. Match dialogue and listening levels, keep the device constant within comparisons and repeat finalists on phone and headphones. For the score trial keep dialogue gain fixed and record total loudness differences. [ITU-T P.808](https://www.itu.int/rec/T-REC-P.808-202106-I/en) informs listening-test discipline. This pilot is an informal screen. The numerical gates are proposed house limits.

### Stage 3 · Measure precision and cost

Keep the first eligible take for each brief before selecting a favorite. Give each candidate the same take cap and revision time. Report failures and timeouts. Reserve a second, unseen action or line for the finalists to detect overfitting.

For each trial, record the brief, cut and shot ID, supplier, model or tool version, exact settings, asset ID and rights, operator, take number, elapsed and hands-on time, charge, blind score and reason for acceptance or rejection. For defects add the frame or sample range, expected result, observed result, severity and corrected version. Count viewers, independent briefs and repeated renders separately.

| Measure | Before | After | Report |
|---|---|---|---|
| First-pass acceptance | First submitted version of each distinct brief | Version after one allowed revision | Accepted briefs / all briefs at each stage, plus changed decisions |
| Creative quality | Blind median and individual 1–5 scores for clarity, acting, weight, sound and timing | Same rubric, randomized relabeling | Per-dimension differences and reasons. Keep a critical fault visible even when the average is high. |
| Defects | Count wrong orientation, deformed text, slip, clipping, doubled hits, mispronounced terms and masked words | Repeat the same review at the same display size and level | Raw events by severity, affected frames, events per shot or cue and percentage-point change in failure rate |
| Repeatability | Save inputs, tool versions, approved files and timing | Reopen in a fresh process three times. Seek nonsequential frames and compare decoded output. | Hash matches for frozen files and decoded PCM, pixel differences for renders, missing assets and maximum timing drift |
| Revision isolation | Move one contact six frames, replace one word, then change one camera separately | Compare each edit against its own unchanged baseline | Unexpectedly changed shots or tracks, hands-on minutes and elapsed time. Target zero unrelated changes. |
| Economics | Log minutes, included usage and rejected takes | Include revisions, review and clearance | Confirm $0 incremental spend. Report hands-on minutes per approved second and attempts per accepted cue. |

Count one continuous anomaly once and record its duration. A 12-frame mirrored label is one event affecting 12 frames. A skipped test is missing data. Report failure-rate change as after minus before. Where nothing is accepted, report total spend and zero accepted units.

**Decision after the pilot.** Among $0 workflows that clear critical defects and preserve comprehension, keep the one with the lowest hands-on time. If acting fails, simplify the pose and camera. If Foley fails, record the specific cue again. If a revision changes unrelated material, fix the source dependency before building a larger automation layer. No before/after values exist yet.
