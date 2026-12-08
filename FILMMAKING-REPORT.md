# Bloxd Studio Plus 5.0 — implementation and verification report

- **Date:** 7 December 2026
- **Branch:** `arena/e503864e-bloxdanimationstudio`
- **Base:** `70ba35d4e62e25eaf6bcb9b5489bebc5c9a3c353`
- **Status:** review build prepared for pull-request review. Nothing has been merged, published or deployed.

## Outcome

The existing studio now supports a working local **multiple-scenes → edited film → audiovisual export** workflow. A real three-scene production was authored, saved/reloaded, edited with trims/split/dissolve/music/SFX/title/imported video, exported, independently decoded and checked for picture changes and cue timing. The original studio is retained rather than replaced.

**Not all requested scope is complete:** no authentic, verified, redistribution-cleared new mob rig was obtained. New film video imports are picture-only, microphone capture has not been hardware-tested, and high-resolution/long-film/cross-browser performance is not established. These are limitations, not hidden placeholder features.

The rebuilt `START-HERE.html` is **8,560,296 bytes (8.16 MiB)** and runs locally without runtime network requests. Modular preview remains on port 8000. App/package/header/changelog version is **5.0.0**, scripting API **5.0**, project envelope **v5**, scene payload **v4**, film model **v1**. Changelog status is explicitly **in progress** on the review branch.

Read [FILMMAKING.md](FILMMAKING.md) for the user workflow, controls, source-update rules and resource limits. [CODE-EDITOR.md](CODE-EDITOR.md) is the current scripting reference. A compact, committed verification record is [tests/verified-filmmaking-report.json](tests/verified-filmmaking-report.json).

## Implemented

### Independent scenes and project persistence

- Create, rename, duplicate, confirmed delete, switch, reorder, active indicator, duration/FPS, animated preview and generated/uploaded thumbnails.
- Scene-local worlds, characters/appearance/skin/armor, imports/custom meshes, material overrides, lights/sky/custom block textures, animation/camera/distortion tracks, groups/attachments, scene settings and script source.
- Stable scene references in the film; source duplication is independent, while clip duplication reuses the source.
- A single versioned portable save with embedded-asset deduplication, v1–v4 migration, reference validation, size/depth/count guards, dirty/discard warnings and full-production IndexedDB recovery.
- Failed scene/project hydration restores the previously valid project data/script/dirty state. Failed script application restores existing objects and disposes newly prepared geometry/lights. Media imports stage an entire batch before committing and release staged decodes on failure.
- Undo stacks are not serialized. The 3D scene undo stack resets on scene loading/switching; film undo is separate. A failed project hydration restores scene data, not the old closure-based scene undo stack.

### Film editor

A dedicated workspace provides a source/media bin, large program monitor, inspector, visual/audio/overlay tracks, transport and export dialog. Scene clips sample the real studio animation and camera tracks using a borrowed renderer; no manual scene-video export/reimport is required.

Implemented operations include pointer move/edge trim, split, duplicate, delete, track moves/order, Shift/Ctrl multiselection, snapping, timeline zoom/scroll, frame stepping, track-local insert/ripple delete and bounded undo/redo. Tracks have independent visual/audio mute/solo behavior. Inspector sections remain open while editing; zoom no longer expands the entire workspace beyond the viewport.

Live source revisions invalidate preview frames and update every clip reuse without changing edit points. A source shortened beneath an existing kept range holds its final frame. Used sources cannot be deleted silently. The manager can preview another scene without changing the active authoring scene or playhead.

### Sound, overlays, transitions and effects

