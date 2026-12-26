# CR-LICHERA-AZ execution log

## Build authorization and preflight

- Base and feature-branch HEAD `4f7a37b`. Starting `main` was clean. `git checkout -b feat/lichera-az` exited 0 with the approved Git metadata permission. `main` still points to `4f7a37b`.
- Node `v22.16.0`, npm `10.9.2`.
- Ran `sha256sum -c SHA256SUMS_LICHERA_AZ.txt` in the external staging directory before copying. Exit 0, 44/44 checksums matched. Verified all 44 destination byte hashes against the same external list after copying.
- The four superseded GLBs were removed from the working tree. Their historical copies are present in `cr-studio-02`. The 13 retained GLBs retain the base inventory entries and exact bytes (2,927,064 bytes). The FO-01 ZIP is 29,780 bytes with SHA-256 `5e67be37077735517a7d3f25f7492bbd2d4fa1ef596c1b91bc03d757eaa0315a`.

## Detached inventory and backend handover

59 verified entries total **7,280,703 bytes**. The 44 GLBs total **5,615,944 bytes**, including 26 letters and five inclusions. The 11 WebPs total **1,394,258 bytes**. The remaining four entries are the controlled JSONs listed below. The detached inventory has its own bootstrap pin.

| File in `src/data/fixtures/real-assets-v1/` | Exact bytes | SHA-256 |
|---|---:|---|
| `real-assets-v1_manifest.json` | 152,154 | `553c5e302ffd6025c9f306877259ab2623f1911270dd109eea7af6b94c66bddf` |
| `real-assets-v1_starter_v3.json` | 2,188 | `742aa653b906315d30ee55e2f65856c172ffd0b3b4cad76d5548865050a51c5a` |
| `lichera_cavity_points.json` | 108,119 | `c486e6cd505c7cfa6d639368d82d6ffd50987e133215d2a4f1bcff60a508bd1c` |
| `lichera_design_recipes.json` | 8,040 | `745d65ee0b32727bb6d9075df3d1e91d9c05f291ab5aa707c7f340892418c006` |
| `detached-checksums-wp1.json` | 19,109 | `d857d6eb4997d12d7734083874104b35d2cc2ba282ea0707269d9e036b03d789` |

The backend handover for `MFSA01/orbie-api/docs/fixtures/` consists of the manifest, starter and detached inventory in the table. `GET /api/v1/catalog/active` returns `data.manifest`, `data.starterDesignV3`, `data.products` and `data.assets`. The versions are catalog `1.5.0` and fixture `2.5.0`. The IDs remain `real-assets-v1` and `bag-charm-real-asset-starter`.

- **41 availability rows**, keyed by product ID, with `status` (`active` or `archived`), nullable nonnegative integer `stockQty`, `fulfillmentType` (`ready` or `preorder_resin`), nullable nonnegative integer `poLeadTimeDays`, and `archivedColorIds` drawn from the product’s 1.5.0 allowed colors. Keep archived product and color identities in the manifest for current-version designs.
- **39 product GLB asset rows**, keyed by manifest `glbPath`, with `url` (HTTP(S) or null), lowercase SHA-256 `sha256`, and positive byte count `byteSize`. The five inclusion GLBs, 11 WebPs and hybrid sidecars are frontend render assets pinned by this inventory.
- **41 selectable products**, **340 product-color pairs**, **24 unique color IDs** and **97 anchors**. The Gold starter retains its six instances, five attachments, F / Dark Galaxy, and Rp 8.180 bundled simulation. Saved-Design v3 retains 7/3/5 keys. Parser and restore tests exercise all 35 obsolete and mixed pairs across the specified versions.

## Verification

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | TypeScript passed |
| `npm run lint` | 0 | ESLint passed with zero warnings |
| `npm test` | 0 | 42/42 test files, 658/658 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 1/1 test file, 15/15 tests |
| `npm run test:bootstrap` | 0 | Both Node test files passed. Individual file runs confirmed 3 scaffold and 5 integrity checks |
| `npm run build` | 0 | TypeScript and Vite production build passed |
| `git diff --check` | 0 | Clean |
| `node -e "import('./vite.tunnel.config.mjs').then(() => console.log('TUNNEL_CFG_OK'))"` | 0 | `TUNNEL_CFG_OK` |
| Protected-path diff against `4f7a37b` (command below) | 0 | Empty diff |
| `git branch --show-current && git status --short` | 0 | `feat/lichera-az` with the bounded working-tree changes below |

The separate `git diff --exit-code 4f7a37b -- src/data/apiClient.ts vite.tunnel.config.mjs` also exited 0 with an empty diff.

```bash
git diff --exit-code 4f7a37b -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts vite.tunnel.config.mjs src/data/apiClient.ts src/scene/resolveTransforms.ts src/data/fixtures/source AGENTS.md README.md public/assets/glb/Base_01.glb public/assets/glb/Base_02.glb public/assets/glb/Base_03.glb public/assets/glb/Base_04_LobsterClasp.glb public/assets/glb/Connector_01_10mm.glb public/assets/glb/Connector_01_6mm.glb public/assets/glb/Connector_02_Figure8.glb public/assets/glb/Connector_03_SplitRing.glb public/assets/glb/Chain_01_Link.glb public/assets/glb/Chain_02_Link.glb public/assets/glb/Charm_01.glb public/assets/glb/Charm_02.glb public/assets/glb/Charm_03.glb
```

`npm test -- src/scene/geometryAudit.test.ts src/scene/assetProvider.test.ts --silent=false --reporter=verbose` exited 0 with 2/2 files and 9/9 tests. The render test exercised all **286** letter/design combinations. The mesh audit exercised all 26 letters on the two ring sizes, both 10 mm outputs and all 26 starter substitutions, plus side/hub bridge and representative dual layouts. The Option 1 matrix rejected **676** direct resin pairs in each port order, **1,352** total.

