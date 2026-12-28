# ORBIÉ — 3D DIY Bag Charm Configurator

## AI Development Instructions

## Authority

The Project Owner controls scope and strategic decisions. Implement only the approved scope (desktop-browser, local-first demonstrator plus the Gate 2B cloud features below; Indonesian default / English toggle). Escalate changes to product scope, architecture, catalog identity, asset integrity, saved-design v3, CR-SAVE-01/02, D08 semantics, privacy/security or product claims.

## Source precedence

Latest explicit Project Owner decisions and Decision & Change Log (including `CR-ASSET-01`, `CR-SAVE-01/02`, `ASSET-STAGE-01`, `AGENT-STACK-01` / ADR-12 Amended, `WP0-REPO-01`) → 08D approved MVP baseline v0.2 + §14 `CR-ASSET-01` and 08E v0.2 (`CR-SAVE-01/02`) → 03A v0.2 and 03C accepted architecture v0.2 + §19 `CR-ASSET-01` and 03D (`CR-SAVE-02`) → authoritative controlled data contracts (`real-assets-v1_manifest.json`, `real-assets-v1_starter_v3.json`, detached SHA-256 inventory `detached-checksums-wp1.json`) → WP briefs with controlling addenda → 06L W09-AP-01–12 → 04A–04G handover. TP-01 is partial historical evidence only. Archived Build 0.1.0/0.1.1 is not the production baseline. The historical `FO-01` v1.0.0 ZIP in `src/data/fixtures/source/` is preserved strictly as audit provenance and is never loaded at runtime.

## Active controlled contracts

- **Gate 2B (24 Dec 2026, Project Owner decision; supersedes the backend-free limits of the first MVP where they conflict):** accounts (Google login or email/password with email verification), cloud save, explicit local-to-cloud migration and `/design/:shareCode` are in scope, following `HANDOVER_FASE_2_3_SPEC.md` in the private `orbie-api` repository. Guest mode stays local-first: five IndexedDB slots, no account, no API calls except opening a shared link. Saved-Design v3 is unchanged. Auth uses HttpOnly session cookies; never store a token in the browser. The app layer reaches the backend only through the neutral ports in `src/application/cloudPorts.ts`.

- **Gate 3 frontend (25 Dec 2026, Project Owner decision; supersedes the rules below and above where they conflict):** `GET /api/v1/catalog/active` is the primary source of product names, prices, materials, sizes, colors, stock, archived status and 3D models. Every page, guest mode included, reads it and refreshes while visible.
  - The bundled `real-assets-v1` data is only a temporary fallback while the API gives no valid answer. It always comes with a visible notice, shows no stock or status, never mixes with API data and is replaced automatically, so the ban on silent defaults still holds. Orders cannot be sent until the API has confirmed the catalog.
  - The API is the default when `VITE_CATALOG_SOURCE` is empty. `fixture` works only in development and is ignored by production builds. This replaces Handover §5, where the fixture was the default.
  - Showing stock and archived status is in scope. Stock, status and prices are never stored in a design; Saved-Design v3 and guest storage in IndexedDB are unchanged, and the catalog is never written to browser storage.
  - 3D views use `sceneContext` (`src/ui/catalog/catalogContext.ts`), which changes only when a color look, structure or model file changes.

- **CR-PHYS-01 (28 Dec 2026, Project Owner decision; amends the physics exclusion below):** an optional, view-only physics mode in `/studio` ("Uji Fisika" / "Test Physics") is in scope. It never changes the design, Saved-Design v3, saved data, thumbnails or the edit pose, and it makes no physical strength, fit or load claim. Rapier (`@dimforge/rapier3d-compat`, exact pin) is loaded lazily and stays inside `src/scene/physics/**`. Editing the design exits physics mode. The selected component is the part that holds still while everything else, the base included, hangs from it; with no selection the base holds. "Reset view" during physics puts every part back in the edit pose and selects the base again.