- Local audio decode/import, waveform peaks, source trims, per-clip volume/fades, audio-clock playback and stereo export mixing; local microphone-recording implementation with permission/feature checks.
- Locally decoded video/image layers with aspect fitting. **Video sound is not automatically extracted into the new film timeline.** The existing single-scene soundtrack and old assembly exporter remain available separately.
- Editable title/lower-third/subtitle/credits presets, multiline text, system font/size/color/bold/alignment/position, title cards and rectangle/ellipse graphics.
- Real hard cuts, overlapping dissolves, black/white fades and wipes.
- Non-destructive brightness, contrast, saturation, exposure, tint, opacity and blur, using the same compositor for preview/export. Unsupported Canvas filters produce an error rather than silently dropping effects.

### Export and resource ownership

- Native frame-based WebCodecs encoding/muxing, plus a feature-detected MediaRecorder path with awaited frame drawing, audio mixing and finalized/remuxed output.
- Actual MP4/H.264 when the requested codec combination is available; WebM/VP9 or VP8/Opus fallback. Explicit unsupported MP4 requests report useful errors, never a renamed WebM or silently omitted audio.
- Landscape/vertical/square/custom dimensions, 720p/1080p and demanding 1440p/4K presets, FPS, bitrate, audio toggle, progress/cancel/error UI and explicit retained-video download.
- Film rendering reuses the existing studio WebGL context, with at most two hydrated scene sources. Source-local materials, custom textures, tool lighting, particles, water time, imported mixers and lighting limits are handled separately from authoring state.
- 48 MiB source-frame cache; six imported image/video elements and 96 MiB estimated decoded-frame budget; 192 MiB decoded audio budget; sequential eight-second 48 kHz stereo export chunks. Dynamic/emitter light caps match the studio.
- Scene transitions dispose abandoned/live and undo-retained scene roots appropriately; source-runtime eviction disposes its owned resources. This is tested ownership/caching behavior, **not a formal bound on all browser/GPU allocations**.

### Scripting system and generated code

The restricted interpreter remains in place: no `eval`, unrestricted `Function`, arbitrary browser APIs or script network access. Existing source/step/time/recursion/command/terrain/key budgets remain enforced.

API 5.0 adds active-scene metadata/rename, props, appearance/armor/local skin references, equipment, selection groups, object light configuration, sky/global material settings, part move/scale and held transforms, loop, explicit spin paths, camera smoothing/enabling/quaternion roll/distortion, and expanded supported material/timing ranges. Film editing and scene/project switching are deliberately outside this API.

Important fixes exercised during this work:

- Mesh-builder clone copies parts; polygon faces are really triangulated.
- Attachment-cycle checks, authoritative local transforms after attachment, parent-removal detachment warnings and sparse pose rebasing/neutral channel resets.
- Local skin reset returns to the **actual classic Bob texture**; armor updates merge/clear individual slots and undo correctly.
- Generated per-part materials are retained as authored baselines. Object/global overrides and reset/undo survive save/reload; runtime Three material caches are not serialized as broken plain-JSON class instances.
- Emissive intensity updates work independently of color. Supported shininess uses a real physical material, not a dead standard-material property.
- Autosave no longer changes stale active-scene metadata between Validate and Apply, spuriously invalidating an otherwise unchanged review.
- Deterministic terrain generation merges matching runs across intervening material runs, avoiding unnecessary exhaustion of the 160-command budget.

Registered-method completion/hints, Ctrl+Space, token-preserving indentation formatting, Tab/Shift+Tab and existing editing/diagnostic tools are wired to the live editor. Reference/index generation extracts actual registrations. The offline JSON plan schema is generated from the actual command validator; examples and Prompt Builder use the same API reference. Every shipped example compiles.

**Scene-to-code is supported-data reconstruction, not exact project serialization.** Tests pass deterministic generation/application/round trips for supported scenes. Imported bytes, detached pivots, large/out-of-range terrain, unsupported geometry and other nonexpressible state are reported; JSON remains the precise production format. Creation parameters on reused generated IDs still follow documented update semantics; explicit setters perform updates.

## Verification performed

### Environment and methodology