```text
crossings: 0
orientationFailures: 0
apertureMisses: 0
branchCrossings: 0
```

The narrow 4-link terminal case seats the bottom 6 mm ring separately when a second 6 mm ring carries a resin charm on the terminal side port. The audit checks both aperture engagement and crossings in that topology. The calibration lives in the presentation layer.

## PENDING OWNER LIVE BROWSER CHECK

Use `VITE_CATALOG_SOURCE=fixture npm run dev` for explicit fixture mode. The requested `VITE_CATALOG_SOURCE=fixture npm run preview` runs the production artifact, which ignores the development-only flag. With the catalog API unreachable it exercises the production bundled fallback, including its notice and WhatsApp gate.

- [ ] Gold starter F / Dark Galaxy with inherited Gold pin finish.
- [ ] Wide W texture clamp, narrow I cloud clearance, shorter A, and off-center pins on M/W/J/H.
- [ ] All 11 resin designs from the front, back and during a full orbit, with particular attention to the four translucent recipes.
- [ ] Option 1 rejects a second direct resin charm on each 10 mm output order. An eligible bridge works.
- [ ] One grouped card in Studio and Katalog, inspect preview, exact letter/design Add in Studio handoff, and Inspector design switching.
- [ ] Rapid switching and remounts keep GPU resources bounded. Captures omit outlines and snap dots.
- [ ] API failure disables WhatsApp. A valid 1.5.0 response recovers live prices, stock, preorder and archive state.

## Bounded working-tree status

Expanded `git status --short --untracked-files=all` plus this execution log. **62 modified, 4 removed and 51 added or untracked files**. Nothing is staged.

```text
 M .gitattributes
?? docs/evidence/CR-LICHERA-AZ_EXECUTION_LOG.md
 D public/assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb
 D public/assets/glb/Charm_04_Lichera_K_MysticVeil.glb
 D public/assets/glb/Charm_04_Lichera_K_VioletAllure.glb
 D public/assets/glb/Charm_04_Lichera_O_DreamyCloud.glb
?? public/assets/glb/lichera/inclusions/Inclusion_Cloud_01.glb
?? public/assets/glb/lichera/inclusions/Inclusion_Cloud_02.glb
?? public/assets/glb/lichera/inclusions/Inclusion_Cloud_03.glb
?? public/assets/glb/lichera/inclusions/Inclusion_CrystalShard.glb
?? public/assets/glb/lichera/inclusions/Inclusion_HexGlitter.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_A.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_B.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_C.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_D.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_E.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_F.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_G.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_H.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_I.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_J.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_K.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_L.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_M.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_N.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_O.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_P.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_Q.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_R.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_S.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_T.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_U.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_V.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_W.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_X.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_Y.glb
?? public/assets/glb/lichera/letters/Charm_04_Lichera_Z.glb
?? public/assets/textures/lichera/Tex_Lichera_BlackForest.webp
?? public/assets/textures/lichera/Tex_Lichera_BlackForest_metalness.webp
?? public/assets/textures/lichera/Tex_Lichera_DarkGalaxy.webp
?? public/assets/textures/lichera/Tex_Lichera_GoldenCrystal.webp
?? public/assets/textures/lichera/Tex_Lichera_GoldenCrystal_metalness.webp
?? public/assets/textures/lichera/Tex_Lichera_GoldenFlower.webp
?? public/assets/textures/lichera/Tex_Lichera_GoldenFlower_metalness.webp
?? public/assets/textures/lichera/Tex_Lichera_JasmineLumire.webp
?? public/assets/textures/lichera/Tex_Lichera_JasmineLumire_metalness.webp
?? public/assets/textures/lichera/Tex_Lichera_MysticSmoke.webp
?? public/assets/textures/lichera/Tex_Lichera_MysticVeil.webp
 M src/app/App.test.tsx
 M src/app/Wp4Preview.tsx
 M src/application/catalogAvailability.ts
 M src/application/catalogStore.ts
 M src/application/orderSummary.ts
 M src/application/studioController.test.ts
 M src/application/studioController.ts
 M src/data/catalogSource.test.ts
 M src/data/catalogSource.ts
 M src/data/fixtures/real-assets-v1/detached-checksums-wp1.json
?? src/data/fixtures/real-assets-v1/lichera_cavity_points.json
?? src/data/fixtures/real-assets-v1/lichera_design_recipes.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json
 M src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json
 M src/data/integrity/detachedChecksums.ts
?? src/data/licheraHybridData.ts
 M src/data/loaders/browserByteProvider.ts
 M src/data/loaders/controlledDataLoader.test.ts
 M src/data/loaders/controlledDataLoader.ts
 M src/data/modelOverrides.test.ts
 M src/data/modelOverrides.ts
 M src/domain/catalogProjection.test.ts
 M src/domain/catalogProjection.ts
 M src/domain/controlledData.ts
 M src/domain/occupancy.ts
 M src/domain/savedDesignParser.test.ts
 M src/domain/savedDesignRestore.test.ts
 M src/domain/semanticCommands.test.ts
 M src/domain/semanticCommands.ts
 M src/domain/semanticGraph.ts
 M src/domain/validateControlledData.test.ts
 M src/domain/validateControlledData.ts
 M src/scene/SceneAdapter.test.tsx
 M src/scene/SceneAdapter.tsx
 M src/scene/assetProvider.test.ts
 M src/scene/assetProvider.ts
 M src/scene/bridgeSeats.ts
 M src/scene/geometryAudit.test.ts
?? src/scene/licheraHybrid.ts
?? src/scene/licheraSeats.ts
 M src/scene/presentationPoses.test.ts
 M src/scene/presentationPoses.ts
 M src/scene/resolveTransforms.test.ts
 M src/scene/sceneView.ts
 M src/test/catalogApi.ts
 M src/test/fakeCloudApi.ts
 M src/test/wp5Reference.ts
 M src/ui/appShell.test.tsx
 M src/ui/catalogUi.test.tsx
 M src/ui/components/beranda/AnatomyGlbPreview.tsx
 M src/ui/components/beranda/AnatomyPreviewHost.tsx
 M src/ui/components/beranda/ComponentCarouselSection.tsx
 M src/ui/components/beranda/GlbStageRenderer.tsx
 M src/ui/components/beranda/anatomyCatalog.test.ts
 M src/ui/components/beranda/anatomyPreviewMath.ts
 M src/ui/components/beranda/manifestoStepsModel.test.ts
 M src/ui/components/beranda/showcaseCatalog.test.ts
 M src/ui/components/catalog/CatalogInspectDialog.tsx
?? src/ui/components/catalog/CatalogProductVisual.tsx
?? src/ui/components/catalog/LicheraCatalogCard.tsx
?? src/ui/components/catalog/LicheraDesignSwatches.tsx
 M src/ui/components/studio/CatalogPanel.tsx
 M src/ui/components/studio/InspectorPanel.tsx
 M src/ui/i18n/en.ts
 M src/ui/i18n/id.ts
 M src/ui/migrationBoundaries.test.ts
 M src/ui/pages/Katalog.tsx
 M src/ui/pages/Studio.tsx
 M tests/bootstrap/wp1-integrity.test.mjs
```

