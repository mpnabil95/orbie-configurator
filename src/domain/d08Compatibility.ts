import { permitsChild, requiresBridge } from './semanticGraph';
/**
 * MVP-D08 compatibility outcomes (WP-2).
 * The 4 fixture outcomes stay strictly separate from the demonstrator scope response.
 */
import type { CatalogProjection, Product } from './controlledData';

export const FIXTURE_COMPATIBILITY_OUTCOMES = {
  SUPPORTED: 'SUPPORTED_BY_THIS_REFERENCE_FIXTURE',
  NOT_REPRESENTED: 'NOT_REPRESENTED_BY_THIS_FIXTURE',
  INSUFFICIENT: 'INSUFFICIENT_INFORMATION',
  KNOWN_MISMATCH: 'KNOWN_MISMATCH_UNDER_FIXTURE_RULES',
} as const;

export type FixtureCompatibilityOutcome =
  (typeof FIXTURE_COMPATIBILITY_OUTCOMES)[keyof typeof FIXTURE_COMPATIBILITY_OUTCOMES];

export const FIXTURE_COMPATIBILITY_LABELS: Readonly<Record<FixtureCompatibilityOutcome, string>> = {
  SUPPORTED_BY_THIS_REFERENCE_FIXTURE: 'SUPPORTED BY THIS REFERENCE FIXTURE',
  NOT_REPRESENTED_BY_THIS_FIXTURE: 'NOT REPRESENTED BY THIS FIXTURE',
  INSUFFICIENT_INFORMATION: 'INSUFFICIENT INFORMATION',
  KNOWN_MISMATCH_UNDER_FIXTURE_RULES: 'KNOWN MISMATCH UNDER FIXTURE RULES',
};

export const DEMONSTRATOR_SCOPE_OUTCOME = 'NOT_SUPPORTED_BY_THIS_DEMONSTRATOR' as const;
export type DemonstratorScopeOutcome = typeof DEMONSTRATOR_SCOPE_OUTCOME;
export const DEMONSTRATOR_SCOPE_LABEL = 'NOT SUPPORTED BY THIS DEMONSTRATOR' as const;

export type DemonstratorCapability =
  | 'physical-fit-or-load-claim'
  | 'freeform-editing'
  | 'cloud-sync'
  | 'commerce';

export interface FixtureCompatibilityQuery {
  readonly parentProductId?: string;
  readonly parentAnchorId?: string;
  readonly childProductId?: string;
  readonly childAnchorId?: string;
}

export interface FixtureCompatibilityEvaluation {
  readonly category: 'fixture-compatibility';
  readonly outcome: FixtureCompatibilityOutcome;
  readonly label: string;
  readonly ruleId?: string;
  readonly message: string;
}

export interface DemonstratorScopeEvaluation {
  readonly category: 'demonstrator-scope';
  readonly outcome: DemonstratorScopeOutcome;
  readonly label: typeof DEMONSTRATOR_SCOPE_LABEL;
  readonly message: string;
}

function findProduct(catalog: CatalogProjection, productId: string): Product | undefined {
  return catalog.products.find((product) => product.id === productId);
}

function isMissing(value: string | undefined): boolean {
  return typeof value !== 'string' || value.trim().length === 0;
}

export function evaluateFixtureCompatibility(
  catalog: CatalogProjection,
  query: FixtureCompatibilityQuery,
): FixtureCompatibilityEvaluation {
  if (
    isMissing(query.parentProductId) ||
    isMissing(query.parentAnchorId) ||
    isMissing(query.childProductId) ||
    isMissing(query.childAnchorId)
  ) {
    const outcome = FIXTURE_COMPATIBILITY_OUTCOMES.INSUFFICIENT;
    return {
      category: 'fixture-compatibility',
      outcome,
      label: FIXTURE_COMPATIBILITY_LABELS[outcome],
      message: 'Required parent/child product and anchor information is missing.',
    };
  }

  const parentProductId = query.parentProductId as string;
  const parentAnchorId = query.parentAnchorId as string;
  const childProductId = query.childProductId as string;
  const childAnchorId = query.childAnchorId as string;

  const parentProduct = findProduct(catalog, parentProductId);
  const childProduct = findProduct(catalog, childProductId);
  if (!parentProduct || !childProduct) {
    const outcome = FIXTURE_COMPATIBILITY_OUTCOMES.NOT_REPRESENTED;
    return {
      category: 'fixture-compatibility',
      outcome,
      label: FIXTURE_COMPATIBILITY_LABELS[outcome],
      message: 'The requested product is not represented in this reference fixture.',
    };
  }

  const parentAnchor = parentProduct.anchors.find((anchor) => anchor.id === parentAnchorId);
  const childAnchor = childProduct.anchors.find((anchor) => anchor.id === childAnchorId);
  if (!parentAnchor || !childAnchor) {
    const outcome = FIXTURE_COMPATIBILITY_OUTCOMES.NOT_REPRESENTED;
    return {
      category: 'fixture-compatibility',
      outcome,
      label: FIXTURE_COMPATIBILITY_LABELS[outcome],
      message: 'The requested anchor is not represented in this reference fixture.',
    };
  }

  const matchingRule = catalog.rules.find(
    (rule) =>
      rule.parentConnectorType === parentAnchor.connectorType &&
      rule.childConnectorType === childAnchor.connectorType,
  );
  if (matchingRule && matchingRule.allowed === true && permitsChild(parentProduct,childProduct.id) &&
      !requiresBridge(parentProduct,parentAnchor,childProduct)) {
    const outcome = FIXTURE_COMPATIBILITY_OUTCOMES.SUPPORTED;
    return {
      category: 'fixture-compatibility',
      outcome,
      label: FIXTURE_COMPATIBILITY_LABELS[outcome],
      ruleId: matchingRule.id,
      message: `Reference fixture rule ${matchingRule.id} represents this connector pair as allowed.`,
    };
  }

  const outcome = FIXTURE_COMPATIBILITY_OUTCOMES.KNOWN_MISMATCH;
  return {
    category: 'fixture-compatibility',
    outcome,
    label: FIXTURE_COMPATIBILITY_LABELS[outcome],
    message: 'The reference fixture excludes this product or connector pair.',
  };
}

export function evaluateDemonstratorScope(capability: DemonstratorCapability): DemonstratorScopeEvaluation {
  return {
    category: 'demonstrator-scope',
    outcome: DEMONSTRATOR_SCOPE_OUTCOME,
    label: DEMONSTRATOR_SCOPE_LABEL,
    message: `Capability "${capability}" is not supported by this local reference demonstrator.`,
  };
}
