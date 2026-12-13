# 3D DIY Charm Configurator

Phase 5 implementation repository for the approved first MVP.

> **Current status:** WP-0 scaffold created; dependency installation and its release gate are still pending. This repository is not yet the customer-facing configurator.

## Project status

- Phase 1 — Closed.
- Phase 2 — Closed; 08D MVP Requirements Baseline v0.2 approved.
- Phase 3 — Closed; 03C architecture accepted.
- Phase 4 — Handover package prepared.
- Phase 5 — Implementation authorized by the Project Owner on 13 December 2026; WP-0 in progress.
- Phase 6 — Not started.

The earlier Phase 4 documents stated that Phase 5 was not authorized. The Project Owner's explicit instruction on 13 December 2026 now grants the separate Phase 5 implementation authorization. This does not authorize public deployment, public release, backend/commerce work, or physical-product claims.

## Technology baseline (exact pins)

| Package | Version | Reason |
|---|---:|---|
| Node.js | 22.16.0 | Runtime present in the WP-0 execution environment; satisfies Vite 8 minimum 22.12.0 |
| npm | 10.9.2 | Runtime present in the WP-0 execution environment |
| React / React DOM | 19.3.1 | Current stable line compatible with R3F 9 |
| @react-three/fiber | 9.8.2 | Stable R3F 9 line; React 19 peer range |
| Three.js | 0.187.0 | Stable version reviewed for the baseline |
| Vite | 8.4.2 | Current stable version reviewed for the baseline |
| @vitejs/plugin-react | 6.3.1 | Vite 8 peer range; Node 22.12+ |
| TypeScript | 6.0.3 | Chosen for the officially supported typescript-eslint range (<6.1.0); TypeScript 7.0.2 is not yet in that supported range |
| ESLint / @eslint/js | 10.16.0 / 10.0.1 | Current stable flat-config line reviewed for the baseline |
| typescript-eslint | 8.75.0 | Officially supports TypeScript >=4.8.4 and <6.1.0 |
| Vitest | 5.1.2 | Test runner baseline reviewed for the Vite toolchain |

Versions were checked against npm package pages and official Vite / typescript-eslint compatibility documentation on 13 December 2026. Exact package pins are recorded in `package.json`.

## Environment and lockfile gate

The execution container has Node.js `v22.16.0` and npm `10.9.2`. The container cannot resolve `registry.npmjs.org` (`EAI_AGAIN`), so dependencies could not be installed and `package-lock.json` could not be generated. No synthetic lockfile has been created. This is an explicit WP-0 blocker, not a passing install/build result.

On a network-connected development machine, from this directory:

```bash
npm install
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Commit the generated `package-lock.json` together with `package.json` after the clean install and checks succeed. Do not proceed to WP-1 until the WP-0 gate is evidenced.

## Repository layout

```text
src/
  app/                 bootstrap and composition root
  application/         use-case orchestration
  domain/              pure semantic model and rules
  data/fixtures/       controlled FO-01 source artifact
  data/catalogs/       approved reference catalog
  scene/               transform resolver and R3F projection
  persistence/         DesignRepository port and local adapter
  ui/                  customer workspace
  assets/              approved visual assets

tests/
  unit/
  contract/
  integration/
  browser/
  bootstrap/           WP-0 repository checks

docs/
  product/
  architecture/
  evidence/
```

## Source of truth

See `docs/product/MVP_BASELINE_REFERENCE.md` and `docs/architecture/ARCHITECTURE_BOUNDARIES.md`. The Phase 4 handover documents remain the detailed implementation authority. Do not use the archived exploratory prototype as the production baseline.

**WP-1 input gate:** the exact standalone `reference-a@0.1.0` catalog artifact has not yet been located in the active Phase 2/3/4 and FO-01 release folders. The Phase 4 handover explicitly requires the exact artifact and prohibits reconstructing it from descriptions. Do not create a replacement catalog or derive production data from TP-01 source code. WP-1 must wait until the approved artifact is located or supplied.