Scope confirmation. Zero new npm packages. `AGENTS.md` and `README.md` are deferred to a separate follow-up commit. `orbie-api` was untouched. Phase 4 checkout and payments and `CR-PHYS-01` were excluded. No `git commit` or `git push` ran.

## Visual Polish Pass 1 — 2026-12-26

Branch `feat/lichera-az`, HEAD `4f7a37b`. Added the shared Fresnel epoxy shell and applied the same measured local-Y cutoff to each pin and its selection outline. All letters use cached 50 × 50 mm planar shell UVs with the authored mid-layer V direction. Mystic Veil and Black Forest use opaque shell wraps, and Mystic Smoke uses a translucent pastel shell wrap. All three fade the artwork on steep side walls. Black Forest also fades its metalness there.

The glass shader keeps IOR at 1.54 and uses the independent 0.9 Fresnel rim reflection weight. Three.js derives its material reflectivity property from IOR. The recipe keeps the existing texture references and the renderer binds them to the shell for Wave 1.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 9,541 | `96cae968fb7e1483ebef16a6f16561a8ac851ee60b6f2ed972e3db594f197bed` |
| `detached-checksums-wp1.json` | 19,109 | `cb77ec2bab5df586e4ec97ce9954e9aab0b4d2e6685e37fceaf184d2ea56921a` |

The repinned detached inventory covers 59 entries and 7,282,204 bytes. Verified 43/43 external staged files against their original bytes, excluding the edited recipe. All 44 current GLBs and 11 WebP textures retained their pins. The cavity JSON, manifest, starter and protected paths retained their prior bytes.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 659/659 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | Both test files passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Full protected-path diff against `4f7a37b` | 0 | Empty diff |
| External staging byte comparison | 0 | 43/43 unchanged |
| Focused asset, adapter and geometry suites | 0 | 3/3 files, 19/19 tests |

The focused suites exercised all 286 letter/design combinations. The mesh audit recorded 0 crossings, 0 orientation failures, 0 aperture misses and 0 branch crossings. Live 360° appearance and GPU shader rendering remain for Owner browser review. No packages were installed and no commit or push ran.

## Visual Polish Pass 2 & `swapCharm` UX — 2026-12-26

Branch `feat/lichera-az`, HEAD `4f7a37b`. Added the triplanar side-wall motif (`vLocalPos`/`vLocalNormal`, `faceWeight = smoothstep(0.25, 0.60, abs(vLocalNormal.z))`, exact 50 mm box side UVs, design-consistent wrapping and configurable `sideWallMotifStrength`) with dimmed softer side artwork. Applied the photo-matched Mystic Veil (slate-teal base, frosted icy pearl smoke, milky emissive lift), Mystic Smoke (saturated baby-blue/blush pastel shell, pigment alpha curve, clear pockets, two-layer suspended depth) and Black Forest (jet-black face preserved, attenuated side metalness) tuning. Tightened the `top_eye_pin` and silhouette-outline cutoff to `shellMaxY - 0.0001`.

Added the pure atomic domain `swapCharm` command with exact-instance replacement, preserved attachment fields and full semantic validation. Wired the Studio controller with the PM-R12 archived-product/color guard (swap-away allowed), single-step Undo/Redo and preserved selection. Added the Inspector compact LICHÉRA A–Z + quick metal charm swap UX and CatalogPanel/LICHÉRA card primary "Ganti Charm Terpilih" / secondary "Tambah sebagai Baru" actions for selected charms, with ID/EN parity.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 11,711 | `ec0c670682a9ff5b55dc66e84a7b57f96aa88741886ccf98b73ff16df0f36a86` |
| `detached-checksums-wp1.json` | 19,110 | `9600ae7eef8bd920aab8d671e0e6ead7b9c2cae65a5157e87b5f6a02f72b521b` |

