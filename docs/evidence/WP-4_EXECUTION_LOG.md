# ORBIÉ WP-4 execution log · 20 December 2026

ChatGPT Desktop Codex ran the Owner-authorized WP-4 build on main at c049bcd with Node v22.16.0 and npm 10.9.2. The initial branch check returned main and the initial short status was empty. Automated checks passed. Architect review and Owner live verification remain open.

## Commands and observations

| Command | Exit | Observed result |
|---|---:|---|
| `git branch --show-current` | 0 | main |
| `git log -1 --oneline` | 0 | c049bcd docs: sync repository baseline and agent instructions after WP-2/WP-3 acceptance |
| `node -v` / `npm -v` | 0 | v22.16.0 / 10.9.2 |
| `npm run typecheck` | 0 | tsc --noEmit, no diagnostics |
| `npm run lint` | 0 | eslint . --max-warnings=0, no diagnostics |
| `npm test` | 0 | Vitest 5.1.2, 277/277 tests in 16/16 files, 1.52 s |
| `npm test -- src/domain src/app src/data` | 0 | Existing 240/240 in 13/13 files, including the three App tests |
| `npm test -- src/scene` | 0 | WP-4 37/37 in 3/3 files |
| `npm run test:bootstrap` | 0 | TAP reported 2/2 test files passing |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | 8/8 individual checks passed, including detached inventory, staged bytes, provenance and purity |
| `npm run build` | 0 | Typecheck and Vite 8.4.2 passed, 53 modules, 1.23 s. Entry JS 253.75 kB. Lazy Wp4Preview JS 1,009.47 kB (268.16 kB gzip) triggered the 500 kB chunk warning. |
| `git status --short` | 0 | Clean before writes. Pre-log-content audit below includes the reserved log path. |
| `git diff --stat` | 0 | src/app/App.tsx only, 7 insertions and 1 deletion. Untracked additions excluded by Git. |
| `git diff --check` | 0 | Empty output for tracked changes |
| `git diff --exit-code -- src/domain src/data public tests/bootstrap package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts src/app/App.test.tsx src/app/foundationStatus.ts src/app/foundationStatus.test.ts src/styles.css AGENTS.md README.md docs` | 0 | Empty output |

```text
 M src/app/App.tsx
?? docs/evidence/WP-4_EXECUTION_LOG.md
?? src/app/Wp4Preview.tsx
?? src/scene/SceneAdapter.test.tsx
?? src/scene/SceneAdapter.tsx
?? src/scene/assetProvider.test.ts
?? src/scene/assetProvider.ts
?? src/scene/resolveTransforms.test.ts
?? src/scene/resolveTransforms.ts
?? src/scene/sceneView.ts
```

## Expected versus observed

| ID | Expected | Actual automated evidence |
|---|---|---|
| WP4-TR-01 | Frozen starter with 3 structural groups, 2 links, 0 charms | PASS. Base, connector, chain origins [0,0,0], [0,-0.210,0], [0,-0.588,0]. |
| WP4-TR-02 | Resolve all base/chain pairs, independent first-link Adds and last declared slots | PASS. 27 first-link cases below. Heart base final mini-star Y values −0.748, −0.948, −0.513 on 50 mm, 70 mm and plastic at capacities 6, 8, 4. |
| WP4-TR-03 | Parent × parent anchor × inverse child anchor × offset and coincident positions | PASS. Both TEST-ONLY cases below passed quaternion, child origin and both anchor assertions. |
| WP4-TR-04 | Deterministic immutable output with caller inputs preserved | PASS. Shuffled arrays produced equal ordered results. Accepted ±0.0000005 norm drift produced unit outputs. Mutable inputs deep-equal before and after. Frozen tuples and map facade without set. |
| WP4-TR-05 | Structured atomic failure | PASS. Unknown product, endpoints, anchors, cycle, orphan, duplicate ID, identity mismatch, nonfinite position and invalid quaternions rejected. Failure contains diagnostics with no pose map. |
| WP4-SC-01 | Gate rendering on ready data and valid poses, project one group per instance | PASS in Node. Pending and invalid renders report status/error. Starter assembly has 3 groups. App SSR suite passed. App checks READY and browser query before rendering lazy preview. |
| WP4-SC-02 | Load 10 templates by catalog URL, normalize scale and depth, inspect optional nodes | PASS. Pinned GLTFLoader parsed real staged bytes via test URL adapter. All scales ×10, 29 OPTIONAL_NODE_MISSING diagnostics, synthetic matching/mismatching node checks passed. Crescent kept authored +90° X rotation and +0.014149593521946913 Z offset, depth center ≈0. Base 01 and Charm 01 Y centers ≈0.01308516 and 0.02296401. |
| WP4-SC-03 | Isolated per-instance tinting with catalog PBR values | PASS. 44/44 product-color combinations matched hex, metalness and roughness. Materials distinct, geometry shared. |
| WP4-SC-04 | Descendant picks return semantic IDs, actual hits outrank connector fallback | PASS with Three.js Raycaster and test meshes. Visible radius 0.05 proxy with transparent zero-opacity material, color/depth writes disabled. X=0.03 near miss selected connector, X=0.06 missed. Farther base mesh won over nearer proxy. |
| WP4-SC-05 | View-only controls and selection, reset excludes helpers | PASS in Node. Proxy and oversized helper excluded from bounds. Emissive selection, camera movement and reset preserved all seven serialized fields. Reset position error below 1e-9. Demand invalidation and controls interaction require live verification. |
| WP4-SC-06 | Renderer-independent pure resolver | PASS. Dedicated static source check restricts imports to the pure domain and scans prohibited tokens. Existing bootstrap domain scan passed. |
| WP4-SC-07 | Release owned resources deterministically | PASS in Node. Material release once per lease, shared geometry retained until last release on close, proxy geometry/material disposed once, late preload and failed load rejected. Real GPU counters pending. |
| WP4-SC-08 | Reconciliation and stable identity through Add, Remove, SwapBase, SwapChain, SetInstanceColor | PASS. Group IDs equaled committed IDs at each step, original group references retained, old visual descendants and removed charm detached. Four replaced/removed leases released before teardown, seven total after teardown. |
| WP4-CAP-01 | Ready viewport returns a decodable nonblank PNG synchronously, unavailable states return null and v3 is preserved | PASS for mocked render-before-readback, image/png argument, loading, context loss, read failure, teardown and v3 comparison. Real PNG decoding and content pending live check. |

