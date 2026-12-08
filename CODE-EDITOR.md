# Bloxd Studio Plus — Local Scripting API 5.0

**Studio 5.0.0 · project format 5 · scripting API 5.0.** Open **Code Editor** from the workspace bar or the `</>` dock button. This is the **studio's local scene API**, not Bloxd.io's in-game Code API. Game changelogs do not add methods to this interpreter.

## Safety, scope and saving

Scripts are interpreted locally by the existing Acorn-based bounded interpreter. They are not browser JavaScript: no DOM, network, imports, timers, `eval`, `Function`, prototype access, file access or arbitrary host objects. Use `async function main(api) { ... }`. Variables, functions, conditions, bounded loops, arrays, objects, and limited Math work. Math: sin, cos, tan, abs, round, floor, ceil, sqrt, min, max, pow, PI, E. Arrays: indexing, length, push, pop, slice, map, forEach. Strings: indexing and length, not arbitrary JS methods.

Limits: **64,000 characters, 125,000 interpreter steps, 1,450 ms interpreter budget, call depth 30, 160 emitted script commands**. The shared command validator additionally limits a plan to 80 new objects, 12,000 terrain writes, 50,000 final terrain cells, 6,000 generated keys, 1,000 scene objects. Large files are better preserved as projects, not scripts. Key batches are split into groups of 120 by the adapter. Sun keys are limited to 120.

**Only the active animation scene is mutable.** Scripts cannot create/delete/switch scenes, import files, change film clips, mix audio or export a movie. Read-only scene metadata helps a script verify its destination. Use the Scenes manager for scene operations and Video Editor for film editing. Switching scenes invalidates a validated script. Each scene's editor source is now saved in the project and autosave; old project files had no stored script.

**Validate → inspect → Run**. Validation works on plain cloned data; it does not alter the live scene. Run applies the reviewed snapshot in one undoable action and refuses if the scene has changed. A failed validation/apply does not leave partial changes. Errors have line/column information where a command or call is identifiable. The Error Inspector separates warnings, parse errors, validation errors and apply-time errors; click a diagnostic to jump to its line. Parse failures stop at the first syntax error. Independent command/main-statement errors can be collected up to a bounded diagnostic budget. Fix earlier errors first.

## Coordinates and identifiers

Vectors are `{x, y, z}`. Omitted axes default to 0 (1 for scale). **Y is up; script rotations, including body parts, are degrees**. Stored root transforms are radians; stored Bob poses are degrees — the generator now converts only root/held rotations. Time is seconds. Object coordinates ±50, root scale .05–10, root/joint rotations ±7200; part moves ±20, part scale .01–20. Terrain corners are integer ±50. Cameras use position ±80, target ±50 and FOV 1–150, at least half a block from target.

New object IDs are simple identifiers: letter followed by letters/digits/underscore/hyphen, maximum 48 characters. `camera`, `all`, prototype names and `object-N` are reserved. Object handles are returned by add methods or `scene.get`. Generated IDs survive save/load. Use `scene.get("hero:rightArm")` for a body-part handle. Parts: head, body, leftArm, rightArm, leftLeg, rightLeg, leftElbow, rightElbow, leftKnee, rightKnee. Do not substitute Bob's joints for a different animal anatomy.

## Project metadata and generation modes

- `project.getAPIVersion()` → `"5.0"`.
- `project.getActiveScene()` → read-only `{id, name, duration, fps}` metadata.
- `project.listScenes()` → read-only metadata array; no scene content or mutation handles.
- `project.setMode("animation" | "thumbnail")` is a script label, not a rendering-mode switch.
- `project.setGeneratedMode("update" | "replace")`; alias `project.setUpdateMode(...)`. Set before editing calls. Default **update** reuses generated IDs, keeps their creation transforms/options and skips occupied object/camera/sun key timestamps and overlapping preset ranges. Explicit setTransform/material/appearance/settings calls still edit those objects. **Replace** replaces generated tracks, camera keys and removes generated objects omitted from the script; manual keys on those tracks may be removed. Unrelated manually authored objects remain. Terrain/settings are scene data in both modes. Review warnings; Undo restores them.

## Scene objects, appearance and hierarchy