- Node **22.22.3**, headless Chromium **158.0.8127.0**, software WebGL/SwiftShader.
- Playwright browser interaction against the existing modular app and the generated standalone file.
- Software-test DPR **0.5** for most later suites; this changes screen rendering density, **not requested export resolution**.
- Local QA `ffprobe` and `ffmpeg` inspected/decompressed the actual exported files. These binaries are not application dependencies.
- Tests ran in stages; targeted API/film/export/offline tests were rerun after later fixes. This is not a desktop/mobile hardware performance certification.

### New browser acceptance — 96 / 96 checks passed

| Suite | Checks | Coverage |
|---|---:|---|
| `tests/filmmaking-browser.mjs` | **36/36** | Three independent sources/scripts; CRUD/confirmation/thumbnails; imported OBJ; failed-load rollback; complete project/recovery persistence; film assembly; preview isolation; real audiovisual export/decode/sync; cancel/error handling. |
| `tests/film-rendering-browser.mjs` | **19/19** | Pixel-tested effects/transitions/layering; letterbox transparency; source texture/tool/water isolation; live source reuse; source/media cache and light limits; aspect exports; forced recorder fallback; real silent MP4 / unsupported AAC; mixed fades/volume/mute/solo; eight-second chunk boundary. |
| `tests/film-editing-browser.mjs` | **21/21** | Actual mouse edge trim, multi-clip drag, vertical track move, snap, native bin drop, split/duplicate/delete shortcuts, undo/redo, subtitles, insert/ripple isolation, horizontal overflow/zoom, stepping and full reload. |
| `tests/script-v5-browser.mjs` | **20/20** | Live new APIs, real materials/skin/armor/triangles/hierarchy/lights/settings, apply/undo/redo, material serialization/reset, failure cleanup, parent detach/undo, editor completion/indent, restricted diagnostics and autosave/review stability. |

Pure filmmaking/API tests additionally cover migration, deduplication, missing/circular references, immutable compilation, located errors, model math, history, schema/reference consistency and supported scene-to-code round trips.

### Actual exported three-scene film

Editable fixture: `tests/results/complete-film.bloxd.json`. It contains three independent scenes, three local media sources and eight clips over four seconds: a trimmed/split first shot, later shots with a half-second dissolve, local video inset, title, music and a short SFX cue at **2.000 s**.

| Measurement | Observed result |
|---|---|
| Output | `tests/results/three-scene-film.webm` |
| Picture | **1280×720**, VP9, **12 fps**, **48 decoded frames**, authored duration 4 s |
| Sound | Opus, **48 kHz stereo** |
| Container duration | **4.020 s**, including codec padding |
| File size | **555,780 bytes** |
| Full decode | Entire video/audio decoded successfully with ffmpeg |
| Different shots | Mean decoded RGB differences: first→middle ≈ **85.96/255**, middle→last ≈ **59.33/255** |
| Preview/export agreement | Mean difference from the common compositor sample ≈ **7.32/255** after lossy encoding/downscaling |
| Audio RMS | Initial silence **0**; music **0.1261**; music+cue **0.4726**; after cue **0.1258** |
| Independent SFX onset | **1.995 s**, within one 12-fps frame of the authored 2.000 s cue |

Thus the evidence is not merely a nonempty download or file header: it includes full decode, independently counted frames, changing scene content, compositor comparison and measured audio timing.

Additional files fully decoded: vertical **180×320** and square **256×256** stereo WebM; forced real-time **320×180** VP8/Opus; silent **320×180** H.264 MP4. The older animation-export regression separately decoded **640×360**, 24-fps, 48-frame WebM and silent H.264 MP4. This Chromium could not encode AAC: explicit MP4-with-sound returned the expected actionable error.

Native export cancellation, injected compositor failure and invalid dimensions all released busy/inert state and retained the last complete result. The real-time fallback is not claimed frame-perfect; its measured short container duration differed from the authored half-second by about 58 ms in the last run.

