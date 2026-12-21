# ORBIÉ · CR-ASSET-02 Paket 1 execution log

20 December 2026 WIB · Architect audit and Owner live verification pending

## Baseline and scope

The initial safety check passed. `git branch --show-current` returned `main`, `git rev-parse HEAD` returned `c049bcda4905bbe1068694fd016c28d473c520ad` (c049bcd), and `git status --short -uall` listed only the existing WP-4 changes. Those were the modified App.tsx, untracked Wp4Preview.tsx, WP-4_EXECUTION_LOG.md and seven scene files. All three commands exited 0. Node v22.16.0 and npm 10.9.2 came from `node -v` and `npm -v` (exit 0).

The status transcript below is the bounded file list. App.tsx and WP-4_EXECUTION_LOG.md were inherited untouched. The new files are presentationPoses.ts, its test and this log. The status sample includes this log's reserved path before final text entry. The tracked diff omits all untracked paths.

Paket 2 (CR-PHYS-01 Rapier3D), WP-5, WP-6, WP-7 and WP-8 NOT implemented. G-09 OPEN. MVP-D05 deferred. Zero package installs, zero GLB edits, no git commit or git push. The default route retains the READY-gated lazy preview import. App.test.tsx exercises Node SSR of the bootstrap states.

## Verification

| Command | Exit | Final observation |
|---|---:|---|
| `npm run typecheck` | 0 | TypeScript passed without diagnostics |
| `npm run lint` | 0 | ESLint passed with zero warnings |
| `npm test` | 0 | Vitest 5.1.2 passed 291/291 tests in 17/17 files |
| `npm run test:bootstrap` | 0 | TAP passed 2/2 files |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | TAP passed 8/8 checks, zero skipped |
| `npm run build` | 0 | Vite 8.4.2 built 55 modules in 881 ms. Lazy Wp4Preview 1,014.48 kB (270.36 kB gzip) exceeded the 500 kB warning threshold. |
| `git status --short` | 0 | 25 modified and 12 untracked paths including the reserved log path |
| `git diff --stat` | 0 | 25 tracked files changed, 668 insertions, 570 deletions |
| `git diff --check` | 0 | Empty output |
| `git diff --exit-code -- public/assets/glb package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts` | 0 | Empty output |
| `git diff --exit-code -- src/styles.css` | 0 | Empty output |

The per-file reporter run `npm test -- --reporter=default --printConsoleTrace=false --reporter=dot` exited 0. Both reporters counted the same 291 tests once.

| Layer | Files | Passed |
|---|---:|---:|
| Domain WP-1 projection and validation | 2 | 26 |
| Domain WP-2 graph, commands, occupancy, D08 and pricing | 5 | 53 |
| Domain WP-3 parser, serializer and restore | 3 | 158 |
| Data loader | 1 | 6 |
| App and foundation | 2 | 5 |
| Scene resolver, provider, presentation and adapter | 4 | 43 |
| Total | 17 | 291 |

During development, the first combined run found a missing pose binding (typecheck exit 2, lint exit 1) and four stale assertions or ID factories (273/277 tests, exit 1). The corrected run and the final run passed. The inventory was read-only on disk. After the first write failed, owner write access was enabled just for its authorized update and mode 0444 restored. An initial Node child-process audit returned EPERM. The independent Git-to-Python comparison below succeeded.

## Controlled data and assembly

Fixture `bag-charm-real-asset-starter@2.1.0`, catalog `real-assets-v1@1.1.0`, schema 3. The loader verified 12 files totaling 4,040,957 bytes. All 10 products are selectable with 32 anchors, 16 color tokens, 44 product-color pairs and two compatibility rules. ASSET-STAGE-01 provenance is preserved.

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| Manifest | 30951 | `1f9ec27d4430d6b34db29859ff35e2c0d00e6685cde496c85b6302cd1dd1a209` |
| Starter | 1434 | `72ba244fdaf58abd35c84fe4feea0a0cc3c505e245678ada04d0d8c30c26f6d2` |
| Detached inventory | 4194 | `215165fc9cf4554e7b419209adf53f98601be49fbb2fe218629fe0cc74240110` |

