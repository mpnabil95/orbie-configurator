# 3D DIY Charm Configurator

Phase 5 implementation repository for the approved first MVP.

> **Current status:** WP-0 technical foundation is complete. The repository includes the npm-generated lockfile, and the clean-install, static checks, automated tests, production build, and local browser smoke test have passed. This remains an internal engineering scaffold; it is not the customer-facing configurator and does not implement MVP product behavior.

## Project status

- Phase 1 — Closed.
- Phase 2 — Closed; 08D MVP Requirements Baseline v0.2 approved.
- Phase 3 — Closed; 03C architecture accepted.
- Phase 4 — Handover package prepared.
- Phase 5 — Implementation authorized by the Project Owner on 13 December 2026. WP-0 is complete; WP-1 is blocked pending the exact approved `reference-a@0.1.0` catalog artifact.
- Phase 6 — Not started.

The earlier Phase 4 documents stated that Phase 5 was not authorized. The Project Owner's explicit instruction on 13 December 2026 grants the separate Phase 5 implementation authorization. This does not authorize public deployment, public release, backend/commerce work, or physical-product claims.

## Technology baseline (exact pins)

| Package | Version | Reason |
|---|---:|---|
| Node.js | 22.16.0 | Runtime verified in the WP-0 development environment; satisfies Vite 8 minimum 22.12.0 |
| npm | 10.9.2 | Package manager verified in the WP-0 development environment |
| React / React DOM | 19.3.1 | Current stable line compatible with R3F 9 |
| @react-three/fiber | 9.8.2 | Stable R3F 9 line; React 19 peer range |
| Three.js | 0.187.0 | Stable version reviewed for the baseline |
| Vite | 8.4.2 | Current stable version reviewed for the baseline |
| @vitejs/plugin-react | 6.3.1 | Vite 8 peer range; Node 22.12+ |
| TypeScript | 6.0.3 | Chosen for the officially supported typescript-eslint range (<6.1.0); TypeScript 7.0.2 is not yet in that supported range |
| ESLint / @eslint/js | 10.16.0 / 10.0.1 | Current stable flat-config line reviewed for the baseline |
| typescript-eslint | 8.75.0 | Officially supports TypeScript >=4.8.4 and <6.1.0 |
| Vitest | 5.1.2 | Test runner baseline reviewed for the Vite toolchain |

Exact direct pins and engine constraints are recorded in `package.json`; the npm-generated dependency graph is recorded in `package-lock.json` (lockfile version 3, 180 package entries). The lockfile SHA-256 is recorded in `docs/evidence/WP-0_EXECUTION_LOG.md`.

Versions were checked against npm package pages and official Vite / typescript-eslint compatibility documentation on 13 December 2026.

## Dependency installation and verification

The project owner generated `package-lock.json` with npm on the network-connected development machine. Both dependency installation and a clean lockfile-based install completed successfully. The following commands passed:

```bash
npm install
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

For a fresh checkout, use:

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Keep `package.json` and `package-lock.json` synchronized. Do not hand-edit or fabricate lockfile contents.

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
