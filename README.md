# ORBIÉ — 3D DIY Bag Charm Configurator

Phase 5 implementation repository for the approved first MVP: a desktop-browser, local-first, backend-free 3D DIY bag charm configurator demonstrator (Indonesian default / English toggle).

> **Current status:** WP-0–WP-3 are COMPLETE and ACCEPTED on `main` (`wp0-v0.2-baseline`, `wp1-v1.0-accepted`, `wp2-v1.0-accepted`, `wp3-v1.0-accepted`). WP-1 stages `real-assets-v1` with detached SHA-256 verification, pure cross-reference validation, a read-only catalog projection and a fail-closed `READY`/`BLOCKED` bootstrap gate; WP-2 delivers the pure semantic core (state, fixture-driven graph, dynamic occupancy, `MVP-D08` outcomes, 5 atomic commands, derived simulated IDR pricing); WP-3 delivers the Saved-Design v3 serializer, strict parser and exact-match restore guard (13 pure `src/domain/` modules, 240 Vitest tests, 8/8 bootstrap checks). **WP-4 (Transform Resolver & 3D Scene Adapter) is the sole active gate (NOT RUN).** The repository still renders only an internal engineering gate view; it is not the customer-facing workspace (WP-5).

## Project status

- Phase 1 — Closed.
- Phase 2 — Closed; 08D MVP Requirements Baseline v0.2 approved.
- Phase 3 — Closed; 03C architecture accepted.
- Phase 4 — Handover package prepared.
- Phase 5 — Implementation authorized by the Project Owner on 13 December 2026.
  - WP-0 — Repository & Environment Foundation: COMPLETE (`tag: wp0-v0.2-baseline`, commit `7307fae`).
  - WP-1 — Controlled Data Loading: COMPLETE / ACCEPTED (`tag: wp1-v1.0-accepted`, commit `06a6dd5`; post-WP-1 docs sync `2dd7156`).
  - WP-2 — Semantic Domain Core: COMPLETE / ACCEPTED (`tag: wp2-v1.0-accepted`, commit `6bd6b90`).
  - WP-3 — Saved-Design v3 (Serializer, Parser & Exact-Match Restore Guard): COMPLETE / ACCEPTED (`tag: wp3-v1.0-accepted`, commit `ad6f925`).
  - **WP-4 — Transform Resolver & 3D Scene Adapter: SOLE ACTIVE GATE (NOT RUN — mandatory Plan Mode + Project Owner approval before Build).**
  - WP-5 — Customer Workspace: dependency-blocked on WP-4 (`feat/ui-workspace-sync` is an unmerged feature branch and does NOT close WP-4–WP-6).
  - WP-6 — Local Persistence (5-slot IndexedDB `DesignRepository`): dependency-blocked on WP-5; the WP-3 prerequisite is now satisfied.
  - WP-7 / WP-8 — Integration/browser evidence and closure: dependency-blocked on prior gates.
- Phase 6 — Not started.

This authorization does not permit public deployment, backend/commerce work, or physical-product claims. `G-09` formal AC/TS/QS traceability remains OPEN; `MVP-D05` browser/OS/GPU support matrix remains deferred.

## Active controlled contracts

