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

## Visual Polish Pass 11 — Photo-Matched Wave-2 Upgrade — 2026-12-26

Branch `feat/lichera-az`, HEAD `e3abb31`. Upgraded `lichera-golden-flower`, `lichera-jasmine-lumire`, `lichera-golden-crystal`, and `lichera-dark-galaxy` only. Locked Wave 1 (`lichera-black-forest`, `lichera-mystic-smoke`, `lichera-mystic-veil`) and Wave 3 (`lichera-dreamy-cloud`, `lichera-violet-allure`, `lichera-frozen`, `lichera-broken-crystal`) recipe regions were verified byte-for-byte against the pre-edit snapshot; their shader branches were not changed.

### Target changes
- **Shared suspended-inlay architecture:** added `crystal-epoxy`, `pearl-ivory`, and `rose-split` unlit `MeshBasicMaterial` shading for `letter_mid` + two cloned depth slices at `Z = ±0.0022 m`, XY scale `0.97`, `renderOrder: 2`, `depthWrite: false`, `DoubleSide`, `forceSinglePass`. Added view-normal/view-direction varyings (`normalMatrix * normal`, `-mvPosition.xyz`) with `abs(dot(...))` sheen for orbit-dependent gold glint. The matching metalness map is sampled as `NoColorSpace`; all color stops are `THREE.Color` uniforms (no raw sRGB `vec3(...)` literals). Extra slice geometries/materials and base materials are removed/disposed on lease release.
- **Golden Flower:** `letter_back` hidden; `letter_mid` + slices use `Tex_Lichera_GoldenFlower.webp`/metalness with offsets `(+0.035,-0.025)` / `(-0.03,+0.03)`, main opacity `0.96` and slice range `0.42..0.58` (gold-foil boost). `texAlpha < 0.08 → alpha 0`; gold mask `smoothstep(0.25, 0.75, metalness)` mixes `#F5C23B` / `#FFE684`, florals `#F3E2BA`. Shell face alpha `0.04`, rim `#FFF8E8`, clearcoat `1.0`, `clearcoatRoughness 0.015`, `ior 1.54`, `envMapIntensity 2.0`, `FrontSide`; 10 mm side walls `{ motifStrength: 0.16, opacity: 0.24, baseColor: #FFF8E8, metalnessScale: 0, fresnelBoost: 0.50 }` with subtle warm-gold depth.
- **Jasmine Lumire:** `letter_back` hidden; `letter_mid` + slices use `Tex_Lichera_JasmineLumire.webp`/metalness with offsets `(+0.018,-0.015)` / `(-0.015,+0.018)`, main opacity `0.95`, slices `0.50`. `texAlpha < 0.06 → alpha 0`; gold mask `smoothstep(0.25, 0.72, metalness)` mixes `#F5C542` / `#FFE580`, milky peel mixes `#F7F3EA` / `#FFFDF8`. Shell face alpha `0.04`, clearcoat `1.0`, `clearcoatRoughness 0.015`, `ior 1.54`, `envMapIntensity 2.0`; adaptive front-planar XY side walls sample map + metalness at clamped `[0,1]` – ivory regions (`texAlpha * (1 - m)`) use `#F2ECE0` at opacity `0.90` (clearcoat `1.0`), clear/gold regions use `#F6F2E8` Fresnel glass at opacity `0.25`, `fresnelBoost 0.50` with subtle gold glint.
- **Golden Crystal:** `letter_back` hidden and old pink/gray split slabs removed; `letter_mid` + slices use `Tex_Lichera_GoldenCrystal.webp`/metalness with offsets `(+0.025,-0.02)` / `(-0.02,+0.025)`, main opacity `0.96`, slices `0.55`. `texAlpha < 0.06 → alpha 0`; gold mask `smoothstep(0.22, 0.70, metalness)` mixes `#F7C638` / `#FFE786`. Shell diagonal split uses exact front-planar `splitVal = uv.y - uv.x` and `roseMask = smoothstep(-0.14, 0.14, splitVal)` (verified against texture alpha distribution: dense/clear side `u >= v`, sparse/rose side `u < v`). Rose half: `#EAB6CB` face alpha `0.22`, side-wall opacity `0.44`, rim `#F7D6E4`; clear half: base face alpha `0.04`, side-wall opacity `0.24`, rim `#FFF6E5`, `fresnelBoost 0.50`; shell clearcoat `1.0`, `clearcoatRoughness 0.015`, `ior 1.54`.
- **Dark Galaxy:** switched to opaque glossy full-body shell; `letter_back` and `letter_mid` hidden, texture moved to `letterMid.map` and sampled via `letter_front_shell`. Shell `transparent: false`, `depthWrite: true`, `FrontSide`, `roughness 0.04`, clearcoat `1.0`, `clearcoatRoughness 0.015`, `ior 1.54`, `envMapIntensity 1.90`, `ClampToEdgeWrapping`; exact planar `(X,Y)` UV with side-wall-only Z drift `uv + vec2(vLocalPos.z * 2.2, -vLocalPos.z * 1.8)` clamped `[0.005, 0.995]`. Grading maps dark/gray to `#04070B` obsidian and teal/mint to `#062538 → #005A7E → #058AB3 → #18A4C8`, capped jewel blue, with `~0.08` sapphire internal glow proportional to blue richness and clearcoat rim highlights. All targets enter as `THREE.Color` uniforms.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 13,472 | `d3e1160632fde51ac8927622d19694130bc6daa67ac64e84f9d7b6700ef0862f` |
| `detached-checksums-wp1.json` | 19,110 | `3d3feebe951c9147c5cac45b4ce06c5cba742042be53b5dc2420705491d63157` |

The repinned detached inventory covers 59 entries and 7,286,135 bytes (1 manifest, 1 starter, 1 cavity, 1 recipe, 44 GLBs 5,615,944 bytes, 11 WebPs 1,394,258 bytes). All 59 entries match their sizes and SHA-256. `src/data/integrity/detachedChecksums.ts` and `tests/bootstrap/wp1-integrity.test.mjs` pins were synced. The 208-file protected/excluded snapshot verified zero byte changes; all seven locked Wave-1/Wave-3 recipe regions matched their pre-edit snapshot. `src/scene/assetProvider.test.ts` asserts the four Wave-2 material/shader/uniform/slice/disposal behaviors, locked locals remain intact, `ClampToEdgeWrapping` is preserved, and all 286 combinations pass with zero leaks. No packages were installed; no commit or push ran. Live 360° browser appearance remains for Owner review.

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

## Visual Polish Pass 12 — True 24K Metallic Gold Foil + Remaining Wave-2 Fixes — 2026-12-26

Branch `feat/lichera-az`, HEAD `e3abb31`. Upgraded only `lichera-golden-flower`, `lichera-jasmine-lumire`, and `lichera-golden-crystal`. Locked Wave 1 (`lichera-black-forest`, `lichera-mystic-smoke`, `lichera-mystic-veil`), locked `lichera-dark-galaxy`, and Wave 3 (`lichera-dreamy-cloud`, `lichera-violet-allure`, `lichera-frozen`, `lichera-broken-crystal`) recipe entries were verified identical against the pre-edit snapshot; their shader branches were untouched.

### Linear color diagnostic
- Checked all new and existing Pass 12 color stops: 24K foil ramp, floral champagne-tan, warm marble, ivory/clear side colors, rose/clear rims, side-wall bases, and pigments enter GLSL strictly as `THREE.Color` uniforms. No raw sRGB `vec3(...)` hex-color literals were added. The `top_eye_pin` local-Y cutoff (`shellMaxY - 0.0001`) and lease-release disposal of cloned slice geometries/materials and base materials remain intact.

### Target changes
- **Shared 24K gold-foil helper:** computes `foilLum = dot(texRgb, vec3(0.299, 0.587, 0.114))` and remaps through `#4E2802 → #8F5105` (`0..0.35`), `#8F5105 → #D9930C` (`0.35..0.75`), and `#D9930C → #FFD64F` (`0.75..1.00`) with `THREE.Color` uniforms `resinFoilShadow`/`resinFoilAmber`/`resinFoilGold`/`resinFoilGlint`, plus crinkled perturbed normals and view-dependent sparkle `pow(abs(dot(vViewDir, perturbNormal)), 10.0)`.
- **Golden Flower:** hidden `letter_back` and approved clear shell/side walls retained; `letter_mid` UV scaled `(uv - 0.5) * 0.80 + 0.5`, clamped `[0.005, 0.995]` for `W` safety; low-frequency procedural `pocketMask` across `vLocalPos.xy` carves ~43.7% fully clear crystal gaps only in non-gold floral areas while `step(0.30, rawMetal)` preserves 100% of gold foil. Florals graded champagne-tan `#C8AD7E → #E4D1A9`; gold uses the 24K ramp. Depth slices at `Z = ±0.0020 m` render gold foil flakes only with `smoothstep(0.35, 0.72, rawMetal)` and sparse organic variation.
- **Jasmine Lumire:** retained `letter_mid` pearl-ivory marble + gold foil; warm marble ramp `#D6CEBF → #EDE7DC → #F6F2E8`; gold threshold `> 0.22` uses the 24K ramp. Depth slices at `Z = ±0.0020 m` render gold foil only via `smoothstep(0.32, 0.70, rawMetal) * 0.65`, eliminating the 3-layer white gap. 10 mm side walls use 5-tap XY sampling (center + four neighbors at `±0.028` UV radius, nudged 2% toward `0.5`) with `smoothstep(0.30, 0.65, avgWhiteMask)`; ivory side `#E6DFD2` at opacity `0.92` (clearcoat `1.0`), clear side opacity `0.24`, `fresnelBoost 0.50`, rim `#F7F3EA`, and subtle 24K specular edge.
- **Golden Crystal:** `letter_mid` uses the 24K gold ramp from `Tex_Lichera_GoldenCrystal.webp` with crisp separation `smoothstep(0.14, 0.52, texAlpha)`. Depth slices at `Z = ±0.0018 m` use per-slice spatial fragmentation plus `smoothstep(0.45, 0.85, texAlpha)` to remove lasagna stripes. Feathered diagonal split stays aligned to the texture: rose half fresh tint `#FA9EC2`, rim `#FFD0E4`, face alpha `0.14`, side opacity `0.28`, `fresnelBoost 0.54`, pink emissive lift `0.08`; clear half face alpha `0.04`, side opacity `0.22`, rim `#FFF6E5`, `fresnelBoost 0.50`.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 13,989 | `1999b09cb0a3db4d70ffca9da19facf812583604b359c867f513e4fbc02ba2f9` |
| `detached-checksums-wp1.json` | 19,110 | `9531177c1e91085a5b06a80a34744487e4d62db63bc0243026f53dbf96bbb9b2` |