Audio-clock preview was checked in quarter-quality mode; the last sample differed from the audio clock by about **49 ms**. An earlier half-quality software-rendered run missed a 150 ms timing assertion; the test now explicitly uses the low-power control and a 300 ms preview tolerance. Slow previews can drop frames. **Export sync is independently measured above and does not use that preview tolerance.**

### Maintained regression suites

The complete maintained legacy group passed, including:

- `studio` **59/59**, `refinements` **60/60**, `keyframe-fix` **43/43**, `code-studio-browser` **24/24**.
- `video-motion` **36/36**, `catalog` **37/37**, `v41-features-browser` **90/90**, `studio-upgrade-browser` **46/46**, `features-v5-browser` **55/55**.
- Workspace workflow, prompt/diagnostic/tour coverage, 10,000-key timeline-density tests and the other named legacy runner entries.

The additional camera-object, timeline-panel, multi-object, changelog, final integration, browser smoke and deterministic scene-to-code browser suites passed. All pure suites ran, including old pose/easing/armor/FX/cinematic-build/terrain/prefab/render-distance/binary-schematic/codec/assembly/material/project regressions. `test:v5` is a retained historical command name for the prior v4.4 feature tests, not the new filmmaking suite.

Evidence indexes: `tests/results/all-tests-pure-extended.json`, `all-tests-legacy.json`, `all-tests-film.json`, individual reports/logs and the committed verification summary.

**Historical exclusion:** `tests/gemini.mjs` targets an external-AI dialog already removed before this branch. It is not a current passing test and was not used to justify resurrecting that obsolete integration. Browser/helper/fixture modules are not standalone suites.

### Standalone/offline, build and dependency checks

- `npm run build:interpreter`, `npm run build` and `npm run test:code` succeeded.
- Final standalone/offline suite **20/20**: file launch with networking disabled, legacy loading, animation edits, MP3 encoding, local script validation, restricted-iframe behavior, and a **two-scene/subtitle film exported entirely offline** (six frames, 160×90 WebM).
- The original standalone demo test rendered **192 frames at 24 fps**, with **zero remote requests and zero reported errors**.
- The offline-group wrapper hit a tool timeout while the demo child continued. Its completed log/saved report were inspected; the offline-v2 suite was subsequently rerun separately with exit code 0. The earlier partial wrapper log is not the final verification summary.
- A first offline run counted Chromium's restrictive-iframe `focus-without-user-activation` policy notice as an application error. That one specific browser-policy notice is now recorded separately; other console/application errors still fail. The final run recorded none. Restricted viewers can still block focus/downloads; the app retains its download guidance.
- Old regression assertions were updated for the **v5 envelope containing v4 scenes**, current version/changelog, and corrected attachment-local transforms. Functional assertions were retained.
- Missing QA tool discovery was repaired with explicit environment-path / optional npm-binary / system-binary lookup.
- Build dependency **and vendored runtime fflate** updated from 0.8.2 to **0.8.3**, with license/credits retained. This fixes the malformed ZIP64 parsing denial-of-service advisory. The latest `npm audit` reported **0 vulnerabilities**; that is a dependency audit result, not a whole-app security proof.

## Mob investigation — blocked, honestly

The audit was refreshed for **59 official types / 64 candidate model records**. Original binary positions and UVs, node transforms, skeleton/joint/weight channels, embedded texture references and clips are inspected reproducibly. The genuine three-dimensional `67.glb` has 456 position/UV vertices but no skin, JOINTS/WEIGHTS, anatomical hierarchy or animation clips; inventory caught-mob geometry is not a living-creature rig.

Public BloxdTools Mobs/Pig/Skin Poses/changelog pages were inspected. No usable rig binary, client/API rig payload or redistribution license was obtained. Direct site access was restricted; page-text access is not a full client/asset audit. No new model/skin from that site was redistributed and no substitute creature was invented. [MOBS.md](MOBS.md) gives URLs, revisions, binary measurements, license outcome and the integration prerequisites.