The starter orders instance-base (heart, hitam), instance-connector-top (abu-abu), instance-chain (70 mm, silver) and instance-connector-bottom (abu-abu). The joints lower-eye → inner, outer → top-end and bottom-end → inner use [0,0,0,1]. Zero charms. Derived simulated total Rp 2.990 = 2,500 + 70 + 350 + 70.

- Tests cover exact 7/3/5 emission and branched round-trip. The old 2.0.0/1.0.0 starter returns WP3-IDENTITY-MISMATCH and retains lastValidState by reference.
- Validation and restore exercise depth 12 from root depth 0 and 32 total instances at the boundary and beyond, cycles, orphans, port direction and occupancy on both endpoints. The selector accounts for both bridge levels. The wrapper tries the attached starter bottom ring before ascending links.
- Manual rings and atomic grey auto-bridges add Rp 70 per ring. Duplicate second IDs reject the operation. Nested chain swaps retain both ends and surviving slots, remap displaced branches in order and reject overflow. Default removal requires a leaf. Only the root is protected against explicit subtree removal. The preview requests confirmation for branches.
- D08 retains four fixture outcomes. Unsupported capabilities cover physical-fit-or-load-claim, freeform-editing, cloud-sync and commerce. Anchor picking and branching are supported. Bootstrap purity checks covered all 13 production domain modules. WP4-SC-06 checks the renderer-independent resolver.

## WP-4 calibration and interaction

Positions use scene units after ×10 normalization and authored transforms. The immutable rest pose map feeds a separate display pose map shared by descendants and snap-dots. The top ring uses +45° yaw. Metal tops remain at Y 0.25 and 0.35. Bottom ports use −0.242 and −0.342 with +25° relative ring yaw. Plastic uses Y 0.110, 0.078, 0.026, −0.026, −0.078, −0.110 in port order, −73° starter yaw and +62° relative bottom-ring yaw.

Double Starburst pivots −12.262979° around [−0.034,0.180,0] in Z and shifts +0.034 X to [0,0.180,0]. Crescent keeps authored +90° X and +0.014149593521946913 Z with bail [0.010505372,0.094,0]. Mini Star uses [0,0.038,0]. Bottom charms hang vertically. All 18 approved link poses use 45° ring lean and 12° side charm lean.

An in-memory Node ESM mesh probe used GLTFLoader, transformed triangles, bounding-box pruning and triangle edge intersections. Initial side rings cleared their chains, while some charm bodies and bails intersected. Calibrated direct rim positions and ring-relative bail adjustments are in presentationPoses.ts. Final probes exited 0. Each of 54 isolated bridge cases (18 ports × 3 charms) returned zero chain/ring, ring/charm and chain/charm triangle crossings. All 54 direct side cases returned zero chain/charm crossings. These samples cover isolated joints. Visual engagement, adjacent branches and arbitrary assemblies still require review. Digital reference only.

Adapter tests cover independent connector proxies of radius 0.05, mesh priority, snap-dot ray hits, bounds exclusion, PBR preservation, non-pickable back-face hulls, borrowed geometry and owned material disposal. Mocked PNG readback verifies both helpers hidden and original visibility restored in finally on success, failure and lost context. GPU rendering and native confirmation require live review.

## PENDING OWNER LIVE BROWSER CHECK

Use `npm run preview` and open http://localhost:4173/?wp4-preview=1. No live browser or GPU measurements were taken in this build.

- [ ] Check / bootstrap and preview starter total. Inspect front, side and oblique views of all three chains and all three charms at side and bottom joints. Check seating, separation and neighboring branches.
- [ ] Select a black base, chain and individual rings. Inspect silhouette, color fidelity and independent recoloring.
- [ ] Pick free dots on base, chains and connectors. Attach manual connectors, charms and branching chains. Exercise + Charm with Jump Ring and verify totals.
- [ ] Swap a nested chain, remove a leaf, cancel and confirm branch removal. Verify base protection.
- [ ] Orbit, zoom and Reset view. Sample Renderer info after warm-up and repeated edits.
- [ ] Capture PNG. Verify a decodable, nonblank viewport without dots or outline and immediate helper restoration.