The repinned detached inventory covers 59 entries and 7,284,374 bytes (1 manifest, 1 starter, 1 cavity, 1 recipe, 44 GLBs, 11 WebPs). All pinned files match their detached sizes and SHA-256. Recipe edit only; no pixel/model asset bytes changed. No packages were installed and no commit or push ran.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 673/673 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Full protected-path diff against `4f7a37b` | 0 | Empty diff |

## Visual Polish Pass 3 — Per-Design Side-Wall Config & Wave-1 Resin Fixes — 2026-12-26

Branch `feat/lichera-az`, HEAD `4f7a37b`. Converted side-wall styling from the global shell property to explicit per-design `sideWall` configuration (`motifStrength`, `opacity`, `baseColor`, `metalnessScale`, `fresnelBoost`) typed in `src/data/licheraHybridData.ts` and applied through shader uniforms. Removed the hardcoded side-wall dimming/fade (`* 0.62`, `* 0.85`, `* 0.75`) and replaced it with the per-design settings. Corrected the side-wall triplanar thickness coordinate from the 50 mm face divisor to the actual 10 mm shell depth (`0.01`), so both side projections cover the full texture instead of a narrow center strip. Applied `metalnessScale` and `fresnelBoost` per design while preserving the approved Black Forest front face.

### Diagnostic root causes
- **Mystic Veil:** `vLocalNormal` already carried object-space `normal` (not view-space `transformedNormal`), so that was not the cause. The side walls were effectively blank because `sideUv` divided `vLocalPos.z` (±0.005 m) by `0.05`, sampling only a narrow ~20% texture strip; the global `0.42` strength plus hardcoded dimming left the dark `#101E22` shell blending into the `#232732` Dark Studio. Fixed with full-depth `0.01` side UV mapping, `sideWall` strength `0.9`, opacity `1.0`, slate base `#29474E`, `metalnessScale 0`, and `fresnelBoost 0.42`.
- **Mystic Smoke:** The closed `letter_front_shell` volume rendered outward faces from both directions with `FrontSide`; the overlapping painted `letter_front_shell` and DoubleSide painted `letter_mid` plane created a doubled pastel/alpha layer that looked wrong from `+Z` while the `-Z` view appeared close to the photo. Removed the duplicate inner painted plane (`letter_mid.visible: false`) so the single painted shell provides the front, back and wrapped sides, with `sideWall` strength `0.9`, opacity `0.94`, pastel base `#EAF7FC`, `metalnessScale 0`, and `fresnelBoost 0.48`.
- **Black Forest:** Preserved the approved jet-black `#0B0C10` face, flowers, gold foil, clearcoat `1.0` and face map blending. Converted sides to explicit `sideWall` `{ motifStrength: 0.88, opacity: 1.0, baseColor: "#0B0C10", metalnessScale: 0.85, fresnelBoost: 0.35 }`, keeping foil motif visible and retaining 85% side metalness instead of fading to zero.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 12,123 | `6a926f7cb220f2599f0b9860e311135653d830c12d38d5b262219ff57de8a1ab` |
| `detached-checksums-wp1.json` | 19,110 | `8bb69fe7e54d60d4f0ee866d07a58e65bfd48b58f3431c30e088f765b9890b36` |

Only the recipe changed among controlled data; all 59 detached entries match their sizes and SHA-256, including all 44 GLBs and 11 WebPs with unchanged bytes. A pre-edit snapshot of 208 protected/protected-asset files (domain, application, UI, scene transforms/seats, configs, source fixtures, hardware/media pins) verified zero byte changes. No packages were installed; no commit or push ran. Live 360° browser appearance and GPU shader rendering remain for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 673/673 tests |
| `npm test -- src/scene/assetProvider.test.ts` | 0 | 8/8 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |

## Visual Polish Pass 4 — Isotropic 1:1 Side Walls & Final Wave-1 Tuning — 2026-12-26

Branch `feat/lichera-az`, HEAD `4f7a37b`. Replaced the compressed side-wall thickness coordinate with an isotropic 1:1 triplanar projection using the same `0.05` (50 mm) box scale on all three axes: left/right walls use `(vLocalPos.z / 0.05 + 0.35, vLocalPos.y / 0.05 + 0.5)`, top/bottom walls use `(vLocalPos.x / 0.05 + 0.5, vLocalPos.z / 0.05 + 0.35)`, wrapped per design as `fract` (repeat) or mirrored-repeat. This removes the ~2.78× horizontal compression across the 10 mm shell thickness that squashed Black Forest flowers and Mystic Veil wisps. The three per-design `sideWall` blocks remain explicit and validated; only the intended recipe fields changed.

