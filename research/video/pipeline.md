# Production plan for short animated product films

[Factory results](README.md) · [Cut review](review.html) · [Test procedures](methods.md)

## Decision

Run this as a production experiment inside the existing project. Give one editor authority over story and timing. Keep a small set of replaceable tools. Store every approved take, shot, graphic and mix locally with a content hash. A model can help generate options at the edge of the process. The release build consumes approved files and explicit decisions. It can run offline.

The first constraint is the story. The second is a lack of checks at the handoffs between drawing, rig, shot, sound and final encode. A higher sample count helps a narrower class of problems.

### Which tool owns what

| Stage | First choice | Why and when to switch |
|---|---|---|
| Screenplay and boards | A beat sheet, six key drawings and a timed scratch edit | [Disney Story](https://www.disneyanimation.com/process/story/) and [ScreenSkills on animation editors](https://www.screenskills.com/job-profiles/browse/animation/post-production/editor-animation/) describe the collaboration between boards, editorial and sound. Approve timing here when a revision still costs seconds. |
| Timeline | A versioned JSON shot list at 24/1 fps with sample offsets at 48 kHz | Use [OpenTimelineIO](https://opentimelineio.readthedocs.io/en/latest/) when a second editor or application needs interchange. It carries edit decisions and media references. Keep the actual media, rig, mix automation and licenses alongside it. |
| Blocking and acting | Three.js for disposable camera studies, one Blender rig for final animation | [Disney Layout](https://www.disneyanimation.com/process/layout/) covers staging, camera and rough action. [Rigging](https://www.disneyanimation.com/process/rigging/) explains the controls that connect models to acting. Preserve named feet, eyes, glove, lamp and prop sockets through production. |
| Scene automation | [Baku](https://github.com/anomalyco/baku) with the local Blender build | Warm, isolated headless sessions already load these assets. Save a source scene, seed and baked motion per shot. Profile direct Blender workflows if an artist needs interactive rigging or a feature the bridge omits. |
| Hero render | Blender Cycles, GPU backend pinned per shot | Keep the approved material and lighting work. [Cycles sampling](https://docs.blender.org/manual/en/4.2/render/cycles/render_settings/sampling.html) describes adaptive sampling. Compare a moving crop before choosing samples and denoising. |
| Procedural inserts and graphics | [Bloodshot](https://github.com/anomalyco/bloodshot), pinned to a tested build | Good fit for repeatable standalone scenes, masks, labels and technical previews. The project warns of pre-1.0 incompatibility. Test a rendered frame and a mux before upgrading. Keep the full film independent until import, look and audio match. |
| Text and brand | Existing Canvas with local font files, pinned browser, exact SVG. Export a locked 2D plate | [HarfBuzz](https://harfbuzz.github.io/harfbuzz-hb-shape.html) maps text to positioned glyphs using language, direction and font. [resvg](https://github.com/linebender/resvg) is worth testing for static outlined SVGs. Compare the actual logo filters before changing rasterizers. |
| Compositing | Blender compositor, scene-linear half-float EXR for shots needing revisions | [Blender color management](https://docs.blender.org/manual/en/4.5/render/color_management.html) covers linear intermediates. [Render passes](https://docs.blender.org/manual/en/latest/render/layers/passes.html) explains masks, depth and passes. Keep foreground, background and atmosphere separable. Apply the display transform once and overlay brand graphics in the intended display space. |
| Sound editing | Keep the current offline mixer for tests. Add [REAPER + ReaScript](https://www.reaper.fm/sdk/reascript/reascript.php) for auditioning, automation and stem bounces | Lua can produce named tracks and markers from the same events. Freeze plug-ins, settings, sample rate and stem WAVs. An engineer can edit the session directly. [Pricing](https://www.reaper.fm/purchase.php) lists a 60-day evaluation, $60 discounted if eligible and $225 commercial. |
| Mastering and delivery | FFmpeg, ffprobe, Tesseract, peak and reference tests | [FFmpeg filters](https://ffmpeg.org/ffmpeg-filters.html) cover loudness and picture comparisons. [Netflix VMAF models](https://github.com/Netflix/vmaf/blob/master/resource/doc/models_v0.md) describe display assumptions. Use this for the encode against the locked master. Review the story at normal speed. |

The existing 40s film uses Three.js for staging, Baku for Cycles, Canvas graphics, custom JS sound and FFmpeg assembly. Bloodshot is in the earlier comparison and other projects in this workspace. Replacing it could not explain the faults in these masters.

## Six approval points

### 1. Agree on the one thing the viewer should remember

For developer acquisition, use “Bloody Bun can bundle TypeScript into JavaScript.” For a brand short, use “Frank gets a share of the company and the company gets a share of Frank.” Pick one primary outcome for a given release. Make a fixture for each numerical or technical claim. Execute the result under the runtime the audience will infer. Keep the executable fingerprint, inputs, expected output and failures with the board.

Mark each beat with the change on screen, the viewer’s likely inference, a sound cue and a reason for the next cut. Ask what remains if it is removed. [Magliano and Zacks, 2011](https://pubmed.ncbi.nlm.nih.gov/21972849/) studied how discontinuities in action, time and space affect event segmentation. That motivates testing a continuous action from press to mug. It offers no preferred film length.

### 2. Cut the animatic against scratch sound

First play it muted at phone size. Then play the voice and effects without picture. Then combine them. [Disney Editorial & Sound](https://disneyanimation.com/process/editorial--sound/) describes early collaboration using temporary sound and dialogue. For this film, compare the red drop match cut and the split ticket board. Reject a board if a viewer needs an explanation to identify who benefits.

Start with a 192-frame pilot. Frames [0,36) show the share, [36,84) show Frank reaching for the loose page, [84,108) hold the impact, [108,156) match the flow into the cup, [156,192) let the sip and lamp land. Give the animator handles on both sides. Check the joke, the glove, the mask, the drop, a real sound transient and one short voice line. This is a production test. Give the final card its own reading time.

### 3. Lock the rig, contact poses and screen direction

- Approve front, both three-quarter views, profile, back and five expressions under neutral light. Name the actor’s left and right separately from screen left and right. Record the cheek, front strip, glove, helmet seam and eye highlight that define the asset.
- Check the sign of the full world transform after import, including parents and coordinate conversion. Test triangle winding, visible normals and UV direction separately. Allow intentional reflection on a named mirror surface. Check projected landmarks when facing the camera. A legal turn can swap screen sides.
- Draw the camera side of the action line on the board. Track the package’s projected travel direction and the actor’s gaze before and after each cut. Require a visible turn, neutral angle or intentional transition for a reversal. A pose can feel reversed with entirely positive transforms.
- Author beats for eyes, head, hand, contact, follow-through and rest. Put a constraint on the foot while planted, expressed in belt-local space for moving surfaces. Initial review limits are 2 px vertical gap and 2 px cumulative drift per planted interval at 1080p. Mark flight, squash and intentional intersections explicitly. Check blur at either side of a cut.
- Preserve semantic names in the exported rig. The current [capture](../../site/film/feature/capture.js) merges by material and group, discards transparent meshes and approximates hidden objects with tiny scales. The [stage](../../site/film/feature/stage.js) rebuilds geometry without the old object identities. Compare silhouette, normal and object-ID passes with the blocking render before lighting.

### 4. Approve a moving sample and the title plate

Test 12 contiguous frames around the press and 12 around the sip. Start at 12 and 48 samples with a higher-sample reference for three frames each. Check for flicker at speed, smear around the eyes and rim, depth of field on the intended object, accidental intersections and hot highlights. Compare static regions across adjacent frames. A moving camera requires tracked regions. Use the cheapest setting that survives review. The 45.105 mm lens across all scenes is a creative choice. Matching the field of view of the blocking camera is useful. Change viewpoint when the story needs a different relationship.

Compose text last. Keep exact UTF-8 copy, font bytes and face, shaped glyphs, canvas dimensions, region, baseline and hold frames. Reject undesired fallback, missing glyphs, overflow, nonuniform scaling and unapproved transforms. Keep logos in the same coordinate system as the graphics. For text attached to a prop, project one approved flat design through a tracked plane and test a rectified crop. A 3D surface can legitimately foreshorten text.

Compare all stable frames to the approved plate, then run OCR and review any disagreement. Include a known flip, squeeze, missing line and wrong numeral as controls. Test phone and desktop comprehension. The original 34 title characters in 1.54s require about 22 characters/s. The new 45 characters in 3.79s require about 12. These are descriptive rates. The actual test is unaided reading. Include dialogue and plot-carrying sounds in captions per [W3C guidance](https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html).

### 5. Choose sounds by audition

Start with recordings you own. Give the switch a dry touch, a distinct spring release and a heavier chassis response only if the physical action demands it. Try a hollow hard hat on a metal shelf, a real stamp on card and a short straw pull. Record at least three takes of each, with room tone. Retain material, mic distance, onset, decay, gain, license and file digest. Repeated relay clicks can be deliberate. Reusing the same metal attack for a boot and a lamp deserves review.

| Option | Best first test | Commercial and technical limit |
|---|---|---|
| Original Foley + [Soundly local indexing](https://getsoundly.com/faq/how-can-i-index-private-sound-effects-in-my-local-soundly-library/) | Index the three new props and the approved local WAVs. Search by material and action. | Own the recordings or retain permission. Soundly indexes the library. Record any cloud licenses separately. |
| [BOOM construction kits](https://www.boomlibrary.com/sound-effects/mechs-robots/) | Audition isolated metal, servo and mechanical layers for the press. | Compare raw layers to the practical recordings before purchasing. Confirm coverage for the project and any redistribution. |
| [Lots of Sounds developer API](https://www.lotsofsounds.com/developers) | Quick search and scratch effects. The provider lists 12,000+ CC0 effects, MP3 downloads and $15/month Pro with 2,500 requests/day. | Save source ID and terms. The download links expire. Audition transients against lossless originals. |
| [Epidemic Sound MCP](https://developers.epidemicsound.com/docs/mcp/) | Try local effects search and voice options if an eligible account is already available. | Beta integration. Server or customer-facing use has separate API terms. Keep the offline build independent. |
| Human narrator, then [ElevenLabs for comparison](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps) | One actor, three reads of the complete script. Compare with one permitted synthetic voice. Give a pronunciation sheet for Bun, Blood and bbun. | The provider describes seed repeatability as best effort. Retain approved audio. [Forced alignment](https://elevenlabs.io/docs/overview/capabilities/forced-alignment) can propose timings for known text. Verify names and timing by ear. |

For music, audition silence, the existing approved score, and one original cue written to the cut. Give the composer precise starts, stops and room for the final line. Deliver separate rhythm, harmony and featured instrument stems with tails. Approve one source and reuse its PCM. The current [score edit](../../site/film/feature/sound.mjs) uses five excerpts. Check the joins by ear and audition a single continuous cue. Keep the sip clear of the last syllable. Avoid cutting through a sustained note.

Keep separate stereo voice, character Foley, machines, room, music and return stems. Mix at 48 kHz float internally and export 24-bit PCM from that path. The current mixer writes 16-bit WAVs before the HQ export. A 24-bit wrapper cannot restore lost precision. Retain the dry and wet versions. Listen on headphones, phone speaker and in mono at matched levels.

Use −18 ±1 LUFS and ≤−1 dBTP **as starting house targets for these web tests**. Measure the encoded copy again. [ITU BS.1770](https://www.itu.int/rec/R-REC-BS.1770/en) defines the measurement family. [EBU R128](https://tech.ebu.ch/publications/r128) recommends −23 LUFS in its broadcast context. Use distributor specifications when provided. Loudness does not measure authenticity, diction or comedic timing.

### 6. Build, compare, release

Use half-open frame ranges and one integer clock. At 24 fps and 48 kHz, frame 219 starts at sample 438,000. The clip starts at target sample minus the **approved local transient** plus any intentional lead or lag. Keep effects triggered by scene events in the same manifest as the edit.

| File or decision | What to preserve | What a change invalidates |
|---|---|---|
| Board and timeline | Actor, beat, source range, output range, contact, intent, alternate, reviewer | Dependent shots, captions, affected cues, final conform |
| Scene | Rig version, pose cache, asset hashes, axis convention, lens and gate, shutter, lights, seed, renderer, device and color config | Affected render passes and downstream composites |
| Type | Copy, font and logo hashes, plate, safe area, expected mask | Type pass and delivery |
| Cue | Take hash, rights, trim, onset sample, target frame, speed, gain, pan, bus, tails | Affected stems and master audio |
| Release | Locked references, input digests, CLI versions, commands, outputs, accepted deviations | Decode, review, archive |

The current [assembly script](../../site/film/feature/assemble) can reuse `picture.mov` because it exists. [Grading](../../site/film/feature/grade) similarly reuses existing card movies. This can retain stale work after a change. Key caches by the inputs above, write to a new directory, and promote only after verification. Hash exact locked bytes. For a rerender, record pixel residuals against a repeat baseline and check all semantic landmarks. Failed or missing measurements should be explicit.

Use [Bloodshot’s QA commands](https://github.com/anomalyco/bloodshot/blob/dev/skills/bloodshot/references/qa.md) on native scenes. Verify [font registration](https://github.com/anomalyco/bloodshot/blob/dev/skills/bloodshot/references/graphics.md) and pass all intended parameters. Decode the master and each delivery independently. Verify dimensions, cadence, frame count, presentation times, color tags, channel count, audio duration, caption bounds, black and held frames against intent. Grade the current assets through a known chart before changing tags. They report BT.709 primaries and matrix with an sRGB transfer. The standalone title reel has unspecified transfer metadata.

## Decide with evidence

1. **Story.** Use neutral filenames and a plain player without chapter notes. Randomly assign 10 target developers per cut to a single first viewing. Balance audio conditions or restrict this first test to sound on. Ask “What did the tool do?”, “What happened to Frank?” and “Which product was it?” before offering choices. Predefine correct answers and score independently. Report raw counts per cut. Treat 8/10 correct product answers as a screening threshold. Its [95% Wilson interval](https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm) is roughly 49–94%. Repeat with a fresh muted cohort before using it for autoplay.
2. **Isolate causes.** The 22s cut changes order, length, sound and card. Compare the two short cards on new viewers first. For story order, give both versions the same card duration, footage, score treatment and voice, moving only the offer. For timing, randomize A/B order using the 40s current and retimed versions, then score perceived sync, physical weight and distraction. Allow a tie. Run a separate sound-source audition on those same cues.
3. **Buy against a brief.** Give each candidate source the same six events, the same audition time and the same loudness matching. Score usable takes per brief, minutes per approved take, repeats, missing rights, cash cost and listener preference. Buy a library only if it beats the local recordings on accepted cues or saves more editing time than its cost at your internal hourly rate. Provider rankings here are workflow recommendations. No paid catalog shootout has been run.
4. **Track production cost.** Record accepted shots / first submissions, distinct defects per 100 finished seconds by severity, failed frames / inspected frames, seconds rerendered per accepted second, hands-on minutes, render minutes and external dollars. Count one persistent fault once and log its span. Require zero unresolved wrong claims, missing rights, unreadable copy, identity changes or broken exports. Review taste and acting separately.
5. **Extraction decision.** After three films, extract the shared event schema, validators and review player if a second product uses them without mascot-specific edits. Keep the creative files with each production. Only consider a standalone service after another team can approve a film faster with this workflow.
