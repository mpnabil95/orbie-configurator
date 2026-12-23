# WP-6 · Five-slot local persistence

23 December 2026 · `feat/wp6-persistence` · base `4d987ae`, tag `wp5-v1.0-accepted`

The initial checkout was clean on `main`. The build started after `git checkout -b feat/wp6-persistence 4d987ae` succeeded. Both branch tips still resolve to `4d987ae`. All WP-6 changes are in the working tree. Zero packages were installed or added. The protected-path diff is empty.

## Delivered

- Same-browser, same-origin IndexedDB using `orbie-designs` v1 and `designSlots` keyed by fixed slots 1–5. Allocation, revision comparison and mutation share a readwrite transaction. Success is reported on transaction completion. Delete leaves a gap, and allocation reuses the first gap.
- WP-3 validates the exact Saved-Design v3 7/3/5 record for fixture 2.3.0 and catalog 1.3.0. Name, preview, UTC save time and cross-tab revision are external metadata. Names allow up to 60 Unicode code points after trimming. Fresh PNG thumbnails fit within 480 px and 256 KiB encoded. Failed captures store null.
- Studio draft and history survive route changes. Save Changes checks the linked revision. Save as New allocates or asks for explicit replacement. Reopen and Reset to Starter share the three-option dirty guard. Confirmed deletion of a linked slot preserves the active draft. Saved Designs shows valid, incompatible and corrupt slots. Simulated IDR pricing is derived only for valid designs.
- Indonesian and English copy reflects manual, local-only saving. The locale preference remains the sole Web Storage key. Native dialogs handle Escape and restore focus. Studio history shortcuts pause while a dialog or mutation is active.

## File list

Modified:

- `src/app/designHistory.ts`
- `src/application/studioController.ts`, `src/application/studioController.test.ts`
- `src/ui/AppShell.tsx`, `src/ui/appShell.test.tsx`, `src/ui/migrationBoundaries.test.ts`
- `src/ui/components/beranda/FaqAccordionSection.tsx`, `src/ui/components/beranda/ManifestoStepsSection.tsx`
- `src/ui/components/saved/FolderCard.tsx`
- `src/ui/components/studio/PreviewPanel.tsx`, `src/ui/components/studio/StudioNotice.tsx`, `src/ui/components/studio/WorkspaceToolbar.tsx`
- `src/ui/i18n/en.ts`, `src/ui/i18n/id.ts`
- `src/ui/layout/Footer.tsx`, `src/ui/layout/SiteLayout.tsx`
- `src/ui/pages/DesainTersimpan.tsx`, `src/ui/pages/Studio.tsx`
- `src/ui/studio/useStudioController.ts`

New:

- `src/application/studioPersistenceController.ts`, `src/application/studioPersistenceController.test.ts`
- `src/persistence/designRepository.ts`, `src/persistence/indexedDbDesignRepository.ts`, `src/persistence/indexedDbDesignRepository.test.ts`
- `src/ui/components/saved/PersistenceDialogs.tsx`
- `src/ui/studio/captureThumbnail.ts`, `src/ui/studio/captureThumbnail.test.ts`
- `docs/evidence/WP-6_EXECUTION_LOG.md`

## Observed verification

| Command | Exit | Result |
|---|---:|---|
| `npm test -- src/scene/geometryAudit.test.ts` | 0 | 1/1 passed, with zero crossings. |
| `npm test` | 0 | 29/29 suites and 417/417 tests passed. The 402 baseline cases include updated WP-5 placeholder assertions. The Node harness adds 15 WP-6 cases. |
| `npm run test:bootstrap` | 0 | Both bootstrap files passed. |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | 8/8 checks passed. |
| `npm run lint` | 0 | ESLint passed with `--max-warnings=0`. |
| `npm run typecheck` | 0 | TypeScript passed. |
| `npm run build` | 0 | Vite built 129 modules. The existing SceneAdapter chunk-size advisory remains, at 1,027.94 kB minified. |
| `git diff --check` | 0 | No whitespace diagnostics. |
| `git diff --exit-code 4d987ae -- package.json package-lock.json public/assets/glb src/data src/domain src/scene tests/bootstrap tsconfig.json eslint.config.js vite.config.ts vitest.config.ts` | 0 | Empty protected-path diff. |
| `git branch --show-current && git status --short` | 0 | `feat/wp6-persistence` with the listed WP-6 edits. |

## PENDING OWNER LIVE BROWSER CHECK

- [ ] Save into slots 1–5, reload the browser, and reopen saved designs.
- [ ] Delete slot 2, verify slots 3–5 stay in place, and verify Save as New fills slot 2. With all five occupied, verify overwrite requires both a slot selection and confirmation.
- [ ] Exercise Cancel, Continue without saving and Save first on both Open and Reset to Starter. Check a failed Save first preserves the draft.
- [ ] Delete the linked slot and verify the Studio canvas and history survive with an unsaved link status.
- [ ] In two same-origin tabs, verify competing allocation and a stale revision conflict on save or replacement.
- [ ] Verify real 3D thumbnails and the labeled fallback when capturing is unavailable.
- [ ] Switch ID/EN. Verify dialog labels, Escape dismissal, focus return, and paused Studio keyboard Undo/Redo.
- [ ] Verify `localStorage` contains only `orbie.locale.v1` after switching locale.