The repinned detached inventory covers 59 entries and 7,286,652 bytes (1 manifest, 1 starter, 1 cavity, 1 recipe, 44 GLBs 5,615,944 bytes, 11 WebPs 1,394,258 bytes). All 59 entries match their sizes and SHA-256. `src/data/integrity/detachedChecksums.ts` and `tests/bootstrap/wp1-integrity.test.mjs` pins were synced (no POSIX `0444` checks). The 208-file protected/excluded snapshot verified zero byte changes; all eight locked/Wave-3 recipe entries matched their pre-edit snapshot. `src/scene/assetProvider.test.ts` covers the Pass 12 recipes, 24K `THREE.Color` uniforms/GLSL, UV/pocket/slice/noise behaviors, locked designs, and clean disposal across all 286 combinations. No packages were installed; no commit or push ran. Live 360° browser appearance remains for Owner review.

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

## Visual Polish Pass 13 — Wave-2 Closure — 2026-12-26

Branch `feat/lichera-az`, HEAD `e3abb31`. Upgraded only `lichera-golden-flower`, `lichera-jasmine-lumire`, and `lichera-golden-crystal`. Locked Wave 1 (`lichera-black-forest`, `lichera-mystic-smoke`, `lichera-mystic-veil`), locked `lichera-dark-galaxy`, and Wave 3 (`lichera-dreamy-cloud`, `lichera-violet-allure`, `lichera-frozen`, `lichera-broken-crystal`) recipe entries matched their pre-edit snapshot; their shader branches were untouched.

### Linear color, locks and disposal
- All new and existing Pass 13 target colors enter GLSL strictly through `THREE.Color` uniforms, including the bright 24K ramp, floral two-stop palette, pearl/marble endpoints, ivory/clear rims and side bases, and rose tint/rim/glow stops. No raw sRGB `vec3(...)` hex-color literals or `#RRGGBB` strings were added to shader source.
- Golden Crystal's approved 24K crinkled gold inlay, `letter_mid`, and sparse depth slices remain on the Pass 12 path; Pass 13 changed only the rose-quartz shell half. The `top_eye_pin` local-Y cutoff (`shellMaxY - 0.0001`), `swapCharm`, and all 286-combination lease-release disposal paths remain intact with zero disposed-twice or leaked slice/material spies.

### Target changes
- **Golden Flower:** replaced the diagonal `sin`/`cos` pocket mask with isotropic 3-octave hash/value-noise `resinFbm(vLocalPos.xy * 55.0)` using rotated octave matrices (`rotA`/`rotB`), remapped `fbmVal = 0.20 + 0.80 * resinFbm(...)`, and `floralMask = smoothstep(0.32, 0.72, fbmVal)`; offline area-weighted estimate is ~36.2% open crystal (target ~35–40%). Florals use `#D4B57E → #EFE0B8`, peak floral alpha `min(baseAlpha * floralMask, 0.78)`, while `step(0.30, rawMetal)` preserves non-floral 24K gold. Bright 24K ramp `#7A4606 → #E5A412 → #FFE46B` feeds crinkled foil and view-dependent sparkle; approved clear shell and side walls are unchanged.
- **Jasmine Lumire:** moved the milky pearl-ivory resin to outermost `letter_front_shell` for faces and 10 mm side walls/inner holes. The clean 9-tap Gaussian-weighted XY planar blur (center `0.25`, axial `0.125` at radius `0.025`, diagonal `0.0625` at `0.0176777`) clamps UVs to `[0.04, 0.96]` and drives `smoothstep(0.28, 0.62, smoothedMilky)`; side walls read only the smoothed mask (no side-edge raw texture UVs), removing barcode stripes and `R` hole gaps. Milky swirls mix `#EFE8DC → #FAF6EE` at opacity `0.96`; clear zone keeps base alpha `0.04`, side opacity `0.24`, `fresnelBoost 0.50`, rim `#FAF5EA`, clearcoat `1.0`, `clearcoatRoughness 0.015`, `ior 1.54`. Front/back faces add 24K surface gold accents (`#7A4606 → #E5A412 → #FFE46B`) where `metalness > 0.45` at alpha `0.65`. `letter_mid` (`opacity 0.96`) and two depth slices at `Z = ±0.0020 m` (`opacity 0.55`, `renderOrder 2`, `depthWrite false`) render gold foil flakes with sparse organic variation plus a soft wispy `#FAF6EE` seam edge; `letter_back` is hidden.
- **Golden Crystal:** upgraded only the rose-quartz half of `letter_front_shell`: base `#F47DB0`, blush-pink Fresnel/bevel rim `#FFB5D6`, face alpha `0.34`, side opacity `0.58`, `fresnelBoost 0.58`, clearcoat `1.0`, `clearcoatRoughness 0.015`, `ior 1.54`. Internal transmission glow adds `#E86BA0 * 0.28` on faces and rises to `#FFA8CE * 0.42` along Fresnel bevels and side walls, multiplied by `resinRoseMask`. Gold-foil half retains base alpha `0.04`, side opacity `0.22`, rim `#FFF6E5`.
- **Controls and tests:** updated the `crystal-epoxy`, `pearl-ivory`, `rose-split` shell/inlay shaders, added `resinNoiseGlsl`/`resolveFoilPalette` and rose glow uniforms/fields, updated the three Wave-2 recipes, `src/scene/assetProvider.test.ts` Pass 13 assertions (including locked designs and 286-combination disposal), and repinned the detached inventory, `detachedChecksums.ts`, and bootstrap pins.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 14,022 | `6e317c93a49680254e518111e7c60eafbddbd8e3ed3fed7aac605639b1a9e79d` |
| `detached-checksums-wp1.json` | 19,110 | `81cdf2156bd9513a328bad887be978d0b4213b7b78224020ed94c65f1cc6da54` |

The repinned detached inventory covers 59 entries and 7,286,685 bytes (1 manifest, 1 starter, 1 cavity, 1 recipe, 44 GLBs 5,615,944 bytes, 11 WebPs 1,394,258 bytes). All 59 entries match their sizes and SHA-256. `src/data/integrity/detachedChecksums.ts` and `tests/bootstrap/wp1-integrity.test.mjs` pins were synced with no POSIX `0444` checks. The 208-file protected/excluded snapshot verified 0 hash mismatches and `git diff HEAD` over those paths is empty; all eight locked/Wave-3 recipe entries matched their pre-edit snapshot. No packages were installed; no commit or push ran. Live 360° browser/GPU shader appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 673/673 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected 208-file baseline diff against HEAD | 0 | Empty diff; 0 snapshot hash mismatches |

## Visual Polish Pass 14 — Global Zoom-Out White-Glint Fix + Solid Opaque Jasmine + Sparse Airy Golden Flower — 2026-12-26

Branch `feat/lichera-az`, HEAD `e3abb31`. Pass 14 fixes the shared zoom-out white blow-out and upgrades only `lichera-golden-flower` and `lichera-jasmine-lumire`; locked Wave-1/Wave-3 recipes plus locked `lichera-dark-galaxy` and `lichera-golden-crystal` matched the pre-Pass-14 snapshot, with shared shader changes limited to distance-dependent view normalization/`pow()`/glint clamping and the Pass 14 Wave-2 branches.

### Root cause and global zoom-out fix
- **Root cause:** `src/scene/licheraHybrid.ts` wrote the vertex varying as `vViewDir = -mvPosition.xyz;` without normalization. At zoom-out, the interpolated `vViewDir` magnitude grows with camera distance; `resinGoldFoil` evaluated `pow(abs(dot(vViewDir, perturbNormal)), 10.0)`, so `dot(...)` exceeded `1.0` and `pow(..., 10.0)` exploded. The additive term `resinFoilGlint * (0.30 * foilSparkle)` then drove gold foil to solid white.
- **Fix:** fragment shaders now normalize view vectors (`vec3 viewDir = normalize(vViewDir);` and `normalize(geometryViewDir)`), `resinGoldFoil` normalizes both view and perturbed normal, clamps `abs(dot(...))` to `[0.0, 1.0]`, clamps `texRgb`/`foilLum`, and caps the additive glint with `float foilGlint = clamp(0.30 * foilSparkle, 0.0, 0.55);`. Every remaining `pow(base, exp)` base is clamped (`inlaySheen`, shell Fresnel, swirl, veil/side density), and final `gl_FragColor.a` is clamped to `[0.0, 1.0]`. `webpTexture` now sets `LinearMipmapLinearFilter`, `LinearFilter`, and `generateMipmaps = true` so distant WebP filtering stays bounded. Close-up golden-crystal and other locked recipe/shader branches were not otherwise changed.