### Target tuning
- **Black Forest:** approved `#0B0C10` front face, flowers, gold foil, clearcoat `1.0` and face blending are unchanged. `sideWall.motifStrength` raised to `0.90` with `opacity: 1.0`, `baseColor: "#0B0C10"`, `metalnessScale: 0.85`, `fresnelBoost: 0.35`; isotropic UVs make side flowers round and match front clarity.
- **Mystic Veil:** white smoke curve expanded with `smoothstep(0.02, 0.42, pow(texAlpha, 0.48))`; upper palette reaches `#F6FCFD` → `#FFFFFF`, with dark slate-teal pockets `#0E1D23` → `#25414A`. Added the luminous emissive boost `vec3(0.62, 0.66, 0.68) * smoothstep(0.18, 0.80, w)` on the face and the same boost on sides (`sw`, `sideWeight`, `resinSideWallOpacity`) so side walls glow milky-white rather than gray. `sideWall` is `{ motifStrength: 0.90, opacity: 1.0, baseColor: "#E8F4F6", metalnessScale: 0.0, fresnelBoost: 0.50 }`. Removed the obsolete `milkyLift` recipe field.
- **Mystic Smoke:** kept the gloss-clear `letter_front_shell` and approved side-wall settings (`{ motifStrength: 0.90, opacity: 0.94, baseColor: "#EAF7FC", metalnessScale: 0.0, fresnelBoost: 0.48 }`), with the shell front/back kept clear and paste applied only on the sides. Re-enabled `letter_mid` (`opacity: 0.92`) and its two cloned depth slices (`±1.5 mm`, `opacity: 0.35`) using view-independent DoubleSide `MeshBasicMaterial` swirl shading with RGB saturation `1.65×`, midtone `pow(1.18)`, contrast S-curve `1.38`, baby-blue `#45B3E6` / blush-peach `#F29A8B` palette and gentle `0.94` shading with zero white/gray emissive washout. Front (`+Z`) and back (`-Z`) now share symmetric pigment appearance; slices are removed and materials disposed on release.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 12,093 | `cd241822bcae9dabb9ac0a62238a9b34c51341df967cd2bd2d2208f70589e94d` |
| `detached-checksums-wp1.json` | 19,110 | `bee9ba9b01606119b44f8c69eacb5c4912d48071ffe0f2e56369cec973d4d61e` |

The repinned detached inventory covers 59 entries and 7,284,756 bytes (1 manifest, 1 starter, 1 cavity, 1 recipe, 44 GLBs 5,615,944 bytes, 11 WebPs 1,394,258 bytes). All pinned files match their sizes and SHA-256; only the recipe changed among controlled data. The 208-file protected/excluded snapshot verified zero byte changes, including all 44 GLBs, 11 WebPs, manifest, starter, cavity, domain/application/UI and scene seat/transform files. `src/scene/assetProvider.test.ts` asserts isotropic `0.05` side UVs, Mystic Veil white emissive on face and sides, Mystic Smoke symmetric unlit swirl and two disposable depth slices, Black Forest `0.90` side settings, and disposable material cleanup across all 286 combinations. No packages were installed; no commit or push ran. Live 360° GPU/browser appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 673/673 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |

## Visual Polish Pass 5 — Mystic Veil Contrast Restoration & Crystal-Clear Mystic Smoke Side Walls — 2026-12-26

Branch `feat/lichera-az`, HEAD `4f7a37b`. Two targeted changes only; isotropic `1:1` `0.05` side-wall UV behavior remained intact.

### Target fixes
- **Mystic Veil (fix white blow-out):** replaced `pow(texAlpha, 0.48)` / `smoothstep(0.02, 0.42, ...)` with `w = smoothstep(0.14, 0.84, pow(texAlpha, 0.90))` (and the same `sw` on sides), keeping low-alpha dark pockets cleanly near `0.0` with no upward clipping. Added a continuous 3-stop ramp driven by six recipe colors: `#0E1E24` → `#26434C` for `0.00..0.30`, `#7EA2AB` → `#D8ECEF` for `0.30..0.68`, and `#F5FCFD` → `#FFFFFF` for `0.68..1.00`. Reduced the emissive to peak-only `vec3(0.24, 0.27, 0.29) * smoothstep(0.52, 0.96, w)` with zero lift on dark pockets, and applied the same ramp/emissive to side walls. Updated Veil `sideWall` to `{ motifStrength: 0.92, opacity: 1.0, baseColor: "#1E343C", metalnessScale: 0.0, fresnelBoost: 0.35 }` and recipe palette fields to the exact ramp values (`palette: ["#0E1E24", "#26434C", "#7EA2AB"]`, `pigmentTint: "#D8ECEF"`, `pearlColor: "#F5FCFD"`, `pearlHighlight: "#FFFFFF"`, shell color `#0E1E24`).
- **Mystic Smoke (outer shell side-wall only, interior locked):** kept `letter_mid`, both depth slices, swirl material, palette and pigment behavior 100% untouched. Reduced outer-shell side haze to `sideWall: { motifStrength: 0.22, opacity: 0.26, baseColor: "#D6EEFA", metalnessScale: 0.0, fresnelBoost: 0.48 }` and sharpened `letterFrontShell.clearcoatRoughness` to `0.015` (clearcoat `1.0`, IOR `1.54` unchanged). Side walls now read as clear glass rim over the approved interior swirls.
- **Black Forest (locked):** recipe, `flowers-and-foil` shader branch and isotropic side-wall behavior unchanged; locked-region snapshot comparison confirmed identical. `src/scene/assetProvider.test.ts` confirms no `resinVeilRamp` in Black Forest or Smoke shaders, updated Veil/Smoke expectations, and all 286 combinations pass with material/geometry disposal assertions.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 12,131 | `1c264b5a5484fe9e86d1cc7b3d7a72d2f0866732772d6a7ba77ee2e4be703d0d` |
| `detached-checksums-wp1.json` | 19,110 | `e7f84ccfbe63f1a168adad1538a552802957fe94ae4b429cf4c8d626f1b08f97` |

The repinned detached inventory covers 59 entries and 7,284,794 bytes (44 GLBs 5,615,944 bytes, 11 WebPs 1,394,258 bytes). All 59 entries match sizes and SHA-256. The 208-file protected/excluded snapshot verified zero byte changes; locked Black Forest and Mystic Smoke interior recipe regions matched their pre-edit snapshot. No packages were installed; no commit or push ran. Live 360° browser appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 673/673 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |

## Visual Polish Pass 6 — Photo-Matched Misty Green-Teal Mystic Veil — 2026-12-26

Branch `feat/lichera-az`, HEAD `4f7a37b`. Targeted update to `lichera-mystic-veil` only; isotropic `1:1` `0.05` side-wall UV behavior remained intact.