Consequently **new mob placement/rig/variant animation/save/export acceptance cannot be claimed or tested**. Existing Bob/appearance/armor/animation tests do pass. Local authorized 64×64 skin import/reset is implemented and tested; it is not a BloxdTools player-model downloader.

## Remaining partial/unsupported scope

1. **Authentic new mob rigs:** unavailable/unverified; no fake fallback.
2. **Imported film-video sound:** separate audio import required. Legacy scene soundtrack is not automatically promoted into film audio.
3. **Advanced editing:** track-local insert/ripple only; no dedicated overwrite/rolling/slip tool, linked A/V groups, track locking, SRT import or effect/motion keyframing. Credits are editable static text, not automatic scrolling.
4. **Voice capture:** permission/capture implementation exists, but real microphone hardware and permission UX have not been manually tested here.
5. **Codec coverage:** actual AAC output not tested because unavailable; Firefox/Safari/iOS/Android behavior is not certified. Recorder fallback can drop frames and needs a visible tab.
6. **Performance:** 1080p/1440p/4K and long-film/many-layer stress are unverified. Presets and capability guards are real, not a throughput promise. Browser decoding, project JSON snapshots and final muxed output still consume memory; final export is not streamed to disk.
7. **Generated code:** deterministic supported reconstruction, not universal lossless round-trip. Preserve JSON for complete projects, imports, detached pivots and unsupported/out-of-budget data.
8. **Recovery/history:** browser-local recovery is not a portable backup. 3D and film histories are separate; scene loading resets the 3D undo stack, and histories are not saved.

## Reproduce/review

```sh
npm ci
# Install a Playwright-compatible Chromium and QA ffmpeg/ffprobe locally.
# CHROMIUM_PATH, FFMPEG_PATH and FFPROBE_PATH can specify existing binaries.
npm start                 # separate terminal; binds 0.0.0.0:8000
npm run test:all           # sequential maintained pure/legacy/extended/film/offline groups
```

Or run groups individually to avoid an orchestration timeout:

```sh
STUDIO_TEST_DPR=0.5 node tools/test-all.mjs pure extended
STUDIO_TEST_DPR=0.5 node tools/test-all.mjs legacy
STUDIO_TEST_DPR=0.5 node tools/test-all.mjs film
npm run build
STUDIO_TEST_DPR=0.5 node tests/offline-v2.mjs
STUDIO_TEST_DPR=0.5 node tests/offline-and-demo.mjs
```

`npm run test:filmmaking` is the focused pure + live API/film acceptance command. `npm run test:mobs` repeats the offline binary audit, not a live download/license check. Test-generated videos, media, screenshots and logs remain under ignored `tests/results/`; no large QA datasets or new unlicensed artwork were added to Git. `START-HERE.html` remains the repository's tracked standalone build.

### Main code areas for review

| Area | Files |
|---|---|
| Project/scene model and migration | `lib/film-project.js`, `lib/project-format.js`, existing `app.js` save/load bridge |
| Film editing and UI | `lib/film-timeline.js`, `lib/film-workspace.js`, `style.css` |
| Rendering/compositing/audio | `lib/film-scene-renderer.js`, `lib/film-compositor.js`, `lib/film-audio.js`, existing `lib/video-export.js` |
| Resource/material correctness | `lib/dispose-scene.js`, `lib/scene-materials.js`, `lib/assets.js`, deterministic `lib/fx.js` |
| Restricted script APIs/tools | `lib/code-studio.js`, `lib/ai-commands.js`, `lib/script-config.js`, `lib/script-editor-tools.js` |
| Generator/reference/schema/examples | `lib/scene-to-code.js`, `tools/script/`, `CODE-EDITOR.md`, `lib/code-examples.js`, generated index/reference/schema |
| Mob provenance/availability | `tools/audit-mobs.py`, `assets/mob-audit.json`, public-site audit JSON, `MOBS.md` |

All work remains on the current review branch. Nothing has been merged or deployed.
