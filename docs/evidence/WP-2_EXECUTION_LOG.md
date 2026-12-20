# WP-2 — Semantic Domain Core (Execution Log / Evidence)

**Project:** ORBIÉ — 3D DIY Bag Charm Configurator
**Work package:** WP-2 (Semantic Domain Core; sole active gate before WP-3+)
**Authorization:** Project Owner approved WP-2 plan (session `ses_d70b826c7ffeRQ3205T4b2KrWR`) with binding Q1 = Option B, Q2 approved re-map policy, Q3 strict file boundary, and 5 mandatory Architect refinements. Controlled build executed 20 Dec 2026. **No `git commit` or `git push` performed.**
**Base commit:** `1f91b12` (`docs: sync repository baseline and agent instructions with CR-ASSET-01, CR-SAVE-01/02, and WP-1 acceptance`), clean tree before execution.
**Environment:** Node `v22.16.0`, npm `10.9.2` (verified by execution).
**Contracts applied:** `CR-ASSET-01`, `O-WP2-01`, `MVP-D07`, `MVP-D08`, `WP2-DOM-01..14`, approved WP-2 plan + Q1–Q3 dispositions + 5 Architect refinements.

## Bounded file list (strict file boundary)

Modified (tracked, 3 lines only):

- `src/domain/validateControlledData.ts` — additive export/rename of existing private `validateSavedDesignV3` to `validateSavedDesignV3Structure` for WP-2 schema reuse; no WP-1 behavior or diagnostics changed.

Added pure domain modules (6):

- `src/domain/semanticState.ts`
- `src/domain/semanticGraph.ts`
- `src/domain/occupancy.ts`
- `src/domain/d08Compatibility.ts`
- `src/domain/semanticCommands.ts`
- `src/domain/simulatedPricing.ts`

Added Vitest suites (5):

- `src/domain/semanticGraph.test.ts`
- `src/domain/occupancy.test.ts`
- `src/domain/d08Compatibility.test.ts`
- `src/domain/semanticCommands.test.ts`
- `src/domain/simulatedPricing.test.ts`

Added evidence log (1):

- `docs/evidence/WP-2_EXECUTION_LOG.md` (this file)

**Untouched confirmation:** `src/app/**`, `src/data/**`, `public/**`, `tests/bootstrap/**`, `package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.js`, `vite.config.ts`, `vitest.config.ts` have **zero changes** (verified by `git status --short` and `git diff --stat` below). No packages installed. `dist/` build output is ignored by Git.

## Commands executed (observed)

| # | Command | Exit | Observed result |
|---|---|---|---|
| 1 | `npm run typecheck` | 0 | PASS (`tsc --noEmit`) |
| 2 | `npm run lint` | 0 | PASS (`eslint . --max-warnings=0`) |
| 3 | `npm test` | 0 | PASS — **10 test files, 83 tests passed** (10/10 files, 83/83 tests) = 37 existing WP-1 Vitest tests + 46 new WP-2 tests |
| 4 | `npm run test:bootstrap` | 0 | PASS — **8/8** bootstrap tests (WP-0 3 + WP-1 5, including `src/domain` purity scan over all new non-test modules) |
| 5 | `npm run build` | 0 | PASS — `tsc --noEmit` + `vite build`, 25 modules transformed, built in 306ms |
| 6 | `git status --short` | 0 | Exactly bounded files below; no app/data/public/package/bootstrap changes |
| 7 | `git diff --stat` | 0 | `src/domain/validateControlledData.ts | 6 +++---`, 1 file changed, 3 insertions(+), 3 deletions(-) (new files are untracked) |
| 8 | `git diff --check` | 0 | No whitespace errors or output |

Additional observed per-suite Vitest breakdown (`npx vitest run --reporter=json --outputFile=/tmp/opencode/wp2-vitest.json`):

- existing: `src/app/App.test.tsx` 3, `src/app/foundationStatus.test.ts` 2, `src/domain/catalogProjection.test.ts` 6, `src/domain/validateControlledData.test.ts` 20, `src/data/loaders/controlledDataLoader.test.ts` 6 → **37 passed**
- new: `src/domain/semanticGraph.test.ts` 12, `src/domain/occupancy.test.ts` 5, `src/domain/d08Compatibility.test.ts` 6, `src/domain/semanticCommands.test.ts` 19, `src/domain/simulatedPricing.test.ts` 4 → **46 passed**
- total **83 passed, 0 failed**.

## Expected-vs-actual matrix (WP2-DOM-01..14 + CR-ASSET-01 deltas)