### Target fix
- **Mystic Veil curve:** replaced the steep Pass 5 `pow(texAlpha, 0.90)` / `smoothstep(0.14, 0.84, ...)` curve with a wide soft tonal spread driven by texture smoke-density alpha: `density = clamp(texAlpha, 0.0, 1.0)` and `w = smoothstep(0.05, 0.95, pow(clamp(density, 0.0, 1.0), 1.05))` (with matching `sideDensity` / `sw` on sides). This preserves wispy feathering and avoids hard ink-blot edges. Texture analysis confirmed the WebP alpha channel encodes smoke density while RGB stays bright/neutral, so `texAlpha` is the density input.
- **Mystic Veil 4-stop ramp:** `resinVeilRamp` now follows `#143236` → `#26585B` (`w 0..0.28`), `#26585B` → `#69A5A1` → `#A8D6D1` (`0.28..0.64`, misty seafoam/glacier green-teal midtones), `#A8D6D1` → `#E1F4F2` (`0.64..0.88`), `#E1F4F2` → `#FAFFFF` (`0.88..1.00`) using all six shell color uniforms. Recipe mapping: `color: "#143236"`, `palette: ["#143236", "#26585B", "#69A5A1"]`, `pigmentTint: "#A8D6D1"`, `pearlColor: "#E1F4F2"`, `pearlHighlight: "#FAFFFF"`.
- **Mystic Veil emissive:** replaced the single warm-white lift with gentle cool-greenish upper-mid mist `vec3(0.11, 0.19, 0.18) * smoothstep(0.35, 0.90, w)` plus brightest-core pearl lift `vec3(0.16, 0.18, 0.18) * smoothstep(0.72, 1.00, w)`, with both terms mirrored on side walls via `sw`, `sideWeight` and `resinSideWallOpacity`. Pockets (`w < 0.30`) remain at zero emissive.
- **Mystic Veil side walls / rim:** `sideWall: { motifStrength: 0.90, opacity: 1.0, baseColor: "#26585B", metalnessScale: 0.0, fresnelBoost: 0.38 }`, with icy-mint rim `edgeColor: "#DCF3F0"` (edge alpha unchanged).
- **Locked designs:** `lichera-black-forest` and `lichera-mystic-smoke` recipe entries were verified byte-for-byte identical to pre-edit snapshot; their shader branches (`flowers-and-foil`, `pastel-smoke`) and Mystic Smoke interior swirl/depth-slice behavior were not changed. `src/scene/assetProvider.test.ts` updated Mystic Veil expectations and confirms all 286 combinations pass with material/geometry disposal checks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 12,130 | `9ad45ed4848c6600dca36320e066203253c4cd4679af9af86b27edbc34416a82` |
| `detached-checksums-wp1.json` | 19,110 | `27b4a7cc1460e3d9cbf91dcf929282921e84467681a92dfb3400724e87e2e6b7` |

The repinned detached inventory covers 59 entries and 7,284,793 bytes (1 manifest, 1 starter, 1 cavity, 1 recipe, 44 GLBs 5,615,944 bytes, 11 WebPs 1,394,258 bytes). All 59 entries match sizes and SHA-256. The 208-file protected/excluded snapshot verified zero byte changes. No packages were installed; no commit or push ran. Live 360° browser appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 673/673 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |

## Visual Polish Pass 7 — Stronger Emerald-Jade Mystic Veil — 2026-12-26

Branch `feat/lichera-az`, HEAD `4f7a37b`. Targeted update to `lichera-mystic-veil` only; isotropic `1:1` `0.05` side-wall UV behavior and soft smoke feathering remained intact.

### Target fix
- **Mystic Veil curve:** raised density exponent and widened endpoints to `w = smoothstep(0.04, 0.96, pow(clamp(density, 0.0, 1.0), 1.35))` with matching `sw` on sides, keeping `density = clamp(texAlpha, 0.0, 1.0)` / `sideDensity`. This shifts area from neutral white into rich green midtones and deep emerald pockets while preserving bright white smoke cores.
- **Emerald-jade 4-stop ramp:** `resinVeilRamp` now runs `#072B20` → `#0E543E` (`0.00..0.28`), `#0E543E` → `#288E6D` → `#6AC4A4` (`0.28..0.68`, split at `0.48`), `#6AC4A4` → `#C8EFE0` (`0.68..0.88`), and `#C8EFE0` → `#F5FFF9` (`0.88..1.00`). Green channel is dominant throughout the midtones and pockets. Recipe sync: `color: "#072B20"`, `palette: ["#072B20", "#0E543E", "#288E6D"]`, `pigmentTint: "#6AC4A4"`, `pearlColor: "#C8EFE0"`, `pearlHighlight: "#F5FFF9"`.
- **Mystic Veil emissive:** emerald mid-smoke glow `vec3(0.05, 0.24, 0.16) * smoothstep(0.22, 0.85, w)` plus bright pearl-core lift `vec3(0.22, 0.26, 0.24) * smoothstep(0.76, 1.00, w)`, applied equally on sides via `sw`, `sideWeight` and `resinSideWallOpacity`. Deep pockets (`w < 0.22`) receive zero emissive.
- **Mystic Veil side walls / rim:** `sideWall: { motifStrength: 0.92, opacity: 1.0, baseColor: "#0E543E", metalnessScale: 0.0, fresnelBoost: 0.36 }`, with emerald-mint Fresnel rim `edgeColor: "#B8F0DA"` (edge alpha unchanged), driven by the same ramp and lift.
- **Locked designs:** `lichera-black-forest` and `lichera-mystic-smoke` recipe entries matched the pre-edit snapshot exactly; their shader branches (`flowers-and-foil`, `pastel-smoke`) and Mystic Smoke interior swirl/depth-slice behavior were untouched. `src/scene/assetProvider.test.ts` updated Mystic Veil expectations; all 286 combinations pass with zero material/geometry leaks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 12,131 | `f8729c5b712f506f0c33c6bc345659918cac91d685a47fd6da276f8efd46ab15` |
| `detached-checksums-wp1.json` | 19,110 | `24df5917f8de82340710830f4c6acfc84e349fc51ce2470d36ffe9700ca01deb` |

