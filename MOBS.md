# Authentic Bloxd mob investigation — 7 December 2026

**No new usable mob rig was added. Mob integration remains blocked.** No inventory icon, billboard, primitive stand-in or guessed skeleton has been promoted to an animated creature. Bob's original art and existing animations remain intact.

This report distinguishes **obtained files that can be inspected** from **public pages whose underlying rig download was not obtained**. It is not a claim that authentic rigs do not exist anywhere.

## Public BloxdTools investigation

The public page text was retrieved for:

| Page | What was actually observed |
|---|---|
| <https://bloxdtools.pages.dev/> | Mobs, Skin Poses, game Code changes, sounds/music and other public tools. Descriptions of 3D/export features alone do not establish a skeleton or license. |
| <https://bloxdtools.pages.dev/mobs/> | 142 displayed entries **including variants**, across four retrieved page chunks. This is not a count of 142 verified rigs. Public `/data/item-model-assets/…png` thumbnail URLs are images, not models. |
| <https://bloxdtools.pages.dev/mobs/pig/> | Pig: model-type label `fourLeggedMesh`, default variation, walking-cycle label 160 ms and gameplay settings. The fetched text supplied no rig binary, joint weights, anatomical hierarchy, clip payload or usable model-download URL. The label is not evidence of a specific skeleton. |
| <https://bloxdtools.pages.dev/skin-poses/> | Player lookup, Capture / Download 3D model controls and head/torso/arm/elbow/leg/knee XYZ pose controls. The retrieved page reported a skin-load error. No player identifier was submitted and no player/model binary was obtained. |
| <https://bloxdtools.pages.dev/changelog/> | 252 displayed game methods / 85 callbacks; latest displayed change Dec 4, 2026, revision `0f9920944257`. This is the **game API**, not the studio's local scene scripting API. No network/game methods were copied into the restricted studio interpreter. |

Direct HTTPS access from the coding sandbox to BloxdTools failed during TLS connection establishment. Page-text retrieval worked, but did not supply the full client source, public asset/API responses or downloadable rig. GitHub searches did not establish a verified source repository for the site; similarly named repositories were not substituted. The environment's outbound host restrictions also prevent a general live game/BloxdHub crawl. No private endpoint, player data or access-control bypass was used.

**License outcome:** no redistribution permission for a new site model/skin was verified. None was downloaded into the application or redistributed. A public preview or download button does not make art public domain. Source attribution and the existing packaged-art caveats remain in [CREDITS.md](CREDITS.md) and [ASSET-LIBRARY.md](ASSET-LIBRARY.md).

The machine-readable page/access/permission findings are in `assets/catalog-sources/bloxdtools-audit-2026-12-07.json`.

## Reproducible original-file audit

```sh
python3 tools/audit-mobs.py
node tools/gen-mob-audit-data.mjs
```

The offline audit covers **59 official mob types** from the retained official name/variation snapshot and **64 candidate model records**. It records local files, exact provenance URLs, SHA-256, original Git blob verification, node transforms, mesh/skin/animation counts, POSITION/UV accessor indices and original binary values/bounds, material/image references, joint/weight attributes, skeleton joints, animation targets and the coordinate convention.

This inspects the original GLBs, not just filenames or the app's flattened display bank. `tools/build-asset-library.py` produces static display geometry; that flattened bank cannot recover missing skeletons. For directly readable GLB buffer views the audit reads position/UV components and reports measured finite bounds. Unreadable/sparse/compressed accessors are marked, not guessed. glTF is right-handed/Y-up; correspondence to the game's physical creature scale and anatomical joint pivots remains unverified.

### `67.glb`: real geometry, not a verified animated creature

`assets/default-pack/models/67.glb` is genuinely three-dimensional:

- One mesh node, `cube`, with identity node transform and no anatomical children.
- **456 position vertices**, measured from the original float buffer.
- Measured bounds approximately `[-1.6875, 0, -0.28125]` to `[1.690118, 2.950390, 1.375]`.
- **456 UV coordinates**; measured UV bounds `[0, 0]` to `[0.7578125, 0.703125]`.
- One embedded PNG; POSITION, NORMAL and TEXCOORD_0 attributes.
- **No JOINTS/WEIGHTS attributes, skin, skeleton, anatomical hierarchy or animation clips.** Correct body segmentation and pivots have not been verified.

It remains available as its original **static source model**, not a claimed fully animatable mob.

Source: <https://github.com/Bloxdy/texture-packs/blob/e7c5a7e17f895c7df6bfe788667ccb7cbdee00c9/default/models/67.glb>

Git blob: `5112f81b91fb6be522b0b22292871ca27eaa59fc`

SHA-256: `03fb84cbfe917f328e0a4e8e3e93aa51cb856bbce7ef1e4796a961771fec2edb`

The `Caught Mob …` GLBs are inventory/prop representations, often extruded pixel-icon geometry rather than one flat quad. Nonzero thickness does not make them the living creature. The per-record audit makes that distinction; no usable creature rig was verified from those files.

## Other sources and revisions

| Source | Finding |
|---|---|
| Packaged default pack/manifests, pinned `e7c5a7e17f895c7df6bfe788667ccb7cbdee00c9` | Original models and atlas PNGs retained; no art replacement or speculative rerigging. |
| <https://github.com/Bloxdy/texture-packs>, HEAD rechecked `2e793bc63ebffe2333039516c9d9be55f504c20c` | Same public HEAD as the previous check; repository availability alone does not establish a creature rig. |
| <https://github.com/Bloxdy/code-api>, HEAD rechecked `fe6e92a78c19ca3ffaecd9b72d37dcfc7aec92ad` | Official settings/variations and mesh API documentation are not downloadable bones/weights. Snapshot: `assets/catalog-sources/mob-settings-audit.md`. |
| Packaged live-model/item/image directories and recorded public mappings | Static art/inventory references. `lifeformMeshToBodyPart` is empty in the recorded game mapping. Current live rig download/API structure was not obtained. |

## Integration and testing boundary

The Mobs library displays the audited names/variants and unavailable explanations. It does **not** expose usable mob placement/animation entries. There is no new creature skeleton, rig selector, mob animation round-trip or Bob-plus-new-mob film export to claim or test. Existing Bob, appearance, equipment, light, group, material and animation regressions pass independently.

Finishing mob integration requires:

1. Authentic living-creature geometry and matching UV/textures with verified provenance and redistribution rights.
2. Actual bones/joints/weights or a verifiably correct rigid-part anatomy/pivot map, plus scale/axis validation.
3. Rig-appropriate timeline/pose mapping and any real supplied clips, without forcing every anatomy into Bob's ten joints.
4. Per-variant materials, local asset registration, save/load, deterministic playback/film export and round-trip tests.

Authorized local **64×64 Bob skins** are supported and embedded in projects. The API also accepts an existing local skin image ID and can reset to the real default Bob texture. This is legitimate local skin support, not a fabricated BloxdTools player/rig import service.
