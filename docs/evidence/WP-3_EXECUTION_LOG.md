# WP-3 — Saved-Design v3 (Serializer, Parser & Exact-Match Restore Guard) — Execution Log / Evidence

**Project:** ORBIÉ — 3D DIY Bag Charm Configurator
**Work package:** WP-3 (sole active gate after accepted WP-1/WP-2)
**Authorization:** Project Owner approved the WP-3 Plan Mode proposal (session `ses_d6d6fa9e0ffeVyBqHuAW1lvb5y`) with binding dispositions **Q1–Q7** and **4 mandatory Architect refinements**; controlled build executed 20 Dec 2026. **No `git commit` and no `git push` executed.**
**Branch:** `main`
**Base commit:** `7ddcd2aa6440e65608055ebed2be0294b7a73b44` (`docs(evidence): add git history rewrite hash mapping addendum (GIT-HIST-01)`)
**Environment:** Node `v22.16.0`, npm `10.9.2` (verified by execution)
**Contracts applied:** `CR-ASSET-01` (exact 7/3/5 Saved-Design v3), `CR-SAVE-01/02` (boundary only — v3 stays metadata-free), `O-WP2-01`, `MVP-D06`/`MVP-D07`, `MVP-D08` separation, `WP3-SD-01…14`, approved plan + Q1–Q7 + Architect refinements 1–4.

## Bounded file list (8 new files, 0 existing files modified)

Added — pure production domain modules (4):

- `src/domain/savedDesignContract.ts` (133 lines)
- `src/domain/savedDesignParser.ts` (92 lines)
- `src/domain/savedDesignSerializer.ts` (86 lines)
- `src/domain/savedDesignRestore.ts` (61 lines)

Added — Vitest suites (3):

- `src/domain/savedDesignParser.test.ts` (417 lines)
- `src/domain/savedDesignSerializer.test.ts` (437 lines)
- `src/domain/savedDesignRestore.test.ts` (488 lines)

Added — evidence (1):

- `docs/evidence/WP-3_EXECUTION_LOG.md` (this file)

**Zero-diff confirmation for the strict boundary:** `git diff --stat` produced **no output** (no tracked file changed). `src/app/**`, `src/data/**`, `public/**`, `tests/bootstrap/**`, `package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.js`, `vite.config.ts`, `vitest.config.ts`, `src/domain/validateControlledData.ts` and all WP-1/WP-2 modules are byte-identical to `7ddcd2a`. No packages installed; no dependency or configuration change.

**Pre-existing working-tree artefact (Owner disposition: leave untouched, report):** at the start of this build `git status --short` was not empty. One untracked, non-source file existed at the repository root:

```text
?? session-9d595410-67fe-44b4-97bd-a26a496daacc.md
```

It is a 276,689-byte exported session transcript (`# New session - 2026-12-20T08:27:42.522Z`) produced by tooling, not an Owner source change and not covered by `.gitignore`. Per Project Owner instruction it was **left untouched and is excluded from the WP-3 bounded diff**; it still appears in the final `git status --short` below. All other files at `7ddcd2a` were unmodified at build start.

## What was implemented

