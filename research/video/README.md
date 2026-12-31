# The Factory | Production research

**Keep Blender. Change the order of work.** Approve a rough cut with scratch sound, prove the character and the product claim, then spend the render budget. Keep the checks in this repo until three productions use them. A separate studio product would be premature.

[Research priorities](priorities.md) · [Production plan and annotated references](pipeline.md) · [Methods and reruns](methods.md) · [Open the cut review](review.html) · [Watch the 22s product test](../../build/video-lab/product-study.mp4)

The review page runs locally. It switches between both edits, three mixes for each long cut and two end cards for the short cut. Select a moment to pause there. Times on the player are seconds and frames at 24 fps. The large files live under the ignored `build/` directory.

## The biggest change is editorial

In the current cut the press crushes Frank at 9.125s. The share certificate appears at 28.375s. In between, a clock, parcels, a saw, inspection lights, a switch, a grinder and a counter compete for attention. The press gives us a gold file. The next clear connection to Frank is the tiny yellow helmet on the CEO’s mug. The narrated cut relies on a pun to bridge that gap. The wordless cut removes the pun.

My hypothesis is that viewers will remember the machinery and miss what the company takes from Frank. The film also gives them little reason to identify Bloody Bun as a developer tool. No audience results yet.

**The test puts the promise before the cost.** Same performances, same four voice takes, existing effects, no score. I moved the certificate ahead of the press and cut from the red puddle to the pour. The sound mix is a scratch track. The new shots below are proposals.

| Test time | Existing footage | What to change if the story works |
|---|---|---|
| 0–3s | Frank arrives | Let him look up at the job offer before he steps forward. |
| 3–6.375s | A glove takes the share certificate | Give Frank’s glove a unique cuff. Hold his proud reaction for 8 frames. |
| 6.375–11.5s | Warning, press, gold file | Show the stack entering and one bundle leaving in the same composition. Frank tries to save the last loose page. |
| 11.5–16.875s | The CEO gets his share | Match the red drop on the file to a drop entering the mug. Keep the hat emblem in focus. Leave the sip alone for half a second. |
| 16.875–18.208s | The light goes out | Hold the dark lamp for 6 frames before the cut. Take those frames from the card. |
| 18.208–22s | Two title options | Test product recall with the existing slogan and with “33 TypeScript files. One JS bundle.” |

The short cut retains five of thirteen animated scenes, removes 486 rendered frames and extends the end card by 54. That removes **41m 19s** of the original 77m 22s of logged scene rendering, assuming those exact shots and settings. Editing used existing renders. The 22s study still has the original 3D bandage and walk.

**For sound-off autoplay**, give the share certificate a perforated yellow ticket. Frank keeps half. The other half drops through a clear tube into the CEO’s cup. Test that visual link in a three-panel board before animating it. For a developer landing page, test a separate version opening on the real build command with a single press gag. Measure product recall separately from the joke.

## What the evidence changed

| Question | Result | Decision |
|---|---|---|
| Is the delivery encode ruining the footage? | Both MP4s averaged 99.445 VMAF over 960 frames against their respective ProRes masters. Lowest frame 96.47. | Work upstream. Compression fidelity says nothing about acting or composition. |
| Is the mascot mirrored? | 0 negative scale products across 75,727 local pose keys. The bandage is on the correct cheek, but its front strip is reversed. | Check asymmetric details against an approved model sheet. A transform test alone misses this. |
| Does Frank touch the ground? | Six of ten entrance samples with the projected floor on screen exceeded 2 px of separation. Worst visible sample 6.21 px at frame 57. | Tag foot plants and solve contact in the rig. Verify contacts and sliding across time. |
| Is the copy corrupted? | Both original lines read exactly in 296/296 OCR checks across four widths. The new card produced a false alarm on the number 33. | Compare the actual glyph shapes to approved artwork. Flag OCR disagreements for review. |
| Does more sampling help? | Against a 128-sample reference, 12 to 48 samples reduced mean RGB error by 30.6%. Median render time rose from 1.49s to 2.92s at 960 × 540. | Test 48 on close-ups. Three adjacent frames cannot set a whole-film budget. |
| Is the soundtrack repetitive? | 38/48 effects draw from one recording. 14 start between 17.020s and 17.071s in that recording, across eight labels. | Re-record the switch, stamp and headlamp as different physical actions. Keep intentional repetition for the relays. |
| Does the new timing help? | Decoded effects peaks within one frame rose from 8/11 to 11/11. Three misses were the second carton, switch and lamp. | Keep the edited test for review. The lighter switch lacks weight to my ear. Audition a real spring-loaded switch. |
| Can the same input render twice? | Bloodshot reproduced three PNGs exactly. Cycles changed 62/1,555,200 RGB values by one level on a repeated frame. The original mixer reproduced both WAVs exactly. | Use hashes for locked files and deterministic stages. Use measured tolerances for rerenders. |