### Target changes
- **Jasmine Lumire — solid opaque ivory + clear epoxy shell:** added `letter_front_shell_solid` on the same cached `letter_front_shell` geometry (`renderOrder: 1`, `transparent: false`, `depthWrite: true`, `FrontSide`, roughness `0.06`, clearcoat `1.0`, clearcoatRoughness `0.02`, ior `1.54`, envMapIntensity `1.5`, metalness `0`, black emissive). Its shader uses the 9-tap Gaussian XY blur radius `0.045` (diagonals `0.045 / sqrt(2) = 0.0318198`), UV clamp `[0.09, 0.91]`, steep-side bias `abs(vLocalNormal.z) < 0.35` (inward `0.16`, thresholds `0.28/0.62 → 0.16/0.46`), `discard` below `milkyMask 0.48`, and opaque warm ivory `alpha = 1.0` with `THREE.Color` uniforms `#C8BFB0 → #DFD8C8 → #ECE6DA`. Pass B shell is `renderOrder: 3`, `transparent: true`, `depthWrite: false`, `FrontSide`, clear-half base alpha `0.04`, side opacity `0.24`, `fresnelBoost 0.50`, rim `#F4EFE4`, subtle white-half sheen (`~0.02` face / `0.06` grazing), and surface gold accents where `metalness > 0.45` at alpha `0.55` via the 24K ramp `#7A4606 → #E5A412 → #FFE46B`. `letter_mid` (`renderOrder: 2`, `depthWrite: false`) and two slices at `Z = ±0.0020 m` render gold foil only; `letter_back` is hidden. Lease release disposes the Pass A sub-mesh material only and preserves the shared template geometry.
- **Golden Flower — sparse airy floral cutout:** widened crop `(uv - 0.5) * 0.74 + 0.5` clamped `[0.005, 0.995]`; isotropic 3-octave value/fbm cutout `float floralMask = smoothstep(0.53, 0.65, resinFbm(vLocalPos.xy * 55.0));` targets ~60–65% clear crystal on non-gold floral pixels. Low-metalness gold uses light clump variation `smoothstep(0.28, 0.46, resinFbm(vLocalPos.xy * 41.0 + vec2(9.2, 13.7)))`; larger foil (`metalness > 0.45`) stays bold/crisp across `letter_mid` and gold-only depth slices at `Z = ±0.0020 m` using safe 24K ramp `#7A4606 → #E5A412 → #FFE46B`. Floral palette is now `#D2B47D → #EAD8AC`, capped at `0.88` cluster opacity with `0.0` outside; approved clear shell/side walls are retained.
- **Controls/tests:** all target colors remain `THREE.Color` uniforms (no raw sRGB `vec3(...)` literals), and the `top_eye_pin` local-Y cutoff (`shellMaxY - 0.0001`) and zero-leak disposal are preserved. `src/scene/assetProvider.test.ts` added a source regression guard rejecting unnormalized view-vector dots/`pow()` and raw `pow()` bases, updated Pass 14 Golden Flower/Jasmine assertions, verified `LinearMipmapLinearFilter`/mipmaps, the two-pass solid mesh and shared geometry disposal, and all 286 combinations with zero leaks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 14,022 | `93c7bebcf24c48f094f1490c2f5cea0f34d179e9751d300d75f13672228b1a70` |
| `detached-checksums-wp1.json` | 19,110 | `319ef17012bffc015315706231ca5e34224dd6370767d28305343cc2bf3fd8a9` |

The repinned detached inventory covers 59 entries and 7,286,685 bytes (1 manifest 152,154 B, 1 starter 2,188 B, 1 cavity 108,119 B, 1 recipe 14,022 B, 44 GLBs 5,615,944 B, 11 WebPs 1,394,258 B). All 59 entries match sizes/SHA-256. `src/data/integrity/detachedChecksums.ts` and `tests/bootstrap/wp1-integrity.test.mjs` pins were synced with no POSIX `0444` checks. The 208-file protected/excluded snapshot verified 0 hash mismatches and `git diff HEAD` over protected paths is empty; all 9 locked/Wave-3 recipe entries matched their pre-Pass-14 snapshot. No packages were installed; no commit or push ran. Live 360° browser/GPU shader appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 674/674 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected 208-file snapshot/diff against HEAD | 0 | 0 mismatches; empty diff |

## Visual Polish Pass 15 — Jasmine WebGL2 Shader Repair + Golden Flower Shell Champagne Tint — 2026-12-26

Branch `feat/lichera-az`, HEAD `e3abb31`. Pass 15 repairs the disappeared Jasmine Lumire Pass A/Pass B shell shaders and updates only `lichera-golden-flower` outer `letter_front_shell` tint/internal reflection and `lichera-jasmine-lumire`. Approved Golden Flower interior (`letter_mid` + depth slices) is unchanged. Locked Wave-1/Wave-3 recipes plus `lichera-dark-galaxy` and `lichera-golden-crystal` matched the pre-Pass-15 snapshot (`/tmp/opencode/pass14-locks.json`), with their shader branches untouched.

### Step 1 root cause
- **Root cause:** Both Jasmine shell materials failed WebGL2 shader compilation while `letter_mid` and `top_eye_pin` (separate materials) rendered. `createMilkySolidMaterial` (Pass A) injected fragment code using `vLocalPos`/`vLocalNormal` without declaring those varyings in the fragment shader. Both Pass A and Pass B (`pearl-ivory`) inserted `resinMilkyMaskGlsl` before `#include <map_pars_fragment>` declared `uniform sampler2D map;`, so the helper functions referenced an undeclared `map` at function definition; Pass B also referenced the helpers at top-level before the declaration.
- **Fix:** custom varyings are declared once in vertex and fragment and assigned in vertex; custom uniforms are declared in fragment and registered in `shader.uniforms`; the `resinMilkyTap`/`resinMilkyMask` helper is injected after `#include <map_pars_fragment>` inside `#ifdef USE_MAP`, and sampling runs inside `#ifdef USE_MAP` in the `#include <map_fragment>` replacement. The milky mask is a simple unrolled 9-tap XY Gaussian (center 0.25, axial 0.125 at radius `0.032`, diagonal 0.0625 at `0.0226274`), UV clamped `[0.06, 0.94]` on faces and `[0.10, 0.90]` on steep side walls (`abs(vLocalNormal.z) < 0.35`), with per-tap `tex.a * (1.0 - smoothstep(0.25, 0.65, metalSample))`. All target colors remain `THREE.Color` uniforms (no raw sRGB `vec3(...)` literals), view vectors remain normalized and every `pow()` base clamped, map bindings keep `flipY: false` with `SRGBColorSpace` albedo and `NoColorSpace` metalness, and the `top_eye_pin` local-Y cutoff (`shellMaxY - 0.0001`) is unchanged.

### Target changes
- **Jasmine Pass A (`letter_front_shell_solid`):** shares cached `letter_front_shell` geometry, parented with exact copied `position`/`quaternion`/`scale`, `visible: true`, `renderOrder: 1`, `transparent: false`, `depthWrite: true`, `FrontSide`, roughness `0.08`, clearcoat `1.0`, clearcoatRoughness `0.02`, ior `1.54`, envMapIntensity `1.4`, metalness `0`, black emissive. Fragment `discard`s below `milkyMask 0.45`; otherwise opaque alpha `1.0` warm ivory ramp `#C7BEB0 → #DDD5C6 → #EAE4D7` with no white emissive blow-out. No white overdraw.
- **Jasmine interior + Pass B:** `letter_back` hidden; `letter_mid` (`opacity 0.96`, `renderOrder 2`, `depthWrite false`) plus two sparse gold depth slices at `Z = ±0.0020 m` (offsets `(+0.018,-0.015)` / `(-0.015,+0.018)`, scale `0.97`) use warm 24K ramp `#6E3E05 → #E09F10 → #FFE060` with tightened alpha cutoff (`step(0.12)` / `smoothstep(0.18,0.46)`; metal thresholds `0.40..0.56` main, `0.42..0.75` slices) to remove the muddy olive-gray dark fringe. Pass B `letter_front_shell` is `visible: true`, `renderOrder: 3`, `transparent: true`, `depthWrite: false`, `FrontSide`, clearcoat `1.0`, clearcoatRoughness `0.015`, ior `1.54`, base alpha `0.05`, side opacity `0.26`, fresnelBoost `0.52`, rim `#F5EFE2`. Clear/gold half (`milkyMask < 0.45`) uses surface gold where metalness `> 0.48` at alpha `0.50`; ivory half (`milkyMask >= 0.45`) `discard`s so Pass B never overdraws Pass A.
- **Golden Flower outer shell only:** `letter_front_shell` (`renderOrder 3`, transparent, depthWrite false, FrontSide, clearcoat `1.0`, clearcoatRoughness `0.015`, ior `1.54`) base crystal tint `#E8BD5B`, face baseAlpha `0.14`, face internal golden glow `#D9A234 * 0.12`, side walls `sideOpacity 0.34`, `fresnelBoost 0.54`, rim/side base `#FFE094`, side glow `#DFAA3D * 0.22`. `letter_mid` + depth slices remain on the approved Pass 14 path untouched.
- **Controls/tests:** `src/scene/assetProvider.test.ts` adds a focused GLSL hook regression test compiling the real `THREE.ShaderLib.physical` (Pass A/B/shell) and `THREE.ShaderLib.basic` (`letter_mid`) templates, asserting mutated include injections, every declared uniform present/defined in `shader.uniforms`, every custom `resin*` uniform declared, custom varyings declared once in vertex+fragment and assigned in vertex, Pass A/B mounted/visible/renderOrder/material properties, planar UV orientation matching `letter_mid`, map `flipY`/color spaces, and 286-combination zero-leak disposal. Extra Pass A material/slice geometries are disposed once; shared shell/template geometry is not disposed by the lease.
- **Controlled data:** updated only `lichera_design_recipes.json` entries for Golden Flower shell fields (`color`, `opacity`, `edgeColor`, `crystalGlowColor`, `crystalSideGlowColor`, side-wall `opacity 0.34`, `baseColor #FFE094`, `fresnelBoost 0.54`) and Jasmine shell/side-wall/foil/marble fields; `src/data/licheraHybridData.ts` adds optional `crystalGlowColor`/`crystalSideGlowColor`. Re-pinned `detached-checksums-wp1.json`, `src/data/integrity/detachedChecksums.ts`, and `tests/bootstrap/wp1-integrity.test.mjs` with no POSIX `0444` checks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 14,106 | `032620af272bbb2763309aab4aa911e46827c704121b0463ce3b24f5e8db3538` |
| `detached-checksums-wp1.json` | 19,110 | `d647ca15efe5b09f25ab5ac8797f5ac01e4c08e3727f9382c4cfddd4fed3455a` |

The repinned detached inventory covers 59 entries and 7,286,769 bytes (1 manifest 152,154 B, 1 starter 2,188 B, 1 cavity 108,119 B, 1 recipe 14,106 B, 44 GLBs 5,615,944 B, 11 WebPs 1,394,258 B). All 59 entries match sizes/SHA-256. The 208-file protected/excluded snapshot verified 0 hash mismatches and `git diff HEAD` over protected paths is empty; all 9 locked/Wave-3 recipe entries matched their pre-Pass-15 snapshot. No packages were installed; no commit or push ran. Live 360° browser/GPU shader appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 675/675 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |
| Protected 208-file snapshot/diff against HEAD | 0 | 0 mismatches; empty diff |

