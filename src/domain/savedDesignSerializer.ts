/**
 * WP-3 Saved-Design v3 serializer.
 *
 * The serializer never repairs, normalises or relabels anything: the semantic
 * state must already pass the exact 7/3/5 structure, all 5 identity/version
 * values must already equal the active validated projection, and the full WP-2
 * semantic rules must pass before one fresh, deeply frozen envelope is emitted.
 *
 * `serializeSavedDesignV3Json` performs plain JSON text emission for callers
 * that need text. It makes NO canonical byte-order, canonical-JSON or hash
 * format claim: no sorting, hashing, digest or byte-stability promise exists.
 */
import type { CatalogProjection, Diagnostic, SavedDesignV3 } from './controlledData';
import { deepFreeze } from './catalogProjection';
import { validateSemanticDesign } from './semanticGraph';
import { cloneDesignState, type SemanticDesignState } from './semanticState';
import { validateSavedDesignV3Structure } from './validateControlledData';
import {
  identityMismatchIssues,
  mapStructureDiagnostic,
  savedDesignFailure,
  semanticIssues,
  type SavedDesignFailure,
  type SavedDesignV3Result,
} from './savedDesignContract';

export type SerializedSavedDesignJsonResult =
  | { readonly ok: true; readonly json: string }
  | SavedDesignFailure;

/**
 * Single envelope builder: contract key order, nested allowlists owned by the
 * WP-2 clone, identities sourced from the validated projection (which can only
 * equal the state values because the mismatch check already passed), and array
 * order preserved verbatim from the validated state.
 */
function buildSavedDesignEnvelope(state: SemanticDesignState, catalog: CatalogProjection): SavedDesignV3 {
  const clone = cloneDesignState(state);
  return {
    designSchemaVersion: catalog.identities.designSchemaVersion,
    starterId: catalog.identities.starterId,
    fixtureVersion: catalog.identities.fixtureVersion,
    catalogId: catalog.identities.catalogId,
    catalogVersion: catalog.identities.catalogVersion,
    instances: clone.instances,
    attachments: clone.attachments,
  };
}

export function serializeSavedDesignV3(
  state: SemanticDesignState,
  catalog: CatalogProjection,
): SavedDesignV3Result {
  const structureErrors: Diagnostic[] = [];
  validateSavedDesignV3Structure(state, '$', structureErrors);
  if (structureErrors.length > 0) {
    return savedDesignFailure(structureErrors.map((error) => mapStructureDiagnostic(error, state)));
  }

  const identityIssues = identityMismatchIssues(state, catalog.identities);
  if (identityIssues.length > 0) {
    return savedDesignFailure(identityIssues);
  }

  const semantic = validateSemanticDesign(state, catalog);
  if (!semantic.ok) {
    return savedDesignFailure(semanticIssues(semantic.errors));
  }

  return { ok: true, design: deepFreeze(buildSavedDesignEnvelope(state, catalog)) };
}

/**
 * Plain JSON text convenience wrapper. Deliberately not a canonical
 * serialisation format: no key sorting, no digest and no byte stability claim.
 */
export function serializeSavedDesignV3Json(
  state: SemanticDesignState,
  catalog: CatalogProjection,
): SerializedSavedDesignJsonResult {
  const serialized = serializeSavedDesignV3(state, catalog);
  if (!serialized.ok) {
    return serialized;
  }
  return { ok: true, json: JSON.stringify(serialized.design) };
}
