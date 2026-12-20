/**
 * WP-3 boundary contracts for the Saved-Design v3 serializer, parser and
 * exact-match restore guard: reason codes, issue records and result shapes.
 * Pure TypeScript only: relative domain imports, no I/O, storage or renderer
 * coupling, and no ambient randomness or clock reads.
 */
import type { ControlledIdentities, Diagnostic, SavedDesignV3 } from './controlledData';
import type { SemanticDiagnostic, SemanticReasonCode } from './semanticState';

/** Boundary-owned reason codes. Semantic failures keep their WP-2 codes. */
export type SavedDesignBoundaryReasonCode =
  | 'WP3-JSON-INVALID'
  | 'WP3-LEGACY-SCHEMA'
  | 'WP3-SCHEMA-INVALID'
  | 'WP3-IDENTITY-MISMATCH';

export type SavedDesignReasonCode = SavedDesignBoundaryReasonCode | SemanticReasonCode;

export interface SavedDesignIssue {
  readonly code: SavedDesignReasonCode;
  readonly path: string;
  readonly message: string;
}

export interface SavedDesignFailure {
  readonly ok: false;
  readonly reasonCode: SavedDesignReasonCode;
  readonly message: string;
  readonly issues: readonly SavedDesignIssue[];
}

export type SavedDesignV3Result =
  | { readonly ok: true; readonly design: SavedDesignV3 }
  | SavedDesignFailure;

/**
 * Deterministic primary-code precedence. Transport/legacy problems outrank an
 * identity mismatch, which in turn outranks a residual structural problem, so
 * a mixed payload always reports one stable reason code. Codes outside this
 * list (WP-2 semantic) fall back to the first reported issue.
 */
const BOUNDARY_PRECEDENCE: readonly SavedDesignBoundaryReasonCode[] = [
  'WP3-JSON-INVALID',
  'WP3-LEGACY-SCHEMA',
  'WP3-IDENTITY-MISMATCH',
  'WP3-SCHEMA-INVALID',
];

export function savedDesignFailure(issues: readonly SavedDesignIssue[]): SavedDesignFailure {
  const primaryCode =
    BOUNDARY_PRECEDENCE.find((code) => issues.some((issue) => issue.code === code)) ??
    issues[0]?.code ??
    'WP3-SCHEMA-INVALID';
  const primary = issues.find((issue) => issue.code === primaryCode);
  return {
    ok: false,
    reasonCode: primaryCode,
    message: primary?.message ?? 'Saved-Design payload rejected',
    issues,
  };
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Map a WP-1 structure diagnostic onto a WP-3 issue. Identity-value mismatches
 * stay distinguishable from structural problems and are never swallowed: a
 * well-typed but wrong identity value maps to WP3-IDENTITY-MISMATCH, while a
 * wrong-typed or absent identity value stays WP3-SCHEMA-INVALID.
 */
const IDENTITY_TEXT_FIELDS: ReadonlySet<string> = new Set([
  'starterId',
  'fixtureVersion',
  'catalogId',
  'catalogVersion',
]);

function identityValueIsWellTyped(field: string, value: unknown): boolean {
  if (field === 'designSchemaVersion') {
    return typeof value === 'number' && Number.isFinite(value);
  }
  if (IDENTITY_TEXT_FIELDS.has(field)) {
    return typeof value === 'string' && value.length > 0;
  }
  return false;
}

export function mapStructureDiagnostic(diagnostic: Diagnostic, payload: unknown): SavedDesignIssue {
  if (diagnostic.code !== 'WP1-IDENTITY-MISMATCH') {
    return { code: 'WP3-SCHEMA-INVALID', path: diagnostic.path ?? '$', message: diagnostic.message };
  }
  const field = diagnostic.path?.split('.').pop() ?? '';
  const record = isPlainRecord(payload) ? payload : {};
  const code: SavedDesignReasonCode = identityValueIsWellTyped(field, record[field])
    ? 'WP3-IDENTITY-MISMATCH'
    : 'WP3-SCHEMA-INVALID';
  return { code, path: diagnostic.path ?? '$', message: diagnostic.message };
}

/** WP-2 diagnostics pass through unchanged; only the path default is normalised. */
export function semanticIssues(errors: readonly SemanticDiagnostic[]): SavedDesignIssue[] {
  return errors.map((error) => ({
    code: error.code,
    path: error.path ?? '$',
    message: error.message,
  }));
}

const IDENTITY_FIELDS = ['designSchemaVersion', 'starterId', 'fixtureVersion', 'catalogId', 'catalogVersion'] as const;

/**
 * Independent exact-match check of the 5 identity/version values against the
 * active validated projection. The expected side is always supplied by the
 * caller (never inferred from the payload under test).
 */
export function identityMismatchIssues(payload: unknown, expected: ControlledIdentities): SavedDesignIssue[] {
  const record = isPlainRecord(payload) ? payload : {};
  const issues: SavedDesignIssue[] = [];
  for (const field of IDENTITY_FIELDS) {
    const actual = record[field];
    const wanted = expected[field];
    if (actual !== wanted) {
      issues.push({
        code: 'WP3-IDENTITY-MISMATCH',
        path: `$.${field}`,
        message: `Expected ${field}=${JSON.stringify(wanted)}, got ${JSON.stringify(actual ?? null)}`,
      });
    }
  }
  return issues;
}