## Visual Polish Pass 16 — Jasmine Bold Opaque 24K Foil + Feathered Marble Seam + Clean Side Walls + Clearer Glass Sides — 2026-12-26

Branch `feat/lichera-az`, HEAD `e3abb31`. Pass 16 touches only `lichera-jasmine-lumire`; all 6 locked designs (`lichera-black-forest`, `lichera-mystic-smoke`, `lichera-mystic-veil`, `lichera-dark-galaxy`, `lichera-golden-crystal`, `lichera-golden-flower`) and all 4 Wave-3 designs matched their locked snapshots, with unchanged shader branches for the other wrap kinds.

### Target changes (Jasmine Lumire only)
- **Pass A embedded 24K gold foil:** `letter_front_shell_solid` remains opaque warm pearl-ivory (`#C7BEB0 → #DDD5C6 → #EAE4D7`, `transparent: false`, `depthWrite: true`, `renderOrder: 1`) and now samples crisp un-blurred albedo/metalness at the planar XY UV. Where `goldWeight = smoothstep(0.24, 0.58, goldMetal) * smoothstep(0.15, 0.50, goldAlpha)` (with `mix(1.0, 0.55, sideWeight)` subtle side continuation) applies, the rich 24K ramp `#6E3E05 → #E09F10 → #FFE060` (same `resinFoil*` `THREE.Color` uniforms, zoom-out-safe normalized/clamped glint) is blended into Pass A albedo/roughness (`0.20`) /metalness (`0.92`). Front/back `milkyMask` uses a tight 9-tap blur radius `0.014` so white resin does not swallow adjacent gold flakes.
- **Pass B bold outer gold + feathered marble bridge:** Pass B discards at `cutMilky >= 0.52` so it never overdraws Pass A; outside that core it renders the soft marble transition `featherAlpha = smoothstep(0.14, 0.52, rawMilky) * 0.82` and bold outer gold `goldOuterMask = smoothstep(0.32, 0.65, centerMetal) * smoothstep(0.20, 0.55, centerAlpha)` at alpha `0.92–0.96` on faces (`0.55` gentle side-bevel wrap) using the same 24K ramp.
- **Side-wall seam fix:** steep side walls (`abs(vLocalNormal.z) < 0.45`) use a dedicated wide 9-tap `sideMilkyMask` at radius `0.065` clamped `[0.12, 0.88]`, cutting at `cutMilky < 0.52` in Pass A, replacing the micro-oscillating thin horizontal white stripes with one smooth ivory-to-clear transition.
- **Clearer glass sides:** recipe `sideWall.opacity` `0.17`, `fresnelBoost` `0.46`, front/back base alpha `0.04`, rim/side tint `#F5EFE2`, clearcoat `1.0`, clearcoatRoughness `0.015`, ior `1.54` preserved. `top_eye_pin` cutoff `shellMaxY - 0.0001`, normalized view vectors, clamped `pow()`, `THREE.Color` uniforms, map `flipY: false`/color spaces, and zero-leak disposal are unchanged.
- **Tests/pins:** focused GLSL hook regression updated to Pass 16 assertions (real `ShaderLib.physical`/`basic`, declared uniforms/varyings, Pass A gold embed, Pass B mask/feather, side-wall mask, 286-combination zero leaks). Re-pinned recipe/inventory/detachedChecksums/bootstrap pins; no POSIX `0444` checks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 14,106 | `c3041010a8586688f3488df00770eaf6ce1c74ff16164e88e07c382c970ea935` |
| `detached-checksums-wp1.json` | 19,110 | `d909b032fdedb89a352e3f2f505ff13fc33b38bb3943a2f30b1c5c075e361556` |

The repinned inventory covers 59 entries / 7,286,769 bytes (1 manifest 152,154 B, 1 starter 2,188 B, 1 cavity 108,119 B, 1 recipe 14,106 B, 44 GLBs 5,615,944 B, 11 WebPs 1,394,258 B). No packages installed; no commit or push ran. Live 360° browser/GPU appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 675/675 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |
| Protected 208-file snapshot/diff against HEAD | 0 | 0 mismatches; empty diff |

## Visual Polish Pass 17 — Jasmine Planar Side-Wall Streak Stripes Eliminated (Front/Back Faces & Locked Designs Unchanged) — 2026-12-26

Branch `feat/lichera-az`, HEAD `e3abb31`. Pass 17 changes only the `pearl-ivory` shader branch (`lichera-jasmine-lumire`) in `src/scene/licheraHybrid.ts` and its regression assertions in `src/scene/assetProvider.test.ts`. `lichera_design_recipes.json` needed zero changes, so all Pass 16 checksum pins remain untouched. All 6 locked designs and all 4 Wave-3 designs matched their locked recipe snapshots; non-`pearl-ivory` wraps keep the original `smoothstep(0.25, 0.60, abs(vLocalNormal.z))` face weight.

### Root cause
On steep 10 mm side walls, arches and inner holes (`abs(vLocalNormal.z) < 0.70`), planar `(X, Y)` UV coordinates stay constant along Z (`-5 mm` to `+5 mm`). Sampling un-blurred planar gold foil (`goldWeight` in Pass A, `goldOuterMask` in Pass B) and un-blurred `rawMilky` (`featherAlpha` in Pass B) extruded texture specks into straight front-to-back barcode stripes.

### Surgical fix (Jasmine only)
- **Pass A (`letter_front_shell_solid`):** computes `faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z))`; planar gold is gated strictly to front/back faces via `resinGoldWeight *= faceWeight;` (no side extrusion); high-frequency marble variation blends smoothly toward the clean warm pearl-ivory midtone `#DDD5C6` via `ivory = mix(ivory, resinMarbleMid, sideWeight);`; all side walls/bevels use `effectiveMilkyMask = mix(sideMilkyMask, frontMilkyMask, faceWeight)` with wide blurred `sideMilkyMask` (radius `0.065`, clamp `[0.12, 0.88]`) and cutoff `if (effectiveMilkyMask < 0.52) discard;`, producing one smooth solid-ivory-to-clear transition with zero striped bands.
- **Pass B (`letter_front_shell`):** computes the same `faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z))` for `pearl-ivory`; uses the same `effectiveMilkyMask` with `if (effectiveMilkyMask >= 0.52) discard;` (exact complement of Pass A, zero gaps/overdraw); gates planar outer gold and planar marble feathering to front/back faces via `goldOuterMask *= faceWeight;` and `featherAlpha *= faceWeight;`. Steep 10 mm walls therefore render clean glossy solid pearl-ivory (`Pass A`) on the solid half and clean crystal-clear Fresnel glass (`Pass B`, `sideOpacity 0.17`, `fresnelBoost 0.46`) on the clear half, letting `letter_mid` and depth slices (`renderOrder: 2`) show through without barcode stripes.
- **Locked front/back faces:** at `faceWeight = 1.0` all Pass 16 face expressions/values are preserved (`frontMilkyMask` radius `0.014`, clamp `[0.06, 0.94]`, 24K `#6E3E05 → #E09F10 → #FFE060` foil ramp, bold outer gold `0.92–0.96`, feathered seam `smoothstep(0.14, 0.52, rawMilky) * 0.82`, clearcoat `1.0`, `clearcoatRoughness 0.015`, ior `1.54`, rim `#F5EFE2`). WebGL2/Linear/zoom-out discipline (`THREE.Color` uniforms, normalized viewDir, clamped `pow()`, `0.0`/`1.0` literals, `top_eye_pin` cutoff) preserved; zero GPU leaks across all 286 combinations.
- **Tests:** focused Pass 17 GLSL hook regression asserts `faceWeight` gating, `effectiveMilkyMask`, `frontMilkyMask`/`sideMilkyMask`, Pass A gold/marble side gating and Pass B gold/feather side gating against real `ShaderLib.physical`/`basic` templates, plus 286-combination zero-leak assertions.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 675/675 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |
| Protected 208-file snapshot/diff against HEAD | 0 | 0 mismatches; empty diff (all 6 locked + 4 Wave-3 recipes unchanged; zero `0444` checks; no `swapCharm` diff) |

No recipe JSON change, no re-pin, no packages installed, no commit or push. Live 360° browser/GPU appearance remains for Owner review.

## Visual Polish Pass 18 — Wave-3 Photo-Matched Upgrade (Dreamy Cloud, Violet Allure, Frozen, Broken Crystal) — 2026-12-26

Branch `feat/lichera-az`, HEAD `e48cd64`. Pass 18 upgrades only the four Wave-3 recipes and their shared hybrid shell/back/inclusion shader paths; the seven locked Wave-1/2 recipes (`lichera-black-forest`, `lichera-mystic-smoke`, `lichera-mystic-veil`, `lichera-dark-galaxy`, `lichera-golden-crystal`, `lichera-golden-flower`, `lichera-jasmine-lumire`) remain byte-equivalent at the recipe-object level to the pre-Pass-18 lock snapshot `/tmp/opencode/pass18-locks.json`. No `.glb`/`.webp`, `swapCharm`, protected 208-file snapshot, package manifest, or domain/application/UI file changed.

