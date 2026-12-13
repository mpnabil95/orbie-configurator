# Approved MVP baseline — reference index

This file is a navigation aid, not a replacement for the controlling source documents.

## Product boundary

The first MVP is a desktop-browser Bag Charm configurator demonstrator. It starts from one controlled structural starter, exposes exactly three approved decorative reference items, supports fixture-bounded Add and safe leaf-only Remove, projects the committed semantic design into a 3D preview, displays a composition summary, and supports same-browser / same-version local save and reopen.

## Controlled identities

- `starterId`: `bag-charm-complete-structural-starter`
- `fixtureVersion`: `1.0.0`
- `designSchemaVersion`: `2`
- `catalogId`: `reference-a`
- `catalogVersion`: `0.1.0`
- Initial semantic state: 3 structural instances, 2 structural attachments, 0 decorative instances.
- Selectable decorative products only: `ref-a-heart-charm` (Rose Heart / HEART), `ref-a-star-charm` (Golden Star / STAR), `ref-a-round-bead` (Pearl Bead / BEAD).
- Digital placement anchors: `link-01` through `link-06`, one active decorative attachment per anchor, first free anchor in stable order. This is not physical capacity.

## Saved-design v2

Exactly seven top-level fields: `designSchemaVersion`, `starterId`, `fixtureVersion`, `catalogId`, `catalogVersion`, `instances`, `attachments`.

- Each instance record: exactly `id`, `productId`.
- Each attachment record: exactly `parentInstance`, `parentAnchor`, `childInstance`, `childAnchor`, `rotationOffset`.
- Restore exact-matches all five identity/version values.
- Reject missing, extra, malformed, mismatched, corrupt and legacy v1 payloads; no silent migration or relabelling; preserve the last valid semantic state.

## Catalog source-artifact gate

The approved identity `reference-a@0.1.0` and the three selectable product IDs/names are documented above, but the exact standalone catalog artifact has not yet been located in the active Phase 2/3/4 and FO-01 release folders. The Phase 4 handover (04H) requires the exact artifact and says to report it missing rather than reconstruct it. The TP-01 archive is partial historical technical-proof evidence, not the production source; do not extract/reuse its application code to fabricate a catalog. WP-1 remains blocked until the exact approved catalog artifact is located or supplied.

## Exclusions

No backend, API, server database, accounts, cloud sync, cross-device continuity, checkout, pricing, inventory, payment, orders, shipping, admin, physics, arbitrary dragging, freeform editing, or physical compatibility/feasibility claims.

## Controlling source documents

- [08D — Approved MVP Requirements Baseline v0.2](https://docs.google.com/document/d/1wUxpaXGH4ekfPeOthlGmdBg-_kY5L3kEVISWFGlyk70/edit)
- [06O — MVP Owner Decision Pack D01/D03/D08](https://docs.google.com/document/d/1_vw9zxYkyaCTjXiFIHYGXlWmiw-a75mjXKVtvivC2mg/edit)
- [FO-01 — Controlled Reference Fixture v1.0.0](https://drive.google.com/file/d/1IX16OUkecy_OIL0XzsYv5WgqjBOVFbaF/view)
- [03C — Accepted Architecture & Implementation Handover v0.2](https://docs.google.com/document/d/1hN0QkQeqCrHzq1w_3Mv5qCYsS0Peu7gpHY6U2JOpjVA/edit)
- [04A — Agent Project Context v0.2](https://docs.google.com/document/d/1-VMW770ruvgz0XxM2NwfaYEiKSoLsRFUytRxbajEpSk/edit)
- [04F — MVP Verification Pack v0.1](https://docs.google.com/document/d/11eJKXTJ6l1M54618Av3Ta-RzeFb_oGt2hvgyMDYMKL4/edit)
