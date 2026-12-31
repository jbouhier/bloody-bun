# Factory experiment log

[Summary and decisions](README.md) · [Production plan](pipeline.md) · [Local player](review.html)

## Scope and independence

I identified the narrated and wordless Factory MP4s in the Video session and matched them to [the current exports](../../build/lab/full/exports/) and [the pre-remix copies](../../build/lab/full/pre-remix-iyzo1wai/). The public site trailer, the two earlier shorts and the 4s renderer comparison are separate works. Only the 4s comparison is used as a renderer fixture. I sampled both 40s cuts visually, listened to the soundtracks, checked selected action windows and analyzed the files. I did not rate every frame by eye.

This is an exploratory study on one production. Adjacent frames, render samples and cues share assets and decisions. Report counts and effect sizes. The comparisons do not estimate a population defect rate. Proposed gates need more films and viewer data. All frame numbers below are zero-based in the output, with an exclusive end. Blender local frames start at 1.

## 1. Delivery and story

[measurements.json](measurements.json) records the probes, input hashes, render logs, tests and versions. FFmpeg 9.1, Tesseract 5.5.6, Node 26.15.1 and Python 3.15.3 ran on this arm64 Mac. Each MP4 has 960 frames, 1920 × 1080, 24 fps, stereo 48 kHz AAC and 40s duration. FFmpeg copied only the video payload to the SHA-256 hash muxer for picture comparisons. Shared content between the two cuts is established from the source edit lists. H.264 encodes can differ near their different endings.

FFmpeg decoded the current MP4 against the corresponding HQ master. I reset timestamps, converted both to 8-bit 4:2:0 and applied libvmaf v0.6.1 to all 960 pairs. The 5th percentile is the 48th sorted value. The lowest score was frame 760 for both cuts. These results cover fidelity to this master in this comparison format. They cannot detect an inherited geometry fault or validate all chroma and transfer decisions.

| Cut | Mean | 5th percentile | Minimum | Raw data |
|---|---:|---:|---:|---|
| Narrated | 99.445 | 97.329 | 96.466 | [CSV](../../build/video-lab/training-vmaf.csv) |
| Wordless | 99.445 | 97.341 | 96.466 | [CSV](../../build/video-lab/wordless-vmaf.csv) |

The [capture list](../../site/film/feature/capture.mjs) has 13 animated sections. Camera positions jump more than 0.5 scene units between adjacent keys at 195, 213, 249 and 804 within those sections. [Source staging](../../site/film/foundry/Factory.mjs) confirms these changes of angle. That makes 17 animated camera segments plus one end card. The count alone says little about the framing.

| Source frames | Beat | Observation or review question |
|---|---|---|
| 0–71 | Gate | Boots visibly clear the floor. Helmet and bandage establish identity. |
| 72–161 | Conveyor | The gang looks similar. Keep yellow unique to Frank. |
| 162–284 | Press | The single gold output is clear. Its file type and the input count are not legible from the stack. |
| 285–317 | Clock | A spinning needle suggests speed. It carries no benchmark value. |
| 318–389 | Cartons | Three drops. Compare the middle thud at frame 354. |
| 390–464 | Saw | Repeated workers replace Frank as the subject. |
| 465–524 | Inspection | Three checks and one cross provide four visual markers. |
| 525–563 | Button | Glove hits at about 540. The button starts moving before contact, worth fixing in blocking. |
| 564–641 | Grinder | A second machine repeats the injury. The switch has no sustained visual outcome. |
| 642–680 | Tally | A collapsing symbol needs context to mean a safety record. |
| 681–761 | Certificate | A gold glove accepts it. Which worker owns it is unclear. |
| 762–890 | Pour and sip | Camera changes at 804. The small helmet on the mug connects the CEO to Frank. |
| 891–922 | Lamp | Final dark key 921. The grade fades the shot as the lamp goes out. |
| 923–959 | Title | Readable shapes with a short hold. Wordless ends on the logo alone. |

