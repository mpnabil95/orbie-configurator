# WP-0 — Repository & Environment Foundation

**Project:** 3D DIY Charm Configurator  
**Date:** 13 December 2026  
**Status:** COMPLETE — technical foundation and WP-0 verification gate passed. WP-1 remains blocked by the missing exact approved catalog artifact.

## Authorization

The Project Owner explicitly instructed: “Kalau begitu mulai eksekusilah phase 5 tersebut” on 13 December 2026. This is the separate Phase 5 implementation authorization required by 04E / 04G / 04H. It supersedes the earlier Phase 4 status text “Phase 5 not authorized” for implementation within the approved first-MVP scope. It does not authorize public release/deployment or future commercial backend work.

## Work performed

- Created a new clean application repository; no archived Build 0.1.0/0.1.1 source was copied or resumed.
- Created the Vite + React + TypeScript scaffold and the planned logical folder boundaries.
- Added exact direct dependency pins and Node/npm engine constraints.
- Added root `AGENTS.md` with source precedence, authority, architecture and scope guardrails.
- Added an internal scaffold status page only; no customer-facing MVP behavior is claimed.
- Staged the exact FO-01 Controlled Reference Fixture v1.0.0 ZIP as an immutable source artifact for WP-1 intake.
- Verified the staged FO-01 ZIP SHA-256 equals the accepted release hash: `5e67be37077735517a7d3f25f7492bbd2d4fa1ef596c1b91bc03d757eaa0315a`.
- Initialized a local Git repository on branch `main`.
- Added the project-owner-generated `package-lock.json`; its root package metadata matches `package.json` exactly.
- Added the supplied browser smoke-test screenshot to `docs/evidence/screenshots/wp0-browser-smoke-2026-12-13.webp`.

## Environment and dependency verification

Observed on the project owner's development machine: Node.js `v22.16.0`; npm `10.9.2`; `fnm current` `v22.16.0`. The shell prompt identifies the host as `TM-P414`; the Linux distribution was not captured.

The project owner reported successful execution of:

- `npm install`: PASS.
- `npm ci`: PASS.
- `npm run typecheck`: PASS.
- `npm run lint`: PASS.
- `npm test`: PASS — 2 Vitest tests.
- `npm run build`: PASS.

Lockfile inspection during archive closeout:

- `lockfileVersion`: `3`.
- Package entries: `180`.
- Project name/version, dependencies, devDependencies, and engine constraints: exact match with `package.json`.
- SHA-256: `9baa5a0c0312999f39bc4f3151bf60bbc2538e07be795b8965f6762c63490306`.

The earlier execution-container DNS issue (`EAI_AGAIN` for `registry.npmjs.org`) was environment-specific. It did not prevent installation on the project owner's development machine.

## Local checks and browser smoke test

- `node --test tests/bootstrap/*.test.mjs`: PASS — independently re-run during archive closeout; 3 tests, 0 failures.
- `git diff --check`: PASS.
- Browser smoke test: PASS — the supplied screenshot shows the local application at `http://localhost:5173/` rendering the internal Phase 5 / WP-0 scaffold status page.
- The screenshot verifies startup and page rendering only. It does not verify configurator interactions, customer-facing MVP behavior, or product validation.
- The browser appears to be Brave; exact browser version was not captured. GPU/WebGL renderer details were not captured and are not inferred.

## Source/decision notes

1. The Phase 4 handover says IndexedDB is the leading candidate and localStorage is an alternative with final adapter selection open. 03C §18.2 records IndexedDB as the selected local adapter. This source tension does not affect WP-0; do not silently resolve it. Reconcile against the latest owner decision before WP-6.
2. Command Code CLI / GOAT remains the selected intended coding-agent platform, but subscription, local installation and Plan Mode smoke test were recorded as pending in 04H. This scaffold was created directly in the available execution workspace; no Command Code account state is assumed.
3. The exact standalone `reference-a@0.1.0` catalog artifact was not located in the active Phase 2/3/4 and FO-01 release-folder inventories. The 04H handover requires that exact artifact and explicitly says to report it missing rather than reconstruct it. The TP-01 archive contains no standalone catalog artifact and remains partial historical technical-proof evidence; no TP-01 application code or inline data was copied. WP-1 is therefore blocked until the exact approved catalog artifact is located or supplied.
4. Phase 5 implementation does not imply Phase 6 product validation, public deployment, or production readiness.

## WP-1 input gate

The exact `reference-a@0.1.0` catalog artifact remains an external prerequisite. Only the identity and item names/IDs are present in the handover summaries; these are not a substitute for the exact catalog data. Do not infer geometry, connector metadata, dimensions, compatibility or product attributes from prose or archived TP-01 code.

## Exit decision

WP-0 is complete: the repository scaffold, generated lockfile, clean install, typecheck, lint, automated tests, production build, and local browser startup/render smoke test have passed. Exact browser-version and GPU/WebGL evidence remains for the later browser/runtime verification work package. WP-1 must not start until the exact approved `reference-a@0.1.0` catalog artifact is located or supplied.
