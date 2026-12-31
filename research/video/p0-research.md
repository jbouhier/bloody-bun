# Video 2.0 | P0 decisions

30 December 2026 · [Pilot design and decision rules](p0-pilot.md) · [Full priority list](priorities.md)

**Choose the $0 incremental plan.** Use included AI access for writing and critique, local tools for repeatable edits and volunteer developers for first-view feedback. Paid services below are comparison points. The active [pilot brief](p0-pilot.md) assumes zero new charges, including API overages.

I assume a 22–40 second English-language launch film for developers, a solo operator on macOS, one recurring asymmetric character and organic web distribution. Paid media changes the rights budget. This is desk research. No new shots, auditions, vendor trials or audience results.

| Decision | First choice at $0 | What would change it |
|---|---|---|
| 1. Screenplay and pacing | One premise, three endings, independent AI critique, Fountain and timed Blender boards | Restage a beat if the action needs narration to be understood. |
| 2. Modeling, rig and performance | Blender and Baku for Frank, Bloodshot for repeatable machinery | Simplify the camera and poses if the intent is unclear with sound off. |
| 3. Foley and machinery | Record real props. Layer owned sounds in the local editor. | Replace a weak cue with a new take or a licensed asset already included. |
| 4a. Voice | Compare a silent read, founder voice and included or local speech | Keep the take that improves meaning without weakening the joke. |
| 4b. Music | Start with an unscored cut | Try an original cue within the existing allowance if the scene needs help. |

**Determinism belongs at the approval boundary.** Give the director freedom to choose a performance. Save the actual take, timing and editable sources. A request to move the press six frames should leave Frank's face, every unrelated shot and the voice recording intact. Use TypeScript and Bun for future coordination. Let each specialist tool own its native project.

### When the priority changes

| Choice | Highest creative control | Easiest repeatable edit | Strongest agent access for this task | Lowest incremental cash |
|---|---|---|---|---|
| Story | Comedy editor and timed drawings | Fountain and local board | Boords for reviews, Baku for staging | Beat and Blender |
| Character | Custom rig and character animator | Blender actions for Frank, Bloodshot for machinery | Baku for the scene, Cascadeur for compatible motion | Blender and Baku |
| Physical sound | Performed Foley and raw recordings | Named WAV regions and fixed gain envelopes | Lots of Sounds for retrieval, ReaScript for placement | Record owned props |
| Voice | Directed performance | Edit the selected WAV. Kokoro for local regeneration trials. | ElevenLabs for speech and timestamps | Founder read or Kokoro |
| Score | Original cue timed to picture | Printed stems and silence | Epidemic for catalog work, ReaScript for local edits | No score |

Use MCP to explore and select. Prefer a narrow API or CLI operation for repeat edits with logged parameters and explicit output files. Both paths can call the same nondeterministic model. Keep a human approval for the chosen performance, screen direction and assembled cut.

## How to read the rankings

Rows run in recommended order within each decision, using **Q**, then **D**, then **A**, then **C** as tie-breakers. Each column is also an independent ranking. Higher is better. These are ordinal estimates for this film. A one-point gap has no statistical interpretation.

| Score | Q · Creative fit | D · Repeating an edit from source | A · Agent access to the task | C · Cash required for the stated unit |
|---|---|---|---|---|
| 5 | Fine control over the defining performance or beat | Explicit local content and timing | Broad programmatic control plus MCP or CLI | $0 incremental |
| 4 | Strong candidate with a specific limitation | Editable, depends on a host, plug-in or service | Documented API, scripting or batch control | Above $0 through $50 |
| 3 | Good for a narrower task | Partial control, cleanup likely | Structured import or export | Above $50 through $150 |
| 2 | Mainly useful for exploration | A new request can yield a different take | Agent can handle delivered files only | Above $150 through $300 |
| 1 | Poor fit here | Requires performing it again | Human coordination | Above $300 |

C uses the displayed purchase, billing commitment or explicitly sized example in USD before tax. **?** means quote or unresolved minimum. Cash scores exclude labor unless the row buys labor. API usage figures are marginal costs. A monthly plan, annual obligation and one-time fee have different renewal costs. D concerns the creative source. Every approved local WAV can replay exactly, including a recording scored D1. Render repeatability across hardware remains unmeasured.