## real-assets-v1@1.0.0 numeric oracles

Positions are scene units. Origin X and Z are zero, base Y is zero, and each world quaternion is [0,0,0,1]. Each row gives expected Y values and the result of comparing the actual resolver outputs to all listed values. Each charm is added separately to link-01. Link Y is checked from the resolved child plus its manifest bail. Numeric PASS means absolute component error below 1e-9. Rounded values describe the assertions, not raw floating-point dumps.

| Base | Chain | Connector | Chain origin | Link | Charm 01 | Charm 02 | Charm 03 | Actual |
|---|---|---:|---:|---:|---:|---:|---:|---|
| Star | 50 mm | -.163 | -.441 | -.266 | -.441 | -.366 | -.326 | PASS all |
| Star | 70 mm | -.163 | -.541 | -.281 | -.456 | -.381 | -.341 | PASS all |
| Star | Plastic | -.163 | -.316 | -.226 | -.401 | -.326 | -.286 | PASS all |
| Round | 50 mm | -.128 | -.406 | -.231 | -.406 | -.331 | -.291 | PASS all |
| Round | 70 mm | -.128 | -.506 | -.246 | -.421 | -.346 | -.306 | PASS all |
| Round | Plastic | -.128 | -.281 | -.191 | -.366 | -.291 | -.251 | PASS all |
| Heart | 50 mm | -.210 | -.488 | -.313 | -.488 | -.413 | -.373 | PASS all |
| Heart | 70 mm | -.210 | -.588 | -.328 | -.503 | -.428 | -.388 | PASS all |
| Heart | Plastic | -.210 | -.363 | -.273 | -.448 | -.373 | -.333 | PASS all |

TEST-ONLY inputs use parent origin [0.32,-0.41,0.27], parent anchor [0.14,0.09,-0.06], child anchor [-0.05,0.11,0.08]. Rotations listed in parent, parent anchor, child anchor, offset order. Expected quaternions use XYZW with equivalent sign accepted.

| Case | Expected child quaternion | Expected child origin | Expected common anchor | Actual |
|---|---|---|---|---|
| A · Z30°, X20°, Y−15°, Z10° | [.147225763308,.156486066547,.355241242407,.909747407409] | [.466060004683,-.292368394936,.086683633820] | [.396243556530,-.262057713659,.210000000000] | PASS within 1e-9 including both anchors |
| B · Y−45°, Z25°, X35°, Y12° | [-.356497384248,-.326853986202,.041324045924,.874281653677] | [.530959711087,-.434106832743,.382640352936] | [.461421356237,-.320000000000,.326568542495] | PASS within 1e-9 including both anchors |

## Owner live verification

**PENDING OWNER LIVE BROWSER CHECK** at http://localhost:4173/?wp4-preview=1 after `npm run preview`. No GUI browser or GPU readings were taken during this build.

- Verify / shows the bootstrap only. Check the opt-in starter, visual alignment, crescent orientation, all swaps, colors and charm additions/removals.
- Pick the connector and neighboring parts from front and oblique views. Check stable selection, orbit, zoom, reset framing and demand redraws.
- Use Renderer info after warm-up and repeated operation cycles. Record browser, GPU and actual counter samples. No FPS or leak threshold was inferred.
- Use Capture and verify a decodable, nonblank image of the current viewport.

WP-5–WP-8 NOT implemented. G-09 OPEN. MVP-D05 deferred. INITIAL_ESTIMATE_FROM_MM_DIMENSIONS retained for digital reference only. Zero new npm dependencies, zero package installs, no git commit or git push. Owner acceptance pending.
