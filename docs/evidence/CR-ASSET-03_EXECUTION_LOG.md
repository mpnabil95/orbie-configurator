# CR-ASSET-03 execution log

## Controlled build

Preflight on main at 2e10fb8 (tag cr-asset-02-paket1). Node v22.16.0 and npm 10.9.2. Before writes, `git branch --show-current`, `git rev-parse --short HEAD` and `git status --short` returned main, 2e10fb8 and empty output respectively, all exit 0. Staged link sizes and SHA-256 matched the authorized values below. The final status transcript lists every addition, modification and deletion including this log. The three removed monoliths remain archived in the baseline tag.

Zero packages installed. CR-PHYS-01 (Rapier3D), WP-5, WP-6, WP-7 and WP-8 were outside this build. G-09 OPEN. MVP-D05 deferred. No git commit or git push.

## Integrity and calibration

Fixture 2.2.0 and catalog 1.2.0 map 10 products to 9 unique GLBs totaling 2,788,252 bytes. The 11 detached files include both JSONs and total 2,834,832 bytes. Inventory mode 0444 restored. Inventory SHA-256 62be2598c43364a1ff42e91cdcc7bf2e94a7a2371ce1bc7664bf0fa9029451ed (3,750 bytes). All 13 production domain modules passed the purity scan.

| File | Bytes | SHA-256 | Byte comparison passed against |
|---|---:|---|---|
| Base_01.glb | 616344 | 88422e11a447f3afb0a8da7e0e2cbb1ac65d5a5bfd20ef2c8195234014774a5f | 2e10fb8 |
| Base_02.glb | 521108 | 0132cbba10092da57ed77a9575674a627cdeb974826c277a0afa65c220720bb9 | 2e10fb8 |
| Base_03.glb | 837372 | 7f5e4322ab0237bc8ae84ec1ca1ae4e0f98d0389627456d6a36d625334b5d3c3 | 2e10fb8 |
| Connector_01.glb | 175204 | 2298f445df597a47a5ef1b468fb7f95458d4a1586067b46204d677c3f08ea4f9 | 2e10fb8 |
| Charm_01.glb | 79712 | 56847f3cb60731a6d7d72d7e699c0f3561a9a7455148fd02ad21439b1d89e0ec | 2e10fb8 |
| Charm_02.glb | 324940 | 2c3c100cbb4db546fcbfeb11f9795897a88d8771c974bab6efe59a25487b9440 | 2e10fb8 |
| Charm_03.glb | 183876 | ad8d56ed0d3c0cc3fe176e4ead8ac983be07e64647a04d5df3e7700d4aa583b0 | 2e10fb8 |
| Chain_01_Link.glb | 18512 | c1619093371ffb4d85f801ff8e154894dd6bd374e84dae8b40430dbcf46f9b0b | staging |
| Chain_02_Link.glb | 31184 | 6ca424c075195e12e750322cbf1adada512d6730079c485fd1bca19bd1ee8acf | staging |
| FO-01_Controlled_Reference_Fixture_v1.0.0.zip | 29780 | 5e67be37077735517a7d3f25f7492bbd2d4fa1ef596c1b91bc03d757eaa0315a | 2e10fb8 |

| Base | lower-eye Y at X=Z=0 | Y yaw |
|---|---:|---:|
| Star | −0.086709 | +45° |
| Round | −0.082930 | +45° |
| Heart | −0.161764 | +65° |

| Links | Pitch | Alternating yaw | Top / bottom Y | Top / bottom ring yaw |
|---|---:|---|---|---|
| 14 metal | 0.034230791462 | 0° / 34° | +0.246612145 / −0.246757145 | −20° / +79° |
| 19 metal | 0.035833349389 | 0° / 34° | +0.346612145 / −0.346757145 | −20° / +45° |
| 4 plastic | 0.052000003556 | 0° / 90° | +0.113101005 / −0.113136005 | +45° / +45° |

The real-GLB audit used the provider, resolver and presentation poses with bounding-box pruning and triangle separating axes. A deliberately overlapping pair served as a positive control. All nine structural assemblies had zero triangle crossings between distinct parts. Each of 41 slots was exercised with all three charms, direct and bridged (123 + 123). Zero crossings were detected against the chain links and end rings, or between the side connector and bridged charm. These are digital reference poses for individual attachments. Arbitrary simultaneous decoration combinations and physical fit are outside this audit.

## Automated coverage

