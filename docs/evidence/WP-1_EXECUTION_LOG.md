# WP-1 — Controlled Data Loading (Execution Log / WP1-09 Evidence)

**Project:** ORBIÉ — 3D DIY Bag Charm Configurator
**Work package:** WP-1 (sole active gate; WP-2+ not started)
**Authorization:** Project Owner approved WP-1 plan (session `ses_d71fb9f77ffep1SbrPDoWCXYfl`) with Q1–Q8 dispositions + 3 mandatory technical refinements; controlled execution authorized 19 Dec 2026. **No commit/push performed** (per execution instruction).
**Base:** branch `main` @ `0b7d7267a7c5707010f31268cc0c487ddac24b5c` (tag `wp0-v0.2-baseline`), clean tree before execution.
**Environment:** Node `v22.16.0`, npm `10.9.2` (verified by execution).
**Decisions implemented:** `CR-ASSET-01` (options 1B/2B/3B/4), `ASSET-STAGE-01`/`PM-I03`, `WP0-REPO-01`, `AGENT-STACK-01` (governance only). `CR-SAVE-01/02` noted as WP-6 scope (no code).

## What was implemented (bounded)

- Staged byte-identical: `real-assets-v1_manifest.json`, `real-assets-v1_starter_v3.json`, `detached-checksums-wp1.json` → `src/data/fixtures/real-assets-v1/`; 10 GLBs → `public/assets/glb/`. Historical heavy `Chain_01` backups NOT staged. FO-01 ZIP untouched.
- `src/domain/controlledData.ts` — pure types/constants (5 identities, manifest, v3, projection, bootstrap result).
- `src/domain/validateControlledData.ts` — pure validators: exact 7/3/5-key v3 schema (+ documented optionals), identities, catalog structure (10 runtime/9 selectable), 16 colors/44 combos, 29 anchors (8+18+3), 2 rules, policy refs incl. exact `slotCapacitySource`, starter 3/2/0 + deep-equal reconciliation with embedded `initialSavedDesignV3`, asymmetric `assetIntegrity` placeholders (Q7).
- `src/domain/catalogProjection.ts` — pure read-only projection (10 runtime/9 selectable) + deep-frozen `ValidatedReferenceContext`.
- `src/data/integrity/detachedChecksums.ts` — typed detached inventory + structural validation.
- `src/data/loaders/controlledDataLoader.ts` — fail-closed orchestration: inventory → exact bytes → SHA-256 → parse → domain validation → `READY`/`BLOCKED` (stable `WP1-*` codes; `WP1-INTEGRITY-SUBTLE-UNAVAILABLE` when SubtleCrypto absent, Q6). GLB buffers hashed and discarded (Q1/Q8).
- `src/data/loaders/browserByteProvider.ts` — `?url` JSON fetch + `${BASE_URL}<glbPath>` fetch (Refinement 2), `arrayBuffer()` only (no lossy decode).
- `src/app/App.tsx` — minimal internal bootstrap gate (pending → internal READY identities/counts, or safe BLOCKED view; NOT customer UI, WP-5). `foundationStatus.ts`/test label WP-0→WP-1. `src/styles.css` minimal additions.
- `src/test/nodeShims.d.ts` — ambient Node typings for Vitest node-env tests only; avoids `@types/node` (Q3: no new deps, no `tsconfig.json`/`package.json` change).
- Tests: `src/domain/validateControlledData.test.ts` (incl. explicit WP1-04 selectable-tamper negatives added in Architect audit follow-up), `src/domain/catalogProjection.test.ts`, `src/data/loaders/controlledDataLoader.test.ts`, `src/app/App.test.tsx` (`renderToStaticMarkup` READY/BLOCKED, Refinement 3), `tests/bootstrap/wp1-integrity.test.mjs` (inventory pin `33eedd7e…` per Q2 hardening, 12-file hash/size check, FO-01 pin, heavy-backup exclusion, `src/domain` purity scan).

## Commands executed (observed, in order)

