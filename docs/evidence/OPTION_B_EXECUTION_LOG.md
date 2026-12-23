# ORBIÉ Option B execution log

22 December 2026 · main · base `094af691df8c3285aacf575b34f8c0d7ab1f4435` (`094af69`, tag `cr-asset-03`) · Node v22.16.0 · npm 10.9.2

The initial branch, revision, tag and clean short status matched the authorized baseline. The Owner cleared the Figure-8 checksum gate and approved excluding direct 6 mm connections on Star, Round and Heart after the geometry probes. Automated verification passed. G-09 OPEN. MVP-D05 deferred.

## Source verification before product edits

The source was `~/Projects/orbie-assets-staging/`. All seven retained staging candidates matched their approved byte counts and hashes following correction. The build prompt gave the 63-digit Figure-8 value `28603d562e85e1582a61f7c9a41a7591935ab8d3c36947122d975df98db89fb`. The missing zero follows `f7c`. Python hashlib and sha256sum agreed with the prior audit. The Owner explicitly confirmed the 64-digit value in the inventory below before edits. The eight existing runtime GLBs were compared against Git blobs before editing and again at verification.

Both revised files match Owner hashes. Raw POSITION unions and precise GLTFLoader scene bounds agree in the following table, expressed in mm rounded to 0.01. All nodes have identity TRS, unit scale and no matrix override. Both files have one embedded 512 × 512 PNG, one texture referencing image 0 and a body baseColorTexture at index 0. Neither uses COLOR_0 or external images. Each has a separate eye pin. The complete mesh lists contain no coin, clasp or extra key ring.

| Export | Raw min → max | Loader min → max | Embedded color evidence |
|---|---|---|---|
| K Mystic Veil, 369220 B | (−20,−20,−5) → (20,24.55,5) | (−20,−20,−5) → (20,24.55,5) | Tex_K_Mid_Marble in bufferView 10, 308 UVs, 4262 decoded RGB colors |
| F Dark Galaxy, 159864 B | (−16,−20,−5) → (16,24.55,5) | (−16,−20,−5) → (16,24.55,5) | Tex_F_Gradient_MintBlack in bufferView 4, 644 UVs, 533 decoded RGB colors |

The raw GLB audit decoded and inspected both image atlases with Pillow. The K atlas has mottled marble detail and the F atlas has dark-to-teal gradients. The Node loader used a PNG header shim for createImageBitmap to inspect the scene hierarchy, maps and UV bindings. Rendered appearance remains for browser review.

- Asset_K_02_Root contains K_Back_Black → Mat_K_Back_Black, K_Front_Resin → Mat_K_Front_Clear, K_Mid_Marble → Mat_K_Mid_Marble (TEXCOORD_0), K_Top_EyePin → Mat_Polished_Silver_Pin.
- Asset_F_01_Root contains F_Body_Solid → Mat_F_Gradient_MintBlack (TEXCOORD_0), F_Top_EyePin → Mat_Polished_Silver_Pin.

## Detached inventory

19 measured files including two JSONs, 3,809,876 bytes overall. The 17 distinct GLBs total 3,750,948 bytes. The 18 manifest references include a shared metal link and two K variants. The detached inventory itself is 6113 bytes, mode 0444, SHA-256 `efba9c340a09aba2a14b477b0de042bf571d45c0130f801588dd1669ca93732b`. The embedded starter pin is `0c20fec4a05e80364d71be0859e8000c1d1b25c9f566bd8f5f2b07e9b60d5b42`.

| File | Bytes | SHA-256 | Byte comparison |
|---|---:|---|---|
| `Base_01.glb` | 616344 | `88422e11a447f3afb0a8da7e0e2cbb1ac65d5a5bfd20ef2c8195234014774a5f` | 094af69 |
| `Base_02.glb` | 521108 | `0132cbba10092da57ed77a9575674a627cdeb974826c277a0afa65c220720bb9` | 094af69 |
| `Base_03.glb` | 837372 | `7f5e4322ab0237bc8ae84ec1ca1ae4e0f98d0389627456d6a36d625334b5d3c3` | 094af69 |
| `Charm_01.glb` | 79712 | `56847f3cb60731a6d7d72d7e699c0f3561a9a7455148fd02ad21439b1d89e0ec` | 094af69 |
| `Charm_02.glb` | 324940 | `2c3c100cbb4db546fcbfeb11f9795897a88d8771c974bab6efe59a25487b9440` | 094af69 |
| `Charm_03.glb` | 183876 | `ad8d56ed0d3c0cc3fe176e4ead8ac983be07e64647a04d5df3e7700d4aa583b0` | 094af69 |
| `Chain_01_Link.glb` | 18512 | `c1619093371ffb4d85f801ff8e154894dd6bd374e84dae8b40430dbcf46f9b0b` | 094af69 |
| `Chain_02_Link.glb` | 31184 | `6ca424c075195e12e750322cbf1adada512d6730079c485fd1bca19bd1ee8acf` | 094af69 |
| `Base_04_LobsterClasp.glb` | 102988 | `fc0cd8404c7e204af5d861334f8e04a6995f92cca148f9fb9638aa130b7f73db` | Option B staging |
| `Charm_04_Lichera_F_DarkGalaxy.glb` | 159864 | `08d7ef061ae07b1ae1861bfb7ed6fcafca8216ac860550e05ea3095df05e04c0` | Option B staging |
| `Charm_04_Lichera_K_MysticVeil.glb` | 369220 | `c59f1e14edb9ff8d0ab5980762dcd3b012633b1c3ce6cc17470738974ae1f752` | Option B staging |
| `Charm_04_Lichera_K_VioletAllure.glb` | 113672 | `fc01dfa6ab4650793703677288fc2c581af0f9285f2de77810657a1333e11918` | Option B staging |
| `Charm_04_Lichera_O_DreamyCloud.glb` | 181128 | `efa19db0ce4e7e82baa9af180706b367d7c3332e52ecc49e6116236734f5643d` | Option B staging |
| `Connector_01_10mm.glb` | 32944 | `cfc4c1f008ca67518e94b67c9548661fad98602442f9d19268110b67e3bac1db` | Option B staging |
| `Connector_01_6mm.glb` | 32948 | `2749ab81670557d69b09fc00adaf47fd617c8d23f6d861e456fc2c4ca1917742` | Option B staging |
| `Connector_02_Figure8.glb` | 59796 | `28603d562e85e1582a61f7c09a41a7591935ab8d3c36947122d975df98db89fb` | Option B staging |
| `Connector_03_SplitRing.glb` | 85340 | `abf9a617cd2bebb8fbb2ee2c5ae1307cdc6fdcd45b61d0ed0dcc3491a0855a74` | Option B staging |

## Catalog and behavior

- real-assets-v1 1.3.0 and bag-charm-real-asset-starter 2.3.0 have 17 selectable products, 55 product-color pairs, 17 unique tokens and 67 anchors (20 structural, 41 slots, 6 bails). Heart hitam 2500 + silver 10 mm 100 + silver 70 mm chain 350 + silver 6 mm 80 yields simulated Rp 3.030.
- Exact v3 7/3/5 and 32-instance/depth-12 limits apply. Parser and restore tests cover WP3-IDENTITY-MISMATCH for 2.0.0/1.0.0, 2.1.0/1.1.0, 2.2.0/1.2.0 and mixed versions, with reference preservation on restore failure. Both WP4-TR-03 synthetic oracles passed.
- The split ring has connector and base eligibility, one attached inner input and independent lower-eye, left-eye and right-eye outputs. A root swap with occupied side ports rejects atomically. Auto chooses 10 mm on roots and Figure-8, 6 mm on chains, attached hubs and jump rings. Explicit 10 mm and 6 mm choices share the same validation. Star, Round and Heart reject the direct small-ring joint in availability, commands, graph validation and restore. D08 reports the fixture mismatch separately from NOT_SUPPORTED_BY_THIS_DEMONSTRATOR.
- The preview resolves letter/design by (productId, colorId) during add and recolor. Indonesian and English order-note text is UI-only. Authored resin materials and maps remain shared. Only a separated eye pin follows its immediate jump-ring parent, with baked finish otherwise. Lease tests cover finish changes, restore, shared-map disposal, sRGB and flipY, and white putih paint with metalness 0, roughness 0.55 and clearcoat 0. The sceneView silhouette used by SceneAdapter skips K_Glitter_Purple, K_Mid_Marble and O_Clouds_Tissue. Highlight geometry is borrowed and non-pickable, ignored by framing and hidden during capture with try/finally restoration.
- CR-ASSET-03 tests cover single-step bridge undo, 50 operations, no-op/failure redo retention, select shortcut protection and selection reconciliation. OrbitControls switches Orbit/Pan in place with screenSpacePanning, zoomToCursor, reset and demand rendering. View changes stay outside v3.

## Digital joint calibration and geometry

Uniform 10× loader root at 0.01 scene units/mm. Values below describe digital presentation coordinates only. The resolver retains rest poses. The connector edge uses displayed parent × output frame × local Y +90° × inverse input frame once. Local +Z is the aperture normal. The attachment offset stays identity. Rim-to-rim placement for round rings gives child wire seat RinnerParent − rwireChild − 0.02 mm.

| Joint | Measured or calibrated presentation values in mm |
|---|---|
| 10 and 6 mm | Inner radii 4.1 and 2.2, wire radii 0.45 and 0.40. Vertical center spacings 8.18, 6.28 and 4.38 for large, mixed and small pairs. |
| Star, Round, Heart | At local X=Z=0 the inner mesh edges are near Y −8.322, −8.249 and −15.900. Effective Y seats −8.2, −8.1 and −15.8, yaw +45°, +45° and +65°. |
| Lobster | Authored depth 3.10. Eye near (0.4,−14.4,0), measured inner edge near −16.02 at X=0. Effective seat (0.4,−15.7,0), yaw +90°. |
| Figure-8 | Ring8_Top and Ring8_Bottom axial inner extremes +7.794 and −7.794. Top aperture probe centered at Y +5.2. |
| Flat split ring | Upper input (0,13,0), lower (0,−13,0), left (−13,0,0), right (13,0,0). Local Z port rolls 0°, 0°, −90°, +90°. Flat shoulder allowance 0.23 plus 0.02 clearance. |
| Chain | 14/19 metal and 4 plastic links with original pitch and 34°/90° link alternation. Manifest end positions in scene units ± approximately 0.2467, 0.3467 and 0.1131. End seat correction +0.45 mm metal and +0.60 mm plastic along parent Y. Metal bottom-ring yaw adds 45° to the original joint. |
| Side slots | Manifest bearings follow each link and left/right side. Bridge roll and yaw each 90°, inward seat 0.45 metal or 0.90 plastic. Direct resin roll 80° on first metal link, 90° elsewhere, yaw 90°, displacement 0.40. F on upper left plastic bridge has 20° additional roll for crossbar clearance. |
| Resin bails | K variants centered at (−14.5,22.2,0), O/F at (0,22.2,0). Axial opening 20.85–23.55. Connector-to-bail seat shift 1.0 resin and 0.8 legacy. |

Early probes found crossings at the flat shoulder, small legacy base joints and some side placements. The approved legacy exclusion and calibrated poses above were applied before the final runs. The audit uses actual transformed triangles and an interior disk to detect wire traversal, including the target chain link. Parallel controls cross and a disconnected control misses the aperture. The final matrix found zero inter-component triangle intersections and no missed aperture checks among accepted cases.

- Four ordered pairs and eight triples include nonadjacent meshes, rotated-parent yaw, reversed attachment order and identical v3 serialization.
- Four Lobster → 10 mm → Figure-8 → split ring → 6 mm → resin stacks and three simultaneously occupied hub outputs in both roles.
- 60 base/chain/end-ring candidates yield 42 accepted assemblies and 18 expected rejections (3 legacy bases × 3 chains × 2 bottom sizes). Separate checks cover link-to-link separation.
- 41 slots × 7 charm visuals × direct/10 mm/6 mm = 861 single-side placements on the starter with each chain. This matrix covers the listed assemblies, without an exhaustive search of arbitrary multi-branch layouts.