### Wave-3 changes
- **Dreamy Cloud (`dreamy-cloud`):** `letter_back` and `letter_mid` hidden; unified ocean-teal translucent shell `#00769E` (`baseAlpha 0.42`, clearcoat `1.0`, clearcoatRoughness `0.015`, ior `1.54`, envMapIntensity `2.0`, internal glow `#048BB5 * 0.24`, side glow `#007EA8 * 0.30`, side opacity `0.70`, fresnelBoost `0.56`, rim `#4FE0FA`, side base `#007EA8`, clamped pearlescent micro-shimmer `#4FE0FA`). 6–8 organic horizontal cloud clusters (4–6 overlapping puffs each, ±1.5–3.2 mm X / ±0.5–1.3 mm Y / ±0.6–1.2 mm Z offsets, `|Z| <= 0.0022 m`, horizontal aspect, ±15° tilt), opaque/depthWrite `InstancedMesh` `renderOrder: 2`, `MeshStandardMaterial` roughness `0.92` / metalness `0.0`, procedural cotton fbm normal displacement and `#F4FAFC → #7CB9CC` shading via `THREE.Color` uniforms.
- **Violet Allure (`violet-allure`):** opaque milky pearl-white back `#ECE8F2` (roughness `0.06`, metalness `0.0`, clearcoat `1.0`, clearcoatRoughness `0.018`, ior `1.54`, envMapIntensity `1.5`, emissive `#26242D * 0.6`); clear front shell (`baseAlpha 0.04`, clearcoat `1.0`, clearcoatRoughness `0.015`, ior `1.54`, envMapIntensity `2.0`), sides `sideOpacity 0.16`, fresnelBoost `0.46`, rim `#F2EEFA`; deterministic diagonal clustered hexes with ~32% clean white space, three tiers (`1.25–1.75×`, `0.70–1.05×`, `0.22–0.42×`), `Z ∈ [+0.0008, +0.0036] m`, ±18° tilt, palette `#28084F`/`#6B1FC4`/`#A855F7`/`#D99BFF`, metalness `0.88`, roughness `0.16`, zoom-safe `pow(..., 12.0)` glints capped at `0.55` (`#D99BFF` uniform).
- **Frozen (`frozen`):** solid glossy jet-black opaque back `#06080D` (roughness `0.05`, metalness `0.0`, clearcoat `1.0`, clearcoatRoughness `0.015`, ior `1.54`, envMapIntensity `1.8`); deep sapphire shell `#0B3E73` (`baseAlpha 0.34`, internal glow `#105596 * 0.16`, side glow `#0C4B88 * 0.22`, clearcoat `1.0`, clearcoatRoughness `0.015`, ior `1.54`, envMapIntensity `2.0`), sides `sideOpacity 0.60`, fresnelBoost `0.54`, rim/side base `#6ED0FF`/`#0C4B88`; 100% full-letter dense three-tier starry hexes (`1.15–1.65×`, `0.60–1.00×`, `0.18–0.36×`), `Z ∈ [+0.0008, +0.0036] m`, ±20° tilt, palette `#0A2F6E`/`#1668B2`/`#2D9CDB`/`#7EE2FF`/`#E4F6FF`, metalness `0.90`, roughness `0.15`, zoom-safe `pow(..., 14.0)` glints capped at `0.55` (`#E4F6FF` uniform).
- **Broken Crystal (`broken-crystal`):** diagonal split/dark-gray path removed (`splitTexture`, `proceduralSplit`, split canvas/UV seam all gone); opaque creamy pearl back `#E7E2D8` (roughness `0.06`, metalness `0.0`, clearcoat `1.0`, clearcoatRoughness `0.018`, ior `1.54`, envMapIntensity `1.5`, emissive `#26231E * 0.5`); front shell pearl-white veil `#EFECE4` (`baseAlpha 0.28` fading smoothly to `0.04` over the bottom shard zone using shared wavy boundary `0.38 + wave(x) * 0.06` and `smoothstep`, no diagonal seam), sides `sideOpacity 0.22`, fresnelBoost `0.48`, rim `#F5F2EA`, clearcoat `1.0`, clearcoatRoughness `0.015`, ior `1.54`, envMapIntensity `2.0`; three overlapping angular shards per bottom cavity point plus transition flecks, tight XY jitter, `Z ∈ [+0.0008, +0.0036] m`, flattened `scaleZ 0.35–0.55` vs `scaleX/Y 0.55–1.45×`, varied rotations, palette `#EBD0A0`/`#DEA18A`/`#8C5B3A`/`#EAE8E4`, metalness `0.94`, roughness `0.12`, envMapIntensity `2.3`, zoom-safe `pow(..., 14.0)` glints capped at `0.55` (`#EAE8E4` uniform).
- **WebGL2 / Z-safety / GPU discipline:** all target colors ride `THREE.Color` uniforms (no raw `#RRGGBB` literals in custom GLSL), view vectors normalized, every `pow()` base clamped to `[0.0, 1.0]`, glints capped at `0.55`, float literals `0.0`/`1.0`, `top_eye_pin` cutoff preserved (`shellMaxY - 0.0001`), all particle instances kept inside the letter interior and strictly in front of `letter_back` on backed designs and below shell front Z; cloned/created materials and instance buffers disposed on lease release/provider disposal, with `createHybridBatches` capacity `maxInclusionPoints * 8` for Wave-3 density and shared cached GLB geometries never disposed.
- **Tests/pins:** `src/scene/assetProvider.test.ts` adds Pass 18 real-`ShaderLib.physical`/`standard` template hook tests, varying/uniform declaration checks, include-anchor ordering, exact Wave-3 uniform colors/values, normalized viewDir/clamped-pow/no-hex checks, Dreamy hidden back/mid + ocean-teal shell + 6–8 clustered cloud groups, Violet pearl back + 3-tier diagonal clusters, Frozen dark black back + full-letter stars, Broken no-split + pearl back + bottom-settled shards/flecks, seven locked recipe hash pins, and 286-combination Wave-3 placement/material/zero-leak assertions. Re-pinned recipe/inventory (`detached-checksums-wp1.json`), `src/data/integrity/detachedChecksums.ts`, and `tests/bootstrap/wp1-integrity.test.mjs` (`INVENTORY_PIN`, `INVENTORY_BYTES`, `JSON_PINS`); no POSIX `0444` checks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 17,808 | `1975ba95b1986eb4977a1058dde43712b1b9ee5fa82ce7774d5c537aa2a2cbcb` |
| `detached-checksums-wp1.json` | 19,110 | `b8c7726b858751a3a7337f5e17bdd0231b4a26630502facb58c037f790fc88ea` |

The repinned inventory covers 59 entries / 7,290,471 bytes (1 manifest 152,154 B, 1 starter 2,188 B, 1 cavity 108,119 B, 1 recipe 17,808 B, 44 GLBs 5,615,944 B, 11 WebPs 1,394,258 B). No packages installed; no commit or push ran. Automated checks only; live 360° browser/GPU appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 678/678 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline diff against `4f7a37b` | 0 | Empty diff |
| Protected 208-file snapshot/diff against HEAD | 0 | 0 mismatches; 7 locked recipe snapshots identical; no `swapCharm` diff |

## Visual Polish Pass 19 — Wave-3 High-Fidelity Overhaul (Dreamy Cloud, Violet Allure, Frozen, Broken Crystal) — 2026-12-26

Branch `feat/lichera-az`, HEAD `e48cd64`. Pass 19 upgrades only the four Wave-3 recipes and their shared hybrid shell/back/inclusion/cotton paths; the seven locked Wave-1/2 recipes (`lichera-black-forest`, `lichera-mystic-smoke`, `lichera-mystic-veil`, `lichera-dark-galaxy`, `lichera-golden-crystal`, `lichera-golden-flower`, `lichera-jasmine-lumire`) remain identical to their Pass 18 lock hashes. No `.glb`/`.webp`, `swapCharm`, package manifest, domain/application/UI, or protected source changed.

### Wave-3 changes
- **Shared sampler (`src/scene/licheraHybrid.ts`):** deterministic `sampleInteriorPointsFromMidMesh(letterMidMesh, letterCode, count, seed, options)` extracts XY triangles from indexed and non-indexed `letter_mid.geometry` with a `WeakMap` cache, samples cumulative-area-weighted barycentric points via seeded PRNG `r1/r2`, enforces an interior boundary margin and optional minimum spacing (including letter contours/holes), and falls back to jittered pairwise `lichera_cavity_points.json` interpolation only when no geometry triangles exist.
- **Dreamy Cloud (`dreamy-cloud`):** `letter_back` and `letter_mid` hidden; translucent teal shell `#0086B3` (`baseAlpha 0.34`, glow `#0098C8 * 0.24`, side glow `#008CB8 * 0.28`, clearcoat `1.0`/`0.015`, ior `1.54`), sides `sideOpacity 0.66`, `fresnelBoost 0.56`, rim `#5CE8FF`. Replaced Cloud GLB crumbs with procedural `IcosahedronGeometry(0.0016, 7)` cotton tufts (Three r187 detail 7 = 1,280 triangles), 4-octave 3D value-noise fBM `±32%` normal displacement and area-weighted recomputed normals, `MeshStandardMaterial` roughness `0.94` / metalness `0.0` / depthWrite `true`, palette `#F8FCFE`/`#B4D5E2` with emissive `#485860`; `InstancedMesh` clusters across 6–8 centers spaced `>= 9 mm`, 12–16 tightly overlapping tufts per cluster (core 5–7 + fringe 7–9), measured cluster bounds `7–11 × 3.2–5.2 × 2.6–3.8 mm`, `|Z| <= 0.0024 m`. Narrow letter `I` fits 5 clusters / 80 puffs below nominal density because its contour cannot hold 6 centers at `>= 9 mm`; accepted and documented. Cloud inclusion GLBs remain in inventory/media parity but are not loaded or acquired for procedural Dreamy; cotton geometry is lease-owned and disposed once on release.
- **Violet Allure (`violet-allure`):** opaque pearl-white back `#D4D0DC` (roughness `0.08`, clearcoat `1.0`/`0.02`, ior `1.54`, envMapIntensity `1.15`, emissive `#0D0C12 * 0.2`); clear shell `baseAlpha 0.04`, sides `sideOpacity 0.16`, `fresnelBoost 0.44`, rim `#ECE8F4`; 220–300 triangle-sampled instances in 2–3 organic cluster zones with diagonal flow and ~30% clean breathing space, `Z ∈ [+0.0010, +0.0038] m`, ±18° tilt; four tiers 15%/25%/25%/35% (`1.55–2.25×`, `0.85–1.30×`, `0.42–0.70×`, `0.16–0.32×`); palette weights 35% `#1E043D`, 35% `#470E8C`, 20% `#6E1BC7`, 10% `#B152FF`; metalness `0.90`, roughness `0.15`, normalized viewDir, `pow(..., 14.0)` glints capped at `0.55`.
- **Frozen (`frozen`):** glossy jet-black opaque back `#05070B` (clearcoat `1.0`/`0.015`, envMapIntensity `1.8`); deep sapphire shell `#093668` (`baseAlpha 0.34`, sides `sideOpacity 0.58`, `fresnelBoost 0.48`, rim `#4EB8F0`); 450–600 uniformly triangle-sampled wall-to-wall multi-depth instances covering 100% letter area, `Z ∈ [+0.0010, +0.0038] m`, ±22° tilt; four tiers 18%/27%/23%/32% (`1.50–2.35×`, `0.80–1.30×`, `0.38–0.68×`, `0.14–0.28×`); palette weights 35% `#051D45`, 30% `#09396E`, 20% `#0E5B8A`, 10% `#38B6E8`, 5% `#C6F3FF` plus `#D8F7FF` glint; metalness `0.92`, roughness `0.14`, `pow(..., 16.0)` glints capped at `0.55`.
- **Broken Crystal (`broken-crystal`):** opaque pearl-ivory back `#D2CBC0` (roughness `0.08`, clearcoat `1.0`/`0.02`, ior `1.54`, envMapIntensity `1.15`, emissive `#0B0A09 * 0.2`); warm beige translucent shell `#DDD0BC` fading from `baseAlpha 0.20` at the bottom shard zone to `0.36` above the wavy boundary via `smoothstep`, glow `#C8B89E * 0.08`, sides `sideOpacity 0.44`, `fresnelBoost 0.48`, rim `#F0E5D2`, side glow `#C4B39A * 0.14`; 160–220 triangle-sampled bottom-packed instances filtered to `yNorm <= 0.38 + wave(x) * 0.05` plus 15 tiny flecks in the `0.05` band above the boundary, `Z ∈ [+0.0010, +0.0038] m`; four tiers 18%/30%/28%/24% with flattened Z scales `0.35/0.32/0.28/0.22`; palette weights 20% `#3D2414`, 25% `#C9866E`, 35% `#EED09B`, 20% `#F5F0E6`; `flatShading: true`, metalness `0.94`, roughness `0.10`, envMapIntensity `2.2`, normalized viewDir, clamped `pow(..., 16.0)` facet glints capped at `0.55`.
- **Tests/pins:** `src/scene/assetProvider.test.ts` updated for Pass 19 hook/uniform checks, normalized/clamped GLSL discipline, sampler indexed/non-indexed/fallback/determinism tests, deterministic procedural cotton geometry + lease disposal, Dreamy cluster bounds/tiers/spacing, Wave-3 high-density counts/tier quotas/palettes/Z-safety/tilt assertions across all 286 letter/design pairs, exactly-once material/geometry disposal (cotton geometry and per-lease extras; shared GLB inclusion template geometries never disposed early), and exact seven locked recipe SHA-256 pins. Re-pinned recipe/inventory: `detached-checksums-wp1.json`, `src/data/integrity/detachedChecksums.ts`, and `tests/bootstrap/wp1-integrity.test.mjs` (`INVENTORY_PIN`, `INVENTORY_BYTES`, `JSON_PINS`); no POSIX `0444` checks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 19,672 | `7fe1e40b68075204be14732fc7a801ee585060d6a0ac6b749d5b3310fa41d145` |
| `detached-checksums-wp1.json` | 19,110 | `059f6ca55293fdf74c287957104fced643e62e94b64861180e01be1a547a799b` |

