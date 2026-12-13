# Architecture boundaries — implementation guardrails

The semantic design state is authoritative. The renderer, UI and persistence are adapters around stable application/domain contracts.

- `src/ui`: workspace, catalog, inspector, summary, notice and user interaction. Dispatches intents; contains no assembly rules.
- `src/application`: orchestration for initialize, Add, Remove, selection, save, restore and reset.
- `src/domain`: pure semantic types, graph validation, occupancy, D08 outcomes, atomic commands and v2 validation. No React, Three.js, browser, storage or network imports.
- `src/data`: versioned FO-01 fixture and reference-a catalog; validate identities and references; fail closed.
- `src/scene`: fixture-driven transform resolver, React Three Fiber scene projection and stable instance-ID picking.
- `src/persistence`: `DesignRepository` port and replaceable local adapter. The final adapter decision must follow the controlling source/owner decision before WP-6.
- `src/app`: bootstrap and composition root.

Dependency direction: UI → application → domain contracts. Data, scene and persistence adapters depend inward on stable contracts. Domain depends on no outer layer. Avoid circular dependencies.

Commands must construct a candidate state, validate all invariants, and commit atomically. A rejected/held action preserves the last valid semantic state. Camera, orbit, zoom, hover and selection are view-only and excluded from saved-design v2.

Do not copy or resume archived Build 0.1.0/0.1.1 or expand TP-01. Do not add backend/accounts/cloud/commerce to the MVP. Do not infer physical dimensions, fit, strength, capacity or assembly feasibility.

Controlling implementation source: [04C — Architecture & Coding Guardrails v0.2](https://docs.google.com/document/d/1YSLVQUtevZD6iEJHXK0G9YkcJV6S3a-kwmIz4oRRfxo/edit) and [03C — Accepted Architecture v0.2](https://docs.google.com/document/d/1hN0QkQeqCrHzq1w_3Mv5qCYsS0Peu7gpHY6U2JOpjVA/edit).