- `savedDesignContract.ts` — WP-3 boundary reason codes (`WP3-JSON-INVALID`, `WP3-LEGACY-SCHEMA`, `WP3-SCHEMA-INVALID`, `WP3-IDENTITY-MISMATCH`) unioned with pass-through `WP2-*` semantic codes; `SavedDesignIssue`/`SavedDesignFailure`/`SavedDesignV3Result`; deterministic primary-code precedence; `WP1-* → WP3-*` diagnostic mapping with well-typed vs wrong-typed identity distinction; and `identityMismatchIssues(payload, expected)` — an independent 5-value exact-match check whose expected side is always supplied by the caller (`catalog.identities`), never inferred from the payload.
- `savedDesignParser.ts` — accepts untrusted JSON text **or** an already-parsed value. Order: empty/whitespace or unparseable text → `WP3-JSON-INVALID`; non-plain-object root → `WP3-SCHEMA-INVALID` (path `$`); legacy detection **before** structural validation → `WP3-LEGACY-SCHEMA`; then the WP-1 `validateSavedDesignV3Structure` allowlist/type/rotation pass; then a fresh, deeply frozen `cloneDesignState` copy is returned. No migration, no coercion, no unknown-field stripping.
- `savedDesignSerializer.ts` — re-validates structure, then **requires** all 5 identity/version values on the state to already equal `catalog.identities` (never relabels or overwrites), then delegates full graph/colour/anchor/rule/occupancy validation to WP-2 `validateSemanticDesign`. Emits one fresh, deeply frozen envelope in contract key order with exact 3-key instances and 5-key attachments and verbatim array/`rotationOffset` order. `serializeSavedDesignV3Json` is a plain `JSON.stringify` convenience wrapper.
- `savedDesignRestore.ts` — fixed order `(a)` parse/structure → `(b)` independent 5-value exact match vs `catalog.identities` → `(c)` WP-2 `validateSemanticDesign` pass-through → `(d)` frozen emission. Any failure returns `{ ok:false, reasonCode, message, issues, stateUnchanged:true, lastValidState }` with `lastValidState` preserved **by reference** (no starter fallback, no partial commit, no mutation, no freezing of caller input).

### Reuse map (no duplicated WP-1/WP-2 rule)

| WP-3 need | Reused primitive | Reuse site |
|---|---|---|
| 7/3/5 exact-key allowlists, field types, non-empty `colorId`, 4-finite-number `rotationOffset`, identity-vs-contract constants | `validateSavedDesignV3Structure` (`validateControlledData.ts`) | parser step; serializer pre-check (both unmodified) |
| all graph rules: `allowedColors`, product existence, anchors, `RING_*` rules, per-anchor occupancy, structural links, orphan/cycle, chain-slot capacity | `validateSemanticDesign` (`semanticGraph.ts`) | serializer pre-check; restore phase (c) |
| exact nested allowlists on emission | `cloneDesignState` (`semanticState.ts`) | parser return, serializer emit, restore commit |
| deep immutability | `deepFreeze` (`catalogProjection.ts`) | parser, serializer, restore |
| active 5 identity/version values | `CatalogProjection.identities` (`Q1`) | serializer emit; restore phase (b) |

No WP-1 or WP-2 file was edited; no constant table duplicates `CR-ASSET-01`; WP-3 adds no anchor/colour/rule/capacity logic of its own.

## Deterministic evaluation order and reason-code mapping (Refinement 1)

| Input condition | Reason code | Path |
|---|---|---|
| unparseable JSON text | `WP3-JSON-INVALID` | `$` |
| empty / whitespace-only text | `WP3-JSON-INVALID` | `$` |
| `null`, array, primitive, `undefined` root (also JSON `"null"`/`"[]"`/`"42"`/`"\"x\""`/`"true"`) | `WP3-SCHEMA-INVALID` | `$` |
| `schemaVersion === 1`, `designSchemaVersion === 1`, `designSchemaVersion === 2` (incl. v2 two-key instances) | `WP3-LEGACY-SCHEMA` (single issue, short-circuit, zero migration/relabel) | `$.schemaVersion` / `$.designSchemaVersion` |
| missing/extra keys, wrong types (`designSchemaVersion: "3"`, non-array `instances`/`attachments`, non-string `colorId`), malformed `rotationOffset` | `WP3-SCHEMA-INVALID` | exact nested path |
| well-typed but wrong identity **value** (`designSchemaVersion: 4`, wrong `starterId`/`fixtureVersion`/`catalogId`/`catalogVersion`) | `WP3-IDENTITY-MISMATCH` | `$.<field>` |
| identity values differ from active `catalog.identities` at restore phase (b) | `WP3-IDENTITY-MISMATCH` | `$.<field>` |
| semantic violations | `WP2-*` pass-through (never re-mapped) | WP-2 path |