- `scene.rename(name)` renames the active scene.
- `scene.addCharacter({id, name?, position?, rotation?, scale?, skin?, appearance?, grounded?, visibility?, material?})` creates Bob. `skin` is the legacy tint alias: default, ember, frost, moss. Default Bob artwork and rig are unchanged.
- `scene.addAsset(blockIdOrItemName, {id, name?, position?, rotation?, scale?, grounded?, visibility?, material?})` creates an editable block/item. A block/item search result may be passed as the first argument. Models/textures returned by search are not accepted by this method; source-model inventory names that are actually in the item catalog still work as items.
- `scene.addProp("tree" | "rock" | "lamp", options)` uses the same object options. Trees additionally accept `autumn:boolean`; lamps accept `light` config. These are real existing studio props, not new animal models.
- `scene.addMesh(builder, options)` creates a single editable custom object with the supported parts below.
- `scene.get(idOrPartId)`, `scene.remove(handle)`.
- `scene.setTransform(handle, {position?, rotation?, scale?, visibility?, opacity?})` rebases existing root animation. Body-part handles support rotation, position and scale, not visibility/opacity.
- `scene.setRotationMode(handle, "shortest" | "spins")`. Shortest quaternion interpolation is default; spins preserves authored revolutions. The generator retains this flag.
- `scene.setMaterial(handle, {color?, roughness?, metalness?, opacity?, emissive?, emissiveIntensity?, specularIntensity?, texture?, flatShading?, transparent?, wireframe?})`. Colors are #RRGGBB; roughness/metalness/opacity 0–1, emission 0–20, specular 0–4. Texture is an existing catalog texture name or `asset:<imageId>` from this scene, not a remote URL. Unsupported or missing texture names are errors. Shininess uses actual physical materials, not an ignored property.
- `scene.setAppearance(handle, {tint?, armor?, skinAsset?})`. Requires Bob. Tint: default/ember/frost/moss. Armor slots: helmet/chestplate/leggings/boots, with leather/iron/gold/diamond/netherite or null to remove. `skinAsset` is a local imported **64×64 image** ID, or null for the default skin. File import itself remains a user operation. Appearance changes are static, not timed wardrobe swaps.
- `scene.equip(handle, itemName | "none")` changes Bob's held item; existing held keys remain ordinary animation data.
- `scene.setPose(handle, {parts?, offset?, held?})` sets a static pose and rebases existing channels. `parts` maps API part names to `{rotation?, position?, scale?}`; offset is body lift (−.75…4); held is a transform and requires an equipped item.
- `scene.attach(child, parentHandleOrId, {position?, rotation?, scale?})`, `scene.detach(child)`. Joint parents are supported. Attachment cycles and missing parents are rejected. Transforms are parent-local; detach does not bake world-space motion. This is not a constraint/IK system.
- `scene.group({id, name?}, [handles...])` creates/replaces a persistent selection group of at least two distinct objects. Members keep identities and tracks. Moving a member into another group removes it from the prior group. `scene.ungroup(groupId)` removes metadata, not its objects. Groups are not transform-parent nodes; use attach for parent relationships.
- `scene.setSky({enabled?, color?})` controls the existing custom sky-color override, including fog and water reflections.
- `scene.setGlobalMaterial({texture?, smoothness?, shininess?})`: global non-character material overrides. Smoothness 0–1 and shininess 0–4; null disables a numeric override, empty texture disables its override. The existing exclusions for Bob, particles and images remain.

Attachment offsets establish the child’s **local** transform. Later setTransform/manual edits remain authoritative; reapplying another script does not reset a child to an obsolete attachment offset. Generated per-part materials are their base art: object/global overrides and Reset/Undo retain those values, including through project save/reload.

## Mesh builder

`mesh.group(name)` returns a builder: `.box(options)`, `.sphere(options)`, `.cylinder(options)`, `.cone(options)`, `.plane(options)`, `.voxel(options)`, `.faces(options)`, `.edit(index, options)`, `.clone(name)`, `.combine(other)`.

**clone now copies the parts** (formerly it mistakenly returned an empty builder). Combine copies the other builder's parts. A mesh supports 1–64 parts. Box/voxel size is 3 axes; plane size 2. Sphere uses radius and optional width/height segment counts (4–64 / 3–64). Cone/cylinder use radius and height. A freeform faces part uses 3–512 vertex triples and 3–8 indices per polygon; polygons are fan-triangulated (use convex polygons or triangles, not self-intersections). No placeholder boxes are generated for faces.

Part fields: kind (chosen by builder method), name, size, radius, height, width, position, rotation, scale, vertices, faces, plus all material fields listed above. Part transforms may use numeric arrays or vector objects; rotations are degrees. Material/geometry bounds are validated. Imported arbitrary GLB/OBJ geometry is not represented by this builder. Mesh Workshop primitive specs/materials now survive Finish, save/load and generation rather than relying solely on lossy reverse extraction.

## Terrain and assets

- `terrain.generate({width?, depth?, center?, biome?, seed?, amplitude?, frequency?, island?, decorate?, surfaceBlock?})`. Biomes plains/desert/forest/snow/mountain/canyon/islands; center [x,z], dimensions 4–48. Update fills empty cells; replace regenerates only its bounded region. Neither wipes unrelated terrain.
- `terrain.setBlock({x,y,z,blockName})`, `terrain.removeBlock({x,y,z})`, `terrain.clear()`.
- `terrain.fill({from:{x,y,z}, to:{x,y,z}, blockName, hollow?})`: inclusive ordered corners, exact catalog block ID or `air` to carve. Hollow writes a shell without erasing its interior. SetBlock/fill deliberately overwrite cells in both generation modes. Clear deliberately erases all terrain. Terrain cells are not scene objects.
- `assets.search(query, {category?, limit?})` → `{id,name,category}` entries. Categories block/item/model/texture; default 20 results, maximum 100. Search is a local catalog lookup, not a network request. Only actually supported assets can be added; no invented mob or downloaded rig API.

## Timeline and camera

- `timeline.setDuration(seconds)` 2–7,200; `timeline.setFPS(integer)` 1–120; `timeline.setLoop(boolean)`; `timeline.setPlayhead(seconds)` clamps finite input to duration; `timeline.setInterpolation(ease)`.
- `timeline.key(handle, {time, position?, rotation?, scale?}, {ease?})`.
- `timeline.keyPose(handle, {time, parts?, offset?, held?, position?, rotation?, scale?}, {ease?})` keys root and body/held channels together. Part transforms use the same shape as setPose. Always key zero-valued joints when returning to neutral; the generator does this.
- `timeline.keyCamera({time, position?, target?, rotation?, quaternion?, fov?}, {ease?})`. A quaternion is [x,y,z,w] and preserves camera roll. Rotation is degrees; without it/orientation, target defines look direction. Omitted position/target/fov use the current camera view. Key times must fit the scene duration.
- `timeline.keySun({time, azimuth?, elevation?, intensity?, color?})`. A compatibility `{ease}` argument still warns: sun keys use their normal linear interpolation, not this option.
- `timeline.preset(character, name, {time?, duration?, from?, to?, grounded?})` bakes keys. Native motions Idle/Walk/Run/Jump/Wave/Mine/Sit. Defaults time 0, duration 2; duration ≥.1 and range inside scene duration. Legacy Fall/Punch/Kick/Dance/Swim/Death/Cheer/Clap remain explicitly warned approximations. Use the animation library for its dedicated baked clips instead.
- Easing: linear, smooth, in, out, inout, step, bezier, spline, **hold**. Default behavior follows the studio track sampler.
- `camera.set({position?, target?, rotation?, quaternion?, fov?})`, `camera.lookAt(vector)`, `camera.zoom(fov)`, `camera.orbit({target?, azimuth?, elevation?, radius?, fov?})`, `camera.frame(handle, {distance?, fov?})` create a camera key at zero. Update keeps an occupied zero key. Frame uses the snapshot for existing objects; newly created objects use a default target.
- `camera.setSmooth(boolean)`, `camera.setEnabled(boolean)` control camera sampling.
- `camera.setDistortion([{time, amount, ease?}...])` sets up to 120 lens-warp keys; amount 0–1. The studio's playback lens effect also renders in films.

## Lighting

- `lights.setEnvironment({preset?, exposure?, ambient?, sky?, fog?, fogColor?, shadows?, toolLighting?})`. Presets daylight/golden hour/night/studio/sunrise/sunset/moonlight/cinematic; exposure .2–3, ambient 0–3. Deprecated `horizon` and `grade` are **rejected**, not silently ignored.
- `lights.setSun({azimuth?, elevation?, intensity?, color?, softness?})`. Azimuth −180…180, elevation 5…90 (0…90 for keyed sun), intensity 0–6; softness boolean. Colors #RRGGBB.
- `lights.addPoint(options)`, `lights.addSpot(options)` use ordinary object options plus `light`.
- `lights.configure(handle, {enabled?, kind?, color?, intensity?, range?, flicker?, angle?, soft?, decay?, position?})` edits a lamp/point/spot/eligible emitter's real light. Intensity 0–200, range .5–60, flicker 0–1, cone angle 4–85, softness 0–1, decay 0–4, local position a 3-number array within ±20. Do not change a point into a spot via configuration: create the correct type. The existing studio light budget applies (40 dynamic / 12 particle lights); lighting is not unlimited.

## Complete example

```js
async function main(api) {
  const {project, scene, timeline, camera, lights} = api;
  project.setGeneratedMode("replace");
  scene.rename("The meeting");
  timeline.setDuration(8);
  timeline.setFPS(24);
  const hero = scene.addCharacter({id:"hero", position:{y:1}});
  scene.setAppearance(hero, {tint:"frost", armor:{helmet:"iron"}});
  scene.equip(hero, "none");
  timeline.keyPose(hero, {time:0, parts:{rightArm:{rotation:{x:0}}}});
  timeline.keyPose(hero, {time:3, parts:{rightArm:{rotation:{x:-90}}}}, {ease:"smooth"});
  const key = lights.addPoint({id:"keyLight", position:{x:2,y:4,z:3}});
  lights.configure(key, {color:"#ffcc99", intensity:12, range:10});
  scene.setSky({enabled:true,color:"#243545"});
  camera.orbit({target:{y:2},azimuth:35,elevation:20,radius:8});
  timeline.setPlayhead(0);
}
```

## Generate Code From Scene: defined coverage

The deterministic local generator uses only registered methods. It preserves supported Bob poses/appearance tints/armor/equipment, part move/scale, held transforms, root transforms, full-spin flags, primitive/face meshes and their supported materials, blocks/items/props, real lamps and point/spot lights, groups, attachments, sky/material overrides, loop/FPS/duration, camera quaternion/roll/smoothing/distortion, sun keys and supported lighting fields.

It now uses valid JS variable names even when object names contain spaces/hyphens, keeps zero joint resets, and reports out-of-bounds terrain instead of miscounting it. Applying generated code in the existing scene retains unrelated manual objects; use a new empty scene for a reconstruction comparison.

**Not full project round-trip:** imported arbitrary models, images/particle emitters, detached Bob pivots, embedded custom skins/textures/skybox bytes, live unbaked presets, custom render distance, media/audio and film editing are not generated. Local image references may be reattached once imported into the target scene; unavailable byte-backed properties are reported and omitted, never replaced with fake geometry. Keys outside a temporarily shortened duration are reported; extend the scene before generating to include them. Script size/command/geometry bounds still apply and validation is authoritative. Keep the versioned JSON project as the lossless format.

## Editor controls and maintenance

Syntax highlighting, line numbers, located diagnostics, indentation/Shift-Tab, indentation formatting, autocomplete (Ctrl+Space or after a namespace dot), registered-method hints, find/replace, clipboard, undo/redo, example library and expandable/resizable editor are local/offline. Formatting adjusts indentation only; it does not rewrite program semantics. Code folding is not implemented.

**One reference:** this document generates `lib/script-reference.js`; the real adapter registrations generate `lib/script-api-index.js` for completions. The Prompt Builder embeds this same reference and the same tested `lib/code-examples.js`. To add a method, update the adapter, shared validator/schema, this document and tests. Run `node tools/script/reference.mjs`, `node tools/script/schema.mjs`, `npm run build:interpreter`, `npm run build`, and `npm run test:code`. `gemini-command-schema.json` is a legacy filename for the offline command schema, not an external AI integration. No API key is used.

### API 5.0 changelog

Added active-scene metadata and per-scene source persistence; scene rename, groups, appearances/armor/local skin references, equipment, props, point/spot lights, sky/material overrides, root/part/held pose channels, full-spin flags, long duration, loop, Hold, camera quaternion/smoothing/enabled/distortion. Fixed clone, face triangulation, generator units/identifiers/neutral resets/material loss and hierarchy cycles. Rejected ignored horizon/grade fields. Added API-index-driven completion/formatting. Film editing deliberately remains outside the interpreter.
