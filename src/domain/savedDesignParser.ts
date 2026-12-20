/**
 * WP-3 Saved-Design v3 parser: untrusted JSON text or plain value -> an exact
 * 7/3/5 structural clone. Legacy v1/v2 payloads are rejected before any
 * structural validation, with no migration and no silent relabelling.
 *
 * Reuse only: the WP-1 structure validator, the WP-2 envelope clone and the
 * WP-1 deep-freeze helper. No schema rule is re-implemented here.
 */
import type { Diagnostic } from './controlledData';
import { deepFreeze } from './catalogProjection';
import { cloneDesignState, type SemanticDesignState } from './semanticState';
import { validateSavedDesignV3Structure } from './validateControlledData';
import {
  isPlainRecord,
  mapStructureDiagnostic,
  savedDesignFailure,
  type SavedDesignIssue,
  type SavedDesignV3Result,
} from './savedDesignContract';

/**
 * Legacy detection runs first so a v1/v2 payload can never be reported as a
 * plain structural problem or quietly upgraded.
 */
export function detectLegacySavedDesign(payload: Record<string, unknown>): SavedDesignIssue | undefined {
  if (payload.schemaVersion === 1) {
    return {
      code: 'WP3-LEGACY-SCHEMA',
      path: '$.schemaVersion',
      message: 'Legacy Saved-Design v1 payload rejected: migration and relabelling are not supported',
    };
  }
  if (payload.designSchemaVersion === 1) {
    return {
      code: 'WP3-LEGACY-SCHEMA',
      path: '$.designSchemaVersion',
      message: 'Legacy Saved-Design v1 payload rejected: migration and relabelling are not supported',
    };
  }
  if (payload.designSchemaVersion === 2) {
    return {
      code: 'WP3-LEGACY-SCHEMA',
      path: '$.designSchemaVersion',
      message: 'Legacy Saved-Design v2 payload rejected: migration and relabelling are not supported',
    };
  }
  return undefined;
}

/**
 * Parse and structurally validate an untrusted payload. Accepts JSON text or an
 * already-parsed value. The returned design is always a fresh, deeply frozen
 * graph; the caller's value is never mutated and never frozen in place.
 */
export function parseSavedDesignV3(payload: unknown): SavedDesignV3Result {
  let candidate: unknown = payload;

  if (typeof payload === 'string') {
    if (payload.trim().length === 0) {
      return savedDesignFailure([
        { code: 'WP3-JSON-INVALID', path: '$', message: 'Saved-Design payload text is empty' },
      ]);
    }
    try {
      candidate = JSON.parse(payload) as unknown;
    } catch {
      return savedDesignFailure([
        { code: 'WP3-JSON-INVALID', path: '$', message: 'Saved-Design payload text is not valid JSON' },
      ]);
    }
  }

  if (!isPlainRecord(candidate)) {
    return savedDesignFailure([
      { code: 'WP3-SCHEMA-INVALID', path: '$', message: 'Expected a plain object Saved-Design payload at $' },
    ]);
  }

  const legacy = detectLegacySavedDesign(candidate);
  if (legacy) {
    return savedDesignFailure([legacy]);
  }

  const structureErrors: Diagnostic[] = [];
  validateSavedDesignV3Structure(candidate, '$', structureErrors);
  if (structureErrors.length > 0) {
    return savedDesignFailure(structureErrors.map((error) => mapStructureDiagnostic(error, candidate)));
  }

  const design = deepFreeze(cloneDesignState(candidate as unknown as SemanticDesignState));
  return { ok: true, design };
}