| # | Command | Exit | Observed result |
|---|---|---|---|
| 1 | `git status --short --branch` / `git log -1` | 0 | `main...origin/main`, clean, `0b7d7267…` |
| 2 | staging `cp` + `sha256sum`/`wc -c` | 0 | 12 files + inventory byte-identical to approved hashes |
| 3 | `npm run typecheck` (pre-fix) | 2 | FAIL — node types / literal-identity / `identity` typo → fixed (see Issues) |
| 4 | `npm run typecheck` (post-fix) | 0 | PASS |
| 5 | `npm run lint` | 0 | PASS (`--max-warnings=0`) |
| 6 | `npm test` (Vitest) | 0 | PASS — 5 files, 35 tests |
| 7 | `npm run test:bootstrap` (pre-fix) | 1 | 7/8 pass — purity-scan regex false positive fixed (see Issues) |
| 8 | `npm ci` | 0 | PASS — `added 154 packages, audited 155, 0 vulnerabilities` |
| 9 | `npm run typecheck` | 0 | PASS |
| 10 | `npm run lint` | 0 | PASS |
| 11 | `npm test` | 0 | PASS — 5 files, 35 tests (2 WP-0 retained incl. updated label) |
| 12 | `npm run test:bootstrap` | 0 | PASS — 8/8 (3 WP-0 + 5 WP-1 integrity/purity) |
| 13 | `npm run build` | 0 | PASS — `vite build`, 25 modules; `dist` JSON/GLB hashes identical to source (byte fidelity verified by `sha256sum`) |
| 14 | `sha256sum` before/after re-verification | 0 | All 12 staged + inventory + FO-01 + `package.json`/`package-lock.json` unchanged (table below) |
| 15 | `npm run typecheck` (architect follow-up) | 0 | PASS |
| 16 | `npm run lint` (architect follow-up) | 0 | PASS (`--max-warnings=0`) |
| 17 | `npm test` (architect follow-up) | 0 | PASS — 5 files, **37 tests** (2 new WP1-04 selectable-tamper negatives) |
| 18 | `npm run test:bootstrap` (architect follow-up) | 0 | PASS — 8/8 (unchanged) |
| 19 | `npm run build` (architect follow-up) | 0 | PASS — `vite build`, 25 modules |
| 20 | `sha256sum` re-verification (architect follow-up) | 0 | All staged + inventory + FO-01 + `package.json`/`package-lock.json` unchanged |

Status labels are factual: every row above was actually executed and observed. No WP-4 browser/WebGL evidence is claimed (MVP-D05 deferred); GLB runtime hashing was exercised in Vitest via an injected `node:crypto` hash provider and in `dist` byte-fidelity checks, not via a live browser run (NOT RUN — deferred to WP-4/WP-7 browser evidence).

**Architect audit follow-up (minor fix):** added two explicit WP1-04 negative tests in `src/domain/validateControlledData.test.ts` — (a) `connector-01-jump-ring.selectable = true` (selectable cards would be 10) and (b) a selectable card set to `selectable = false` (selectable cards would be 8) — both asserting `WP1-SCHEMA-INVALID`. Rows 15–20 re-run all five commands: typecheck 0, lint 0, `npm test` 0 (**37/37, 5 files**), `npm run test:bootstrap` 0 (8/8), `npm run build` 0; all staged-file/inventory/FO-01/`package.json`/`package-lock.json` SHA-256 hashes re-verified unchanged. No commit/push.

## Positive & negative expected-vs-actual (WP1-01–WP1-08)

| Label | Requirement | Positive | Actual | Negative | Actual |
|---|---|---|---|---|---|
| WP1-01 | 12-file size+SHA-256 integrity | Bootstrap 12/12 match; loader READY | PASS | 1-byte GLB tamper; truncated manifest; unreadable Charm_03 | BLOCKED `WP1-INTEGRITY-HASH-MISMATCH` / `WP1-INTEGRITY-SIZE-MISMATCH` / `WP1-INGEST-UNREADABLE` — PASS |
| WP1-02 | 5 exact identities | Real manifest+starter valid | PASS | Each of 5 fields tampered (parametrized) | `WP1-IDENTITY-MISMATCH` each — PASS |
| WP1-03 | Starter 3/2/0, holders/colors/rotation | Real starter validates | PASS | 4th decorative instance; `lower-eye→outer`; disallowed color; wrong rotation | BLOCKED `WP1-CROSSREF-*`/`WP1-SCHEMA-*` — PASS |
| WP1-04 | Projection 10 runtime/9 selectable, 16 colors/44 combos | 10/9, connector excluded from cards, `birel`/`abu-abu`/`oren` preserved | PASS | `connector-01-jump-ring.selectable = true` (10 cards); a selectable card set `selectable = false` (8 cards) | `WP1-SCHEMA-INVALID` for both — PASS |
| WP1-05 | Cross-refs: 29 anchors, 2 rules, policy, glbPaths, capacities 6/8/4 derived | All resolve; `slotCapacitySource` exact-field check present | PASS | dangling glb entry (`Ghost.glb`); `slotCapacitySource='hardcoded-6'`; unknown rule id | `WP1-CROSSREF-GLB` / `WP1-SCHEMA-INVALID` — PASS |
| WP1-06 | Exact v3 7/3/5 schema + reconciliation | starter ≡ embedded `initialSavedDesignV3` | PASS | extra top-level key; v2 payload; divergent starter color | `WP1-SCHEMA-INVALID`/`WP1-IDENTITY-MISMATCH`/`WP1-CROSSREF-STARTER` — PASS |
| WP1-07 | Fail-closed READY/BLOCKED | READY only on full pass; SSR renders READY/BLOCKED/pending correctly | PASS | hash-push through loader incl. forged-inventory v2 starter; unavailable SubtleCrypto | BLOCKED, zero partial context; `WP1-INTEGRITY-SUBTLE-UNAVAILABLE` — PASS. Live-browser fetch path: NOT RUN (see above) |
| WP1-08 | Source preservation + immutability | FO-01 + 12 files identical before/after; deep-freeze at all levels; domain purity scan passes | PASS | Heavy backups present → test fails (asserted absent); frozen mutation throws | PASS |
| WP1-09 | This evidence log | Commands/exit codes/counts/hashes/diff recorded | PASS (this file) | — | — |