| Label | Requirement / positive expectation | Negative expectation | Observed |
|---|---|---|---|
| **WP2-DOM-01** | Exact 7-key v3 semantic state without manifest/pricing metadata; fixture starter validates; manual clone creates fresh arrays/objects and deep-freezes at every level. | Metadata/price keys absent; committed states frozen; input state never shared/mutated. | PASS |
| **WP2-DOM-02** | Fixture-driven graph validator accepts valid starter; exact structural IDs/roles `instance-base`/`instance-connector`/`instance-chain`. | Duplicate instance ID → `WP2-DUPLICATE-INSTANCE-ID`; structural role mismatch/missing structural instance → `WP2-STRUCTURAL-INTEGRITY`. | PASS |
| **WP2-DOM-03** | Valid lowercase tokens preserved (`birel`, `abu-abu`, `oren`, `rose-gold`) with no normalization; v3 envelope accepted. | Unknown product → `WP2-PRODUCT-NOT-FOUND`; disallowed color → `WP2-COLOR-NOT-ALLOWED`; extra key → `WP2-SCHEMA-INVALID`; schema v2 → `WP2-IDENTITY-MISMATCH` (reuses WP-1 schema/identity validator). | PASS |
| **WP2-DOM-04** | Structural `RING_TO_RING` and decorative `RING_TO_BAIL` derived from manifest rules accepted. | Dangling parent/child instance → `WP2-INSTANCE-NOT-FOUND`; unknown anchor → `WP2-ANCHOR-NOT-FOUND`; disallowed pair (bail→ring) → `WP2-RULE-NOT-ALLOWED`. | PASS |
| **WP2-DOM-05** | Valid charm on each chain shape accepted; structural skeleton has 3 instances + 2 exact structural attachments. | Double decorative occupancy → `WP2-ANCHOR-OCCUPIED`; missing structural attachment → `WP2-STRUCTURAL-INTEGRITY`; orphan charm/leaf violation → `WP2-ORPHAN-OR-CYCLE`. | PASS |
| **WP2-DOM-06** | Dynamic occupancy reads declared `decorative-slot` anchors sorted ascending from active chain manifest: **50mm=6, 70mm=8, plastic=4**; occupancy computed only from attachments. | Missing active chain → `WP2-INSTANCE-NOT-FOUND`, `stateUnchanged: true`; no hardcoded 6. | PASS |
| **WP2-DOM-06M / 06N** | Occupied `link-01/03/05` → next available **`link-02`** (evaluator + add command); 5/6 occupied → **`link-06`**; 7/8 occupied → **`link-08`**. | Full chains 4 / 6 / 8 reject atomically via `addDecorativeCharm` with `WP2-NO-AVAILABLE-ANCHOR`, factory not invoked, input unchanged. | PASS |
| **WP2-DOM-07** | 4 distinct fixture outcomes: `SUPPORTED BY THIS REFERENCE FIXTURE` (RING_TO_BAIL/RING_TO_RING), `NOT REPRESENTED BY THIS FIXTURE` (unknown product/anchor), `INSUFFICIENT INFORMATION` (missing/empty fields), `KNOWN MISMATCH UNDER FIXTURE RULES` (bail→ring). | Missing info never mismatch; absent representation never physical incompatibility; separate `category: 'demonstrator-scope'` response `NOT_SUPPORTED_BY_THIS_DEMONSTRATOR` / label `NOT SUPPORTED BY THIS DEMONSTRATOR` for all 6 capabilities (`physical-fit-or-load-claim`, `freeform-editing`, `anchor-picker`, `branching`, `cloud-sync`, `commerce`), never mapped onto fixture outcomes. | PASS |
| **WP2-DOM-08** | `addDecorativeCharm`: first available anchor, `rotationOffset [0,0,0,1]`, default `defaultColorId`, injected ID factory, returns `nextState` (deeply frozen) + `affectedInstanceId` + `selectedAnchorId`. | Wrong role → `WP2-INVALID-PRODUCT-ROLE`; non-selectable charm → `WP2-PRODUCT-NOT-SELECTABLE`; disallowed color → `WP2-COLOR-NOT-ALLOWED`; full chain → `WP2-NO-AVAILABLE-ANCHOR`; duplicate ID → `WP2-DUPLICATE-INSTANCE-ID`; empty ID → `WP2-INVALID-INSTANCE-ID`. Precondition failures invoke factory 0 times; exact failure shape `{ ok:false, reasonCode, message, stateUnchanged:true }`, input untouched, zero orphans. | PASS |
| **WP2-DOM-09** | `removeDecorativeCharm`: leaf charm + incoming attachment removed atomically; returns nextState/affectedInstanceId. | Deterministic order: unknown → `WP2-INSTANCE-NOT-FOUND`; structural base/connector/chain → `WP2-STRUCTURAL-REMOVE-FORBIDDEN`; decorative parent with outgoing child attachment → `WP2-DEPENDENT-ATTACHMENTS` (no cascade, checked before graph validation). | PASS |
| **WP2-DOM-10 (CR-ASSET-01 delta `SwapBase`)** | Q1 = Option B: omitted `targetColorId` preserves current color if allowed (hitam → base-01 hitam), otherwise falls back to target `defaultColorId` (birel on base-03 → hitam on base-01); explicit allowed color accepted (`kuning`); structural links and attached charms preserved; `affectedInstanceId: 'instance-base'`. | Explicit disallowed color → `WP2-COLOR-NOT-ALLOWED`; wrong role → `WP2-INVALID-PRODUCT-ROLE`; unknown product → `WP2-PRODUCT-NOT-FOUND`; state unchanged. | PASS |
| **WP2-DOM-11 (CR-ASSET-01 delta `SwapChain` fit/re-map)** | Q2 approved: charms on `link-01/03/05` re-mapped in ascending `parentAnchor` order to target ascending slots `link-01/02/03` (tie-break `childInstance`), preserving `childInstance`, `childAnchor: 'top-bail'`, `rotationOffset`; structural `top-end` link preserved; Q1-B color preserve/fallback (`silver` preserved on 50mm, `silver` → `putih` fallback on plastic); explicit `gold` accepted; exact capacity boundaries 6→50mm and 4→plastic fit; `affectedInstanceId: 'instance-chain'`. | Explicit disallowed color → `WP2-COLOR-NOT-ALLOWED`; wrong role → `WP2-INVALID-PRODUCT-ROLE`; state unchanged. | PASS |
| **WP2-DOM-12 (CR-ASSET-01 delta `SwapChain` overflow)** | None: overflow must reject atomically. | 5 charms → plastic capacity 4 and 7 charms → 50mm capacity 6 reject with `WP2-CHAIN-CAPACITY-EXCEEDED`, `stateUnchanged: true`, exact failure shape, zero partial re-map; original chain product/color/anchors unchanged; repeated attempt also rejected. | PASS |
| **WP2-DOM-13 (CR-ASSET-01 delta `SetInstanceColor` incl. connector)** | Changes non-selectable `connector-01-jump-ring` (`abu-abu` → `emas`, then `oren`) and base/chain colors (`birel`, `rose-gold`) atomically; accepts frozen input; returns nextState/affectedInstanceId; other instances unchanged. | Unknown instance → `WP2-INSTANCE-NOT-FOUND`; disallowed color for connector (`silver`) → `WP2-COLOR-NOT-ALLOWED`; input unchanged. | PASS |
| **WP2-DOM-14 (CR-ASSET-01 delta `calculateSimulatedPricing` + immutability)** | Starter derived per-instance values (2500 / 70 / 350) and total **Rp 2.920**; live deltas: add charm-01 = 3820, remove = 2920, swapBase base-01 = 1920, swapChain plastic = 3020, recoloring unchanged = 2920; pricing state contains no `unitPriceIdr`; all 5 commands return new deeply frozen nextState and leave input state unchanged. | Unknown product reference fails closed with `WP2-PRICING-UNKNOWN-PRODUCT` (`ok:false`, no state mutation). | PASS |

