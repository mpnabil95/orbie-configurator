# CR-STUDIO-02 Execution Log

- Date: 2026-12-24
- Branch: `main`
- Starting HEAD: `fe2e6ad`
- Scope: Order Summary Modal, Copy Summary, Default-View PNG Download, and WhatsApp Order (`wa.me`)
- Commit/push: **NOT RUN** (per instruction)

## Changed files

### New
- `src/application/orderSummary.ts`
- `src/application/orderSummary.test.ts`
- `src/ui/components/order/OrderSummaryDialog.tsx`
- `docs/evidence/CR-STUDIO-02_EXECUTION_LOG.md`

### Modified
- `src/application/studioPersistenceController.ts`
- `src/application/studioPersistenceController.test.ts`
- `src/ui/AppShell.tsx` (passes validated catalog to `DesainTersimpan` for order formatting)
- `src/ui/appShell.test.tsx`
- `src/ui/components/studio/CompositionSummary.tsx`
- `src/ui/i18n/en.ts`
- `src/ui/i18n/id.ts`
- `src/ui/pages/DesainTersimpan.tsx`
- `src/ui/pages/Studio.tsx`

### Deferred / untouched
- No protected paths changed.
- No npm packages added or changed.
- `src/ui/components/studio/WorkspaceToolbar.tsx`, `FolderCard.tsx`, `PersistenceDialogs.tsx`, `PreviewPanel.tsx`, `captureThumbnail.ts`, and `src/styles.css` were not modified.

## Implementation notes

- `orderSummary.ts` is a pure application module importing only domain types/functions. It derives BOM prices, product labels, color labels, totals, and assembly-tree labels from `calculateSimulatedPricing` and the validated catalog.
- Phone normalization supports the default Owner recipient `6285786879706`, leading `0` → `62`, leading `8` → `628`, existing `62…`, and `VITE_WHATSAPP_ORDER_NUMBER` override with invalid-value fallback.
- Customer notes are trimmed, newline-normalized, and capped at **240 Unicode code points including `…`** (239 code points + ellipsis).
- WhatsApp URLs use `https://wa.me/<number>?text=<encodeURIComponent(text)>`. If the full URL exceeds 2000 characters, the builder switches to a BOM-only compact variant. If the compact URL still exceeds 2000, trailing BOM lines are dropped with an explicit remaining count; if an emoji-heavy note or pathological header/footer still exceeds 2000, the note/text is defensively shortened so `url.length <= 2000` is guaranteed.
- `SlotSummary.occupied` now carries an in-memory `design: SemanticDesignState` restored by WP-3. No Saved-Design v3, storage schema, or repository payload was changed.
- `OrderSummaryDialog` uses a native `<dialog>` with Escape/backdrop/close handling, focus return to the exact trigger (falling back to `#main`), `max-height` + vertical scroll, wrapped `<pre>` preview, ES/EN copy, and inline copy/download/feedback states.
- Studio invokes `scene.current?.capturePreview({ useDefaultView: true })` only on PNG download click and triggers a temporary anchor download. A null/invalid PNG result shows a localized inline error. Dialog open pauses Studio global keyboard shortcuts.
- Saved Designs renders the order action only for valid `occupied` slots. A null stored thumbnail disables PNG download with a localized hint. If the open slot is deleted or its revision token changes, the modal closes.
- Fulfillment mode and customer notes are ephemeral React state only; they are reset per open/design and never persisted.
- `orbie.locale.v1` remains the sole `localStorage` key.

## Verification evidence

| Command | Result | Exit code |
|---|---|---|
| `npm run typecheck` | `tsc --noEmit` passed with no errors | `0` |
| `npm run lint` | `eslint . --max-warnings=0` passed, 0 warnings | `0` |
| `npm test` | 30 test files passed; 454 tests passed (436 baseline + 18 new CR-STUDIO-02 tests) | `0` |
| `npm run test:bootstrap` | 8/8 subtests passed | `0` |
| `npm run build` | Typecheck + Vite production build passed; only existing chunk-size warning | `0` |
| `git diff --check` | No whitespace errors / no output | `0` |
| Protected-path diff against `fe2e6ad` | No diff for `package.json`, `package-lock.json`, `public/assets/glb`, `src/data`, `src/domain`, `src/scene`, `tests/bootstrap`, `tsconfig.json`, `eslint.config.js`, `vite.config.ts`, `vitest.config.ts` | `0` |

### `npm test` summary

```text
Test Files  30 passed (30)
     Tests  454 passed (454)
```

### `npm run test:bootstrap` summary

```text
tests 8
pass 8
fail 0
```

### `npm run build` summary

```text
✓ 131 modules transformed.
✓ built in 1.00s
```

## Pending Owner live browser check

- [ ] Open `/studio`, click **Order / Salin Ringkasan / Order / Copy Summary** from Composition Summary.
- [ ] Verify desktop and smaller viewport behavior: modal fits, scrolls vertically, preview wraps without horizontal overflow, backdrop closes, Escape closes, and focus returns to the exact trigger.
- [ ] While modal is open, verify Studio shortcuts (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Y`, `Delete`, `Backspace`) do nothing to the design.
- [ ] Verify **Unduh Foto Desain (PNG)** downloads `orbie-design-<slug>.png` from the default view without moving the live 3D camera and without changing `isDirty`, undo/redo history, or Saved-Design v3 state.
- [ ] Verify capture-failure feedback appears inline if the 3D capture is unavailable.
- [ ] Verify **Salin Ringkasan / Copy Summary** copies the full preview text and shows the localized success message; test clipboard fallback if permission is denied.
- [ ] Verify **Order via WhatsApp** opens `wa.me` with the default normalized number (`6285786879706`) and the expected encoded summary; verify the user is reminded to attach the downloaded PNG.
- [ ] Verify a long design triggers the compact fallback notice and that the URL still opens; verify copy still provides the full tree.
- [ ] Verify ID/EN fulfillment options, labels, note placeholder hint (LICHÉRA resin present), and note character count/cap.
- [ ] Close and reopen the modal; verify fulfillment mode and customer note reset and are never restored from storage.
- [ ] Open `/desain-tersimpan`; verify **Order WA / Salin / Order WA / Copy** appears only on valid occupied slots and never on empty, corrupt, or incompatible slots.
- [ ] Verify an occupied slot with a stored thumbnail downloads that PNG; a slot with `thumbnail === null` disables download with the localized hint.
- [ ] With an order modal open for a saved slot, delete that slot (or simulate refresh/deletion) and verify the modal closes cleanly.
- [ ] Confirm DevTools Application → Local Storage contains only `orbie.locale.v1`.
- [ ] Confirm no console errors and no unintended network requests beyond existing asset loading and the explicit WhatsApp navigation.