Primary-code precedence when several issues are present: `WP3-JSON-INVALID` → `WP3-LEGACY-SCHEMA` → `WP3-IDENTITY-MISMATCH` → `WP3-SCHEMA-INVALID`, otherwise the first WP-2 issue. No `phase` field is emitted (Q5).

## Commands executed (observed, in order)

| # | Command | Exit | Observed result |
|---|---|---|---|
| 1 | `git branch --show-current` / `git log -1` | 0 | `main`, `7ddcd2aa6440e65608055ebed2be0294b7a73b44` |
| 2 | `git status --short` (pre-write) | 0 | one pre-existing untracked session transcript only (see above) |
| 3 | `npx tsc --noEmit` (pre-fix) | 2 | FAIL — `savedDesignParser.test.ts(163,35): error TS2345: Argument of type 'string' is not assignable to parameter of type 'Record<string, unknown>'` → fixed (see Issues) |
| 4 | `npx tsc --noEmit` / `npm run typecheck` | 0 | PASS — no diagnostics |
| 5 | `npm run test:bootstrap` (purity scan + integrity, mid-build) | 0 | PASS — 8/8 |
| 6 | `npx vitest run src/domain/savedDesign` | 0 | PASS — 3 files, 157 tests |
| 7 | `npm run lint` | 0 | PASS (`eslint . --max-warnings=0`), zero findings |
| 8 | `npm test` | 0 | PASS — **13 test files, 240 tests** (83 existing WP-1/WP-2 + 157 new WP-3) |
| 9 | `npm run test:bootstrap` | 0 | PASS — **8/8** (WP-0 3 + WP-1 5 incl. purity scan over all 13 non-test `src/domain/*.ts`) |
| 10 | `npm run build` | 0 | PASS — `tsc --noEmit` + `vite build`, 25 modules transformed, built in 404 ms |
| 11 | `npx vitest run --reporter=json --outputFile=/tmp/opencode/wp3-vitest.json` | 0 | PASS — per-file breakdown below |
| 12 | `git status --short` / `git diff --stat` / `git diff --check` | 0 | 7 new WP-3 files + 1 pre-existing artefact; **no tracked modification**; no whitespace errors |

Observed per-suite Vitest breakdown:

- existing (unchanged): `src/app/App.test.tsx` 3, `src/app/foundationStatus.test.ts` 2, `src/domain/catalogProjection.test.ts` 6, `src/domain/validateControlledData.test.ts` 20, `src/data/loaders/controlledDataLoader.test.ts` 6, `src/domain/semanticGraph.test.ts` 12, `src/domain/occupancy.test.ts` 5, `src/domain/d08Compatibility.test.ts` 6, `src/domain/semanticCommands.test.ts` 19, `src/domain/simulatedPricing.test.ts` 4 → **83 passed**
- new: `savedDesignParser.test.ts` 92, `savedDesignRestore.test.ts` 44, `savedDesignSerializer.test.ts` 21 → **157 passed**
- total **240 passed, 0 failed, 13 files**

Purity-scan coverage (observed): 13 non-test production modules under `src/domain` are scanned, including the 4 new files `savedDesignContract.ts`, `savedDesignParser.ts`, `savedDesignSerializer.ts`, `savedDesignRestore.ts` — zero forbidden substrings (`react`, `@react-three`, `three`, `fetch(`, `localStorage`, `sessionStorage`, `indexedDB`, `document.`, `window.`, `crypto.`, `node:`, `'fs'`, `"fs"`), relative `./` imports only, no bare side-effect imports. No `Math.random` and no `Date.now` in any WP-3 module.

## Expected-vs-actual matrix (`WP3-SD-01` – `WP3-SD-14`, adapted to Saved-Design v3)

