# ORBIÉ — 3D DIY Bag Charm Configurator

## AI Development Instructions

## Authority

The Project Owner controls scope and strategic decisions. Implement only the approved first-MVP scope (desktop-browser, local-first, backend-free demonstrator; Indonesian default / English toggle). Escalate changes to product scope, architecture, catalog identity, asset integrity, saved-design v3, CR-SAVE-01/02, D08 semantics, privacy/security or product claims.

## Source precedence

Latest explicit Project Owner decisions and Decision & Change Log (including `CR-ASSET-01`, `CR-SAVE-01/02`, `ASSET-STAGE-01`, `AGENT-STACK-01` / ADR-12 Amended, `WP0-REPO-01`) → 08D approved MVP baseline v0.2 + §14 `CR-ASSET-01` and 08E v0.2 (`CR-SAVE-01/02`) → 03A v0.2 and 03C accepted architecture v0.2 + §19 `CR-ASSET-01` and 03D (`CR-SAVE-02`) → authoritative controlled data contracts (`real-assets-v1_manifest.json`, `real-assets-v1_starter_v3.json`, detached SHA-256 inventory `detached-checksums-wp1.json`) → WP briefs with controlling addenda → 06L W09-AP-01–12 → 04A–04G handover. TP-01 is partial historical evidence only. Archived Build 0.1.0/0.1.1 is not the production baseline. The historical `FO-01` v1.0.0 ZIP in `src/data/fixtures/source/` is preserved strictly as audit provenance and is never loaded at runtime.

## Active controlled contracts

- **CR-ASSET-01 (16 Dec 2026, options 1B/2B/3B/4):** `catalogId: "real-assets-v1"`, `catalogVersion: "1.0.0"`, `starterId: "bag-charm-real-asset-starter"`, `fixtureVersion: "2.0.0"`, `designSchemaVersion: 3`. Supersedes procedural `FO-01`, `reference-a@0.1.0` and Saved-Design v2.
- **Catalog structure:** 10 runtime products (3 base, 1 non-selectable structural connector `connector-01-jump-ring`, 3 chain, 3 charm) / 9 selectable customer cards; 16 unique `colorId` tokens / 44 product-color combinations (exact lowercase tokens preserved); 29 anchors (8 structural + 18 decorative chain slots + 3 charm `top-bail`); 2 digital rules (`RING_TO_RING`, `RING_TO_BAIL`); dynamic chain digital capacities (`50mm=6`, `70mm=8`, `plastic=4`); derived simulated IDR pricing (starter Rp 2.920) is never stored in v3.
- **Saved-Design v3:** exactly 7 top-level keys (`designSchemaVersion`, `starterId`, `fixtureVersion`, `catalogId`, `catalogVersion`, `instances`, `attachments`); each instance has exactly `id`, `productId`, `colorId`; each attachment has exactly `parentInstance`, `parentAnchor`, `childInstance`, `childAnchor`, `rotationOffset`. Exact-match identities/version, reject v1/v2 or missing/extra/mismatched payloads with no silent migration.
- **ASSET-STAGE-01 (19 Dec 2026):** 12 staged files (2 immutable JSONs + 8 historical GLBs + 2 `Chain_01` r2 GLBs, each `<1 MB`) verified via detached SHA-256 inventory (`src/data/fixtures/real-assets-v1/detached-checksums-wp1.json`, status `REVIEW ONLY`). Never mutate staged JSON/GLB bytes; never load `FO-01`.
- **CR-SAVE-01/02 (18 Dec 2026 — WP-6 scope):** IndexedDB behind `DesignRepository`, max 5 fixed local slots (supersedes 1-slot `O-WP6-01`), `Save Changes` vs `Save as New`, confirmed replace/delete, external metadata (name/thumbnail/lastSavedAt/concurrency token outside v3), dirty guard.
- **AGENT-STACK-01 / ADR-12 Amended (19 Dec 2026):** OpenCode v2.6.3 + local 9router + Command Code GOAT; mandatory Plan Mode and controlled write permissions (no bypass/yolo). Public repository must remain strictly free of secrets/tokens/credentials/DB dumps.
- **Phase 5 gate status:** WP-0 COMPLETE (`wp0-v0.2-baseline`); WP-1 COMPLETE / ACCEPTED (`wp1-v1.0-accepted`); **WP-2 (Semantic Domain Core) is the sole active gate (NOT RUN)**; WP-3–8 remain dependency-blocked.

## Non-negotiable boundaries

- Semantic state is the single source of truth.
- `src/domain/` is pure, deterministic TypeScript: zero imports from React, Three.js/R3F, browser/DOM APIs, crypto, storage or network.
- Build candidate state, validate all invariants, then commit atomically.
- Rejected/held Add, Remove or restore preserves the last valid semantic state.
- New decorative attachments use identity quaternion `[0, 0, 0, 1]` (`O-WP2-01`, `[x, y, z, w]`).
- Preserve the exact seven-key saved-design v3 envelope and exact-match identity/version guard.
- Fixture/catalog mismatch or invalid data fails closed; never substitute defaults silently.
- Reference-only notice (`MVP-D06`); safe leaf decorative removal (`MVP-D07`); `MVP-D08` 4 fixture compatibility outcomes stay separate from the unsupported demonstrator response.
- The first MVP is desktop-browser oriented, local-first and backend-free (no runtime DB/API).
- No accounts, cloud sync, cross-device access, commerce, pricing, inventory, payments, orders, shipping, admin, physics or arbitrary freeform editing.
- Controlled loaded data is exposed read-only / deeply immutable. Never claim physical fit, dimensions, strength, load capacity, manufacturing accuracy or DIY feasibility from digital reference data.

## Working method

For each work package, read its source contracts, state the affected requirements, make the smallest coherent change, run relevant tests/build, inspect the diff, and record exact commands/results/evidence. Do not claim a test passed unless it was executed and observed. Do not create a lockfile by hand; generate it with npm and commit it with `package.json`. Preserve exact pinned dependencies; no unapproved upgrades.
