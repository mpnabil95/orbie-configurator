/**
 * Pure fixture-driven semantic graph and reference validator (WP-2).
 * Structural v3 schema and identity checks reuse the WP-1 validator.
 */
import type { CatalogProjection, Diagnostic, Product, SavedDesignV3 } from './controlledData';
import { IDENTITY_ROTATION_OFFSET, type SemanticDesignState, type SemanticDiagnostic, type SemanticReasonCode } from './semanticState';
import { validateSavedDesignV3Structure } from './validateControlledData';

export type SemanticValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly errors: readonly SemanticDiagnostic[] };

function mapSchemaCode(code: string): SemanticReasonCode {
  return code === 'WP1-IDENTITY-MISMATCH' ? 'WP2-IDENTITY-MISMATCH' : 'WP2-SCHEMA-INVALID';
}

function findProduct(catalog: CatalogProjection, productId: string): Product | undefined {
  return catalog.products.find((product) => product.id === productId);
}

function sameNumbers(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

const EXPECTED_STRUCTURAL_LINKS: ReadonlyArray<readonly [string, string, string, string]> = [
  ['instance-base', 'lower-eye', 'instance-connector', 'inner'],
  ['instance-connector', 'outer', 'instance-chain', 'top-end'],
];

export function validateSemanticDesign(state: unknown, catalog: CatalogProjection): SemanticValidationResult {
  const schemaErrors: Diagnostic[] = [];
  validateSavedDesignV3Structure(state, 'state', schemaErrors);
  if (schemaErrors.length > 0) {
    return {
      ok: false,
      errors: schemaErrors.map((error) => ({
        code: mapSchemaCode(error.code),
        path: error.path,
        message: error.message,
      })),
    };
  }

  const design = state as SemanticDesignState;
  const errors: SemanticDiagnostic[] = [];
  const add = (code: SemanticReasonCode, path: string, message: string): void => {
    errors.push({ code, path, message });
  };

  const instancesById = new Map<string, SavedDesignV3['instances'][number]>();
  const seenInstanceIds = new Set<string>();
  const instancesWithProducts = new Map<string, { instance: SavedDesignV3['instances'][number]; product: Product }>();

  for (const instance of design.instances) {
    if (seenInstanceIds.has(instance.id)) {
      add('WP2-DUPLICATE-INSTANCE-ID', 'instances', `Duplicate instance id "${instance.id}"`);
    }
    seenInstanceIds.add(instance.id);
    instancesById.set(instance.id, instance);

    const product = findProduct(catalog, instance.productId);
    if (!product) {
      add('WP2-PRODUCT-NOT-FOUND', 'instances', `Unknown productId "${instance.productId}" for ${instance.id}`);
      continue;
    }
    instancesWithProducts.set(instance.id, { instance, product });
    if (!product.allowedColors.some((color) => color.colorId === instance.colorId)) {
      add('WP2-COLOR-NOT-ALLOWED', 'instances', `colorId "${instance.colorId}" is not allowed for ${product.id}`);
    }
  }

  const structuralDefinitions: ReadonlyArray<readonly [string, string]> = [
    ['instance-base', 'base'],
    ['instance-connector', 'connector'],
    ['instance-chain', 'chain'],
  ];
  const structuralIds = new Set(structuralDefinitions.map(([id]) => id));

  for (const [instanceId, role] of structuralDefinitions) {
    const entry = instancesWithProducts.get(instanceId);
    if (!entry) {
      add('WP2-STRUCTURAL-INTEGRITY', 'instances', `Missing structural instance ${instanceId}`);
      continue;
    }
    if (entry.product.role !== role) {
      add(
        'WP2-STRUCTURAL-INTEGRITY',
        'instances',
        `${instanceId} must reference a ${role} product, got ${entry.product.id} (${entry.product.role})`,
      );
    }
  }

  const decorativeProductIds = new Set(catalog.decorativePlacementPolicy.decorativeProductIds);
  for (const [instanceId, entry] of instancesWithProducts) {
    if (structuralIds.has(instanceId)) continue;
    if (entry.product.role !== 'charm' || !decorativeProductIds.has(entry.product.id)) {
      add(
        'WP2-STRUCTURAL-INTEGRITY',
        'instances',
        `Non-structural instance ${instanceId} must be a fixture decorative charm, got ${entry.product.id}`,
      );
    }
  }

  const policy = catalog.decorativePlacementPolicy;
  const parentAnchorUse = new Map<string, number>();
  const incomingByChild = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  const addEdge = (parent: string, child: string): void => {
    const list = adjacency.get(parent) ?? [];
    list.push(child);
    adjacency.set(parent, list);
  };

  const isExpectedStructuralLink = (
    parentInstance: string,
    parentAnchor: string,
    childInstance: string,
    childAnchor: string,
  ): boolean =>
    EXPECTED_STRUCTURAL_LINKS.some(
      ([p, pa, c, ca]) => p === parentInstance && pa === parentAnchor && c === childInstance && ca === childAnchor,
    );

  design.attachments.forEach((attachment, index) => {
    const path = `attachments[${index}]`;
    const parentEntry = instancesWithProducts.get(attachment.parentInstance);
    const childEntry = instancesWithProducts.get(attachment.childInstance);
    if (!instancesById.has(attachment.parentInstance)) {
      add('WP2-INSTANCE-NOT-FOUND', path, `Unknown parent instance "${attachment.parentInstance}"`);
    }
    if (!instancesById.has(attachment.childInstance)) {
      add('WP2-INSTANCE-NOT-FOUND', path, `Unknown child instance "${attachment.childInstance}"`);
    }

    incomingByChild.set(attachment.childInstance, (incomingByChild.get(attachment.childInstance) ?? 0) + 1);
    addEdge(attachment.parentInstance, attachment.childInstance);

    if (parentEntry && parentEntry.product.role === 'charm') {
      add('WP2-ORPHAN-OR-CYCLE', path, `Charm instance ${attachment.parentInstance} cannot have child attachments`);
    }

    const parentAnchorObj = parentEntry?.product.anchors.find((anchor) => anchor.id === attachment.parentAnchor);
    const childAnchorObj = childEntry?.product.anchors.find((anchor) => anchor.id === attachment.childAnchor);

    if (parentEntry && !parentAnchorObj) {
      add('WP2-ANCHOR-NOT-FOUND', path, `Unknown parent anchor ${attachment.parentInstance}/${attachment.parentAnchor}`);
    }
    if (childEntry && !childAnchorObj) {
      add('WP2-ANCHOR-NOT-FOUND', path, `Unknown child anchor ${attachment.childInstance}/${attachment.childAnchor}`);
    }

    if (parentAnchorObj && childAnchorObj) {
      const rule = catalog.rules.find(
        (candidate) =>
          candidate.allowed === true &&
          candidate.parentConnectorType === parentAnchorObj.connectorType &&
          candidate.childConnectorType === childAnchorObj.connectorType,
      );
      if (!rule) {
        add(
          'WP2-RULE-NOT-ALLOWED',
          path,
          `No allowed fixture rule permits ${parentAnchorObj.connectorType} -> ${childAnchorObj.connectorType}`,
        );
      }

      const structurallyClassified =
        parentAnchorObj.anchorRole === 'structural' || childAnchorObj.anchorRole === 'structural';
      if (structurallyClassified) {
        if (
          parentAnchorObj.anchorRole !== 'structural' ||
          childAnchorObj.anchorRole !== 'structural' ||
          !isExpectedStructuralLink(
            attachment.parentInstance,
            attachment.parentAnchor,
            attachment.childInstance,
            attachment.childAnchor,
          )
        ) {
          add(
            'WP2-STRUCTURAL-INTEGRITY',
            path,
            `Structural anchor link ${attachment.parentInstance}/${attachment.parentAnchor} -> ${attachment.childInstance}/${attachment.childAnchor} is not allowed`,
          );
        }
      } else if (parentAnchorObj.anchorRole === 'decorative-slot') {
        if (attachment.parentInstance !== policy.targetInstanceId) {
          add(
            'WP2-STRUCTURAL-INTEGRITY',
            path,
            `Decorative attachment must target ${policy.targetInstanceId}, got ${attachment.parentInstance}`,
          );
        }
        if (attachment.childAnchor !== policy.decorativeSideAnchorId) {
          add(
            'WP2-STRUCTURAL-INTEGRITY',
            path,
            `Decorative attachment must use charm anchor ${policy.decorativeSideAnchorId}`,
          );
        }
        if (childEntry && childEntry.product.role !== 'charm') {
          add(
            'WP2-STRUCTURAL-INTEGRITY',
            path,
            `Decorative attachment child ${attachment.childInstance} must reference a charm product`,
          );
        }
      } else {
        add(
          'WP2-STRUCTURAL-INTEGRITY',
          path,
          `Unsupported anchor role combination ${parentAnchorObj.anchorRole} -> ${childAnchorObj.anchorRole}`,
        );
      }
    }

    if (parentAnchorObj) {
      const key = `${attachment.parentInstance}\u0000${attachment.parentAnchor}`;
      const count = (parentAnchorUse.get(key) ?? 0) + 1;
      parentAnchorUse.set(key, count);
      const maxActive =
        parentAnchorObj.anchorRole === 'decorative-slot' ? policy.maxActiveDecorativeAttachmentsPerAnchor : 1;
      if (count > maxActive) {
        add(
          'WP2-ANCHOR-OCCUPIED',
          path,
          `Anchor ${attachment.parentInstance}/${attachment.parentAnchor} occupancy exceeds ${maxActive}`,
        );
      }
    }
  });

  for (const [, count] of incomingByChild) {
    if (count > 1) {
      add('WP2-ORPHAN-OR-CYCLE', 'attachments', `An instance has ${count} incoming attachments; at most 1 is allowed`);
    }
  }

  for (const instance of design.instances) {
    const incoming = incomingByChild.get(instance.id) ?? 0;
    if (instance.id === 'instance-base') {
      if (incoming !== 0) {
        add('WP2-ORPHAN-OR-CYCLE', 'instances', 'Structural base instance must not have a parent attachment');
      }
    } else if (incoming !== 1) {
      add('WP2-ORPHAN-OR-CYCLE', 'instances', `Instance ${instance.id} must have exactly 1 incoming attachment, got ${incoming}`);
    }
  }

  for (const [parentInstance, parentAnchor, childInstance, childAnchor] of EXPECTED_STRUCTURAL_LINKS) {
    const matches = design.attachments.filter(
      (attachment) =>
        attachment.parentInstance === parentInstance &&
        attachment.parentAnchor === parentAnchor &&
        attachment.childInstance === childInstance &&
        attachment.childAnchor === childAnchor,
    );
    if (matches.length === 0) {
      add(
        'WP2-STRUCTURAL-INTEGRITY',
        'attachments',
        `Missing structural attachment ${parentInstance}/${parentAnchor} -> ${childInstance}/${childAnchor}`,
      );
    }
    for (const match of matches) {
      if (!sameNumbers(match.rotationOffset, IDENTITY_ROTATION_OFFSET)) {
        add(
          'WP2-STRUCTURAL-INTEGRITY',
          'attachments',
          `Structural attachment ${parentInstance}/${parentAnchor} -> ${childInstance}/${childAnchor} must use identity rotation`,
        );
      }
    }
  }

  const visited = new Set<string>();
  const stack: string[] = [];
  if (instancesById.has('instance-base')) {
    stack.push('instance-base');
    visited.add('instance-base');
  }
  while (stack.length > 0) {
    const current = stack.pop() as string;
    const children = adjacency.get(current) ?? [];
    for (const child of [...children].sort(compareStrings)) {
      if (!visited.has(child)) {
        visited.add(child);
        stack.push(child);
      }
    }
  }
  if (visited.size !== instancesById.size) {
    add(
      'WP2-ORPHAN-OR-CYCLE',
      'attachments',
      `Semantic graph contains ${instancesById.size - visited.size} orphan or cyclic instance(s)`,
    );
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true };
}