Traceability mapping (local adapted labels, NOT official AC/TS/QS): WP1-01→`MVP-REQ-01`, WP1-02/05/06→`MVP-REQ-02`/`W09-AP-02`, WP1-03/04/07→`MVP-REQ-03`/`W09-AP-03`, WP1-08/09→`FI-09/O-09`. **`G-09` formal AC/TS/QS traceability remains OPEN.** `MVP-D05` browser/OS/GPU matrix remains deferred to WP-7/WP-8.

## Before/after SHA-256 integrity (identical before and after execution)

| File | Bytes | SHA-256 (before = after) |
|---|---|---|
| `src/data/fixtures/real-assets-v1/detached-checksums-wp1.json` | 4,194 | `33eedd7e6dbf2953a6d805244ce68bc0127cd829cc81c814afb561a2e4a1c1e6` |
| `src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json` | 29,439 | `57ede343c323c0ab5033101e8d839bff7feff05758ed1f0752615dee1aa42e8f` |
| `src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json` | 1,046 | `f900a4ee77da9956af13f1e1a4f98871cdc2d203c27da7eb9b7cdb8560006708` |
| `public/assets/glb/Base_01.glb` | 616,344 | `88422e11a447f3afb0a8da7e0e2cbb1ac65d5a5bfd20ef2c8195234014774a5f` |
| `public/assets/glb/Base_02.glb` | 521,108 | `0132cbba10092da57ed77a9575674a627cdeb974826c277a0afa65c220720bb9` |
| `public/assets/glb/Base_03.glb` | 837,372 | `7f5e4322ab0237bc8ae84ec1ca1ae4e0f98d0389627456d6a36d625334b5d3c3` |
| `public/assets/glb/Connector_01.glb` | 175,204 | `2298f445df597a47a5ef1b468fb7f95458d4a1586067b46204d677c3f08ea4f9` |
| `public/assets/glb/Chain_01_50mm.glb` (r2) | 260,096 | `bb43d824ca07a75db330c9978bd7dbaee4dd22a95f84238176e0ccb65812c0fe` |
| `public/assets/glb/Chain_01_70mm.glb` (r2) | 363,636 | `3218103899f2b68ec421d4c36b53ef3171f04697360a5dcbe43a56579cd6f662` |
| `public/assets/glb/Chain_02.glb` | 646,284 | `d113b00ddf6feb7b92082a47ad24dac1844e7985217d40b4356eae8187d52856` |
| `public/assets/glb/Charm_01.glb` | 79,712 | `56847f3cb60731a6d7d72d7e699c0f3561a9a7455148fd02ad21439b1d89e0ec` |
| `public/assets/glb/Charm_02.glb` | 324,940 | `2c3c100cbb4db546fcbfeb11f9795897a88d8771c974bab6efe59a25487b9440` |
| `public/assets/glb/Charm_03.glb` | 183,876 | `ad8d56ed0d3c0cc3fe176e4ead8ac983be07e64647a04d5df3e7700d4aa583b0` |
| `src/data/fixtures/source/FO-01_Controlled_Reference_Fixture_v1.0.0.zip` | 29,780 | `5e67be37077735517a7d3f25f7492bbd2d4fa1ef596c1b91bc03d757eaa0315a` |
| `package.json` | — | `0a9d97b94ac0afc073852f7b40f73e0962f3eee4be1c3a3e52c89ee436d1a976` (unchanged) |
| `package-lock.json` | 94,030 | `9baa5a0c0312999f39bc4f3151bf60bbc2538e07be795b8965f6762c63490306` (unchanged) |