## 1. Screenplay, storytelling and pacing

**Make the product cause the comedy.** For an acquisition film, the viewer needs to see the input, understand the transformation and recognize the outcome. The joke gets one causal link to that transformation. A brand short can prioritize the character instead. Set the primary outcome before writing.

1. **Write backward from the reveal.** Identify the wrong expectation, the evidence that creates it and the single detail that reverses it. Put a reason for each cut in the margin. If removing a beat changes neither inference nor emotion, try the shorter cut.
2. **Separate writing from staging.** First compare three endings with the same opening and product information. Then change the winning beat's timing. A new camera, new line and new punchline in one version conceal which change helped.
3. **Stage six drawings.** Desire, obstacle, choice, mechanism, consequence, reaction. Draw the before and after in the same screen geography. A precise silhouette and eye line are enough for the first decision. Add scratch dialogue and temporary contacts immediately.
4. **Direct the pause.** Compare 6, 12 and 18 frames after the reveal at 24 fps. Keep total running time equal by moving the spare frames to a neutral hold. Test reading time separately at delivery size. The candidate durations are experimental settings.

[Research on event centrality](https://www.nature.com/articles/s41467-022-31965-2) found that causal and semantic connections predicted recall in narrative material. [Magliano and Zacks](https://pubmed.ncbi.nlm.nih.gov/21972849/) studied how action discontinuities affect perceived event boundaries. These studies motivate the causal edit and the one-view test. They establish no ideal ad length or comedy pause. [Disney Story](https://disneyanimation.com/process/story/) and [Editorial & Sound](https://disneyanimation.com/process/editorial--sound/) document the drawing, cutting and sound workflow.

| Rank and workflow | Q | D | A | C | Price, evidence and trade-off |
|---|:-:|:-:|:-:|:-:|---|
| 1 · [Fountain](https://fountain.io/) + [Beat](https://github.com/lmparppei/Beat) + Blender | 5 | 5 | 5 | 5 | $0. Plain text, JS extensions and [Blender drawings, cameras, scene strips and sound](https://docs.blender.org/manual/en/5.0/video_editing/storyboarding/index.html). [Baku](https://github.com/anomalyco/baku) supplies CLI and MCP on the Blender side. The artist still stages the shot. |
| 2 · Toon Boom Storyboard Pro | 5 | 4 | 4 | 3 | [US $90/month or $776/year](https://shop.toonboom.com/en/products/storyboard-pro). Dedicated [panel timing](https://docs.toonboom.com/help/storyboard-pro-24/storyboard/timing/about-timing.html) and [Qt Script in batch mode](https://docs.toonboom.com/help/storyboard-pro-24/storyboard/scripting/reference/index.html). Worthwhile for a drawing-heavy board artist. Another handoff to 3D. |
| 3 · Boords Solo | 4 | 4 | 5 | 4 | [Start at $39/month](https://boords.com/pricing). [Animatics](https://boords.com/docs/animatics) give reviewers a timed cut. [Paid REST API](https://boords.com/docs/public-api) edits scripts, frames, images and comments. [Beta MCP](https://boords.com/docs/connections) also supports free accounts, subject to roles. Keep an exported edit. Full programmatic timeline control remains unverified. |

**Services to buy separately.** A two-hour punch-up at [Upwork's historical screenwriter range](https://www.upwork.com/hire/screenwriters/cost/) models **$60–112** before fees. Request three alternate reversals and a deletion pass. Choose by produced short comedy samples. A marketplace rate says little about a writer's timing.

For audience evidence, rank **screened developers from the target market** first, [Prolific](https://www.prolific.com/pricing) second for fresh respondents and [PickFu](https://www.pickfu.com/templates/digital-ad-test) third for fast preference feedback. Prolific offers [study creation and recruitment via API](https://docs.prolific.com/documentation/get-started/your-first-data-collection) with a typical 42.8% corporate fee on rewards. PickFu starts at $1/response and targeting adds cost. A preference poll and an unaided explanation answer different questions.

## 2. Model, rig and acting

**Buy the ability to change a pose.** The valuable deliverable is a recognizable character that can look at a moving target, grab a prop, compress under load and recover. Ask for the editable rig, a neutral turnaround, a library of poses, the contact animation and one revision. A beautiful turntable answers only the modeling question.

| Rank for Frank | Q | D | A | C | Price, evidence and trade-off |
|---|:-:|:-:|:-:|:-:|---|
| 1 · Blender + Baku | 5 | 5 | 5 | 5 | [Blender](https://www.blender.org/about/license/) and [Baku](https://github.com/anomalyco/baku/blob/dev/LICENSE) have no seat fee. [Baku](https://github.com/anomalyco/baku) exposes a headless Blender session via CLI, MCP and JS bindings. Save the scene, named actions and baked dependencies. Keep interactive posing available to the animator. |
| 2 · Autodesk Maya | 5 | 4 | 4 | 2* | [From $168/month equivalent](https://www.autodesk.com/products/maya/overview). Confirm term and local checkout. [Batch and command flags](https://help.autodesk.com/view/MAYAUL/2026/ENU/?guid=GUID-2E5D1D43-DC3D-4CB2-9A35-757598220F22) are useful for exports. [MCP in 2027.3](https://www.autodesk.com/support/technical/article/caas/sfdcarticles/sfdcarticles/Autodesk-Assistant-and-MCP-servers-in-Maya-and-3ds-Max-FAQ.html) is a tech preview with client and approval requirements. Choose for a specific artist. |
| 3 · Bloodshot | 3 | 5 | 4 | 5 | [MIT, CLI and procedural geometry](https://github.com/anomalyco/bloodshot). Its [character subsystem](https://github.com/anomalyco/bloodshot/blob/dev/ARCHITECTURE.md) includes rigs, contacts, visemes and joint tracks sampled without previous frames. Excellent for a repeating mechanism. The effort to art-direct Frank's corrective deformations is unknown. |
| 4 · Cascadeur | 3 | 3 | 5 | 4 | [Indie $19/month, Pro $49/month](https://cascadeur.com/help/faq). Check [Indie eligibility](https://cascadeur.com/plans). [Local MCP and creature IK](https://cascadeur.com/blog/view/cascadeur-2026-3-mcp-facial-animation-creature-animation) make it worth testing for weight transfers. [AutoPosing](https://cascadeur.com/help/tools/animation_tools/autoposing) expects a supported humanoid or quadruped rig. Budget for transfer and cleanup. |

*The Maya score uses its advertised monthly equivalent. Annual cash commitment could put it in C1. Blender D5 assumes explicit curves, frozen caches, pinned versions and no live simulations. A5 describes exposed operations, never the quality of an agent's posing.*

**The best role for Bloodshot.** For a machine shot or a procedural product insert, it moves to first place. A shaft angle, cam displacement and contact time can share one clock. An artist can change the camera without resimulating Frank. Keep a clear choice between rendered layers and a shared 3D scene. If Frank touches or casts a shadow on the press, keep them in one scene until depth, contact and shadow transfer are proven. [Bloodshot's engine guide](https://github.com/anomalyco/bloodshot/blob/dev/skills/bloodshot/references/engine.md) describes the code-driven approach. Treat a renderer switch as a separate P1 decision.

### What the artist should solve

- **Model.** Set an identity sheet with front, rear, both profiles and both three-quarter views. Mark the actor's own left and right, helmet seam, cheek, glove and emblem. Test silhouettes at phone size. Inspect neutral and extreme poses under flat light. Add geometry where the mouth folds, glove closes or cheek compresses.
- **Rig.** Separate root travel, center of mass, eye target, lids, brows, cheek, jaw, glove and prop sockets. Use [pose assets](https://docs.blender.org/manual/en/5.1/animation/armatures/posing/editing/pose_library.html) for readable expressions and [corrective shapes](https://docs.blender.org/manual/en/5.3/animation/shape_keys/introduction.html) at extremes. Preserve volume intentionally. Store approved asymmetry in the model. [Disney Rigging](https://disneyanimation.com/process/rigging/) explains the collaboration behind those controls.
- **Act.** Record reference for intention. Block stepped poses first. Try the gaze leading the hand, a late realization and a held reaction. Refine spacing, arcs, overlap and settle after choosing the read. [Blender Studio](https://studio.blender.org/tools/artist-guide/shot-production/animation) describes work after blocking. [Disney Animation](https://disneyanimation.com/process/animation/) identifies weight and performance as core concerns.
- **Contact.** Pin the foot to belt coordinates and the glove to the tracked prop during their contact intervals. Blend in and out of the constraint. Measure slip against the moving surface. [Kovar et al.](https://research.cs.wisc.edu/graphics/Gallery/kovar.vol/Cleanup/) demonstrate footplant correction and smooth transitions in captured motion. Applying the principle to a glove is our engineering proposal.

| Symptom | How to isolate it | Proposed acceptance check |
|---|---|---|
| Whole character reflected | Compare canonical landmarks in a known camera. Inspect parent transforms, axis conversion, winding and final composite flip. | Every actor-side marker agrees with the approved view. Record deliberate reflections. |
| Body correct, label backward | Inspect UV direction and back-face visibility. Compare the actual label crop against the approved plate. | Zero reflected or deformed brand glyphs in readable frames. A correct OCR string alone is insufficient. |
| Character turns the wrong way across a cut | Compare projected motion, gaze target and which side of the action line the camera occupies. | Each reversal has a visible turn, a neutral bridging shot or an approved reason. |
| Rig collapses under load | Inspect the deformed mesh at contact and extremes against the approved pose. | Zero unapproved intersections. Measure contact error in surface space and projected pixels. |

[Khronos on negative scale](https://github.com/KhronosGroup/glTF/issues/1697) explains the rigid-mesh winding issue. [Skinned meshes](https://github.com/KhronosGroup/glTF/issues/2695) complicate that test. A transform sign alone cannot classify a finished frame. [Camera continuity](https://learnaboutfilm.com/film-language/sequence/180-degree-rule/) explains why a correct model can still feel reversed.

**Buying talent.** [Upwork](https://www.upwork.com/en-us/hire/3d-animators/cost/) reports $17–30/hour across historic contracts. [Bectu's 2025 UK animation and VFX card](https://union.bectu.org.uk/static/b6204994-a65a-441f-9edb37a732e35bdd/animation-vfxratecard-2025-v06.pdf#page=1) reports freelance day medians of £270 for 4–6 years and £335 for 7–9. Different markets and skill mixes. Ask for a fixed bid on three poses, one prop contact and the source file. A four-hour review at the marketplace range models $68–120. A full custom rig needs its own bid.

## 3. Foley, mechanical effects and sound design

**Perform the character. Edit the machine.** A glove gripping paper conveys effort through rhythm. A conveyor needs a motor that persists through cuts and changes under load. Split the two jobs. The best system can replace a bad click without changing the motor or the room.

| Rank for a featured mechanical cue | Q | D | A | C | Price, evidence and trade-off |
|---|:-:|:-:|:-:|:-:|---|
| 1 · Real props + selected industrial WAVs cut in REAPER | 5 | 5 | 4 | 3 | [Pro Sound Effects Machinery](https://www.prosoundeffects.com/libraries/machinery) lists $89 for one user, 132 files, six hours of 24-bit/192 kHz WAV. Good for changing motor states. C covers the library, assumes captured props and an editor. D applies to the assembled cue. |
| 2 · BOOM Mechs & Robots | 4 | 5 | 2 | 2–3 | [Family $139–269](https://www.boomlibrary.com/sound-effects/mechs-robots/). Check the exact edition. The Construction Kit separates metal, mechanical, servo and synthetic sounds. Favor raw components for cutting a mechanism to picture. Local file handling after purchase. |
| 3 · Krotos Weaponiser | 4 | 4 | 3 | 3 | [Basic displayed at $99.99](https://www.krotosaudio.com/Weaponiser/). Four timed layers and MIDI triggers. Useful for many related hits. Select fixed samples and print the output to remove random variation. Requires a host. |
| 4 · Lots of Sounds | 3 | 5 | 5 | 4 | [Pro $15/month, 2,500 API requests/day](https://www.lotsofsounds.com/pricing). [REST, CLI and MCP](https://www.lotsofsounds.com/developers) expose a CC0 catalog. Save accepted MP3 files, IDs and terms. Test artifacts before heavy pitch shifts. D assumes local files. |
| 5 · ElevenLabs Sound Effects | 2 | 2 | 5 | 4 | [API $0.12 per output minute](https://elevenlabs.io/pricing/api) plus plan conditions. [Duration and prompt controls](https://elevenlabs.io/docs/overview/capabilities/sound-effects), [agent tools](https://elevenlabs.io/docs/eleven-api/resources/agent-tooling). Audition for unusual textures. Recut the transient manually. |

**Foley capture is a separate ranking.** Each new performance is D1. Local takes become repeatable once selected. Distinguish the cost of one minute from the minimum for a short booking.

| Rank for close character interaction | Q | D | A | C | Pricing and purchase decision |
|---|:-:|:-:|:-:|:-:|---|
| 1 · Perform to picture, local props | 5 | 1 | 2 | 5 | $0 with owned gear and a quiet room. Three performances per action. The agent can catalog, align and audition captured takes. |
| 2 · [HASound Post](https://hasound.com/foley/) | 5 | 1 | 1 | ? | Quotes $40 per finished minute for Foley. Ask for a short-project minimum, frame rate, editing, isolated files and one retake in the bid. |
| 3 · [Foleysound](https://foleysound.net/) | 5 | 1 | 1 | ? | One published version lists an $800 minimum. Another lists recording, editing and mixing separately from $80, $40 and $35 per finished minute. Confirm a written project total. Useful when the room, surfaces or performance require a stage. |

**How to get weight and detail.** Spot six cues against visible action. Record reach and cloth, paper tension, glove contact, press engagement, impact and release. Capture three variations each plus room tone. Choose a close or room perspective to match the camera. Listen at normal speed as a sequence. [A Sound Effect's Foley editing guide](https://www.asoundeffect.com/ultimate-foley-editing-guide/) covers synchronization and reviewing groups of props. [BOOM's designer interview](https://www.boomlibrary.com/blog/building-mechs-robots/) explains sourcing mechanical components.

For a press, keep the following elements independently editable.

| Element | Timing control | Defect it isolates |
|---|---|---|
| Motor | One continuous bed with idle, load and stop | A loop that restarts on every cut |
| Latch or relay | One short contact at the visible trigger | A machine that appears to react early |
| Body and impact | Transient for contact, a second layer for mass | A thin click, doubled attack or exaggerated bass |
| Decay and room | Tail matched to location, allowed across the cut | A pasted-on effect that dies at the edit |
| Reaction | One quiet material sound or a deliberate gap | A punchline buried under a wall of effects |

Start with one layer. Add the next only if listeners can identify the improvement. Resample once to the session rate. Keep source offsets, gain, pitch, fades, take IDs and permission records. Measure the manually identified contact onset. A later, louder peak may be the resonance.

**Editor and automation.** [REAPER](https://www.reaper.fm/purchase.php) offers 60 days of evaluation, $60 discounted for qualifying commercial users at or below $20,000 gross annual revenue, otherwise $225 commercial. [ReaScript](https://www.reaper.fm/sdk/reascript/reascript.php) supplies an in-host API. Bun could prepare edit decisions and drive an agreed handoff. An unattended native MCP mixer remains unverified. [GameSynth](https://tsugi-studio.com/web/gamesynth/api/en/index.html) offers a TCP tool API for procedural families, with a [Windows requirement](https://tsugi-studio.com/web/en/products-faq.html). It ranks behind the Mac choices for this operator.

## 4a. Voice performance

**Cast a point of view.** Decide who thinks the outcome is normal, what they want Frank to believe and which word gives the game away. Give direction as an intention. “Convince a new hire this is a benefit” is a more useful first note than “sound cinematic.” Keep a wordless version as the control.

| Rank for the final read | Q | D | A | C | Evidence, cost and reason to audition |
|---|:-:|:-:|:-:|:-:|---|
| 1 · Directed actor | 5 | 1 | 1 | 1 | [Voice Crafters guide](https://www.voicecrafters.com/wp-content/uploads/2026/12/Voice-Crafters-Voice-Over-Rates-2026.pdf#page=1) gives $350–525 for an explainer up to 90 s. [Voices](https://www.voices.com/rates) distinguishes paid placement by term and market. Negotiate a pickup. Best prospect for subtext and comic redirection. |
| 2 · ElevenLabs v4 Turbo / v4 | 4 | 2 | 5 | 4 | [API $40 / $80 per million characters](https://elevenlabs.io/pricing/api). [Timing endpoint](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps), [CLI and agent tooling](https://elevenlabs.io/docs/eleven-api/resources/agent-tooling), [hosted MCP](https://elevenlabs.io/docs/eleven-api/resources/mcp-server). Seed is best effort. Verify model-specific controls. [Old MCP repo](https://github.com/elevenlabs/elevenlabs-mcp) is archived. |
| 3 · Qwen-Audio-3.1-TTS-Plus | 4 | 2 | 4 | 4 | [International list](https://www.alibabacloud.com/help/en/model-studio/model-pricing?tool=qwen) gives $0.30/10,000 characters. [Voice direction](https://www.alibabacloud.com/help/en/model-studio/qwen-audio-tts-voice-list) and [HTTP API](https://www.alibabacloud.com/help/en/model-studio/qwen-audio-tts-http-api.md). Strong general listener preference. |
| 4 · Mistral Voxtral Mini TTS 3.1 | 4 | 2 | 4 | 4 | [Public preview](https://docs.mistral.ai/resources/release-notes/2026-12-21-voxtral-3-1-audio-family) lists $13 per million characters, streaming and 43 presets. Preview changes make stored takes important. |
| 5 · Fish Audio S3 Pro | 4 | 2 | 4 | 4 | [API and timestamp routes](https://docs.fish.audio/developer-guide/models-pricing/models/s3-pro), $15 per million UTF-8 bytes. Check text normalization on developer terms. The billing unit matters for non-ASCII scripts. |
| 6 · Local Kokoro | 3 | 4 | 4 | 5 | [Open model](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/README.md), [JS and ONNX](https://github.com/hexgrad/kokoro/blob/main/kokoro.js/README.md). $0 service cost. Pin model, voice, phonemizer and runtime. First choice for private scratch reads. Bun compatibility and identical waveforms are untested. |
| 7 · Gemini 2.5 Flash TTS | 3 | 2 | 4 | 4 | [Prompt direction](https://docs.cloud.google.com/gemini/platform/models/text-to-speech/prompting-guide), [token rates](https://cloud.google.com/text-to-speech/pricing). $0.50 per million input tokens and $10 per million audio tokens at 25/s. Good low-cost alternate for pacing. |

**Independent evidence for synthetic speech.** [Artificial Analysis methodology](https://artificialanalysis.ai/methodology/text-to-speech) uses blind paired preference. This [provider-voice snapshot](https://artificialanalysis.ai/embed/text-to-speech-leaderboard/leaderboard/provider-voice) covers multiple voices and prompts. Its ranking breaks the Q/D/A/C tie between Qwen, Mistral and Fish. The measurements concern perceived naturalness. Comic acting and terms like TypeScript require a separate test.

| Model | Arena Elo, reported 95% interval | Samples | Cost of 3 × 300 ASCII characters |
|---|---:|---:|---:|
| Qwen Plus | 1,365 [1,348–1,382] | 1,784 | $0.027 |
| Voxtral 3.1 | 1,348 [1,331–1,365] | 1,976 | $0.0117 |
| Fish S3 Pro | 1,345 [1,328–1,362] | 1,688 | $0.0135 |
| Eleven v4 Turbo | 1,344 [1,331–1,357] | 3,608 | $0.036 |
| Eleven v4 | 1,343 [1,330–1,356] | 3,922 | $0.072 |

All five intervals overlap. The snapshot is time-sensitive. Calculations use supplier rates above, before account minimums, taxes, free tiers and rights. The same 90 seconds of Gemini output is $0.0225 plus input. [ElevenLabs Starter](https://elevenlabs.io/pricing) lists commercial use and $6/month regular pricing. A plan fee and metered equivalents are different ways of budgeting. At $50/hour, one minute of editing costs $0.83, more than the entire five-model usage example.

**Direction and control.** Record three uninterrupted reads per finalist, one dry, one sincerely proud, one hiding unease. Keep the words, actor identity within provider and mix fixed. Choose a read at normal speed. Compare its pickup against the surrounding line for distance, breath and tone. Save dry audio, the approved edit, pronunciation notes, word starts and usage terms. Align any mouth animation to that file. Character timestamps approximate a timeline. Mouth shapes and closures need a visual pass.

## 4b. Music direction

**Start with the machine carrying the rhythm.** Mark where the score may enter, where it should disappear and what the viewer should feel about the employer. Keep the voice, Foley and room identical across versions. A hard stop before the reveal is one candidate. Silence here means no music.

| Rank for this short | Q | D | A | C | Price, evidence and trade-off |
|---|:-:|:-:|:-:|:-:|---|
| 1 · No score, designed machine rhythm | 5 | 5 | 4 | 5 | $0 incremental. Full control through the sound edit. Keeps the reaction exposed. A deliberate comparison condition. |
| 2 · Original cue in REAPER using owned instruments | 5 | 4 | 4 | 5 | $0 incremental with editor, instruments and skill. [MIDI, automation and takes](https://www.reaper.fm/about.php) preserve exact hit points. Freeze instruments and keep separated tracks. |
| 3 · Commissioned composer | 5 | 1 | 1 | ? | [SoundBetter portfolio search](https://soundbetter.com/s/film-composers) and [proposal workflow](https://soundbetter.com/faq/15-how-does-soundbetter-work). Quote the exact edit, one revision and versions. Most valuable if a reusable musical identity matters. |
| 4 · Epidemic Sound Pro | 4 | 4 | 5 | 2 | [US $203.88/year](https://www.epidemicsound.com/pricing/) at $16.99/month equivalent. [Stem controls](https://www.epidemicsound.com/tools/customize/) support selective removal. [Beta MCP](https://developers.epidemicsound.com/docs/mcp/) works with the subscriber's account. Server API licensing is separate. [Check plan coverage](https://www.epidemicsound.com/our-plans/pro-plan/) for organization and distribution. |
| 5 · PremiumBeat Standard | 3 | 4 | 2 | 2 | [US $299.88/year](https://www.premiumbeat.com/pricing) at $24.99/month equivalent. Use the license matrix for campaign scope. Local editing of authorized material. Useful if a specific choice wins the editorial comparison. |
| 6 · Eleven Music | 3 | 2 | 5 | 4 | [API $0.15/minute](https://elevenlabs.io/pricing/api), commercial plan conditions apply. [Composition plans](https://elevenlabs.io/docs/eleven-api/guides/how-to/music/composition-plans) allow section timing. [Seed limitations](https://elevenlabs.io/docs/api-reference/music/compose/) make regeneration uncertain. Budget for selection and recutting. |

For commissioned work, request full, sparse, ending-only and isolated tracks from the same start point. Specify media, term, territories, revisions and reuse in cutdowns. [The UK Musicians' Union](https://musiciansunion.org.uk/working-performing/composing-and-songwriting/commissioned-work/media-commissions) reports historical advertising fees ranging from £1,000 to £20,000 per minute in its survey. That spread and the age of the data make a direct short-film quote more useful than prorating an average.

[Film music perception research](https://scholars.luc.edu/en/publications/the-effects-of-diegetic-and-nondiegetic-music-on-viewers-interpre/) found changes in inferred relationships, intentions and tension when the same music was mixed differently. Ask viewers who benefited and how they felt about the employer. If listeners prefer the track but misunderstand the ending, the score missed its job.

## What this leaves open

The strongest uncertainty is who can make the performance feel intentional. Vendor documentation establishes controls, formats and list prices. It cannot establish first-pass acceptance, the time saved by an agent, cost per approved second or the winning style. [The pilot](p0-pilot.md) specifies how to measure those before committing to a production stack.