The repinned detached inventory covers 59 entries and 7,284,794 bytes (1 manifest, 1 starter, 1 cavity, 1 recipe, 44 GLBs 5,615,944 bytes, 11 WebPs 1,394,258 bytes). All 59 entries match sizes and SHA-256. The 208-file protected/excluded snapshot verified zero byte changes. No packages were installed; no commit or push ran. Live 360° browser appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 673/673 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |

## Visual Polish Pass 8 — Option A Photo-Exact Mystic Veil — 2026-12-26

Branch `feat/lichera-az`, HEAD `4f7a37b`. Converted `lichera-mystic-veil` from the opaque emerald-jade wrap to a crystal-clear Fresnel epoxy shell with suspended interior smoke layers, matching the Mystic Smoke clear-shell architecture without modifying Mystic Smoke or Black Forest. Isotropic `1:1` `0.05` side-wall UV mapping remained intact.

### Target changes
- **Mystic Veil interior:** `letter_mid` is visible and uses a new view-independent, lighting-symmetric unlit `MeshBasicMaterial` (`DoubleSide`, `depthWrite: false`, `renderOrder: 2`) sampling `Tex_Lichera_MysticVeil.webp` (`RepeatWrapping`, `flipY = false`). The density curve is `s = smoothstep(0.04, 0.82, pow(clamp(density, 0.0, 1.0), 0.78))`; the desaturated cool slate-to-milky-white ramp runs `#18272C` → `#2F464D` → `#8DA6AD` → `#CBE0E4` → `#F0F8FA` → `#FFFFFF` with no bright green/mint. Opacity is `mix(0.68, 0.96, s)` for `letter_mid` and `mix(0.18, 0.40, s)` for the two depth slices.
- **Mystic Veil depth slices:** two cloned depth slices added at `Z = +0.0022 m` / `Z = -0.0022 m`, XY scale `0.97`, UV offsets `(+0.06, -0.05)` / `(-0.05, +0.06)`, `renderOrder: 2`, `depthWrite: false`, `DoubleSide`; `letter_back` is hidden. Both cloned slice geometries, slice material and base materials are removed/disposed on lease release.
- **Mystic Veil outer shell and side walls:** `letter_front_shell` uses `renderOrder: 3`, `transparent: true`, `depthWrite: false`, `FrontSide`, pure crystal-clear glossy faces (`color: #FFFFFF`, `opacity: 0.04`, `clearcoat: 1.0`, `clearcoatRoughness: 0.015`, `ior: 1.54`, `envMapIntensity: 2.0`, `specularIntensity: 1.0`, specular alpha preservation). The `emerald-smoke` side-wall branch now applies only the side smoke/rim treatment, preserving clear front/back faces. 10 mm side walls use `{ motifStrength: 0.30, opacity: 0.30, baseColor: "#C8DCE0", metalnessScale: 0.0, fresnelBoost: 0.50 }` with rim tint `#E2F1F5`.
- **Locked designs:** `lichera-black-forest` and `lichera-mystic-smoke` recipes matched the pre-edit snapshot exactly; their `flowers-and-foil` / `pastel-smoke` shader branches and Mystic Smoke interior swirl/depth-slice behavior were untouched. `src/scene/assetProvider.test.ts` updated Mystic Veil expectations for the suspended interior, crystal-clear shell, ramp/opacity uniforms, depth-slice placement/UVs/disposal, and locked surface checks across all 286 combinations.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 12,154 | `fb3b7339cd636c5b75a1850c302912ec24a01b7020810bc9690c43d2f5fcb437` |
| `detached-checksums-wp1.json` | 19,110 | `29b35dd0198f5030a1da5ec836ff40a35ddb18838ebcb4a137709f81cb34abe1` |

The repinned detached inventory covers 59 entries and 7,284,817 bytes (1 manifest, 1 starter, 1 cavity, 1 recipe, 44 GLBs 5,615,944 bytes, 11 WebPs 1,394,258 bytes). All 59 entries match their sizes and SHA-256. The 208-file protected/excluded snapshot verified zero byte changes. No packages were installed; no commit or push ran. Live 360° browser appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 673/673 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |

## Visual Polish Pass 9 — Icy Glacier Green-Teal Mystic Veil Color Shift — 2026-12-26

Branch `feat/lichera-az`, HEAD `4f7a37b`. Color/glass-tint-only update to `lichera-mystic-veil`; Pass 8 suspended-interior + crystal-clear Fresnel outer shell architecture, side-wall `opacity: 0.30` / `motifStrength: 0.30`, isotropic `0.05` side UVs, and `letter_back` hidden state were kept intact. `lichera-black-forest` and `lichera-mystic-smoke` remained locked.

