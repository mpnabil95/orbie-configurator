# CR-STUDIO-01 controlled Build evidence

**Status: READY FOR OWNER LIVE BROWSER CHECK.** The work is uncommitted on `feat/cr-studio-01` at `05ba83f`, tagged `wp6-v1.0-accepted`. The controlled Fix Pass preserved the finalized fixture, starter, and detached inventory bytes listed below. No package installation, commit, or push was performed.

## Controlled release data

Fixture `2.4.0`, catalog `1.4.0`, Saved-Design schema 3, 18 selectable products and 74 anchors. The six-instance starter has five joints and zero chain slots. The eye pin uses the immediate Gold 6 mm ring finish.

| Starter component | Simulated IDR |
|---|---:|
| Gold Lobster Clasp | 1.500 |
| Gold 10 mm Jump Ring | 100 |
| Gold Split Ring | 1.000 |
| Gold Figure-8 | 500 |
| Gold 6 mm Jump Ring | 80 |
| LICHÉRA F Dark Galaxy | 5.000 |
| **Total** | **Rp 8.180** |

| File | Bytes | SHA-256 |
|---|---:|---|
| `real-assets-v1_starter_v3.json` | 2188 | `6b4d026f56a717b2bb40d4c69c374c5691467aa5f33fd02dba2f3f2c1a65acbe` |
| `real-assets-v1_manifest.json` | 62926 | `2e752889d4cf84817d8768bf1673907dc7f491c9d276ac2f33fcd5eebcf009fe` |
| `detached-checksums-wp1.json` | 6119 | `f85b26a21c7111dc88a1dda7927beca8e27da45ed6899709a2d354d0bb13aaaf` |

## Option 1 and geometry closure

The initial controlled Build had 20 triangle crossings, 65 missed aperture checks, and 0 orientation failures. The Fix Pass closed Groups A–D in the tested assemblies with **0 triangle crossings, 0 missed aperture checks, and 0 orientation failures**.

| Group | Closure and audit evidence |
|---|---|
| A — direct resin siblings | The pure domain permits one direct LICHÉRA K, O, or F per 10 mm host across `outer` and `outer-2`. The same rule drives availability, commands, graph validation, and v3 restore. On failure, restore keeps the last valid state by reference. The audit rejects all 16 ordered direct-resin pairs by both attach and semantic validation, and checks the other 209 direct pairs. It also checks all 64 combinations of the 16 visual pairs, both port directions, and both bridge sizes, plus every Auto case. Studio and the WP-4 preview display bilingual bridge guidance. |
| B — reciprocal apertures | At the dual lower-arc seats, a 60° relative yaw allows 10 mm and 6 mm children to thread both openings. The ordered matrix tests forward and reciprocal probes alongside actual mesh crossings. |
| C — Split Ring side drape | On the left-eye 10 mm host, the 6 mm child at `outer` uses 45° relative yaw and a 0.005 scene-unit rise along its seat axis. Both 6 mm children thread reciprocally and clear the starter F mesh on each side. |
| D — chain end-seats | In the displayed Split Ring frame, the lateral end-seat uses 62° radial bearing, a signed 0.008 scene-unit tangent offset, radial coordinate −0.0925, a −48° pitch, and 28° yaw on the right. The Figure-8 lower port uses 90° yaw with a 0.006 metal or 0.004 plastic rise. Both direct 4-Link Metal Extender joints and all 16 combinations of the four chain swaps pass on the Gold starter. The Figure-8 uses its lower aperture probe. |

The bridge charm bail offsets are calibrated by bridge size, host port, and visual pair, with forward-facing orientation and tilt at or below 12°. The Gold starter, mirrored Split Ring/Figure-8 assignment, 6 mm/F branch, single-port recentering, attachment-order determinism, and existing side-branch tilt progression pass the expanded audit. No additional attachment exclusions were introduced.

## Verification

| Command | Exit | Observed result |
|---|---:|---|
| `npm test -- src/scene/geometryAudit.test.ts` | 0 | 1/1 passed. 0 triangle crossings, 0 missed aperture checks, 0 orientation failures. |
| `npm test` | 0 | 436/436 tests passed across 29 files |
| `npm run test:bootstrap` | 0 | 2/2 isolated test files passed |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | 8/8, including the domain purity scan and inventory mode check |
| `npm run lint` | 0 | ESLint passed with `--max-warnings=0` |
| `npm run typecheck` | 0 | `tsc --noEmit` passed |
| `npm run build` | 0 | Vite built successfully with a chunk-size advisory |
| `git diff --check` | 0 | Empty output |
| `git diff --exit-code 05ba83f -- package.json package-lock.json public/assets/glb src/scene/resolveTransforms.ts src/data/fixtures/source tsconfig.json eslint.config.js vitest.config.ts vite.config.ts` | 0 | Empty output |
| Detached byte and mode verification | 0 | Mode `0444`, 19/19 entries verified, 17/17 GLB digests match baseline, and all three controlled JSONs match Fix Pass preflight |
| `git branch --show-current && git status --short` | 0 | `feat/cr-studio-01`, 52 modified files and 2 untracked additions |

## Follow-up — PreviewPanel layout

