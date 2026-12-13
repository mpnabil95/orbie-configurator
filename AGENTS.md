# AI Development Instructions — 3D DIY Charm Configurator

## Authority

The Project Owner controls scope and strategic decisions. Implement only the approved first-MVP scope. Escalate changes to product scope, architecture, FO-01, catalog identity, saved-design v2, D08 semantics, privacy/security or product claims.

## Source precedence

Latest explicit Project Owner decisions and Decision & Change Log → 08D approved MVP baseline v0.2 → FO-01 v1.0.0, reference-a@0.1.0 and saved-design v2 → 03C accepted architecture v0.2 → 03A final decision register → 06L W09-AP-01–12 → 04A–04G handover. TP-01 is partial historical evidence only. Archived Build 0.1.0/0.1.1 is not the production baseline.

## Non-negotiable boundaries

- Semantic state is the single source of truth.
- Domain code is pure and independent of React, Three.js, browser APIs, storage and network.
- Build candidate state, validate all invariants, then commit atomically.
- Rejected/held Add, Remove or restore preserves the last valid semantic state.
- Preserve the exact seven-field saved-design v2 envelope and exact-match identity/version guard.
- Fixture/catalog mismatch or invalid data fails closed; never substitute defaults silently.
- The first MVP is desktop-browser oriented and backend-free.
- No accounts, cloud sync, cross-device access, commerce, pricing, inventory, payments, orders, shipping, admin, physics or arbitrary freeform editing.
- Never claim physical fit, dimensions, strength, load capacity, manufacturing accuracy or DIY feasibility from digital reference data.

## Working method

For each work package, read its source contracts, state the affected requirements, make the smallest coherent change, run relevant tests/build, inspect the diff, and record exact commands/results/evidence. Do not claim a test passed unless it was executed and observed. Do not create a lockfile by hand; generate it with npm and commit it with package.json.