The repinned inventory covers 59 entries / 7,292,335 bytes (1 manifest 152,154 B, 1 starter 2,188 B, 1 cavity 108,119 B, 1 recipe 19,672 B, 44 GLBs 5,615,944 B, 11 WebPs 1,394,258 B). No packages installed; no commit or push ran. Automated Node/Vitest evidence only; live 360° browser/GPU appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 680/680 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed (19.67 kB recipe, 19.11 kB inventory) |
| `git diff --check` | 0 | Clean |
| Exact protected baseline diff against `4f7a37b` | 0 | Empty diff |
| Broad protected paths diff against HEAD | 0 | Empty diff |

## Visual Polish Pass 20 — Global Straight-On Glitter Glare Fix + Full Wave-3 Precision Overhaul — 2026-12-27

Branch `feat/lichera-az`, HEAD `e48cd64`. Pass 20 upgrades only the four Wave-3 recipes and their shared hybrid shell/back/rear/cotton/inclusion paths; the seven locked Wave-1/2 recipes (`lichera-black-forest`, `lichera-mystic-smoke`, `lichera-mystic-veil`, `lichera-dark-galaxy`, `lichera-golden-crystal`, `lichera-golden-flower`, `lichera-jasmine-lumire`) remain unchanged and hash-pinned. No `.glb`/`.webp`, `swapCharm`, package manifest, domain/application/UI, or protected source changed.

### Wave-3 changes
- **Dreamy Cloud (`dreamy-cloud`):** `letter_back`/`letter_mid` stay hidden; added a disposable transparent `BackSide` rear cerulean volume (`#007AA8`, opacity `0.8`, `renderOrder: 1`, `depthWrite: false`) sharing the front shell geometry with material-only disposal and no raycast; front shell opacity `0.16` (`#009ED4`), top sheen `#0AAEE0 * 0.08`, side opacity `0.68`, rim `#5CEEFF`. Replaced cotton with smooth 180-triangle `IcosahedronGeometry(0.0010, 2)` puffs (roughness `0.96`, metalness `0`, `#F4FAFC`/`#C2D9E3`/`#89B5C7` light/shadow/underside uniforms), 6–8 strictly-contained spaced clusters (`isPointInsideMidMesh` margin `0.0022 m`, spacing `8.5 mm`, 14–22 puffs/cluster, tufts `.85–1.35`, wisps `.45–.75`, base `-0.6..0 mm`, dome `+0.8..+1.9 mm`, `|Z| <= 0.0020 m`).
- **Violet Allure (`violet-allure`):** keeps pearl back; 240–300 instances with palette weights `[.35,.35,.2,.1]` (`#1B0338`/`#3B0875`/`#6414BD`/`#A242F5`), metalness `.44`, roughness `.35`, env `.48`, 4 tiers, 30% clean space, `Z `.0009–.0033`, shell side `.24` (`#E8E4F0`), rim `#F8F5FD`, side glow `#DCD7E8 * .12`; glints use randomized facet directions in an off-axis `±45°` cone, power `38`, flash `#F2D4FF`, preventing straight-on glare wash-out.
- **Frozen (`frozen`):** 550–650 instances with palette weights `[40,30,20,7,3]%` (`#04183B`/`#083266`/`#0C5082`/`#2EA6DB`/`#B8EEFF`), metalness `.45`, roughness `.35`, env `.45`, tiers `14/28/28/30%`, `Z `.0009–.0034`; off-axis `±48°` cone glints power `38`, flash `#C8F6FF`; starry micro-glitter shader on `letter_back` front faces only (`isFrontFace` gate, `floor(vLocalPos.xy * 1800.0)` grid, `#06244F`/`#0E4D7A`/`#B8EEFF`, intact sides pure `#05070B`); shell deep sapphire `#083566`, front `.30`, side `.56`, fresnel `.34`, rim `#2E8AD0`.
- **Broken Crystal (`broken-crystal`):** 260–340 metallic mirror-facet chips (`metalness .55`, roughness `.24`, env `1.2`, `flatShading: true`, 3-light h24 facet highlights + rim gleam `pow(clamp(1-abs(dot(viewDir,faceN)),0,1),3.0)`, mirror gold `#F0D3A0`, flash `#FFF6E2`), weights `[20,25,35,20]%` (`#3A2315`/`#D6947A`/`#F0D3A0`/`#EFEAE0`); bottom boundary `yNorm <= 0.37 + bottomWave * .045` with ~18 flecks in the band above, containment via `isPointInsideMidMesh`, `Z `.0009–.0034`; asymmetric XY scales, zScale tiers `.36/.32/.26/.22`, random 3D rotations; upper shell `#E8DFCE` `.38`/side `.78`/lift `#D4C7B0 * .24`, lower `#E2D3BA` `.16`/side `.46`/glow `#CBB99E * .16`, rim `#F7EFE0`; back `#D4CDC2` clearcoat `1`, emissive `#0B0A09`.
- **WebGL2 / lifecycle discipline:** all colors ride `THREE.Color` uniforms; view vectors normalized; every `pow()` begins `pow(clamp(`; float literals preserved; `top_eye_pin` cutoff `shellMaxY - 0.0001` preserved. Shared cached GLB inclusion geometries are never mutated or disposed; `createHybridBatches` wraps facet placements with lease-owned cloned attributes/index plus `aFacetDir`, and release disposes every wrapper attribute/index/geometry exactly once across all 286 combinations. Rear volume/cotton/extra materials and geometry are lease-owned and disposed once; shared shell geometry is not disposed.

### Tests and pins
- `src/scene/assetProvider.test.ts` adds Pass 20 real-WebGL2 template hook checks for rear-volume, starry-back, 3-light mirror-facet/off-axis glint and smooth cotton shaders, `isPointInsideMidMesh` margin/hole/invalid-geometry tests, 180-triangle smooth cotton geometry tests, Dreamy cluster containment/spacing/depth/tier/palette tests including narrow letters, direct `createHybridBatches` cached-geometry immutability and wrapper disposal tests, and 286-combination rear-volume/wrapper/cotton/material zero-leak checks; seven locked recipes remain hash-pinned.
- Re-pinned `lichera_design_recipes.json`, `detached-checksums-wp1.json`, `src/data/integrity/detachedChecksums.ts`, and `tests/bootstrap/wp1-integrity.test.mjs` (`INVENTORY_PIN`, `INVENTORY_BYTES`, `JSON_PINS`); no POSIX `0444` checks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 20,477 | `cc07516ced8e2b2a87d5afd123ac620f81b253ee458db2ad11c6aa7e6cef8988` |
| `detached-checksums-wp1.json` | 19,110 | `040d0ac3345c06a724d61302132c5ff73c730f831bba5b399f00697006767341` |

The repinned inventory covers 59 entries / 7,293,140 bytes (1 manifest 152,154 B, 1 starter 2,188 B, 1 cavity 108,119 B, 1 recipe 20,477 B, 44 GLBs 5,615,944 B, 11 WebPs 1,394,258 B). No packages installed; no commit or push ran. Automated Node/Vitest evidence only; live 360° browser/GPU appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 683/683 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed (20.47 kB recipe, 19.11 kB inventory) |
| `git diff --check` | 0 | Clean |
| Exact protected baseline diff against `4f7a37b` | 0 | Empty diff |
| Broad protected paths diff against HEAD | 0 | Empty diff |

## Visual Polish Pass 21 — Final Wave-3 Precision Polish (Dreamy Cloud, Frozen, Broken Crystal) — 2026-12-27