## 2. Rendering and motion

[Bloodshot source pin](https://github.com/anomalyco/bloodshot/tree/7dc376c79c2a84ebd06817dd5975b9b2ba981ca4) matches the local checkout. The measured fixture is the existing compiled Shift binary and motion.bin, each fingerprinted. The [CPU lint report](bloodshot-lint.json) is clean on 96 frames. The fixture contains no mixed audio and no meaningful text layout to audit. Bloodshot’s claim of deterministic rendering was tested at 1280 × 720, 12 samples with OIDN, on frames 0, 48 and 95. The two batched requests accepted different orders but both emitted sorted logs. I also started separate processes in order 95, 48, 0. All nine PNGs matched their respective archived PNGs byte for byte. [Independent process hashes](bloodshot-single.sha256)

The earlier [comparison](../../site/film/comparison/README.md) changes renderer, lights, material treatment, blur and sampling together. At frame 48, Cycles softens the moving helmet while Bloodshot preserves hard edges and Three.js puts more of the machinery in shadow. Lighting preferences and CPU versus GPU timings from that setup cannot rank engine quality.

For the Cycles test I rebuilt shot 2 with the local Baku 0.7.5 and the existing Forge scene. The headless geometry extractor stubbed Canvas draws while preserving the seeded random calls. All 424 position and index buffers matched the archived capture. In the revised model three position buffers changed, belonging to the black rim, ivory strip and dots. The [script](geometry.mjs) writes only research copies. A new render of local frame 40 confirms the strip order. The shot is sampled before grading and atmosphere.

| Cycles cap | Frame 199 error | Frame 200 | Frame 201 | Mean error | Median render time |
|---|---:|---:|---:|---:|---:|
| 12 | 2.774 | 2.920 | 2.909 | 2.868 | 1.488s |
| 48 | 1.925 | 2.022 | 2.024 | 1.990 | 2.922s |
| 128 | Reference | Reference | Reference | Reference | 6.149s |

Error is the square root of mean squared RGB channel differences in decoded 8-bit units at 960 × 540, computed per frame against its 128-sample render. The reference can still contain noise. Timings are Baku render_ms, one observation per cell, with initial warm-up and fixed run order. The first 12-sample frame took 2.497s. Use the timings as a starting estimate for this shot only. Repeating frame 201 at 12 after two intervening frames changed 62 channels by one code value, RMSE 0.00631. Avoid inferring cross-device repeatability.

The signed transform screen multiplies the three local scale entries per animated key. 33,645 of 75,727 keys contain a magnitude under 0.0001, consistent with visibility handling or collapsing geometry. Static baked triangles, winding, texture coordinates, camera side and semantic reversals remain outside this test.

[Boot observations](contacts.json) use the lowest world-space mesh vertex on either shoe and its vertical projection onto the floor box. I project both through the original camera and measure their vertical screen difference. Of frames 51–71, 13/21 exceed 2 px, but 11 floor points are below the picture. Restricting the count to floor Y within 1080 leaves 6/10. A small camera or animation change could alter this near-edge result.

## 3. Audio experiment

[Source cue list](../../build/lab/full/remix/cues.json) · [Target events](events.json) · [Mixer experiment](retime.mjs) · [Readings](timing.json)

I counted source start offsets. The 14 cues clustered around 17 seconds use different speed, pitch, gain or filtering. The densest cluster contains three boots, three latches, three relays and five other cues. That makes the source count a useful sourcing signal.

I selected 11 hard events from scene timing and observed action independently of the mix’s start fields. A separate copy of the mixer reproduced the original revised WAVs and complete effects stem byte for byte. I logged summed stereo energy over 10 ms windows at a 1 ms stride on each processed cue. The peak is the highest-energy window center. The early marker is the first center within 12 dB of the maximum energy. The ±1-frame tolerance is an editorial screening rule. It is stricter than necessary for some sounds with a lead-in or echo.

| Condition | Peak within ±1 frame | Early marker within ±1 frame | Both | Median absolute early offset |
|---|---:|---:|---:|---:|
| Replay current mix | 8/11 | 2/11 | 1/11 | 66.7 ms |
| Move whole clips to peaks | 11/11 | 5/11 | 5/11 | 83 ms |
| Edit attacks, then align | 11/11 | 11/11 | 11/11 | 23 ms |

For the third version I faded in from 30 to 20 ms before each selected hit, kept the switch’s early click and faded its later portion out between 100 and 140 ms after that click. I recomputed each anchor, placed it at the target sample and retained the original voice, score, ducking and limiter. Peak alignment in the isolated clips is exact by construction. The early marker shares the same source energy, so the two tests are dependent.

A second detector measured 5 ms energy on a separately AAC-encoded and decoded full effects stem in ±375 ms windows bounded by midpoints between targets. Counts were 8, 11 and 11. Without the midpoint bounds a neighboring reject sound won the third relay window in the first two conditions, producing 7, 10 and 11. This is a detection ambiguity. Voice and score masking in the final mix still need listening. The cut auditions preserve identical encoded picture within each long version and the current versus edited integrated levels differ by at most 0.03 LU.

Voice margins use the current mix equations on 20 ms bins, with gain sampled at the bin center. Exclude voice below −40 dBFS RMS after gain. Compare summed active-speech energy against concurrent combined music and effects energy before the soft limiter. Word recognition needs a listening test. Programme measurements are the input statistics of FFmpeg loudnorm, without rewriting the measured programme.

## 4. Text and failure controls

The original title is a static 37-frame plate. [The scale test](type-test.py) decodes and resizes video to 390, 640, 960 and 1920 px widths using Lanczos. It crops each line, inverts to dark type on white and runs Tesseract English PSM 7. [All readings](scale.json) matched. These are repeated measurements of two strings.

The proposed [product card](product.json) exposed a useful counterexample. At 20s the full-width OCR read 55 while the phone-sized OCR read 33. Visual inspection and the source line both show 33. For the [shape check](card-check.py) I compared the locked test plate and encoded subtitle masks in a fixed 1600 × 120 region. The gate uses gray ≥125 and foreground intersection over union ≥0.95. The lowest score across 91 frames was 0.9991. All 91 passed. Horizontal flip, 20% horizontal squeeze and missing-line controls each failed 91/91. [Control results](card-tests.json)

![Decoded 1080p crop at 20 seconds showing 33 TypeScript files](frames/numerals.png)

These controls are three synthetic defect types on one static line. A matching bad reference would pass. Independently approve the string, numbers and raster first. A local character substitution can be too small for a line-level threshold. Use per-glyph checks for prices, metrics and code.

## Reproduce locally

These scripts use the existing, locally stored Factory lab and local scene sources. A clean clone lacks the large masters, stems, Baku, compiled Shift fixture, browser dependencies and working scene directories. The research JSON and proof frames remain readable independently. Reruns update the research snapshots and scratch files. The scripts never export into the site or the prior production folders.

From the repository root, use the commands below. The first two require a Metal-capable machine with the existing local binaries. The full render study makes 11 small images. FFmpeg needs libvmaf and libx264. The browser defaults to Brave and accepts CHROME_PATH.

```sh
bash research/video/bloodshot-study.sh
bash research/video/render-study.sh
python3 -B research/video/measure.py
python3 -B research/video/type-test.py
node research/video/retime.mjs
python3 -B research/video/cuts.py
bun research/video/claim.ts
node research/video/card.mjs
python3 -B research/video/product.py
python3 -B research/video/card-check.py --test-controls
bash research/video/proofs.sh
node research/video/check-review.mjs
```

The HTML review and narrative tables are a dated interpretation of these snapshots. Update their values after changing inputs. The player assumes the named archive remains in place. Captions for the 22s study live in the local player. The downloadable test MP4s carry picture and audio only.