| Label | Requirement / positive expectation | Negative expectation | Observed |
|---|---|---|---|
| **WP3-SD-01** | Serializer emits the exact 7-key envelope in contract order with the 5 active `catalog.identities` values, exact 3-key instances and 5-key attachments; emitted graph is detached and deeply frozen while the caller state stays mutable. | Invalid state is never serialized: missing structural instance → `WP2-STRUCTURAL-INTEGRITY`; duplicate id → `WP2-DUPLICATE-INSTANCE-ID`; disallowed colour → `WP2-COLOR-NOT-ALLOWED`; excluded `unitPriceIdr` on an attachment → `WP3-SCHEMA-INVALID`; all return `ok:false` with no `design`; tampered `catalogId` → `WP3-IDENTITY-MISMATCH` (no silent relabel); alien `catalog.identities` → `WP3-IDENTITY-MISMATCH`; `designSchemaVersion: "3"` → `WP3-SCHEMA-INVALID`. | PASS |
| **WP3-SD-02** | Initial starter (3/2/0) and a customized design (Base → `base-01-star-ring`/`hitam`, Chain → `chain-01-metal-extender-50mm`/`silver`, jump ring → `oren`, 3 charms on `link-01/02/03`, decorative tuples `[0.1,-2,3.5,0.25]` and `[0.5,0.5,0.5,0.5]`) round-trip serialize → JSON text → restore deep-equal, with all 5 identities preserved and the committed state unchanged. | Object payload path equally accepted; instances/attachments order preserved index-for-index through serialize → restore. | PASS |
| **WP3-SD-03** | 5 isolated mismatches (`designSchemaVersion:4`, `starterId`, `fixtureVersion`, `catalogId`, `catalogVersion`) report `WP3-IDENTITY-MISMATCH` with the exact field path at parse and at guard phase (b). | Mismatched `catalog.identities` against a valid payload → `WP3-IDENTITY-MISMATCH`, `stateUnchanged:true`, `lastValidState` untouched; wrong-typed identity value → `WP3-SCHEMA-INVALID` (never mislabelled as identity). | PASS |
| **WP3-SD-04** | — | Each of the 7 top-level keys removed individually → `WP3-SCHEMA-INVALID` naming the missing field. | PASS |
| **WP3-SD-05** | — | 29 excluded top-level keys (`componentDefinitionId`, `role`, `visualKind`, `connectorRuleId`, `glbPath`, `productRevision`, `assetRevision`, `fixtureId`, `designId`, `unitPriceIdr`, `totalIdr`, `stock`, `order`, `payment`, `account`, `cloudSync`, `slotId`, `displayName`, `thumbnail`, `lastSavedAt`, `revisionToken`, `camera`, `orbit`, `zoom`, `viewport`, `hover`, `selection`, `activeTab`, `locale`) → `WP3-SCHEMA-INVALID` "Unexpected field(s)", zero stripping. | PASS |
| **WP3-SD-06** | — | `instances[]`: missing `colorId`, missing `id`, extra `role`, extra `unitPriceIdr`, non-string `colorId`, non-object record; `attachments[]`: missing `rotationOffset`, extra `connectorRuleId`, extra `componentDefinitionId`, empty `parentAnchor`, non-object record, non-array `attachments`; nested `displayName` on a decorative attachment → `WP3-SCHEMA-INVALID` with exact nested paths. | PASS |
| **WP3-SD-07** | — | `{`, empty text, whitespace-only text → `WP3-JSON-INVALID`; JSON `null`/`[]`/`42`/`"x"`/`true` and raw `null`/`[]`/`42`/`true`/`undefined` → single `WP3-SCHEMA-INVALID` at `$`. | PASS |
| **WP3-SD-08** | WP-2 rules are delegated, not forked. | Unknown `productId` → `WP2-PRODUCT-NOT-FOUND`; disallowed colour → `WP2-COLOR-NOT-ALLOWED`; duplicate id → `WP2-DUPLICATE-INSTANCE-ID`; dangling child → `WP2-INSTANCE-NOT-FOUND`; unknown parent anchor → `WP2-ANCHOR-NOT-FOUND`; reversed bail→ring → `WP2-RULE-NOT-ALLOWED`; double occupancy on `link-01` → `WP2-ANCHOR-OCCUPIED`; 5th decoration on `chain-02-plastic-oval` (no `link-05`) → `WP2-ANCHOR-NOT-FOUND`; removed structural link → `WP2-STRUCTURAL-INTEGRITY`; orphan charm → `WP2-ORPHAN-OR-CYCLE`. | PASS |
| **WP3-SD-09** | — | v1 `schemaVersion:1`, v1 `designSchemaVersion:1`, v2 `designSchemaVersion:2`, and v2 two-key instances (missing `colorId`) each → single `WP3-LEGACY-SCHEMA` issue naming the detected version, message states migration is unsupported; short-circuited before structural validation; no design emitted, no relabelling. | PASS |
| **WP3-SD-10** | Identity tuple `[0,0,0,1]` and non-identity/non-normalised finite tuples (`[0.1,-2,3.5,0.25]`, `[0.5,0.5,0.5,0.5]`) preserved verbatim (element order and values) through parser/serializer/restore, with no normalisation or rounding; frozen after restore. | Malformed tuples (3 elements, 5 elements, string/boolean/null/`NaN`/infinite element, non-array) → `WP3-SCHEMA-INVALID` at `$.attachments[0].rotationOffset`; non-identity tuple on a structural link → `WP2-STRUCTURAL-INTEGRITY` (WP-2 rule preserved, not relaxed). | PASS |
| **WP3-SD-11** | Last valid state preserved across 10 failure categories (JSON, empty text, non-object root, legacy, missing key, extra key, nested schema, identity, semantic product, semantic occupancy): `stateUnchanged:true`, `lastValidState` identical by reference, JSON snapshot unchanged, `issues.length > 0`, state still mutable/unfrozen, 6-instance customized state never replaced by the 3-instance starter. | Zero partial commit, zero starter fallback, zero mutation. | PASS |
| **WP3-SD-12** | Serializer output contains only the 7/3/5 allowlist and is provably insensitive to external view state (`camera`/`orbit`/`zoom`/`viewport`/`hover`/`selection`/`activeTab`/`locale`); restored design contains no view-only keys. | View-only keys in an incoming payload (object or JSON text) → `WP3-SCHEMA-INVALID`, never silently dropped. | PASS |
| **WP3-SD-13** | Pure argument-only behaviour: identical inputs → deep-equal frozen outputs for serialize/parse/restore (twice each); JSON wrapper output stable across repeated calls and `JSON.parse(json)` deep-equals the object. Caller-owned objects are never frozen (`Object.isFrozen(input) === false`) nor mutated; success designs are frozen at top level, arrays, records and `rotationOffset` tuples. Static purity scan passes over all 13 domain modules. | No storage/UI/renderer coupling; no ambient clock or randomness. | PASS |
| **WP3-SD-14** | Emitted key set at every depth is exactly `{designSchemaVersion, starterId, fixtureVersion, catalogId, catalogVersion, instances, attachments}` / `{id, productId, colorId}` / `{parentInstance, parentAnchor, childInstance, childAnchor, rotationOffset}`; zero excluded metadata or view keys at any depth; no `schemaVersion`. | Parser accepts only the same exact allowlist (positive envelope check + all negative extra-key cases above). | PASS |

