# ORBIÉ — 3D DIY Bag Charm Configurator

Phase 5 implementation repository for the approved first MVP: a desktop-browser, local-first, backend-free 3D DIY bag charm configurator demonstrator (Indonesian default / English toggle).

> **Current status:** WP-0 technical foundation is complete (`wp0-v0.2-baseline`). WP-1 — Controlled Data Loading is COMPLETE and ACCEPTED (`wp1-v1.0-accepted`): staged `real-assets-v1` data with detached SHA-256 integrity verification, pure cross-reference validation, read-only catalog projection and a fail-closed `READY` / `BLOCKED` bootstrap gate. The repository still renders only an internal engineering gate view; it is not the customer-facing workspace (WP-5).

## Project status

- Phase 1 — Closed.
- Phase 2 — Closed; 08D MVP Requirements Baseline v0.2 approved.
- Phase 3 — Closed; 03C architecture accepted.
- Phase 4 — Handover package prepared.
- Phase 5 — Implementation authorized by the Project Owner on 13 December 2026.
  - WP-0 — Repository & Environment Foundation: COMPLETE (`wp0-v0.2-baseline`).
  - WP-1 — Controlled Data Loading: COMPLETE / ACCEPTED (`wp1-v1.0-accepted`).
  - **WP-2 — Semantic Domain Core: sole active gate (NOT RUN).**
  - WP-3–WP-8: dependency-blocked (restore serializer, 3D scene/calibration, customer UI, IndexedDB persistence, integration/browser evidence).
- Phase 6 — Not started.

This authorization does not permit public deployment, backend/commerce work, or physical-product claims. `G-09` formal AC/TS/QS traceability remains OPEN; `MVP-D05` browser/OS/GPU support matrix remains deferred.

## Active controlled contracts

- **CR-ASSET-01 (16 Dec 2026, options 1B/2B/3B/4)** — supersedes `FO-01` v1.0.0, `reference-a@0.1.0` and Saved-Design v2.
  - Identities: `catalogId: "real-assets-v1"`, `catalogVersion: "1.0.0"`, `starterId: "bag-charm-real-asset-starter"`, `fixtureVersion: "2.0.0"`, `designSchemaVersion: 3`.
  - Catalog: 10 runtime products (3 base, 1 non-selectable structural connector `connector-01-jump-ring`, 3 chain, 3 charm) / 9 selectable customer cards; 16 unique `colorId` tokens / 44 combinations; 29 anchors (8 structural + 18 decorative chain slots + 3 charm `top-bail`); 2 digital rules (`RING_TO_RING`, `RING_TO_BAIL`); dynamic chain digital capacities (`50mm=6`, `70mm=8`, `plastic=4`); derived simulated IDR pricing (starter Rp 2.920) never stored in v3.
  - Saved-Design v3: exactly 7 top-level keys (`designSchemaVersion`, `starterId`, `fixtureVersion`, `catalogId`, `catalogVersion`, `instances`, `attachments`); instances have exactly `id`, `productId`, `colorId`; attachments have exactly `parentInstance`, `parentAnchor`, `childInstance`, `childAnchor`, `rotationOffset`; strict exact-match identity/version guard, no v1/v2 migration.
- **ASSET-STAGE-01 (19 Dec 2026)** — 12 staged files (2 immutable JSONs + 8 historical GLBs + 2 `Chain_01` r2 GLBs, each `<1 MB`, total GLB 4,008,572 bytes) verified via detached SHA-256 inventory `src/data/fixtures/real-assets-v1/detached-checksums-wp1.json` (status `REVIEW ONLY`). The original `FO-01` ZIP under `src/data/fixtures/source/` is preserved strictly as historical provenance and never loaded at runtime.
- **CR-SAVE-01 & CR-SAVE-02 (18 Dec 2026 — WP-6 scope)** — IndexedDB behind `DesignRepository`; max 5 fixed local slots (`Save Changes` vs `Save as New`); confirmed replace/delete; external metadata (name/thumbnail/lastSavedAt/concurrency token outside v3); dirty guard.
- **AGENT-STACK-01 / ADR-12 Amended (19 Dec 2026)** — OpenCode v2.6.3 + local 9router + Command Code GOAT; mandatory Plan Mode and controlled write permissions; public repository strictly free of secrets/tokens/credentials/DB dumps.

## Technology baseline (exact pins)

| Package | Version | Reason |
|---|---:|---|
| Node.js | 22.16.0 | Runtime verified in the WP-0 development environment; satisfies Vite 8 minimum 22.12.0 |
| npm | 10.9.2 | Package manager verified in the WP-0 development environment |
| React / React DOM | 19.3.1 | Current stable line compatible with R3F 9 |
| @react-three/fiber | 9.8.2 | Stable R3F 9 line; React 19 peer range |
| Three.js | 0.187.0 | Stable version reviewed for the baseline (WebGL 2, no WebGPU) |
| Vite | 8.4.2 | Current stable version reviewed for the baseline |
| @vitejs/plugin-react | 6.3.1 | Vite 8 peer range; Node 22.12+ |
| TypeScript | 6.0.3 | Chosen for the officially supported typescript-eslint range (<6.1.0) |
| ESLint / @eslint/js | 10.16.0 / 10.0.1 | Current stable flat-config line reviewed for the baseline |
| typescript-eslint | 8.75.0 | Officially supports TypeScript >=4.8.4 and <6.1.0 |
| Vitest | 5.1.2 | Test runner baseline reviewed for the Vite toolchain |

Exact direct pins and engine constraints are recorded in `package.json`; the npm-generated dependency graph is recorded in `package-lock.json` (lockfile version 3, 180 package entries). Do not upgrade dependencies without Project Owner approval.

## Dependency installation and verification

For a fresh checkout:

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run test:bootstrap
npm run build
```

`npm test` runs Vitest suites (domain validators/projection, loader, bootstrap view). `npm run test:bootstrap` runs Node checks for staged asset integrity (12-file detached SHA-256 inventory pin, GLB sizes, FO-01 provenance hash), dependency pins and `src/domain` purity. Keep `package.json` and `package-lock.json` synchronized. Do not hand-edit or fabricate lockfile contents.

## Repository layout

```text
public/
  assets/glb/          staged real-assets-v1 GLBs (10 files, byte-immutable)
src/
  app/                 bootstrap gate (READY / BLOCKED) and composition root
  application/         use-case orchestration (WP-2+; empty at WP-1)
  domain/              pure semantic model, controlled-data contracts, validators, catalog projection
  data/fixtures/       real-assets-v1 staged JSONs + detached checksums; source/ preserves FO-01 ZIP as provenance only
  data/integrity/      detached checksum contract validation
  data/loaders/        exact-byte fetch providers and fail-closed controlled-data loader
  data/catalogs/       WP-2+ catalog adapter space
  scene/               transform resolver and R3F projection (WP-4)
  persistence/         DesignRepository port and IndexedDB adapter (WP-6)
  ui/                  customer workspace (WP-5)
  assets/              approved visual assets
tests/
  bootstrap/           repository, integrity and purity checks
  unit/ contract/ integration/ browser/
docs/
  product/
  architecture/
  evidence/
```

## Source of truth

See `docs/product/MVP_BASELINE_REFERENCE.md` and `docs/architecture/ARCHITECTURE_BOUNDARIES.md`, `docs/evidence/WP-0_EXECUTION_LOG.md`, `docs/evidence/WP-1_EXECUTION_LOG.md`, and the local read-only context packet `~/Projects/orbie-local-context/` (outside Git). Current CR/Owner decisions take precedence over older handover prose. Do not use the archived exploratory prototype or TP-01 code as the production baseline.