- **CR-ASSET-01 (16 Dec 2026, options 1B/2B/3B/4)** — supersedes `FO-01` v1.0.0, `reference-a@0.1.0` and Saved-Design v2.
  - Identities: `catalogId: "real-assets-v1"`, `catalogVersion: "1.0.0"`, `starterId: "bag-charm-real-asset-starter"`, `fixtureVersion: "2.0.0"`, `designSchemaVersion: 3`.
  - Catalog: 10 runtime products (3 base, 1 non-selectable structural connector `connector-01-jump-ring`, 3 chain, 3 charm) / 9 selectable customer cards; 16 unique `colorId` tokens / 44 combinations; 29 anchors (8 structural + 18 decorative chain slots + 3 charm `top-bail`); 2 digital rules (`RING_TO_RING`, `RING_TO_BAIL`); dynamic chain digital capacities (`50mm=6`, `70mm=8`, `plastic=4`); derived simulated IDR pricing (starter Rp 2.920) never stored in v3.
  - Saved-Design v3: exactly 7 top-level keys (`designSchemaVersion`, `starterId`, `fixtureVersion`, `catalogId`, `catalogVersion`, `instances`, `attachments`); instances have exactly `id`, `productId`, `colorId`; attachments have exactly `parentInstance`, `parentAnchor`, `childInstance`, `childAnchor`, `rotationOffset`; strict exact-match identity/version guard, no v1/v2 migration. WP-3 implements this boundary in `src/domain/savedDesign*.ts`: untrusted JSON text/value parsing, validate-then-emit serialization, and a restore guard that preserves `lastValidState` by reference on every failure. `serializeSavedDesignV3Json` is plain JSON serialization only — no canonical JSON byte/hash contract is claimed.
- **Byte integrity & provenance (WP-3 sync)** — `.gitattributes` (`bb5434c`) preserves the exact bytes of the WP-1 JSON fixtures; the `GIT-HIST-01` commit-metadata rewrite (`7ddcd2a`) preserved all file contents and SHA-256 checksums.
- **ASSET-STAGE-01 (19 Dec 2026)** — 12 staged files (2 immutable JSONs + 8 historical GLBs + 2 `Chain_01` r2 GLBs, each `<1 MB`, total GLB 4,008,572 bytes) verified via detached SHA-256 inventory `src/data/fixtures/real-assets-v1/detached-checksums-wp1.json` (status `REVIEW ONLY`). The original `FO-01` ZIP under `src/data/fixtures/source/` is preserved strictly as historical provenance and never loaded at runtime.
- **CR-SAVE-01 & CR-SAVE-02 (18 Dec 2026 — WP-6 scope)** — IndexedDB behind `DesignRepository`; max 5 fixed local slots (`Save Changes` vs `Save as New`); confirmed replace/delete; external metadata (name/thumbnail/lastSavedAt/concurrency token outside v3); dirty guard.
- **AGENT-STACK-01 / ADR-12 Amended (19 Dec 2026)** — OpenCode v2.6.3 + local 9router + Command Code GOAT; mandatory Plan Mode and controlled write permissions; public repository strictly free of secrets/tokens/credentials/DB dumps.

### WP-4 calibration watchlist (open — no physical claim)

- GLB meshes are authored in metres while the manifest declares `mmToSceneScale = 0.01`: WP-4 must apply the documented ×10 normalisation in the `AssetProvider`.
- `Charm_02.glb` is oriented flat on the XZ plane, unlike the vertical-Y `Charm_01.glb`/`Charm_03.glb`: handle in the WP-4 transform resolver.
- `anchorCalibrationStatus` remains `INITIAL_ESTIMATE_FROM_MM_DIMENSIONS`; no physical fit, dimension or load claim follows from digital reference data.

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

## Catalog from the API (Gate 3)

Names, prices, stock, archived status, colors and 3D models come from `GET /api/v1/catalog/active` of the API in `VITE_API_BASE_URL`. Copy `.env.example` to `.env.local` and set:

| Variable | Meaning |
| :--- | :--- |
| `VITE_API_BASE_URL` | Origin of the API without a path, for example `http://localhost:8000` |
| `VITE_CATALOG_SOURCE` | Leave empty. `fixture` uses the bundled catalog without the API, in `npm run dev` only |