## Scope confirmation

- WP-2 implemented **only** the pure semantic domain core under `src/domain/`: contracts, fixture-driven graph validator, dynamic occupancy, D08 outcomes, 5 atomic commands, simulated pricing, tests.
- WP-3 (Saved-Design v3 serializer/parser/restore guard), WP-4 (transform resolver / GLB / R3F), WP-5 (customer workspace UI), WP-6 (IndexedDB / `DesignRepository`), WP-7/WP-8 were **NOT implemented**.
- `G-09` formal AC/TS/QS traceability remains **OPEN**; `MVP-D05` browser/OS/GPU matrix remains **deferred**.
- No `git commit` or `git push` executed. No packages installed; no dependency/configuration changes.

## Final working tree status

`git status --short` observed after this evidence log was written:

```text
 M src/domain/validateControlledData.ts
?? docs/evidence/WP-2_EXECUTION_LOG.md
?? src/domain/d08Compatibility.test.ts
?? src/domain/d08Compatibility.ts
?? src/domain/occupancy.test.ts
?? src/domain/occupancy.ts
?? src/domain/semanticCommands.test.ts
?? src/domain/semanticCommands.ts
?? src/domain/semanticGraph.test.ts
?? src/domain/semanticGraph.ts
?? src/domain/semanticState.ts
?? src/domain/simulatedPricing.test.ts
?? src/domain/simulatedPricing.ts
```

`git diff --stat` (tracked modifications only; new files untracked):

```text
 src/domain/validateControlledData.ts | 6 +++---
 1 file changed, 3 insertions(+), 3 deletions(-)
```

`git diff --check`: exit 0, no output.
