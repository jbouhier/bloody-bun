# Video production research | Priority list

[P0 rankings and annotated sources](p0-research.md) · [Budget options and proposed pilot](p0-pilot.md)

**Decision.** Keep new spend at $0. Use existing AI subscriptions within their allowances and local tools. Start with one premise and three endings on one page. Screen the strongest board with five volunteer developers, or all three with 15. Advance one eight-second performance pilot. Reserve TypeScript + Bun for later automation.

These are proposed experiments for future productions. Tool capabilities come from the linked sources. Paid providers have yet to be compared on the same brief.

## P0 · Establish the story, the look and the sound

| Decision | First experiment | Choose by |
|---|---|---|
| Which screenplay works? | Write three endings to one premise. Draw six panels per shortlisted version. Use [Blender storyboarding](https://docs.blender.org/manual/en/5.0/video_editing/storyboarding/index.html) to time them against scratch dialogue. | Unaided product recall and causal understanding after one viewing. Screen with five fresh target viewers per option. Report raw counts and objections. |
| Can the character act? | Approve a turnaround, five expressions and a contact sheet. Stage one reach, one impact and a reaction with [Baku + Blender](https://github.com/anomalyco/baku). Compare three timings in a cheap viewport render. | Whether viewers identify the intention with sound off. Score silhouette, gaze, weight, contact and screen direction separately. |
| Which sounds feel physical? | Record three real takes of six actions. Compare a single take with layered owned sounds. Level-match, hide the source and include silence. | Believability, distraction and minutes per accepted cue. Build the library around the winners. |
| Who carries the joke? | Compare wordless, founder and included or local synthetic reads. Separately compare the unscored version with any available original cue. | Word recognition on a phone, recall of the punchline and preference. Lock the winning audio and editable stems. |

The reasoning behind this order comes from [Disney editorial practice](https://disneyanimation.com/process/editorial--sound/) and [research on continuity editing](https://pubmed.ncbi.nlm.nih.gov/21972849/). Story and performance decisions are cheap to change in a timed board.

## P1 · Make approved choices reproducible

1. **TS + Bun as the control layer.** Store rational frame rate, shot IDs, source ranges, camera, landmarks, contact frames, audio markers, fonts, assets, rights and hashes. At 24 fps and 48 kHz every frame spans 2,000 samples. A retime updates dependent sounds and captions.
2. **Compare two visual paths.** Give [Bloodshot](https://github.com/anomalyco/bloodshot) and Cycles the same camera, action and lighting brief. Run 12 moving frames at three quality settings and rerender three frames in reverse order. Measure render time, temporal stability, image differences, setup time and blind preference. Use the cheapest method that meets the approved look.
3. **Control typography.** Start with pinned fonts and SVG plates. Try [Motion Canvas](https://motioncanvas.io/docs/) for animated code and diagrams or [Remotion](https://www.remotion.dev/docs/random) for React-based templates. Compare a deliberately mirrored label, squeezed glyphs and a wrong numeral against an approved raster. Pin fonts and the browser build even when using seeded randomness.
4. **Finish with separate tracks.** Use the existing local mixer for dialogue, Foley, machinery, room and score. Audition in context. Use [FFmpeg](https://ffmpeg.org/ffmpeg-filters.html) for assembly and decoded-file checks. Initial internal targets are ±1 frame for selected hard contacts, −18 ±1 LUFS and ≤−1 dBTP on web previews.
5. **Run a revision drill.** Change one word, one camera angle and one sound separately. Measure elapsed time, changed assets, unexpected pixel or sample changes and human review minutes. An unrelated shot changing is a build failure.

## P2 · Scale only when the cost is visible

- **Library search.** Index the approved takes locally. Compare search time against any existing library access included at $0. Track minutes per accepted cue.
- **Handoffs.** Add [OpenTimelineIO](https://opentimelineio.readthedocs.io/en/latest/) for editorial interchange and [Kitsu](https://www.cg-wire.com/kitsu/) for multi-person version review when a second editor or artist joins.
- **Separate project.** Extract the shared runner and tests after three productions and a second product can use them. Track first-pass acceptance, revisions per shot, recurring faults, artist minutes and cost per approved second.

[Annotated tool comparisons and workflow](pipeline.md) · [Factory pilot evidence](README.md)