- **CR-ASSET-01 (16 Dec 2026, options 1B/2B/3B/4):** `catalogId: "real-assets-v1"`, `catalogVersion: "1.0.0"`, `starterId: "bag-charm-real-asset-starter"`, `fixtureVersion: "2.0.0"`, `designSchemaVersion: 3`. Supersedes procedural `FO-01`, `reference-a@0.1.0` and Saved-Design v2.
- **Catalog structure:** 10 runtime products (3 base, 1 non-selectable structural connector `connector-01-jump-ring`, 3 chain, 3 charm) / 9 selectable customer cards; 16 unique `colorId` tokens / 44 product-color combinations (exact lowercase tokens preserved); 29 anchors (8 structural + 18 decorative chain slots + 3 charm `top-bail`); 2 digital rules (`RING_TO_RING`, `RING_TO_BAIL`); dynamic chain digital capacities (`50mm=6`, `70mm=8`, `plastic=4`); derived simulated IDR pricing (starter Rp 2.920) is never stored in v3.
- **Saved-Design v3:** exactly 7 top-level keys (`designSchemaVersion`, `starterId`, `fixtureVersion`, `catalogId`, `catalogVersion`, `instances`, `attachments`); each instance has exactly `id`, `productId`, `colorId`; each attachment has exactly `parentInstance`, `parentAnchor`, `childInstance`, `childAnchor`, `rotationOffset`. Exact-match identities/version, reject v1/v2 or missing/extra/mismatched payloads with no silent migration. WP-3 (`src/domain/savedDesign*.ts`) parses untrusted JSON text/values, serializes only a fully validated state, and restores only on exact 5-value match plus WP-2 semantic validation while preserving `lastValidState` by reference. `serializeSavedDesignV3Json` is plain JSON serialization only — no canonical JSON byte/hash format contract.
- **ASSET-STAGE-01 (19 Dec 2026):** 12 staged files (2 immutable JSONs + 8 historical GLBs + 2 `Chain_01` r2 GLBs, each `<1 MB`) verified via detached SHA-256 inventory (`src/data/fixtures/real-assets-v1/detached-checksums-wp1.json`, status `REVIEW ONLY`). Never mutate staged JSON/GLB bytes; never load `FO-01`.
- **CR-SAVE-01/02 (18 Dec 2026 — WP-6 scope):** IndexedDB behind `DesignRepository`, max 5 fixed local slots (supersedes 1-slot `O-WP6-01`), `Save Changes` vs `Save as New`, confirmed replace/delete, external metadata (name/thumbnail/lastSavedAt/concurrency token outside v3), dirty guard.
- **AGENT-STACK-01 / ADR-12 Amended (19 Dec 2026):** OpenCode v2.6.3 + local 9router + Command Code GOAT; mandatory Plan Mode and controlled write permissions (no bypass/yolo). Public repository must remain strictly free of secrets/tokens/credentials/DB dumps.
- **Phase 5 gate status (post-WP-3, `main` @ `ad6f925`):** WP-0 COMPLETE (`tag: wp0-v0.2-baseline`, commit `7307fae`); WP-1 COMPLETE / ACCEPTED (`tag: wp1-v1.0-accepted`, commit `06a6dd5`; post-WP-1 docs sync `2dd7156`); WP-2 COMPLETE / ACCEPTED (`tag: wp2-v1.0-accepted`, commit `6bd6b90`); WP-3 COMPLETE / ACCEPTED (`tag: wp3-v1.0-accepted`, commit `ad6f925`); **WP-4 (Transform Resolver & 3D Scene Adapter) is the sole active gate (NOT RUN — mandatory Plan Mode + Project Owner approval before Build)**; WP-5 dependency-blocked on WP-4; WP-6 dependency-blocked on WP-5 (WP-3 prerequisite is now satisfied); WP-7/WP-8 dependency-blocked on prior gates. `feat/ui-workspace-sync` is an unmerged feature branch and does NOT close WP-4–WP-6.

## Pure domain layers (post-WP-3 — 13 production modules)

`src/domain/` is complete for WP-1–WP-3 and imports nothing outer:

- **WP-1 controlled data:** `controlledData.ts` (contracts/identities), `validateControlledData.ts` (exact 7/3/5 v3 structure, identities, catalog cross-references), `catalogProjection.ts` (read-only projection + deep freeze).
- **WP-2 semantic core:** `semanticState.ts` (state/result contracts, `O-WP2-01` identity quaternion), `semanticGraph.ts` (fixture-driven graph/`allowedColors`/anchor/rule validation), `occupancy.ts` (dynamic chain occupancy from the active chain manifest), `d08Compatibility.ts` (4 fixture outcomes separate from the demonstrator-scope response), `semanticCommands.ts` (5 atomic commands), `simulatedPricing.ts` (derived IDR pricing, never stored in v3).
- **WP-3 Saved-Design v3 boundary:** `savedDesignContract.ts` (reason codes/results/identity compare), `savedDesignParser.ts` (untrusted text/value → exact structure), `savedDesignSerializer.ts` (validate-then-emit, plain JSON wrapper), `savedDesignRestore.ts` (exact-match restore guard, atomic failure).

`serializeSavedDesignV3Json` is plain JSON serialization only — no canonical byte-order, canonical-JSON or hash contract is claimed. Restore rejects legacy v1/v2 without migration/relabelling and preserves `lastValidState` by reference. `tests/bootstrap/wp1-integrity.test.mjs` scans every non-test `src/domain/*.ts` module (13 today) for forbidden imports/substrings. Byte integrity: `.gitattributes` (`bb5434c`) preserves exact WP-1 fixture bytes, and the `GIT-HIST-01` commit-metadata rewrite (`7ddcd2a`) preserved all file contents and SHA-256 checksums.

## Non-negotiable boundaries

- Semantic state is the single source of truth.
- `src/domain/` is pure, deterministic TypeScript: zero imports from React, Three.js/R3F, browser/DOM APIs, crypto, storage or network.
- Build candidate state, validate all invariants, then commit atomically.
- Rejected/held Add, Remove or restore preserves the last valid semantic state.
- New decorative attachments use identity quaternion `[0, 0, 0, 1]` (`O-WP2-01`, `[x, y, z, w]`).
- Preserve the exact seven-key saved-design v3 envelope and exact-match identity/version guard.
- Fixture/catalog mismatch or invalid data fails closed; never substitute defaults silently.
- Reference-only notice (`MVP-D06`); safe leaf decorative removal (`MVP-D07`); `MVP-D08` 4 fixture compatibility outcomes stay separate from the unsupported demonstrator response.
- Guest mode is desktop-browser oriented, local-first and works without a backend. Accounts and cloud save exist only as defined by Gate 2B above.
- A save conflict is never resolved by overwriting silently, and a local slot is never deleted before the server confirms its import.
- No commerce, pricing, inventory, payments, orders, shipping, admin, physics (except the view-only `CR-PHYS-01` mode) or arbitrary freeform editing.
- Controlled loaded data is exposed read-only / deeply immutable. Never claim physical fit, dimensions, strength, load capacity, manufacturing accuracy or DIY feasibility from digital reference data.

## Working method

For each work package, read its source contracts, state the affected requirements, make the smallest coherent change, run relevant tests/build, inspect the diff, and record exact commands/results/evidence. Do not claim a test passed unless it was executed and observed. Do not create a lockfile by hand; generate it with npm and commit it with `package.json`. Preserve exact pinned dependencies; no unapproved upgrades.