## Independent baseline comparison

```sh
git show c049bcd:src/data/fixtures/real-assets-v1/detached-checksums-wp1.json | python3 -B -c 'import hashlib,json,pathlib,sys
base=json.load(sys.stdin)
current=json.loads(pathlib.Path("src/data/fixtures/real-assets-v1/detached-checksums-wp1.json").read_bytes())
assert base["files"][2:]==current["files"][2:]
for f in base["files"][2:]:
 data=pathlib.Path(f["repoTargetPath"]).read_bytes()
 assert len(data)==f["bytes"] and hashlib.sha256(data).hexdigest()==f["sha256"]
print(len(base["files"][2:]),"matching GLBs",base["totalGlbBytes"],"bytes")
print(sum(not p.name.endswith(".test.ts") for p in pathlib.Path("src/domain").glob("*.ts")),"production modules")'
```

Exit 0.

```text
10 matching GLBs 4008572 bytes
13 production modules
```

## Final command transcript

```text
$ npm run typecheck

> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit

$ npm run lint

> 3d-diy-charm-configurator@0.1.0 lint
> eslint . --max-warnings=0

$ npm test

> 3d-diy-charm-configurator@0.1.0 test
> vitest run


 RUN  v5.1.2 /home/nabil/Projects/orbie-verify/3d-diy-charm-configurator


 Test Files  17 passed (17)
      Tests  291 passed (291)
   Start at  20:19:48
   Duration  1.53s (transform 48%, import 25%, tests 23%, worker 3%)

$ npm run test:bootstrap

> 3d-diy-charm-configurator@0.1.0 test:bootstrap
> node --test tests/bootstrap/*.test.mjs

TAP version 13
# Subtest: tests/bootstrap/scaffold.test.mjs
ok 1 - tests/bootstrap/scaffold.test.mjs
  ---
  duration_ms: 130.36634
  type: 'test'
  ...
# Subtest: tests/bootstrap/wp1-integrity.test.mjs
ok 2 - tests/bootstrap/wp1-integrity.test.mjs
  ---
  duration_ms: 146.903983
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
# duration_ms 177.604284

$ node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs
TAP version 13
# Subtest: WP-0 repository contains the required scaffold boundaries
ok 1 - WP-0 repository contains the required scaffold boundaries
  ---
  duration_ms: 3.291699
  type: 'test'
  ...
# Subtest: direct dependencies are exact-pinned
ok 2 - direct dependencies are exact-pinned
  ---
  duration_ms: 0.672781
  type: 'test'
  ...
# Subtest: staged FO-01 source artifact matches the controlled release hash
ok 3 - staged FO-01 source artifact matches the controlled release hash
  ---
  duration_ms: 1.599657
  type: 'test'
  ...
# Subtest: WP1-01 detached inventory file is pinned (size + SHA-256)
ok 4 - WP1-01 detached inventory file is pinned (size + SHA-256)
  ---
  duration_ms: 0.573112
  type: 'test'
  ...
# Subtest: WP1-01 all 12 staged files match detached sizes and SHA-256
ok 5 - WP1-01 all 12 staged files match detached sizes and SHA-256
  ---
  duration_ms: 16.178045
  type: 'test'
  ...
# Subtest: WP1-08 FO-01 ZIP preserved untouched as historical provenance
ok 6 - WP1-08 FO-01 ZIP preserved untouched as historical provenance
  ---
  duration_ms: 1.045849
  type: 'test'
  ...
# Subtest: WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
ok 7 - WP1-08 historical heavy Chain_01 backups are NOT staged into the repo
  ---
  duration_ms: 2.249877
  type: 'test'
  ...
# Subtest: WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
ok 8 - WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)
  ---
  duration_ms: 6.449298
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
# duration_ms 121.565554

$ npm run build

> 3d-diy-charm-configurator@0.1.0 build
> npm run typecheck && vite build


> 3d-diy-charm-configurator@0.1.0 typecheck
> tsc --noEmit

vite v8.4.2 building client environment for production...
transforming...
✓ 55 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                        0.61 kB │ gzip:   0.36 kB
dist/assets/detached-checksums-wp1-D-WO-wz3.json       4.19 kB │ gzip:   1.21 kB
dist/assets/real-assets-v1_manifest-BhUgJ2sl.json     30.95 kB │ gzip:   3.21 kB
dist/assets/index-DYT200LY.css                         2.09 kB │ gzip:   0.92 kB
dist/assets/index-CjB0awnm.js                        255.07 kB │ gzip:  78.60 kB
dist/assets/Wp4Preview-DzYrpaDa.js                 1,014.48 kB │ gzip: 270.36 kB

[plugin builtin:vite-reporter] 
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 881ms

$ git status --short
 M src/app/App.test.tsx
 M src/app/App.tsx
 M src/data/fixtures/real-assets-v1/detached-checksums-wp1.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json
 M src/data/integrity/detachedChecksums.ts
 M src/data/loaders/controlledDataLoader.test.ts
 M src/domain/catalogProjection.test.ts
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
 M src/domain/semanticState.ts
 M src/domain/simulatedPricing.test.ts
 M src/domain/validateControlledData.test.ts
 M src/domain/validateControlledData.ts
 M tests/bootstrap/wp1-integrity.test.mjs
?? docs/evidence/CR-ASSET-02_EXECUTION_LOG.md
?? docs/evidence/WP-4_EXECUTION_LOG.md
?? src/app/Wp4Preview.tsx
?? src/scene/SceneAdapter.test.tsx
?? src/scene/SceneAdapter.tsx
?? src/scene/assetProvider.test.ts
?? src/scene/assetProvider.ts
?? src/scene/presentationPoses.test.ts
?? src/scene/presentationPoses.ts
?? src/scene/resolveTransforms.test.ts
?? src/scene/resolveTransforms.ts
?? src/scene/sceneView.ts

$ git diff --stat
 src/app/App.test.tsx                               |   9 +-
 src/app/App.tsx                                    |   8 +-
 .../real-assets-v1/detached-checksums-wp1.json     |  12 +-
 .../real-assets-v1/real-assets-v1_manifest.json    | 108 ++++--
 .../real-assets-v1/real-assets-v1_starter_v3.json  |  27 +-
 src/data/integrity/detachedChecksums.ts            |   4 +-
 src/data/loaders/controlledDataLoader.test.ts      |   4 +-
 src/domain/catalogProjection.test.ts               |  18 +-
 src/domain/controlledData.ts                       |  10 +-
 src/domain/d08Compatibility.test.ts                |   2 -
 src/domain/d08Compatibility.ts                     |   2 -
 src/domain/occupancy.test.ts                       |   7 +-
 src/domain/occupancy.ts                            |  46 ++-
 src/domain/savedDesignParser.test.ts               |   6 +-
 src/domain/savedDesignRestore.test.ts              |  28 +-
 src/domain/savedDesignSerializer.test.ts           |  20 +-
 src/domain/semanticCommands.test.ts                | 170 +++++++--
 src/domain/semanticCommands.ts                     | 240 ++++++-------
 src/domain/semanticGraph.test.ts                   |  23 +-
 src/domain/semanticGraph.ts                        | 380 ++++++---------------
 src/domain/semanticState.ts                        |   2 +
 src/domain/simulatedPricing.test.ts                |  22 +-
 src/domain/validateControlledData.test.ts          |  18 +-
 src/domain/validateControlledData.ts               |  70 ++--
 tests/bootstrap/wp1-integrity.test.mjs             |   2 +-
 25 files changed, 668 insertions(+), 570 deletions(-)

$ git diff --check


$ git diff --exit-code -- public/assets/glb package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts


$ git diff --exit-code -- src/styles.css

```
