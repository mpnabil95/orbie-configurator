# ORBIÉ — 3D DIY Bag Charm Configurator: Approved MVP baseline — reference index

This file is a navigation aid, not a replacement for the controlling source documents. Where this file and a newer explicit Project Owner decision or accepted CR differ, the decision/CR wins.

## Product boundary

ORBIÉ is a desktop-browser, local-first, backend-free 3D DIY bag charm configurator demonstrator (Indonesian default / English toggle; reference-only `MVP-D06` notice). It starts from one controlled structural starter, exposes the approved real-assets catalog, supports fixture-bounded Add and safe leaf-only decorative Remove (`MVP-D07`), exposes the four fixture compatibility outcomes of `MVP-D08` separately from the unsupported demonstrator response, projects the committed semantic design into a 3D preview, displays a composition summary, and supports same-browser / same-version local save and reopen.

## Controlled identities (CR-ASSET-01, 16 Dec 2026 — supersedes reference-a / FO-01 runtime data)

- `catalogId`: `real-assets-v1`
- `catalogVersion`: `1.0.0`
- `starterId`: `bag-charm-real-asset-starter`
- `fixtureVersion`: `2.0.0`
- `designSchemaVersion`: `3`

### Catalog structure

- **10 runtime products** (3 base, 1 non-selectable structural connector `connector-01-jump-ring` whose color remains inspectable/changeable in later WPs, 3 chain, 3 charm) and **9 customer-selectable cards**.
- **16 unique `colorId` tokens / 44 product-color combinations**, preserving exact lowercase tokens (`birel`, `abu-abu`, `oren`, `silver`, `gold`, `rose-gold`, etc.); never translate or case-normalize IDs.
- **29 anchors:** 8 structural + 18 decorative chain slots + 3 charm `top-bail`.
- **2 digital compatibility rules:** `RING_TO_RING` and `RING_TO_BAIL`.
- **Dynamic chain digital capacities:** `50mm = 6`, `70mm = 8`, plastic = `4` (read from active chain manifest anchors; never hardcode 6).
- **Simulated IDR pricing is derived** from committed state and never stored in Saved-Design v3; starter simulated price is `Rp 2.920` (`2500 + 70 + 350`).

### Initial starter state (3 / 2 / 0)

- Instances (3 structural, 0 decorative): `instance-base` (`base-03-heart-carabiner`, `colorId: "hitam"`), `instance-connector` (`connector-01-jump-ring`, `colorId: "abu-abu"`), `instance-chain` (`chain-01-metal-extender-70mm`, `colorId: "silver"`).
- Attachments (2 structural, both `rotationOffset: [0, 0, 0, 1]`): `instance-base/lower-eye → instance-connector/inner` (`RING_TO_RING`) and `instance-connector/outer → instance-chain/top-end` (`RING_TO_RING`).
- New decorative attachments use identity quaternion `[0, 0, 0, 1]` (`O-WP2-01`, `[x, y, z, w]`).
- Coordinate contract: `sourceUnit: "mm"`, `sceneUnit: "scene-units"`, `mmToSceneScale: 0.01`, `upAxis: "Y"`, quaternion order `[x, y, z, w]`, `anchorStrategy: "manifest-first-with-optional-glb-node-validation"`, `anchorCalibrationStatus: "INITIAL_ESTIMATE_FROM_MM_DIMENSIONS"`.

## Saved-Design v3 (exact input contract)

Exactly seven top-level keys: `designSchemaVersion`, `starterId`, `fixtureVersion`, `catalogId`, `catalogVersion`, `instances`, `attachments`.