The two 40s videos share 923 of 960 authored frames, or 96.15%. They are variants of one edit. The time study, contact study and renderer tests measure different things. Combining them into a single quality score would hide the failures.

### The visual discrepancy

| Original frame 201 | Test render | Mascot reference |
|---|---|---|
| ![Upper strip rises to the right](frames/base.png) | ![Upper strip descends to the right](frames/fixed.png) | <img src="../../site/public/bun.svg" alt="Reference mascot" width="190"> |

The SVG paints the descending strip last. The 3D builder places the rising strip closer to camera. I reversed which angle receives the larger depth offset in an isolated copy. Only three of 212 position buffers changed. All 212 index buffers and the shot description matched between tests. [Geometry experiment](geometry.mjs) · [Source mascot](../../site/public/bun.svg) · [3D decals](../../site/film/foundry/studio.mjs#L188)

![Boots in the original frame at 2.375 seconds](frames/boots.jpg)

The floor check is a geometric diagnostic. During a run, both feet can intentionally leave the ground. This walk has no authored contact schedule. A diagnostic root adjustment reduced the vertical residual to numerical zero by construction. It still needs an animator to check the stance, gait and horizontal slip. [Per-frame data](contacts.json)

## Sound before and after

Measured on the decoded AAC of each export. LUFS is integrated programme loudness. dBTP is true peak. The first and current versions have matching video payload hashes within each cut. So do the current and retimed versions. Playback in the review page attenuates each version to the quietest measured programme.

| Film | First mix LUFS / dBTP | Current | Timing test |
|---|---:|---:|---:|
| Narrated | −15.87 / −1.56 | −17.56 / −1.63 | −17.53 / −1.62 |
| Wordless | −17.12 / −1.58 | −18.59 / −1.98 | −18.61 / −1.98 |

The earlier remix lowered both programmes. Loudness alone cannot establish a better mix. In the current narrated cut the four voice lines sit approximately 13.0, 18.6, 13.3 and 10.9 dB above the concurrent bed during active speech. The final line has the smallest margin. The warning sounds more forceful than the welcome. I would record one continuous take with the same calm corporate delivery, then audition two alternate final lines against the sip.

| Event | Target frame | Current peak | Edited peak |
|---|---:|---:|---:|
| Press | 219 | +20 ms | −1 ms |
| Carton 2 | 354 | +75 ms | 0 ms |
| Stop switch | 540 | +328 ms | 0 ms |
| Lamp out | 921 | −99 ms | −2 ms |

The switch has an early click and a later thump. The original click was already close to contact. Moving the entire clip by its loudest moment placed the click 331 ms early. Trimming the two sounds separately made the marker result better. It also changed the feel of the action. These are editorial targets, with roughly one frame of visual uncertainty. Millisecond precision describes the detector.

[Current narrated](../../build/lab/full/exports/Factory-training.mp4) · [Retimed narrated](../../build/video-lab/training-timing.mp4) · [Current wordless](../../build/lab/full/exports/Factory-wordless.mp4) · [Retimed wordless](../../build/video-lab/wordless-timing.mp4) · [All 11 events](timing.json)

## The product claim caught a separate bug

The [original run](claim-before.json) built two synthetic 33-file TypeScript fixtures. The chained bundle exceeded the interpreter depth limit on 3/3 runs because each static import called another module factory recursively. The [bundler](../../bbun/src/bundle.blood) now schedules closed, synchronous, acyclic ESM graphs in dependency order. Existing bundles need rebuilding. Mixed graphs, cycles and asynchronous imports keep the existing loader.

The [TypeScript reproducer](claim.ts) built each layout three times. Repeated builds were byte-identical within each layout. All 18 executions across bbun, Bun and Node printed 528. [After the fix](claim.json)

The short [product card](../../build/video-lab/product-study.mp4) describes the successful bundling example. The [slogan variant](../../build/video-lab/share-study.mp4) uses the original card and exactly the same audio. The product version adds a video encode. For a controlled audience test, encode both from the same source with identical settings and change only the copy.

## What to buy first

Spend the first budget on a short performance session and fresh Foley. Test library search on the three missing sounds before subscribing. Keep Baku, Blender, the existing mixer, FFmpeg and the local checks. Bloodshot earns a place for code-driven inserts, title experiments and verification. The rendering tests give no reason to rebuild the entire film in another engine.

The next investment decision depends on how many developer viewers can explain the product and the joke after one viewing. [Audience protocol, costs, sources and production gates](pipeline.md)
