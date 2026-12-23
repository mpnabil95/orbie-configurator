# WP-5 Customer Workspace Integration

23 December 2026 · branch `feat/wp5-workspace` · build ready for Owner browser review

The clean `main` checkout and the annotated `option-b` tag both resolved to `42dbe01`. The selective UI source was `origin/feat/ui-workspace-sync` at `f1256ec`. The implementation stays in the working tree on the approved branch. `main` and both branch pointers still resolve to `42dbe01`.

## Scope delivered

- READY-only routing for Beranda, Katalog, Studio, and the Saved Designs placeholder. The lazy engineering preview remains available at `/?wp4-preview=1`.
- Beranda and Katalog use the validated catalog `1.3.0` and the existing asset provider for articulated model previews and K resin variants. The simulated starter receipt has four items, two included jump rings, and a total of Rp 3.030.
- Studio uses the existing 3D scene and domain commands for branching placement, Option A bridges, leaf removal, swaps, recolor, and 50-step history. Picking and viewport controls use separate session state. Save displays the pending notice. Open navigates to the pending page while preserving the Studio draft in memory during route navigation.
- The 17 GLBs, controlled data, domain, scene, bootstrap integrity test, TypeScript config, ESLint config, and Vitest config passed the protected-path diff.

## Artwork and dependencies

Used Lanczos resizing and WebP quality 82, alpha quality 100, and method 6. Decoded alpha ranges were 0–255. Built images matched source WebP bytes.

| Asset | Original bytes | WebP dimensions | WebP bytes |
|---|---:|---:|---:|
| `icon-card.webp` | 5,114,776 | 324 × 324 | 23,996 |
| `cta-charm-left.webp` | 4,406,508 | 570 × 760 | 43,088 |
| `cta-charm-right.webp` | 4,509,879 | 570 × 760 | 53,362 |

The three PNG originals, `katalog-ui.jpeg`, `TASK.md`, and the retired connector SVG were excluded. Both `public` and `dist` contain the exact 18 SVG IDs and 17 manifest GLB paths. Built GLB bytes matched their source files. Inter and Space Grotesk remain self-hosted with both OFL notices.

All 14 existing direct pins and the existing lockfile package versions were preserved. The only direct additions are `react-router-dom@7.18.8`, `tailwindcss@4.3.5`, and `@tailwindcss/vite@4.3.5`. The online `npm install --no-audit --no-fund` exited 1 with registry DNS error `EAI_AGAIN`. An offline attempt without the source lockfile exited 1 with `ENOTCACHED`. After verifying the preexisting package versions in the source branch’s npm-generated lockfile, that file seeded `npm install --offline --no-audit --no-fund`, which completed with `up to date`, exit 0.

## Final verification

| Command | Exit | Observed result |
|---|---:|---|
| `npm test -- src/scene/geometryAudit.test.ts` | 0 | 1/1 passed. The audit asserts zero triangle crossings, orientation failures, aperture misses, and branch crossings. |
| `npm test` | 0 | 26/26 suites and 402/402 tests passed, including all 351 baseline tests and 51 WP-5 tests. |
| `npm run test:bootstrap` | 0 | Both bootstrap test files passed. |
| `node --test --experimental-test-isolation=none tests/bootstrap/*.test.mjs` | 0 | 8/8 assertions passed. |
| `npm run lint` | 0 | ESLint completed with `--max-warnings=0`. |
| `npm run typecheck` | 0 | `tsc --noEmit` passed. |
| `npm run build` | 0 | Vite built 120 modules with distinct AppShell and Wp4Preview chunks. Its chunk-size advisory remains for the 1,027.88 kB SceneAdapter chunk. |
| `git diff --check` | 0 | No whitespace diagnostics. A separate scan found zero trailing-whitespace issues in new source files. |
| `git diff --exit-code 42dbe01 -- public/assets/glb src/data src/domain src/scene tests/bootstrap/wp1-integrity.test.mjs tsconfig.json eslint.config.js vitest.config.ts` | 0 | No protected-path changes. |
| Asset and pin audit via `python3 -B` | 0 | Three transparent WebPs under 200,000 bytes, 18 matching SVGs, 17 byte-identical packaged GLBs, and zero version drift for existing dependencies. |
| `git branch --show-current && git status --short` | 0 | `feat/wp5-workspace` with unstaged WP-5 changes and new files. |

## PENDING OWNER LIVE BROWSER CHECK

- [ ] Open `/` in desktop WebGL 2. Verify the hero’s assembled and exploded views, anatomy product and finish controls, and the Rp 3.030 starter receipt. Switch ID ↔ EN.
- [ ] Open `/katalog` and `/katalog#connector`. Confirm all 18 cards, four connector results, and the Option A guidance. Open an articulated chain and LICHÉRA K, switch Mystic Veil ↔ Violet Allure, press Escape, and confirm focus returns to the card.
- [ ] Open `/studio`. Confirm the three panels, four tabs, bidirectional mesh and snap-dot selection, chain swap and branch placement, and root and dependent removal guards.
- [ ] Check blocked direct charm placement on Split Ring, the chain sides, and Figure-8. Confirm direct placement on the starter bottom ring, Auto 10 mm at an upper metal slot, explicit 6 mm at a terminal slot, and reset to Auto when switching from Violet Allure to Mystic Veil at Plastic Oval `link-03-left`.
- [ ] Verify one-step bridge Undo/Redo, keyboard guards, and selection reconciliation. Confirm Dark Studio starts selected. Switch Neutral and Light, try Orbit and Pan / Drag View, reset the view, and capture a PNG.
- [ ] Confirm Save shows the pending notice. Open `/desain-tersimpan` and verify all five slots are disabled. Return to Studio and confirm the in-memory draft is available. Inspect browser storage for the locale key only.
- [ ] Open `/?wp4-preview=1` and verify the READY-only engineering preview. Check the browser Network panel for zero GLB and thumbnail 404s while navigating the routes.