- Each instance record: exactly `id`, `productId`, `colorId`.
- Each attachment record: exactly `parentInstance`, `parentAnchor`, `childInstance`, `childAnchor`, `rotationOffset`.
- No extra keys (no price, display name, thumbnail, timestamp, camera, selection or UI state).
- Restore exact-matches all five identity/version values; reject v1/v2, missing, extra, malformed, mismatched or corrupt payloads with no silent migration or relabelling; preserve the last valid semantic state.
- **Implemented by WP-3** (`src/domain/savedDesign*.ts`): `savedDesignParser` accepts untrusted JSON text or a parsed value and fails closed; `savedDesignSerializer` validates then emits a frozen envelope; `savedDesignRestore` runs parse → exact 5-value identity match → WP-2 semantic validation → frozen emission, returning `stateUnchanged: true` with `lastValidState` preserved by reference on every failure (no starter fallback, no partial commit).
- `serializeSavedDesignV3Json` is **plain JSON serialization only** — no canonical JSON byte order, canonical-JSON format or hash/digest contract is defined or claimed.

## Asset staging & integrity (ASSET-STAGE-01, 19 Dec 2026)

- 12 staged files (`REVIEW ONLY`): 2 immutable source JSONs (`real-assets-v1_manifest.json`, `real-assets-v1_starter_v3.json`), 8 historical GLBs and 2 optimized `Chain_01` r2 GLBs (`<1 MB` each; total GLB bytes `4,008,572`).
- Verified via detached SHA-256 inventory `src/data/fixtures/real-assets-v1/detached-checksums-wp1.json`; staged JSON/GLB bytes are never mutated.
- Original `FO-01` ZIP in `src/data/fixtures/source/` is preserved strictly as historical audit provenance and is **never loaded at runtime**.
- Not physical calibration proof, not PACKD publication, and not visual/browser performance acceptance.

## Local persistence (CR-SAVE-01 & CR-SAVE-02, 18 Dec 2026 — WP-6 scope)

- IndexedDB behind the `DesignRepository` port.
- Max 5 fixed local slots (`CR-SAVE-01`, supersedes 1-slot `O-WP6-01`).
- `Save Changes` vs `Save as New`; confirmed replace/delete.
- External metadata (name, thumbnail, lastSavedAt, concurrency token) is stored outside the v3 envelope.
- Dirty guard semantics per `CR-SAVE-02`.

## Pure domain layers (post-WP-3 — 13 production modules)

`src/domain/` is pure, deterministic TypeScript with zero imports from React, Three.js/R3F, browser/DOM APIs, crypto, storage or network:

- **WP-1 controlled data:** `controlledData.ts` (contracts/identities), `validateControlledData.ts` (exact 7/3/5 v3 structure, identities, catalog cross-references), `catalogProjection.ts` (read-only projection + deep freeze).
- **WP-2 semantic core:** `semanticState.ts` (state/result contracts, `O-WP2-01` identity quaternion `[0, 0, 0, 1]`), `semanticGraph.ts` (fixture-driven graph/`allowedColors`/anchor/rule validation), `occupancy.ts` (dynamic chain occupancy from the active chain manifest), `d08Compatibility.ts` (4 fixture outcomes separate from the demonstrator-scope response), `semanticCommands.ts` (5 atomic commands), `simulatedPricing.ts` (derived IDR pricing, never stored in v3).
- **WP-3 Saved-Design v3 boundary:** `savedDesignContract.ts` (reason codes/results/identity compare), `savedDesignParser.ts` (untrusted text/value → exact structure), `savedDesignSerializer.ts` (validate-then-emit, plain JSON wrapper), `savedDesignRestore.ts` (exact-match restore guard, atomic failure).

The static purity scan in `tests/bootstrap/wp1-integrity.test.mjs` covers all 13 non-test `src/domain/*.ts` modules (forbidden imports/substrings). Byte integrity: `.gitattributes` (`bb5434c`) preserves the exact WP-1 fixture bytes, and the `GIT-HIST-01` commit-metadata rewrite (`7ddcd2a`) preserved all file contents and SHA-256 checksums.

## WP-4 calibration watchlist (open — no physical claim)

- GLB meshes are authored in metres while the manifest declares `mmToSceneScale = 0.01`: WP-4 must apply the documented ×10 normalisation in the `AssetProvider`.
- `Charm_02.glb` is oriented flat on the XZ plane, unlike the vertical-Y `Charm_01.glb`/`Charm_03.glb`: handle in the WP-4 transform resolver.
- `anchorCalibrationStatus` remains `INITIAL_ESTIMATE_FROM_MM_DIMENSIONS`; no physical fit, dimension or load claim follows from digital reference data.