Branch `feat/lichera-az`, HEAD `e48cd64`, built on the uncommitted Pass 20 tree. Pass 21 refines only Dreamy Cloud, Frozen and Broken Crystal plus their shared hybrid shader/placement helpers. The eight locked Wave-1/2/3 designs (`lichera-black-forest`, `lichera-mystic-smoke`, `lichera-mystic-veil`, `lichera-dark-galaxy`, `lichera-golden-crystal`, `lichera-golden-flower`, `lichera-jasmine-lumire`, `lichera-violet-allure`) match their per-design SHA-256 pins, including the newly pinned Violet `36c8486bafb5c5cd93fb10656b096f58e23032aa75e1991c6c7060bb114836cf`. No `.glb`/`.webp`, `swapCharm`, package manifest, domain/application/UI, or protected source changed.

### Wave-3 changes
- **Frozen (`frozen`):** `letter_back` front faces stay `#04152E` with two rotated ultra-fine jittered circular speckle layers (`starAngles 37°`, scales `3800.0`/`5400.0`, jitter centers `[0.25, 0.75]`, `smoothstep(0.32, 0.08, d)`) in `#093B70`/`#12659C`, plus ~10% off-axis `#A6F0FF` spark; `isFrontFace = smoothstep(0.55, 0.85, vLocalNormal.z)` keeps `#05070B` obsidian sides/back. Storage `starryColors` has four entries `[#04152E, #093B70, #12659C, #A6F0FF]`. Inclusion palette last stop deepened `#B8EEFF → #5ABCE8`; shell rim `#1E6CA8`; side-wall Fresnel `.26`; 550–650 off-axis `±48°` facet glints retained.
- **Dreamy Cloud (`dreamy-cloud`):** rear `BackSide` volumetric shell `#00455E`, opacity `.86`, glow `#006B8C * .12`, pearlescent micro-shimmer `.04`, `renderOrder: 1`, transparent, `depthWrite: false`, sharing front shell geometry with material-only disposal. Front shell faces `#005A78` alpha `.14`, glow `#006E8E * .03`, clearcoat `1.0`/roughness `.015`/ior `1.54`; sides/inner holes opacity `.62`, Fresnel `.40`, natural teal rim `#2CA6C8`, subtle side glow `#005C7A * .10`; no top sheen or dark inner-hole silhouette. Procedural `IcosahedronGeometry(0.00105, 2)` puffs with `±22%` bumpy noise and cotton shader uniforms `#F0F6F8` raised fibers, `#8AAFB9` teal-gray creases, `#4A8094` deeper Z back-fibers. Rebuilt cloud placement as 7–8 elongated torn-cotton banks (spacing `7.2 mm`, width `8–13 mm`, height `3.0–4.6 mm`, depth `2.2–3.4 mm`, `18–26` puffs/bank, `130–185` total) with 5–8 horizontal core tufts spanning `-5.5..+5.5 mm` (`dy ±0.9 mm`, `dz -0.0018..+0.0016 m`, core multipliers X `1.35–1.95`, Y `.75–1.15`, Z `.75–1.05`), 3–5 upper cumulus puffs (`+0.8..+1.8 mm`), and 8–12 ragged fringe tufts (scale `.42–.78`), all checked with `isPointInsideMidMesh(tx, ty, radius * .95)` and gracefully tucked/shrunk, depth capped at `|Z| <= 0.0036 m`.
- **Broken Crystal (`broken-crystal`):** pearl back `#D4CDC2`, clearcoat `1.0`, emissive `#0A0908`; front-face-only bottom `~37%` crushed-foil Voronoi under-bed (`scale 550.0`, `#3D291C`/`#6D4E3E`/`#96795C`/`#7B7066`, gated by `isFrontFace` and `bottomBedMask = smoothstep(0.39, 0.31, yNorm + wavyNoise(x) * 0.045)`), keeping upper 63%/back pearl-white. 340–420 chunky 3D chips below the wavy boundary plus 15 edge flecks, all inside `letter_mid`, `Z ∈ [+0.0008, +0.0034] m`, tier shares `18/34/30/18%` with base ranges `0.95–1.25`/`0.62–0.92`/`0.36–0.60`/`0.18–0.34` and per-axis ranges (`scaleX .55–1.25`, `scaleY .48–1.15`, `scaleZ .45–.65`), `rotationX/Y` strictly `±28°`, full `0–360°` Z roll, no `.22` needles. Facet material `flatShading: true`, metalness `.50`, roughness `.28`, env `.65`; palette weights `[25,30,30,15]%` (`#4E3728`/`#8E6352`/`#B59368`/`#948B81`); off-axis `aFacetDir` within `±45°` drives three-half Blinn-Phong mirror glints power `44.0`, flash `#FDEBD2`, capped `<= 0.36`. Outer shell upper 63% `#E6DAC6` face `.26`/side `.82`/lift `#D4C6AE * .28`, rim `#F5ECDC`; lower 37% `#D9C8AF` face `.14`/side `.48`/side lift `#C4B196 * .16`, clearcoat `1.0`/`.015`, ior `1.54`; dark charcoal rim removed.
- **WebGL2 / lifecycle discipline:** all target colors ride `THREE.Color` uniforms; view vectors normalized; every `pow()` starts `pow(clamp(` with `[0.0, 1.0]` bases; `0.0`/`1.0` literals preserved; `top_eye_pin` cutoff `shellMaxY - 0.0001` unchanged. Shared cached GLB geometries are never mutated or disposed; rear material, lease-owned cotton geometry, and per-lease facet wrapper attributes/index/geometry are disposed exactly once; 286 combinations report zero geometry/material leaks.
- **Tests/pins:** `src/scene/assetProvider.test.ts` updated for Pass 21 real-WebGL2 template hooks/uniforms/varyings, circular Frozen starry shader and off-axis spark, Dreamy rear volume/cotton shader/packing containment and ranges, Broken Voronoi under-bed, mirror glint and `±28°` bottom shards, lease disposal, eight locked recipe hashes (including Violet), normalized/clamped-pow discipline, and the 286-combination zero-leak sweep. Re-pinned `lichera_design_recipes.json`, `detached-checksums-wp1.json`, `src/data/integrity/detachedChecksums.ts`, and `tests/bootstrap/wp1-integrity.test.mjs` (`INVENTORY_PIN`, `INVENTORY_BYTES`, `JSON_PINS`); no POSIX `0444` checks.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 21,597 | `a5a4bed63ae1d1d61533a6128fe1175a0df9cca0dfb79c9ae62c0361a7a840eb` |
| `detached-checksums-wp1.json` | 19,110 | `55b0cc923bb1f00f551ee888d86d7a0440f95099d984765b8a6f36eb0f43f8f2` |

The repinned inventory covers 59 entries / 7,294,260 bytes (1 manifest 152,154 B, 1 starter 2,188 B, 1 cavity 108,119 B, 1 recipe 21,597 B, 44 GLBs 5,615,944 B, 11 WebPs 1,394,258 B). No packages installed; no commit or push ran. Automated Node/Vitest evidence only; live 360° browser/GPU appearance remains for Owner review.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | Passed |
| `npm run lint` | 0 | Passed with zero warnings |
| `npm test` | 0 | 42/42 files, 683/683 tests |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15/15 tests |
| `npm run test:bootstrap` | 0 | 8/8 tests passed |
| `npm run build` | 0 | Production build passed (21.59 kB recipe, 19.11 kB inventory) |
| `git diff --check` | 0 | Clean |
| Exact protected baseline diff against `4f7a37b` | 0 | Empty diff |
| Broad protected paths diff against HEAD | 0 | Empty diff |

## Visual Polish Pass 22 — Final Wave-3 Closure — 2026-12-27

Applied on the uncommitted Pass 21 tree at `feat/lichera-az` / `e48cd64`.

- **Dreamy Cloud** uses four closed, smooth cotton prototypes and 4–7 individually spaced clouds per letter. The B and F tests check the 10.5 mm minimum center distance, the 4.8 mm horizontal gap for clouds on the same band, and containment within the actual letter outlines. The approved ocean-teal shell and rear volume retain their Pass 21 settings. Three.js r187 detail 10 produces 2,420 triangles per prototype, close to the requested density. Detail 4 produces 500.
- **Frozen** uses the four midnight-navy hex colors at 50/32/15/3%, 52-power off-axis flashes, and three independently jittered stardust layers on the front face of the backing. The sides and rear use the approved obsidian backing color.
- **Broken Crystal** uses a plain glossy pearl-white backing and 430–480 bottom-zone shards plus 15 flecks. Placement accounts for the rotated shard geometry and keeps it above the backing, within the letter outline and between +0.6 and +3.4 mm in Z. The approved shard geometry, material and warm beige shell retain their Pass 21 settings.

The eight locked recipe blocks match the entry bytes and their existing SHA-256 pins. Automated coverage includes all 286 letter/design pairs, shader hooks against Three.js physical and standard templates, and exactly-once disposal for lease-owned resources. Live GPU appearance remains unverified.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 19,877 | `6668573f47046f1191983d26222aae57cec6debae5cafb5ac14af85ae470974b` |
| `detached-checksums-wp1.json` | 19,110 | `d89398a50381dff55af8f10749ff4950d3e7794546a5182a906bfbc520313825` |

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | TypeScript passed |
| `npm run lint` | 0 | Zero warnings |
| `npm test` | 0 | 42 files and 684 tests passed |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15 tests passed |
| `npm run test:bootstrap` | 0 | Both bootstrap test files passed |
| `npm run build` | 0 | Vite production build passed |
| `git diff --check` | 0 | Clean |
| Protected baseline command below | 0 | Empty diff |

```sh
git diff --exit-code 4f7a37b -- package.json package-lock.json tsconfig.json eslint.config.js vite.config.ts vitest.config.ts vite.tunnel.config.mjs src/data/apiClient.ts src/scene/resolveTransforms.ts src/data/fixtures/source AGENTS.md README.md public/assets/glb/Base_01.glb public/assets/glb/Base_02.glb public/assets/glb/Base_03.glb public/assets/glb/Base_04_LobsterClasp.glb public/assets/glb/Connector_01_10mm.glb public/assets/glb/Connector_01_6mm.glb public/assets/glb/Connector_02_Figure8.glb public/assets/glb/Connector_03_SplitRing.glb public/assets/glb/Chain_01_Link.glb public/assets/glb/Chain_02_Link.glb public/assets/glb/Charm_01.glb public/assets/glb/Charm_02.glb public/assets/glb/Charm_03.glb
```