- Domain 253 tests in 10 files, data 9 in 1, scene 40 in 5, app 9 in 3. Total 311/311 in 19 files. geometryAudit.test.ts runs the full matrix in one test. designHistory.test.ts contains four tests.
- The 55 anchors comprise 11 structural, 41 slots and 3 decorative anchors. Strict chainLinks checks cover missing and misplaced metadata, invalid pitch/yaw, sequence, slot bijection and asset mapping. Occupancy and swapChain use declaration order across link-XX and link-XX-left/right, retain surviving IDs, fill gaps and reject overflow atomically. The four-instance starter derives Rp 2.990. Tree limits remain 32 instances and depth 12.
- Saved-Design v3 keeps 7/3/5 keys. Parsing and restoring 2.0.0/1.0.0 and 2.1.0/1.1.0 return WP3-IDENTITY-MISMATCH. Failed restores preserve lastValidState by reference.
- Manifest joint rotations apply once, including nested chain inheritance. Both WP4-TR-03 synthetic quaternion oracles use the original isolated joint frame. WP4-SC-06 passed. Leases share geometry across lengths and own per-instance material sets. Silhouette tests cover borrowed geometry, PBR preservation, picking and disposal. Capture tests cover try/finally restoration on success, readback failure and context loss.
- WP4-SC-05 exercises pointer pan and zoomToCursor wheel input on one OrbitControls instance, in-place Orbit/Pan mappings, reset of camera position and target, invalidation and identical serialized v3. The canvas uses demand rendering. History tests cover the 50-step bound, bridge and cascade operations, redo retention on failure and no-op, selection reconciliation, shortcut mapping and editable focus including select.
- During development the old fixture oracles failed, a bridged charm angle check caught excess lean and typecheck flagged an inferred override map. These were corrected before the final runs. Vite emitted the chunk-size warning reproduced below.

## PENDING OWNER LIVE BROWSER CHECK