## Current Phase 5 gate status

- WP-0 — Repository & Environment Foundation: COMPLETE (`tag: wp0-v0.2-baseline`, commit `7307fae`).
- WP-1 — Controlled Data Loading: COMPLETE / ACCEPTED (`tag: wp1-v1.0-accepted`, commit `06a6dd5`; post-WP-1 docs sync `2dd7156`); see `docs/evidence/WP-1_EXECUTION_LOG.md`.
- WP-2 — Semantic Domain Core: COMPLETE / ACCEPTED (`tag: wp2-v1.0-accepted`, commit `6bd6b90`); see `docs/evidence/WP-2_EXECUTION_LOG.md`.
- WP-3 — Saved-Design v3 (Serializer, Parser & Exact-Match Restore Guard): COMPLETE / ACCEPTED (`tag: wp3-v1.0-accepted`, commit `ad6f925`); see `docs/evidence/WP-3_EXECUTION_LOG.md`.
- **WP-4 — Transform Resolver & 3D Scene Adapter: SOLE ACTIVE GATE (NOT RUN — mandatory Plan Mode + Project Owner approval before Build).**
- WP-5 — Customer Workspace: dependency-blocked on WP-4 (`feat/ui-workspace-sync` is an unmerged feature branch and does NOT close WP-4–WP-6).
- WP-6 — Local Persistence (5-slot IndexedDB `DesignRepository`): dependency-blocked on WP-5; the WP-3 prerequisite is now satisfied.
- WP-7 / WP-8 — Integration/browser evidence and closure: dependency-blocked on prior gates.
- `G-09` formal AC/TS/QS traceability remains **OPEN**; `MVP-D05` browser/OS/GPU support matrix remains **deferred**.

## Exclusions

No backend, API, server database, accounts, cloud sync, cross-device continuity, checkout, live pricing, inventory, payment, orders, shipping, admin, physics, arbitrary dragging, freeform editing, or physical compatibility/feasibility claims. Amended by `CR-PHYS-01` (28 Dec 2026): a view-only, visual physics mode in Studio, including dragging parts to swing them, is allowed. It changes no design data and makes no physical feasibility claim.

## Controlling source documents & decisions

- [08D — Approved MVP Requirements Baseline v0.2](https://docs.google.com/document/d/1wUxpaXGH4ekfPeOthlGmdBg-_kY5L3kEVISWFGlyk70/edit) + §14 `CR-ASSET-01`
- `08E v0.2` — `CR-SAVE-01/02`
- `CR-ASSET-01` (16 Dec 2026), `CR-SAVE-01/02` (18 Dec 2026), `ASSET-STAGE-01` (19 Dec 2026), `AGENT-STACK-01` / ADR-12 Amended (19 Dec 2026), `WP0-REPO-01`
- [03C — Accepted Architecture & Implementation Handover v0.2](https://docs.google.com/document/d/1hN0QkQeqCrHzq1w_3Mv5qCYsS0Peu7gpHY6U2JOpjVA/edit) + §19 `CR-ASSET-01`; `03D` (`CR-SAVE-02`)
- `03A` Final Decision Register v0.2 — see local read-only context packet `~/Projects/orbie-local-context/` for consolidated references
- [04A — Agent Project Context v0.2](https://docs.google.com/document/d/1-VMW770ruvgz0XxM2NwfaYEiKSoLsRFUytRxbajEpSk/edit)
- [04F — MVP Verification Pack v0.1](https://docs.google.com/document/d/11eJKXTJ6l1M54618Av3Ta-RzeFb_oGt2hvgyMDYMKL4/edit)
- Historical provenance only: [FO-01 — Controlled Reference Fixture v1.0.0](https://drive.google.com/file/d/1IX16OUkecy_OIL0XzsYv5WgqjBOVFbaF/view) (superseded for runtime by CR-ASSET-01)