The broader set of protected paths already diverged from `4f7a37b` at entry. Its binary diff matched the entry snapshot byte-for-byte after Pass 22, and its diff against `e48cd64` was empty. No packages installed, commits created or changes pushed.

## Visual Polish Pass 23 — Dreamy Cloud cotton cores and wispy halos — 2026-12-27

Applied on the uncommitted Pass 22 tree at `feat/lichera-az` / `e48cd64`. The ten locked recipe blocks match the entry bytes and their SHA-256 pins. The shared shell, rear volume, backing, facet shader, pin cutoff and non-cotton placement code also match the entry snapshot.

- Dreamy Cloud uses four connected prototypes formed from six or seven ellipsoids with a polynomial smooth union, eight radial bisection steps and fibrous surface displacement. Each prototype has 2,562 welded vertices. Three.js r187 requires detail 15 for that vertex count.
- Each cloud shares its prototype between an opaque porous core and a translucent grazing-edge halo. The rear volume, core, halo and glossy shell use render orders 1–4 respectively. The ocean-teal material settings are identical to Pass 22.
- Placement checks the rotated outer halo against the letter outline and other clouds. The B and F regressions verify the cloud counts, 10.2 mm center distance and 4.2 mm same-row clearance. The 286-combination sweep checks containment, both layers and exactly-once geometry/material disposal. Shader hooks were checked against Three.js templates. Live GPU appearance remains unverified.
- A local Node geometry benchmark averaged 0.91 ms to construct four lease geometries from cached CPU samples over 100 iterations. Initial generation took 60–155 ms per prototype, exceeding the 2 ms target.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 19,905 | `fbcd796fd7fd63fdda0ba45ee2b9242afab98852f8b7bead472c10715dcced19` |
| `detached-checksums-wp1.json` | 19,110 | `12cc73731ceb17d4d1e05c119fe4d9e529878712eadc706b6eeffa07401171af` |

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | TypeScript passed |
| `npm run lint` | 0 | Zero warnings |
| `npm test` | 0 | 42 files and 684 tests passed |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15 tests passed |
| `npm run test:bootstrap` | 0 | Both bootstrap test files passed |
| `npm run build` | 0 | Vite production build passed |
| `git diff --check` | 0 | Clean |
| Exact protected baseline command recorded in Pass 22 | 0 | Empty diff |

The broader protected-path diff against `4f7a37b` matched the entry snapshot byte-for-byte. No packages installed, no commit created and no push ran.

## Visual Polish Pass 24 — Mystic Veil and Golden Crystal — 2026-12-27

Applied on the uncommitted Pass 23 tree at `feat/lichera-az` / `e48cd64`. The nine locked recipe blocks match the entry bytes and their SHA-256 pins.

- **Mystic Veil** uses a slate-charcoal to icy-white ramp on the main smoke and both ±2.2 mm slices. Main opacity ranges from .32 to .96 and slice opacity from .10 to .34. The neutral-ice shell uses .06 face opacity and .24 side opacity with the existing isotropic .05 side UV projection.
- **Golden Crystal** uses .09 rose face opacity and .24 rose side opacity, with Fresnel-gated bevel highlights. Its translucent BackSide inner glass shares the front shell geometry, follows the same diagonal split and renders beneath the foil. The gold foil palette, glint and slice placement retain their existing settings.
- All three Golden Crystal foil layers fold out-of-range horizontal UVs before sampling both maps. The W regression checks baked UVs on both sides of the range and verifies clamp-to-edge on the texture objects. The 286-combination sweep checks material disposal and shared geometry lifetime. Shader hooks were checked against Three.js templates. Live GPU appearance remains unverified.

| Updated controlled file | Bytes | SHA-256 |
|---|---:|---|
| `lichera_design_recipes.json` | 19,826 | `dde7db90524226e948b2dc25c61733830d100f4d991be66ddd35ac87883edc42` |
| `detached-checksums-wp1.json` | 19,110 | `8fdd821dd72a164eb6c3d3e9866739d544d77eb1d9541431b4f41a5248a010b5` |

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | TypeScript passed |
| `npm run lint` | 0 | Zero warnings |
| `npm test` | 0 | 42 files and 685 tests passed |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15 tests passed |
| `npm run test:bootstrap` | 0 | Both bootstrap test files passed |
| `npm run build` | 0 | Vite production build passed |
| `git diff --check` | 0 | Clean |
| Exact protected baseline command recorded in Pass 22 | 0 | Empty diff |

The broader protected-path diff against `4f7a37b` matched the entry snapshot byte-for-byte. No packages installed, no commit created and no push ran.

## Visual Polish Pass 25 — Golden Crystal full-depth gold leaf — 2026-12-27

Applied on the uncommitted Pass 24 tree at `feat/lichera-az` / `e48cd64`. The ten locked recipes, Golden Crystal's approved outer shell and inner glass, and the pin cutoff match the entry snapshot. The recipe and checksum pins retain their Pass 24 bytes.

- Three jagged, 48-triangle crumpled-leaf prototypes fill the cavity with 240–270 flakes across both sides of the center. Larger gold leaf fills the clear half, with smaller suspended flecks concentrated along the feathered seam and into the rose half. Every rotated flake fits inside the letter outline and ±3.6 mm depth limits.
- The two planar depth slices are removed. The center remains as a translucent binder with the wide-W mirrored UV fold and the requested `0.46 * smoothstep(0.42, 0.82, viewFacing)` alpha multiplier.
- The 286-combination sweep checks the foil depth and containment throughout A–Z, along with geometry, material and per-instance buffer disposal on lease release. The wide-W regression also checks disposal at provider teardown, retains the shared GLB geometry until the lease releases it, and verifies the shader hooks against Three.js templates. Live GPU appearance remains unverified.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | TypeScript passed |
| `npm run lint` | 0 | Zero warnings |
| `npm test` | 0 | 42 files and 685 tests passed |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15 tests passed |
| `npm run test:bootstrap` | 0 | Both bootstrap test files passed |
| `npm run build` | 0 | Vite production build passed |
| `git diff --check` | 0 | Clean |
| Exact protected baseline command recorded in Pass 22 | 0 | Empty diff |

The broader protected-path diff against `4f7a37b` matched the entry snapshot byte-for-byte. No packages installed, no commit created and no push ran.

## Visual Polish Pass 26 — Jasmine Lumire foil depth and side walls — 2026-12-27

Applied on the uncommitted Pass 25 tree at `feat/lichera-az` / `e48cd64`. All ten locked recipes, including Golden Crystal, match their entry bytes and pins. The recipe and inventory checksums remain at Pass 24 values.

- Pass A and Pass B share an analytical XY side split and the complementary .52 cutoff. The side mask decreases from ivory to clear with the split coordinate and has no dependence on texture samples or Z. Both passes retain the textured face mask, with mirrored horizontal sampling in all its taps. The center binder uses the same mirrored UV fold. Both maps retain clamp-to-edge and `flipY: false`.
- The baked W center UVs match the shell projection `(.5 + x/.05, .5 - y/.05)` within 0.00000006, and horizontal UVs span about -.0421 to 1.0421. Sampling the authored maps gave mean milky-mask values of 1.000 in the upper-left test region and .008 in the lower-right region, confirming the split orientation.
- The flat depth slices are replaced by 180–230 volumetric flakes using the Pass 25 geometry generator and shader. The placement targets 62% at the seam and 38% on the clear side. Where a letter cannot fit its allocated clear-side flakes, the remainder goes into the seam. The center binder uses a stricter gold mask and .48 view-angle fade.
- Tests cover W UV bounds and the shared side split, plus transformed flake containment, depth spread and resource disposal across all 286 letter/design combinations. Shader hooks were checked against Three.js templates. Live GPU appearance remains unverified.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | TypeScript passed |
| `npm run lint` | 0 | Zero warnings |
| `npm test` | 0 | 42 files and 685 tests passed |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15 tests passed |
| `npm run test:bootstrap` | 0 | Both bootstrap test files passed |
| `npm run build` | 0 | Vite production build passed |
| `git diff --check` | 0 | Clean |
| Exact protected baseline command recorded in Pass 22 | 0 | Empty diff |

The broader protected-path diff against `4f7a37b` matched the entry snapshot byte-for-byte. No packages installed, no commit created and no push ran.

## Visual Polish Pass 27 — Jasmine Lumire border and side walls — 2026-12-27

Applied on the uncommitted Pass 26 tree at `feat/lichera-az` / `e48cd64`. The recipe and checksum inventory match the entry bytes. The ten locked designs, including Golden Crystal, retain their recipe pins and settings.

- Both shell passes use the same 13-tap radial side mask in fixed 50 mm, mirrored-UV space, with the linear seam gate and complementary .52 cutoff. The inverted gate uses ascending GLSL `smoothstep` edges. The front mask retains its nine taps. In a CPU sample of the authored maps, three upper-right W points returned side-mask values of 0.0000–0.0468, and three left-side points returned 1.0000. Live GPU appearance remains unverified.
- Jasmine's 95–130 flakes use the wavy seam coordinate for placement. Centers stay between −2.5 and +6.8 mm, and transformed vertices stay within the −3.0 to +7.2 mm border envelope and ±3.4 mm depth. Where the taper cannot hold a flake, the remaining fine flakes stay on the primary border. The center binder keeps mirrored UVs and uses the requested .46 angle-fade multiplier.
- Tests exercise W shader hooks and UV settings, as well as containment, depth spread, and disposal across all 286 letter/design combinations, including W and R.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` | 0 | TypeScript passed |
| `npm run lint` | 0 | Zero warnings |
| `npm test` | 0 | 42 files and 685 tests passed |
| `NODE_ENV=production npm test -- src/ui/cloudShell.test.tsx` | 0 | 15 tests passed |
| `npm run test:bootstrap` | 0 | Both bootstrap test files passed |
| `npm run build` | 0 | Vite production build passed |
| `git diff --check` | 0 | Clean |
| Exact protected baseline command recorded in Pass 22 | 0 | Empty diff |

The broader protected-path diff against `4f7a37b` matched the entry snapshot byte-for-byte. No packages installed, no commit created and no push ran.