The fullscreen wrapper could shrink as a flex item in the height-constrained Studio column while its fixed-height stage and inner controls still occupied their full height. The following selectors could therefore begin inside the wrapper's visible content. The wrapper now keeps its full content height in normal mode. The toolbar, clipped 460–520 px stage, instance selector, Capture PNG and snap-dot actions, and anchor selector share a single column with 12 px gaps. Native fullscreen and the overlay use the viewport height with a flexible stage and keep the controls in that same column.

Browser verification at `http://localhost:4173/studio` measured 12 px between all rows at desktop and narrow widths. The normal stage measured 460 px in the narrow layout and 520 px at 1920 px. Native fullscreen resized its stage from 476 px to 256 px as the viewport narrowed in height, and exit restored the layout and toggle focus. With native fullscreen denied in a temporary test iframe, the overlay kept all controls within the viewport and Escape returned focus to the toggle. The test iframe was removed.

| Follow-up command | Exit | Result |
|---|---:|---|
| `npm run typecheck` | 0 | TypeScript passed |
| `npm run lint` | 0 | ESLint passed |
| `npm test` | 0 | 436/436 tests passed across 29 files |
| `npm run test:bootstrap` | 0 | 2/2 isolated test files passed |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | 8/8 bootstrap checks passed |
| `npm run build` | 0 | Build passed with the existing Vite chunk-size advisory |
| `git diff --check` | 0 | Empty output |
| `git diff --exit-code 05ba83f -- package.json package-lock.json public/assets/glb src/scene/resolveTransforms.ts src/data/fixtures/source tsconfig.json eslint.config.js vitest.config.ts vite.config.ts` | 0 | Empty output |

The diffs for `src/data/`, `src/domain/`, `src/scene/`, `public/`, `package*.json`, and `tests/bootstrap/` matched their preflight state.

## PENDING OWNER LIVE BROWSER CHECK

- [ ] In Beranda and Studio, verify the six-component Gold starter, Gold F eye pin, Rp 8.180 receipt and 0/0 chain slots.
- [ ] Attach one LICHÉRA resin charm and one hardware component to the two outputs of a 10 mm ring. Free the hardware port, select another resin charm, verify the bilingual direct-placement guidance, and attach it through Auto and an explicit bridge. Remove one output child and verify the remaining child recenters.
- [ ] Orbit, pan, and zoom before saving a slot. Compare its thumbnail to Reset View and verify the live camera stays put. Check that manual PNG capture uses the current view.
- [ ] Delete a leaf, then confirm a parent with descendants. Verify initial Cancel focus, exact count, and one-step undo after each deletion.
- [ ] Enter native fullscreen, resize, exit with Escape, and verify focus return. Force the fallback and verify its controls and fullscreen delete-shortcut guard.
- [ ] Load an existing `2.3.0 / 1.3.0` slot and verify it appears as Incompatible.

## Changed files

```text
docs/evidence/CR-STUDIO-01_EXECUTION_LOG.md
src/app/App.test.tsx
src/app/Wp4Preview.tsx
src/app/designHistory.test.ts
src/application/studioController.test.ts
src/application/studioController.ts
src/application/studioPersistenceController.test.ts
src/application/studioPersistenceController.ts
src/data/fixtures/real-assets-v1/detached-checksums-wp1.json
src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json
src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json
src/data/integrity/detachedChecksums.ts
src/data/loaders/controlledDataLoader.test.ts
src/domain/catalogProjection.test.ts
src/domain/controlledData.ts
src/domain/occupancy.test.ts
src/domain/occupancy.ts
src/domain/savedDesignParser.test.ts
src/domain/savedDesignRestore.test.ts
src/domain/savedDesignSerializer.test.ts
src/domain/semanticCommands.test.ts
src/domain/semanticCommands.ts
src/domain/semanticGraph.test.ts
src/domain/semanticGraph.ts
src/domain/simulatedPricing.test.ts
src/domain/validateControlledData.test.ts
src/domain/validateControlledData.ts
src/scene/SceneAdapter.test.tsx
src/scene/SceneAdapter.tsx
src/scene/assetProvider.test.ts
src/scene/geometryAudit.test.ts
src/scene/presentationPoses.test.ts
src/scene/presentationPoses.ts
src/scene/resolveTransforms.test.ts
src/scene/sceneView.ts
src/styles.css
src/test/chainAssemblyFixture.ts
src/ui/appShell.test.tsx
src/ui/components/beranda/GlbStageRenderer.tsx
src/ui/components/beranda/Interactive3DStage.tsx
src/ui/components/beranda/PricingSimulationSection.tsx
src/ui/components/beranda/showcaseCatalog.test.ts
src/ui/components/saved/PersistenceDialogs.tsx
src/ui/components/studio/InspectorPanel.tsx
src/ui/components/studio/PreviewPanel.tsx
src/ui/components/studio/StudioNotice.tsx
src/ui/components/studio/WorkspaceToolbar.tsx
src/ui/i18n/en.ts
src/ui/i18n/id.ts
src/ui/i18n/workspace.ts
src/ui/pages/Studio.tsx
src/ui/studio/captureThumbnail.test.ts
src/ui/studio/captureThumbnail.ts
tests/bootstrap/wp1-integrity.test.mjs
```