Use [the engineering preview](http://localhost:4173/?wp4-preview=1) after starting the built preview with `npm run preview`.

- [ ] Inspect Heart +65° and Star/Round +45° across all nine combinations, including the first plastic link.
- [ ] Inspect 14/19/4 individual links, both end rings, direct and bridged charms and left/right plastic slots.
- [ ] Compare Selected component dots and All dots on the 19-link chain and select overlapping targets by label.
- [ ] Verify Orbit, right drag, Shift+drag, Pan / Drag View, cursor zoom and Reset view.
- [ ] Verify Undo/Redo buttons, keyboard shortcuts, dropdown safety and selection after navigation.
- [ ] Check Silhouette Outline, Renderer info and Capture PNG with helpers hidden and restored.
- [ ] Check [BootstrapView](http://localhost:4173/) for the current identities, file counts and simulated starter total.

## Final command results

| Command | Exit | Observation |
|---|---:|---|
| `npm run typecheck` | 0 | Typecheck passed |
| `npm run lint` | 0 | Zero warnings |
| `npm test` | 0 | 311/311 |
| `npm run test:bootstrap` | 0 | 2/2 isolated test files |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | 8/8 subtests |
| `npm run build` | 0 | Built with chunk-size warning |
| `git status --short` | 0 | Bounded list below |
| `git diff --stat` | 0 | 30 tracked files |
| `git diff --check` | 0 | Clean |
| `git diff --exit-code -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source` | 0 | No protected-path changes |

The supplementary byte comparison and per-file count commands also exited 0. The table above reports the byte comparison output.

```sh
python3 - <<'PY'
import hashlib, json, subprocess
from pathlib import Path
path=Path('src/data/fixtures/real-assets-v1/detached-checksums-wp1.json')
assert path.stat().st_mode & 0o777 == 0o444
files=json.loads(path.read_bytes())['files']
assert len(files)==11
for e in files:
 p=Path(e['repoTargetPath'])
 b=p.read_bytes()
 assert len(b)==e['bytes'] and hashlib.sha256(b).hexdigest()==e['sha256']
 if e['role']!='glb':continue
 if p.name.endswith('_Link.glb'):
  assert b==(Path.home()/'Projects/orbie-single-link-staging'/p.name).read_bytes()
  source='staging'
 else:
  assert b==subprocess.check_output(['git','show','2e10fb8:'+str(p)])
  source='2e10fb8'
 print('|',p.name,'|',len(b),'|',e['sha256'],'|',source,'|')
for p in Path('src/data/fixtures/source').glob('FO-01*.zip'):
 assert p.read_bytes()==subprocess.check_output(['git','show','2e10fb8:'+str(p)])
 print('|',p.name,'|',p.stat().st_size,'|',hashlib.sha256(p.read_bytes()).hexdigest(),'| 2e10fb8 |')
PY
```

## Command output

```text
$ npm run typecheck

> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit
```

```text
$ npm run lint

> 3d-diy-charm-configurator@0.1.0 lint
> eslint . --max-warnings=0
```

```text
$ npm test

> 3d-diy-charm-configurator@0.1.0 test
> vitest run


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator


 Test Files  19 passed (19)
      Tests  311 passed (311)
   Start at  11:00:33
   Duration  13.71s (tests 66%, transform 20%, import 12%, worker 2%)
```

```text
$ npm run test:bootstrap

> 3d-diy-charm-configurator@0.1.0 test:bootstrap
> node --test tests/bootstrap/*.test.mjs

TAP version 13
# Subtest: tests/bootstrap/scaffold.test.mjs
ok 1 - tests/bootstrap/scaffold.test.mjs
  ---
  duration_ms: 145.292244
  type: 'test'
  ...
# Subtest: tests/bootstrap/wp1-integrity.test.mjs
ok 2 - tests/bootstrap/wp1-integrity.test.mjs
  ---
  duration_ms: 158.586187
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
# duration_ms 198.857498
```

```text
$ node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs
TAP version 13
# Subtest: WP-0 repository contains the required scaffold boundaries
ok 1 - WP-0 repository contains the required scaffold boundaries
  ---
  duration_ms: 5.375362
  type: 'test'
  ...
# Subtest: direct dependencies are exact-pinned
ok 2 - direct dependencies are exact-pinned
  ---
  duration_ms: 1.154307
  type: 'test'
  ...
# Subtest: staged FO-01 source artifact matches the controlled release hash
ok 3 - staged FO-01 source artifact matches the controlled release hash
  ---
  duration_ms: 2.536219
  type: 'test'
  ...
# Subtest: WP1-01 detached inventory file is pinned (size + SHA-256)
ok 4 - WP1-01 detached inventory file is pinned (size + SHA-256)
  ---
  duration_ms: 1.161314
  type: 'test'
  ...
# Subtest: WP1-01 all 11 staged files match detached sizes and SHA-256
ok 5 - WP1-01 all 11 staged files match detached sizes and SHA-256
  ---
  duration_ms: 16.719795
  type: 'test'
  ...
# Subtest: WP1-08 FO-01 ZIP preserved untouched as historical provenance
ok 6 - WP1-08 FO-01 ZIP preserved untouched as historical provenance
  ---
  duration_ms: 0.90838
  type: 'test'
  ...
# Subtest: WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
ok 7 - WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
  ---
  duration_ms: 1.298907
  type: 'test'
  ...
# Subtest: WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
ok 8 - WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
  ---
  duration_ms: 4.506149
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
# duration_ms 140.817995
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
dist/assets/real-assets-v1_manifest-_1RRQOd9.json     45.14 kB │ gzip:   4.21 kB
dist/assets/index-DYT200LY.css                         2.09 kB │ gzip:   0.92 kB
dist/assets/index-BsHaZRBP.js                        262.54 kB │ gzip:  81.12 kB
dist/assets/Wp4Preview-CsGndq-D.js                 1,016.21 kB │ gzip: 271.18 kB

[plugin builtin:vite-reporter] 
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 716ms
```

```text
$ git status --short
 D public/assets/glb/Chain_01_50mm.glb
 D public/assets/glb/Chain_01_70mm.glb
 D public/assets/glb/Chain_02.glb
 M src/app/App.test.tsx
 M src/app/Wp4Preview.tsx
 M src/data/fixtures/real-assets-v1/detached-checksums-wp1.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json
 M src/data/integrity/detachedChecksums.ts
 M src/data/loaders/controlledDataLoader.test.ts
 M src/data/loaders/controlledDataLoader.ts
 M src/domain/catalogProjection.test.ts
 M src/domain/controlledData.ts
 M src/domain/occupancy.test.ts
 M src/domain/occupancy.ts
 M src/domain/savedDesignParser.test.ts
 M src/domain/savedDesignRestore.test.ts
 M src/domain/semanticCommands.test.ts
 M src/domain/semanticCommands.ts
 M src/domain/semanticGraph.test.ts
 M src/domain/validateControlledData.test.ts
 M src/domain/validateControlledData.ts
 M src/scene/SceneAdapter.test.tsx
 M src/scene/SceneAdapter.tsx
 M src/scene/assetProvider.test.ts
 M src/scene/assetProvider.ts
 M src/scene/presentationPoses.test.ts
 M src/scene/presentationPoses.ts
 M src/scene/resolveTransforms.test.ts
 M tests/bootstrap/wp1-integrity.test.mjs
?? docs/evidence/CR-ASSET-03_EXECUTION_LOG.md
?? public/assets/glb/Chain_01_Link.glb
?? public/assets/glb/Chain_02_Link.glb
?? src/app/designHistory.test.ts
?? src/app/designHistory.ts
?? src/scene/chainAssembly.ts
?? src/scene/geometryAudit.test.ts
?? src/scene/triangleAudit.testSupport.ts
```

```text
$ git diff --stat
 public/assets/glb/Chain_01_50mm.glb                | Bin 260096 -> 0 bytes
 public/assets/glb/Chain_01_70mm.glb                | Bin 363636 -> 0 bytes
 public/assets/glb/Chain_02.glb                     | Bin 646284 -> 0 bytes
 src/app/App.test.tsx                               |   8 +-
 src/app/Wp4Preview.tsx                             |  54 +-
 .../real-assets-v1/detached-checksums-wp1.json     |  60 +-
 .../real-assets-v1/real-assets-v1_manifest.json    | 865 ++++++++++++++++++---
 .../real-assets-v1/real-assets-v1_starter_v3.json  |   4 +-
 src/data/integrity/detachedChecksums.ts            |  24 +-
 src/data/loaders/controlledDataLoader.test.ts      |  16 +-
 src/data/loaders/controlledDataLoader.ts           |   9 +-
 src/domain/catalogProjection.test.ts               |   6 +-
 src/domain/controlledData.ts                       |  16 +-
 src/domain/occupancy.test.ts                       |  30 +-
 src/domain/occupancy.ts                            |  10 +-
 src/domain/savedDesignParser.test.ts               |   5 +
 src/domain/savedDesignRestore.test.ts              |   8 +
 src/domain/semanticCommands.test.ts                |  45 +-
 src/domain/semanticCommands.ts                     |  27 +-
 src/domain/semanticGraph.test.ts                   |   2 +-
 src/domain/validateControlledData.test.ts          |  27 +
 src/domain/validateControlledData.ts               |  68 +-
 src/scene/SceneAdapter.test.tsx                    |  39 +-
 src/scene/SceneAdapter.tsx                         |  49 +-
 src/scene/assetProvider.test.ts                    |  31 +-
 src/scene/assetProvider.ts                         |  25 +-
 src/scene/presentationPoses.test.ts                |  31 +-
 src/scene/presentationPoses.ts                     | 126 +--
 src/scene/resolveTransforms.test.ts                |  41 +-
 tests/bootstrap/wp1-integrity.test.mjs             |  20 +-
 30 files changed, 1228 insertions(+), 418 deletions(-)
```

```text
$ git diff --check

```

```text
$ git diff --exit-code -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/styles.css src/data/fixtures/source

```

```text
$ npm test -- --reporter=verbose | awk '/^ ✓ src\// {count[$2]++} /Test Files|Tests  / {print} END {for (file in count) print file,count[file]}'
 Test Files  19 passed (19)
      Tests  311 passed (311)
src/domain/savedDesignRestore.test.ts 46
src/domain/savedDesignSerializer.test.ts 21
src/domain/savedDesignParser.test.ts 94
src/app/foundationStatus.test.ts 2
src/domain/d08Compatibility.test.ts 6
src/scene/geometryAudit.test.ts 1
src/scene/presentationPoses.test.ts 5
src/app/App.test.tsx 3
src/domain/occupancy.test.ts 5
src/scene/SceneAdapter.test.tsx 8
src/domain/catalogProjection.test.ts 6
src/domain/semanticGraph.test.ts 13
src/scene/assetProvider.test.ts 5
src/domain/semanticCommands.test.ts 25
src/scene/resolveTransforms.test.ts 21
src/app/designHistory.test.ts 4
src/data/loaders/controlledDataLoader.test.ts 9
src/domain/simulatedPricing.test.ts 4
src/domain/validateControlledData.test.ts 33
```