### Target changes
- **Mystic Veil interior ramp:** shifted the desaturated gray ramp to icy glacier green-teal using the existing `s = smoothstep(0.04, 0.82, pow(clamp(density, 0.0, 1.0), 0.78))` brightness curve: `#113231` → `#205652` (`s 0.00..0.28`), `#205652` → `#5E9E98` → `#A8D8D2` (`s 0.28..0.64`, split at `0.46`), and `#A8D8D2` → `#E3F6F3` → `#F6FFFD` (`s 0.64..1.00`, split at `0.82`).
- **Mystic Veil opacity:** `letter_mid` is `mix(0.68, 0.95, s)`; the two cloned depth slices at `+0.0022 m` / `-0.0022 m` are softened to `mix(0.14, 0.32, s)` with their Pass 8 XY `0.97`, UV offsets, `renderOrder: 2`, `DoubleSide`, geometry/material disposal intact.
- **Mystic Veil glass tint:** `letter_front_shell` remains crystal-clear (`color: #FFFFFF`, `opacity: 0.05`, `clearcoat: 1.0`, `clearcoatRoughness: 0.015`, `ior: 1.54`, `envMapIntensity: 2.0`, `FrontSide`) with icy-seafoam Fresnel rim `edgeColor: #D4F0EC`; 10 mm side walls keep `opacity: 0.30`, `motifStrength: 0.30`, `fresnelBoost: 0.50`, `metalnessScale: 0.0`, with `baseColor: #9AC7C2`.
- **Locked designs:** `lichera-black-forest` and `lichera-mystic-smoke` recipe regions matched the pre-edit snapshot exactly and their shader branches were untouched. `src/scene/assetProvider.test.ts` updated Mystic Veil color/opacity/rim expectations across all 286 combinations with existing material/geometry disposal checks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 12,154 | `4a033d16f3f2928cd70dff37a2ffca8424cffef16e9e14f292d1c1b91554405a` |
| `detached-checksums-wp1.json` | 19,110 | `ad877522c332aba6860a700a8de4b9fc3632d4ae5772735c9934bd4a5130f41e` |

The repinned detached inventory covers 59 entries and 7,284,817 bytes (1 manifest, 1 starter, 1 cavity, 1 recipe, 44 GLBs 5,615,944 bytes, 11 WebPs 1,394,258 bytes). All 59 entries match their sizes and SHA-256. The 208-file protected/excluded snapshot verified zero byte changes. No packages were installed; no commit or push ran. Live 360° browser appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 673/673 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |

## Visual Polish Pass 10 — Stronger Linear-Correct Jade-Emerald Mystic Veil — 2026-12-26

Branch `feat/lichera-az`, HEAD `4f7a37b`. Color/density-only update to `lichera-mystic-veil`; Pass 8/9 suspended interior (`letter_mid` + two depth slices at `Z = ±0.0022 m`) and crystal-clear Fresnel outer shell, angled/back structure, and isotropic `0.05` side-wall UVs stayed intact. `lichera-black-forest` and `lichera-mystic-smoke` remained locked.

### Linear color diagnostic
- Checked `three@0.187.0` (`LinearSRGBColorSpace` working space + `ACESFilmicToneMapping`) color path in `src/scene/licheraHybrid.ts`: **no raw sRGB `vec3(...)` color-stop or double-gamma bug was found for Mystic Veil.** All interior ramp stops, shell palette/tint stops, side-wall base, and Fresnel rim are already passed as `new THREE.Color(...)` uniforms, which perform sRGB → Linear conversion. Tests now explicitly assert these uniforms are `THREE.Color` instances.

### Target changes
- **Mystic Veil density curve:** interior `s` and matching side-wall `sw` changed to `smoothstep(0.05, 0.88, pow(clamp(density, 0.0, 1.0), 1.08))`, preserving the suspended interior while shifting more area into smoky jade-emerald.
- **Mystic Veil ramp:** `#09382C` → `#146652` (`0.00..0.30`), `#146652` → `#2F9E7E` → `#76CCB2` (`0.30..0.68`, split `0.49`), `#76CCB2` → `#C6EFE2` (`0.68..0.88`), and `#C6EFE2` → `#F4FFFB` (`0.88..1.00`). All stops remain `THREE.Color` uniforms.
- **Mystic Veil opacity:** `letter_mid` `mix(0.76, 0.96, s)`; two depth slices `mix(0.16, 0.34, s)`, retaining their XY `0.97`, UV offsets, `renderOrder: 2`, `DoubleSide`, and disposal lifecycle.
- **Mystic Veil shell/side glass:** `letter_front_shell` clear jade-green tint `#9EE6CE` at `opacity: 0.09` with existing `clearcoat: 1.0`, `clearcoatRoughness: 0.015`, `ior: 1.54`, `envMapIntensity: 2.0`, `FrontSide`; icy-jade Fresnel rim `#B8F2DF`. 10 mm side walls updated to `opacity: 0.34`, `motifStrength: 0.34`, `baseColor: #3D9A7E`, `metalnessScale: 0.0`, `fresnelBoost: 0.52`.
- **Locked designs:** Black Forest and Mystic Smoke recipe regions matched the pre-edit snapshot exactly; their shader branches were untouched. `src/scene/assetProvider.test.ts` updated Mystic Veil expectations and `THREE.Color` uniform checks; all 286 combinations pass with existing material/geometry disposal checks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 12,157 | `fd1c61536f57cef23274396bd7b2e753a382b68800d14043d11e1a5b678abd1b` |
| `detached-checksums-wp1.json` | 19,110 | `3bd8b97545631994704aaa54200715d862404cc1f373739a7aeff2f131e3c865` |

The repinned detached inventory covers 59 entries and 7,284,820 bytes (1 manifest, 1 starter, 1 cavity, 1 recipe, 44 GLBs 5,615,944 bytes, 11 WebPs 1,394,258 bytes). All 59 entries match their sizes and SHA-256. The 208-file protected/excluded snapshot verified zero byte changes. No packages were installed; no commit or push ran. Live 360° browser appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 673/673 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |
