# Bloxd Studio Plus 5.0 — local filmmaking guide

This extends the existing animation studio; it is not a separate editor or cloud service. The original Bob, terrain, camera/keyframe tools, groups, materials, imports, Custom Mesh Editor and single-scene Export remain available.

**Review build:** these changes are on the working branch, not merged, published or deployed. See [FILMMAKING-REPORT.md](FILMMAKING-REPORT.md) for actual tests and remaining limitations.

## Make a first film

1. In **Animation Studio**, animate the starter scene or your own scene. Set its camera keys and duration. The film uses the animation camera, not the freely navigable Scene View camera.
2. Open **Scenes → New scene**. Each new scene is empty and independent. Make a second shot, then repeat for a third. **Duplicate** is useful for related shots without sharing editable scene state.
3. In **Scenes**, select cards for a non-destructive preview, rename/reorder them, or choose **Edit scene**. The active scene is marked. Capture a thumbnail from the preview or upload one. Duration and FPS are editable here.
4. Open **Video Editor**. Click a scene in the bin, drag it onto a video lane, or use **Add project scenes in order**. There is no scene-export/reimport step.
5. Drag clips to arrange the story; drag their edges to trim. Select a clip and enter exact start/duration/source-in values in the Inspector. Move it to another compatible track by vertical drag or the Track selector.
6. Import local music/dialogue/SFX and add them to audio tracks. Set per-clip volume and fades. Add an opening title, lower third, subtitle, credits or a rectangle/ellipse graphic.
7. Overlap shots and choose **Dissolve**, or choose incoming/outgoing transitions in the Inspector. Preview with **Space**. Use quarter-quality preview on a slower machine.
8. **Save project** downloads one editable `.bloxd.json` containing all scenes, scripts, film edits and embedded media. **Export film** renders the final composite into a downloadable video.

## Workspaces and saving

- **Animation Studio:** the existing 3D authoring workspace, including its original timeline and Export dialog.
- **Scenes:** independent scene cards, timing, thumbnails, previews and management.
- **Video Editor:** a media bin, program monitor, inspector, multitrack timeline and a separate full-film export dialog.
- **Code Editor:** the restricted scene-script editor for the active scene. Source text is saved separately for each scene. Merely validating a script never applies it.
- **Asset Library:** the existing local libraries; custom/imported scene assets are not a second copy of film media.
- **Project Settings:** production name, editing FPS, output aspect/dimensions and background. Active-scene settings are a separate button.

The v5 project envelope contains v4 scene payloads, the film timeline and a deduplicated asset table. Legacy v1–v4 scene files open as a one-scene production. The format distinguishes the studio's **scripting API 5.0** from the game's unrelated Code API. `STUDIO.projectData()` remains the active-scene debug helper; `STUDIO.fullProjectData()` is the complete portable production.

The unsaved indicator and discard warning apply to the production. A **15-second IndexedDB recovery snapshot** is attempted while idle and dirty; restore it from the existing Project menu. Recovery is local to this browser/origin, can fail under storage restrictions, and does not replace a downloaded backup. File downloads are explicit; exporting a video does not save the editable project.

Scene switching resets the active 3D undo stack, as loading a scene does. Film undo/redo is separate and stays available across source-scene switches. Undo stacks themselves are not serialized. Deleting a scene is explicitly confirmed and cannot be undone; a source used by film clips cannot be deleted until those clips are removed.

## Live source policy

A scene clip stores a **scene ID**, source-in time and duration, not a flattened video or a duplicated scene. Source edits are synchronized when leaving Studio, switching scenes or saving; the next film preview/export uses the revised source. All reuses of that scene update together, including character animation, camera and materials.

- Trimming/splitting a film clip does **not** trim or erase scene keys.
- Updating a source does not move film edits or silently rewrite their trims.
- If a source is shortened beneath a kept clip range, that clip holds the last source frame. The Inspector marks the overrun. Extend the source again or adjust the clip.
- Duplicate a **scene** if a reused shot must become an independent variant; duplicate a **clip** if it should keep referencing the same scene.
- Source thumbnails are previews, not the film footage. They are generated lazily on first preview and can be recaptured explicitly after edits.
- Source clips carry the scene's picture/animation. The legacy single-scene soundtrack does not automatically become a film audio track. Import the music/dialogue/SFX you want in the film.

## Timeline editing

The film uses seconds internally. Dragging, splitting, stepping and snapping use the production's editing FPS; source scene keys remain in seconds. Export FPS is independently configurable.

| Action | Control |
|---|---|
| Select clip | Click |
| Add/remove a clip from selection | Shift/Ctrl/Cmd-click |
| Select all clips / clear selection | Ctrl/Cmd+A / Escape, while timeline is focused |
| Move / change compatible track | Drag the clip horizontally / vertically |
| Trim source head/tail | Drag left/right clip edge |
| Exact timing | Inspector → Timeline start, Duration, Source in |
| Split selected clips | S or Split, at playhead |
| Duplicate selection | Ctrl/Cmd+D or Duplicate |
| Delete / ripple delete | Delete / Shift+Delete, or toolbar |
| Undo / redo film edit | Ctrl/Cmd+Z / Ctrl/Cmd+Shift+Z (also Ctrl/Cmd+Y) |
| Play/pause | Space |
| First/last frame, previous/next frame | Home/End, Left/Right |
| Zoom | Zoom slider, Ctrl/Cmd+wheel, Fit |
| Scroll | Timeline scrollbars / wheel |

The bin's add mode is **At end of track**, **At playhead (layer)** or **Insert at playhead**. Insert splits an intersected clip and opens a gap on the destination track only. Ripple deletion closes the deleted ranges on affected tracks only; it does not globally retime music or titles. There is no dedicated overwrite/rolling/slip editing tool.

Top visual tracks appear above lower tracks; on one lane, later-starting overlapping clips appear above earlier ones. Use track arrows to reorder, double-click its name to rename, and **＋ Track** to add video/audio/overlay lanes. Only empty tracks can be removed. **M** hides a visual track or mutes audio. **S** solos within the visual or audio group separately. There is no track locking or collapsed-group UI in this version.

## Sound, imported picture and overlays

**Audio:** common locally decodable WAV, MP3, Ogg, AAC/M4A and similar browser-supported files. The browser decides codec support; a damaged/unsupported file reports a decoder error and the import batch is not partially committed. Waveforms are preview peaks, not an audio-editing waveform tool. Source trims, volume 0–4, fade-in/fade-out, track mute/solo and mixing apply to both playback and export.

**Voice:** the Voice button records the microphone into local media. It needs a browser with MediaRecorder, permission and a secure origin (HTTPS/localhost). No speech service or API key is used. Import a recording when capture is unavailable. Microphone permission/hardware capture has not been manually verified in this environment.

**Video:** locally decodable MP4/WebM and other browser-compatible containers. Video clips in this new film editor are **picture only**; import their sound separately and align it on an audio lane. The old Export → Video clips assembly tool, with its existing audio behavior, remains intact. Image/video aspect is contained within its clip rectangle; letterbox regions reveal lower layers. There is no video time-remapping, frame interpolation or automatic audio extraction.

**Titles:** edit text (including line breaks), font, size, color, bold, left/center/right alignment and normalized X/Y. Full-frame title cards have a background color. Presets are editable starting points, not locked templates. Credits are static text in this version, not automatically scrolling. Fonts are system fonts, so appearance can differ across devices. There is no SRT/VTT import or bundled font manager.

**Graphics:** rectangle/ellipse fill, normalized position and width/height; PNG/image overlays can contain transparency. Film clip transforms/effects are static values, not keyframed motion graphics.

## Transitions and color

- Hard cuts.
- Cross dissolve/fade transparency. The **Dissolve** shortcut overlaps an incoming shot with its predecessor on that track. Without another visible shot below it, the fade reveals the production background.
- Fade from/to black or white.
- Left-to-right wipes, zoom in/out, slide left/right and flash.
- Opacity, brightness, contrast, saturation, exposure in stops, tint/strength and blur. Natural/reset, warm, monochrome and soft presets fill in these same parameters.

These are composited pixels in preview and export, not just timeline labels. Canvas-filter support is required for color/blur effects; an unsupported browser gets an explicit error rather than silently losing effects. There are no LUTs, masks, chroma key, audio EQ or effect keyframes.

## Project formats and composition guides (v5.2)

Project Settings stores a named Landscape (16:9), Portrait (9:16), Square (1:1), Ultrawide (21:9) or Custom format and its dimensions. Common options include 1280×720, 1920×1080, 3840×2160, 1080×1920, 2160×3840, 1080×1080 and 2560×1080. Export dimensions can follow project output or remain independently selected. Existing project files without aspect metadata infer it from their stored width/height.

Changing output aspect updates the scene projection ratio but does not move the camera, detect a subject or rewrite camera keys. Preserve and inspect your keyframes; manually adjust framing where needed (portrait can crop a landscape composition). Center, rule-of-thirds and safe-area guides are available on the Video Editor preview and are never drawn into final output. These guides are visual aids, not camera automation.

## Export

Open **Video Editor → Export film**. This is different from the original single-scene Export button.

- **Auto:** real MP4/H.264 when the requested video/audio combination is supported; otherwise WebM/VP9 or VP8 with Opus sound.
- Explicit MP4 reports an actionable error if H.264 or requested AAC sound is unavailable. It never changes an extension to disguise WebM or silently drops requested sound.
- Native WebCodecs renders each frame with exact timestamps, irrespective of how long rendering takes. A MediaRecorder compatibility path is available when native encoders are not; it runs in real time, can drop frames on weak hardware, and must remain in a visible tab. A hidden tab cancels that path.
- Landscape 720p/1080p, vertical, square, ultrawide, custom and demanding landscape/portrait 4K presets are provided. GPU limits, even dimensions, codec support, FPS, bitrate and estimated file memory are checked. Availability is not a promise of smooth or successful 4K rendering on every GPU.
- Output includes the complete visible stack plus unmuted/solo-selected audio. Camera projection uses the chosen output aspect, but camera placement is not automatically reframed; imported picture is fitted without stretching. Preview resolution does not reduce export resolution.
- Progress, cancellation and render errors are visible. Cancelling/failing preserves the previous successful video, not a partial file. Use the player and explicit Download link to keep the result.

**Verified here:** 720p stereo WebM, changing three-scene composite, measured cue sync, silent H.264 MP4, smaller vertical/square outputs and the forced MediaRecorder/WebM fallback. AAC encoding was unavailable. High-resolution stress, mobile/Safari/Firefox and long-film performance are not verified; see the report.

## Local performance and safety limits

| Resource | Current bound / behavior |
|---|---|
| Scenes | 1–100; only the active studio runs its authoring render loop |
| Film source rendering | Borrows the existing WebGL renderer; at most 2 hydrated sources |
| Preview | Quarter/half/full, capped to 960×540; slow hardware may skip preview frames |
| Source frame cache | 48 MiB LRU; invalidated on source revisions; not used for final full-size frame retention |
| Imported image/video elements | At most 6; 96 MiB estimated decoded-frame budget (browser codec internals can use more) |
| Decoded audio | 192 MiB cache/playback budget; export mixes 8-second, 48 kHz stereo chunks |
| Film | Up to 32 tracks, 2,000 clips, 100 media items and 7,200 seconds |
| Embedded film media | 64 MiB/file, 120 MiB total, before JSON/base64 overhead |
| Portable JSON | 180 MiB file limit; includes every scene and the asset table |
| Whole production | 10,000 objects / 3,000,000 terrain cells; existing per-scene limits still apply |
| Video output | 512 MiB bitrate-based estimate guard; final muxed file remains in memory |

These are safety ceilings, not performance targets. Save frequently, use modest terrain/light counts, shorter media, quarter-quality preview and 720p exports on low-power machines. Many overlapping high-resolution source/media layers can be expensive even with bounded caches. Imported-media browser allocations, full project JSON snapshots and final encoded output are not streaming-to-disk pipelines.

## Scripts and authentic assets

See [CODE-EDITOR.md](CODE-EDITOR.md) for the actual API, limits, examples, located diagnostics, update/replace behavior and deterministic **supported-data** scene-to-code generation. Scripts cannot switch projects/scenes, mutate the film timeline, fetch URLs or access arbitrary browser APIs. JSON is the exact editable-project format; generated code is not lossless serialization.

No new verified, permission-cleared mob rig was obtainable. The Mobs library remains an honest audit, not a working creature collection. See [MOBS.md](MOBS.md) and the source/binary inspection records. You can use your own authorized 64×64 Bob skin images; public availability of someone else's art is not blanket redistribution permission.
