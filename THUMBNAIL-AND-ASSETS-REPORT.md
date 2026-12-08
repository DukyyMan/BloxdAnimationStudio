# Feature implementation report — 8 December 2026

## Repository / prior implementation
Verified `DukyyMan/BloxdAnimationStudio` (`gh repo view`). The current branch began at `22bacb5`, merge of filmmaking PR #9; inspected the merged PR body, report, files and existing test suite before editing. PR #9 is merged into main, but this work remains on the active review branch and has not been merged, published or deployed.

## BloxdTools investigation
Fetched the actual page at `https://bloxdtools.pages.dev/mobs/`; it currently renders text for 142 mob entries (variants included), with thumbnail images. The available retrieved content verifies a list/search UI descriptor and images, not successful interactive browser selection, downloadable models, license, geometry, UVs, skeleton/weights or animation. A browser automation session capable of operating that third-party site was not available here. Network limitations and the fetched site's content do not justify claiming a real mob download/import test. Existing `assets/mob-audit.json`/`MOBS.md` records the prior reproducible local-file audit: 64 candidates, zero verified animatable new mob rigs; `67.glb` is actual static geometry with UV/texture but no bones, weights or clips. No fake mob was introduced.

**Classification:** `67.glb` static model only; audited caught-mob models are inventory/prop geometry, not a verified living rig; BloxdTools catalog entries unavailable/unverified as importable files from this examination. No mob library importer, rigs, or fabricated animation claims were added. Site access terms and redistribution permission were not verified, so no website art was copied.

## Implemented
- The PNG frame action now opens the in-app Thumbnail Studio with the clean scene capture as its first image layer. This is an independent 2D canvas; it does not mutate the 3D scene.
- Canvas presets 1280×720, 1920×1080, 3840×2160, 1080² and 1080×1920; image imports; draggable image/text/shape layers; per-layer visibility/delete; text editing, size/color/stroke/shadow; image glow; position/scale/rotation/opacity inspector; undo/redo; local browser save/open; PNG export. Modest 2D Canvas rendering and no extra WebGL context.
- App package/changelog version advanced to 5.1.0 (review branch).
- Existing Bob appearance importer remains 64×64 local image texture support; default Bob is untouched. No unsupported Minecraft UV compatibility is asserted.

## Important gaps
This is a useful first editor milestone, not the requested professional full editor. No layer groups/reordering/locking/masks, paint/selection/crop tools, merge, named editable project format embedded in studio project, non-destructive adjustment/effect layers, background removal, blur/lighting/effect library, grading/curves, presets, camera render passes, multisampling still pipeline, project migrations, or 3D character cutout are included. Saved image projects are browser-local localStorage, separate from project files; imported image data can exceed storage quota. Effects currently cover text shadow and image glow only. Undo snapshots are intended for simple layers; full image-history/memory stress tests were not performed.

Minecraft 64×64 PNGs are not correctly mapped to Bob's custom UVs by merely applying the PNG; this branch deliberately does not claim classic/slim conversion, outer layer support, validation beyond existing 64×64 dimensions, or a cross-project named skin library. The reliable file-picker path exists in Bob customization already.

## Verification performed / not performed
- `npm run build` passed; regenerated tracked `START-HERE.html` (8.17 MB self-contained bundle).
- `node --check app.js`, `node --check lib/thumbnail-editor.js`, `node --check lib/changelog-data.js`, and `git diff --check` passed.
- `npm run test:code` passed (reference/schema checks and code studio unit/browser-independent suite).
- `node tests/filmmaking-unit.mjs` passed.
- `npm run test:mobs` passed: audited 59 types / 64 model candidates; zero promoted as usable animated mobs.
- `npm run test:catalog` attempted but could not launch because the Playwright Chromium executable is absent. The browser automation / actual editor interactions therefore remain unverified. The regression/browser suites for scene switching, video export, Bob, lights, materials and new editor were not all rerun.
- No actual thumbnail was exported and decoded/dimension-checked in a browser. No test of editor history, save/load, image quota behavior, 4K memory, or imported classic/slim skin layout has passed.

No acceptance test is represented as passed merely because controls exist.
