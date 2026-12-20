/**
 * WP-3 exact-match restore guard.
 *
 * Evaluation order is fixed and observable:
 *   (a) parse + exact 7/3/5 structure,
 *   (b) independent exact match of the 5 identity/version values against the
 *       active validated projection (never inferred from the payload),
 *   (c) full WP-2 semantic validation (allowedColors, anchors, rules,
 *       occupancy, structural links, orphans/cycles),
 *   (d) emit one fresh, deeply frozen design.
 *
 * Any failure returns a non-committable result with `stateUnchanged: true` and
 * the caller's last valid state preserved by reference: no starter fallback,
 * no partial restore and no mutation.
 */
import type { CatalogProjection } from './controlledData';
import { validateSemanticDesign } from './semanticGraph';
import type { SemanticDesignState } from './semanticState';
import { parseSavedDesignV3 } from './savedDesignParser';
import { serializeSavedDesignV3 } from './savedDesignSerializer';
import {
  identityMismatchIssues,
  savedDesignFailure,
  semanticIssues,
  type SavedDesignFailure,
} from './savedDesignContract';

export type RestoreSavedDesignV3Result =
  | { readonly ok: true; readonly design: SemanticDesignState }
  | (SavedDesignFailure & {
      readonly stateUnchanged: true;
      readonly lastValidState: SemanticDesignState;
    });

export function restoreSavedDesignV3(
  lastValidState: SemanticDesignState,
  payload: unknown,
  catalog: CatalogProjection,
): RestoreSavedDesignV3Result {
  const parsed = parseSavedDesignV3(payload);
  if (!parsed.ok) {
    return { ...parsed, stateUnchanged: true, lastValidState };
  }

  const identityIssues = identityMismatchIssues(parsed.design, catalog.identities);
  if (identityIssues.length > 0) {
    return { ...savedDesignFailure(identityIssues), stateUnchanged: true, lastValidState };
  }

  const semantic = validateSemanticDesign(parsed.design, catalog);
  if (!semantic.ok) {
    return { ...savedDesignFailure(semanticIssues(semantic.errors)), stateUnchanged: true, lastValidState };
  }

  const emitted = serializeSavedDesignV3(parsed.design, catalog);
  if (!emitted.ok) {
    return { ...emitted, stateUnchanged: true, lastValidState };
  }

  return { ok: true, design: emitted.design };
}