## Traceability (local adapted labels — not official AC/TS/QS)

| WP-3 label(s) | Adapted trace | Note |
|---|---|---|
| SD-01, SD-02 | `MVP-REQ-11`, `W09-AP-10`, `FO-06-T1`, `FO-06-T3` | v3 envelope identity/round-trip promise |
| SD-03 – SD-07, SD-14 | `MVP-REQ-11`, `W09-AP-10`, `W09-AP-12`, `FI-16`, `FI-17`, `FI-18` | strict schema/identity/allowlist rejection without migration |
| SD-08, SD-09 | `W09-AP-12`, `FI-19`, `FI-20`, `FI-21` | semantic delegation (WP-2) and legacy v1/v2 refusal |
| SD-10 – SD-13 | `FO-06-T2`, `FI-22`, `W09-AP-12` | quaternion fidelity, last-valid-state atomicity, view/semantic separation, purity |

**Documented source-oracle gap (preserved, not closed):** no exact retained official Test Script covers the complete Saved-Design v3 persistence promise; `FI-16…FI-22` and `FO-06-T1…T3` are the closest aligned identifiers. This matrix is implementation evidence for WP-3 acceptance review, **not** formal traceability closure. `G-09` formal AC/TS/QS traceability remains **OPEN**.

## Serialization format disclaimer