- **Updates:** a visible page checks every 15 seconds, and at once when the tab becomes visible or the connection returns. Hidden tabs do not check. Failed checks are repeated after 30, 60 and then 120 seconds.
- **API unavailable:** if no valid answer arrives within 5 seconds of opening the page, the bundled catalog is shown with a notice. Stock is hidden and orders cannot be sent until the API answers; then the data is replaced without a reload. If the API fails later, the last API data stays visible with its time.
- **3D models:** models equal to the bundled ones are loaded from this site. A changed model is downloaded and used only when its size and SHA-256 match; otherwise the bundled model stays and the console shows a warning. The storage that serves the models must allow this site's origin in its CORS rules.
- **Supported catalog:** exactly version 1.4.0 with its 18 products. Any other structure is rejected as a whole.

## Cloud accounts (Gate 2B)

Without `VITE_API_BASE_URL` there are no account controls and designs stay in five IndexedDB slots. To enable accounts, copy `.env.example` to `.env.local` and set:

| Variable | Meaning |
| :--- | :--- |
| `VITE_API_BASE_URL` | Origin of the API without a path, for example `http://localhost:8000` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth **web** client ID; must equal the API's `GOOGLE_CLIENT_ID`. Leave empty to hide the Google button |

Both values end up in the public bundle, so never put a secret there. `npm run dev` also shows an email login for the API's development-only endpoint; production builds do not contain it.

- **Local use:** open `http://localhost:5173`, not `http://127.0.0.1:5173`; the session cookie is tied to `localhost`.
- **Domains:** the site and the API must share a parent domain (for example `app.example.id` and `api.example.id`), with `SESSION_DOMAIN=.example.id` on the API. Otherwise the browser hides the CSRF cookie and login fails.
- **Hosting:** serve `index.html` for unknown paths so `/design/:shareCode` links open directly, and allow the site's origin in the CORS rules of the image bucket so saved pictures can be downloaded.
- **Session:** the HttpOnly cookie is never readable by scripts. The app checks for a session only when the readable `XSRF-TOKEN` cookie exists, so guests cause no account request.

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

`npm test` runs the Vitest suites (13 files, 240 tests at WP-3 acceptance: 37 WP-1 + 46 WP-2 + 157 WP-3). `npm run test:bootstrap` runs the 8 Node checks for staged asset integrity (12-file detached SHA-256 inventory pin, GLB sizes, FO-01 provenance hash), dependency pins and `src/domain` purity — the purity scan covers all 13 non-test `src/domain/*.ts` modules. Keep `package.json` and `package-lock.json` synchronized. Do not hand-edit or fabricate lockfile contents.

## Repository layout

```text
public/
  assets/glb/          staged real-assets-v1 GLBs (10 files, byte-immutable)
src/
  app/                 bootstrap gate (READY / BLOCKED) and composition root
  application/         use-case orchestration: studio, persistence, account, local-to-cloud migration, neutral cloud ports, catalog store and sales data
  domain/              pure WP-1–WP-3 modules (13): controlled-data contracts/validation/projection; semantic state/graph/occupancy/D08/5 atomic commands/pricing; Saved-Design v3 contract/parser/serializer/restore guard
  data/fixtures/       real-assets-v1 staged JSONs + detached checksums; source/ preserves FO-01 ZIP as provenance only
  data/integrity/      detached checksum contract validation
  data/loaders/        exact-byte fetch providers and fail-closed controlled-data loader
  data/                API client, catalog source, changed 3D models, cloud design repository, Google sign-in
  data/catalogs/       WP-4+ catalog adapter space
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

See `docs/product/MVP_BASELINE_REFERENCE.md`, `docs/architecture/ARCHITECTURE_BOUNDARIES.md`, `docs/evidence/WP-0_EXECUTION_LOG.md`, `docs/evidence/WP-1_EXECUTION_LOG.md`, `docs/evidence/WP-2_EXECUTION_LOG.md`, `docs/evidence/WP-3_EXECUTION_LOG.md`, `docs/evidence/GIT_HISTORY_REWRITE_ADDENDUM_20261220.md`, and the local read-only context packet `~/Projects/orbie-local-context/` (outside Git). Current CR/Owner decisions take precedence over older handover prose. Do not use the archived exploratory prototype or TP-01 code as the production baseline.