## PENDING OWNER LIVE BROWSER CHECK

Open [WP-4 preview](http://localhost:4173/?wp4-preview=1) and [BootstrapView](http://localhost:4173/).

- [ ] Verify READY, versions, file counts and Rp 3.030 starter.
- [ ] Inspect revised Mystic Veil marble, Dark Galaxy gradient, Violet Allure and Dreamy Cloud transparency and clean silhouettes. Check K switch and ID/EN note.
- [ ] Assemble the full Lobster → 10 mm → Figure-8 → split ring → 6 mm → resin stack. Inspect consecutive jump rings from several angles.
- [ ] Compare root and attached split-ring ports, the three excluded small-ring connections, both bridge sizes and Auto.
- [ ] Inspect matte solid putih, eye-pin recolor and Undo/Redo.
- [ ] Check Orbit/Pan, cursor zoom and reset against identical v3 JSON. Inspect Capture PNG and Renderer info.

CR-PHYS-01 (Rapier3D), Technique A full A–Z, coin A, custom name text and WP-5–WP-8 remain deferred or excluded. Zero new npm packages. No git commit or git push. The Vite preview chunk exceeds the 500 kB advisory threshold.

## Verification and bounded file list

The following final runs include exact output and exit codes. The short status transcript lists all additions, modifications and the removed Connector_01.glb, including this evidence log.

| Command | Exit | Observation |
|---|---:|---|
| `npm test -- src/scene/geometryAudit.test.ts` | 0 | 1/1 matrix test |
| `npm test` | 0 | 327/327 across 19 files |
| `npm run test:bootstrap` | 0 | 2/2 test files |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | 8/8 subtests |
| `npm run lint` | 0 | Clean |
| `npm run typecheck` | 0 | Clean |
| `npm run build` | 0 | 57 modules, preview size warning |
| `git diff --check` | 0 | Clean |
| `git status --short` | 0 | 33 modified, 1 deletion, 10 untracked |
| `git diff --exit-code 094af69 -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source` | 0 | Protected paths identical |
| `git diff --exit-code 094af69 -- public/assets/glb/Base_0[123].glb public/assets/glb/Charm_0[123].glb public/assets/glb/Chain_0[12]_Link.glb` | 0 | 8 retained GLBs identical |
| `python3 - <<'PY'` | 0 | 19 files verified, 17 GLBs byte-compared, inventory 0444 |

```text
$ npm test -- src/scene/geometryAudit.test.ts

> 3d-diy-charm-configurator@0.1.0 test
> vitest run src/scene/geometryAudit.test.ts


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator


 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  14:56:17
   Duration  9.67s (tests 95%, transform 3%, import 2%)
[exit 0]
```

```text
$ npm test

> 3d-diy-charm-configurator@0.1.0 test
> vitest run


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator


 Test Files  19 passed (19)
      Tests  327 passed (327)
   Start at  14:56:31
   Duration  9.67s (tests 65%, transform 17%, import 16%, worker 2%)
[exit 0]
```

```text
$ npm run test:bootstrap

> 3d-diy-charm-configurator@0.1.0 test:bootstrap
> node --test tests/bootstrap/*.test.mjs

TAP version 13
# Subtest: tests/bootstrap/scaffold.test.mjs
ok 1 - tests/bootstrap/scaffold.test.mjs
  ---
  duration_ms: 145.435004
  type: 'test'
  ...
# Subtest: tests/bootstrap/wp1-integrity.test.mjs
ok 2 - tests/bootstrap/wp1-integrity.test.mjs
  ---
  duration_ms: 187.078304
  type: 'test'
  ...
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 229.384699
[exit 0]
```

```text
$ node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs
TAP version 13
# Subtest: WP-0 repository contains the required scaffold boundaries
ok 1 - WP-0 repository contains the required scaffold boundaries
  ---
  duration_ms: 4.120371
  type: 'test'
  ...
# Subtest: direct dependencies are exact-pinned
ok 2 - direct dependencies are exact-pinned
  ---
  duration_ms: 1.23893
  type: 'test'
  ...
# Subtest: staged FO-01 source artifact matches the controlled release hash
ok 3 - staged FO-01 source artifact matches the controlled release hash
  ---
  duration_ms: 2.20535
  type: 'test'
  ...
# Subtest: WP1-01 detached inventory file is pinned (size + SHA-256)
ok 4 - WP1-01 detached inventory file is pinned (size + SHA-256)
  ---
  duration_ms: 0.541544
  type: 'test'
  ...
# Subtest: WP1-01 all 19 staged files match detached sizes and SHA-256
ok 5 - WP1-01 all 19 staged files match detached sizes and SHA-256
  ---
  duration_ms: 17.694639
  type: 'test'
  ...
# Subtest: WP1-08 FO-01 ZIP preserved untouched as historical provenance
ok 6 - WP1-08 FO-01 ZIP preserved untouched as historical provenance
  ---
  duration_ms: 0.891358
  type: 'test'
  ...
# Subtest: WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
ok 7 - WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
  ---
  duration_ms: 2.554452
  type: 'test'
  ...
# Subtest: WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
ok 8 - WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
  ---
  duration_ms: 4.676226
  type: 'test'
  ...
1..8
# tests 8
# suites 0
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 107.120447
[exit 0]
```

```text
$ npm run lint

> 3d-diy-charm-configurator@0.1.0 lint
> eslint . --max-warnings=0
[exit 0]
```

```text
$ npm run typecheck

> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit
[exit 0]
```

```text
$ npm run build

> 3d-diy-charm-configurator@0.1.0 build
> npm run typecheck && vite build


> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit

vite v8.4.2 building client environment for production...
transforming...
✓ 57 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                        0.61 kB │ gzip:   0.36 kB
dist/assets/detached-checksums-wp1-B1CY33d9.json       6.11 kB │ gzip:   1.60 kB
dist/assets/real-assets-v1_manifest-6f4oZEGI.json     57.48 kB │ gzip:   4.98 kB
dist/assets/index-DYT200LY.css                         2.09 kB │ gzip:   0.92 kB
dist/assets/index-BdmhVuGv.js                        259.47 kB │ gzip:  79.92 kB
dist/assets/Wp4Preview-C86CGVvv.js                 1,019.46 kB │ gzip: 272.21 kB

[plugin builtin:vite-reporter]
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 655ms
[exit 0]
```

```text
$ git diff --check

[exit 0]
```

```text
$ git status --short
 D public/assets/glb/Connector_01.glb
 M src/app/App.test.tsx
 M src/app/Wp4Preview.tsx
 M src/data/fixtures/real-assets-v1/detached-checksums-wp1.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json
 M src/data/integrity/detachedChecksums.ts
 M src/data/loaders/controlledDataLoader.test.ts
 M src/data/loaders/controlledDataLoader.ts
 M src/domain/catalogProjection.test.ts
 M src/domain/catalogProjection.ts
 M src/domain/controlledData.ts
 M src/domain/d08Compatibility.test.ts
 M src/domain/d08Compatibility.ts
 M src/domain/occupancy.ts
 M src/domain/savedDesignParser.test.ts
 M src/domain/savedDesignRestore.test.ts
 M src/domain/savedDesignSerializer.test.ts
 M src/domain/semanticCommands.test.ts
 M src/domain/semanticCommands.ts
 M src/domain/semanticGraph.test.ts
 M src/domain/semanticGraph.ts
 M src/domain/simulatedPricing.test.ts
 M src/domain/validateControlledData.test.ts
 M src/domain/validateControlledData.ts
 M src/scene/SceneAdapter.test.tsx
 M src/scene/assetProvider.test.ts
 M src/scene/assetProvider.ts
 M src/scene/geometryAudit.test.ts
 M src/scene/presentationPoses.test.ts
 M src/scene/presentationPoses.ts
 M src/scene/resolveTransforms.test.ts
 M src/scene/sceneView.ts
 M tests/bootstrap/wp1-integrity.test.mjs
?? docs/evidence/OPTION_B_EXECUTION_LOG.md
?? public/assets/glb/Base_04_LobsterClasp.glb
?? public/assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb
?? public/assets/glb/Charm_04_Lichera_K_MysticVeil.glb
?? public/assets/glb/Charm_04_Lichera_K_VioletAllure.glb
?? public/assets/glb/Charm_04_Lichera_O_DreamyCloud.glb
?? public/assets/glb/Connector_01_10mm.glb
?? public/assets/glb/Connector_01_6mm.glb
?? public/assets/glb/Connector_02_Figure8.glb
?? public/assets/glb/Connector_03_SplitRing.glb
[exit 0]
```

```text
$ git diff --exit-code 094af69 -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source

[exit 0]
```

```text
$ git diff --exit-code 094af69 -- public/assets/glb/Base_0[123].glb public/assets/glb/Charm_0[123].glb public/assets/glb/Chain_0[12]_Link.glb

[exit 0]
```

```text
$ python3 - <<'PY'
from pathlib import Path
from subprocess import check_output
from hashlib import sha256
import json
p = Path('src/data/fixtures/real-assets-v1/detached-checksums-wp1.json')
assert p.stat().st_mode & 0o777 == 0o444
for entry in json.loads(p.read_bytes())['files']:
    f = Path(entry['repoTargetPath'])
    data = f.read_bytes()
    assert len(data) == entry['bytes'] and sha256(data).hexdigest() == entry['sha256']
    if entry['role'] != 'glb':
        continue
    if entry['revision'] == 'Option B':
        source = (Path.home() / 'Projects/orbie-assets-staging' / f.name).read_bytes()
    else:
        source = check_output(['git','show','094af69:'+str(f)])
    assert source == data
    print(f.name,len(data),sha256(data).hexdigest(), 'identical')
PY
Base_01.glb 616344 88422e11a447f3afb0a8da7e0e2cbb1ac65d5a5bfd20ef2c8195234014774a5f identical
Base_02.glb 521108 0132cbba10092da57ed77a9575674a627cdeb974826c277a0afa65c220720bb9 identical
Base_03.glb 837372 7f5e4322ab0237bc8ae84ec1ca1ae4e0f98d0389627456d6a36d625334b5d3c3 identical
Charm_01.glb 79712 56847f3cb60731a6d7d72d7e699c0f3561a9a7455148fd02ad21439b1d89e0ec identical
Charm_02.glb 324940 2c3c100cbb4db546fcbfeb11f9795897a88d8771c974bab6efe59a25487b9440 identical
Charm_03.glb 183876 ad8d56ed0d3c0cc3fe176e4ead8ac983be07e64647a04d5df3e7700d4aa583b0 identical
Chain_01_Link.glb 18512 c1619093371ffb4d85f801ff8e154894dd6bd374e84dae8b40430dbcf46f9b0b identical
Chain_02_Link.glb 31184 6ca424c075195e12e750322cbf1adada512d6730079c485fd1bca19bd1ee8acf identical
Base_04_LobsterClasp.glb 102988 fc0cd8404c7e204af5d861334f8e04a6995f92cca148f9fb9638aa130b7f73db identical
Charm_04_Lichera_F_DarkGalaxy.glb 159864 08d7ef061ae07b1ae1861bfb7ed6fcafca8216ac860550e05ea3095df05e04c0 identical
Charm_04_Lichera_K_MysticVeil.glb 369220 c59f1e14edb9ff8d0ab5980762dcd3b012633b1c3ce6cc17470738974ae1f752 identical
Charm_04_Lichera_K_VioletAllure.glb 113672 fc01dfa6ab4650793703677288fc2c581af0f9285f2de77810657a1333e11918 identical
Charm_04_Lichera_O_DreamyCloud.glb 181128 efa19db0ce4e7e82baa9af180706b367d7c3332e52ecc49e6116236734f5643d identical
Connector_01_10mm.glb 32944 cfc4c1f008ca67518e94b67c9548661fad98602442f9d19268110b67e3bac1db identical
Connector_01_6mm.glb 32948 2749ab81670557d69b09fc00adaf47fd617c8d23f6d861e456fc2c4ca1917742 identical
Connector_02_Figure8.glb 59796 28603d562e85e1582a61f7c09a41a7591935ab8d3c36947122d975df98db89fb identical
Connector_03_SplitRing.glb 85340 abf9a617cd2bebb8fbb2ee2c5ae1307cdc6fdcd45b61d0ed0dcc3491a0855a74 identical
[exit 0]
```

## Controlled polish against unreleased 2.3.0 / 1.3.0

The working tree started on main at 094af69 with the existing Option B changes. This entry supersedes the earlier verification result for the working tree. **Geometry acceptance remains open.** The original Option B run above is historical evidence.

### Catalog and assets

- Metal Extender Chain (4-Link) uses the pinned Chain_01_Link.glb and the existing silver, gold and rose-gold finishes. It costs Rp 350. The mesh span along Y is 5.4999711 mm. Pitch is 3.5833349389 mm with 34° stagger. Four links span about 16.2499759 mm. The top and bottom seats are at scene Y +0.0778620245825 and −0.0780070245825. End yaw is −20° at the top and +79° at the even bottom link. The slots are centered at Y +0.0537500240835, +0.0179166746945, −0.0179166746945 and −0.0537500240835. The audit checks the actual articulated triangles. The chain-swap test preserves 4 occupied branches and rejects a fifth atomically.
- 18 selectable products, 58 product-color combinations, 17 unique tokens and 73 anchors (22 structural, 45 slots and 6 bails). The manifest references 19 product-to-asset combinations and the detached inventory has 19 files. The 17 GLBs account for 3,750,948 bytes. Total detached payload is 3,814,171 bytes. The starter remains Rp 3.030.
- Manifest SHA-256 `0f3347d19c0a295690c4ba53c9393330927ce54bbff287cbde3e3142196cc280` (61,782 bytes). Starter SHA-256 `0c20fec4a05e80364d71be0859e8000c1d1b25c9f566bd8f5f2b07e9b60d5b42`. Inventory SHA-256 `1def28ec072d6a520bc667c1b35e1f69355d03a98e0af26561d4ee5631089b95` (6,111 bytes, mode 0444). The 17 GLB hashes in the original inventory table still apply. Hash checks compare against both the pre-polish snapshot and the approved source bytes.
- Versions, v3 payload, starter file and pure transform resolver stayed byte-identical to the pre-polish Option B versions. No npm installation, commit or push. G-09 remains OPEN.

### Presentation and contrast

- First side rings use 45° roll, with a 55° 10 mm seat on 70 mm link-02 for Dreamy Cloud. Metal link seats use a 0.8 mm local correction and a 0.3–0.6 mm drop according to pitch and parity. The large ring on alternating long-pitch links has a 0.3 mm depth offset, except for the dedicated Dreamy Cloud seat. Plastic links use a 1.2 mm local correction. Split Ring output seats lie on the lower diagonal at a 12.75 mm radius and ±45° roll. The presentation pass carries the side-joint frame forward and projects the child’s hanging axis to world Y, retaining the quarter-turn relative to the parent connector plane. Claimed coverage is limited to passing audit families.
- Front evidence from GLTFLoader is strongest on the layered GLBs. K Mystic Veil’s clear front occupies +1.020 to +5.000 mm Z and the black back occupies −5.000 to −2.020. Violet Allure’s clear front and glitter occupy positive Z, with white behind Z=0. Dreamy Cloud’s clear shell is at Z=0 to +5.000 and the cloud insert is at positive Z. Dark Galaxy has one textured body with bounds symmetric in depth. The legacy charms have a common silver finish on both sides, with the crescent’s authored +90° X transform evaluated before defining the normalized front. The display convention is +Z for these four visually two-sided bodies. Bottom-mounted charms project the ring-relative orientation into the ±36° viewer-facing yaw range. The pose tests check all seven finishes for world uprightness and a +Z dot of at least 0.80.
- Dreamy Cloud direct placement is blocked for 70 mm link-01 and link-02 and the first two links’ left/right plastic slots after the upright forward-facing placement probes. At the two 70 mm slots and the first link’s two plastic slots, Auto chooses the calibrated 10 mm bridge. The 6 mm manual option is rejected there. The plastic link-01 bridges use 30° additional bearing, 55° roll and 80° axial twist, with a 0.8 mm diagonal seat correction and a 10° charm pitch. Availability, semantic validation, and commands agree. The plastic link-02 bridges remain among the geometry cases that require further work.
- Dark Studio uses #232732, Neutral #C9CCD4 and Light #F6F7FC. The selector updates a Three scene color, invalidates the demand frame and participates in synchronous PNG rendering. It lives in preview state independently of design history. Capture tests check every preset, try/finally visibility restoration and identical serialization. The renderer’s room-environment intensity is 0.85. The authored Dreamy Cloud material called `Mat_O_Back_MintBlue` supplies white RGB, opacity 0.62, and no map or vertex colors. Its front is also white with opacity 0.14. Dark framing reduces washout. Preserving these authored values means the GLB’s name alone does not provide a baked mint hue. Browser color review remains pending.

### Final verification

The final audit reached 56 accepted base/chain combinations, 24 expected base-joint rejections, 935 charm placements and 10 expected bridge-policy rejections. Aperture traversal checks reported zero misses. The seven starter-bottom visuals, four full LICHÉRA stacks and ordered vertical pairs and triples reported no crossings or orientation failures. The complete assembly polish remains incomplete. The aggregate failures cover hub-mounted charms, side-mounted charms and some side branches. The counts in the command output include separate predicates and mesh pairs for the same assembly.

The bounded Dreamy Cloud probes tested translated bails and yaw, roll and pitch within the requested orientation windows. They found contacts with neighboring chain geometry before the bridge corrections. These numerical probes establish failures for the sampled configurations. They do not establish that every possible pose fails.

| Command | Exit | Result |
|---|---:|---|
| `npm test -- src/scene/geometryAudit.test.ts` | 1 | Expanded matrix failed |
| `npm test` | 1 | 330 passed, 1 failed |
| `npm run test:bootstrap` | 0 | 2/2 files |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | 8/8 subtests |
| `npm run lint` | 0 | Passed |
| `npm run typecheck` | 0 | Passed |
| `npm run build` | 0 | Passed, preview-size warning |
| `git diff --check` | 0 | Passed |
| `git status --short` | 0 | 35 modified, 1 deleted, 10 untracked |
| `git diff --exit-code 094af69 -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source` | 0 | Protected paths match 094af69 |
| `python3 - <<'PY'` | 0 | 19 detached entries verified, 17 GLBs compared to approved bytes |
| `sha256sum -c /tmp/option-b-polish-glbs.sha256` | 0 | 17/17 match pre-polish SHA-256 |

```text
$ npm test -- src/scene/geometryAudit.test.ts

> 3d-diy-charm-configurator@0.1.0 test
> vitest run src/scene/geometryAudit.test.ts


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator

 ❯ src/scene/geometryAudit.test.ts (1 test | 1 failed) 25524ms
   × audits upright charms, side branches, ring interlock and the complete catalog matrix 25516ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/scene/geometryAudit.test.ts > audits upright charms, side branches, ring interlock and the complete catalog matrix
AssertionError: {"cross hub":37,"upright hub":28,"front hub":35,"cross branch":82,"upright side charm":309,"front side charm":309,"cross side charm":839}
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-01-double-starburst (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-01-double-starburst (1)
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-02-crescent-moon-star (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-02-crescent-moon-star (1)
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-03-mini-star (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-03-mini-star (1)
upright hub charm left-eye silver undefined charm-01-double-starburst (2)
front hub charm left-eye silver undefined charm-01-double-starburst (2)
cross hub charm left-eye silver undefined connector-03-split-ring / charm-01-double-starburst (2)
cross hub charm left-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-01-double-starburst (1)
upright hub charm left-eye silver undefined charm-02-crescent-moon-star (2)
front hub charm left-eye silver undefined charm-02-crescent-moon-star (2): expected 1315 to be +0 // Object.is equality

- Expected
+ Received

- 0
+ 1315

 ❯ src/scene/geometryAudit.test.ts:234:64
    232|     }
    233|     const examples = [...failures].slice(0,12).map(([joint,count])=>jo…
    234|     expect(failures.size,JSON.stringify(counts)+'\n'+examples).toBe(0);
       |                                                                ^
    235|   } finally {
    236|     leases.forEach(({lease}) => lease.release());

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  1 failed (1)
   Start at  16:09:43
   Duration  26.66s (tests 98%, transform 1%, import 1%)
[exit 1]
```

```text
$ npm test

> 3d-diy-charm-configurator@0.1.0 test
> vitest run


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator

 ❯ src/scene/geometryAudit.test.ts (1 test | 1 failed) 27077ms
   × audits upright charms, side branches, ring interlock and the complete catalog matrix 27054ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/scene/geometryAudit.test.ts > audits upright charms, side branches, ring interlock and the complete catalog matrix
AssertionError: {"cross hub":37,"upright hub":28,"front hub":35,"cross branch":82,"upright side charm":309,"front side charm":309,"cross side charm":839}
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-01-double-starburst (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-01-double-starburst (1)
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-02-crescent-moon-star (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-02-crescent-moon-star (1)
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-03-mini-star (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-03-mini-star (1)
upright hub charm left-eye silver undefined charm-01-double-starburst (2)
front hub charm left-eye silver undefined charm-01-double-starburst (2)
cross hub charm left-eye silver undefined connector-03-split-ring / charm-01-double-starburst (2)
cross hub charm left-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-01-double-starburst (1)
upright hub charm left-eye silver undefined charm-02-crescent-moon-star (2)
front hub charm left-eye silver undefined charm-02-crescent-moon-star (2): expected 1315 to be +0 // Object.is equality

- Expected
+ Received

- 0
+ 1315

 ❯ src/scene/geometryAudit.test.ts:234:64
    232|     }
    233|     const examples = [...failures].slice(0,12).map(([joint,count])=>jo…
    234|     expect(failures.size,JSON.stringify(counts)+'\n'+examples).toBe(0);
       |                                                                ^
    235|   } finally {
    236|     leases.forEach(({lease}) => lease.release());

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed | 18 passed (19)
      Tests  1 failed | 330 passed (331)
   Start at  16:09:43
   Duration  28.49s (tests 78%, transform 12%, import 9%, worker 1%)
[exit 1]
```

```text
$ npm run test:bootstrap

> 3d-diy-charm-configurator@0.1.0 test:bootstrap
> node --test tests/bootstrap/*.test.mjs

TAP version 13
# Subtest: tests/bootstrap/scaffold.test.mjs
ok 1 - tests/bootstrap/scaffold.test.mjs
  ---
  duration_ms: 145.840998
  type: 'test'
  ...
# Subtest: tests/bootstrap/wp1-integrity.test.mjs
ok 2 - tests/bootstrap/wp1-integrity.test.mjs
  ---
  duration_ms: 161.52452
  type: 'test'
  ...
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 194.587779
[exit 0]
```

```text
$ node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs
TAP version 13
# Subtest: WP-0 repository contains the required scaffold boundaries
ok 1 - WP-0 repository contains the required scaffold boundaries
  ---
  duration_ms: 6.835445
  type: 'test'
  ...
# Subtest: direct dependencies are exact-pinned
ok 2 - direct dependencies are exact-pinned
  ---
  duration_ms: 1.331322
  type: 'test'
  ...
# Subtest: staged FO-01 source artifact matches the controlled release hash
ok 3 - staged FO-01 source artifact matches the controlled release hash
  ---
  duration_ms: 2.602678
  type: 'test'
  ...
# Subtest: WP1-01 detached inventory file is pinned (size + SHA-256)
ok 4 - WP1-01 detached inventory file is pinned (size + SHA-256)
  ---
  duration_ms: 0.983256
  type: 'test'
  ...
# Subtest: WP1-01 all 19 staged files match detached sizes and SHA-256
ok 5 - WP1-01 all 19 staged files match detached sizes and SHA-256
  ---
  duration_ms: 23.176313
  type: 'test'
  ...
# Subtest: WP1-08 FO-01 ZIP preserved untouched as historical provenance
ok 6 - WP1-08 FO-01 ZIP preserved untouched as historical provenance
  ---
  duration_ms: 1.05703
  type: 'test'
  ...
# Subtest: WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
ok 7 - WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
  ---
  duration_ms: 2.552436
  type: 'test'
  ...
# Subtest: WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
ok 8 - WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
  ---
  duration_ms: 5.638166
  type: 'test'
  ...
1..8
# tests 8
# suites 0
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 170.943657
[exit 0]
```

```text
$ npm run lint

> 3d-diy-charm-configurator@0.1.0 lint
> eslint . --max-warnings=0
[exit 0]
```

```text
$ npm run typecheck

> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit
[exit 0]
```

```text
$ npm run build

> 3d-diy-charm-configurator@0.1.0 build
> npm run typecheck && vite build


> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit

vite v8.4.2 building client environment for production...
transforming...
✓ 57 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                        0.61 kB │ gzip:   0.36 kB
dist/assets/detached-checksums-wp1-CvqyojBw.json       6.11 kB │ gzip:   1.60 kB
dist/assets/real-assets-v1_manifest-MjqzKKAZ.json     61.78 kB │ gzip:   5.25 kB
dist/assets/index-DYT200LY.css                         2.09 kB │ gzip:   0.92 kB
dist/assets/index-DKXfMyWK.js                        259.76 kB │ gzip:  79.97 kB
dist/assets/Wp4Preview-DAbvQgMD.js                 1,023.54 kB │ gzip: 273.47 kB

[plugin builtin:vite-reporter]
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 743ms
[exit 0]
```

```text
$ git diff --check

[exit 0]
```

```text
$ git status --short
 D public/assets/glb/Connector_01.glb
 M src/app/App.test.tsx
 M src/app/Wp4Preview.tsx
 M src/data/fixtures/real-assets-v1/detached-checksums-wp1.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json
 M src/data/integrity/detachedChecksums.ts
 M src/data/loaders/controlledDataLoader.test.ts
 M src/data/loaders/controlledDataLoader.ts
 M src/domain/catalogProjection.test.ts
 M src/domain/catalogProjection.ts
 M src/domain/controlledData.ts
 M src/domain/d08Compatibility.test.ts
 M src/domain/d08Compatibility.ts
 M src/domain/occupancy.test.ts
 M src/domain/occupancy.ts
 M src/domain/savedDesignParser.test.ts
 M src/domain/savedDesignRestore.test.ts
 M src/domain/savedDesignSerializer.test.ts
 M src/domain/semanticCommands.test.ts
 M src/domain/semanticCommands.ts
 M src/domain/semanticGraph.test.ts
 M src/domain/semanticGraph.ts
 M src/domain/simulatedPricing.test.ts
 M src/domain/validateControlledData.test.ts
 M src/domain/validateControlledData.ts
 M src/scene/SceneAdapter.test.tsx
 M src/scene/SceneAdapter.tsx
 M src/scene/assetProvider.test.ts
 M src/scene/assetProvider.ts
 M src/scene/geometryAudit.test.ts
 M src/scene/presentationPoses.test.ts
 M src/scene/presentationPoses.ts
 M src/scene/resolveTransforms.test.ts
 M src/scene/sceneView.ts
 M tests/bootstrap/wp1-integrity.test.mjs
?? docs/evidence/OPTION_B_EXECUTION_LOG.md
?? public/assets/glb/Base_04_LobsterClasp.glb
?? public/assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb
?? public/assets/glb/Charm_04_Lichera_K_MysticVeil.glb
?? public/assets/glb/Charm_04_Lichera_K_VioletAllure.glb
?? public/assets/glb/Charm_04_Lichera_O_DreamyCloud.glb
?? public/assets/glb/Connector_01_10mm.glb
?? public/assets/glb/Connector_01_6mm.glb
?? public/assets/glb/Connector_02_Figure8.glb
?? public/assets/glb/Connector_03_SplitRing.glb
[exit 0]
```

```text
$ git diff --exit-code 094af69 -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source

[exit 0]
```

```text
$ python3 - <<'PY'
from pathlib import Path
from subprocess import check_output
from hashlib import sha256
import json
p = Path('src/data/fixtures/real-assets-v1/detached-checksums-wp1.json')
assert p.stat().st_mode & 0o777 == 0o444
for entry in json.loads(p.read_bytes())['files']:
    f = Path(entry['repoTargetPath'])
    data = f.read_bytes()
    assert len(data) == entry['bytes'] and sha256(data).hexdigest() == entry['sha256']
    if entry['role'] != 'glb':
        continue
    if entry['revision'] == 'Option B':
        source = (Path.home() / 'Projects/orbie-assets-staging' / f.name).read_bytes()
    else:
        source = check_output(['git','show','094af69:'+str(f)])
    assert source == data
    print(f.name,len(data),sha256(data).hexdigest(), 'identical')
PY
Base_01.glb 616344 88422e11a447f3afb0a8da7e0e2cbb1ac65d5a5bfd20ef2c8195234014774a5f identical
Base_02.glb 521108 0132cbba10092da57ed77a9575674a627cdeb974826c277a0afa65c220720bb9 identical
Base_03.glb 837372 7f5e4322ab0237bc8ae84ec1ca1ae4e0f98d0389627456d6a36d625334b5d3c3 identical
Charm_01.glb 79712 56847f3cb60731a6d7d72d7e699c0f3561a9a7455148fd02ad21439b1d89e0ec identical
Charm_02.glb 324940 2c3c100cbb4db546fcbfeb11f9795897a88d8771c974bab6efe59a25487b9440 identical
Charm_03.glb 183876 ad8d56ed0d3c0cc3fe176e4ead8ac983be07e64647a04d5df3e7700d4aa583b0 identical
Chain_01_Link.glb 18512 c1619093371ffb4d85f801ff8e154894dd6bd374e84dae8b40430dbcf46f9b0b identical
Chain_02_Link.glb 31184 6ca424c075195e12e750322cbf1adada512d6730079c485fd1bca19bd1ee8acf identical
Base_04_LobsterClasp.glb 102988 fc0cd8404c7e204af5d861334f8e04a6995f92cca148f9fb9638aa130b7f73db identical
Charm_04_Lichera_F_DarkGalaxy.glb 159864 08d7ef061ae07b1ae1861bfb7ed6fcafca8216ac860550e05ea3095df05e04c0 identical
Charm_04_Lichera_K_MysticVeil.glb 369220 c59f1e14edb9ff8d0ab5980762dcd3b012633b1c3ce6cc17470738974ae1f752 identical
Charm_04_Lichera_K_VioletAllure.glb 113672 fc01dfa6ab4650793703677288fc2c581af0f9285f2de77810657a1333e11918 identical
Charm_04_Lichera_O_DreamyCloud.glb 181128 efa19db0ce4e7e82baa9af180706b367d7c3332e52ecc49e6116236734f5643d identical
Connector_01_10mm.glb 32944 cfc4c1f008ca67518e94b67c9548661fad98602442f9d19268110b67e3bac1db identical
Connector_01_6mm.glb 32948 2749ab81670557d69b09fc00adaf47fd617c8d23f6d861e456fc2c4ca1917742 identical
Connector_02_Figure8.glb 59796 28603d562e85e1582a61f7c09a41a7591935ab8d3c36947122d975df98db89fb identical
Connector_03_SplitRing.glb 85340 abf9a617cd2bebb8fbb2ee2c5ae1307cdc6fdcd45b61d0ed0dcc3491a0855a74 identical
[exit 0]
```

```text
$ sha256sum -c /tmp/option-b-polish-glbs.sha256
public/assets/glb/Base_01.glb: OK
public/assets/glb/Base_02.glb: OK
public/assets/glb/Base_03.glb: OK
public/assets/glb/Base_04_LobsterClasp.glb: OK
public/assets/glb/Chain_01_Link.glb: OK
public/assets/glb/Chain_02_Link.glb: OK
public/assets/glb/Charm_01.glb: OK
public/assets/glb/Charm_02.glb: OK
public/assets/glb/Charm_03.glb: OK
public/assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb: OK
public/assets/glb/Charm_04_Lichera_K_MysticVeil.glb: OK
public/assets/glb/Charm_04_Lichera_K_VioletAllure.glb: OK
public/assets/glb/Charm_04_Lichera_O_DreamyCloud.glb: OK
public/assets/glb/Connector_01_10mm.glb: OK
public/assets/glb/Connector_01_6mm.glb: OK
public/assets/glb/Connector_02_Figure8.glb: OK
public/assets/glb/Connector_03_SplitRing.glb: OK
[exit 0]
```

## 23 December controlled fix pass

Baseline is main at 094af69 with Option B still in the working tree. Fixture 2.3.0 and catalog 1.3.0 remain unreleased. The pure transform resolver and controlled JSON files were left alone. The detached inventory remains mode 0444. All 17 runtime GLBs match the pinned inventory and their approved source bytes, including the Owner-approved Dreamy Cloud.

The presentation pass tracks branch depth and outward bearing from the first side attachment. The default curve is 45° → 25° → 14° → 7° → 3° → 0°, with calibrated first-ring exceptions within 35°–55°. It keeps the radial bearing as the tilt decays. The charm cap is 12°. The six audited Dreamy Cloud bridge seats use final charm tilts of 8°–10° and preserve each branch’s outward bearing. The projection aligns ring planes using the displayed joint normal, including the plane of the actual last link at a chain end. Rest transforms and rotationOffset remain independent of the display angles.

The added two-chain branch measures 45° → 25° → 14° → 7° → 3° for 10 mm ring, 4-Link Metal, Plastic Oval, 6 mm ring and Mini Star. A separate pose test checks vertical at steps six and seven. The geometry audit checks aperture traversal and actual triangle intersection on the multi-step branch, and the full matrix remains enabled.

Dreamy Cloud direct seats and 6 mm bridges are excluded at 70 mm metal link-01 and link-02 and at Plastic Oval link-01-left, link-01-right, link-02-left and link-02-right. These six slots offer the 10 mm bridge through Auto. The exclusion applies in availability, attach and semantic validation, including restore. Star, Round and Heart still exclude 6 mm at the lower eye. The fix pass leaves other direct and manual size policies in place. The final mesh audit cleared all six calibrated 10 mm Dreamy Cloud seats, including both plastic link-02 sides. The samples cannot prove there is no other geometrically valid pose.

G-09 remains open. Rapier3D, Technique A A–Z, coin A, custom name text and WP-5–WP-8 remain deferred. Zero package installations, commits or pushes.

### Final verification

The progressive branch and the six Dreamy Cloud cases reported zero crossings and zero missed apertures. The full audit reported no orientation or aperture failures, but the zero-crossing gate still failed. It recorded 1,117 intersecting mesh-pair checks across 1,071 distinct diagnostic labels (55 hub, 34 branch, 1,028 side charm checks). Some diagnostic labels aggregate multiple placements or mesh pairs. The previous run recorded 958 crossing checks, so the change improves orientation and tilt while introducing additional unresolved contacts in the broader matrix. Neither the uniform bridge policy for the full catalog nor the 100% test gate is complete.

| Command | Exit | Result |
|---|---:|---|
| `npm test -- src/scene/geometryAudit.test.ts` | 1 | Failed, remaining crossings |
| `npm test` | 1 | 337 passed, 1 failed |
| `npm run test:bootstrap` | 0 | 2 test files passed |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | 8 subtests passed |
| `npm run lint` | 0 | Passed |
| `npm run typecheck` | 0 | Passed |
| `npm run build` | 0 | Passed with preview chunk-size warning |
| `git diff --check` | 0 | Passed |
| `git status --short` | 0 | 35 modified, 1 deleted, 10 untracked |
| `git diff --exit-code 094af69 -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source` | 0 | Protected files compare equal |
| `python3 - <<'PY'` | 0 | 17 GLBs match their approved sources |
| `sha256sum -c /tmp/option-b-polish-glbs.sha256` | 0 | 17 GLBs match the pre-polish SHA-256 snapshot |
| `git diff --exit-code 094af69 -- src/scene/resolveTransforms.ts` | 0 | Pure resolver compares equal |

```text
$ npm test -- src/scene/geometryAudit.test.ts

> 3d-diy-charm-configurator@0.1.0 test
> vitest run src/scene/geometryAudit.test.ts


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator

 ❯ src/scene/geometryAudit.test.ts (1 test | 1 failed) 23156ms
   × audits upright charms, side branches, ring interlock and the complete catalog matrix 23145ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/scene/geometryAudit.test.ts > audits upright charms, side branches, ring interlock and the complete catalog matrix
AssertionError: {"cross hub":55,"cross branch":34,"cross side charm":1028}
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-01-double-starburst (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-01-double-starburst (1)
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-02-crescent-moon-star (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-02-crescent-moon-star (1)
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-03-mini-star (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-03-mini-star (1)
cross hub charm left-eye silver undefined connector-03-split-ring / charm-01-double-starburst (2)
cross hub charm left-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-01-double-starburst (1)
cross hub charm left-eye silver undefined connector-03-split-ring / charm-02-crescent-moon-star (2)
cross hub charm left-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-02-crescent-moon-star (1)
cross hub charm left-eye silver undefined connector-03-split-ring / charm-03-mini-star (2)
cross hub charm left-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-03-mini-star (1): expected 1071 to be +0 // Object.is equality

- Expected
+ Received

- 0
+ 1071

 ❯ src/scene/geometryAudit.test.ts:256:64


⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  1 failed (1)
   Start at  00:11:37
   Duration  24.15s (tests 98%, import 1%)
[exit 1]
```

```text
$ npm test

> 3d-diy-charm-configurator@0.1.0 test
> vitest run


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator

 ❯ src/scene/geometryAudit.test.ts (1 test | 1 failed) 23371ms
   × audits upright charms, side branches, ring interlock and the complete catalog matrix 23362ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/scene/geometryAudit.test.ts > audits upright charms, side branches, ring interlock and the complete catalog matrix
AssertionError: {"cross hub":55,"cross branch":34,"cross side charm":1028}
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-01-double-starburst (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-01-double-starburst (1)
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-02-crescent-moon-star (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-02-crescent-moon-star (1)
cross hub charm lower-eye silver undefined connector-03-split-ring / charm-03-mini-star (2)
cross hub charm lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-03-mini-star (1)
cross hub charm left-eye silver undefined connector-03-split-ring / charm-01-double-starburst (2)
cross hub charm left-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-01-double-starburst (1)
cross hub charm left-eye silver undefined connector-03-split-ring / charm-02-crescent-moon-star (2)
cross hub charm left-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-02-crescent-moon-star (1)
cross hub charm left-eye silver undefined connector-03-split-ring / charm-03-mini-star (2)
cross hub charm left-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-03-mini-star (1): expected 1071 to be +0 // Object.is equality

- Expected
+ Received

- 0
+ 1071

 ❯ src/scene/geometryAudit.test.ts:256:64


⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed | 18 passed (19)
      Tests  1 failed | 337 passed (338)
   Start at  00:11:36
   Duration  24.30s (tests 83%, import 11%, transform 5%, worker 1%)
[exit 1]
```

```text
$ npm run test:bootstrap

> 3d-diy-charm-configurator@0.1.0 test:bootstrap
> node --test tests/bootstrap/*.test.mjs

TAP version 13
# Subtest: tests/bootstrap/scaffold.test.mjs
ok 1 - tests/bootstrap/scaffold.test.mjs
  ---
  duration_ms: 174.369828
  type: 'test'
  ...
# Subtest: tests/bootstrap/wp1-integrity.test.mjs
ok 2 - tests/bootstrap/wp1-integrity.test.mjs
  ---
  duration_ms: 165.004656
  type: 'test'
  ...
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 208.535531
[exit 0]
```

```text
$ node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs
TAP version 13
# Subtest: WP-0 repository contains the required scaffold boundaries
ok 1 - WP-0 repository contains the required scaffold boundaries
  ---
  duration_ms: 4.651185
  type: 'test'
  ...
# Subtest: direct dependencies are exact-pinned
ok 2 - direct dependencies are exact-pinned
  ---
  duration_ms: 1.099444
  type: 'test'
  ...
# Subtest: staged FO-01 source artifact matches the controlled release hash
ok 3 - staged FO-01 source artifact matches the controlled release hash
  ---
  duration_ms: 3.473717
  type: 'test'
  ...
# Subtest: WP1-01 detached inventory file is pinned (size + SHA-256)
ok 4 - WP1-01 detached inventory file is pinned (size + SHA-256)
  ---
  duration_ms: 1.094702
  type: 'test'
  ...
# Subtest: WP1-01 all 19 staged files match detached sizes and SHA-256
ok 5 - WP1-01 all 19 staged files match detached sizes and SHA-256
  ---
  duration_ms: 19.642206
  type: 'test'
  ...
# Subtest: WP1-08 FO-01 ZIP preserved untouched as historical provenance
ok 6 - WP1-08 FO-01 ZIP preserved untouched as historical provenance
  ---
  duration_ms: 0.662804
  type: 'test'
  ...
# Subtest: WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
ok 7 - WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
  ---
  duration_ms: 1.583721
  type: 'test'
  ...
# Subtest: WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
ok 8 - WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
  ---
  duration_ms: 5.018194
  type: 'test'
  ...
1..8
# tests 8
# suites 0
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 145.365725
[exit 0]
```

```text
$ npm run lint

> 3d-diy-charm-configurator@0.1.0 lint
> eslint . --max-warnings=0
[exit 0]
```

```text
$ npm run typecheck

> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit
[exit 0]
```

```text
$ npm run build

> 3d-diy-charm-configurator@0.1.0 build
> npm run typecheck && vite build


> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit

vite v8.4.2 building client environment for production...
transforming...
✓ 57 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                        0.61 kB │ gzip:   0.36 kB
dist/assets/detached-checksums-wp1-CvqyojBw.json       6.11 kB │ gzip:   1.60 kB
dist/assets/real-assets-v1_manifest-MjqzKKAZ.json     61.78 kB │ gzip:   5.25 kB
dist/assets/index-DYT200LY.css                         2.09 kB │ gzip:   0.92 kB
dist/assets/index-zwngq5gJ.js                        259.76 kB │ gzip:  79.97 kB
dist/assets/Wp4Preview-rTGHaAiR.js                 1,024.98 kB │ gzip: 274.03 kB

[plugin builtin:vite-reporter]
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 883ms
[exit 0]
```

```text
$ git diff --check

[exit 0]
```

```text
$ git status --short
 D public/assets/glb/Connector_01.glb
 M src/app/App.test.tsx
 M src/app/Wp4Preview.tsx
 M src/data/fixtures/real-assets-v1/detached-checksums-wp1.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json
 M src/data/integrity/detachedChecksums.ts
 M src/data/loaders/controlledDataLoader.test.ts
 M src/data/loaders/controlledDataLoader.ts
 M src/domain/catalogProjection.test.ts
 M src/domain/catalogProjection.ts
 M src/domain/controlledData.ts
 M src/domain/d08Compatibility.test.ts
 M src/domain/d08Compatibility.ts
 M src/domain/occupancy.test.ts
 M src/domain/occupancy.ts
 M src/domain/savedDesignParser.test.ts
 M src/domain/savedDesignRestore.test.ts
 M src/domain/savedDesignSerializer.test.ts
 M src/domain/semanticCommands.test.ts
 M src/domain/semanticCommands.ts
 M src/domain/semanticGraph.test.ts
 M src/domain/semanticGraph.ts
 M src/domain/simulatedPricing.test.ts
 M src/domain/validateControlledData.test.ts
 M src/domain/validateControlledData.ts
 M src/scene/SceneAdapter.test.tsx
 M src/scene/SceneAdapter.tsx
 M src/scene/assetProvider.test.ts
 M src/scene/assetProvider.ts
 M src/scene/geometryAudit.test.ts
 M src/scene/presentationPoses.test.ts
 M src/scene/presentationPoses.ts
 M src/scene/resolveTransforms.test.ts
 M src/scene/sceneView.ts
 M tests/bootstrap/wp1-integrity.test.mjs
?? docs/evidence/OPTION_B_EXECUTION_LOG.md
?? public/assets/glb/Base_04_LobsterClasp.glb
?? public/assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb
?? public/assets/glb/Charm_04_Lichera_K_MysticVeil.glb
?? public/assets/glb/Charm_04_Lichera_K_VioletAllure.glb
?? public/assets/glb/Charm_04_Lichera_O_DreamyCloud.glb
?? public/assets/glb/Connector_01_10mm.glb
?? public/assets/glb/Connector_01_6mm.glb
?? public/assets/glb/Connector_02_Figure8.glb
?? public/assets/glb/Connector_03_SplitRing.glb
[exit 0]
```

```text
$ git diff --exit-code 094af69 -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source

[exit 0]
```

```text
$ python3 - <<'PY'
from pathlib import Path
from subprocess import check_output
from hashlib import sha256
import json
p = Path('src/data/fixtures/real-assets-v1/detached-checksums-wp1.json')
assert p.stat().st_mode & 0o777 == 0o444
for entry in json.loads(p.read_bytes())['files']:
    f = Path(entry['repoTargetPath'])
    data = f.read_bytes()
    assert len(data) == entry['bytes'] and sha256(data).hexdigest() == entry['sha256']
    if entry['role'] != 'glb':
        continue
    if entry['revision'] == 'Option B':
        source = (Path.home() / 'Projects/orbie-assets-staging' / f.name).read_bytes()
    else:
        source = check_output(['git','show','094af69:'+str(f)])
    assert source == data
    print(f.name,len(data),sha256(data).hexdigest(), 'identical')
PY
Base_01.glb 616344 88422e11a447f3afb0a8da7e0e2cbb1ac65d5a5bfd20ef2c8195234014774a5f identical
Base_02.glb 521108 0132cbba10092da57ed77a9575674a627cdeb974826c277a0afa65c220720bb9 identical
Base_03.glb 837372 7f5e4322ab0237bc8ae84ec1ca1ae4e0f98d0389627456d6a36d625334b5d3c3 identical
Charm_01.glb 79712 56847f3cb60731a6d7d72d7e699c0f3561a9a7455148fd02ad21439b1d89e0ec identical
Charm_02.glb 324940 2c3c100cbb4db546fcbfeb11f9795897a88d8771c974bab6efe59a25487b9440 identical
Charm_03.glb 183876 ad8d56ed0d3c0cc3fe176e4ead8ac983be07e64647a04d5df3e7700d4aa583b0 identical
Chain_01_Link.glb 18512 c1619093371ffb4d85f801ff8e154894dd6bd374e84dae8b40430dbcf46f9b0b identical
Chain_02_Link.glb 31184 6ca424c075195e12e750322cbf1adada512d6730079c485fd1bca19bd1ee8acf identical
Base_04_LobsterClasp.glb 102988 fc0cd8404c7e204af5d861334f8e04a6995f92cca148f9fb9638aa130b7f73db identical
Charm_04_Lichera_F_DarkGalaxy.glb 159864 08d7ef061ae07b1ae1861bfb7ed6fcafca8216ac860550e05ea3095df05e04c0 identical
Charm_04_Lichera_K_MysticVeil.glb 369220 c59f1e14edb9ff8d0ab5980762dcd3b012633b1c3ce6cc17470738974ae1f752 identical
Charm_04_Lichera_K_VioletAllure.glb 113672 fc01dfa6ab4650793703677288fc2c581af0f9285f2de77810657a1333e11918 identical
Charm_04_Lichera_O_DreamyCloud.glb 181128 efa19db0ce4e7e82baa9af180706b367d7c3332e52ecc49e6116236734f5643d identical
Connector_01_10mm.glb 32944 cfc4c1f008ca67518e94b67c9548661fad98602442f9d19268110b67e3bac1db identical
Connector_01_6mm.glb 32948 2749ab81670557d69b09fc00adaf47fd617c8d23f6d861e456fc2c4ca1917742 identical
Connector_02_Figure8.glb 59796 28603d562e85e1582a61f7c09a41a7591935ab8d3c36947122d975df98db89fb identical
Connector_03_SplitRing.glb 85340 abf9a617cd2bebb8fbb2ee2c5ae1307cdc6fdcd45b61d0ed0dcc3491a0855a74 identical
[exit 0]
```

```text
$ sha256sum -c /tmp/option-b-polish-glbs.sha256
public/assets/glb/Base_01.glb: OK
public/assets/glb/Base_02.glb: OK
public/assets/glb/Base_03.glb: OK
public/assets/glb/Base_04_LobsterClasp.glb: OK
public/assets/glb/Chain_01_Link.glb: OK
public/assets/glb/Chain_02_Link.glb: OK
public/assets/glb/Charm_01.glb: OK
public/assets/glb/Charm_02.glb: OK
public/assets/glb/Charm_03.glb: OK
public/assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb: OK
public/assets/glb/Charm_04_Lichera_K_MysticVeil.glb: OK
public/assets/glb/Charm_04_Lichera_K_VioletAllure.glb: OK
public/assets/glb/Charm_04_Lichera_O_DreamyCloud.glb: OK
public/assets/glb/Connector_01_10mm.glb: OK
public/assets/glb/Connector_01_6mm.glb: OK
public/assets/glb/Connector_02_Figure8.glb: OK
public/assets/glb/Connector_03_SplitRing.glb: OK
[exit 0]
```

```text
$ git diff --exit-code 094af69 -- src/scene/resolveTransforms.ts

[exit 0]
```

## 23 December closure pass — geometry gate still open

The baseline safety check confirmed main at 094af69 with the prior Option B changes and all 17 pinned GLB digests. A read-only run of the geometry matrix emitted one record per intersecting assembly mesh pair before edits. It reproduced 1,071 diagnostic labels and 1,117 individual pair checks. The grouping fields were bucket, source product, anchor group, direct or bridge product, child product, and the two asset-surface keys.

| Bucket | Pair checks at entry | Largest failure families |
|---|---:|---|
| Hub | 55 | Direct Split Ring side ports against K (4 at each side), direct lower-eye bail contact, and side bridges against the narrow legacy bails |
| Branch | 34 | 18 metal-origin links against Plastic Oval through 6 mm rings, 8 Plastic Oval-to-Plastic Oval joints through 6 mm rings, and 8 Plastic Oval 6 mm-to-6 mm joints |
| Side charm | 1,028 | 239 immediate 6 mm ring contacts and 57 immediate 10 mm ring contacts, plus collisions with host chains and nonadjacent rings. The largest single family was a 70 mm odd link with a 6 mm bridge against K (24). |

The evaluated bail apertures lie in local XY (+Z normal). Sixteen in-plane rays from each authored bail center measured the nearest solid boundary at 1.0992 mm for Top_Hanging_Loop on Double Starburst, 0.9004 mm for Charm_MoonStar_02, 0.8500 mm for Top_Hanging_Loop on Mini Star, and 1.3500 mm for each of K_Top_EyePin (both finishes), O_Top_EyePin and F_Top_EyePin. These minima are sampled profile measurements.

Small-ring branch seats now use radial and tangent offsets in the drape frame. Metal-origin odd slots shift the Plastic Oval child 0.6 mm tangentially. Plastic-origin chain children shift 0.2 mm inward and 0.2 mm tangentially, and Plastic-origin small-to-small joints raise the seat by 0.6 mm. All 34 entry branch pair failures clear in the final matrix. The progressive fixture still measures 45° → 25° → 14° → 7° → 3°, with 0° at steps six and seven in the pose test.

Attached Split Ring side-port seats couple the ring’s wire centerline and a mirrored ±30° bail yaw. The 6 mm bridge uses 0.9 mm lateral offset, 0.3 mm above centerline, and 8° charm tilt. The 10 mm bridge uses 1.5 mm lateral offset, 0.4 mm above centerline, and 4° charm tilt. Both ring sizes at left-eye and right-eye clear all seven charm visuals in the attached hub fixture. The lower-eye shallow-bail adjustment clears Double Starburst and Mini Star in the tested 6 mm assembly. The audit now also exercises the 10 mm option on all three Split Ring ports in both roles. Full ring-plane/bail-plane orthogonality has not been achieved across the catalog. An experimental exact retwist increased upstream crossings, and transferring the Dreamy Cloud profile across side-slot families also increased crossings. Both experiments were reverted.

### Current bridge policy

| Parent | Port | Target | Direct | Explicit 6 mm | Auto |
|---|---|---|---|---|---|
| Metal Extender 70 mm | link-01, link-02 | Dreamy Cloud | Rejected | Rejected | 10 mm |
| Plastic Oval Chain | link-01-left, link-01-right, link-02-left, link-02-right | Dreamy Cloud | Rejected | Rejected | 10 mm |
| Star, Round or Heart base | lower-eye | 6 mm Jump Ring | Rejected | 6 mm excluded at this port | 10 mm for a compatible bridged target |

The compatibility rules were not expanded on the strength of sampled failures alone. Direct Split Ring and remaining chain-side restrictions require validated alternatives and are still open. Bounded samples found pose conflicts but did not prove geometric impossibility. Scope otherwise remains the prior Option B release. Dreamy Cloud stays byte-identical. Rapier3D, Technique A A–Z, coin A, custom name text and WP-5–WP-8 stay deferred. No package installation, Git commit or push. Fixture 2.3.0, catalog 1.3.0, the starter, the exact v3 shape, and the pure resolver remain in place.

### Final verification

The expanded audit retains 1,041 diagnostic labels and 1,070 crossing checks (42 hub and 1,028 side-charm). No branch collisions, aperture misses or orientation failures were reported. The remaining hub cases are 38 direct placements, the attached lower-eye Crescent with 6 mm, and the three attached lower-eye legacy visuals with 10 mm. The side-charm collision count is unchanged. The geometry acceptance gate remains open.

| Command | Exit | Observation |
|---|---:|---|
| `npm test -- src/scene/geometryAudit.test.ts` | 1 | Failed with 1,041 diagnostic labels |
| `npm test` | 1 | 337 passed, 1 failed, 18/19 files |
| `npm run test:bootstrap` | 0 | 2 files passed |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | 8/8 subtests |
| `npm run lint` | 0 | Passed |
| `npm run typecheck` | 0 | Passed |
| `npm run build` | 0 | Passed with Vite chunk-size warning |
| `git diff --check` | 0 | Passed |
| `git status --short` | 0 | 35 modified, 1 deleted, 10 untracked |
| `git diff --exit-code 094af69 -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source` | 0 | Protected paths equal baseline |
| `python3 - <<'PY'` | 0 | 17 asset sources match and inventory mode is 0444 |
| `sha256sum -c /tmp/option-b-polish-glbs.sha256` | 0 | 17/17 hashes match |
| `git diff --exit-code 094af69 -- src/scene/resolveTransforms.ts` | 0 | Pure resolver matches baseline |

```text
$ npm test -- src/scene/geometryAudit.test.ts

> 3d-diy-charm-configurator@0.1.0 test
> vitest run src/scene/geometryAudit.test.ts


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator

 ❯ src/scene/geometryAudit.test.ts (1 test | 1 failed) 24893ms
   × audits upright charms, side branches, ring interlock and the complete catalog matrix 24879ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/scene/geometryAudit.test.ts > audits upright charms, side branches, ring interlock and the complete catalog matrix
AssertionError: {"cross hub":42,"cross side charm":1028}
cross hub charm attached lower-eye silver undefined connector-03-split-ring / charm-01-double-starburst (1)
cross hub charm attached lower-eye silver connector-01-jump-ring-10mm connector-01-jump-ring-10mm / charm-01-double-starburst (1)
cross hub charm attached lower-eye silver undefined connector-03-split-ring / charm-02-crescent-moon-star (1)
cross hub charm attached lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-02-crescent-moon-star (1)
cross hub charm attached lower-eye silver connector-01-jump-ring-10mm connector-01-jump-ring-10mm / charm-02-crescent-moon-star (1)
cross hub charm attached lower-eye silver undefined connector-03-split-ring / charm-03-mini-star (1)
cross hub charm attached lower-eye silver connector-01-jump-ring-10mm connector-01-jump-ring-10mm / charm-03-mini-star (1)
cross hub charm attached left-eye silver undefined connector-03-split-ring / charm-01-double-starburst (1)
cross hub charm attached left-eye silver undefined connector-03-split-ring / charm-02-crescent-moon-star (1)
cross hub charm attached left-eye silver undefined connector-03-split-ring / charm-03-mini-star (1)
cross hub charm attached left-eye lichera-mystic-veil undefined connector-03-split-ring / charm-lichera-letter-k (1)
cross hub charm attached left-eye lichera-violet-allure undefined connector-03-split-ring / charm-lichera-letter-k (1): expected 1041 to be +0 // Object.is equality

- Expected
+ Received

- 0
+ 1041

 ❯ src/scene/geometryAudit.test.ts:256:64


⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  1 failed (1)
   Start at  00:31:48
   Duration  25.69s (tests 98%, import 1%)
[exit 1]
```

```text
$ npm test

> 3d-diy-charm-configurator@0.1.0 test
> vitest run


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator

 ❯ src/scene/geometryAudit.test.ts (1 test | 1 failed) 24974ms
   × audits upright charms, side branches, ring interlock and the complete catalog matrix 24957ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/scene/geometryAudit.test.ts > audits upright charms, side branches, ring interlock and the complete catalog matrix
AssertionError: {"cross hub":42,"cross side charm":1028}
cross hub charm attached lower-eye silver undefined connector-03-split-ring / charm-01-double-starburst (1)
cross hub charm attached lower-eye silver connector-01-jump-ring-10mm connector-01-jump-ring-10mm / charm-01-double-starburst (1)
cross hub charm attached lower-eye silver undefined connector-03-split-ring / charm-02-crescent-moon-star (1)
cross hub charm attached lower-eye silver connector-01-jump-ring-6mm connector-01-jump-ring-6mm / charm-02-crescent-moon-star (1)
cross hub charm attached lower-eye silver connector-01-jump-ring-10mm connector-01-jump-ring-10mm / charm-02-crescent-moon-star (1)
cross hub charm attached lower-eye silver undefined connector-03-split-ring / charm-03-mini-star (1)
cross hub charm attached lower-eye silver connector-01-jump-ring-10mm connector-01-jump-ring-10mm / charm-03-mini-star (1)
cross hub charm attached left-eye silver undefined connector-03-split-ring / charm-01-double-starburst (1)
cross hub charm attached left-eye silver undefined connector-03-split-ring / charm-02-crescent-moon-star (1)
cross hub charm attached left-eye silver undefined connector-03-split-ring / charm-03-mini-star (1)
cross hub charm attached left-eye lichera-mystic-veil undefined connector-03-split-ring / charm-lichera-letter-k (1)
cross hub charm attached left-eye lichera-violet-allure undefined connector-03-split-ring / charm-lichera-letter-k (1): expected 1041 to be +0 // Object.is equality

- Expected
+ Received

- 0
+ 1041

 ❯ src/scene/geometryAudit.test.ts:256:64


⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed | 18 passed (19)
      Tests  1 failed | 337 passed (338)
   Start at  00:31:48
   Duration  26.35s (tests 80%, import 10%, transform 9%, worker 1%)
[exit 1]
```

```text
$ npm run test:bootstrap

> 3d-diy-charm-configurator@0.1.0 test:bootstrap
> node --test tests/bootstrap/*.test.mjs

TAP version 13
# Subtest: tests/bootstrap/scaffold.test.mjs
ok 1 - tests/bootstrap/scaffold.test.mjs
  ---
  duration_ms: 168.251877
  type: 'test'
  ...
# Subtest: tests/bootstrap/wp1-integrity.test.mjs
ok 2 - tests/bootstrap/wp1-integrity.test.mjs
  ---
  duration_ms: 150.809157
  type: 'test'
  ...
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 190.646491
[exit 0]
```

```text
$ node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs
TAP version 13
# Subtest: WP-0 repository contains the required scaffold boundaries
ok 1 - WP-0 repository contains the required scaffold boundaries
  ---
  duration_ms: 6.239576
  type: 'test'
  ...
# Subtest: direct dependencies are exact-pinned
ok 2 - direct dependencies are exact-pinned
  ---
  duration_ms: 1.498208
  type: 'test'
  ...
# Subtest: staged FO-01 source artifact matches the controlled release hash
ok 3 - staged FO-01 source artifact matches the controlled release hash
  ---
  duration_ms: 2.758896
  type: 'test'
  ...
# Subtest: WP1-01 detached inventory file is pinned (size + SHA-256)
ok 4 - WP1-01 detached inventory file is pinned (size + SHA-256)
  ---
  duration_ms: 1.170792
  type: 'test'
  ...
# Subtest: WP1-01 all 19 staged files match detached sizes and SHA-256
ok 5 - WP1-01 all 19 staged files match detached sizes and SHA-256
  ---
  duration_ms: 21.777385
  type: 'test'
  ...
# Subtest: WP1-08 FO-01 ZIP preserved untouched as historical provenance
ok 6 - WP1-08 FO-01 ZIP preserved untouched as historical provenance
  ---
  duration_ms: 0.800743
  type: 'test'
  ...
# Subtest: WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
ok 7 - WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
  ---
  duration_ms: 1.954842
  type: 'test'
  ...
# Subtest: WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
ok 8 - WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
  ---
  duration_ms: 4.926517
  type: 'test'
  ...
1..8
# tests 8
# suites 0
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 156.003848
[exit 0]
```

```text
$ npm run lint

> 3d-diy-charm-configurator@0.1.0 lint
> eslint . --max-warnings=0
[exit 0]
```

```text
$ npm run typecheck

> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit
[exit 0]
```

```text
$ npm run build

> 3d-diy-charm-configurator@0.1.0 build
> npm run typecheck && vite build


> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit

vite v8.4.2 building client environment for production...
transforming...
✓ 57 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                        0.61 kB │ gzip:   0.36 kB
dist/assets/detached-checksums-wp1-CvqyojBw.json       6.11 kB │ gzip:   1.60 kB
dist/assets/real-assets-v1_manifest-MjqzKKAZ.json     61.78 kB │ gzip:   5.25 kB
dist/assets/index-DYT200LY.css                         2.09 kB │ gzip:   0.92 kB
dist/assets/index-CBig4I-g.js                        259.76 kB │ gzip:  79.97 kB
dist/assets/Wp4Preview-DiVvTQTV.js                 1,025.84 kB │ gzip: 274.25 kB

[plugin builtin:vite-reporter]
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 1.11s
[exit 0]
```

```text
$ git diff --check

[exit 0]
```

```text
$ git status --short
 D public/assets/glb/Connector_01.glb
 M src/app/App.test.tsx
 M src/app/Wp4Preview.tsx
 M src/data/fixtures/real-assets-v1/detached-checksums-wp1.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json
 M src/data/integrity/detachedChecksums.ts
 M src/data/loaders/controlledDataLoader.test.ts
 M src/data/loaders/controlledDataLoader.ts
 M src/domain/catalogProjection.test.ts
 M src/domain/catalogProjection.ts
 M src/domain/controlledData.ts
 M src/domain/d08Compatibility.test.ts
 M src/domain/d08Compatibility.ts
 M src/domain/occupancy.test.ts
 M src/domain/occupancy.ts
 M src/domain/savedDesignParser.test.ts
 M src/domain/savedDesignRestore.test.ts
 M src/domain/savedDesignSerializer.test.ts
 M src/domain/semanticCommands.test.ts
 M src/domain/semanticCommands.ts
 M src/domain/semanticGraph.test.ts
 M src/domain/semanticGraph.ts
 M src/domain/simulatedPricing.test.ts
 M src/domain/validateControlledData.test.ts
 M src/domain/validateControlledData.ts
 M src/scene/SceneAdapter.test.tsx
 M src/scene/SceneAdapter.tsx
 M src/scene/assetProvider.test.ts
 M src/scene/assetProvider.ts
 M src/scene/geometryAudit.test.ts
 M src/scene/presentationPoses.test.ts
 M src/scene/presentationPoses.ts
 M src/scene/resolveTransforms.test.ts
 M src/scene/sceneView.ts
 M tests/bootstrap/wp1-integrity.test.mjs
?? docs/evidence/OPTION_B_EXECUTION_LOG.md
?? public/assets/glb/Base_04_LobsterClasp.glb
?? public/assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb
?? public/assets/glb/Charm_04_Lichera_K_MysticVeil.glb
?? public/assets/glb/Charm_04_Lichera_K_VioletAllure.glb
?? public/assets/glb/Charm_04_Lichera_O_DreamyCloud.glb
?? public/assets/glb/Connector_01_10mm.glb
?? public/assets/glb/Connector_01_6mm.glb
?? public/assets/glb/Connector_02_Figure8.glb
?? public/assets/glb/Connector_03_SplitRing.glb
[exit 0]
```

```text
$ git diff --exit-code 094af69 -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source

[exit 0]
```

```text
$ python3 - <<'PY'
from pathlib import Path
from subprocess import check_output
from hashlib import sha256
import json
p = Path('src/data/fixtures/real-assets-v1/detached-checksums-wp1.json')
assert p.stat().st_mode & 0o777 == 0o444
for entry in json.loads(p.read_bytes())['files']:
    f = Path(entry['repoTargetPath'])
    data = f.read_bytes()
    assert len(data) == entry['bytes'] and sha256(data).hexdigest() == entry['sha256']
    if entry['role'] != 'glb':
        continue
    if entry['revision'] == 'Option B':
        source = (Path.home() / 'Projects/orbie-assets-staging' / f.name).read_bytes()
    else:
        source = check_output(['git','show','094af69:'+str(f)])
    assert source == data
    print(f.name,len(data),sha256(data).hexdigest(), 'identical')
PY
Base_01.glb 616344 88422e11a447f3afb0a8da7e0e2cbb1ac65d5a5bfd20ef2c8195234014774a5f identical
Base_02.glb 521108 0132cbba10092da57ed77a9575674a627cdeb974826c277a0afa65c220720bb9 identical
Base_03.glb 837372 7f5e4322ab0237bc8ae84ec1ca1ae4e0f98d0389627456d6a36d625334b5d3c3 identical
Charm_01.glb 79712 56847f3cb60731a6d7d72d7e699c0f3561a9a7455148fd02ad21439b1d89e0ec identical
Charm_02.glb 324940 2c3c100cbb4db546fcbfeb11f9795897a88d8771c974bab6efe59a25487b9440 identical
Charm_03.glb 183876 ad8d56ed0d3c0cc3fe176e4ead8ac983be07e64647a04d5df3e7700d4aa583b0 identical
Chain_01_Link.glb 18512 c1619093371ffb4d85f801ff8e154894dd6bd374e84dae8b40430dbcf46f9b0b identical
Chain_02_Link.glb 31184 6ca424c075195e12e750322cbf1adada512d6730079c485fd1bca19bd1ee8acf identical
Base_04_LobsterClasp.glb 102988 fc0cd8404c7e204af5d861334f8e04a6995f92cca148f9fb9638aa130b7f73db identical
Charm_04_Lichera_F_DarkGalaxy.glb 159864 08d7ef061ae07b1ae1861bfb7ed6fcafca8216ac860550e05ea3095df05e04c0 identical
Charm_04_Lichera_K_MysticVeil.glb 369220 c59f1e14edb9ff8d0ab5980762dcd3b012633b1c3ce6cc17470738974ae1f752 identical
Charm_04_Lichera_K_VioletAllure.glb 113672 fc01dfa6ab4650793703677288fc2c581af0f9285f2de77810657a1333e11918 identical
Charm_04_Lichera_O_DreamyCloud.glb 181128 efa19db0ce4e7e82baa9af180706b367d7c3332e52ecc49e6116236734f5643d identical
Connector_01_10mm.glb 32944 cfc4c1f008ca67518e94b67c9548661fad98602442f9d19268110b67e3bac1db identical
Connector_01_6mm.glb 32948 2749ab81670557d69b09fc00adaf47fd617c8d23f6d861e456fc2c4ca1917742 identical
Connector_02_Figure8.glb 59796 28603d562e85e1582a61f7c09a41a7591935ab8d3c36947122d975df98db89fb identical
Connector_03_SplitRing.glb 85340 abf9a617cd2bebb8fbb2ee2c5ae1307cdc6fdcd45b61d0ed0dcc3491a0855a74 identical
[exit 0]
```

```text
$ sha256sum -c /tmp/option-b-polish-glbs.sha256
public/assets/glb/Base_01.glb: OK
public/assets/glb/Base_02.glb: OK
public/assets/glb/Base_03.glb: OK
public/assets/glb/Base_04_LobsterClasp.glb: OK
public/assets/glb/Chain_01_Link.glb: OK
public/assets/glb/Chain_02_Link.glb: OK
public/assets/glb/Charm_01.glb: OK
public/assets/glb/Charm_02.glb: OK
public/assets/glb/Charm_03.glb: OK
public/assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb: OK
public/assets/glb/Charm_04_Lichera_K_MysticVeil.glb: OK
public/assets/glb/Charm_04_Lichera_K_VioletAllure.glb: OK
public/assets/glb/Charm_04_Lichera_O_DreamyCloud.glb: OK
public/assets/glb/Connector_01_10mm.glb: OK
public/assets/glb/Connector_01_6mm.glb: OK
public/assets/glb/Connector_02_Figure8.glb: OK
public/assets/glb/Connector_03_SplitRing.glb: OK
[exit 0]
```

```text
$ git diff --exit-code 094af69 -- src/scene/resolveTransforms.ts

[exit 0]
```

## 23 December final closure — Owner-authorized Option A

The Owner authorized the uniform jump-ring bridge policy for the unreleased Option B fixture 2.3.0 and catalog 1.3.0. Preflight verified branch `main`, HEAD `094af69`, the original `resolveTransforms.ts` bytes and all 17 runtime GLB pins. Fixture, manifest and detached inventory bytes were preserved during this pass. Saved-Design v3 retains its exact 7/3/5 keys, authored tuples on round-trip and identity `[0, 0, 0, 1]` for newly created edges. The starter is simulated Rp 3.030, with a 32-instance design limit.

| Charm parent and port | Bridge required | Joints where Auto requires 10 mm |
|---|---|---|
| Split Ring root or attached, `lower-eye`, `left-eye`, `right-eye` | All 7 visuals on each port in both roles | None. Both sizes passed all ports. Auto defaults to 10 mm at the root and 6 mm on the attached hub. |
| 50 mm metal, `link-01..14` | All visuals at all side slots | All 4 LICHÉRA visuals at `link-01..13`. |
| 70 mm metal, `link-01..19` | All visuals at all side slots | All 4 LICHÉRA visuals at `link-01..18`. |
| 4-Link Metal, `link-01..04` | All visuals at all side slots | All 4 LICHÉRA visuals at `link-01..03`. |
| Plastic Oval, both sides of `link-01..04` | All visuals at all side slots | All 4 LICHÉRA visuals on both sides of links 01 and 02. On `link-03-left`, Mystic Veil, Dreamy Cloud and Dark Galaxy. On `link-03-right`, Dreamy Cloud and Dark Galaxy. |
| Figure-8, `outer` | All charms | Auto uses 10 mm. Direct bails have no calibrated seat for this closure. |
| 10 mm and 6 mm jump rings, `outer` | Direct charm bails remain available at compatible joints, including the starter bottom ring | An existing 6 mm ring under a listed host/slot must still satisfy its specific bail rule. |

The table covers 157 chain joint/visual exclusions for 6 mm. On metal the exclusions follow the adjacent link and all four resin visuals clear at the terminal slot. The Plastic Oval rule distinguishes the two K variants where their meshes clear differently. Calibration used the actual triangles and both aperture probes while sampling bridge bearing, tilt, axial turn and pivot shift, plus bail location and charm orientation. A wider pass tested 2,324,139 aperture-candidate charm placements on 154 initially unresolved 6 mm joints and recovered three terminal plastic placements. These results describe the sampled digital pose space. Availability, Auto, attach, graph validation, restore, chain swap and variant changes apply the same compatibility rule. Preview resolves the rule against the selected variant and keeps the bridge action available when the direct Attach control is disabled.

The attached Split Ring lower eye uses calibrated pivots and bail centers for 10 mm with Double Starburst, Crescent Moon & Star and Mini Star, and for 6 mm with Crescent Moon & Star. The matching root seats and both side-eye seats pass with both sizes. Chain bridge seats use shared ring-centerline and bail offsets across compatible links and visuals. Their tests check the full host mesh, ring surface, intended aperture traversal, local up and front directions, and the 12° charm tilt cap. All 315 chain combinations have a verified 10 mm seat. Another 158 pass with 6 mm. The Split Ring contributes 84 passing bridged placements, for 557 verified bridged placements. The matrix rejects all 315 direct chain placements and all 42 direct hub placements and checks Auto in every combination.

The final audit recorded **0 triangle crossings, 0 orientation failures, 0 aperture misses and 0 branch crossings** on its reference assemblies. It preserved four full LICHÉRA stacks, four ordered ring pairs and eight triples, 56 accepted base/chain assemblies, 24 expected legacy-base 6 mm rejections, and both WP4-TR-03 synthetic oracles. The two-chain progressive fixture measures 45° → 25° → 14° → 7° → 3°. The subsequent branch tilt target remains 0°.

### PENDING OWNER LIVE BROWSER CHECK

Open the [WP-4 preview](http://localhost:4173/?wp4-preview=1).

- [ ] Confirm Dark Studio starts selected, then toggle the background and check that the assembly and orbit stay in place.
- [ ] Select 4-Link Metal and confirm four selectable side slots, the correct end joints and visible branch remapping.
- [ ] Inspect the left two-chain branch from front and oblique views for the 45° → 25° → 14° → 7° → 3° progression and upright charm.
- [ ] Verify that chain side slots and both Split Ring roles disable direct charm attachment. Check the starter bottom ring's direct attachment.
- [ ] Verify that Auto resolves to 10 mm on an upper metal LICHÉRA slot and that explicit 6 mm is available at the terminal slot. On Plastic Oval `link-03-left`, switch between Mystic Veil and Violet Allure and verify that 6 mm availability changes.
- [ ] Inspect the four attached Split Ring lower-eye calibrations and check both side-eye ports.

`Charm_04_Lichera_O_DreamyCloud.glb` matches its approved source bytes. CR-PHYS-01 (Rapier3D), Technique A A–Z, coin A, custom name text and WP-5–WP-8 remain deferred. Zero new npm packages. No Git commit or push. The Vite production build retained its chunk-size advisory.

### Final verification

All nine verification groups passed. Both bootstrap commands returned 8/8. The asset check read all 19 inventory entries, compared their sizes and SHA-256 pins, matched each GLB to its Git baseline or approved staging source, verified that the directory contains precisely the 17 listed GLBs and tested the inventory file mode.

```text
$ npm test -- src/scene/geometryAudit.test.ts

> 3d-diy-charm-configurator@0.1.0 test
> vitest run src/scene/geometryAudit.test.ts


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator


 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  10:12:40
   Duration  14.74s (tests 97%, import 2%, transform 1%)
[exit 0]

$ npm test

> 3d-diy-charm-configurator@0.1.0 test
> vitest run


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator


 Test Files  19 passed (19)
      Tests  351 passed (351)
   Start at  10:12:40
   Duration  15.13s (tests 69%, transform 16%, import 14%, worker 1%)
[exit 0]

$ npm run test:bootstrap

> 3d-diy-charm-configurator@0.1.0 test:bootstrap
> node --test tests/bootstrap/*.test.mjs

TAP version 13
# Subtest: tests/bootstrap/scaffold.test.mjs
ok 1 - tests/bootstrap/scaffold.test.mjs
  ---
  duration_ms: 155.836808
  type: 'test'
  ...
# Subtest: tests/bootstrap/wp1-integrity.test.mjs
ok 2 - tests/bootstrap/wp1-integrity.test.mjs
  ---
  duration_ms: 149.618854
  type: 'test'
  ...
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 182.505505
[exit 0]

$ node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs
TAP version 13
# Subtest: WP-0 repository contains the required scaffold boundaries
ok 1 - WP-0 repository contains the required scaffold boundaries
  ---
  duration_ms: 11.708953
  type: 'test'
  ...
# Subtest: direct dependencies are exact-pinned
ok 2 - direct dependencies are exact-pinned
  ---
  duration_ms: 4.666787
  type: 'test'
  ...
# Subtest: staged FO-01 source artifact matches the controlled release hash
ok 3 - staged FO-01 source artifact matches the controlled release hash
  ---
  duration_ms: 3.351016
  type: 'test'
  ...
# Subtest: WP1-01 detached inventory file is pinned (size + SHA-256)
ok 4 - WP1-01 detached inventory file is pinned (size + SHA-256)
  ---
  duration_ms: 1.072057
  type: 'test'
  ...
# Subtest: WP1-01 all 19 staged files match detached sizes and SHA-256
ok 5 - WP1-01 all 19 staged files match detached sizes and SHA-256
  ---
  duration_ms: 20.823355
  type: 'test'
  ...
# Subtest: WP1-08 FO-01 ZIP preserved untouched as historical provenance
ok 6 - WP1-08 FO-01 ZIP preserved untouched as historical provenance
  ---
  duration_ms: 0.808742
  type: 'test'
  ...
# Subtest: WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
ok 7 - WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
  ---
  duration_ms: 1.730808
  type: 'test'
  ...
# Subtest: WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
ok 8 - WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
  ---
  duration_ms: 5.048712
  type: 'test'
  ...
1..8
# tests 8
# suites 0
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 158.534633
[exit 0]

$ npm run lint

> 3d-diy-charm-configurator@0.1.0 lint
> eslint . --max-warnings=0
[exit 0]

$ npm run typecheck

> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit
[exit 0]

$ npm run build

> 3d-diy-charm-configurator@0.1.0 build
> npm run typecheck && vite build


> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit

vite v8.4.2 building client environment for production...
transforming...
✓ 58 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                        0.61 kB │ gzip:   0.36 kB
dist/assets/detached-checksums-wp1-CvqyojBw.json       6.11 kB │ gzip:   1.60 kB
dist/assets/real-assets-v1_manifest-MjqzKKAZ.json     61.78 kB │ gzip:   5.25 kB
dist/assets/index-DYT200LY.css                         2.09 kB │ gzip:   0.92 kB
dist/assets/index-DUQB0fHs.js                        259.76 kB │ gzip:  79.97 kB
dist/assets/Wp4Preview-CK0En7-H.js                 1,033.50 kB │ gzip: 277.09 kB

[plugin builtin:vite-reporter] 
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 836ms
[exit 0]

$ git diff --check
[exit 0]

$ git status --short
 D public/assets/glb/Connector_01.glb
 M src/app/App.test.tsx
 M src/app/Wp4Preview.tsx
 M src/data/fixtures/real-assets-v1/detached-checksums-wp1.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json
 M src/data/integrity/detachedChecksums.ts
 M src/data/loaders/controlledDataLoader.test.ts
 M src/data/loaders/controlledDataLoader.ts
 M src/domain/catalogProjection.test.ts
 M src/domain/catalogProjection.ts
 M src/domain/controlledData.ts
 M src/domain/d08Compatibility.test.ts
 M src/domain/d08Compatibility.ts
 M src/domain/occupancy.test.ts
 M src/domain/occupancy.ts
 M src/domain/savedDesignParser.test.ts
 M src/domain/savedDesignRestore.test.ts
 M src/domain/savedDesignSerializer.test.ts
 M src/domain/semanticCommands.test.ts
 M src/domain/semanticCommands.ts
 M src/domain/semanticGraph.test.ts
 M src/domain/semanticGraph.ts
 M src/domain/simulatedPricing.test.ts
 M src/domain/validateControlledData.test.ts
 M src/domain/validateControlledData.ts
 M src/scene/SceneAdapter.test.tsx
 M src/scene/SceneAdapter.tsx
 M src/scene/assetProvider.test.ts
 M src/scene/assetProvider.ts
 M src/scene/geometryAudit.test.ts
 M src/scene/presentationPoses.test.ts
 M src/scene/presentationPoses.ts
 M src/scene/resolveTransforms.test.ts
 M src/scene/sceneView.ts
 M tests/bootstrap/wp1-integrity.test.mjs
?? docs/evidence/OPTION_B_EXECUTION_LOG.md
?? public/assets/glb/Base_04_LobsterClasp.glb
?? public/assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb
?? public/assets/glb/Charm_04_Lichera_K_MysticVeil.glb
?? public/assets/glb/Charm_04_Lichera_K_VioletAllure.glb
?? public/assets/glb/Charm_04_Lichera_O_DreamyCloud.glb
?? public/assets/glb/Connector_01_10mm.glb
?? public/assets/glb/Connector_01_6mm.glb
?? public/assets/glb/Connector_02_Figure8.glb
?? public/assets/glb/Connector_03_SplitRing.glb
?? src/scene/bridgeSeats.ts
[exit 0]

$ git diff --exit-code 094af69 -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source src/scene/resolveTransforms.ts
[exit 0]

$ python3 /tmp/option-a-verify-assets.py
Base_01.glb 616344 88422e11a447f3afb0a8da7e0e2cbb1ac65d5a5bfd20ef2c8195234014774a5f [094af69]
Base_02.glb 521108 0132cbba10092da57ed77a9575674a627cdeb974826c277a0afa65c220720bb9 [094af69]
Base_03.glb 837372 7f5e4322ab0237bc8ae84ec1ca1ae4e0f98d0389627456d6a36d625334b5d3c3 [094af69]
Charm_01.glb 79712 56847f3cb60731a6d7d72d7e699c0f3561a9a7455148fd02ad21439b1d89e0ec [094af69]
Charm_02.glb 324940 2c3c100cbb4db546fcbfeb11f9795897a88d8771c974bab6efe59a25487b9440 [094af69]
Charm_03.glb 183876 ad8d56ed0d3c0cc3fe176e4ead8ac983be07e64647a04d5df3e7700d4aa583b0 [094af69]
Chain_01_Link.glb 18512 c1619093371ffb4d85f801ff8e154894dd6bd374e84dae8b40430dbcf46f9b0b [Owner-approved staging]
Chain_02_Link.glb 31184 6ca424c075195e12e750322cbf1adada512d6730079c485fd1bca19bd1ee8acf [Owner-approved staging]
Base_04_LobsterClasp.glb 102988 fc0cd8404c7e204af5d861334f8e04a6995f92cca148f9fb9638aa130b7f73db [Owner-approved staging]
Charm_04_Lichera_F_DarkGalaxy.glb 159864 08d7ef061ae07b1ae1861bfb7ed6fcafca8216ac860550e05ea3095df05e04c0 [Owner-approved staging]
Charm_04_Lichera_K_MysticVeil.glb 369220 c59f1e14edb9ff8d0ab5980762dcd3b012633b1c3ce6cc17470738974ae1f752 [Owner-approved staging]
Charm_04_Lichera_K_VioletAllure.glb 113672 fc01dfa6ab4650793703677288fc2c581af0f9285f2de77810657a1333e11918 [Owner-approved staging]
Charm_04_Lichera_O_DreamyCloud.glb 181128 efa19db0ce4e7e82baa9af180706b367d7c3332e52ecc49e6116236734f5643d [Owner-approved staging]
Connector_01_10mm.glb 32944 cfc4c1f008ca67518e94b67c9548661fad98602442f9d19268110b67e3bac1db [Owner-approved staging]
Connector_01_6mm.glb 32948 2749ab81670557d69b09fc00adaf47fd617c8d23f6d861e456fc2c4ca1917742 [Owner-approved staging]
Connector_02_Figure8.glb 59796 28603d562e85e1582a61f7c09a41a7591935ab8d3c36947122d975df98db89fb [Owner-approved staging]
Connector_03_SplitRing.glb 85340 abf9a617cd2bebb8fbb2ee2c5ae1307cdc6fdcd45b61d0ed0dcc3491a0855a74 [Owner-approved staging]
All 17 GLBs match their pins and source bytes. All 19 inventory pins match. Detached inventory mode 0444.
[exit 0]
```