`serializeSavedDesignV3Json` is **plain JSON text emission only**. WP-3 defines and claims **no canonical JSON format, no canonical byte order/stability, no digest and no hash contract**. Keys happen to be built in contract order for readability; no test, evidence statement or API promise asserts byte-level canonicality, and no hashing exists anywhere in WP-3.

## Deferred stale-document updates (Q7 — deliberately NOT edited)

Per Owner disposition Q7, the following repo texts still describe WP-2 as the sole active gate and are **not** edited in WP-3 (they must be synced in a separate post-acceptance docs change):

- `AGENTS.md:21` — "WP-2 (Semantic Domain Core) is the sole active gate (NOT RUN)".
- `README.md:16` — "WP-2 — Semantic Domain Core: sole active gate (NOT RUN)".
- `docs/product/MVP_BASELINE_REFERENCE.md:61` — same stale gate status.
- `docs/architecture/ARCHITECTURE_BOUNDARIES.md:19` — same stale gate status.

WP-1/WP-2 execution logs remain preserved unchanged as pre-rewrite records (`GIT-HIST-01` metadata rewrite preserved all file contents and checksums).

## Issues observed during execution (all resolved, none hidden)

1. `tsc` exit 2 on the first test draft: `savedDesignParser.test.ts(163,35): error TS2345` — pushing a bare string into `Record<string, unknown>[]`. Fixed by pushing through `(payload.instances as unknown[])` to model a genuinely malformed record; re-ran typecheck → 0.
2. Reason-code design detail found during implementation (not a test failure): the WP-1 validator emits the same `WP1-IDENTITY-MISMATCH` code for both a well-typed wrong value and a wrong-typed identity field. Refinement 1 requires those to differ (`WP3-IDENTITY-MISMATCH` vs `WP3-SCHEMA-INVALID`), so `mapStructureDiagnostic` classifies the field's runtime type (3 → number, 4 text fields → non-empty string) before assigning the WP-3 code. Rejection authority stays with WP-1; WP-3 only classifies.
3. `Math.hypot` in the quaternion test intentionally asserts the emitted tuple is **not** normalised (norm ≈ 4.04), guarding against future silent normalisation.

## Scope confirmation

- WP-3 implemented **only** the pure Saved-Design v3 boundary inside `src/domain/`: contract/reason codes, parser, serializer (+ plain JSON wrapper), exact-match restore guard and their Vitest suites.
- **WP-4** (transform resolver, GLTFLoader, Three.js/R3F scene adapter), **WP-5** (customer workspace UI), **WP-6** (`DesignRepository`, IndexedDB, 5-slot metadata, save/reopen UI, dialogs, import/export), **WP-7/WP-8** were **NOT implemented**.
- No new npm dependencies; `package.json` / `package-lock.json` byte-identical.
- `G-09` remains **OPEN**; `MVP-D05` browser/OS/GPU matrix remains **deferred**; no physical fit/dimension/strength/feasibility claim is made anywhere.
- **No `git commit` and no `git push` executed.**

## Final working-tree status

`git status --short` observed after this evidence log was written:

```text
?? docs/evidence/WP-3_EXECUTION_LOG.md
?? src/domain/savedDesignContract.ts
?? src/domain/savedDesignParser.test.ts
?? src/domain/savedDesignParser.ts
?? src/domain/savedDesignRestore.test.ts
?? src/domain/savedDesignRestore.ts
?? src/domain/savedDesignSerializer.test.ts
?? src/domain/savedDesignSerializer.ts
```

`git diff --stat`: exit 0, **no output** (0 existing files modified).
`git diff --check`: exit 0, **no output**.