Total GLB bytes staged: 4,008,572. (All values as printed by `sha256sum` and asserted in `tests/bootstrap/wp1-integrity.test.mjs`.)

## Bounded diff (no commit/push)

`git status --short`:
```
 M src/app/App.tsx
 M src/app/foundationStatus.test.ts
 M src/app/foundationStatus.ts
 M src/styles.css
?? public/
?? src/app/App.test.tsx
?? src/data/fixtures/real-assets-v1/
?? src/data/integrity/
?? src/data/loaders/
?? src/domain/catalogProjection.test.ts
?? src/domain/catalogProjection.ts
?? src/domain/controlledData.ts
?? src/domain/validateControlledData.test.ts
?? src/domain/validateControlledData.ts
?? src/test/
?? tests/bootstrap/wp1-integrity.test.mjs
```
`git diff --stat` (tracked modifications only; new files untracked):
```
 src/app/App.tsx                  | 99 +++++++++++++++++++++++++++++++---------
 src/app/foundationStatus.test.ts |  2 +-
 src/app/foundationStatus.ts      |  2 +-
 src/styles.css                   |  9 ++++
 4 files changed, 89 insertions(+), 23 deletions(-)
```
Plus this evidence file (untracked until Owner-authorized commit): `docs/evidence/WP-1_EXECUTION_LOG.md`.

## Deferred stale-doc conflicts (Q4 Option A — recorded here only, docs NOT edited)

Current CR/Owner decisions win. The following repo texts remain stale by deliberate deferral and must be synced in the separate post-acceptance docs commit:
- `AGENTS.md:5,9,17` — still cites FO-01/`reference-a@0.1.0`/saved-design v2 (superseded by CR-ASSET-01 v3).
- `README.md:13,94` + layout — still frames WP-1 as blocked on missing `reference-a@0.1.0` (resolved by ASSET-STAGE-01).
- `docs/product/MVP_BASELINE_REFERENCE.md` — `reference-a@0.1.0`, schema v2, `bag-charm-complete-structural-starter`, 2-key instances, fixed 6 slots (all superseded).
- `docs/architecture/ARCHITECTURE_BOUNDARIES.md:7–8,15` — v2 validation + FO-01/reference-a data layer references (superseded).
- `docs/evidence/WP-0_EXECUTION_LOG.md:63–67` — WP-1 input gate text (historical; retained untouched).
- `src/data/fixtures/source/README.md` — describes FO-01 ZIP as WP-1 loading input (now historical provenance only; retained untouched).
- No mention of `CR-SAVE-01/02`, `ASSET-STAGE-01`, or `AGENT-STACK-01` exists in repo docs (governance/storage detail; CR-SAVE is WP-6 scope, zero code conflict in WP-1).

## Issues observed during execution (all resolved, none hidden)

1. `tsc` failures (exit 2): Node built-ins untyped in tests → added `src/test/nodeShims.d.ts` (no new dep); literal-type mismatch on `ControlledIdentities` → widened to `string`/`number` fields; unused `Manifest` import; `App.tsx` used `context.catalog.identity` (field is `identities`). Fixed; typecheck/lint then PASS.
2. `test:bootstrap` purity scan false positive (exit 1): line-based import regex misread multi-line imports in `validateControlledData.ts`. Fixed to match `from '…'` clauses. Re-run PASS 8/8.
3. A `Chain_01_50mm` hash transcription typo was caught in the first draft of this log and corrected before finalizing; the machine-verified value is asserted by tests.

## WP-4 calibration watchlist (recorded, NOT addressed in WP-1)

1. Scale normalization: GLB meshes in meters vs manifest `mmToSceneScale = 0.01` → ×10 normalization needed in WP-4 `AssetProvider`.
2. `Charm_02.glb` axis orientation: bbox lies flat on XZ plane unlike vertical-Y `Charm_01`/`Charm_03` → handle in WP-4 transform resolver.
3. GLBs verified by size+SHA-256 only in WP-1 (Q8); full glTF parsing/rendering remains WP-4.

## Scope confirmation

WP-2 (mutations/D08), WP-3 (full restore serializer), WP-4 (3D rendering/calibration), WP-5 (customer UI), WP-6 (IndexedDB 5-slot persistence) were NOT implemented. No `git commit`/`git push` executed. Awaiting Architect & Project Owner acceptance review.
